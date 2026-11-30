'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TextureBundle } from '@/lib/three/textures';
import {
  CAFE_TABLES,
  type TableFoodPreset,
} from '@/lib/three/seatingSystem';
import { getSharedSceneAssets } from '@/lib/three/sharedAssets';
import { CourtyardLighting, CourtyardLane, CurvedGroupBench, RearCourtyardGate, SeatingCanopy } from './CourtyardDetails';
import { TropicalPlantCluster, WallSconce } from './EntranceArchitecture';
import {
  HeroDiningTable,
  TableFoodDisplay,
} from './SeatingTablesAndProps';

interface CourtyardAndSeatingProps {
  textures: TextureBundle;
}

/**
 * Instanced batch renderer for ALL 29 woven-rattan café chairs across all 9 courtyard tables.
 * Merges the chair's static steel frame (4 legs + under-frame + curved rim + 2 armrests)
 * and woven rattan body (seat cushion + curved backrest) once, then renders all 29 chairs
 * in just 3 draw calls total instead of 319 individual meshes!
 */
function InstancedCafeChairs({ textures }: { textures: TextureBundle }) {
  const steelInstRef = useRef<THREE.InstancedMesh>(null);
  const rattanInstRef = useRef<THREE.InstancedMesh>(null);
  const shadowInstRef = useRef<THREE.InstancedMesh>(null);

  const chairTransforms = useMemo(() => {
    const list: Array<{ x: number; y: number; z: number; rotY: number }> = [];
    for (const table of CAFE_TABLES) {
      const cosT = Math.cos(table.rotationY);
      const sinT = Math.sin(table.rotationY);
      for (const ch of table.chairs) {
        const lx = ch.localPos[0];
        const ly = ch.localPos[1];
        const lz = ch.localPos[2];
        const wx = table.position[0] + lx * cosT + lz * sinT;
        const wy = table.position[1] + ly;
        const wz = table.position[2] - lx * sinT + lz * cosT;
        list.push({
          x: wx,
          y: wy,
          z: wz,
          rotY: table.rotationY + ch.localRotY,
        });
      }
    }
    return list;
  }, []);

  const { steelGeo, rattanGeo, shadowGeo } = useMemo(() => {
    const tmpMat = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();
    const tmpEuler = new THREE.Euler();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3(1, 1, 1);

    const buildTransformed = (
      geo: THREE.BufferGeometry,
      px: number,
      py: number,
      pz: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const nonIndexed = geo.index ? geo.toNonIndexed() : geo.clone();
      geo.dispose();
      tmpPos.set(px, py, pz);
      tmpEuler.set(rx, ry, rz);
      tmpQuat.setFromEuler(tmpEuler);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      nonIndexed.applyMatrix4(tmpMat);
      return nonIndexed;
    };

    // 1. Matte-black tubular steel frame parts
    const steelParts: THREE.BufferGeometry[] = [];
    const legSpecs: Array<[number, number, number, number, number]> = [
      [-0.2, 0.23, -0.2, 0.08, -0.08],
      [0.2, 0.23, -0.2, 0.08, 0.08],
      [-0.2, 0.23, 0.2, -0.08, -0.08],
      [0.2, 0.23, 0.2, -0.08, 0.08],
    ];
    for (const [lx, ly, lz, rx, rz] of legSpecs) {
      steelParts.push(
        buildTransformed(
          new THREE.CylinderGeometry(0.013, 0.0095, 0.48, 8),
          lx,
          ly,
          lz,
          rx,
          0,
          rz
        )
      );
    }
    // Under-seat perimeter frame
    steelParts.push(
      buildTransformed(new THREE.BoxGeometry(0.43, 0.022, 0.43), 0, 0.44, 0)
    );
    // Curved top rim
    steelParts.push(
      buildTransformed(
        new THREE.TorusGeometry(0.258, 0.011, 7, 18, Math.PI * 1.16),
        0,
        0.85,
        -0.02,
        Math.PI / 2,
        0,
        Math.PI
      )
    );
    // Side armrest supports
    for (const ax of [-0.23, 0.23]) {
      steelParts.push(
        buildTransformed(
          new THREE.CylinderGeometry(0.011, 0.011, 0.42, 8),
          ax,
          0.65,
          -0.1,
          -0.08,
          0,
          0
        )
      );
    }
    const mergedSteel = mergeGeometries(steelParts, false)!;
    steelParts.forEach((g) => g.dispose());

    // 2. Woven rattan seat cushion + wrap-around backrest
    const rattanParts: THREE.BufferGeometry[] = [
      buildTransformed(new THREE.BoxGeometry(0.47, 0.036, 0.45), 0, 0.468, 0),
      buildTransformed(
        new THREE.CylinderGeometry(
          0.258,
          0.242,
          0.34,
          18,
          1,
          true,
          -Math.PI * 0.58,
          Math.PI * 1.16
        ),
        0,
        0.68,
        -0.02,
        0,
        Math.PI,
        0
      ),
    ];
    const mergedRattan = mergeGeometries(rattanParts, false)!;
    rattanParts.forEach((g) => g.dispose());

    // 3. Soft contact shadow plane
    const sGeo = new THREE.PlaneGeometry(0.76, 0.76);
    sGeo.rotateX(-Math.PI / 2);
    sGeo.translate(0, 0.006, 0);

    return { steelGeo: mergedSteel, rattanGeo: mergedRattan, shadowGeo: sGeo };
  }, []);

  useEffect(() => {
    return () => {
      steelGeo.dispose();
      rattanGeo.dispose();
      shadowGeo.dispose();
    };
  }, [steelGeo, rattanGeo, shadowGeo]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    chairTransforms.forEach((ch, i) => {
      dummy.position.set(ch.x, ch.y, ch.z);
      dummy.rotation.set(0, ch.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      steelInstRef.current?.setMatrixAt(i, dummy.matrix);
      rattanInstRef.current?.setMatrixAt(i, dummy.matrix);
      shadowInstRef.current?.setMatrixAt(i, dummy.matrix);
    });
    for (const ref of [steelInstRef, rattanInstRef, shadowInstRef]) {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        ref.current.computeBoundingSphere();
      }
    }
  }, [chairTransforms]);

  const shared = useMemo(() => getSharedSceneAssets(), []);
  const count = chairTransforms.length;

  return (
    <group name="instanced-cafe-chairs">
      <instancedMesh
        ref={steelInstRef}
        args={[steelGeo, shared.matteBlackSteel, count]}
        castShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={rattanInstRef}
        args={[rattanGeo, undefined, count]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial
          map={textures.rattanColor}
          bumpMap={textures.rattanBump}
          bumpScale={0.02}
          roughness={0.79}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
      <instancedMesh
        ref={shadowInstRef}
        args={[shadowGeo, undefined, count]}
        frustumCulled={false}
      >
        <meshBasicMaterial
          map={textures.contactShadow}
          transparent
          opacity={0.56}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </instancedMesh>
    </group>
  );
}

