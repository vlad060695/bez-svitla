// Бій: військо гравця, найм, накази, вежі, поведінка ворожих юнітів, шкода.
import { UNITS, BUILDINGS, RESOURCES, DIFFS, getDifficulty } from './config.js';
import * as unitcore from './unitcore.js';
import { getBuilding, removeBuilding, adjacentTile, isPassable, findNearest } from './world.js';

const MELEE_TOL = 0.45;   // допуск для ближнього бою (діагональ сусідньої клітинки)
const MAX_FX = 400;

export function isMilitary(u) { return u.type !== 'peasant'; }
const isSoldier = u => u.owner === 'player' && u.type !== 'peasant';

function fx(game, o) {
  if (!game.fx) game.fx = [];
  if (game.fx.length > MAX_FX && o.kind === 'hit') return;
  o.t = 0;
  game.fx.push(o);
}

export function init(game, loaded) {
  if (!game.fx) game.fx = [];
  game._combatLog = {};
}

// ---------------------------------------------------------------- шкода
function logThrottled(game, key, text, kind, every) {
  const L = game._combatLog || (game._combatLog = {});
  if (L[key] !== undefined && game.t - L[key] < every) return;
  L[key] = game.t;
  game.log(text, kind);
}

function diffMul(target) {
  const d = DIFFS[getDifficulty()] || DIFFS.normal;
  return target.owner === 'player' ? d.toPlayer : d.toEnemy;
}

export function damageUnit(game, u, dmg, attacker) {
  if (!u || u.dead) return;
  u.hp -= dmg * diffMul(u);
  u.data.hitT = game.t;
  if (u.hp <= 0) { killUnit(game, u, attacker); return; }
  // відповісти тому, хто б'є
  if (attacker && !attacker.dead && attacker.owner !== u.owner && UNITS[attacker.type] &&
      isMilitary(u) && !u.data.tid && !u.data.tb && !u.data.order && !u.data.raid) {
    u.data.tid = attacker.id;
  }
}

function killUnit(game, u, attacker) {
  u.hp = 0;
  fx(game, { kind: 'death', x: u.x, y: u.y, dur: 1, _ty: u.type, _dir: u.dir || 1 });
  const dd = u.data;
  if (u.owner === 'enemy') {
    if (dd.wave && game.ai && game.ai.active) {
      const w = game.ai.active.find(a => a.id === dd.wave);
      if (w) w.dead++;
    }
    if (dd.loot) { // повернути награбоване
      const parts = [];
      for (const [r, n] of Object.entries(dd.loot)) {
        game.stock[r] = (game.stock[r] || 0) + n;
        parts.push('+' + n + ' ' + (RESOURCES[r] ? RESOURCES[r].icon : r));
      }
      fx(game, { kind: 'text', x: u.x, y: u.y - 0.5, text: parts.join(' '), color: '#4caf50', dur: 1.8 });
      game.log('Награбоване повернулось. Мародер був невдахою — і ще й без декларації.', 'good');
    }
    if (Math.random() < 0.22) {
      const n = 1 + ((Math.random() * 3) | 0);
      game.stock.hrechka = (game.stock.hrechka || 0) + n;
      fx(game, { kind: 'text', x: u.x, y: u.y - 0.4, text: '+' + n + ' 🪙', color: '#f2c230', dur: 1.5 });
    }
  } else if (isMilitary(u)) {
    game.log(UNITS[u.type].name + ' загинув. Слава… і ще трохи слави. Орден, на жаль, видати нема з чого.', 'bad');
  } else {
    logThrottled(game, 'peasantDeath', 'Селянина вбито! Їхня спілка вимагає компенсації — гречкою.', 'bad', 6);
  }
  unitcore.removeUnit(game, u);
}

