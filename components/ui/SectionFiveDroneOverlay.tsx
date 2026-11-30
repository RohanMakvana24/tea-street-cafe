'use client';

import React from 'react';
import { MoveHorizontal } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { TimeOfDayMode } from '@/lib/three/environmentSystem';

interface SectionFiveDroneOverlayProps {
  visible: boolean;
  interactiveOrbitReady: boolean;
  timeOfDay?: TimeOfDayMode;
}

/**
 * Section 05 ("A View From Above") minimal upper-left editorial overlay.
 * - Clean white typography with restrained golden-orange accent line
 * - Zero cards, zero borders, zero glowing buttons — keeps the full real-time
 *   3D aerial café view completely unobstructed.
 */
export function SectionFiveDroneOverlay({
  visible,
  interactiveOrbitReady,
  timeOfDay = 'night',
}: SectionFiveDroneOverlayProps) {
  const scrimClass =
    timeOfDay === 'day'
      ? 'bg-[radial-gradient(ellipse_50%_44%_at_16%_24%,rgba(5,9,16,0.82)_0%,rgba(5,9,16,0.36)_52%,transparent_80%)]'
      : 'bg-[radial-gradient(ellipse_46%_40%_at_15%_22%,rgba(5,9,16,0.68)_0%,transparent_76%)]';

  return (
    <AnimatePresence>
      {visible && (
        <>
          {/* Whisper-soft localized upper-left radial scrim strictly behind typography */}
          <motion.div
            key="section5-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            aria-hidden="true"
            className={`pointer-events-none fixed inset-0 z-15 transition-all duration-700 ${scrimClass}`}
          />

          {/* Minimal Upper-Left Editorial Heading & Description */}
          <motion.section
            key="section5-editorial"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            aria-label="Aerial View of TeaStreet Café"
            className="pointer-events-none fixed left-6 top-24 z-20 max-w-[340px] sm:left-10 sm:top-28 md:max-w-[430px] lg:left-14"
          >
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="h-[1px] w-7 bg-[#e89c31]/80"
              />
              <span className="font-[var(--font-outfit)] text-[11px] font-medium uppercase tracking-[0.26em] text-[#e89c31]">
                A VIEW FROM ABOVE
              </span>
              <span
                aria-hidden="true"
                className="h-[1px] w-7 bg-[#e89c31]/80"
              />
            </div>

            <h2 className="mt-3 font-[var(--font-outfit)] text-3xl font-semibold leading-[1.09] tracking-[-0.02em] text-[#f9f6f0] drop-shadow-[0_4px_22px_rgba(0,0,0,0.68)] sm:text-4xl lg:text-[46px]">
              A Little Escape.
              <span className="block">
                A Lot of{' '}
                <span className="relative inline-block">
                  Happiness.
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 left-0 right-0.5 h-[2px] rounded-full bg-[#e89c31]/85"
                  />
                </span>
              </span>
            </h2>

            <p className="mt-4 max-w-[360px] font-[var(--font-jakarta)] text-xs leading-relaxed text-[#ded6ca] drop-shadow-[0_2px_14px_rgba(0,0,0,0.78)] sm:text-sm">
              Good food, warm lights, and unforgettable moments under the open
              sky.
            </p>

            {/* Restrained single-line hint once the drone reaches the interactive aerial hold */}
            <div
              className={`mt-5 flex items-center gap-2 font-[var(--font-jakarta)] text-[11px] tracking-[0.06em] text-[#b9b0a2]/90 transition-opacity duration-500 ${
                interactiveOrbitReady ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <MoveHorizontal
                className="h-3.5 w-3.5 text-[#e89c31]/85"
                aria-hidden="true"
              />
              <span>Drag gently to orbit aerial view</span>
            </div>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
}
