// Населення: житло, прихід/відхід селян, їжа, податки, настрій (популярність).
import { BUILDINGS, RESOURCES, TAX_LEVELS, RATIONS } from './config.js';
import * as world from './world.js';
import * as unitcore from './unitcore.js';
import * as economy from './economy.js';

const FOODS = Object.keys(RESOURCES).filter(r => RESOURCES[r].food);
const KEEP_HOUSING = 8;
const EAT_EVERY = 30;       // сек
const rnd = (a, b) => a + Math.random() * (b - a);

const ARRIVE_LOGS = [
  'Прибув новий селянин. Питає, де тут розетка.',
  'Прибув новий селянин. Просить зареєструватись у Дії. Ми йому: «Ми вже працюємо».',
  'До хутора дійшов колишній тендерний спеціаліст. Каже, що вміє тільки «освоювати». Дали лопату.',
  'Приїхав чоловік дрезиною: «Єдиний рейс за розкладом». Лишився жити.',
  'До ватри прийшов мандрівник. Каже, чув про гречку.',
  'Ще один хутірянин. Приніс із собою бабусину сковорідку.',
  'Новоприбулий уже розповідає, як було з інтернетом.',
];
const LEAVE_LOGS = [
  'Селянин пішов шукати щастя деінде. Забрав сковорідку.',
  'Хтось утік до сусіднього хутора. Там, кажуть, налили.',
  'Селянин пішов: «Тут не те що Wi-Fi, навіть кум не влаштовує на роботу».',
];

export function init(game, loaded) {
  const p = game.pop;
  if (typeof p.popularity !== 'number') p.popularity = 60;
  p.tax = p.tax ?? 0; p.ration = p.ration ?? 2;
  p.eatT = p.eatT || 0; p.spawnT = p.spawnT || 0; p.leaveT = p.leaveT || 0;
  p.nextSpawn = p.nextSpawn || rnd(5, 8);
  p.taxAcc = p.taxAcc || 0;
  if (p.fed === undefined) p.fed = true;
  p.soldiers = p.soldiers || 0; p.countT = 0;
  count(game);
}

// ---------- підрахунки ----------
function count(game) {
  const p = game.pop;
  let peasants = 0, idle = 0, soldiers = 0;
  for (const u of game.units) {
    if (u.dead || u.owner !== 'player') continue;
    if (u.type === 'peasant') { peasants++; if (u.job === null) idle++; } else soldiers++;
  }
  let housing = KEEP_HOUSING;
  for (const b of game.buildings) if (b.owner === 'player' && b.type === 'hata') housing += BUILDINGS.hata.housing || 8;
  p.peasants = peasants; p.idle = idle; p.soldiers = soldiers; p.housing = housing;
}

export function foodTotal(game) {
  let s = 0;
  for (const r of FOODS) s += Math.floor(game.stock[r] || 0);
  return s;
}
function foodTypes(game) {
  let n = 0;
  for (const r of FOODS) if ((game.stock[r] || 0) >= 1) n++;
  return n;
}

function effTaxLevel(game) {
  const p = game.pop;
  if (p.tax < 0 && (game.stock.hrechka || 0) < 1) return 0;
  return p.tax;
}
const taxDef = lvl => TAX_LEVELS.find(t => t.level === lvl) || TAX_LEVELS.find(t => t.level === 0);
const rationDef = lvl => RATIONS.find(r => r.level === lvl) || RATIONS[RATIONS.length - 1];

function suppliedTaverns(game) {
  let n = 0;
  for (const b of game.buildings) if (b.owner === 'player' && b.type === 'tavern' && economy.tavernSupplied(game, b)) n++;
  return n;
}

// ---------- настрій ----------
export function getMoodBreakdown(game) {
  const p = game.pop, out = [];
  const eff = p.fed === false ? 0 : p.ration;
  out.push({ label: p.fed === false ? 'Голод' : 'Пайок', value: rationDef(eff).mood });
  const extra = Math.min(2, Math.max(0, foodTypes(game) - 1));
  if (extra) out.push({ label: 'Різноманітна їжа', value: extra });
  const tl = effTaxLevel(game);
  out.push({ label: 'Податки', value: taxDef(tl).mood });
  const s = suppliedTaverns(game);
  if (s) out.push({ label: 'Шинок', value: Math.min(4, 2 * s) });
  if (p.peasants + p.soldiers > p.housing) out.push({ label: 'Тіснява', value: -3 });
  if (p.lastRaid !== undefined && game.t - p.lastRaid < 120) out.push({ label: 'Недавній набіг', value: -4 });
  return out;
}

// ---------- прихід / відхід ----------
function spawnPeasant(game) {
  let camp = null;
  for (const b of game.buildings) if (b.type === 'campfire' && b.owner === 'player') { camp = b; break; }
  const cx = camp ? camp.x : Math.floor(game.map.w / 2), cy = camp ? camp.y : Math.floor(game.map.h / 2);
  for (let k = 0; k < 12; k++) {
    const x = Math.floor(cx + rnd(-3, 3.99)), y = Math.floor(cy + rnd(-3, 3.99));
    if (world.isPassable(game, x, y, 'player')) { const u = unitcore.spawnUnit(game, 'peasant', x, y, 'player'); return u; }
  }
  return unitcore.spawnUnit(game, 'peasant', cx, cy, 'player');
}

