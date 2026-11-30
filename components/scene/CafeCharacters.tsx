'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  ALL_OCCUPIED_SEATS,
  type ResolvedSeatAnchor,
} from '@/lib/three/seatingSystem';
import {
  loadSeatedClipBank,
  type SeatedClipBank,
} from '@/lib/three/clipSanitizer';
import { conversationDirector } from '@/lib/three/conversationDirector';
import {
  SeatedCharacterController,
  animationTelemetry,
  type CharacterLodBand,
} from '@/lib/three/characterController';
import { sceneState } from '@/lib/three/sceneState';
import {
  performanceManager,
  type QualityTier,
} from '@/lib/three/performanceManager';
import type { TextureBundle } from '@/lib/three/textures';

// Module-level shared GLTF cache so each unique GLB downloads & decodes only once
const gltfCache = new Map<string, Promise<GLTF | null>>();
let loaderPromise: Promise<GLTFLoader> | null = null;

// Pre-allocated frustum culling scratch objects (zero per-frame heap allocations)
const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _charSphere = new THREE.Sphere();

/**
 * Lazily initializes a shared GLTFLoader configured with:
 * - KTX2Loader (`/basis/` transcoder) for all 12 KHR_texture_basisu LOD1 & child GLBs
 * - MeshoptDecoder WASM for EXT_meshopt_compression
 * - DRACOLoader fallback
 */
function getConfiguredLoader(
  renderer: THREE.WebGLRenderer
): Promise<GLTFLoader> {
  if (loaderPromise) return loaderPromise;
  loaderPromise = Promise.resolve(MeshoptDecoder.ready).then(() => {
    const loader = new GLTFLoader();

    const draco = new DRACOLoader();
    draco.setDecoderPath('/draco/');
    loader.setDRACOLoader(draco);

    const ktx2 = new KTX2Loader();
    ktx2.setTranscoderPath('/basis/');
    ktx2.setWorkerLimit(1);
    ktx2.detectSupport(renderer);
    loader.setKTX2Loader(ktx2);

    loader.setMeshoptDecoder(MeshoptDecoder);
    return loader;
  });
  return loaderPromise;
}

function loadCharacterGltf(
  path: string,
  renderer: THREE.WebGLRenderer
): Promise<GLTF | null> {
  const existing = gltfCache.get(path);
  if (existing) return existing;

  const task = getConfiguredLoader(renderer)
    .then(
      (loader) =>
        new Promise<GLTF | null>((resolve) => {
          loader.load(
            path,
            (gltf) => resolve(gltf),
            undefined,
            (err) => {
              console.warn(`[CafeCharacters] Failed to load ${path}:`, err);
              resolve(null);
            }
          );
        })
    )
    .catch(() => null);

  gltfCache.set(path, task);
  return task;
}

/**
 * Calibrates PBR skin, hair, and fabric materials for warm café lighting
 * and disables stale bind-pose frustum culling on posed SkinnedMeshes.
 */
function calibrateCharacterMaterials(
  root: THREE.Object3D,
  castShadow: boolean
) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.frustumCulled = false;
    }

    const mats = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material];
    mats.forEach((mat) => {
      if (!mat) return;
      const std = mat as THREE.MeshStandardMaterial;
      if (typeof std.roughness === 'number') {
        const isSkinOrHair = /skin|face|head|body|hand|hair|eye/i.test(
          `${mesh.name} ${mat.name}`
        );
        std.roughness = isSkinOrHair
          ? Math.max(std.roughness, 0.58)
          : Math.max(std.roughness, 0.55);
        std.metalness = Math.min(std.metalness ?? 0, 0.08);
        std.envMapIntensity = 0.44;
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
        }
        std.needsUpdate = true;
      }
    });
  });
}

/**
 * Matching TeaStreet glazed ivory ceramic teacup rendered only while the Hero Female
 * (`seat-couple-female`) smoothly lifts her cup off the Table 01 saucer to sip.
 */
