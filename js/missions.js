// Кампанія: місії, цілі, хвилі, перемога/поразка.
// Хвилі (контракт з ai.js): game.ai.waves = [{at, faction, units:{type:n}, side?}], game.ai.endless = bool.

const enemies = g => g.units.filter(u => u.owner !== 'player' && !u.dead).length;
const stock = (g, r) => g.stock[r] || 0;
const bcount = (g, type) => g.buildings.filter(b => b.owner === 'player' && b.type === type).length;
const clampN = (v, m) => Math.max(0, Math.min(m, v));

// Скільки хвиль уже «пережито»: час хвилі минув і ворогів не лишилось (або минула наступна)
function wavesDone(g) {
  const ws = g.ai?.waves || [];
  let n = ws.filter(w => g.t > w.at + 8).length;
  if (n > 0 && enemies(g) > 0) n--; // остання ще б'ється
  return n;
}

function wavesCleared(g) {
  const ws = g.ai?.waves || [];
  if (!ws.length) return false;
  const lastAt = Math.max(...ws.map(w => w.at));
  return g.t > lastAt + 8 && enemies(g) === 0;
}

export const MISSIONS = [
  {
    id: 'free', name: 'Вільна гра', free: true,
    intro: 'Без цілей, без сюжету, без вайфаю. Просто будуй, годуй і відбивайся. Вороги приходитимуть дедалі частіше — рано чи пізно. Але хто рахує?',
    goalText: 'Вистояти якомога довше.',
    newGame: { seed: 4242 },
    setup(g) { g.ai.waves = []; g.ai.endless = true; },
    check() { return null; },
    progress(g) { return []; },
  },
  {
    id: 'm1', name: 'Перша зима без вайфаю',
    intro: 'Минуло три місяці відтоді, як зникло все, що пищало, світилося і просило оновлення. У тебе — Хата Гетьмана, вісім селян і величезна віра в картоплю.\n\nПерша зима близько. Нарубай дерева, збудуй хати для людей, засій поля й навчи пекарню пекти. Селяни самі прийдуть до Ватри, якщо їм буде добре. Сусіди поки далеко, лише зрідка якийсь мародер забреде глянути на склад.',
    goalText: 'Назбирати 100 дерева, 80 хліба й картоплі разом та мати 20 селян.',
    newGame: { seed: 101, stock: { wood: 120, bread: 25, potato: 15, hrechka: 200 }, peasants: 8,
               map: { forest: 0.7, rock: 0.4, water: 0.3, waste: 0.2, fertile: 0.7 } },
    setup(g) {
      g.ai.waves = [{ at: 480, faction: 'raiders', units: { raider: 2 }, side: 's' }];
      g.ai.endless = false;
    },
    hints: [
      { at: 5, text: 'Підказка: побудуй Лісоруба біля лісу і кілька Хат — селянам треба де жити.' },
      { at: 90, text: 'Картопляне поле — найпростіший спосіб не померти з голоду.' },
      { at: 240, text: 'Настрій вище 50 — і до Ватри самі прийдуть нові люди.' },
    ],
    check(g) {
      return stock(g, 'wood') >= 100 && stock(g, 'bread') + stock(g, 'potato') >= 80 && g.pop.peasants >= 20 ? 'win' : null;
    },
    progress(g) {
      return [
        { label: '🪵 Дерево', cur: stock(g, 'wood'), max: 100 },
        { label: '🍞🥔 Хліб і картопля', cur: stock(g, 'bread') + stock(g, 'potato'), max: 80 },
        { label: '🧑‍🌾 Селяни', cur: g.pop.peasants, max: 20 },
      ];
    },
  },
  {
    id: 'm2', name: 'Сусіди з болота',
    intro: 'З північного сходу, де колись була Лівобережна Україна, а тепер просто болото, прийшла Болотяна Орда. Вони не злі — їм просто сумно. І дуже хочеться чужих унітазів. Хто ж знав, що унітаз переживе цивілізацію?\n\nСтав тин, наймай вилоносців і лучників. Вони нападатимуть хвилями. Три хвилі — і сусіди зрозуміють, що тут їм не раді.',
    goalText: 'Відбити 3 хвилі Болотяної Орди.',
    newGame: { seed: 202, stock: { wood: 160, stone: 80, hrechka: 250, pitchfork: 8, bow: 4 }, peasants: 12,
               map: { forest: 0.6, rock: 0.5, water: 0.5, waste: 0.4, fertile: 0.5 } },
    setup(g) {
      g.ai.waves = [
        { at: 240, faction: 'orda', units: { orda_grunt: 4 }, side: 'ne' },
        { at: 420, faction: 'orda', units: { orda_grunt: 6, orda_brute: 1 }, side: 'ne' },
        { at: 620, faction: 'orda', units: { orda_grunt: 7, orda_brute: 2 }, side: 'ne' },
      ];
      g.ai.endless = false;
    },
    hints: [
      { at: 8, text: 'Підказка: Січ (вкладка «Військо») наймає бійців. Їм потрібна зброя з Збройні.' },
      { at: 150, text: 'Ординці йдуть з північного сходу. Поставте там частокіл.' },
    ],
    check(g) { return wavesCleared(g) ? 'win' : null; },
    progress(g) {
      return [{ label: '⚔️ Хвилі відбито', cur: clampN(wavesDone(g), 3), max: 3 }];
    },
  },
  {
    id: 'm3', name: 'Сало — стратегічний резерв',
    intro: 'Усі знають: хто має сало — той має владу. Мародери зі степу теж це знають і навідуються до твоїх комор частіше, ніж до власної мами.\n\nЗбудуй свиноферми, наповни комору й утримуй народ у доброму настрої, поки степові гості тебе обкрадають. Сало й спокій одночасно — ось справжній виклик.',
    goalText: 'Назбирати 50 сала й тримати настрій від 70 протягом 30 секунд.',
    newGame: { seed: 303, stock: { wood: 150, stone: 50, salo: 0, hrechka: 250, bread: 50, potato: 40, pitchfork: 6 }, peasants: 12,
               map: { forest: 0.5, rock: 0.4, water: 0.4, waste: 0.3, fertile: 0.8 } },
    setup(g) {
      g.mission.flags = { hold: 0 };
      g.ai.waves = [
        { at: 200, faction: 'raiders', units: { raider: 3 }, side: 's' },
        { at: 380, faction: 'raiders', units: { raider: 3, raider_archer: 2 }, side: 'se' },
        { at: 560, faction: 'raiders', units: { raider: 4, raider_archer: 2 }, side: 'sw' },
        { at: 780, faction: 'raiders', units: { raider: 5, raider_archer: 3 }, side: 's' },
        { at: 1000, faction: 'raiders', units: { raider: 6, raider_archer: 3 }, side: 'se' },
      ];
      g.ai.endless = false;
    },
    hints: [
      { at: 10, text: 'Підказка: свиноферма дає сало. Пиво... тобто самогон — дає настрій.' },
      { at: 120, text: 'Мало настрою? Знизь податки або збудуй Шинок і Самогонну.' },
    ],
    check(g) {
      const f = g.mission.flags || (g.mission.flags = { hold: 0 });
      if (stock(g, 'salo') >= 50 && g.pop.popularity >= 70) f.hold = (f.hold || 0) + 1; else f.hold = 0;
      return f.hold >= 30 ? 'win' : null;
    },
    progress(g) {
      return [
        { label: '🥓 Сало', cur: stock(g, 'salo'), max: 50 },
        { label: '🙂 Настрій', cur: Math.round(g.pop.popularity), max: 70 },
        { label: '⏱ Утримати', cur: g.mission.flags?.hold || 0, max: 30 },
      ];
    },
  },
  {
    id: 'm4', name: 'Лист у трьох примірниках',
    intro: 'З заходу, повільно й урочисто, наближається Брюссельська Комісія. Спершу прийшов лист. Потім ще два примірники. Потім прийшли лицарі: у бляшаних обладунках, з регламентом у руках і півтонною папірців за плечима.\n\nЇх важко вбити, і вони нікуди не поспішають. Збудуй кам\'яні стіни та вежі, а за ними — лучників.',
    goalText: 'Відбити 4 хвилі Брюссельської Комісії.',
    newGame: { seed: 404, stock: { wood: 170, stone: 150, hrechka: 300, pitchfork: 8, bow: 8, sabre: 3 }, peasants: 14,
               map: { forest: 0.5, rock: 0.7, water: 0.4, waste: 0.3, fertile: 0.5 } },
    setup(g) {
      g.ai.waves = [
        { at: 260, faction: 'eu', units: { eu_knight: 3 }, side: 'w' },
        { at: 470, faction: 'eu', units: { eu_knight: 4, eu_clerk: 2 }, side: 'w' },
        { at: 680, faction: 'eu', units: { eu_knight: 5, eu_clerk: 3 }, side: 'nw' },
        { at: 900, faction: 'eu', units: { eu_knight: 7, eu_clerk: 4 }, side: 'w' },
      ];
      g.ai.endless = false;
    },
    hints: [
      { at: 10, text: 'Підказка: лицарі повільні, але міцні. Вежі й стіни — твої найкращі друзі.' },
      { at: 200, text: 'Поскаржитись нікуди: Брюссельський лист уже в дорозі. У трьох примірниках.' },
    ],
    check(g) { return wavesCleared(g) ? 'win' : null; },
    progress(g) {
      return [
        { label: '⚔️ Хвилі відбито', cur: clampN(wavesDone(g), 4), max: 4 },
        { label: '🗼 Веж збудовано', cur: bcount(g, 'tower'), max: Math.max(2, bcount(g, 'tower')) },
      ];
    },
  },
  {
    id: 'm5', name: 'Степ та гречка',
    intro: 'Гречка — це не просто каша. Це валюта, зарплата і єдина річ, яку ніхто не хоче красти (крім мародерів, але вони крадуть усе).\n\nЗбери тисячу гречки: податками, торгівлею на базарі, чим завгодно. Мародери й Орда не дадуть нудьгувати — приходитимуть по черзі, щоб ти не розслаблявся.',
    goalText: 'Назбирати 1000 гречки.',
    newGame: { seed: 505, stock: { wood: 150, stone: 60, hrechka: 150, pitchfork: 6, bow: 4 }, peasants: 12,
               map: { forest: 0.5, rock: 0.4, water: 0.3, waste: 0.4, fertile: 0.6 } },
    setup(g) {
      const waves = [];
      for (let i = 0; i < 10; i++) {
        const at = 300 + i * 160;
        if (i % 2 === 0) waves.push({ at, faction: 'raiders', units: { raider: 3 + i, raider_archer: 1 + Math.floor(i / 2) }, side: i % 4 === 0 ? 's' : 'se' });
        else waves.push({ at, faction: 'orda', units: { orda_grunt: 4 + i, orda_brute: Math.floor(i / 3) }, side: 'ne' });
      }
      g.ai.waves = waves;
      g.ai.endless = false;
    },
    hints: [
      { at: 10, text: 'Підказка: Базар — продавай зайве. Високі податки дають гречку, але псують настрій.' },
    ],
    check(g) { return stock(g, 'hrechka') >= 1000 ? 'win' : null; },
    progress(g) { return [{ label: '🪙 Гречка', cur: stock(g, 'hrechka'), max: 1000 }]; },
  },
  {
    id: 'm6', name: 'Велика облога',
    intro: 'Орда, Комісія й Мародери зійшлися під твоїми стінами. Вони не домовлялися — просто в усіх одночасно закінчилась гречка. Це їхня остання надія, а це — твоя остання глава.\n\nПротримайся двадцять хвилин. Збудуй все, що вмієш. Нагодуй усіх, кого можеш. Решту — вилами.',
    goalText: 'Вистояти 20 хвилин і добити всіх, хто ще стоїть.',
    newGame: { seed: 606, stock: { wood: 250, stone: 200, hrechka: 400, pitchfork: 10, bow: 8, sabre: 4, bread: 60, potato: 50 }, peasants: 16,
               map: { forest: 0.5, rock: 0.6, water: 0.4, waste: 0.3, fertile: 0.6 } },
    setup(g) {
      const w = [];
      const sides = { orda: ['ne', 'n'], eu: ['w', 'nw'], raiders: ['s', 'se', 'sw'] };
      for (let i = 0; i < 6; i++) {
        const at = 240 + i * 180; // 240..1140
        const k = i + 1;
        w.push({ at, faction: 'orda', units: { orda_grunt: 3 + k * 2, orda_brute: Math.floor(k / 2) }, side: sides.orda[i % 2] });
        w.push({ at: at + 50, faction: 'eu', units: { eu_knight: 1 + k, eu_clerk: Math.floor(k / 2) + 1 }, side: sides.eu[i % 2] });
        w.push({ at: at + 100, faction: 'raiders', units: { raider: 2 + k, raider_archer: 1 + Math.floor(k / 2) }, side: sides.raiders[i % 3] });
      }
      g.ai.waves = w;
      g.ai.endless = false;
    },
    hints: [
      { at: 10, text: 'Підказка: двадцять хвилин — це довго. Не ставай, як на концерті: рухайся й будуй.' },
      { at: 600, text: 'Половина шляху пройдена. Решта — ще гірша. Але з гречкою.' },
    ],
    check(g) { return g.t >= 1200 && enemies(g) === 0 ? 'win' : null; },
    progress(g) {
      return [{ label: '⏱ Хвилин вистояно', cur: Math.floor(Math.min(g.t, 1200) / 60), max: 20 }];
    },
  },
];

