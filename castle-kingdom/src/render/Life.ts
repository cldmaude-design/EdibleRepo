/**
 * Everything that moves or changes with time, drawn on top of the static scene:
 * auto-paths, walking villagers, armies and bandits, camps, fires and smoke,
 * siege arrows and blasts, day/night light, and seasonal colour.
 * Reads GameState only.
 */
import type { GameConfig } from '../config/ConfigRegistry';
import { buildingsOf, type GameState } from '../core/GameState';
import { alive } from '../realm/Realm';
import { dayFraction, seasonOf } from '../realm/RealmState';
import { crest, type FigureKind, figureSheet } from './Heraldry';
import type { Kit } from './Models';
declare const THREE: any;

interface Walker { sprite: any; route: number; t: number; dir: 1 | -1; speed: number; kind: FigureKind; color: string; wait: number }

const SEASON_GRASS = ['#ffffff', '#f4ffe0', '#ffd9a0', '#eef4ff'];
const SEASON_LEAF = ['#5aa046', '#3f7f34', '#c9822e', '#dfe8ee'];
const SEASON_LEAF2 = ['#4a8a3c', '#336d2c', '#a8541f', '#cfd8de'];

export class Life {
  readonly group = new THREE.Group();
  private paths = new THREE.Group();
  private pathKey = '';
  /** Per faction: routes as lists of world points, castle end first. */
  private routes: { faction: number; pts: { x: number; z: number }[] }[] = [];
  private walkers: Walker[] = [];
  private walkerGroup = new THREE.Group();
  private armyGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private stars: any;
  private texCache = new Map<string, any[]>();
  private crestTex = new Map<string, any>();
  private t = 0;
  private particles: { mesh: any; vx: number; vy: number; vz: number; life: number; max: number }[] = [];
  private torches: any[] = [];
  /** Shared geometries: armies, camps and particles are rebuilt every frame, so they must not allocate new GPU buffers. */
  private readonly geo = {
    tent: new THREE.ConeGeometry(0.35, 0.6, 4),
    fire: new THREE.SphereGeometry(0.12, 6, 5),
    spark: new THREE.BoxGeometry(0.1, 0.1, 0.1),
    puff: new THREE.IcosahedronGeometry(1, 0),
  };
  private caravanGroup = new THREE.Group();
  private carts = new Map<number, any>();
  private cartKit: Record<string, any> | null = null;

