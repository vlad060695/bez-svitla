// Хвилі ворогів, фракції, мародерські рейди.
// Контракт: game.ai.waves (задає missions.js) = [{at, faction, units:{type:n}, side?}], game.ai.endless.
import { UNITS, FACTIONS, RESOURCES } from './config.js';
import * as unitcore from './unitcore.js';
import { getBuilding, findNearest, isPassable } from './world.js';

const SIDE_DIR = {
  n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0],
  ne: [0.7071, -0.7071], nw: [-0.7071, -0.7071], se: [0.7071, 0.7071], sw: [-0.7071, 0.7071],
};
const SIDES = Object.keys(SIDE_DIR);
const FIRST_ENDLESS = 240;

const ANNOUNCE = {
  orda: ['Болотяна Орда наближається! Ховайте унітази!', 'Болотяна Орда вийшла з болота. Пахне… історично.',
         'Орда йде «за три дні». Цього разу — реально. Ховайте унітази!',
         'Ординці марширують у ногу. Ногу, до речі, одну на всіх.',
         'Друга армія світу! (Першу ще не знайшли.) Тримайте вила!'],
  eu: ['Брюссельська Комісія прибула. Вони дуже ввічливі, але зі зброєю.',
       'Комісія на горизонті. Привезли регламент і лицарів.',
       'Тендерний комітет Комісії висунувся. Швидкість — як у ремонту траси.',
       'Лицарі в трьох примірниках. Один зі зброєю, двоє з печатками.'],
  raiders: ['Степові Мародери! Раптова атака! Замикайте комори!', 'Мародери із степу! Хто не сховав — той не мав.',
            'Мародери! Вони як податкова, тільки чесніші: не вдають, що це «за законом».',
            'Зі степу пилюка й гучний «Гей, є що взяти?». Є. Але не вам.'],
};
const LETTERS = [
  'Лист з Брюсселя: «Висловлюємо глибоке занепокоєння… атака запланована на після обіду».',
  'Лист з Брюсселя: «Попереджаємо в трьох примірниках: за 40 секунд ми вас атакуємо. Дякуємо за розуміння».',
  'Лист з Брюсселя: «Просимо не чинити опір без попереднього заповнення форми D-17».',
  'Лист з Брюсселя: «Ваше заперечення прийнято. Розглянемо протягом 6 місяців. Атака — через 40 секунд».',
  'Лист з Брюсселя: «Просимо додати до оборони: довідку про вила, висновок про стіни та три підписи».',
  'Лист з Брюсселя: «Стосовно вашої картоплі: форма невідповідна. Стосовно вашого хутора: теж».',
  'Лист з Брюсселя: «Це нагадування. Це друге нагадування. Це вже просто напад».',
];
const VICTORY = {
  orda: ['Орду відбито! Унітази врятовано.', 'Ординці втекли в болото. Болото їх прийняло.',
         'Орда відступила. Парад скасовано через відсутність учасників.',
         'Ординців розбито. Вони обіцяли повернутись «за три дні». Чекаємо.'],
  eu: ['Комісію відбито. Вони пообіцяли написати скаргу.', 'Лицарів розгромлено. Регламент не передбачав вил.',
       'Комісія відступила. Вони залишили на полі бою 14 папок і одного лицаря.',
       'Комісію відбито. Тепер вони напишуть про це в трьох примірниках. Хай пишуть.'],
  raiders: ['Мародерів розігнано. Степ знову порожній.', 'Мародери більше не мародерять. Принаймні тут.',
            'Мародерів прогнано. Комора ціла, моральна шкода — компенсована гречкою.',
            'Степові гості роз\'їхались. Жоден не залишив відгук.'],
};

function ensure(game) {
  const a = game.ai || (game.ai = {});
  if (!a.fired) a.fired = {};
  if (!a.warned) a.warned = {};
  if (!a.active) a.active = [];
  if (a.waveSeq === undefined) a.waveSeq = 0;
  if (a.endlessN === undefined) a.endlessN = 0;
  if (a.chk === undefined) a.chk = 0;
  return a;
}

export function init(game, loaded) { ensure(game); }

// ---------- генерація нескінченних хвиль ----------
function genWave(game, n, at) {
  const fk = Object.keys(FACTIONS);
  const faction = fk[(Math.random() * fk.length) | 0];
  const pts = 7 + n * 4;
  let units = {};
  if (faction === 'orda') {
    const br = Math.floor(pts / 9);
    units = { orda_grunt: Math.max(3, Math.round(pts - br * 3)) };
    if (br) units.orda_brute = br;
  } else if (faction === 'eu') {
    const p = pts * 0.6;
    units = { eu_knight: Math.max(2, Math.floor(p / 4)) };
    const c = Math.floor(p / 8);
    if (c) units.eu_clerk = c;
  } else {
    units = { raider: Math.max(2, Math.round(pts * 0.35)) };
    const c = Math.floor(pts / 7);
    if (c) units.raider_archer = c;
  }
  const side = Math.random() < 0.3 ? SIDES[(Math.random() * SIDES.length) | 0] : undefined;
  return { at, faction, units, side, endless: n };
}

