import * as THREE from 'three';

/**
 * Named camera postures for the persistent TeaStreet 3D world across all sections:
 * - Section 01: `hero` -> `archway`
 * - Section 02: `courtyard`
 * - Section 03: `shopTea` -> `shopPizza` -> `shopBurger`
 * - Section 04: `reviewStop1` -> `reviewStop2` -> `reviewStop3` -> `reviewStop4`
 * - Section 05: `droneLift` -> `droneOrbit` -> `drone`
 * - Section 06: `locationStreetReveal` -> `locationRouteView` -> `locationPinFocus` -> `locationPanelHold` -> `footerPrep`
 * - Section 07: `closingApproach` -> `closingCourtyard` -> `closingTeaTable` -> `closingFooterSettle`
 */
export type CameraSectionId =
  | 'hero'
  | 'archway'
  | 'courtyard'
  | 'shopTea'
  | 'shopTeaMenu'
  | 'shopPizza'
  | 'shopPizzaMenu'
  | 'shopBurger'
  | 'shopBurgerMenu'
  | 'shopTeaBoard'
  | 'shopPizzaBoard'
  | 'shopBurgerBoard'
  | 'reviewStop1'
  | 'reviewStop2'
  | 'reviewStop3'
  | 'reviewStop4'
  | 'droneLift'
  | 'droneOrbit'
  | 'drone'
  | 'locationStreetReveal'
  | 'locationRouteView'
  | 'locationPinFocus'
  | 'locationPanelHold'
  | 'footerPrep'
  | 'closingApproach'
  | 'closingCourtyard'
  | 'closingTeaTable'
  | 'closingFooterSettle';

export interface CameraWaypoint {
  id: CameraSectionId;
  position: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
}

