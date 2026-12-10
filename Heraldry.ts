/**
 * Pixel art drawn in code, after the repo's sprite/portrait engine:
 * house crests, 24x24 lord portraits (dithered 3-tone light, rim light),
 * and small walking figures (villagers, soldiers, bandits).
 */
import type { FactionDef } from '../config/schema';

const cache = new Map<string, HTMLCanvasElement>();

function mk(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return { c, g };
}

function scaleUp(src: HTMLCanvasElement, k: number) {
  const { c, g } = mk(src.width * k, src.height * k);
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

function hex(h: string) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(a: string, b: string, t: number) {
  const x = hex(a), y = hex(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
}
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
/** Ordered-dither pick from a ramp (dark -> light). */
function ramp(cols: string[], v: number, x: number, y: number) {
  const t = Math.max(0, Math.min(0.999, v)) * (cols.length - 1);
  const i = Math.floor(t), f = t - i;
  return f * 16 > BAYER[y & 3][x & 3] ? cols[Math.min(cols.length - 1, i + 1)] : cols[i];
}

// ------------------------------------------------------------------ crest

const SYMBOLS: Record<string, string[]> = {
  wheat: ['..#..', '.###.', '..#..', '.###.', '..#..'],
  crow: ['.....', '##.##', '.###.', '..#..', '.#.#.'],
  tower: ['#.#.#', '#####', '.###.', '.#.#.', '.###.'],
  coin: ['.###.', '##.##', '#.#.#', '##.##', '.###.'],
  book: ['##.##', '#####', '#####', '#####', '.....'],
};

/** 16x18 shield, scaled by k. */
export function crest(h: FactionDef, k = 3): HTMLCanvasElement {
  const key = `crest:${h.id}:${k}`;
  if (cache.has(key)) return cache.get(key)!;
  const W = 16, H = 18, { c, g } = mk(W, H);
  const inShield = (x: number, y: number) => {
    if (y < 12) return x >= 1 && x <= 14;
    const half = 7.5 - (y - 12) * 1.25;
    return Math.abs(x - 7.5) <= half;
  };
  const { field, charge, pattern, symbol } = h.crest;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inShield(x, y)) continue;
    let col = field;
    const onPattern =
      pattern === 'chevron' ? Math.abs(Math.abs(x - 7.5) - (13 - y)) < 1.6 && y > 5 :
      pattern === 'pale' ? x >= 6 && x <= 9 :
      pattern === 'bend' ? Math.abs(x - y) < 2 :
      pattern === 'cross' ? (x >= 7 && x <= 8) || (y >= 7 && y <= 8) :
      pattern === 'saltire' ? Math.abs(x - y * 0.85) < 1.3 || Math.abs(15 - x - y * 0.85) < 1.3 : false;
    if (onPattern) col = charge;
    // light from the upper left
    const shade = (x + y) / (W + H);
    g.fillStyle = mix(col, shade < 0.35 ? '#ffffff' : '#000000', shade < 0.35 ? 0.18 : (shade - 0.35) * 0.4);
    g.fillRect(x, y, 1, 1);
  }
  const sym = SYMBOLS[symbol] ?? SYMBOLS.tower;
  const symCol = pattern === 'pale' || pattern === 'cross' ? '#f3e7cf' : charge;
  sym.forEach((row, yy) => [...row].forEach((ch, xx) => { if (ch === '#') { g.fillStyle = symCol; g.fillRect(5 + xx, 3 + yy, 1, 1); } }));
  // gold rim
  g.fillStyle = '#c9a04a';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inShield(x, y)) continue;
    if (!inShield(x - 1, y) || !inShield(x + 1, y) || !inShield(x, y - 1) || !inShield(x, y + 1) || y === 0) g.fillRect(x, y, 1, 1);
  }
  const out = scaleUp(c, k);
  cache.set(key, out);
  return out;
}

// --------------------------------------------------------------- portrait

