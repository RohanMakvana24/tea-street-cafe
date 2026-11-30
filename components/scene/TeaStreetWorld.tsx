'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createTeaStreetTextures } from '@/lib/three/textures';
import { sceneState } from '@/lib/three/sceneState';
import {
  performanceManager,
  QUALITY_PROFILES,
  type QualityTier,
} from '@/lib/three/performanceManager';
import {
  environmentController,
  type ArtificialLightGroup,
} from '@/lib/three/environmentSystem';
import { getSharedSceneAssets } from '@/lib/three/sharedAssets';
import { DynamicSkyDome } from './DynamicSkyDome';
import { EntranceArchitecture } from './EntranceArchitecture';
import { InteriorShops } from './InteriorShops';
import { CourtyardAndSeating } from './CourtyardAndSeating';
import { CafeCharacters } from './CafeCharacters';
import { NaturalEnvironment } from './NaturalEnvironment';
import { StreetLocationEnvironment } from './StreetLocationEnvironment';
import { LocationRouteAndPin } from './LocationRouteAndPin';
import { CameraAndScrollRig } from './CameraAndScrollRig';

const _offDiffuserColor = new THREE.Color('#6f6d68');
const _warmAmberBaseColor = new THREE.Color('#fff4db');
const _lanternGlowBaseColor = new THREE.Color('#fff4db');

interface EnvLightEntry {
  light: THREE.Light;
  group: ArtificialLightGroup;
  baseIntensity: number;
}

interface EnvEmissiveEntry {
  material: THREE.MeshStandardMaterial;
  group: ArtificialLightGroup;
  baseIntensity: number;
  baseColor: THREE.Color;
}

interface EnvOpacityEntry {
  material: THREE.Material & { opacity: number };
  object: THREE.Object3D;
  group: ArtificialLightGroup;
  baseOpacity: number;
}

interface EnvRegistry {
  lights: EnvLightEntry[];
  emissives: EnvEmissiveEntry[];
  opacities: EnvOpacityEntry[];
  windowMats: THREE.MeshBasicMaterial[];
  outerGroundMats: THREE.MeshStandardMaterial[];
  warmAmberLedBase: number;
  lanternGlowBase: number;
}

interface TeaStreetWorldProps {
  isSoftwareGl: boolean;
  qualityTier: QualityTier;
}

/** Subtle warm golden evening/night air motes drifting lazily around the entrance arch & courtyard */
const AmbientWarmMotes = React.memo(function AmbientWarmMotes() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const count = 44;
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const motes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const rawX = Math.sin(i * 12.7) * 6.2;
        return {
          x: rawX < -0.4 ? Math.abs(rawX) * 0.9 : rawX,
          y: 1.2 + ((i * 0.37) % 4.6),
          z: 3.5 - ((i * 1.43) % 24.0),
          speed: 0.25 + (i % 5) * 0.07,
          phase: i * 1.31,
          scale: 0.012 + (i % 3) * 0.007,
        };
      }),
    []
  );

  useFrame(({ clock, camera }) => {
    const mesh = meshRef.current;
    if (!mesh || performanceManager.tabHidden) return;

    const moteAlpha = environmentController.current.motesOpacity;
    const hideMotes = camera.position.y > 10.5 || moteAlpha <= 0.02;
    if (mesh.visible === hideMotes) {
      mesh.visible = !hideMotes;
    }
    if (hideMotes) return;

    if (matRef.current) {
      matRef.current.opacity = 0.45 * moteAlpha;
    }

    const t = sceneState.reducedMotion ? 0 : clock.getElapsedTime();
    for (let i = 0; i < count; i++) {
      const m = motes[i];
      dummy.position.set(
        m.x + Math.sin(t * m.speed + m.phase) * 0.32,
        m.y + Math.cos(t * m.speed * 0.8 + m.phase) * 0.22,
        m.z + Math.sin(t * m.speed * 0.6 + m.phase * 1.5) * 0.25
      );
      const pulse = 0.75 + Math.sin(t * 1.6 + m.phase) * 0.25;
      dummy.scale.setScalar(m.scale * pulse);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, count]}
      frustumCulled={false}
    >
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial
        ref={matRef}
        color="#ffd48a"
        transparent
        opacity={0.45}
        depthWrite={false}
      />
    </instancedMesh>
  );
});