export function damageBuilding(game, b, dmg, attacker) {
  if (!b || b.dead) return;
  b.hp -= dmg * diffMul(b);
  b.data.hitT = game.t;
  if (b.hp > 0) return;
  b.hp = 0;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  fx(game, { kind: 'death', x: cx, y: cy, dur: 1 });
  const def = BUILDINGS[b.type];
  if (def && def.wall) logThrottled(game, 'wall', 'Ворог пробиває оборону! «Ми вже працюємо!» — відповіла оборона.', 'bad', 12);
  else if (b.type === 'keep' && b.owner === 'enemy') game.log('«' + (b.data.name || 'Ворожа ставка') + '» зруйновано! ' + (b.data.fallMsg || 'Прапор упав, архів горить, ніхто не винен.'), 'good');
  else if (b.type === 'keep') game.log('Ставку зруйновано! Світла в кінці тунелю, на жаль, теж не стало.', 'bad');
  else if (b.owner === 'enemy' && b.type === 'tower') logThrottled(game, 'etower', 'Ворожу вежу зруйновано. Вона була «на ремонті» — тепер назавжди.', 'good', 8);
  else if (b.owner === 'player') game.log('Зруйновано: ' + (def ? def.name : b.type) + '.', 'bad');
  removeBuilding(game, b);
}

// ---------------------------------------------------------------- удари
function dmgRoll(d) { return d * (0.85 + Math.random() * 0.3); }

function faceTo(u, x) { if (x !== u.x) u.dir = x > u.x ? 1 : -1; }

function projKind(u) {
  if (u.type === 'eu_clerk') return 'bolt';
  if (u.type === 'raider_archer') return 'stone';
  return 'arrow';
}

function strikeUnit(game, a, t) {
  const d = UNITS[a.type];
  a.cd = d.cd;
  a.data.atkT = game.t;
  faceTo(a, t.x);
  if (d.ranged) {
    const dist = Math.hypot(t.x - a.x, t.y - a.y);
    fx(game, { kind: projKind(a), x: a.x, y: a.y, tx: t.x, ty: t.y, dur: 0.22 + dist * 0.035 });
  } else {
    fx(game, { kind: 'hit', x: t.x, y: t.y, dur: 0.3 });
  }
  damageUnit(game, t, dmgRoll(d.dmg), a);
}

function strikeBuilding(game, a, b) {
  const d = UNITS[a.type];
  a.cd = d.cd;
  a.data.atkT = game.t;
  const cx = Math.max(b.x, Math.min(a.x, b.x + b.w)), cy = Math.max(b.y, Math.min(a.y, b.y + b.h));
  faceTo(a, cx);
  if (d.ranged) fx(game, { kind: projKind(a), x: a.x, y: a.y, tx: cx, ty: cy, dur: 0.3 });
  else fx(game, { kind: 'hit', x: cx, y: cy, dur: 0.3 });
  damageBuilding(game, b, dmgRoll(d.dmg), a);
}

// ---------------------------------------------------------------- найм
const WEAPON_MSG = { pitchfork: 'Бракує вил', bow: 'Бракує луків', sabre: 'Бракує шабель', hrechka: 'Бракує гречки' };

export function hire(game, type) {
  const def = UNITS[type];
  if (!def || !def.hire) return 'Невідомий загін';
  const barracks = game.buildings.filter(b => b.type === 'barracks' && b.owner === 'player' && !b.dead);
  if (!barracks.length) return 'Потрібна Січ';
  const idle = game.units.filter(u => u.owner === 'player' && u.type === 'peasant' && u.job === null && !u.dead);
  if (!idle.length) return 'Немає вільних селян';
  for (const [r, n] of Object.entries(def.hire)) {
    if ((game.stock[r] || 0) < n) return WEAPON_MSG[r] || ('Бракує: ' + r);
  }
  const bk = barracks[0];
  const bcx = bk.x + bk.w / 2, bcy = bk.y + bk.h / 2;
  let p = null, bd = Infinity;
  for (const c of idle) { const d = Math.hypot(c.x - bcx, c.y - bcy); if (d < bd) { bd = d; p = c; } }
  // вільна клітинка біля Січі (пробуємо кілька, щоб юніти не стояли стосом)
  let tile = adjacentTile(game, bk, p.x, p.y, 'player');
  if (!tile) return 'Немає місця біля Січі';
  const taken = new Set(game.units.map(u => Math.floor(u.x) + ',' + Math.floor(u.y)));
  if (taken.has(tile.x + ',' + tile.y)) {
    outer: for (let y = bk.y - 1; y <= bk.y + bk.h; y++) for (let x = bk.x - 1; x <= bk.x + bk.w; x++) {
      const edge = x === bk.x - 1 || x === bk.x + bk.w || y === bk.y - 1 || y === bk.y + bk.h;
      if (edge && isPassable(game, x, y, 'player') && !taken.has(x + ',' + y)) { tile = { x, y }; break outer; }
    }
  }
  for (const [r, n] of Object.entries(def.hire)) game.stock[r] -= n;
  unitcore.removeUnit(game, p);
  const s = unitcore.spawnUnit(game, type, tile.x, tile.y, 'player');
  s.data.hold = { x: s.x, y: s.y };
  fx(game, { kind: 'text', x: s.x, y: s.y - 0.5, text: def.name + '!', color: '#f2c230', dur: 1.5 });
  return true;
}

