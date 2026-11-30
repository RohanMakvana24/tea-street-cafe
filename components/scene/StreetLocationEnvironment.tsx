'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TextureBundle } from '@/lib/three/textures';
import { sceneState } from '@/lib/three/sceneState';
import { performanceManager } from '@/lib/three/performanceManager';
import { getSharedSceneAssets } from '@/lib/three/sharedAssets';

interface StreetLocationEnvironmentProps {
  textures: TextureBundle;
  isSoftwareGl?: boolean;
}

interface UrbanBuildingSpec {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  floors: number;
  wallColor: string;
  accentColor: string;
  faceDir: 'south' | 'north' | 'west' | 'east';
  hasGroundShops: boolean;
  seed: number;
}

interface StreetLampSpec {
  x: number;
  z: number;
  rotY: number;
}

interface VehicleSpec {
  kind: 'car' | 'scooter';
  axis: 'x' | 'z';
  lanePos: number;
  dir: 1 | -1;
  speed: number;
  initialOffset: number;
  spanMin: number;
  spanMax: number;
  bodyColor: string;
}

interface PedestrianSpec {
  axis: 'x' | 'z';
  lanePos: number;
  dir: 1 | -1;
  speed: number;
  initialOffset: number;
  spanMin: number;
  spanMax: number;
  shirtColor: string;
  phase: number;
}

