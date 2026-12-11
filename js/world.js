// Карта, генерація місцевості, розміщення будівель.
import { BUILDINGS, STORAGE_OF } from './config.js';

export const T = { GRASS: 0, FOREST: 1, ROCK: 2, WATER: 3, WASTE: 4, FERTILE: 5 };
export const TERRAIN_KEY = { forest: T.FOREST, rock: T.ROCK, water: T.WATER, waste: T.WASTE, fertile: T.FERTILE, grass: T.GRASS };

// ---------- випадковість з сідом ----------
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function valueNoise(w, h, scale, rand) {
  const gw = Math.ceil(w / scale) + 2, gh = Math.ceil(h / scale) + 2;
  const g = new Float32Array(gw * gh).map(() => rand());
  const out = new Float32Array(w * h);
  const sm = t => t * t * (3 - 2 * t);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = x / scale, fy = y / scale, ix = fx | 0, iy = fy | 0;
    const tx = sm(fx - ix), ty = sm(fy - iy);
    const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
    out[y * w + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
  }
  return out;
}

// opts: { w, h, seed, forest=0.5, rock=0.5, water=0.4, waste=0.3, fertile=0.5 } (0..1 — щільність)
export function generate(game, opts = {}) {
  const w = opts.w || 80, h = opts.h || 64;
  const rand = rng(opts.seed || 12345);
  const terrain = new Uint8Array(w * h);
  const wood = new Uint16Array(w * h);
  const occ = new Int32Array(w * h);
  const nF = valueNoise(w, h, 7, rand), nR = valueNoise(w, h, 9, rand), nW = valueNoise(w, h, 12, rand);
  const nX = valueNoise(w, h, 6, rand), nE = valueNoise(w, h, 8, rand);
  const d = k => (opts[k] ?? 0.5);
  const cx = w / 2, cy = h / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const dist = Math.hypot(x - cx, y - cy);
    let t = T.GRASS;
    if (nE[i] > 1 - d('fertile') * 0.6) t = T.FERTILE;
    if (nX[i] > 1 - d('waste') * 0.45) t = T.WASTE;
    if (nF[i] > 1 - d('forest') * 0.7) t = T.FOREST;
    if (nR[i] > 1 - d('rock') * 0.35 && dist > 8) t = T.ROCK;
    if (nW[i] < d('water') * 0.25 && dist > 10) t = T.WATER;
    if (dist < 6) t = (t === T.FERTILE) ? T.FERTILE : T.GRASS; // чисте місце під хутір
    terrain[i] = t;
    if (t === T.FOREST) wood[i] = 30 + ((rand() * 30) | 0);
  }
  // гарантуємо ліс і скелі неподалік центру
  const ensure = (type, r0, r1, count) => {
    for (let k = 0; k < count; k++) {
      const a = rand() * Math.PI * 2, r = r0 + rand() * (r1 - r0);
      const px = Math.round(cx + Math.cos(a) * r), py = Math.round(cy + Math.sin(a) * r);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const x = px + dx, y = py + dy;
        if (x < 0 || y < 0 || x >= w || y >= h || rand() < 0.3) continue;
        terrain[y * w + x] = type;
        if (type === T.FOREST) wood[y * w + x] = 40;
      }
    }
  };
  ensure(T.FOREST, 9, 15, 3);
  ensure(T.ROCK, 11, 17, 1);
  ensure(T.FERTILE, 7, 12, 2);
  // краї карти прохідні (звідти приходять вороги)
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) if (terrain[y * w + x] === T.WATER) terrain[y * w + x] = T.GRASS;
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) if (terrain[y * w + x] === T.WATER) terrain[y * w + x] = T.GRASS;
  game.map = { w, h, terrain, wood, occ, dirty: true };
}

export function inBounds(game, x, y) { return x >= 0 && y >= 0 && x < game.map.w && y < game.map.h; }
export function terrainAt(game, x, y) { return inBounds(game, x, y) ? game.map.terrain[y * game.map.w + x] : -1; }
export function buildingAt(game, x, y) {
  if (!inBounds(game, x, y)) return null;
  const id = game.map.occ[y * game.map.w + x];
  return id ? getBuilding(game, id) : null;
}

export function getBuilding(game, id) {
  if (!game._bIndex || game._bIndexN !== game.buildings.length) reindex(game);
  return game._bIndex.get(id) || null;
}
function reindex(game) {
  game._bIndex = new Map(game.buildings.map(b => [b.id, b]));
  game._bIndexN = game.buildings.length;
}