const HeroHandHeldTeaCup = React.memo(function HeroHandHeldTeaCup({
  cupRef,
  textures,
}: {
  cupRef: React.RefObject<THREE.Group | null>;
  textures?: TextureBundle;
}) {
  return (
    <group ref={cupRef} visible={false} name="hero-female-hand-cup">
      <mesh position={[0, 0.044, 0]}>
        <cylinderGeometry args={[0.05, 0.04, 0.088, 18, 1, false]} />
        <meshStandardMaterial
          map={textures?.teaCupLogo}
          color={textures ? '#ffffff' : '#f2ece0'}
          roughness={0.22}
          metalness={0.04}
        />
      </mesh>
      <mesh position={[0.05, 0.046, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <torusGeometry args={[0.022, 0.006, 8, 14, Math.PI]} />
        <meshStandardMaterial color="#efe8da" roughness={0.24} metalness={0.04} />
      </mesh>
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.044, 14]} />
        <meshStandardMaterial color="#a36234" roughness={0.14} metalness={0.06} />
      </mesh>
    </group>
  );
});

/**
 * Pure presentation & lifecycle shell for a single rigged GLB seated guest.
 * Registers its stable `SeatedCharacterController` with the unified coordinator
 * (ZERO per-character `useFrame` overhead, ZERO mixer resets on camera/mode changes).
 */
const SeatedCharacterRig = React.memo(function SeatedCharacterRig({
  seat,
  gltf,
  clipBank,
  isSoftwareGl,
  registerController,
}: {
  seat: ResolvedSeatAnchor;
  gltf: GLTF;
  clipBank: SeatedClipBank;
  isSoftwareGl: boolean;
  registerController: (
    seatId: string,
    controller: SeatedCharacterController | null
  ) => void;
}) {
  const { occupant } = seat;

  // Cast shadows only for the 2 Hero Couple characters (saves 8 skinned shadow-pass renders/frame!)
  const shouldCastShadow = !isSoftwareGl && occupant.tier === 'hero';

  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(gltf.scene);
    calibrateCharacterMaterials(clone, shouldCastShadow);
    return clone;
  }, [gltf, shouldCastShadow]);

  useEffect(() => {
    const controller = new SeatedCharacterController(seat, clonedScene, clipBank);
    registerController(seat.seatId, controller);
    if (shouldCastShadow) {
      sceneState.shadowsDirty = true;
    }

    return () => {
      registerController(seat.seatId, null);
      controller.dispose();
    };
  }, [seat, clonedScene, clipBank, registerController, shouldCastShadow]);

  return (
    <group
      position={seat.position}
      rotation={[0, seat.rotationY, 0]}
      scale={occupant.scale}
      name={occupant.id}
    >
      <primitive object={clonedScene} />
    </group>
  );
});

/**
 * Unified Production Seated Character Animation System for TeaStreet Café:
 * - Preloads all 14 unique rigged Rocketbox GLB avatars + conditioned 24 FPS C1-smooth clip banks
 * - Runs ONE centralized `useFrame` coordinator driving:
 *   1. `conversationDirector` (independent group social FSM across all 9 tables)
 *   2. Distance-adaptive `SeatedCharacterController` updates (smooth SLERP interpolation at distance)
 *   3. Seamless Hero Female teacup handoff synchronized with `HeroDiningTable`
 * - Never recreates or resets mixers on scroll, camera transitions, or Day/Sunset/Night changes
 */
