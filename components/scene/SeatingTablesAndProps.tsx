'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TextureBundle } from '@/lib/three/textures';
import { sceneState } from '@/lib/three/sceneState';
import { performanceManager } from '@/lib/three/performanceManager';
import { getSharedSceneAssets } from '@/lib/three/sharedAssets';
import type { TableFoodPreset } from '@/lib/three/seatingSystem';
import { TropicalPlantCluster } from './EntranceArchitecture';

const _steamWorldPos = new THREE.Vector3();

/** Gentle rising steam wisps above hot TeaStreet ceramic teacups (distance-culled for zero off-screen CPU cost) */
function CupSteamWisps({
  textures,
  position,
}: {
  textures: TextureBundle;
  position: [number, number, number];
}) {
  const groupRef = useRef<THREE.Group>(null);
  const shared = useMemo(() => getSharedSceneAssets(), []);
  const particles = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        offset: i / 7,
        xJitter: Math.sin(i * 3.7) * 0.016,
        zJitter: Math.cos(i * 2.9) * 0.016,
        speed: 0.34 + (i % 3) * 0.06,
        baseScale: 0.052 + (i % 3) * 0.016,
      })),
    []
  );

  useFrame(({ clock, camera }) => {
    const grp = groupRef.current;
    if (!grp || performanceManager.tabHidden) return;
    grp.getWorldPosition(_steamWorldPos);
    const far = camera.position.distanceToSquared(_steamWorldPos) > 64;
    if (grp.visible === far) {
      grp.visible = !far;
    }
    if (far) return;

    const t = sceneState.reducedMotion ? 0.45 : clock.getElapsedTime();
    const children = grp.children;
    for (let idx = 0; idx < children.length; idx++) {
      const p = particles[idx];
      if (!p) continue;
      const child = children[idx];
      const life = (t * p.speed + p.offset) % 1;
      child.position.set(
        p.xJitter + Math.sin(t * 1.9 + idx) * 0.016 * life,
        life * 0.22,
        p.zJitter + Math.cos(t * 1.6 + idx) * 0.014 * life
      );
      const sc = p.baseScale * (0.55 + life * 1.3);
      child.scale.set(sc, sc, 1);
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(life * Math.PI) * 0.26;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {particles.map((_, idx) => (
        <mesh
          key={idx}
          geometry={shared.unitPlane}
          rotation={[0, Math.PI / 3 + idx * 0.4, 0]}
        >
          <meshBasicMaterial
            map={textures.steamPuff}
            transparent
            opacity={0.2}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Mounted ONLY on the single hero cup that syncs with Hero Female hand pickup (avoids 6 idle useFrame hooks) */
function HeroCupPickupSync({
  cupBodyRef,
}: {
  cupBodyRef: React.RefObject<THREE.Group | null>;
}) {
  useFrame(() => {
    const body = cupBodyRef.current;
    if (!body) return;
    const shouldShow = !sceneState.heroFemaleSipping;
    if (body.visible !== shouldShow) {
      body.visible = shouldShow;
    }
  });
  return null;
}

/**
 * TeaStreet-branded glazed ivory ceramic teacup on porcelain saucer with masala chai & steam.
 * Supports `syncHeroPickup` so the cup cleanly lifts off its saucer into the foreground
 * character's hand bone during her drinking cycle (saucer remains grounded on the tabletop).
 */
export function TeaStreetCeramicCup({
  position,
  rotationY = 0,
  textures,
  withSteam = true,
  syncHeroPickup = false,
}: {
  position: [number, number, number];
  rotationY?: number;
  textures: TextureBundle;
  withSteam?: boolean;
  syncHeroPickup?: boolean;
}) {
  const cupBodyRef = useRef<THREE.Group>(null);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {syncHeroPickup && <HeroCupPickupSync cupBodyRef={cupBodyRef} />}
      {/* Porcelain saucer stays grounded on tabletop */}
      <mesh position={[0, 0.006, 0]} receiveShadow>
        <cylinderGeometry args={[0.084, 0.06, 0.012, 18]} />
        <meshStandardMaterial color="#f2ece0" roughness={0.22} metalness={0.05} />
      </mesh>
      {/* Cup body, handle, chai liquid & rising steam */}
      <group ref={cupBodyRef}>
        <mesh position={[0, 0.054, 0]} receiveShadow>
          <cylinderGeometry args={[0.05, 0.04, 0.088, 18, 1, false]} />
          <meshStandardMaterial
            map={textures.teaCupLogo}
            roughness={0.2}
            metalness={0.05}
          />
        </mesh>
        <mesh position={[0.05, 0.056, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <torusGeometry args={[0.022, 0.006, 8, 14, Math.PI]} />
          <meshStandardMaterial color="#efe8da" roughness={0.22} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.044, 16]} />
          <meshStandardMaterial color="#a36234" roughness={0.12} metalness={0.08} />
        </mesh>
        {withSteam && <CupSteamWisps textures={textures} position={[0, 0.1, 0]} />}
      </group>
    </group>
  );
}

/** Sculpted 3D Gujarati Gathiya & Khaman snack plate with green chilli garnish */
function GathiyaSnackPlate({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.008, 0]} receiveShadow>
        <cylinderGeometry args={[0.115, 0.088, 0.016, 18]} />
        <meshStandardMaterial color="#252423" roughness={0.55} metalness={0.12} />
      </mesh>
      {[
        [-0.036, 0.026, -0.022, 0.2],
        [0.028, 0.026, -0.026, -0.4],
        [-0.026, 0.026, 0.034, 0.65],
        [0.036, 0.026, 0.028, -0.15],
        [0.0, 0.048, 0.002, 0.35],
      ].map(([gx, gy, gz, rot], i) => (
        <mesh key={i} position={[gx, gy, gz]} rotation={[0, rot, 0]}>
          <boxGeometry args={[0.044, 0.026, 0.042]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? '#e3b63a' : '#d8a62d'}
            roughness={0.78}
          />
        </mesh>
      ))}
      {[-0.038, 0.0, 0.042].map((zOff, i) => (
        <mesh
          key={i}
          position={[0.014 * (i - 1), 0.032, zOff]}
          rotation={[0.2, i * 0.9, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.0055, 0.0055, 0.09, 8]} />
          <meshStandardMaterial color="#e8c052" roughness={0.72} />
        </mesh>
      ))}
      <mesh position={[0.01, 0.064, 0.005]} rotation={[0.15, 0.5, Math.PI / 2.2]}>
        <cylinderGeometry args={[0.005, 0.0025, 0.052, 8]} />
        <meshStandardMaterial color="#3c7d2d" roughness={0.42} />
      </mesh>
    </group>
  );
}

/** Sculpted 3D glossy saffron-orange coiled Jalebi serving plate */
function JalebiPlate({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.008, 0]} receiveShadow>
        <cylinderGeometry args={[0.115, 0.088, 0.016, 18]} />
        <meshStandardMaterial color="#ece5d8" roughness={0.24} metalness={0.05} />
      </mesh>
      {[
        [-0.022, 0.022, 0.015, 0.042, 0.08],
        [0.024, 0.022, -0.014, 0.04, -0.1],
        [0.004, 0.035, 0.005, 0.036, 0.14],
        [-0.013, 0.045, -0.007, 0.028, -0.12],
        [0.013, 0.051, 0.004, 0.023, 0.06],
      ].map(([jx, jy, jz, rad, tilt], i) => (
        <mesh
          key={i}
          position={[jx, jy, jz]}
          rotation={[Math.PI / 2 + tilt, tilt * 0.8, i * 0.7]}
        >
          <torusGeometry args={[rad, 0.009, 8, 16]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? '#f06b12' : '#ff821c'}
            roughness={0.18}
            metalness={0.08}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Sculpted 3D Flaky Golden Paratha Plate with melting butter cube & curd katori (Family Table) */
function ParathaPlate({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Brushed steel thali plate */}
      <mesh position={[0, 0.007, 0]} receiveShadow>
        <cylinderGeometry args={[0.135, 0.115, 0.014, 18]} />
        <meshStandardMaterial color="#b7bcc4" metalness={0.74} roughness={0.32} />
      </mesh>
      {/* Two stacked golden-brown roasted parathas */}
      <mesh position={[-0.018, 0.018, 0.01]} rotation={[0.04, 0.3, 0]}>
        <cylinderGeometry args={[0.088, 0.09, 0.01, 16]} />
        <meshStandardMaterial color="#c88d42" roughness={0.76} />
      </mesh>
      <mesh position={[0.012, 0.026, -0.008]} rotation={[-0.03, -0.4, 0.03]}>
        <cylinderGeometry args={[0.084, 0.086, 0.01, 16]} />
        <meshStandardMaterial color="#d49a4c" roughness={0.74} />
      </mesh>
      {/* Melting butter pat */}
      <mesh position={[0.01, 0.036, -0.006]} rotation={[0, 0.5, 0]}>
        <boxGeometry args={[0.026, 0.01, 0.026]} />
        <meshStandardMaterial color="#fae08c" roughness={0.32} />
      </mesh>
      {/* Small white curd katori on plate edge */}
      <group position={[-0.075, 0.014, -0.055]}>
        <mesh position={[0, 0.014, 0]}>
          <cylinderGeometry args={[0.032, 0.024, 0.028, 12]} />
          <meshStandardMaterial color="#adb4be" metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.027, 12]} />
          <meshStandardMaterial color="#faf6ee" roughness={0.36} />
        </mesh>
      </group>
    </group>
  );
}

/** Chilled Beverage Glass: Creamy Saffron Lassi, Fresh Mango/Orange Juice, or Layered Cold Coffee */
function CafeDrinkGlass({
  position,
  variant,
}: {
  position: [number, number, number];
  variant: 'lassi' | 'juice' | 'cold_coffee';
}) {
  const liquidColor =
    variant === 'lassi'
      ? '#f7efe0'
      : variant === 'juice'
      ? '#f5921d'
      : '#6e472b';
  const topColor =
    variant === 'lassi'
      ? '#fcf7ec'
      : variant === 'juice'
      ? '#ffa936'
      : '#efe6d8';
  const strawColor =
    variant === 'juice'
      ? '#e54d38'
      : variant === 'cold_coffee'
      ? '#1d1e22'
      : '#d99a2e';

  return (
    <group position={position}>
      {/* Clear outer glass tumbler */}
      <mesh position={[0, 0.068, 0]}>
        <cylinderGeometry args={[0.036, 0.028, 0.136, 14]} />
        <meshStandardMaterial
          color="#ffffff"
          transparent
          opacity={0.32}
          roughness={0.08}
          metalness={0.14}
          depthWrite={false}
        />
      </mesh>
      {/* Beverage liquid core */}
      <mesh position={[0, 0.058, 0]}>
        <cylinderGeometry args={[0.032, 0.025, 0.112, 14]} />
        <meshStandardMaterial color={liquidColor} roughness={0.3} />
      </mesh>
      {/* Foam / cream / saffron garnish crown */}
      <mesh position={[0, 0.118, 0]}>
        <cylinderGeometry args={[0.032, 0.031, 0.016, 14]} />
        <meshStandardMaterial color={topColor} roughness={0.48} />
      </mesh>
      {/* Angled drinking straw (juice & cold coffee) */}
      {variant !== 'lassi' && (
        <mesh position={[0.01, 0.12, 0]} rotation={[0.08, 0, -0.2]}>
          <cylinderGeometry args={[0.0032, 0.0032, 0.16, 8]} />
          <meshStandardMaterial color={strawColor} roughness={0.42} />
        </mesh>
      )}
    </group>
  );
}

/** Sculpted 3D Wood-Fired Pizza on round wooden board (Friends Table) */
function WoodFiredPizzaBoard({ position }: { position: [number, number, number] }) {
  const toppings = useMemo(
    () => [
      [-0.05, 0.03, '#c83424'],
      [0.055, -0.02, '#c83424'],
      [-0.01, -0.06, '#c83424'],
      [0.035, 0.055, '#3b7d31'],
      [-0.06, -0.03, '#3b7d31'],
      [0.01, 0.01, '#262320'],
      [0.07, 0.02, '#262320'],
      [-0.02, 0.065, '#e8a229'],
    ] as Array<[number, number, string]>,
    []
  );

  return (
    <group position={position}>
      {/* Round wooden serving paddle */}
      <mesh position={[0, 0.008, 0]} receiveShadow>
        <cylinderGeometry args={[0.165, 0.16, 0.016, 20]} />
        <meshStandardMaterial color="#784f2c" roughness={0.62} />
      </mesh>
      {/* Golden baked crust rim */}
      <mesh position={[0, 0.022, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.132, 0.016, 8, 20]} />
        <meshStandardMaterial color="#d49342" roughness={0.76} />
      </mesh>
      {/* Melted mozzarella & tomato base */}
      <mesh position={[0, 0.021, 0]}>
        <cylinderGeometry args={[0.132, 0.134, 0.01, 18]} />
        <meshStandardMaterial color="#f2c45a" roughness={0.48} />
      </mesh>
      {/* Pepper, olive & basil toppings */}
      {toppings.map(([tx, tz, col], i) => (
        <mesh key={i} position={[tx, 0.028, tz]}>
          <cylinderGeometry args={[0.013, 0.013, 0.006, 8]} />
          <meshStandardMaterial color={col} roughness={0.55} />
        </mesh>
      ))}
    </group>
  );
}

/** Sculpted 3D Gourmet Café Burger on ceramic plate (Friends Table) */
function GourmetBurgerPlate({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.006, 0]} receiveShadow>
        <cylinderGeometry args={[0.09, 0.072, 0.012, 16]} />
        <meshStandardMaterial color="#252423" roughness={0.55} />
      </mesh>
      {/* Bottom brioche bun */}
      <mesh position={[0, 0.022, 0]}>
        <cylinderGeometry args={[0.052, 0.048, 0.02, 14]} />
        <meshStandardMaterial color="#d38e3d" roughness={0.7} />
      </mesh>
      {/* Crisp green lettuce & grilled patty */}
      <mesh position={[0, 0.036, 0]}>
        <cylinderGeometry args={[0.056, 0.055, 0.009, 12]} />
        <meshStandardMaterial color="#4a8e32" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.048, 0]}>
        <cylinderGeometry args={[0.051, 0.051, 0.018, 14]} />
        <meshStandardMaterial color="#59331e" roughness={0.78} />
      </mesh>
      {/* Melted cheddar slice */}
      <mesh position={[0, 0.059, 0]} rotation={[0, 0.4, 0]}>
        <boxGeometry args={[0.088, 0.006, 0.088]} />
        <meshStandardMaterial color="#f5b42a" roughness={0.38} />
      </mesh>
      {/* Domed top bun */}
      <mesh position={[0, 0.062, 0]}>
        <sphereGeometry args={[0.052, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color="#c97e2f" roughness={0.58} />
      </mesh>
    </group>
  );
}

/** Crispy Golden French Fries Basket + Ketchup Dip (Friends Table) */
function FrenchFriesCup({ position }: { position: [number, number, number] }) {
  const fries = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        x: Math.cos(i * 1.1) * 0.022,
        z: Math.sin(i * 1.1) * 0.022,
        rx: (Math.sin(i * 2.3) * 0.24),
        rz: (Math.cos(i * 1.9) * 0.24),
        h: 0.095 + (i % 3) * 0.016,
      })),
    []
  );

  return (
    <group position={position}>
      {/* Matte black metal fry cup */}
      <mesh position={[0, 0.042, 0]}>
        <cylinderGeometry args={[0.042, 0.032, 0.084, 12]} />
        <meshStandardMaterial color="#1d1f24" metalness={0.7} roughness={0.38} />
      </mesh>
      {fries.map((f, i) => (
        <mesh
          key={i}
          position={[f.x, 0.072, f.z]}
          rotation={[f.rx, i * 0.5, f.rz]}
        >
          <boxGeometry args={[0.0085, f.h, 0.0085]} />
          <meshStandardMaterial color="#eab23c" roughness={0.68} />
        </mesh>
      ))}
      {/* Small tomato ketchup ramekin */}
      <group position={[0.068, 0, 0.025]}>
        <mesh position={[0, 0.012, 0]}>
          <cylinderGeometry args={[0.024, 0.019, 0.024, 12]} />
          <meshStandardMaterial color="#ece7de" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.02, 12]} />
          <meshStandardMaterial color="#b8241c" roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
}