// ---------------------------------------------------------------- накази
function soldiersOf(game, ids) {
  const out = [];
  for (const id of ids || []) {
    const u = unitcore.getUnit(game, id);
    if (u && !u.dead && isSoldier(u)) out.push(u);
  }
  return out;
}

export function commandMove(game, ids, tx, ty) {
  const us = soldiersOf(game, ids);
  if (!us.length) return 0;
  tx = Math.floor(tx); ty = Math.floor(ty);
  // клітинки навколо цілі, від центру назовні
  const cand = [];
  const R = Math.ceil(Math.sqrt(us.length)) + 2;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    if (isPassable(game, tx + dx, ty + dy, 'player')) cand.push({ x: tx + dx, y: ty + dy, d: dx * dx + dy * dy });
  }
  cand.sort((a, b) => a.d - b.d);
  // розставити: найближчі юніти — на найближчі клітинки (грубо, за відстанню до центру)
  us.sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty));
  let i = 0;
  for (const u of us) {
    const c = cand[i++] || { x: tx, y: ty };
    const dd = u.data;
    dd.hold = { x: c.x + 0.5, y: c.y + 0.5 };
    dd.order = { k: 'move' };
    dd.tid = 0; dd.tb = 0; dd.mvN = 0; dd.mvT = 0;
    unitcore.moveTo(game, u, c.x, c.y, { partial: true });
  }
  return us.length;
}

export function commandAttack(game, ids, target) {
  const us = soldiersOf(game, ids);
  if (!us.length || !target) return 0;
  const o = target.unit ? { k: 'attack', u: target.unit.id } : target.building ? { k: 'attack', b: target.building.id } : null;
  if (!o) return 0;
  for (const u of us) {
    u.data.order = { ...o };
    u.data.tid = 0; u.data.tb = 0; u.data.rp = 0;
  }
  return us.length;
}

// ---------------------------------------------------------------- допоміжне: переслідування й атака
function chase(game, u, tx, ty, dt, enemy, repath) {
  const dd = u.data;
  dd.rp -= dt;
  if (dd.rp <= 0) {
    dd.rp = repath + Math.random() * 0.2;
    unitcore.moveTo(game, u, tx, ty, enemy ? { near: true, partial: true, through: true } : { near: true, partial: true });
  }
}

function engageUnit(game, u, t, dt) {
  const d = UNITS[u.type];
  const reach = d.range + (d.ranged ? 0 : MELEE_TOL);
  const dist = Math.hypot(t.x - u.x, t.y - u.y);
  if (dist <= reach) {
    u.path = [];
    faceTo(u, t.x);
    if (u.cd <= 0) strikeUnit(game, u, t);
    return;
  }
  chase(game, u, t.x, t.y, dt, u.owner === 'enemy', 0.7);
}

function engageBuilding(game, u, b, dt) {
  const d = UNITS[u.type];
  const reach = d.range + (d.ranged ? 0 : MELEE_TOL);
  if (unitcore.distToBuilding(u, b) <= reach) {
    u.path = [];
    if (u.cd <= 0) strikeBuilding(game, u, b);
    return;
  }
  const dd = u.data;
  if (u.owner === 'enemy') {
    chase(game, u, b.x + b.w / 2, b.y + b.h / 2, dt, true, 0.9);
    // chase використовує near, для будівель потрібен прямий шлях крізь стіни
  } else {
    dd.rp -= dt;
    if (dd.rp <= 0) {
      dd.rp = 0.9;
      const a = adjacentTile(game, b, u.x, u.y, u.owner);
      if (a) unitcore.moveTo(game, u, a.x, a.y, { partial: true });
      else unitcore.moveTo(game, u, Math.floor(b.x + b.w / 2), Math.floor(b.y + b.h / 2), { through: true, partial: true });
    }
  }
}

