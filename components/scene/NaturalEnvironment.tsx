'use client';

import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TextureBundle } from '@/lib/three/textures';
import { sceneState } from '@/lib/three/sceneState';
import { performanceManager } from '@/lib/three/performanceManager';
import { sharedPlantWindTime } from '@/lib/three/sharedAssets';

interface NaturalEnvironmentProps {
  textures: TextureBundle;
}

interface BranchSegment {
  position: [number, number, number];
  quaternion: [number, number, number, number];
  radiusBottom: number;
  radiusTop: number;
  length: number;
}

interface LeafAnchor {
  position: THREE.Vector3;
  rotation: THREE.Euler;
  scale: number;
  phase: number;
  warmTint: number;
}

interface TreeSpec {
  base: [number, number, number];
  height: number;
  leanX: number;
  leanZ: number;
  canopySpread: number;
  seed: number;
  warmUnderlit: number;
}

/** Deterministic PRNG for repeatable, organic tree branching and foliage placement */
function makeRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates realistic multi-segment curving trunks, primary limbs, secondary branches,
 * and botanical leaf sprig anchors around each branch tip — zero spherical or cone trees.
 */
function buildTreeForestData(specs: TreeSpec[]) {
  const branches: BranchSegment[] = [];
  const leaves: LeafAnchor[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  const pushSegment = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    r0: number,
    r1: number
  ) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 0.05) return;
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      up,
      dir.clone().normalize()
    );
    branches.push({
      position: [mid.x, mid.y, mid.z],
      quaternion: [quat.x, quat.y, quat.z, quat.w],
      radiusBottom: r0,
      radiusTop: r1,
      length: len,
    });
  };

  for (const spec of specs) {
    const rand = makeRand(spec.seed);
    const base = new THREE.Vector3(...spec.base);

    // 3-segment gently curving trunk
    const trunkPts: THREE.Vector3[] = [base.clone()];
    for (let s = 1; s <= 3; s++) {
      const f = s / 3;
      trunkPts.push(
        new THREE.Vector3(
          base.x + spec.leanX * f * f + (rand() - 0.5) * 0.25,
          base.y + spec.height * 0.56 * f,
          base.z + spec.leanZ * f * f + (rand() - 0.5) * 0.25
        )
      );
    }
    const baseRadius = 0.075 + spec.height * 0.019;
    for (let s = 0; s < 3; s++) {
      pushSegment(
        trunkPts[s],
        trunkPts[s + 1],
        baseRadius * (1 - s * 0.2),
        baseRadius * (1 - (s + 1) * 0.2)
      );
    }

    const crownStart = trunkPts[3];
    const mainLimbs = 6;

    for (let m = 0; m < mainLimbs; m++) {
      const azimuth =
        (m / mainLimbs) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      // Bias front hero trees slightly toward the entrance arch so leafy boughs frame the top corners
      const inwardBiasX = spec.leanX * 0.65;
      const limbLen = spec.canopySpread * (0.68 + rand() * 0.42);
      const midPt = new THREE.Vector3(
        crownStart.x + Math.cos(azimuth) * limbLen * 0.55 + inwardBiasX * 0.35,
        crownStart.y + spec.height * (0.18 + rand() * 0.14),
        crownStart.z + Math.sin(azimuth) * limbLen * 0.55 + spec.leanZ * 0.25
      );
      const endPt = new THREE.Vector3(
        midPt.x + Math.cos(azimuth) * limbLen * 0.62 + inwardBiasX * 0.45,
        midPt.y + spec.height * (0.1 + rand() * 0.15) - 0.18,
        midPt.z + Math.sin(azimuth) * limbLen * 0.62
      );

      pushSegment(crownStart, midPt, baseRadius * 0.44, baseRadius * 0.28);
      pushSegment(midPt, endPt, baseRadius * 0.28, baseRadius * 0.13);

      // 3 secondary twigs per primary limb
      for (let sub = 0; sub < 3; sub++) {
        const anchor = sub === 0 ? midPt : endPt;
        const subAngle = azimuth + (sub - 1) * 0.72 + (rand() - 0.5) * 0.35;
        const subLen = spec.canopySpread * (0.34 + rand() * 0.26);
        const twigTip = new THREE.Vector3(
          anchor.x + Math.cos(subAngle) * subLen,
          anchor.y + (0.25 + rand() * 0.75) - (sub === 2 ? 0.35 : 0),
          anchor.z + Math.sin(subAngle) * subLen
        );
        pushSegment(anchor, twigTip, baseRadius * 0.13, baseRadius * 0.05);

        // Cluster organic compound botanical leaf sprigs around each twig (leaner count, fuller sprigs)
        const sprigCount = 4;
        for (let k = 0; k < sprigCount; k++) {
          const lx = twigTip.x + (rand() - 0.5) * 1.45;
          const ly = twigTip.y + (rand() - 0.5) * 1.05;
          const lz = twigTip.z + (rand() - 0.5) * 1.45;
          // Lower inner leaves catch warm golden uplight from the café arch & sconces
          const heightFactor = THREE.MathUtils.clamp(
            1 - (ly - 3.6) / 4.2,
            0,
            1
          );
          leaves.push({
            position: new THREE.Vector3(lx, ly, lz),
            rotation: new THREE.Euler(
              (rand() - 0.5) * 1.25,
              rand() * Math.PI * 2,
              (rand() - 0.5) * 1.15
            ),
            scale: 0.64 + rand() * 0.52,
            phase: rand() * Math.PI * 2,
            warmTint: heightFactor * spec.warmUnderlit,
          });
        }
      }
    }
  }

  return { branches, leaves };
}