/**
 * Sets up a procedural PMREM RoomEnvironment reflection map whose intensity smoothly
 * adapts across Day, Sunset, and Night so brushed steel, glass storefronts, and damp
 * slate pavers reflect realistic highlights with zero external HDR dependencies.
 */
const DynamicEnvironmentMap = React.memo(function DynamicEnvironmentMap() {
  const gl = useThree((state) => state.gl);

  const envRT = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const rt = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmrem.dispose();
    return rt;
  }, [gl]);

  useEffect(() => {
    return () => {
      envRT.dispose();
    };
  }, [envRT]);

  return <primitive object={envRT.texture} attach="environment" />;
});

interface EnvSceneTargets {
  bgColor: THREE.Color | null;
  fog: THREE.FogExp2 | null;
  hemiLight: THREE.HemisphereLight | null;
  dirLight: THREE.DirectionalLight | null;
}

/**
 * Applies current interpolated Day/Sunset/Night state to Three.js objects with ZERO
 * heap allocations and ZERO GLSL shader recompilations:
 * - Never toggles `light.visible` (modulates `intensity` to 0 instead so NUM_POINT_LIGHTS stays constant)
 * - Never flips `material.toneMapped` or `material.needsUpdate = true` at runtime
 */
function applyEnvironmentToThreeScene(
  targetScene: THREE.Scene,
  targetGl: THREE.WebGLRenderer,
  targets: EnvSceneTargets,
  reg: EnvRegistry | null,
  updateShadows: boolean
): void {
  const env = environmentController.current;

  if (targets.bgColor) {
    targets.bgColor.copy(env.backgroundColor);
  }
  if (targets.fog) {
    targets.fog.color.copy(env.fogColor);
  }
  if (targets.hemiLight) {
    targets.hemiLight.color.copy(env.hemiSkyColor);
    targets.hemiLight.groundColor.copy(env.hemiGroundColor);
    targets.hemiLight.intensity = env.hemiIntensity;
  }
  if (targets.dirLight) {
    targets.dirLight.position.copy(env.sunPosition);
    targets.dirLight.color.copy(env.sunColor);
    targets.dirLight.intensity = env.sunIntensity;
    if (updateShadows && targets.dirLight.castShadow) {
      targets.dirLight.shadow.needsUpdate = true;
    }
  }

  targetScene.environmentIntensity = env.envIntensity;
  targetGl.toneMappingExposure = env.exposure;

  if (!reg) return;

  for (let i = 0; i < reg.lights.length; i++) {
    const entry = reg.lights[i];
    const mult = env.lights[entry.group];
    const nextIntensity = entry.baseIntensity * mult;
    entry.light.intensity = nextIntensity < 0.01 ? 0 : nextIntensity;
  }

  for (let i = 0; i < reg.emissives.length; i++) {
    const entry = reg.emissives[i];
    const mult = env.lights[entry.group];
    const mat = entry.material;
    mat.emissiveIntensity = entry.baseIntensity * mult;

    // Dim non-signage LED diffusers smoothly toward matte frosted glass in daytime
    // without touching toneMapped or triggering shader recompiles
    if (entry.group !== 'signage' && entry.group !== 'route') {
      const litBlend = THREE.MathUtils.clamp(mult / 0.4, 0, 1);
      mat.color.copy(_offDiffuserColor).lerp(entry.baseColor, litBlend);
    }
  }

  for (let i = 0; i < reg.opacities.length; i++) {
    const entry = reg.opacities[i];
    const mult = env.lights[entry.group];
    const nextOpacity = entry.baseOpacity * mult;
    entry.material.opacity = nextOpacity;
    entry.object.visible = nextOpacity > 0.008;
  }

  for (let i = 0; i < reg.windowMats.length; i++) {
    reg.windowMats[i].color.copy(env.windowTint);
  }

  for (let i = 0; i < reg.outerGroundMats.length; i++) {
    reg.outerGroundMats[i].color.copy(env.outerGroundColor);
  }

  // Shared courtyard LED & lantern materials (singleton GPU assets — zero shader recompiles)
  const shared = getSharedSceneAssets();
  const decorMult = env.lights.decorative;
  shared.warmAmberLed.emissiveIntensity = reg.warmAmberLedBase * decorMult;
  shared.warmAmberLed.color
    .copy(_offDiffuserColor)
    .lerp(_warmAmberBaseColor, THREE.MathUtils.clamp(decorMult / 0.4, 0, 1));

  const lanternMult = env.lights.lantern;
  shared.lanternGlow.emissiveIntensity = reg.lanternGlowBase * lanternMult;
  shared.lanternGlow.color
    .copy(_offDiffuserColor)
    .lerp(_lanternGlowBaseColor, THREE.MathUtils.clamp(lanternMult / 0.4, 0, 1));
}

