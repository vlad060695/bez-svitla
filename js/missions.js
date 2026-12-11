// Кампанія «Без світла»: подорож із Житомира до Одеси. Місії, цілі, хвилі, перемога/поразка.
// Хвилі (контракт з ai.js): game.ai.waves = [{at, faction, units:{type:n}, side?}], game.ai.endless = bool.
import * as TX from './text.js';

const enemies = g => g.units.filter(u => u.owner !== 'player' && !u.dead).length;
const stock = (g, r) => g.stock[r] || 0;
const food = g => stock(g, 'bread') + stock(g, 'potato') + stock(g, 'salo');
const bcount = (g, type) => g.buildings.filter(b => b.owner === 'player' && b.type === type).length;
const clampN = (v, m) => Math.max(0, Math.min(m, v));
const W = (at, faction, units, side) => ({ at, faction, units, side });
const sumUnits = w => Object.values(w.units || {}).reduce((s, n) => s + n, 0);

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

// Скільки ворогів уже прогнано або знищено: усі, що з'явились, мінус ті, що ще на карті.
function kills(g) {
  const ws = g.ai?.waves || [], fired = g.ai?.fired || {};
  let spawned = 0;
  ws.forEach((w, i) => { if (fired[i]) spawned += sumUnits(w); });
  return Math.max(0, spawned - enemies(g));
}

// Утримання умови N секунд підряд
function hold(g, ok, need) {
  const f = g.mission.flags || (g.mission.flags = {});
  f.hold = ok ? (f.hold || 0) + 1 : 0;
  return f.hold >= need;
}
const heldSec = g => g.mission.flags?.hold || 0;