function endlessOn(game) { return !!game.ai.endless || game.ai.waves === undefined; }

function nextWave(game) {
  const a = ensure(game), ws = a.waves || [];
  let best = null;
  for (let i = 0; i < ws.length; i++) {
    if (a.fired[i]) continue;
    if (!best || ws[i].at < best.w.at) best = { w: ws[i], key: i };
  }
  if (best) return best;
  if (endlessOn(game)) {
    if (!a.pending) {
      let at = FIRST_ENDLESS;
      if (ws.length) at = Math.max(...ws.map(w => w.at)) + 150 + Math.random() * 50;
      if (a.endlessN > 0) at = game.t + 150 + Math.random() * 50;
      a.pending = genWave(game, a.endlessN, Math.max(at, game.t + 20));
    }
    return { w: a.pending, key: 'p' };
  }
  return null;
}

export function nextWaveInfo(game) {
  const nw = nextWave(game);
  if (!nw) return null;
  let count = 0;
  for (const n of Object.values(nw.w.units || {})) count += n;
  const f = FACTIONS[nw.w.faction];
  return { inSec: Math.max(0, Math.round(nw.w.at - game.t)), factionName: f ? f.name : nw.w.faction, count };
}

// ---------- спавн ----------
function edgeTiles(game, side) {
  const { w, h } = game.map;
  const dir = SIDE_DIR[side] || SIDE_DIR.n;
  const cx = w / 2, cy = h / 2, out = [];
  const consider = (x, y) => {
    const vx = x - cx, vy = y - cy, l = Math.hypot(vx, vy) || 1;
    if ((vx * dir[0] + vy * dir[1]) / l > 0.85 && isPassable(game, x, y, 'enemy')) out.push({ x, y });
  };
  for (let x = 0; x < w; x++) { consider(x, 0); consider(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { consider(0, y); consider(w - 1, y); }
  return out;
}

function spawnWave(game, wave) {
  const a = game.ai;
  const f = FACTIONS[wave.faction] || FACTIONS.orda;
  const side = wave.side || f.side || 'n';
  let tiles = edgeTiles(game, side);
  if (!tiles.length) tiles = edgeTiles(game, 'n');
  const center = tiles[(Math.random() * tiles.length) | 0] || { x: 1, y: 1 };
  const id = ++a.waveSeq;
  const scale = 1 + 0.05 * (wave.endless || 0);
  const w = { id, faction: wave.faction, name: f.name, total: 0, dead: 0, t: game.t };
  const { w: mw, h: mh } = game.map;
  for (const [type, n] of Object.entries(wave.units || {})) {
    if (!UNITS[type]) continue;
    for (let i = 0; i < n; i++) {
      let px = center.x, py = center.y;
      for (let k = 0; k < 20; k++) {
        const x = Math.max(0, Math.min(mw - 1, center.x + Math.round((Math.random() - 0.5) * 7)));
        const y = Math.max(0, Math.min(mh - 1, center.y + Math.round((Math.random() - 0.5) * 7)));
        if (isPassable(game, x, y, 'enemy')) { px = x; py = y; break; }
      }
      const u = unitcore.spawnUnit(game, type, px, py, 'enemy');
      u.data.wave = id;
      u.data.faction = wave.faction;
      if (scale > 1) { u.hp = u.maxHp = Math.round(u.maxHp * scale); }
      if (type === 'raider') { u.data.raid = 'go'; u.data.sx = center.x; u.data.sy = center.y; }
      w.total++;
    }
  }
  a.active.push(w);
  const msgs = ANNOUNCE[wave.faction] || ANNOUNCE.orda;
  game.log(msgs[(Math.random() * msgs.length) | 0], 'bad');
}

// ---------- мародери ----------
function pickRaidTarget(game, u) {
  let b = findNearest(game, x => x.owner === 'player' && !x.dead && x.type === 'store', u.x, u.y);
  if (!b) b = findNearest(game, x => x.owner === 'player' && !x.dead && x.type === 'granary', u.x, u.y);
  if (!b) b = getBuilding(game, game.keepId);
  return b;
}

const LOOT_RES = ['wood', 'bread', 'hrechka'];

function steal(game, u, b) {
  const dd = u.data;
  const loot = {};
  const pool = LOOT_RES.filter(r => (game.stock[r] || 0) > 0);
  const picks = [];
  while (pool.length && picks.length < 2) picks.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
  let k = 0;
  for (const r of picks) {
    const n = Math.min(game.stock[r], 6 + ((Math.random() * 12) | 0));
    if (n <= 0) continue;
    game.stock[r] -= n;
    loot[r] = n;
    game.fx.push({ kind: 'text', t: 0, x: b.x + b.w / 2, y: b.y - 0.2 - k * 0.6, text: '-' + n + ' ' + RESOURCES[r].icon, color: '#e04a3a', dur: 1.8 });
    k++;
  }
  if (Object.keys(loot).length) { dd.loot = loot; game.log('Мародер обчистив ' + (b.type === 'keep' ? 'хату' : 'склад') + ' і дав драла! Без чека й без відкату.', 'bad'); }
  else game.log('Мародер знайшов порожній склад і образився. Скаржитись, на жаль, нема кому.', 'info');
  dd.raid = 'flee';
  dd.np = 0;
}

function tickRaider(game, u, dt) {
  const dd = u.data;
  if (dd.np === undefined) dd.np = 0;
  dd.np -= dt;
  if (dd.raid === 'go') {
    let b = dd.raidB ? getBuilding(game, dd.raidB) : null;
    if (!b || b.dead) { b = pickRaidTarget(game, u); if (!b) return; dd.raidB = b.id; dd.np = 0; }
    if (unitcore.distToBuilding(u, b) <= 1.7 || u.blockedBy === b.id) { u.path = []; steal(game, u, b); return; }
    if (dd.np <= 0) {
      const ok = unitcore.moveTo(game, u, Math.floor(b.x + b.w / 2), Math.floor(b.y + b.h / 2), { through: true, partial: true });
      dd.np = ok && u.path.length ? 4 : 1;
      // найближчий склад міг змінитись
      if (Math.random() < 0.3) dd.raidB = 0;
    }
  } else if (dd.raid === 'flee') {
    const { w, h } = game.map;
    const x = u.x, y = u.y;
    if (x < 1.6 || y < 1.6 || x > w - 1.6 || y > h - 1.6) {
      unitcore.removeUnit(game, u);
      if (dd.loot) game.log('Мародер втік з награбованим. Прощавай, добро. Бюджет «освоєно».', 'bad');
      return;
    }
    if (dd.np <= 0) {
      // найближчий край до початкової точки
      const ex = dd.sx !== undefined ? dd.sx : 0, ey = dd.sy !== undefined ? dd.sy : 0;
      const ok = unitcore.moveTo(game, u, ex, ey, { through: true, partial: true });
      dd.np = ok && u.path.length ? 4 : 1;
    }
  }
}

// ---------- головний цикл ----------
export function update(game, dt) {
  const a = ensure(game);
  const ws = a.waves || [];

  // попередження ЄС
  const nw = nextWave(game);
  const check = (w, key) => {
    if (w.faction === 'eu' && !a.warned[key] && w.at - game.t <= 40) {
      a.warned[key] = true;
      game.log(LETTERS[(Math.random() * LETTERS.length) | 0], 'warn');
    }
  };
  for (let i = 0; i < ws.length; i++) if (!a.fired[i]) check(ws[i], i);
  if (a.pending) check(a.pending, 'p' + a.endlessN);

  // запуск хвиль
  for (let i = 0; i < ws.length; i++) {
    if (!a.fired[i] && ws[i].at <= game.t) { a.fired[i] = true; spawnWave(game, ws[i]); }
  }
  if (a.pending && a.pending.at <= game.t) {
    const w = a.pending;
    a.pending = null; a.endlessN++;
    spawnWave(game, w);
  } else if (!a.pending && nw && nw.key === 'p') { /* pending створено в nextWave */ }

  // мародери
  const list = game.units;
  for (let i = list.length - 1; i >= 0; i--) {
    const u = list[i];
    if (u && u.owner === 'enemy' && u.data && u.data.raid && !u.dead) tickRaider(game, u, dt);
  }

  // перевірка знищених хвиль
  a.chk -= dt;
  if (a.chk <= 0) {
    a.chk = 1;
    const alive = {};
    for (const u of game.units) if (u.owner === 'enemy' && u.data && u.data.wave) alive[u.data.wave] = (alive[u.data.wave] || 0) + 1;
    for (let i = a.active.length - 1; i >= 0; i--) {
      const w = a.active[i];
      if (alive[w.id]) continue;
      a.active.splice(i, 1);
      if (w.dead >= w.total * 0.5) {
        const m = VICTORY[w.faction] || VICTORY.orda;
        game.log(m[(Math.random() * m.length) | 0], 'good');
        const r = Math.max(5, w.total * 2);
        game.stock.hrechka = (game.stock.hrechka || 0) + r;
        const k = getBuilding(game, game.keepId);
        if (k && game.fx) game.fx.push({ kind: 'text', t: 0, x: k.x + k.w / 2, y: k.y - 0.5, text: '+' + r + ' 🪙', color: '#f2c230', dur: 2 });
      } else {
        game.log('Решта ' + w.name + ' втекла. Але ми запам\'ятали — і занесли в реєстр образ.', 'info');
      }
    }
  }
}