/** 24x24 lord portrait, scaled by k: dithered house-coloured light, rim light, frame. */
export function portrait(h: FactionDef, k = 3): HTMLCanvasElement {
  const key = `portrait:${h.id}:${k}`;
  if (cache.has(key)) return cache.get(key)!;
  const S = 24, { c, g } = mk(S, S);
  const bg = [mix(h.color, '#000000', 0.82), mix(h.color, '#000000', 0.65), mix(h.color, '#000000', 0.45)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - 16, y - 6) / 24;
    g.fillStyle = ramp(bg, 1 - d * 1.5, x, y);
    g.fillRect(x, y, 1, 1);
  }
  const px = (x: number, y: number, w: number, hh: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, w, hh); };
  const L = h.lord, skinD = mix(L.skin, '#000000', 0.28), cloth = h.color, clothD = mix(h.color, '#000000', 0.4);
  // shoulders and robe
  px(4, 18, 16, 6, clothD); px(5, 17, 14, 2, cloth); px(10, 18, 4, 6, mix(h.color, '#ffffff', 0.25));
  px(9, 17, 6, 2, '#c9a04a'); // gold collar
  // neck + head
  px(10, 15, 4, 3, skinD);
  px(8, 7, 8, 9, L.skin); px(8, 13, 8, 3, skinD); px(15, 8, 1, 7, skinD);
  // hair
  px(7, 5, 10, 3, L.hair); px(7, 7, 2, 5, L.hair); px(16, 7, 1, 4, L.hair);
  if (L.beard) { px(8, 12, 8, 4, L.hair); px(9, 16, 6, 1, L.hair); px(10, 13, 4, 1, mix(L.skin, '#000000', 0.35)); }
  else px(10, 13, 4, 1, mix(L.skin, '#7a3324', 0.45));
  // eyes and brow (gazing left)
  px(9, 10, 2, 1, '#1e1a18'); px(13, 10, 2, 1, '#1e1a18'); px(9, 9, 2, 1, L.hair); px(13, 9, 2, 1, L.hair);
  px(11, 11, 2, 2, skinD);
  // crown
  px(7, 3, 10, 2, '#c9a04a'); px(7, 2, 1, 1, '#e8c468'); px(11, 1, 2, 2, '#e8c468'); px(16, 2, 1, 1, '#e8c468'); px(11, 3, 2, 1, '#c23a2e');
  // rim light on the lit (right) edge
  const img = g.getImageData(0, 0, S, S).data;
  const rim = mix(h.color, '#ffffff', 0.55);
  g.fillStyle = rim;
  for (let y = 1; y < S; y++) for (let x = 6; x < 18; x++) {
    const i = (y * S + x) * 4, j = (y * S + x + 1) * 4;
    const isFig = (ii: number) => {
      const r = img[ii], gg = img[ii + 1], b = img[ii + 2];
      return bg.every((col) => { const [cr, cg, cb] = col.match(/\d+/g)!.map(Number); return Math.abs(cr - r) + Math.abs(cg - gg) + Math.abs(cb - b) > 30; });
    };
    if (isFig(i) && !isFig(j) && x > 12) g.fillRect(x, y, 1, 1);
  }
  // frame
  const out = scaleUp(c, k), og = out.getContext('2d')!;
  og.fillStyle = '#1e160e'; og.fillRect(0, 0, out.width, k); og.fillRect(0, out.height - k, out.width, k); og.fillRect(0, 0, k, out.height); og.fillRect(out.width - k, 0, k, out.height);
  og.fillStyle = rim; og.globalAlpha = 0.8; og.fillRect(k, k, out.width - 2 * k, 1); og.globalAlpha = 1;
  cache.set(key, out);
  return out;
}

// ---------------------------------------------------------------- figures

export type FigureKind = 'villager' | 'carrier' | 'soldier' | 'bandit';

/** 2-frame walk cycle, 10x14 px, as one 20x14 sheet. */
export function figureSheet(kind: FigureKind, color: string): HTMLCanvasElement {
  const key = `fig:${kind}:${color}`;
  if (cache.has(key)) return cache.get(key)!;
  const { c, g } = mk(20, 14);
  const skin = '#e0b890', dark = '#2b2520';
  const body = kind === 'bandit' ? '#3a3330' : kind === 'soldier' ? '#9aa3ad' : color;
  for (let f = 0; f < 2; f++) {
    const o = f * 10, px = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(o + x, y, w, h); };
    // head
    px(4, 1, 3, 3, skin);
    if (kind === 'soldier') px(3, 0, 5, 2, '#6d7680');
    else if (kind === 'bandit') px(3, 0, 5, 2, '#1e1a18');
    else px(4, 0, 3, 1, '#6b4a2f');
    // body
    px(3, 4, 5, 5, body);
    if (kind === 'soldier') { px(3, 5, 5, 3, color); px(8, 4, 2, 5, color); px(9, 0, 1, 9, '#8a6a34'); px(9, 0, 1, 1, '#dfe6ee'); }
    if (kind === 'villager' || kind === 'carrier') px(3, 7, 5, 1, mix(color, '#000000', 0.4));
    if (kind === 'carrier') { px(6, 2, 4, 3, '#b8964f'); px(6, 2, 4, 1, '#d8bb72'); }
    if (kind === 'bandit') { px(8, 3, 1, 6, '#9aa3ad'); }
    // legs: alternate stride
    if (f === 0) { px(3, 9, 2, 4, dark); px(6, 9, 2, 3, dark); px(6, 12, 2, 1, dark); }
    else { px(4, 9, 2, 4, dark); px(5, 9, 2, 3, dark); }
    // outline-ish shadow on the right
    px(7, 4, 1, 5, mix(body, '#000000', 0.35));
  }
  cache.set(key, c);
  return c;
}

export function dataUrl(c: HTMLCanvasElement) { return c.toDataURL(); }