export const MISSIONS = [
  {
    id: 'free', name: 'Вільна гра', free: true,
    intro: 'Без цілей, без сюжету, без вайфаю. Просто будуй, годуй і відбивайся. Вороги приходитимуть дедалі частіше — рано чи пізно. Але хто рахує?\n\nЦе як державний бюджет: починається з великих планів, закінчується питанням «а де гречка?».',
    goalText: 'Вистояти якомога довше.',
    newGame: { seed: 4242 },
    setup(g) { g.ai.waves = []; g.ai.endless = true; },
    check() { return null; },
    progress(g) { return []; },
  },

  // ---------------------------------------------------------------- 1. Житомир, Майдан Корольова
  {
    id: 'z1', name: 'Житомир: Майдан Корольова', city: 'Житомир',
    intro: 'Житомир — космічна столиця України: звідси родом Сергій Корольов, а в місті є музей його імені. Ракети в музеї, звісно, на місці. Тільки ракета без електроніки — це просто дуже дорога труба.\n\nТи стоїш посеред Майдану Корольова: бруківка, пам\'ятник і панельки, що пам\'ятають кращі часи. Селяни кажуть, що «ми вже працюємо». Не працюють. Тому працюєш ти: нарубай дерева, збудуй хати, засій картоплю. Космос — потім.',
    goalText: 'Назбирати 100 дерева, 80 хліба й картоплі разом та мати 20 селян.',
    newGame: { seed: 101, stock: { wood: 120, bread: 25, potato: 15, hrechka: 200 }, peasants: 9,
               map: { forest: 0.55, rock: 0.35, water: 0.2, waste: 0.15, fertile: 0.35, ruins: 0.5,
                      plaza: { r: 6, monument: 'Пам’ятник Корольову' } } },
    setup(g) {
      g.ai.waves = [W(330, 'raiders', { raider: 2 }, 's')];
      g.ai.endless = false;
    },
    hints: [
      { at: 5, text: 'Підказка: побудуй Лісоруба біля лісу і кілька Хат — селянам треба де жити.' },
      { at: 90, text: 'Картопляне поле — найпростіший спосіб не померти з голоду. Тендер не потрібен.' },
      { at: 200, text: 'Настрій вище 50 — і до Ватри самі прийдуть нові люди. Без реклами.' },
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

  // ---------------------------------------------------------------- 2. Житомир, Тетерів
  {
    id: 'z2', name: 'Житомир: броди на Тетереві', city: 'Житомир',
    intro: 'Тетерів тече собі повз Житомир, як і тече: неквапно й без електрики. Мостів ніхто не ремонтував — ну, як завжди, — тож залишилися броди. А де броди, там і гості.\n\nЗ північного сходу прийшла Болотяна Орда: «друга армія світу» (так вони самі кажуть, а ми не сперечаємось — у них є парад). Їм потрібні унітази, а ще — шість нових парадних строїв. Поставте частокіл на бродах і зустріньте їх по-житомирськи: вилами.',
    goalText: 'Відбити 3 хвилі Болотяної Орди.',
    newGame: { seed: 202, stock: { wood: 160, stone: 80, hrechka: 250, pitchfork: 8, bow: 4 }, peasants: 12,
               map: { forest: 0.55, rock: 0.45, water: 0.3, waste: 0.2, fertile: 0.35, ruins: 0.45, river: 'v' } },
    setup(g) {
      g.ai.waves = [
        W(240, 'orda', { orda_grunt: 4 }, 'ne'),
        W(430, 'orda', { orda_grunt: 6, orda_brute: 1 }, 'ne'),
        W(640, 'orda', { orda_grunt: 7, orda_brute: 2 }, 'ne'),
      ];
      g.ai.endless = false;
    },
    hints: [
      { at: 8, text: 'Підказка: Січ (вкладка «Військо») наймає бійців. Зброя береться зі Збройні.' },
      { at: 150, text: 'Ординці йдуть з північного сходу, через броди. Мости ремонтують — «вже працюємо».' },
    ],
    check(g) { return wavesCleared(g) ? 'win' : null; },
    progress(g) {
      return [{ label: '⚔️ Хвилі відбито', cur: clampN(wavesDone(g), 3), max: 3 }];
    },
  },

  // ---------------------------------------------------------------- 3. Житомир, космічна програма
  {
    id: 'z3', name: 'Житомир: Космічна програма', city: 'Житомир',
    intro: 'Музей космонавтики імені Корольова. Справжня ракета, справжнє місто-першопроходець — і ніяких мікросхем. Місцевий гурток «Юний конструктор» вирішив: ракету будуємо з дерева, каменю й сала. Електроніки не треба, навігація — «на око, по зорях і по маршрутці».\n\nКошторис склав тендерний комітет, тож він три рази перевищений, а ракета ще й не існує. Зберіть матеріали раніше, ніж «освоять» бюджет.',
    goalText: 'Накопичити на ракету: 260 дерева, 120 каменю, 40 сала та 500 гречки.',
    newGame: { seed: 303, stock: { wood: 100, stone: 30, hrechka: 150, bread: 40, potato: 30, pitchfork: 6, bow: 3 }, peasants: 12,
               map: { forest: 0.55, rock: 0.55, water: 0.25, waste: 0.2, fertile: 0.4, ruins: 0.6,
                      plaza: { r: 6, monument: 'Макет ракети (паливо — сало)' } } },
    setup(g) {
      g.ai.waves = [
        W(240, 'raiders', { raider: 3 }, 's'),
        W(430, 'raiders', { raider: 3, raider_archer: 2 }, 'se'),
        W(640, 'orda', { orda_grunt: 5 }, 'ne'),
        W(880, 'raiders', { raider: 5, raider_archer: 2 }, 'sw'),
      ];
      g.ai.endless = false;
    },
    hints: [
      { at: 10, text: 'Підказка: сало — це паливо. Свиноферма стане першою космодромною службою.' },
      { at: 240, text: 'Каменоломню ставлять на скелі. Космос починається з каменю.' },
    ],
    check(g) {
      return stock(g, 'wood') >= 260 && stock(g, 'stone') >= 120 && stock(g, 'salo') >= 40 && stock(g, 'hrechka') >= 500 ? 'win' : null;
    },
    progress(g) {
      return [
        { label: '🪵 Корпус (дерево)', cur: stock(g, 'wood'), max: 260 },
        { label: '🪨 Стартовий стіл (камінь)', cur: stock(g, 'stone'), max: 120 },
        { label: '🥓 Паливо (сало)', cur: stock(g, 'salo'), max: 40 },
        { label: '🪙 Бюджет (гречка)', cur: stock(g, 'hrechka'), max: 500 },
      ];
    },
  },

  // ---------------------------------------------------------------- 4. Траса Київ–Житомир
  {
    id: 'tr', name: 'Траса Київ–Житомир', city: 'траса',
    intro: 'Траса Київ–Житомир. Ремонтують її так давно, що ремонт уже вважається пам\'яткою архітектури. Ділянка свіжого асфальту — п\'ять метрів, і ти стоїш просто на ній, бо далі — «об\'їзд, дякуємо за розуміння».\n\nТут же гуляють Мародери (вони як дорожники: з\'являються несподівано) і тендерна комісія Брюсселя (вони як дорожники: повільні). Відбийся від обох і знешкодь тридцять ворогів. Кошторис на це, на жаль, уже «освоєно».',
    goalText: 'Знешкодити (розбити або прогнати) 30 ворогів.',
    newGame: { seed: 404, stock: { wood: 170, stone: 100, hrechka: 280, pitchfork: 8, bow: 6, sabre: 2 }, peasants: 14,
               map: { forest: 0.45, rock: 0.45, water: 0.15, waste: 0.3, fertile: 0.3, ruins: 0.7,
                      plaza: { r: 5, monument: 'Знак «Ремонт дороги — 2012–∞»' } } },
    setup(g) {
      g.ai.waves = [
        W(210, 'raiders', { raider: 3 }, 's'),
        W(350, 'eu', { eu_knight: 2, eu_clerk: 2 }, 'w'),
        W(500, 'raiders', { raider: 4, raider_archer: 2 }, 'se'),
        W(660, 'eu', { eu_knight: 3, eu_clerk: 3 }, 'w'),
        W(820, 'raiders', { raider: 5, raider_archer: 3 }, 'sw'),
        W(980, 'eu', { eu_knight: 4, eu_clerk: 3 }, 'nw'),
        W(1140, 'raiders', { raider: 6, raider_archer: 3 }, 's'),
      ];
      g.ai.endless = false;
    },
    hints: [
      { at: 10, text: 'Підказка: лицарі повільні, але міцні. Вежі й стіни — як нова траса: довго, але надійно.' },
      { at: 300, text: 'Лист від Комісії вже в дорозі. У трьох примірниках. Через об\'їзд.' },
    ],
    check(g) { return kills(g) >= 30 ? 'win' : null; },
    progress(g) {
      return [
        { label: '⚔️ Ворогів знешкоджено', cur: clampN(kills(g), 30), max: 30 },
        { label: '🗼 Веж збудовано', cur: bcount(g, 'tower'), max: Math.max(2, bcount(g, 'tower')) },
      ];
    },
  },

  // ---------------------------------------------------------------- 5. Київ
  {
    id: 'kyiv', name: 'Київ: Майдан Незалежності', city: 'Київ',
    intro: 'Київ. Хрещатик без ліхтарів, фонтани без води, метро — тепер це просто дуже глибокий підвал із чудовою акустикою. Під Монументом Незалежності колись збиралися на все: на мітинги, на концерти, на «побачимось під стелою».\n\nЗараз на Майдані потрібна одна річ: народ. Багато людей у доброму настрої, яких не треба переконувати плакатами. Депутатські джипи тут уже ходять на конячій тязі — «економія пального». Тримай настрій і не годуй нікого обіцянками.',
    goalText: 'Мати 35 селян і тримати настрій від 65 протягом 60 секунд.',
    newGame: { seed: 505, stock: { wood: 180, stone: 80, hrechka: 300, bread: 50, potato: 40, salo: 10, pitchfork: 8, bow: 6, sabre: 2 }, peasants: 16,
               map: { forest: 0.35, rock: 0.35, water: 0.2, waste: 0.15, fertile: 0.4, ruins: 0.8, river: 'v',
                      plaza: { r: 7, monument: 'Монумент Незалежності' } } },
    setup(g) {
      g.mission.flags = { hold: 0 };
      g.ai.waves = [
        W(220, 'eu', { eu_knight: 2, eu_clerk: 2 }, 'w'),
        W(420, 'orda', { orda_grunt: 6, orda_brute: 1 }, 'ne'),
        W(620, 'raiders', { raider: 4, raider_archer: 2 }, 's'),
        W(820, 'eu', { eu_knight: 3, eu_clerk: 3 }, 'w'),
        W(1020, 'orda', { orda_grunt: 8, orda_brute: 2 }, 'n'),
      ];
      g.ai.endless = false;
    },
    hints: [
      { at: 10, text: 'Підказка: настрій тримають їжа, самогон і помірні податки. Обіцянки не рахуються.' },
      { at: 150, text: 'Різна їжа — вищий настрій. Хліб, картопля й сало — як коаліція, яка раптом працює.' },
    ],
    check(g) {
      return hold(g, g.pop.peasants >= 35 && g.pop.popularity >= 65, 60) ? 'win' : null;
    },
    progress(g) {
      return [
        { label: '🧑‍🌾 Селяни', cur: g.pop.peasants, max: 35 },
        { label: '🙂 Настрій', cur: Math.round(g.pop.popularity), max: 65 },
        { label: '⏱ Утримати', cur: heldSec(g), max: 60 },
      ];
    },
  },

  // ---------------------------------------------------------------- 6. Харків
  {
    id: 'kh', name: 'Харків: площа Свободи', city: 'Харків',
    intro: 'Харків. Площа Свободи, Держпром — гігантські конструктивістські коробки, яким усе одно, є світло чи нема. Поруч — кордон, а за кордоном Болотяна Орда, яка тримає «другу армію світу» і перший у світі парад без грошей на бензин.\n\nОрда приходить часто й густо: у них такі плани — «за три дні». Що за три дні — ніхто не пам\'ятає, але вже п\'ятий рік. Збери тисячу гречки на оборону: податки, базар і непогана торгівля на ринку «Барабашово»… тобто на твоєму Базарі.',
    goalText: 'Назбирати 900 гречки.',
    newGame: { seed: 606, stock: { wood: 180, stone: 100, hrechka: 150, bread: 40, potato: 30, pitchfork: 8, bow: 6, sabre: 2 }, peasants: 14,
               map: { forest: 0.3, rock: 0.35, water: 0.15, waste: 0.35, fertile: 0.4, ruins: 0.75,
                      plaza: { r: 7, monument: 'Макет Держпрому з арматури' } } },
    setup(g) {
      const waves = [];
      for (let i = 0; i < 9; i++) {
        const at = 220 + i * 150;
        if (i % 3 === 2) waves.push(W(at, 'raiders', { raider: 3 + i, raider_archer: 1 + Math.floor(i / 3) }, 'se'));
        else waves.push(W(at, 'orda', { orda_grunt: 4 + i, orda_brute: Math.floor(i / 3) }, i % 2 ? 'n' : 'ne'));
      }
      g.ai.waves = waves;
      g.ai.endless = false;
    },
    hints: [
      { at: 10, text: 'Підказка: Базар — продавай зайве. Високі податки дають гречку, але псують настрій.' },
      { at: 400, text: 'Орда обіцяла дійти «за три дні». Вони й досі йдуть. Вітаємо їх вилами.' },
    ],
    check(g) { return stock(g, 'hrechka') >= 900 ? 'win' : null; },
    progress(g) { return [{ label: '🪙 Гречка', cur: stock(g, 'hrechka'), max: 900 }]; },
  },

  // ---------------------------------------------------------------- 7. Львів
  {
    id: 'lviv', name: 'Львів: площа Ринок', city: 'Львів',
    intro: 'Львів. Площа Ринок, Ратуша, бруківка, що пам\'ятає все. Кава тут уже є («кава — це не електрика, це спосіб життя»), а от зарядки для кави — нема.\n\nЗ заходу, чемно й неквапно, до Львова добралася Брюссельська Комісія. Вони дуже вдячні за гостинність і вже виписали три штрафи за нестандартну форму картоплі. Тримай комори повними: армія, що йде на шлунку, ходить повільно, зате штрафи йдуть швидко.',
    goalText: 'Тримати 150 одиниць їжі (хліб, картопля, сало) протягом 90 секунд.',
    newGame: { seed: 707, stock: { wood: 200, stone: 140, hrechka: 300, bread: 40, potato: 30, pitchfork: 8, bow: 8, sabre: 3 }, peasants: 16,
               map: { forest: 0.4, rock: 0.5, water: 0.2, waste: 0.15, fertile: 0.4, ruins: 0.65,
                      plaza: { r: 7, monument: 'Ратуша (годинник чекає на батарейку)' } } },
    setup(g) {
      g.mission.flags = { hold: 0 };
      g.ai.waves = [
        W(200, 'eu', { eu_knight: 3, eu_clerk: 2 }, 'w'),
        W(380, 'eu', { eu_knight: 4, eu_clerk: 3 }, 'w'),
        W(560, 'raiders', { raider: 5, raider_archer: 3 }, 's'),
        W(740, 'eu', { eu_knight: 5, eu_clerk: 4 }, 'nw'),
        W(920, 'orda', { orda_grunt: 9, orda_brute: 2 }, 'ne'),
        W(1100, 'eu', { eu_knight: 6, eu_clerk: 4 }, 'w'),
      ];
      g.ai.endless = false;
    },
    hints: [
      { at: 10, text: 'Підказка: комора вміщує 600 їжі. Ферми, млин і пекарня — і штрафи на форму картоплі не страшні.' },
      { at: 250, text: 'Лист від Комісії: «Кількість їжі у коморі не відповідає формі D-17». Вигадай форму сам.' },
    ],
    check(g) { return hold(g, food(g) >= 150, 90) ? 'win' : null; },
    progress(g) {
      return [
        { label: '🍞🥔🥓 Їжа в коморі', cur: food(g), max: 150 },
        { label: '⏱ Утримати', cur: heldSec(g), max: 90 },
      ];
    },
  },

  // ---------------------------------------------------------------- 8. Одеса, фінал
  {
    id: 'od', name: 'Одеса: Потьомкінські сходи', city: 'Одеса',
    intro: 'Одеса. Потьомкінські сходи, море, порт, гумор, який переживе будь-яку цивілізацію. Тут ніхто нікуди не поспішає, а якщо й поспішає — то «в Одесі не поспішають, але встигають».\n\nУсі разом: Орда, Комісія й Мародери зійшлися на сходах. Не домовлялися — просто в усіх одночасно скінчилася гречка. Ліфта на сходах, звісно, нема (ніколи й не було), тож нагору потрібен план. Протримайся п\'ятнадцять хвилин і добий усіх, хто ще стоїть. Решту — вилами. І, можливо, трохи сала.',
    goalText: 'Вистояти 15 хвилин і добити всіх, хто ще стоїть.',
    newGame: { seed: 808, stock: { wood: 260, stone: 200, hrechka: 400, pitchfork: 10, bow: 8, sabre: 4, bread: 60, potato: 50 }, peasants: 18,
               map: { forest: 0.35, rock: 0.5, water: 0.35, waste: 0.15, fertile: 0.35, ruins: 0.7, river: 'h',
                      plaza: { r: 6, monument: 'Потьомкінські сходи (ліфт не працює)' } } },
    setup(g) {
      const w = [];
      const sides = { orda: ['ne', 'n'], eu: ['w', 'nw'], raiders: ['s', 'se', 'sw'] };
      for (let i = 0; i < 5; i++) {
        const at = 220 + i * 150; // 220..820
        const k = i + 1;
        w.push(W(at, 'orda', { orda_grunt: 3 + k * 2, orda_brute: Math.floor(k / 2) }, sides.orda[i % 2]));
        w.push(W(at + 45, 'eu', { eu_knight: 1 + k, eu_clerk: Math.floor(k / 2) + 1 }, sides.eu[i % 2]));
        w.push(W(at + 90, 'raiders', { raider: 2 + k, raider_archer: 1 + Math.floor(k / 2) }, sides.raiders[i % 3]));
      }
      g.ai.waves = w;
      g.ai.endless = false;
    },
    hints: [
      { at: 10, text: 'Підказка: п\'ятнадцять хвилин — це довго. Не стій, як на концерті: рухайся й будуй.' },
      { at: 450, text: 'Половина шляху пройдена. Решта — ще гірша. Але з гречкою й почуттям гумору.' },
    ],
    check(g) { return g.t >= 900 && enemies(g) === 0 ? 'win' : null; },
    progress(g) {
      return [{ label: '⏱ Хвилин вистояно', cur: Math.floor(Math.min(g.t, 900) / 60), max: 15 }];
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
  TX.applyMissionQuips(m.id); // жарти для екрана перемоги/поразки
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
  if (r === 'win') { game.over = 'win'; game.log(TX.pick(TX.WIN_LINES), 'good'); }
  else if (r === 'lose') { game.over = 'lose'; game.log(TX.pick(TX.LOSE_LINES), 'bad'); }
}