function removeOne(game) {
  let pick = null;
  for (const u of game.units) {
    if (u.dead || u.owner !== 'player' || u.type !== 'peasant') continue;
    if (u.job === null) { pick = u; break; }
    if (!pick) pick = u;
  }
  if (!pick) return false;
  if (pick.job) economy.releaseWorker(game, pick);
  unitcore.removeUnit(game, pick);
  return true;
}

// ---------- їжа ----------
function eat(game) {
  const p = game.pop;
  const people = p.peasants + p.soldiers;
  const need = Math.ceil(people * 0.25 * rationDef(p.ration).eat);
  if (need <= 0) { p.fed = p.ration > 0; return; }
  const total = foodTotal(game);
  if (total < need) {
    for (const r of FOODS) game.stock[r] = 0;
    p.fed = false;
    if (!p.starveLogged) {
      p.starveLogged = true;
      game.log('Їжа закінчилась. Народ починає згадувати доставку, TikTok і чергу за гречкою — у такому порядку.', 'warn');
    }
    return;
  }
  p.fed = true; p.starveLogged = false;
  // пропорційно запасам
  let left = need;
  const have = FOODS.map(r => ({ r, n: Math.floor(game.stock[r] || 0) }));
  for (const f of have) {
    const share = Math.min(f.n, Math.floor(need * f.n / total));
    game.stock[f.r] -= share; f.n -= share; left -= share;
  }
  while (left > 0) {
    have.sort((a, b) => b.n - a.n);
    if (have[0].n <= 0) break;
    game.stock[have[0].r] -= 1; have[0].n -= 1; left--;
  }
  if (total - need < people && !p.lowFoodLogged) {
    p.lowFoodLogged = true;
    game.log('Харчі на виході. Хтось уже дивиться на сусідового півня. Півень, до речі, теж дивиться.', 'warn');
  } else if (total - need > people * 3) p.lowFoodLogged = false;
}

// ---------- головний цикл ----------
export function update(game, dt) {
  const p = game.pop;
  p.countT = (p.countT || 0) - dt;
  if (p.countT <= 0) { p.countT = 0.5; count(game); }

  // їжа
  p.eatT += dt;
  if (p.eatT >= EAT_EVERY) { p.eatT -= EAT_EVERY; eat(game); }

  // податки (накопичуємо дробову гречку)
  const tl = effTaxLevel(game);
  p.taxAcc += taxDef(tl).perPeasant * p.peasants * dt / 60;
  while (p.taxAcc >= 1) { game.stock.hrechka = (game.stock.hrechka || 0) + 1; p.taxAcc -= 1; }
  while (p.taxAcc <= -1) {
    if ((game.stock.hrechka || 0) >= 1) { game.stock.hrechka -= 1; p.taxAcc += 1; } else { p.taxAcc = 0; break; }
  }

  // настрій
  let sum = 0;
  for (const m of getMoodBreakdown(game)) sum += m.value;
  p.popularity = Math.max(0, Math.min(100, p.popularity + sum * dt / 60));
  p.moodPerMin = sum;

  // прихід
  const people = p.peasants + p.soldiers;
  if (p.popularity >= 50 && people < p.housing) {
    p.spawnT += dt;
    if (p.spawnT >= p.nextSpawn) {
      p.spawnT = 0; p.nextSpawn = rnd(5, 8);
      spawnPeasant(game);
      p.arrived = (p.arrived || 0) + 1;
      if (p.arrived % 4 === 1) game.log(ARRIVE_LOGS[(p.arrived / 4 | 0) % ARRIVE_LOGS.length], 'info');
      count(game);
    }
  } else p.spawnT = 0;

  // відхід
  if (p.popularity < 30 && p.peasants > 0) {
    p.leaveT += dt;
    if (p.leaveT >= 10) {
      p.leaveT = 0;
      if (removeOne(game)) {
        count(game);
        if (!p.leaveLogT || game.t - p.leaveLogT > 40) { p.leaveLogT = game.t; game.log(LEAVE_LOGS[(Math.random() * LEAVE_LOGS.length) | 0], 'warn'); }
      }
    }
  } else p.leaveT = 0;
}

// ---------- налаштування ----------
const TAX_LOGS = {
  '-2': 'Роздаємо гречку всім підряд. Народ у захваті, скарбничка плаче.',
  '-1': 'Трохи гречки в народ. Хтось уже складає про вас пісню.',
  '0': 'Податків немає. Податкова пішла в ліс по гриби. І там, кажуть, знайшла «бабусину спадщину».',
  '1': 'Помірні податки. Народ бурчить, але платить. Квитанції — усно.',
  '2': 'Високі податки. З’явились чутки про вила і про те, куди зникає гречка.',
  '3': 'Податки «як до апокаліпсису». Народ згадав, чому все й сталося. І хто в цьому винен.',
};
const RATION_LOGS = {
  0: 'Пайків немає. Дієта — це вибір, звісно, але не їхній. Як і більшість реформ.',
  1: 'Половинні пайки. Ремені затягнуто на останню дірку.',
  2: 'Звичайні пайки. Всі при своїх.',
  3: 'Подвійні пайки! Борщ ллється рікою. Депутати здивовані: «Це що, так можна?»',
};

export function setTax(game, level) {
  level = Math.max(-2, Math.min(3, Math.round(+level || 0)));
  game.pop.tax = level;
  game.log(TAX_LOGS[level], 'info');
}
export function setRation(game, level) {
  level = Math.max(0, Math.min(3, Math.round(+level || 0)));
  game.pop.ration = level;
  game.log(RATION_LOGS[level], 'info');
}
