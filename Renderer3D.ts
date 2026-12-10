/**
 * three.js renderer for the kingdom. Same contract as the 2D Renderer:
 * reads GameState + ViewModel each frame and never mutates either.
 */
import type { GameConfig } from '../config/ConfigRegistry';
import type { Building, GameState } from '../core/GameState';
import { territoryOwner } from '../world/Placement';
import { efficiencyColor, hash2 } from './color';
import { buildModel, makeKit, type Kit } from './Models';
import { boxUV } from './Textures';
import { crest } from './Heraldry';
import { Life } from './Life';
import type { ViewModel } from './Renderer';
declare const THREE: any;

const STATUS_ICON: Record<string, string> = { noWorkers: '👷', lowPower: '💧', noInput: '📦', depleted: '⛏', disabled: '⏸' };

interface Entry { key: string; root: any; model: any; anim: any; scaffold: any | null; icon: any | null; iconKey: string; bar: any | null }

export class OrbitCam {
  tx = 0; tz = 0; yaw = 0.6; pitch = 0.95; dist = 34;
  constructor(readonly cam: any) {}
  apply() {
    this.pitch = Math.max(0.35, Math.min(1.45, this.pitch));
    this.dist = Math.max(8, Math.min(120, this.dist));
    const c = this.cam, p = this.pitch;
    c.position.set(this.tx + this.dist * Math.sin(p) * Math.sin(this.yaw), this.dist * Math.cos(p), this.tz + this.dist * Math.sin(p) * Math.cos(this.yaw));
    c.lookAt(this.tx, 0, this.tz);
  }
  /** Pan by screen pixels, moving the ground under the pointer. */
  pan(dx: number, dy: number, viewH: number) {
    const s = (this.dist * 1.1) / viewH;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    this.tx -= (dx * cy + dy * sy / Math.cos(this.pitch * 0.5)) * s;
    this.tz -= (-dx * sy + dy * cy / Math.cos(this.pitch * 0.5)) * s;
  }
}

