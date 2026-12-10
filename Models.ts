/**
 * Low-poly building models, one builder per building id. Each returns a Group
 * centred on its footprint, standing on y = 0, in tile units (1 tile = 1 unit).
 */
import { boxUV, makeTextures, roundUV } from './Textures';
declare const THREE: any;

export type Kit = ReturnType<typeof makeKit>;

export function makeKit() {
  const tx = makeTextures();
  const M = (o: any) => new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true, ...o });
  const mat = {
    stone: M({ map: tx.stone }), stoneDark: M({ map: tx.stone, color: '#a59c8c' }), rock: M({ map: tx.rock }),
    roof: M({ map: tx.roof }), thatch: M({ map: tx.thatch }), plaster: M({ map: tx.plaster }),
    wood: M({ map: tx.wood }), woodDark: M({ map: tx.wood, color: '#8c7b6a' }), field: M({ map: tx.field }),
    path: M({ map: tx.path }), dirt: M({ map: tx.dirt }), sand: M({ map: tx.sand }),
    water: M({ map: tx.water, roughness: 0.25, metalness: 0.1, flatShading: false }),
    dark: M({ color: '#2b2520' }), iron: M({ color: '#5d6670', metalness: 0.5, roughness: 0.5 }),
    silver: M({ color: '#e6edf5', metalness: 0.8, roughness: 0.25 }),
    leaf: M({ color: '#4a8a3c' }), leaf2: M({ color: '#3d7834' }), apple: M({ color: '#c8402e' }),
    red: M({ color: '#b83a2c', side: THREE.DoubleSide }), blue: M({ color: '#2f5fa8', side: THREE.DoubleSide }),
    yellow: M({ color: '#e0b43c', side: THREE.DoubleSide }), green: M({ color: '#4c8a4a', side: THREE.DoubleSide }),
    hay: M({ color: '#d8b65a' }), glow: M({ color: '#ffb347', emissive: '#ff7a1a', emissiveIntensity: 1.2 }),
    window: M({ color: '#2e2a26', emissive: '#ffb050', emissiveIntensity: 0.15 }),
    slate: M({ map: tx.roof, color: '#7f93a8' }),
    gold: M({ color: '#e0b43c', metalness: 0.6, roughness: 0.35 }),
    tent: M({ color: '#8a7a5c', side: THREE.DoubleSide }),
    glass: M({ color: '#3a5a9a', emissive: '#6a8ad0', emissiveIntensity: 0.4 }),
  };
  return { tx, mat };
}

const TEX = 1.3; // texture repeats per world unit

export interface ModelOpts { tint?: string; age?: number; walls?: boolean[] }

