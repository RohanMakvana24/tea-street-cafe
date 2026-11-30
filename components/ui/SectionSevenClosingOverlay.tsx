'use client';

import React from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUp,
  Coffee,
  Instagram,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
} from 'lucide-react';
import {
  TEASTREET_LOCATION,
  openExternalUrl,
} from '@/lib/data/locationData';
import type { TimeOfDayMode } from '@/lib/three/environmentSystem';

export type FooterExploreTarget =
  | 'home'
  | 'menu'
  | 'gallery'
  | 'experience'
  | 'location';

interface SectionSevenClosingOverlayProps {
  /** True during 70–100% of Section 07 (tea-table close-up closing message) */
  closingVisible: boolean;
  /** True during 85–100% of Section 07 (seamless charcoal-black 4-column footer reveal) */
  footerVisible: boolean;
  /** Navigate smoothly along the continuous 3D scroll timeline */
  onExplore: (target: FooterExploreTarget) => void;
  /** Opens verified Call Us contact sheet */
  onCallClick: () => void;
  /** Smooth cinematic GSAP return to the Hero Entrance at top of page */
  onBackToTop: () => void;
  /** Active time-of-day mode for subtle localized text legibility adaptation */
  timeOfDay?: TimeOfDayMode;
}

const EXPLORE_LINKS: Array<{ id: FooterExploreTarget; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'menu', label: 'Explore Menu' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'experience', label: 'Café Experience' },
  { id: 'location', label: 'Find Us' },
];

/**
 * Section 07 — Cinematic Closing Experience & Premium 4-Column Footer:
 * - Left-side editorial closing message over the live 3D steaming black ceramic tea cup
 * - Seamless gradient transition into the deep charcoal-black 4-column footer & bottom bar
 * - Strictly verified TeaStreet Café location/contact info and smooth Back-to-Top trigger
 */
