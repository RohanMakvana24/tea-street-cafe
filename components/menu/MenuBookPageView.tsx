'use client';

import React from 'react';
import Image from 'next/image';
import { MapPin, MessageCircle, Phone } from 'lucide-react';
import {
  MenuBookPage,
  getMatchedDishImage,
} from '@/lib/menu/bookPagination';
import { MenuItem, ShopMenuGroup } from '@/lib/data/menuData';
import { TEASTREET_LOCATION } from '@/lib/data/locationData';

interface MenuBookPageViewProps {
  page: MenuBookPage;
  side: 'left' | 'right' | 'single';
  shopGroup?: ShopMenuGroup;
  spreadFeaturedPhotos: string[];
  prioritizeHero?: boolean;
  onJumpToCategory?: (categoryId: string) => void;
}

const CHAPTER_ROMAN = ['I', 'II', 'III', 'IV'];

function EditorialMenuItemRow({
  item,
  showDishThumb,
}: {
  item: MenuItem;
  showDishThumb: string | null;
}) {
  const details: string[] = [];
  if (item.description) details.push(item.description);
  if (item.servingSize) details.push(item.servingSize);

  return (
    <li className="border-b border-[#E7DEC9]/75 py-2.5 last:border-b-0">
      <div className="flex items-start gap-3">
        {showDishThumb && (
          <div className="relative mt-0.5 h-[40px] w-[52px] shrink-0 overflow-hidden rounded-[3px] border border-[#DFD4BF] bg-[#EDE5D6]">
            <Image
              src={showDishThumb}
              alt={item.name}
              fill
              sizes="52px"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-[var(--font-jakarta)] text-[14.5px] font-medium leading-snug text-[#241812] sm:text-[15px]">
              {item.name}
            </span>
            <span className="shrink-0 font-[var(--font-jakarta)] text-[14.5px] font-semibold tabular-nums tracking-[-0.01em] text-[#241812] sm:text-[15px]">
              ₹{item.price}
            </span>
          </div>

          {(details.length > 0 || item.isJain) && (
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-[var(--font-jakarta)] text-[12px] leading-relaxed text-[#6E5C4F]">
              {details.length > 0 && <span>{details.join(' · ')}</span>}
              {item.isJain && (
                <>
                  {details.length > 0 && (
                    <span aria-hidden="true" className="text-[#B7A994]">
                      ·
                    </span>
                  )}
                  <span className="font-medium tracking-[0.02em] text-[#1E5338]">
                    Jain
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

export function MenuBookPageView({
  page,
  side,
  shopGroup,
  spreadFeaturedPhotos,
  prioritizeHero = false,
  onJumpToCategory,
}: MenuBookPageViewProps) {
  const isRightPage = side === 'right';
  const isLeftPage = side === 'left';

  const placePhotoAtBottom = page.kind === 'photo-and-menu' && isRightPage;
  const usedThumbsOnPage = new Set<string>(spreadFeaturedPhotos);

  return (
    <article
      aria-label={`${page.shopName}, page ${page.pageNumber}`}
      className={`relative flex flex-col justify-between bg-[#FAF6EE] px-5 py-6 text-[#241812] sm:px-8 sm:py-8 lg:min-h-[710px] lg:px-9 lg:py-9 ${
        isLeftPage ? 'lg:border-r lg:border-[#DFD5C2]/90' : ''
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(116,92,64,0.06) 0.75px, transparent 0.75px), linear-gradient(180deg, rgba(255,253,248,0.45) 0%, rgba(240,231,214,0.22) 100%)',
          backgroundSize: '18px 18px, 100% 100%',
        }}
      />

      {isLeftPage && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-10 bg-gradient-to-l from-[#241812]/[0.075] via-[#241812]/[0.025] to-transparent lg:block"
        />
      )}
      {isRightPage && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 hidden w-10 bg-gradient-to-r from-[#241812]/[0.065] via-[#241812]/[0.02] to-transparent lg:block"
        />
      )}

      <header className="relative z-10 flex items-center justify-between border-b border-[#E3D9C6] pb-3 text-[11px] uppercase tracking-[0.18em] text-[#7D6C5F]">
        <span className="truncate font-[var(--font-jakarta)] font-medium">
          {page.kind === 'colophon' ? 'TeaStreet Café' : page.shopName}
        </span>
        <span className="shrink-0 font-[var(--font-jakarta)] tabular-nums text-[#8A796B]">
          {String(page.pageNumber).padStart(2, '0')}
        </span>
      </header>

      <div className="relative z-10 flex flex-1 flex-col pt-5">
        {page.kind === 'chapter-photo' && (
          <div className="flex flex-1 flex-col justify-between gap-5">
            <div>
              <p className="font-[var(--font-jakarta)] text-[11px] font-medium uppercase tracking-[0.24em] text-[#1B3B2B]">
                Chapter {CHAPTER_ROMAN[page.shopIndex] ?? page.shopIndex + 1}
              </p>
              <h2 className="mt-2 font-[var(--font-editorial-serif)] text-[32px] font-medium leading-[1.1] tracking-[-0.015em] text-[#241812] sm:text-[38px]">
                {page.shopName}
              </h2>
              <p className="mt-2 font-[var(--font-editorial-serif)] text-[15px] italic leading-relaxed text-[#6B594D]">
                {page.shopSubtitle}
              </p>
            </div>

            {page.photo && (
              <figure className="my-1">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[4px] border border-[#E2D8C5] bg-[#EAE2D3]">
                  <Image
                    src={page.photo.src}
                    alt={page.photo.alt}
                    fill
                    priority={prioritizeHero}
                    loading={prioritizeHero ? 'eager' : 'lazy'}
                    sizes="(max-width: 1024px) 100vw, 520px"
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                </div>
                <figcaption className="mt-2.5 font-[var(--font-editorial-serif)] text-[12.5px] italic leading-relaxed text-[#6E5C4F]">
                  {page.photo.caption}
                </figcaption>
              </figure>
            )}

            {shopGroup && shopGroup.categories.length > 0 && (
              <div className="border-t border-[#E3D9C6] pt-4">
                <p className="font-[var(--font-jakarta)] text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7F6E61]">
                  In this chapter
                </p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
                  {shopGroup.categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onJumpToCategory?.(cat.id)}
                      className="font-[var(--font-jakarta)] text-[12.5px] text-[#3F2E24] transition-colors hover:text-[#1B3B2B] hover:underline hover:underline-offset-4"
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {(page.kind === 'photo-and-menu' || page.kind === 'menu-only') && (
          <div className="flex flex-1 flex-col justify-between gap-6">
            {page.photo && !placePhotoAtBottom && (
              <figure>
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[4px] border border-[#E2D8C5] bg-[#EAE2D3] sm:aspect-[16/9.5]">
                  <Image
                    src={page.photo.src}
                    alt={page.photo.alt}
                    fill
                    loading="lazy"
                    sizes="(max-width: 1024px) 100vw, 520px"
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                </div>
                <figcaption className="mt-2 font-[var(--font-editorial-serif)] text-[12px] italic leading-relaxed text-[#6E5C4F]">
                  {page.photo.caption}
                </figcaption>
              </figure>
            )}

            <div className="flex flex-1 flex-col gap-6">
              {page.sections.map((section, idx) => (
                <section
                  key={`${section.categoryId}-${section.isContinuation ? 'cont' : 'start'}-${idx}`}
                  aria-label={section.categoryName}
                >
                  <div className="flex items-baseline justify-between gap-3 border-b border-[#241812]/18 pb-1.5">
                    <h3 className="font-[var(--font-editorial-serif)] text-[22px] font-medium leading-tight tracking-[-0.01em] text-[#241812] sm:text-[24px]">
                      {section.categoryName}
                    </h3>
                    {section.isContinuation && (
                      <span className="shrink-0 font-[var(--font-editorial-serif)] text-[12px] italic text-[#7B6A5C]">
                        Continued
                      </span>
                    )}
                  </div>

                  <ul className="mt-1.5 list-none">
                    {section.items.map((item) => {
                      let matchedThumb: string | null = null;
                      if (page.kind === 'menu-only') {
                        const candidate = getMatchedDishImage(item.name);
                        if (candidate && !usedThumbsOnPage.has(candidate)) {
                          matchedThumb = candidate;
                          usedThumbsOnPage.add(candidate);
                        }
                      }
                      return (
                        <EditorialMenuItemRow
                          key={item.id}
                          item={item}
                          showDishThumb={matchedThumb}
                        />
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>

            {page.photo && placePhotoAtBottom && (
              <figure className="pt-1">
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[4px] border border-[#E2D8C5] bg-[#EAE2D3] sm:aspect-[16/9.5]">
                  <Image
                    src={page.photo.src}
                    alt={page.photo.alt}
                    fill
                    loading="lazy"
                    sizes="(max-width: 1024px) 100vw, 520px"
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                </div>
                <figcaption className="mt-2 font-[var(--font-editorial-serif)] text-[12px] italic leading-relaxed text-[#6E5C4F]">
                  {page.photo.caption}
                </figcaption>
              </figure>
            )}
          </div>
        )}

        {page.kind === 'colophon' && (
          <div className="my-auto flex flex-col items-center py-8 text-center">
            <span className="font-[var(--font-jakarta)] text-[10px] font-semibold uppercase tracking-[0.26em] text-[#1B3B2B]">
              Freshly Prepared to Order
            </span>
            <h2 className="mt-3 font-[var(--font-editorial-serif)] text-[28px] font-medium leading-tight text-[#241812] sm:text-[32px]">
              TeaStreet Café
            </h2>
            <div
              aria-hidden="true"
              className="my-5 h-[1px] w-12 bg-[#D3C6B1]"
            />
            <p className="max-w-[320px] font-[var(--font-editorial-serif)] text-[15px] italic leading-relaxed text-[#5F4E42]">
              Every cup of chai is steeped fresh and every dish is cooked to
              order. Items marked{' '}
              <span className="font-medium not-italic text-[#1E5338]">Jain</span>{' '}
              are prepared without onion or garlic upon request.
            </p>

            <div className="mt-7 flex flex-col items-center gap-2 font-[var(--font-jakarta)] text-[12.5px] text-[#6B594D]">
              <p className="flex max-w-[300px] items-start justify-center gap-1.5">
                <MapPin
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B3B2B]"
                  aria-hidden="true"
                />
                <span>{TEASTREET_LOCATION.shortAddress}</span>
              </p>
              <a
                href={TEASTREET_LOCATION.phoneHref}
                className="inline-flex items-center gap-1.5 text-[#241812] hover:text-[#1B3B2B] hover:underline"
              >
                <Phone
                  className="h-3.5 w-3.5 text-[#1B3B2B]"
                  aria-hidden="true"
                />
                <span>{TEASTREET_LOCATION.phoneDisplay}</span>
              </a>
            </div>

            <a
              href={TEASTREET_LOCATION.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-7 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#1B3B2B] px-5 font-[var(--font-jakarta)] text-[13px] font-medium text-[#FAF6EE] transition-colors hover:bg-[#132C20]"
            >
              <MessageCircle
                className="h-4 w-4 text-[#DFBC72]"
                aria-hidden="true"
              />
              <span>Order on WhatsApp</span>
            </a>
          </div>
        )}
      </div>

      <footer className="relative z-10 mt-6 flex items-center justify-between border-t border-[#E6DCCB] pt-3 font-[var(--font-jakarta)] text-[10.5px] text-[#8B7A6C]">
        <span>All prices in INR (₹)</span>
        <span>Jain preparation where noted</span>
      </footer>
    </article>
  );
}