export const CAMERA_WAYPOINTS: Record<CameraSectionId, CameraWaypoint> = {
  // Section 01: Initial cinematic wide shot framed proportionally to the refined entrance arch & gates
  hero: {
    id: 'hero',
    position: [0.0, 2.34, 10.65],
    lookAt: [0.0, 2.38, -4.5],
    fov: 46,
  },
  // Mid-entrance threshold passing cleanly between the open gates under the arch
  archway: {
    id: 'archway',
    position: [0.28, 1.96, 1.25],
    lookAt: [-0.35, 1.9, -12.5],
    fov: 46.5,
  },
  // Section 02 ("Experience TeaStreet"): Inside courtyard on right side of refined walkway
  courtyard: {
    id: 'courtyard',
    position: [0.12, 1.94, -0.92],
    lookAt: [-0.35, 1.72, -21.8],
    fov: 48,
  },
  // Section 03 — Stop 01: Tea & Coffee counter & vertical menu wall framed on the left
  shopTea: {
    id: 'shopTea',
    position: [1.12, 1.88, -5.25],
    lookAt: [-2.45, 2.38, -11.45],
    fov: 48,
  },
  // Section 03 — Stop 01 Menu Zoom: Close-up angle directly onto Shop 01 vertical illuminated Menu Board
  shopTeaMenu: {
    id: 'shopTeaMenu',
    position: [-0.9, 1.83, -7.495],
    lookAt: [-3.49, 1.83, -7.495],
    fov: 46.5,
  },
  // Section 03 — Stop 02: Pizza & Snacks counter & vertical menu wall framed on the left
  shopPizza: {
    id: 'shopPizza',
    position: [1.12, 1.84, -10.35],
    lookAt: [-2.45, 2.28, -16.55],
    fov: 48,
  },
  // Section 03 — Stop 02 Menu Zoom: Close-up angle directly onto Shop 02 vertical illuminated Menu Board
  shopPizzaMenu: {
    id: 'shopPizzaMenu',
    position: [-0.9, 1.83, -12.595],
    lookAt: [-3.49, 1.83, -12.595],
    fov: 46.5,
  },
  // Section 03 — Stop 03: Burgers & More counter & vertical menu wall framed on the left
  shopBurger: {
    id: 'shopBurger',
    position: [1.12, 1.8, -15.45],
    lookAt: [-2.45, 2.2, -21.65],
    fov: 48,
  },
  // Section 03 — Stop 03 Menu Zoom: Close-up angle directly onto Shop 03 vertical illuminated Menu Board
  shopBurgerMenu: {
    id: 'shopBurgerMenu',
    position: [-0.9, 1.83, -17.695],
    lookAt: [-3.49, 1.83, -17.695],
    fov: 46.5,
  },
  // Section 03 — Interactive Menu Board Zoom: Shop 01 (Tea & Coffee) inside board close-up
  shopTeaBoard: {
    id: 'shopTeaBoard',
    position: [-1.42, 2.56, -9.455],
    lookAt: [-4.81, 2.66, -9.455],
    fov: 42,
  },
  // Section 03 — Interactive Menu Board Zoom: Shop 02 (Pizza & Snacks) inside board close-up
  shopPizzaBoard: {
    id: 'shopPizzaBoard',
    position: [-1.42, 2.4, -14.555],
    lookAt: [-4.81, 2.5, -14.555],
    fov: 42,
  },
  // Section 03 — Interactive Menu Board Zoom: Shop 03 (Burgers & More) inside board close-up
  shopBurgerBoard: {
    id: 'shopBurgerBoard',
    position: [-1.42, 2.26, -19.655],
    lookAt: [-4.81, 2.36, -19.655],
    fov: 42,
  },
  // Section 04 — Review Stop 01: Natural slightly wider 3/4 angle showcasing Table 01 (Couple)
  reviewStop1: {
    id: 'reviewStop1',
    position: [6.75, 1.62, -10.8],
    lookAt: [2.45, 1.12, -15.6],
    fov: 48,
  },
  // Section 04 — Review Stop 02: Table 02 (Boys Group of 4)
  reviewStop2: {
    id: 'reviewStop2',
    position: [1.1, 1.64, -15.1],
    lookAt: [4.85, 1.12, -18.25],
    fov: 47,
  },
  // Section 04 — Review Stop 03: Table 03 (Family of 4 — Father, Mother, Boy, Girl)
  reviewStop3: {
    id: 'reviewStop3',
    position: [1.05, 1.64, -25.65],
    lookAt: [4.75, 1.1, -27.3],
    fov: 47,
  },
  // Section 04 — Review Stop 04: Table 04 (Girls Group of 4) in Rear Courtyard
  reviewStop4: {
    id: 'reviewStop4',
    position: [-0.55, 1.72, -22.3],
    lookAt: [-4.98, 1.12, -25.3],
    fov: 47,
  },
  // Section 05 — Phase 1: Pull back from Table 04, lift smoothly above seating & begin downward tilt
  droneLift: {
    id: 'droneLift',
    position: [-0.85, 3.85, -18.8],
    lookAt: [3.25, 0.85, -24.1],
    fov: 46,
  },
  // Section 05 — Phase 2: Ascending right-flank cinematic orbital sweep opening up the entire courtyard
  droneOrbit: {
    id: 'droneOrbit',
    position: [17.0, 19.5, -4.2],
    lookAt: [-0.8, 1.45, -12.6],
    fov: 45.5,
  },
  // Section 05 — Final Signature Elevated 3/4 Aerial Perspective:
  // Reveals complete entrance arch, open gates, TeaStreet signboard, small road section,
  // all 3 glowing food shops + detailed rooftops, all 9 populated seating tables & surrounding trees
  drone: {
    id: 'drone',
    position: [15.5, 30.0, 14.8],
    lookAt: [2.3, 0.75, -15.4],
    fov: 45,
  },
  // Section 06 (0-20%): Pull back seamlessly from Drone View toward the main road & lift altitude
  locationStreetReveal: {
    id: 'locationStreetReveal',
    position: [23.0, 47.0, 22.0],
    lookAt: [11.9, 0.65, -9.5],
    fov: 57,
  },
  // Section 06 (20-65%): Wide 3/4 urban aerial vantage showing main road, chowk, buildings, traffic & animated route
  locationRouteView: {
    id: 'locationRouteView',
    position: [25.0, 53.0, 23.0],
    lookAt: [12.2, 0.65, -10.2],
    fov: 58,
  },
  // Section 06 (65-80%): Shift focus toward TeaStreet entrance & floating 3D pin, framed cleanly on the right half
  locationPinFocus: {
    id: 'locationPinFocus',
    position: [14.8, 13.4, 22.8],
    lookAt: [-3.8, 2.9, -2.4],
    fov: 44.5,
  },
  // Section 06 (80-94%): Balanced cinematic hold keeping café, route & clickable pin clearly visible on the right
  // while the minimal editorial location info & action buttons sit cleanly on the left
  locationPanelHold: {
    id: 'locationPanelHold',
    position: [13.6, 12.2, 22.2],
    lookAt: [-4.4, 2.75, -2.8],
    fov: 44,
  },
  // Section 06 (94-100%): Calm wide-angle architectural dusk/night composition ready for Section 07
  footerPrep: {
    id: 'footerPrep',
    position: [12.4, 11.4, 23.6],
    lookAt: [-3.6, 2.6, -3.4],
    fov: 44,
  },
  // Section 07 (15-35%): Lower smoothly from aerial street vantage toward the open TeaStreet entrance arch
  closingApproach: {
    id: 'closingApproach',
    position: [1.25, 3.15, 8.2],
    lookAt: [0.55, 2.0, -6.5],
    fov: 44.5,
  },
  // Section 07 (35-55%): Glide naturally through the open entrance gates into the courtyard walkway
  closingCourtyard: {
    id: 'closingCourtyard',
    position: [1.18, 1.84, -1.25],
    lookAt: [3.4, 1.32, -8.5],
    fov: 45,
  },
  // Section 07 (55-85%): Intimate close-up at existing courtyard Table 07 — steaming matte-black TeaStreet cup
  // & golden biscuits framed on right third, glowing shops & seated customers softly blurred behind
  closingTeaTable: {
    id: 'closingTeaTable',
    position: [4.76, 1.24, -3.52],
    lookAt: [4.24, 0.78, -12.6],
    fov: 42,
  },
  // Section 07 (85-100%): Gentle vertical lift so steaming black tea cup remains gracefully visible above the rising footer
  closingFooterSettle: {
    id: 'closingFooterSettle',
    position: [4.78, 1.31, -3.44],
    lookAt: [4.26, 0.52, -12.6],
    fov: 42,
  },
};

