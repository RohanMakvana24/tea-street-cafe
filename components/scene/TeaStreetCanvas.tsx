'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  EffectComposer,
  Bloom,
  Vignette,
} from '@react-three/postprocessing';
import type {
  BloomEffect,
  VignetteEffect,
} from 'postprocessing';
import * as THREE from 'three';
import {
  CAMERA_WAYPOINTS,
  detectWebGLCapabilities,
  sceneState,
} from '@/lib/three/sceneState';
import {
  performanceManager,
  QUALITY_PROFILES,
  type QualityTier,
} from '@/lib/three/performanceManager';
import { environmentController } from '@/lib/three/environmentSystem';
import { DevPerformanceMonitor } from '@/components/ui/DevPerformanceMonitor';
import { TeaStreetWorld } from './TeaStreetWorld';

interface TeaStreetCanvasProps {
  onReady?: () => void;
}

/**
 * Feeds live frame timings to the zero-GC adaptive performance manager and applies
 * smooth DPR updates directly to the WebGLRenderer without remounting the canvas.
 */
function PerformanceController({
  isSoftwareGl,
  targetDpr,
}: {
  isSoftwareGl: boolean;
  targetDpr: number;
}) {
  const { gl, setDpr } = useThree();

  useEffect(() => {
    setDpr(targetDpr);
  }, [setDpr, targetDpr]);

  useFrame((_, rawDelta) => {
    performanceManager.recordFrame(rawDelta, gl, isSoftwareGl);
  });

  return null;
}

/**
 * Software WebGL rasterizer pacer (~20fps demand rendering) so SwiftShader/llvmpipe
 * never saturates CPU at 100% while keeping scroll & interactions responsive.
 */
function SoftwareGlPacer({ active }: { active: boolean }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (!active) return;
    invalidate();
    const id = window.setInterval(() => {
      if (!performanceManager.tabHidden) {
        invalidate();
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [active, invalidate]);

  return null;
}

/**
 * Lightweight permanent post-processing stack (ultra tier only):
 * - Selective Bloom (luminance threshold 1.45) + subtle edge vignette
 * - Never unmounts/remounts mid-scroll (eliminates WebGL RenderTarget rebuild hitches)
 */
function PostProcessingStack() {
  const bloomRef = useRef<BloomEffect>(null);
  const vignetteRef = useRef<VignetteEffect>(null);

  useFrame(() => {
    if (performanceManager.tabHidden) return;

    if (bloomRef.current) {
      const targetBloom = environmentController.current.bloomIntensity;
      if (Math.abs(bloomRef.current.intensity - targetBloom) > 0.002) {
        bloomRef.current.intensity = targetBloom;
      }
    }
    if (vignetteRef.current) {
      const targetVignette = environmentController.current.vignetteDarkness;
      if (Math.abs(vignetteRef.current.darkness - targetVignette) > 0.002) {
        vignetteRef.current.darkness = targetVignette;
      }
    }
  });

  return (
    <EffectComposer multisampling={0} depthBuffer={false}>
      <Bloom
        ref={bloomRef}
        mipmapBlur
        luminanceThreshold={1.45}
        intensity={0.34}
        radius={0.42}
      />
      <Vignette ref={vignetteRef} eskil={false} offset={0.28} darkness={0.38} />
    </EffectComposer>
  );
}

/**
 * Client-side WebGL Canvas wrapper for the TeaStreet 3D world.
 * Memoized so parent UI state updates (section overlays, review hover, nav, modals)
 * never trigger unnecessary React reconciliations of the 3D scene tree.
 */
const TeaStreetCanvas = React.memo(function TeaStreetCanvas({
  onReady,
}: TeaStreetCanvasProps) {
  const [caps] = useState(() => detectWebGLCapabilities());
  const webglSupported = caps.supported;
  const isSoftwareGl = caps.isSoftwareGl;

  const [initialPerf] = useState(() => performanceManager.init(isSoftwareGl));
  const [qualityTier, setQualityTier] = useState<QualityTier>(initialPerf.tier);
  const [currentDpr, setCurrentDpr] = useState<number>(initialPerf.dpr);
  const [tabVisible, setTabVisible] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  // Subscribe to hysteresis-protected adaptive tier/DPR changes
  useEffect(() => {
    return performanceManager.subscribeTier((tier, dpr) => {
      setQualityTier(tier);
      setCurrentDpr(dpr);
    });
  }, []);

  // Pause WebGL render loop cleanly while the browser tab is hidden to save battery/GPU
  useEffect(() => {
    const handleVisibility = () => {
      const visible = !document.hidden;
      setTabVisible(visible);
      performanceManager.setTabHidden(!visible);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  if (!webglSupported || contextLost) {
    return (
      <div
        role="img"
        aria-label="TeaStreet Café night courtyard ambiance"
        className="relative flex h-full w-full items-center justify-center bg-gradient-to-b from-[#050b16] via-[#0c1627] to-[#1a140e]"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(248,168,48,0.22),transparent_58%)]" />
        <div className="relative z-10 mx-6 max-w-md rounded-xl border border-[#f5a631]/25 bg-[#0c1018]/90 px-6 py-5 text-center">
          <p className="font-[var(--font-outfit)] text-sm font-medium text-[#f5b450]">
            Interactive 3D View Unavailable
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#cfc6b8]">
            {contextLost
              ? 'Your browser paused WebGL rendering. Refresh the page to restore the 3D café entrance.'
              : 'WebGL is disabled or unsupported in this browser. Enable hardware acceleration to explore the 3D courtyard.'}
          </p>
        </div>
      </div>
    );
  }

  const profile = QUALITY_PROFILES[qualityTier];
  const enablePostProcessing = !isSoftwareGl && profile.enableBloom;

  return (
    <div className="relative h-full w-full">
      <Canvas
        style={{ touchAction: 'pan-y' }}
        frameloop={!tabVisible ? 'never' : isSoftwareGl ? 'demand' : 'always'}
        shadows={!isSoftwareGl}
        dpr={currentDpr}
        camera={{
          position: CAMERA_WAYPOINTS.hero.position,
          fov: CAMERA_WAYPOINTS.hero.fov,
          near: 0.15,
          far: 160,
        }}
        gl={{
          antialias: !isSoftwareGl && !enablePostProcessing,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.96,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl, scene }) => {
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
          // Render shadows on-demand rather than re-rendering the entire scene every frame
          gl.shadowMap.autoUpdate = false;
          gl.shadowMap.needsUpdate = true;
          sceneState.shadowsDirty = true;
          scene.environmentIntensity = 0.28;
          const dom = gl.domElement;
          const handleLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
          };
          const handleRestored = () => {
            setContextLost(false);
          };
          dom.addEventListener('webglcontextlost', handleLost, false);
          dom.addEventListener('webglcontextrestored', handleRestored, false);
          onReady?.();
        }}
      >
        <SoftwareGlPacer active={isSoftwareGl && tabVisible} />
        <PerformanceController
          isSoftwareGl={isSoftwareGl}
          targetDpr={currentDpr}
        />
        <TeaStreetWorld
          isSoftwareGl={isSoftwareGl}
          qualityTier={qualityTier}
        />
        {enablePostProcessing && <PostProcessingStack />}
      </Canvas>

      {process.env.NODE_ENV === 'development' && (
        <DevPerformanceMonitor isSoftwareGl={isSoftwareGl} />
      )}
    </div>
  );
});

export default TeaStreetCanvas;