/** Vertical-ribbed brass & warm frosted glass table lantern (14 brass ribs instanced -> 1 draw call) */
export function RibbedTableLantern({
  position,
  withPointLight = false,
}: {
  position: [number, number, number];
  withPointLight?: boolean;
}) {
  const ribsInstRef = useRef<THREE.InstancedMesh>(null);
  const shared = useMemo(() => getSharedSceneAssets(), []);

  useEffect(() => {
    const mesh = ribsInstRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      dummy.position.set(Math.cos(ang) * 0.064, 0.115, Math.sin(ang) * 0.064);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.0032, 0.18, 0.0032);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);

  return (
    <group position={position}>
      <mesh position={[0, 0.014, 0]} material={shared.lanternBronze}>
        <cylinderGeometry args={[0.072, 0.078, 0.028, 16]} />
      </mesh>
      <mesh position={[0, 0.115, 0]} material={shared.lanternGlow}>
        <cylinderGeometry args={[0.056, 0.056, 0.175, 16]} />
      </mesh>
      <instancedMesh
        ref={ribsInstRef}
        args={[shared.unitCylinder12, shared.lanternRibBronze, 14]}
      />
      <mesh position={[0, 0.21, 0]} material={shared.lanternBronze}>
        <cylinderGeometry args={[0.074, 0.074, 0.018, 16]} />
      </mesh>
      {withPointLight && (
        <pointLight
          position={[0, 0.28, 0]}
          color="#ffd29a"
          intensity={3.1}
          distance={4.6}
          decay={2}
          userData={{ lightGroup: 'lantern' }}
        />
      )}
    </group>
  );
}

