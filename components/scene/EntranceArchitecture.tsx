'use client';

import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TextureBundle } from '@/lib/three/textures';
import {
  GATE_OPEN_ANGLE,
  GATE_REST_ANGLE,
  sceneState,
} from '@/lib/three/sceneState';
import { performanceManager } from '@/lib/three/performanceManager';
import {
  getSharedPlantAssets,
  getSharedSceneAssets,
} from '@/lib/three/sharedAssets';

interface EntranceArchitectureProps {
  textures: TextureBundle;
  isSoftwareGl: boolean;
}

/** Reusable realistic sculpted tropical plant cluster — 1 single InstancedMesh draw call using GPU-animated shared leaf assets (ZERO JS useFrame!) */
export const TropicalPlantCluster = React.memo(function TropicalPlantCluster({
  position,
  scale = 1,
  seed = 1,
  variant = 'broad',
}: {
  position: [number, number, number];
  scale?: number;
  seed?: number;
  variant?: 'broad' | 'fern';
}) {
  const instRef = useRef<THREE.InstancedMesh>(null);
  const plantAssets = useMemo(() => getSharedPlantAssets(), []);
  const leafGeo =
    variant === 'broad' ? plantAssets.broadLeaf : plantAssets.fernLeaf;
  const leafCount = variant === 'broad' ? 13 : 17;

  useEffect(() => {
    const mesh = instRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette =
      variant === 'broad'
        ? ['#356423', '#44792d', '#548d36', '#2c561e', '#62983d']
        : ['#2e5b20', '#3d7029', '#4c8232', '#264d1a'];

    for (let i = 0; i < leafCount; i++) {
      const isInner = i < Math.floor(leafCount * 0.35);
      const angle =
        (i / leafCount) * Math.PI * 2 + Math.sin(seed * 17.3 + i * 2.1) * 0.32;
      const baseTilt = isInner
        ? variant === 'broad'
          ? 0.16
          : 0.24
        : variant === 'broad'
          ? 0.38
          : 0.5;
      const tilt =
        baseTilt +
        ((i % 3) * 0.1 + Math.abs(Math.sin(seed * 7.1 + i)) * 0.14);
      const lenScale =
        (isInner ? 0.72 : 0.84) +
        Math.abs(Math.cos(seed * 11.7 + i * 1.9)) * 0.36;

      dummy.position.set(0, 0, 0);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(tilt, angle, 0);
      dummy.scale.setScalar(lenScale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      color.set(palette[(i + seed) % palette.length]);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [leafCount, seed, variant]);

  return (
    <group position={position} scale={scale}>
      <instancedMesh
        ref={instRef}
        args={[leafGeo, plantAssets.leafMaterial, leafCount]}
      />
    </group>
  );
});

/** Architectural up-down cylindrical wall sconce with glowing lenses & realistic light wash */
export function WallSconce({
  position,
  rotationY = 0,
  textures,
  withPointLight = false,
  lightIntensity = 5.5,
  washScale = 1,
}: {
  position: [number, number, number];
  rotationY?: number;
  textures: TextureBundle;
  withPointLight?: boolean;
  lightIntensity?: number;
  washScale?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Wall mounting backplate */}
      <mesh position={[0, 0, 0.015]}>
        <boxGeometry args={[0.1, 0.22, 0.03]} />
        <meshStandardMaterial color="#141518" metalness={0.78} roughness={0.35} />
      </mesh>
      {/* Matte black aluminum cylindrical sconce body */}
      <mesh position={[0, 0, 0.095]}>
        <cylinderGeometry args={[0.072, 0.072, 0.26, 18]} />
        <meshStandardMaterial color="#16181c" metalness={0.82} roughness={0.28} />
      </mesh>
      {/* Top & bottom warm emissive glass diffuser lenses */}
      <mesh
        position={[0, 0.132, 0.095]}
        rotation={[-Math.PI / 2, 0, 0]}
        userData={{ lightGroup: 'decorative' }}
      >
        <circleGeometry args={[0.064, 18]} />
        <meshStandardMaterial
          color="#fff0cc"
          emissive="#ffae42"
          emissiveIntensity={2.6}
          toneMapped={false}
        />
      </mesh>
      <mesh
        position={[0, -0.132, 0.095]}
        rotation={[Math.PI / 2, 0, 0]}
        userData={{ lightGroup: 'decorative' }}
      >
        <circleGeometry args={[0.064, 18]} />
        <meshStandardMaterial
          color="#fff0cc"
          emissive="#ffae42"
          emissiveIntensity={2.6}
          toneMapped={false}
        />
      </mesh>
      {/* Double-cone architectural light wash projected smoothly along the concrete wall */}
      <mesh position={[0, 0, 0.018]} userData={{ lightGroup: 'decorative' }}>
        <planeGeometry args={[2.1 * washScale, 3.1 * washScale]} />
        <meshBasicMaterial
          map={textures.sconceWash}
          transparent
          opacity={0.72}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
      {withPointLight && (
        <pointLight
          position={[0, 0, 0.42]}
          color="#ffaa48"
          intensity={lightIntensity}
          distance={7.5}
          decay={2}
          userData={{ lightGroup: 'decorative' }}
        />
      )}
    </group>
  );
}

/** Glowing warm frosted-glass planter bollard lantern */
function PlanterLantern({
  position,
  withLight = false,
}: {
  position: [number, number, number];
  withLight?: boolean;
}) {
  return (
    <group position={position}>
      {/* Dark bronze base plinth */}
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.24, 0.06, 0.24]} />
        <meshStandardMaterial color="#19191b" metalness={0.7} roughness={0.35} />
      </mesh>
      {/* Glowing warm frosted amber diffuser block */}
      <mesh position={[0, 0.19, 0]} userData={{ lightGroup: 'decorative' }}>
        <boxGeometry args={[0.2, 0.28, 0.2]} />
        <meshStandardMaterial
          color="#fff2d2"
          emissive="#ffad3b"
          emissiveIntensity={2.4}
          roughness={0.25}
          toneMapped={false}
        />
      </mesh>
      {/* Thin matte-black cap */}
      <mesh position={[0, 0.34, 0]}>
        <boxGeometry args={[0.22, 0.028, 0.22]} />
        <meshStandardMaterial color="#16171a" metalness={0.75} roughness={0.3} />
      </mesh>
      {withLight && (
        <pointLight
          position={[0, 0.35, 0.12]}
          color="#ffaa3d"
          intensity={4.2}
          distance={5.5}
          decay={2}
          userData={{ lightGroup: 'decorative' }}
        />
      )}
    </group>
  );
}