/** Realistic wooden café table with calibrated lamp & table food cluster (chairs batched globally) */
function CafeTableSet({
  position,
  rotationY = 0,
  textures,
  foodPreset,
  withWarmLight = false,
}: {
  position: [number, number, number];
  rotationY?: number;
  textures: TextureBundle;
  foodPreset?: TableFoodPreset;
  withWarmLight?: boolean;
}) {
  const shared = useMemo(() => getSharedSceneAssets(), []);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Soft radial contact shadow grounding table & chairs cleanly on tiles/gravel */}
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.15, 2.15]} />
        <meshBasicMaterial
          map={textures.contactShadow}
          transparent
          opacity={0.76}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* Matte black central steel pedestal column */}
      <mesh
        position={[0, 0.37, 0]}
        geometry={shared.unitCylinder12}
        scale={[0.044, 0.72, 0.044]}
        material={shared.matteBlackSteel}
      />
      {/* Square weighted cast-iron base plate */}
      <mesh
        position={[0, 0.02, 0]}
        geometry={shared.unitBox}
        scale={[0.48, 0.032, 0.48]}
        material={shared.matteBlackSteel}
        receiveShadow
      />
      <mesh
        position={[0, 0.046, 0]}
        geometry={shared.unitCylinder12}
        scale={[0.1, 0.03, 0.1]}
        material={shared.brushedDarkSteel}
      />

      {/* Solid walnut/teak tabletop with recessed dark steel under-apron */}
      <mesh
        position={[0, 0.71, 0]}
        geometry={shared.unitBox}
        scale={[0.84, 0.022, 0.84]}
        material={shared.matteBlackSteel}
      />
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.92, 0.042, 0.92]} />
        <meshStandardMaterial
          map={textures.tableWoodColor}
          bumpMap={textures.tableWoodBump}
          bumpScale={0.015}
          roughness={0.46}
          metalness={0.05}
        />
      </mesh>

      {/* Warm glowing frosted cube café table lamp (skipped on closing_tea which mounts RibbedTableLantern) */}
      {foodPreset !== 'closing_tea' && (
        <group position={[0, 0.761, 0]}>
          <mesh
            position={[0, 0.015, 0]}
            geometry={shared.unitBox}
            scale={[0.12, 0.03, 0.12]}
            material={shared.matteBlackSteel}
          />
          <mesh
            position={[0, 0.1, 0]}
            geometry={shared.unitBox}
            scale={[0.1, 0.145, 0.1]}
            material={shared.lanternGlow}
          />
          <mesh
            position={[0, 0.18, 0]}
            geometry={shared.unitBox}
            scale={[0.11, 0.016, 0.11]}
            material={shared.matteBlackSteel}
          />
          {/* Subtle warm facial glow for featured family/friends/group review tables */}
          {withWarmLight && (
            <pointLight
              position={[0, 0.34, 0]}
              color="#ffd199"
              intensity={2.6}
              distance={4.2}
              decay={2}
              userData={{ lightGroup: 'lantern' }}
            />
          )}
        </group>
      )}

      {/* Realistic table-specific 3D food & beverages */}
      {foodPreset && <TableFoodDisplay preset={foodPreset} textures={textures} />}
    </group>
  );
}

