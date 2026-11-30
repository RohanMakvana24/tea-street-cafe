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
  scale: THREE.Vector3;
  species: TreeSpecies | 'vine';
  warmTint: number;
}

const TREE_PROFILES = {
  ficus: { limbs: 7, sprigs: 7, rise: 0.24, leafWidth: 1.2, leafLength: 0.78, color: '#84a34f', tile: 1 },
  neem: { limbs: 5, sprigs: 5, rise: 0.34, leafWidth: 0.72, leafLength: 1.12, color: '#859e59', tile: 0 },
  almond: { limbs: 6, sprigs: 5, rise: 0.14, leafWidth: 1.42, leafLength: 0.93, color: '#a4a35b', tile: 2 },
} as const;

type TreeSpecies = keyof typeof TREE_PROFILES;

interface TreeSpec {
  species: TreeSpecies;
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
    const leafRand = makeRand(spec.seed + 8431);
    const base = new THREE.Vector3(...spec.base);
    const profile = TREE_PROFILES[spec.species];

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
    const baseRadius = (0.075 + spec.height * 0.019) * (spec.species === 'ficus' ? 1.38 : 1);
    for (let s = 0; s < 3; s++) {
      pushSegment(
        trunkPts[s],
        trunkPts[s + 1],
        baseRadius * (1 - s * 0.2),
        baseRadius * (1 - (s + 1) * 0.2)
      );
    }

    if (spec.species === 'ficus') {
      for (const side of [-1, 1]) {
        const root = base.clone().add(new THREE.Vector3(side * 0.25, 0, side * 0.13));
        const bend = trunkPts[1].clone().add(new THREE.Vector3(side * 0.21, 0.05, side * 0.1));
        pushSegment(root, bend, baseRadius * 0.62, baseRadius * 0.42);
        pushSegment(bend, trunkPts[2], baseRadius * 0.42, baseRadius * 0.22);
      }
    }