/** Instanced decorative white river pebbles inside the front left & right planters */
function PlanterPebbles() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = 150;

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let s = 4471;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const isLeft = i < count / 2;
      const x = isLeft
        ? -8.35 + rand() * 4.95
        : 3.4 + rand() * 4.95;
      const z = 0.08 + rand() * 1.12;
      const y = 0.87 + rand() * 0.04;
      dummy.position.set(x, y, z);
      dummy.rotation.set(rand() * 0.4, rand() * Math.PI, rand() * 0.4);
      const sx = 0.068 + rand() * 0.065;
      const sy = 0.036 + rand() * 0.028;
      const sz = 0.064 + rand() * 0.06;
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      const tone = 0.72 + rand() * 0.24;
      color.setRGB(tone, tone * 0.96, tone * 0.89);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, count]}
    >
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial roughness={0.72} metalness={0.05} />
    </instancedMesh>
  );
}

const GATE_HINGE_OFFSET = 3.12;

/** Single multi-part architectural black metal gate leaf pivoted accurately on its hinge jamb */
export function MetalGateLeaf({
  side,
  gateRef,
  openAngle = GATE_REST_ANGLE,
  leafWidth = 2.92,
}: {
  side: 'left' | 'right';
  gateRef?: React.RefObject<THREE.Group | null>;
  openAngle?: number;
  leafWidth?: number;
}) {
  const dir = side === 'left' ? 1 : -1;
  const leafHeight = 2.96;
  const verticalWires = 54;
  const horizontalWires = 52;
  const slatCount = verticalWires + horizontalWires;
  const slatInstRef = useRef<THREE.InstancedMesh>(null);
  const shared = useMemo(() => getSharedSceneAssets(), []);

  useEffect(() => {
    const mesh = slatInstRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const innerSpan = leafWidth - 0.28;
    for (let i = 0; i < slatCount; i++) {
      const vertical = i < verticalWires;
      const x = vertical ? 0.14 + (i + 0.5) / verticalWires * innerSpan : leafWidth / 2;
      const y = vertical
        ? leafHeight / 2 + 0.04
        : 0.18 + (i - verticalWires + 0.5) / horizontalWires * (leafHeight - 0.24);
      dummy.position.set(dir * x, y, 0);
      dummy.scale.set(vertical ? 0.012 : innerSpan, vertical ? leafHeight - 0.24 : 0.012, 0.012);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [dir, leafWidth]);

  const pivotX = -dir * GATE_HINGE_OFFSET;
  const initialAngle = dir * openAngle;

  return (
    <group position={[pivotX, 0.24, -0.32]}>
      {/* Wall hinge mounting plate (stationary on jamb) */}
      <mesh
        position={[-dir * 0.05, leafHeight / 2, 0]}
        geometry={shared.unitBox}
        scale={[0.06, leafHeight + 0.08, 0.16]}
        material={shared.matteBlackSteel}
      />
      {/* 3 heavy cylindrical steel hinge barrels */}
      {[0.44, 1.48, 2.52].map((hy, idx) => (
        <mesh
          key={idx}
          position={[0, hy, 0]}
          geometry={shared.unitCylinder12}
          scale={[0.04, 0.18, 0.04]}
          material={shared.brushedDarkSteel}
        />
      ))}

      {/* Rotating gate assembly pivoting strictly around local X=0, Z=0 */}
      <group ref={gateRef} rotation={[0, initialAngle, 0]}>
        {/* Hinge-side vertical stile */}
        <mesh
          position={[dir * 0.05, leafHeight / 2, 0]}
          geometry={shared.unitBox}
          scale={[0.082, leafHeight, 0.082]}
          material={shared.matteBlackSteel}
          castShadow
          receiveShadow
        />
        {/* Center meeting vertical stile */}
        <mesh
          position={[dir * (leafWidth - 0.041), leafHeight / 2, 0]}
          geometry={shared.unitBox}
          scale={[0.082, leafHeight, 0.082]}
          material={shared.matteBlackSteel}
          castShadow
          receiveShadow
        />
        {/* Top rail */}
        <mesh
          position={[dir * (leafWidth / 2), leafHeight - 0.048, 0]}
          geometry={shared.unitBox}
          scale={[leafWidth, 0.09, 0.082]}
          material={shared.matteBlackSteel}
          castShadow
          receiveShadow
        />
        {/* Bottom rail */}
        <mesh
          position={[dir * (leafWidth / 2), 0.14, 0]}
          geometry={shared.unitBox}
          scale={[leafWidth, 0.11, 0.082]}
          material={shared.matteBlackSteel}
          castShadow
          receiveShadow
        />
        {/* Mid-height architectural transom rail */}
        <mesh
          position={[dir * (leafWidth / 2), 0.96, 0]}
          geometry={shared.unitBox}
          scale={[leafWidth, 0.062, 0.072]}
          material={shared.matteBlackSteel}
          castShadow
          receiveShadow
        />

        {/* Instanced black wire mesh */}
        <instancedMesh
          ref={slatInstRef}
          args={[shared.unitBox, shared.matteBlackSteel, slatCount]}
          castShadow
          receiveShadow
        />

        {/* Architectural vertical pull handle & latch lock box on meeting edge */}
        <mesh
          position={[dir * (leafWidth - 0.14), 1.24, 0.082]}
          geometry={shared.unitCylinder12}
          scale={[0.015, 0.54, 0.015]}
          material={shared.brushedDarkSteel}
        />
        <mesh
          position={[dir * (leafWidth - 0.14), 1.24, -0.082]}
          geometry={shared.unitCylinder12}
          scale={[0.015, 0.54, 0.015]}
          material={shared.brushedDarkSteel}
        />
        {[1.0, 1.48].map((hy, idx) => (
          <mesh
            key={idx}
            position={[dir * (leafWidth - 0.14), hy, 0]}
            geometry={shared.unitBox}
            scale={[0.022, 0.022, 0.165]}
            material={shared.brushedDarkSteel}
          />
        ))}
      </group>
    </group>
  );
}

function EntranceLightFrame() {
  const shared = getSharedSceneAssets();
  return (
    <group position={[0, 0, -0.34]}>
      {[-3.37, 3.37].map((x) => (
        <mesh key={x} position={[x, 2.13, 0]} scale={[0.13, 4.26, 0.14]}
          geometry={shared.unitBox} material={shared.matteBlackSteel} castShadow />
      ))}
      <mesh position={[0, 4.25, 0]} scale={[6.86, 0.13, 0.14]}
        geometry={shared.unitBox} material={shared.matteBlackSteel} castShadow />
      <mesh position={[0, 4.2, 0.076]} userData={{ lightGroup: 'entrance' }}>
        <boxGeometry args={[6.62, 0.022, 0.04]} />
        <meshStandardMaterial color="#9e764e" emissive="#d69851" emissiveIntensity={0.62} />
      </mesh>
    </group>
  );
}

/**
 * Complete TeaStreet front entrance architecture:
 * asphalt road, black/yellow curb, striped ramp, boundary walls, planters,
 * left sconce, right physical illuminated TeaStreet signboard, rectangular LED frame,
 * and independently hinged black metal gates.
 */
export const EntranceArchitecture = React.memo(function EntranceArchitecture({
  textures,
  isSoftwareGl,
}: EntranceArchitectureProps) {
  const leftGateRef = useRef<THREE.Group>(null);
  const rightGateRef = useRef<THREE.Group>(null);
  const curbInstRef = useRef<THREE.InstancedMesh>(null);
  const roadDashInstRef = useRef<THREE.InstancedMesh>(null);
  const shared = useMemo(() => getSharedSceneAssets(), []);

  // Smooth exponential damping for hinged gate swing driven by GSAP scroll progress
  useFrame((_, rawDelta) => {
    const dt = performanceManager.getSafeDelta(rawDelta);
    if (dt === 0) return;
    const target = THREE.MathUtils.lerp(
      GATE_REST_ANGLE,
      GATE_OPEN_ANGLE,
      sceneState.gateProgress
    );
    const dampSpeed = sceneState.reducedMotion ? 16 : 7.5;
    let moved = false;

    if (leftGateRef.current && Math.abs(leftGateRef.current.rotation.y - target) > 0.0004) {
      leftGateRef.current.rotation.y = THREE.MathUtils.damp(
        leftGateRef.current.rotation.y,
        target,
        dampSpeed,
        dt
      );
      moved = true;
    }
    if (rightGateRef.current && Math.abs(rightGateRef.current.rotation.y + target) > 0.0004) {
      rightGateRef.current.rotation.y = THREE.MathUtils.damp(
        rightGateRef.current.rotation.y,
        -target,
        dampSpeed,
        dt
      );
      moved = true;
    }
    if (moved) {
      sceneState.shadowsDirty = true;
    }
  });

  // Populate instanced black/yellow entrance curb blocks & road dashes once on mount
  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (curbInstRef.current) {
      const count = 9;
      const totalW = 6.48;
      const bw = totalW / count;
      const col = new THREE.Color();
      for (let i = 0; i < count; i++) {
        const x = -totalW / 2 + bw * (i + 0.5);
        dummy.position.set(x, 0.08, 0.34);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(bw - 0.012, 0.16, 0.44);
        dummy.updateMatrix();
        curbInstRef.current.setMatrixAt(i, dummy.matrix);
        col.set(i % 2 === 1 ? '#d89b1c' : '#181a1d');
        curbInstRef.current.setColorAt(i, col);
      }
      curbInstRef.current.instanceMatrix.needsUpdate = true;
      if (curbInstRef.current.instanceColor) {
        curbInstRef.current.instanceColor.needsUpdate = true;
      }
      curbInstRef.current.computeBoundingSphere();
    }

    if (roadDashInstRef.current) {
      const xs = [-13, -8, -3, 2, 7, 12, 17];
      xs.forEach((dx, i) => {
        dummy.position.set(dx, 0.008, 7.35);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(2.1, 0.14, 1);
        dummy.updateMatrix();
        roadDashInstRef.current!.setMatrixAt(i, dummy.matrix);
      });
      roadDashInstRef.current.instanceMatrix.needsUpdate = true;
      roadDashInstRef.current.computeBoundingSphere();
    }
  }, []);

  const concreteMaterialProps = {
    map: textures.concreteColor,
    bumpMap: textures.concreteBump,
    bumpScale: 0.032,
    roughnessMap: textures.concreteRoughness,
    roughness: 0.9,
    metalness: 0.04,
  };

  return (
    <group name="entrance-architecture">
      {/* 1. Foreground Dark Asphalt Street Road & Subtle Sidewalk Edge */}
      <mesh
        position={[0, 0, 7.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[56, 15.2]} />
        <meshStandardMaterial
          map={textures.asphaltColor}
          bumpMap={textures.asphaltBump}
          bumpScale={0.025}
          roughness={0.88}
          metalness={0.04}
        />
      </mesh>
      {/* Left & right concrete pedestrian sidewalk aprons outside front planters */}
      {[-7.9, 7.9].map((sx, idx) => (
        <mesh key={idx} position={[sx, 0.045, 1.85]} receiveShadow>
          <boxGeometry args={[9.4, 0.09, 2.2]} />
          <meshStandardMaterial
            map={textures.plasterColor}
            bumpMap={textures.concreteBump}
            bumpScale={0.015}
            roughness={0.88}
            color="#b8b3aa"
          />
        </mesh>
      ))}
      {/* Instanced weathered pale-grey road center lane dashes (7 dashes -> 1 draw call) */}
      <instancedMesh
        ref={roadDashInstRef}
        args={[shared.unitPlane, shared.roadDashMat, 7]}
      />
      {/* Subtle outer road shoulder curb line */}
      <mesh position={[-6.7, 0.01, 2.98]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[38.6, 0.1]} />
        <meshStandardMaterial color="#8e9299" roughness={0.9} />
      </mesh>

      {/* 2. Instanced Black and Yellow Painted Concrete Entrance Curb (9 blocks -> 1 draw call) */}
      <instancedMesh
        ref={curbInstRef}
        args={[shared.unitBox, undefined, 9]}
        receiveShadow
      >
        <meshStandardMaterial
          bumpMap={textures.concreteBump}
          bumpScale={0.015}
          roughness={0.72}
          metalness={0.05}
        />
      </instancedMesh>

      {/* 3. Striped Pedestrian Entrance Ramp (sloping cleanly from curb to courtyard floor) */}
      <mesh
        position={[0, 0.195, -1.04]}
        rotation={[-Math.PI / 2 - 0.034, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[6.36, 2.38]} />
        <meshStandardMaterial
          map={textures.rampColor}
          bumpMap={textures.rampBump}
          bumpScale={0.018}
          roughness={0.78}
          metalness={0.04}
        />
      </mesh>
      {/* Solid ramp concrete sub-base so there is zero gap beneath the sloped surface */}
      <mesh position={[0, 0.1, -1.04]} receiveShadow>
        <boxGeometry args={[6.4, 0.2, 2.34]} />
        <meshStandardMaterial color="#2b2d30" roughness={0.92} />
      </mesh>

      {/* 4. Left & Right Charcoal Concrete Boundary Walls */}
      {/* Left front wall (spans X = -9.60 to -3.20) */}
      <group position={[-6.4, 1.925, -0.34]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[6.4, 3.85, 0.68]} />
          <meshStandardMaterial {...concreteMaterialProps} />
        </mesh>
        {/* Dark stone coping cap along wall top */}
        <mesh position={[0, 1.955, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.48, 0.06, 0.74]} />
          <meshStandardMaterial color="#23262b" roughness={0.72} metalness={0.1} />
        </mesh>
      </group>

      {/* Right front wall (spans X = +3.20 to +9.60) */}
      <group position={[6.4, 1.925, -0.34]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[6.4, 3.85, 0.68]} />
          <meshStandardMaterial {...concreteMaterialProps} />
        </mesh>
        <mesh position={[0, 1.955, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.48, 0.06, 0.74]} />
          <meshStandardMaterial color="#23262b" roughness={0.72} metalness={0.1} />
        </mesh>
      </group>

      {/* 5. Left Wall Up-Down Architectural Sconce (additive wall light wash + consolidated left uplight) */}
      <WallSconce
        position={[-5.55, 2.52, 0.01]}
        textures={textures}
        withPointLight={false}
        washScale={1.08}
      />

      {/* 6. Right Wall Physical TeaStreet Illuminated Signboard */}
      <group position={[5.92, 2.26, 0.08]}>
        {/* 4 concealed rear steel standoff mounts attaching cabinet to concrete wall */}
        {[
          [-1.55, 0.52],
          [1.55, 0.52],
          [-1.55, -0.52],
          [1.55, -0.52],
        ].map(([sx, sy], i) => (
          <mesh key={i} position={[sx, sy, -0.06]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.09, 10]} />
            <meshStandardMaterial color="#1a1c20" metalness={0.85} roughness={0.3} />
          </mesh>
        ))}

        {/* Physical thick matte-black aluminum signboard cabinet */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[3.56, 1.44, 0.14]} />
          <meshStandardMaterial
            color="#0d0e11"
            metalness={0.68}
            roughness={0.34}
          />
        </mesh>

        {/* Subtle brushed perimeter bevel frame */}
        <mesh position={[0, 0.72, 0.015]}>
          <boxGeometry args={[3.58, 0.03, 0.16]} />
          <meshStandardMaterial color="#22252a" metalness={0.8} roughness={0.28} />
        </mesh>
        <mesh position={[0, -0.72, 0.015]}>
          <boxGeometry args={[3.58, 0.03, 0.16]} />
          <meshStandardMaterial color="#22252a" metalness={0.8} roughness={0.28} />
        </mesh>

        {/* Illuminated TeaStreet front acrylic panel (warm-white letters + golden steam & cup) */}
        <mesh position={[0, 0, 0.072]} userData={{ lightGroup: 'signage' }}>
          <planeGeometry args={[3.46, 1.36]} />
          <meshStandardMaterial
            map={textures.signboardColor}
            emissiveMap={textures.signboardEmissive}
            emissive="#ffdfba"
            emissiveIntensity={isSoftwareGl ? 1.55 : 1.78}
            roughness={0.22}
            metalness={0.08}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* 7. Front Left & Right Monolithic Concrete Planters (inner edges flush with ±3.22m opening) */}
      {/* Left planter box */}
      <group position={[-5.925, 0.46, 0.68]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[5.41, 0.92, 1.36]} />
          <meshStandardMaterial {...concreteMaterialProps} />
        </mesh>
        {/* Recessed pebble bed top */}
        <mesh position={[0, 0.44, 0]} receiveShadow>
          <boxGeometry args={[5.15, 0.06, 1.16]} />
          <meshStandardMaterial
            map={textures.gravelColor}
            bumpMap={textures.gravelBump}
            bumpScale={0.025}
            color="#d8d2c6"
            roughness={0.88}
          />
        </mesh>
      </group>
      {/* Left planter lantern & tropical greenery (warm bounce covered by consolidated left uplight) */}
      <PlanterLantern position={[-5.55, 0.91, 0.88]} withLight />
      <TropicalPlantCluster position={[-7.55, 0.91, 0.65]} scale={1.15} seed={11} variant="broad" />
      <TropicalPlantCluster position={[-6.45, 0.91, 0.56]} scale={0.95} seed={14} variant="broad" />
      <TropicalPlantCluster position={[-4.75, 0.91, 0.68]} scale={0.95} seed={19} variant="fern" />
      <TropicalPlantCluster position={[-3.85, 0.91, 0.64]} scale={0.86} seed={21} variant="broad" />

      {/* Right planter box beneath the TeaStreet Signboard */}
      <group position={[5.925, 0.46, 0.68]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[5.41, 0.92, 1.36]} />
          <meshStandardMaterial {...concreteMaterialProps} />
        </mesh>
        <mesh position={[0, 0.44, 0]} receiveShadow>
          <boxGeometry args={[5.15, 0.06, 1.16]} />
          <meshStandardMaterial
            map={textures.gravelColor}
            bumpMap={textures.gravelBump}
            bumpScale={0.025}
            color="#d8d2c6"
            roughness={0.88}
          />
        </mesh>
      </group>
      {/* Right planter lanterns (2) & tropical greenery */}
      <PlanterLantern position={[4.95, 0.91, 0.92]} withLight />
      <PlanterLantern position={[7.45, 0.91, 0.92]} />
      <TropicalPlantCluster position={[3.92, 0.91, 0.64]} scale={1.06} seed={23} variant="broad" />
      <TropicalPlantCluster position={[5.78, 0.91, 0.64]} scale={0.94} seed={29} variant="fern" />
      <TropicalPlantCluster position={[7.82, 0.91, 0.58]} scale={1.08} seed={31} variant="broad" />

      {/* Instanced smooth river stones on top of both planters */}
      <PlanterPebbles />

      {/* 8. Rectangular entrance light frame */}
      <EntranceLightFrame />

      <group name="street-side-menu-board" position={[3.68, 0.18, 0.97]} rotation={[0, -0.12, 0]}>
        <mesh position={[0, 0.83, 0]} material={shared.matteBlackSteel}>
          <boxGeometry args={[0.69, 1.28, 0.052]} />
        </mesh>
        <mesh position={[0, 0.83, 0.028]}>
          <planeGeometry args={[0.61, 1.18]} />
          <meshBasicMaterial map={textures.menuTea} toneMapped={false} />
        </mesh>
        {[-0.24, 0.24].map((x) => (
          <mesh key={x} position={[x, 0.12, 0]} material={shared.matteBlackSteel}>
            <boxGeometry args={[0.05, 0.24, 0.36]} />
          </mesh>
        ))}
      </group>

      {/* 9. Two Realistic Black Metal Hinged Entrance Gates */}
      <MetalGateLeaf side="left" gateRef={leftGateRef} leafWidth={GATE_HINGE_OFFSET} />
      <MetalGateLeaf side="right" gateRef={rightGateRef} leafWidth={GATE_HINGE_OFFSET} />
    </group>
  );
});
