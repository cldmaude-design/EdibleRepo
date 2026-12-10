/** Tiny color utilities for procedural shading. */
const cache = new Map<string, [number, number, number]>();

function parseHex(hex: string): [number, number, number] {
  let c = cache.get(hex);
  if (!c) {
    const n = parseInt(hex.replace('#', ''), 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    cache.set(hex, c);
  }
  return c;
}

/** amount in [-1, 1]: negative darkens, positive lightens. */
export function shade(hex: string, amount: number, alpha = 1): string {
  const [r, g, b] = parseHex(hex);
  const f = (v: number) => Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount);
  return `rgba(${f(r)},${f(g)},${f(b)},${alpha})`;
}

/** Hex color from red (0) through amber (0.5) to green (1). */
export function efficiencyColor(t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const [a, b, k] = c < 0.5 ? [[224, 72, 72], [224, 176, 64], c * 2] as const : [[224, 176, 64], [72, 200, 104], (c - 0.5) * 2] as const;
  const hex = (i: number) => Math.round(a[i] + (b[i] - a[i]) * k).toString(16).padStart(2, '0');
  return `#${hex(0)}${hex(1)}${hex(2)}`;
}

/** Linear blend of two hex colors (t = 0 -> a, 1 -> b), returned as hex. */
export function mixHex(a: string, b: string, t: number): string {
  const ca = parseHex(a), cb = parseHex(b);
  const hex = (i: number) => Math.round(ca[i] + (cb[i] - ca[i]) * t).toString(16).padStart(2, '0');
  return `#${hex(0)}${hex(1)}${hex(2)}`;
}

/** Deterministic 0..1 hash for per-tile texture variation. */
export function hash2(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
