'use client';

import * as THREE from 'three';

export type QualityTier = 'ultra' | 'balanced' | 'mobile';

export interface QualityProfileConfig {
  tier: QualityTier;
  minDpr: number;
  preferredDpr: number;
  maxDpr: number;
  shadowMapSize: number;
  enableBloom: boolean;
  enableDoF: boolean;
  dofHeight: number;
  animLodMultiplier: number;
  enableLocalSpotShadow: boolean;
}

export const QUALITY_PROFILES: Record<QualityTier, QualityProfileConfig> = {
  ultra: {
    tier: 'ultra',
    minDpr: 1.1,
    preferredDpr: 1.35,
    maxDpr: 1.5,
    shadowMapSize: 1024,
    enableBloom: true,
    enableDoF: false,
    dofHeight: 240,
    animLodMultiplier: 1.0,
    enableLocalSpotShadow: false,
  },
  balanced: {
    tier: 'balanced',
    minDpr: 1,
    preferredDpr: 1.15,
    maxDpr: 1.25,
    shadowMapSize: 1024,
    enableBloom: false,
    enableDoF: false,
    dofHeight: 200,
    animLodMultiplier: 1.35,
    enableLocalSpotShadow: false,
  },
  mobile: {
    tier: 'mobile',
    minDpr: 1,
    preferredDpr: 1.25,
    maxDpr: 1.5,
    shadowMapSize: 512,
    enableBloom: false,
    enableDoF: false,
    dofHeight: 160,
    animLodMultiplier: 1.85,
    enableLocalSpotShadow: false,
  },
};

export interface PerformanceTelemetry {
  fps: number;
  avgFps: number;
  frameTimeMs: number;
  p95FrameTimeMs: number;
  slowFramePct: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  jsHeapMB: number | null;
  qualityTier: QualityTier;
  currentDpr: number;
  activeAnimations: number;
  tabHidden: boolean;
}

type TierListener = (tier: QualityTier, dpr: number) => void;
type TelemetryListener = (snapshot: PerformanceTelemetry) => void;

const RING_SIZE = 120;

/**
 * Intelligent hardware-aware initial quality tier detection.
 * Defaults conservatively to `balanced` on typical laptops to avoid initial GPU saturation;
 * reserves `ultra` for high-core wide desktops and `mobile` for phones/low-core devices.
 */
export function detectInitialQualityTier(isSoftwareGl: boolean): QualityTier {
  if (typeof window === 'undefined') return 'balanced';
  if (isSoftwareGl) return 'mobile';

  const width = window.innerWidth;
  const cores = navigator.hardwareConcurrency || 4;
  const navWithMem = navigator as Navigator & { deviceMemory?: number };
  const memoryGb = navWithMem.deviceMemory ?? 8;
  const isCoarsePointer =
    window.matchMedia?.('(pointer: coarse)')?.matches ?? false;

  if (
    width < 768 ||
    (isCoarsePointer && width < 1024) ||
    (cores <= 4 && memoryGb <= 4)
  ) {
    return 'mobile';
  }
  if (cores >= 12 && memoryGb >= 8 && width >= 1440 && !isCoarsePointer) {
    return 'ultra';
  }
  return 'balanced';
}

/**
 * Production Adaptive Performance Controller for TeaStreet 3D:
 * - Zero per-frame heap allocations (fixed Float32Array ring buffer)
 * - Hysteresis & cooldown protected DPR + quality profile scaling (never flickers)
 * - Clamps delta cleanly upon returning from a background browser tab
 * - Supplies live telemetry exclusively to the dev-only performance HUD
 */
class TeaStreetPerformanceManager {
  private frameTimes = new Float32Array(RING_SIZE);
  private sortedScratch = new Float32Array(RING_SIZE);
  private ringIndex = 0;
  private sampleCount = 0;

  private lastEvalTime = 0;
  private lastStepChangeTime = 0;
  private highHeadroomStreak = 0;
  private lastTelemetryEmit = 0;

  private tierListeners = new Set<TierListener>();
  private telemetryListeners = new Set<TelemetryListener>();

  public qualityTier: QualityTier = 'balanced';
  public manualTierOverride: QualityTier | null = null;
  public currentDpr = 1.25;
  public tabHidden = false;
  public resumeClampFrames = 0;
  public activeAnimationCount = 0;