/**
 * Detailed Hero Foreground Dining Table (Table 01 — Young Couple):
 * Round solid walnut wood tabletop with woven chairs facing each other from the
 * unified seat anchor list, TeaStreet branded cups with steam & live sip pickup,
 * Gathiya/Khaman & Jalebi plates, ribbed lantern & mini potted herb plant.
 */
export function HeroDiningTable({
  position,
  textures,
}: {
  position: [number, number, number];
  textures: TextureBundle;
}) {
  const tableTopY = 0.75;

  return (
    <group position={position} name="hero-foreground-table">
      {/* Grounding soft contact shadow beneath round table and chairs */}
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.35, 2.35]} />
        <meshBasicMaterial
          map={textures.contactShadow}
          transparent
          opacity={0.76}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* Weighted circular cast-iron base & central column */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <cylinderGeometry args={[0.28, 0.3, 0.036, 22]} />
        <meshStandardMaterial color="#15171b" metalness={0.84} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.37, 0]}>
        <cylinderGeometry args={[0.046, 0.056, 0.72, 16]} />
        <meshStandardMaterial color="#16181c" metalness={0.86} roughness={0.28} />
      </mesh>

      {/* Round solid walnut tabletop with recessed steel apron */}
      <mesh position={[0, tableTopY - 0.036, 0]}>
        <cylinderGeometry args={[0.48, 0.48, 0.024, 28]} />
        <meshStandardMaterial color="#17191d" metalness={0.78} roughness={0.36} />
      </mesh>
      <mesh position={[0, tableTopY - 0.01, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.56, 0.555, 0.042, 32]} />
        <meshStandardMaterial
          map={textures.tableWoodColor}
          bumpMap={textures.tableWoodBump}
          bumpScale={0.016}
          roughness={0.38}
          metalness={0.06}
        />
      </mesh>

      {/* Couple Tabletop Culinary Cluster (seated flush at y = tableTopY + 0.011) */}
      <group position={[0, tableTopY + 0.011, 0]}>
        {/* Warm glow covered by dedicated overhead couple SpotLight + emissive lantern */}
        <RibbedTableLantern position={[-0.04, 0, -0.02]} />

        {/* Mini ivory ceramic tabletop potted herb plant */}
        <group position={[-0.15, 0, 0.14]}>
          <mesh position={[0, 0.055, 0]}>
            <cylinderGeometry args={[0.052, 0.042, 0.11, 14]} />
            <meshStandardMaterial color="#ebe4d8" roughness={0.38} />
          </mesh>
          <TropicalPlantCluster
            position={[0, 0.1, 0]}
            scale={0.18}
            seed={97}
            variant="broad"
          />
        </group>

        {/* Female partner's TeaStreet cup — seamlessly hands off to her hand bone during sipping */}
        <TeaStreetCeramicCup
          position={[0.14, 0, 0.25]}
          rotationY={Math.PI * 0.48}
          textures={textures}
          withSteam
          syncHeroPickup
        />

        {/* Male partner's TeaStreet ceramic teacup */}
        <TeaStreetCeramicCup
          position={[0.08, 0, -0.28]}
          rotationY={-Math.PI * 0.4}
          textures={textures}
          withSteam
        />

        {/* Sculpted Gujarati Gathiya & Khaman plate */}
        <GathiyaSnackPlate position={[0.24, 0, 0.04]} />

        {/* Sculpted glossy coiled saffron Jalebi plate */}
        <JalebiPlate position={[0.21, 0, -0.18]} />

        {/* Mint chutney ceramic katori */}
        <group position={[0.07, 0, 0.1]}>
          <mesh position={[0, 0.012, 0]}>
            <cylinderGeometry args={[0.026, 0.02, 0.024, 12]} />
            <meshStandardMaterial color="#2a2928" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.021, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.021, 10]} />
            <meshStandardMaterial color="#3d7a32" roughness={0.35} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * Table-specific realistic 3D food & beverage arrangements mounted flush on y = 0.761m:
 * - `family`: Gujarati snacks (Gathiya/Khaman), Paratha plates with curd, Lassi & Mango/Orange Juice
 * - `friends`: Wood-Fired Pizza board, Gourmet Burgers, Crispy French Fries cup & Cold Coffee glasses
 * - `group`: TeaStreet cups with steam, Gujarati snacks & Jalebi
 * - `ambient_tea` / `ambient_snacks`: Hot tea cups & snacks for surrounding courtyard tables
 */