export const CafeCharacters = React.memo(function CafeCharacters({
  isSoftwareGl,
  qualityTier,
  textures,
}: {
  isSoftwareGl: boolean;
  qualityTier: QualityTier;
  textures?: TextureBundle;
}) {
  const gl = useThree((state) => state.gl);
  const viewportWidth = useThree((state) => state.size.width);
  const useLightCrowd = viewportWidth < 768 || qualityTier === 'mobile';

  const [loadedGltfs, setLoadedGltfs] = useState<Record<string, GLTF>>({});
  const [loadedBanks, setLoadedBanks] = useState<Record<string, SeatedClipBank>>(
    {}
  );
  // Progressively pace rig cloning/mounting (1 character per scroll-idle beat) so startup & scroll never hitch
  const [mountBudget, setMountBudget] = useState<number>(1);
  const directorAccumRef = useRef(0);

  // Stable mutable registry of all active character controllers (no React state churn)
  const controllersRef = useRef<Map<string, SeatedCharacterController>>(
    new Map()
  );
  const heroHandCupRef = useRef<THREE.Group>(null);

  const registerController = useMemo(
    () => (seatId: string, controller: SeatedCharacterController | null) => {
      if (controller) {
        controllersRef.current.set(seatId, controller);
      } else {
        controllersRef.current.delete(seatId);
        if (seatId === 'seat-couple-female') {
          sceneState.heroFemaleSipping = false;
        }
      }
      performanceManager.activeAnimationCount = controllersRef.current.size;
    },
    []
  );

  const activeSeats = useMemo(
    () =>
      useLightCrowd
        ? ALL_OCCUPIED_SEATS.filter((seat) => seat.occupant.includeOnMobile)
        : ALL_OCCUPIED_SEATS,
    [useLightCrowd]
  );

  useEffect(() => {
    let cancelled = false;
    const activeTimers = new Set<number>();

    const safeTimeout = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        activeTimers.delete(id);
        if (!cancelled) fn();
      }, ms);
      activeTimers.add(id);
      return id;
    };

    const scheduleIdleWhenNotScrolling = (cb: () => void, fallbackMs: number) => {
      const attempt = () => {
        if (cancelled) return;
        // Pause background GLB decode & SkeletonUtils.clone bursts while the user is actively scrolling
        const sinceScroll = performance.now() - sceneState.lastScrollTime;
        if (sinceScroll < 260) {
          safeTimeout(attempt, 220);
          return;
        }
        const win = window as Window & {
          requestIdleCallback?: (
            fn: () => void,
            opts?: { timeout: number }
          ) => number;
        };
        if (typeof win.requestIdleCallback === 'function') {
          win.requestIdleCallback(
            () => {
              if (!cancelled) cb();
            },
            { timeout: fallbackMs }
          );
        } else {
          safeTimeout(cb, Math.min(fallbackMs, 60));
        }
      };
      attempt();
    };

    const tier1Paths: string[] = [];
    const tier2Paths: string[] = [];
    const tier3Paths: string[] = [];
    const seen = new Set<string>();

    for (const seat of activeSeats) {
      const p = seat.occupant.modelPath;
      if (seen.has(p)) continue;
      seen.add(p);
      if (seat.tableId === 'table-couple-01') {
        tier1Paths.push(p);
      } else if (
        seat.tableId === 'table-boys-02' ||
        seat.tableId === 'table-family-03' ||
        seat.tableId === 'table-girls-04'
      ) {
        tier2Paths.push(p);
      } else {
        tier3Paths.push(p);
      }
    }

    // Sequentially decode GLBs within a tier (paused during scroll) and commit once per tier
    const loadTierBatched = (paths: string[]): Promise<void> => {
      if (paths.length === 0) return Promise.resolve();
      const batch: Record<string, GLTF> = {};
      return new Promise((resolve) => {
        let cursor = 0;
        const runNext = () => {
          if (cancelled) {
            resolve();
            return;
          }
          if (cursor >= paths.length) {
            const keys = Object.keys(batch);
            if (keys.length > 0) {
              setLoadedGltfs((prev) => ({ ...prev, ...batch }));
            }
            resolve();
            return;
          }
          const path = paths[cursor++];
          loadCharacterGltf(path, gl).then((gltf) => {
            if (!cancelled && gltf) {
              batch[path] = gltf;
            }
            if (cancelled) {
              resolve();
            } else {
              scheduleIdleWhenNotScrolling(runNext, 120);
            }
          });
        };
        scheduleIdleWhenNotScrolling(runNext, 120);
      });
    };

    const stepMountBudget = () => {
      if (cancelled) return;
      setMountBudget((prev) => {
        if (prev >= activeSeats.length) return prev;
        const next = Math.min(activeSeats.length, prev + 1);
        if (next < activeSeats.length) {
          safeTimeout(
            () => scheduleIdleWhenNotScrolling(stepMountBudget, 180),
            90
          );
        }
        return next;
      });
    };

    // Wait briefly after first frame so initial Hero Entrance renders immediately with zero contention
    safeTimeout(() => {
      if (cancelled) return;

      // Deduplicate & batch all conditioned clip banks into a SINGLE React state commit
      const uniqueBankTasks = new Map<string, Promise<SeatedClipBank | null>>();
      const seatToBankKey = new Map<string, string>();
      for (const seat of activeSeats) {
        const occ = seat.occupant;
        const oy = occ.seatOffsetY ?? 0;
        const oz = occ.seatOffsetZ ?? -0.02;
        const key = `${occ.gender}|${occ.ageGroup}|${oy.toFixed(3)}|${oz.toFixed(3)}`;
        seatToBankKey.set(seat.seatId, key);
        if (!uniqueBankTasks.has(key)) {
          uniqueBankTasks.set(
            key,
            loadSeatedClipBank(occ.gender, occ.ageGroup, oy, oz)
          );
        }
      }

      const bankKeys = Array.from(uniqueBankTasks.keys());
      Promise.all(bankKeys.map((k) => uniqueBankTasks.get(k)!)).then((banks) => {
        if (cancelled) return;
        const bankByKey = new Map<string, SeatedClipBank>();
        bankKeys.forEach((k, idx) => {
          if (banks[idx]) bankByKey.set(k, banks[idx]!);
        });
        const nextLoaded: Record<string, SeatedClipBank> = {};
        seatToBankKey.forEach((key, seatId) => {
          const b = bankByKey.get(key);
          if (b) nextLoaded[seatId] = b;
        });
        setLoadedBanks(nextLoaded);
      });

      // Stage 1: Hero Couple -> Stage 2: Featured Review Tables -> Stage 3: Ambient Courtyard
      loadTierBatched(tier1Paths).then(() => {
        if (cancelled) return;
        safeTimeout(
          () => scheduleIdleWhenNotScrolling(stepMountBudget, 180),
          120
        );
        scheduleIdleWhenNotScrolling(() => {
          if (cancelled) return;
          loadTierBatched(tier2Paths).then(() => {
            if (cancelled) return;
            scheduleIdleWhenNotScrolling(() => {
              if (!cancelled) {
                loadTierBatched(tier3Paths);
              }
            }, 450);
          });
        }, 320);
      });
    }, 420);

    return () => {
      cancelled = true;
      activeTimers.forEach((id) => window.clearTimeout(id));
      activeTimers.clear();
    };
  }, [activeSeats, gl]);

  // Single unified 60/120 FPS frame-rate-independent character animation loop
  useFrame((state, rawDelta) => {
    if (sceneState.reducedMotion || performanceManager.tabHidden) return;
    const controllers = controllersRef.current;
    if (controllers.size === 0) return;

    const dt = performanceManager.getSafeDelta(rawDelta);
    if (dt <= 0) return;

    const isDev = process.env.NODE_ENV === 'development';
    const t0 = isDev ? performance.now() : 0;
    const elapsedTime = state.clock.getElapsedTime();

    // 1. Advance table-level conversation director (full-rate when Hero Female is sipping, ~20Hz otherwise)
    directorAccumRef.current += dt;
    if (sceneState.heroFemaleSipping || directorAccumRef.current >= 0.05) {
      conversationDirector.update(directorAccumRef.current, elapsedTime);
      directorAccumRef.current = 0;
    }

    // 2. Build camera frustum once per frame to cull off-screen skinned characters cleanly
    const camera = state.camera;
    _projScreenMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    _frustum.setFromProjectionMatrix(_projScreenMatrix);

    const camPos = camera.position;
    let nearCount = 0;
    let midCount = 0;
    let distantCount = 0;
    let maxBoneDeltaDeg = 0;

    // 3. Update only visible characters with distance-adaptive quality & zero stepping
    controllers.forEach((ctrl, seatId) => {
      const intent = conversationDirector.getIntent(seatId);
      if (!intent) return;

      const pos = ctrl.seat.position;
      const dx = camPos.x - pos[0];
      const dy = camPos.y - pos[1];
      const dz = camPos.z - pos[2];
      const distSq = dx * dx + dy * dy + dz * dz;

      const isHeroFemale = seatId === 'seat-couple-female';
      if (isHeroFemale) {
        sceneState.heroFemaleSipping = intent.cupInHand;
      }

      // Generous 2.6m bounding sphere ensures arms/chairs/heads never pop at viewport edges
      _charSphere.center.set(pos[0], pos[1] + 0.95, pos[2]);
      _charSphere.radius = 2.6;
      const inView =
        distSq <= 20 ||
        (isHeroFemale && intent.cupInHand) ||
        _frustum.intersectsSphere(_charSphere);

      if (!inView) {
        ctrl.setCulled(true);
        if (isHeroFemale && heroHandCupRef.current) {
          heroHandCupRef.current.visible = false;
        }
        return;
      }

      ctrl.setCulled(false);

      // Classify into Near (<=10m), Medium (10–20m), or Distant (>20m, smooth SLERP-interpolated)
      let lodBand: CharacterLodBand;
      if (distSq <= 100) {
        lodBand = 'near';
        nearCount++;
      } else if (distSq <= 400) {
        lodBand = 'mid';
        midCount++;
      } else {
        lodBand = 'distant';
        distantCount++;
      }

      ctrl.update(
        dt,
        elapsedTime,
        intent,
        lodBand,
        isHeroFemale ? heroHandCupRef.current : null
      );

      if (isDev) {
        if (ctrl.lastFrameMaxBoneDeltaDeg > maxBoneDeltaDeg) {
          maxBoneDeltaDeg = ctrl.lastFrameMaxBoneDeltaDeg;
        }
        if (isHeroFemale) {
          animationTelemetry.heroFemaleState = intent.state;
          animationTelemetry.heroFemaleWeights = ctrl.getActiveWeightsSummary();
          animationTelemetry.heroCupAttached = intent.cupInHand;
        }
      }
    });

    if (isDev) {
      const costMs = performance.now() - t0;
      animationTelemetry.animCpuMs =
        animationTelemetry.animCpuMs * 0.85 + costMs * 0.15;
      animationTelemetry.nearCount = nearCount;
      animationTelemetry.midCount = midCount;
      animationTelemetry.distantCount = distantCount;
      animationTelemetry.maxBoneDeltaDeg =
        animationTelemetry.maxBoneDeltaDeg * 0.8 + maxBoneDeltaDeg * 0.2;
    }
  });

  return (
    <group name="cafe-seated-characters">
      {activeSeats.slice(0, mountBudget).map((seat) => {
        const gltf = loadedGltfs[seat.occupant.modelPath];
        const bank = loadedBanks[seat.seatId];
        if (!gltf || !bank) return null;
        return (
          <SeatedCharacterRig
            key={seat.seatId}
            seat={seat}
            gltf={gltf}
            clipBank={bank}
            isSoftwareGl={isSoftwareGl}
            registerController={registerController}
          />
        );
      })}
      {/* Hand-anchored TeaStreet ceramic cup seamlessly synchronized with Table 01 saucer */}
      <HeroHandHeldTeaCup cupRef={heroHandCupRef} textures={textures} />
    </group>
  );
});