  public telemetry: PerformanceTelemetry = {
    fps: 60,
    avgFps: 60,
    frameTimeMs: 16.6,
    p95FrameTimeMs: 16.6,
    slowFramePct: 0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    jsHeapMB: null,
    qualityTier: 'balanced',
    currentDpr: 1.25,
    activeAnimations: 0,
    tabHidden: false,
  };

  public init(isSoftwareGl: boolean): { tier: QualityTier; dpr: number } {
    const initialTier = detectInitialQualityTier(isSoftwareGl);
    this.qualityTier = initialTier;
    const prof = QUALITY_PROFILES[initialTier];
    const nativeDpr =
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    this.currentDpr = isSoftwareGl
      ? 1
      : THREE.MathUtils.clamp(nativeDpr, prof.preferredDpr, prof.maxDpr);
    this.telemetry.qualityTier = initialTier;
    this.telemetry.currentDpr = this.currentDpr;
    this.lastEvalTime = performance.now();
    this.lastStepChangeTime = performance.now();
    return { tier: initialTier, dpr: this.currentDpr };
  }

  public getProfile(): QualityProfileConfig {
    return QUALITY_PROFILES[this.qualityTier];
  }

  public setTabHidden(hidden: boolean): void {
    this.tabHidden = hidden;
    this.telemetry.tabHidden = hidden;
    if (!hidden) {
      // Clamp next 4 frames after background tab wake to prevent camera/animation spikes
      this.resumeClampFrames = 4;
      this.lastEvalTime = performance.now();
    }
  }

  public getSafeDelta(rawDelta: number): number {
    if (this.tabHidden) return 0;
    if (this.resumeClampFrames > 0) {
      return Math.min(rawDelta, 0.016);
    }
    return Math.min(rawDelta, 0.05);
  }

  public setManualTier(tier: QualityTier | null, isSoftwareGl: boolean): void {
    this.manualTierOverride = tier;
    const nextTier = tier ?? detectInitialQualityTier(isSoftwareGl);
    const prof = QUALITY_PROFILES[nextTier];
    const nativeDpr =
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const nextDpr = isSoftwareGl
      ? 1
      : THREE.MathUtils.clamp(nativeDpr, prof.preferredDpr, prof.maxDpr);
    this.applyTierAndDpr(nextTier, nextDpr);
  }

  private applyTierAndDpr(tier: QualityTier, dpr: number): void {
    const roundedDpr = Math.round(dpr * 100) / 100;
    const changed =
      this.qualityTier !== tier || Math.abs(this.currentDpr - roundedDpr) >= 0.04;
    if (!changed) return;

    this.qualityTier = tier;
    this.currentDpr = roundedDpr;
    this.telemetry.qualityTier = tier;
    this.telemetry.currentDpr = roundedDpr;
    this.tierListeners.forEach((cb) => cb(tier, roundedDpr));
  }

  public subscribeTier(cb: TierListener): () => void {
    this.tierListeners.add(cb);
    return () => {
      this.tierListeners.delete(cb);
    };
  }

  public subscribeTelemetry(cb: TelemetryListener): () => void {
    this.telemetryListeners.add(cb);
    return () => {
      this.telemetryListeners.delete(cb);
    };
  }

