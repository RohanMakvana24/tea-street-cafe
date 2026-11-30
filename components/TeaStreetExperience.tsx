'use client';

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  CameraSectionId,
  detectWebGLCapabilities,
  sceneState,
} from '@/lib/three/sceneState';
import {
  environmentController,
  useTimeOfDay,
} from '@/lib/three/environmentSystem';
import {
  SHOPS_MENU_DATA,
  ShopId,
  getShopById,
} from '@/lib/data/menuData';
import { CUSTOMER_REVIEWS_DATA } from '@/lib/data/reviewsData';
import { Navbar, NavItemId } from './ui/Navbar';
import { HeroOverlay } from './ui/HeroOverlay';
import { SectionTwoOverlay } from './ui/SectionTwoOverlay';
import { ShopNavigation } from './ui/ShopNavigation';
import { InteractiveMenuPanel } from './ui/InteractiveMenuPanel';
import { SectionFourReviewsOverlay } from './ui/SectionFourReviewsOverlay';
import { SectionFiveDroneOverlay } from './ui/SectionFiveDroneOverlay';
import { SectionSixLocationOverlay } from './ui/SectionSixLocationOverlay';
import {
  FooterExploreTarget,
  SectionSevenClosingOverlay,
} from './ui/SectionSevenClosingOverlay';
import type { ContactMode } from './ui/ContactSheet';

const ContactSheet = dynamic(
  () => import('./ui/ContactSheet').then((m) => m.ContactSheet),
  { ssr: false }
);

// Client-only dynamic import for the WebGL Three.js scene (full Next.js SSR compatibility)
const TeaStreetCanvas = dynamic(() => import('./scene/TeaStreetCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-b from-[#040914] via-[#091426] to-[#12100d]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#f4a835]/30 border-t-[#f4a835]" />
        <span className="font-[var(--font-jakarta)] text-xs tracking-[0.2em] text-[#d6ccbe]">
          PREPARING TEASTREET COURTYARD
        </span>
      </div>
    </div>
  ),
});

/**
 * Continuous proportional scroll mapping across the full TeaStreet journey:
 * - Sections 01–05 occupy [0.00 .. 0.562] (preserving exact proven q ∈ [0..0.942] pacing)
 * - Section 06 (Interactive 3D Location) occupies [0.562 .. 0.78]
 * - Section 07 (Closing Tea Table Close-Up & Premium Footer) occupies [0.78 .. 1.00]
 */
const PHASE15_END = 0.60;
const PHASE15_Q_MAX = 1.0;
const Q_TO_P = PHASE15_END / PHASE15_Q_MAX;
const SEC6_END = 0.80;
const SEC6_SPAN = SEC6_END - PHASE15_END;
const SEC7_SPAN = 1 - SEC6_END;

/** Normalized scroll fractions for programmatic jumps along the continuous 3D café timeline */
const SCROLL_STOPS = {
  hero: 0,
  courtyard: 0.122 * Q_TO_P,
  shopTea: 0.183 * Q_TO_P,
  shopTeaMenu: 0.24 * Q_TO_P,
  shopPizza: 0.299 * Q_TO_P,
  shopPizzaMenu: 0.356 * Q_TO_P,
  shopBurger: 0.415 * Q_TO_P,
  shopBurgerMenu: 0.472 * Q_TO_P,
  reviewStop1: 0.567 * Q_TO_P,
  reviewStop2: 0.64 * Q_TO_P,
  reviewStop3: 0.702 * Q_TO_P,
  reviewStop4: 0.765 * Q_TO_P,
  droneView: 0.962 * Q_TO_P,
  location: PHASE15_END + 0.88 * SEC6_SPAN,
  closingTea: SEC6_END + 0.78 * SEC7_SPAN,
  footer: 1.0,
} as const;

const SHOP_SCROLL_FRACTION: Record<ShopId, number> = {
  'tea-coffee': SCROLL_STOPS.shopTea,
  'pizza-snacks': SCROLL_STOPS.shopPizza,
  'burgers-more': SCROLL_STOPS.shopBurger,
};

const SHOP_BOARD_WAYPOINT: Record<ShopId, CameraSectionId> = {
  'tea-coffee': 'shopTeaBoard',
  'pizza-snacks': 'shopPizzaBoard',
  'burgers-more': 'shopBurgerBoard',
};

const SHOP_INDEX_TO_ID: readonly ShopId[] = [
  'tea-coffee',
  'pizza-snacks',
  'burgers-more',
];

const REVIEW_SCROLL_FRACTIONS = [
  SCROLL_STOPS.reviewStop1,
  SCROLL_STOPS.reviewStop2,
  SCROLL_STOPS.reviewStop3,
  SCROLL_STOPS.reviewStop4,
] as const;

let cachedWebglSupported: boolean | null = null;
const noopSubscribe = () => () => {};
const getServerWebglSupported = () => true;
const getClientWebglSupported = () => {
  if (cachedWebglSupported === null) {
    cachedWebglSupported = detectWebGLCapabilities().supported;
  }
  return cachedWebglSupported;
};