// Чи може юніт власника owner стояти/йти по клітинці
export function isPassable(game, x, y, owner) {
  if (!inBounds(game, x, y)) return false;
  const i = y * game.map.w + x;
  if (game.map.terrain[i] === T.WATER) return false;
  const id = game.map.occ[i];
  if (!id) return true;
  const b = getBuilding(game, id);
  if (!b) return true;
  const def = BUILDINGS[b.type];
  if (def.gate) return b.owner === owner;
  // поля прохідні для всіх
  if (b.type === 'wheatfarm' || b.type === 'potatofarm') return true;
  return false;
}

export function canPlace(game, type, x, y) {
  const def = BUILDINGS[type];
  if (!def) return false;
  let needOk = !def.needsTerrain;
  for (let dy = 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++) {
    const tx = x + dx, ty = y + dy;
    if (!inBounds(game, tx, ty)) return false;
    const i = ty * game.map.w + tx;
    const t = game.map.terrain[i];
    if (game.map.occ[i]) return false;
    if (t === T.WATER) return false;
    if (def.needsTerrain) {
      if (t === (TERRAIN_KEY[def.needsTerrain])) needOk = true;
    } else if (t === T.ROCK || t === T.FOREST) return false;
  }
  if (!needOk) return false;
  // не на юнітах-ворогах
  for (const u of game.units) {
    if (u.owner !== 'player' && u.x >= x && u.x < x + def.w && u.y >= y && u.y < y + def.h) return false;
  }
  return true;
}

export function canAfford(game, type) {
  const cost = BUILDINGS[type].cost || {};
  return Object.entries(cost).every(([r, n]) => (game.stock[r] || 0) >= n);
}

export function placeBuilding(game, type, x, y, owner = 'player', free = false) {
  if (!canPlace(game, type, x, y)) return null;
  if (!free && !canAfford(game, type)) return null;
  const def = BUILDINGS[type];
  if (!free) for (const [r, n] of Object.entries(def.cost || {})) game.stock[r] -= n;
  const b = { id: game.nextId++, type, x, y, w: def.w, h: def.h, hp: def.hp, maxHp: def.hp,
              owner, workers: [], timer: 0, data: {} };
  game.buildings.push(b);
  for (let dy = 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++)
    game.map.occ[(y + dy) * game.map.w + x + dx] = b.id;
  game.map.dirty = true;
  game.pathVersion = (game.pathVersion || 0) + 1;
  return b;
}

export function removeBuilding(game, b) {
  const i = game.buildings.indexOf(b);
  if (i < 0) return;
  game.buildings.splice(i, 1);
  for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) {
    const k = (b.y + dy) * game.map.w + b.x + dx;
    if (game.map.occ[k] === b.id) game.map.occ[k] = 0;
  }
  game.map.dirty = true;
  game.pathVersion = (game.pathVersion || 0) + 1;
  b.dead = true;
}

export function findNearest(game, pred, x, y) {
  let best = null, bd = Infinity;
  for (const b of game.buildings) {
    if (!pred(b)) continue;
    const d = Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

// Найближча прохідна клітинка поруч із будівлею (куди підходити)
export function adjacentTile(game, b, fromX, fromY, owner = 'player') {
  let best = null, bd = Infinity;
  for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) {
    const edge = x === b.x - 1 || x === b.x + b.w || y === b.y - 1 || y === b.y + b.h;
    if (!edge || !isPassable(game, x, y, owner)) continue;
    const d = Math.hypot(x - fromX, y - fromY);
    if (d < bd) { bd = d; best = { x, y }; }
  }
  return best;
}

// Склад, куди нести ресурс
export function storageFor(game, res, x, y) {
  const kind = STORAGE_OF[res] || 'store';
  return findNearest(game, b => b.owner === 'player' && b.type === kind, x, y);
}

// Найближча клітинка лісу з деревом
export function nearestForest(game, x, y, radius = 14) {
  const { w, h, terrain, wood } = game.map;
  let best = null, bd = Infinity;
  for (let yy = Math.max(0, y - radius); yy <= Math.min(h - 1, y + radius); yy++)
    for (let xx = Math.max(0, x - radius); xx <= Math.min(w - 1, x + radius); xx++) {
      const i = yy * w + xx;
      if (terrain[i] !== T.FOREST || wood[i] <= 0) continue;
      const d = Math.hypot(xx - x, yy - y);
      if (d < bd) { bd = d; best = { x: xx, y: yy }; }
    }
  return best;
}

// Зрубати дерево з клітинки; повертає скільки взято
export function chopWood(game, x, y, n) {
  const i = y * game.map.w + x;
  const take = Math.min(n, game.map.wood[i]);
  game.map.wood[i] -= take;
  if (game.map.wood[i] <= 0) { game.map.terrain[i] = T.GRASS; game.map.dirty = true; }
  return take;
}

export function countFertile(game, b) {
  let n = 0;
  for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++)
    if (game.map.terrain[(b.y + dy) * game.map.w + b.x + dx] === T.FERTILE) n++;
  return n / (b.w * b.h);
}
