'use client';

import React from 'react';
import { Navigation, Phone, Instagram, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TEASTREET_LOCATION } from '@/lib/data/locationData';
import type { TimeOfDayMode } from '@/lib/three/environmentSystem';

interface SectionSixLocationOverlayProps {
  visible: boolean;
  onCallClick: () => void;
  timeOfDay?: TimeOfDayMode;
}

/**
 * Section 06 ("Find Your Way To Us") minimal left-side editorial location overlay.
 * - Clean lightweight editorial typography on the left (desktop) and lower panel (mobile portrait)
 * - Zero heavy cards, zero glassmorphism boxes, zero distracting borders
 * - Keeps the real-time 3D TeaStreet Café, golden navigation route, and clickable 3D pin
 *   clearly visible and interactive on the right / upper viewport.
 */
export function SectionSixLocationOverlay({
  visible,
  onCallClick,
  timeOfDay = 'night',
}: SectionSixLocationOverlayProps) {
  const scrimClass =
    timeOfDay === 'day'
      ? 'bg-[linear-gradient(to_top,rgba(5,9,17,0.94)_0%,rgba(5,9,17,0.8)_42%,rgba(5,9,17,0.28)_64%,transparent_80%)] md:bg-[radial-gradient(ellipse_55%_76%_at_16%_52%,rgba(5,9,17,0.9)_0%,rgba(5,9,17,0.58)_50%,transparent_80%)]'
      : 'bg-[linear-gradient(to_top,rgba(5,9,17,0.92)_0%,rgba(5,9,17,0.72)_38%,rgba(5,9,17,0.16)_60%,transparent_78%)] md:bg-[radial-gradient(ellipse_52%_72%_at_16%_52%,rgba(5,9,17,0.84)_0%,rgba(5,9,17,0.46)_48%,transparent_78%)]';

  return (
    <AnimatePresence>
      {visible && (
        <>
          {/* Whisper-soft localized contrast scrim strictly behind text (left on desktop, bottom on mobile) */}
          <motion.div
            key="section6-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48 }}
            aria-hidden="true"
            className={`pointer-events-none fixed inset-0 z-15 transition-all duration-700 ${scrimClass}`}
          />

          {/* Minimal Editorial Location Information & Action Buttons */}
          <motion.section
            key="section6-editorial"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            aria-label="TeaStreet Café Location and Directions"
            className="pointer-events-none fixed inset-x-5 bottom-6 z-20 max-w-[440px] md:inset-x-auto md:bottom-auto md:left-10 md:top-1/2 md:-translate-y-1/2 md:max-w-[410px] lg:left-14 lg:max-w-[440px]"
          >
            {/* Eyebrow with restrained golden hairline */}
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="h-[1px] w-7 bg-[#e89c31]/80"
              />
              <span className="font-[var(--font-outfit)] text-[11px] font-medium tracking-[0.26em] text-[#e89c31]">
                FIND YOUR WAY TO US
              </span>
            </div>

            {/* Editorial Headline */}
            <h2 className="mt-3 text-balance font-[var(--font-outfit)] text-[28px] font-semibold leading-[1.09] tracking-[-0.02em] text-[#faf6ee] drop-shadow-[0_4px_24px_rgba(0,0,0,0.72)] sm:text-4xl lg:text-[44px]">
              Good Vibes Are Just Around the{' '}
              <span className="relative inline-block">
                Corner.
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1.5 left-0 right-0.5 h-[2px] rounded-full bg-[#e89c31]/85"
                />
              </span>
            </h2>

            {/* Warm Description */}
            <p className="mt-3.5 max-w-[380px] font-[var(--font-jakarta)] text-xs leading-relaxed text-[#ded6c9] drop-shadow-[0_2px_14px_rgba(0,0,0,0.78)] sm:mt-4 sm:text-sm">
              Your favourite tea, delicious food, and unforgettable moments are
              waiting for you at TeaStreet.
            </p>

            {/* Unboxed Location Block */}
            <div className="mt-5 flex items-start gap-2.5 border-t border-white/12 pt-4">
              <MapPin
                className="mt-0.5 h-4 w-4 shrink-0 text-[#f4a835]"
                aria-hidden="true"
              />
              <div>
                <p className="font-[var(--font-outfit)] text-sm font-medium tracking-[0.01em] text-[#fff7ea]">
                  {TEASTREET_LOCATION.name}
                </p>
                <p className="mt-0.5 font-[var(--font-jakarta)] text-xs text-[#cfc6b8]">
                  {TEASTREET_LOCATION.shortAddress}
                </p>
              </div>
            </div>

            {/* Action Buttons — staggered reveal, pointer-events-auto strictly on controls */}
            <div className="pointer-events-auto mt-5 flex flex-wrap items-center gap-2.5 sm:mt-6 sm:gap-3">
              <motion.a
                href={TEASTREET_LOCATION.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.36, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#f4a835] px-5 font-[var(--font-jakarta)] text-xs font-semibold tracking-[0.01em] text-[#14100a] whitespace-nowrap shrink-0 shadow-[0_6px_22px_rgba(244,168,53,0.28)] transition-colors duration-200 hover:bg-[#ffba4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff2d6] sm:text-[13px]"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Get Directions</span>
              </motion.a>

              <motion.button
                type="button"
                onClick={onCallClick}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.36, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/22 bg-[#080d18]/78 px-4 font-[var(--font-jakarta)] text-xs font-medium text-[#f5efe4] whitespace-nowrap shrink-0 transition-colors duration-200 hover:border-[#f4a835]/75 hover:text-[#ffcf78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a835] sm:text-[13px]"
              >
                <Phone className="h-3.5 w-3.5 text-[#f4a835]" aria-hidden="true" />
                <span>Call Us</span>
              </motion.button>

              <motion.a
                href={TEASTREET_LOCATION.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.36, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/22 bg-[#080d18]/78 px-4 font-[var(--font-jakarta)] text-xs font-medium text-[#f5efe4] whitespace-nowrap shrink-0 transition-colors duration-200 hover:border-[#f4a835]/75 hover:text-[#ffcf78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a835] sm:text-[13px]"
              >
                <Instagram
                  className="h-3.5 w-3.5 text-[#f4a835]"
                  aria-hidden="true"
                />
                <span>Follow on Instagram</span>
              </motion.a>
            </div>

            {/* Subtle visual guidance cue for interactive 3D pin */}
            <p className="mt-4 font-[var(--font-jakarta)] text-[11px] tracking-[0.02em] text-[#a79f92]">
              Select the floating TeaStreet pin in 3D or tap Get Directions for
              live navigation.
            </p>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}