/**
 * Shared mutable animation store read inside R3F `useFrame` at 60fps
 * without causing React re-renders during scroll or pointer movement.
 */
export interface SceneAnimationState {
  /**
   * Unified camera timeline progress across the entire café journey [0..20]:
   *  0.0 -> 1.0   : Hero Entrance -> Archway -> Section 02 Courtyard Overview
   *  1.0 -> 4.0   : Courtyard -> Shop 1 (Tea & Coffee) -> Shop 2 (Pizza & Snacks) -> Shop 3 (Burgers & More)
   *  4.0 -> 8.0   : Shop 3 -> Section 04 Review Stops 01..04
   *  8.0 -> 11.0  : Section 05 Drone Lift -> Orbital Sweep -> Elevated 3/4 Aerial Reveal
   *  11.0 -> 16.0 : Section 06 Street Reveal -> Route -> 3D Pin -> Location Hold -> Footer Prep
   *  16.0 -> 20.0 : Section 07 Return Approach -> Open Gates Courtyard Glide -> Tea Table Close-Up -> Footer Settle
   */
  cameraTimeline: number;
  /** Target gate opening progress (0 = ~87% closed resting posture, 1 = wide open inward) */
  gateProgress: number;
  /** Independent physical hinged awning opening progress [Shop 1, Shop 2, Shop 3] in [0..1] */
  awningProgress: [number, number, number];
  /** Normalized desktop pointer coordinates [-1, 1] for subtle parallax */
  pointerX: number;
  pointerY: number;
  /** Respects user OS prefers-reduced-motion preference */
  reducedMotion: boolean;
  /** Active reusable waypoint override (null = scroll-driven unified timeline) */
  activeWaypointOverride: CameraSectionId | null;
  /** Desktop review hover waypoint override (smoothly yields to scroll on scroll movement) */
  reviewHoverWaypoint: CameraSectionId | null;
  /** Target subtle Depth-of-Field bokeh scale (0 in Sections 01-03, Drone & Location) */
  dofTargetBokeh: number;
  /** Target world focus distance for Section 04 seating & Section 07 tea-table close-up */
  dofFocusDistance: number;
  /** Target world focus range for controlled Depth of Field */
  dofFocusRange: number;
  /** True while the Hero Foreground Female is lifting her TeaStreet cup to sip */
  heroFemaleSipping: boolean;
  /** True when the camera has reached the interactive Section 05 aerial dwell */
  aerialInteractiveActive: boolean;
  /** Target horizontal orbital offset in radians during interactive aerial exploration */
  aerialOrbitTarget: number;
  /** Target subtle vertical elevation offset in meters during interactive aerial exploration */
  aerialElevationTarget: number;
  /** True while the user is actively dragging horizontally on desktop or touch */
  aerialDragging: boolean;
  /** Section 06 overall normalized scroll progress [0..1] for smooth fog/lighting adaptation */
  section6Progress: number;
  /** Section 06 animated golden navigation route progress along the road [0..1] */
  locationRouteProgress: number;
  /** Section 06 floating 3D pin, label & entrance ground highlight reveal progress [0..1] */
  locationPinProgress: number;
  /** Timestamp (performance.now()) of most recent scroll update for idle background pacing */
  lastScrollTime: number;
  /** Dirty flag signaling directional shadow map needs a one-shot re-render */
  shadowsDirty: boolean;
  /** Currently zoomed-in 3D shop menu board index (0 | 1 | 2 | null) */
  zoomedBoardShopIndex: 0 | 1 | 2 | null;
  /** Currently active Section 03 shop index while scrolling (0 | 1 | 2 | null) */
  activeShopIndex: 0 | 1 | 2 | null;
  /** Lightweight bridge callback fired when user taps a physical 3D menu board inside any shop */
  onSelectShopBoard: ((shopIndex: 0 | 1 | 2) => void) | null;
}