export function SectionSevenClosingOverlay({
  closingVisible,
  footerVisible,
  onExplore,
  onCallClick,
  onBackToTop,
  timeOfDay = 'night',
}: SectionSevenClosingOverlayProps) {
  const desktopScrim =
    timeOfDay === 'day'
      ? 'from-[#050810]/88 via-[#050810]/52 to-transparent'
      : 'from-[#050810]/78 via-[#050810]/36 to-transparent';
  const mobileScrim =
    timeOfDay === 'day'
      ? 'from-[#050810]/90 via-[#050810]/42 to-transparent'
      : 'from-[#050810]/82 via-[#050810]/25 to-transparent';

  return (
    <>
      {/* 1. Localized Atmospheric Contrast Scrim (keeps the steaming right-side tea cup crystal clear) */}
      <AnimatePresence>
        {closingVisible && (
          <motion.div
            key="sec7-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-0 z-20"
            aria-hidden="true"
          >
            <div
              className={`hidden h-full w-full bg-gradient-to-r transition-colors duration-700 lg:block ${desktopScrim}`}
            />
            <div
              className={`h-full w-full bg-gradient-to-t transition-colors duration-700 lg:hidden ${mobileScrim}`}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Cinematic Closing Typography Overlay (70–85% primary stage; lifts smoothly on desktop when footer rises) */}
      <AnimatePresence>
        {closingVisible && (
          <motion.section
            key="sec7-closing-copy"
            aria-label="Closing message from TeaStreet Café"
            initial={{ opacity: 0 }}
            animate={{
              opacity: footerVisible ? 1 : 1,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className={`pointer-events-none fixed inset-x-0 z-30 flex flex-col px-6 transition-[opacity,transform,top,bottom] duration-700 ease-out sm:px-10 lg:inset-x-auto lg:left-14 lg:max-w-[460px] lg:px-0 ${
              footerVisible
                ? 'pointer-events-none bottom-10 opacity-0 lg:pointer-events-none lg:bottom-auto lg:top-[12.5%] lg:opacity-100'
                : 'bottom-10 lg:bottom-auto lg:top-[30%]'
            }`}
          >
            {/* Eyebrow */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.55, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-3"
            >
              <span className="h-px w-8 bg-[#f4a835]/75" />
              <span className="font-[var(--font-jakarta)] text-[11px] font-semibold uppercase tracking-[0.28em] text-[#f4a835]">
                Every Sip Has A Story
              </span>
            </motion.div>

            {/* Main Heading — Staggered Line-by-Line Reveal */}
            <h2 className="mt-3.5 font-[var(--font-outfit)] text-4xl font-semibold leading-[1.06] tracking-[-0.02em] text-[#faf5ec] sm:text-5xl lg:text-[3.35rem]">
              <motion.span
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.65, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className="block"
              >
                Until We Share
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.65, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="block text-[#f6e8d2]"
              >
                Another Cup.
              </motion.span>
            </h2>

            {/* Animated Thin Warm-Amber Underline */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              exit={{ scaleX: 0, opacity: 0 }}
              transition={{ duration: 0.75, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 h-[2px] w-28 origin-left bg-gradient-to-r from-[#f4a835] via-[#e89c31] to-transparent"
            />

            {/* Supporting Line */}
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.6, delay: 0.48, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 max-w-[360px] font-[var(--font-jakarta)] text-sm leading-relaxed text-[#d7cec0] sm:text-[15px]"
            >
              Good food. Great conversations. Beautiful memories.
            </motion.p>

            {/* Primary CTA Button */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.6, delay: 0.58, ease: [0.22, 1, 0.36, 1] }}
              className={`mt-6 ${footerVisible ? 'pointer-events-none lg:pointer-events-auto' : 'pointer-events-auto'}`}
            >
              <button
                type="button"
                onClick={() => openExternalUrl(TEASTREET_LOCATION.googleMapsUrl)}
                className="group inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-[#f4a835] px-6 py-3 font-[var(--font-outfit)] text-sm font-semibold tracking-[0.02em] text-[#0b0e14] shadow-[0_10px_30px_rgba(244,168,53,0.24)] transition-[transform,background-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:bg-[#ffba52] hover:shadow-[0_14px_34px_rgba(244,168,53,0.34)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4a835]"
              >
                <Navigation className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                <span>Visit TeaStreet</span>
              </button>
            </motion.div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* 3. Seamless Atmospheric Transition + Premium 4-Column Charcoal-Black Footer (85–100%) */}
      <AnimatePresence>
        {footerVisible && (
          <motion.footer
            key="sec7-footer"
            aria-label="TeaStreet Café Footer"
            initial={{ opacity: 0, y: 48 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto fixed inset-x-0 bottom-0 z-30 max-h-[82vh] overflow-y-auto overflow-x-hidden"
          >
            {/* Soft vertical gradient veil dissolving the 3D scene seamlessly into charcoal-black */}
            <div
              className="pointer-events-none h-16 w-full bg-gradient-to-b from-transparent via-[#07090f]/75 to-[#07090f] sm:h-20"
              aria-hidden="true"
            />

            <div className="w-full border-t border-[#f4a835]/15 bg-[#07090f] px-6 pb-6 pt-8 sm:px-10 lg:px-14 lg:pb-7 lg:pt-10">
              <div className="mx-auto max-w-7xl">
                {/* 4 Structured Columns */}
                <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12 lg:gap-10">
                  {/* Column 1 — Brand */}
                  <div className="lg:col-span-4">
                    <button
                      type="button"
                      onClick={onBackToTop}
                      className="inline-flex cursor-pointer items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f4a835]"
                      aria-label="TeaStreet Café — return to top"
                    >
                      <Image
                        src="/assets/aistudio/image_dd8ffeb5.png"
                        alt="TeaStreet Café"
                        width={150}
                        height={48}
                        referrerPolicy="no-referrer"
                        className="h-9 w-auto object-contain"
                      />
                    </button>
                    <p className="mt-3 font-[var(--font-jakarta)] text-[11px] font-semibold uppercase tracking-[0.26em] text-[#f4a835]">
                      Good Food. Good Mood.
                    </p>
                    <p className="mt-2.5 max-w-xs font-[var(--font-jakarta)] text-sm leading-relaxed text-[#b9b1a4]">
                      A little escape from the everyday, where every sip brings
                      people together.
                    </p>
                  </div>

                  {/* Column 2 — Explore */}
                  <div className="lg:col-span-2">
                    <h3 className="font-[var(--font-outfit)] text-xs font-semibold uppercase tracking-[0.22em] text-[#f5efe6]">
                      Explore
                    </h3>
                    <ul className="mt-3.5 space-y-2.5">
                      {EXPLORE_LINKS.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => onExplore(item.id)}
                            className="cursor-pointer font-[var(--font-jakarta)] text-sm text-[#b9b1a4] transition-colors duration-200 hover:text-[#f4a835] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4a835]"
                          >
                            {item.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Column 3 — Visit Us (Strictly Verified Details Only) */}
                  <div className="lg:col-span-3">
                    <h3 className="font-[var(--font-outfit)] text-xs font-semibold uppercase tracking-[0.22em] text-[#f5efe6]">
                      Visit Us
                    </h3>
                    <address className="mt-3.5 not-italic">
                      <p className="font-[var(--font-outfit)] text-sm font-medium text-[#f5efe6]">
                        {TEASTREET_LOCATION.name}
                      </p>
                      <p className="mt-1 font-[var(--font-jakarta)] text-sm leading-relaxed text-[#b9b1a4]">
                        Mahila College Chowk,
                        <br />
                        Rajkot, Gujarat, India
                      </p>
                    </address>
                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                      <button
                        type="button"
                        onClick={() =>
                          openExternalUrl(TEASTREET_LOCATION.googleMapsUrl)
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 font-[var(--font-jakarta)] text-xs font-medium text-[#f4a835] transition-colors duration-200 hover:text-[#ffc368]"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        <span>Get Directions</span>
                      </button>
                      <button
                        type="button"
                        onClick={onCallClick}
                        className="inline-flex cursor-pointer items-center gap-1.5 font-[var(--font-jakarta)] text-xs font-medium text-[#d8cfc1] transition-colors duration-200 hover:text-[#f4a835]"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>Call Us</span>
                      </button>
                    </div>
                  </div>

                  {/* Column 4 — Connect With Us (Verified Channels Only) */}
                  <div className="lg:col-span-3">
                    <h3 className="font-[var(--font-outfit)] text-xs font-semibold uppercase tracking-[0.22em] text-[#f5efe6]">
                      Connect With Us
                    </h3>
                    <p className="mt-3.5 font-[var(--font-jakarta)] text-xs leading-relaxed text-[#9f978b]">
                      Follow our courtyard stories, order fresh on WhatsApp, or
                      find us on the map.
                    </p>
                    <div className="mt-4 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          openExternalUrl(TEASTREET_LOCATION.instagramUrl)
                        }
                        aria-label={`TeaStreet Café Instagram (${TEASTREET_LOCATION.instagramHandle})`}
                        title={TEASTREET_LOCATION.instagramHandle}
                        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#f4a835]/20 bg-[#10131b] text-[#e8dfd1] transition-[transform,background-color,border-color,color] duration-200 hover:-translate-y-0.5 hover:border-[#f4a835]/70 hover:bg-[#f4a835]/12 hover:text-[#f4a835] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4a835]"
                      >
                        <Instagram className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openExternalUrl(TEASTREET_LOCATION.whatsappHref)
                        }
                        aria-label="Order or chat with TeaStreet Café on WhatsApp"
                        title="WhatsApp"
                        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#f4a835]/20 bg-[#10131b] text-[#e8dfd1] transition-[transform,background-color,border-color,color] duration-200 hover:-translate-y-0.5 hover:border-[#f4a835]/70 hover:bg-[#f4a835]/12 hover:text-[#f4a835] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4a835]"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={onCallClick}
                        aria-label={`Call TeaStreet Café at ${TEASTREET_LOCATION.phoneDisplay}`}
                        title={TEASTREET_LOCATION.phoneDisplay}
                        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#f4a835]/20 bg-[#10131b] text-[#e8dfd1] transition-[transform,background-color,border-color,color] duration-200 hover:-translate-y-0.5 hover:border-[#f4a835]/70 hover:bg-[#f4a835]/12 hover:text-[#f4a835] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4a835]"
                      >
                        <Phone className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openExternalUrl(TEASTREET_LOCATION.googleMapsUrl)
                        }
                        aria-label="Open TeaStreet Café in Google Maps"
                        title="Google Maps"
                        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#f4a835]/20 bg-[#10131b] text-[#e8dfd1] transition-[transform,background-color,border-color,color] duration-200 hover:-translate-y-0.5 hover:border-[#f4a835]/70 hover:bg-[#f4a835]/12 hover:text-[#f4a835] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4a835]"
                      >
                        <MapPin className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bottom Bar — Subtle Amber Divider */}
                <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-[#f4a835]/20 pt-5 text-xs text-[#9e968a] sm:flex-row sm:items-center">
                  <p className="font-[var(--font-jakarta)]">
                    © 2026 TeaStreet Café. All rights reserved.
                  </p>

                  <p className="inline-flex items-center gap-1.5 font-[var(--font-jakarta)] text-[#bcb3a6]">
                    <span>Crafted with passion.</span>
                    <Coffee className="h-3.5 w-3.5 text-[#f4a835]" />
                  </p>

                  <button
                    type="button"
                    onClick={onBackToTop}
                    className="group inline-flex cursor-pointer items-center gap-1.5 font-[var(--font-jakarta)] font-medium text-[#e5dccf] transition-colors duration-200 hover:text-[#f4a835] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4a835]"
                  >
                    <ArrowUp className="h-3.5 w-3.5 text-[#f4a835] transition-transform duration-300 group-hover:-translate-y-0.5" />
                    <span>Back to the beginning</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.footer>
        )}
      </AnimatePresence>
    </>
  );
}
