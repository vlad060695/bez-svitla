// Економіка: працівники, виробництво, склади, торгівля.
// Стан зберігається в самих юнітах/будівлях (u.job, b.data) і в game.econ — усе серіалізується.
import { BUILDINGS, STORAGE_OF, STORAGE_CAP, RESOURCES } from './config.js';
import * as world from './world.js';
import * as unitcore from './unitcore.js';

// ---------- ціни (гречка за одиницю) ----------
export const PRICES = {
  wood:      { buy: 4,  sell: 2 },
  stone:     { buy: 7,  sell: 3 },
  wheat:     { buy: 5,  sell: 2 },
  flour:     { buy: 6,  sell: 3 },
  bread:     { buy: 9,  sell: 4 },
  potato:    { buy: 5,  sell: 2 },
  salo:      { buy: 12, sell: 6 },
  samohon:   { buy: 14, sell: 7 },
  pitchfork: { buy: 20, sell: 10 },
  bow:       { buy: 30, sell: 15 },
  sabre:     { buy: 45, sell: 22 },
};

const GEN = { wood: 'дерева', stone: 'каменю', wheat: 'зерна', flour: 'борошна', bread: 'хліба',
  potato: 'картоплі', salo: 'сала', samohon: 'самогону', hrechka: 'гречки',
  pitchfork: 'вил', bow: 'луків', sabre: 'шабель' };
const NO_STORE = { store: 'Немає складу', granary: 'Немає комори', armory: 'Немає збройні', keep: '' };
const FULL = { store: 'Склад повний', granary: 'Комора повна', armory: 'Збройня повна' };
const FIRST_LOG = {
  wood: 'Перші дрова на складі. Цивілізація потроху повертається — на відміну від ремонту траси.',
  stone: 'Камінь на складі. Тепер є чим жбурляти в Брюссель. І будувати. Але спершу — жбурляти.',
  wheat: 'Перше зерно! Хліб буде, якщо хтось знайде млин. Тендер на пошук млина вже оголошено.',
  flour: 'Борошно є. Пекарня потирає руки, а кум — підряд.',
  bread: 'Свіжий хліб! Пахне краще за будь-який 5G і дешевше за будь-яке освоєння бюджету.',
  potato: 'Картопля вродила. Друга валюта України. Перша — гречка. Третя — сало.',
  salo: 'Сало в коморі. Нація може видихнути. І відкрити нову банку.',
  samohon: 'Самогон готовий. Шинок оживає, тиск росте. Депутатам не наливати.',
  pitchfork: 'Нові вила. Класика народного спротиву. Без декларації про доходи.',
  bow: 'Перший лук. Тятива з колишнього зарядного кабелю. Нарешті він знадобився.',
  sabre: 'Перша шабля з арматури. Козаки в захваті, прораб — у шоці: арматуру «списали».',
};

let DT = 0, budget = 0;
let bmap = new Map(), umap = new Map();
let assignT = 0;

const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- місткість ----------
export function storageUsed(game, kind) {
  let s = 0;
  for (const r in game.stock) if (STORAGE_OF[r] === kind) s += game.stock[r] || 0;
  return s;
}
export function storageCap(game, kind) {
  if (!STORAGE_CAP[kind]) return Infinity;
  let n = 0;
  for (const b of game.buildings) if (b.type === kind && b.owner === 'player') n++;
  return n * STORAGE_CAP[kind];
}
function roomFor(game, res, n) {
  const kind = STORAGE_OF[res] || 'store';
  return storageUsed(game, kind) + n <= storageCap(game, kind);
}

// ---------- init ----------
export function init(game, loaded) {
  game.econ = game.econ || { seen: {} };
  game.econ.seen = game.econ.seen || {};
  assignT = 0;
}

// ---------- звільнення працівника ----------
export function releaseWorker(game, u) {
  if (u.carry && u.carry.res && game.stock[u.carry.res] !== undefined) game.stock[u.carry.res] += u.carry.n;
  u.carry = null;
  u.job = null; u.home = null; u.hidden = false; u.path = []; u.state = 'idle';
  u.data = u.data || {}; u.data.lt = 0;
}

// ---------- ходьба з повторами ----------
function walk(game, u, j, x, y) {
  let w = j.wk;
  if (!w || w.x !== x || w.y !== y) w = j.wk = { x, y, tries: 0, age: 0, started: false };
  w.age += DT;
  if (w.age > 90) { j.wk = null; return 'fail'; }
  if (!w.started) {
    if (budget <= 0) return 'moving';
    budget--;
    if (!unitcore.moveTo(game, u, x, y)) { j.wk = null; return 'fail'; }
    w.started = true;
    if (u.path.length) return 'moving';
  }
  if (u.path.length === 0) {
    if (Math.hypot(u.x - (x + 0.5), u.y - (y + 0.5)) < 1.0) { j.wk = null; return 'arrived'; }
    w.started = false;
    if (++w.tries > 3) { j.wk = null; return 'fail'; }
  }
  return 'moving';
}