export const sceneState: SceneAnimationState = {
  cameraTimeline: 0,
  gateProgress: 0,
  awningProgress: [0, 0, 0],
  pointerX: 0,
  pointerY: 0,
  reducedMotion: false,
  activeWaypointOverride: null,
  reviewHoverWaypoint: null,
  dofTargetBokeh: 0,
  dofFocusDistance: 3.9,
  dofFocusRange: 7.8,
  heroFemaleSipping: false,
  aerialInteractiveActive: false,
  aerialOrbitTarget: 0,
  aerialElevationTarget: 0,
  aerialDragging: false,
  section6Progress: 0,
  locationRouteProgress: 0,
  locationPinProgress: 0,
  lastScrollTime: 0,
  shadowsDirty: true,
  zoomedBoardShopIndex: null,
  activeShopIndex: null,
  onSelectShopBoard: null,
};

export const GATE_REST_ANGLE = THREE.MathUtils.degToRad(12);
export const GATE_OPEN_ANGLE = THREE.MathUtils.degToRad(88);

/**
 * Detects software WebGL rasterizers (SwiftShader, llvmpipe, WARP) from the
 * GPU renderer string so rendering cost adapts gracefully.
 */
export function detectWebGLCapabilities(): {
  supported: boolean;
  isSoftwareGl: boolean;
} {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { supported: true, isSoftwareGl: false };
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    if (!gl) {
      return { supported: false, isSoftwareGl: true };
    }
    const webgl = gl as WebGLRenderingContext;
    const ext = webgl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : webgl.RENDERER;
    const rendererStr = String(webgl.getParameter(param) ?? '');
    webgl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa OffScreen/i.test(
        rendererStr
      );
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}
