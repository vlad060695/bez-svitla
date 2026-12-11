// Стан гри, збереження/завантаження.
import { START_STOCK } from './config.js';
import { generate, placeBuilding } from './world.js';
import { spawnUnit } from './unitcore.js';

export function newGame(opts = {}) {
  const game = {
    t: 0, speed: 1, paused: false,
    map: null, buildings: [], units: [], fx: [], nextId: 1,
    stock: { ...START_STOCK, ...(opts.stock || {}) },
    pop: { popularity: 60, tax: 0, ration: 2, peasants: 0, housing: 0, idle: 0 },
    mission: { id: opts.missionId || null },
    ai: {}, msgs: [], selection: [],
    ui: { mode: 'none', buildType: null },
    over: null, pathVersion: 0,
    log(text, kind = 'info') {
      this.msgs.push({ text, t: this.t, kind });
      if (this.msgs.length > 40) this.msgs.shift();
    },
  };
  generate(game, { seed: opts.seed || 777, ...(opts.map || {}) });
  const cx = Math.floor(game.map.w / 2), cy = Math.floor(game.map.h / 2);
  const keep = placeBuilding(game, 'keep', cx - 1, cy - 1, 'player', true);
  placeBuilding(game, 'campfire', cx + 3, cy + 2, 'player', true);
  placeBuilding(game, 'store', cx - 5, cy - 1, 'player', true);
  placeBuilding(game, 'granary', cx + 3, cy - 2, 'player', true);
  game.keepId = keep.id;
  // якщо селян на старті більше, ніж місць у Ставці (12), — даємо безкоштовні хати
  const startP = opts.peasants ?? 8;
  for (let n = Math.ceil(Math.max(0, startP - 12) / 8), r = 4; n > 0 && r < 12; r++) {
    for (let a = 0; a < 16 && n > 0; a++) {
      const hx = Math.round(cx + Math.cos(a / 16 * 6.283) * r) - 1, hy = Math.round(cy + Math.sin(a / 16 * 6.283) * r) - 1;
      if (placeBuilding(game, 'hata', hx, hy, 'player', true)) n--;
    }
  }
  const startPeasants = opts.peasants ?? 8;
  for (let i = 0; i < startPeasants; i++) {
    const u = spawnUnit(game, 'peasant', cx + 3 + (i % 3) - 1, cy + 3 + ((i / 3) | 0), 'player');
    u.state = 'idle';
  }
  return game;
}

const SAVE_KEY = 'bez_svitla_save_v1';

export function save(game, slot = SAVE_KEY) {
  const m = game.map;
  const data = {
    ...game,
    map: { w: m.w, h: m.h, terrain: Array.from(m.terrain), wood: Array.from(m.wood), occ: Array.from(m.occ), ruins: m.ruins || [] },
    _bIndex: undefined, _uIndex: undefined, log: undefined, fx: [],
  };
  try { localStorage.setItem(slot, JSON.stringify(data)); return true; } catch (e) { return false; }
}

export function hasSave(slot = SAVE_KEY) {
  try { return !!localStorage.getItem(slot); } catch (e) { return false; }
}

export function load(slot = SAVE_KEY) {
  let raw;
  try { raw = localStorage.getItem(slot); } catch (e) { return null; }
  if (!raw) return null;
  const d = JSON.parse(raw);
  const game = newGame({ peasants: 0 });
  Object.assign(game, d, {
    map: { w: d.map.w, h: d.map.h, terrain: Uint8Array.from(d.map.terrain),
           wood: Uint16Array.from(d.map.wood), occ: Int32Array.from(d.map.occ), ruins: d.map.ruins || [], dirty: true },
    log: game.log, fx: [], _bIndex: null, _uIndex: null,
  });
  return game;
}
