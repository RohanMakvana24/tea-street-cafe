'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  List,
  MessageCircle,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { ShopId, ShopMenuGroup } from '@/lib/data/menuData';
import {
  buildMenuBook,
  buildPhysicalSheets,
} from '@/lib/menu/bookPagination';
import { playPageFlipSound } from '@/lib/menu/pageFlipAudio';
import type { BookCameraFocus } from './ThreeBookScene';
import { MenuBookPageView } from './MenuBookPageView';

import { useIsMobile } from '@/hooks/use-mobile';

const ThreeBookScene = dynamic(
  () => import('./ThreeBookScene').then((m) => m.ThreeBookScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-white px-4">
        <div className="flex aspect-[3/4.05] w-[260px] flex-col items-center justify-center rounded-r-xl rounded-l-md bg-[#183627] p-7 text-center text-[#E6C77E] shadow-[0_24px_60px_-20px_rgba(16,32,23,0.45)] sm:w-[310px]">
          <span className="font-[var(--font-jakarta)] text-[10px] uppercase tracking-[0.26em] text-[#DFBC72]/75">
            Rajkot · Est. Café
          </span>
          <p className="mt-5 font-[var(--font-editorial-serif)] text-3xl font-medium">
            TeaStreet Café
          </p>
          <p className="mt-3 font-[var(--font-jakarta)] text-xs uppercase tracking-[0.38em] text-[#DFBC72]">
            MENU
          </p>
        </div>
      </div>
    ),
  }
);

interface MenuBookExperienceProps {
  shops: ShopMenuGroup[];
  whatsappHref: string;
  initialOpen?: boolean;
  initialShopId?: ShopId;
}

/**
 * Full-Viewport Interactive 3D Physical Café Menu Book (/menu)
 * - Built on the 30-bone SkinnedMesh curved page-turning engine from book-slider-3d.
 * - Pure white studio backdrop with unobstructed 80%+ center book stage,
 *   slim top chapter & subcategory bar, desktop margin turn arrows,
 *   smart single-page reading focus on mobile, and instant HTML Quick Read drawer.
 */