export class Renderer3D {
  readonly gl: any;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.3, 400);
  readonly orbit = new OrbitCam(this.camera);
  private readonly kit: Kit;
  private readonly entries = new Map<number, Entry>();
  private terrainKey = '';
  private terrain: any = new THREE.Group();
  private deco: any = new THREE.Group();
  private decoKey = '';
  private nodes: any = new THREE.Group();
  private nodesKey = '';
  private border: any = new THREE.Group();
  private borderKey = '';
  private ground: any = null;
  private ghost: { defId: string; obj: any; valid: boolean | null } | null = null;
  private readonly hover: any;
  private readonly select: any;
  private readonly overlayDiscs = new THREE.Group();
  private readonly sun: any;
  private readonly hemi: any;
  private readonly life: Life;
  private readonly water: any;
  private readonly ghostOk: any;
  private readonly ghostBad: any;
  private t = 0;
  W = 0; H = 0;

  constructor(private readonly host: HTMLElement, private readonly config: GameConfig) {
    const gl = new THREE.WebGLRenderer({ antialias: true });
    gl.setPixelRatio(Math.min(devicePixelRatio, 2));
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.outputEncoding = THREE.sRGBEncoding; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    host.appendChild(gl.domElement);
    this.gl = gl;
    this.kit = makeKit();
    const S = this.scene;
    S.background = new THREE.Color('#a9cfe8');
    S.fog = new THREE.Fog('#a9cfe8', 90, 220);
    this.hemi = new THREE.HemisphereLight('#d6ecff', '#5a6b3a', 0.6);
    S.add(this.hemi);
    const sun = new THREE.DirectionalLight('#fff1d6', 2.1);
    sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 260 });
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
    S.add(sun, sun.target); this.sun = sun;
    S.add(this.terrain, this.deco, this.nodes, this.border, this.overlayDiscs);

    const wt = this.kit.tx.water.clone(); wt.needsUpdate = true; wt.repeat.set(150, 150);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.25, metalness: 0.1 }));
    this.water.rotation.x = -Math.PI / 2; this.water.position.y = -0.22; this.water.receiveShadow = true; S.add(this.water);

    this.hover = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false }));
    this.hover.rotation.x = -Math.PI / 2; this.hover.visible = false; S.add(this.hover);
    this.select = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#ffe066' }));
    this.select.visible = false; S.add(this.select);
    this.ghostOk = new THREE.MeshStandardMaterial({ color: '#7dffa0', transparent: true, opacity: 0.55, emissive: '#1a6b30', depthWrite: false });
    this.ghostBad = new THREE.MeshStandardMaterial({ color: '#ff6060', transparent: true, opacity: 0.55, emissive: '#6b1a1a', depthWrite: false });
    this.life = new Life(S, this.kit, config, (x) => this.wx(x), (y) => this.wz(y));
    this.resize();
  }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    this.gl.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix();
  }

  /** World position of a tile's top-left corner. */
  wx(x: number) { return x - this.W / 2; }
  wz(y: number) { return y - this.H / 2; }

  centerOnTile(x: number, y: number) { this.orbit.tx = this.wx(x + 0.5); this.orbit.tz = this.wz(y + 0.5); }

  /** Tile under a screen point (ray against the ground plane). */
  pick(sx: number, sy: number) {
    const r = this.gl.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera({ x: ((sx - r.left) / r.width) * 2 - 1, y: -((sy - r.top) / r.height) * 2 + 1 }, this.camera);
    const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
    return { x: Math.floor(p.x + this.W / 2), y: Math.floor(p.z + this.H / 2) };
  }

  // ------------------------------------------------------------- terrain
  private buildTerrain(state: GameState, showGrid: boolean) {
    let th = 0;
    for (const t of state.map.tiles) th = (Math.imul(th, 31) + t.terrain.charCodeAt(0)) | 0;
    const shape = `${state.map.seed}:${state.map.width}x${state.map.height}:${th}`;
    const key = `${shape}|${this.ownKey(state)}|${showGrid}`;
    if (key === this.terrainKey) return;
    const reshape = this.terrainKey.split('|')[0] !== shape || !this.ground;
    this.terrainKey = key;
    const { width: W, height: H, tiles } = state.map;
    this.W = W; this.H = H;
    const tx = this.kit.tx;
    if (reshape) {
      this.terrain.clear();
      const M = (o: any) => new THREE.MeshStandardMaterial({ roughness: 0.95, ...o });
      const side = M({ map: tx.dirt });
      const top = M({ map: tx.grass });
      const groundMats = [side, side, top, M({ color: '#3a2c1c' }), side, side];
      const ground = tiles.filter((t) => t.terrain !== 'water');
      const gm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), groundMats, ground.length);
      const bedM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M({ map: tx.sand }), tiles.length - ground.length);
      const hill = new THREE.InstancedMesh(boxUV(new THREE.BoxGeometry(1, 1, 1), 1, 1, 1, 1), M({ map: tx.rock, flatShading: true }), tiles.filter((t) => t.terrain === 'mountain').length);
      const o = new THREE.Object3D();
      let gi = 0, bi = 0, hi = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const t = tiles[y * W + x];
        if (t.terrain === 'water') {
          o.position.set(this.wx(x) + 0.5, -0.9, this.wz(y) + 0.5); o.scale.set(1, 1, 1); o.rotation.set(0, 0, 0); o.updateMatrix(); bedM.setMatrixAt(bi++, o.matrix);
          continue;
        }
        o.position.set(this.wx(x) + 0.5, -0.5, this.wz(y) + 0.5); o.scale.set(1, 1, 1); o.rotation.set(0, 0, 0); o.updateMatrix(); gm.setMatrixAt(gi, o.matrix);
        (t as any)._gi = gi++;
        if (t.terrain === 'mountain') {
          const hh = 0.5 + hash2(x, y) * 1.6;
          o.position.set(this.wx(x) + 0.5, hh / 2, this.wz(y) + 0.5); o.scale.set(1, hh, 1); o.rotation.set(0, 0, 0); o.updateMatrix(); hill.setMatrixAt(hi++, o.matrix);
        }
      }
      for (const m of [gm, hill]) { m.castShadow = true; m.receiveShadow = true; }
      bedM.receiveShadow = true;
      this.terrain.add(gm, bedM, hill);
      this.ground = gm;
      // sun shadow frustum covers the map
      const half = Math.max(W, H) * 0.62;
      Object.assign(this.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half }); this.sun.shadow.camera.updateProjectionMatrix();
      this.sun.position.set(W * 0.45, 60, H * 0.3); this.sun.target.position.set(0, 0, 0);
    }
    // grid texture + territory tint
    const topMat = this.ground.material[2];
    topMat.map = showGrid ? tx.grassGrid : tx.grass; topMat.needsUpdate = true;
    const c = new THREE.Color();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = tiles[y * W + x] as any;
      if (t._gi === undefined) continue;
      const owner = territoryOwner(state, this.config, x, y);
      const v = (hash2(x, y) - 0.5) * 0.1;
      c.setRGB(1 + v, 1 + v, 1 + v);
      if (owner === null) c.multiplyScalar(0.58).lerp(new THREE.Color('#8fa0b0'), 0.12);
      else if (owner !== state.playerId) c.lerp(new THREE.Color(state.factions[owner].color), 0.22);
      this.ground.setColorAt(t._gi, c);
    }
    this.ground.instanceColor.needsUpdate = true;
  }

  private buildBorder(state: GameState) {
    const key = this.ownKey(state);
    if (key === this.borderKey) return;
    this.borderKey = key;
    this.border.clear();
    const { width: W, height: H } = state.map;
    const own = new Int8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) own[y * W + x] = territoryOwner(state, this.config, x, y) ?? -1;
    for (const f of state.factions) this.factionBorder(f.id, f.id === state.playerId ? '#f2c94c' : f.color, own, W, H);
  }

  /** Key that changes whenever any faction's territory could change. */
  private ownKey(state: GameState) {
    return `${state.map.seed}:${state.map.width}:` + state.factions.map((f) => `${f.core.x},${f.core.y},${f.tier}`).join(';') + `:${state.playerId}`;
  }

  private factionBorder(id: number, color: string, own: Int8Array, W: number, H: number) {
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && own[y * W + x] === id;
    const edges: [number, number, boolean][] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x, y - 1)) edges.push([x + 0.5, y, true]);
      if (!inside(x, y + 1)) edges.push([x + 0.5, y + 1, true]);
      if (!inside(x - 1, y)) edges.push([x, y + 0.5, false]);
      if (!inside(x + 1, y)) edges.push([x + 1, y + 0.5, false]);
    }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1.02, 0.07, 0.07), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35 }), edges.length);
    const o = new THREE.Object3D();
    edges.forEach(([x, y, horiz], i) => { o.position.set(this.wx(x), 0.04, this.wz(y)); o.rotation.set(0, horiz ? 0 : Math.PI / 2, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    this.border.add(im);
  }

  /** Trees on free meadow tiles; rebuilt when buildings come and go. */
  private buildDeco(state: GameState) {
    const key = `${this.terrainKey.split('|')[0]}:${Object.keys(state.buildings).join(',')}`;
    if (key === this.decoKey) return;
    this.decoKey = key;
    this.deco.clear();
    const { width: W, height: H, tiles } = state.map;
    const spots: [number, number, number][] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = tiles[y * W + x];
      if (t.terrain !== 'ground' || t.node || t.buildingId !== null) continue;
      if (state.factions.some((f) => Math.hypot(x - f.core.x, y - f.core.y) < 6)) continue;
      const hv = hash2(x * 3 + 1, y * 7 + 2);
      if (hv < 0.16) spots.push([x, y, hv]);
    }
    const m = this.kit.mat;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.09, 0.45, 6), m.wood, spots.length);
    const crownA = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 0.75, 7), m.leaf, spots.length);
    const crownB = new THREE.InstancedMesh(new THREE.ConeGeometry(0.32, 0.6, 7), m.leaf2, spots.length);
    const o = new THREE.Object3D();
    spots.forEach(([x, y, hv], i) => {
      const s = 0.8 + hv * 3, px = this.wx(x) + 0.3 + hash2(y, x) * 0.4, pz = this.wz(y) + 0.3 + hash2(x + 9, y) * 0.4;
      o.rotation.set(0, hv * 40, 0); o.scale.set(s, s, s);
      o.position.set(px, 0.22 * s, pz); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
      o.position.set(px, 0.75 * s, pz); o.updateMatrix(); crownA.setMatrixAt(i, o.matrix);
      o.position.set(px, 1.1 * s, pz); o.updateMatrix(); crownB.setMatrixAt(i, o.matrix);
    });
    for (const im of [trunk, crownA, crownB]) { im.castShadow = true; im.receiveShadow = true; this.deco.add(im); }
  }

  /** Resource nodes (stone outcrops, springs, silver veins) sized by what's left. */
  private buildNodes(state: GameState) {
    const { width: W, tiles } = state.map;
    let key = this.terrainKey + ':' + Object.keys(state.buildings).length + ':';
    for (const t of tiles) if (t.node) key += t.node.type[0];
    for (let i = 0; i < tiles.length; i++) { const n = tiles[i].node; if (n) key += n.max ? Math.ceil((n.amount / n.max) * 5) : 0; }
    if (key === this.nodesKey) return;
    this.nodesKey = key;
    // Free the previous batch's GPU buffers (geometries are made per rebuild; materials are shared).
    for (const c of this.nodes.children) { c.geometry?.dispose(); c.dispose?.(); }
    this.nodes.clear();
    const m = this.kit.mat;
    const rockG = new THREE.DodecahedronGeometry(0.22, 0), gemG = new THREE.OctahedronGeometry(0.09, 0), poolG = new THREE.CircleGeometry(0.36, 12);
    // Every rock/gem/pool is collected as a transform and drawn as one InstancedMesh per
    // geometry+material, so large maps with thousands of deposits stay a few draw calls.
    const batches = new Map<string, { geo: any; mt: any; items: any[] }>();
    tiles.forEach((t, i) => {
      if (!t.node || t.buildingId !== null) return;
      const x = i % W, y = Math.floor(i / W), cx = this.wx(x) + 0.5, cz = this.wz(y) + 0.5;
      const f = t.node.max ? t.node.amount / t.node.max : 0;
      const dim = territoryOwner(state, this.config, x, y) !== null ? 1 : 0.7;
      const put = (geo: any, mt: any, px: number, py: number, pz: number, s: number) => {
        const o = new THREE.Object3D(); o.position.set(px, py, pz); o.scale.setScalar(s * dim);
        o.rotation.set(hash2(x, y) * 6, hash2(y, x) * 6, 0);
        const bk = geo.uuid + mt.uuid;
        let b = batches.get(bk);
        if (!b) batches.set(bk, (b = { geo, mt, items: [] }));
        b.items.push(o);
        return o;
      };
      if (t.node.type === 'geothermal') {
        const p = put(poolG, m.water, cx, 0.03, cz, 1); p.rotation.set(-Math.PI / 2, 0, 0);
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; put(rockG, m.rock, cx + Math.cos(a) * 0.38, 0.05, cz + Math.sin(a) * 0.38, 0.45); }
        return;
      }
      const s = 0.45 + f * 0.75;
      for (let k = 0; k < 3; k++) put(rockG, m.rock, cx + (hash2(x + k, y) - 0.5) * 0.5, 0.1 * s, cz + (hash2(x, y + k) - 0.5) * 0.5, s * (1 - k * 0.2));
      if (t.node.type === 'rareEarth' && f > 0) for (let k = 0; k < 3; k++) { const g = put(gemG, m.silver, cx + (k - 1) * 0.14, 0.25 * s, cz + 0.05, 1); g.scale.y *= 2; }
    });
    for (const { geo, mt, items } of batches.values()) {
      const im = new THREE.InstancedMesh(geo, mt, items.length);
      items.forEach((o, n) => { o.updateMatrix(); im.setMatrixAt(n, o.matrix); });
      im.castShadow = true; im.receiveShadow = true;
      this.nodes.add(im);
    }
  }

  // ----------------------------------------------------------- buildings
  private entryFor(b: Building, state: GameState): Entry {
    const showDef = b.phase === 'upgrading' ? b.defId : b.defId;
    const faction = state.factions[b.owner];
    const walls = b.defId === 'stoneWall' ? this.wallSides(state, b) : undefined;
    const key = `${showDef}:${b.x},${b.y}:${state.map.seed}:${state.map.width}:${b.owner}:${state.playerId}:${faction?.tier}:${walls?.join('')}`;
    let e = this.entries.get(b.id);
    if (e && e.key === key) return e;
    if (e) this.scene.remove(e.root);
    const def = this.config.buildingById.get(showDef)!;
    const [w, h] = def.footprint;
    const root = new THREE.Group();
    root.position.set(this.wx(b.x + w / 2), 0, this.wz(b.y + h / 2));
    const { group, anim } = buildModel(this.kit, showDef, w, h, { tint: faction?.color, age: faction?.tier ?? 0, walls });
    root.add(group);
    if (faction && b.owner !== state.playerId) root.add(this.ring(w, h, faction.color));
    if (faction && def.category === 'core') {
      const lbl = this.label(b.owner === state.playerId ? `${faction.name} (you)` : faction.name, faction.color, crest(this.config.factions.find((x) => x.id === faction.house)!, 4));
      lbl.position.y = 4.4; root.add(lbl);
    }
    this.scene.add(root);
    e = { key, root, model: group, anim, scaffold: null, icon: null, iconKey: '', bar: null };
    this.entries.set(b.id, e);
    return e;
  }

  private scaffold(w: number, h: number, height: number) {
    const g = new THREE.Group(), m = this.kit.mat.wood;
    const hw = w / 2 - 0.05, hh = h / 2 - 0.05;
    for (const [x, z] of [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, height, 0.06), m); p.position.set(x, height / 2, z); p.castShadow = true; g.add(p); }
    for (let lv = 1; lv <= Math.max(1, Math.round(height / 0.6)); lv++) {
      const y = Math.min(height, lv * 0.6);
      for (const [x, z, rw, rd] of [[0, -hh, w - 0.1, 0.05], [0, hh, w - 0.1, 0.05], [-hw, 0, 0.05, h - 0.1], [hw, 0, 0.05, h - 0.1]]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.04, rd), m); r.position.set(x, y, z); g.add(r);
      }
    }
    return g;
  }

  private sprite(text: string, scale = 0.7) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(30,22,14,.85)'; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#f2c94c'; g.lineWidth = 3; g.stroke();
    g.font = '34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 32, 35);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
    s.scale.set(scale, scale, 1); s.renderOrder = 10; return s;
  }

  /** Flat ownership ring on the ground under a rival's building. */
  private ring(w: number, h: number, color: string) {
    const g = new THREE.Group(), mt = new THREE.MeshBasicMaterial({ color });
    for (const [x, z, rw, rd] of [[0, -h / 2, w, 0.08], [0, h / 2, w, 0.08], [-w / 2, 0, 0.08, h], [w / 2, 0, 0.08, h]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.03, rd), mt); b.position.set(x, 0.05, z); g.add(b);
    }
    return g;
  }

  /** House name floating above a castle. */
  private label(text: string, color: string, shield?: HTMLCanvasElement) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const g = c.getContext('2d')!;
    g.font = '700 42px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const tw = Math.min(500, g.measureText(text).width + 40 + (shield ? 64 : 0));
    g.fillStyle = 'rgba(36,25,16,.82)'; g.beginPath(); g.roundRect ? g.roundRect(256 - tw / 2, 10, tw, 76, 18) : g.rect(256 - tw / 2, 10, tw, 76); g.fill();
    g.strokeStyle = color; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#f3e7cf'; g.fillText(text, 256 + (shield ? 30 : 0), 50);
    if (shield) { g.imageSmoothingEnabled = false; g.drawImage(shield, 256 - tw / 2 + 14, 16, 56, 63); }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
    s.scale.set(4.2, 0.79, 1); s.renderOrder = 12; return s;
  }

  /** Which of the 4 neighbours (N, E, S, W) are also walls of the same owner. */
  private wallSides(state: GameState, b: Building) {
    const W = state.map.width;
    return [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => {
      const x = b.x + dx, y = b.y + dy;
      if (x < 0 || y < 0 || x >= W || y >= state.map.height) return false;
      const id = state.map.tiles[y * W + x].buildingId;
      const o = id !== null ? state.buildings[id] : null;
      return !!o && o.defId === 'stoneWall' && o.owner === b.owner;
    });
  }

  private bar() {
    const g = new THREE.Group();
    const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#1e160e', depthTest: false })); bg.scale.set(1.0, 0.12, 1); bg.renderOrder = 10;
    const fg = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#f2c94c', depthTest: false })); fg.scale.set(0.96, 0.08, 1); fg.renderOrder = 11;
    fg.center.set(0, 0.5); fg.position.x = -0.48;
    g.add(bg, fg); g.userData.fg = fg; return g;
  }

  private drawBuildings(state: GameState, view: ViewModel) {
    const seen = new Set<number>();
    this.overlayDiscs.clear();
    for (const b of Object.values(state.buildings)) {
      seen.add(b.id);
      const e = this.entryFor(b, state);
      const def = this.config.buildingById.get(b.defId)!;
      const [w, h] = def.footprint;
      let frac = 1, building = false, targetH = 1.2;
      if (b.phase === 'constructing') { frac = Math.min(1, b.progress / Math.max(0.001, def.buildTime)); building = true; }
      if (b.phase === 'upgrading') {
        const td = this.config.buildingById.get(b.upgradeTarget!)!;
        frac = Math.min(1, b.progress / Math.max(0.001, td.buildTime)); building = true; targetH = 1.8;
      }
      e.model.scale.y = b.phase === 'constructing' ? Math.max(0.04, frac) : 1;
      if (building && !e.scaffold) { e.scaffold = this.scaffold(w, h, targetH); e.root.add(e.scaffold); e.bar = this.bar(); e.bar.position.y = targetH + 0.45; e.root.add(e.bar); }
      if (!building && e.scaffold) { e.root.remove(e.scaffold, e.bar); e.scaffold = e.bar = null; }
      if (e.bar) e.bar.userData.fg.scale.x = 0.96 * Math.max(0.02, frac);
      // dim disabled buildings

      const icon = b.status.map((s) => STATUS_ICON[s]).find(Boolean) ?? '';
      if (icon !== e.iconKey) {
        if (e.icon) e.root.remove(e.icon);
        e.icon = icon ? this.sprite(icon) : null; e.iconKey = icon;
        if (e.icon) { e.icon.position.y = (b.defId === 'cityCore' ? 5.3 : 2.4); e.root.add(e.icon); }
      }
      if (e.icon) e.icon.position.y = (b.defId === 'cityCore' ? 5.3 : 2.3) + Math.sin(this.t * 3 + b.id) * 0.08;

      if (view.overlay === 'efficiency' && b.phase === 'active' && (def.workers > 0 || def.power || def.produces)) {
        const d = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(cssColor(efficiencyColor(b.efficiency))), transparent: true, opacity: 0.6, depthWrite: false }));
        d.rotation.x = -Math.PI / 2; d.position.set(this.wx(b.x + w / 2), 0.06, this.wz(b.y + h / 2)); this.overlayDiscs.add(d);
      }

      // animation
      for (const s of e.anim.spin) s.rotation.x -= 0.02 * b.efficiency;
      for (const gl of e.anim.glow) gl.material.emissiveIntensity = b.efficiency > 0 ? 0.9 + Math.sin(this.t * 11 + b.id) * 0.35 : 0.1;
      for (const f of e.anim.flags) {
        const p = f.geometry.attributes.position, base = f.userData.base;
        for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.array[i * 3 + 2] = Math.sin(x * 9 - this.t * 4 + b.id) * 0.06 * x * 3; }
        p.needsUpdate = true;
      }
    }
    for (const [id, e] of this.entries) if (!seen.has(id)) { this.scene.remove(e.root); this.entries.delete(id); }

    // selection box
    const sel = view.selectedBuildingId !== null ? state.buildings[view.selectedBuildingId] : null;
    this.select.visible = !!sel;
    if (sel) {
      const [w, h] = this.config.buildingById.get(sel.defId)!.footprint;
      const tall = sel.defId === 'cityCore' ? 4.5 : 2;
      this.select.scale.set(w + 0.1, tall, h + 0.1);
      this.select.position.set(this.wx(sel.x + w / 2), tall / 2 + Math.sin(this.t * 4) * 0.02, this.wz(sel.y + h / 2));
    }
  }

  private drawGhost(view: ViewModel) {
    const g = view.ghost;
    if (!g) { if (this.ghost) { this.scene.remove(this.ghost.obj); this.ghost = null; } return; }
    if (!this.ghost || this.ghost.defId !== g.defId) {
      if (this.ghost) this.scene.remove(this.ghost.obj);
      const def = this.config.buildingById.get(g.defId)!;
      const [w, h] = def.footprint;
      const { group } = buildModel(this.kit, g.defId, w, h);
      const plot = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.ghostOk); plot.rotation.x = -Math.PI / 2; plot.position.y = 0.05; group.add(plot);
      group.traverse((o: any) => { if (o.isMesh) o.castShadow = false; });
      this.ghost = { defId: g.defId, obj: group, valid: null };
      this.scene.add(group);
    }
    if (this.ghost.valid !== g.valid) {
      const mt = g.valid ? this.ghostOk : this.ghostBad;
      this.ghost.obj.traverse((o: any) => { if (o.isMesh) o.material = mt; });
      this.ghost.valid = g.valid;
    }
    const [w, h] = this.config.buildingById.get(g.defId)!.footprint;
    this.ghost.obj.position.set(this.wx(g.x + w / 2), 0.02, this.wz(g.y + h / 2));
  }

  render(state: GameState, view: ViewModel, dtMs: number) {
    this.t += dtMs / 1000;
    this.buildTerrain(state, view.showGrid);
    this.buildBorder(state);
    this.buildNodes(state);
    this.buildDeco(state);
    this.drawBuildings(state, view);
    this.drawGhost(view);
    const hv = view.hoverTile;
    this.hover.visible = !!hv && !view.ghost;
    if (hv) this.hover.position.set(this.wx(hv.x) + 0.5, 0.03, this.wz(hv.y) + 0.5);
    this.water.material.map.offset.set(this.t * 0.01, this.t * 0.006);
    this.life.update(state, dtMs, this.sun, this.hemi, this.ground);
    this.orbit.apply();
    this.gl.render(this.scene, this.camera);
  }
}

function cssColor(s: string) {
  const m = s.match(/\d+(\.\d+)?/g);
  if (!m || s.startsWith('#')) return s;
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}
