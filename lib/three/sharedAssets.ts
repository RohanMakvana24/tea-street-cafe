'use client';

import * as THREE from 'three';

/**
 * Shared lazily-created GPU BufferGeometry and Material pools.
 * Eliminates duplicate GPU buffer uploads and shader program permutations across
 * repeated architectural, botanical, furniture, and streetscape components.
 */
interface SharedPlantGeometries {
  broadLeaf: THREE.BufferGeometry;
  fernLeaf: THREE.BufferGeometry;
  leafMaterial: THREE.MeshLambertMaterial;
}

let plantPool: SharedPlantGeometries | null = null;

function createSculptedLeafGeometry(variant: 'broad' | 'fern'): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.3, 1.0, 2, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // -0.5 to +0.5
    const t = y + 0.5; // 0 at stem base, 1 at pointed tip
    const widthProfile =
      t < 0.14
        ? 0.08 + t * 0.4
        : variant === 'broad'
          ? Math.sin(Math.pow((t - 0.1) / 0.9, 0.72) * Math.PI) * 1.18
          : Math.sin(Math.pow((t - 0.1) / 0.9, 0.65) * Math.PI) * 0.56;
    pos.setX(i, x * widthProfile);
    pos.setY(i, t * (variant === 'broad' ? 1.12 : 0.86));
    const arch = Math.pow(t, 1.85) * (variant === 'broad' ? 0.42 : 0.32);
    const fold = Math.abs(x) * 0.24 * Math.sin(t * Math.PI);
    pos.setZ(i, arch - fold);
  }
  geo.computeVertexNormals();
  return geo;
}

export const sharedPlantWindTime = { value: 0 };

export function getSharedPlantAssets(): SharedPlantGeometries {
  if (!plantPool) {
    const leafMaterial = new THREE.MeshLambertMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
    });
    leafMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uPlantWindTime = sharedPlantWindTime;
      shader.vertexShader =
        'uniform float uPlantWindTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          #ifdef USE_INSTANCING
            vec4 worldOrigin = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            float pPhase = worldOrigin.x * 1.13 + worldOrigin.z * 0.91;
            float tipWeight = clamp(transformed.y, 0.0, 1.2);
            transformed.x += sin(uPlantWindTime * 1.15 + pPhase) * 0.026 * tipWeight;
            transformed.z += cos(uPlantWindTime * 0.9 + pPhase * 1.3) * 0.02 * tipWeight;
          #endif
          `
        );
    };
    leafMaterial.customProgramCacheKey = () => 'teastreet-gpu-plant-sway-lambert-v2';

    plantPool = {
      broadLeaf: createSculptedLeafGeometry('broad'),
      fernLeaf: createSculptedLeafGeometry('fern'),
      leafMaterial,
    };
  }
  return plantPool;
}

/** Shared common unit geometries & architectural materials reused across the café & streetscape */
interface SharedSceneMaterials {
  unitBox: THREE.BoxGeometry;
  unitPlane: THREE.PlaneGeometry;
  unitCylinder12: THREE.CylinderGeometry;
  matteBlackSteel: THREE.MeshStandardMaterial;
  brushedDarkSteel: THREE.MeshStandardMaterial;
  warmAmberLed: THREE.MeshStandardMaterial;
  lanternBronze: THREE.MeshStandardMaterial;
  lanternRibBronze: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  roadDashMat: THREE.MeshStandardMaterial;
  zebraStripeMat: THREE.MeshStandardMaterial;
}

let commonPool: SharedSceneMaterials | null = null;

export function getSharedSceneAssets(): SharedSceneMaterials {
  if (!commonPool) {
    commonPool = {
      unitBox: new THREE.BoxGeometry(1, 1, 1),
      unitPlane: new THREE.PlaneGeometry(1, 1),
      unitCylinder12: new THREE.CylinderGeometry(1, 1, 1, 12),
      matteBlackSteel: new THREE.MeshStandardMaterial({
        color: '#15171b',
        metalness: 0.84,
        roughness: 0.32,
      }),
      brushedDarkSteel: new THREE.MeshStandardMaterial({
        color: '#1f2228',
        metalness: 0.88,
        roughness: 0.26,
      }),
      warmAmberLed: new THREE.MeshStandardMaterial({
        color: '#fff4db',
        emissive: '#f5a538',
        emissiveIntensity: 1.85,
        toneMapped: false,
      }),
      lanternBronze: new THREE.MeshStandardMaterial({
        color: '#3c2b1c',
        metalness: 0.82,
        roughness: 0.32,
      }),
      lanternRibBronze: new THREE.MeshStandardMaterial({
        color: '#2b2016',
        metalness: 0.84,
        roughness: 0.3,
      }),
      lanternGlow: new THREE.MeshStandardMaterial({
        color: '#fff4db',
        emissive: '#f2a238',
        emissiveIntensity: 1.65,
        roughness: 0.28,
        toneMapped: false,
      }),
      roadDashMat: new THREE.MeshStandardMaterial({
        color: '#babec4',
        roughness: 0.88,
        metalness: 0.02,
      }),
      zebraStripeMat: new THREE.MeshStandardMaterial({
        color: '#c8ccd2',
        roughness: 0.86,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    };
  }
  return commonPool;
}