export function buildModel(kit: Kit, defId: string, w: number, h: number, opts: ModelOpts = {}) {
  const tint = opts.tint, age = opts.age ?? 0;
  // Architecture matures with the age: thatch -> clay tiles -> slate and stone.
  const m = { ...kit.mat };
  if (age >= 1) { m.thatch = kit.mat.roof; }
  if (age >= 2) { m.roof = kit.mat.slate; m.thatch = kit.mat.slate; m.plaster = kit.mat.stone; }
  const banner = tint ? new THREE.MeshStandardMaterial({ color: tint, roughness: 0.8, side: THREE.DoubleSide }) : m.red;
  const g = new THREE.Group();
  const anim: { spin: any[]; flags: any[]; glow: any[] } = { spin: [], flags: [], glow: [] };
  let k = TEX;

  const add = (mesh: any, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh;
  };
  /** Box resting on y (bottom), centred on x/z. */
  const box = (bw: number, bh: number, bd: number, mt: any, x: number, y: number, z: number, ry = 0) => {
    const b = add(new THREE.Mesh(boxUV(new THREE.BoxGeometry(bw, bh, bd), bw, bh, bd, k), mt), x, y + bh / 2, z);
    b.rotation.y = ry; return b;
  };
  const cyl = (r1: number, r2: number, ch: number, mt: any, x: number, y: number, z: number, seg = 10) =>
    add(new THREE.Mesh(roundUV(new THREE.CylinderGeometry(r1, r2, ch, seg), Math.max(r1, r2), ch, k), mt), x, y + ch / 2, z);
  const cone = (r: number, ch: number, mt: any, x: number, y: number, z: number, seg = 10) =>
    add(new THREE.Mesh(roundUV(new THREE.ConeGeometry(r, ch, seg), r, ch, k), mt), x, y + ch / 2, z);
  /** Pitched roof along x: a triangular prism. */
  const gable = (rw: number, rh: number, rd: number, mt: any, x: number, y: number, z: number, ry = 0) => {
    const s = new THREE.Shape(); s.moveTo(-rd / 2, 0); s.lineTo(0, rh); s.lineTo(rd / 2, 0); s.lineTo(-rd / 2, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: rw, bevelEnabled: false });
    geo.translate(0, 0, -rw / 2); geo.rotateY(Math.PI / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k * 0.9, uv.getY(i) * k * 0.9);
    const r = add(new THREE.Mesh(geo, mt), x, y, z); r.rotation.y = ry; return r;
  };
  const flag = (x: number, y: number, z: number, mt: any, size = 0.5) => {
    cyl(0.025, 0.025, size * 1.4, m.wood, x, y, z, 5);
    const geo = new THREE.PlaneGeometry(size, size * 0.62, 6, 1); geo.translate(size / 2, 0, 0);
    const f = add(new THREE.Mesh(geo, mt), x, y + size * 1.1, z); f.castShadow = false;
    f.userData.base = Float32Array.from(geo.attributes.position.array); anim.flags.push(f);
  };
  const tree = (x: number, z: number, s: number, fruit = false) => {
    cyl(0.06 * s, 0.09 * s, 0.4 * s, m.wood, x, 0, z, 6);
    const l = add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.38 * s, 0), m.leaf), x, 0.62 * s, z);
    l.rotation.set(x, z, 0);
    if (fruit) for (let i = 0; i < 3; i++) add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), m.apple), x + Math.cos(i * 2.1) * 0.3 * s, 0.6 * s, z + Math.sin(i * 2.1) * 0.3 * s);
  };
  const win = (x: number, y: number, z: number, ry = 0, ww = 0.16, wh = 0.22) => box(ww, wh, 0.04, m.window, x, y, z, ry);
  const pad = (mt: any, inset = 0.06) => { // ground plot under the building
    const p = box(w - inset * 2, 0.04, h - inset * 2, mt, 0, 0, 0); p.castShadow = false; return p;
  };

  switch (defId) {
    case 'cityCore': castle(); break;
    case 'habBlock': { // cottage
      pad(m.path);
      box(1.1, 0.7, 0.8, m.plaster, -0.1, 0, 0.1);
      gable(1.3, 0.55, 1.05, m.thatch, -0.1, 0.7, 0.1);
      box(0.18, 0.45, 0.18, m.stone, 0.25, 0.85, -0.05);
      box(0.2, 0.36, 0.04, m.wood, -0.1, 0, 0.52);
      win(-0.45, 0.32, 0.52); win(0.25, 0.32, 0.52);
      box(0.5, 0.2, 0.06, m.woodDark, 0.55, 0, 0.75); // fence
      tree(0.65, -0.6, 0.8);
      break;
    }
    case 'habTower': { // townhouse
      pad(m.path);
      box(1.3, 0.75, 1.0, m.stone, 0, 0, 0);
      box(1.45, 0.75, 1.15, m.plaster, 0, 0.75, 0);
      gable(1.6, 0.7, 1.35, m.roof, 0, 1.5, 0);
      box(0.2, 0.6, 0.2, m.stone, 0.45, 1.7, -0.2);
      box(0.24, 0.42, 0.04, m.wood, 0, 0, 0.52);
      for (const x of [-0.45, 0.45]) win(x, 0.3, 0.52);
      for (const x of [-0.4, 0, 0.4]) win(x, 1.05, 0.59);
      break;
    }
    case 'arcology': { // manor hall
      pad(m.path);
      box(1.6, 1.0, 1.0, m.stone, -0.1, 0, 0.15);
      gable(1.75, 0.8, 1.2, m.roof, -0.1, 1.0, 0.15);
      cyl(0.32, 0.34, 1.9, m.stone, 0.62, 0, -0.45, 10);
      cone(0.42, 0.7, m.roof, 0.62, 1.9, -0.45);
      flag(0.62, 2.55, -0.45, m.blue, 0.35);
      for (const x of [-0.6, -0.1, 0.4]) { win(x, 0.35, 0.66, 0, 0.16, 0.3); }
      box(0.3, 0.5, 0.05, m.wood, -0.1, 0, 0.66);
      tree(-0.75, -0.65, 0.9); tree(-0.3, -0.75, 0.7);
      break;
    }
    case 'hydroFarm': { // wheat farm
      box(1.85, 0.08, 1.2, m.field, 0, 0, 0.3).castShadow = false;
      box(0.8, 0.5, 0.55, m.wood, -0.5, 0, -0.62);
      gable(0.9, 0.35, 0.7, m.thatch, -0.5, 0.5, -0.62);
      for (let i = 0; i < 2; i++) cyl(0.12, 0.12, 0.2, m.hay, 0.3 + i * 0.3, 0, -0.6, 8).rotation.z = Math.PI / 2;
      box(1.9, 0.14, 0.05, m.woodDark, 0, 0, 0.93);
      break;
    }
    case 'verticalFarm': { // estate farm
      box(1.85, 0.08, 0.8, m.field, 0, 0, 0.5).castShadow = false;
      for (let i = 0; i < 3; i++) tree(-0.6 + i * 0.6, -0.05, 0.55, true);
      box(1.1, 0.7, 0.6, m.wood, -0.3, 0, -0.62);
      gable(1.2, 0.45, 0.78, m.roof, -0.3, 0.7, -0.62);
      cyl(0.18, 0.2, 0.9, m.stone, 0.6, 0, -0.6, 8); cone(0.25, 0.35, m.roof, 0.6, 0.9, -0.6, 8);
      break;
    }
    case 'stripMine': { // quarry
      pad(m.dirt, 0.02);
      box(1.5, 0.3, 1.5, m.rock, 0, 0, 0).rotation.y = 0.1;
      box(1.0, 0.55, 0.7, m.rock, -0.15, 0.3, -0.25);
      for (let i = 0; i < 5; i++) box(0.22, 0.18, 0.3, m.stone, -0.7 + i * 0.32, 0, 0.82, i * 0.4);
      cyl(0.04, 0.04, 1.3, m.wood, 0.7, 0, -0.6, 5);
      box(0.9, 0.05, 0.05, m.wood, 0.35, 1.25, -0.6);
      cyl(0.008, 0.008, 0.5, m.dark, 0.0, 0.75, -0.6, 3);
      box(0.18, 0.14, 0.18, m.stone, 0.0, 0.6, -0.6);
      break;
    }
    case 'combustionPlant': { // well
      pad(m.path);
      cyl(0.45, 0.48, 0.42, m.stone, 0, 0, 0, 14);
      add(new THREE.Mesh(new THREE.CircleGeometry(0.38, 14), m.water), 0, 0.36, 0).rotation.x = -Math.PI / 2;
      for (const s of [-1, 1]) box(0.08, 0.95, 0.08, m.wood, s * 0.45, 0.3, 0);
      box(1.0, 0.06, 0.06, m.wood, 0, 1.15, 0);
      gable(0.7, 0.35, 1.25, m.thatch, 0, 1.2, 0, Math.PI / 2);
      box(0.14, 0.14, 0.14, m.woodDark, 0, 0.62, 0);
      box(0.22, 0.25, 0.22, m.woodDark, 0.65, 0, 0.6);
      break;
    }
    case 'commerceHub': { // market
      pad(m.path, 0.02);
      const cols = [m.red, m.yellow, m.blue, m.green];
      [[-0.45, -0.4], [0.45, -0.4], [-0.45, 0.45], [0.45, 0.45]].forEach(([x, z], i) => {
        box(0.6, 0.32, 0.35, m.wood, x, 0, z);
        for (const s of [-1, 1]) box(0.04, 0.7, 0.04, m.wood, x + s * 0.28, 0, z + 0.2);
        const a = box(0.72, 0.04, 0.5, cols[i], x, 0.68, z + 0.05); a.rotation.x = 0.25;
        for (let j = 0; j < 3; j++) box(0.1, 0.08, 0.1, j % 2 ? m.apple : m.hay, x - 0.18 + j * 0.18, 0.32, z);
      });
      cyl(0.1, 0.12, 0.35, m.woodDark, 0, 0, 0, 8);
      break;
    }
    case 'depot': { // storehouse
      pad(m.path);
      box(1.4, 0.75, 1.0, m.wood, -0.1, 0, -0.15);
      gable(1.5, 0.55, 1.2, m.roof, -0.1, 0.75, -0.15);
      box(0.45, 0.55, 0.04, m.woodDark, -0.1, 0, 0.37);
      for (let i = 0; i < 3; i++) box(0.24, 0.24, 0.24, m.wood, 0.45 + (i % 2) * 0.26, i === 2 ? 0.24 : 0, 0.65, i);
      for (let i = 0; i < 2; i++) cyl(0.12, 0.12, 0.3, m.woodDark, -0.6 + i * 0.27, 0, 0.7, 8);
      break;
    }
    case 'researchLab': { // scriptorium
      pad(m.path);
      box(1.3, 0.85, 0.9, m.stone, -0.15, 0, 0.1);
      gable(1.4, 0.5, 1.05, m.roof, -0.15, 0.85, 0.1);
      box(0.35, 1.6, 0.35, m.stone, 0.65, 0, -0.5);
      cone(0.3, 0.5, m.roof, 0.65, 1.6, -0.5, 4).rotation.y = Math.PI / 4;
      win(0.65, 1.2, -0.31, 0, 0.14, 0.24);
      for (const x of [-0.55, -0.15, 0.25]) win(x, 0.35, 0.56, 0, 0.16, 0.34);
      break;
    }
    case 'foundry': { // smithy (3x2)
      pad(m.dirt);
      box(1.8, 0.8, 1.1, m.stone, -0.35, 0, -0.2);
      gable(1.95, 0.5, 1.3, m.roof, -0.35, 0.8, -0.2);
      box(0.4, 1.8, 0.4, m.stoneDark, 0.75, 0, -0.45);
      anim.glow.push(box(0.26, 0.2, 0.05, m.glow, 0.75, 0.25, -0.24));
      box(1.0, 0.04, 0.6, m.woodDark, 0.85, 0.8, 0.45); // lean-to roof
      for (const x of [0.4, 1.3]) box(0.05, 0.8, 0.05, m.wood, x, 0, 0.72);
      box(0.25, 0.18, 0.12, m.iron, 0.85, 0.22, 0.45); box(0.12, 0.22, 0.12, m.woodDark, 0.85, 0, 0.45);
      for (let i = 0; i < 4; i++) box(0.14, 0.08, 0.3, m.iron, -1.1 + i * 0.2, 0, 0.7);
      break;
    }
    case 'geothermalPlant': { // watermill
      add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 2), m.water), 0.7, 0.03, 0);
      box(1.1, 0.9, 1.1, m.stone, -0.25, 0, 0);
      gable(1.25, 0.55, 1.3, m.roof, -0.25, 0.9, 0, Math.PI / 2);
      win(-0.25, 0.4, 0.56);
      const wheel = new THREE.Group(); wheel.position.set(0.55, 0.55, 0); g.add(wheel);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 5, 14), m.wood); rim.rotation.y = Math.PI / 2; rim.castShadow = true; wheel.add(rim);
      for (let i = 0; i < 8; i++) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.04), m.woodDark);
        const a = (i / 8) * Math.PI * 2; p.position.set(0, Math.sin(a) * 0.5, Math.cos(a) * 0.5); p.rotation.x = -a; p.castShadow = true; wheel.add(p);
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1, 0.03), m.wood); s.rotation.x = a; wheel.add(s);
      }
      anim.spin.push(wheel);
      break;
    }
    case 'rareEarthExtractor': { // silver mine
      pad(m.dirt, 0.02);
      box(1.6, 0.9, 1.0, m.rock, 0, 0, -0.35, 0.05);
      box(1.0, 0.5, 0.7, m.rock, 0.2, 0.9, -0.5, -0.1);
      box(0.5, 0.5, 0.06, m.dark, 0, 0, 0.17);
      for (const s of [-1, 1]) box(0.07, 0.55, 0.07, m.wood, s * 0.3, 0, 0.2);
      box(0.7, 0.07, 0.08, m.wood, 0, 0.55, 0.2);
      for (let i = 0; i < 4; i++) { const c = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), m.silver), -0.55 + i * 0.12, 0.92, -0.2 + (i % 2) * 0.1); c.scale.y = 1.8; }
      box(0.04, 0.02, 0.9, m.iron, -0.08, 0, 0.6); box(0.04, 0.02, 0.9, m.iron, 0.08, 0, 0.6);
      box(0.3, 0.2, 0.35, m.wood, 0, 0.05, 0.7);
      break;
    }
    case 'dataCenter': { // library
      pad(m.path);
      box(1.7, 1.1, 1.2, m.stone, 0, 0, -0.1);
      gable(1.85, 0.6, 1.4, m.roof, 0, 1.1, -0.1);
      for (let i = 0; i < 4; i++) cyl(0.07, 0.07, 0.9, m.stone, -0.6 + i * 0.4, 0, 0.62, 8);
      box(1.7, 0.12, 0.35, m.stone, 0, 0.9, 0.62);
      for (const x of [-0.5, 0, 0.5]) win(x, 0.3, 0.51, 0, 0.18, 0.4);
      cyl(0.25, 0.25, 0.3, m.stone, 0, 1.6, -0.1, 10); add(new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.iron), 0, 1.9, -0.1);
      break;
    }
    case 'fusionReactor': { // aqueduct (3x3)
      pad(m.path);
      for (let i = 0; i < 4; i++) {
        const z = -1.2 + i * 0.8;
        for (const s of [-1, 1]) box(0.25, 1.6, 0.25, m.stone, s * 0.55, 0, z);
      }
      for (let i = 0; i < 4; i++) box(1.35, 0.3, 0.3, m.stone, 0, 1.6, -1.2 + i * 0.8);
      box(0.5, 0.3, 2.8, m.stone, 0, 1.9, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 2.8), m.water), 0, 2.21, 0);
      cyl(0.6, 0.65, 0.5, m.stone, -0.9, 0, 1.0, 14);
      add(new THREE.Mesh(new THREE.CircleGeometry(0.5, 14), m.water), -0.9, 0.46, 1.0).rotation.x = -Math.PI / 2;
      tree(1.0, 1.0, 0.9); tree(1.1, -1.0, 0.8);
      break;
    }
    case 'autoFactory': { // guild workshop (3x3)
      pad(m.path);
      box(2.2, 1.0, 1.6, m.plaster, -0.2, 0, -0.4);
      gable(2.4, 0.8, 1.85, m.roof, -0.2, 1.0, -0.4);
      box(0.3, 0.9, 0.3, m.stone, 0.6, 1.0, -0.6);
      anim.glow.push(box(0.3, 0.25, 0.05, m.glow, -0.2, 0.15, 0.42));
      box(0.6, 0.5, 0.04, m.woodDark, -0.9, 0, 0.42);
      for (let i = 0; i < 4; i++) box(0.5, 0.1, 0.1, m.wood, -0.9 + i * 0.1, i * 0.1, 1.0);
      for (let i = 0; i < 3; i++) cyl(0.14, 0.14, 0.35, m.woodDark, 0.4 + i * 0.32, 0, 1.0, 8);
      flag(1.2, 0.0, 0.9, m.yellow, 0.4);
      break;
    }
    case 'greatGranary': {
      box(1.85, 0.08, 0.7, m.field, 0, 0, 0.55).castShadow = false;
      box(1.3, 1.0, 0.9, m.wood, -0.25, 0, -0.35);
      gable(1.45, 0.6, 1.1, m.thatch, -0.25, 1.0, -0.35);
      for (const x of [0.6, 0.85]) { cyl(0.16, 0.18, 1.2, m.stone, x, 0, -0.5, 10); cone(0.22, 0.3, m.roof, x, 1.2, -0.5, 10); }
      for (let i = 0; i < 3; i++) cyl(0.12, 0.12, 0.2, m.hay, -0.6 + i * 0.3, 0.08, 0.55, 8).rotation.z = Math.PI / 2;
      break;
    }
    case 'warCamp': case 'barracks': {
      pad(m.dirt, 0.02);
      box(1.4, 0.75, 0.7, defId === 'warCamp' ? m.woodDark : m.stone, -0.2, 0, -0.5);
      gable(1.5, 0.45, 0.9, m.roof, -0.2, 0.75, -0.5);
      for (let i = 0; i < 3; i++) { const t = cone(0.22, 0.45, m.tent, -0.6 + i * 0.45, 0, 0.45, 4); t.rotation.y = Math.PI / 4; }
      box(0.06, 0.9, 0.06, m.wood, 0.75, 0, 0.2); box(0.5, 0.05, 0.05, m.wood, 0.75, 0.75, 0.2);
      box(0.05, 0.3, 0.12, m.hay, 0.75, 0.4, 0.2);
      for (let i = 0; i < 3; i++) box(0.04, 0.5, 0.04, m.iron, 0.4 + i * 0.12, 0, 0.75);
      flag(0.85, 0.3, -0.7, tint ? new THREE.MeshStandardMaterial({ color: tint, side: THREE.DoubleSide }) : m.red, 0.4);
      break;
    }
    case 'masonsLodge': {
      pad(m.dirt, 0.02);
      box(1.2, 0.8, 0.8, m.stone, -0.25, 0, -0.35);
      gable(1.3, 0.5, 1.0, m.roof, -0.25, 0.8, -0.35);
      for (let i = 0; i < 6; i++) box(0.3, 0.2, 0.2, m.stone, 0.45 + (i % 2) * 0.32, Math.floor(i / 2) * 0.2, 0.55, 0);
      box(0.6, 0.35, 0.4, m.stoneDark, -0.5, 0, 0.55);
      break;
    }
    case 'countingHouse': {
      pad(m.path);
      box(1.4, 1.3, 1.0, m.stone, 0, 0, -0.1);
      gable(1.5, 0.6, 1.2, m.slate, 0, 1.3, -0.1);
      for (const x of [-0.45, 0, 0.45]) { win(x, 0.35, 0.41, 0, 0.18, 0.35); win(x, 0.9, 0.41, 0, 0.16, 0.25); }
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 12), m.gold), 0, 1.55, 0.52).rotation.x = Math.PI / 2;
      for (let i = 0; i < 3; i++) cyl(0.1, 0.1, 0.12 + i * 0.06, m.gold, -0.6 + i * 0.12, 0, 0.75, 8);
      break;
    }
    case 'abbey': {
      pad(m.path);
      box(1.5, 0.9, 0.8, m.stone, -0.15, 0, 0.2);
      gable(1.6, 0.6, 1.0, m.slate, -0.15, 0.9, 0.2);
      box(0.45, 1.9, 0.45, m.stone, 0.65, 0, -0.55);
      cone(0.38, 0.7, m.slate, 0.65, 1.9, -0.55, 4).rotation.y = Math.PI / 4;
      for (const x of [-0.6, -0.15, 0.3]) win(x, 0.35, 0.61, 0, 0.14, 0.32);
      box(0.6, 0.06, 0.5, m.field, -0.5, 0, -0.55).castShadow = false;
      break;
    }
    case 'watchtower': {
      box(0.55, 1.8, 0.55, m.stone, 0, 0, 0);
      box(0.7, 0.12, 0.7, m.stoneDark, 0, 1.8, 0);
      for (const [x, z] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) box(0.14, 0.22, 0.14, m.stone, x, 1.92, z);
      cone(0.45, 0.5, m.roof, 0, 2.15, 0, 4).rotation.y = Math.PI / 4;
      win(0, 1.2, 0.28, 0, 0.12, 0.2);
      break;
    }
    case 'stoneWall': {
      const wl = opts.walls ?? [false, false, false, false];
      cyl(0.22, 0.24, 1.05, m.stone, 0, 0, 0, 8);
      // [north, east, south, west] neighbours: run a wall section toward each.
      const dirs: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      dirs.forEach(([dx, dz], i) => {
        if (!wl[i]) return;
        box(dx ? 0.5 : 0.3, 0.9, dz ? 0.5 : 0.3, m.stone, dx * 0.25, 0, dz * 0.25);
        box(dx ? 0.14 : 0.3, 0.16, dz ? 0.14 : 0.3, m.stone, dx * 0.38, 0.9, dz * 0.38);
      });
      if (!wl.some(Boolean)) box(0.5, 0.9, 0.3, m.stone, 0, 0, 0);
      break;
    }
    case 'cathedral': {
      pad(m.path);
      box(1.3, 1.6, 2.4, m.stone, 0, 0, 0.1);
      gable(2.4, 0.9, 1.5, m.slate, 0, 1.6, 0.1, Math.PI / 2);
      box(2.4, 1.1, 0.8, m.stone, 0, 0, -0.3);
      gable(2.5, 0.7, 1.0, m.slate, 0, 1.1, -0.3);
      for (const s of [-1, 1]) { box(0.5, 2.6, 0.5, m.stone, s * 0.45, 0, 1.15); cone(0.36, 1.0, m.slate, s * 0.45, 2.6, 1.15, 4).rotation.y = Math.PI / 4; }
      const rose = add(new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), m.glass), 0, 1.3, 1.31);
      rose.castShadow = false;
      win(0, 0.3, 1.31, 0, 0.35, 0.6);
      for (const z of [-0.6, 0.1, 0.8]) for (const s of [-1, 1]) win(s * 0.66, 0.6, z, Math.PI / 2, 0.14, 0.5);
      break;
    }
    case 'greatKeep': {
      pad(m.dirt);
      box(1.8, 2.6, 1.8, m.stone, 0, 0, 0);
      box(2.0, 0.2, 2.0, m.stoneDark, 0, 2.6, 0);
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { box(0.22, 0.3, 0.22, m.stone, -0.8 + i * 0.4, 2.8, s * 0.9); box(0.22, 0.3, 0.22, m.stone, s * 0.9, 2.8, -0.8 + i * 0.4); }
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { cyl(0.32, 0.34, 3.1, m.stone, x * 0.95, 0, z * 0.95, 10); cone(0.42, 0.7, m.roof, x * 0.95, 3.1, z * 0.95, 10); }
      box(0.45, 0.7, 0.06, m.wood, 0, 0, 0.92);
      for (const y of [1.0, 1.8]) for (const x of [-0.45, 0.45]) win(x, y, 0.92, 0, 0.14, 0.3);
      flag(0, 3.0, 0, tint ? new THREE.MeshStandardMaterial({ color: tint, side: THREE.DoubleSide }) : m.red, 0.7);
      break;
    }
    case 'royalExchange': {
      pad(m.path);
      box(2.4, 1.4, 1.6, m.stone, 0, 0, -0.3);
      gable(2.5, 0.6, 1.8, m.slate, 0, 1.4, -0.3);
      for (let i = 0; i < 6; i++) cyl(0.08, 0.08, 1.2, m.stone, -1.0 + i * 0.4, 0, 0.7, 8);
      box(2.4, 0.2, 0.5, m.stone, 0, 1.2, 0.7);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.gold), 0, 2.0, -0.3);
      for (let i = 0; i < 4; i++) cyl(0.12, 0.12, 0.15 + (i % 2) * 0.1, m.gold, -1.1 + i * 0.25, 0, 1.2, 8);
      break;
    }
    case 'university': {
      pad(m.path);
      box(2.6, 1.3, 0.9, m.stone, 0, 0, -0.8);
      gable(2.7, 0.6, 1.1, m.slate, 0, 1.3, -0.8);
      for (const s of [-1, 1]) { box(0.8, 1.3, 1.6, m.stone, s * 0.9, 0, 0.35); gable(1.8, 0.55, 1.0, m.slate, s * 0.9, 1.3, 0.35, Math.PI / 2); }
      box(0.5, 2.4, 0.5, m.stone, 0, 0, -0.8); cone(0.42, 0.9, m.slate, 0, 2.4, -0.8, 8);
      add(new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), m.gold), 0, 1.9, -0.54);
      box(0.9, 0.04, 0.9, m.field, 0, 0, 0.6).castShadow = false;
      for (const x of [-1.0, -0.6, 0.6, 1.0]) win(x, 0.5, -0.34, 0, 0.14, 0.35);
      break;
    }
    default: box(w * 0.8, 0.8, h * 0.8, m.stone, 0, 0, 0);
  }
  return { group: g, anim };

  // -------- castle: modelled for a 7x7 footprint at the old 3D level's scale, then shrunk to fit.
  function castle() {
    const outer = g;
    // The whole model was designed for 7x7 tiles; scale it uniformly to the castle's actual footprint.
    const fit = Math.min(w, h) / 7;
    outer.scale.set(fit, fit, fit);
    const inner = new THREE.Group(); inner.scale.set(0.22, 0.3, 0.22); outer.add(inner);
    const keep = add; // reuse helpers by retargeting the group
    const into = (mesh: any) => { outer.remove(mesh); inner.add(mesh); return mesh; };
    k = TEX * 0.25;
    const B = (bw: number, bh: number, bd: number, mt: any, x: number, y: number, z: number, ry = 0) => into(box(bw, bh, bd, mt, x, y, z, ry));
    const mer = (x: number, y: number, z: number, ry: number) => B(0.62, 0.8, 0.36, m.stone, x, y, z, ry);
    const wall = (x1: number, z1: number, x2: number, z2: number, hh = 5, t = 1.3) => {
      const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz), a = Math.atan2(dz, dx), nx = -dz / L, nz = dx / L;
      B(L, hh, t, m.stone, (x1 + x2) / 2, 0, (z1 + z2) / 2, -a);
      B(L, 0.35, t + 0.3, m.stoneDark, (x1 + x2) / 2, hh - 0.3, (z1 + z2) / 2, -a);
      const n = Math.floor(L / 1.15);
      for (let i = 0; i < n; i++) { const p = (i + 0.5) / n; for (const s of [-1, 1]) mer(x1 + dx * p + nx * s * (t / 2), hh, z1 + dz * p + nz * s * (t / 2), -a); }
    };
    const tower = (x: number, z: number, r: number, th: number, fl?: any) => {
      into(cyl(r, r * 1.08, th, m.stone, x, 0, z, 12));
      into(cyl(r + 0.35, r + 0.35, 0.45, m.stoneDark, x, th - 0.2, z, 12));
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; mer(x + Math.cos(a) * (r + 0.1), th + 0.2, z + Math.sin(a) * (r + 0.1), -a + Math.PI / 2); }
      into(cone(r + 0.55, r * 1.9, m.roof, x, th + 0.25, z, 12));
      for (const a of [0, 2.1, 4.2]) into(win(x + Math.cos(a) * r, th * 0.55, z + Math.sin(a) * r, -a + Math.PI / 2, 0.3, 0.8));
      if (fl) { const before = g.children.length; flag(x, th + r * 1.9 + 0.2, z, fl, 1.6); for (const c of g.children.slice(before)) into(c); }
    };
    void keep;
    // moat (square ring of water) + bridge, in outer units
    const moat = new THREE.Group(); outer.add(moat);
    for (const [mx, mz, mw, md] of [[0, -3.05, 6.7, 0.6], [0, 3.05, 6.7, 0.6], [-3.05, 0, 0.6, 5.5], [3.05, 0, 0.6, 5.5]]) {
      const wtr = new THREE.Mesh(new THREE.BoxGeometry(mw, 0.05, md), m.water); wtr.position.set(mx, 0.02, mz); wtr.receiveShadow = true; moat.add(wtr);
    }
    const br = new THREE.Mesh(boxUV(new THREE.BoxGeometry(0.75, 0.08, 1.2), 0.75, 0.08, 1.2, TEX), m.wood); br.position.set(0, 0.06, 3.05); br.castShadow = br.receiveShadow = true; moat.add(br);
    const yard = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.03, 4.4), m.path); yard.position.y = 0.015; yard.receiveShadow = true; outer.add(yard);

    const H = 10;
    wall(-H, -H, H, -H); wall(H, -H, H, H); wall(-H, H, -H, -H); wall(-H, H, -2.2, H); wall(2.2, H, H, H);
    tower(-H, -H, 2.1, 8, banner); tower(H, -H, 2.1, 8, banner); tower(-H, H, 2.1, 8); tower(H, H, 2.1, 8);
    for (const s of [-1, 1]) { B(1.8, 7, 2.8, m.stone, s * 2.7, 0, H); for (const zz of [-1.2, 1.2]) for (let i = 0; i < 2; i++) mer(s * 2.7 + (i - 0.5) * 0.9, 7, H + zz, 0); }
    B(3.6, 2.2, 2.2, m.stone, 0, 4.8, H);
    for (let i = 0; i < 5; i++) B(0.12, 1.4, 0.12, m.dark, -1.4 + i * 0.7, 3.4, H + 1);
    // keep
    B(8, 9, 6, m.stone, 0, 0, -4.5); B(8.5, 0.4, 6.5, m.stoneDark, 0, 8.8, -4.5);
    for (let i = 0; i < 7; i++) { mer(-3.6 + i * 1.2, 9.15, -1.6, 0); mer(-3.6 + i * 1.2, 9.15, -7.4, 0); }
    for (let i = 0; i < 5; i++) { const z = -7 + i * 1.25; mer(-4.1, 9.15, z, Math.PI / 2); mer(4.1, 9.15, z, Math.PI / 2); }
    B(1.8, 2.6, 0.3, m.wood, 0, 0, -1.4);
    for (const x of [-2.6, 2.6]) for (const y of [4, 6.5]) into(win(x, y, -1.42, 0, 0.6, 1));
    tower(3.3, -6.6, 1.6, age >= 2 ? 18 : 14, banner);
    if (age >= 1) for (const [x, z] of [[-H, H], [H, H]]) { const before = g.children.length; flag(x, 8 + 2.1 * 1.9 + 0.2, z, banner, 1.6); for (const c of g.children.slice(before)) into(c); }
    // courtyard
    into(cyl(1, 1, 1, m.stoneDark, -5, 0, 4, 12));
    for (let i = 0; i < 3; i++) into(cyl(0.5, 0.5, 0.9, m.hay, 6.5 + i * 1.1, 0, -1, 10)).rotation.z = Math.PI / 2;
    [[6, 0, 5], [6.9, 0, 5.3], [6.4, 0.8, 5.1]].forEach(([x, y, z]) => B(0.8, 0.8, 0.8, m.wood, x, y, z, x));
    k = TEX;
  }
}