/** Deterministic PRNG for repeatable architectural window lighting & foliage variation */
function makeRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Soft procedural warm radial glow pool texture for streetlamp asphalt pools & car headlight washes */
function createGroundPoolTexture(innerHex: string, midHex: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
    grad.addColorStop(0, innerHex);
    grad.addColorStop(0.42, midHex);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface BoxInstanceSpec {
  pos: [number, number, number];
  rotY?: number;
  scale: [number, number, number];
  color?: string;
}

/**
 * Cross-Building Instanced Renderer for all 13 Indian Urban Mixed-Use Buildings:
 * Preserves 100% of architectural detail (plastered concrete masses, plinths, floor cornices,
 * rooftop parapets, stair cabins, overhead water tanks, ground shopframes, rolling shutters,
 * lit shopfronts, upper balconies/railings, window frames, chajja lintels, and lit/dark glass)
 * while reducing ~500+ individual draw calls down to 9 InstancedMeshes!
 */
function InstancedUrbanBuildings({
  buildings,
  textures,
}: {
  buildings: UrbanBuildingSpec[];
  textures: TextureBundle;
}) {
  const shared = useMemo(() => getSharedSceneAssets(), []);
  const wallRef = useRef<THREE.InstancedMesh>(null);
  const accentRef = useRef<THREE.InstancedMesh>(null);
  const darkMetalRef = useRef<THREE.InstancedMesh>(null);
  const concreteTrimRef = useRef<THREE.InstancedMesh>(null);
  const tankRef = useRef<THREE.InstancedMesh>(null);
  const litGlassRef = useRef<THREE.InstancedMesh>(null);
  const darkGlassRef = useRef<THREE.InstancedMesh>(null);
  const shutterRef = useRef<THREE.InstancedMesh>(null);

  const batches = useMemo(() => {
    const walls: BoxInstanceSpec[] = [];
    const accents: BoxInstanceSpec[] = [];
    const darkMetal: BoxInstanceSpec[] = [];
    const concreteTrim: BoxInstanceSpec[] = [];
    const tanks: BoxInstanceSpec[] = [];
    const litGlass: BoxInstanceSpec[] = [];
    const darkGlass: BoxInstanceSpec[] = [];
    const shutters: BoxInstanceSpec[] = [];

    const floorH = 3.05;
    const parapetH = 0.72;
    const warmTones = ['#d29a53', '#b88346', '#e0b16c', '#9d7648'];

    for (const spec of buildings) {
      const rand = makeRand(spec.seed);
      const totalH = spec.floors * floorH;
      const facadeRotY =
        spec.faceDir === 'south'
          ? 0
          : spec.faceDir === 'north'
            ? Math.PI
            : spec.faceDir === 'east'
              ? Math.PI / 2
              : -Math.PI / 2;
      const cosF = Math.cos(facadeRotY);
      const sinF = Math.sin(facadeRotY);
      const faceHalfDist =
        spec.faceDir === 'south' || spec.faceDir === 'north'
          ? spec.depth / 2
          : spec.width / 2;
      const faceWidth =
        spec.faceDir === 'south' || spec.faceDir === 'north'
          ? spec.width
          : spec.depth;

      const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
        spec.x + lx * cosF + lz * sinF,
        ly,
        spec.z - lx * sinF + lz * cosF,
      ];

      // Main plastered concrete mass + rooftop stair headroom
      walls.push({
        pos: [spec.x, totalH / 2, spec.z],
        scale: [spec.width, totalH, spec.depth],
        color: spec.wallColor,
      });
      walls.push({
        pos: [spec.x - spec.width * 0.22, totalH + 1.15, spec.z - spec.depth * 0.18],
        scale: [2.3, 2.2, 2.1],
        color: spec.wallColor,
      });

      // Plinth band + rooftop parapet + recessed roof slab
      accents.push({
        pos: [spec.x, 1.52, spec.z],
        scale: [spec.width + 0.08, 3.04, spec.depth + 0.08],
        color: spec.accentColor,
      });
      accents.push({
        pos: [spec.x, totalH + parapetH / 2, spec.z],
        scale: [spec.width + 0.12, parapetH, spec.depth + 0.12],
        color: spec.accentColor,
      });
      accents.push({
        pos: [spec.x, totalH + 0.06, spec.z],
        scale: [spec.width - 0.45, 0.12, spec.depth - 0.45],
        color: '#8b8780',
      });

      // Floor slab cornices
      for (let i = 0; i < spec.floors; i++) {
        concreteTrim.push({
          pos: [spec.x, (i + 1) * floorH, spec.z],
          scale: [spec.width + 0.34, 0.16, spec.depth + 0.34],
        });
      }

      // Rooftop water tank
      tanks.push({
        pos: [spec.x + spec.width * 0.24, totalH + 0.92, spec.z - spec.depth * 0.2],
        scale: [0.58, 1.25, 0.58],
      });

      // Ground shopfront bays
      if (spec.hasGroundShops) {
        const count = Math.max(2, Math.floor((faceWidth - 1.2) / 3.4));
        const step = (faceWidth - 1.4) / count;
        for (let i = 0; i < count; i++) {
          const offset = -((count - 1) / 2) * step + i * step;
          const bw = Math.min(2.65, step - 0.55);
          const openGlow = (spec.seed + i) % 3 === 0;
          darkMetal.push({
            pos: toWorld(offset, 1.38, faceHalfDist + 0.05),
            rotY: facadeRotY,
            scale: [bw + 0.16, 2.38, 0.08],
          });
          concreteTrim.push({
            pos: toWorld(offset, 1.38 + 1.36, faceHalfDist + 0.33),
            rotY: facadeRotY,
            scale: [bw + 0.36, 0.12, 0.62],
          });
          if (openGlow) {
            litGlass.push({
              pos: toWorld(offset, 1.38, faceHalfDist + 0.095),
              rotY: facadeRotY,
              scale: [bw, 2.22, 1],
              color: '#c28b45',
            });
          } else {
            shutters.push({
              pos: toWorld(offset, 1.38, faceHalfDist + 0.095),
              rotY: facadeRotY,
              scale: [bw, 2.22, 1],
            });
          }
        }
      }

      // Upper-floor balconies
      if (spec.floors >= 2) {
        for (let flIdx = 0; flIdx < spec.floors - 1; flIdx++) {
          const by = (flIdx + 1) * floorH + 0.1;
          concreteTrim.push({
            pos: toWorld(0, by, faceHalfDist + 0.34),
            rotY: facadeRotY,
            scale: [faceWidth * 0.72, 0.14, 0.68],
          });
          darkMetal.push({
            pos: toWorld(0, by + 0.48, faceHalfDist + 0.64),
            rotY: facadeRotY,
            scale: [faceWidth * 0.72, 0.06, 0.05],
          });
          accents.push({
            pos: toWorld(0, by + 0.22, faceHalfDist + 0.64),
            rotY: facadeRotY,
            scale: [faceWidth * 0.72, 0.36, 0.06],
            color: spec.accentColor,
          });
        }
      }

      // Upper-story window bays
      const cols = Math.max(2, Math.floor((faceWidth - 1.4) / 2.65));
      const spacing = (faceWidth - 1.6) / cols;
      for (let fl = 1; fl < spec.floors; fl++) {
        const wy = fl * floorH + 1.55;
        for (let c = 0; c < cols; c++) {
          const offset = -((cols - 1) / 2) * spacing + c * spacing;
          const lit = rand() < 0.36;
          const warmHex = warmTones[Math.floor(rand() * warmTones.length)];
          darkMetal.push({
            pos: toWorld(offset, wy, faceHalfDist + 0.03),
            rotY: facadeRotY,
            scale: [1.5, 1.44, 0.08],
          });
          concreteTrim.push({
            pos: toWorld(offset, wy + 0.78, faceHalfDist + 0.17),
            rotY: facadeRotY,
            scale: [1.68, 0.08, 0.34],
          });
          if (lit) {
            litGlass.push({
              pos: toWorld(offset, wy, faceHalfDist + 0.078),
              rotY: facadeRotY,
              scale: [1.38, 1.32, 1],
              color: warmHex,
            });
          } else {
            darkGlass.push({
              pos: toWorld(offset, wy, faceHalfDist + 0.078),
              rotY: facadeRotY,
              scale: [1.38, 1.32, 1],
            });
          }
        }
      }
    }

    return {
      walls,
      accents,
      darkMetal,
      concreteTrim,
      tanks,
      litGlass,
      darkGlass,
      shutters,
    };
  }, [buildings]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    const fillMesh = (
      mesh: THREE.InstancedMesh | null,
      items: BoxInstanceSpec[],
      useColor: boolean
    ) => {
      if (!mesh) return;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        dummy.position.set(it.pos[0], it.pos[1], it.pos[2]);
        dummy.rotation.set(0, it.rotY ?? 0, 0);
        dummy.scale.set(it.scale[0], it.scale[1], it.scale[2]);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (useColor && it.color) {
          col.set(it.color);
          mesh.setColorAt(i, col);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (useColor && mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
      mesh.computeBoundingSphere();
    };

    fillMesh(wallRef.current, batches.walls, true);
    fillMesh(accentRef.current, batches.accents, true);
    fillMesh(darkMetalRef.current, batches.darkMetal, false);
    fillMesh(concreteTrimRef.current, batches.concreteTrim, false);
    fillMesh(tankRef.current, batches.tanks, false);
    fillMesh(litGlassRef.current, batches.litGlass, true);
    fillMesh(darkGlassRef.current, batches.darkGlass, false);
    fillMesh(shutterRef.current, batches.shutters, false);
  }, [batches]);

  return (
    <group name="urban-buildings-instanced">
      <instancedMesh
        ref={wallRef}
        args={[shared.unitBox, undefined, batches.walls.length]}
        receiveShadow
      >
        <meshStandardMaterial
          map={textures.plasterColor}
          bumpMap={textures.concreteBump}
          bumpScale={0.022}
          roughnessMap={textures.concreteRoughness}
          roughness={0.86}
          metalness={0.02}
          envMapIntensity={0.45}
        />
      </instancedMesh>
      <instancedMesh
        ref={accentRef}
        args={[shared.unitBox, undefined, batches.accents.length]}
        receiveShadow
      >
        <meshStandardMaterial
          map={textures.plasterColor}
          bumpMap={textures.concreteBump}
          bumpScale={0.016}
          roughness={0.84}
          metalness={0.03}
          envMapIntensity={0.42}
        />
      </instancedMesh>
      <instancedMesh
        ref={darkMetalRef}
        args={[shared.unitBox, undefined, batches.darkMetal.length]}
      >
        <meshStandardMaterial
          color="#4c3f35"
          roughness={0.44}
          metalness={0.45}
          envMapIntensity={0.65}
        />
      </instancedMesh>
      <instancedMesh
        ref={concreteTrimRef}
        args={[shared.unitBox, undefined, batches.concreteTrim.length]}
        receiveShadow
      >
        <meshStandardMaterial
          color="#b9b4aa"
          roughness={0.86}
          metalness={0.02}
          envMapIntensity={0.38}
        />
      </instancedMesh>
      <instancedMesh
        ref={tankRef}
        args={[shared.unitCylinder12, undefined, batches.tanks.length]}
      >
        <meshStandardMaterial color="#6d747d" roughness={0.55} metalness={0.08} />
      </instancedMesh>
      <instancedMesh
        ref={litGlassRef}
        args={[shared.unitPlane, undefined, batches.litGlass.length]}
        userData={{ lightGroup: 'window' }}
      >
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
      <instancedMesh
        ref={darkGlassRef}
        args={[shared.unitPlane, undefined, batches.darkGlass.length]}
      >
        <meshStandardMaterial
          color="#4a647a"
          roughness={0.14}
          metalness={0.62}
          envMapIntensity={1.15}
        />
      </instancedMesh>
      <instancedMesh
        ref={shutterRef}
        args={[shared.unitPlane, undefined, batches.shutters.length]}
      >
        <meshStandardMaterial
          color="#8f959c"
          roughness={0.58}
          metalness={0.48}
          envMapIntensity={0.75}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * Composite multi-part night car (chassis, tapered greenhouse, dark glass, 4 wheels,
 * warm twin headlights, crisp red taillights, and soft headlight asphalt wash).
 */
function NightUrbanCar({
  bodyColor,
  headlightTex,
}: {
  bodyColor: string;
  headlightTex: THREE.CanvasTexture;
}) {
  return (
    <group>
      {/* Lower body hull */}
      <mesh position={[0, 0.44, 0]}>
        <boxGeometry args={[1.68, 0.48, 3.85]} />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.65}
          roughness={0.34}
        />
      </mesh>
      {/* Upper cabin greenhouse */}
      <mesh position={[0, 0.86, -0.14]}>
        <boxGeometry args={[1.44, 0.42, 1.95]} />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.62}
          roughness={0.36}
        />
      </mesh>
      {/* Dark tinted front/rear/side glass strip */}
      <mesh position={[0, 0.86, -0.14]}>
        <boxGeometry args={[1.47, 0.32, 1.82]} />
        <meshStandardMaterial
          color="#0e141f"
          metalness={0.82}
          roughness={0.18}
        />
      </mesh>
      {/* 4 Wheels */}
      {[
        [-0.82, 0.26, 1.18],
        [0.82, 0.26, 1.18],
        [-0.82, 0.26, -1.18],
        [0.82, 0.26, -1.18],
      ].map(([wx, wy, wz], idx) => (
        <mesh key={idx} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.26, 0.26, 0.18, 12]} />
          <meshStandardMaterial color="#121417" roughness={0.88} />
        </mesh>
      ))}
      {/* Twin warm LED headlights (+Z front) */}
      {[-0.56, 0.56].map((hx, idx) => (
        <mesh key={idx} position={[hx, 0.48, 1.935]} userData={{ lightGroup: 'streetlight' }}>
          <boxGeometry args={[0.32, 0.13, 0.04]} />
          <meshStandardMaterial
            color="#fff4da"
            emissive="#ffd788"
            emissiveIntensity={1.55}
            toneMapped={false}
          />
        </mesh>
      ))}
      {/* Twin red taillights (-Z rear) */}
      {[-0.58, 0.58].map((tx, idx) => (
        <mesh key={idx} position={[tx, 0.5, -1.935]} userData={{ lightGroup: 'streetlight' }}>
          <boxGeometry args={[0.34, 0.12, 0.04]} />
          <meshStandardMaterial
            color="#ff4c4c"
            emissive="#d92424"
            emissiveIntensity={1.38}
            toneMapped={false}
          />
        </mesh>
      ))}
      {/* Soft warm headlight throw pool on asphalt ahead */}
      <mesh
        position={[0, 0.025, 4.15]}
        rotation={[-Math.PI / 2, 0, 0]}
        userData={{ lightGroup: 'streetlight' }}
      >
        <planeGeometry args={[2.9, 4.6]} />
        <meshBasicMaterial
          map={headlightTex}
          transparent
          opacity={0.34}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** Composite multi-part Indian urban commuter scooter with rider silhouette */
function NightUrbanScooter({
  bodyColor,
  headlightTex,
  parked = false,
}: {
  bodyColor: string;
  headlightTex: THREE.CanvasTexture;
  parked?: boolean;
}) {
  return (
    <group>
      {/* Scooter body & front apron */}
      <mesh position={[0, 0.48, -0.1]}>
        <boxGeometry args={[0.46, 0.42, 1.42]} />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.5}
          roughness={0.38}
        />
      </mesh>
      <mesh position={[0, 0.78, 0.48]} rotation={[-0.22, 0, 0]}>
        <boxGeometry args={[0.36, 0.62, 0.16]} />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.5}
          roughness={0.38}
        />
      </mesh>
      {/* Front & rear wheels */}
      {[0.58, -0.58].map((wz, i) => (
        <mesh key={i} position={[0, 0.22, wz]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.22, 0.22, 0.11, 10]} />
          <meshStandardMaterial color="#131519" roughness={0.9} />
        </mesh>
      ))}
      {parked ? (
        <group>
          <mesh position={[0, 0.75, -0.26]}>
            <boxGeometry args={[0.39, 0.13, 0.63]} />
            <meshStandardMaterial color="#202126" roughness={0.86} />
          </mesh>
          <mesh position={[0, 1.06, 0.5]}>
            <boxGeometry args={[0.61, 0.06, 0.09]} />
            <meshStandardMaterial color="#24262a" roughness={0.82} />
          </mesh>
        </group>
      ) : <group>
      {/* Rider silhouette (torso + helmet) */}
      <mesh position={[0, 1.04, -0.08]} rotation={[0.14, 0, 0]}>
        <capsuleGeometry args={[0.17, 0.42, 4, 8]} />
        <meshStandardMaterial color="#252c38" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.46, 0.0]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial color="#1c212b" roughness={0.4} metalness={0.35} />
      </mesh>
      </group>}
      {/* Warm headlamp + red tail lamp */}
      <mesh position={[0, 0.96, 0.59]} userData={{ lightGroup: 'streetlight' }}>
        <boxGeometry args={[0.16, 0.11, 0.05]} />
        <meshStandardMaterial
          color="#fff4db"
          emissive="#ffd788"
          emissiveIntensity={parked ? 0 : 1.45}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.62, -0.82]} userData={{ lightGroup: 'streetlight' }}>
        <boxGeometry args={[0.16, 0.08, 0.04]} />
        <meshStandardMaterial
          color="#ff4848"
          emissive="#d62323"
          emissiveIntensity={parked ? 0 : 1.3}
          toneMapped={false}
        />
      </mesh>
      <mesh
        position={[0, 0.024, 2.4]}
        rotation={[-Math.PI / 2, 0, 0]}
        userData={{ lightGroup: 'streetlight' }}
      >
        <planeGeometry args={[1.6, 2.8]} />
        <meshBasicMaterial
          map={headlightTex}
          transparent
          opacity={0.28}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