  constructor(private readonly scene: any, private readonly kit: Kit, private readonly config: GameConfig, private readonly wx: (x: number) => number, private readonly wz: (y: number) => number) {
    this.group.add(this.paths, this.walkerGroup, this.armyGroup, this.fxGroup, this.caravanGroup);
    scene.add(this.group);
    const g = new THREE.BufferGeometry(), pos: number[] = [];
    for (let i = 0; i < 700; i++) {
      const a = Math.random() * Math.PI * 2, e = 0.15 + Math.random() * 1.2, r = 300;
      pos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff4d0', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
    scene.add(this.stars);
  }

  private frames(kind: FigureKind, color: string) {
    const key = kind + color;
    let f = this.texCache.get(key);
    if (!f) {
      const sheet = figureSheet(kind, color);
      f = [0, 1].map((i) => {
        const c = document.createElement('canvas'); c.width = 10; c.height = 14;
        c.getContext('2d')!.drawImage(sheet, i * 10, 0, 10, 14, 0, 0, 10, 14);
        const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.encoding = THREE.sRGBEncoding;
        return new THREE.SpriteMaterial({ map: t });
      });
      this.texCache.set(key, f);
    }
    return f;
  }

  private crestMat(houseId: string) {
    let m = this.crestTex.get(houseId);
    if (!m) {
      const h = this.config.factions.find((x) => x.id === houseId)!;
      const t = new THREE.CanvasTexture(crest(h, 4)); t.magFilter = THREE.NearestFilter; t.encoding = THREE.sRGBEncoding;
      m = new THREE.SpriteMaterial({ map: t, depthTest: true });
      this.crestTex.set(houseId, m);
    }
    return m;
  }

  // ------------------------------------------------------------------ paths

  /** A* on the tile grid from each building's door to its castle gate. */
  private buildPaths(state: GameState) {
    const key = `${state.map.seed}:${state.map.width}:` + Object.values(state.buildings).map((b) => `${b.id}.${b.owner}`).join(',');
    if (key === this.pathKey) return;
    this.pathKey = key;
    this.paths.clear();
    this.routes = [];
    const { width: W, height: H, tiles } = state.map;
    const blocked = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return true;
      const t = tiles[y * W + x];
      return t.terrain !== 'ground' || t.buildingId !== null;
    };
    const used = new Set<number>();
    for (const f of state.factions) {
      if (f.controller === 'conquered' && f.conqueredBy === null) continue;
      const gate = { x: f.core.x, y: f.core.y + 4 };
      for (const b of buildingsOf(state, f.id)) {
        const def = this.config.buildingById.get(b.defId)!;
        if (def.category === 'core' || b.defId === 'stoneWall') continue;
        const [w, h] = def.footprint;
        const door = { x: b.x + Math.floor(w / 2), y: b.y + h };
        const route = astar(door, gate, blocked, W, 400);
        if (!route || route.length < 2) continue; // door right at the gate: nothing to walk
        for (const p of route) used.add(p.y * W + p.x);
        this.routes.push({ faction: b.owner, pts: route.map((p) => ({ x: this.wx(p.x) + 0.5, z: this.wz(p.y) + 0.5 })).reverse() });
      }
    }
    if (!used.size) return;
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.92, 0.92), new THREE.MeshStandardMaterial({ map: this.kit.tx.path, roughness: 1, transparent: true, opacity: 0.9 }), used.size);
    const o = new THREE.Object3D();
    let i = 0;
    for (const idx of used) {
      o.position.set(this.wx(idx % W) + 0.5, 0.012, this.wz(Math.floor(idx / W)) + 0.5);
      o.rotation.set(-Math.PI / 2, 0, (idx % 7) * 0.05); o.updateMatrix(); im.setMatrixAt(i++, o.matrix);
    }
    im.receiveShadow = true;
    this.paths.add(im);
    this.walkers = []; this.walkerGroup.clear();
  }

  // ---------------------------------------------------------------- walkers

  private updateWalkers(state: GameState, dt: number, night: number) {
    for (const f of state.factions) {
      if (!alive(f)) continue;
      const myRoutes = this.routes.map((r, i) => (r.faction === f.id ? i : -1)).filter((i) => i >= 0);
      const want = myRoutes.length ? Math.min(26, Math.floor(f.population / 4)) : 0;
      const mine = this.walkers.filter((w) => this.routes[w.route]?.faction === f.id);
      for (let i = mine.length; i < want; i++) {
        const route = myRoutes[(i * 7 + f.id) % myRoutes.length];
        const kind: FigureKind = i % 3 === 0 ? 'carrier' : 'villager';
        const mats = this.frames(kind, f.color);
        const sp = new THREE.Sprite(mats[0]); sp.scale.set(0.42, 0.59, 1); sp.center.set(0.5, 0);
        this.walkerGroup.add(sp);
        this.walkers.push({ sprite: sp, route, t: Math.random() * (this.routes[route].pts.length - 1), dir: Math.random() < 0.5 ? 1 : -1, speed: 1.1 + Math.random() * 0.6, kind, color: f.color, wait: 0 });
      }
      for (let i = mine.length - 1; i >= want; i--) { this.walkerGroup.remove(mine[i].sprite); this.walkers.splice(this.walkers.indexOf(mine[i]), 1); }
    }
    for (const w of [...this.walkers]) {
      const r = this.routes[w.route];
      if (!r || r.pts.length < 2) { this.walkerGroup.remove(w.sprite); this.walkers.splice(this.walkers.indexOf(w), 1); continue; }
      const n = r.pts.length - 1;
      if (w.wait > 0) w.wait -= dt;
      else {
        w.t += w.dir * w.speed * dt;
        if (w.t >= n || w.t <= 0) { w.t = Math.max(0, Math.min(n, w.t)); w.dir = (w.dir * -1) as 1 | -1; w.wait = 0.8 + Math.random() * 1.5; }
      }
      const i = Math.min(n - 1, Math.max(0, Math.floor(w.t))), f = Math.min(1, w.t - i);
      const a = r.pts[i], b = r.pts[Math.min(n, i + 1)] ?? a;
      const side = ((w.route * 13 + this.walkers.indexOf(w)) % 5 - 2) * 0.07;
      w.sprite.position.set(a.x + (b.x - a.x) * f + side, 0.02, a.z + (b.z - a.z) * f - side);
      const carrying = w.kind === 'carrier' && w.dir === -1; // heading to the castle
      const mats = this.frames(carrying ? 'carrier' : 'villager', w.color);
      w.sprite.material = mats[w.wait > 0 ? 0 : Math.floor(this.t * 6 + w.route) % 2];
      // fewer people out at night
      w.sprite.visible = night < 0.5 || (w.route + this.walkers.indexOf(w)) % 3 === 0;
    }
  }

  // ------------------------------------------------------------------ armies

  private updateArmies(state: GameState) {
    // Siege arrows are fresh lines each frame: free them before clearing.
    for (const o of this.armyGroup.children) if (o.userData.temp) { o.geometry.dispose(); o.material.dispose(); }
    this.armyGroup.clear();
    const r = state.realm;
    for (const a of r.armies) {
      const f = a.bandit ? null : state.factions[a.owner];
      const kind: FigureKind = a.bandit ? 'bandit' : 'soldier';
      const mats = this.frames(kind, f?.color ?? '#3a3330');
      const n = Math.min(14, Math.max(1, Math.ceil(a.size / 3)));
      const cx = this.wx(a.x), cz = this.wz(a.y);
      for (let i = 0; i < n; i++) {
        const sp = new THREE.Sprite(mats[Math.floor(this.t * 7 + i) % 2]);
        sp.center.set(0.5, 0); sp.scale.set(0.46, 0.64, 1);
        const row = Math.floor(i / 4), col = i % 4;
        sp.position.set(cx + (col - 1.5) * 0.35, 0.02, cz + row * 0.35 - 0.5);
        this.armyGroup.add(sp);
      }
      if (f) {
        const banner = new THREE.Sprite(this.crestMat(f.house)); banner.center.set(0.5, 0); banner.scale.set(0.6, 0.68, 1);
        banner.position.set(cx, 1.1, cz - 0.7); this.armyGroup.add(banner);
      }
      if (a.phase === 'siege' && a.target.kind === 'castle') {
        const t = state.factions[a.target.faction].core;
        this.arrows(cx, cz, this.wx(t.x + 0.5), this.wz(t.y + 0.5));
        if (Math.random() < 0.05) this.burst(this.wx(t.x + (Math.random() - 0.5) * 4), 1.5, this.wz(t.y + (Math.random() - 0.5) * 4), '#ffb347', 10);
      }
    }
    // bandit camps
    for (const c of r.camps) {
      const x = this.wx(c.x) + 0.5, z = this.wz(c.y) + 0.5;
      for (let i = 0; i < 3; i++) {
        const tent = new THREE.Mesh(this.geo.tent, this.kit.mat.tent);
        tent.position.set(x + Math.cos(i * 2.1) * 0.7, 0.3, z + Math.sin(i * 2.1) * 0.7); tent.rotation.y = i; tent.castShadow = true;
        this.armyGroup.add(tent);
      }
      const fire = new THREE.Mesh(this.geo.fire, this.kit.mat.glow);
      fire.position.set(x, 0.12 + Math.sin(this.t * 12) * 0.02, z); this.armyGroup.add(fire);
      const mats = this.frames('bandit', '#3a3330');
      for (let i = 0; i < 2; i++) { const sp = new THREE.Sprite(mats[0]); sp.center.set(0.5, 0); sp.scale.set(0.46, 0.64, 1); sp.position.set(x + (i ? 0.45 : -0.4), 0.02, z + 0.35); this.armyGroup.add(sp); }
      if (Math.random() < 0.15) this.smoke(x, 0.3, z, 0.5);
    }
  }

  private arrows(x1: number, z1: number, x2: number, z2: number) {
    const pts: any[] = [];
    for (let k = 0; k < 4; k++) {
      const p = (this.t * 0.9 + k / 4) % 1;
      const ox = (k - 1.5) * 0.4;
      const x = x1 + (x2 - x1) * p + ox, z = z1 + (z2 - z1) * p, y = 0.6 + Math.sin(p * Math.PI) * 3;
      const p2 = Math.min(1, p + 0.04);
      pts.push(new THREE.Vector3(x, y, z), new THREE.Vector3(x1 + (x2 - x1) * p2 + ox, 0.6 + Math.sin(p2 * Math.PI) * 3, z1 + (z2 - z1) * p2));
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#3a2a1a' }));
    lines.userData.temp = true;
    this.armyGroup.add(lines);
  }

  // ---------------------------------------------------------------- caravans

  /** A little ox cart: shared geometry and materials, built once. */
  private cartParts() {
    if (this.cartKit) return this.cartKit;
    const M = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    this.cartKit = {
      bed: new THREE.BoxGeometry(0.42, 0.12, 0.7), side: new THREE.BoxGeometry(0.04, 0.12, 0.7),
      wheel: new THREE.CylinderGeometry(0.15, 0.15, 0.05, 10), load: new THREE.BoxGeometry(0.34, 0.2, 0.5),
      ox: new THREE.BoxGeometry(0.22, 0.22, 0.42), head: new THREE.BoxGeometry(0.14, 0.14, 0.16), pole: new THREE.BoxGeometry(0.04, 0.04, 0.5),
      wood: this.kit.mat.wood, dark: this.kit.mat.woodDark, oxMat: M('#7a5a3a'), gold: M('#e8c040'),
      goods: { food: M('#d9b35a'), materials: M('#a9a196'), alloys: M('#6f7f8f'), rareEarths: M('#dfe6ee') } as Record<string, any>,
    };
    return this.cartKit;
  }

  private makeCart(color: string, houseId: string | null) {
    const k = this.cartParts();
    const g = new THREE.Group();
    const add = (geo: any, mat: any, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    add(k.bed, k.wood, 0, 0.22, -0.1);
    add(k.side, k.dark, -0.2, 0.32, -0.1); add(k.side, k.dark, 0.2, 0.32, -0.1);
    for (const x of [-0.24, 0.24]) add(k.wheel, k.dark, x, 0.15, -0.1).rotation.z = Math.PI / 2;
    const load = add(k.load, k.goods.food, 0, 0.38, -0.1); load.name = 'load';
    add(k.pole, k.dark, 0, 0.2, 0.4);
    add(k.ox, k.oxMat, 0, 0.24, 0.72); add(k.head, k.oxMat, 0, 0.3, 0.98);
    // A pennant in the owner's colour (or the house crest).
    const flag = houseId ? new THREE.Sprite(this.crestMat(houseId)) : new THREE.Sprite(new THREE.SpriteMaterial({ color }));
    flag.center.set(0.5, 0); flag.scale.set(houseId ? 0.32 : 0.18, houseId ? 0.36 : 0.24, 1); flag.position.set(0, 0.55, -0.35);
    g.add(flag);
    return g;
  }

  private updateCaravans(state: GameState) {
    const live = new Set<number>();
    const { width: W, height: H } = state.map;
    const k = this.cartParts();
    for (const c of state.trade?.caravans ?? []) {
      live.add(c.id);
      let cart = this.carts.get(c.id);
      if (!cart) {
        const f = state.factions[c.owner];
        cart = this.makeCart(f.color, f.house);
        this.carts.set(c.id, cart);
        this.caravanGroup.add(cart);
      }
      const [a, b] = c.phase === 'out' ? [c.from, c.to] : [c.to, c.from];
      const t = Math.min(1, c.t);
      const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      // Off the map edge = arrived at a distant realm: hide until it comes back.
      cart.visible = x > 0.2 && y > 0.2 && x < W - 0.2 && y < H - 0.2;
      cart.position.set(this.wx(x), Math.abs(Math.sin(this.t * 9 + c.id)) * 0.02, this.wz(y));
      cart.rotation.y = Math.atan2(this.wx(b.x) - this.wx(a.x), this.wz(b.y) - this.wz(a.y));
      const load = cart.getObjectByName('load');
      const carrying = c.amount > 0 ? k.goods[c.good] : c.gold > 0 ? k.gold : null;
      load.visible = !!carrying;
      if (carrying) load.material = carrying;
    }
    for (const [id, cart] of this.carts) if (!live.has(id)) { this.caravanGroup.remove(cart); this.carts.delete(id); }
  }

  // ---------------------------------------------------------------- effects

  private burst(x: number, y: number, z: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.geo.spark, new THREE.MeshBasicMaterial({ color, transparent: true }));
      m.position.set(x, y, z); this.fxGroup.add(m);
      this.particles.push({ mesh: m, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 3, vz: (Math.random() - 0.5) * 3, life: 0, max: 0.6 + Math.random() * 0.4 });
    }
  }

  private smoke(x: number, y: number, z: number, s: number) {
    const m = new THREE.Mesh(this.geo.puff, new THREE.MeshBasicMaterial({ color: '#6a6460', transparent: true, opacity: 0.55 }));
    m.scale.setScalar(0.15 * s + 0.08);
    m.position.set(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3); this.fxGroup.add(m);
    this.particles.push({ mesh: m, vx: 0.15, vy: 0.6, vz: 0.05, life: 0, max: 2.5 });
  }

  private updateFx(state: GameState, dt: number) {
    for (const b of Object.values(state.buildings)) {
      const def = this.config.buildingById.get(b.defId)!;
      const [w, h] = def.footprint;
      const cx = this.wx(b.x + w / 2), cz = this.wz(b.y + h / 2);
      if (b.fireUntil) {
        if (Math.random() < 0.6) this.burst(cx + (Math.random() - 0.5) * w * 0.6, 0.4 + Math.random() * 0.6, cz + (Math.random() - 0.5) * h * 0.6, Math.random() < 0.5 ? '#ff7a1a' : '#ffd166', 1);
        if (Math.random() < 0.4) this.smoke(cx, 1.2, cz, 1.4);
      } else if (b.phase === 'active' && b.efficiency > 0 && (b.defId === 'habBlock' || b.defId === 'habTower' || b.defId === 'foundry' || b.defId === 'autoFactory') && Math.random() < dt * 0.6) {
        // chimney smoke
        this.smoke(cx + 0.25, b.defId === 'habBlock' ? 1.35 : 1.9, cz - 0.1, 0.5);
      }
    }
    for (const p of [...this.particles]) {
      p.life += dt;
      p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
      if (p.max < 2) p.vy -= 6 * dt; else p.mesh.scale.multiplyScalar(1 + dt * 0.6);
      p.mesh.material.opacity = Math.max(0, 1 - p.life / p.max) * (p.max > 2 ? 0.55 : 1);
      if (p.life >= p.max) { this.fxGroup.remove(p.mesh); p.mesh.material.dispose(); this.particles.splice(this.particles.indexOf(p), 1); }
    }
    if (this.particles.length > 400) for (const p of this.particles.splice(0, 100)) { this.fxGroup.remove(p.mesh); p.mesh.material.dispose(); }
  }

  // ------------------------------------------------------- sky and seasons

  /** Returns how dark it is (0 day .. 1 night). */
  sky(state: GameState, scene: any, sun: any, hemi: any, ground: any, W: number, H: number) {
    const d = dayFraction(state.time);
    const elev = Math.sin((d - 0.25) * Math.PI * 2); // -1 midnight .. 1 noon
    const night = Math.max(0, Math.min(1, (0.15 - elev) / 0.45));
    const dusk = Math.max(0, 1 - Math.abs(elev) / 0.3);
    const season = seasonOf(state.time);
    const day = new THREE.Color(season.index === 3 ? '#c4d6e6' : '#a9cfe8');
    const sky = day.clone().lerp(new THREE.Color('#e8a07a'), dusk * 0.6 * (1 - night)).lerp(new THREE.Color('#141a33'), night);
    scene.background.copy(sky); scene.fog.color.copy(sky);
    const a = d * Math.PI * 2 - Math.PI / 2;
    sun.position.set(Math.cos(a) * W * 0.6, Math.max(8, 20 + elev * 45), H * 0.3 + Math.sin(a) * 10);
    sun.intensity = 0.25 + Math.max(0, elev) * 1.9;
    sun.color.set(dusk > 0.4 ? '#ffb27a' : '#fff1d6').lerp(new THREE.Color('#8fa0ff'), night * 0.7);
    hemi.intensity = 0.25 + (1 - night) * 0.4;
    hemi.color.set('#d6ecff').lerp(new THREE.Color('#4a5a9a'), night);
    this.stars.material.opacity = night;
    const m = this.kit.mat;
    m.window.emissiveIntensity = 0.15 + night * 1.6;
    m.glow.emissiveIntensity = 1.2 + night * 0.8;
    // seasons: ground tint, leaves, fields
    const s = season.index, nxt = (s + 1) % 4, k = Math.max(0, (season.frac - 0.8) / 0.2);
    const lerp = (arr: string[]) => new THREE.Color(arr[s]).lerp(new THREE.Color(arr[nxt]), k);
    if (ground) ground.material[2].color.copy(lerp(SEASON_GRASS));
    m.leaf.color.copy(lerp(SEASON_LEAF)); m.leaf2.color.copy(lerp(SEASON_LEAF2));
    m.field.color.set(s === 3 ? '#e8eef4' : s === 0 ? '#9fcf78' : '#ffffff');
    return night;
  }

  /** Castle gate torches (a few real lights, only for living houses). */
  private updateTorches(state: GameState, night: number) {
    const live = state.factions.filter(alive);
    while (this.torches.length < live.length) { const l = new THREE.PointLight('#ffa040', 0, 9, 2); this.scene.add(l); this.torches.push(l); }
    this.torches.forEach((l, i) => {
      const f = live[i];
      if (!f) { l.intensity = 0; return; }
      l.position.set(this.wx(f.core.x + 0.5), 1.4, this.wz(f.core.y + 4.2));
      l.intensity = night * (2 + Math.sin(this.t * 9 + i) * 0.3);
    });
  }

  update(state: GameState, dtMs: number, sun: any, hemi: any, ground: any) {
    const dt = Math.min(0.1, dtMs / 1000);
    this.t += dt;
    const night = this.sky(state, this.scene, sun, hemi, ground, state.map.width, state.map.height);
    this.buildPaths(state);
    this.updateWalkers(state, dt, night);
    this.updateArmies(state);
    this.updateCaravans(state);
    this.updateFx(state, dt);
    this.updateTorches(state, night);
  }
}