  /**
   * Called once per rendered WebGL frame inside TeaStreetCanvas.
   * Zero allocations; evaluates adaptive scaling every 2.5s with 4.5s hysteresis cooldown.
   */
  public recordFrame(
    rawDeltaSec: number,
    renderer: THREE.WebGLRenderer,
    isSoftwareGl: boolean
  ): void {
    if (this.tabHidden) return;
    if (this.resumeClampFrames > 0) {
      this.resumeClampFrames--;
      return;
    }

    const now = performance.now();
    const frameMs = THREE.MathUtils.clamp(rawDeltaSec * 1000, 1, 250);

    this.frameTimes[this.ringIndex] = frameMs;
    this.ringIndex = (this.ringIndex + 1) % RING_SIZE;
    if (this.sampleCount < RING_SIZE) this.sampleCount++;

    // Adaptive DPR / Quality Profile Evaluation (every 1.1s, 2.0s cooldown between adjustments)
    if (
      !isSoftwareGl &&
      this.manualTierOverride === null &&
      this.sampleCount >= 24 &&
      now - this.lastEvalTime >= 1100
    ) {
      this.lastEvalTime = now;

      let sum = 0;
      let slowCount = 0;
      for (let i = 0; i < this.sampleCount; i++) {
        const ms = this.frameTimes[i];
        sum += ms;
        if (ms > 22.5) slowCount++;
      }
      const avgMs = sum / this.sampleCount;
      const slowRatio = slowCount / this.sampleCount;
      const prof = QUALITY_PROFILES[this.qualityTier];
      const nativeDpr =
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const ceilingDpr = THREE.MathUtils.clamp(nativeDpr, prof.preferredDpr, prof.maxDpr);

      if (now - this.lastStepChangeTime >= 2000) {
        if (avgMs > 23.0 || slowRatio > 0.32) {
          // Sustained frame pressure -> gracefully step DPR down first, then profile tier
          this.highHeadroomStreak = 0;
          if (this.currentDpr - prof.minDpr >= 0.04) {
            this.lastStepChangeTime = now;
            this.applyTierAndDpr(this.qualityTier, Math.max(prof.minDpr, this.currentDpr - 0.15));
          } else if (this.qualityTier === 'ultra') {
            this.lastStepChangeTime = now;
            const nextProf = QUALITY_PROFILES.balanced;
            this.applyTierAndDpr(
              'balanced',
              THREE.MathUtils.clamp(this.currentDpr, nextProf.minDpr, nextProf.maxDpr)
            );
          } else if (
            this.qualityTier === 'balanced' &&
            (avgMs > 30 || slowRatio > 0.42)
          ) {
            // Sustained GPU pressure on integrated laptops -> step down to 512px shadow map & lighter anims
            this.lastStepChangeTime = now;
            const nextProf = QUALITY_PROFILES.mobile;
            this.applyTierAndDpr(
              'mobile',
              THREE.MathUtils.clamp(this.currentDpr, nextProf.minDpr, nextProf.maxDpr)
            );
          }
        } else if (avgMs < 18 && slowRatio < 0.04) {
          // Recover resolution after sustained smooth rendering, including on 60 Hz displays.
          this.highHeadroomStreak++;
          if (
            this.highHeadroomStreak >= 3 &&
            ceilingDpr - this.currentDpr >= 0.04
          ) {
            this.highHeadroomStreak = 0;
            this.lastStepChangeTime = now;
            this.applyTierAndDpr(
              this.qualityTier,
              Math.min(ceilingDpr, this.currentDpr + 0.12)
            );
          }
        } else {
          this.highHeadroomStreak = 0;
        }
      }
    }

    // Dev-only telemetry emission (strictly skipped when no dev monitor is subscribed)
    if (
      process.env.NODE_ENV === 'development' &&
      this.telemetryListeners.size > 0 &&
      now - this.lastTelemetryEmit >= 250
    ) {
      this.lastTelemetryEmit = now;

      let sum = 0;
      let slow = 0;
      const n = this.sampleCount;
      for (let i = 0; i < n; i++) {
        const ms = this.frameTimes[i];
        sum += ms;
        if (ms > 22) slow++;
        this.sortedScratch[i] = ms;
      }
      const slice = this.sortedScratch.subarray(0, n);
      slice.sort();
      const p95 = n > 0 ? slice[Math.min(n - 1, Math.floor(n * 0.95))] : 16.6;
      const avgMs = n > 0 ? sum / n : 16.6;

      const perfWithMem = performance as Performance & {
        memory?: { usedJSHeapSize: number };
      };
      const heapMB = perfWithMem.memory
        ? Math.round((perfWithMem.memory.usedJSHeapSize / (1024 * 1024)) * 10) /
          10
        : null;

      this.telemetry = {
        fps: Math.round(1000 / Math.max(frameMs, 1)),
        avgFps: Math.round(1000 / Math.max(avgMs, 1)),
        frameTimeMs: Math.round(frameMs * 10) / 10,
        p95FrameTimeMs: Math.round(p95 * 10) / 10,
        slowFramePct: n > 0 ? Math.round((slow / n) * 100) : 0,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        jsHeapMB: heapMB,
        qualityTier: this.qualityTier,
        currentDpr: this.currentDpr,
        activeAnimations: this.activeAnimationCount,
        tabHidden: this.tabHidden,
      };
      this.telemetryListeners.forEach((cb) => cb(this.telemetry));
    }
  }
}

export const performanceManager = new TeaStreetPerformanceManager();