/** Architectural dark ceramic potted tropical plant with contact shadow grounding */
function PottedPlant({
  position,
  scale = 1,
  seed = 1,
  variant = 'broad',
  textures,
}: {
  position: [number, number, number];
  scale?: number;
  seed?: number;
  variant?: 'broad' | 'fern';
  textures: TextureBundle;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.82, 0.82]} />
        <meshBasicMaterial
          map={textures.contactShadow}
          transparent
          opacity={0.75}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
      <mesh position={[0, 0.24, 0]} receiveShadow>
        <cylinderGeometry args={[0.25, 0.19, 0.48, 14]} />
        <meshStandardMaterial color="#1d1f23" roughness={0.62} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.47, 0]}>
        <torusGeometry args={[0.245, 0.022, 7, 14]} />
        <meshStandardMaterial color="#25282d" roughness={0.56} metalness={0.22} />
      </mesh>
      <mesh position={[0, 0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.22, 12]} />
        <meshStandardMaterial color="#1d1610" roughness={0.95} />
      </mesh>
      <TropicalPlantCluster
        position={[0, 0.43, 0]}
        scale={0.8}
        seed={seed}
        variant={variant}
      />
    </group>
  );
}

/**
 * Complete TeaStreet interior courtyard:
 * calibrated matte-satin slate pedestrian walkway, raised left gravel terrace & continuous
 * dark metal curb with instanced recessed golden LED edge lights, all 9 occupied courtyard tables,
 * globally instanced woven chairs (29 chairs in 3 draw calls), boundary walls, sconces, and greenery.
 */