/** Grid A* (4-way). Start/goal may be blocked tiles (doors and gates). */
function astar(s: { x: number; y: number }, g: { x: number; y: number }, blocked: (x: number, y: number) => boolean, W: number, maxLen: number) {
  const key = (x: number, y: number) => y * W + x;
  const open: [number, number, number][] = [[s.x, s.y, 0]];
  const came = new Map<number, number>(), cost = new Map<number, number>([[key(s.x, s.y), 0]]);
  const goal = key(g.x, g.y);
  let guard = 0;
  while (open.length && guard++ < 6000) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i][2] < open[bi][2]) bi = i;
    const [x, y] = open.splice(bi, 1)[0];
    const k = key(x, y);
    if (k === goal || Math.abs(x - g.x) + Math.abs(y - g.y) <= 1) {
      const out = [{ x, y }];
      let c = k;
      while (came.has(c)) { c = came.get(c)!; out.push({ x: c % W, y: Math.floor(c / W) }); }
      out.reverse();
      return out.length <= maxLen ? out : null;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, nk = key(nx, ny);
      if (blocked(nx, ny) && nk !== goal) continue;
      const nc = cost.get(k)! + 1;
      if (nc < (cost.get(nk) ?? Infinity)) { cost.set(nk, nc); came.set(nk, k); open.push([nx, ny, nc + Math.abs(nx - g.x) + Math.abs(ny - g.y)]); }
    }
  }
  return null;
}
