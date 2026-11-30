'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Moon, Sun, Sunset } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  environmentController,
  type TimeOfDayMode,
  useTimeOfDay,
} from '@/lib/three/environmentSystem';

const MODE_OPTIONS: Array<{
  id: TimeOfDayMode;
  label: string;
  tooltip: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'day', label: 'Day', tooltip: 'Daytime sunlight', Icon: Sun },
  { id: 'sunset', label: 'Sunset', tooltip: 'Golden hour sunset', Icon: Sunset },
  { id: 'night', label: 'Night', tooltip: 'Evening ambience', Icon: Moon },
];

interface TimeOfDaySwitcherProps {
  /** Compact mobile button that expands into the 3-mode selector */
  compact?: boolean;
}

/**
 * Minimal charcoal & amber real-time 3D Time-of-Day Switcher (Day / Sunset / Night).
 * - Zero backdrop-blur over WebGL; uses refined dark charcoal surface + hairline border
 * - Smooth animated active indicator via motion layoutId
 * - Full keyboard navigation (ArrowLeft / ArrowRight), ARIA radiogroup semantics & touch support
 */
export const TimeOfDaySwitcher = React.memo(function TimeOfDaySwitcher({
  compact = false,
}: TimeOfDaySwitcherProps) {
  const mode = useTimeOfDay();
  const [expanded, setExpanded] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const activeOption =
    MODE_OPTIONS.find((opt) => opt.id === mode) ?? MODE_OPTIONS[2];
  const ActiveIcon = activeOption.Icon;

  // Close mobile compact popover on outside tap or Escape
  useEffect(() => {
    if (!compact || !expanded) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setExpanded(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [compact, expanded]);

  const handleSelect = (next: TimeOfDayMode) => {
    environmentController.setMode(next);
    if (compact) setExpanded(false);
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = MODE_OPTIONS[(idx + 1) % MODE_OPTIONS.length];
      handleSelect(next.id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev =
        MODE_OPTIONS[(idx - 1 + MODE_OPTIONS.length) % MODE_OPTIONS.length];
      handleSelect(prev.id);
    }
  };

  if (compact) {
    return (
      <div ref={popoverRef} className="relative">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-haspopup="true"
          aria-label={`Time of day: ${activeOption.label}. Tap to switch lighting`}
          title={`Lighting: ${activeOption.label}`}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0a101d]/88 px-2.5 text-[#f4a835] transition-colors hover:border-[#f4a835]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a835]"
        >
          <ActiveIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-[var(--font-jakarta)] text-[11px] font-medium text-[#f5efe4]">
            {activeOption.label}
          </span>
        </button>

        <AnimatePresence>
          {expanded && (
            <motion.div
              role="radiogroup"
              aria-label="Choose café time of day"
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-0 top-12 z-40 flex items-center gap-1 rounded-xl border border-white/[0.12] bg-[#0b0f18]/[0.96] p-1 shadow-[0_14px_36px_rgba(0,0,0,0.65)]"
            >
              {MODE_OPTIONS.map((opt, idx) => {
                const Icon = opt.Icon;
                const isActive = opt.id === mode;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    aria-label={`${opt.label} mode — ${opt.tooltip}`}
                    onClick={() => handleSelect(opt.id)}
                    onKeyDown={(e) => handleKeyDown(e, idx)}
                    className={`relative flex h-10 items-center gap-1.5 rounded-lg px-3 font-[var(--font-jakarta)] text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a835] ${
                      isActive
                        ? 'bg-[#f4a835] text-[#14100a]'
                        : 'text-[#d8d0c3] hover:bg-white/[0.06] hover:text-[#fff7ea]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Choose café time of day"
      className="inline-flex items-center rounded-full border border-white/[0.12] bg-[#090e18]/[0.86] p-[3px] shadow-[0_6px_22px_rgba(0,0,0,0.36)]"
    >
      {MODE_OPTIONS.map((opt, idx) => {
        const Icon = opt.Icon;
        const isActive = opt.id === mode;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={`${opt.label} mode — ${opt.tooltip}`}
            title={`${opt.label} — ${opt.tooltip}`}
            onClick={() => handleSelect(opt.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`group relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f4a835] ${
              isActive
                ? 'text-[#14100a]'
                : 'text-[#cfc7ba] hover:text-[#fff6e6]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="teastreet-tod-active"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-[#f4a835] shadow-[0_2px_10px_rgba(244,168,53,0.42)]"
                aria-hidden="true"
              />
            )}
            <Icon
              className={`relative z-10 h-3.5 w-3.5 transition-transform duration-200 ${
                isActive ? 'scale-105' : 'group-hover:scale-110'
              }`}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
});