/**
 * Main interactive TeaStreet Café experience orchestrating one persistent WebGL 3D world:
 * - Section 01: Hero entrance outside the café with hinged black metal gates
 * - Section 02: Enter TeaStreet courtyard overview with all 3 shops visible
 * - Section 03: Scroll-based 3D Menu journey stopping at all 3 food counters
 * - Section 04: Outdoor café seating experience with 4 synchronized review camera stops,
 *   desktop review hover focus + controlled Depth of Field, and realistic seated 3D customers
 * - Section 05: Cinematic 3D Drone View — smooth takeoff, ascending orbital reveal of the
 *   complete café from above, minimal upper-left editorial overlay, bounded mouse/touch orbit
 * - Section 06 Prep: Graceful rotation facing entrance & street road outside at timeline end
 * - 100% continuous and reversible when scrolling upward.
 */
export function TeaStreetExperience() {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const heroContentRef = useRef<HTMLDivElement>(null);
  const scrollCueRef = useRef<HTMLDivElement>(null);
  const section2Ref = useRef<HTMLDivElement>(null);
  const section2ScrimRef = useRef<HTMLDivElement>(null);

  const [activeNav, setActiveNav] = useState<NavItemId>('home');
  const [heroInteractive, setHeroInteractive] = useState(true);
  const [section2Interactive, setSection2Interactive] = useState(false);
  const [activeShopId, setActiveShopId] = useState<ShopId | null>(null);
  const [lastShopId, setLastShopId] = useState<ShopId>('tea-coffee');
  const [zoomedBoardShopId, setZoomedBoardShopId] = useState<ShopId | null>(null);
  const [section4Visible, setSection4Visible] = useState(false);
  const [activeReviewIndex, setActiveReviewIndex] = useState(0);
  const [hoveredReviewIndex, setHoveredReviewIndex] = useState<number | null>(
    null
  );
  const [section5Visible, setSection5Visible] = useState(false);
  const [aerialOrbitReady, setAerialOrbitReady] = useState(false);
  const [section6Visible, setSection6Visible] = useState(false);
  const [section7ClosingVisible, setSection7ClosingVisible] = useState(false);
  const [section7FooterVisible, setSection7FooterVisible] = useState(false);
  const webglSupported = useSyncExternalStore(
    noopSubscribe,
    getClientWebglSupported,
    getServerWebglSupported
  );
  const [contactMode, setContactMode] = useState<ContactMode>(null);
  const timeOfDay = useTimeOfDay();
  const backToTopTweenRef = useRef<gsap.core.Tween | null>(null);
  const maxScrollRef = useRef(0);
  const lastUiRef = useRef({
    heroClick: true,
    sec2Click: false,
    shopId: null as ShopId | null,
    lastShopId: 'tea-coffee' as ShopId,
    sec4Vis: false,
    revIdx: 0,
    sec5Vis: false,
    aerialReady: false,
    sec6Vis: false,
    sec7Closing: false,
    sec7Footer: false,
    nav: 'home' as NavItemId,
  });

  // Restore persisted time-of-day preference once on client mount (SSR-safe hydration)
  useEffect(() => {
    environmentController.hydrateFromStorage();
  }, []);

  // Cache scroll track height on mount & passive resize so navigation clicks never force synchronous layout reflow
  useEffect(() => {
    const syncMaxScroll = () => {
      const el = scrollContainerRef.current;
      if (el) {
        maxScrollRef.current = Math.max(0, el.scrollHeight - window.innerHeight);
      }
    };
    syncMaxScroll();
    window.addEventListener('resize', syncMaxScroll, { passive: true });
    return () => window.removeEventListener('resize', syncMaxScroll);
  }, []);

  // Sync OS prefers-reduced-motion cleanly into mutable 3D scene state
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      sceneState.reducedMotion = mq.matches;
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Desktop subtle pointer parallax + Section 05 bounded horizontal aerial orbit (mouse & touch)
  useEffect(() => {
    let dragActive = false;
    let pointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    let horizontalLocked: boolean | null = null;
    let returnTimer: number | null = null;

    const clearReturnTimer = () => {
      if (returnTimer !== null) {
        window.clearTimeout(returnTimer);
        returnTimer = null;
      }
    };

    const scheduleSmoothReturn = () => {
      clearReturnTimer();
      returnTimer = window.setTimeout(() => {
        sceneState.aerialOrbitTarget = 0;
        sceneState.aerialElevationTarget = 0;
      }, 1800);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!sceneState.aerialInteractiveActive || sceneState.reducedMotion) return;
      // Do not hijack button/nav clicks
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, input, [role="dialog"]')) return;
      dragActive = true;
      pointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      horizontalLocked = e.pointerType === 'mouse' ? true : null;
      clearReturnTimer();
      if (e.pointerType === 'mouse') {
        sceneState.aerialDragging = true;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && !sceneState.reducedMotion) {
        sceneState.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
        sceneState.pointerY = -((e.clientY / window.innerHeight) * 2 - 1);
      }

      if (!dragActive || e.pointerId !== pointerId) return;
      if (!sceneState.aerialInteractiveActive) {
        dragActive = false;
        sceneState.aerialDragging = false;
        return;
      }

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;

      // On touch screens, only engage horizontal orbit if gesture is clearly horizontal
      // so native vertical scrolling stays 100% responsive and unobstructed
      if (horizontalLocked === null) {
        if (Math.hypot(dx, dy) < 8) return;
        horizontalLocked = Math.abs(dx) > Math.abs(dy) * 1.25;
        if (!horizontalLocked) {
          dragActive = false;
          sceneState.aerialDragging = false;
          return;
        }
        sceneState.aerialDragging = true;
      }

      lastX = e.clientX;
      lastY = e.clientY;

      const sensitivity = e.pointerType === 'touch' ? 0.0042 : 0.0028;
      sceneState.aerialOrbitTarget = Math.max(
        -0.4,
        Math.min(0.4, sceneState.aerialOrbitTarget - dx * sensitivity)
      );
      sceneState.aerialElevationTarget = Math.max(
        -0.9,
        Math.min(1.0, sceneState.aerialElevationTarget + dy * 0.004)
      );
    };

    const endDrag = (e: PointerEvent) => {
      if (!dragActive || (pointerId !== null && e.pointerId !== pointerId)) {
        return;
      }
      dragActive = false;
      pointerId = null;
      horizontalLocked = null;
      sceneState.aerialDragging = false;
      scheduleSmoothReturn();
    };

    const onPointerLeave = () => {
      sceneState.pointerX = 0;
      sceneState.pointerY = 0;
      if (dragActive) {
        dragActive = false;
        pointerId = null;
        horizontalLocked = null;
        sceneState.aerialDragging = false;
        scheduleSmoothReturn();
      }
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', endDrag, { passive: true });
    window.addEventListener('pointercancel', endDrag, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    return () => {
      clearReturnTimer();
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  // Unified GSAP ScrollTrigger scrub choreography across Sections 01 -> 06 (100% reversible)
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const triggerEl = scrollContainerRef.current;
    if (!triggerEl) return;

    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: triggerEl,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.16,
          onUpdate: (self) => {
            sceneState.lastScrollTime = performance.now();
            const p = self.progress;
            // Mapped progress for Sections 01–05 [0..0.942] preserving exact tested pacing
            const q = p / Q_TO_P;
            // Normalized progress for Section 06 [0..1] across p ∈ [PHASE15_END..SEC6_END]
            const s6 = clamp01((p - PHASE15_END) / SEC6_SPAN);
            // Normalized progress for Section 07 [0..1] across p ∈ [SEC6_END..1.00]
            const s7 = clamp01((p - SEC6_END) / SEC7_SPAN);

            // Yield any desktop review hover override cleanly when the user scrolls
            if (sceneState.reviewHoverWaypoint !== null) {
              sceneState.reviewHoverWaypoint = null;
              setHoveredReviewIndex(null);
            }

            // Smoothly return any manual aerial orbit offset when scrolling
            if (!sceneState.aerialDragging && sceneState.aerialOrbitTarget !== 0) {
              sceneState.aerialOrbitTarget = 0;
              sceneState.aerialElevationTarget = 0;
            }

            // 1. Entrance metal gates open inward cleanly and stay open through courtyard, aerial, location & closing return
            sceneState.gateProgress = clamp01((q - 0.004) / 0.048);

            // 2. Unified 3D camera timeline [0..20]
            let camT = 0;
            if (q <= 0.105) {
              // 0 -> 1: Hero Entrance -> Archway -> Section 02 Courtyard
              camT = clamp01((q - 0.028) / 0.077);
            } else if (q <= 0.14) {
              camT = 1;
            } else if (q <= 0.172) {
              // 1.0 -> 1.5: Courtyard -> Shop 1 (Tea & Coffee) counter
              camT = 1 + clamp01((q - 0.14) / 0.032) * 0.5;
            } else if (q <= 0.194) {
              camT = 1.5;
            } else if (q <= 0.222) {
              // 1.5 -> 2.0: Shop 1 counter -> Shop 1 Vertical Menu Board close-up
              camT = 1.5 + clamp01((q - 0.194) / 0.028) * 0.5;
            } else if (q <= 0.258) {
              camT = 2;
            } else if (q <= 0.288) {
              // 2.0 -> 2.5: Shop 1 Menu -> Shop 2 (Pizza & Snacks) counter
              camT = 2 + clamp01((q - 0.258) / 0.03) * 0.5;
            } else if (q <= 0.31) {
              camT = 2.5;
            } else if (q <= 0.338) {
              // 2.5 -> 3.0: Shop 2 counter -> Shop 2 Vertical Menu Board close-up
              camT = 2.5 + clamp01((q - 0.31) / 0.028) * 0.5;
            } else if (q <= 0.374) {
              camT = 3;
            } else if (q <= 0.404) {
              // 3.0 -> 3.5: Shop 2 Menu -> Shop 3 (Burgers & More) counter
              camT = 3 + clamp01((q - 0.374) / 0.03) * 0.5;
            } else if (q <= 0.426) {
              camT = 3.5;
            } else if (q <= 0.454) {
              // 3.5 -> 4.0: Shop 3 counter -> Shop 3 Vertical Menu Board close-up
              camT = 3.5 + clamp01((q - 0.426) / 0.028) * 0.5;
            } else if (q <= 0.49) {
              camT = 4;
            } else if (q <= 0.542) {
              // 4 -> 5: Shop 3 Menu -> Section 04 Review Stop 01 (Couple Table)
              camT = 4 + clamp01((q - 0.49) / 0.052);
            } else if (q <= 0.592) {
              camT = 5;
            } else if (q <= 0.624) {
              // 5 -> 6: Review Stop 01 -> Review Stop 02 (Boys Group)
              camT = 5 + clamp01((q - 0.592) / 0.032);
            } else if (q <= 0.656) {
              camT = 6;
            } else if (q <= 0.686) {
              // 6 -> 7: Review Stop 02 -> Review Stop 03 (Family)
              camT = 6 + clamp01((q - 0.656) / 0.03);
            } else if (q <= 0.718) {
              camT = 7;
            } else if (q <= 0.746) {
              // 7 -> 8: Review Stop 03 -> Review Stop 04 (Girls Group)
              camT = 7 + clamp01((q - 0.718) / 0.028);
            } else if (q <= 0.785) {
              camT = 8;
            } else if (q <= 0.84) {
              // 8 -> 9: Section 05 Phase 1 — Pull back from Table 04 & lift above courtyard
              camT = 8 + clamp01((q - 0.785) / 0.055);
            } else if (q <= 0.892) {
              // 9 -> 10: Section 05 Phase 2 — Ascending right-flank cinematic orbital sweep
              camT = 9 + clamp01((q - 0.84) / 0.052);
            } else if (q <= 0.935) {
              // 10 -> 11: Section 05 Phase 3 — Settle into signature 3/4 elevated aerial reveal
              camT = 10 + clamp01((q - 0.892) / 0.043);
            } else if (p <= PHASE15_END) {
              // Final elevated Section 05 aerial dwell plateau (interactive orbit + parallax enabled)
              camT = 11;
            } else if (p <= SEC6_END) {
              if (s6 <= 0.2) {
                // Section 06 (0–20%): Continue smoothly from Drone View, pulling back & rising toward main road
                camT = 11 + clamp01(s6 / 0.2);
              } else if (s6 <= 0.4) {
                // Section 06 (20–40%): Reveal surrounding Indian urban street environment in 3/4 aerial view
                camT = 12 + clamp01((s6 - 0.2) / 0.2);
              } else if (s6 <= 0.65) {
                // Section 06 (40–65%): Subtle forward glide while illuminated navigation route draws along road
                camT = 13 + clamp01((s6 - 0.4) / 0.25) * 0.35;
              } else if (s6 <= 0.8) {
                // Section 06 (65–80%): Route reaches entrance, floating 3D pin rises, focus shifts onto TeaStreet
                camT = 13.35 + clamp01((s6 - 0.65) / 0.15) * 0.65;
              } else if (s6 <= 0.94) {
                // Section 06 (80–94%): Editorial location info & action buttons reveal on left, café & pin on right
                camT = 14 + clamp01((s6 - 0.8) / 0.14);
              } else {
                // Section 06 (94–100%): Calm wide-angle dusk composition ready for Section 07
                camT = 15 + clamp01((s6 - 0.94) / 0.06);
              }
            } else if (s7 <= 0.15) {
              // Section 07 (0–15%): Hold smoothly while Section 06 location UI, golden route & 3D pin fade out
              camT = 16;
            } else if (s7 <= 0.35) {
              // Section 07 (15–35%): Lower camera from elevated street vantage toward the open entrance arch
              camT = 16 + clamp01((s7 - 0.15) / 0.2);
            } else if (s7 <= 0.55) {
              // Section 07 (35–55%): Glide smoothly through the open entrance gates into the courtyard
              camT = 17 + clamp01((s7 - 0.35) / 0.2);
            } else if (s7 <= 0.7) {
              // Section 07 (55–70%): Approach existing Table 07 & reveal the steaming black ceramic TeaStreet cup
              camT = 18 + clamp01((s7 - 0.55) / 0.15);
            } else if (s7 <= 0.85) {
              // Section 07 (70–85%): Hold intimate close-up with gentle motion as closing typography & CTA reveal
              camT = 19 + clamp01((s7 - 0.7) / 0.15) * 0.28;
            } else {
              // Section 07 (85–100%): Subtle calm lift so steaming black tea cup stays visible above the rising footer
              camT = 19.28 + clamp01((s7 - 0.85) / 0.15) * 0.72;
            }
            sceneState.cameraTimeline = camT;

            // 2b. Section 06 mutable 60fps shader & 3D pin progression — fades out cleanly during 0–15% of Section 07
            const sec7FadeOut = 1 - clamp01(s7 / 0.14);
            const sec7FogReturn = 1 - clamp01((s7 - 0.12) / 0.32);
            sceneState.section6Progress = s6 * sec7FogReturn;
            sceneState.locationRouteProgress =
              clamp01((s6 - 0.4) / 0.25) * sec7FadeOut;
            sceneState.locationPinProgress =
              clamp01((s6 - 0.65) / 0.15) * sec7FadeOut;

            // 3. Independent hinged physical shop awnings open upward on arrival
            //    and remain open while reading each shop's vertical menu board
            const awn1Open = clamp01((q - 0.145) / 0.035);
            const awn1Settle = clamp01((q - 0.26) / 0.035) * 0.72;
            sceneState.awningProgress[0] = clamp01(awn1Open - awn1Settle);

            const awn2Open = clamp01((q - 0.262) / 0.035);
            const awn2Settle = clamp01((q - 0.376) / 0.035) * 0.72;
            sceneState.awningProgress[1] = clamp01(awn2Open - awn2Settle);

            const awn3Open = clamp01((q - 0.378) / 0.035);
            const awn3Settle = clamp01((q - 0.492) / 0.035) * 0.72;
            sceneState.awningProgress[2] = clamp01(awn3Open - awn3Settle);

            // 4. Controlled Depth of Field:
            //    - Section 04 seating: focus 3.9m, range 7.8m, bokeh 1.15
            //    - Section 07 tea-table close-up: focus 0.92m on hero black cup, range 2.5m, subtle bokeh 1.25
            //    - All other sections: bokeh 0 (razor sharp)
            const isInSection4 = q >= 0.532 && q <= 0.788;
            const isSec7CloseUp = s7 >= 0.56;
            if (isInSection4) {
              sceneState.dofTargetBokeh = 1.15;
              sceneState.dofFocusDistance = 3.9;
              sceneState.dofFocusRange = 7.8;
            } else if (isSec7CloseUp) {
              const closeUpBlend = clamp01((s7 - 0.56) / 0.14);
              sceneState.dofTargetBokeh = 1.25 * closeUpBlend;
              sceneState.dofFocusDistance = 0.92;
              sceneState.dofFocusRange = 2.5;
            } else {
              sceneState.dofTargetBokeh = 0;
              sceneState.dofFocusDistance = 3.9;
              sceneState.dofFocusRange = 7.8;
            }

            // 5. Section 05 Aerial Interactive Orbit activation (strictly during Section 05 aerial dwell)
            const isAerialHold = q >= 0.922 && p <= PHASE15_END;
            sceneState.aerialInteractiveActive = isAerialHold;
            if (!isAerialHold) {
              sceneState.aerialOrbitTarget = 0;
              sceneState.aerialElevationTarget = 0;
              sceneState.aerialDragging = false;
            }

            // 6. Lightweight React state transitions strictly across discrete section thresholds
            // Guarded by mutable lastUiRef so zero React state setters fire on intermediate scroll frames
            const ui = lastUiRef.current;

            const isHeroClick = q < 0.025;
            if (ui.heroClick !== isHeroClick) {
              ui.heroClick = isHeroClick;
              setHeroInteractive(isHeroClick);
            }

            const isSec2Click = q > 0.098 && q < 0.142;
            if (ui.sec2Click !== isSec2Click) {
              ui.sec2Click = isSec2Click;
              setSection2Interactive(isSec2Click);
            }

            // Active Section 03 shop stop (covers both counter overview & vertical menu board zoom)
            let nextShop: ShopId | null = null;
            if (q >= 0.16 && q <= 0.268) {
              nextShop = 'tea-coffee';
            } else if (q >= 0.275 && q <= 0.384) {
              nextShop = 'pizza-snacks';
            } else if (q >= 0.392 && q <= 0.5) {
              nextShop = 'burgers-more';
            }
            sceneState.activeShopIndex =
              nextShop === 'tea-coffee'
                ? 0
                : nextShop === 'pizza-snacks'
                  ? 1
                  : nextShop === 'burgers-more'
                    ? 2
                    : null;
            if (ui.shopId !== nextShop) {
              ui.shopId = nextShop;
              setActiveShopId(nextShop);
            }
            if (nextShop && ui.lastShopId !== nextShop) {
              ui.lastShopId = nextShop;
              setLastShopId(nextShop);
            }

            // Section 04 Customer Reviews visibility & active stop index
            if (ui.sec4Vis !== isInSection4) {
              ui.sec4Vis = isInSection4;
              setSection4Visible(isInSection4);
            }
            if (isInSection4) {
              const nextRevIdx =
                q >= 0.735 ? 3 : q >= 0.675 ? 2 : q >= 0.612 ? 1 : 0;
              if (ui.revIdx !== nextRevIdx) {
                ui.revIdx = nextRevIdx;
                setActiveReviewIndex(nextRevIdx);
              }
            }

            // Section 05 Drone Editorial Overlay visibility (fades out cleanly as Section 06 begins)
            const isSec5Visible = q >= 0.87 && s6 < 0.06;
            if (ui.sec5Vis !== isSec5Visible) {
              ui.sec5Vis = isSec5Visible;
              setSection5Visible(isSec5Visible);
            }
            if (ui.aerialReady !== isAerialHold) {
              ui.aerialReady = isAerialHold;
              setAerialOrbitReady(isAerialHold);
            }

            // Section 06 Editorial Location Info & Action Buttons (80–100% of Sec 06, fades out 0–10% of Sec 07)
            const isSec6Visible = s6 >= 0.78 && s7 < 0.08;
            if (ui.sec6Vis !== isSec6Visible) {
              ui.sec6Vis = isSec6Visible;
              setSection6Visible(isSec6Visible);
            }

            // Section 07 Closing Typography (70–100%) & Premium Charcoal-Black Footer (85–100%)
            const isSec7Closing = s7 >= 0.69;
            const isSec7Footer = s7 >= 0.85;
            if (ui.sec7Closing !== isSec7Closing) {
              ui.sec7Closing = isSec7Closing;
              setSection7ClosingVisible(isSec7Closing);
            }
            if (ui.sec7Footer !== isSec7Footer) {
              ui.sec7Footer = isSec7Footer;
              setSection7FooterVisible(isSec7Footer);
            }

            const nextNav: NavItemId =
              s6 >= 0.12
                ? 'location'
                : q >= 0.518
                  ? 'gallery'
                  : q >= 0.16
                    ? 'menu'
                    : 'home';
            if (ui.nav !== nextNav) {
              ui.nav = nextNav;
              setActiveNav(nextNav);
            }
          },
        },
      });

      // Section 01 Hero fades out smoothly as user begins scrolling
      if (heroContentRef.current) {
        tl.to(
          heroContentRef.current,
          {
            opacity: 0,
            y: -26,
            scale: 0.96,
            duration: 0.028 * Q_TO_P,
            ease: 'power2.out',
          },
          0
        );
      }

      // Bottom Scroll to Explore cue fades out right at scroll start
      if (scrollCueRef.current) {
        tl.to(
          scrollCueRef.current,
          {
            opacity: 0,
            y: 12,
            duration: 0.02 * Q_TO_P,
            ease: 'power2.out',
          },
          0
        );
      }

      // Section 02 Courtyard overlay fades in, dwells, and fades out before Stop 01
      if (section2ScrimRef.current) {
        tl.to(
          section2ScrimRef.current,
          { opacity: 1, duration: 0.02 * Q_TO_P, ease: 'power2.out' },
          0.094 * Q_TO_P
        ).to(
          section2ScrimRef.current,
          { opacity: 0, duration: 0.018 * Q_TO_P, ease: 'power2.in' },
          0.132 * Q_TO_P
        );
      }
      if (section2Ref.current) {
        tl.fromTo(
          section2Ref.current,
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0, duration: 0.02 * Q_TO_P, ease: 'power2.out' },
          0.096 * Q_TO_P
        ).to(
          section2Ref.current,
          { opacity: 0, y: -16, duration: 0.018 * Q_TO_P, ease: 'power2.in' },
          0.132 * Q_TO_P
        );
      }

      // Anchor timeline total duration at 1.0 for exact proportional scrubbing
      tl.to({}, { duration: 1 }, 0);
    }, scrollContainerRef);

    return () => {
      ctx.revert();
    };
  }, []);

  /** Cancels any active programmatic cinematic scroll tween */
  const cancelBackToTopTween = useCallback(() => {
    if (backToTopTweenRef.current) {
      backToTopTweenRef.current.kill();
      backToTopTweenRef.current = null;
    }
  }, []);

  // Cancel cinematic Back-to-Top smoothly if the user manually wheel/touch-scrolls mid-flight
  useEffect(() => {
    window.addEventListener('wheel', cancelBackToTopTween, { passive: true });
    window.addEventListener('touchstart', cancelBackToTopTween, { passive: true });
    return () => {
      cancelBackToTopTween();
      window.removeEventListener('wheel', cancelBackToTopTween);
      window.removeEventListener('touchstart', cancelBackToTopTween);
    };
  }, [cancelBackToTopTween]);

  /** Smoothly scrolls page to a normalized scroll fraction [0..1] via interruptible GSAP tween */
  const scrollToFraction = useCallback(
    (fraction: number) => {
      cancelBackToTopTween();
      sceneState.activeWaypointOverride = null;
      sceneState.zoomedBoardShopIndex = null;
      sceneState.reviewHoverWaypoint = null;
      sceneState.aerialOrbitTarget = 0;
      sceneState.aerialElevationTarget = 0;
      setZoomedBoardShopId(null);
      setHoveredReviewIndex(null);
      const maxScroll =
        maxScrollRef.current > 0
          ? maxScrollRef.current
          : Math.max(0, (scrollContainerRef.current?.scrollHeight ?? 0) - window.innerHeight);
      const targetY = Math.max(0, Math.min(maxScroll, maxScroll * fraction));

      if (sceneState.reducedMotion) {
        window.scrollTo({ top: targetY, behavior: 'auto' });
        return;
      }

      const startY = window.scrollY;
      const distFrac = maxScroll > 0 ? Math.abs(targetY - startY) / maxScroll : 0;
      const duration = Math.max(0.55, Math.min(1.55, 0.5 + distFrac * 1.4));
      const scrollProxy = { y: startY };
      backToTopTweenRef.current = gsap.to(scrollProxy, {
        y: targetY,
        duration,
        ease: 'power2.inOut',
        onUpdate: () => {
          window.scrollTo(0, scrollProxy.y);
        },
        onComplete: () => {
          window.scrollTo(0, targetY);
          backToTopTweenRef.current = null;
        },
      });
    },
    [cancelBackToTopTween]
  );

  /**
   * Cinematic Back-to-the-Beginning return:
   * Drives window.scrollY smoothly back to 0 via GSAP so ScrollTrigger naturally guides the
   * 3D camera back to the Hero Entrance, closes the gates to resting posture, and resets all
   * section overlays without reloading the page.
   */
  const handleBackToBeginning = useCallback(() => {
    cancelBackToTopTween();
    sceneState.activeWaypointOverride = null;
    sceneState.zoomedBoardShopIndex = null;
    sceneState.reviewHoverWaypoint = null;
    sceneState.aerialOrbitTarget = 0;
    sceneState.aerialElevationTarget = 0;
    setZoomedBoardShopId(null);
    setHoveredReviewIndex(null);

    if (sceneState.reducedMotion) {
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    const isMobileViewport = window.innerWidth < 768;
    const scrollProxy = { y: window.scrollY };
    backToTopTweenRef.current = gsap.to(scrollProxy, {
      y: 0,
      duration: isMobileViewport ? 1.05 : 1.75,
      ease: 'power2.inOut',
      onUpdate: () => {
        window.scrollTo(0, scrollProxy.y);
      },
      onComplete: () => {
        window.scrollTo(0, 0);
        backToTopTweenRef.current = null;
      },
    });
  }, [cancelBackToTopTween]);

  const handleOpenShopBoard = useCallback(
    (shopId: ShopId) => {
      cancelBackToTopTween();
      const shop = getShopById(shopId);
      sceneState.reviewHoverWaypoint = null;
      sceneState.activeWaypointOverride = SHOP_BOARD_WAYPOINT[shopId];
      sceneState.zoomedBoardShopIndex = shop.stopIndex;
      setLastShopId(shopId);
      setZoomedBoardShopId(shopId);
    },
    [cancelBackToTopTween]
  );

  const handleSwitchBoardShop = useCallback((shopId: ShopId) => {
    const shop = getShopById(shopId);
    sceneState.activeWaypointOverride = SHOP_BOARD_WAYPOINT[shopId];
    sceneState.zoomedBoardShopIndex = shop.stopIndex;
    setLastShopId(shopId);
    setZoomedBoardShopId(shopId);

    // Keep underlying scroll synced to the selected shop so exiting lands right in front of it
    const maxScroll =
      maxScrollRef.current > 0
        ? maxScrollRef.current
        : Math.max(
            0,
            (scrollContainerRef.current?.scrollHeight ?? 0) - window.innerHeight
          );
    const targetY = Math.max(
      0,
      Math.min(maxScroll, maxScroll * SHOP_SCROLL_FRACTION[shopId])
    );
    window.scrollTo({ top: targetY, behavior: 'auto' });
  }, []);

  const handleCloseShopBoard = useCallback(() => {
    sceneState.activeWaypointOverride = null;
    sceneState.zoomedBoardShopIndex = null;
    setZoomedBoardShopId(null);
  }, []);

  // Wire direct 3D physical menu board click/tap inside InteriorShops without triggering canvas re-renders
  useEffect(() => {
    sceneState.onSelectShopBoard = (shopIndex: 0 | 1 | 2) => {
      const targetId = SHOP_INDEX_TO_ID[shopIndex];
      if (targetId) {
        handleOpenShopBoard(targetId);
      }
    };
    return () => {
      sceneState.onSelectShopBoard = null;
    };
  }, [handleOpenShopBoard]);

  const handleSelectShop = useCallback(
    (shopId: ShopId) => {
      scrollToFraction(SHOP_SCROLL_FRACTION[shopId]);
    },
    [scrollToFraction]
  );

  const handleStepPreviousShop = useCallback(() => {
    const current = activeShopId ?? lastShopId;
    if (current === 'tea-coffee') {
      scrollToFraction(SCROLL_STOPS.courtyard);
    } else if (current === 'pizza-snacks') {
      scrollToFraction(SCROLL_STOPS.shopTea);
    } else {
      scrollToFraction(SCROLL_STOPS.shopPizza);
    }
  }, [activeShopId, lastShopId, scrollToFraction]);

  const handleStepNextShop = useCallback(() => {
    const current = activeShopId ?? lastShopId;
    if (current === 'tea-coffee') {
      scrollToFraction(SCROLL_STOPS.shopPizza);
    } else if (current === 'pizza-snacks') {
      scrollToFraction(SCROLL_STOPS.shopBurger);
    }
  }, [activeShopId, lastShopId, scrollToFraction]);

  /** Desktop review hover: smoothly moves camera to hovered table & gently deepens DoF */
  const handleHoverReview = useCallback((index: number | null) => {
    setHoveredReviewIndex(index);
    if (index === null) {
      sceneState.reviewHoverWaypoint = null;
      sceneState.dofTargetBokeh = 1.15;
    } else {
      const targetReview = CUSTOMER_REVIEWS_DATA[index];
      if (targetReview) {
        sceneState.reviewHoverWaypoint = targetReview.cameraWaypoint;
        sceneState.dofTargetBokeh = 1.95;
      }
    }
  }, []);

  /** Click/tap review: activates waypoint and syncs main page scroll cleanly */
  const handleSelectReview = useCallback(
    (index: number) => {
      const frac = REVIEW_SCROLL_FRACTIONS[index];
      if (typeof frac === 'number') {
        scrollToFraction(frac);
      }
    },
    [scrollToFraction]
  );

  const handleStepPreviousReview = useCallback(() => {
    if (activeReviewIndex <= 0) {
      scrollToFraction(SCROLL_STOPS.shopBurgerMenu);
    } else {
      handleSelectReview(activeReviewIndex - 1);
    }
  }, [activeReviewIndex, handleSelectReview, scrollToFraction]);

  const handleStepNextReview = useCallback(() => {
    if (activeReviewIndex < CUSTOMER_REVIEWS_DATA.length - 1) {
      handleSelectReview(activeReviewIndex + 1);
    } else {
      scrollToFraction(SCROLL_STOPS.droneView);
    }
  }, [activeReviewIndex, handleSelectReview, scrollToFraction]);

  const handleNavigate = useCallback(
    (id: NavItemId) => {
      if (id === 'home') handleBackToBeginning();
      else if (id === 'menu') scrollToFraction(SCROLL_STOPS.shopTea);
      else if (id === 'gallery') scrollToFraction(SCROLL_STOPS.reviewStop1);
      else if (id === 'location') scrollToFraction(SCROLL_STOPS.location);
    },
    [handleBackToBeginning, scrollToFraction]
  );

  const handleFooterExplore = useCallback(
    (target: FooterExploreTarget) => {
      if (target === 'home') handleBackToBeginning();
      else if (target === 'menu') scrollToFraction(SCROLL_STOPS.shopTea);
      else if (target === 'gallery') scrollToFraction(SCROLL_STOPS.droneView);
      else if (target === 'experience') scrollToFraction(SCROLL_STOPS.reviewStop1);
      else if (target === 'location') scrollToFraction(SCROLL_STOPS.location);
    },
    [handleBackToBeginning, scrollToFraction]
  );

  const handleOpenContact = useCallback((mode: ContactMode) => {
    setContactMode(mode);
  }, []);

  const handleCallClick = useCallback(() => {
    setContactMode('call');
  }, []);

  const handleCloseContact = useCallback(() => {
    setContactMode(null);
  }, []);

  const handleExploreMenu = useCallback(() => {
    scrollToFraction(SCROLL_STOPS.shopTea);
  }, [scrollToFraction]);

  const handleEnterCourtyard = useCallback(() => {
    scrollToFraction(SCROLL_STOPS.courtyard);
  }, [scrollToFraction]);

  const displayedShop =
    getShopById(activeShopId ?? lastShopId) ?? SHOPS_MENU_DATA[0];
  const isMenuOpen = activeShopId !== null;

  return (
    <main className="relative bg-[#060b16]">
      {/* Continuous scroll track driving Sections 01 -> 02 -> 03 -> 04 -> 05 Aerial -> 06 Location -> 07 Closing Tea & Footer */}
      <div
        ref={scrollContainerRef}
        className={`relative h-[2600vh] w-full ${
          aerialOrbitReady ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
        aria-label="Scroll to walk through TeaStreet Café, explore all three counters, experience the courtyard seating, ascend into the aerial drone view, follow the 3D street route, and return inside for a final steaming cup of tea"
      />

      {/* Persistent Single Edge-to-Edge 3D WebGL Viewport */}
      <div className="fixed inset-0 z-10 h-screen w-screen overflow-hidden">
        <TeaStreetCanvas />
      </div>

      {/* Persistent Top Navigation Bar */}
      <Navbar
        activeNav={activeNav}
        onNavigate={handleNavigate}
        onOpenContact={handleOpenContact}
        timeOfDay={timeOfDay}
      />

      {/* Section 01 Hero Overlay (WELCOME TO TeaStreet) */}
      <HeroOverlay
        heroContentRef={heroContentRef}
        scrollCueRef={scrollCueRef}
        heroInteractive={heroInteractive}
        onExploreMenu={handleExploreMenu}
        timeOfDay={timeOfDay}
      />

      {/* Section 02 Lower-Right Courtyard Overlay (STEP INSIDE / Experience TeaStreet) */}
      <SectionTwoOverlay
        containerRef={section2Ref}
        scrimRef={section2ScrimRef}
        isInteractive={section2Interactive}
        onExploreMenu={handleExploreMenu}
      />

      {/* Section 03 Left-Side Compact Shop Counter Navigation Rail (hidden while zoomed inside a board) */}
      <ShopNavigation
        visible={isMenuOpen && zoomedBoardShopId === null}
        activeShopId={displayedShop.id}
        onSelectShop={handleSelectShop}
        onStepPrevious={handleStepPreviousShop}
        onStepNext={handleStepNextShop}
      />

      {/* Section 03 Non-Blocking Bottom Shop Dock & Interactive Zoomed-In 3D Menu Board with Photos */}
      <InteractiveMenuPanel
        visible={isMenuOpen}
        activeShop={displayedShop}
        zoomedShopId={zoomedBoardShopId}
        onStepPreviousShop={handleStepPreviousShop}
        onStepNextShop={handleStepNextShop}
        onOpenBoard={handleOpenShopBoard}
        onSwitchBoardShop={handleSwitchBoardShop}
        onCloseBoard={handleCloseShopBoard}
      />

      {/* Section 04 Outdoor Seating Ambiance & Interactive Customer Reviews */}
      <SectionFourReviewsOverlay
        visible={section4Visible}
        reviews={CUSTOMER_REVIEWS_DATA}
        activeIndex={activeReviewIndex}
        hoveredIndex={hoveredReviewIndex}
        onHoverReview={handleHoverReview}
        onSelectReview={handleSelectReview}
        onStepPrevious={handleStepPreviousReview}
        onStepNext={handleStepNextReview}
      />

      {/* Section 05 Minimal Upper-Left Editorial Overlay (A VIEW FROM ABOVE) */}
      <SectionFiveDroneOverlay
        visible={section5Visible}
        interactiveOrbitReady={aerialOrbitReady}
        timeOfDay={timeOfDay}
      />

      {/* Section 06 Minimal Left-Side Editorial Location Overlay (FIND YOUR WAY TO US) */}
      <SectionSixLocationOverlay
        visible={section6Visible}
        onCallClick={handleCallClick}
        timeOfDay={timeOfDay}
      />

      {/* Section 07 Cinematic Closing Typography & Premium 4-Column Charcoal-Black Footer */}
      <SectionSevenClosingOverlay
        closingVisible={section7ClosingVisible}
        footerVisible={section7FooterVisible || !webglSupported}
        onExplore={handleFooterExplore}
        onCallClick={handleCallClick}
        onBackToTop={handleBackToBeginning}
        timeOfDay={timeOfDay}
      />

      {/* Lazy-Loaded Interactive Contact / Call / WhatsApp Sheet */}
      {contactMode !== null && (
        <ContactSheet
          mode={contactMode}
          onClose={handleCloseContact}
          onEnterCourtyard={handleEnterCourtyard}
        />
      )}
    </main>
  );
}
