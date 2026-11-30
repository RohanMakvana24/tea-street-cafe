'use client';

import React from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CustomerReview } from '@/lib/data/reviewsData';

interface SectionFourReviewsOverlayProps {
  visible: boolean;
  reviews: CustomerReview[];
  activeIndex: number;
  hoveredIndex: number | null;
  onHoverReview: (index: number | null) => void;
  onSelectReview: (index: number) => void;
  onStepPrevious: () => void;
  onStepNext: () => void;
}

/** Compact restrained 5-star row using lucide-react Star icons */
function RatingStars({ rating }: { rating: number }) {
  return (
    <div
      className="flex items-center gap-0.5"
      aria-label={`${rating} out of 5 stars`}
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`h-3 w-3 ${
            i < rating
              ? 'fill-[#e89c31] text-[#e89c31]'
              : 'fill-transparent text-[#57524b]'
          }`}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

/**
 * Section 04 ("Experience the Vibe") editorial café ambiance & interactive
 * customer review overlay.
 * - Left: Minimal handcrafted editorial display headline over a soft dark scrim
 * - Right (Desktop): Clean dark-charcoal vertical review list with hairline
 *   dividers, hover-to-focus 3D camera preview, and click-to-sync scroll
 * - Bottom (Mobile): Compact tap-controlled review bar preserving full 3D view above
 */
export const SectionFourReviewsOverlay = React.memo(
  function SectionFourReviewsOverlay({
    visible,
    reviews,
    activeIndex,
    hoveredIndex,
    onHoverReview,
    onSelectReview,
    onStepPrevious,
    onStepNext,
  }: SectionFourReviewsOverlayProps) {
  const highlightedIndex = hoveredIndex ?? activeIndex;
  const activeReview = reviews[activeIndex] ?? reviews[0];
  const hasDemoEntries = reviews.some((r) => r.isDemoPlaceholder);

  return (
    <AnimatePresence>
      {visible && (
        <>
          {/* Soft localized dark corner scrims strictly behind left headline & right reviews */}
          <motion.div
            key="section4-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-15 bg-[radial-gradient(ellipse_48%_42%_at_16%_24%,rgba(6,9,14,0.72)_0%,transparent_75%),linear-gradient(270deg,rgba(6,9,14,0.68)_0%,rgba(6,9,14,0.22)_34%,transparent_60%)]"
          />

          {/* Left-Side Editorial Headline Block */}
          <motion.div
            key="section4-left-copy"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed left-6 top-24 z-20 max-w-[330px] sm:left-10 sm:top-28 md:max-w-[410px] lg:left-14"
          >
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-[1px] w-7 bg-[#e89c31]/75" />
              <span className="font-[var(--font-outfit)] text-[11px] font-medium uppercase tracking-[0.26em] text-[#e89c31]">
                EXPERIENCE THE VIBE
              </span>
              <span aria-hidden="true" className="h-[1px] w-7 bg-[#e89c31]/75" />
            </div>

            <h2 className="mt-3 font-[var(--font-outfit)] text-3xl font-semibold leading-[1.1] tracking-[-0.02em] text-[#f9f6f0] drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)] sm:text-4xl lg:text-[44px]">
              Good Food.
              <span className="block">
                Great{' '}
                <span className="relative inline-block">
                  Conversations.
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 left-0 right-1 h-[2px] rounded-full bg-[#e89c31]/85"
                  />
                </span>
              </span>
            </h2>

            <p className="mt-3.5 font-[var(--font-jakarta)] text-xs leading-relaxed text-[#dbd3c7] drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)] sm:text-sm">
              More than a café, it&apos;s a place to make memories.
            </p>
          </motion.div>

          {/* Desktop Right-Side Editorial Customer Reviews Column + Vertical Step Rail */}
          <motion.section
            key="section4-desktop-reviews"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 18 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            aria-label="Customer Reviews"
            className="pointer-events-none fixed right-5 top-1/2 z-20 mt-4 hidden -translate-y-1/2 items-center gap-3 md:flex lg:right-8"
          >
            {/* Editorial Dark Charcoal Review List */}
            <div className="pointer-events-auto w-[360px] rounded-xl border border-white/[0.09] bg-[#0e1015]/[0.94] px-5 py-4 shadow-[0_24px_60px_rgba(0,0,0,0.62)] lg:w-[392px]">
              {/* Header */}
              <div className="border-b border-white/[0.08] pb-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-[var(--font-outfit)] text-[20px] font-semibold tracking-[-0.015em] text-[#f8f5ef]">
                    Customer Reviews
                  </h3>
                  {hasDemoEntries && (
                    <span className="font-[var(--font-jakarta)] text-[10px] font-medium uppercase tracking-[0.12em] text-[#8d877d]">
                      Demo Preview
                    </span>
                  )}
                </div>
                <p className="mt-1 font-[var(--font-jakarta)] text-xs text-[#9b958b]">
                  Loved by our guests, for our food, vibe and experience.
                </p>
              </div>

              {/* Clean Hairline-Separated Review Rows (Hover previews 3D table, Click locks scroll) */}
              <div
                className="divide-y divide-white/[0.08]"
                onMouseLeave={() => onHoverReview(null)}
              >
                {reviews.map((review, idx) => {
                  const isHighlighted = idx === highlightedIndex;
                  const isScrollActive = idx === activeIndex;
                  return (
                    <button
                      key={review.id}
                      type="button"
                      onMouseEnter={() => onHoverReview(idx)}
                      onFocus={() => onHoverReview(idx)}
                      onBlur={() => onHoverReview(null)}
                      onClick={() => onSelectReview(idx)}
                      aria-current={isScrollActive ? 'true' : undefined}
                      className={`group relative block w-full py-3 pl-3 pr-1.5 text-left transition-colors duration-150 focus-visible:outline-none ${
                        isHighlighted
                          ? 'bg-white/[0.045]'
                          : 'hover:bg-white/[0.025]'
                      }`}
                    >
                      {/* Subtle golden-orange vertical accent bar on active/hovered review */}
                      <span
                        aria-hidden="true"
                        className={`absolute bottom-2.5 left-0 top-2.5 w-[2px] rounded-full transition-opacity duration-200 ${
                          isHighlighted ? 'bg-[#e89c31] opacity-100' : 'opacity-0'
                        }`}
                      />

                      <div className="flex items-start gap-3">
                        {/* Refined Initials Avatar */}
                        <div
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-[var(--font-outfit)] text-xs font-semibold transition-colors ${
                            isHighlighted
                              ? 'border-[#e89c31]/55 bg-[#1b1d23] text-[#f5e7cf]'
                              : 'border-white/[0.1] bg-[#16181e] text-[#9b958b]'
                          }`}
                        >
                          {review.initials}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`truncate font-[var(--font-outfit)] text-sm font-medium transition-colors ${
                                isHighlighted
                                  ? 'text-[#f8f5ef]'
                                  : 'text-[#d4cec4]'
                              }`}
                            >
                              {review.reviewerName}
                            </span>
                            <RatingStars rating={review.rating} />
                          </div>

                          <p
                            className={`mt-1 font-[var(--font-jakarta)] text-xs leading-relaxed transition-colors ${
                              isHighlighted
                                ? 'text-[#e3dcd0]'
                                : 'line-clamp-2 text-[#918b81]'
                            }`}
                          >
                            &ldquo;{review.reviewText}&rdquo;
                          </p>

                          {isHighlighted && (
                            <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#837d74]">
                              <span>{review.tableLabel}</span>
                              <span>{review.reviewDate ?? review.source}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {hasDemoEntries && (
                <p className="mt-1 border-t border-white/[0.07] pt-2.5 font-[var(--font-jakarta)] text-[10px] leading-snug text-[#7e786f]">
                  Placeholder entries shown for layout preview. Replace with
                  verified reviews in <code className="text-[#a59f95]">reviewsData.ts</code>.
                </p>
              )}
            </div>

            {/* Minimal Right-Edge Vertical Waypoint Stepper */}
            <div className="pointer-events-auto flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onStepPrevious}
                aria-label="Previous seating review stop"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.14] bg-[#0e1015]/85 text-[#c8c1b7] transition-colors hover:border-[#e89c31]/70 hover:text-[#f8f5ef] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e89c31]"
              >
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <div className="flex flex-col items-center gap-2.5 py-2">
                {reviews.map((review, idx) => {
                  const isCurrent = idx === highlightedIndex;
                  return (
                    <button
                      key={review.id}
                      type="button"
                      onClick={() => onSelectReview(idx)}
                      aria-label={`Jump to review stop ${idx + 1}: ${review.tableLabel}`}
                      className={`h-2 w-2 rounded-full transition-all duration-200 ${
                        isCurrent
                          ? 'scale-125 bg-[#e89c31]'
                          : 'border border-white/35 bg-transparent hover:border-[#e89c31]/70'
                      }`}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onStepNext}
                disabled={activeIndex >= reviews.length - 1}
                aria-label="Next seating review stop"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.14] bg-[#0e1015]/85 text-[#c8c1b7] transition-colors hover:border-[#e89c31]/70 hover:text-[#f8f5ef] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e89c31] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </motion.section>

          {/* Mobile Compact Tap-Driven Bottom Review Bar */}
          <motion.section
            key="section4-mobile-reviews"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.28 }}
            aria-label="Customer Reviews"
            className="pointer-events-none fixed inset-x-0 bottom-0 z-20 md:hidden"
          >
            <div className="pointer-events-auto mx-3 mb-3 rounded-xl border border-white/[0.1] bg-[#0e1015]/[0.96] px-4 py-3.5 shadow-[0_-12px_36px_rgba(0,0,0,0.7)]">
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
                <span className="font-[var(--font-outfit)] text-sm font-semibold text-[#f8f5ef]">
                  Customer Reviews
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onStepPrevious}
                    aria-label="Previous review"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.1] text-[#d4cec4]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onStepNext}
                    disabled={activeIndex >= reviews.length - 1}
                    aria-label="Next review"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-white/[0.1] text-[#d4cec4] disabled:opacity-30"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {activeReview && (
                <div className="mt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-[var(--font-outfit)] text-sm font-medium text-[#f5f1ea]">
                      {activeReview.reviewerName}
                    </span>
                    <RatingStars rating={activeReview.rating} />
                  </div>
                  <p className="mt-1 font-[var(--font-jakarta)] text-xs leading-relaxed text-[#cfc8bc]">
                    &ldquo;{activeReview.reviewText}&rdquo;
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-[var(--font-jakarta)] text-[10px] text-[#888278]">
                      {activeReview.tableLabel} · {activeReview.reviewDate ?? activeReview.source}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {reviews.map((rev, idx) => (
                        <button
                          key={rev.id}
                          type="button"
                          onClick={() => onSelectReview(idx)}
                          aria-label={`Select review ${idx + 1}`}
                          className={`h-1.5 rounded-full transition-all ${
                            idx === activeIndex
                              ? 'w-4 bg-[#e89c31]'
                              : 'w-1.5 bg-white/25'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
});
