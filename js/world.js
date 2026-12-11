// Карта, генерація місцевості, розміщення будівель.
import { BUILDINGS, STORAGE_OF } from './config.js';

export const T = { GRASS: 0, FOREST: 1, ROCK: 2, WATER: 3, WASTE: 4, FERTILE: 5, RUIN: 6, PAVED: 7 };

// Руїни міста: kind → розмір. Тайли під руїною мають T.RUIN (непрохідні, не будуються).
export const RUIN_KINDS = {
  panelka: { w: 4, h: 2, name: 'Зруйнована хрущовка' },
  panelka_v: { w: 2, h: 4, name: 'Зруйнована хрущовка' },
  zhk: { w: 3, h: 3, name: 'Недобудований ЖК «Щасливе майбутнє»' },
  kiosk: { w: 1, h: 1, name: 'МАФ «Пиво-Води-Шаурма»' },
  car: { w: 1, h: 1, name: 'Іржаві «Жигулі»' },
  pole: { w: 1, h: 1, name: 'Стовп без дротів' },
  monument: { w: 1, h: 1, name: 'Пам’ятник' },
  billboard: { w: 2, h: 1, name: 'Білборд «Ми вже працюємо!»' },
  // Впізнавані пам'ятки (руїни). Ставляться через opts.landmarks у місії.
  rodina: { w: 3, h: 3, name: 'Батьківщина-Мати (з щитом, без меча)', landmark: true },
  tvtower: { w: 2, h: 2, name: 'Телевежа без телебачення', landmark: true },
  derzhprom: { w: 6, h: 4, name: 'Держпром', landmark: true },
  opera: { w: 5, h: 4, name: 'Оперний театр', landmark: true },
  potemkin: { w: 3, h: 6, name: 'Потьомкінські сходи', landmark: true },
  korolev: { w: 3, h: 3, name: 'Музей космонавтики ім. Корольова', landmark: true },
  stadium: { w: 6, h: 5, name: 'Стадіон (без матчів з 2030-го)', landmark: true },
};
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

  // --- річка (напр. Тетерів у Житомирі) з бродами ---
  if (opts.river) {
    const horiz = opts.river === 'h';
    let pos = horiz ? Math.floor(h * 0.18) : Math.floor(w * 0.8);
    const len = horiz ? w : h;
    for (let k = 0; k < len; k++) {
      pos += Math.round((rand() - 0.5) * 1.6);
      pos = Math.max(3, Math.min((horiz ? h : w) - 4, pos));
      const ford = k % 17 === 8 || k % 17 === 9;
      for (let o = 0; o < 3; o++) {
        const x = horiz ? k : pos + o, y = horiz ? pos + o : k;
        if (Math.hypot(x - cx, y - cy) < 9) continue;
        const i = y * w + x;
        terrain[i] = ford ? T.GRASS : T.WATER; wood[i] = 0;
      }
    }
  }
  // --- площа з бруківкою навколо хутора ---
  const ruins = [];
  if (opts.plaza) {
    const r = opts.plaza.r || 5;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      if (Math.hypot(x - cx, y - cy) <= r + (rand() * 0.8)) { terrain[y * w + x] = T.PAVED; wood[y * w + x] = 0; }
  }
  // --- руїни радянських панельок, ЖК, кіоски ---
  const ruinD = opts.ruins ?? 0.4;
  const placeRuin = (kind, x, y) => {
    const k = RUIN_KINDS[kind];
    for (let dy = 0; dy < k.h; dy++) for (let dx = 0; dx < k.w; dx++) {
      const tx = x + dx, ty = y + dy;
      if (tx < 1 || ty < 1 || tx >= w - 1 || ty >= h - 1) return false;
      const t = terrain[ty * w + tx];
      if (t === T.WATER || t === T.RUIN) return false;
      if (Math.hypot(tx - cx, ty - cy) < 7) return false;
    }
    for (let dy = 0; dy < k.h; dy++) for (let dx = 0; dx < k.w; dx++) {
      const i = (y + dy) * w + x + dx; terrain[i] = T.RUIN; wood[i] = 0;
    }
    ruins.push({ kind, x, y, w: k.w, h: k.h, seed: (rand() * 1e6) | 0 });
    return true;
  };
  // мікрорайони: кілька кварталів панельок у пустці
  const blocks = Math.round(ruinD * 7);
  for (let b = 0; b < blocks; b++) {
    let bx = 0, by = 0, tries = 0;
    do { bx = 4 + ((rand() * (w - 12)) | 0); by = 4 + ((rand() * (h - 12)) | 0); tries++; }
    while (tries < 40 && (Math.hypot(bx - cx, by - cy) < 14 || nX[by * w + bx] < 0.45));
    const n = 2 + ((rand() * 4) | 0);
    for (let k = 0; k < n; k++) {
      const r = rand();
      const kind = r < 0.4 ? 'panelka' : r < 0.7 ? 'panelka_v' : r < 0.85 ? 'zhk' : 'billboard';
      placeRuin(kind, bx + ((rand() * 10) | 0) - 3, by + ((rand() * 8) | 0) - 2);
    }
    for (let k = 0; k < 3; k++) placeRuin(rand() < 0.5 ? 'car' : 'kiosk', bx + ((rand() * 12) | 0) - 4, by + ((rand() * 10) | 0) - 3);
  }
  // поодинокі стовпи, кіоски, машини
  for (let k = 0; k < Math.round(ruinD * 40); k++) {
    const r = rand(), kind = r < 0.45 ? 'pole' : r < 0.75 ? 'car' : 'kiosk';
    placeRuin(kind, 2 + ((rand() * (w - 4)) | 0), 2 + ((rand() * (h - 4)) | 0));
  }
  // впізнавані пам'ятки на відстані 9–18 клітинок від хутора
  for (const kind of (opts.landmarks || [])) {
    const k = RUIN_KINDS[kind];
    if (!k) continue;
    for (let tries = 0; tries < 200; tries++) {
      const a = rand() * Math.PI * 2, r = 9 + rand() * 9;
      const x = Math.round(cx + Math.cos(a) * r - k.w / 2), y = Math.round(cy + Math.sin(a) * r - k.h / 2);
      // не ставимо на воду і поверх інших руїн; ліс/скелі розчищаємо
      let ok = x > 1 && y > 1 && x + k.w < w - 1 && y + k.h < h - 1;
      for (let dy = -1; ok && dy <= k.h; dy++) for (let dx = -1; ok && dx <= k.w; dx++) {
        const t = terrain[(y + dy) * w + x + dx];
        if (t === T.WATER || t === T.RUIN) ok = false;
      }
      if (!ok) continue;
      if (placeRuin(kind, x, y)) break;
    }
  }
  if (opts.plaza && opts.plaza.monument !== false) {
    const mx = cx, my = cy - (opts.plaza.r || 5) + 1, i = my * w + mx;
    terrain[i] = T.RUIN;
    ruins.push({ kind: 'monument', x: mx, y: my, w: 1, h: 1, seed: 1, name: opts.plaza.monument || null });
  }
  game.map = { w, h, terrain, wood, occ, ruins, dirty: true };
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
  const tt = game.map.terrain[i];
  if (tt === T.WATER || tt === T.RUIN) return false;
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
    if (t === T.WATER || t === T.RUIN) return false;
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

