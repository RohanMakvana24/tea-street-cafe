'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getSharedSceneAssets } from '@/lib/three/sharedAssets';
import { MetalGateLeaf } from './EntranceArchitecture';
import type { TextureBundle } from '@/lib/three/textures';

const CURB_SEGMENTS_PER_SIDE = 27;
const LANE_DASH_COUNT = 23;

export function CourtyardMarkings() {
  const curb = useRef<THREE.InstancedMesh>(null);
  const stripe = useRef<THREE.InstancedMesh>(null);
  const shared = getSharedSceneAssets();

  useEffect(() => {
    const transform = new THREE.Object3D();
    for (let i = 0; i < CURB_SEGMENTS_PER_SIDE * 2; i++) {
      const left = i < CURB_SEGMENTS_PER_SIDE;
      transform.position.set(left ? -3.27 : 1.85, 0.269, -1.02 - (i % CURB_SEGMENTS_PER_SIDE) * 1.23);
      transform.scale.set(0.14, 0.074, 1.23);
      transform.updateMatrix();
      curb.current!.setMatrixAt(i, transform.matrix);
      curb.current!.setColorAt(i, new THREE.Color(i % 2 ? '#302d29' : '#c29532'));
    }
    for (let i = 0; i < LANE_DASH_COUNT; i++) {
      transform.position.set(-0.66, 0.236, -1.35 - i * 1.43);
      transform.scale.set(0.085, 0.002, 0.46);
      transform.updateMatrix();
      stripe.current!.setMatrixAt(i, transform.matrix);
      stripe.current!.setColorAt(i, new THREE.Color(i % 3 ? '#d4cdbb' : '#aba395'));
    }
    curb.current!.computeBoundingSphere();
    stripe.current!.computeBoundingSphere();
  }, [shared]);

  return (
    <>
      <instancedMesh ref={curb} args={[shared.unitBox, undefined, CURB_SEGMENTS_PER_SIDE * 2]} receiveShadow>
        <meshStandardMaterial roughness={0.94} />
      </instancedMesh>
      <instancedMesh ref={stripe} args={[shared.unitBox, undefined, LANE_DASH_COUNT]} receiveShadow>
        <meshStandardMaterial roughness={1} />
      </instancedMesh>
    </>
  );
}

function benchSection(outer: number, inner: number, height: number) {
  const shape = new THREE.Shape();
  const halfOpening = Math.PI / 7;
  const start = Math.PI + halfOpening;
  const end = 3 * Math.PI - halfOpening;
  shape.absarc(0, 0, outer, start, end, false);
  shape.lineTo(Math.cos(end) * inner, Math.sin(end) * inner);
  shape.absarc(0, 0, inner, end, start, true);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    curveSegments: 32,
    bevelEnabled: false,
  });
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

export function CurvedGroupBench({ textures }: { textures: TextureBundle }) {
  const geometries = useMemo(() => ({
    seat: benchSection(2.14, 1.43, 0.46),
    back: benchSection(2.3, 2.085, 0.94),
  }), []);
  useEffect(() => () => {
    geometries.seat.dispose();
    geometries.back.dispose();
  }, [geometries]);

  return (
    <group name="curved-group-seating" position={[4.34, 0.29, -22.6]}>
      <mesh geometry={geometries.seat} castShadow receiveShadow>
        <meshStandardMaterial color="#b3974d" roughness={0.96} bumpMap={textures.concreteBump} bumpScale={0.017} />
      </mesh>
      <mesh geometry={geometries.back} castShadow receiveShadow>
        <meshStandardMaterial color="#a78a42" roughness={0.96} bumpMap={textures.concreteBump} bumpScale={0.017} />
      </mesh>
    </group>
  );
}

export function SeatingCanopy({ start, end, textures }: { start: number; end: number; textures: TextureBundle }) {
  const shared = getSharedSceneAssets();
  const length = start - end;
  const center = (start + end) / 2;
  const posts = Math.ceil(length / 3);
  return (
    <group name="covered-seating" position={[0, 0, center]}>
      <mesh position={[-5.55, 3.5, 0]} rotation={[0, 0, -0.055]} castShadow receiveShadow>
        <boxGeometry args={[4.95, 0.12, length + 0.16]} />
        <meshStandardMaterial color="#464947" bumpMap={textures.corrugatedBump} bumpScale={0.045} roughness={0.86} metalness={0.28} />
      </mesh>
      <mesh position={[-3.15, 3.38, 0]} scale={[0.1, 0.18, length]} geometry={shared.unitBox} material={shared.matteBlackSteel} />
      {Array.from({ length: posts + 1 }, (_, i) => (
        <mesh
          key={i}
          position={[-3.26, 1.83, length / 2 - i * length / posts]}
          scale={[0.085, 3.12, 0.085]}
          geometry={shared.unitBox}
          material={shared.matteBlackSteel}
          castShadow
        />
      ))}
      <mesh position={[-3.38, 3.29, 0]} userData={{ lightGroup: 'shop' }}>
        <boxGeometry args={[0.046, 0.036, length - 0.3]} />
        <meshStandardMaterial color="#fff8ec" emissive="#fff3dc" emissiveIntensity={1.3} />
      </mesh>
    </group>
  );
}

