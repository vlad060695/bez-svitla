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

// Слоти: автозбереження + 3 ручних. Мета зберігається окремо, щоб список читався швидко.
export const SLOTS = [
  { id: SAVE_KEY, name: 'Автозбереження', auto: true },
  { id: 'bez_svitla_slot_1', name: 'Слот 1' },
  { id: 'bez_svitla_slot_2', name: 'Слот 2' },
  { id: 'bez_svitla_slot_3', name: 'Слот 3' },
];
const NAME_KEY = 'bez_svitla_name';
export function playerName() { try { return localStorage.getItem(NAME_KEY) || ''; } catch (e) { return ''; } }
export function setPlayerName(n) { try { localStorage.setItem(NAME_KEY, String(n || '').slice(0, 24)); } catch (e) {} }
export function slotMeta(slot) {
  try { const r = localStorage.getItem(slot + '_meta'); return r ? JSON.parse(r) : (localStorage.getItem(slot) ? {} : null); } catch (e) { return null; }
}
export function deleteSlot(slot) { try { localStorage.removeItem(slot); localStorage.removeItem(slot + '_meta'); } catch (e) {} }
// попросити браузер не стирати дані (iOS Safari інакше може почистити за 7 днів без відвідин)
export function persistStorage() { try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {} }

// Експорт/імпорт усіх даних гри (збереження, прогрес кампанії, налаштування) — щоб перенести між пристроями
export function exportAll() {
  const out = { v: 1, app: 'bez-svitla', at: Date.now(), name: playerName(), keys: {} };
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('bez_svitla') && !k.endsWith('_sync_last')) out.keys[k] = localStorage.getItem(k); } } catch (e) {}
  return JSON.stringify(out);
}
export function importAll(text) {
  const d = JSON.parse(text);
  if (!d || d.app !== 'bez-svitla' || !d.keys) throw new Error('Це не файл збереження «Без світла»');
  let n = 0;
  for (const [k, v] of Object.entries(d.keys)) if (k.startsWith('bez_svitla') && typeof v === 'string') { localStorage.setItem(k, v); n++; }
  return n;
}

export function save(game, slot = SAVE_KEY, missionName = '') {
  const m = game.map;
  const data = {
    ...game,
    map: { w: m.w, h: m.h, terrain: Array.from(m.terrain), wood: Array.from(m.wood), occ: Array.from(m.occ), ruins: m.ruins || [] },
    _bIndex: undefined, _uIndex: undefined, log: undefined, fx: [],
  };
  try {
    localStorage.setItem(slot, JSON.stringify(data));
    const peasants = game.units.filter(u => u.owner === 'player' && u.type === 'peasant').length;
    localStorage.setItem(slot + '_meta', JSON.stringify({ at: Date.now(), mission: game.mission && game.mission.id, missionName, t: game.t, peasants, name: playerName() }));
    return true;
  } catch (e) { return false; }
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
