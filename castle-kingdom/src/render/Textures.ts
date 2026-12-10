/**
 * Procedural canvas textures (no image files): every surface is painted in code
 * from a seeded hash, then used as a repeating three.js texture.
 */
declare const THREE: any;

let seed = 99;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvas(size: number, paint: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  paint(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}

function speckle(g: CanvasRenderingContext2D, s: number, n: number, cols: string[], min: number, max: number) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[Math.floor(rnd() * cols.length)];
    const r = min + rnd() * (max - min);
    g.fillRect(rnd() * s, rnd() * s, r, r);
  }
}

export function makeTextures() {
  const grass = (border: boolean) => canvas(128, (g, s) => {
    g.fillStyle = '#76a24c'; g.fillRect(0, 0, s, s);
    speckle(g, s, 900, ['#6a9443', '#82ae55', '#5f8a3b', '#8bb75c'], 2, 5);
    for (let i = 0; i < 160; i++) { // grass blades
      const x = rnd() * s, y = rnd() * s;
      g.strokeStyle = rnd() > 0.5 ? '#9cc766' : '#557f35'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 4, y - 3 - rnd() * 4); g.stroke();
    }
    for (let i = 0; i < 8; i++) { g.fillStyle = ['#f3e36b', '#ffffff', '#e98fb0'][i % 3]; g.fillRect(rnd() * s, rnd() * s, 2, 2); }
    if (border) { g.strokeStyle = 'rgba(30,45,20,0.28)'; g.lineWidth = 2; g.strokeRect(1, 1, s - 2, s - 2); }
  });
  const dirt = canvas(64, (g, s) => {
    g.fillStyle = '#8a6a45'; g.fillRect(0, 0, s, s);
    speckle(g, s, 400, ['#7a5c3a', '#9a7a52', '#6b4f31', '#a88a60'], 1, 4);
    g.fillStyle = 'rgba(80,110,50,.9)'; g.fillRect(0, 0, s, 6); // grassy lip
  });
  const path = canvas(64, (g, s) => {
    g.fillStyle = '#b59a6c'; g.fillRect(0, 0, s, s);
    speckle(g, s, 300, ['#a88d60', '#c4aa7c', '#9c8258'], 1, 4);
  });
  const stone = canvas(128, (g, s) => { // coursed ashlar blocks
    g.fillStyle = '#7d766a'; g.fillRect(0, 0, s, s);
    const rows = 8, rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? rh : 0;
      for (let x = -off; x < s; x += rh * 2) {
        const v = 160 + Math.floor(rnd() * 40);
        g.fillStyle = `rgb(${v + 22},${v + 15},${v})`;
        g.fillRect(x + 1.5, r * rh + 1.5, rh * 2 - 3, rh - 3);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 1.5, r * rh + 1.5, rh * 2 - 3, 2);
      }
    }
    speckle(g, s, 500, ['rgba(0,0,0,.08)', 'rgba(255,255,255,.08)'], 1, 3);
  });
  const rock = canvas(128, (g, s) => {
    g.fillStyle = '#8b8476'; g.fillRect(0, 0, s, s);
    speckle(g, s, 700, ['#7a7366', '#9c9586', '#6c6558', '#a9a292'], 2, 7);
    g.strokeStyle = 'rgba(50,45,40,.35)';
    for (let i = 0; i < 12; i++) { g.beginPath(); let x = rnd() * s, y = rnd() * s; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - .5) * 30; y += rnd() * 14; g.lineTo(x, y); } g.stroke(); }
  });
  const roof = canvas(128, (g, s) => { // overlapping clay tiles
    g.fillStyle = '#7a3324'; g.fillRect(0, 0, s, s);
    const rows = 8, rh = s / rows, cw = s / 8;
    for (let r = 0; r < rows; r++) for (let c = -1; c < 9; c++) {
      const x = c * cw + (r % 2 ? cw / 2 : 0), v = Math.floor(rnd() * 30);
      g.fillStyle = `rgb(${160 + v},${70 + v / 2},${48})`;
      g.beginPath(); g.roundRect ? g.roundRect(x + 1, r * rh, cw - 2, rh - 1, [0, 0, 6, 6]) : g.rect(x + 1, r * rh, cw - 2, rh - 1); g.fill();
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 1, r * rh + rh - 3, cw - 2, 2);
    }
  });
  const thatch = canvas(128, (g, s) => {
    g.fillStyle = '#b8964f'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const x = rnd() * s, y = rnd() * s;
      g.strokeStyle = ['#c9a95e', '#a5843f', '#d8bb72', '#8f7134'][i % 4]; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 2, y + 8 + rnd() * 6); g.stroke();
    }
    for (let r = 1; r < 4; r++) { g.fillStyle = 'rgba(60,40,10,.25)'; g.fillRect(0, r * s / 4 - 2, s, 3); }
  });
  const plaster = canvas(128, (g, s) => { // half-timbered wall
    g.fillStyle = '#e8dfca'; g.fillRect(0, 0, s, s);
    speckle(g, s, 500, ['#ded4bd', '#f0e8d6', '#d6cbb2'], 1, 4);
    g.fillStyle = '#5a3d25';
    g.fillRect(0, 0, s, 7); g.fillRect(0, s - 7, s, 7); g.fillRect(0, 0, 7, s); g.fillRect(s / 2 - 3, 0, 7, s);
    g.save(); g.translate(0, 0); g.lineWidth = 6; g.strokeStyle = '#5a3d25';
    g.beginPath(); g.moveTo(8, s - 8); g.lineTo(s / 2 - 3, 8); g.moveTo(s / 2 + 4, 8); g.lineTo(s - 4, s - 8); g.stroke(); g.restore();
  });
  const wood = canvas(64, (g, s) => {
    g.fillStyle = '#7a5433'; g.fillRect(0, 0, s, s);
    for (let p = 0; p < 4; p++) {
      const v = Math.floor(rnd() * 25);
      g.fillStyle = `rgb(${112 + v},${76 + v},${46 + v / 2})`; g.fillRect(p * 16 + 1, 0, 14, s);
      g.strokeStyle = 'rgba(60,35,15,.35)';
      for (let k = 0; k < 4; k++) { g.beginPath(); const x = p * 16 + 3 + rnd() * 10; g.moveTo(x, 0); g.bezierCurveTo(x + 3, s / 3, x - 3, s / 1.5, x + 1, s); g.stroke(); }
    }
  });
  const water = canvas(128, (g, s) => {
    g.fillStyle = '#1f6fd6'; g.fillRect(0, 0, s, s);
    speckle(g, s, 300, ['#1a64c6', '#2b7de6', '#175bb5'], 3, 9);
    g.strokeStyle = 'rgba(210,240,255,.45)'; g.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) { const x = rnd() * s, y = rnd() * s, w = 6 + rnd() * 12; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 3, x + w, y); g.stroke(); }
  });
  const field = canvas(64, (g, s) => {
    g.fillStyle = '#6b4c2c'; g.fillRect(0, 0, s, s);
    for (let r = 0; r < 8; r++) {
      g.fillStyle = r % 2 ? '#d9b84f' : '#c9a43c'; g.fillRect(0, r * 8 + 1, s, 6);
      for (let i = 0; i < 18; i++) { g.fillStyle = '#ecd27a'; g.fillRect(rnd() * s, r * 8 + 1 + rnd() * 4, 1.5, 2); }
    }
  });
  const sand = canvas(64, (g, s) => { g.fillStyle = '#c9b48a'; g.fillRect(0, 0, s, s); speckle(g, s, 400, ['#bba77c', '#d6c298', '#b19d72'], 1, 3); });
  return { grass: grass(false), grassGrid: grass(true), dirt, path, stone, rock, roof, thatch, plaster, wood, water, field, sand };
}

/** Rescale a BoxGeometry's UVs so textures tile at a constant density (repeats per world unit). */
export function boxUV(geo: any, w: number, h: number, d: number, k: number) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, uv.getX(i) * dims[f][0] * k, uv.getY(i) * dims[f][1] * k);
  }
  return geo;
}

/** Same idea for cylinders/cones: u around the circumference, v up the side. */
export function roundUV(geo: any, r: number, h: number, k: number) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * r * k, uv.getY(i) * h * k);
  return geo;
}
