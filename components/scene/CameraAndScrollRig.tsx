'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  CAMERA_WAYPOINTS,
  CameraSectionId,
  sceneState,
} from '@/lib/three/sceneState';
import { performanceManager } from '@/lib/three/performanceManager';

// Pre-allocated scratch vectors at module scope (zero GC in render loop)
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 2.6, -4.5);
const _fromPos = new THREE.Vector3();
const _toPos = new THREE.Vector3();
const _fromLook = new THREE.Vector3();
const _toLook = new THREE.Vector3();
const _orbitOffset = new THREE.Vector3();

function smoothstep01(x: number): number {
  const c = THREE.MathUtils.clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
}

/** Section 03 sub-segments (0.5 timeline units each across [1..4]) alternating shop counter overview and zoomed vertical menu board reading */
const SHOP_MENU_SUBSEGMENTS: Array<{
  from: CameraSectionId;
  to: CameraSectionId;
  arcX: number;
  arcY: number;
  arcZ?: number;
}> = [
  // 1.0 -> 1.5: Courtyard -> Shop 1 (Tea & Coffee) counter
  { from: 'courtyard', to: 'shopTea', arcX: 0.16, arcY: 0 },
  // 1.5 -> 2.0: Shop 1 counter -> Shop 1 Vertical Menu Board close-up
  { from: 'shopTea', to: 'shopTeaMenu', arcX: 0.18, arcY: 0.02, arcZ: 0.12 },
  // 2.0 -> 2.5: Shop 1 Menu -> Shop 2 (Pizza & Snacks) counter
  { from: 'shopTeaMenu', to: 'shopPizza', arcX: 0.45, arcY: 0.04 },
  // 2.5 -> 3.0: Shop 2 counter -> Shop 2 Vertical Menu Board close-up
  { from: 'shopPizza', to: 'shopPizzaMenu', arcX: 0.18, arcY: 0.02, arcZ: 0.12 },
  // 3.0 -> 3.5: Shop 2 Menu -> Shop 3 (Burgers & More) counter
  { from: 'shopPizzaMenu', to: 'shopBurger', arcX: 0.45, arcY: 0.04 },
  // 3.5 -> 4.0: Shop 3 counter -> Shop 3 Vertical Menu Board close-up
  { from: 'shopBurger', to: 'shopBurgerMenu', arcX: 0.18, arcY: 0.02, arcZ: 0.12 },
];