    for (let m = 0; m < profile.limbs; m++) {
      const crownStart = spec.species === 'almond' && m % 2 === 0
        ? trunkPts[2].clone().lerp(trunkPts[3], 0.65)
        : trunkPts[3];
      const azimuth =
        (m / profile.limbs) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      // Bias front hero trees slightly toward the entrance arch so leafy boughs frame the top corners
      const inwardBiasX = spec.leanX * 0.65;
      const limbLen = spec.canopySpread * (0.68 + rand() * 0.42);
      const midPt = new THREE.Vector3(
        crownStart.x + Math.cos(azimuth) * limbLen * 0.55 + inwardBiasX * 0.35,
        crownStart.y + spec.height * (profile.rise * 0.72 + rand() * 0.11),
        crownStart.z + Math.sin(azimuth) * limbLen * 0.55 + spec.leanZ * 0.25
      );
      const endPt = new THREE.Vector3(
        midPt.x + Math.cos(azimuth) * limbLen * 0.62 + inwardBiasX * 0.45,
        midPt.y + spec.height * (profile.rise * 0.42 + rand() * 0.1),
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

        // Each leaf stem starts on the woody twig, with alternating directions along it.
        for (let k = 0; k < profile.sprigs; k++) {
          const along = 0.12 + 0.78 * k / (profile.sprigs - 1);
          const position = anchor.clone().lerp(twigTip, along);
          const side = k % 2 === 0 ? -1 : 1;
          const direction = subAngle + side * (0.45 + leafRand() * 0.85);
          const heightFactor = THREE.MathUtils.clamp(1 - (position.y - 3.6) / 4.2, 0, 1);
          const scale = 0.56 + leafRand() * 0.32;
          leaves.push({
            position,
            species: spec.species,
            rotation: new THREE.Euler(
              0.62 + leafRand() * 0.65,
              Math.PI / 2 - direction,
              (leafRand() - 0.5) * 0.42,
              'YXZ'
            ),
            scale: new THREE.Vector3(scale * profile.leafWidth, scale * profile.leafLength, scale * profile.leafWidth),
            warmTint: heightFactor * spec.warmUnderlit,
          });
        }
      }
    }
  }

  // Climbers start in the front planters and follow the concrete beside the gates.
  for (const { x, height, seed } of [
    { x: -3.66, height: 3.78, seed: 901 },
    { x: 3.59, height: 3.26, seed: 1197 },
    { x: -7.88, height: 2.78, seed: 1431 },
  ]) {
    const rand = makeRand(seed);
    for (const shoot of [-1, 1]) {
      let previous = new THREE.Vector3(x, 0.91, 0.38);
      for (let step = 1; step <= 13; step++) {
        const t = step / 13;
        const point = new THREE.Vector3(
          x + shoot * (t * 0.29 + Math.sin(t * 9 + seed) * t * 0.12),
          0.91 + (height - 0.91) * t * (shoot < 0 ? 0.88 : 1),
          0.11 + 0.27 * (1 - t) ** 3 + 0.035 * Math.sin(t * 13)
        );
        pushSegment(previous, point, 0.022 - t * 0.01, 0.02 - t * 0.011);
        const direction = step % 2 === 0 ? -1 : 1;
        const scale = 0.23 + rand() * 0.12;
        leaves.push({
          position: previous.clone().lerp(point, 0.65),
          rotation: new THREE.Euler(-0.15 + rand() * 0.28, shoot * 0.36, direction * (0.7 + rand() * 0.65)),
          scale: new THREE.Vector3(scale, scale, scale),
          species: 'vine',
          warmTint: 0.22,
        });
        previous = point;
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
    ...[-1, 1].flatMap((side) => [0, 1, 2].map((i): TreeSpec => ({
      species: i === 1 ? 'neem' : side < 0 ? 'ficus' : 'almond',
      base: [side * (4.55 + i * 1.52), 0, side > 0 && i === 2 ? -1.9 : 0.66 - (i % 2) * 1.4],
      height: i === 2 ? 2.55 : i === 1 ? 6.05 : side < 0 ? 4.45 : 5.15,
      leanX: -side * (i === 0 ? 0.34 : 0.23),
      leanZ: 0.22,
      canopySpread: i === 2 ? 0.82 : i === 1 ? 1.35 : side < 0 ? 1.75 : 2.05,
      seed: 302 + side * 85 + i * 47,
      warmUnderlit: 1,
    }))),
    ...Array.from({ length: 13 }, (_, i): TreeSpec => ({
      species: i % 3 === 0 ? 'almond' : i % 3 === 1 ? 'neem' : 'ficus',
      base: [7.36, 0.44, -3 - i * 2.35] as [number, number, number],
      height: [2.35, 4.4, 5.85][i % 3],
      leanX: [-0.42, -0.67, -1.02][i % 3],
      leanZ: (i % 2 ? 1 : -1) * 0.38,
      canopySpread: [0.84, 1.45, 1.82][i % 3],
      seed: 457 + i * 79,
      warmUnderlit: 0.82,
    })),
    ...Array.from({ length: 7 }, (_, i): TreeSpec => ({
      species: i % 2 === 0 ? 'neem' : 'ficus',
      base: [[-7.2, -5.65, -4.15, 2.8, 4.15, 5.65, 7.2][i], 0.23, -34.85] as [number, number, number],
      height: 4.5 + (i % 3) * 0.56,
      leanX: 0.28,
      leanZ: 0.65,
      canopySpread: 1.8,
      seed: 1601 + i * 113,
      warmUnderlit: 0.35,
    })),
    ...([
      [-31, 16.4, 1.05],
      [-16.5, 16.4, 0.95],
      [-3.5, 16.5, 0.92],
      [14.2, 16.8, 0.88],
      [34.5, 16.4, 1],
      [18.55, -12.8, 1.08],
    ] as const).map(([x, z, scale], i): TreeSpec => ({
      species: i % 3 === 0 ? 'almond' : i % 3 === 1 ? 'neem' : 'ficus',
      base: [x, 0.09, z] as [number, number, number],
      height: 5.05 * scale,
      leanX: i % 2 === 0 ? 0.3 : -0.35,
      leanZ: 0.2,
      canopySpread: 1.62 * scale,
      seed: 2411 + i * 163,
      warmUnderlit: 0.25,
    })),
  ], []);

  const { branches, leaves } = useMemo(
    () => buildTreeForestData(treeSpecs),
    [treeSpecs]
  );

  // Merge all tapered tree trunk/limb/twig cylinders into ONE single static BufferGeometry draw call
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
        'uniform float uWindTime;\nattribute float foliageTile;\n' +
        shader.vertexShader.replace(
          '#include <uv_vertex>',
          `
          #include <uv_vertex>
          #ifdef USE_MAP
            vec2 atlasTile = vec2(mod(foliageTile, 2.0), 1.0 - floor(foliageTile * 0.5));
            vMapUv = (vMapUv + atlasTile) * 0.5;
          #endif
          `
        ).replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 instOrigin = instanceMatrix[3].xyz;
            float leafPhase = instOrigin.x * 0.45 + instOrigin.z * 0.37 + instOrigin.y * 0.25;
            float sway = sin(uWindTime * 1.15 + leafPhase) * 0.085;
            float flutter = cos(uWindTime * 1.7 + leafPhase * 1.4) * 0.045;
            float tipWeight = max(0.0, transformed.y);
            transformed.x += sway * tipWeight;
            transformed.y += flutter * 0.25 * tipWeight;
            transformed.z += flutter * 0.35 * tipWeight;
          #endif
          `
        );
    };
    mat.customProgramCacheKey = () => 'teastreet-gpu-wind-foliage-lambert-v4';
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
    const deepForest = new THREE.Color('#4b622f');
    const canopyColors = {
      ficus: new THREE.Color(TREE_PROFILES.ficus.color),
      neem: new THREE.Color(TREE_PROFILES.neem.color),
      almond: new THREE.Color(TREE_PROFILES.almond.color),
      vine: new THREE.Color('#adc66a'),
    };
    const sunlitLeaf = new THREE.Color('#9ab76e');
    const warmLowerLeaf = new THREE.Color('#9b9d62');

    leaves.forEach((lf, i) => {
      dummy.position.copy(lf.position);
      dummy.rotation.copy(lf.rotation);
      dummy.scale.copy(lf.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      // Rich natural green chlorophyll variation (deep interior -> sunlit canopy -> gentle warm-green lower boughs)
      const ratio = (i % 7) / 6;
      color.copy(deepForest).lerp(canopyColors[lf.species], 0.3 + ratio * 0.7);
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
    const size = 1.15;
    // The painted stem begins 8 pixels above the bottom of the 256px texture.
    const g1 = new THREE.PlaneGeometry(size, size).translate(0, size * (0.5 - 8 / 256), 0);
    const g2 = g1.clone().rotateY(Math.PI * 0.48);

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
    merged.setAttribute('foliageTile', new THREE.InstancedBufferAttribute(
      Float32Array.from(leaves, (leaf) => leaf.species === 'vine' ? 3 : TREE_PROFILES[leaf.species].tile),
      1
    ));
    g1.dispose();
    g2.dispose();
    return merged;
  }, [leaves]);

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

      {/* Single merged static draw call for all tapered tree trunks, primary boughs & twigs */}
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
