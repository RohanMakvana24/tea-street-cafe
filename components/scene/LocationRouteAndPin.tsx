'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sceneState } from '@/lib/three/sceneState';
import { performanceManager } from '@/lib/three/performanceManager';
import { TEASTREET_LOCATION, openExternalUrl } from '@/lib/data/locationData';

/**
 * Builds a flat ribbon BufferGeometry lying cleanly on the road surface along a 3D curve.
 * UV.x = normalized distance [0..1] along the route toward TeaStreet entrance;
 * UV.y = transverse coordinate [0..1] across ribbon width.
 */
function buildRoadRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  halfWidth: number
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const normals = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const pt = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tangent).normalize();
    side.crossVectors(tangent, up).normalize();

    const baseV = i * 2;
    const pIdx = baseV * 3;
    const uvIdx = baseV * 2;

    // Left edge vertex
    positions[pIdx] = pt.x - side.x * halfWidth;
    positions[pIdx + 1] = pt.y;
    positions[pIdx + 2] = pt.z - side.z * halfWidth;

    // Right edge vertex
    positions[pIdx + 3] = pt.x + side.x * halfWidth;
    positions[pIdx + 4] = pt.y;
    positions[pIdx + 5] = pt.z + side.z * halfWidth;

    normals[pIdx] = 0;
    normals[pIdx + 1] = 1;
    normals[pIdx + 2] = 0;
    normals[pIdx + 3] = 0;
    normals[pIdx + 4] = 1;
    normals[pIdx + 5] = 0;

    uvs[uvIdx] = t;
    uvs[uvIdx + 1] = 0;
    uvs[uvIdx + 2] = t;
    uvs[uvIdx + 3] = 1;

    if (i < segments) {
      const a = baseV;
      const b = baseV + 1;
      const c = baseV + 2;
      const d = baseV + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Builds a clean sculptural beveled teardrop shape for the floating 3D Location Pin */
function buildLocationPinGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Bottom sharp teardrop tip at (0, 0), swelling gracefully to a circular crown centered at (0, 1.32)
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.24, 0.36, 0.72, 0.82, 0.72, 1.34);
  shape.absarc(0, 1.34, 0.72, 0, Math.PI, false);
  shape.bezierCurveTo(-0.72, 0.82, -0.24, 0.36, 0, 0);

  // Clean circular center cutout hole
  const hole = new THREE.Path();
  hole.absarc(0, 1.34, 0.31, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.065,
    bevelSize: 0.055,
    bevelSegments: 5,
    curveSegments: 28,
  });
  geo.translate(0, 0, -0.11);
  geo.computeVertexNormals();
  return geo;
}

/** Flat sleek directional chevron geometry pointing along +Z */
function buildChevronGeometry(): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.42);
  s.lineTo(0.42, -0.12);
  s.lineTo(0.26, -0.26);
  s.lineTo(0, 0.08);
  s.lineTo(-0.26, -0.26);
  s.lineTo(-0.42, -0.12);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Crisp high-DPI transparent label texture for "TeaStreet" directly beneath the 3D pin */
function createPinLabelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 144);

    // Subtle soft radial shadow strictly behind letters for contrast against sky/roofs
    const bg = ctx.createRadialGradient(256, 68, 12, 256, 68, 220);
    bg.addColorStop(0, 'rgba(6, 10, 18, 0.72)');
    bg.addColorStop(0.62, 'rgba(6, 10, 18, 0.34)');
    bg.addColorStop(1, 'rgba(6, 10, 18, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 144);

    // Crisp TeaStreet wordmark
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 62px "Outfit", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#faf5eb';
    ctx.fillText('TeaStreet', 256, 60);

    // Subtle golden hairline accent beneath wordmark
    const lineGrad = ctx.createLinearGradient(156, 0, 356, 0);
    lineGrad.addColorStop(0, 'rgba(244, 168, 53, 0)');
    lineGrad.addColorStop(0.5, 'rgba(244, 168, 53, 0.95)');
    lineGrad.addColorStop(1, 'rgba(244, 168, 53, 0)');
    ctx.fillStyle = lineGrad;
    ctx.fillRect(156, 98, 200, 3);

    // Subtle click affordance caption
    ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = '#e7c17a';
    ctx.fillText('OPEN IN MAPS', 256, 123);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

const _dummy = new THREE.Object3D();
const _chevronColor = new THREE.Color();

/**
 * Section 06 Interactive 3D Location System:
 * 1. Animated warm-gold navigation route gliding along the main road directly into
 *    the TeaStreet Café entrance (custom GLSL ribbon shader + directional chevrons).
 * 2. Sculptural floating 3D Location Pin above the entrance arch with billboarded
 *    "TeaStreet" label and pulsing circular ground highlight rings.
 * 3. Clickable & hover-reactive 3D pin that opens TeaStreet Café in Google Maps.
 */
export const LocationRouteAndPin = React.memo(function LocationRouteAndPin() {
  const { gl } = useThree();
  const pinGroupRef = useRef<THREE.Group>(null);
  const pinSpinRef = useRef<THREE.Group>(null);
  const labelRef = useRef<THREE.Mesh>(null);
  const ribbonMeshRef = useRef<THREE.Mesh>(null);
  const groundRingMeshRef = useRef<THREE.Mesh>(null);
  const chevronInstRef = useRef<THREE.InstancedMesh>(null);
  const hoveredRef = useRef(false);
  const hoverScaleRef = useRef(1);

  // Smooth navigation route curve from the right-hand urban chowk straight into TeaStreet entrance
  const routeCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(28.8, 0.052, 16.0),
          new THREE.Vector3(25.0, 0.052, 15.0),
          new THREE.Vector3(21.4, 0.052, 12.6),
          new THREE.Vector3(19.2, 0.045, 10.0),
          new THREE.Vector3(16.0, 0.045, 9.2),
          new THREE.Vector3(9.2, 0.045, 8.6),
          new THREE.Vector3(4.2, 0.045, 7.2),
          new THREE.Vector3(1.15, 0.055, 4.4),
          new THREE.Vector3(0.0, 0.11, 1.35),
          new THREE.Vector3(0.0, 0.22, -0.65),
        ],
        false,
        'catmullrom',
        0.45
      ),
    []
  );

  // Ribbon geometry + custom restrained golden route shader (no harsh bloom washout)
  const ribbonGeometry = useMemo(
    () => buildRoadRibbonGeometry(routeCurve, 150, 0.34),
    [routeCurve]
  );

  const ribbonMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        uniforms: {
          uProgress: { value: 0 },
          uTime: { value: 0 },
          uCoreColor: { value: new THREE.Color('#ffd98c') },
          uEdgeColor: { value: new THREE.Color('#e08d22') },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uProgress;
          uniform float uTime;
          uniform vec3 uCoreColor;
          uniform vec3 uEdgeColor;
          varying vec2 vUv;

          void main() {
            if (uProgress <= 0.002) discard;

            // Soft reveal cutoff along route progression (u = 0 -> 1 toward café)
            float tipMask = 1.0 - smoothstep(max(0.0, uProgress - 0.045), uProgress, vUv.x);
            if (tipMask <= 0.002) discard;

            // Soft start fade so route enters organically from the distant street
            float startFade = smoothstep(0.0, 0.08, vUv.x);

            // Transverse profile: thin crisp bright center filament + soft amber outer shoulder
            float distCenter = abs(vUv.y - 0.5) * 2.0;
            float core = exp(-distCenter * distCenter * 10.0);
            float halo = smoothstep(1.0, 0.12, distCenter) * 0.42;

            // Calm directional shimmer traveling along the route toward the entrance
            float flow = 0.82 + 0.18 * sin(vUv.x * 26.0 - uTime * 3.1);

            // Subtle warm highlight right at the drawing tip while animating
            float headGlow = exp(-pow((vUv.x - uProgress) * 22.0, 2.0)) * smoothstep(1.0, 0.92, uProgress) * 0.45;

            vec3 col = mix(uEdgeColor, uCoreColor, clamp(core + headGlow, 0.0, 1.0)) * flow;
            float alpha = clamp((core * 0.92 + halo + headGlow * 0.6) * tipMask * startFade, 0.0, 0.94);

            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    []
  );

  // Pre-sampled chevron arrow positions & orientations along the road curve
  const chevronSamples = useMemo(() => {
    const count = 11;
    const list: Array<{ t: number; pos: THREE.Vector3; rotY: number }> = [];
    const tan = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const t = 0.09 + (i / (count - 1)) * 0.84;
      const pos = routeCurve.getPointAt(t);
      routeCurve.getTangentAt(t, tan).normalize();
      const rotY = Math.atan2(tan.x, tan.z);
      list.push({ t, pos, rotY });
    }
    return list;
  }, [routeCurve]);

  const chevronGeometry = useMemo(() => buildChevronGeometry(), []);
  const pinGeometry = useMemo(() => buildLocationPinGeometry(), []);
  const labelTexture = useMemo(
    () => createPinLabelTexture(gl.capabilities.getMaxAnisotropy()),
    [gl]
  );

  // Soft circular ground highlight ring shader at TeaStreet's entrance
  const groundRingMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        uniforms: {
          uReveal: { value: 0 },
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#f4a835') },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uReveal;
          uniform float uTime;
          uniform vec3 uColor;
          varying vec2 vUv;

          void main() {
            if (uReveal <= 0.005) discard;
            float r = length(vUv - vec2(0.5)) * 2.0;
            if (r > 1.0) discard;

            // Crisp architectural inner ring
            float innerRing = smoothstep(0.055, 0.0, abs(r - 0.56)) * 0.85;
            // Expanding calm radar pulse ring
            float pulseRadius = fract(uTime * 0.36);
            float pulseRing = smoothstep(0.075, 0.0, abs(r - pulseRadius)) * (1.0 - pulseRadius) * 0.62;
            // Subtle warm center pool
            float coreGlow = smoothstep(0.65, 0.0, r) * 0.16;

            float alpha = (innerRing + pulseRing + coreGlow) * uReveal;
            vec3 col = mix(uColor, vec3(1.0, 0.9, 0.68), innerRing * 0.55);
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
          }
        `,
      }),
    []
  );

  useEffect(() => {
    return () => {
      ribbonGeometry.dispose();
      ribbonMaterial.dispose();
      chevronGeometry.dispose();
      pinGeometry.dispose();
      labelTexture.dispose();
      groundRingMaterial.dispose();
      if (hoveredRef.current && typeof document !== 'undefined') {
        document.body.style.cursor = 'auto';
      }
    };
  }, [
    ribbonGeometry,
    ribbonMaterial,
    chevronGeometry,
    pinGeometry,
    labelTexture,
    groundRingMaterial,
  ]);

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (sceneState.locationPinProgress < 0.25) return;
    e.stopPropagation();
    hoveredRef.current = true;
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    if (!hoveredRef.current) return;
    hoveredRef.current = false;
    document.body.style.cursor = 'auto';
  };

  const handlePinClick = (e: ThreeEvent<MouseEvent>) => {
    if (sceneState.locationPinProgress < 0.25) return;
    e.stopPropagation();
    openExternalUrl(TEASTREET_LOCATION.googleMapsUrl);
  };

  // Drive route progress, directional chevron wave, floating pin hover & billboard cleanly at 60fps
  useFrame(({ clock, camera }, rawDelta) => {
    if (performanceManager.tabHidden) return;
    const routeP = sceneState.locationRouteProgress;
    const pinP = sceneState.locationPinProgress;

    const showRoute = routeP > 0.001;
    const showPin = pinP > 0.005;

    if (ribbonMeshRef.current && ribbonMeshRef.current.visible !== showRoute) {
      ribbonMeshRef.current.visible = showRoute;
    }
    if (chevronInstRef.current && chevronInstRef.current.visible !== showRoute) {
      chevronInstRef.current.visible = showRoute;
    }
    if (groundRingMeshRef.current && groundRingMeshRef.current.visible !== showPin) {
      groundRingMeshRef.current.visible = showPin;
    }
    if (pinGroupRef.current && pinGroupRef.current.visible !== showPin) {
      pinGroupRef.current.visible = showPin;
    }

    // Zero CPU/GPU work across Sections 01–05 & late Section 07 when route and pin are hidden
    if (!showRoute && !showPin) return;

    const dt = performanceManager.getSafeDelta(rawDelta);
    const t = sceneState.reducedMotion ? 0 : clock.getElapsedTime();

    if (showRoute) {
      const ribbonMat = ribbonMeshRef.current?.material as
        | THREE.ShaderMaterial
        | undefined;
      if (ribbonMat?.uniforms) {
        ribbonMat.uniforms.uProgress.value = routeP;
        ribbonMat.uniforms.uTime.value = t;
      }

      // Update directional road chevrons progressively along route
      if (chevronInstRef.current) {
        const mesh = chevronInstRef.current;
        for (let i = 0; i < chevronSamples.length; i++) {
          const ch = chevronSamples[i];
          const reveal = THREE.MathUtils.clamp((routeP - ch.t + 0.04) / 0.08, 0, 1);
          const wave = 0.65 + 0.35 * Math.sin(t * 3.4 - i * 0.65);
          const s = reveal * (0.85 + 0.14 * wave);

          _dummy.position.set(ch.pos.x, ch.pos.y + 0.018, ch.pos.z);
          _dummy.rotation.set(0, ch.rotY, 0);
          _dummy.scale.set(s, 1, s);
          _dummy.updateMatrix();
          mesh.setMatrixAt(i, _dummy.matrix);

          _chevronColor.setRGB(
            0.96 * (0.78 + 0.22 * wave),
            0.74 * (0.78 + 0.22 * wave),
            0.34 * (0.78 + 0.22 * wave)
          );
          mesh.setColorAt(i, _chevronColor);
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }

    if (showPin) {
      const ringMat = groundRingMeshRef.current?.material as
        | THREE.ShaderMaterial
        | undefined;
      if (ringMat?.uniforms) {
        ringMat.uniforms.uReveal.value = pinP;
        ringMat.uniforms.uTime.value = t;
      }

      // Update floating sculptural 3D Location Pin
      if (pinGroupRef.current) {
        const easedPin = 1 - Math.pow(1 - pinP, 3);
        const targetHoverScale = hoveredRef.current ? 1.13 : 1.0;
        hoverScaleRef.current = THREE.MathUtils.damp(
          hoverScaleRef.current,
          targetHoverScale,
          8,
          dt
        );
        const finalScale = easedPin * hoverScaleRef.current;
        const bobY = sceneState.reducedMotion ? 0 : Math.sin(t * 2.0) * 0.16;
        const riseOffset = (1 - easedPin) * -1.4;

        pinGroupRef.current.position.set(0.0, 7.45 + riseOffset + bobY, -0.35);
        pinGroupRef.current.scale.setScalar(Math.max(0.001, finalScale));
      }

      // Gentle architectural sway on the sculptural pin head
      if (pinSpinRef.current && !sceneState.reducedMotion) {
        pinSpinRef.current.rotation.y = Math.sin(t * 0.75) * 0.26;
      }

      // Keep the "TeaStreet" label billboarded cleanly toward the active 3D camera
      if (labelRef.current) {
        labelRef.current.lookAt(camera.position);
      }
    }
  });

  return (
    <group name="location-route-and-pin">
      {/* 1. Illuminated Golden Navigation Route hugging the road into TeaStreet */}
      <mesh
        ref={ribbonMeshRef}
        geometry={ribbonGeometry}
        material={ribbonMaterial}
        renderOrder={4}
      />

      {/* 2. Subtle Directional Chevrons gliding along the route toward the entrance */}
      <instancedMesh
        ref={chevronInstRef}
        args={[chevronGeometry, undefined, chevronSamples.length]}
        frustumCulled={false}
        renderOrder={5}
      >
        <meshBasicMaterial
          color="#ffdc94"
          transparent
          opacity={0.86}
          depthWrite={false}
        />
      </instancedMesh>

      {/* 3. Soft Pulsing Circular Ground Highlight Ring near TeaStreet Entrance */}
      <mesh
        ref={groundRingMeshRef}
        position={[0.0, 0.036, 1.48]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={groundRingMaterial}
        renderOrder={4}
      >
        <planeGeometry args={[4.6, 4.6]} />
      </mesh>

      {/* 4. Interactive Floating 3D Location Pin & "TeaStreet" Label above Entrance Arch */}
      <group ref={pinGroupRef} position={[0, 7.45, -0.35]} visible={false}>
        {/* Invisible interactive hitbox for effortless hover & click on desktop and touch */}
        <mesh
          position={[0, 0.65, 0]}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onClick={handlePinClick}
        >
          <sphereGeometry args={[1.65, 14, 14]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Sculptural multi-part brushed warm-gold 3D teardrop pin */}
        <group ref={pinSpinRef}>
          {/* Outer beveled brushed warm-gold teardrop housing */}
          <mesh geometry={pinGeometry}>
            <meshStandardMaterial
              color="#eab048"
              emissive="#c47412"
              emissiveIntensity={0.42}
              metalness={0.82}
              roughness={0.2}
            />
          </mesh>
          {/* Recessed matte obsidian inner bezel ring */}
          <mesh position={[0, 1.34, 0]}>
            <torusGeometry args={[0.31, 0.055, 12, 28]} />
            <meshStandardMaterial
              color="#141821"
              metalness={0.68}
              roughness={0.34}
            />
          </mesh>
          {/* Soft warm inner core medallion */}
          <mesh position={[0, 1.34, 0]}>
            <sphereGeometry args={[0.21, 18, 18]} />
            <meshStandardMaterial
              color="#fff0cc"
              emissive="#f6ae3c"
              emissiveIntensity={1.25}
              roughness={0.2}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Delicate vertical golden alignment filament pointing down toward the entrance arch */}
        <mesh position={[0, -0.78, 0]}>
          <cylinderGeometry args={[0.014, 0.006, 1.35, 8]} />
          <meshBasicMaterial
            color="#f4a835"
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </mesh>

        {/* Billboarded "TeaStreet" label positioned cleanly directly beneath the 3D pin */}
        <mesh ref={labelRef} position={[0, -0.75, 0]} renderOrder={6}>
          <planeGeometry args={[3.9, 1.1]} />
          <meshBasicMaterial
            map={labelTexture}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
});
