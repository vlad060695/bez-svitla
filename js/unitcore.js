// Базова логіка юнітів: створення, рух по шляху, видалення.
import { UNITS } from './config.js';
import { findPath } from './path.js';
import { isPassable, buildingAt } from './world.js';

export function spawnUnit(game, type, x, y, owner = 'player') {
  const def = UNITS[type];
  if (!def) throw new Error('Unknown unit ' + type);
  const u = {
    id: game.nextId++, type, owner,
    x: x + 0.5, y: y + 0.5, hp: def.hp, maxHp: def.hp,
    path: [], speed: def.speed, state: 'idle',
    carry: null, job: null, target: null, home: null, cd: 0, dir: 1,
    blockedBy: 0, data: {},
  };
  game.units.push(u);
  game._uIndex = null;
  return u;
}

export function getUnit(game, id) {
  if (!game._uIndex || game._uIndexN !== game.units.length) {
    game._uIndex = new Map(game.units.map(u => [u.id, u]));
    game._uIndexN = game.units.length;
  }
  return game._uIndex.get(id) || null;
}

export function removeUnit(game, u) {
  const i = game.units.indexOf(u);
  if (i >= 0) game.units.splice(i, 1);
  u.dead = true;
  game._uIndex = null;
  game.selection = game.selection.filter(id => id !== u.id);
}

/**
 * Відправити юніта в клітинку (tx,ty). opts — як у findPath (through, near, partial).
 * Повертає true, якщо шлях знайдено.
 */
export function moveTo(game, u, tx, ty, opts = {}) {
  const p = findPath(game, u.x, u.y, tx, ty, u.owner, opts.maxIter || 6000, opts);
  u.blockedBy = 0;
  if (!p) { u.path = []; return false; }
  u.path = p;
  u.goal = { x: Math.floor(tx), y: Math.floor(ty) };
  u.pathV = game.pathVersion || 0;
  return true;
}

export function arrived(u) { return u.path.length === 0; }

export function stop(u) { u.path = []; }

// Рух усіх юнітів. Викликається ядром перед системами.
export function update(game, dt) {
  game._unstuckT = (game._unstuckT || 0) + dt;
  const checkStuck = game._unstuckT > 0.5;
  if (checkStuck) game._unstuckT = 0;
  for (const u of game.units) {
    u.moving = false;
    if (checkStuck && !u.hidden && !isPassable(game, Math.floor(u.x), Math.floor(u.y), u.owner)) unstick(game, u);
    if (u.dead || !u.path.length) continue;
    const n = u.path[0];
    // наступна клітинка стала непрохідною?
    if (!isPassable(game, n.x, n.y, u.owner)) {
      const b = buildingAt(game, n.x, n.y);
      if (b && b.owner !== u.owner) {
        // ворог уперся в чужу будівлю — combat.js має її атакувати
        u.blockedBy = b.id;
        continue;
      }
      // свій шлях заблокували — перерахувати
      if (u.goal && !moveTo(game, u, u.goal.x, u.goal.y, { partial: true })) u.path = [];
      continue;
    }
    u.blockedBy = 0;
    const tx = n.x + 0.5, ty = n.y + 0.5;
    const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
    const step = u.speed * dt * (u.slow ? 0.5 : 1);
    if (dx !== 0) u.dir = dx > 0 ? 1 : -1;
    if (d <= step) { u.x = tx; u.y = ty; u.path.shift(); }
    else { u.x += dx / d * step; u.y += dy / d * step; }
    u.moving = true;
  }
  // легке розштовхування, щоб юніти не злипались
  const us = game.units;
  for (let i = 0; i < us.length; i++) {
    const a = us[i];
    for (let j = i + 1; j < us.length; j++) {
      const b = us[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) > 0.45 || Math.abs(dy) > 0.45) continue;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d < 0.35) {
        const push = (0.35 - d) * 0.3;
        const nx = dx / d * push, ny = dy / d * push;
        // хто йде за маршрутом — проходить крізь інших (інакше двоє на одній клітинці штовхаються вічно)
        const am = a.path.length > 0, bm = b.path.length > 0;
        if (am && bm) continue;
        if (!am && isPassable(game, Math.floor(a.x - nx), Math.floor(a.y - ny), a.owner)) { a.x -= nx; a.y -= ny; }
        if (!bm && isPassable(game, Math.floor(b.x + nx), Math.floor(b.y + ny), b.owner)) { b.x += nx; b.y += ny; }
      }
    }
  }
}

// Юніт опинився всередині будівлі (її поставили на нього) — виштовхнути на найближчу вільну клітинку,
// з якої є вихід (хоча б 2 прохідні сусіди).
function unstick(game, u) {
  const ux = Math.floor(u.x), uy = Math.floor(u.y);
  for (let r = 1; r <= 8; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = ux + dx, y = uy + dy;
      if (!isPassable(game, x, y, u.owner)) continue;
      let n = 0;
      for (const [ax, ay] of [[1,0],[-1,0],[0,1],[0,-1]]) if (isPassable(game, x + ax, y + ay, u.owner)) n++;
      if (n < 2) continue;
      u.x = x + 0.5; u.y = y + 0.5;
      if (u.goal) moveTo(game, u, u.goal.x, u.goal.y, { partial: true }); else u.path = [];
      return;
    }
  }
}

export function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

// Відстань від юніта до найближчої точки будівлі
export function distToBuilding(u, b) {
  const cx = Math.max(b.x, Math.min(u.x, b.x + b.w));
  const cy = Math.max(b.y, Math.min(u.y, b.y + b.h));
  return Math.hypot(u.x - cx, u.y - cy);
}