/**
 * Persistent TeaStreet Café 3D World.
 * Combines real-time Day / Sunset / Night sky & atmospheric lighting, procedural PBR textures,
 * entrance architecture, three connected shops, courtyard seating, natural trees,
 * surrounding Indian urban streetscape, animated navigation route & 3D pin,
 * and the scroll/parallax camera rig.
 */
export const TeaStreetWorld = React.memo(function TeaStreetWorld({
  isSoftwareGl,
  qualityTier,
}: TeaStreetWorldProps) {
  const { gl, scene, camera, get } = useThree();
  const bgColorRef = useRef<THREE.Color>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const archLightRef = useRef<THREE.PointLight>(null);
  const fogRef = useRef<THREE.FogExp2>(null);

  const envRegistryRef = useRef<EnvRegistry | null>(null);
  const lastAppliedVersionRef = useRef(-1);
  const lastHeroShadowTimeRef = useRef(0);

  const heroSpotTarget = useMemo(() => {
    const t = new THREE.Object3D();
    t.position.set(4.1, 0.75, -14.1);
    return t;
  }, []);

  const profile = QUALITY_PROFILES[qualityTier];

  const textures = useMemo(
    () => createTeaStreetTextures(gl.capabilities.getMaxAnisotropy()),
    [gl]
  );

  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  // Restore saved time-of-day, index all tagged scene lights/emissives once, and sync immediately
  useEffect(() => {
    environmentController.hydrateFromStorage();

    const state = get();
    const lights: EnvLightEntry[] = [];
    const emissives: EnvEmissiveEntry[] = [];
    const opacities: EnvOpacityEntry[] = [];
    const windowMats: THREE.MeshBasicMaterial[] = [];
    const outerGroundMats: THREE.MeshStandardMaterial[] = [];
    const seenMaterials = new Set<THREE.Material>();

    state.scene.traverse((obj) => {
      if (obj.userData?.envGround && (obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && mat.isMeshStandardMaterial && !seenMaterials.has(mat)) {
          seenMaterials.add(mat);
          outerGroundMats.push(mat);
        }
      }

      const group = obj.userData?.lightGroup as ArtificialLightGroup | undefined;
      if (!group) return;

      if ((obj as THREE.Light).isLight) {
        const light = obj as THREE.Light;
        // Arch pointLight has its own live subtle shimmer driven in useFrame
        if (light === archLightRef.current) return;
        lights.push({
          light,
          group,
          baseIntensity: light.intensity,
        });
        return;
      }

      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];

        for (const mat of mats) {
          if (!mat) continue;

          if (group === 'window') {
            if (
              (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial &&
              !seenMaterials.has(mat)
            ) {
              seenMaterials.add(mat);
              windowMats.push(mat as THREE.MeshBasicMaterial);
            }
            continue;
          }

          if (
            (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial &&
            (mat as THREE.MeshStandardMaterial).emissiveIntensity > 0
          ) {
            if (!seenMaterials.has(mat)) {
              seenMaterials.add(mat);
              const stdMat = mat as THREE.MeshStandardMaterial;
              emissives.push({
                material: stdMat,
                group,
                baseIntensity: stdMat.emissiveIntensity,
                baseColor: stdMat.color.clone(),
              });
            }
          } else if (mat.transparent && typeof mat.opacity === 'number') {
            if (!seenMaterials.has(mat)) {
              seenMaterials.add(mat);
              opacities.push({
                material: mat as THREE.Material & { opacity: number },
                object: mesh,
                group,
                baseOpacity: mat.opacity,
              });
            }
          }
        }
      }
    });

    const shared = getSharedSceneAssets();
    const registry: EnvRegistry = {
      lights,
      emissives,
      opacities,
      windowMats,
      outerGroundMats,
      warmAmberLedBase: shared.warmAmberLed.emissiveIntensity,
      lanternGlowBase: shared.lanternGlow.emissiveIntensity,
    };
    envRegistryRef.current = registry;

    applyEnvironmentToThreeScene(
      state.scene,
      state.gl,
      {
        bgColor: bgColorRef.current,
        fog: fogRef.current,
        hemiLight: hemiLightRef.current,
        dirLight: dirLightRef.current,
      },
      registry,
      true
    );
    lastAppliedVersionRef.current = environmentController.version;
    if (fogRef.current) {
      fogRef.current.density = THREE.MathUtils.lerp(
        environmentController.current.fogDensity,
        environmentController.current.fogDensitySec6,
        sceneState.section6Progress
      );
    }

    return () => {
      shared.warmAmberLed.emissiveIntensity = 1.85;
      shared.warmAmberLed.color.copy(_warmAmberBaseColor);
      shared.lanternGlow.emissiveIntensity = 1.65;
      shared.lanternGlow.color.copy(_lanternGlowBaseColor);
    };
  }, [get]);

  // Dynamically resize primary directional shadow map cleanly when adaptive quality tier changes
  useEffect(() => {
    const light = dirLightRef.current;
    if (!light || isSoftwareGl) return;
    const size = QUALITY_PROFILES[qualityTier].shadowMapSize;
    if (light.shadow.mapSize.width !== size) {
      light.shadow.mapSize.set(size, size);
      if (light.shadow.map) {
        light.shadow.map.dispose();
        light.shadow.map = null;
      }
      light.shadow.needsUpdate = true;
      sceneState.shadowsDirty = true;
    }
  }, [qualityTier, isSoftwareGl]);

  // One-time asynchronous shader precompilation once user is idle (never during initial scroll)
  useEffect(() => {
    if (isSoftwareGl) return;
    const renderer = gl as THREE.WebGLRenderer & {
      compileAsync?: (
        s: THREE.Object3D,
        c: THREE.Camera
      ) => Promise<THREE.Object3D>;
    };
    let timer = 0;
    const tryCompile = () => {
      if (performance.now() - sceneState.lastScrollTime < 350) {
        timer = window.setTimeout(tryCompile, 450);
        return;
      }
      if (typeof renderer.compileAsync === 'function') {
        renderer.compileAsync(scene, camera).catch(() => {});
      }
    };
    timer = window.setTimeout(tryCompile, 1100);
    return () => window.clearTimeout(timer);
  }, [gl, scene, camera, isSoftwareGl]);

  // Real-time environment transition loop + on-demand shadow map refresh + subtle arch warmth
  useFrame((r3fState, rawDelta) => {
    if (performanceManager.tabHidden) return;
    const dt = performanceManager.getSafeDelta(rawDelta);

    const envChanged = environmentController.tick(dt);
    if (
      envChanged ||
      lastAppliedVersionRef.current !== environmentController.version
    ) {
      applyEnvironmentToThreeScene(
        r3fState.scene,
        r3fState.gl,
        {
          bgColor: bgColorRef.current,
          fog: fogRef.current,
          hemiLight: hemiLightRef.current,
          dirLight: dirLightRef.current,
        },
        envRegistryRef.current,
        true
      );
      lastAppliedVersionRef.current = environmentController.version;
      sceneState.shadowsDirty = true;
    }

    // On-demand shadow map update: skips full-scene shadow pass on static frames (~35-45% GPU savings!)
    if (!isSoftwareGl) {
      if (sceneState.shadowsDirty) {
        r3fState.gl.shadowMap.needsUpdate = true;
        sceneState.shadowsDirty = false;
      } else if (
        sceneState.cameraTimeline >= 4.2 &&
        sceneState.cameraTimeline <= 6.2
      ) {
        // Gentle ~6Hz shadow refresh strictly when viewing the Hero Couple close-up
        const now = performance.now();
        if (now - lastHeroShadowTimeRef.current >= 165) {
          r3fState.gl.shadowMap.needsUpdate = true;
          lastHeroShadowTimeRef.current = now;
        }
      }
    }

    const env = environmentController.current;

    if (archLightRef.current) {
      const archMult = env.lights.entrance;
      const shimmer = sceneState.reducedMotion
        ? 0
        : Math.sin(r3fState.clock.getElapsedTime() * 0.9) * 0.65;
      const nextArchIntensity = (21.5 + shimmer) * archMult;
      archLightRef.current.intensity =
        nextArchIntensity < 0.01 ? 0 : nextArchIntensity;
    }

    if (fogRef.current) {
      const targetDensity = THREE.MathUtils.lerp(
        env.fogDensity,
        env.fogDensitySec6,
        sceneState.section6Progress
      );
      if (Math.abs(fogRef.current.density - targetDensity) > 0.00004) {
        fogRef.current.density = THREE.MathUtils.damp(
          fogRef.current.density,
          targetDensity,
          3.8,
          dt
        );
      }
    }
  });

  return (
    <>
      {/* Dynamic real-time scene backdrop & horizon exponential fog */}
      <color ref={bgColorRef} attach="background" args={['#060d1a']} />
      <fogExp2 ref={fogRef} attach="fog" args={['#070f1e', 0.0145]} />

      {/* Lightweight Procedural Sky Dome (Day blue + clouds, Golden Sunset gradient, Starry Night) */}
      <DynamicSkyDome />

      {/* Procedural PBR Environment Reflections */}
      <DynamicEnvironmentMap />

      {/* Sky / Ground Hemisphere Fill */}
      <hemisphereLight ref={hemiLightRef} args={['#2b4a7d', '#24170c', 0.52]} />

      {/* Primary Directional Sun / Moon Key Light with Adaptive Soft Shadows */}
      <directionalLight
        ref={dirLightRef}
        position={[14, 24, 16]}
        color="#6d92cc"
        intensity={0.62}
        castShadow={!isSoftwareGl}
        shadow-mapSize={[profile.shadowMapSize, profile.shadowMapSize]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={20}
        shadow-camera-bottom={-30}
        shadow-camera-near={2}
        shadow-camera-far={78}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />

      {/* Primary Warm Overhead Entrance Arch Light illuminating ramp, curb, gates, walls & overhanging hero trees */}
      <pointLight
        ref={archLightRef}
        position={[0, 5.2, 0.9]}
        color="#ffbe6a"
        intensity={21.5}
        distance={23}
        decay={1.75}
        userData={{ lightGroup: 'entrance' }}
      />

      {/* Consolidated Front & Central Courtyard Warm Ambient Bounce (replaces 4 overlapping pointLights) */}
      <pointLight
        position={[0.2, 4.4, -7.8]}
        color="#ffb860"
        intensity={13.5}
        distance={21}
        decay={1.85}
        userData={{ lightGroup: 'decorative' }}
      />

      {/* Warm Soft Overhead Key SpotLight above Hero Foreground Seating Table (non-shadow for zero shader recompiles) */}
      <primitive object={heroSpotTarget} />
      <spotLight
        position={[4.6, 3.6, -13.9]}
        target={heroSpotTarget}
        color="#ffcb88"
        intensity={15.5}
        distance={13.5}
        angle={1.04}
        penumbra={0.78}
        decay={1.8}
        castShadow={false}
        userData={{ lightGroup: 'lantern' }}
      />

      {/* 3D World Subsystems */}
      <NaturalEnvironment textures={textures} />
      <StreetLocationEnvironment textures={textures} isSoftwareGl={isSoftwareGl} />
      <EntranceArchitecture textures={textures} isSoftwareGl={isSoftwareGl} />
      <InteriorShops textures={textures} isSoftwareGl={isSoftwareGl} />
      <CourtyardAndSeating textures={textures} />
      <CafeCharacters
        isSoftwareGl={isSoftwareGl}
        qualityTier={qualityTier}
        textures={textures}
      />
      <LocationRouteAndPin />
      <AmbientWarmMotes />
      <CameraAndScrollRig />
    </>
  );
});
