'use client';

import * as THREE from 'three';
import {
  MenuBookPage,
  PhysicalSheetFace,
  getMatchedDishImage,
} from './bookPagination';
import { ShopId, ShopMenuGroup } from '@/lib/data/menuData';
import { TEASTREET_LOCATION } from '@/lib/data/locationData';

export const BOOK_TEXTURE_ASPECT = 1.28 / 1.71;

const CHAPTER_ROMAN = ['I', 'II', 'III', 'IV'];

/** Shared cache of decoded HTMLImageElements for all /images/menu/*.jpg photos */
const imageCache = new Map<string, HTMLImageElement>();
const imagePending = new Map<string, Promise<HTMLImageElement | null>>();

export function loadMenuPhoto(src: string): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const existing = imageCache.get(src);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  const inFlight = imagePending.get(src);
  if (inFlight) return inFlight;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      imageCache.set(src, img);
      imagePending.delete(src);
      resolve(img);
    };
    img.onerror = () => {
      imagePending.delete(src);
      resolve(null);
    };
    img.src = src;
  });

  imagePending.set(src, promise);
  return promise;
}

function getFontFamily(kind: 'serif' | 'sans'): string {
  if (typeof window !== 'undefined') {
    if (document.fonts) {
      for (const face of document.fonts) {
        if (face.status !== 'loaded') continue;
        const fam = face.family.replace(/['"]/g, '');
        if (kind === 'serif' && /playfair/i.test(fam)) {
          return `"${fam}", Georgia, "Times New Roman", serif`;
        }
        if (kind === 'sans' && /jakarta/i.test(fam)) {
          return `"${fam}", -apple-system, BlinkMacSystemFont, sans-serif`;
        }
      }
    }
    const rootStyle = getComputedStyle(document.documentElement);
    const bodyStyle = getComputedStyle(document.body);
    if (kind === 'serif') {
      const wrapper = document.querySelector('[class*="__variable_"]');
      const serifVar =
        (wrapper ? getComputedStyle(wrapper).getPropertyValue('--font-editorial-serif').trim() : '') ||
        rootStyle.getPropertyValue('--font-editorial-serif').trim() ||
        bodyStyle.getPropertyValue('--font-editorial-serif').trim();
      if (serifVar) return `${serifVar}, Georgia, "Times New Roman", serif`;
      return '"Playfair Display", Georgia, "Times New Roman", serif';
    }
    const sansVar =
      rootStyle.getPropertyValue('--font-jakarta').trim() ||
      bodyStyle.getPropertyValue('--font-jakarta').trim();
    if (sansVar) return `${sansVar}, -apple-system, BlinkMacSystemFont, sans-serif`;
  }
  return kind === 'serif'
    ? 'Georgia, "Times New Roman", serif'
    : 'system-ui, -apple-system, sans-serif';
}

/** Draws an image using CSS object-fit: cover cropping inside an editorial matted frame */
function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  withMatShadow = true
) {
  if (withMatShadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(28, 18, 12, 0.18)';
    ctx.shadowBlur = Math.max(12, w * 0.024);
    ctx.shadowOffsetY = Math.max(4, w * 0.008);
    ctx.fillStyle = '#FDFBF6';
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, w + 8, h + 8, radius + 3);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();

  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);

  // Subtle warm edge depth so photograph feels printed on fine art stock
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(20, 14, 10, 0.03)');
  grad.addColorStop(0.8, 'rgba(20, 14, 10, 0)');
  grad.addColorStop(1, 'rgba(20, 14, 10, 0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  // Refined antique-gold & parchment frame border
  ctx.save();
  ctx.strokeStyle = '#C9B596';
  ctx.lineWidth = Math.max(1.8, w * 0.0024);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.stroke();
  ctx.restore();
}

/** Word-wraps text cleanly within maxWidth, returning final baseline Y */
function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.split(/\s+/);
  let line = '';
  let linesDrawn = 0;
  let cursorY = y;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      linesDrawn++;
      if (linesDrawn >= maxLines) {
        ctx.fillText(`${line}…`, x, cursorY);
        return cursorY + lineHeight;
      }
      ctx.fillText(line, x, cursorY);
      cursorY += lineHeight;
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

/** Draws subtle forest-green woven linen background shared by front & back hardcovers */
function paintLinenCoverBase(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  isBackCover: boolean
) {
  // Deep forest-green bookcloth gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#1D3F2E');
  bg.addColorStop(0.5, '#183627');
  bg.addColorStop(1, '#122A1E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Fine woven bookcloth linen crosshatch
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.032)';
  ctx.lineWidth = 1;
  const step = Math.max(4, Math.round(W / 210));
  for (let y = 0; y < H; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  for (let x = 0; x < W; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  ctx.restore();

  // Spine groove & hinge shading (left on front cover, right on back cover)
  const spineW = W * 0.078;
  if (!isBackCover) {
    const spineGrad = ctx.createLinearGradient(0, 0, spineW, 0);
    spineGrad.addColorStop(0, 'rgba(6, 16, 11, 0.72)');
    spineGrad.addColorStop(0.65, 'rgba(10, 24, 17, 0.25)');
    spineGrad.addColorStop(1, 'rgba(10, 24, 17, 0)');
    ctx.fillStyle = spineGrad;
    ctx.fillRect(0, 0, spineW, H);

    // Debossed hinge crease line
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(W * 0.062, 0, Math.max(2, W * 0.003), H);
    ctx.fillStyle = 'rgba(255, 244, 214, 0.08)';
    ctx.fillRect(W * 0.062 + Math.max(2, W * 0.003), 0, Math.max(1.5, W * 0.002), H);
  } else {
    const spineGrad = ctx.createLinearGradient(W, 0, W - spineW, 0);
    spineGrad.addColorStop(0, 'rgba(6, 16, 11, 0.72)');
    spineGrad.addColorStop(0.65, 'rgba(10, 24, 17, 0.25)');
    spineGrad.addColorStop(1, 'rgba(10, 24, 17, 0)');
    ctx.fillStyle = spineGrad;
    ctx.fillRect(W - spineW, 0, spineW, H);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(W - W * 0.064, 0, Math.max(2, W * 0.003), H);
  }

  // Subtle gold foil frame with corner ornaments
  const padL = isBackCover ? W * 0.075 : W * 0.115;
  const padR = isBackCover ? W * 0.115 : W * 0.075;
  const padY = H * 0.062;
  const fx = padL;
  const fy = padY;
  const fw = W - padL - padR;
  const fh = H - padY * 2;

  const goldGrad = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
  goldGrad.addColorStop(0, '#E9CC87');
  goldGrad.addColorStop(0.45, '#D7B265');
  goldGrad.addColorStop(0.8, '#ECCF8C');
  goldGrad.addColorStop(1, '#C59C4E');

  ctx.save();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = Math.max(2, W * 0.0028);
  ctx.strokeRect(fx, fy, fw, fh);

  const inset = W * 0.015;
  ctx.strokeStyle = 'rgba(223, 188, 114, 0.48)';
  ctx.lineWidth = Math.max(1, W * 0.0014);
  ctx.strokeRect(fx + inset, fy + inset, fw - inset * 2, fh - inset * 2);

  // Delicate geometric corner brackets
  const corner = W * 0.036;
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = Math.max(2, W * 0.0024);
  const corners: Array<[number, number, number, number]> = [
    [fx, fy, 1, 1],
    [fx + fw, fy, -1, 1],
    [fx, fy + fh, 1, -1],
    [fx + fw, fy + fh, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * inset * 2, cy + dy * corner);
    ctx.lineTo(cx + dx * corner, cy + dy * corner);
    ctx.lineTo(cx + dx * corner, cy + dy * inset * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Paints the Forest-Green Linen Hardcover Front with Warm Gold Foil Lettering */
export function paintFrontCoverCanvas(
  canvas: HTMLCanvasElement,
  totalChapters: number,
  totalItems: number
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const serif = getFontFamily('serif');
  const sans = getFontFamily('sans');

  paintLinenCoverBase(ctx, W, H, false);

  const centerX = W * 0.52;
  const goldGrad = ctx.createLinearGradient(W * 0.2, H * 0.25, W * 0.8, H * 0.72);
  goldGrad.addColorStop(0, '#F0D79A');
  goldGrad.addColorStop(0.5, '#DFBC72');
  goldGrad.addColorStop(1, '#C79F52');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top eyebrow
  ctx.fillStyle = 'rgba(233, 204, 135, 0.82)';
  ctx.font = `500 ${Math.round(W * 0.022)}px ${sans}`;
  ctx.fillText('R A J K O T   ·   E S T .   C A F É', centerX, H * 0.145);

  // Hairline rule under eyebrow
  ctx.strokeStyle = 'rgba(223, 188, 114, 0.52)';
  ctx.lineWidth = Math.max(1.5, W * 0.0018);
  ctx.beginPath();
  ctx.moveTo(centerX - W * 0.06, H * 0.18);
  ctx.lineTo(centerX + W * 0.06, H * 0.18);
  ctx.stroke();

  // Minimalist Botanical Tea-Leaf Gold Crest
  ctx.save();
  ctx.translate(centerX, H * 0.305);
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = Math.max(2, W * 0.0024);
  const r = W * 0.044;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.15);
  ctx.quadraticCurveTo(r * 0.95, -r * 0.1, 0, r * 1.05);
  ctx.quadraticCurveTo(-r * 0.95, -r * 0.1, 0, -r * 1.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.75);
  ctx.lineTo(0, r * 1.25);
  ctx.stroke();
  ctx.restore();

  // Main Gold Foil Title: TeaStreet Café
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
  ctx.shadowBlur = W * 0.012;
  ctx.shadowOffsetY = W * 0.003;
  ctx.fillStyle = goldGrad;
  ctx.font = `600 ${Math.round(W * 0.088)}px ${serif}`;
  ctx.fillText('TeaStreet Café', centerX, H * 0.445);
  ctx.restore();

  // Center Diamond Ornamental Divider
  ctx.save();
  ctx.strokeStyle = 'rgba(223, 188, 114, 0.65)';
  ctx.lineWidth = Math.max(1.5, W * 0.0018);
  ctx.beginPath();
  ctx.moveTo(centerX - W * 0.16, H * 0.515);
  ctx.lineTo(centerX - W * 0.028, H * 0.515);
  ctx.moveTo(centerX + W * 0.028, H * 0.515);
  ctx.lineTo(centerX + W * 0.16, H * 0.515);
  ctx.stroke();

  ctx.translate(centerX, H * 0.515);
  ctx.rotate(Math.PI / 4);
  const d = W * 0.011;
  ctx.strokeRect(-d / 2, -d / 2, d, d);
  ctx.restore();

  // Wide-tracked MENU lettering
  ctx.fillStyle = '#E8CA84';
  ctx.font = `600 ${Math.round(W * 0.036)}px ${sans}`;
  ctx.fillText('M   E   N   U', centerX, H * 0.578);

  // Subtle editorial subtitle
  ctx.fillStyle = 'rgba(232, 202, 132, 0.76)';
  ctx.font = `italic 400 ${Math.round(W * 0.029)}px ${serif}`;
  ctx.fillText('Chai · Coffee · Snacks · Pizza · Burgers', centerX, H * 0.642);

  // Bottom gold details
  ctx.fillStyle = 'rgba(232, 202, 132, 0.78)';
  ctx.font = `500 ${Math.round(W * 0.02)}px ${sans}`;
  ctx.fillText('M A H I L A   C O L L E G E   C H O W K', centerX, H * 0.835);

  ctx.fillStyle = 'rgba(232, 202, 132, 0.56)';
  ctx.font = `400 ${Math.round(W * 0.019)}px ${sans}`;
  ctx.fillText(
    `${totalChapters} Chapters  ·  ${totalItems} Fresh Selections`,
    centerX,
    H * 0.872
  );
}

/** Paints matching procedural roughness map so gold foil catches real specular studio sheen */
export function paintCoverRoughnessCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const serif = getFontFamily('serif');
  const sans = getFontFamily('sans');

  // Matte woven cloth base (~0.84 roughness = #D6D6D6)
  ctx.fillStyle = '#D6D6D6';
  ctx.fillRect(0, 0, W, H);

  // Subtle cloth weave variation
  ctx.strokeStyle = '#C4C4C4';
  ctx.lineWidth = 1;
  const step = Math.max(4, Math.round(W / 180));
  for (let y = 0; y < H; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Smooth glossy gold foil regions (~0.22 roughness = #383838)
  const padL = W * 0.115;
  const padR = W * 0.075;
  const padY = H * 0.062;
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = Math.max(4, W * 0.005);
  ctx.strokeRect(padL, padY, W - padL - padR, H - padY * 2);

  const centerX = W * 0.52;
  ctx.fillStyle = '#353535';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(W * 0.088)}px ${serif}`;
  ctx.fillText('TeaStreet Café', centerX, H * 0.445);
  ctx.font = `600 ${Math.round(W * 0.036)}px ${sans}`;
  ctx.fillText('M   E   N   U', centerX, H * 0.578);
}

/** Paints the Forest-Green Linen Back Cover */
export function paintBackCoverCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const serif = getFontFamily('serif');
  const sans = getFontFamily('sans');

  paintLinenCoverBase(ctx, W, H, true);

  const centerX = W * 0.48;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Monogram emblem circle
  ctx.save();
  ctx.strokeStyle = 'rgba(223, 188, 114, 0.72)';
  ctx.lineWidth = Math.max(2, W * 0.0024);
  ctx.beginPath();
  ctx.arc(centerX, H * 0.35, W * 0.088, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#E6C77E';
  ctx.font = `600 ${Math.round(W * 0.068)}px ${serif}`;
  ctx.fillText('TS', centerX, H * 0.354);
  ctx.restore();

  ctx.fillStyle = '#E6C77E';
  ctx.font = `500 ${Math.round(W * 0.056)}px ${serif}`;
  ctx.fillText('TeaStreet Café', centerX, H * 0.485);

  ctx.fillStyle = 'rgba(232, 202, 132, 0.74)';
  ctx.font = `italic 400 ${Math.round(W * 0.028)}px ${serif}`;
  ctx.fillText('Brewed fresh, served warm.', centerX, H * 0.542);

  // Subtle gold divider
  ctx.strokeStyle = 'rgba(223, 188, 114, 0.48)';
  ctx.lineWidth = Math.max(1.5, W * 0.0018);
  ctx.beginPath();
  ctx.moveTo(centerX - W * 0.09, H * 0.595);
  ctx.lineTo(centerX + W * 0.09, H * 0.595);
  ctx.stroke();

  ctx.fillStyle = 'rgba(232, 202, 132, 0.78)';
  ctx.font = `400 ${Math.round(W * 0.023)}px ${sans}`;
  drawWrappedText(
    ctx,
    TEASTREET_LOCATION.fullAddress,
    centerX,
    H * 0.655,
    W * 0.62,
    H * 0.032,
    3
  );

  ctx.fillStyle = '#E6C77E';
  ctx.font = `600 ${Math.round(W * 0.027)}px ${sans}`;
  ctx.fillText(TEASTREET_LOCATION.phoneDisplay, centerX, H * 0.778);

  ctx.fillStyle = 'rgba(232, 202, 132, 0.62)';
  ctx.font = `400 ${Math.round(W * 0.02)}px ${sans}`;
  ctx.fillText('Jain preparation available on marked selections', centerX, H * 0.84);
}

/** Paints warm ivory cotton paper base with subtle spine gutter shadow, fine fibers & editorial border frame */
function paintIvoryPaperBase(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  side: 'left' | 'right'
) {
  // Rich warm ivory cotton rag paper gradient (never washes out to harsh white under 3D light)
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#FBF6EB');
  grad.addColorStop(0.55, '#F8F1E3');
  grad.addColorStop(1, '#F1E7D3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle organic paper speckles (deterministic pseudo-random so frames never flicker)
  ctx.save();
  ctx.fillStyle = 'rgba(116, 88, 60, 0.038)';
  let seed = side === 'left' ? 1337 : 7331;
  for (let i = 0; i < 460; i++) {
    seed = (seed * 16807) % 2147483647;
    const rx = (seed % 1000) / 1000;
    seed = (seed * 16807) % 2147483647;
    const ry = (seed % 1000) / 1000;
    ctx.fillRect(rx * W, ry * H, 2, 2);
  }
  ctx.restore();

  // Inner book-binding spine shadow (right edge for left page, left edge for right page)
  const gutterW = W * 0.088;
  if (side === 'left') {
    const g = ctx.createLinearGradient(W, 0, W - gutterW, 0);
    g.addColorStop(0, 'rgba(34, 22, 14, 0.16)');
    g.addColorStop(0.35, 'rgba(34, 22, 14, 0.055)');
    g.addColorStop(1, 'rgba(34, 22, 14, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(W - gutterW, 0, gutterW, H);
  } else {
    const g = ctx.createLinearGradient(0, 0, gutterW, 0);
    g.addColorStop(0, 'rgba(34, 22, 14, 0.16)');
    g.addColorStop(0.35, 'rgba(34, 22, 14, 0.055)');
    g.addColorStop(1, 'rgba(34, 22, 14, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, gutterW, H);
  }

  // Delicate luxury printed page hairline frame with subtle gold corner diamonds
  const fOuter = W * 0.032;
  const fInner = W * 0.048;
  const fx = side === 'left' ? fOuter : fInner;
  const fw = W - fOuter - fInner;
  const fy = H * 0.025;
  const fh = H - fy * 2;

  ctx.save();
  ctx.strokeStyle = 'rgba(182, 158, 122, 0.42)';
  ctx.lineWidth = Math.max(1.4, W * 0.0014);
  ctx.strokeRect(fx, fy, fw, fh);

  // Subtle gold corner diamonds
  ctx.fillStyle = '#C49F55';
  const dot = Math.max(3, W * 0.0036);
  const corners = [
    [fx, fy],
    [fx + fw, fy],
    [fx, fy + fh],
    [fx + fw, fy + fh],
  ];
  for (const [cx, cy] of corners) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-dot / 2, -dot / 2, dot, dot);
    ctx.restore();
  }
  ctx.restore();
}

/** Paints a high-art contemporary food magazine menu page onto an HTML5 Canvas */
export function paintMenuPageCanvas(
  canvas: HTMLCanvasElement,
  page: MenuBookPage,
  side: 'left' | 'right',
  shopGroup: ShopMenuGroup | undefined,
  spreadFeaturedPhotos: string[]
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;
  const serif = getFontFamily('serif');
  const sans = getFontFamily('sans');

  paintIvoryPaperBase(ctx, W, H, side);

  const marginOuter = W * 0.072;
  const marginInner = W * 0.088;
  const padL = side === 'left' ? marginOuter : marginInner;
  const padR = side === 'left' ? marginInner : marginOuter;
  const contentW = W - padL - padR;

  // === RUNNING FOLIO HEADER ===
  const headerY = H * 0.056;
  ctx.textBaseline = 'middle';
  const headerLabel = (
    page.kind === 'colophon' ? 'TEASTREET CAFÉ' : page.shopName.toUpperCase()
  )
    .split('')
    .join(' ');
  const pageNumLabel = String(page.pageNumber).padStart(2, '0');

  if (side === 'left') {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#173E29';
    ctx.font = `700 ${Math.round(W * 0.024)}px ${serif}`;
    ctx.fillText(pageNumLabel, padL, headerY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#5F4B3B';
    ctx.font = `600 ${Math.round(W * 0.021)}px ${sans}`;
    ctx.fillText(headerLabel, W - padR, headerY);
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5F4B3B';
    ctx.font = `600 ${Math.round(W * 0.021)}px ${sans}`;
    ctx.fillText(headerLabel, padL, headerY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#173E29';
    ctx.font = `700 ${Math.round(W * 0.024)}px ${serif}`;
    ctx.fillText(pageNumLabel, W - padR, headerY);
  }

  // Fine warm hairline rule beneath folio header
  ctx.strokeStyle = '#D5C5AA';
  ctx.lineWidth = Math.max(1.5, W * 0.0015);
  ctx.beginPath();
  ctx.moveTo(padL, H * 0.079);
  ctx.lineTo(W - padR, H * 0.079);
  ctx.stroke();

  // === FOOTER RULE ===
  const footerLineY = H * 0.934;
  ctx.strokeStyle = '#D9CBB2';
  ctx.lineWidth = Math.max(1.3, W * 0.0013);
  ctx.beginPath();
  ctx.moveTo(padL, footerLineY);
  ctx.lineTo(W - padR, footerLineY);
  ctx.stroke();

  ctx.fillStyle = '#6A5646';
  ctx.font = `500 ${Math.round(W * 0.0205)}px ${sans}`;
  ctx.textAlign = 'left';
  ctx.fillText('All prices in INR (₹)', padL, H * 0.957);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1B5837';
  ctx.font = `600 ${Math.round(W * 0.0205)}px ${sans}`;
  ctx.fillText('Jain options marked in green', W - padR, H * 0.957);

  // ==================== 1. CHAPTER OPENING PAGE ====================
  if (page.kind === 'chapter-photo') {
    let y = H * 0.122;

    // Forest-green & antique-gold editorial chapter badge
    const chapterTag = `CHAPTER  ${CHAPTER_ROMAN[page.shopIndex] ?? page.shopIndex + 1}`;
    ctx.font = `700 ${Math.round(W * 0.0215)}px ${sans}`;
    const tagW = ctx.measureText(chapterTag).width + W * 0.056;
    const tagH = H * 0.032;
    ctx.fillStyle = '#173B28';
    ctx.beginPath();
    ctx.roundRect(padL, y - tagH / 2, tagW, tagH, 4);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#EBD08E';
    ctx.fillText(chapterTag, padL + tagW / 2, y + 1);

    // Chapter Display Title
    y += H * 0.062;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1A110C';
    ctx.font = `700 ${Math.round(W * 0.088)}px ${serif}`;
    ctx.fillText(page.shopName, padL, y);

    // Italic Tasting Subtitle
    y += H * 0.048;
    ctx.fillStyle = '#534135';
    ctx.font = `italic 400 ${Math.round(W * 0.034)}px ${serif}`;
    y = drawWrappedText(ctx, page.shopSubtitle, padL, y, contentW, H * 0.038, 2);

    // Dual Gold + Forest Accent Rule
    y += H * 0.008;
    ctx.strokeStyle = '#C9A14E';
    ctx.lineWidth = Math.max(3, W * 0.0032);
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + W * 0.16, y);
    ctx.stroke();

    // Large Appetizing Editorial Food Photograph
    y += H * 0.026;
    const photoH = H * 0.375;
    const img = page.photo ? imageCache.get(page.photo.src) : undefined;
    if (img && img.complete && img.naturalWidth > 0) {
      drawCoverImage(ctx, img, padL, y, contentW, photoH, W * 0.01, true);
    } else {
      ctx.fillStyle = '#E8DFCE';
      ctx.fillRect(padL, y, contentW, photoH);
    }

    y += photoH + H * 0.027;
    if (page.photo?.caption) {
      ctx.fillStyle = '#574437';
      ctx.font = `italic 500 ${Math.round(W * 0.026)}px ${serif}`;
      y = drawWrappedText(ctx, page.photo.caption, padL, y, contentW, H * 0.03, 2);
    }

    // Handsome Two-Column "In This Chapter" Card with Item Counts
    if (shopGroup && shopGroup.categories.length > 0) {
      const idxTop = Math.max(y + H * 0.016, H * 0.715);
      const idxH = footerLineY - idxTop - H * 0.018;

      ctx.fillStyle = 'rgba(255, 252, 245, 0.72)';
      ctx.strokeStyle = '#DDD0B8';
      ctx.lineWidth = Math.max(1.4, W * 0.0014);
      ctx.beginPath();
      ctx.roundRect(padL, idxTop, contentW, idxH, 6);
      ctx.fill();
      ctx.stroke();

      const innerPadX = W * 0.032;
      ctx.fillStyle = '#173E29';
      ctx.font = `700 ${Math.round(W * 0.021)}px ${sans}`;
      ctx.textAlign = 'left';
      ctx.fillText('I N   T H I S   C H A P T E R', padL + innerPadX, idxTop + H * 0.028);

      const cols = 2;
      const colGap = W * 0.04;
      const colW = (contentW - innerPadX * 2 - colGap) / cols;
      const rowsPerCol = Math.ceil(shopGroup.categories.length / cols);
      const listTop = idxTop + H * 0.058;
      const rowStep = Math.min(
        H * 0.034,
        (idxTop + idxH - H * 0.016 - listTop) / Math.max(1, rowsPerCol)
      );

      shopGroup.categories.forEach((cat, idx) => {
        const col = Math.floor(idx / rowsPerCol);
        const row = idx % rowsPerCol;
        const cx = padL + innerPadX + col * (colW + colGap);
        const cy = listTop + row * rowStep;
        if (cy < idxTop + idxH - H * 0.01) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#C49A47';
          ctx.font = `700 ${Math.round(W * 0.021)}px ${sans}`;
          const numStr = String(idx + 1).padStart(2, '0');
          ctx.fillText(numStr, cx, cy);

          ctx.fillStyle = '#241812';
          ctx.font = `600 ${Math.round(W * 0.025)}px ${sans}`;
          ctx.fillText(cat.name, cx + W * 0.044, cy);

          ctx.textAlign = 'right';
          ctx.fillStyle = '#6D5A4B';
          ctx.font = `500 ${Math.round(W * 0.021)}px ${sans}`;
          ctx.fillText(`${cat.items.length}`, cx + colW, cy);
        }
      });
    }
    return;
  }

  // ==================== 2. COLOPHON PAGE ====================
  if (page.kind === 'colophon') {
    const centerX = padL + contentW / 2;
    ctx.textAlign = 'center';

    // Subtle Gold Botanical Leaf Emblem
    ctx.save();
    ctx.translate(centerX, H * 0.27);
    ctx.strokeStyle = '#C49B48';
    ctx.lineWidth = Math.max(2.4, W * 0.0026);
    const r = W * 0.046;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.quadraticCurveTo(r * 0.95, -r * 0.1, 0, r * 1.05);
    ctx.quadraticCurveTo(-r * 0.95, -r * 0.1, 0, -r * 1.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(0, r * 1.25);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#173E29';
    ctx.font = `700 ${Math.round(W * 0.023)}px ${sans}`;
    ctx.fillText('F R E S H L Y   P R E P A R E D   T O   O R D E R', centerX, H * 0.365);

    ctx.fillStyle = '#1A110C';
    ctx.font = `700 ${Math.round(W * 0.074)}px ${serif}`;
    ctx.fillText('TeaStreet Café', centerX, H * 0.44);

    // Ornamental divider
    ctx.strokeStyle = '#C9A14E';
    ctx.lineWidth = Math.max(2.2, W * 0.0024);
    ctx.beginPath();
    ctx.moveTo(centerX - W * 0.11, H * 0.495);
    ctx.lineTo(centerX + W * 0.11, H * 0.495);
    ctx.stroke();

    ctx.fillStyle = '#4B3A2E';
    ctx.font = `italic 400 ${Math.round(W * 0.034)}px ${serif}`;
    drawWrappedText(
      ctx,
      'Every cup of chai is steeped fresh and every dish is cooked to order. Selections marked Jain are thoughtfully prepared without onion or garlic.',
      centerX,
      H * 0.56,
      contentW * 0.88,
      H * 0.044,
      4
    );

    ctx.fillStyle = '#5D4B3E';
    ctx.font = `600 ${Math.round(W * 0.026)}px ${sans}`;
    ctx.fillText(TEASTREET_LOCATION.shortAddress, centerX, H * 0.755);

    ctx.fillStyle = '#173E29';
    ctx.font = `700 ${Math.round(W * 0.031)}px ${sans}`;
    ctx.fillText(TEASTREET_LOCATION.phoneDisplay, centerX, H * 0.805);
    return;
  }

  // ==================== 3. PHOTO-AND-MENU & MENU-ONLY PAGES ====================
  const hasPhoto = Boolean(page.photo);
  const photoAtBottom = page.kind === 'photo-and-menu' && side === 'right';
  const photoBlockH = hasPhoto ? H * 0.295 : 0;

  let cursorY = H * 0.11;
  const maxMenuBottom = photoAtBottom
    ? footerLineY - photoBlockH - H * 0.044
    : footerLineY - H * 0.022;

  const paintFeaturePhoto = (topY: number) => {
    if (!page.photo) return;
    const imgH = H * 0.248;
    const img = imageCache.get(page.photo.src);
    if (img && img.complete && img.naturalWidth > 0) {
      drawCoverImage(ctx, img, padL, topY, contentW, imgH, W * 0.01, true);
    } else {
      ctx.fillStyle = '#E8DFCE';
      ctx.fillRect(padL, topY, contentW, imgH);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#534134';
    ctx.font = `italic 500 ${Math.round(W * 0.025)}px ${serif}`;
    drawWrappedText(
      ctx,
      page.photo.caption,
      padL,
      topY + imgH + H * 0.025,
      contentW,
      H * 0.028,
      1
    );
  };

  if (hasPhoto && !photoAtBottom) {
    paintFeaturePhoto(cursorY);
    cursorY += photoBlockH + H * 0.024;
  }

  // Dynamically measure total rows so typography scales HUGE & legible with airy magazine pacing
  let totalWeightUnits = 0;
  for (const sec of page.sections) {
    totalWeightUnits += 1.48;
    for (const item of sec.items) {
      const hasMeta = Boolean(item.description || item.servingSize || item.isJain);
      totalWeightUnits += hasMeta ? 1.38 : 1.08;
    }
  }
  const availableH = Math.max(H * 0.26, maxMenuBottom - cursorY);
  const unitH = Math.min(H * 0.088, availableH / Math.max(1, totalWeightUnits));

  const usedThumbsOnPage = new Set<string>(spreadFeaturedPhotos);

  for (let sIdx = 0; sIdx < page.sections.length; sIdx++) {
    const section = page.sections[sIdx];
    if (sIdx > 0) {
      cursorY += unitH * 0.36;
    }

    // Category Serif Heading + Optional Italic "Continued"
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#180F0A';
    const headingSize = Math.round(
      Math.min(W * 0.062, Math.max(W * 0.044, unitH * 0.68))
    );
    ctx.font = `700 ${headingSize}px ${serif}`;
    ctx.fillText(section.categoryName, padL, cursorY + unitH * 0.48);

    if (section.isContinuation) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#6A5647';
      ctx.font = `italic 500 ${Math.round(W * 0.027)}px ${serif}`;
      ctx.fillText('Continued', W - padR, cursorY + unitH * 0.48);
    }

    // Refined Double Forest + Antique Gold Rule Under Category Title
    const ruleY = cursorY + unitH * 0.98;
    ctx.strokeStyle = 'rgba(26, 17, 12, 0.25)';
    ctx.lineWidth = Math.max(1.8, W * 0.0018);
    ctx.beginPath();
    ctx.moveTo(padL, ruleY);
    ctx.lineTo(W - padR, ruleY);
    ctx.stroke();

    ctx.strokeStyle = '#18422C';
    ctx.lineWidth = Math.max(3.2, W * 0.0034);
    ctx.beginPath();
    ctx.moveTo(padL, ruleY);
    ctx.lineTo(padL + W * 0.12, ruleY);
    ctx.stroke();

    ctx.strokeStyle = '#C9A14E';
    ctx.lineWidth = Math.max(3.2, W * 0.0034);
    ctx.beginPath();
    ctx.moveTo(padL + W * 0.128, ruleY);
    ctx.lineTo(padL + W * 0.185, ruleY);
    ctx.stroke();

    cursorY += unitH * 1.32;

    // Render Menu Item Rows
    for (let i = 0; i < section.items.length; i++) {
      const item = section.items[i];
      const details: string[] = [];
      if (item.description) details.push(item.description);
      if (item.servingSize) details.push(item.servingSize);
      const hasMeta = details.length > 0 || Boolean(item.isJain);
      const rowH = (hasMeta ? 1.36 : 1.06) * unitH;

      // Optional miniature framed dish plate ONLY when an image specifically matches this dish
      let thumbSrc: string | null = null;
      if (page.kind === 'menu-only') {
        const candidate = getMatchedDishImage(item.name);
        if (candidate && !usedThumbsOnPage.has(candidate)) {
          thumbSrc = candidate;
          usedThumbsOnPage.add(candidate);
        }
      }

      let textLeft = padL;
      if (thumbSrc) {
        const thumbImg = imageCache.get(thumbSrc);
        const tw = W * 0.112;
        const th = Math.min(rowH * 0.8, tw * 0.74);
        if (thumbImg && thumbImg.complete && thumbImg.naturalWidth > 0) {
          drawCoverImage(
            ctx,
            thumbImg,
            padL,
            cursorY + (rowH - th) * 0.45,
            tw,
            th,
            6,
            false
          );
          textLeft = padL + tw + W * 0.026;
        }
      }

      const nameY = cursorY + (hasMeta ? rowH * 0.34 : rowH * 0.5);
      const nameFontPx = Math.round(
        Math.min(W * 0.041, Math.max(W * 0.0315, unitH * 0.45))
      );
      const priceFontPx = Math.round(nameFontPx * 1.04);
      const priceStr = `₹${item.price}`;

      // Measure name & price for crisp dotted leader
      ctx.font = `700 ${priceFontPx}px ${sans}`;
      const priceW = ctx.measureText(priceStr).width;
      const maxNameW = W - padR - textLeft - priceW - W * 0.036;

      ctx.font = `600 ${nameFontPx}px ${sans}`;
      let displayName = item.name;
      while (ctx.measureText(displayName).width > maxNameW && displayName.length > 8) {
        displayName = `${displayName.slice(0, -2)}…`;
      }
      const nameW = ctx.measureText(displayName).width;

      // Item Name (High-contrast crisp espresso ink)
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1A110C';
      ctx.fillText(displayName, textLeft, nameY);

      // Clear Warm Dotted Leader Line
      const dotStart = textLeft + nameW + W * 0.018;
      const dotEnd = W - padR - priceW - W * 0.018;
      if (dotEnd - dotStart > W * 0.035) {
        ctx.save();
        ctx.strokeStyle = 'rgba(130, 108, 86, 0.45)';
        ctx.lineWidth = Math.max(1.8, W * 0.0018);
        ctx.setLineDash([2.5, Math.max(7, W * 0.008)]);
        ctx.beginPath();
        ctx.moveTo(dotStart, nameY + nameFontPx * 0.14);
        ctx.lineTo(dotEnd, nameY + nameFontPx * 0.14);
        ctx.stroke();
        ctx.restore();
      }

      // Right-Aligned Deep Forest-Green Rupee Price
      ctx.textAlign = 'right';
      ctx.fillStyle = '#143F29';
      ctx.font = `700 ${priceFontPx}px ${sans}`;
      ctx.fillText(priceStr, W - padR, nameY);

      // Secondary Meta Row (Description, Serving Size, Bordered Forest-Green JAIN Stamp)
      if (hasMeta) {
        const metaY = cursorY + rowH * 0.74;
        const metaFontPx = Math.round(
          Math.min(W * 0.0285, Math.max(W * 0.0225, unitH * 0.31))
        );
        ctx.textAlign = 'left';
        let mx = textLeft;

        if (details.length > 0) {
          ctx.fillStyle = '#4F3E32';
          ctx.font = `400 ${metaFontPx}px ${sans}`;
          let detailText = details.join(' · ');
          const maxMetaW = W - padR - textLeft - (item.isJain ? W * 0.125 : 0);
          while (ctx.measureText(detailText).width > maxMetaW && detailText.length > 8) {
            detailText = `${detailText.slice(0, -2)}…`;
          }
          ctx.fillText(detailText, mx, metaY);
          mx += ctx.measureText(detailText).width + W * 0.016;
        }

        if (item.isJain) {
          const badgeFontPx = Math.round(metaFontPx * 0.82);
          ctx.font = `700 ${badgeFontPx}px ${sans}`;
          const jLabel = 'JAIN';
          const jW = ctx.measureText(jLabel).width + W * 0.026;
          const jH = badgeFontPx * 1.48;

          ctx.fillStyle = '#E6F1EA';
          ctx.strokeStyle = '#1E633E';
          ctx.lineWidth = Math.max(1.4, W * 0.0014);
          ctx.beginPath();
          ctx.roundRect(mx, metaY - jH / 2, jW, jH, 4);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#144D2E';
          ctx.textAlign = 'center';
          ctx.fillText(jLabel, mx + jW / 2, metaY + 1);
          ctx.textAlign = 'left';
        }
      }

      // Subtle Hairline Row Divider
      if (i < section.items.length - 1) {
        ctx.strokeStyle = 'rgba(206, 189, 162, 0.56)';
        ctx.lineWidth = Math.max(1.2, W * 0.0011);
        ctx.beginPath();
        ctx.moveTo(padL, cursorY + rowH);
        ctx.lineTo(W - padR, cursorY + rowH);
        ctx.stroke();
      }

      cursorY += rowH;
    }
  }

  // Alternating Bottom Editorial Food Photo on Right Pages
  if (hasPhoto && photoAtBottom) {
    paintFeaturePhoto(footerLineY - photoBlockH - H * 0.014);
  }
}

/** Paints any PhysicalSheetFace (front-cover, back-cover, or editorial menu page) onto a canvas */
export function paintSheetFace(
  canvas: HTMLCanvasElement,
  face: PhysicalSheetFace,
  shopMap: Record<ShopId, ShopMenuGroup>,
  totalChapters: number,
  totalItems: number
) {
  if (face.kind === 'front-cover') {
    paintFrontCoverCanvas(canvas, totalChapters, totalItems);
  } else if (face.kind === 'back-cover') {
    paintBackCoverCanvas(canvas);
  } else {
    paintMenuPageCanvas(
      canvas,
      face.page,
      face.side,
      shopMap[face.page.shopId],
      face.spreadFeaturedPhotos
    );
  }
}

/** Collects all image URLs required to render a sheet face completely */
export function getSheetFacePhotoUrls(face: PhysicalSheetFace): string[] {
  if (face.kind !== 'page') return [];
  const urls = new Set<string>();
  if (face.page.photo?.src) urls.add(face.page.photo.src);
  if (face.page.kind === 'menu-only') {
    for (const sec of face.page.sections) {
      for (const item of sec.items) {
        const matched = getMatchedDishImage(item.name);
        if (matched) urls.add(matched);
      }
    }
  }
  return Array.from(urls);
}

/** Creates a lightweight warm ivory blank texture for distant buried sheets not yet visible */
export function createWarmIvoryPlaceholderTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F7F1E5';
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
