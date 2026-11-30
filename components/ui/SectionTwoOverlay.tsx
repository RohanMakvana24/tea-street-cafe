'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';

interface SectionTwoOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  scrimRef: React.RefObject<HTMLDivElement | null>;
  isInteractive: boolean;
  onExploreMenu: () => void;
}

/**
 * Section 02 ("Enter TeaStreet") lower-right content overlay.
 * Appears smoothly after the 3D camera has passed through the open gates
 * into the café courtyard, and fades gracefully out as the visitor continues
 * scrolling forward toward Shop 01 (Tea & Coffee) in Section 03.
 */
export function SectionTwoOverlay({
  containerRef,
  scrimRef,
  isInteractive,
  onExploreMenu,
}: SectionTwoOverlayProps) {
  return (
    <>
      {/* Subtle localized dark gradient scrim strictly in the lower-right corner for legibility */}
      <div
        ref={scrimRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none fixed inset-0 z-15 bg-[radial-gradient(ellipse_55%_48%_at_86%_84%,rgba(4,8,16,0.82)_0%,rgba(4,8,16,0.46)_48%,transparent_80%)]"
      />

      {/* Lower-Right Section 02 Editorial Content */}
      <div
        ref={containerRef}
        style={{ opacity: 0, transform: 'translate3d(0, 28px, 0)' }}
        className={`fixed bottom-8 right-6 z-20 max-w-[390px] sm:bottom-12 sm:right-10 md:bottom-14 md:right-14 lg:max-w-[440px] will-change-transform ${
          isInteractive ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Small golden uppercase label flanked by hairline rules */}
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="h-[1px] w-7 bg-[#f4a835]/75 sm:w-9"
          />
          <span className="font-[var(--font-outfit)] text-[11px] font-semibold tracking-[0.28em] text-[#f4a835] sm:text-xs">
            STEP INSIDE
          </span>
          <span
            aria-hidden="true"
            className="h-[1px] w-7 bg-[#f4a835]/75 sm:w-9"
          />
        </div>

        {/* Main Section 02 Heading */}
        <h2 className="mt-2.5 font-[var(--font-outfit)] text-3xl font-bold tracking-[-0.015em] text-[#ffffff] [text-wrap:balance] drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
          Experience TeaStreet
        </h2>

        {/* Concise warm description */}
        <p className="mt-3 font-[var(--font-jakarta)] text-sm leading-relaxed text-[#ece4d8] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] sm:text-[15px]">
          A perfect blend of great food, warm ambiance, and open-air vibes.
        </p>

        {/* Transparent Golden-Outlined CTA Button leading smoothly into Section 03 Shop 01 */}
        <div className="mt-5 sm:mt-6">
          <button
            type="button"
            onClick={onExploreMenu}
            className="group inline-flex items-center gap-2.5 rounded-full border border-[#f4a835]/85 bg-[#080d17]/72 px-6 py-2.5 font-[var(--font-jakarta)] text-xs font-medium tracking-[0.02em] text-[#fff6e6] shadow-[0_8px_28px_rgba(0,0,0,0.48)] transition-all duration-200 hover:border-[#ffc15c] hover:bg-[#131b2b]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a835] sm:px-7 sm:py-3 sm:text-sm"
          >
            <span>Explore Our Menu</span>
            <ArrowRight
              className="h-4 w-4 text-[#f4a835] transition-transform duration-200 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </>
  );
}