export function TableFoodDisplay({
  preset,
  textures,
}: {
  preset: TableFoodPreset;
  textures: TextureBundle;
}) {
  if (preset === 'family') {
    return (
      <group position={[0, 0.761, 0]}>
        <ParathaPlate position={[-0.22, 0, 0.2]} />
        <GathiyaSnackPlate position={[0.22, 0, -0.2]} />
        <JalebiPlate position={[-0.2, 0, -0.22]} />
        <CafeDrinkGlass position={[0.24, 0, 0.24]} variant="lassi" />
        <CafeDrinkGlass position={[-0.04, 0, -0.3]} variant="juice" />
        <CafeDrinkGlass position={[0.06, 0, 0.3]} variant="juice" />
        <TeaStreetCeramicCup
          position={[0.3, 0, 0.02]}
          rotationY={-1.2}
          textures={textures}
          withSteam
        />
      </group>
    );
  }

  if (preset === 'boys_group') {
    return (
      <group position={[0, 0.761, 0]}>
        <WoodFiredPizzaBoard position={[-0.18, 0, -0.18]} />
        <GourmetBurgerPlate position={[0.24, 0, -0.2]} />
        <GourmetBurgerPlate position={[-0.22, 0, 0.24]} />
        <FrenchFriesCup position={[0.16, 0, 0.22]} />
        <CafeDrinkGlass position={[0.32, 0, 0.04]} variant="cold_coffee" />
        <CafeDrinkGlass position={[-0.31, 0, 0.04]} variant="cold_coffee" />
      </group>
    );
  }

  if (preset === 'girls_group') {
    return (
      <group position={[0, 0.761, 0]}>
        <GathiyaSnackPlate position={[0.2, 0, -0.2]} />
        <JalebiPlate position={[-0.2, 0, 0.2]} />
        <TeaStreetCeramicCup
          position={[-0.22, 0, -0.2]}
          rotationY={0.8}
          textures={textures}
          withSteam
        />
        <TeaStreetCeramicCup
          position={[0.28, 0, 0.04]}
          rotationY={-1.1}
          textures={textures}
          withSteam
        />
        <CafeDrinkGlass position={[0.22, 0, 0.24]} variant="cold_coffee" />
        <CafeDrinkGlass position={[-0.28, 0, 0.02]} variant="juice" />
      </group>
    );
  }

  if (preset === 'closing_tea') {
    return <ClosingTeaTableCluster textures={textures} />;
  }

  if (preset === 'ambient_snacks') {
    return (
      <group position={[0, 0.761, 0]}>
        <GathiyaSnackPlate position={[0.2, 0, -0.18]} />
        <TeaStreetCeramicCup
          position={[-0.22, 0, 0.18]}
          rotationY={0.7}
          textures={textures}
          withSteam={false}
        />
      </group>
    );
  }

  // ambient_tea
  return (
    <group position={[0, 0.761, 0]}>
      <TeaStreetCeramicCup
        position={[-0.22, 0, 0.18]}
        rotationY={0.8}
        textures={textures}
        withSteam={false}
      />
      <JalebiPlate position={[0.18, 0, -0.18]} />
    </group>
  );
}