/**
 * Surrounding natural environment:
 * continuous outer ground plane and realistic multi-branching trees merged into ONE
 * static draw call + GPU vertex-shader animated instanced veined foliage (zero per-frame
 * JS matrix loops or buffer uploads). Sky rendering is handled centrally by DynamicSkyDome.
 */
export const NaturalEnvironment = React.memo(function NaturalEnvironment({
  textures,
}: NaturalEnvironmentProps) {
  const leafInstRef = useRef<THREE.InstancedMesh>(null);
  const windTimeUniformRef = useRef({ value: 0 });

  const treeSpecs = useMemo<TreeSpec[]>(() => [
    ...[-1, 1].flatMap((side) => [0, 1, 2].map((i) => ({
      base: [side * (4.55 + i * 1.52), 0, 0.66 - (i % 2) * 1.4] as [number, number, number],
      height: 4.6 + (i % 2) * 0.55,
      leanX: -side * (0.7 + (i === 0 ? 0.6 : 0)),
      leanZ: 0.22,
      canopySpread: 1.88,
      seed: 302 + side * 85 + i * 47,
      warmUnderlit: 1,
    }))),
    ...Array.from({ length: 13 }, (_, i) => ({
      base: [7.36, 0.44, -3 - i * 2.35] as [number, number, number],
      height: 4.05 + (i % 3) * 0.57,
      leanX: -1.05,
      leanZ: (i % 2 ? 1 : -1) * 0.38,
      canopySpread: 1.7 + (i % 3) * 0.16,
      seed: 457 + i * 79,
      warmUnderlit: 0.82,
    })),
    ...Array.from({ length: 7 }, (_, i) => ({
      base: [[-7.2, -5.65, -4.15, 2.8, 4.15, 5.65, 7.2][i], 0.23, -34.85] as [number, number, number],
      height: 4.5 + (i % 3) * 0.56,
      leanX: 0.28,
      leanZ: 0.65,
      canopySpread: 1.8,
      seed: 1601 + i * 113,
      warmUnderlit: 0.35,
    })),
  ], []);

  const { branches, leaves } = useMemo(
    () => buildTreeForestData(treeSpecs),
    [treeSpecs]
  );

  // Merge all 363 tapered tree trunk/limb/twig cylinders into ONE single static BufferGeometry draw call
  const mergedBranchesGeo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    const posVec = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scaleVec = new THREE.Vector3(1, 1, 1);
    const mat = new THREE.Matrix4();

    for (let i = 0; i < branches.length; i++) {
      const b = branches[i];
      const cyl = new THREE.CylinderGeometry(
        b.radiusTop,
        b.radiusBottom,
        b.length,
        7,
        1,
        false
      );
      posVec.set(b.position[0], b.position[1], b.position[2]);
      quat.set(b.quaternion[0], b.quaternion[1], b.quaternion[2], b.quaternion[3]);
      mat.compose(posVec, quat, scaleVec);
      cyl.applyMatrix4(mat);
      parts.push(cyl);
    }

    const merged = mergeGeometries(parts, false);
    for (let i = 0; i < parts.length; i++) {
      parts[i].dispose();
    }
    merged?.computeBoundingSphere();
    return merged;
  }, [branches]);

  useEffect(() => {
    return () => {
      mergedBranchesGeo?.dispose();
    };
  }, [mergedBranchesGeo]);

  // GPU-driven botanical leaf material using fast Lambert shading (slashes alpha-cutout fragment cost!)
  const leafMaterial = useMemo(() => {
    const mat = new THREE.MeshLambertMaterial({
      map: textures.leafSprig,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
    });
    const timeUniform = windTimeUniformRef.current;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = timeUniform;
      shader.vertexShader =
        'uniform float uWindTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 instOrigin = instanceMatrix[3].xyz;
            float leafPhase = instOrigin.x * 0.45 + instOrigin.z * 0.37 + instOrigin.y * 0.25;
            float sway = sin(uWindTime * 1.15 + leafPhase) * 0.085;
            float flutter = cos(uWindTime * 1.7 + leafPhase * 1.4) * 0.045;
            transformed.x += sway * (0.45 + transformed.y * 0.45);
            transformed.y += flutter * 0.25;
            transformed.z += flutter * 0.35;
          #endif
          `
        );
    };
    mat.customProgramCacheKey = () => 'teastreet-gpu-wind-foliage-lambert-v2';
    return mat;
  }, [textures.leafSprig]);

  useEffect(() => {
    return () => {
      leafMaterial.dispose();
    };
  }, [leafMaterial]);

  // Initialize leaf instance matrices & natural botanical green color variation ONCE on mount
  useEffect(() => {
    const mesh = leafInstRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const deepForest = new THREE.Color('#3b6e28');
    const midCanopy = new THREE.Color('#568f36');
    const sunlitLeaf = new THREE.Color('#74a842');
    const warmLowerLeaf = new THREE.Color('#869a3c');

    leaves.forEach((lf, i) => {
      dummy.position.copy(lf.position);
      dummy.rotation.copy(lf.rotation);
      dummy.scale.setScalar(lf.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      // Rich natural green chlorophyll variation (deep interior -> sunlit canopy -> gentle warm-green lower boughs)
      const ratio = (i % 7) / 6;
      color.copy(deepForest).lerp(midCanopy, ratio);
      if (i % 5 === 0) {
        color.lerp(sunlitLeaf, 0.38);
      }
      if (lf.warmTint > 0.08) {
        color.lerp(warmLowerLeaf, lf.warmTint * 0.35);
      }
      mesh.setColorAt(i, color);
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [leaves]);

  // Single uniform float write per frame driving BOTH tree canopies & all 27 tropical plant clusters on GPU!
  useFrame(({ clock }) => {
    if (performanceManager.tabHidden) return;
    const t = sceneState.reducedMotion ? 0 : clock.getElapsedTime();
    windTimeUniformRef.current.value = t;
    sharedPlantWindTime.value = t;
  });

  // Two crossed planes per botanical leaf sprig so foliage has full 3D volume from every angle
  const crossedLeafGeo = useMemo(() => {
    const g1 = new THREE.PlaneGeometry(1.15, 1.15);
    const g2 = new THREE.PlaneGeometry(1.15, 1.15);
    g2.rotateY(Math.PI * 0.48);
    g2.rotateZ(0.18);

    const p1 = g1.attributes.position.array as Float32Array;
    const p2 = g2.attributes.position.array as Float32Array;
    const n1 = g1.attributes.normal.array as Float32Array;
    const n2 = g2.attributes.normal.array as Float32Array;
    const u1 = g1.attributes.uv.array as Float32Array;
    const u2 = g2.attributes.uv.array as Float32Array;
    const i1 = g1.index!.array;
    const i2 = g2.index!.array;

    const merged = new THREE.BufferGeometry();
    const pos = new Float32Array(p1.length + p2.length);
    pos.set(p1, 0);
    pos.set(p2, p1.length);

    const norm = new Float32Array(n1.length + n2.length);
    norm.set(n1, 0);
    norm.set(n2, n1.length);

    const uv = new Float32Array(u1.length + u2.length);
    uv.set(u1, 0);
    uv.set(u2, u1.length);

    const vOffset = p1.length / 3;
    const idx = new Uint16Array(i1.length + i2.length);
    idx.set(i1, 0);
    for (let k = 0; k < i2.length; k++) {
      idx[i1.length + k] = i2[k] + vOffset;
    }

    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.setIndex(new THREE.BufferAttribute(idx, 1));
    g1.dispose();
    g2.dispose();
    return merged;
  }, []);

  useEffect(() => {
    return () => crossedLeafGeo.dispose();
  }, [crossedLeafGeo]);

  return (
    <group name="natural-environment">
      {/* Extended exterior ground plane so outdoor perimeter blends cleanly into horizon fog */}
      <mesh
        position={[0, -0.04, -10]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        userData={{ envGround: true }}
      >
        <planeGeometry args={[150, 150]} />
        <meshStandardMaterial color="#101319" roughness={0.95} metalness={0.02} />
      </mesh>

      {/* Single merged static draw call for all 363 tapered tree trunks, primary boughs & twigs */}
      {mergedBranchesGeo && (
        <mesh
          name="tree-branches-merged"
          geometry={mergedBranchesGeo}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={textures.barkColor}
            bumpMap={textures.barkBump}
            bumpScale={0.03}
            roughness={0.92}
            metalness={0.02}
          />
        </mesh>
      )}

      {/* Instanced volumetric botanical leaf sprigs with GPU vertex-shader breeze motion */}
      <instancedMesh
        ref={leafInstRef}
        args={[crossedLeafGeo, leafMaterial, leaves.length]}
      />
    </group>
  );
});