// The front arterial stays on the X axis. Negative Z runs behind the caf?.
const NEIGHBORHOOD_ROADS: {
  name: string;
  width: number;
  points: [number, number][];
}[] = [
  {
    name: 'mahakali-temple-main-road',
    width: 6.2,
    points: [[15.2, 3.15], [14.6, -5], [13.1, -15], [12, -28], [10.9, -35.3], [6.2, -40.9], [-2.1, -41.1], [-19, -40.7], [-42, -40.7]],
  },
  {
    name: 'street-number-33',
    width: 5.1,
    points: [[14.6, -5], [18.8, -9.2], [23.8, -15.8], [27.1, -26.5], [30.2, -43]],
  },
  {
    name: 'chowk-connector',
    width: 5.7,
    points: [[14.7, -4.8], [18.3, -4.1], [21.8, -4.65], [23.2, -5.0]],
  },
  {
    name: 'tagore-road',
    width: 6.2,
    points: [[28.8, -6.2], [35.5, -9.5], [42.5, -15.7], [53.5, -26.1], [61, -34]],
  },
];

function makeRoadShape(points: [number, number][], width: number) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const left: THREE.Vector2[] = [];
  const right: THREE.Vector2[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const { x, z } = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    const dx = tangent.z * width / 2;
    const dz = -tangent.x * width / 2;
    left.push(new THREE.Vector2(x + dx, -(z + dz)));
    right.push(new THREE.Vector2(x - dx, -(z - dz)));
  }
  return new THREE.Shape([...left, ...right.reverse()]);
}

