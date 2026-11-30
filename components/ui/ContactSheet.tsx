'use client';

import React, { useState } from 'react';
import {
  X,
  Phone,
  MessageCircle,
  MapPin,
  Navigation,
  Copy,
  Check,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TEASTREET_LOCATION } from '@/lib/data/locationData';

export type ContactMode = 'call' | 'whatsapp' | 'location' | null;

interface ContactSheetProps {
  mode: ContactMode;
  onClose: () => void;
  onEnterCourtyard: () => void;
}

const PHONE_DISPLAY = TEASTREET_LOCATION.phoneDisplay;
const PHONE_HREF = TEASTREET_LOCATION.phoneHref;
const WHATSAPP_HREF = TEASTREET_LOCATION.whatsappHref;

/**
 * Clean dark architectural contact / visit sheet so Call Us, Order on WhatsApp,
 * and Location buttons all deliver real, working user actions inside an iframe.
 */
export function ContactSheet({
  mode,
  onClose,
  onEnterCourtyard,
}: ContactSheetProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(PHONE_DISPLAY);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AnimatePresence>
      {mode && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 px-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="teastreet-dialog-title"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#f4a835]/30 bg-[#0b101b] p-6 text-[#f7f2e8] shadow-[0_24px_60px_rgba(0,0,0,0.7)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="teastreet-dialog-title"
                  className="font-[var(--font-outfit)] text-lg font-semibold text-[#fff7ea]"
                >
                  {mode === 'call' && 'Call TeaStreet Café'}
                  {mode === 'whatsapp' && 'Order on WhatsApp'}
                  {mode === 'location' && 'Visit Our Open-Air Courtyard'}
                </h2>
                <p className="mt-1 font-[var(--font-jakarta)] text-xs text-[#b8b0a3]">
                  {TEASTREET_LOCATION.shortAddress}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#cfc6b8] transition-colors hover:bg-white/5 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {mode === 'call' && (
              <div className="mt-5 space-y-4">
                <p className="font-[var(--font-jakarta)] text-sm leading-relaxed text-[#d7cfc2]">
                  Call our courtyard counter for table inquiries, group chai
                  orders, or fresh takeaway pickup.
                </p>
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#121927] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Phone className="h-4 w-4 text-[#f4a835]" aria-hidden="true" />
                    <span className="font-mono text-sm font-medium tabular-nums text-[#fff6e8]">
                      {PHONE_DISPLAY}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPhone}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1 text-xs font-medium text-[#e5dccf] transition-colors hover:border-[#f4a835]/50 hover:text-white"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#f4a835]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <a
                  href={PHONE_HREF}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#f4a835] font-[var(--font-jakarta)] text-sm font-semibold text-[#14100a] transition-colors hover:bg-[#ffba4d]"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  <span>Dial Now</span>
                </a>
              </div>
            )}

            {mode === 'whatsapp' && (
              <div className="mt-5 space-y-4">
                <p className="font-[var(--font-jakarta)] text-sm leading-relaxed text-[#d7cfc2]">
                  Order directly from all three TeaStreet counters — Tea &amp;
                  Coffee, Pizza &amp; Snacks, and Burgers &amp; More — freshly
                  prepared for courtyard pickup or delivery.
                </p>
                <div className="rounded-xl border border-white/10 bg-[#121927] p-4 text-xs text-[#cfc6b8]">
                  <p className="font-medium text-[#ffcf78]">Popular Tonight</p>
                  <p className="mt-1.5 leading-relaxed">
                    Masala Chai · Cold Coffee · Wood-Fired Pizza · Grilled
                    Sandwiches &amp; Burgers
                  </p>
                </div>
                <a
                  href={WHATSAPP_HREF}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#f4a835] font-[var(--font-jakarta)] text-sm font-semibold text-[#14100a] transition-colors hover:bg-[#ffba4d]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Continue to WhatsApp</span>
                </a>
              </div>
            )}

            {mode === 'location' && (
              <div className="mt-5 space-y-4">
                <div className="space-y-3 rounded-xl border border-white/10 bg-[#121927] p-4 text-sm text-[#ded6c8]">
                  <div className="flex items-start gap-3">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#f4a835]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-medium text-[#fff7ea]">
                        {TEASTREET_LOCATION.name}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#b8b0a3]">
                        {TEASTREET_LOCATION.fullAddress}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-2.5">
                  <a
                    href={TEASTREET_LOCATION.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#f4a835] font-[var(--font-jakarta)] text-sm font-semibold text-[#14100a] transition-colors hover:bg-[#ffba4d]"
                  >
                    <Navigation className="h-4 w-4" aria-hidden="true" />
                    <span>Get Directions on Google Maps</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEnterCourtyard();
                    }}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-transparent font-[var(--font-jakarta)] text-xs font-medium text-[#e5dccf] transition-colors hover:border-[#f4a835]/50 hover:text-white"
                  >
                    <span>Step Inside 3D Courtyard</span>
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