function hitBlocker(game, u) {
  const b = getBuilding(game, u.blockedBy);
  if (!b || b.dead || b.owner === u.owner) { u.blockedBy = 0; return false; }
  const d = UNITS[u.type];
  if (unitcore.distToBuilding(u, b) > d.range + 0.8) return false;
  if (u.cd <= 0) strikeBuilding(game, u, b);
  return true;
}

// ---------------------------------------------------------------- вороги
function pickEnemyGoal(game, u) {
  const def = UNITS[u.type];
  let gb = null;
  if (def.loves === 'toilets') {
    gb = findNearest(game, b => b.owner === 'player' && !b.dead && (b.type === 'store' || b.type === 'granary'), u.x, u.y);
  }
  if (!gb) gb = getBuilding(game, game.keepId);
  return gb;
}

const isTargetBuilding = b => b.owner === 'player' && !BUILDINGS[b.type].wall && b.type !== 'wheatfarm' && b.type !== 'potatofarm';

function tickEnemy(game, u, dt, ctx) {
  const d = UNITS[u.type], dd = u.data;
  if (dd.sc === undefined) { dd.sc = Math.random() * 0.3; dd.rp = 0; dd.np = 0; }
  if (dd.raid) { // ним керує ai.js; лише б'є перешкоди
    if (u.blockedBy && u.blockedBy !== dd.raidB) hitBlocker(game, u);
    return;
  }
  if (dd.guard) { tickGuard(game, u, dt, ctx); return; }
  const aggro = d.ranged ? d.range + 1 : 5;
  // ціль-юніт
  let t = dd.tid ? ctx.byId.get(dd.tid) : null;
  if (t && (t.dead || t.owner !== 'player')) { t = null; dd.tid = 0; }
  if (t && Math.hypot(t.x - u.x, t.y - u.y) > aggro * 1.8) { t = null; dd.tid = 0; }
  dd.sc -= dt;
  let tb = dd.tb ? getBuilding(game, dd.tb) : null;
  if (tb && (tb.dead || tb.owner !== 'player')) { tb = null; dd.tb = 0; }
  if (!t && dd.sc <= 0) {
    dd.sc = 0.25 + Math.random() * 0.15;
    let best = null, bs = Infinity;
    const f = ctx.friends;
    for (let i = 0; i < f.length; i++) {
      const c = f[i];
      const dx = c.x - u.x, dy = c.y - u.y;
      if (dx > aggro || dx < -aggro || dy > aggro || dy < -aggro) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > aggro) continue;
      const s = dist + (c.type === 'peasant' ? 3 : 0);
      if (s < bs) { bs = s; best = c; }
    }
    if (best) { t = best; dd.tid = best.id; dd.tb = 0; tb = null; }
    else if (!tb) {
      // будівлі поруч (не стіни)
      const reach = d.ranged ? d.range : 2.5;
      let bb = null, bbs = Infinity;
      for (const b of ctx.pbuild) {
        const dist = unitcore.distToBuilding(u, b);
        if (dist > reach) continue;
        const s = dist - (b.type === 'tower' ? 3 : 0);
        if (s < bbs) { bbs = s; bb = b; }
      }
      if (bb) { tb = bb; dd.tb = bb.id; }
    }
  }
  if (t) { engageUnit(game, u, t, dt); return; }
  if (u.blockedBy && hitBlocker(game, u)) return;
  if (tb) { engageBuilding(game, u, tb, dt); return; }
  // рух до цілі
  dd.np -= dt;
  if (dd.np <= 0) {
    const gb = pickEnemyGoal(game, u);
    if (!gb) return;
    const ok = unitcore.moveTo(game, u, Math.floor(gb.x + gb.w / 2), Math.floor(gb.y + gb.h / 2), { through: true, partial: true });
    dd.np = (ok && u.path.length) ? 5 + Math.random() * 2 : 1 + Math.random() * 0.5;
  }
}