function NeighborhoodJunction({ textures }: { textures: TextureBundle }) {
  const roads = useMemo(() => NEIGHBORHOOD_ROADS.map(({ name, width, points }) => ({
    name,
    surface: makeRoadShape(points, width),
    shoulder: makeRoadShape(points, width + 0.62),
  })), []);
  return (
    <group name="gaurav-path-neighborhood">
      {roads.map(({ name, surface, shoulder }, i) => (
        <group key={name} name={name} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh position={[0, 0, 0.009 + i * 0.001]} receiveShadow>
            <shapeGeometry args={[shoulder]} />
            <meshStandardMaterial color="#55534d" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0, 0.018 + i * 0.001]} receiveShadow>
            <shapeGeometry args={[surface]} />
            <meshStandardMaterial color="#45474a" emissive="#1a1d22" emissiveIntensity={0.22} roughness={0.94} />
          </mesh>
        </group>
      ))}
      {([
        [19.3, -23.5, 5.8, 16, '#495045'],
        [36.1, -22.0, 9.0, 7.4, '#59544a'],
        [46.7, -29.1, 13.4, 12.9, '#545249'],
        [45.7, -3.2, 24.0, 7.6, '#605a4e'],
      ] as const).map(([x, z, width, depth, color]) => (
        <mesh key={x} position={[x, -0.013, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[width, depth]} />
          <meshStandardMaterial color={color} roughness={0.98} />
        </mesh>
      ))}
      <group name="rani-laxmibai-chowk" position={[28.0, 0, -4.8]}>
        <mesh position={[0, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[8.1, 64]} />
          <meshStandardMaterial map={textures.asphaltColor} roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.11, 0]} receiveShadow>
          <cylinderGeometry args={[3.55, 3.72, 0.22, 48]} />
          <meshStandardMaterial color="#bcb9af" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.23, 0]} receiveShadow>
          <cylinderGeometry args={[3.16, 3.26, 0.15, 48]} />
          <meshStandardMaterial color="#465438" roughness={0.98} />
        </mesh>
        <mesh position={[0, 0.027, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[4.02, 4.10, 64]} />
          <meshStandardMaterial color="#aaa79c" roughness={0.94} />
        </mesh>
        <mesh position={[0, 0.58, 0]} castShadow>
          <cylinderGeometry args={[0.95, 1.25, 0.57, 8]} />
          <meshStandardMaterial color="#c3b49c" roughness={0.82} />
        </mesh>
        <mesh position={[0, 1.13, 0]} castShadow>
          <boxGeometry args={[0.85, 0.55, 0.85]} />
          <meshStandardMaterial color="#a59682" roughness={0.86} />
        </mesh>
        <group rotation={[0, -0.4, 0]}>
          <mesh position={[0, 1.58, 0]} scale={[1.2, 0.66, 0.55]} castShadow>
            <sphereGeometry args={[0.59, 10, 7]} />
            <meshStandardMaterial color="#524a3c" roughness={0.73} />
          </mesh>
          <mesh position={[0.56, 1.96, 0]} rotation={[0, 0, -0.48]}>
            <capsuleGeometry args={[0.14, 0.42, 3, 8]} />
            <meshStandardMaterial color="#524a3c" roughness={0.73} />
          </mesh>
          <mesh position={[-0.09, 2.09, 0]}>
            <capsuleGeometry args={[0.17, 0.42, 3, 8]} />
            <meshStandardMaterial color="#524a3c" roughness={0.73} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * Realistic Indian urban evening streetscape extending seamlessly around the existing
 * TeaStreet Café (main arterial road, nearby urban intersection/chowk, raised footpaths,
 * 2-to-4-story commercial/residential buildings, instanced streetlights, roadside trees,
 * subtle animated traffic, and calm ambient sidewalk pedestrians).
 */
export const StreetLocationEnvironment = React.memo(function StreetLocationEnvironment({
  textures,
}: StreetLocationEnvironmentProps) {
  const lampPoleRef = useRef<THREE.InstancedMesh>(null);
  const lampArmRef = useRef<THREE.InstancedMesh>(null);
  const lampHeadRef = useRef<THREE.InstancedMesh>(null);
  const lampPoolInstRef = useRef<THREE.InstancedMesh>(null);
  const bollardRef = useRef<THREE.InstancedMesh>(null);
  const medianBlockRef = useRef<THREE.InstancedMesh>(null);
  const roadDashInstRef = useRef<THREE.InstancedMesh>(null);
  const zebraInstRef = useRef<THREE.InstancedMesh>(null);
  const roadTreeTrunkRef = useRef<THREE.InstancedMesh>(null);
  const roadTreeCanopyRef = useRef<THREE.InstancedMesh>(null);
  const trafficGroupRef = useRef<THREE.Group>(null);
  const pedestriansGroupRef = useRef<THREE.Group>(null);
  const vehicleRefs = useRef<Array<THREE.Group | null>>([]);
  const pedRefs = useRef<Array<THREE.Group | null>>([]);
  const shared = useMemo(() => getSharedSceneAssets(), []);

  // Procedural radial warm glow pools (streetlights + vehicle headlights)
  const { lampPoolTex, headlightTex } = useMemo(() => {
    const lTex = createGroundPoolTexture(
      'rgba(255, 198, 118, 0.52)',
      'rgba(235, 152, 62, 0.18)'
    );
    const hTex = createGroundPoolTexture(
      'rgba(255, 232, 184, 0.58)',
      'rgba(255, 200, 120, 0.14)'
    );
    return { lampPoolTex: lTex, headlightTex: hTex };
  }, []);

  useEffect(() => {
    return () => {
      lampPoolTex.dispose();
      headlightTex.dispose();
    };
  }, [lampPoolTex, headlightTex]);

  // Surrounding Indian urban buildings with realistic architectural plaster & stone palette
  // (warm cream, light beige, off-white, muted pastel yellow, soft terracotta, light grey cement, natural brown)
  const buildings = useMemo<UrbanBuildingSpec[]>(
    () => [
      // West neighboring commercial/residential block (left of TeaStreet along main road)
      {
        id: 'west-1',
        x: -18.5,
        z: -6.5,
        width: 9.6,
        depth: 11.4,
        floors: 3,
        wallColor: '#e6dcc8',
        accentColor: '#b97759',
        faceDir: 'south',
        hasGroundShops: true,
        seed: 401,
      },
      {
        id: 'west-2',
        x: -29.8,
        z: -7.2,
        width: 10.6,
        depth: 12.6,
        floors: 4,
        wallColor: '#e4d5a8',
        accentColor: '#9e8669',
        faceDir: 'south',
        hasGroundShops: true,
        seed: 509,
      },
      {
        id: 'west-3',
        x: -42.0,
        z: -6.8,
        width: 11.2,
        depth: 11.8,
        floors: 3,
        wallColor: '#cfd2d4',
        accentColor: '#8b9097',
        faceDir: 'south',
        hasGroundShops: true,
        seed: 617,
      },
      {
        id: 'west-rear',
        x: -22.5,
        z: -22.4,
        width: 13.4,
        depth: 11.0,
        floors: 4,
        wallColor: '#dcd2c0',
        accentColor: '#a89782',
        faceDir: 'east',
        hasGroundShops: false,
        seed: 709,
      },
      // Opposite side of main road (south side, x <= +9.5 so right aerial sightlines stay 100% open)
      {
        id: 'south-1',
        x: 2.2,
        z: 24.4,
        width: 11.2,
        depth: 9.8,
        floors: 2,
        wallColor: '#ebe6dc',
        accentColor: '#c27e5d',
        faceDir: 'north',
        hasGroundShops: true,
        seed: 811,
      },
      {
        id: 'south-2',
        x: -10.8,
        z: 24.8,
        width: 11.8,
        depth: 10.4,
        floors: 3,
        wallColor: '#dfd3bc',
        accentColor: '#9b7e65',
        faceDir: 'north',
        hasGroundShops: true,
        seed: 919,
      },
      {
        id: 'south-3',
        x: -24.2,
        z: 24.6,
        width: 12.2,
        depth: 10.2,
        floors: 4,
        wallColor: '#e5d8b4',
        accentColor: '#988c74',
        faceDir: 'north',
        hasGroundShops: true,
        seed: 1031,
      },
      {
        id: 'south-4',
        x: -38.0,
        z: 25.0,
        width: 12.4,
        depth: 10.6,
        floors: 3,
        wallColor: '#d4d6d8',
        accentColor: '#93969c',
        faceDir: 'north',
        hasGroundShops: true,
        seed: 1151,
      },
      // Across the urban chowk intersection (east side, x >= 34.5)
      {
        id: 'east-corner',
        x: 50,
        z: -4.0,
        width: 10.8,
        depth: 6.3,
        floors: 4,
        wallColor: '#e3d5be',
        accentColor: '#b87455',
        faceDir: 'west',
        hasGroundShops: true,
        seed: 1277,
      },
      {
        id: 'east-north',
        x: 43.2,
        z: -32.6,
        width: 12.0,
        depth: 8.2,
        floors: 3,
        wallColor: '#e8e5dd',
        accentColor: '#9a7d62',
        faceDir: 'west',
        hasGroundShops: false,
        seed: 1381,
      },
      {
        id: 'east-south',
        x: 41.4,
        z: 24.6,
        width: 11.8,
        depth: 10.6,
        floors: 3,
        wallColor: '#e3d2c1',
        accentColor: '#aa7c63',
        faceDir: 'north',
        hasGroundShops: true,
        seed: 1493,
      },
      {
        id: 'side-street-wedge',
        x: 39.6,
        z: -3.4,
        width: 6.6,
        depth: 5.2,
        floors: 2,
        wallColor: '#ddd0b7',
        accentColor: '#8b6255',
        faceDir: 'south',
        hasGroundShops: true,
        seed: 1537,
      },
      {
        id: 'temple-road-rooftops',
        x: 34.5,
        z: -22.9,
        width: 8.2,
        depth: 7.4,
        floors: 2,
        wallColor: '#c9c4b8',
        accentColor: '#827767',
        faceDir: 'west',
        hasGroundShops: false,
        seed: 1567,
      },
      // Distant rear urban skyline buildings (blend smoothly into horizon atmosphere)
      {
        id: 'rear-1',
        x: -14.5,
        z: -51.5,
        width: 14.0,
        depth: 10.0,
        floors: 4,
        wallColor: '#cbcfd2',
        accentColor: '#8c9198',
        faceDir: 'south',
        hasGroundShops: false,
        seed: 1601,
      },
      {
        id: 'rear-2',
        x: 6.8,
        z: -51.0,
        width: 15.0,
        depth: 10.2,
        floors: 3,
        wallColor: '#dad0bf',
        accentColor: '#988875',
        faceDir: 'south',
        hasGroundShops: false,
        seed: 1723,
      },
    ],
    []
  );

  // Municipal streetlights along main road & cross-street intersection
  const streetLamps = useMemo<StreetLampSpec[]>(
    () => [
      // North side (café side, keeping direct arch entrance x ∈ [-10, +10] unobstructed)
      { x: -38, z: 2.55, rotY: 0 },
      { x: -25, z: 2.55, rotY: 0 },
      { x: -13.2, z: 2.55, rotY: 0 },
      { x: 11.7, z: 2.55, rotY: 0 },
      { x: 35.6, z: 2.55, rotY: 0 },
      // South side (opposite sidewalk facing inward)
      { x: -34, z: 15.15, rotY: Math.PI },
      { x: -20, z: 15.15, rotY: Math.PI },
      { x: -6.5, z: 15.15, rotY: Math.PI },
      { x: 7.8, z: 15.15, rotY: Math.PI },
      { x: 18.8, z: 15.15, rotY: Math.PI },
      { x: 35.6, z: 15.15, rotY: Math.PI },
      // Streetlights along the local side streets
      { x: 9.65, z: -15.0, rotY: Math.PI / 2 },
      { x: 15.15, z: -31.5, rotY: -Math.PI / 2 },
      { x: 1.9, z: -44.2, rotY: 0 },
      { x: 22.5, z: -24.5, rotY: Math.PI / 2 },
    ],
    []
  );

  // Corner urban bollards framing the chowk intersection & sidewalk edges
  const bollardCoords = useMemo<Array<[number, number]>>(() => {
    const pts: Array<[number, number]> = [];
    // NW chowk corner
    for (let i = 0; i < 4; i++) pts.push([8.1 + i * 1.06, 2.75]);
    for (let i = 0; i < 4; i++) pts.push([14.8 + i * 1.45, 16.1]);
    // NE chowk corner
    for (let i = 0; i < 4; i++) pts.push([36.5 + i * 1.45, 2.75]);
    // SE chowk corner
    for (let i = 0; i < 4; i++) pts.push([33.8 + i * 1.45, 15.05]);
    return pts;
  }, []);

  // Alternating black-and-white Indian urban median curb blocks
  const medianBlocks = useMemo(() => {
    const list: Array<{ x: number; isWhite: boolean }> = [];
    // West road approach median (x = -46 .. -11)
    for (let i = 0; i < 24; i++) {
      list.push({ x: -45.5 + i * 1.48, isWhite: i % 2 === 0 });
    }
    // East road approach median beyond intersection (x = 35 .. 56)
    for (let i = 0; i < 14; i++) {
      list.push({ x: 35.8 + i * 1.48, isWhite: i % 2 === 0 });
    }
    return list;
  }, []);

  // Subtle animated urban vehicles (cars + scooters cruising calmly along lanes)
  const vehicles = useMemo<VehicleSpec[]>(
    () => [
      {
        kind: 'car',
        axis: 'x',
        lanePos: 5.2,
        dir: -1,
        speed: 4.8,
        initialOffset: 16,
        spanMin: -54,
        spanMax: 56,
        bodyColor: '#4c5e74',
      },
      {
        kind: 'car',
        axis: 'x',
        lanePos: 11.4,
        dir: 1,
        speed: 5.3,
        initialOffset: -24,
        spanMin: -54,
        spanMax: 56,
        bodyColor: '#c8cdd4',
      },
      {
        kind: 'scooter',
        axis: 'x',
        lanePos: 4.6,
        dir: -1,
        speed: 3.9,
        initialOffset: -12,
        spanMin: -54,
        spanMax: 56,
        bodyColor: '#3f5266',
      },
      {
        kind: 'scooter',
        axis: 'x',
        lanePos: 12.2,
        dir: 1,
        speed: 3.6,
        initialOffset: 28,
        spanMin: -54,
        spanMax: 56,
        bodyColor: '#4d6155',
      },
    ],
    []
  );

  // Subtle ambient pedestrians strolling gently on opposite & adjacent sidewalks
  const pedestrians = useMemo<PedestrianSpec[]>(
    () => [
      {
        axis: 'x',
        lanePos: 16.0,
        dir: 1,
        speed: 0.92,
        initialOffset: -16,
        spanMin: -36,
        spanMax: 16,
        shirtColor: '#4b5563',
        phase: 0.4,
      },
      {
        axis: 'x',
        lanePos: 16.35,
        dir: -1,
        speed: 0.85,
        initialOffset: 6,
        spanMin: -36,
        spanMax: 16,
        shirtColor: '#6b5b4d',
        phase: 2.1,
      },
      {
        axis: 'x',
        lanePos: 1.9,
        dir: -1,
        speed: 0.88,
        initialOffset: -22,
        spanMin: -44,
        spanMax: -13,
        shirtColor: '#3c4a5c',
        phase: 4.2,
      },
      {
        axis: 'x',
        lanePos: 15.85,
        dir: 1,
        speed: 0.95,
        initialOffset: -3,
        spanMin: -36,
        spanMax: 16,
        shirtColor: '#485651',
        phase: 3.5,
      },
    ],
    []
  );

  // Populate instanced streetlights, bollards & median blocks once on mount
  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (lampPoleRef.current && lampArmRef.current && lampHeadRef.current) {
      streetLamps.forEach((lamp, i) => {
        // Vertical tapered pole
        dummy.position.set(lamp.x, 3.25, lamp.z);
        dummy.rotation.set(0, lamp.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampPoleRef.current!.setMatrixAt(i, dummy.matrix);

        // Cantilever arm reaching over the road (+Z in local lamp space)
        const armSin = Math.sin(lamp.rotY);
        const armCos = Math.cos(lamp.rotY);
        dummy.position.set(
          lamp.x + armSin * 0.72,
          6.48,
          lamp.z + armCos * 0.72
        );
        dummy.rotation.set(0, lamp.rotY, 0);
        dummy.updateMatrix();
        lampArmRef.current!.setMatrixAt(i, dummy.matrix);

        // Warm luminaire head
        dummy.position.set(
          lamp.x + armSin * 1.42,
          6.42,
          lamp.z + armCos * 1.42
        );
        dummy.rotation.set(0, lamp.rotY, 0);
        dummy.updateMatrix();
        lampHeadRef.current!.setMatrixAt(i, dummy.matrix);

        // Warm asphalt glow pool directly under luminaire
        if (lampPoolInstRef.current) {
          dummy.position.set(
            lamp.x + armSin * 1.65,
            0.016,
            lamp.z + armCos * 1.65
          );
          dummy.rotation.set(-Math.PI / 2, 0, 0);
          dummy.scale.set(7.4, 7.4, 1);
          dummy.updateMatrix();
          lampPoolInstRef.current.setMatrixAt(i, dummy.matrix);
        }
      });
      lampPoleRef.current.instanceMatrix.needsUpdate = true;
      lampArmRef.current.instanceMatrix.needsUpdate = true;
      lampHeadRef.current.instanceMatrix.needsUpdate = true;
      lampPoleRef.current.computeBoundingSphere();
      lampArmRef.current.computeBoundingSphere();
      lampHeadRef.current.computeBoundingSphere();
      if (lampPoolInstRef.current) {
        lampPoolInstRef.current.instanceMatrix.needsUpdate = true;
        lampPoolInstRef.current.computeBoundingSphere();
      }
    }

    if (roadDashInstRef.current) {
      const mainXs = [-38, -33, -28, -23, -18, 36, 41, 46, 51];
      let idx = 0;
      for (const dx of mainXs) {
        dummy.position.set(dx, 0.01, 7.35);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(2.1, 0.14, 1);
        dummy.updateMatrix();
        roadDashInstRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      roadDashInstRef.current.instanceMatrix.needsUpdate = true;
      roadDashInstRef.current.computeBoundingSphere();
    }

    if (zebraInstRef.current) {
      const westZs = [4.2, 5.4, 6.6, 7.8, 9.0, 10.2, 11.4, 12.6, 13.8];
      let idx = 0;
      for (const cz of westZs) {
        dummy.position.set(6.4, 0.018, cz);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(2.2, 0.56, 1);
        dummy.updateMatrix();
        zebraInstRef.current.setMatrixAt(idx++, dummy.matrix);
      }
      zebraInstRef.current.instanceMatrix.needsUpdate = true;
      zebraInstRef.current.computeBoundingSphere();
    }

    if (roadTreeTrunkRef.current && roadTreeCanopyRef.current) {
      const roadTrees: Array<[number, number, number]> = [
        [-31, 16.4, 1.05],
        [-16.5, 16.4, 0.95],
        [-3.5, 16.5, 0.92],
        [14.2, 16.8, 0.88],
        [34.5, 16.4, 1.0],
        [18.55, -12.8, 1.08],
      ];
      const crownOffsets: Array<[number, number, number, number]> = [
        [0, 4.1, 0, 2.3],
        [0.85, 3.75, 0.5, 1.75],
        [-0.8, 3.8, -0.45, 1.8],
        [0.2, 4.7, -0.35, 1.65],
      ];
      const canopyCol = new THREE.Color();
      let cIdx = 0;
      roadTrees.forEach(([tx, tz, sc], i) => {
        dummy.position.set(tx, 0.09 + 1.85 * sc, tz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        roadTreeTrunkRef.current!.setMatrixAt(i, dummy.matrix);

        crownOffsets.forEach(([cx, cy, cz, cs], j) => {
          dummy.position.set(tx + cx * sc, 0.09 + cy * sc, tz + cz * sc);
          dummy.rotation.set(0.25 * j, j * 1.2, 0.15);
          dummy.scale.setScalar(cs * 0.55 * sc);
          dummy.updateMatrix();
          roadTreeCanopyRef.current!.setMatrixAt(cIdx, dummy.matrix);
          canopyCol.set(j % 2 === 0 ? '#346326' : '#4a7f32');
          roadTreeCanopyRef.current!.setColorAt(cIdx, canopyCol);
          cIdx++;
        });
      });
      roadTreeTrunkRef.current.instanceMatrix.needsUpdate = true;
      roadTreeCanopyRef.current.instanceMatrix.needsUpdate = true;
      if (roadTreeCanopyRef.current.instanceColor) {
        roadTreeCanopyRef.current.instanceColor.needsUpdate = true;
      }
      roadTreeTrunkRef.current.computeBoundingSphere();
      roadTreeCanopyRef.current.computeBoundingSphere();
    }

    if (bollardRef.current) {
      bollardCoords.forEach(([bx, bz], i) => {
        dummy.position.set(bx, 0.42, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bollardRef.current!.setMatrixAt(i, dummy.matrix);
      });
      bollardRef.current.instanceMatrix.needsUpdate = true;
      bollardRef.current.computeBoundingSphere();
    }

    if (medianBlockRef.current) {
      const col = new THREE.Color();
      medianBlocks.forEach((mb, i) => {
        dummy.position.set(mb.x, 0.09, 7.35);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        medianBlockRef.current!.setMatrixAt(i, dummy.matrix);
        col.set(mb.isWhite ? '#d6d8dc' : '#2b2e34');
        medianBlockRef.current!.setColorAt(i, col);
      });
      medianBlockRef.current.instanceMatrix.needsUpdate = true;
      if (medianBlockRef.current.instanceColor) {
        medianBlockRef.current.instanceColor.needsUpdate = true;
      }
      medianBlockRef.current.computeBoundingSphere();
    }
  }, [streetLamps, bollardCoords, medianBlocks]);

  // Smooth zero-GC animation for cruising evening traffic & calm sidewalk pedestrians.
  // Hides & pauses off-screen street traffic/pedestrians while the viewer is inside the enclosed courtyard (Sections 02–04)
  useFrame(({ clock, camera }) => {
    if (performanceManager.tabHidden) return;
    const insideCourtyard =
      sceneState.cameraTimeline > 1.35 &&
      sceneState.cameraTimeline < 8.15 &&
      camera.position.y < 3.4;

    if (trafficGroupRef.current && trafficGroupRef.current.visible === insideCourtyard) {
      trafficGroupRef.current.visible = !insideCourtyard;
    }
    if (pedestriansGroupRef.current && pedestriansGroupRef.current.visible === insideCourtyard) {
      pedestriansGroupRef.current.visible = !insideCourtyard;
    }
    if (insideCourtyard) {
      return;
    }

    const t = sceneState.reducedMotion ? 0 : clock.getElapsedTime();

    for (let i = 0; i < vehicles.length; i++) {
      const grp = vehicleRefs.current[i];
      if (!grp) continue;
      const v = vehicles[i];
      const span = v.spanMax - v.spanMin;
      const raw = v.initialOffset + v.dir * v.speed * t;
      const wrapped =
        ((((raw - v.spanMin) % span) + span) % span) + v.spanMin;

      if (v.axis === 'x') {
        grp.position.set(wrapped, 0, v.lanePos);
        grp.rotation.y = v.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        grp.position.set(v.lanePos, 0, wrapped);
        grp.rotation.y = v.dir === 1 ? 0 : Math.PI;
      }
    }

    for (let i = 0; i < pedestrians.length; i++) {
      const grp = pedRefs.current[i];
      if (!grp) continue;
      const p = pedestrians[i];
      const span = p.spanMax - p.spanMin;
      const raw = p.initialOffset + p.dir * p.speed * t;
      const wrapped =
        ((((raw - p.spanMin) % span) + span) % span) + p.spanMin;
      const bob = Math.abs(Math.sin(t * 4.4 + p.phase)) * 0.04;

      if (p.axis === 'x') {
        grp.position.set(wrapped, 0.09 + bob, p.lanePos);
        grp.rotation.y = p.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        grp.position.set(p.lanePos, 0.09 + bob, wrapped);
        grp.rotation.y = p.dir === 1 ? 0 : Math.PI;
      }
    }
  });

  const asphaltMatProps = {
    map: textures.asphaltColor,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.025,
    roughness: 0.88,
    metalness: 0.04,
  };

  return (
    <group name="street-location-environment">
      {/* 1. Extended Main Arterial Road (left & right wings flush with existing x ∈ [-28..+28] road) */}
      <mesh
        position={[-48, 0, 7.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[40, 15.2]} />
        <meshStandardMaterial {...asphaltMatProps} />
      </mesh>
      <mesh
        position={[48, 0, 7.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[40, 15.2]} />
        <meshStandardMaterial {...asphaltMatProps} />
      </mesh>

      <NeighborhoodJunction textures={textures} />

      {/* 3. Extended Raised Footpaths / Sidewalks (natural light concrete flush at y=0.045) */}
      {/* Café-side west & east extensions */}
      <mesh position={[-32.6, 0.045, 1.85]} receiveShadow>
        <boxGeometry args={[40.0, 0.09, 2.2]} />
        <meshStandardMaterial
          map={textures.plasterColor}
          bumpMap={textures.concreteBump}
          bumpScale={0.015}
          roughness={0.88}
          color="#b8b3aa"
        />
      </mesh>
      <mesh position={[44.9, 0.045, 1.85]} receiveShadow>
        <boxGeometry args={[26.2, 0.09, 2.2]} />
        <meshStandardMaterial
          map={textures.plasterColor}
          bumpMap={textures.concreteBump}
          bumpScale={0.015}
          roughness={0.88}
          color="#b8b3aa"
        />
      </mesh>
      <mesh position={[3.0, 0.045, 16.0]} receiveShadow>
        <boxGeometry args={[111.0, 0.09, 2.4]} />
        <meshStandardMaterial map={textures.plasterColor} color="#b3afa7" roughness={0.88} />
      </mesh>

      {/* Arterial lane markings and pedestrian crossing */}
      <instancedMesh
        ref={roadDashInstRef}
        args={[shared.unitPlane, shared.roadDashMat, 9]}
      />
      <instancedMesh
        ref={zebraInstRef}
        args={[shared.unitPlane, shared.zebraStripeMat, 9]}
      />

      {/* Instanced Indian black-and-white road median divider blocks */}
      <instancedMesh
        ref={medianBlockRef}
        args={[undefined, undefined, medianBlocks.length]}
        receiveShadow
      >
        <boxGeometry args={[1.44, 0.18, 0.42]} />
        <meshStandardMaterial roughness={0.82} metalness={0.05} />
      </instancedMesh>

      {/* Instanced sidewalk corner bollards */}
      <instancedMesh
        ref={bollardRef}
        args={[undefined, undefined, bollardCoords.length]}
      >
        <cylinderGeometry args={[0.08, 0.095, 0.68, 10]} />
        <meshStandardMaterial
          color="#525862"
          roughness={0.56}
          metalness={0.48}
        />
      </instancedMesh>

      {/* 5. Cross-Building Instanced Surrounding 2-to-4-Story Indian Urban Buildings (~500 -> 8 draw calls) */}
      <InstancedUrbanBuildings buildings={buildings} textures={textures} />

      {/* 6. Instanced Municipal Streetlights + Instanced Warm Asphalt Glow Pools (15 -> 1) */}
      <instancedMesh
        ref={lampPoleRef}
        args={[undefined, undefined, streetLamps.length]}
      >
        <cylinderGeometry args={[0.065, 0.105, 6.5, 8]} />
        <meshStandardMaterial
          color="#4e555f"
          metalness={0.68}
          roughness={0.38}
        />
      </instancedMesh>
      <instancedMesh
        ref={lampArmRef}
        args={[undefined, undefined, streetLamps.length]}
      >
        <boxGeometry args={[0.075, 0.075, 1.5]} />
        <meshStandardMaterial
          color="#4e555f"
          metalness={0.68}
          roughness={0.38}
        />
      </instancedMesh>
      <instancedMesh
        ref={lampHeadRef}
        args={[undefined, undefined, streetLamps.length]}
        userData={{ lightGroup: 'streetlight' }}
      >
        <boxGeometry args={[0.26, 0.07, 0.46]} />
        <meshStandardMaterial
          color="#fff1d0"
          emissive="#ffbd63"
          emissiveIntensity={1.65}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={lampPoolInstRef}
        args={[shared.unitPlane, undefined, streetLamps.length]}
        userData={{ lightGroup: 'streetlight' }}
      >
        <meshBasicMaterial
          map={lampPoolTex}
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* 7. Instanced Roadside Urban Trees (30 meshes -> 2 draw calls) */}
      <instancedMesh
        ref={roadTreeTrunkRef}
        args={[undefined, undefined, 6]}
      >
        <cylinderGeometry args={[0.13, 0.21, 3.7, 7]} />
        <meshStandardMaterial
          map={textures.barkColor}
          bumpMap={textures.barkBump}
          bumpScale={0.025}
          roughness={0.9}
          metalness={0.02}
        />
      </instancedMesh>
      <instancedMesh
        ref={roadTreeCanopyRef}
        args={[undefined, undefined, 24]}
        receiveShadow
      >
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          roughness={0.82}
          metalness={0.02}
          envMapIntensity={0.22}
        />
      </instancedMesh>

      {[-6.9, -5.6, 5.1, 6.5].map((x, i) => (
        <group key={x} position={[x, 0.12, 1.58]} rotation={[0, 0.47 + (i % 2) * 0.11, -0.09]}>
          <NightUrbanScooter bodyColor={i === 2 ? '#665450' : '#242a32'} headlightTex={headlightTex} parked />
        </group>
      ))}

      {/* 8. Subtle Animated Evening Street Traffic */}
      <group ref={trafficGroupRef} name="urban-street-traffic">
        {vehicles.map((v, i) => (
          <group
            key={`veh-${i}`}
            ref={(el) => {
              vehicleRefs.current[i] = el;
            }}
          >
            {v.kind === 'car' ? (
              <NightUrbanCar
                bodyColor={v.bodyColor}
                headlightTex={headlightTex}
              />
            ) : (
              <NightUrbanScooter
                bodyColor={v.bodyColor}
                headlightTex={headlightTex}
              />
            )}
          </group>
        ))}
      </group>

      {/* 9. Subtle Ambient Sidewalk Pedestrians */}
      <group ref={pedestriansGroupRef} name="urban-sidewalk-pedestrians">
        {pedestrians.map((p, i) => (
          <group
            key={`ped-${i}`}
            ref={(el) => {
              pedRefs.current[i] = el;
            }}
          >
            {/* Trousers */}
            <mesh position={[0, 0.44, 0]}>
              <cylinderGeometry args={[0.13, 0.11, 0.86, 8]} />
              <meshStandardMaterial color="#1f2530" roughness={0.88} />
            </mesh>
            {/* Upper torso */}
            <mesh position={[0, 1.12, 0]}>
              <capsuleGeometry args={[0.16, 0.36, 4, 8]} />
              <meshStandardMaterial color={p.shirtColor} roughness={0.85} />
            </mesh>
            {/* Head */}
            <mesh position={[0, 1.56, 0]}>
              <sphereGeometry args={[0.125, 10, 10]} />
              <meshStandardMaterial color="#7d5c46" roughness={0.78} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
});
