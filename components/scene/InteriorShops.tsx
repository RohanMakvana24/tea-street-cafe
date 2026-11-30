'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TextureBundle } from '@/lib/three/textures';
import { sceneState } from '@/lib/three/sceneState';
import { performanceManager } from '@/lib/three/performanceManager';
import { environmentController } from '@/lib/three/environmentSystem';
import { getSharedSceneAssets } from '@/lib/three/sharedAssets';
import { WallSconce } from './EntranceArchitecture';

const _steamWorldPos = new THREE.Vector3();
const _ovenWorldPos = new THREE.Vector3(-5.97, 1.8, -13.7);

interface InteriorShopsProps {
  textures: TextureBundle;
  isSoftwareGl: boolean;
}

/**
 * Physical hinged opening shop awning with ribbed matte-black metal canopy,
 * calibrated warm linear under-awning LED strip (shielded from menu board),
 * and two articulated gas-strut stay arms that mechanically telescope on hinge rotation.
 */
function ShopAwning({
  shopIndex,
  xFront,
  roofY,
  textures,
}: {
  shopIndex: 0 | 1 | 2;
  xFront: number;
  roofY: number;
  textures: TextureBundle;
}) {
  const pivotRef = useRef<THREE.Group>(null);
  const leftStrutRef = useRef<THREE.Mesh>(null);
  const rightStrutRef = useRef<THREE.Mesh>(null);
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const restAngle = THREE.MathUtils.degToRad(56);
  const openAngle = THREE.MathUtils.degToRad(98);
  const panelHeight = 0.84;
  const panelWidth = 2.68;

  const jambAttachY = -0.58;
  const jambAttachX = -0.02;
  const panelAttachDist = 0.56;

  const initializedRef = useRef(false);
  const lastProgressRef = useRef(-1);
  const lastShopMultRef = useRef(-1);

  useFrame((_, rawDelta) => {
    if (performanceManager.tabHidden) return;
    const dt = performanceManager.getSafeDelta(rawDelta);
    const pivot = pivotRef.current;
    if (!pivot) return;

    const progress =
      sceneState.zoomedBoardShopIndex === shopIndex
        ? 1
        : THREE.MathUtils.clamp(sceneState.awningProgress[shopIndex], 0, 1);
    const targetRotZ = THREE.MathUtils.lerp(restAngle, openAngle, progress);
    const shopMult = environmentController.current.lights.shop;

    // Update awning LED intensity whenever environment light multiplier changes even if awning is settled
    if (ledMatRef.current && Math.abs(shopMult - lastShopMultRef.current) > 0.002) {
      ledMatRef.current.emissiveIntensity =
        THREE.MathUtils.lerp(1.55, 2.05, progress) * shopMult;
      lastShopMultRef.current = shopMult;
    }

    // Skip per-frame strut trig & matrix writes once awning has settled
    if (
      initializedRef.current &&
      Math.abs(pivot.rotation.z - targetRotZ) < 0.0004 &&
      Math.abs(progress - lastProgressRef.current) < 0.0004
    ) {
      return;
    }

    const lambda = sceneState.reducedMotion ? 20 : 7.5;
    pivot.rotation.z = initializedRef.current
      ? THREE.MathUtils.damp(pivot.rotation.z, targetRotZ, lambda, dt)
      : targetRotZ;
    initializedRef.current = true;
    lastProgressRef.current = progress;
    sceneState.shadowsDirty = true;

    const theta = pivot.rotation.z;
    const lugX = Math.sin(theta) * panelAttachDist;
    const lugY = -Math.cos(theta) * panelAttachDist;

    const dx = lugX - jambAttachX;
    const dy = lugY - jambAttachY;
    const strutLen = Math.hypot(dx, dy);
    const midX = (jambAttachX + lugX) * 0.5;
    const midY = (jambAttachY + lugY) * 0.5;
    const strutAngle = Math.atan2(dy, dx) - Math.PI / 2;

    for (const strut of [leftStrutRef.current, rightStrutRef.current]) {
      if (!strut) continue;
      strut.position.x = midX;
      strut.position.y = midY;
      strut.rotation.z = strutAngle;
      strut.scale.y = strutLen;
    }

    if (ledMatRef.current) {
      // Restrained architectural luminance modulated smoothly by time-of-day (zero shader recompilation)
      ledMatRef.current.emissiveIntensity =
        THREE.MathUtils.lerp(1.55, 2.05, progress) * shopMult;
      lastShopMultRef.current = shopMult;
    }
  });

  return (
    <group position={[xFront + 0.14, roofY - 0.11, -0.08]}>
      {/* Fixed horizontal hinge barrel & mounting brackets along the upper lintel */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.026, 0.026, panelWidth + 0.06, 14]} />
        <meshStandardMaterial color="#181b20" metalness={0.86} roughness={0.28} />
      </mesh>
      {[-1.18, 0, 1.18].map((hz, i) => (
        <mesh key={i} position={[-0.03, 0, hz]}>
          <boxGeometry args={[0.08, 0.06, 0.08]} />
          <meshStandardMaterial color="#101216" metalness={0.85} roughness={0.32} />
        </mesh>
      ))}

      {/* Articulated left & right telescopic steel gas-strut stay arms */}
      <mesh ref={leftStrutRef} position={[0.2, -0.4, 1.24]}>
        <cylinderGeometry args={[0.014, 0.014, 1, 10]} />
        <meshStandardMaterial color="#252930" metalness={0.88} roughness={0.26} />
      </mesh>
      <mesh ref={rightStrutRef} position={[0.2, -0.4, -1.24]}>
        <cylinderGeometry args={[0.014, 0.014, 1, 10]} />
        <meshStandardMaterial color="#252930" metalness={0.88} roughness={0.26} />
      </mesh>

      {/* Hinged rotating canopy leaf */}
      <group ref={pivotRef} rotation={[0, 0, restAngle]}>
        <mesh position={[0, -panelHeight / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.048, panelHeight, panelWidth]} />
          <meshStandardMaterial
            color="#15181d"
            bumpMap={textures.corrugatedBump}
            bumpScale={0.02}
            metalness={0.78}
            roughness={0.34}
          />
        </mesh>
        <mesh position={[0.005, -panelHeight, 0]}>
          <boxGeometry args={[0.065, 0.04, panelWidth + 0.02]} />
          <meshStandardMaterial color="#22262e" metalness={0.85} roughness={0.28} />
        </mesh>
        {[-panelWidth / 2, panelWidth / 2].map((sz, i) => (
          <mesh key={i} position={[0.005, -panelHeight / 2, sz]}>
            <boxGeometry args={[0.062, panelHeight, 0.036]} />
            <meshStandardMaterial color="#1d2026" metalness={0.85} roughness={0.3} />
          </mesh>
        ))}

        {/* Slim recessed architectural warm LED channel under awning edge */}
        <mesh position={[-0.03, -panelHeight * 0.62, 0]}>
          <boxGeometry args={[0.016, 0.024, panelWidth - 0.24]} />
          <meshStandardMaterial
            ref={ledMatRef}
            color="#fff3dc"
            emissive="#f6ae48"
            emissiveIntensity={1.85}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Reusable subtle animated rising steam / warm kitchen aroma wisps */
function RisingSteamWisps({
  textures,
  position,
  count = 14,
  spreadZ = 0.26,
  riseHeight = 1.05,
  opacityPeak = 0.24,
}: {
  textures: TextureBundle;
  position: [number, number, number];
  count?: number;
  spreadZ?: number;
  riseHeight?: number;
  opacityPeak?: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const shared = useMemo(() => getSharedSceneAssets(), []);
  const particles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        offset: i / count,
        xJitter: Math.sin(i * 4.3) * 0.12,
        zJitter: Math.cos(i * 3.1) * spreadZ,
        speed: 0.2 + (i % 4) * 0.038,
        baseScale: 0.18 + (i % 3) * 0.065,
      })),
    [count, spreadZ]
  );

  useFrame(({ clock, camera }) => {
    const grp = groupRef.current;
    if (!grp || performanceManager.tabHidden) return;

    grp.getWorldPosition(_steamWorldPos);
    const far = camera.position.distanceToSquared(_steamWorldPos) > 225;
    if (grp.visible === far) {
      grp.visible = !far;
    }
    if (far) return;

    const t = sceneState.reducedMotion ? 0.5 : clock.getElapsedTime();
    grp.children.forEach((child, idx) => {
      const p = particles[idx];
      if (!p) return;
      const life = (t * p.speed + p.offset) % 1;
      child.position.set(
        p.xJitter + Math.sin(t * 1.3 + idx) * 0.065 * life,
        life * riseHeight,
        p.zJitter + Math.cos(t * 1.05 + idx) * 0.055 * life
      );
      const scale = p.baseScale * (0.6 + life * 1.45);
      child.scale.set(scale, scale, 1);
      const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(life * Math.PI) * opacityPeak;
    });
  });

  return (
    <group ref={groupRef} position={position}>
      {particles.map((_, idx) => (
        <mesh
          key={idx}
          geometry={shared.unitPlane}
          rotation={[0, Math.PI / 2, 0]}
        >
          <meshBasicMaterial
            map={textures.steamPuff}
            transparent
            opacity={opacityPeak * 0.65}
            depthWrite={false}
            blending={THREE.NormalBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Sculpted multi-layered gourmet burger prop (bun dome, lettuce, melted cheddar, patty, bottom bun) */
function GourmetBurgerProp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Bottom toasted brioche bun */}
      <mesh position={[0, 0.015, 0]}>
        <cylinderGeometry args={[0.066, 0.062, 0.026, 14]} />
        <meshStandardMaterial color="#c9853b" roughness={0.68} />
      </mesh>
      {/* Seared herb veggie patty */}
      <mesh position={[0, 0.036, 0]}>
        <cylinderGeometry args={[0.068, 0.068, 0.022, 14]} />
        <meshStandardMaterial color="#4e2b17" roughness={0.78} />
      </mesh>
      {/* Melted cheddar cheese square overhang */}
      <mesh position={[0, 0.05, 0]} rotation={[0, Math.PI / 4, 0]}>
        <boxGeometry args={[0.105, 0.008, 0.105]} />
        <meshStandardMaterial color="#eab02b" roughness={0.42} />
      </mesh>
      {/* Crisp green lettuce ruffled rim */}
      <mesh position={[0, 0.057, 0]}>
        <cylinderGeometry args={[0.072, 0.069, 0.009, 12]} />
        <meshStandardMaterial color="#4e8c32" roughness={0.65} />
      </mesh>
      {/* Domed golden brioche top bun */}
      <mesh position={[0, 0.062, 0]}>
        <sphereGeometry args={[0.067, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
        <meshStandardMaterial color="#cf8634" roughness={0.55} />
      </mesh>
    </group>
  );
}

/** Realistic curved-front tempered glass display case shell shared by Pizza & Burger shops */
function CurvedGlassCaseShell({
  width = 1.38,
  depth = 0.58,
  height = 0.5,
}: {
  width?: number;
  depth?: number;
  height?: number;
}) {
  return (
    <group>
      {/* Brushed stainless base chassis */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[depth, 0.08, width]} />
        <meshStandardMaterial color="#1a1d22" metalness={0.86} roughness={0.26} />
      </mesh>
      {/* Front stainless trim strip */}
      <mesh position={[depth / 2 + 0.004, 0.04, 0]}>
        <boxGeometry args={[0.012, 0.06, width - 0.02]} />
        <meshStandardMaterial color="#b4bac2" metalness={0.92} roughness={0.2} />
      </mesh>
      {/* Slim dark anodized side frame rails */}
      {[-width / 2 + 0.015, width / 2 - 0.015].map((sz, i) => (
        <group key={i} position={[0, 0.08 + height / 2, sz]}>
          <mesh>
            <boxGeometry args={[depth - 0.04, height, 0.024]} />
            <meshStandardMaterial
              color="#eef5fa"
              transparent
              opacity={0.22}
              roughness={0.08}
              metalness={0.18}
              depthWrite={false}
            />
          </mesh>
          {/* Rear vertical mullion */}
          <mesh position={[-depth / 2 + 0.02, 0, 0]}>
            <boxGeometry args={[0.028, height, 0.032]} />
            <meshStandardMaterial color="#16191e" metalness={0.86} roughness={0.28} />
          </mesh>
        </group>
      ))}
      {/* Top narrow glass shelf cap */}
      <mesh position={[-depth * 0.14, 0.08 + height, 0]}>
        <boxGeometry args={[depth * 0.66, 0.016, width]} />
        <meshStandardMaterial color="#1a1d22" metalness={0.86} roughness={0.26} />
      </mesh>
      {/* Sloped/curved panoramic front tempered glass pane */}
      <mesh
        position={[depth * 0.34, 0.08 + height * 0.48, 0]}
        rotation={[0, 0, 0.28]}
      >
        <boxGeometry args={[0.014, height * 1.04, width - 0.03]} />
        <meshStandardMaterial
          color="#f4f9fc"
          transparent
          opacity={0.24}
          roughness={0.06}
          metalness={0.18}
          depthWrite={false}
        />
      </mesh>
      {/* Subtle warm top showcase diffuser strip inside glass */}
      <mesh position={[-0.02, 0.08 + height - 0.025, 0]} userData={{ lightGroup: 'shop' }}>
        <boxGeometry args={[0.03, 0.014, width - 0.12]} />
        <meshStandardMaterial
          color="#fff4db"
          emissive="#ffbd59"
          emissiveIntensity={1.35}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/** Realistic modern angled touchscreen POS terminal & thermal receipt printer */
function ModernPosTerminal({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Weighted matte-black aluminum base plate */}
      <mesh position={[0, 0.014, 0]}>
        <boxGeometry args={[0.24, 0.028, 0.24]} />
        <meshStandardMaterial color="#17191d" metalness={0.82} roughness={0.32} />
      </mesh>
      {/* Angled aluminum neck stand */}
      <mesh position={[-0.03, 0.12, 0]} rotation={[0, 0, -0.32]}>
        <boxGeometry args={[0.045, 0.22, 0.085]} />
        <meshStandardMaterial color="#23272e" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Tilted widescreen touchscreen display housing */}
      <group position={[0.02, 0.24, 0]} rotation={[0, 0, -0.45]}>
        <mesh>
          <boxGeometry args={[0.028, 0.24, 0.36]} />
          <meshStandardMaterial color="#111317" metalness={0.78} roughness={0.28} />
        </mesh>
        {/* Subtle dark UI screen glow facing barista (-X) & customer indicator back */}
        <mesh position={[-0.016, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[0.32, 0.2]} />
          <meshStandardMaterial
            color="#1a222d"
            emissive="#4a7099"
            emissiveIntensity={0.45}
            roughness={0.18}
          />
        </mesh>
      </group>
      {/* Compact thermal receipt printer beside stand */}
      <mesh position={[0.04, 0.06, 0.25]}>
        <boxGeometry args={[0.16, 0.12, 0.14]} />
        <meshStandardMaterial color="#181a1f" metalness={0.68} roughness={0.36} />
      </mesh>
      <mesh position={[0.05, 0.125, 0.25]} rotation={[0, 0, -0.18]}>
        <boxGeometry args={[0.008, 0.055, 0.078]} />
        <meshStandardMaterial color="#f2eee6" roughness={0.85} />
      </mesh>
    </group>
  );
}

/** Detailed multi-part commercial espresso machine, burr grinder, cookie jars, stacked cups & syrup bottles */
function EspressoAndChaiEquipment() {
  return (
    <group position={[-4.02, 1.47, -9.45]}>
      {/* Commercial dual-group matte-black & brushed chrome espresso machine */}
      <mesh position={[0, 0.25, 0.02]} receiveShadow>
        <boxGeometry args={[0.56, 0.5, 0.82]} />
        <meshStandardMaterial color="#1a1c20" metalness={0.82} roughness={0.28} />
      </mesh>
      {/* Side brushed stainless panels */}
      <mesh position={[0.285, 0.28, 0.08]}>
        <boxGeometry args={[0.025, 0.36, 0.8]} />
        <meshStandardMaterial color="#c4c9d0" metalness={0.92} roughness={0.18} />
      </mesh>
      <mesh position={[0.34, 0.04, 0.08]}>
        <boxGeometry args={[0.14, 0.06, 0.82]} />
        <meshStandardMaterial color="#a6acb4" metalness={0.9} roughness={0.22} />
      </mesh>
      {/* Pressure gauge dial */}
      <mesh position={[0.3, 0.38, 0.08]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.032, 0.032, 0.015, 16]} />
        <meshStandardMaterial color="#f2ece0" roughness={0.25} />
      </mesh>
      {/* Top chrome cup rail & stacked ceramic espresso cups + saucers */}
      <mesh position={[0, 0.52, 0.08]}>
        <boxGeometry args={[0.5, 0.03, 0.8]} />
        <meshStandardMaterial color="#cfd4db" metalness={0.92} roughness={0.16} />
      </mesh>
      {[-0.22, -0.06, 0.1, 0.26, 0.4].map((cz, i) => (
        <group key={i} position={[0.05, 0.54, cz]}>
          <mesh>
            <cylinderGeometry args={[0.058, 0.046, 0.012, 14]} />
            <meshStandardMaterial color="#ede6d9" roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.052, 0]}>
            <cylinderGeometry args={[0.04, 0.032, 0.095, 14]} />
            <meshStandardMaterial color="#f5f0e6" roughness={0.25} />
          </mesh>
        </group>
      ))}
      {/* Twin groupheads, portafilter handles & chrome steam wands */}
      {[-0.14, 0.3].map((zOff, i) => (
        <group key={i} position={[0.31, 0.3, zOff]}>
          <mesh>
            <cylinderGeometry args={[0.055, 0.055, 0.08, 16]} />
            <meshStandardMaterial color="#d8dde4" metalness={0.94} roughness={0.14} />
          </mesh>
          <mesh position={[0.08, -0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.015, 0.015, 0.16, 10]} />
            <meshStandardMaterial color="#151618" roughness={0.42} />
          </mesh>
          {/* Chrome steam wand */}
          <mesh position={[0.03, -0.09, i === 0 ? -0.14 : 0.14]} rotation={[0.18, 0, -0.22]}>
            <cylinderGeometry args={[0.006, 0.006, 0.2, 8]} />
            <meshStandardMaterial color="#dfe4ea" metalness={0.95} roughness={0.12} />
          </mesh>
        </group>
      ))}

      {/* Commercial burr coffee grinder with tinted hopper & dark roasted coffee beans inside */}
      <group position={[0.04, 0, 0.66]}>
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.1, 0.125, 0.36, 16]} />
          <meshStandardMaterial color="#181a1e" metalness={0.78} roughness={0.32} />
        </mesh>
        {/* Roasted beans fill inside hopper */}
        <mesh position={[0, 0.43, 0]}>
          <cylinderGeometry args={[0.115, 0.048, 0.16, 14]} />
          <meshStandardMaterial color="#3b2313" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.47, 0]}>
          <cylinderGeometry args={[0.135, 0.052, 0.26, 16]} />
          <meshStandardMaterial
            color="#4a3120"
            transparent
            opacity={0.42}
            roughness={0.1}
            metalness={0.12}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 0.605, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 0.018, 16]} />
          <meshStandardMaterial color="#14161a" metalness={0.7} roughness={0.35} />
        </mesh>
      </group>

      {/* Stacked kraft paper takeaway cups with dark sip lids */}
      {[
        [0.14, 0.18, 0.94, 0.36],
        [0.18, 0.13, 1.1, 0.26],
        [0.24, 0.15, 0.48, 0.3],
      ].map(([cx, cy, cz, ch], i) => (
        <group key={i} position={[cx, 0, cz]}>
          <mesh position={[0, cy, 0]}>
            <cylinderGeometry args={[0.048, 0.036, ch, 14]} />
            <meshStandardMaterial color="#ece1cf" roughness={0.55} />
          </mesh>
          <mesh position={[0, cy + ch / 2 + 0.008, 0]}>
            <cylinderGeometry args={[0.05, 0.048, 0.016, 14]} />
            <meshStandardMaterial color="#1b1c20" roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Twin clear glass cookie/biscuit jars with individual stacked cookies visible inside */}
      {[-0.56, -0.8].map((jz, idx) => (
        <group key={idx} position={[0.12, 0, jz]}>
          {[0.05, 0.1, 0.15, 0.2].map((ky, k) => (
            <mesh key={k} position={[((k % 2) - 0.5) * 0.02, ky, ((k % 3) - 1) * 0.015]}>
              <cylinderGeometry args={[0.072, 0.074, 0.036, 12]} />
              <meshStandardMaterial color={k % 2 === 0 ? '#c47e2d' : '#b26b22'} roughness={0.78} />
            </mesh>
          ))}
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.102, 0.104, 0.28, 16]} />
            <meshStandardMaterial
              color="#fff6e6"
              transparent
              opacity={0.28}
              roughness={0.08}
              metalness={0.14}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0.305, 0]}>
            <cylinderGeometry args={[0.086, 0.102, 0.04, 16]} />
            <meshStandardMaterial color="#d9c6a4" roughness={0.22} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <sphereGeometry args={[0.024, 10, 10]} />
            <meshStandardMaterial color="#e8d6b8" roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Row of amber glass flavored syrup pump bottles */}
      {[
        [0.14, 0.14, -0.96, '#a35216'],
        [0.13, 0.15, -1.04, '#c87e22'],
        [0.14, 0.14, -1.12, '#7a3b14'],
        [0.13, 0.14, -1.2, '#b8681c'],
      ].map(([bx, by, bz, col], i) => (
        <group key={i} position={[bx as number, 0, bz as number]}>
          <mesh position={[0, by as number, 0]}>
            <cylinderGeometry args={[0.036, 0.042, 0.28, 12]} />
            <meshStandardMaterial
              color={col as string}
              roughness={0.14}
              metalness={0.12}
            />
          </mesh>
          <mesh position={[0, (by as number) * 2 + 0.04, 0]}>
            <cylinderGeometry args={[0.008, 0.01, 0.08, 8]} />
            <meshStandardMaterial color="#d8a248" metalness={0.65} roughness={0.28} />
          </mesh>
          <mesh position={[0.022, (by as number) * 2 + 0.075, 0]} rotation={[0, 0, -Math.PI / 2.2]}>
            <cylinderGeometry args={[0.006, 0.006, 0.05, 8]} />
            <meshStandardMaterial color="#d8a248" metalness={0.65} roughness={0.28} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Realistic curved-front glass pizza showcase + stone-deck arched pizza oven in Shop 2 */
function PizzaDisplayAndOven({ textures }: { textures: TextureBundle }) {
  const hearthMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock, camera }) => {
    if (!hearthMatRef.current || performanceManager.tabHidden) return;
    if (camera.position.distanceToSquared(_ovenWorldPos) > 324) return;
    const t = sceneState.reducedMotion ? 0 : clock.getElapsedTime();
    const hearthEnvScale = 0.58 + 0.42 * environmentController.current.lights.shop;
    hearthMatRef.current.emissiveIntensity =
      (1.75 + Math.sin(t * 5.2) * 0.2 + Math.cos(t * 8.7) * 0.12) *
      hearthEnvScale;
  });

  return (
    <group position={[-4.02, 1.47, -14.55]}>
      {/* Curved-front tempered glass heated showcase */}
      <group position={[0, 0, 0.36]}>
        <CurvedGlassCaseShell width={1.32} depth={0.6} height={0.5} />

        {/* Two brushed stainless display racks stocked with sculpted pizzas & Gujarati snacks */}
        {[0.12, 0.34].map((sy, sIdx) => (
          <group key={sIdx} position={[-0.02, sy, 0]}>
            <mesh>
              <boxGeometry args={[0.46, 0.014, 1.24]} />
              <meshStandardMaterial color="#bfc5cd" metalness={0.86} roughness={0.25} />
            </mesh>
            {[-0.38, 0.0, 0.38].map((pz, pIdx) => (
              <group key={pIdx} position={[0.02, 0.018, pz]}>
                {/* Golden baked crust ring */}
                <mesh>
                  <cylinderGeometry args={[0.145, 0.152, 0.022, 16]} />
                  <meshStandardMaterial color="#cf8a38" roughness={0.68} />
                </mesh>
                {/* Tomato & melted mozzarella topping surface */}
                <mesh position={[0, 0.013, 0]}>
                  <cylinderGeometry args={[0.124, 0.128, 0.01, 16]} />
                  <meshStandardMaterial
                    color={pIdx === 1 ? '#e6ba4c' : '#c74c24'}
                    roughness={0.48}
                  />
                </mesh>
                {/* Garnish topping accents (paneer cubes / basil / olives) */}
                {[-0.05, 0.04, -0.02].map((gx, gIdx) => (
                  <mesh
                    key={gIdx}
                    position={[gx, 0.021, (gIdx - 1) * 0.046]}
                  >
                    <cylinderGeometry args={[0.016, 0.016, 0.008, 8]} />
                    <meshStandardMaterial
                      color={gIdx === 1 ? '#3f7c2b' : '#f2dfba'}
                      roughness={0.6}
                    />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        ))}
      </group>

      {/* Stacked craft corrugated pizza boxes beside showcase */}
      {[0, 0.052, 0.104, 0.156, 0.208].map((py, i) => (
        <mesh key={i} position={[0.02, 0.026 + py, -0.56]}>
          <boxGeometry args={[0.42, 0.044, 0.42]} />
          <meshStandardMaterial color="#b3885c" roughness={0.84} />
        </mesh>
      ))}

      {/* Modern POS terminal on right corner of Shop 2 counter */}
      <ModernPosTerminal position={[0.08, 0, -1.04]} />

      {/* Stone-deck arched pizza oven along rear prep line */}
      <group position={[-1.95, 0.04, 0.25]}>
        <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.68, 1.24]} />
          <meshStandardMaterial color="#252324" metalness={0.42} roughness={0.68} />
        </mesh>
        {/* Copper chimney collar & flue */}
        <mesh position={[-0.1, 0.72, 0]}>
          <cylinderGeometry args={[0.15, 0.16, 0.08, 16]} />
          <meshStandardMaterial color="#b06b34" metalness={0.82} roughness={0.32} />
        </mesh>
        <mesh position={[-0.1, 1.02, 0]}>
          <cylinderGeometry args={[0.12, 0.13, 0.58, 16]} />
          <meshStandardMaterial color="#181a1e" metalness={0.78} roughness={0.35} />
        </mesh>
        {/* Warm recessed arched hearth chamber */}
        <mesh position={[0.47, 0.3, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.64, 0.32]} />
          <meshStandardMaterial
            ref={hearthMatRef}
            color="#ffcb7a"
            emissive="#ff7b1c"
            emissiveIntensity={1.75}
            toneMapped={false}
          />
        </mesh>
      </group>

      <RisingSteamWisps
        textures={textures}
        position={[-1.25, 0.56, 0.2]}
        count={10}
        spreadZ={0.28}
        riseHeight={0.88}
        opacityPeak={0.2}
      />
    </group>
  );
}

/**
 * Shop 3 (Burgers & More) detailed curved glass display case with 8 sculpted burgers,
 * realistic condiment squeeze bottles, angled touchscreen POS terminal,
 * rear stainless flattop grill & exhaust hood, matching the reference craft.
 */
function BurgerGrillEquipment({ textures }: { textures: TextureBundle }) {
  return (
    <group position={[-4.02, 1.47, -19.65]}>
      {/* Curved-front tempered glass display case stocked with 8 sculpted gourmet burgers */}
      <group position={[0.02, 0, 0.44]}>
        <CurvedGlassCaseShell width={1.32} depth={0.58} height={0.5} />

        {[0.11, 0.31].map((sy, shelfIdx) => (
          <group key={shelfIdx} position={[-0.01, sy, 0]}>
            <mesh>
              <boxGeometry args={[0.44, 0.014, 1.24]} />
              <meshStandardMaterial color="#c4cad2" metalness={0.88} roughness={0.22} />
            </mesh>
            {[-0.43, -0.145, 0.145, 0.43].map((bz, bIdx) => (
              <GourmetBurgerProp
                key={bIdx}
                position={[0.02, 0.01, bz]}
              />
            ))}
          </group>
        ))}
      </group>

      {/* Three realistic tall chef condiment squeeze bottles (ketchup, BBQ, mustard) with conical nozzles */}
      {[
        [0.16, -0.38, '#c83424'],
        [0.15, -0.49, '#8d4b24'],
        [0.16, -0.6, '#e2ac26'],
      ].map(([sx, sz, col], i) => (
        <group key={i} position={[sx as number, 0, sz as number]}>
          <mesh position={[0, 0.105, 0]}>
            <cylinderGeometry args={[0.032, 0.034, 0.21, 12]} />
            <meshStandardMaterial color={col as string} roughness={0.34} />
          </mesh>
          <mesh position={[0, 0.23, 0]}>
            <cylinderGeometry args={[0.008, 0.03, 0.048, 10]} />
            <meshStandardMaterial color={col as string} roughness={0.32} />
          </mesh>
        </group>
      ))}

      {/* Sleek modern angled touchscreen POS terminal & receipt printer on counter */}
      <ModernPosTerminal position={[0.06, 0, -0.98]} />

      {/* Rear stainless flattop grill, prep counter & commercial extraction hood */}
      <group position={[-1.92, 0.05, 0.2]}>
        <mesh position={[0, 0.14, 0]} castShadow>
          <boxGeometry args={[0.78, 0.28, 1.56]} />
          <meshStandardMaterial color="#9aa1aa" metalness={0.88} roughness={0.28} />
        </mesh>
        <mesh position={[0.04, 0.29, 0]}>
          <boxGeometry args={[0.66, 0.02, 1.42]} />
          <meshStandardMaterial color="#35312e" metalness={0.72} roughness={0.44} />
        </mesh>
        <mesh position={[0.05, 1.24, 0]}>
          <boxGeometry args={[0.88, 0.34, 1.66]} />
          <meshStandardMaterial color="#b4bac2" metalness={0.88} roughness={0.24} />
        </mesh>
      </group>

      {/* Subtle rising grill steam wisps */}
      <RisingSteamWisps
        textures={textures}
        position={[-1.65, 0.46, 0.22]}
        count={12}
        spreadZ={0.38}
        riseHeight={0.92}
        opacityPeak={0.22}
      />
    </group>
  );
}

/** Shared structural shell + ribbed fascia signage + hinged awning + crisp matte charcoal menu board */
function ShopUnit({
  shopIndex,
  zStart,
  length = 4.95,
  roofY = 3.45,
  fasciaHeight = 1.05,
  textures,
  menuTexture,
  verticalMenuTexture,
  fasciaSignTexture,
  isFrontTeaShop = false,
}: {
  shopIndex: 0 | 1 | 2;
  zStart: number;
  length?: number;
  roofY?: number;
  fasciaHeight?: number;
  textures: TextureBundle;
  menuTexture: THREE.CanvasTexture;
  verticalMenuTexture: THREE.CanvasTexture;
  fasciaSignTexture: THREE.CanvasTexture;
  isFrontTeaShop?: boolean;
}) {
  const zCenter = zStart - length / 2;
  const shopDepth = 4.2; // X = -7.8 to -3.6
  const xBack = -7.8;
  const xFront = -3.6;
  const xCenter = (xBack + xFront) / 2;
  const floorY = 0.38;

  const boardFrameMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const verticalFrameMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const boardHoveredRef = useRef(false);
  const verticalHoveredRef = useRef(false);

  useFrame((_, rawDelta) => {
    if (performanceManager.tabHidden) return;
    const mat = boardFrameMatRef.current;
    if (!mat) return;
    const isActiveOrHovered =
      boardHoveredRef.current ||
      sceneState.activeShopIndex === shopIndex ||
      sceneState.zoomedBoardShopIndex === shopIndex;
    const targetEmissive = boardHoveredRef.current
      ? 1.45
      : isActiveOrHovered
        ? 0.55
        : 0.08;
    if (Math.abs(mat.emissiveIntensity - targetEmissive) > 0.01) {
      mat.emissiveIntensity = THREE.MathUtils.damp(
        mat.emissiveIntensity,
        targetEmissive,
        8,
        Math.min(rawDelta, 0.05)
      );
    }

    const vMat = verticalFrameMatRef.current;
    if (vMat) {
      const vTarget = verticalHoveredRef.current
        ? 1.55
        : isActiveOrHovered
          ? 0.85
          : 0.35;
      if (Math.abs(vMat.emissiveIntensity - vTarget) > 0.01) {
        vMat.emissiveIntensity = THREE.MathUtils.damp(
          vMat.emissiveIntensity,
          vTarget,
          8,
          Math.min(rawDelta, 0.05)
        );
      }
    }
  });

  return (
    <group position={[0, 0, zCenter]}>
      {/* Raised architectural floor deck */}
      <mesh position={[xCenter + 0.15, floorY / 2, 0]} receiveShadow>
        <boxGeometry args={[shopDepth + 0.3, floorY, length]} />
        <meshStandardMaterial color="#27292d" roughness={0.82} />
      </mesh>

      {/* Interior warm dark tiled floor */}
      <mesh
        position={[xCenter, floorY + 0.01, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[shopDepth - 0.1, length - 0.1]} />
        <meshStandardMaterial color="#2c2621" roughness={0.55} metalness={0.1} />
      </mesh>

      {/* Back solid plaster wall */}
      <mesh
        position={[xBack, floorY + (roofY - floorY) / 2 + 0.3, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.24, roofY - floorY + 0.65, length]} />
        <meshStandardMaterial
          map={textures.concreteColor}
          bumpMap={textures.concreteBump}
          bumpScale={0.024}
          color="#423b35"
          roughness={0.88}
        />
      </mesh>

      {/* Interior warm soffit ceiling slab */}
      <mesh position={[xCenter + 0.05, roofY - 0.08, 0]} receiveShadow>
        <boxGeometry args={[shopDepth + 0.2, 0.1, length - 0.06]} />
        <meshStandardMaterial color="#272320" roughness={0.82} />
      </mesh>

      {/* Partition wall separating adjacent shops */}
      <mesh
        position={[
          xCenter,
          floorY + (roofY - floorY) / 2 + 0.25,
          -length / 2 + 0.08,
        ]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[shopDepth, roofY - floorY + 0.55, 0.16]} />
        <meshStandardMaterial
          map={textures.concreteColor}
          color="#353230"
          roughness={0.88}
        />
      </mesh>

      {/* Front charcoal concrete flank wall for Shop 1 (visible right inside left entrance, with sconce!) */}
      {isFrontTeaShop && (
        <group
          position={[
            xCenter + 0.08,
            floorY + (roofY + fasciaHeight - floorY) / 2,
            length / 2 - 0.1,
          ]}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry
              args={[shopDepth + 0.34, roofY + fasciaHeight - floorY, 0.26]}
            />
            <meshStandardMaterial
              map={textures.concreteColor}
              bumpMap={textures.concreteBump}
              bumpScale={0.032}
              roughnessMap={textures.concreteRoughness}
              roughness={0.9}
            />
          </mesh>
          <mesh position={[0, (roofY + fasciaHeight - floorY) / 2 + 0.025, 0]}>
            <boxGeometry args={[shopDepth + 0.38, 0.055, 0.3]} />
            <meshStandardMaterial
              color="#15171b"
              metalness={0.78}
              roughness={0.34}
            />
          </mesh>
          <WallSconce
            position={[0.45, 0.18, 0.15]}
            textures={textures}
            withPointLight={false}
            washScale={1.04}
          />
        </group>
      )}

      {/* Dark structural steel corner & mullion posts along front (+X) facade */}
      {[1.26, -1.42, -length / 2 + 0.08].map((pz, i) => (
        <mesh
          key={i}
          position={[xFront + 0.06, floorY + (roofY - floorY) / 2, pz]}
          castShadow
        >
          <boxGeometry args={[0.1, roofY - floorY, 0.1]} />
          <meshStandardMaterial
            color="#121418"
            metalness={0.84}
            roughness={0.3}
          />
        </mesh>
      ))}

      {/* Architectural Dark Charcoal Wall Pier + Vertical Illuminated Menu Board + Gooseneck Lamp (+Z flank) */}
      <group position={[xFront - 0.02, 0, 1.88]}>
        {/* Matte dark architectural wall backing matching TeaStreet reference */}
        <mesh
          position={[-0.08, floorY + (roofY - floorY) / 2, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[0.32, roofY - floorY, 1.24]} />
          <meshStandardMaterial
            map={textures.concreteColor}
            bumpMap={textures.concreteBump}
            bumpScale={0.022}
            color="#26282e"
            roughness={0.86}
            metalness={0.06}
          />
        </mesh>

        {/* Sleek dark base plinth step under menu wall */}
        <mesh position={[0.04, floorY - 0.02, 0]} receiveShadow>
          <boxGeometry args={[0.24, 0.14, 1.26]} />
          <meshStandardMaterial color="#181a1f" roughness={0.62} metalness={0.35} />
        </mesh>

        {/* Interactive Vertical Illuminated Menu Display Board facing +X courtyard */}
        <group
          position={[0.1, 1.86, 0]}
          rotation={[0, Math.PI / 2, 0]}
          onPointerOver={(e) => {
            e.stopPropagation();
            verticalHoveredRef.current = true;
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            verticalHoveredRef.current = false;
            document.body.style.cursor = 'auto';
          }}
          onClick={(e) => {
            if (e.delta > 8) return;
            e.stopPropagation();
            sceneState.onSelectShopBoard?.(shopIndex);
          }}
        >
          {/* Matte-black anodized outer bezel */}
          <mesh castShadow>
            <boxGeometry args={[1.12, 1.88, 0.052]} />
            <meshStandardMaterial
              color="#0e1014"
              metalness={0.76}
              roughness={0.32}
            />
          </mesh>

          {/* Subtle golden illuminated trim frame behind poster */}
          <mesh position={[0, 0, 0.012]} userData={{ lightGroup: 'shop' }}>
            <boxGeometry args={[1.145, 1.905, 0.018]} />
            <meshStandardMaterial
              ref={verticalFrameMatRef}
              color="#63451c"
              emissive="#f4a428"
              emissiveIntensity={0.45}
              metalness={0.65}
              roughness={0.28}
            />
          </mesh>

          {/* Bottom warm golden LED edge glow strip matching reference board */}
          <mesh position={[0, -0.925, 0.028]} userData={{ lightGroup: 'shop' }}>
            <boxGeometry args={[1.06, 0.02, 0.022]} />
            <meshStandardMaterial
              color="#ffe9b8"
              emissive="#f7ab30"
              emissiveIntensity={1.65}
              toneMapped={false}
            />
          </mesh>

          {/* High-res Vertical Illuminated Menu Poster (1344x2304, zero glare matte readability) */}
          <mesh position={[0, 0, 0.03]}>
            <planeGeometry args={[1.04, 1.8]} />
            <meshStandardMaterial
              map={verticalMenuTexture}
              emissiveMap={verticalMenuTexture}
              emissive="#fff2db"
              emissiveIntensity={0.62}
              roughness={0.98}
              metalness={0}
              envMapIntensity={0.08}
              toneMapped
            />
          </mesh>
        </group>

        {/* Matte-Black Gooseneck Spotlight Fixture mounted directly above the Menu Board */}
        <group position={[0.09, 2.94, 0]}>
          {/* Circular wall backplate */}
          <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.055, 0.055, 0.024, 14]} />
            <meshStandardMaterial color="#131519" metalness={0.84} roughness={0.3} />
          </mesh>
          {/* Horizontal stem arm */}
          <mesh position={[0.1, 0.03, 0]} rotation={[0, 0, -1.25]}>
            <cylinderGeometry args={[0.012, 0.012, 0.22, 10]} />
            <meshStandardMaterial color="#15171c" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Conical matte-black lamp hood aimed down at the menu poster */}
          <group position={[0.19, 0.02, 0]} rotation={[0, 0, -0.45]}>
            <mesh position={[0, -0.04, 0]}>
              <cylinderGeometry args={[0.032, 0.09, 0.11, 16]} />
              <meshStandardMaterial color="#121418" metalness={0.82} roughness={0.32} />
            </mesh>
            {/* Warm glowing spot bulb lens */}
            <mesh
              position={[0, -0.096, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              userData={{ lightGroup: 'decorative' }}
            >
              <circleGeometry args={[0.072, 14]} />
              <meshStandardMaterial
                color="#fff3d6"
                emissive="#ffb648"
                emissiveIntensity={2.5}
                toneMapped={false}
              />
            </mesh>
          </group>
          {/* Soft warm architectural spotlight wash spilling cleanly across upper bezel */}
          <mesh
            position={[0.045, -0.26, 0]}
            rotation={[0, Math.PI / 2, 0]}
            userData={{ lightGroup: 'decorative' }}
          >
            <planeGeometry args={[1.08, 0.72]} />
            <meshBasicMaterial
              map={textures.sconceWash}
              transparent
              opacity={0.22}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
        </group>
      </group>

      {/* Stepped Ribbed Matte-Black Architectural Metal Upper Fascia */}
      <group position={[0, roofY + fasciaHeight / 2 - 0.06, 0]}>
        <mesh position={[xCenter + 0.16, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[shopDepth + 0.42, fasciaHeight, length]} />
          <meshStandardMaterial
            color="#121418"
            bumpMap={textures.corrugatedBump}
            bumpScale={0.028}
            metalness={0.72}
            roughness={0.38}
          />
        </mesh>
        <mesh position={[xFront + 0.24, fasciaHeight / 2, 0]}>
          <boxGeometry args={[0.14, 0.055, length + 0.04]} />
          <meshStandardMaterial
            color="#1f2228"
            metalness={0.84}
            roughness={0.28}
          />
        </mesh>
        <mesh position={[xFront + 0.24, -fasciaHeight / 2, 0]}>
          <boxGeometry args={[0.18, 0.05, length + 0.04]} />
          <meshStandardMaterial
            color="#1a1d22"
            metalness={0.82}
            roughness={0.3}
          />
        </mesh>

        {/* Architectural Rooftop Deck, Parapet Coping & Compact Commercial Mechanical Units (visible in aerial drone view) */}
        <group position={[xCenter + 0.16, fasciaHeight / 2, 0]}>
          {/* Recessed dark standing-seam waterproof roof membrane inset below parapet rim */}
          <mesh position={[0, -0.05, 0]} receiveShadow>
            <boxGeometry args={[shopDepth + 0.12, 0.06, length - 0.18]} />
            <meshStandardMaterial
              color="#1b1e23"
              bumpMap={textures.corrugatedBump}
              bumpScale={0.018}
              roughness={0.78}
              metalness={0.34}
            />
          </mesh>
          {/* Rear & side dark anodized parapet coping rails completing the architectural roof frame */}
          <mesh position={[-(shopDepth + 0.34) / 2, 0.02, 0]}>
            <boxGeometry args={[0.14, 0.06, length + 0.04]} />
            <meshStandardMaterial color="#1f2228" metalness={0.82} roughness={0.32} />
          </mesh>
          {[-length / 2 + 0.05, length / 2 - 0.05].map((rz, rIdx) => (
            <mesh key={rIdx} position={[0, 0.02, rz]}>
              <boxGeometry args={[shopDepth + 0.42, 0.06, 0.12]} />
              <meshStandardMaterial color="#1f2228" metalness={0.82} roughness={0.32} />
            </mesh>
          ))}
          {/* Subtle rooftop standing-seam rib channels running back-to-front */}
          {[-1.7, -0.85, 0, 0.85, 1.7].map((rz, ribIdx) => (
            <mesh key={ribIdx} position={[0, -0.012, rz]}>
              <boxGeometry args={[shopDepth + 0.04, 0.022, 0.032]} />
              <meshStandardMaterial color="#252930" metalness={0.68} roughness={0.44} />
            </mesh>
          ))}
          {/* Compact commercial HVAC condenser unit tucked cleanly near rear roof edge */}
          <group position={[-0.95, 0.19, shopIndex === 1 ? -1.15 : 1.05]}>
            <mesh receiveShadow>
              <boxGeometry args={[0.78, 0.42, 0.56]} />
              <meshStandardMaterial color="#2a2e35" metalness={0.56} roughness={0.52} />
            </mesh>
            {/* Dark recessed fan grille on top of condenser */}
            <mesh position={[0.04, 0.214, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.18, 16]} />
              <meshStandardMaterial color="#131519" roughness={0.7} metalness={0.4} />
            </mesh>
            {/* Galvanized steel service conduit */}
            <mesh position={[-0.5, -0.14, 0.08]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.026, 0.026, 0.36, 8]} />
              <meshStandardMaterial color="#4c525c" metalness={0.72} roughness={0.4} />
            </mesh>
          </group>

          {/* Shop-specific authentic rooftop architectural equipment */}
          {shopIndex === 0 && (
            /* Shop 1 (Tea & Coffee): compact stainless roaster/espresso vent cowl */
            <group position={[-0.55, 0.14, -0.95]}>
              <mesh>
                <cylinderGeometry args={[0.13, 0.15, 0.34, 14]} />
                <meshStandardMaterial color="#676e78" metalness={0.78} roughness={0.36} />
              </mesh>
              <mesh position={[0, 0.2, 0]}>
                <cylinderGeometry args={[0.19, 0.19, 0.035, 14]} />
                <meshStandardMaterial color="#4e545e" metalness={0.8} roughness={0.34} />
              </mesh>
            </group>
          )}
          {shopIndex === 1 && (
            /* Shop 2 (Pizza & Snacks): insulated stone-oven chimney flue rising through roof with rain cap */
            <group position={[-0.85, 0.36, 0.35]}>
              <mesh position={[0, -0.32, 0]}>
                <boxGeometry args={[0.48, 0.12, 0.48]} />
                <meshStandardMaterial color="#23262c" metalness={0.7} roughness={0.45} />
              </mesh>
              <mesh>
                <cylinderGeometry args={[0.15, 0.17, 0.72, 16]} />
                <meshStandardMaterial color="#737a84" metalness={0.8} roughness={0.34} />
              </mesh>
              <mesh position={[0, 0.41, 0]}>
                <coneGeometry args={[0.25, 0.1, 16]} />
                <meshStandardMaterial color="#3c4048" metalness={0.82} roughness={0.32} />
              </mesh>
            </group>
          )}
          {shopIndex === 2 && (
            /* Shop 3 (Burgers & More): commercial kitchen mushroom exhaust hood & galvanized duct elbow */
            <group position={[-0.78, 0.18, 0.18]}>
              <mesh position={[0, -0.08, 0]}>
                <boxGeometry args={[0.58, 0.24, 0.58]} />
                <meshStandardMaterial color="#484e57" metalness={0.72} roughness={0.42} />
              </mesh>
              <mesh position={[0, 0.14, 0]}>
                <cylinderGeometry args={[0.32, 0.36, 0.18, 16]} />
                <meshStandardMaterial color="#6e7580" metalness={0.78} roughness={0.34} />
              </mesh>
              <mesh position={[0.48, -0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
                <boxGeometry args={[0.16, 0.44, 0.24]} />
                <meshStandardMaterial color="#585f69" metalness={0.75} roughness={0.38} />
              </mesh>
            </group>
          )}
        </group>

        {/* Illuminated Food Category Icon + Shop Name facing the courtyard (+X) */}
        <mesh
          position={[xFront + 0.385, -0.02, -0.08]}
          rotation={[0, Math.PI / 2, 0]}
          userData={{ lightGroup: 'signage' }}
        >
          <planeGeometry args={[2.72, fasciaHeight * 0.9]} />
          <meshStandardMaterial
            map={fasciaSignTexture}
            emissiveMap={fasciaSignTexture}
            emissive="#ffd69e"
            emissiveIntensity={1.6}
            roughness={0.32}
            toneMapped={false}
          />
        </mesh>

        {!isFrontTeaShop && (
          <mesh
            position={[xFront - 0.42, -0.02, length / 2 + 0.015]}
            userData={{ lightGroup: 'signage' }}
          >
            <planeGeometry args={[1.55, fasciaHeight * 0.78]} />
            <meshStandardMaterial
              map={fasciaSignTexture}
              emissiveMap={fasciaSignTexture}
              emissive="#ffd69e"
              emissiveIntensity={1.5}
              toneMapped={false}
            />
          </mesh>
        )}
      </group>

      {/* Physical Hinged Flip-Up Shop Awning with Articulated Stay Arms & Under-Awning LED */}
      <ShopAwning
        shopIndex={shopIndex}
        xFront={xFront}
        roofY={roofY}
        textures={textures}
      />

      {/* Transparent Architectural Glass Side Door, Mullions & Backlit Display Cabinet */}
      <group
        position={[
          xFront + 0.06,
          floorY + (roofY - floorY) / 2 - 0.06,
          -1.94,
        ]}
      >
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.96, roofY - floorY - 0.18]} />
          <meshStandardMaterial
            color="#d8e8f5"
            transparent
            opacity={0.22}
            roughness={0.08}
            metalness={0.18}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Top, mid & bottom slim steel door rails */}
        {[(roofY - floorY) / 2 - 0.12, 0, -(roofY - floorY) / 2 + 0.12].map(
          (ry, rIdx) => (
            <mesh key={rIdx} position={[0, ry, 0]}>
              <boxGeometry args={[0.048, 0.042, 1.0]} />
              <meshStandardMaterial
                color="#14161a"
                metalness={0.85}
                roughness={0.3}
              />
            </mesh>
          )
        )}
        <mesh position={[0.04, -0.18, 0.3]}>
          <cylinderGeometry args={[0.014, 0.014, 0.54, 10]} />
          <meshStandardMaterial
            color="#cfd4da"
            metalness={0.92}
            roughness={0.18}
          />
        </mesh>
      </group>

      {/* Warm Horizontal Fluted Service Counter with Calibrated Under-Counter LED */}
      <group position={[xFront - 0.34, floorY + 0.52, -0.08]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.8, 1.04, 2.62]} />
          <meshStandardMaterial
            color="#ddd3b9"
            roughness={0.56}
            metalness={0.05}
          />
        </mesh>
        {Array.from({ length: 16 }, (_, i) => (
          <mesh key={i} position={[0.404, -0.46 + i * 0.061, 0]}>
            <boxGeometry args={[0.016, 0.013, 2.61]} />
            <meshStandardMaterial color="#c3b9a3" roughness={0.83} />
          </mesh>
        ))}
        {/* Honed dark granite service countertop with crisp edge bevel trim */}
        <mesh position={[0.04, 0.54, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.96, 0.056, 2.7]} />
          <meshStandardMaterial
            color="#1b1d21"
            roughness={0.24}
            metalness={0.22}
          />
        </mesh>
        {/* Calibrated recessed continuous warm under-counter LED strip washing fluted wood */}
        <mesh position={[0.425, 0.498, 0]} userData={{ lightGroup: 'shop' }}>
          <boxGeometry args={[0.022, 0.024, 2.6]} />
          <meshStandardMaterial
            color="#fff4db"
            emissive="#f5a638"
            emissiveIntensity={1.85}
            toneMapped={false}
          />
        </mesh>
        {/* Dark matte steel recessed toe-kick plinth */}
        <mesh position={[0.04, -0.48, 0]}>
          <boxGeometry args={[0.74, 0.09, 2.58]} />
          <meshStandardMaterial color="#101114" roughness={0.72} />
        </mesh>
      </group>

      {/* Interactive Suspended Matte Charcoal Architectural Menu Board — click/tap to zoom inside shop */}
      <group
        position={[xFront - 1.24, roofY - 0.84, -0.08]}
        rotation={[0, Math.PI / 2, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          boardHoveredRef.current = true;
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          boardHoveredRef.current = false;
          document.body.style.cursor = 'auto';
        }}
        onClick={(e) => {
          if (e.delta > 8) return;
          e.stopPropagation();
          sceneState.onSelectShopBoard?.(shopIndex);
        }}
      >
        {/* Twin matte-black architectural suspension rods from ceiling soffit */}
        {[-1.02, 1.02].map((rx, i) => (
          <mesh key={i} position={[rx, 0.64, 0]}>
            <cylinderGeometry args={[0.011, 0.011, 0.44, 8]} />
            <meshStandardMaterial
              color="#15171c"
              metalness={0.85}
              roughness={0.3}
            />
          </mesh>
        ))}
        {/* Sleek anodized charcoal aluminum outer chassis */}
        <mesh>
          <boxGeometry args={[2.56, 1.02, 0.055]} />
          <meshStandardMaterial
            color="#101216"
            metalness={0.62}
            roughness={0.44}
          />
        </mesh>
        {/* Subtle warm brass perimeter trim indicating the physical board is interactive */}
        <mesh position={[0, 0, 0.012]}>
          <boxGeometry args={[2.59, 1.05, 0.018]} />
          <meshStandardMaterial
            ref={boardFrameMatRef}
            color="#4c3820"
            emissive="#e89c31"
            emissiveIntensity={0.12}
            metalness={0.75}
            roughness={0.32}
          />
        </mesh>
        {/* High-res matte charcoal menu board: toneMapped=true + roughness=0.95 prevents bloom & glare */}
        <mesh position={[0, 0, 0.032]}>
          <planeGeometry args={[2.48, 0.94]} />
          <meshStandardMaterial
            map={menuTexture}
            emissiveMap={menuTexture}
            emissive="#f5ecd8"
            emissiveIntensity={0.28}
            roughness={0.95}
            metalness={0.02}
            toneMapped
          />
        </mesh>
      </group>

      {/* Back Wall Warm Wooden Display Shelves with Amber Jars & Canisters */}
      {[1.1, 1.52].map((sy, shelfIdx) => (
        <group key={shelfIdx} position={[xBack + 0.34, floorY + sy, -0.08]}>
          <mesh receiveShadow>
            <boxGeometry args={[0.46, 0.042, 2.62]} />
            <meshStandardMaterial
              map={textures.tableWoodColor}
              roughness={0.5}
            />
          </mesh>
          {/* Subtle indirect under-shelf accent strip */}
          <mesh position={[0.18, -0.024, 0]} userData={{ lightGroup: 'shop' }}>
            <boxGeometry args={[0.016, 0.012, 2.46]} />
            <meshStandardMaterial
              color="#ffefd0"
              emissive="#eea038"
              emissiveIntensity={1.25}
              toneMapped={false}
            />
          </mesh>
          {[-1.06, -0.76, -0.46, -0.16, 0.14, 0.44, 0.74, 1.04].map(
            (jz, idx) => (
              <mesh
                key={idx}
                position={[0.02, 0.12 + ((idx + shelfIdx) % 2) * 0.03, jz]}
              >
                <cylinderGeometry
                  args={[
                    0.064,
                    0.068,
                    0.2 + ((idx + shelfIdx) % 2) * 0.06,
                    12,
                  ]}
                />
                <meshStandardMaterial
                  color={
                    (idx + shelfIdx) % 3 === 0
                      ? '#b87828'
                      : (idx + shelfIdx) % 2 === 0
                        ? '#dcd2be'
                        : '#46301f'
                  }
                  roughness={0.34}
                  metalness={(idx + shelfIdx) % 3 === 0 ? 0.5 : 0.1}
                />
              </mesh>
            )
          )}
        </group>
      ))}

    </group>
  );
}

/**
 * Exactly three compact, connected food shop units along the left side of TeaStreet Café:
 * 1. Tea & Coffee
 * 2. Pizza & Snacks
 * 3. Burgers & More
 */
export const InteriorShops = React.memo(function InteriorShops({
  textures,
  isSoftwareGl,
}: InteriorShopsProps) {
  return (
    <group name="interior-shops">
      {/* Consolidated Warm Counter Area PointLights (2 lights seamlessly cover all 3 open counters) */}
      <pointLight
        position={[-4.05, 2.32, -10.5]}
        color="#ffbc64"
        intensity={isSoftwareGl ? 8.8 : 9.6}
        distance={13.5}
        decay={1.85}
        userData={{ lightGroup: 'shop' }}
      />
      <pointLight
        position={[-4.05, 2.26, -18.2]}
        color="#ffb558"
        intensity={isSoftwareGl ? 8.8 : 9.6}
        distance={13.5}
        decay={1.85}
        userData={{ lightGroup: 'shop' }}
      />

      {/* Continuous sheet across the service bay roofs. */}
      <mesh position={[-5.55, 3.89, -14.475]} castShadow receiveShadow>
        <boxGeometry args={[4.95, 0.08, 15.25]} />
        <meshStandardMaterial color="#464947" bumpMap={textures.corrugatedBump} bumpScale={0.04} roughness={0.84} />
      </mesh>
      {/* Shared roof edge joins all three service bays. */}
      <mesh position={[-3.16, 3.45, -14.475]} castShadow>
        <boxGeometry args={[0.14, 0.13, 15.25]} />
        <meshStandardMaterial color="#303330" roughness={0.75} />
      </mesh>
      <mesh position={[-3.18, 3.375, -14.475]} userData={{ lightGroup: 'shop' }}>
        <boxGeometry args={[0.035, 0.035, 15.2]} />
        <meshStandardMaterial color="#fff7e8" emissive="#fff4db" emissiveIntensity={1.3} />
      </mesh>

      {/* Shop 1: Tea & Coffee */}
      <ShopUnit
        shopIndex={0}
        zStart={-6.85}
        length={5.05}
        roofY={3.36}
        fasciaHeight={0.54}
        textures={textures}
        menuTexture={textures.menuTea}
        verticalMenuTexture={textures.verticalMenuTea}
        fasciaSignTexture={textures.signTea}
        isFrontTeaShop
      />
      <EspressoAndChaiEquipment />
      <RisingSteamWisps
        textures={textures}
        position={[-4.22, 1.62, -9.3]}
        count={16}
        spreadZ={0.28}
        riseHeight={1.08}
        opacityPeak={0.26}
      />

      {/* Shop 2: Pizza & Snacks */}
      <ShopUnit
        shopIndex={1}
        zStart={-11.95}
        length={5.05}
        roofY={3.36}
        fasciaHeight={0.54}
        textures={textures}
        menuTexture={textures.menuPizza}
        verticalMenuTexture={textures.verticalMenuPizza}
        fasciaSignTexture={textures.signPizza}
      />
      <PizzaDisplayAndOven textures={textures} />

      {/* Shop 3: Burgers & More */}
      <ShopUnit
        shopIndex={2}
        zStart={-17.05}
        length={5.05}
        roofY={3.36}
        fasciaHeight={0.54}
        textures={textures}
        menuTexture={textures.menuBurger}
        verticalMenuTexture={textures.verticalMenuBurger}
        fasciaSignTexture={textures.signBurger}
      />
      <BurgerGrillEquipment textures={textures} />
    </group>
  );
});