/** Ordered timeline waypoints from Section 04 Reviews [4..8] through Section 07 Closing [16..20] */
const TIMELINE_SEGMENTS: Array<{
  from: CameraSectionId;
  to: CameraSectionId;
  arcX: number;
  arcY: number;
  arcZ?: number;
}> = [
  // 4 -> 5: Shop 3 Menu -> Section 04 Review Stop 01 (Couple Table)
  { from: 'shopBurgerMenu', to: 'reviewStop1', arcX: 0.65, arcY: 0.14 },
  // 5 -> 6: Review Stop 01 -> Review Stop 02 (Boys Group Table)
  { from: 'reviewStop1', to: 'reviewStop2', arcX: -0.42, arcY: 0.08 },
  // 6 -> 7: Review Stop 02 -> Review Stop 03 (Family Table)
  { from: 'reviewStop2', to: 'reviewStop3', arcX: -0.25, arcY: 0.06 },
  // 7 -> 8: Review Stop 03 -> Review Stop 04 (Girls Group Table)
  { from: 'reviewStop3', to: 'reviewStop4', arcX: 0.32, arcY: 0.1 },
  // 8 -> 9: Review Stop 04 -> Section 05 Drone Pullback & Lift above courtyard
  { from: 'reviewStop4', to: 'droneLift', arcX: 0.9, arcY: 0.55, arcZ: 0.6 },
  // 9 -> 10: Drone Lift -> Ascending Right-Flank Cinematic Orbital Sweep
  { from: 'droneLift', to: 'droneOrbit', arcX: 2.2, arcY: 1.15, arcZ: -0.8 },
  // 10 -> 11: Drone Orbit -> Final Elevated 3/4 Aerial Reveal of the entire café
  { from: 'droneOrbit', to: 'drone', arcX: 2.35, arcY: 0.95, arcZ: 1.4 },
  // 11 -> 12: Section 06 (0-20%) Pull back seamlessly from Drone View toward main road & lift altitude
  { from: 'drone', to: 'locationStreetReveal', arcX: 1.4, arcY: 0.75, arcZ: 1.4 },
  // 12 -> 13: Section 06 (20-40%) Sweep into elevated 3/4 urban street & intersection vantage
  { from: 'locationStreetReveal', to: 'locationRouteView', arcX: 1.1, arcY: 0.55, arcZ: 1.2 },
  // 13 -> 14: Section 06 (40-80%) Glide closer as route finishes & focus TeaStreet + floating 3D pin on the right
  { from: 'locationRouteView', to: 'locationPinFocus', arcX: 0.85, arcY: 0.35, arcZ: 0.9 },
  // 14 -> 15: Section 06 (80-94%) Gentle settling hold for editorial location panel & buttons
  { from: 'locationPinFocus', to: 'locationPanelHold', arcX: 0.25, arcY: 0.12, arcZ: 0.2 },
  // 15 -> 16: Section 06 (94-100%) Wide-angle evening architectural composition ready for Section 07
  { from: 'locationPanelHold', to: 'footerPrep', arcX: 0.18, arcY: 0.08, arcZ: 0.35 },
  // 16 -> 17: Section 07 (15-35%) Lower smoothly from elevated street vantage toward the open entrance arch
  { from: 'footerPrep', to: 'closingApproach', arcX: -1.1, arcY: 0.45, arcZ: 0.5 },
  // 17 -> 18: Section 07 (35-55%) Glide cleanly through the open entrance gates into the courtyard walkway
  { from: 'closingApproach', to: 'closingCourtyard', arcX: -0.2, arcY: -0.15, arcZ: 0 },
  // 18 -> 19: Section 07 (55-70%) Approach existing Table 07 on its unobstructed +Z side for tea-cup close-up
  { from: 'closingCourtyard', to: 'closingTeaTable', arcX: 0.42, arcY: -0.04, arcZ: 0.15 },
  // 19 -> 20: Section 07 (85-100%) Subtle calm lift so steaming black tea cup stays framed above the rising footer
  { from: 'closingTeaTable', to: 'closingFooterSettle', arcX: 0.02, arcY: 0.01, arcZ: 0 },
];

/**
 * Unified persistent 3D camera controller across all sections of TeaStreet Café.
 * - Zero conflicting animations: smoothly arbitrates between the GSAP scroll-driven timeline
 *   (`sceneState.cameraTimeline` in [0..16]), desktop review hover focus, explicit waypoint
 *   overrides, and Section 05 bounded horizontal aerial orbital exploration (mouse + touch).
 */
