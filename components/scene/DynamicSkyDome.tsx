'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { environmentController } from '@/lib/three/environmentSystem';
import { performanceManager } from '@/lib/three/performanceManager';
import { sceneState } from '@/lib/three/sceneState';

const _sunDir = new THREE.Vector3();

/**
 * Lightweight Procedural 3D Sky Dome for Day, Sunset & Night:
 * - Single BackSide sphere following the camera so the horizon stays consistent from
 *   ground-level entrance, courtyard seating, drone orbit, and street reveal.
 * - Zero textures, zero volumetric raymarching: analytic atmospheric gradient,
 *   physically aligned sun disc + Mie scattering glow, wispy 2-octave clouds, and night stars.
 */
export const DynamicSkyDome = React.memo(function DynamicSkyDome() {
  const meshRef = useRef<THREE.Mesh>(null);
  const lastEnvVersionRef = useRef(-1);

  const skyMaterial = useMemo(() => {
    const env = environmentController.current;
    _sunDir.copy(env.sunPosition).normalize();

    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: true,
      uniforms: {
        uZenith: { value: env.skyZenith.clone() },
        uMid: { value: env.skyMid.clone() },
        uHorizon: { value: env.skyHorizon.clone() },
        uSunGlow: { value: env.sunGlowColor.clone() },
        uCloudColor: { value: env.cloudColor.clone() },
        uSunDir: { value: _sunDir.clone() },
        uCloudOpacity: { value: env.cloudOpacity },
        uStarOpacity: { value: env.starOpacity },
        uSunDiscIntensity: { value: env.sunDiscIntensity },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSunGlow;
        uniform vec3 uCloudColor;
        uniform vec3 uSunDir;
        uniform float uCloudOpacity;
        uniform float uStarOpacity;
        uniform float uSunDiscIntensity;
        uniform float uTime;

        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbmClouds(vec2 p) {
          float n = 0.0;
          n += 0.52 * valueNoise(p);
          n += 0.30 * valueNoise(p * 2.12 + vec2(4.2, 1.7));
          n += 0.18 * valueNoise(p * 4.35 - vec2(2.1, 3.8));
          return n;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float elev = clamp(dir.y, 0.0, 1.0);

          // 3-stop atmospheric sky gradient (horizon -> mid-sky -> upper zenith)
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.26, elev));
          col = mix(col, uZenith, smoothstep(0.18, 0.80, elev));

          // Below-horizon soft atmospheric haze grounding (prevents dark seam in aerial/drone views)
          if (dir.y < 0.0) {
            col = mix(uHorizon, mix(uHorizon, uMid, 0.38), smoothstep(0.0, -0.38, dir.y));
          }

          // Solar Mie scattering halo & crisp sun disc aligned with directional sun light
          float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
          float mieWide = pow(sunCos, 5.0) * 0.28;
          float mieTight = pow(sunCos, 42.0) * 0.48;
          float sunDisc = smoothstep(0.9986, 0.9997, sunCos) * 1.45 * uSunDiscIntensity;
          col += uSunGlow * (mieWide + mieTight) * (0.18 + 0.82 * uSunDiscIntensity);
          col += mix(uSunGlow, vec3(1.0, 0.99, 0.95), 0.7) * sunDisc;

          // Lightweight drifting cloud bands, visible just above the horizon.
          if (dir.y > 0.015 && uCloudOpacity > 0.01) {
            vec2 cloudUv = (dir.xz / (dir.y + 0.28)) * 0.95;
            cloudUv *= vec2(0.8, 1.65);
            cloudUv += vec2(uTime * 0.006, uTime * 0.0025);
            float nMain = fbmClouds(cloudUv);
            float nWisp = fbmClouds(cloudUv * 1.85 + vec2(8.3, -3.4));
            float cloudField = nMain * 0.72 + nWisp * 0.28;
            float mask = smoothstep(0.40, 0.68, cloudField);
            float horizonFade = smoothstep(0.015, 0.12, dir.y) * (1.0 - smoothstep(0.46, 0.98, dir.y));
            float sunRim = pow(sunCos, 4.0) * 0.26 * uSunDiscIntensity;
            vec3 cloudBase = mix(mix(uMid, uCloudColor, 0.72), uCloudColor, smoothstep(0.47, 0.74, cloudField));
            vec3 litCloud = cloudBase + uSunGlow * sunRim;
            col = mix(col, litCloud, mask * horizonFade * uCloudOpacity);
          }

          // Subtle crisp night stars strictly in upper hemisphere during Night/late Sunset
          if (dir.y > 0.08 && uStarOpacity > 0.01) {
            vec2 starCell = floor(dir.xz / (dir.y + 0.35) * 145.0);
            float rnd = hash21(starCell);
            float star = step(0.9955, rnd) * smoothstep(0.08, 0.38, dir.y);
            float twinkle = 0.72 + 0.28 * sin(uTime * 1.8 + rnd * 62.0);
            col += vec3(0.84, 0.9, 1.0) * star * twinkle * uStarOpacity;
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }, []);

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
    };
  }, [skyMaterial]);

  useFrame(({ camera, clock }) => {
    const mesh = meshRef.current;
    if (!mesh || performanceManager.tabHidden) return;

    // Anchor sky dome to active camera position so horizon never clips in drone or street views
    mesh.position.copy(camera.position);

    const mat = mesh.material as THREE.ShaderMaterial;
    if (lastEnvVersionRef.current !== environmentController.version) {
      const env = environmentController.current;
      mat.uniforms.uZenith.value.copy(env.skyZenith);
      mat.uniforms.uMid.value.copy(env.skyMid);
      mat.uniforms.uHorizon.value.copy(env.skyHorizon);
      mat.uniforms.uSunGlow.value.copy(env.sunGlowColor);
      mat.uniforms.uCloudColor.value.copy(env.cloudColor);
      mat.uniforms.uSunDir.value.copy(env.sunPosition).normalize();
      mat.uniforms.uCloudOpacity.value = env.cloudOpacity;
      mat.uniforms.uStarOpacity.value = env.starOpacity;
      mat.uniforms.uSunDiscIntensity.value = env.sunDiscIntensity;
      lastEnvVersionRef.current = environmentController.version;
    }

    mat.uniforms.uTime.value = sceneState.reducedMotion
      ? 0
      : clock.getElapsedTime();
  });

  return (
    <mesh
      ref={meshRef}
      material={skyMaterial}
      frustumCulled={false}
      renderOrder={-10}
      name="dynamic-sky-dome"
    >
      <sphereGeometry args={[128, 24, 14]} />
    </mesh>
  );
});
