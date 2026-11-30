'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Search,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MenuItem,
  SHOPS_MENU_DATA,
  ShopId,
  ShopMenuGroup,
} from '@/lib/data/menuData';

interface InteractiveMenuPanelProps {
  visible: boolean;
  activeShop: ShopMenuGroup;
  zoomedShopId: ShopId | null;
  onStepPreviousShop: () => void;
  onStepNextShop: () => void;
  onOpenBoard: (shopId: ShopId) => void;
  onSwitchBoardShop: (shopId: ShopId) => void;
  onCloseBoard: () => void;
}

/** Resilient food photo thumbnail with subtle dark stoneware fallback behind Next.js Image */
function MenuPhotoThumb({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative h-[58px] w-[76px] shrink-0 overflow-hidden rounded-lg border border-white/[0.08] bg-[#181b21]">
      {!failed ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes="76px"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="object-cover transition-transform duration-200 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#231d16] to-[#13151a] text-[#c88d3a]">
          <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

/** Clean visual editorial menu item row with food photography and zero-pill unboxed metadata */
function VisualBoardMenuItem({
  item,
  fallbackImage,
  categoryLabel,
}: {
  item: MenuItem;
  fallbackImage: string;
  categoryLabel?: string;
}) {
  const metaParts: string[] = [];
  if (item.servingSize) metaParts.push(item.servingSize);
  if (item.description) metaParts.push(item.description);
  if (categoryLabel) metaParts.push(categoryLabel);

  return (
    <div className="group flex items-center gap-3.5 rounded-xl border border-white/[0.06] bg-[#15181e]/90 p-2.5 transition-colors duration-150 hover:border-[#e89c31]/30 hover:bg-[#191d24]">
      <MenuPhotoThumb src={item.image ?? fallbackImage} alt={item.name} />

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2.5">
          <h4 className="font-[var(--font-outfit)] text-[15px] font-medium leading-snug tracking-[-0.005em] text-[#f6f2eb] line-clamp-1">
            {item.name}
          </h4>
          <span className="shrink-0 font-[var(--font-outfit)] text-[15px] font-semibold tabular-nums text-[#f2ad42]">
            ₹{item.price}
          </span>
        </div>

        {(metaParts.length > 0 || item.isJain) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-[var(--font-jakarta)] text-xs leading-relaxed text-[#958f85]">
            {metaParts.length > 0 && (
              <span className="line-clamp-1">{metaParts.join(' · ')}</span>
            )}
            {item.isJain && (
              <>
                {metaParts.length > 0 && <span aria-hidden="true">·</span>}
                <span className="font-medium text-[#84c59a]">Jain available</span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Zoomed-In Physical Board Menu Content (keyed by shop.id so switching shops
 * cleanly resets category, search, and Jain filter without effect-driven state).
 */
function ZoomedShopBoardContent({
  shop,
  onSwitchBoardShop,
  onCloseBoard,
}: {
  shop: ShopMenuGroup;
  onSwitchBoardShop: (shopId: ShopId) => void;
  onCloseBoard: () => void;
}) {
  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    shop.categories[0]?.id ?? ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [jainOnly, setJainOnly] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);

  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const listScrollRef = useRef<HTMLDivElement>(null);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;

  const activeCategory = useMemo(
    () =>
      shop.categories.find((c) => c.id === activeCategoryId) ??
      shop.categories[0],
    [shop.categories, activeCategoryId]
  );

  const filteredEntries = useMemo(() => {
    const entries: Array<{
      item: MenuItem;
      categoryName?: string;
      categoryImage: string;
    }> = [];

    if (isSearching) {
      for (const cat of shop.categories) {
        for (const item of cat.items) {
          const matchesQuery =
            item.name.toLowerCase().includes(trimmedQuery) ||
            cat.name.toLowerCase().includes(trimmedQuery) ||
            (item.description?.toLowerCase().includes(trimmedQuery) ?? false) ||
            (trimmedQuery === 'jain' && Boolean(item.isJain));
          if (!matchesQuery) continue;
          if (jainOnly && !item.isJain) continue;
          entries.push({
            item,
            categoryName: cat.name,
            categoryImage: cat.image,
          });
        }
      }
    } else if (activeCategory) {
      for (const item of activeCategory.items) {
        if (jainOnly && !item.isJain) continue;
        entries.push({
          item,
          categoryImage: activeCategory.image,
        });
      }
    }

    return entries;
  }, [shop.categories, activeCategory, isSearching, trimmedQuery, jainOnly]);

  const shopHasJainItems = useMemo(
    () => shop.categories.some((c) => c.items.some((i) => i.isJain)),
    [shop.categories]
  );

  const nextShop =
    SHOPS_MENU_DATA[(shop.stopIndex + 1) % SHOPS_MENU_DATA.length];

  const handleCategoryChange = (catId: string) => {
    setActiveCategoryId(catId);
    setHeroFailed(false);
    if (isSearching) setSearchQuery('');
    if (listScrollRef.current) {
      listScrollRef.current.scrollTop = 0;
    }
  };

  const scrollTabs = (dir: -1 | 1) => {
    const el = tabsScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 200, behavior: 'smooth' });
  };

  const bannerImage = activeCategory?.image ?? shop.heroImage;
  const bannerTitle = isSearching
    ? `Search results in ${shop.name}`
    : (activeCategory?.name ?? shop.name);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${shop.name} menu board`}
      onClick={(e) => e.stopPropagation()}
      className="flex max-h-[84dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-[#e89c31]/28 bg-[#0f1115]/[0.97] shadow-[0_32px_90px_rgba(0,0,0,0.88)] md:max-h-[82vh]"
    >
      {/* Top Board Bar: Shop Board Switcher Tabs + Crisp Exit Button */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#13161c] px-4 py-2.5 sm:px-5">
        <div
          role="tablist"
          aria-label="Switch shop menu board"
          className="flex items-center gap-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-6"
        >
          {SHOPS_MENU_DATA.map((s) => {
            const isActive = s.id === shop.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSwitchBoardShop(s.id)}
                className={`relative flex min-h-[44px] shrink-0 items-center whitespace-nowrap font-[var(--font-outfit)] text-[13px] font-medium transition-colors sm:text-sm ${
                  isActive
                    ? 'text-[#f8f5ef]'
                    : 'text-[#8e887e] hover:text-[#dbd5cb]'
                }`}
              >
                {s.name}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#e89c31]"
                  />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onCloseBoard}
          aria-label="Close menu board and return to courtyard"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1b1f27] px-3 font-[var(--font-jakarta)] text-xs font-medium text-[#f2ece2] transition-colors hover:border-[#e89c31]/60 hover:bg-[#232833] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e89c31]"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#e89c31]" aria-hidden="true" />
          <span className="whitespace-nowrap">Back</span>
        </button>
      </div>

      {/* Category Feature Banner with High-Res Food Photography */}
      <div className="relative h-24 shrink-0 overflow-hidden border-b border-white/[0.07] bg-[#14171d] sm:h-28">
        {!heroFailed && (
          <Image
            key={bannerImage}
            src={bannerImage}
            alt={bannerTitle}
            fill
            sizes="(max-width: 768px) 100vw, 920px"
            referrerPolicy="no-referrer"
            onError={() => setHeroFailed(true)}
            className="object-cover object-center opacity-75"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0f1115] via-[#0f1115]/82 to-[#0f1115]/25"
        />

        <div className="relative z-10 flex h-full flex-col justify-center px-4 sm:px-6">
          <div className="flex items-center gap-2 font-[var(--font-jakarta)] text-xs text-[#e8a33e]">
            <span>{shop.name}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#c5beb2]">
              Counter 0{shop.stopIndex + 1} of 0{SHOPS_MENU_DATA.length}
            </span>
          </div>
          <h2 className="mt-1 font-[var(--font-outfit)] text-xl font-semibold tracking-[-0.015em] text-[#faf7f2] sm:text-2xl">
            {bannerTitle}
          </h2>
          <p className="mt-0.5 font-[var(--font-jakarta)] text-xs text-[#b5afa4]">
            {filteredEntries.length} {filteredEntries.length === 1 ? 'item' : 'items'} · {shop.subtitle}
          </p>
        </div>
      </div>

      {/* Category Underline Tabs + Search & Jain Filter */}
      <div className="shrink-0 border-b border-white/[0.08] bg-[#111318] px-4 pb-3 pt-2 sm:px-6">
        <div className="flex items-center gap-1 border-b border-white/[0.07]">
          <button
            type="button"
            onClick={() => scrollTabs(-1)}
            aria-label="Scroll categories left"
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#8c867c] transition-colors hover:bg-white/[0.06] hover:text-[#f5f1ea] sm:flex"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <div
            ref={tabsScrollRef}
            role="tablist"
            aria-label={`${shop.name} categories`}
            className="flex flex-1 items-center gap-4 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-5"
          >
            {shop.categories.map((cat) => {
              const isActive = !isSearching && cat.id === activeCategory?.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`relative flex min-h-[40px] shrink-0 items-center whitespace-nowrap font-[var(--font-jakarta)] text-xs font-medium transition-colors sm:text-[13px] ${
                    isActive
                      ? 'text-[#f8f5ef]'
                      : 'text-[#8e887e] hover:text-[#dcd6cc]'
                  }`}
                >
                  {cat.name}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#e89c31]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollTabs(1)}
            aria-label="Scroll categories right"
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#8c867c] transition-colors hover:bg-white/[0.06] hover:text-[#f5f1ea] sm:flex"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7c766d]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${shop.name}...`}
              aria-label={`Search ${shop.name} menu`}
              className="min-h-[40px] w-full rounded-lg border border-white/[0.09] bg-[#171a21] py-2 pl-9 pr-9 font-[var(--font-jakarta)] text-xs text-[#f5f1ea] placeholder:text-[#7a746b] focus:border-[#e89c31]/65 focus:outline-none sm:text-[13px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-[#8d877d] hover:text-[#f5f1ea]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {shopHasJainItems && (
            <button
              type="button"
              onClick={() => setJainOnly((prev) => !prev)}
              aria-pressed={jainOnly}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg border px-3.5 font-[var(--font-jakarta)] text-xs font-medium transition-colors ${
                jainOnly
                  ? 'border-[#77b88d]/55 bg-[#182a20] text-[#98d4ad]'
                  : 'border-white/[0.09] bg-[#171a21] text-[#a59f95] hover:border-white/[0.18] hover:text-[#ebe5db]'
              }`}
            >
              Jain Only
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Photo-Rich Menu Grid (overscroll-contain prevents page drift) */}
      <div
        ref={listScrollRef}
        className="flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 sm:px-6 sm:py-4"
      >
        {filteredEntries.length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
            {filteredEntries.map((entry) => (
              <VisualBoardMenuItem
                key={entry.item.id}
                item={entry.item}
                fallbackImage={entry.categoryImage}
                categoryLabel={isSearching ? entry.categoryName : undefined}
              />
            ))}
          </div>
        ) : (
          <div className="flex min-h-[200px] flex-col items-center justify-center text-center">
            <p className="font-[var(--font-outfit)] text-base font-medium text-[#ebe5db]">
              No matching dishes found
            </p>
            <p className="mt-1 font-[var(--font-jakarta)] text-xs text-[#8d877d]">
              Try clearing your search or switching to another category.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setJainOnly(false);
              }}
              className="mt-3 min-h-[40px] rounded-lg border border-white/[0.14] px-4 font-[var(--font-jakarta)] text-xs font-medium text-[#e89c31] transition-colors hover:bg-white/[0.05]"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>

      {/* Bottom Board Navigation Strip */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.08] bg-[#13161c] px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="hidden font-[var(--font-jakarta)] text-xs tabular-nums text-[#8d877d] sm:inline">
            {filteredEntries.length} {filteredEntries.length === 1 ? 'dish' : 'dishes'} shown
          </span>
          <Link
            href="/menu"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#191d25] px-3 font-[var(--font-jakarta)] text-xs font-medium text-[#f2ece2] transition-colors hover:border-[#e89c31]/55 hover:text-[#f8f5ef]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#e89c31]" aria-hidden="true" />
            <span className="whitespace-nowrap">Full Menu</span>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => onSwitchBoardShop(nextShop.id)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 font-[var(--font-jakarta)] text-xs font-medium text-[#e8a33e] transition-colors hover:bg-white/[0.05] hover:text-[#f6be66]"
        >
          <span className="whitespace-nowrap">Next: {nextShop.name}</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/**
 * Interactive 3D Shop Menu Board Experience:
 * 1. While scrolling through Section 03, renders ONLY a slim, non-blocking bottom dock
 *    (<10% viewport height on mobile) so >85% of the screen stays open for effortless scrolling
 *    and direct viewing/tapping of the physical 3D shop menu board.
 * 2. When the user taps "Menu Board" (or taps the physical 3D board inside any of the 3 shops),
 *    the 3D camera zooms right into that shop's board and unfolds a clean, photo-rich architectural
 *    menu board with instant shop-to-shop switching and one-tap return to the courtyard.
 */
export const InteractiveMenuPanel = React.memo(function InteractiveMenuPanel({
  visible,
  activeShop,
  zoomedShopId,
  onStepPreviousShop,
  onStepNextShop,
  onOpenBoard,
  onSwitchBoardShop,
  onCloseBoard,
}: InteractiveMenuPanelProps) {
  const isBoardZoomed = zoomedShopId !== null;
  const zoomedShop = useMemo(
    () =>
      SHOPS_MENU_DATA.find((s) => s.id === zoomedShopId) ?? activeShop,
    [zoomedShopId, activeShop]
  );

  // Lock background page scroll strictly while the user is inspecting the zoomed-in menu board
  useEffect(() => {
    if (!isBoardZoomed) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseBoard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isBoardZoomed, onCloseBoard]);

  return (
    <>
      {/* 1. Slim Non-Blocking Bottom Dock while scrolling through the 3 shops (zero scroll trap!) */}
      <AnimatePresence>
        {visible && !isBoardZoomed && (
          <motion.div
            key="shop-board-dock"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-3 sm:bottom-6"
          >
            <div className="pointer-events-auto flex w-full max-w-[460px] items-center justify-between gap-2 rounded-xl border border-white/[0.11] bg-[#101216]/[0.94] px-2.5 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.72)] sm:w-auto sm:gap-4 sm:px-4">
              {/* Compact Shop Stepper + Active Counter Title */}
              <div className="flex min-w-0 items-center gap-1">
                <button
                  type="button"
                  onClick={onStepPreviousShop}
                  aria-label="Previous counter"
                  className="flex h-11 w-7 shrink-0 items-center justify-center rounded-lg text-[#a59f95] transition-colors hover:bg-white/[0.06] hover:text-[#f6f2eb] md:hidden"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>

                <div className="min-w-0">
                  <p className="truncate font-[var(--font-jakarta)] text-[10.5px] leading-none text-[#a59f95] sm:text-[11px]">
                    0{activeShop.stopIndex + 1} / 0{SHOPS_MENU_DATA.length} · Tap board
                  </p>
                  <p className="mt-1 truncate font-[var(--font-outfit)] text-[14px] font-semibold leading-tight text-[#f8f5ef] sm:text-[15px]">
                    {activeShop.name}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onStepNextShop}
                  disabled={activeShop.stopIndex >= SHOPS_MENU_DATA.length - 1}
                  aria-label="Next counter"
                  className="flex h-11 w-7 shrink-0 items-center justify-center rounded-lg text-[#a59f95] transition-colors hover:bg-white/[0.06] hover:text-[#f6f2eb] disabled:opacity-30 md:hidden"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Actions: Full Menu Book Link + Primary Zoom into 3D Board */}
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <Link
                  href="/menu"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.12] bg-[#181c23] px-2.5 font-[var(--font-jakarta)] text-[11px] font-medium text-[#f2ece2] transition-colors hover:border-[#e89c31]/60 hover:text-[#ffffff] sm:px-3.5 sm:text-xs"
                >
                  <BookOpen className="hidden h-3.5 w-3.5 shrink-0 text-[#e89c31] sm:block" aria-hidden="true" />
                  <span>Full Menu</span>
                </Link>

                <button
                  type="button"
                  onClick={() => onOpenBoard(activeShop.id)}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#e89c31] px-2.5 font-[var(--font-outfit)] text-[11.5px] font-semibold text-[#11100e] transition-colors hover:bg-[#f2aa42] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f6be66] sm:gap-2 sm:px-4 sm:text-[13px]"
                >
                  <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>View Menu</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Zoomed-In Physical Shop Menu Board View (Opens when user taps board or "View Menu") */}
      <AnimatePresence>
        {isBoardZoomed && (
          <motion.div
            key="zoomed-board-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onCloseBoard}
            className="fixed inset-0 z-40 flex items-center justify-center bg-[#06090f]/55 px-3 pb-4 pt-16 sm:px-6 sm:pt-20"
          >
            <motion.div
              key="zoomed-board-frame"
              initial={{ opacity: 0, scale: 0.93, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{
                duration: 0.26,
                delay: 0.12,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="flex w-full justify-center"
            >
              <ZoomedShopBoardContent
                key={zoomedShop.id}
                shop={zoomedShop}
                onSwitchBoardShop={onSwitchBoardShop}
                onCloseBoard={onCloseBoard}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});
