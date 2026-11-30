'use client';

import React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ChevronUp,
  ChevronDown,
  Coffee,
  Pizza,
  Sandwich,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SHOPS_MENU_DATA, ShopId } from '@/lib/data/menuData';

interface ShopNavigationProps {
  visible: boolean;
  activeShopId: ShopId;
  onSelectShop: (shopId: ShopId) => void;
  onStepPrevious: () => void;
  onStepNext: () => void;
}

const SHOP_ICONS: Record<ShopId, React.ComponentType<{ className?: string }>> = {
  'tea-coffee': Coffee,
  'pizza-snacks': Pizza,
  'burgers-more': Sandwich,
};

/**
 * Compact, refined left-side counter navigation rail for Section 03.
 * Replaces oversized glowing circles with clean editorial rows and a subtle
 * golden-orange vertical accent indicator for the active shop.
 */
export const ShopNavigation = React.memo(function ShopNavigation({
  visible,
  activeShopId,
  onSelectShop,
  onStepPrevious,
  onStepNext,
}: ShopNavigationProps) {
  const activeIndex = SHOPS_MENU_DATA.findIndex((s) => s.id === activeShopId);

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          key="shop-nav-rail"
          initial={{ opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          aria-label="Café counter navigation"
          className="fixed left-5 top-1/2 z-20 hidden w-[176px] -translate-y-1/2 flex-col rounded-xl border border-white/[0.09] bg-[#101216]/[0.96] p-2 shadow-[0_20px_50px_rgba(0,0,0,0.58)] md:flex lg:left-8"
        >
          {/* Header with stop index and compact step controls */}
          <div className="flex items-center justify-between border-b border-white/[0.07] px-2 pb-2 pt-0.5">
            <span className="font-[var(--font-jakarta)] text-[10px] font-medium uppercase tracking-[0.16em] text-[#8d877d]">
              0{activeIndex + 1} / 0{SHOPS_MENU_DATA.length}
            </span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onStepPrevious}
                aria-label={
                  activeIndex === 0
                    ? 'Return to Courtyard overview'
                    : 'Previous shop counter'
                }
                className="flex h-6 w-6 items-center justify-center rounded-md text-[#9e978d] transition-colors hover:bg-white/[0.07] hover:text-[#f5f1ea] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e89c31]"
              >
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onStepNext}
                disabled={activeIndex >= SHOPS_MENU_DATA.length - 1}
                aria-label="Next shop counter"
                className="flex h-6 w-6 items-center justify-center rounded-md text-[#9e978d] transition-colors hover:bg-white/[0.07] hover:text-[#f5f1ea] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e89c31] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Three compact shop rows */}
          <nav className="mt-1.5 flex flex-col gap-0.5">
            {SHOPS_MENU_DATA.map((shop) => {
              const Icon = SHOP_ICONS[shop.id];
              const isActive = shop.id === activeShopId;
              return (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => onSelectShop(shop.id)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e89c31] ${
                    isActive
                      ? 'bg-white/[0.06] text-[#f7f3ec]'
                      : 'text-[#9b958b] hover:bg-white/[0.03] hover:text-[#e4ded4]'
                  }`}
                >
                  {/* Subtle golden-orange left accent indicator */}
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-2 bottom-2 w-[2px] rounded-full transition-opacity duration-200 ${
                      isActive ? 'bg-[#e89c31] opacity-100' : 'opacity-0'
                    }`}
                  />
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isActive
                        ? 'text-[#e89c31]'
                        : 'text-[#847e75] group-hover:text-[#c7c0b5]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate font-[var(--font-jakarta)] text-[13px] font-medium">
                    {shop.name}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Direct Link to the Full Physical Menu Book */}
          <div className="mt-2 border-t border-white/[0.07] pt-2">
            <Link
              href="/menu"
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 font-[var(--font-jakarta)] text-[12.5px] font-medium text-[#e8a33e] transition-colors hover:bg-white/[0.05] hover:text-[#f6be66] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e89c31]"
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Full Menu</span>
            </Link>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
});