// Зв'язні області прохідних клітинок (для власника), кеш до зміни карти.
export function components(game, owner = 'player') {
  const key = owner + ':' + (game.pathVersion || 0) + ':' + (game.map.dirty ? 'd' : '');
  game._comp = game._comp || {};
  const c = game._comp[owner];
  if (c && c.key === key) return c.lab;
  const { w, h } = game.map;
  const lab = new Int32Array(w * h);
  let n = 0;
  const stack = [];
  for (let i = 0; i < w * h; i++) {
    if (lab[i] || !isPassable(game, i % w, (i / w) | 0, owner)) continue;
    n++; lab[i] = n; stack.push(i);
    while (stack.length) {
      const k = stack.pop(), x = k % w, y = (k / w) | 0;
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (lab[j] || !isPassable(game, nx, ny, owner)) continue;
        lab[j] = n; stack.push(j);
      }
    }
  }
  const size = new Int32Array(n + 1);
  for (let i = 0; i < w * h; i++) size[lab[i]]++;
  size[0] = 0;
  game._comp[owner] = { key, lab, size };
  return lab;
}

// Мітка області для точки (якщо точка в будівлі — найчастіша мітка сусідів)
export function compAt(game, x, y, owner = 'player') {
  const lab = components(game, owner), w = game.map.w;
  x = Math.floor(x); y = Math.floor(y);
  if (inBounds(game, x, y) && lab[y * w + x]) return lab[y * w + x];
  const size = game._comp[owner].size;
  for (let r = 1; r <= 6; r++) {
    let best = 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(game, nx, ny)) continue;
      const l = lab[ny * w + nx];
      if (l && size[l] > size[best]) best = l;
    }
    if (best) return best;
  }
  return 0;
}

// Найближча прохідна клітинка поруч із будівлею (куди підходити), досяжна з (fromX, fromY)
export function adjacentTile(game, b, fromX, fromY, owner = 'player') {
  const lab = components(game, owner), w = game.map.w;
  const want = compAt(game, fromX, fromY, owner);
  let best = null, bd = Infinity, any = null, ad = Infinity;
  for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) {
    const edge = x === b.x - 1 || x === b.x + b.w || y === b.y - 1 || y === b.y + b.h;
    if (!edge || !isPassable(game, x, y, owner)) continue;
    const d = Math.hypot(x - fromX, y - fromY);
    if (d < ad) { ad = d; any = { x, y }; }
    if (want && lab[y * w + x] !== want) continue;
    if (d < bd) { bd = d; best = { x, y }; }
  }
  return best || (want ? null : any);
}

// Склад, куди нести ресурс
export function storageFor(game, res, x, y) {
  const kind = STORAGE_OF[res] || 'store';
  return findNearest(game, b => b.owner === 'player' && b.type === kind, x, y);
}

// Найближча клітинка лісу з деревом
export function nearestForest(game, x, y, radius = 14) {
  const { w, h, terrain, wood } = game.map;
  const lab = components(game, 'player'), want = compAt(game, x, y, 'player');
  let best = null, bd = Infinity;
  for (let yy = Math.max(0, y - radius); yy <= Math.min(h - 1, y + radius); yy++)
    for (let xx = Math.max(0, x - radius); xx <= Math.min(w - 1, x + radius); xx++) {
      const i = yy * w + xx;
      if (terrain[i] !== T.FOREST || wood[i] <= 0) continue;
      if (want && lab[i] !== want) continue;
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
  if (game.map.wood[i] <= 0) { game.map.terrain[i] = T.GRASS; game.map.dirty = true; game.pathVersion = (game.pathVersion || 0) + 1; }
  return take;
}

export function countFertile(game, b) {
  let n = 0;
  for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++)
    if (game.map.terrain[(b.y + dy) * game.map.w + b.x + dx] === T.FERTILE) n++;
  return n / (b.w * b.h);
}