const STRING_SPANS = [
  { start: [-6.4, 4.05, 0.1], end: [-3.35, 4.0, 0.8] },
  { start: [3.35, 4.05, 0.8], end: [7.2, 4.1, 0.4] },
  ...Array.from({ length: 10 }, (_, i) => ({
    start: [2.35, 3.85, -3.7 - i * 3.05],
    end: [7.35, 4.15, -5.5 - i * 3.05],
  })),
];

export function CourtyardLighting() {
  const bulbRef = useRef<THREE.InstancedMesh>(null);
  const strings = useMemo(() => STRING_SPANS.map(({start, end}) => {
    const first = new THREE.Vector3(...start);
    const last = new THREE.Vector3(...end);
    const midpoint = first.clone().lerp(last, 0.5);
    midpoint.y -= 0.57;
    return new THREE.QuadraticBezierCurve3(first, midpoint, last);
  }), []);

  useEffect(() => {
    const transform = new THREE.Object3D();
    for (const [index, string] of strings.entries()) {
      for (let bulb = 0; bulb < 12; bulb++) {
        string.getPoint((bulb + 0.5) / 12, transform.position);
        transform.position.y -= 0.02;
        transform.updateMatrix();
        bulbRef.current!.setMatrixAt(index * 12 + bulb, transform.matrix);
      }
    }
    bulbRef.current!.computeBoundingSphere();
  }, [strings]);

  return (
    <group name="courtyard-lanterns-and-string-lights">
      {strings.map((string, i) => (
        <mesh key={i}>
          <tubeGeometry args={[string, 12, 0.009, 4, false]} />
          <meshStandardMaterial color="#24241c" roughness={0.94} />
        </mesh>
      ))}
      <instancedMesh ref={bulbRef} args={[undefined, undefined, strings.length * 12]} userData={{ lightGroup: 'decorative' }}>
        <sphereGeometry args={[0.035, 6, 4]} />
        <meshStandardMaterial color="#fff1cc" emissive="#ffba57" emissiveIntensity={2.4} />
      </instancedMesh>
      {[-4.9, -10.8, -16.7, -23.1, -30.4].map((z) => (
        <group key={z} position={[z === -23.1 ? 6.9 : 2.05, 0.29, z]}>
          <mesh position={[0, 1.59, 0]}>
            <cylinderGeometry args={[0.036, 0.045, 3.18, 8]} />
            <meshStandardMaterial color="#2e2b24" roughness={0.83} />
          </mesh>
          <mesh position={[0, 3.18, 0]}>
            <cylinderGeometry args={[0.06, 0.21, 0.12, 12]} />
            <meshStandardMaterial color="#373028" roughness={0.84} />
          </mesh>
          <mesh position={[0, 3.055, 0]} userData={{ lightGroup: 'decorative' }}>
            <sphereGeometry args={[0.066, 8, 6]} />
            <meshStandardMaterial color="#fff5dd" emissive="#ffce82" emissiveIntensity={2.3} />
          </mesh>
        </group>
      ))}
      <pointLight position={[-2.7, 3.0, -3.8]} color="#fff1dd" intensity={12} distance={11} userData={{ lightGroup: 'shop' }} />
      <pointLight position={[1.9, 3.15, -7.8]} color="#ffe8c0" intensity={12} distance={12} userData={{ lightGroup: 'decorative' }} />
      <pointLight position={[3.0, 3.65, -23.3]} color="#ffe0ad" intensity={24} distance={14} userData={{ lightGroup: 'decorative' }} />
    </group>
  );
}

export function RearCourtyardGate({ textures }: { textures: TextureBundle }) {
  const shared = getSharedSceneAssets();
  return (
    <group name="rear-courtyard-gate">
      {/* A matching pair of mesh leaves opens beyond the boundary. */}
      <group position={[-0.66, 0.05, -33.88]} scale={[0.8, 0.77, 1]}>
        <MetalGateLeaf side="left" openAngle={1.34} />
        <MetalGateLeaf side="right" openAngle={1.34} />
      </group>
      {[-3.23, 1.91].map((x) => (
        <mesh key={x} position={[x, 1.36, -34.2]} scale={[0.17, 2.72, 0.22]}
          geometry={shared.unitBox} material={shared.matteBlackSteel} castShadow />
      ))}
      <mesh position={[-0.66, 2.68, -34.2]} scale={[5.3, 0.12, 0.22]}
        geometry={shared.unitBox} material={shared.matteBlackSteel} castShadow />
      <mesh position={[-0.66, 0.11, -36.4]} receiveShadow>
        <boxGeometry args={[5.05, 0.25, 4]} />
        <meshStandardMaterial color="#c9bcaa" bumpMap={textures.concreteBump} bumpScale={0.025} roughness={0.95} />
      </mesh>
      <mesh position={[-0.66, 0.13, -39.2]} rotation={[-Math.PI / 2 - Math.atan2(0.21, 1.6), 0, 0]} receiveShadow>
        <planeGeometry args={[5.05, Math.hypot(1.6, 0.21)]} />
        <meshStandardMaterial color="#c9bcaa" bumpMap={textures.concreteBump} bumpScale={0.025} roughness={0.95} />
      </mesh>
    </group>
  );
}