export const CourtyardAndSeating = React.memo(function CourtyardAndSeating({
  textures,
}: CourtyardAndSeatingProps) {
  const concreteProps = {
    map: textures.concreteColor,
    bumpMap: textures.concreteBump,
    bumpScale: 0.025,
    roughness: 0.95,
    color: '#c9bcaa',
  };
  return (
    <group name="courtyard-and-seating">
      <mesh position={[0, 0.11, -17.2]} receiveShadow>
        <boxGeometry args={[16.6, 0.25, 34.4]} />
        <meshStandardMaterial {...concreteProps} />
      </mesh>
      <CourtyardLane textures={textures} />
      <CurvedGroupBench textures={textures} />
      <CourtyardLighting />
      <SeatingCanopy start={-0.66} end={-6.85} textures={textures} />
      <SeatingCanopy start={-22.1} end={-33.8} textures={textures} />
      <mesh position={[-8.05, 1.32, -27.9]} receiveShadow>
        <boxGeometry args={[0.48, 2.64, 12.6]} />
        <meshStandardMaterial {...concreteProps} />
      </mesh>
      <mesh position={[-5.55, 0.267, -27.95]} receiveShadow>
        <boxGeometry args={[4.5, 0.06, 11.7]} />
        <meshStandardMaterial {...concreteProps} />
      </mesh>
      {/* Left forecourt seating terrace */}
      <group>
        <mesh position={[-5.58, 0.27, -3.76]} receiveShadow>
          <boxGeometry args={[4.5, 0.06, 6.2]} />
          <meshStandardMaterial
            map={textures.concreteColor}
            bumpMap={textures.concreteBump}
            bumpScale={0.028}
            roughness={0.92}
            metalness={0.02}
          />
        </mesh>

        <mesh position={[-7.95, 1.92, -3.76]} castShadow receiveShadow>
          <boxGeometry args={[0.45, 3.85, 6.3]} />
          <meshStandardMaterial {...concreteProps} />
        </mesh>

        <PottedPlant
          position={[-7.1, 0.3, -1.9]}
          scale={1.12}
          seed={41}
          variant="broad"
          textures={textures}
        />
        <PottedPlant
          position={[-6.85, 0.3, -5.75]}
          scale={1.15}
          seed={44}
          variant="broad"
          textures={textures}
        />
        <PottedPlant
          position={[-4.65, 0.3, -6.38]}
          scale={1.08}
          seed={47}
          variant="fern"
          textures={textures}
        />
      </group>

      {/* Potted plants along walkway curb framing each shop's vertical menu wall */}
      <PottedPlant
        position={[-3.32, 0.24, -6.54]}
        scale={0.72}
        seed={51}
        variant="broad"
        textures={textures}
      />
      <PottedPlant
        position={[-3.3, 0.24, -11.64]}
        scale={0.72}
        seed={53}
        variant="broad"
        textures={textures}
      />
      <PottedPlant
        position={[-3.3, 0.24, -16.74]}
        scale={0.72}
        seed={57}
        variant="broad"
        textures={textures}
      />
      <PottedPlant
        position={[-3.08, 0.24, -22.45]}
        scale={0.96}
        seed={59}
        variant="fern"
        textures={textures}
      />

      <mesh position={[4.75, 0.262, -18.95]} receiveShadow>
        <boxGeometry args={[5.8, 0.056, 30.8]} />
        <meshStandardMaterial {...concreteProps} />
      </mesh>
      {/* Low architectural accent planters framing the refined walkway edge */}
      <PottedPlant
        position={[2.22, 0.29, -3.95]}
        scale={0.78}
        seed={67}
        variant="fern"
        textures={textures}
      />
      <PottedPlant
        position={[2.18, 0.29, -6.95]}
        scale={0.76}
        seed={71}
        variant="broad"
        textures={textures}
      />
      <PottedPlant
        position={[6.6, 0.29, -25.7]}
        scale={0.78}
        seed={73}
        variant="fern"
        textures={textures}
      />

      <mesh position={[7.32, 0.35, -17.55]} castShadow receiveShadow>
        <boxGeometry args={[1.05, 0.20, 33.4]} />
        <meshStandardMaterial color="#494c52" roughness={0.86} />
      </mesh>

            <InstancedCafeChairs textures={textures} />

      {/* Unified Occupied Café Tables */}
      {CAFE_TABLES.map((table) =>
        table.variant === 'hero_round' ? (
          <HeroDiningTable
            key={table.tableId}
            position={table.position}
            textures={textures}
          />
        ) : (
          <CafeTableSet
            key={table.tableId}
            position={table.position}
            rotationY={table.rotationY}
            textures={textures}
            foodPreset={table.foodPreset}
            withWarmLight={false}
          />
        )
      )}

      {/* Tropical foliage clusters along right wall planter strip */}
      {Array.from({ length: 21 }, (_, i) => -1.6 - i * 1.55).map((pz, i) => (
        <TropicalPlantCluster
          key={i}
          position={[7.25, 0.45, pz]}
          scale={0.92 + (i % 3) * 0.12}
          seed={61 + i * 7}
          variant={i % 2 === 0 ? 'broad' : 'fern'}
        />
      ))}

      {/* Consolidated warm architectural lighting across rear seating terrace & rear courtyard */}
      <pointLight
        position={[3.6, 3.05, -19.8]}
        color="#ffc47d"
        intensity={11.5}
        distance={18}
        decay={1.85}
        userData={{ lightGroup: 'decorative' }}
      />

      <mesh position={[8.05, 1.22, -17.2]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 2.44, 34.4]} />
        <meshStandardMaterial {...concreteProps} />
      </mesh>
      <mesh position={[-5.74, 1.22, -34.2]} castShadow receiveShadow>
        <boxGeometry args={[5.12, 2.44, 0.48]} />
        <meshStandardMaterial {...concreteProps} />
      </mesh>
      <mesh position={[5.08, 1.22, -34.2]} castShadow receiveShadow>
        <boxGeometry args={[6.44, 2.44, 0.48]} />
        <meshStandardMaterial {...concreteProps} />
      </mesh>
      <RearCourtyardGate textures={textures} />
      <PottedPlant
        position={[-7.4, 0.30, -32.8]}
        scale={1.12}
        seed={81}
        variant="broad"
        textures={textures}
      />
      <PottedPlant
        position={[-3.9, 0.297, -33.4]}
        scale={1.04}
        seed={83}
        variant="fern"
        textures={textures}
      />
      <PottedPlant
        position={[7, 0.29, -33.4]}
        scale={1.15}
        seed={89}
        variant="broad"
        textures={textures}
      />
    </group>
  );
});
