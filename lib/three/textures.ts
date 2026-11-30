import * as THREE from 'three';
import { SHOPS_MENU_DATA, ShopMenuGroup } from '@/lib/data/menuData';

/** Deterministic pseudo-random helper so procedural textures look identical across sessions */
function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: false })!;
  return [canvas, ctx];
}

/**
 * Ultra-fast direct ImageData pixel-buffer grain pass.
 * Replaces tens of thousands of slow Canvas2D fillRect() + rgba() string parses
 * on startup with a single deterministic integer xorshift pass (~1-2ms total).
 */
function applyPixelNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  amplitude: number,
  density = 0.45
): void {
  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  let x = seed | 0 || 2463534242;
  const threshold = Math.floor(density * 255);
  const amp2 = amplitude * 2;
  const len = data.length;
  for (let i = 0; i < len; i += 4) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    if ((x & 255) < threshold) {
      const delta = (((x >>> 8) & 255) * amp2) / 255 - amplitude;
      let r = data[i] + delta;
      let g = data[i + 1] + delta;
      let b = data[i + 2] + delta;
      data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function configureTexture(
  canvas: HTMLCanvasElement,
  options: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
    clamp?: boolean;
  } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.anisotropy = options.anisotropy ?? 4;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureBundle {
  concreteColor: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  concreteRoughness: THREE.CanvasTexture;
  plasterColor: THREE.CanvasTexture;
  asphaltColor: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  rampColor: THREE.CanvasTexture;
  rampBump: THREE.CanvasTexture;
  slateColor: THREE.CanvasTexture;
  slateBump: THREE.CanvasTexture;
  slateRoughness: THREE.CanvasTexture;
  flutedWoodColor: THREE.CanvasTexture;
  flutedWoodBump: THREE.CanvasTexture;
  tableWoodColor: THREE.CanvasTexture;
  tableWoodBump: THREE.CanvasTexture;
  rattanColor: THREE.CanvasTexture;
  rattanBump: THREE.CanvasTexture;
  gravelColor: THREE.CanvasTexture;
  gravelBump: THREE.CanvasTexture;
  corrugatedBump: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  menuTea: THREE.CanvasTexture;
  menuPizza: THREE.CanvasTexture;
  menuBurger: THREE.CanvasTexture;
  verticalMenuTea: THREE.CanvasTexture;
  verticalMenuPizza: THREE.CanvasTexture;
  verticalMenuBurger: THREE.CanvasTexture;
  signTea: THREE.CanvasTexture;
  signPizza: THREE.CanvasTexture;
  signBurger: THREE.CanvasTexture;
  signboardColor: THREE.CanvasTexture;
  signboardEmissive: THREE.CanvasTexture;
  leafSprig: THREE.CanvasTexture;
  sconceWash: THREE.CanvasTexture;
  steamPuff: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  teaCupLogo: THREE.CanvasTexture;
  blackTeaCupLogo: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates all procedural PBR maps, architectural signage, illuminated menus,
 * botanical foliage cards, and lighting wash textures for TeaStreet Café.
 */
export function createTeaStreetTextures(maxAnisotropy = 4): TextureBundle {
  const aniso = Math.min(maxAnisotropy, 4);
  const allTextures: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    allTextures.push(t);
    return t;
  };

  // 1. Charcoal Architectural Stucco Concrete (TeaStreet Boundary Walls & Planters)
  const [concC, concCtx] = makeCanvas(512, 512);
  const [concB, concBCtx] = makeCanvas(256, 256);
  const [concR, concRCtx] = makeCanvas(256, 256);
  {
    const rand = seededRandom(101);
    concCtx.fillStyle = '#44484f';
    concCtx.fillRect(0, 0, 512, 512);
    concBCtx.fillStyle = '#808080';
    concBCtx.fillRect(0, 0, 256, 256);
    concRCtx.fillStyle = '#d4d4d4';
    concRCtx.fillRect(0, 0, 256, 256);

    // Subtle plaster cloud patches
    for (let i = 0; i < 70; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 24 + rand() * 76;
      const shade = Math.floor(56 + rand() * 28);
      const grad = concCtx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, `rgba(${shade}, ${shade + 2}, ${shade + 5}, 0.28)`);
      grad.addColorStop(1, 'rgba(68, 72, 79, 0)');
      concCtx.fillStyle = grad;
      concCtx.fillRect(x - r, y - r, r * 2, r * 2);

      const bVal = Math.floor(110 + rand() * 38);
      concBCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.22)`;
      concBCtx.beginPath();
      concBCtx.arc(x * 0.5, y * 0.5, r * 0.34, 0, Math.PI * 2);
      concBCtx.fill();
    }

    // Fine stucco sand aggregate via fast single-pass pixel buffer noise
    applyPixelNoise(concCtx, 512, 512, 1011, 13, 0.35);
    applyPixelNoise(concBCtx, 256, 256, 1012, 42, 0.42);
    applyPixelNoise(concRCtx, 256, 256, 1013, 24, 0.32);
  }
  const concreteColor = track(
    configureTexture(concC, { srgb: true, repeatX: 2, repeatY: 2, anisotropy: aniso })
  );
  const concreteBump = track(
    configureTexture(concB, { srgb: false, repeatX: 2, repeatY: 2, anisotropy: aniso })
  );
  const concreteRoughness = track(
    configureTexture(concR, { srgb: false, repeatX: 2, repeatY: 2, anisotropy: aniso })
  );

  // 1b. Neutral Exterior Architectural Plaster / Light Concrete (for tinted urban buildings & footpaths)
  const [plsC, plsCtx] = makeCanvas(256, 256);
  {
    const rand = seededRandom(155);
    plsCtx.fillStyle = '#ece8e1';
    plsCtx.fillRect(0, 0, 256, 256);

    // Organic hand-troweled lime plaster tonal clouds & mild sun weathering
    for (let i = 0; i < 60; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 14 + rand() * 42;
      const shade = Math.floor(214 + rand() * 34);
      const grad = plsCtx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, `rgba(${shade}, ${shade - 2}, ${shade - 6}, 0.26)`);
      grad.addColorStop(1, 'rgba(236, 232, 225, 0)');
      plsCtx.fillStyle = grad;
      plsCtx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // Subtle vertical rainwater patina
    for (let s = 0; s < 14; s++) {
      const sx = rand() * 256;
      const sy = rand() * 160;
      const sh = 35 + rand() * 72;
      const sw = 2 + rand() * 5;
      const g = plsCtx.createLinearGradient(sx, sy, sx, sy + sh);
      g.addColorStop(0, 'rgba(130, 124, 114, 0.08)');
      g.addColorStop(1, 'rgba(130, 124, 114, 0)');
      plsCtx.fillStyle = g;
      plsCtx.fillRect(sx, sy, sw, sh);
    }

    // Fine mineral stucco micro-grain via fast pixel buffer pass
    applyPixelNoise(plsCtx, 256, 256, 1551, 10, 0.32);
  }
  const plasterColor = track(
    configureTexture(plsC, { srgb: true, repeatX: 2, repeatY: 2, anisotropy: aniso })
  );

  // 2. Realistic Weathered Urban Asphalt Road Grey
  const [aspC, aspCtx] = makeCanvas(512, 512);
  const [aspB, aspBCtx] = makeCanvas(256, 256);
  {
    const rand = seededRandom(202);
    aspCtx.fillStyle = '#484c52';
    aspCtx.fillRect(0, 0, 512, 512);
    aspBCtx.fillStyle = '#707070';
    aspBCtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 55; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 24 + rand() * 74;
      const g = aspCtx.createRadialGradient(x, y, 2, x, y, r);
      const s = Math.floor(54 + rand() * 26);
      g.addColorStop(0, `rgba(${s},${s + 2},${s + 5},0.3)`);
      g.addColorStop(1, 'rgba(72,76,82,0)');
      aspCtx.fillStyle = g;
      aspCtx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    applyPixelNoise(aspCtx, 512, 512, 2021, 18, 0.5);
    applyPixelNoise(aspBCtx, 256, 256, 2022, 54, 0.52);
  }
  const asphaltColor = track(
    configureTexture(aspC, { srgb: true, repeatX: 6, repeatY: 4, anisotropy: aniso })
  );
  const asphaltBump = track(
    configureTexture(aspB, { srgb: false, repeatX: 6, repeatY: 4, anisotropy: aniso })
  );

  // 3. Striped Pedestrian Entrance Ramp (Alternating light & dark brushed concrete stripes)
  const [rampC, rampCtx] = makeCanvas(512, 256);
  const [rampB, rampBCtx] = makeCanvas(512, 256);
  {
    const numStripes = 21; // Odd number for symmetric light/dark framing
    const stripeW = 512 / numStripes;
    for (let i = 0; i < numStripes; i++) {
      const isLight = i % 2 === 1;
      rampCtx.fillStyle = isLight ? '#989088' : '#585350';
      rampCtx.fillRect(i * stripeW, 0, stripeW + 1, 256);
      rampBCtx.fillStyle = isLight ? '#969696' : '#727272';
      rampBCtx.fillRect(i * stripeW, 0, stripeW + 1, 256);
      // Subtle seam line between stripes
      rampCtx.fillStyle = 'rgba(20,20,22,0.38)';
      rampCtx.fillRect(i * stripeW, 0, 1.2, 256);
      rampBCtx.fillStyle = '#383838';
      rampBCtx.fillRect(i * stripeW, 0, 1.2, 256);
    }
    // Concrete grain and warm wear across the ramp via fast pixel noise
    applyPixelNoise(rampCtx, 512, 256, 3031, 10, 0.25);
    applyPixelNoise(rampBCtx, 512, 256, 3032, 26, 0.3);
  }
  const rampColor = track(
    configureTexture(rampC, { srgb: true, clamp: true, anisotropy: aniso })
  );
  const rampBump = track(
    configureTexture(rampB, { srgb: false, clamp: true, anisotropy: aniso })
  );

  // 4. Courtyard Large-Format Architectural Slate Paver Tiles
  const [slC, slCtx] = makeCanvas(512, 512);
  const [slB, slBCtx] = makeCanvas(256, 256);
  const [slR, slRCtx] = makeCanvas(256, 256);
  {
    const rand = seededRandom(404);
    const cols = 4;
    const rows = 4;
    const tw = 512 / cols;
    const th = 512 / rows;
    const twB = 256 / cols;
    const thB = 256 / rows;
    slCtx.fillStyle = '#42403c';
    slCtx.fillRect(0, 0, 512, 512);
    slBCtx.fillStyle = '#2a2a2a';
    slBCtx.fillRect(0, 0, 256, 256);
    slRCtx.fillStyle = '#e8e8e8';
    slRCtx.fillRect(0, 0, 256, 256);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * tw;
        const y = r * th;
        const xB = c * twB;
        const yB = r * thB;
        const base = Math.floor(104 + rand() * 24);
        const warmShift = Math.floor((rand() - 0.35) * 10);
        slCtx.fillStyle = `rgb(${base + 5 + warmShift}, ${base + 2 + Math.floor(warmShift * 0.5)}, ${base - 4})`;
        slCtx.fillRect(x + 2, y + 2, tw - 4, th - 4);

        const bShade = Math.floor(132 + rand() * 24);
        slBCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
        slBCtx.fillRect(xB + 1, yB + 1, twB - 2, thB - 2);

        // Varied satin stone sheen per paver for realistic warm architectural reflections
        const roughVal = Math.floor(110 + rand() * 54);
        slRCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
        slRCtx.fillRect(xB + 1, yB + 1, twB - 2, thB - 2);

        // Stone mineral veining
        for (let k = 0; k < 8; k++) {
          const vx = x + 4 + rand() * (tw - 8);
          const vy = y + 4 + rand() * (th - 8);
          const vr = 10 + rand() * 32;
          const g = slCtx.createRadialGradient(vx, vy, 1, vx, vy, vr);
          const dv = base + (rand() > 0.5 ? 14 : -12);
          g.addColorStop(0, `rgba(${dv + 4},${dv + 1},${dv - 3},0.24)`);
          g.addColorStop(1, 'rgba(110,106,100,0)');
          slCtx.fillStyle = g;
          slCtx.fillRect(x + 2, y + 2, tw - 4, th - 4);
        }
      }
    }
  }
  const slateColor = track(
    configureTexture(slC, { srgb: true, repeatX: 3, repeatY: 11, anisotropy: aniso })
  );
  const slateBump = track(
    configureTexture(slB, { srgb: false, repeatX: 3, repeatY: 11, anisotropy: aniso })
  );
  const slateRoughness = track(
    configureTexture(slR, { srgb: false, repeatX: 3, repeatY: 11, anisotropy: aniso })
  );

  // 5. High-Detail Fluted Vertical Oak/Teak Wood Slats (Shop Counters)
  const [fwC, fwCtx] = makeCanvas(512, 256);
  const [fwB, fwBCtx] = makeCanvas(512, 256);
  {
    const rand = seededRandom(505);
    const slats = 30;
    const sw = 512 / slats;
    for (let i = 0; i < slats; i++) {
      const x = i * sw;
      const r = Math.floor(136 + rand() * 34);
      const g = Math.floor(84 + rand() * 22);
      const b = Math.floor(42 + rand() * 14);

      const grad = fwCtx.createLinearGradient(x, 0, x + sw, 0);
      grad.addColorStop(0, `rgb(${Math.max(16, r - 82)},${Math.max(10, g - 58)},${Math.max(6, b - 34)})`);
      grad.addColorStop(0.14, `rgb(${r - 14},${g - 10},${b - 6})`);
      grad.addColorStop(0.28, `rgb(${r + 8},${g + 5},${b + 2})`);
      grad.addColorStop(0.76, `rgb(${r - 6},${g - 5},${b - 3})`);
      grad.addColorStop(0.9, `rgb(${Math.max(22, r - 64)},${Math.max(14, g - 45)},${Math.max(8, b - 28)})`);
      grad.addColorStop(1, `rgb(${Math.max(12, r - 92)},${Math.max(8, g - 64)},${Math.max(5, b - 38)})`);
      fwCtx.fillStyle = grad;
      fwCtx.fillRect(x, 0, sw, 256);

      // Fine vertical wood pores & natural dark grain fibers
      for (let j = 0; j < 14; j++) {
        const gx = x + 1.5 + rand() * (sw - 3);
        fwCtx.fillStyle =
          rand() > 0.35
            ? `rgba(38, 18, 6, ${0.07 + rand() * 0.12})`
            : `rgba(210, 152, 90, ${0.04 + rand() * 0.06})`;
        fwCtx.fillRect(gx, 0, 0.8 + rand() * 1.1, 256);
      }

      // Deep architectural channel shadow bump
      const bGrad = fwBCtx.createLinearGradient(x, 0, x + sw, 0);
      bGrad.addColorStop(0, '#0a0a0a');
      bGrad.addColorStop(0.12, '#303030');
      bGrad.addColorStop(0.22, '#e2e2e2');
      bGrad.addColorStop(0.78, '#d4d4d4');
      bGrad.addColorStop(0.88, '#282828');
      bGrad.addColorStop(1, '#0a0a0a');
      fwBCtx.fillStyle = bGrad;
      fwBCtx.fillRect(x, 0, sw, 256);
    }
  }
  const flutedWoodColor = track(
    configureTexture(fwC, { srgb: true, repeatX: 2.2, repeatY: 1, anisotropy: aniso })
  );
  const flutedWoodBump = track(
    configureTexture(fwB, { srgb: false, repeatX: 2.2, repeatY: 1, anisotropy: aniso })
  );

  // 6. Natural Warm Walnut/Teak Café Tabletop Wood Grain
  const [twC, twCtx] = makeCanvas(256, 256);
  const [twB, twBCtx] = makeCanvas(256, 256);
  {
    const rand = seededRandom(606);
    twCtx.fillStyle = '#8c5e38';
    twCtx.fillRect(0, 0, 256, 256);
    twBCtx.fillStyle = '#808080';
    twBCtx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 2) {
      const wave = Math.sin(y * 0.09) * 16 + Math.cos(y * 0.036) * 10;
      const shade = Math.floor(wave + (rand() - 0.5) * 18);
      twCtx.fillStyle = `rgb(${142 + shade}, ${96 + Math.floor(shade * 0.72)}, ${56 + Math.floor(shade * 0.45)})`;
      twCtx.fillRect(0, y, 256, 2.5);
      const bv = Math.floor(128 + shade * 1.4);
      twBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      twBCtx.fillRect(0, y, 256, 2.5);
    }
    // Plank join lines
    for (let p = 1; p < 5; p++) {
      twCtx.fillStyle = 'rgba(42,22,8,0.42)';
      twCtx.fillRect(0, p * 51, 256, 1.5);
      twBCtx.fillStyle = '#222222';
      twBCtx.fillRect(0, p * 51, 256, 1.5);
    }
  }
  const tableWoodColor = track(
    configureTexture(twC, { srgb: true, anisotropy: aniso })
  );
  const tableWoodBump = track(
    configureTexture(twB, { srgb: false, anisotropy: aniso })
  );

  // 7. Woven Café Chair Rattan
  const [ratC, ratCtx] = makeCanvas(256, 256);
  const [ratB, ratBCtx] = makeCanvas(256, 256);
  {
    ratCtx.fillStyle = '#2f241b';
    ratCtx.fillRect(0, 0, 256, 256);
    ratBCtx.fillStyle = '#282828';
    ratBCtx.fillRect(0, 0, 256, 256);
    const step = 16;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        const horiz = ((x + y) / step) % 2 === 0;
        ratCtx.fillStyle = horiz ? '#6e523a' : '#573f2c';
        ratBCtx.fillStyle = horiz ? '#d0d0d0' : '#a8a8a8';
        if (horiz) {
          ratCtx.fillRect(x + 1, y + 3, step - 2, step - 6);
          ratBCtx.fillRect(x + 1, y + 3, step - 2, step - 6);
        } else {
          ratCtx.fillRect(x + 3, y + 1, step - 6, step - 2);
          ratBCtx.fillRect(x + 3, y + 1, step - 6, step - 2);
        }
      }
    }
  }
  const rattanColor = track(
    configureTexture(ratC, { srgb: true, repeatX: 3, repeatY: 3, anisotropy: aniso })
  );
  const rattanBump = track(
    configureTexture(ratB, { srgb: false, repeatX: 3, repeatY: 3, anisotropy: aniso })
  );

  // 8. Pale River Gravel Deck (Left Forecourt Seating)
  const [grvC, grvCtx] = makeCanvas(256, 256);
  const [grvB, grvBCtx] = makeCanvas(256, 256);
  {
    const rand = seededRandom(808);
    grvCtx.fillStyle = '#5c5852';
    grvCtx.fillRect(0, 0, 256, 256);
    grvBCtx.fillStyle = '#404040';
    grvBCtx.fillRect(0, 0, 256, 256);
    // Fast river pebble pass (300 pebbles on 256x256 — 6x faster startup)
    for (let i = 0; i < 300; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const rx = 2.0 + rand() * 3.4;
      const ry = 1.6 + rand() * 2.6;
      const rot = rand() * Math.PI;
      const v = Math.floor(125 + rand() * 78);
      const warm = Math.floor(rand() * 14);
      grvCtx.save();
      grvCtx.translate(x, y);
      grvCtx.rotate(rot);
      grvCtx.fillStyle = `rgb(${v + warm}, ${v + Math.floor(warm * 0.6)}, ${v - 4})`;
      grvCtx.beginPath();
      grvCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      grvCtx.fill();
      grvCtx.restore();

      grvBCtx.save();
      grvBCtx.translate(x, y);
      grvBCtx.rotate(rot);
      const bv = Math.floor(150 + rand() * 90);
      grvBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      grvBCtx.beginPath();
      grvBCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      grvBCtx.fill();
      grvBCtx.restore();
    }
    applyPixelNoise(grvCtx, 256, 256, 8081, 14, 0.35);
    applyPixelNoise(grvBCtx, 256, 256, 8082, 32, 0.35);
  }
  const gravelColor = track(
    configureTexture(grvC, { srgb: true, repeatX: 4, repeatY: 5, anisotropy: aniso })
  );
  const gravelBump = track(
    configureTexture(grvB, { srgb: false, repeatX: 4, repeatY: 5, anisotropy: aniso })
  );

  // 9. Corrugated Dark Metal Canopy Bump
  const [corB, corBCtx] = makeCanvas(256, 256);
  {
    const ribs = 16;
    const rw = 256 / ribs;
    for (let i = 0; i < ribs; i++) {
      const g = corBCtx.createLinearGradient(i * rw, 0, (i + 1) * rw, 0);
      g.addColorStop(0, '#202020');
      g.addColorStop(0.5, '#f0f0f0');
      g.addColorStop(1, '#202020');
      corBCtx.fillStyle = g;
      corBCtx.fillRect(i * rw, 0, rw, 256);
    }
  }
  const corrugatedBump = track(
    configureTexture(corB, { srgb: false, repeatX: 4, repeatY: 2, anisotropy: aniso })
  );

  // 10. Natural Warm Brown Tree Bark Texture
  const [bkC, bkCtx] = makeCanvas(128, 256);
  const [bkB, bkBCtx] = makeCanvas(128, 256);
  {
    const rand = seededRandom(1010);
    bkCtx.fillStyle = '#6b503b';
    bkCtx.fillRect(0, 0, 128, 256);
    bkBCtx.fillStyle = '#707070';
    bkBCtx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 180; i++) {
      const x = rand() * 128;
      const y = rand() * 256;
      const w = 1.5 + rand() * 3.5;
      const h = 14 + rand() * 44;
      const shade = Math.floor(68 + rand() * 48);
      bkCtx.fillStyle = `rgb(${shade + 18}, ${Math.floor(shade * 0.84)}, ${Math.floor(shade * 0.64)})`;
      bkCtx.fillRect(x, y, w, h);
      const bv = Math.floor(50 + rand() * 165);
      bkBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bkBCtx.fillRect(x, y, w, h);
    }
  }
  const barkColor = track(
    configureTexture(bkC, { srgb: true, repeatX: 2, repeatY: 3, anisotropy: aniso })
  );
  const barkBump = track(
    configureTexture(bkB, { srgb: false, repeatX: 2, repeatY: 3, anisotropy: aniso })
  );

  // 11. Crisp Matte Charcoal Architectural Café Menu Boards (1024x384 — sharp, zero-glare, fast upload)
  const makeMenuCanvas = (shop: ShopMenuGroup, accent: string) => {
    const W = 1024;
    const H = 384;
    const S = W / 2048; // Exact 0.5 proportional layout scale
    const [c, ctx] = makeCanvas(W, H);

    // Deep matte charcoal slate board backing (no bright gradient patches)
    ctx.fillStyle = '#0f1013';
    ctx.fillRect(0, 0, W, H);

    const panelCount = shop.featuredBoardCategoryIds.length;
    const outerPad = Math.round(30 * S);
    const panelGap = Math.round(32 * S);
    const panelW = (W - outerPad * 2 - panelGap * (panelCount - 1)) / panelCount;
    const panelH = H - outerPad * 2;

    shop.featuredBoardCategoryIds.forEach((catId, colIdx) => {
      const cat = shop.categories.find((entry) => entry.id === catId);
      if (!cat) return;

      const px = outerPad + colIdx * (panelW + panelGap);
      const py = outerPad;

      // Individual matte charcoal framed panel inset
      ctx.fillStyle = '#14161a';
      ctx.fillRect(px, py, panelW, panelH);

      // Subtle architectural anodized frame border
      ctx.strokeStyle = 'rgba(255, 240, 214, 0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, panelW, panelH);

      const innerPadX = Math.round((panelCount === 2 ? 56 : 40) * S);
      const x0 = px + innerPadX;
      const xRight = px + panelW - innerPadX;
      const contentW = xRight - x0;

      // Subtle golden vertical bar + crisp category heading (no glow/shadow bleed)
      ctx.fillStyle = accent;
      ctx.fillRect(x0, py + 58 * S, Math.max(4, Math.round(7 * S)), Math.round(46 * S));

      ctx.font = `600 ${Math.round((panelCount === 2 ? 54 : 46) * S)}px Outfit, Plus Jakarta Sans, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = accent;
      ctx.fillText(cat.name, x0 + 24 * S, py + 82 * S);

      // Clean thin horizontal divider beneath category heading
      ctx.fillStyle = 'rgba(232, 168, 62, 0.36)';
      ctx.fillRect(x0, py + 132 * S, contentW, 1.5);

      // Crisp warm-white product names & right-aligned tabular INR prices
      const maxRows = 6;
      const visibleItems = cat.items.slice(0, maxRows);
      const rowStep = (panelH - 190 * S) / Math.max(visibleItems.length, 5);
      const fontSize = Math.round((panelCount === 2 ? 40 : 34) * S);

      visibleItems.forEach((item, rowIdx) => {
        const y = py + 186 * S + rowIdx * rowStep;

        // Product name with understated (J) Jain indicator when applicable
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f4efe6';
        ctx.font = `500 ${fontSize}px Plus Jakarta Sans, sans-serif`;

        const rawLabel = item.isJain ? `${item.name} (J)` : item.name;
        const maxChars = panelCount === 2 ? 27 : 22;
        const label =
          rawLabel.length > maxChars
            ? `${rawLabel.slice(0, maxChars - 1)}…`
            : rawLabel;
        ctx.fillText(label, x0, y);

        // Crisp warm-white tabular price aligned flush right
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f6e7cf';
        ctx.font = `600 ${fontSize}px Outfit, Plus Jakarta Sans, sans-serif`;
        ctx.fillText(`₹${item.price}`, xRight, y);

        // Subtle horizontal hairline divider between items
        if (rowIdx < visibleItems.length - 1) {
          ctx.fillStyle = 'rgba(255, 245, 230, 0.08)';
          ctx.fillRect(x0, y + rowStep * 0.5, contentW, 1);
        }
      });
    });

    const tex = configureTexture(c, { srgb: true, clamp: true, anisotropy: aniso });
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return track(tex);
  };

  const menuTea = makeMenuCanvas(SHOPS_MENU_DATA[0], '#e8a43a');
  const menuPizza = makeMenuCanvas(SHOPS_MENU_DATA[1], '#e89b38');
  const menuBurger = makeMenuCanvas(SHOPS_MENU_DATA[2], '#e8a43a');

  // 11b. Vertical Wall-Mounted Illuminated Menu Display Posters (896x1536 — matches TeaStreet reference board)
  type VerticalIconKind =
    | 'tea'
    | 'coffee'
    | 'cold-coffee'
    | 'cooler'
    | 'shake'
    | 'pizza'
    | 'garlic-bread'
    | 'gujarati'
    | 'paratha'
    | 'snacks'
    | 'burger'
    | 'sandwich'
    | 'wrap'
    | 'pasta'
    | 'fries';

  interface VerticalMenuSection {
    title: string;
    icon: VerticalIconKind;
    items: Array<{ name: string; price: number }>;
  }

  const drawVerticalCategoryIcon = (
    ctx: CanvasRenderingContext2D,
    kind: VerticalIconKind,
    cx: number,
    cy: number
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#f2a832';
    ctx.fillStyle = '#f2a832';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (kind === 'tea' || kind === 'coffee') {
      // Teacup + saucer + steam curls
      ctx.beginPath();
      ctx.moveTo(-18, -4);
      ctx.lineTo(14, -4);
      ctx.lineTo(10, 14);
      ctx.quadraticCurveTo(-2, 20, -14, 14);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, 4, 6.5, -Math.PI / 2, Math.PI / 2, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-21, 20);
      ctx.quadraticCurveTo(-2, 26, 17, 20);
      ctx.stroke();
      ctx.lineWidth = 2.4;
      for (const sx of [-9, -2, 5]) {
        ctx.beginPath();
        ctx.moveTo(sx, -10);
        ctx.bezierCurveTo(sx - 4, -15, sx + 4, -19, sx, -24);
        ctx.stroke();
      }
    } else if (kind === 'cold-coffee' || kind === 'cooler' || kind === 'shake') {
      // Tall café cold beverage glass + straw + dome lid
      ctx.beginPath();
      ctx.moveTo(-12, -8);
      ctx.lineTo(12, -8);
      ctx.lineTo(9, 20);
      ctx.lineTo(-9, 20);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -8, 12, Math.PI, 0, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3, -12);
      ctx.lineTo(9, -24);
      ctx.lineTo(15, -24);
      ctx.stroke();
    } else if (kind === 'pizza') {
      // Pizza slice with toppings
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(-19, 17);
      ctx.quadraticCurveTo(0, 24, 19, 17);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-15, 11);
      ctx.quadraticCurveTo(0, 17, 15, 11);
      ctx.stroke();
      for (const [px, py] of [
        [0, -4],
        [-6, 6],
        [6, 5],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'garlic-bread' || kind === 'paratha') {
      // Warm flatbread / paratha plate with herbal lines
      ctx.beginPath();
      ctx.ellipse(0, 3, 22, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 3, 14, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-9, 1);
      ctx.lineTo(9, 5);
      ctx.moveTo(-5, -3);
      ctx.lineTo(6, 9);
      ctx.stroke();
    } else if (kind === 'gujarati' || kind === 'snacks') {
      // Croissant / crispy snack bowl icon
      ctx.beginPath();
      ctx.moveTo(-20, 4);
      ctx.quadraticCurveTo(0, -18, 20, 4);
      ctx.quadraticCurveTo(0, 18, -20, 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-9, -4);
      ctx.lineTo(-5, 10);
      ctx.moveTo(9, -4);
      ctx.lineTo(5, 10);
      ctx.stroke();
    } else if (kind === 'burger') {
      // Stacked gourmet burger icon
      ctx.beginPath();
      ctx.arc(0, -2, 18, Math.PI, 0, false);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-20, 5);
      ctx.lineTo(20, 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-17, 12);
      ctx.lineTo(17, 12);
      ctx.quadraticCurveTo(17, 20, 10, 20);
      ctx.lineTo(-10, 20);
      ctx.quadraticCurveTo(-17, 20, -17, 12);
      ctx.stroke();
    } else if (kind === 'sandwich') {
      // Diagonal double-decker sandwich triangle icon
      ctx.beginPath();
      ctx.moveTo(-19, 12);
      ctx.lineTo(2, -14);
      ctx.lineTo(20, 6);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, 17);
      ctx.lineTo(18, 12);
      ctx.stroke();
    } else if (kind === 'wrap' || kind === 'pasta') {
      // Swirling pasta bowl & fork icon
      ctx.beginPath();
      ctx.arc(0, 4, 18, 0, Math.PI, false);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 2, 9, Math.PI, 0, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, -16);
      ctx.lineTo(4, 2);
      ctx.stroke();
    } else {
      // Crisp fries & Maggi box icon
      ctx.beginPath();
      ctx.moveTo(-13, -3);
      ctx.lineTo(13, -3);
      ctx.lineTo(10, 20);
      ctx.lineTo(-10, 20);
      ctx.closePath();
      ctx.stroke();
      for (const fx of [-7, -2, 3, 8]) {
        ctx.beginPath();
        ctx.moveTo(fx, -3);
        ctx.lineTo(fx + (fx > 0 ? 2 : -2), -17);
        ctx.stroke();
      }
    }

    ctx.restore();
  };

  const makeVerticalMenuCanvas = (
    shop: ShopMenuGroup,
    sections: VerticalMenuSection[]
  ) => {
    const W = 896;
    const H = 1536;
    const RES = 1.5;
    const [c, ctx] = makeCanvas(Math.round(W * RES), Math.round(H * RES));
    ctx.scale(RES, RES);

    // Rich deep matte charcoal slate backdrop with high-contrast depth vignette
    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.25, 80, W * 0.5, H * 0.52, H * 0.72);
    bgGrad.addColorStop(0, '#13151a');
    bgGrad.addColorStop(0.6, '#0c0d11');
    bgGrad.addColorStop(1, '#07080b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle dark botanical corner leaf silhouettes matching reference aesthetic
    ctx.save();
    ctx.strokeStyle = 'rgba(218, 165, 80, 0.16)';
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side === -1 ? 26 : W - 26, 26);
      ctx.scale(side * -1, 1);
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(24 + i * 20, 22 + i * 16, 18, 7, 0.55 + i * 0.12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    // Fine warm-gold architectural inner frame line
    ctx.strokeStyle = 'rgba(244, 178, 64, 0.44)';
    ctx.lineWidth = 2.8;
    ctx.strokeRect(24, 24, W - 48, H - 48);

    // Brand Wordmark Header: "TeaStreet" + golden cup smile & steam swirls
    const brandX = W / 2;
    const brandY = 104;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 74px Outfit, Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TeaStreet', brandX, brandY);

    ctx.fillStyle = '#f7ac2e';
    ctx.beginPath();
    ctx.moveTo(brandX + 58, brandY + 34);
    ctx.quadraticCurveTo(brandX + 98, brandY + 62, brandX + 138, brandY + 34);
    ctx.quadraticCurveTo(brandX + 98, brandY + 48, brandX + 58, brandY + 34);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(brandX + 94, brandY - 34);
    ctx.bezierCurveTo(brandX + 82, brandY - 52, brandX + 108, brandY - 64, brandX + 96, brandY - 84);
    ctx.bezierCurveTo(brandX + 118, brandY - 68, brandX + 102, brandY - 48, brandX + 94, brandY - 34);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(brandX + 112, brandY - 32);
    ctx.bezierCurveTo(brandX + 112, brandY - 46, brandX + 134, brandY - 56, brandX + 122, brandY - 72);
    ctx.bezierCurveTo(brandX + 138, brandY - 56, brandX + 122, brandY - 42, brandX + 112, brandY - 32);
    ctx.fill();
    ctx.restore();

    // Editorial italic "Menu" title flanked by warm golden horizontal rule lines
    const menuY = 186;
    ctx.save();
    ctx.strokeStyle = 'rgba(246, 178, 62, 0.78)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(118, menuY);
    ctx.lineTo(W / 2 - 96, menuY);
    ctx.moveTo(W / 2 + 96, menuY);
    ctx.lineTo(W - 118, menuY);
    ctx.stroke();

    ctx.fillStyle = '#f8b642';
    ctx.font = 'italic 600 45px Georgia, Playfair Display, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Menu', W / 2, menuY);

    ctx.fillStyle = '#d4cbbe';
    ctx.font = '600 20px Plus Jakarta Sans, sans-serif';
    ctx.fillText(shop.kicker, W / 2, 232);
    ctx.restore();

    // Category Sections (icon left + bold amber category heading + crisp white item rows & ₹ prices)
    const startY = 282;
    const footerReserve = 108;
    const availH = H - startY - footerReserve;
    const sectionGap = 22;
    const totalRows = sections.reduce((acc, sec) => acc + sec.items.length, 0);
    const headerFootprint = sections.length * 52 + (sections.length - 1) * sectionGap;
    const rowH = Math.min(44, Math.floor((availH - headerFootprint) / Math.max(totalRows, 1)));

    const iconX = 96;
    const textX = 148;
    const priceX = W - 76;

    let cursorY = startY;
    sections.forEach((sec, sIdx) => {
      // Golden category icon aligned alongside heading & top items
      drawVerticalCategoryIcon(ctx, sec.icon, iconX, cursorY + 34);

      // Category Heading
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f7b239';
      ctx.font = '700 33px Outfit, Plus Jakarta Sans, sans-serif';
      ctx.fillText(sec.title, textX, cursorY + 18);

      cursorY += 50;

      // Item rows
      sec.items.forEach((item) => {
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#faf6ee';
        ctx.font = '600 26.5px Plus Jakarta Sans, sans-serif';
        const maxChars = 29;
        const label =
          item.name.length > maxChars
            ? `${item.name.slice(0, maxChars - 1)}…`
            : item.name;
        ctx.fillText(label, textX, cursorY);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffe6b8';
        ctx.font = '700 26.5px Outfit, Plus Jakarta Sans, sans-serif';
        ctx.fillText(`₹ ${item.price}`, priceX, cursorY);

        cursorY += rowH;
      });

      if (sIdx < sections.length - 1) {
        ctx.fillStyle = 'rgba(255, 240, 214, 0.12)';
        ctx.fillRect(textX, cursorY + 2, priceX - textX, 1.5);
        cursorY += sectionGap;
      }
    });

    // Bottom Golden Wave Ribbon matching the reference menu display board
    ctx.save();
    const waveGrad = ctx.createLinearGradient(0, H - 86, W, H);
    waveGrad.addColorStop(0, '#c67a16');
    waveGrad.addColorStop(0.45, '#f6b134');
    waveGrad.addColorStop(0.75, '#ffd068');
    waveGrad.addColorStop(1, '#d8881a');
    ctx.fillStyle = waveGrad;
    ctx.beginPath();
    ctx.moveTo(0, H - 56);
    ctx.bezierCurveTo(W * 0.28, H - 96, W * 0.62, H - 14, W, H - 64);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Dark lower accent cut for sleek two-tone gold ribbon effect
    ctx.fillStyle = 'rgba(12, 13, 17, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, H - 30);
    ctx.bezierCurveTo(W * 0.36, H - 62, W * 0.72, H - 6, W, H - 36);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const tex = configureTexture(c, {
      srgb: true,
      clamp: true,
      anisotropy: maxAnisotropy,
    });
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return track(tex);
  };

  const pickItems = (shop: ShopMenuGroup, catId: string, count: number) =>
    (shop.categories.find((c) => c.id === catId)?.items ?? [])
      .slice(0, count)
      .map((item) => ({ name: item.name, price: item.price }));

  const verticalMenuTea = makeVerticalMenuCanvas(SHOPS_MENU_DATA[0], [
    {
      title: 'Hot Tea',
      icon: 'tea',
      items: pickItems(SHOPS_MENU_DATA[0], 'hot-tea', 4),
    },
    {
      title: 'Hot Coffee',
      icon: 'coffee',
      items: pickItems(SHOPS_MENU_DATA[0], 'hot-coffee', 4),
    },
    {
      title: 'Cold Coffee',
      icon: 'cold-coffee',
      items: pickItems(SHOPS_MENU_DATA[0], 'cold-coffee', 4),
    },
    {
      title: 'Cooler & Ice Tea',
      icon: 'cooler',
      items: [
        ...pickItems(SHOPS_MENU_DATA[0], 'ice-tea', 2),
        ...pickItems(SHOPS_MENU_DATA[0], 'cooler', 2),
      ],
    },
    {
      title: 'Lassi & Thickshakes',
      icon: 'shake',
      items: [
        ...pickItems(SHOPS_MENU_DATA[0], 'lassi-curd', 2),
        ...pickItems(SHOPS_MENU_DATA[0], 'thickshake', 2),
      ],
    },
  ]);

  const verticalMenuPizza = makeVerticalMenuCanvas(SHOPS_MENU_DATA[1], [
    {
      title: 'Wood-Fired Pizza',
      icon: 'pizza',
      items: pickItems(SHOPS_MENU_DATA[1], 'pizza', 4),
    },
    {
      title: 'Garlic Bread',
      icon: 'garlic-bread',
      items: pickItems(SHOPS_MENU_DATA[1], 'garlic-bread', 3),
    },
    {
      title: 'Gujarati Snacks',
      icon: 'gujarati',
      items: [
        ...pickItems(SHOPS_MENU_DATA[1], 'gathiya-jalebi', 2),
        ...pickItems(SHOPS_MENU_DATA[1], 'gujarati-snacks', 2),
      ],
    },
    {
      title: 'Stuffed Paratha',
      icon: 'paratha',
      items: pickItems(SHOPS_MENU_DATA[1], 'stuffed-paratha', 3),
    },
    {
      title: 'Samosa & Tit-Bits',
      icon: 'snacks',
      items: [
        ...pickItems(SHOPS_MENU_DATA[1], 'samosa', 2),
        ...pickItems(SHOPS_MENU_DATA[1], 'tit-bits', 2),
      ],
    },
  ]);

  const verticalMenuBurger = makeVerticalMenuCanvas(SHOPS_MENU_DATA[2], [
    {
      title: 'Craft Burgers',
      icon: 'burger',
      items: pickItems(SHOPS_MENU_DATA[2], 'burger', 4),
    },
    {
      title: 'Grilled Sandwiches',
      icon: 'sandwich',
      items: pickItems(SHOPS_MENU_DATA[2], 'sandwich', 4),
    },
    {
      title: 'Top Loaded & Wraps',
      icon: 'wrap',
      items: [
        ...pickItems(SHOPS_MENU_DATA[2], 'top-loaded-sandwich', 2),
        ...pickItems(SHOPS_MENU_DATA[2], 'wraps', 2),
      ],
    },
    {
      title: 'Artisan Pasta',
      icon: 'pasta',
      items: pickItems(SHOPS_MENU_DATA[2], 'pasta', 3),
    },
    {
      title: 'Fries & Maggi',
      icon: 'fries',
      items: [
        ...pickItems(SHOPS_MENU_DATA[2], 'fries-faralis', 2),
        ...pickItems(SHOPS_MENU_DATA[2], 'maggi', 2),
      ],
    },
  ]);

  // 12. Illuminated Shop Fascia Signs (Ribbed Matte-Black Panel + Glowing Icon & White Title)
  const makeFoodSignCanvas = (type: 'tea' | 'pizza' | 'burger') => {
    const [c, ctx] = makeCanvas(768, 256);
    ctx.scale(768 / 1024, 256 / 340);

    // Subtle vertical dark architectural metal slat backdrop
    ctx.fillStyle = '#090a0d';
    ctx.fillRect(0, 0, 1024, 340);
    const slats = 48;
    const sw = 1024 / slats;
    for (let i = 0; i < slats; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#111317' : '#0a0b0e';
      ctx.fillRect(i * sw, 0, sw * 0.68, 340);
    }

    ctx.strokeStyle = '#ffae38';
    ctx.fillStyle = '#ffae38';
    ctx.shadowColor = '#ff8c1a';
    ctx.shadowBlur = 24;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    let label = 'Tea & Coffee';

    if (type === 'tea') {
      label = 'Tea & Coffee';
      // Steaming artisan teacup icon matching Shop 1 in Section 02 reference
      ctx.beginPath();
      ctx.moveTo(458, 96);
      ctx.lineTo(562, 96);
      ctx.lineTo(552, 166);
      ctx.quadraticCurveTo(510, 186, 468, 166);
      ctx.closePath();
      ctx.stroke();

      // Cup handle
      ctx.beginPath();
      ctx.arc(562, 126, 22, -Math.PI / 2.2, Math.PI / 2.2, false);
      ctx.stroke();

      // Saucer arc
      ctx.beginPath();
      ctx.moveTo(446, 188);
      ctx.quadraticCurveTo(510, 204, 574, 188);
      ctx.stroke();

      // Rising steam curls
      ctx.lineWidth = 7;
      for (const sx of [488, 512, 536]) {
        ctx.beginPath();
        ctx.moveTo(sx, 78);
        ctx.bezierCurveTo(sx - 10, 62, sx + 10, 48, sx, 30);
        ctx.stroke();
      }
    } else if (type === 'pizza') {
      label = 'Pizza & Snacks';
      // Stylized glowing pizza slice matching Shop 2 in reference
      ctx.beginPath();
      ctx.moveTo(512, 34);
      ctx.lineTo(440, 174);
      ctx.quadraticCurveTo(512, 200, 584, 174);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(452, 154);
      ctx.quadraticCurveTo(512, 178, 572, 154);
      ctx.stroke();

      for (const [px, py, pr] of [
        [512, 96, 10],
        [488, 134, 9],
        [536, 132, 9],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      label = 'Burgers & More';
      // Stylized glowing burger icon matching Shop 3 in reference
      ctx.beginPath();
      ctx.arc(512, 118, 62, Math.PI, 0, false);
      ctx.closePath();
      ctx.stroke();

      // Patty & melted wave
      ctx.beginPath();
      ctx.moveTo(444, 140);
      ctx.lineTo(580, 140);
      ctx.stroke();

      // Bottom bun
      ctx.beginPath();
      ctx.moveTo(452, 160);
      ctx.lineTo(572, 160);
      ctx.quadraticCurveTo(572, 184, 548, 184);
      ctx.lineTo(476, 184);
      ctx.quadraticCurveTo(452, 184, 452, 160);
      ctx.stroke();
    }

    // Crisp warm-white illuminated shop title right beneath icon
    ctx.shadowColor = 'rgba(255, 210, 145, 0.72)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#fff6e8';
    ctx.font = '700 72px Outfit, Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 512, 272);

    return track(configureTexture(c, { srgb: true, clamp: true, anisotropy: aniso }));
  };

  const signTea = makeFoodSignCanvas('tea');
  const signPizza = makeFoodSignCanvas('pizza');
  const signBurger = makeFoodSignCanvas('burger');

  // 13. Right-Wall Physical TeaStreet Signboard (Official Brand Logo + Emissive Map)
  const [sbC, sbCtx] = makeCanvas(768, 308);
  const [sbE, sbECtx] = makeCanvas(768, 308);

  const drawFallbackSignboard = () => {
    sbCtx.save();
    sbECtx.save();
    sbCtx.scale(768 / 1024, 308 / 410);
    sbECtx.scale(768 / 1024, 308 / 410);

    sbCtx.fillStyle = '#0c0d10';
    sbCtx.fillRect(0, 0, 1024, 410);
    sbECtx.fillStyle = '#000000';
    sbECtx.fillRect(0, 0, 1024, 410);

    // Draw warm-white TeaStreet typography + golden-orange steam & cup arc
    for (const ctx of [sbCtx, sbECtx]) {
      ctx.save();
      ctx.shadowColor = '#ffbb66';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#fff5e4';
      ctx.font = '700 156px Outfit, Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TeaStreet', 512, 224);

      // Golden-orange cup smile below the "ee"
      ctx.shadowColor = '#ff981a';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#f8a825';
      ctx.beginPath();
      ctx.moveTo(645, 292);
      ctx.quadraticCurveTo(732, 360, 818, 292);
      ctx.quadraticCurveTo(732, 330, 645, 292);
      ctx.fill();

      // Golden-orange double steam swirls above "ee"
      ctx.beginPath();
      ctx.moveTo(730, 150);
      ctx.bezierCurveTo(705, 110, 765, 85, 738, 36);
      ctx.bezierCurveTo(785, 72, 745, 112, 730, 150);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(754, 154);
      ctx.bezierCurveTo(754, 124, 804, 106, 782, 68);
      ctx.bezierCurveTo(812, 104, 774, 134, 754, 154);
      ctx.fill();
      ctx.restore();
    }

    sbCtx.restore();
    sbECtx.restore();
  };
  drawFallbackSignboard();

  const signboardColor = track(
    configureTexture(sbC, { srgb: true, clamp: true, anisotropy: aniso })
  );
  const signboardEmissive = track(
    configureTexture(sbE, { srgb: true, clamp: true, anisotropy: aniso })
  );

  // Hydrate signboard with the user's official transparent PNG logo
  if (typeof window !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      sbCtx.save();
      sbECtx.save();
      sbCtx.scale(768 / 1024, 308 / 410);
      sbECtx.scale(768 / 1024, 308 / 410);

      sbCtx.fillStyle = '#0b0c0f';
      sbCtx.fillRect(0, 0, 1024, 410);
      sbECtx.fillStyle = '#000000';
      sbECtx.fillRect(0, 0, 1024, 410);

      const padX = 86;
      const targetW = 1024 - padX * 2;
      const targetH = (img.height / img.width) * targetW;
      const offsetY = (410 - targetH) / 2;

      // Soft golden halo glow behind logo letters
      sbCtx.save();
      sbCtx.shadowColor = 'rgba(255, 180, 76, 0.72)';
      sbCtx.shadowBlur = 24;
      sbCtx.drawImage(img, padX, offsetY, targetW, targetH);
      sbCtx.restore();

      sbECtx.save();
      sbECtx.shadowColor = 'rgba(255, 170, 62, 0.9)';
      sbECtx.shadowBlur = 26;
      sbECtx.drawImage(img, padX, offsetY, targetW, targetH);
      sbECtx.restore();

      sbCtx.restore();
      sbECtx.restore();

      signboardColor.needsUpdate = true;
      signboardEmissive.needsUpdate = true;
    };
    img.src = '/assets/aistudio/image_dd8ffeb5.png';
  }

  // 14. Realistic Botanical Compound Leaf Sprig (Alpha-Cutout Canopy Foliage)
  const [lfC, lfCtx] = makeCanvas(256, 256);
  {
    lfCtx.clearRect(0, 0, 256, 256);
    // Slender central twig
    lfCtx.strokeStyle = '#334022';
    lfCtx.lineWidth = 4;
    lfCtx.beginPath();
    lfCtx.moveTo(128, 248);
    lfCtx.quadraticCurveTo(125, 130, 128, 26);
    lfCtx.stroke();

    const drawLeaf = (
      cx: number,
      cy: number,
      len: number,
      wid: number,
      angle: number,
      hueShift: number
    ) => {
      lfCtx.save();
      lfCtx.translate(cx, cy);
      lfCtx.rotate(angle);
      const grad = lfCtx.createLinearGradient(0, 0, 0, -len);
      grad.addColorStop(0, `rgb(${68 + hueShift}, ${118 + hueShift}, ${44})`);
      grad.addColorStop(0.55, `rgb(${98 + hueShift}, ${152 + hueShift}, ${54})`);
      grad.addColorStop(1, `rgb(${132 + hueShift}, ${178 + hueShift}, ${66})`);
      lfCtx.fillStyle = grad;
      lfCtx.beginPath();
      lfCtx.moveTo(0, 0);
      lfCtx.bezierCurveTo(-wid, -len * 0.28, -wid * 0.85, -len * 0.74, 0, -len);
      lfCtx.bezierCurveTo(wid * 0.85, -len * 0.74, wid, -len * 0.28, 0, 0);
      lfCtx.closePath();
      lfCtx.fill();

      // Central midrib vein
      lfCtx.strokeStyle = 'rgba(182, 214, 108, 0.5)';
      lfCtx.lineWidth = 1.5;
      lfCtx.beginPath();
      lfCtx.moveTo(0, -2);
      lfCtx.lineTo(0, -len * 0.88);
      lfCtx.stroke();
      lfCtx.restore();
    };

    // Paired botanical compound leaflets (like tropical neem/ashoka/ficus canopy)
    drawLeaf(128, 42, 62, 18, 0, 10);
    drawLeaf(126, 76, 68, 19, -0.78, 4);
    drawLeaf(130, 76, 68, 19, 0.78, -4);
    drawLeaf(126, 120, 76, 21, -0.96, 8);
    drawLeaf(130, 120, 76, 21, 0.96, 0);
    drawLeaf(126, 168, 74, 21, -1.08, -6);
    drawLeaf(130, 168, 74, 21, 1.08, 6);
    drawLeaf(127, 212, 62, 18, -1.18, -8);
    drawLeaf(129, 212, 62, 18, 1.18, -2);
  }
  const leafSprig = track(
    configureTexture(lfC, { srgb: true, clamp: true, anisotropy: aniso })
  );

  // 15. Architectural Wall Sconce Double-Cone Light Wash Texture
  const [scC, scCtx] = makeCanvas(128, 256);
  {
    scCtx.clearRect(0, 0, 128, 256);
    scCtx.scale(0.5, 0.5);
    // Upper cone
    const drawCone = (dir: -1 | 1) => {
      scCtx.save();
      scCtx.translate(128, 256);
      scCtx.scale(1, dir);
      scCtx.beginPath();
      scCtx.moveTo(-14, 4);
      scCtx.lineTo(-124, 248);
      scCtx.lineTo(124, 248);
      scCtx.lineTo(14, 4);
      scCtx.closePath();
      scCtx.clip();

      const grad = scCtx.createRadialGradient(0, 10, 6, 0, 45, 240);
      grad.addColorStop(0, 'rgba(255, 206, 130, 0.92)');
      grad.addColorStop(0.28, 'rgba(255, 162, 68, 0.56)');
      grad.addColorStop(0.65, 'rgba(230, 122, 34, 0.16)');
      grad.addColorStop(1, 'rgba(200, 95, 20, 0)');
      scCtx.fillStyle = grad;
      scCtx.fillRect(-128, 0, 256, 256);
      scCtx.restore();
    };
    drawCone(-1);
    drawCone(1);
  }
  const sconceWash = track(
    configureTexture(scC, { srgb: true, clamp: true, anisotropy: 4 })
  );

  // 16. Soft Steam Puff Texture (Rising Hot Tea Steam)
  const [stC, stCtx] = makeCanvas(128, 128);
  {
    const g = stCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
    g.addColorStop(0, 'rgba(255, 246, 232, 0.55)');
    g.addColorStop(0.42, 'rgba(255, 235, 210, 0.22)');
    g.addColorStop(1, 'rgba(255, 230, 200, 0)');
    stCtx.fillStyle = g;
    stCtx.fillRect(0, 0, 128, 128);
  }
  const steamPuff = track(configureTexture(stC, { srgb: true, clamp: true, anisotropy: 2 }));

  // 17. Soft Radial Ambient-Occlusion Contact Shadow Texture (tables, chairs, pots)
  const [csC, csCtx] = makeCanvas(128, 128);
  {
    const g = csCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(4, 6, 10, 0.62)');
    g.addColorStop(0.5, 'rgba(4, 6, 10, 0.28)');
    g.addColorStop(1, 'rgba(4, 6, 10, 0)');
    csCtx.fillStyle = g;
    csCtx.fillRect(0, 0, 128, 128);
  }
  const contactShadow = track(configureTexture(csC, { srgb: true, clamp: true, anisotropy: 2 }));

  // 18. TeaStreet Branded Ceramic Teacup Porcelain Texture (wraps cleanly around cup wall)
  const [cupC, cupCtx] = makeCanvas(512, 128);
  {
    cupCtx.scale(0.5, 0.5);
    // Warm glazed cream-ivory bone china surface
    const g = cupCtx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#f7f2e8');
    g.addColorStop(0.55, '#efe8da');
    g.addColorStop(1, '#dfd6c5');
    cupCtx.fillStyle = g;
    cupCtx.fillRect(0, 0, 1024, 256);

    // Subtle delicate golden-rim ceramic stripe near lip
    cupCtx.fillStyle = 'rgba(196, 146, 70, 0.42)';
    cupCtx.fillRect(0, 14, 1024, 5);

    // Crisp TeaStreet wordmark printed on both front & back of cup
    for (const cx of [256, 768]) {
      cupCtx.fillStyle = '#1b1917';
      cupCtx.font = '700 44px Outfit, Plus Jakarta Sans, sans-serif';
      cupCtx.textAlign = 'center';
      cupCtx.textBaseline = 'middle';
      cupCtx.fillText('TeaStreet', cx, 134);

      // Subtle amber cup smile accent beneath the "ee"
      cupCtx.fillStyle = '#d88b24';
      cupCtx.beginPath();
      cupCtx.moveTo(cx + 36, 158);
      cupCtx.quadraticCurveTo(cx + 62, 174, cx + 88, 158);
      cupCtx.quadraticCurveTo(cx + 62, 166, cx + 36, 158);
      cupCtx.fill();
    }
  }
  const teaCupLogo = track(
    configureTexture(cupC, { srgb: true, clamp: false, anisotropy: aniso })
  );

  // 19. Section 07 Hero Matte-Satin Black Ceramic TeaStreet Cup Texture
  // Centered cleanly at u = 0.5 for LatheGeometry frontal alignment
  const [bCupC, bCupCtx] = makeCanvas(768, 288);
  {
    // Deep matte-satin obsidian stoneware glaze gradient
    const g = bCupCtx.createLinearGradient(0, 0, 0, 288);
    g.addColorStop(0, '#191b20');
    g.addColorStop(0.28, '#14161b');
    g.addColorStop(0.76, '#101216');
    g.addColorStop(1, '#0b0c10');
    bCupCtx.fillStyle = g;
    bCupCtx.fillRect(0, 0, 768, 288);

    // Subtle organic stoneware ceramic micro-glaze speckle via fast pixel noise
    applyPixelNoise(bCupCtx, 768, 288, 1919, 5, 0.2);

    bCupCtx.save();
    bCupCtx.scale(0.75, 0.75);

    // Subtle warm brushed-gold architectural ceramic lip hairline
    bCupCtx.fillStyle = 'rgba(228, 168, 72, 0.52)';
    bCupCtx.fillRect(0, 14, 1024, 4);

    // Crisp warm-ivory TeaStreet wordmark + amber smile & steam emblem facing camera (cx = 512)
    const cx = 512;
    const cy = 198;
    bCupCtx.fillStyle = '#f8f2e6';
    bCupCtx.font = '700 58px Outfit, Plus Jakarta Sans, sans-serif';
    bCupCtx.textAlign = 'center';
    bCupCtx.textBaseline = 'middle';
    bCupCtx.fillText('TeaStreet', cx, cy);

    // Warm golden-amber cup smile beneath "ee"
    bCupCtx.fillStyle = '#f4a835';
    bCupCtx.beginPath();
    bCupCtx.moveTo(cx + 46, cy + 28);
    bCupCtx.quadraticCurveTo(cx + 80, cy + 50, cx + 114, cy + 28);
    bCupCtx.quadraticCurveTo(cx + 80, cy + 40, cx + 46, cy + 28);
    bCupCtx.fill();

    // Subtle amber double steam accents above "ee"
    bCupCtx.beginPath();
    bCupCtx.moveTo(cx + 76, cy - 28);
    bCupCtx.bezierCurveTo(cx + 66, cy - 42, cx + 88, cy - 52, cx + 78, cy - 70);
    bCupCtx.bezierCurveTo(cx + 96, cy - 56, cx + 82, cy - 40, cx + 76, cy - 28);
    bCupCtx.fill();

    bCupCtx.beginPath();
    bCupCtx.moveTo(cx + 90, cy - 26);
    bCupCtx.bezierCurveTo(cx + 90, cy - 38, cx + 108, cy - 46, cx + 98, cy - 60);
    bCupCtx.bezierCurveTo(cx + 112, cy - 46, cx + 98, cy - 34, cx + 90, cy - 26);
    bCupCtx.fill();
    bCupCtx.restore();
  }
  const blackTeaCupLogo = track(
    configureTexture(bCupC, { srgb: true, clamp: false, anisotropy: aniso })
  );

  return {
    concreteColor,
    concreteBump,
    concreteRoughness,
    plasterColor,
    asphaltColor,
    asphaltBump,
    rampColor,
    rampBump,
    slateColor,
    slateBump,
    slateRoughness,
    flutedWoodColor,
    flutedWoodBump,
    tableWoodColor,
    tableWoodBump,
    rattanColor,
    rattanBump,
    gravelColor,
    gravelBump,
    corrugatedBump,
    barkColor,
    barkBump,
    menuTea,
    menuPizza,
    menuBurger,
    verticalMenuTea,
    verticalMenuPizza,
    verticalMenuBurger,
    signTea,
    signPizza,
    signBurger,
    signboardColor,
    signboardEmissive,
    leafSprig,
    sconceWash,
    steamPuff,
    contactShadow,
    teaCupLogo,
    blackTeaCupLogo,
    dispose: () => {
      for (const tex of allTextures) {
        tex.dispose();
      }
    },
  };
}