export function MenuBookExperience({
  shops,
  whatsappHref,
  initialOpen = false,
  initialShopId,
}: MenuBookExperienceProps) {
  const prefersReducedMotion = useReducedMotion() ?? false;
  const isMobile = useIsMobile();

  const book = useMemo(() => buildMenuBook(shops), [shops]);
  const sheets = useMemo(() => buildPhysicalSheets(book), [book]);

  const shopMap = useMemo(() => {
    const map = {} as Record<ShopId, ShopMenuGroup>;
    for (const s of shops) {
      map[s.id] = s;
    }
    return map;
  }, [shops]);

  const initialPage = useMemo(() => {
    if (initialShopId && book.shopToSpread[initialShopId] !== undefined) {
      return book.shopToSpread[initialShopId] + 1;
    }
    return initialOpen ? 1 : 0;
  }, [initialOpen, initialShopId, book.shopToSpread]);

  // page = 0 (Front Cover), 1..spreads.length (Spreads), sheets.length (Back Cover)
  const [page, setPage] = useState<number>(initialPage);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [cameraFocus, setCameraFocus] = useState<BookCameraFocus>('spread');
  const [resetCounter, setResetCounter] = useState<number>(0);
  const [readerModalOpen, setReaderModalOpen] = useState<boolean>(false);

  const prevPageRef = useRef<number>(initialPage);
  const mobileAutoFocusedRef = useRef<boolean>(false);

  const totalStates = sheets.length; // 0 .. sheets.length (inclusive)
  const isClosedFront = page === 0;
  const isClosedBack = page >= totalStates;
  const isOpen = !isClosedFront && !isClosedBack;

  // On mobile, if the page loads directly open (?open=1), default focus to left page for crisp reading
  useEffect(() => {
    if (isMobile && isOpen && !mobileAutoFocusedRef.current) {
      mobileAutoFocusedRef.current = true;
      setCameraFocus('left');
    }
  }, [isMobile, isOpen]);

  const activeSpread = isOpen ? book.spreads[page - 1] : null;
  const activeShopId: ShopId | null = activeSpread?.shopId ?? null;
  const activeShop = activeShopId ? shopMap[activeShopId] : shops[0];

  const activeCategoryIds = useMemo(() => {
    const set = new Set<string>();
    if (activeSpread) {
      for (const s of activeSpread.left.sections) set.add(s.categoryId);
      if (activeSpread.right) {
        for (const s of activeSpread.right.sections) set.add(s.categoryId);
      }
      if (set.size === 0 && activeSpread.left.primaryCategoryId) {
        set.add(activeSpread.left.primaryCategoryId);
      }
    }
    return set;
  }, [activeSpread]);

  const navigateToPage = useCallback(
    (nextPage: number, focusOverride?: BookCameraFocus) => {
      const clamped = Math.max(0, Math.min(nextPage, totalStates));
      if (clamped !== prevPageRef.current) {
        playPageFlipSound(soundEnabled);
        prevPageRef.current = clamped;
      }
      if (focusOverride) {
        setCameraFocus(focusOverride);
      } else if (clamped === 0 || clamped >= totalStates) {
        setCameraFocus('spread');
      } else if (isMobile && (prevPageRef.current === 0 || cameraFocus === 'spread')) {
        setCameraFocus('left');
      }
      setPage(clamped);
    },
    [totalStates, soundEnabled, isMobile, cameraFocus]
  );

  // Smart Prev / Next: on mobile single-page focus, steps Left -> Right -> Next Spread smoothly
  const handleStepNext = useCallback(() => {
    if (isClosedFront) {
      navigateToPage(1, isMobile ? 'left' : 'spread');
      return;
    }
    if (isOpen && isMobile && cameraFocus === 'left' && activeSpread?.right) {
      setCameraFocus('right');
      return;
    }
    const nextIdx = page + 1;
    if (nextIdx >= totalStates) {
      navigateToPage(totalStates, 'spread');
    } else {
      navigateToPage(nextIdx, isMobile ? 'left' : cameraFocus);
    }
  }, [
    isClosedFront,
    isOpen,
    isMobile,
    cameraFocus,
    activeSpread,
    page,
    totalStates,
    navigateToPage,
  ]);

  const handleStepPrev = useCallback(() => {
    if (isClosedBack) {
      navigateToPage(totalStates - 1, isMobile ? 'right' : 'spread');
      return;
    }
    if (isOpen && isMobile && cameraFocus === 'right') {
      setCameraFocus('left');
      return;
    }
    const prevIdx = page - 1;
    if (prevIdx <= 0) {
      navigateToPage(0, 'spread');
    } else {
      navigateToPage(prevIdx, isMobile ? 'right' : cameraFocus);
    }
  }, [isClosedBack, isOpen, isMobile, cameraFocus, page, totalStates, navigateToPage]);

  const handleSelectShop = useCallback(
    (shopId: ShopId) => {
      const spreadIdx = book.shopToSpread[shopId] ?? 0;
      navigateToPage(spreadIdx + 1, isMobile ? 'left' : 'spread');
    },
    [book.shopToSpread, navigateToPage, isMobile]
  );

  const handleJumpCategory = useCallback(
    (categoryId: string) => {
      const spreadIdx = book.categoryToSpread[categoryId];
      if (spreadIdx !== undefined) {
        const sp = book.spreads[spreadIdx];
        const onRight =
          sp?.right?.sections.some((s) => s.categoryId === categoryId) &&
          !sp?.left.sections.some((s) => s.categoryId === categoryId);
        navigateToPage(
          spreadIdx + 1,
          isMobile ? (onRight ? 'right' : 'left') : 'spread'
        );
      }
    },
    [book.categoryToSpread, book.spreads, navigateToPage, isMobile]
  );

  // Keyboard navigation (Left / Right arrow keys + Escape for reader drawer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape' && readerModalOpen) {
        setReaderModalOpen(false);
        return;
      }
      if (readerModalOpen) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepPrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readerModalOpen, handleStepNext, handleStepPrev]);

  const statusLabel = isClosedFront
    ? 'Front Cover'
    : isClosedBack
      ? 'Back Cover'
      : activeSpread
        ? isMobile && cameraFocus === 'left'
          ? `Page ${activeSpread.left.pageNumber} of ${book.pages.length}`
          : isMobile && cameraFocus === 'right' && activeSpread.right
            ? `Page ${activeSpread.right.pageNumber} of ${book.pages.length}`
            : `Pages ${activeSpread.left.pageNumber}${
                activeSpread.right ? `–${activeSpread.right.pageNumber}` : ''
              } of ${book.pages.length}`
        : '';

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-white text-[#241812]">
      {/* ==================== 1. FULL-VIEWPORT 3D PHYSICAL BOOK CANVAS ==================== */}
      <div className="absolute inset-0 z-0">
        <ThreeBookScene
          sheets={sheets}
          page={page}
          shopMap={shopMap}
          totalChapters={shops.length}
          totalItems={book.totalItemCount}
          cameraFocus={cameraFocus}
          resetCounter={resetCounter}
          reducedMotion={prefersReducedMotion}
          onSelectPage={(target) =>
            navigateToPage(target, isMobile && target > 0 && target < totalStates ? 'left' : undefined)
          }
        />
      </div>

      {/* ==================== 2. CLEAN TOP EDITORIAL BAR + SLIM SUBCATEGORY RIBBON ==================== */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 border-b border-[#EFEAE1] bg-white/[0.97]">
        <div className="pointer-events-auto mx-auto flex h-13 max-w-[1360px] items-center justify-between gap-2 px-3.5 sm:h-14 sm:px-6">
          {/* Left: Back to Café Homepage */}
          <Link
            href="/"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-2 font-[var(--font-jakarta)] text-[13px] font-medium text-[#3C2D24] transition-colors hover:text-[#1B3B2B]"
          >
            <ArrowLeft className="h-4 w-4 text-[#1B3B2B]" aria-hidden="true" />
            <span className="font-[var(--font-editorial-serif)] text-[16px] font-medium tracking-[-0.01em] text-[#241812] sm:text-[17px]">
              TeaStreet Café
            </span>
          </Link>

          {/* Center: Compact Chapter Tabs (Desktop) */}
          <nav
            aria-label="Menu book chapters"
            className="hidden items-center gap-6 lg:flex"
          >
            <button
              type="button"
              onClick={() => navigateToPage(0, 'spread')}
              className={`relative flex min-h-[40px] items-center whitespace-nowrap font-[var(--font-jakarta)] text-[13px] font-medium transition-colors ${
                isClosedFront
                  ? 'text-[#1B3B2B]'
                  : 'text-[#736255] hover:text-[#241812]'
              }`}
            >
              Cover
              {isClosedFront && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1B3B2B]"
                />
              )}
            </button>

            {shops.map((shop) => {
              const isActive = activeShopId === shop.id;
              return (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => handleSelectShop(shop.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex min-h-[40px] items-center whitespace-nowrap font-[var(--font-jakarta)] text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'text-[#1B3B2B]'
                      : 'text-[#736255] hover:text-[#241812]'
                  }`}
                >
                  {shop.name}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1B3B2B]"
                    />
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => navigateToPage(totalStates, 'spread')}
              className={`relative flex min-h-[40px] items-center whitespace-nowrap font-[var(--font-jakarta)] text-[13px] font-medium transition-colors ${
                isClosedBack
                  ? 'text-[#1B3B2B]'
                  : 'text-[#736255] hover:text-[#241812]'
              }`}
            >
              Back
              {isClosedBack && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1B3B2B]"
                />
              )}
            </button>
          </nav>

          {/* Right: Skip-to-menu / Quick Read + Order on WhatsApp */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {isClosedFront && (
              <button
                type="button"
                onClick={() => navigateToPage(1, isMobile ? 'left' : 'spread')}
                className="inline-flex min-h-[38px] items-center gap-1 px-2 font-[var(--font-jakarta)] text-[12px] font-medium text-[#241812] underline decoration-[#241812]/35 underline-offset-4 hover:text-[#1B3B2B] sm:text-[12.5px]"
              >
                <span>Skip to menu</span>
                <ArrowRight className="hidden h-3.5 w-3.5 sm:inline" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setReaderModalOpen(true)}
              aria-label="Open full readable menu list"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#E2D9C9] bg-white px-2.5 font-[var(--font-jakarta)] text-[12px] font-medium text-[#3D2E25] transition-colors hover:border-[#1B3B2B]/50 hover:text-[#1B3B2B] sm:px-3"
            >
              <List className="h-3.5 w-3.5 text-[#1B3B2B]" aria-hidden="true" />
              <span className="hidden sm:inline">Quick Read</span>
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-md bg-[#1B3B2B] px-3 font-[var(--font-jakarta)] text-[12px] font-medium text-[#FAF6EE] transition-colors hover:bg-[#132C20] sm:px-3.5 sm:text-[12.5px]"
            >
              <MessageCircle
                className="h-3.5 w-3.5 text-[#DFBC72]"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Order on WhatsApp</span>
              <span className="sm:hidden">Order</span>
            </a>
          </div>
        </div>

        {/* Mobile Chapter Bar (< lg) */}
        <div className="pointer-events-auto grid grid-cols-3 border-t border-[#F1ECE3] bg-white px-1 lg:hidden">
          {shops.map((shop) => {
            const isActive = activeShopId === shop.id;
            return (
              <button
                key={shop.id}
                type="button"
                onClick={() => handleSelectShop(shop.id)}
                className={`relative flex min-h-[36px] items-center justify-center px-1 text-center font-[var(--font-jakarta)] text-[12px] font-medium transition-colors ${
                  isActive ? 'text-[#1B3B2B]' : 'text-[#746356]'
                }`}
              >
                <span className="truncate">{shop.name}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 bottom-0 h-[2px] bg-[#1B3B2B]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Slim Active Chapter Subcategory Quick-Jumps Ribbon (When Book Is Open) */}
        {isOpen && activeShop && (
          <div className="pointer-events-auto border-t border-[#F3EEE5] bg-[#FAF8F4]/95">
            <div className="mx-auto flex max-w-[1360px] items-center justify-start gap-4 overflow-x-auto px-4 py-1.5 sm:justify-center sm:gap-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {activeShop.categories.map((cat) => {
                const isActive = activeCategoryIds.has(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleJumpCategory(cat.id)}
                    className={`shrink-0 whitespace-nowrap font-[var(--font-jakarta)] text-[11.5px] transition-colors ${
                      isActive
                        ? 'font-semibold text-[#1B3B2B] underline decoration-[#1B3B2B]/55 underline-offset-4'
                        : 'text-[#7A695B] hover:text-[#241812]'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* ==================== 3. DESKTOP SIDE MARGIN PAGE-TURN ARROWS ==================== */}
      {!isClosedFront && (
        <button
          type="button"
          onClick={handleStepPrev}
          aria-label="Previous page"
          className="fixed left-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#E5DDD0] bg-white text-[#241812] shadow-sm transition-all hover:border-[#1B3B2B] hover:bg-[#FAF6EE] hover:text-[#1B3B2B] md:flex lg:left-7"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
      {!isClosedBack && (
        <button
          type="button"
          onClick={handleStepNext}
          aria-label={isClosedFront ? 'Open menu book' : 'Next page'}
          className="fixed right-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#E5DDD0] bg-white text-[#241812] shadow-sm transition-all hover:border-[#1B3B2B] hover:bg-[#FAF6EE] hover:text-[#1B3B2B] md:flex lg:right-7"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      )}

      {/* ==================== 4. ULTRA-SLIM SINGLE-ROW BOTTOM TOOLBAR ==================== */}
      <div className="pointer-events-none fixed inset-x-0 bottom-2.5 z-20 flex justify-center px-3 sm:bottom-3.5">
        <div className="pointer-events-auto flex w-full max-w-[740px] items-center justify-between gap-2 rounded-xl border border-[#E5DDD0] bg-white/[0.97] px-2.5 py-1.5 shadow-[0_12px_36px_-14px_rgba(24,20,16,0.2)] sm:px-3.5">
          {/* Left: Open Menu CTA OR Prev / Page Counter / Next */}
          {isClosedFront ? (
            <div className="flex flex-1 items-center gap-3">
              <button
                type="button"
                onClick={handleStepNext}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#1B3B2B] px-5 font-[var(--font-jakarta)] text-[13px] font-medium text-[#FAF6EE] transition-colors hover:bg-[#132C20] sm:flex-none"
              >
                <BookOpen
                  className="h-4 w-4 text-[#DFBC72]"
                  aria-hidden="true"
                />
                <span>Open Menu</span>
              </button>
              <span className="hidden font-[var(--font-jakarta)] text-[12px] text-[#7D6C5F] sm:inline">
                Click the cover to open or drag to rotate
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleStepPrev}
                disabled={page === 0}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#DFD6C7] bg-white px-2.5 font-[var(--font-jakarta)] text-[12px] font-medium text-[#241812] transition-colors hover:border-[#1B3B2B] hover:text-[#1B3B2B] disabled:opacity-35 sm:px-3"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Prev</span>
              </button>

              <span className="min-w-[82px] text-center font-[var(--font-jakarta)] text-[11.5px] font-medium tabular-nums text-[#5D4C40] sm:min-w-[116px] sm:text-[12px]">
                {statusLabel}
              </span>

              <button
                type="button"
                onClick={handleStepNext}
                disabled={page >= totalStates}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#1B3B2B] px-2.5 font-[var(--font-jakarta)] text-[12px] font-medium text-[#FAF6EE] transition-colors hover:bg-[#132C20] disabled:opacity-35 sm:px-3"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Right Utilities: Page Focus (Left / Both / Right) + Reset + Flip Sound */}
          <div className="flex shrink-0 items-center gap-1.5">
            {isOpen && (
              <div
                role="group"
                aria-label="Reading zoom focus"
                className="flex items-center rounded-lg border border-[#E5DDD0] bg-[#FAF6EE] p-0.5"
              >
                {(
                  [
                    ['left', 'Left'],
                    ['spread', 'Both'],
                    ['right', 'Right'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setCameraFocus(mode)}
                    className={`min-h-[32px] rounded-md px-2 font-[var(--font-jakarta)] text-[11px] font-medium transition-colors sm:px-2.5 sm:text-[11.5px] ${
                      cameraFocus === mode
                        ? 'bg-[#1B3B2B] text-[#FAF6EE]'
                        : 'text-[#6A594C] hover:text-[#241812]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setCameraFocus(isMobile && isOpen ? 'left' : 'spread');
                setResetCounter((c) => c + 1);
              }}
              aria-label="Reset 3D book angle"
              title="Reset 3D angle"
              className="hidden h-[36px] w-[36px] items-center justify-center rounded-lg border border-[#E5DDD0] bg-white text-[#6A594C] transition-colors hover:border-[#1B3B2B] hover:text-[#1B3B2B] sm:flex"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={
                soundEnabled ? 'Mute page turn sound' : 'Unmute page turn sound'
              }
              title={soundEnabled ? 'Page turn sound on' : 'Page turn sound off'}
              className="flex h-[36px] w-[36px] items-center justify-center rounded-lg border border-[#E5DDD0] bg-white text-[#6A594C] transition-colors hover:border-[#1B3B2B] hover:text-[#1B3B2B]"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#1B3B2B]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ==================== 4. QUICK READ FULL HTML MENU DRAWER (ALL 162 ITEMS AS REAL HTML TEXT) ==================== */}
      {readerModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="TeaStreet Café Full Readable Menu"
          className="fixed inset-0 z-40 flex flex-col bg-white text-[#241812]"
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#EFEAE1] px-4 sm:px-6">
            <div>
              <h2 className="font-[var(--font-editorial-serif)] text-lg font-medium text-[#241812]">
                TeaStreet Café — Complete Menu
              </h2>
              <p className="font-[var(--font-jakarta)] text-[11.5px] text-[#7D6C5F]">
                {book.totalItemCount} selections · Live prices in INR (₹)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#1B3B2B] px-3.5 font-[var(--font-jakarta)] text-xs font-medium text-[#FAF6EE]"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#DFBC72]" aria-hidden="true" />
                <span className="hidden sm:inline">Order on WhatsApp</span>
                <span className="sm:hidden">Order</span>
              </a>
              <button
                type="button"
                onClick={() => setReaderModalOpen(false)}
                aria-label="Return to 3D menu book"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#E2D9C9] px-3 font-[var(--font-jakarta)] text-xs font-medium text-[#241812] hover:border-[#1B3B2B]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>3D Book</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-6">
            <div className="mx-auto flex max-w-[780px] flex-col gap-5">
              {book.pages
                .filter((p) => !p.id.endsWith('-spacer'))
                .map((pg) => (
                  <div
                    key={pg.id}
                    className="overflow-hidden rounded-lg border border-[#E3D9C7] shadow-sm"
                  >
                    <MenuBookPageView
                      page={pg}
                      side="single"
                      shopGroup={shopMap[pg.shopId]}
                      spreadFeaturedPhotos={pg.photo ? [pg.photo.src] : []}
                      onJumpToCategory={(catId) => {
                        setReaderModalOpen(false);
                        handleJumpCategory(catId);
                      }}
                    />
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