function ringTile(game, b) {
  const c = [];
  for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) {
    const edge = x === b.x - 1 || x === b.x + b.w || y === b.y - 1 || y === b.y + b.h;
    if (edge && world.isPassable(game, x, y, 'player')) c.push({ x, y });
  }
  return c.length ? c[(Math.random() * c.length) | 0] : null;
}
function fieldTile(game, b) {
  const x = b.x + ((Math.random() * b.w) | 0), y = b.y + ((Math.random() * b.h) | 0);
  return { x, y };
}
const isField = b => b.type === 'wheatfarm' || b.type === 'potatofarm';
const isFarm = b => isField(b) || b.type === 'pigfarm';

function workSpot(game, b, u) {
  if (isField(b)) return fieldTile(game, b);
  if (b.type === 'pigfarm') return ringTile(game, b);
  return world.adjacentTile(game, b, u.x, u.y);
}

// ---------- склад і здача ----------
function deposit(game, u, j) {
  const c = u.carry;
  if (!c) return true;
  const kind = STORAGE_OF[c.res] || 'store';
  if (!roomFor(game, c.res, c.n)) {
    j.msg = FULL[kind] || 'Склад повний';
    const e = game.econ;
    if (!e.fullT || game.t - e.fullT > 90) { e.fullT = game.t; game.log((FULL[kind] || 'Склад повний') + '. Збудуй ще один — дерево дешеве, на відміну від тендеру.', 'warn'); }
    return false;
  }
  game.stock[c.res] = (game.stock[c.res] || 0) + c.n;
  u.carry = null;
  const seen = game.econ.seen;
  if (!seen[c.res] && FIRST_LOG[c.res]) { seen[c.res] = 1; game.log(FIRST_LOG[c.res], 'info'); }
  return true;
}

// повертає true, коли вантаж здано
function deliver(game, u, j) {
  if (!u.carry) return true;
  const res = u.carry.res, kind = STORAGE_OF[res] || 'store';
  let s = j.sid ? bmap.get(j.sid) : null;
  if (!s || s.dead) {
    s = world.storageFor(game, res, u.x, u.y);
    j.sid = s ? s.id : 0;
    if (!s) { j.msg = NO_STORE[kind] || 'Немає складу'; j.cool = 2; return false; }
  }
  if (kind === 'keep') return deposit(game, u, j);
  const t = world.adjacentTile(game, s, u.x, u.y);
  if (!t) { j.sid = 0; j.msg = 'Немає підходу до складу'; j.cool = 3; return false; }
  const r = walk(game, u, j, t.x, t.y);
  if (r === 'arrived') {
    j.sid = 0;
    if (deposit(game, u, j)) return true;
    j.cool = 2;
    return false;
  }
  if (r === 'fail') { j.sid = 0; j.msg = 'Не можу дійти до складу'; j.cool = 3; }
  else j.msg = '';
  return false;
}