const CLOSING_STEAM_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uSway;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float h = uv.y;
    float t = uTime * 0.65 + uPhase;
    // Organic dual-frequency curling drift as steam rises above the hot chai
    float curlX = sin(h * 5.2 - t * 1.45) * 0.022 * h + sin(h * 2.4 - t * 0.7) * 0.014 * h * uSway;
    float curlZ = cos(h * 4.4 - t * 1.18 + uPhase) * 0.018 * h;
    // Gently widen the ribbon toward the top as vapor disperses
    pos.x = pos.x * (0.68 + h * 1.25) + curlX;
    pos.z += curlZ;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const CLOSING_STEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec2(3.1, 1.7);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    // Scroll wispy vapor upward continuously
    vec2 flowUv = vec2(vUv.x * 2.4 + sin(vUv.y * 4.0 - uTime * 0.6 + uPhase) * 0.22, vUv.y * 2.6 - uTime * 0.42 + uPhase * 0.5);
    float n1 = fbm(flowUv);
    float n2 = fbm(flowUv * 1.7 - vec2(0.0, uTime * 0.28));
    float wisp = smoothstep(0.32, 0.84, n1 * 0.65 + n2 * 0.45);

    // Soft horizontal feathered veil & smooth vertical rise/dissolve envelope
    float horizMask = sin(vUv.x * 3.14159265);
    horizMask = pow(max(horizMask, 0.0), 1.65);
    float riseIn = smoothstep(0.0, 0.18, vUv.y);
    float fadeOut = 1.0 - smoothstep(0.42, 1.0, vUv.y);

    float alpha = wisp * horizMask * riseIn * fadeOut * 0.24;
    if (alpha < 0.004) discard;

    // Warm ivory vapor tinted subtly by the nearby golden table lantern
    vec3 col = mix(vec3(1.0, 0.94, 0.84), vec3(0.96, 0.94, 0.91), vUv.y);
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Realistic continuous curling tea steam rendered with 5 layered wispy GLSL ribbons.
 * Slow, organic, translucent vapor that never looks like thick white smoke or looping blobs.
 */
