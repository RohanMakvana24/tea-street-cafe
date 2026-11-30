'use client';

import { useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { sceneState } from './sceneState';

export type TimeOfDayMode = 'day' | 'sunset' | 'night';

export const TIME_OF_DAY_STORAGE_KEY = 'teastreet:time-of-day';

export type ArtificialLightGroup =
  | 'entrance'
  | 'shop'
  | 'decorative'
  | 'streetlight'
  | 'lantern'
  | 'signage'
  | 'window'
  | 'route';

export interface EnvironmentPreset {
  mode: TimeOfDayMode;
  // Sky dome & background
  backgroundColor: string;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  sunGlowColor: string;
  cloudColor: string;
  cloudOpacity: number;
  starOpacity: number;
  sunDiscIntensity: number;
  // Sun / Moon directional key light
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  // Hemisphere fill
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  // Renderer, IBL & post-processing
  envIntensity: number;
  exposure: number;
  bloomIntensity: number;
  vignetteDarkness: number;
  // Atmospheric fog
  fogColor: string;
  fogDensity: number;
  fogDensitySec6: number;
  // Intelligent artificial light group multipliers (1.0 = exact original Night baseline)
  lights: Record<ArtificialLightGroup, number>;
  // Building lit window surface tint (reflects daylight sky when unlit vs warm glow at night)
  windowTint: string;
  // Outer distant perimeter ground color so horizon ground harmonizes across Day/Sunset/Night
  outerGroundColor: string;
  // Courtyard warm dust motes visibility multiplier
  motesOpacity: number;
}

/**
 * Physically calibrated environment presets for TeaStreet Café.
 * Night preset preserves the exact original nighttime lighting, fog, exposure, and bloom values.
 */
export const ENVIRONMENT_PRESETS: Record<TimeOfDayMode, EnvironmentPreset> = {
  day: {
    mode: 'day',
    backgroundColor: '#87CEEB',
    skyZenith: '#4A90E2',
    skyMid: '#87CEEB',
    skyHorizon: '#D9EEFA',
    sunGlowColor: '#FFF5DC',
    cloudColor: '#FFFFFF',
    cloudOpacity: 0.64,
    starOpacity: 0.0,
    sunDiscIntensity: 1.0,
    sunPosition: [24, 30, 18],
    sunColor: '#FFF5E2',
    sunIntensity: 2.85,
    hemiSkyColor: '#85C1F5',
    hemiGroundColor: '#8A7B69',
    hemiIntensity: 0.78,
    envIntensity: 0.46,
    exposure: 1.02,
    bloomIntensity: 0.04,
    vignetteDarkness: 0.14,
    fogColor: '#CFE6F7',
    fogDensity: 0.0036,
    fogDensitySec6: 0.0024,
    lights: {
      entrance: 0.0,
      shop: 0.14,
      decorative: 0.0,
      streetlight: 0.0,
      lantern: 0.0,
      signage: 0.06,
      window: 0.06,
      route: 0.96,
    },
    windowTint: '#7298bd',
    outerGroundColor: '#6d7265',
    motesOpacity: 0.0,
  },
  sunset: {
    mode: 'sunset',
    backgroundColor: '#45394d',
    skyZenith: '#202745',
    skyMid: '#674963',
    skyHorizon: '#bd805f',
    sunGlowColor: '#e9ad82',
    cloudColor: '#a9758a',
    cloudOpacity: 0.68,
    starOpacity: 0.0,
    sunDiscIntensity: 0.26,
    sunPosition: [-26, 9.5, 20],
    sunColor: '#ffaa5c',
    sunIntensity: 1.12,
    hemiSkyColor: '#a78aa2',
    hemiGroundColor: '#553a28',
    hemiIntensity: 0.63,
    envIntensity: 0.44,
    exposure: 0.99,
    bloomIntensity: 0.24,
    vignetteDarkness: 0.26,
    fogColor: '#634c56',
    fogDensity: 0.0092,
    fogDensitySec6: 0.0062,
    lights: {
      entrance: 0.96,
      shop: 0.82,
      decorative: 0.88,
      streetlight: 0.55,
      lantern: 0.92,
      signage: 0.93,
      window: 0.72,
      route: 0.98,
    },
    windowTint: '#c29972',
    outerGroundColor: '#3a3430',
    motesOpacity: 0.12,
  },
  night: {
    mode: 'night',
    backgroundColor: '#060d1a',
    skyZenith: '#040a16',
    skyMid: '#060d1a',
    skyHorizon: '#0d192e',
    sunGlowColor: '#294878',
    cloudColor: '#15223b',
    cloudOpacity: 0.16,
    starOpacity: 0.55,
    sunDiscIntensity: 0.0,
    sunPosition: [14, 24, 16],
    sunColor: '#6b90c9',
    sunIntensity: 0.46,
    hemiSkyColor: '#284576',
    hemiGroundColor: '#24180d',
    hemiIntensity: 0.38,
    envIntensity: 0.24,
    exposure: 0.94,
    bloomIntensity: 0.34,
    vignetteDarkness: 0.38,
    fogColor: '#070f1e',
    fogDensity: 0.0145,
    fogDensitySec6: 0.0092,
    lights: {
      entrance: 1.0,
      shop: 1.0,
      decorative: 1.0,
      streetlight: 1.0,
      lantern: 1.0,
      signage: 1.0,
      window: 1.0,
      route: 1.0,
    },
    windowTint: '#ffffff',
    outerGroundColor: '#101319',
    motesOpacity: 1.0,
  },
};

export interface InterpolatedEnvironment {
  backgroundColor: THREE.Color;
  skyZenith: THREE.Color;
  skyMid: THREE.Color;
  skyHorizon: THREE.Color;
  sunGlowColor: THREE.Color;
  cloudColor: THREE.Color;
  cloudOpacity: number;
  starOpacity: number;
  sunDiscIntensity: number;
  sunPosition: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  envIntensity: number;
  exposure: number;
  bloomIntensity: number;
  vignetteDarkness: number;
  fogColor: THREE.Color;
  fogDensity: number;
  fogDensitySec6: number;
  lights: Record<ArtificialLightGroup, number>;
  windowTint: THREE.Color;
  outerGroundColor: THREE.Color;
  motesOpacity: number;
}

function createStateFromPreset(preset: EnvironmentPreset): InterpolatedEnvironment {
  return {
    backgroundColor: new THREE.Color(preset.backgroundColor),
    skyZenith: new THREE.Color(preset.skyZenith),
    skyMid: new THREE.Color(preset.skyMid),
    skyHorizon: new THREE.Color(preset.skyHorizon),
    sunGlowColor: new THREE.Color(preset.sunGlowColor),
    cloudColor: new THREE.Color(preset.cloudColor),
    cloudOpacity: preset.cloudOpacity,
    starOpacity: preset.starOpacity,
    sunDiscIntensity: preset.sunDiscIntensity,
    sunPosition: new THREE.Vector3(...preset.sunPosition),
    sunColor: new THREE.Color(preset.sunColor),
    sunIntensity: preset.sunIntensity,
    hemiSkyColor: new THREE.Color(preset.hemiSkyColor),
    hemiGroundColor: new THREE.Color(preset.hemiGroundColor),
    hemiIntensity: preset.hemiIntensity,
    envIntensity: preset.envIntensity,
    exposure: preset.exposure,
    bloomIntensity: preset.bloomIntensity,
    vignetteDarkness: preset.vignetteDarkness,
    fogColor: new THREE.Color(preset.fogColor),
    fogDensity: preset.fogDensity,
    fogDensitySec6: preset.fogDensitySec6,
    lights: { ...preset.lights },
    windowTint: new THREE.Color(preset.windowTint),
    outerGroundColor: new THREE.Color(preset.outerGroundColor),
    motesOpacity: preset.motesOpacity,
  };
}

function copyState(target: InterpolatedEnvironment, src: InterpolatedEnvironment): void {
  target.backgroundColor.copy(src.backgroundColor);
  target.skyZenith.copy(src.skyZenith);
  target.skyMid.copy(src.skyMid);
  target.skyHorizon.copy(src.skyHorizon);
  target.sunGlowColor.copy(src.sunGlowColor);
  target.cloudColor.copy(src.cloudColor);
  target.cloudOpacity = src.cloudOpacity;
  target.starOpacity = src.starOpacity;
  target.sunDiscIntensity = src.sunDiscIntensity;
  target.sunPosition.copy(src.sunPosition);
  target.sunColor.copy(src.sunColor);
  target.sunIntensity = src.sunIntensity;
  target.hemiSkyColor.copy(src.hemiSkyColor);
  target.hemiGroundColor.copy(src.hemiGroundColor);
  target.hemiIntensity = src.hemiIntensity;
  target.envIntensity = src.envIntensity;
  target.exposure = src.exposure;
  target.bloomIntensity = src.bloomIntensity;
  target.vignetteDarkness = src.vignetteDarkness;
  target.fogColor.copy(src.fogColor);
  target.fogDensity = src.fogDensity;
  target.fogDensitySec6 = src.fogDensitySec6;
  target.lights.entrance = src.lights.entrance;
  target.lights.shop = src.lights.shop;
  target.lights.decorative = src.lights.decorative;
  target.lights.streetlight = src.lights.streetlight;
  target.lights.lantern = src.lights.lantern;
  target.lights.signage = src.lights.signage;
  target.lights.window = src.lights.window;
  target.lights.route = src.lights.route;
  target.windowTint.copy(src.windowTint);
  target.outerGroundColor.copy(src.outerGroundColor);
  target.motesOpacity = src.motesOpacity;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function isValidMode(v: unknown): v is TimeOfDayMode {
  return v === 'day' || v === 'sunset' || v === 'night';
}

const DEFAULT_TIME_OF_DAY: TimeOfDayMode = 'sunset';
const TRANSITION_DURATION_SEC = 2.4;
const REDUCED_MOTION_DURATION_SEC = 0.35;

/**
 * Centralized Real-Time Environment Transition Engine:
 * - Drives all 3D sky, sun, shadows, fog, exposure, bloom, and artificial light groups
 *   from a single smooth progress scalar [0..1] with zero per-frame heap allocations.
 * - Rapidly switching modes smoothly redirects from the exact in-flight interpolated values.
 * - Persists user selection to localStorage while using Sunset as the first-visit default.
 */
class TeaStreetEnvironmentController {
  private mode: TimeOfDayMode = DEFAULT_TIME_OF_DAY;
  private listeners = new Set<() => void>();
  private hydrated = false;

  // Pre-allocated state objects (zero GC in render loop)
  private fromState: InterpolatedEnvironment;
  private toState: InterpolatedEnvironment;
  public readonly current: InterpolatedEnvironment;

  public transitionProgress = 1;
  public isTransitioning = false;
  /** Incremented whenever a mode change occurs so scene loops know to apply immediately */
  public version = 0;

  // Pre-allocated preset target states to avoid Color/Vector3 creation on switch
  private readonly presetStates: Record<TimeOfDayMode, InterpolatedEnvironment>;

  constructor() {
    this.presetStates = {
      day: createStateFromPreset(ENVIRONMENT_PRESETS.day),
      sunset: createStateFromPreset(ENVIRONMENT_PRESETS.sunset),
      night: createStateFromPreset(ENVIRONMENT_PRESETS.night),
    };
    this.fromState = createStateFromPreset(ENVIRONMENT_PRESETS[DEFAULT_TIME_OF_DAY]);
    this.toState = createStateFromPreset(ENVIRONMENT_PRESETS[DEFAULT_TIME_OF_DAY]);
    this.current = createStateFromPreset(ENVIRONMENT_PRESETS[DEFAULT_TIME_OF_DAY]);
  }

  public getMode(): TimeOfDayMode {
    return this.mode;
  }

  /**
   * Restores persisted time-of-day once on client mount without causing Next.js hydration mismatch.
   * Snaps immediately before first visible transition so returning visitors never see a lighting flash.
   */
  public hydrateFromStorage(): void {
    if (this.hydrated || typeof window === 'undefined') return;
    this.hydrated = true;
    try {
      const saved = window.localStorage.getItem(TIME_OF_DAY_STORAGE_KEY);
      if (isValidMode(saved) && saved !== this.mode) {
        this.setMode(saved, true);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }

  public setMode(nextMode: TimeOfDayMode, instant = false): void {
    if (nextMode === this.mode && !instant && !this.isTransitioning) return;

    // Snapshot exact in-flight interpolated state so rapid mode switches smoothly redirect without snapping
    copyState(this.fromState, this.current);
    copyState(this.toState, this.presetStates[nextMode]);
    this.mode = nextMode;
    this.version++;

    if (instant) {
      copyState(this.current, this.toState);
      this.transitionProgress = 1;
      this.isTransitioning = false;
    } else {
      this.transitionProgress = 0;
      this.isTransitioning = true;
    }

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(TIME_OF_DAY_STORAGE_KEY, nextMode);
      } catch {
        // Ignore storage write errors
      }
    }

    this.listeners.forEach((cb) => cb());
  }

  public subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };

  /**
   * Advances single transition progress [0..1] frame-rate independently.
   * Returns true if environment values changed on this frame (so 3D systems can skip idle work).
   */
  public tick(dt: number): boolean {
    if (!this.isTransitioning || dt <= 0) return false;

    const duration = sceneState.reducedMotion
      ? REDUCED_MOTION_DURATION_SEC
      : TRANSITION_DURATION_SEC;

    this.transitionProgress = Math.min(1, this.transitionProgress + dt / duration);
    const k = easeInOutCubic(this.transitionProgress);

    const a = this.fromState;
    const b = this.toState;
    const c = this.current;

    c.backgroundColor.copy(a.backgroundColor).lerp(b.backgroundColor, k);
    c.skyZenith.copy(a.skyZenith).lerp(b.skyZenith, k);
    c.skyMid.copy(a.skyMid).lerp(b.skyMid, k);
    c.skyHorizon.copy(a.skyHorizon).lerp(b.skyHorizon, k);
    c.sunGlowColor.copy(a.sunGlowColor).lerp(b.sunGlowColor, k);
    c.cloudColor.copy(a.cloudColor).lerp(b.cloudColor, k);
    c.cloudOpacity = THREE.MathUtils.lerp(a.cloudOpacity, b.cloudOpacity, k);
    c.starOpacity = THREE.MathUtils.lerp(a.starOpacity, b.starOpacity, k);
    c.sunDiscIntensity = THREE.MathUtils.lerp(
      a.sunDiscIntensity,
      b.sunDiscIntensity,
      k
    );

    // Smooth curved solar arc interpolation so the sun glides gracefully across the sky
    c.sunPosition.lerpVectors(a.sunPosition, b.sunPosition, k);
    c.sunPosition.y += Math.sin(k * Math.PI) * 3.5;

    c.sunColor.copy(a.sunColor).lerp(b.sunColor, k);
    c.sunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, k);

    c.hemiSkyColor.copy(a.hemiSkyColor).lerp(b.hemiSkyColor, k);
    c.hemiGroundColor.copy(a.hemiGroundColor).lerp(b.hemiGroundColor, k);
    c.hemiIntensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, k);

    c.envIntensity = THREE.MathUtils.lerp(a.envIntensity, b.envIntensity, k);
    c.exposure = THREE.MathUtils.lerp(a.exposure, b.exposure, k);
    c.bloomIntensity = THREE.MathUtils.lerp(a.bloomIntensity, b.bloomIntensity, k);
    c.vignetteDarkness = THREE.MathUtils.lerp(
      a.vignetteDarkness,
      b.vignetteDarkness,
      k
    );

    c.fogColor.copy(a.fogColor).lerp(b.fogColor, k);
    c.fogDensity = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, k);
    c.fogDensitySec6 = THREE.MathUtils.lerp(a.fogDensitySec6, b.fogDensitySec6, k);

    c.lights.entrance = THREE.MathUtils.lerp(a.lights.entrance, b.lights.entrance, k);
    c.lights.shop = THREE.MathUtils.lerp(a.lights.shop, b.lights.shop, k);
    c.lights.decorative = THREE.MathUtils.lerp(
      a.lights.decorative,
      b.lights.decorative,
      k
    );
    c.lights.streetlight = THREE.MathUtils.lerp(
      a.lights.streetlight,
      b.lights.streetlight,
      k
    );
    c.lights.lantern = THREE.MathUtils.lerp(a.lights.lantern, b.lights.lantern, k);
    c.lights.signage = THREE.MathUtils.lerp(a.lights.signage, b.lights.signage, k);
    c.lights.window = THREE.MathUtils.lerp(a.lights.window, b.lights.window, k);
    c.lights.route = THREE.MathUtils.lerp(a.lights.route, b.lights.route, k);

    c.windowTint.copy(a.windowTint).lerp(b.windowTint, k);
    c.outerGroundColor.copy(a.outerGroundColor).lerp(b.outerGroundColor, k);
    c.motesOpacity = THREE.MathUtils.lerp(a.motesOpacity, b.motesOpacity, k);

    if (this.transitionProgress >= 1) {
      copyState(c, b);
      this.isTransitioning = false;
    }

    return true;
  }
}

export const environmentController = new TeaStreetEnvironmentController();

const getServerMode = (): TimeOfDayMode => DEFAULT_TIME_OF_DAY;
const getClientMode = (): TimeOfDayMode => environmentController.getMode();

/**
 * Hydration-safe React hook returning the active time-of-day mode ('day' | 'sunset' | 'night').
 * Only re-renders consumers when the discrete mode changes (never per animation frame).
 */
export function useTimeOfDay(): TimeOfDayMode {
  return useSyncExternalStore(
    environmentController.subscribe,
    getClientMode,
    getServerMode
  );
}
