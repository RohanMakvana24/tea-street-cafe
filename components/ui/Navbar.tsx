'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Phone, MessageCircle, Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { TimeOfDayMode } from '@/lib/three/environmentSystem';
import { TimeOfDaySwitcher } from './TimeOfDaySwitcher';

export type NavItemId = 'home' | 'menu' | 'gallery' | 'location';

interface NavbarProps {
  activeNav: NavItemId;
  onNavigate: (id: NavItemId) => void;
  onOpenContact: (mode: 'call' | 'whatsapp' | 'location') => void;
  timeOfDay?: TimeOfDayMode;
}

const NAV_LINKS: Array<{ id: NavItemId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'menu', label: 'Menu' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'location', label: 'Location' },
];

/**
 * Transparent premium navigation bar layered over the 3D WebGL scene.
 * Avoids backdrop-filter over active WebGL for smooth frame pacing.
 */
export function Navbar({
  activeNav,
  onNavigate,
  onOpenContact,
  timeOfDay = 'night',
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (id: NavItemId) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  const headerScrim =
    timeOfDay === 'day'
      ? 'from-[#040812]/92 via-[#040812]/58 to-transparent'
      : timeOfDay === 'sunset'
        ? 'from-[#060912]/90 via-[#060912]/48 to-transparent'
        : 'from-[#040812]/88 via-[#040812]/42 to-transparent';

  return (
    <header
      className={`fixed inset-x-0 top-0 z-30 bg-gradient-to-b transition-colors duration-700 ${headerScrim}`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-5 sm:h-20 sm:gap-6 sm:px-8 lg:px-12">
        {/* Left: Official TeaStreet Brand Logo */}
        <button
          type="button"
          onClick={() => handleLinkClick('home')}
          aria-label="TeaStreet Café — Return to entrance"
          className="group relative flex shrink-0 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a631] rounded-md"
        >
          <Image
            src="/assets/aistudio/image_dd8ffeb5.png"
            alt="TeaStreet"
            width={136}
            height={46}
            priority
            referrerPolicy="no-referrer"
            className="h-9 w-auto object-contain drop-shadow-[0_2px_10px_rgba(245,166,49,0.28)] transition-transform duration-200 group-hover:scale-[1.03] sm:h-11"
          />
        </button>

        {/* Center: Clean single-line typography navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 md:flex lg:gap-10"
        >
          {NAV_LINKS.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLinkClick(item.id)}
                className={`relative py-1.5 font-[var(--font-jakarta)] text-sm font-medium tracking-[0.02em] whitespace-nowrap shrink-0 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a631] rounded-sm ${
                  isActive
                    ? 'text-[#fff7ea]'
                    : 'text-[#d8d0c3] hover:text-[#fff7ea]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#f4a835] transition-transform duration-200 origin-center ${
                    isActive ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Right: Time-of-Day Switcher + Call Us & Order on WhatsApp actions */}
        <div className="hidden items-center gap-2.5 shrink-0 md:flex lg:gap-3">
          <TimeOfDaySwitcher />
          <button
            type="button"
            onClick={() => onOpenContact('call')}
            className="inline-flex items-center gap-2 rounded-full border border-[#f4a835]/75 bg-[#090e18]/82 px-3.5 py-2 font-[var(--font-jakarta)] text-xs font-medium text-[#fff5e4] whitespace-nowrap shrink-0 transition-colors duration-200 hover:border-[#f4a835] hover:bg-[#141a26]/92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a631] lg:px-4"
          >
            <Phone className="h-3.5 w-3.5 text-[#f4a835]" aria-hidden="true" />
            <span>Call Us</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenContact('whatsapp')}
            className="inline-flex items-center gap-2 rounded-full bg-[#f4a835] px-3.5 py-2 font-[var(--font-jakarta)] text-xs font-semibold text-[#14100a] whitespace-nowrap shrink-0 shadow-[0_4px_20px_rgba(244,168,53,0.32)] transition-colors duration-200 hover:bg-[#ffba4d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fff2d6] lg:px-4"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Order on WhatsApp</span>
          </button>
        </div>

        {/* Mobile right controls: Compact Time-of-Day Switcher + menu trigger */}
        <div className="flex items-center gap-2 md:hidden">
          <TimeOfDaySwitcher compact />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0a101d]/85 text-[#f7f2e8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a631]"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="border-b border-[#f4a835]/20 bg-[#070c17]/96 px-5 pb-5 pt-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLinkClick(item.id)}
                  className={`flex h-11 items-center rounded-lg px-3 text-left font-[var(--font-jakarta)] text-sm font-medium transition-colors ${
                    activeNav === item.id
                      ? 'bg-[#f4a835]/15 text-[#ffcf78]'
                      : 'text-[#e5ded2] hover:bg-white/5'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-2.5 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenContact('call');
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-full border border-[#f4a835]/75 bg-[#0d1422] text-sm font-medium text-[#fff5e4]"
              >
                <Phone className="h-4 w-4 text-[#f4a835]" aria-hidden="true" />
                <span>Call Us</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenContact('whatsapp');
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#f4a835] text-sm font-semibold text-[#14100a]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Order on WhatsApp</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