export const CameraAndScrollRig = React.memo(function CameraAndScrollRig() {
  const initializedRef = useRef(false);
  const smoothOrbitRef = useRef(0);
  const smoothElevationRef = useRef(0);

  // Continuous cinematic entrance spline (Section 01 -> Section 02 preserved identically)
  const { posCurve, lookCurve } = useMemo(() => {
    const hero = CAMERA_WAYPOINTS.hero;
    const arch = CAMERA_WAYPOINTS.archway;
    const court = CAMERA_WAYPOINTS.courtyard;

    const pCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(...hero.position),
        new THREE.Vector3(0.05, 2.3, 6.8),
        new THREE.Vector3(...arch.position),
        new THREE.Vector3(1.22, 1.9, -0.35),
        new THREE.Vector3(...court.position),
      ],
      false,
      'catmullrom',
      0.45
    );

    const lCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(...hero.lookAt),
        new THREE.Vector3(-0.06, 2.28, -8.2),
        new THREE.Vector3(...arch.lookAt),
        new THREE.Vector3(-0.92, 1.92, -13.9),
        new THREE.Vector3(...court.lookAt),
      ],
      false,
      'catmullrom',
      0.45
    );

    return { posCurve: pCurve, lookCurve: lCurve };
  }, []);

  useFrame((state, rawDelta) => {
    const dt = performanceManager.getSafeDelta(rawDelta);
    if (dt <= 0) return;
    const cam = state.camera;
    const persp = cam as THREE.PerspectiveCamera;

    // Responsive framing across 16:9, 16:10, narrower desktop windows & mobile
    const aspect = state.size.width / Math.max(state.size.height, 1);
    const desktopAspectComp =
      aspect < 1.72 ? THREE.MathUtils.clamp((1.72 - aspect) * 12.5, 0, 14) : 0;
    const narrowMobileBoost =
      aspect < 1.0 ? THREE.MathUtils.clamp((1.0 - aspect) * 14, 0, 10) : 0;
    const fovBoost = desktopAspectComp + narrowMobileBoost;

    let targetFov = CAMERA_WAYPOINTS.hero.fov + fovBoost;
    const overrideKey =
      sceneState.activeWaypointOverride ?? sceneState.reviewHoverWaypoint;

    if (overrideKey) {
      const wp = CAMERA_WAYPOINTS[overrideKey];
      const isBoardZoom =
        overrideKey === 'shopTeaBoard' ||
        overrideKey === 'shopPizzaBoard' ||
        overrideKey === 'shopBurgerBoard';
      _targetPos.set(...wp.position);
      _targetLook.set(...wp.lookAt);
      targetFov = wp.fov + fovBoost * (isBoardZoom ? 0.25 : 0.45);

      if (!sceneState.reducedMotion) {
        const time = state.clock.getElapsedTime();
        const pScale = isBoardZoom ? 0.028 : 0.08;
        const yScale = isBoardZoom ? 0.016 : 0.04;
        _targetPos.x += sceneState.pointerX * pScale + Math.cos(time * 0.4) * 0.005;
        _targetPos.y += sceneState.pointerY * yScale + Math.sin(time * 0.55) * 0.005;
      }
    } else {
      const timeline = THREE.MathUtils.clamp(sceneState.cameraTimeline, 0, 20);

      const boardDist = Math.min(
        Math.abs(timeline - 2.0),
        Math.abs(timeline - 3.0),
        Math.abs(timeline - 4.0)
      );
      const menuZoomFocus =
        timeline >= 1.5 && timeline <= 4.15
          ? 1 - THREE.MathUtils.clamp(boardDist / 0.35, 0, 1)
          : 0;

      if (timeline <= 1) {
        // Segment 0 -> 1: Hero Entrance -> Archway -> Section 02 Courtyard
        const t = timeline;
        posCurve.getPoint(t, _targetPos);
        lookCurve.getPoint(t, _targetLook);
        targetFov =
          THREE.MathUtils.lerp(
            CAMERA_WAYPOINTS.hero.fov,
            CAMERA_WAYPOINTS.courtyard.fov,
            t
          ) +
          fovBoost * (1 - t * 0.45);
      } else if (timeline < 4) {
        // Section 03 [1..4]: 6 sub-segments (0.5 each) alternating shop counters & vertical menu board reading stops
        const scaled = (timeline - 1) * 2;
        const subIdx = Math.min(
          SHOP_MENU_SUBSEGMENTS.length - 1,
          Math.floor(scaled)
        );
        const seg = SHOP_MENU_SUBSEGMENTS[subIdx];
        const rawT = scaled - subIdx;
        const s = smoothstep01(rawT);

        const fromWp = CAMERA_WAYPOINTS[seg.from];
        const toWp = CAMERA_WAYPOINTS[seg.to];

        _fromPos.set(...fromWp.position);
        _toPos.set(...toWp.position);
        _fromLook.set(...fromWp.lookAt);
        _toLook.set(...toWp.lookAt);

        _targetPos.lerpVectors(_fromPos, _toPos, s);
        _targetLook.lerpVectors(_fromLook, _toLook, s);

        const arc = Math.sin(s * Math.PI);
        _targetPos.x += seg.arcX * arc;
        _targetPos.y += seg.arcY * arc;
        if (seg.arcZ) {
          _targetPos.z += seg.arcZ * arc;
        }

        targetFov =
          THREE.MathUtils.lerp(fromWp.fov, toWp.fov, s) +
          fovBoost * THREE.MathUtils.lerp(0.52, 0.42, menuZoomFocus);
      } else {
        const segIdx = Math.min(
          TIMELINE_SEGMENTS.length - 1,
          Math.floor(timeline - 4)
        );
        const seg = TIMELINE_SEGMENTS[segIdx];
        const rawT = timeline - (segIdx + 4);
        const s = smoothstep01(rawT);

        const fromWp = CAMERA_WAYPOINTS[seg.from];
        const toWp = CAMERA_WAYPOINTS[seg.to];

        _fromPos.set(...fromWp.position);
        _toPos.set(...toWp.position);
        _fromLook.set(...fromWp.lookAt);
        _toLook.set(...toWp.lookAt);

        _targetPos.lerpVectors(_fromPos, _toPos, s);
        _targetLook.lerpVectors(_fromLook, _toLook, s);

        const arc = Math.sin(s * Math.PI);
        _targetPos.x += seg.arcX * arc;
        _targetPos.y += seg.arcY * arc;
        if (seg.arcZ) {
          _targetPos.z += seg.arcZ * arc;
        }

        // Slightly wider adaptive FOV on narrow screens during aerial/street views; controlled macro FOV in Sec 07
        const isAerialPhase = timeline >= 9.0 && timeline <= 16.5;
        const isClosingMacro = timeline >= 18.2;
        targetFov =
          THREE.MathUtils.lerp(fromWp.fov, toWp.fov, s) +
          fovBoost * (isClosingMacro ? 0.32 : isAerialPhase ? 0.65 : 0.52);
      }

      // Mobile framing adjustment during Section 03 shop tour & vertical menu reading stops
      if (aspect < 0.85 && timeline > 1.2 && timeline < 4.2) {
        const shopFocus =
          THREE.MathUtils.clamp((timeline - 1.2) / 0.6, 0, 1) *
          (1 - THREE.MathUtils.clamp((timeline - 3.95) / 0.25, 0, 1));
        const counterWeight = shopFocus * (1 - menuZoomFocus);
        _targetPos.x += 0.28 * counterWeight + 0.42 * menuZoomFocus;
        _targetPos.y += 0.08 * counterWeight;
        _targetLook.x -= 0.58 * counterWeight;
        _targetLook.y += 0.04 * counterWeight;
      }

      // Mobile portrait framing adjustment during Section 06 Location Experience (fades out cleanly as Sec 07 descends)
      if (aspect < 0.85 && timeline >= 12.2 && timeline <= 16.8) {
        const locFadeIn = THREE.MathUtils.clamp((timeline - 12.2) / 1.4, 0, 1);
        const locFadeOut =
          1 - THREE.MathUtils.clamp((timeline - 16.0) / 0.8, 0, 1);
        const locMobileFocus = locFadeIn * locFadeOut;
        _targetLook.x = THREE.MathUtils.lerp(
          _targetLook.x,
          0.25,
          locMobileFocus
        );
        _targetLook.y -= 3.2 * locMobileFocus;
        _targetLook.z += 2.2 * locMobileFocus;
        _targetPos.z += 4.2 * locMobileFocus;
        _targetPos.y += 1.6 * locMobileFocus;
      }

      // Mobile portrait framing adjustment during Section 07 Tea Table Close-Up:
      // centers the steaming black TeaStreet cup & golden biscuits cleanly in the upper-center viewport
      // so mobile closing typography and the stacked footer never obscure the cup.
      if (aspect < 0.85 && timeline >= 18.1) {
        const closingMobileFocus = THREE.MathUtils.clamp(
          (timeline - 18.1) / 0.9,
          0,
          1
        );
        _targetPos.x = THREE.MathUtils.lerp(
          _targetPos.x,
          4.95,
          closingMobileFocus
        );
        _targetPos.y += 0.08 * closingMobileFocus;
        _targetPos.z += 0.26 * closingMobileFocus;
        _targetLook.x = THREE.MathUtils.lerp(
          _targetLook.x,
          4.94,
          closingMobileFocus
        );
        _targetLook.y -= 0.36 * closingMobileFocus;
      }

      // Section 05 Interactive Aerial Orbit (bounded horizontal orbit + gentle parallax)
      // Automatically damps back to 0 when dragging ends or user scrolls away
      const desiredOrbit =
        sceneState.aerialInteractiveActive && !sceneState.reducedMotion
          ? THREE.MathUtils.clamp(
              sceneState.aerialOrbitTarget + sceneState.pointerX * 0.085,
              -0.44,
              0.44
            )
          : 0;
      const desiredElev =
        sceneState.aerialInteractiveActive && !sceneState.reducedMotion
          ? THREE.MathUtils.clamp(
              sceneState.aerialElevationTarget + sceneState.pointerY * 0.55,
              -1.1,
              1.25
            )
          : 0;

      const orbitLambda = sceneState.aerialDragging ? 8.5 : 3.2;
      smoothOrbitRef.current = THREE.MathUtils.damp(
        smoothOrbitRef.current,
        desiredOrbit,
        orbitLambda,
        dt
      );
      smoothElevationRef.current = THREE.MathUtils.damp(
        smoothElevationRef.current,
        desiredElev,
        orbitLambda,
        dt
      );

      if (
        Math.abs(smoothOrbitRef.current) > 0.0005 ||
        Math.abs(smoothElevationRef.current) > 0.001
      ) {
        // Orbit camera cleanly around the café center (_targetLook) while keeping café centered
        _orbitOffset.subVectors(_targetPos, _targetLook);
        const cosA = Math.cos(smoothOrbitRef.current);
        const sinA = Math.sin(smoothOrbitRef.current);
        const rx = _orbitOffset.x * cosA - _orbitOffset.z * sinA;
        const rz = _orbitOffset.x * sinA + _orbitOffset.z * cosA;
        _targetPos.set(
          _targetLook.x + rx,
          Math.max(4.5, _targetPos.y + smoothElevationRef.current),
          _targetLook.z + rz
        );
      }

      // Subtle mouse-controlled desktop parallax & gentle camera hover breath
      if (!sceneState.reducedMotion) {
        const time = state.clock.getElapsedTime();
        if (timeline >= 18.2) {
          // Whisper-subtle calm tabletop close-up presence (keeps macro teacup composition rock-steady)
          _targetPos.x += sceneState.pointerX * 0.032 + Math.cos(time * 0.38) * 0.005;
          _targetPos.y += sceneState.pointerY * 0.016 + Math.sin(time * 0.48) * 0.004;
          _targetLook.x += sceneState.pointerX * 0.06;
          _targetLook.y += sceneState.pointerY * 0.03;
        } else if (timeline >= 8.2 && timeline <= 16.8) {
          // Calm cinematic aerial drone hover drift (never fights horizontal orbit)
          const hoverY = Math.sin(time * 0.45) * 0.065;
          const hoverX = Math.cos(time * 0.32) * 0.055;
          _targetPos.x += hoverX;
          _targetPos.y += hoverY;
        } else {
          const isInteractiveSection = timeline > 1.35;
          const parallaxScale =
            (isInteractiveSection ? 0.24 : 1 - Math.min(timeline, 1) * 0.45) *
            (1 - menuZoomFocus * 0.65);
          const breathScale =
            (isInteractiveSection ? 0.32 : 1) * (1 - menuZoomFocus * 0.72);
          const breathY = Math.sin(time * 0.55) * 0.022 * breathScale;
          const breathX = Math.cos(time * 0.4) * 0.018 * breathScale;

          _targetPos.x += sceneState.pointerX * 0.38 * parallaxScale + breathX;
          _targetPos.y += sceneState.pointerY * 0.15 * parallaxScale + breathY;
          _targetLook.x += sceneState.pointerX * 0.3 * parallaxScale;
          _targetLook.y += sceneState.pointerY * 0.12 * parallaxScale;
        }
      }
    }

    if (!initializedRef.current) {
      cam.position.copy(_targetPos);
      _currentLook.copy(_targetLook);
      cam.lookAt(_currentLook);
      if (persp.isPerspectiveCamera) {
        persp.fov = targetFov;
        persp.updateProjectionMatrix();
      }
      initializedRef.current = true;
      return;
    }

    const lambda = sceneState.reducedMotion
      ? 22
      : sceneState.activeWaypointOverride
        ? 6.8
        : sceneState.reviewHoverWaypoint
          ? 5.8
          : sceneState.cameraTimeline >= 8.0
            ? 7.8
            : 9.0;

    cam.position.set(
      THREE.MathUtils.damp(cam.position.x, _targetPos.x, lambda, dt),
      THREE.MathUtils.damp(cam.position.y, _targetPos.y, lambda, dt),
      THREE.MathUtils.damp(cam.position.z, _targetPos.z, lambda, dt)
    );

    _currentLook.x = THREE.MathUtils.damp(
      _currentLook.x,
      _targetLook.x,
      lambda,
      dt
    );
    _currentLook.y = THREE.MathUtils.damp(
      _currentLook.y,
      _targetLook.y,
      lambda,
      dt
    );
    _currentLook.z = THREE.MathUtils.damp(
      _currentLook.z,
      _targetLook.z,
      lambda,
      dt
    );

    cam.lookAt(_currentLook);

    if (persp.isPerspectiveCamera && Math.abs(persp.fov - targetFov) > 0.02) {
      persp.fov = THREE.MathUtils.damp(persp.fov, targetFov, 7.5, dt);
      persp.updateProjectionMatrix();
    }
  });

  return null;
});