// ---------- логіка одного працівника ----------
function tickWorker(game, u, b, def) {
  const j = u.job;
  if (j.cool > 0) { j.cool -= DT; return; }
  // здача вантажу має пріоритет у будь-якій фазі
  if (j.ph === 'deliver') {
    if (!deliver(game, u, j)) return;
    j.ph = def.gather ? 'find' : 'go';
    j.spot = null;
    return;
  }
  if (def.gather) return tickGather(game, u, b, def, j);

  switch (j.ph) {
    case 'go': {
      if (!j.spot) j.spot = workSpot(game, b, u);
      if (!j.spot) { j.msg = 'Немає підходу'; j.cool = 4; return; }
      const r = walk(game, u, j, j.spot.x, j.spot.y);
      if (r === 'arrived') { j.ph = 'start'; j.spot = null; j.msg = ''; }
      else if (r === 'fail') { j.spot = null; j.msg = 'Не можу дійти'; j.cool = 3; }
      return;
    }
    case 'start': {
      const p = def.produces;
      if (!p) { j.ph = 'in'; u.hidden = true; u.path = []; j.msg = ''; return; }
      const kind = STORAGE_OF[p.res] || 'store';
      if (kind !== 'keep') {
        if (!world.storageFor(game, p.res, b.x, b.y)) { j.msg = NO_STORE[kind]; j.cool = 2; return; }
        if (!roomFor(game, p.res, p.n)) { j.msg = FULL[kind]; j.cool = 2; return; }
      }
      if (p.from) {
        for (const r in p.from) if ((game.stock[r] || 0) < p.from[r]) { j.msg = 'Бракує ' + (GEN[r] || RESOURCES[r].name.toLowerCase()); j.cool = 1.5; return; }
        for (const r in p.from) game.stock[r] -= p.from[r];
      }
      let f = 1;
      if (def.fertileBonus) f = 0.6 + 0.8 * world.countFertile(game, b);
      j.dur = p.every / f; j.el = 0; j.wt = 0; j.msg = '';
      j.ph = 'work';
      if (!isFarm(b)) { u.hidden = true; u.path = []; }
      return;
    }
    case 'work': {
      j.el += DT;
      if (isFarm(b)) {
        j.wt -= DT;
        if (j.wt <= 0 && u.path.length === 0 && budget > 0) {
          j.wt = rnd(2, 5);
          const t = isField(b) ? fieldTile(game, b) : ringTile(game, b);
          if (t) { budget--; unitcore.moveTo(game, u, t.x, t.y); }
        }
      }
      if (j.el >= j.dur) {
        const p = def.produces;
        u.hidden = false;
        u.carry = { res: p.res, n: p.n };
        j.ph = 'deliver'; j.sid = 0;
      }
      return;
    }
    case 'in': // сидить усередині (шинок)
      j.msg = def.consumes && (game.stock[def.consumes.res] || 0) < def.consumes.n ? 'Бракує ' + GEN[def.consumes.res] : '';
      return;
    default: j.ph = 'go';
  }
}

function tickGather(game, u, b, def, j) {
  const g = def.gather;
  switch (j.ph) {
    case 'find': {
      u.hidden = false;
      const f = world.nearestForest(game, b.x, b.y, 14);
      if (!f) { j.msg = 'Немає лісу поруч'; j.cool = 5; return; }
      j.fx = f.x; j.fy = f.y; j.ph = 'walk'; j.msg = '';
      return;
    }
    case 'walk': {
      const i = j.fy * game.map.w + j.fx;
      if (game.map.terrain[i] !== world.T.FOREST || game.map.wood[i] <= 0) { j.ph = 'find'; return; }
      const r = walk(game, u, j, j.fx, j.fy);
      if (r === 'arrived') { j.ph = 'chop'; j.el = 0; }
      else if (r === 'fail') { j.ph = 'find'; j.msg = 'Не можу дійти до лісу'; j.cool = 4; }
      return;
    }
    case 'chop': {
      j.el += DT;
      if (j.el >= g.work) {
        const take = world.chopWood(game, j.fx, j.fy, g.n);
        if (take <= 0) { j.ph = 'find'; return; }
        u.carry = { res: g.res, n: take };
        j.ph = 'deliver'; j.sid = 0;
      }
      return;
    }
    default: j.ph = 'find';
  }
}

// ---------- призначення працівників ----------
function reconcile(game) {
  const idle = [];
  for (const b of game.buildings) b.workers = [];
  for (const u of game.units) {
    if (u.dead || u.type !== 'peasant' || u.owner !== 'player') continue;
    const j = u.job;
    if (!j) { idle.push(u); continue; }
    if (!j.eco) continue;
    const b = bmap.get(j.b);
    if (!b || b.dead || b.owner !== 'player' || b.workers.length >= (BUILDINGS[b.type].workers || 0)) { releaseWorker(game, u); idle.push(u); continue; }
    b.workers.push(u.id);
  }
  if (!idle.length) return;
  for (const b of game.buildings) {
    const def = BUILDINGS[b.type];
    if (b.owner !== 'player' || !def || !def.workers) continue;
    while (b.workers.length < def.workers && idle.length) {
      let bi = 0, bd = Infinity;
      for (let i = 0; i < idle.length; i++) {
        const d = Math.hypot(idle[i].x - b.x, idle[i].y - b.y);
        if (d < bd) { bd = d; bi = i; }
      }
      const u = idle.splice(bi, 1)[0];
      u.job = { eco: true, b: b.id, ph: def.gather ? 'find' : 'go', msg: '', cool: 0 };
      u.home = b.id; u.state = 'work'; u.path = []; u.carry = null;
      b.workers.push(u.id);
    }
  }
}

function loiter(game, u, camp) {
  const d = u.data || (u.data = {});
  if (d.lt === undefined) d.lt = rnd(0, 4);
  d.lt -= DT;
  if (d.lt > 0 || u.path.length || budget <= 0) return;
  d.lt = rnd(4, 11);
  const cx = camp ? camp.x : game.map.w / 2, cy = camp ? camp.y : game.map.h / 2;
  for (let k = 0; k < 4; k++) {
    const tx = Math.floor(cx + rnd(-3, 3.99)), ty = Math.floor(cy + rnd(-3, 3.99));
    if (world.isPassable(game, tx, ty, 'player')) { budget--; unitcore.moveTo(game, u, tx, ty); return; }
  }
}

