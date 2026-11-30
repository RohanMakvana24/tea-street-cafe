'use client';

import React from 'react';
import Image from 'next/image';
import { ArrowRight, ArrowDown, ChevronDown } from 'lucide-react';
import { motion } from 'motion/react';
import type { TimeOfDayMode } from '@/lib/three/environmentSystem';

interface HeroOverlayProps {
  heroContentRef: React.RefObject<HTMLDivElement | null>;
  scrollCueRef: React.RefObject<HTMLDivElement | null>;
  heroInteractive: boolean;
  onExploreMenu: () => void;
  timeOfDay?: TimeOfDayMode;
}

/**
 * Full-screen layered HTML hero interface framed neatly inside the upper
 * 3D trapezoidal entrance arch so it never obscures the gates, shops, or signboard.
 */
export function HeroOverlay({
  heroContentRef,
  scrollCueRef,
  heroInteractive,
  onExploreMenu,
  timeOfDay = 'night',
}: HeroOverlayProps) {
  const haloOpacity =
    timeOfDay === 'day'
      ? 'opacity-100'
      : timeOfDay === 'sunset'
        ? 'opacity-80'
        : 'opacity-0';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-4 pb-6 pt-20 sm:pb-8 sm:pt-24">
      {/* Upper-Center Hero Lockup positioned cleanly inside the glowing trapezoidal arch */}
      <div
        ref={heroContentRef}
        className="relative mt-4 flex flex-col items-center text-center sm:mt-7 md:mt-8 will-change-transform"
      >
        {/* Whisper-soft localized radial backdrop behind floating typography strictly in Day/Sunset for sky legibility */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-x-16 -inset-y-8 -z-10 rounded-full bg-[radial-gradient(ellipse_62%_56%_at_50%_46%,rgba(5,10,20,0.56)_0%,rgba(5,10,20,0.22)_54%,transparent_80%)] transition-opacity duration-700 ${haloOpacity}`}
        />

        {/* WELCOME TO kicker with subtle golden hairlines */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-center gap-3.5 sm:gap-5"
        >
          <span
            aria-hidden="true"
            className="h-[1px] w-7 bg-gradient-to-r from-transparent to-[#f4a835]/80 sm:w-10"
          />
          <span className="font-[var(--font-outfit)] text-[11px] font-medium tracking-[0.34em] text-[#f4ede0] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] sm:text-xs">
            WELCOME TO
          </span>
          <span
            aria-hidden="true"
            className="h-[1px] w-7 bg-gradient-to-l from-transparent to-[#f4a835]/80 sm:w-10"
          />
        </motion.div>

        {/* Main Brand Display Heading using official transparent TeaStreet mark */}
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.78, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="mt-1 sm:mt-1.5"
        >
          <h1 className="sr-only">TeaStreet — Café, Snacks &amp; Bites</h1>
          <Image
            src="/assets/aistudio/image_dd8ffeb5.png"
            alt="TeaStreet"
            width={420}
            height={140}
            priority
            referrerPolicy="no-referrer"
            className="h-[62px] w-auto select-none object-contain drop-shadow-[0_6px_26px_rgba(248,172,56,0.34)] sm:h-[86px] md:h-[96px]"
          />
        </motion.div>

        {/* Subtitle: Clean unboxed metadata with typographic bullets */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="mt-1.5 font-[var(--font-jakarta)] text-[11px] font-medium tracking-[0.3em] text-[#ece3d5] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] sm:mt-2 sm:text-xs"
        >
          CAFÉ <span className="mx-1.5 text-[#edab47]" aria-hidden="true">•</span>
          SNACKS <span className="mx-1.5 text-[#edab47]" aria-hidden="true">•</span>
          BITES
        </motion.p>

        {/* Primary CTA Button */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.72, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className={`mt-5 sm:mt-6 ${
            heroInteractive ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <button
            type="button"
            onClick={onExploreMenu}
            className="group inline-flex items-center gap-2.5 rounded-full border border-[#f4a835]/80 bg-[#090e18]/82 px-6 py-2.5 font-[var(--font-jakarta)] text-xs font-medium tracking-[0.03em] text-[#fff6e6] shadow-[0_8px_28px_rgba(0,0,0,0.45)] transition-all duration-200 hover:border-[#ffbf59] hover:bg-[#131a28]/92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a835] sm:px-7 sm:py-3 sm:text-sm"
          >
            <span>Explore Our Menu</span>
            <ArrowRight
              className="h-4 w-4 text-[#f4a835] transition-transform duration-200 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </button>
        </motion.div>
      </div>

      {/* Bottom-Center Scroll Prompt (fades out smoothly on scroll) */}
      <div
        ref={scrollCueRef}
        className="flex flex-col items-center gap-1.5 text-center will-change-transform"
      >
        <span className="font-[var(--font-jakarta)] text-[11px] font-medium tracking-[0.22em] text-[#f2e8d9] drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:text-xs">
          Scroll to Explore
        </span>
        <div className="flex h-7 w-4 items-center justify-center rounded-full border border-[#f5e7cf]/65 bg-[#070b14]/55">
          <ArrowDown
            className="h-2.5 w-2.5 text-[#f4a835]"
            aria-hidden="true"
          />
        </div>
        <ChevronDown
          className="-mt-1 h-3.5 w-3.5 text-[#f5e7cf]/60"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