export function getMission(id) {
  return MISSIONS.find(m => m.id === id) || MISSIONS[0];
}

export function init(game, loaded) {
  game.ai = game.ai || {};
  const id = game.mission?.id || 'free';
  const m = getMission(id);
  if (!loaded) {
    game.mission = { id: m.id, flags: {}, hinted: [] };
    m.setup?.(game);
  } else {
    game.mission = game.mission || { id: m.id };
    game.mission.flags = game.mission.flags || {};
    game.mission.hinted = game.mission.hinted || [];
  }
  game._mAcc = 0;
}

export function update(game, dt) {
  if (game.over) return;
  game._mAcc = (game._mAcc || 0) + dt;
  if (game._mAcc < 1) return;
  game._mAcc -= 1;
  const m = getMission(game.mission?.id);
  // підказки за часом
  if (m.hints) {
    const done = game.mission.hinted || (game.mission.hinted = []);
    m.hints.forEach((h, i) => {
      if (game.t >= h.at && !done.includes(i)) { done.push(i); game.log(h.text, 'info'); }
    });
  }
  const r = m.check?.(game);
  if (r === 'win') { game.over = 'win'; game.log('Місію виконано!', 'good'); }
  else if (r === 'lose') { game.over = 'lose'; game.log('Місію провалено.', 'bad'); }
}