function ClosingTeaSteam({ position }: { position: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);

  const ribbons = useMemo(
    () => [
      { rotY: 0.08, x: 0.0, z: 0.0, w: 0.082, h: 0.26, phase: 0.2, sway: 1.0 },
      { rotY: 0.72, x: 0.008, z: -0.006, w: 0.074, h: 0.24, phase: 2.1, sway: -0.9 },
      { rotY: -0.58, x: -0.009, z: 0.005, w: 0.078, h: 0.25, phase: 4.0, sway: 1.15 },
      { rotY: 1.38, x: 0.004, z: 0.007, w: 0.068, h: 0.22, phase: 5.4, sway: -0.75 },
      { rotY: -1.18, x: -0.006, z: -0.007, w: 0.072, h: 0.23, phase: 1.3, sway: 0.85 },
    ],
    []
  );

  useFrame(({ clock, camera }) => {
    const grp = groupRef.current;
    if (!grp || performanceManager.tabHidden) return;
    grp.getWorldPosition(_steamWorldPos);
    const far = camera.position.distanceToSquared(_steamWorldPos) > 121;
    if (grp.visible === far) {
      grp.visible = !far;
    }
    if (far) return;

    const t = sceneState.reducedMotion ? 1.4 : clock.getElapsedTime();
    for (let i = 0; i < grp.children.length; i++) {
      const mesh = grp.children[i] as THREE.Mesh;
      const mat = mesh.material as THREE.ShaderMaterial | undefined;
      if (mat?.uniforms?.uTime) {
        mat.uniforms.uTime.value = t;
      }
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {ribbons.map((r, idx) => (
        <mesh
          key={idx}
          position={[r.x, r.h * 0.5, r.z]}
          rotation={[0, r.rotY, 0]}
          renderOrder={4}
        >
          <planeGeometry args={[r.w, r.h, 4, 18]} />
          <shaderMaterial
            vertexShader={CLOSING_STEAM_VERT}
            fragmentShader={CLOSING_STEAM_FRAG}
            uniforms={{
              uTime: { value: 0 },
              uPhase: { value: r.phase },
              uSway: { value: r.sway },
            }}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Hero Matte-Satin Black Ceramic TeaStreet Cup & Saucer (Section 07 Close-Up):
 * LatheGeometry curved porcelain profile with flipped UVs so the crisp warm-ivory
 * TeaStreet logo & amber emblem face the camera upright and left-to-right, filled
 * with hot glossy masala chai and continuous curling steam.
 */
function ClosingBlackTeaStreetCup({
  position,
  rotationY = 0,
  textures,
}: {
  position: [number, number, number];
  rotationY?: number;
  textures: TextureBundle;
}) {
  const { cupOuterGeo, cupInnerGeo, saucerGeo } = useMemo(() => {
    // Sculpted curved teacup outer silhouette (v = 0 foot -> v = 1 lip)
    const outerPts = [
      new THREE.Vector2(0.036, 0.008),
      new THREE.Vector2(0.039, 0.015),
      new THREE.Vector2(0.045, 0.032),
      new THREE.Vector2(0.052, 0.056),
      new THREE.Vector2(0.056, 0.082),
      new THREE.Vector2(0.058, 0.104),
      new THREE.Vector2(0.057, 0.111),
    ];
    const outer = new THREE.LatheGeometry(outerPts, 40);
    // Flip horizontal UV so printed TeaStreet wordmark reads cleanly left-to-right on outside wall
    const uvAttr = outer.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setX(i, 1 - uvAttr.getX(i));
    }
    uvAttr.needsUpdate = true;
    outer.computeVertexNormals();

    // Inner glazed porcelain cavity so rim thickness & interior look realistic up close
    const innerPts = [
      new THREE.Vector2(0.057, 0.111),
      new THREE.Vector2(0.053, 0.11),
      new THREE.Vector2(0.051, 0.094),
      new THREE.Vector2(0.044, 0.04),
      new THREE.Vector2(0.032, 0.018),
      new THREE.Vector2(0.001, 0.018),
    ];
    const inner = new THREE.LatheGeometry(innerPts, 32);
    inner.computeVertexNormals();

    // Matching matte-black ceramic saucer with foot ring & gently raised rim
    const saucerPts = [
      new THREE.Vector2(0.001, 0.002),
      new THREE.Vector2(0.05, 0.002),
      new THREE.Vector2(0.058, 0.004),
      new THREE.Vector2(0.078, 0.011),
      new THREE.Vector2(0.096, 0.021),
      new THREE.Vector2(0.098, 0.025),
      new THREE.Vector2(0.094, 0.026),
      new THREE.Vector2(0.074, 0.015),
      new THREE.Vector2(0.044, 0.009),
      new THREE.Vector2(0.001, 0.009),
    ];
    const saucer = new THREE.LatheGeometry(saucerPts, 40);
    saucer.computeVertexNormals();

    return { cupOuterGeo: outer, cupInnerGeo: inner, saucerGeo: saucer };
  }, []);

  return (
    <group position={position} rotation={[0, rotationY, 0]} name="closing-black-teacup">
      {/* Subtle grounding contact shadow under saucer */}
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.23, 0.23]} />
        <meshBasicMaterial
          map={textures.contactShadow}
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>

      {/* Matching matte-satin black stoneware saucer */}
      <mesh geometry={saucerGeo} receiveShadow>
        <meshPhysicalMaterial
          color="#13151a"
          roughness={0.34}
          metalness={0.08}
          clearcoat={0.36}
          clearcoatRoughness={0.28}
        />
      </mesh>

      {/* Subtle warm-gold accent ring inside saucer well */}
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.092, 0.0955, 40]} />
        <meshStandardMaterial
          color="#d9a148"
          metalness={0.78}
          roughness={0.32}
        />
      </mesh>

      {/* Curved black ceramic cup body rotated by Math.PI so u' = 0.5 TeaStreet logo faces +Z */}
      <mesh
        geometry={cupOuterGeo}
        rotation={[0, Math.PI, 0]}
        receiveShadow
      >
        <meshPhysicalMaterial
          map={textures.blackTeaCupLogo}
          roughness={0.32}
          metalness={0.06}
          clearcoat={0.42}
          clearcoatRoughness={0.24}
        />
      </mesh>

      {/* Inner warm-dark glazed wall */}
      <mesh geometry={cupInnerGeo} receiveShadow>
        <meshPhysicalMaterial
          color="#181a20"
          roughness={0.22}
          metalness={0.05}
          clearcoat={0.62}
          clearcoatRoughness={0.18}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Sculpted curved ceramic ear handle on right silhouette (+X) */}
      <mesh
        position={[0.055, 0.066, 0]}
        rotation={[0, 0, -Math.PI / 2 + 0.06]}
      >
        <torusGeometry args={[0.027, 0.0068, 12, 24, Math.PI * 1.06]} />
        <meshPhysicalMaterial
          color="#15171c"
          roughness={0.32}
          metalness={0.08}
          clearcoat={0.42}
          clearcoatRoughness={0.24}
        />
      </mesh>

      {/* Realistic hot masala chai liquid surface with subtle warm sheen */}
      <mesh position={[0, 0.097, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.051, 32]} />
        <meshPhysicalMaterial
          color="#a8622e"
          roughness={0.1}
          metalness={0.04}
          clearcoat={0.96}
          clearcoatRoughness={0.06}
        />
      </mesh>
      {/* Subtle creamy chai foam meniscus ring along inner ceramic rim */}
      <mesh position={[0, 0.0976, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.045, 0.0512, 32]} />
        <meshStandardMaterial
          color="#cf8d52"
          roughness={0.32}
          transparent
          opacity={0.65}
        />
      </mesh>

      {/* Continuous organic curling tea steam */}
      <ClosingTeaSteam position={[0, 0.102, 0]} />
    </group>
  );
}

/** Small matte dark stoneware ceramic plate holding 5 sculpted golden baked tea biscuits */
function GoldenTeaBiscuitsPlate({
  position,
  textures,
}: {
  position: [number, number, number];
  textures: TextureBundle;
}) {
  const plateGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.001, 0.002),
      new THREE.Vector2(0.064, 0.002),
      new THREE.Vector2(0.095, 0.011),
      new THREE.Vector2(0.112, 0.022),
      new THREE.Vector2(0.109, 0.024),
      new THREE.Vector2(0.088, 0.013),
      new THREE.Vector2(0.058, 0.008),
      new THREE.Vector2(0.001, 0.008),
    ];
    const geo = new THREE.LatheGeometry(pts, 36);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const biscuits: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    color: string;
  }> = [
    { pos: [-0.036, 0.015, 0.018], rot: [0.06, 0.4, -0.05], color: '#cf9548' },
    { pos: [0.032, 0.015, 0.024], rot: [-0.05, -0.6, 0.04], color: '#c78a3e' },
    { pos: [0.002, 0.015, -0.032], rot: [0.04, 1.1, 0.02], color: '#d49b50' },
    { pos: [-0.012, 0.027, 0.004], rot: [0.22, 0.8, -0.18], color: '#d89f54' },
    { pos: [0.024, 0.026, -0.008], rot: [-0.18, -0.3, 0.24], color: '#c98d42' },
  ];

  return (
    <group position={position} name="closing-biscuits-plate">
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.25, 0.25]} />
        <meshBasicMaterial
          map={textures.contactShadow}
          transparent
          opacity={0.5}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={plateGeo} receiveShadow>
        <meshStandardMaterial
          color="#1a1c21"
          roughness={0.38}
          metalness={0.1}
        />
      </mesh>
      {biscuits.map((b, i) => (
        <group key={i} position={b.pos} rotation={b.rot}>
          {/* Baked crisp golden cookie body */}
          <mesh receiveShadow>
            <cylinderGeometry args={[0.029, 0.031, 0.011, 18]} />
            <meshStandardMaterial color={b.color} roughness={0.78} />
          </mesh>
          {/* Slightly darker toasted golden biscuit rim */}
          <mesh position={[0, 0.002, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.027, 0.0038, 8, 18]} />
            <meshStandardMaterial color="#b27430" roughness={0.82} />
          </mesh>
          {/* Subtle bakery jeera/pistachio crumb accents */}
          {[-0.011, 0.009, 0.0].map((cx, j) => (
            <mesh
              key={j}
              position={[cx, 0.006, (j - 1) * 0.009]}
              rotation={[0, j * 1.1, 0]}
            >
              <boxGeometry args={[0.0045, 0.0015, 0.0022]} />
              <meshStandardMaterial color="#75491c" roughness={0.85} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Section 07 Hero Courtyard Tabletop Arrangement (mounted flush on existing Table 07 at y = 0.761m):
 * - Matte-satin black ceramic TeaStreet tea cup & saucer with hot masala chai & continuous curling steam
 * - Small matte stoneware plate with sculpted golden biscuits
 * - Ribbed warm brass-and-frosted-amber table lantern with soft warm illumination
 * - Compact decorative ceramic tabletop plant
 */
function ClosingTeaTableCluster({ textures }: { textures: TextureBundle }) {
  return (
    <group position={[0, 0.761, 0]} name="closing-tea-table-cluster">
      {/* Hero Black Ceramic TeaStreet Cup & Saucer — positioned for right-third rule-of-thirds framing */}
      <ClosingBlackTeaStreetCup
        position={[0.18, 0, 0.22]}
        rotationY={-0.14}
        textures={textures}
      />

      {/* Sculpted Golden Tea Biscuits on Small Matte Ceramic Plate */}
      <GoldenTeaBiscuitsPlate position={[-0.06, 0, 0.23]} textures={textures} />

      {/* Warm Ribbed Brass & Amber Frosted Table Lantern (warm rim-highlight on cup & steam) */}
      <RibbedTableLantern position={[0.05, 0, -0.14]} withPointLight />

      {/* Compact Decorative Matte Charcoal Ceramic Tabletop Plant */}
      <group position={[0.29, 0, -0.16]}>
        <mesh position={[0, 0.048, 0]} receiveShadow>
          <cylinderGeometry args={[0.048, 0.038, 0.096, 16]} />
          <meshStandardMaterial color="#1d2026" roughness={0.54} metalness={0.14} />
        </mesh>
        <mesh position={[0, 0.092, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.043, 14]} />
          <meshStandardMaterial color="#1f1711" roughness={0.95} />
        </mesh>
        <TropicalPlantCluster
          position={[0, 0.088, 0]}
          scale={0.16}
          seed={142}
          variant="broad"
        />
      </group>
    </group>
  );
}