// Гарнізон ворожої бази: стоїть біля поста u.data.guard = {x,y,r}, б'є тих, хто підійшов на r, і повертається.
function tickGuard(game, u, dt, ctx) {
  const d = UNITS[u.type], dd = u.data, g = dd.guard;
  const px = g.x, py = g.y, r = g.r || 8;
  let t = dd.tid ? ctx.byId.get(dd.tid) : null;
  if (t && (t.dead || t.owner !== 'player' || Math.hypot(t.x - px, t.y - py) > r * 1.6)) { t = null; dd.tid = 0; }
  dd.sc -= dt;
  if (!t && dd.sc <= 0) {
    dd.sc = 0.3 + Math.random() * 0.2;
    let bs = Infinity;
    for (const c of ctx.friends) {
      const dp = Math.hypot(c.x - px, c.y - py);
      if (dp > r) continue;
      const s = Math.hypot(c.x - u.x, c.y - u.y) + (c.type === 'peasant' ? 3 : 0);
      if (s < bs) { bs = s; t = c; }
    }
    if (t) dd.tid = t.id;
  }
  if (t) { engageUnit(game, u, t, dt); return; }
  if (u.blockedBy && hitBlocker(game, u)) return;
  // повернутись на пост
  if (!u.path.length && Math.hypot(px - u.x, py - u.y) > 1.5) {
    dd.np -= dt;
    if (dd.np <= 0) {
      dd.np = 1.2 + Math.random() * 0.5;
      unitcore.moveTo(game, u, Math.floor(px + (Math.random() - 0.5) * 2), Math.floor(py + (Math.random() - 0.5) * 2), { through: true, partial: true });
    }
  }
}

// ---------------------------------------------------------------- військо гравця
function tickSoldier(game, u, dt, ctx) {
  const d = UNITS[u.type], dd = u.data;
  if (!dd.hold) dd.hold = { x: u.x, y: u.y };
  if (dd.sc === undefined) { dd.sc = Math.random() * 0.3; dd.rp = 0; }
  const hold = dd.hold;
  const o = dd.order;
  if (o && o.k === 'move') {
    if (Math.hypot(hold.x - u.x, hold.y - u.y) < 0.9) { dd.order = null; return; }
    if (!u.path.length) {
      dd.mvT -= dt;
      if (dd.mvT <= 0) {
        dd.mvT = 0.8;
        if (++dd.mvN > 4) dd.order = null;
        else unitcore.moveTo(game, u, Math.floor(hold.x), Math.floor(hold.y), { partial: true });
      }
    }
    return;
  }
  if (o && o.k === 'attack') {
    let tu = null, tb = null;
    if (o.u) { tu = ctx.byId.get(o.u); if (tu && (tu.dead || tu.owner === u.owner)) tu = null; }
    if (o.b) { tb = getBuilding(game, o.b); if (tb && (tb.dead || tb.owner === u.owner)) tb = null; }
    if (!tu && !tb) { dd.order = null; }
    else {
      if (u.blockedBy && hitBlocker(game, u)) return;
      if (tu) engageUnit(game, u, tu, dt); else engageBuilding(game, u, tb, dt);
      return;
    }
  }
  const aggro = d.ranged ? d.range + 2 : 7;
  let t = dd.tid ? ctx.byId.get(dd.tid) : null;
  if (t && (t.dead || t.owner !== 'enemy')) { t = null; dd.tid = 0; }
  if (t && (Math.hypot(t.x - hold.x, t.y - hold.y) > 14 || Math.hypot(t.x - u.x, t.y - u.y) > aggro * 2.2)) { t = null; dd.tid = 0; }
  dd.sc -= dt;
  if (!t && dd.sc <= 0) {
    dd.sc = 0.25 + Math.random() * 0.15;
    if (Math.hypot(hold.x - u.x, hold.y - u.y) < 10) {
      let bs = aggro * aggro;
      const e = ctx.enemies;
      for (let i = 0; i < e.length; i++) {
        const c = e[i];
        const dx = c.x - u.x, dy = c.y - u.y, s = dx * dx + dy * dy;
        if (s < bs) { bs = s; t = c; }
      }
      if (t) dd.tid = t.id;
    }
  }
  if (t) { engageUnit(game, u, t, dt); return; }
  // ворожі будівлі (низький пріоритет): вежі й ставка, стіни лише якщо впираємось
  if (ctx.ebuild.length) {
    let tb = dd.tb ? getBuilding(game, dd.tb) : null;
    if (tb && (tb.dead || tb.owner !== 'enemy' || Math.hypot(tb.x + tb.w / 2 - hold.x, tb.y + tb.h / 2 - hold.y) > 18)) { tb = null; dd.tb = 0; }
    if (!tb && (dd.sb = (dd.sb || 0) - dt) <= 0 && Math.hypot(hold.x - u.x, hold.y - u.y) < 10) {
      dd.sb = 0.4 + Math.random() * 0.2;
      let bs = Infinity;
      for (const b of ctx.ebuild) {
        const dist = unitcore.distToBuilding(u, b);
        const wall = BUILDINGS[b.type].wall;
        if (dist > (wall ? 1.8 : aggro)) continue;
        const s = dist + (wall ? 50 : 0) - (b.type === 'tower' ? 3 : 0);
        if (s < bs) { bs = s; tb = b; }
      }
      if (tb) dd.tb = tb.id;
    }
    if (tb) {
      if (u.blockedBy && hitBlocker(game, u)) return;
      engageBuilding(game, u, tb, dt); return;
    }
  }
  // повернутись на позицію
  if (!u.path.length && Math.hypot(hold.x - u.x, hold.y - u.y) > 1.2) {
    dd.rp -= dt;
    if (dd.rp <= 0) {
      dd.rp = 1 + Math.random() * 0.4;
      unitcore.moveTo(game, u, Math.floor(hold.x), Math.floor(hold.y), { partial: true });
    }
  }
}