// ---------- головний цикл ----------
export function update(game, dt) {
  if (!game.econ) init(game, true);
  DT = dt; budget = 10;
  bmap = new Map();
  for (const b of game.buildings) bmap.set(b.id, b);
  umap = new Map();
  for (const u of game.units) umap.set(u.id, u);

  assignT -= dt;
  if (assignT <= 0) { assignT = 1; reconcile(game); }

  let camp = null;
  for (const b of game.buildings) if (b.type === 'campfire' && b.owner === 'player') { camp = b; break; }

  for (const u of game.units) {
    if (u.dead || u.type !== 'peasant' || u.owner !== 'player') continue;
    const j = u.job;
    if (j && j.eco) {
      const b = bmap.get(j.b);
      if (!b || b.dead || b.owner !== 'player') { releaseWorker(game, u); continue; }
      tickWorker(game, u, b, BUILDINGS[b.type]);
    } else if (!j) {
      if (u.hidden) u.hidden = false;
      loiter(game, u, camp);
    }
  }

  // споживачі (шинок)
  for (const b of game.buildings) {
    const def = BUILDINGS[b.type];
    if (!def || !def.consumes || b.owner !== 'player') continue;
    let inside = false;
    for (const id of b.workers) { const u = umap.get(id); if (u && u.job && u.job.ph === 'in') inside = true; }
    if (!inside) continue;
    b.data.ct = (b.data.ct || 0) + dt;
    if (b.data.ct >= def.consumes.every) {
      b.data.ct = 0;
      if ((game.stock[def.consumes.res] || 0) >= def.consumes.n) {
        game.stock[def.consumes.res] -= def.consumes.n;
        b.data.sup = game.t;
        if (!game.econ.seen.tavern) { game.econ.seen.tavern = 1; game.log('Шинок відкрито. Перший тост — за повернення світла. Другий — за те, щоб воно не повернулось до депутатів.', 'info'); }
      }
    }
  }
}

// Чи шинок зараз «забезпечений» (для population.js)
export function tavernSupplied(game, b) {
  const def = BUILDINGS[b.type];
  return !!(def && def.consumes && b.data && b.data.sup !== undefined && game.t - b.data.sup < def.consumes.every * 2 + 1);
}

// ---------- торгівля ----------
export function trade(game, res, qty, mode) {
  const p = PRICES[res];
  qty = Math.floor(qty);
  if (!p || !(qty > 0)) return false;
  if (mode === 'buy') {
    const cost = p.buy * qty;
    if ((game.stock.hrechka || 0) < cost) return false;
    if (!roomFor(game, res, qty)) return false;
    game.stock.hrechka -= cost;
    game.stock[res] = (game.stock[res] || 0) + qty;
    return true;
  }
  if (mode === 'sell') {
    if ((game.stock[res] || 0) < qty) return false;
    game.stock[res] -= qty;
    game.stock.hrechka = (game.stock.hrechka || 0) + p.sell * qty;
    return true;
  }
  return false;
}

// ---------- знесення ----------
export function demolish(game, b) {
  if (!b || b.dead || b.owner !== 'player' || b.type === 'keep' || b.type === 'campfire') return false;
  const def = BUILDINGS[b.type];
  if (!def) return false;
  for (const u of game.units) {
    if (u.job && u.job.eco && u.job.b === b.id) releaseWorker(game, u);
  }
  for (const [r, n] of Object.entries(def.cost || {})) game.stock[r] = (game.stock[r] || 0) + Math.floor(n / 2);
  b.workers = [];
  world.removeBuilding(game, b);
  return true;
}

// ---------- статус для UI ----------
export function buildingStatus(game, b) {
  const def = BUILDINGS[b.type];
  if (!def || b.owner !== 'player') return '';
  if (STORAGE_CAP[b.type]) {
    const cap = storageCap(game, b.type), used = storageUsed(game, b.type);
    return used >= cap ? FULL[b.type] : 'Заповнено ' + used + '/' + cap;
  }
  if (def.housing) return 'Місць: ' + def.housing;
  if (!def.workers) return '';
  const msgs = [];
  let n = 0;
  for (const u of game.units) {
    if (u.dead || !u.job || !u.job.eco || u.job.b !== b.id) continue;
    n++;
    msgs.push(u.job.msg || '');
  }
  if (!n) return 'Немає працівника';
  if (msgs.includes('')) return 'Працює';
  return msgs[0];
}