// ---------------------------------------------------------------- вежі
function tickTowers(game, dt, enemies, friends) {
  for (const b of game.buildings) {
    if (b.dead || (b.owner !== 'player' && b.owner !== 'enemy')) continue;
    const sh = BUILDINGS[b.type].shoots;
    if (!sh) continue;
    b.data.cd = (b.data.cd || 0) - dt;
    if (b.data.cd > 0) continue;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    let best = null, bs = sh.range * sh.range;
    const foes = b.owner === 'player' ? enemies : friends;
    for (let i = 0; i < foes.length; i++) {
      const e = foes[i];
      const dx = e.x - cx, dy = e.y - cy, s = dx * dx + dy * dy;
      if (s < bs) { bs = s; best = e; }
    }
    if (!best) { b.data.cd = 0.25; continue; }
    b.data.cd = sh.every;
    b.data.atkT = game.t;
    fx(game, { kind: 'arrow', x: cx, y: cy - 0.5, tx: best.x, ty: best.y, dur: 0.25 + Math.sqrt(bs) * 0.03 });
    damageUnit(game, best, dmgRoll(sh.dmg * (b.data.dmgMul || 1)), b);
  }
}

// ---------------------------------------------------------------- головний цикл
export function update(game, dt) {
  const ctx = { byId: new Map(), enemies: [], friends: [], pbuild: [], ebuild: [] };
  for (const u of game.units) {
    if (u.dead) continue;
    ctx.byId.set(u.id, u);
    if (u.owner === 'enemy') ctx.enemies.push(u); else if (u.owner === 'player') ctx.friends.push(u);
  }
  for (const b of game.buildings) {
    if (b.dead) continue;
    if (b.owner === 'enemy') ctx.ebuild.push(b);
    else if (isTargetBuilding(b)) ctx.pbuild.push(b);
  }

  tickTowers(game, dt, ctx.enemies, ctx.friends);

  const list = game.units.slice();
  for (const u of list) {
    if (u.dead) continue;
    if (!u.data) u.data = {};
    if (u.type === 'peasant') continue;
    if (u.cd > 0) u.cd -= dt;
    u.data.attacking = game.t - (u.data.atkT === undefined ? -9 : u.data.atkT) < 0.35;
    if (u.owner === 'enemy') tickEnemy(game, u, dt, ctx);
    else if (u.owner === 'player') tickSoldier(game, u, dt, ctx);
  }
}
