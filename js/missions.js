// Кампанія «Без світла» (3 розділи): Житомир → збирання земель → похід на Болота, до Брюсселя й у Степ. Місії, цілі, хвилі, перемога/поразка.
// Хвилі (контракт з ai.js): game.ai.waves = [{at, faction, units:{type:n}, side?}], game.ai.endless = bool.
import * as TX from './text.js';
import { UNITS } from './config.js';
import * as unitcore from './unitcore.js';
import { isPassable } from './world.js';
import { buildEnemyBase, enemyKeeps } from './ai.js';

const K = 'Ксена Воїн', L = 'Літописець';
const S = (scene, title, speaker, text) => ({ scene, title, speaker, text });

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


// ---------- наступальні місії ----------
const enemyKeepsLeft = g => g.buildings.filter(b => b.owner === 'enemy' && b.type === 'keep' && !b.dead).length;
const enemyOf = (g, type) => g.buildings.filter(b => b.owner === 'enemy' && b.type === type && !b.dead).length;
const guardsLeft = g => g.units.filter(u => u.owner === 'enemy' && !u.dead && u.data && u.data.guard).length;
const soldiersCount = g => g.units.filter(u => u.owner === 'player' && !u.dead && u.type !== 'peasant').length;

// Стартове військо гравця біля Ставки, ближче до сторони ворога
function spawnArmy(g, roster, towards) {
  const keep = g.buildings.find(b => b.id === g.keepId);
  const cx = Math.floor(keep.x + keep.w / 2), cy = Math.floor(keep.y + keep.h / 2);
  const dx = Math.sign(towards.x - cx), dy = Math.sign(towards.y - cy);
  let n = 0;
  const used = new Set();
  for (const [type, cnt] of Object.entries(roster)) {
    for (let i = 0; i < cnt; i++) {
      let px = cx + dx * 7, py = cy + dy * 7;
      for (let k = 0; k < 60; k++) {
        const x = cx + dx * 7 + Math.round((Math.random() - 0.5) * 8), y = cy + dy * 7 + Math.round((Math.random() - 0.5) * 8);
        if (!used.has(x + ',' + y) && isPassable(g, x, y, 'player')) { px = x; py = y; break; }
      }
      used.add(px + ',' + py);
      const u = unitcore.spawnUnit(g, type, px, py, 'player');
      u.data.hold = { x: u.x, y: u.y };
      n++;
    }
  }
  return n;
}

// Загальна підготовка наступальної місії: бази + рейди + стартове військо
function setupOffense(g, bases, raids, army, home) {
  g.ai.waves = home || [];
  g.ai.endless = false;
  g.ai.baseRaids = raids || null;
  let last = null;
  for (const b of bases) {
    const spec = { ...b, x: Math.round(b.fx * g.map.w), y: Math.round(b.fy * g.map.h) };
    const k = buildEnemyBase(g, spec);
    if (k) last = k;
  }
  g.mission.flags = { total: enemyKeepsLeft(g) };
  if (last) spawnArmy(g, army, { x: last.x, y: last.y });
}

const offenseProgress = g => {
  const total = g.mission.flags?.total || 1, left = enemyKeepsLeft(g);
  return [
    { label: '🏰 Ворожих ставок знищено', cur: total - left, max: total },
    { label: '🗼 Ворожих веж лишилось', cur: enemyOf(g, 'tower'), max: Math.max(1, enemyOf(g, 'tower')) },
    { label: '🛡️ Твоє військо', cur: soldiersCount(g), max: Math.max(soldiersCount(g), 1) },
  ];
};
const offenseCheck = g => (g.t > 2 && g.mission.flags?.total && enemyKeepsLeft(g) === 0) ? 'win' : null;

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
    chapter: 'c1',
    story: [
      S('zhytomyr', 'Житомир, Майдан Корольова', L, 'Бруківка, пам’ятник і панельки, які пам’ятають кращі часи. Нова влада сидить у ставці — це шалаш із дахом, але дах хоч є.'),
      S('ksenia', 'Перший день', K, '«Починаємо з основ: дах, їжа, люди. Лісоруба — біля лісу, хати — біля ватри. Космос — потім. Хто сказав „ми вже працюємо“ — тому дам сокиру».'),
    ],
    outro: [
      S('victory', 'Хутір стоїть', K, '«Є хати, є картопля, є люди. Це вже не табір — це держава. Невелика. Зате чесна».'),
    ],
    intro: 'Житомир — космічна столиця України: звідси родом Сергій Корольов, а в місті є музей його імені. Ракети в музеї, звісно, на місці. Тільки ракета без електроніки — це просто дуже дорога труба.\n\nТи стоїш посеред Майдану Корольова: бруківка, пам\'ятник і панельки, що пам\'ятають кращі часи. Селяни кажуть, що «ми вже працюємо». Не працюють. Тому працюєш ти: нарубай дерева, збудуй хати, засій картоплю. Космос — потім.',
    goalText: 'Назбирати 250 дерева, 80 хліба й картоплі разом та мати 20 селян.',
    newGame: { seed: 101, stock: { wood: 120, bread: 25, potato: 15, hrechka: 200 }, peasants: 9,
               map: { forest: 0.55, rock: 0.35, water: 0.2, waste: 0.15, fertile: 0.35, ruins: 0.5,
                      plaza: { r: 6, monument: 'Пам’ятник Корольову' }, landmarks: ['korolev'] } },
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
      return stock(g, 'wood') >= 250 && stock(g, 'bread') + stock(g, 'potato') >= 80 && g.pop.peasants >= 20 ? 'win' : null;
    },
    progress(g) {
      return [
        { label: '🪵 Дерево', cur: stock(g, 'wood'), max: 250 },
        { label: '🍞🥔 Хліб і картопля', cur: stock(g, 'bread') + stock(g, 'potato'), max: 80 },
        { label: '🧑‍🌾 Селяни', cur: g.pop.peasants, max: 20 },
      ];
    },
  },

  // ---------------------------------------------------------------- 2. Житомир, Тетерів
  {
    id: 'z2', name: 'Житомир: броди на Тетереві', city: 'Житомир',
    chapter: 'c1',
    story: [
      S('war', 'Гості з північного сходу', L, 'З боліт повзе Орда: «друга армія світу». Першу ще шукають. Їм потрібні унітази, а ще — шість нових парадних строїв.'),
      S('ksenia', 'Броди на Тетереві', K, '«Мости ремонтують „з 2012-го“, тож залишились броди. Частокіл, вежі, вила. А хто питатиме, чому не готові — скажемо: „Ми вже працюємо“. І відкриємо вогонь».'),
    ],
    outro: [
      S('victory', 'Орду відбито', K, '«Тепер знають: у Житомирі вила — не декор. Унітази — повернути власникам. Парад — скасувати».'),
    ],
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
    chapter: 'c1',
    story: [
      S('corruption', 'Кошторис ракети', 'Депутат Кум', '«Я вже склав кошторис ракети! Він три рази перевищений, а ракети ще нема. Класика! Може, підпишете?»'),
      S('ksenia', 'Ракета з дерева й сала', K, '«Ракету будуємо з дерева, каменю й сала, а бюджет — наш, не комітетський. Кум, ваш кошторис — на розтопку. Тепло ж потрібне».'),
    ],
    outro: [
      S('victory', 'Корольов був би гордий', K, '«Ракета стоїть. Без електроніки, зате з характером. Житомир тримається — тепер подивимось на решту країни».'),
      S('march', 'Кінець розділу I', L, 'Так закінчилась Житомирська Воєводина. Попереду — дорога на Київ, і ремонт на ній ще не закінчився.'),
    ],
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
    chapter: 'c2',
    story: [
      S('march', 'Збирання земель', K, '«Київ — наступний. Але між нами траса, а на трасі ремонт. Лише один ремонт, зате вічний. Рушаємо».'),
      S('border', 'Траса Київ–Житомир', L, 'Мародери з’являються несподівано, як дорожники. Комісія з Брюсселя — повільно, як дорожники. Хоч у чомусь послідовність.'),
    ],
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
    chapter: 'c2',
    story: [
      S('city', 'Київ, Майдан Незалежності', L, 'Фонтани без води, метро — підвал з акустикою, Батьківщина-Мати стоїть зі щитом і без меча, а на горизонті — Телевежа без телебачення.'),
      S('ksenia', 'Голос народу', K, '«Тут треба одне: щоб люди були у доброму настрої. Без плакатів, без обіцянок, без Кума. Накормити, напоїти, не обманювати. Нескладно — але чомусь рідко».'),
    ],
    outro: [
      S('victory', 'Київ відгукнувся', K, '«Тримаємо настрій — це сильніше за гарматне ядро. А Телевежу ми ще ввімкнемо. Колись. Якщо Кум не продасть кабель».'),
    ],
    intro: 'Київ. Хрещатик без ліхтарів, фонтани без води, метро — тепер це просто дуже глибокий підвал із чудовою акустикою. Під Монументом Незалежності колись збиралися на все: на мітинги, на концерти, на «побачимось під стелою».\n\nЗараз на Майдані потрібна одна річ: народ. Багато людей у доброму настрої, яких не треба переконувати плакатами. Депутатські джипи тут уже ходять на конячій тязі — «економія пального». Тримай настрій і не годуй нікого обіцянками.',
    goalText: 'Мати 35 селян і тримати настрій від 65 протягом 60 секунд.',
    newGame: { seed: 505, stock: { wood: 180, stone: 80, hrechka: 300, bread: 50, potato: 40, salo: 10, pitchfork: 8, bow: 6, sabre: 2 }, peasants: 16,
               map: { forest: 0.35, rock: 0.35, water: 0.2, waste: 0.15, fertile: 0.4, ruins: 0.8, river: 'v',
                      plaza: { r: 7, monument: 'Монумент Незалежності' }, landmarks: ['rodina', 'tvtower'] } },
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
    chapter: 'c2',
    story: [
      S('border', 'Харків: Держпром', L, 'Конструктивістські коробки, яким байдуже, є світло чи нема. А за кордоном — Орда, яка обіцяє дійти «за три дні» вже п’ятий рік.'),
      S('ksenia', 'Гречка на оборону', K, '«Збираємо тисячу гречки. Базар працює, податки — помірні, самогон — у міру. А хто скаже, що це „неможливо“, — тому видам лопату».'),
    ],
    intro: 'Харків. Площа Свободи, Держпром — гігантські конструктивістські коробки, яким усе одно, є світло чи нема. Поруч — кордон, а за кордоном Болотяна Орда, яка тримає «другу армію світу» і перший у світі парад без грошей на бензин.\n\nОрда приходить часто й густо: у них такі плани — «за три дні». Що за три дні — ніхто не пам\'ятає, але вже п\'ятий рік. Збери тисячу гречки на оборону: податки, базар і непогана торгівля на ринку «Барабашово»… тобто на твоєму Базарі.',
    goalText: 'Назбирати 900 гречки.',
    newGame: { seed: 606, stock: { wood: 180, stone: 100, hrechka: 150, bread: 40, potato: 30, pitchfork: 8, bow: 6, sabre: 2 }, peasants: 14,
               map: { forest: 0.3, rock: 0.35, water: 0.15, waste: 0.35, fertile: 0.4, ruins: 0.75,
                      plaza: { r: 7, monument: 'Макет Держпрому з арматури' }, landmarks: ['derzhprom'] } },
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

  // ---------------------------------------------------------------- Дніпро: Стадіон
  {
    id: 'dn', name: 'Дніпро: стадіон без матчів', city: 'Дніпро', chapter: 'c2',
    story: [
      S('city', 'Дніпро, стадіон', L, 'Стадіон без матчів з 2030-го: газон — бур’ян, табло — мовчить, судді — у відрядженні. Зате трибуни ідеально підходять для оборони.'),
      S('ksenia', 'Збірна хутора', K, '«Для оборони нам потрібні не вболівальники, а гравці. Вісім бійців у строю й чисті ворота. Рахунок — не обговорюється».'),
    ],
    outro: [
      S('victory', 'Рахунок: наші', K, '«Кубок — не потрібен, але трибуни тепер наші. Далі — Львів. Кава там, кажуть, ще є».'),
    ],
    intro: 'Дніпро. Стадіон на лівому березі стоїть мовчки: табло не світиться, суддя не свистить, а команди з 2030 року грають лише у «виживання». Трибуни — готовий амфітеатр оборони.\n\nХвиля за хвилею до міста йдуть усі, кому лінь була домовлятись. Склади збірну: щонайменше вісім воїнів у строю — і жодного пропущеного м\'яча. Тобто ворога.',
    goalText: 'Відбити 6 хвиль і мати щонайменше 8 воїнів у строю.',
    newGame: { seed: 909, stock: { wood: 200, stone: 140, hrechka: 320, bread: 40, potato: 30, pitchfork: 10, bow: 8, sabre: 3 }, peasants: 16,
               map: { forest: 0.35, rock: 0.4, water: 0.25, waste: 0.2, fertile: 0.4, ruins: 0.65, river: 'h',
                      plaza: { r: 6, monument: 'Табло (показує 0:0 з 2030-го)' }, landmarks: ['stadium'] } },
    setup(g) {
      g.ai.waves = [
        W(220, 'orda', { orda_grunt: 6, orda_brute: 1 }, 'ne'),
        W(400, 'raiders', { raider: 4, raider_archer: 3 }, 's'),
        W(580, 'eu', { eu_knight: 3, eu_clerk: 3 }, 'w'),
        W(760, 'orda', { orda_grunt: 9, orda_brute: 2 }, 'n'),
        W(940, 'raiders', { raider: 6, raider_archer: 3 }, 'se'),
        W(1120, 'eu', { eu_knight: 5, eu_clerk: 4 }, 'nw'),
      ];
      g.ai.endless = false;
    },
    hints: [
      { at: 10, text: 'Підказка: Січ і Збройня — основа збірної. Вісім воїнів — мінімум для перемоги.' },
      { at: 300, text: 'Трибуни не стріляють. Вежі — стріляють. Вибір очевидний.' },
    ],
    check(g) { return wavesCleared(g) && soldiersCount(g) >= 8 ? 'win' : null; },
    progress(g) {
      return [
        { label: '⚔️ Хвилі відбито', cur: clampN(wavesDone(g), 6), max: 6 },
        { label: '🛡️ Воїнів у строю', cur: clampN(soldiersCount(g), 8), max: 8 },
      ];
    },
  },

  // ---------------------------------------------------------------- 7. Львів
  {
    id: 'lviv', name: 'Львів: площа Ринок', city: 'Львів',
    chapter: 'c2',
    story: [
      S('city', 'Львів, площа Ринок', L, 'Ратуша, бруківка і кава. Кава — не електрика, а спосіб життя. Але з заходу прийшла Комісія зі штрафами за форму картоплі.'),
      S('ksenia', 'Форма D-17', K, '«Їхня зброя — довідки. Наша — їжа. Тримайте комори повними, а я напишу відповідь: „Картопля — вільна, форма — теж“».'),
    ],
    intro: 'Львів. Площа Ринок, Ратуша, бруківка, що пам\'ятає все. Кава тут уже є («кава — це не електрика, це спосіб життя»), а от зарядки для кави — нема.\n\nЗ заходу, чемно й неквапно, до Львова добралася Брюссельська Комісія. Вони дуже вдячні за гостинність і вже виписали три штрафи за нестандартну форму картоплі. Тримай комори повними: армія, що йде на шлунку, ходить повільно, зате штрафи йдуть швидко.',
    goalText: 'Тримати 150 одиниць їжі (хліб, картопля, сало) протягом 90 секунд.',
    newGame: { seed: 707, stock: { wood: 200, stone: 140, hrechka: 300, bread: 40, potato: 30, pitchfork: 8, bow: 8, sabre: 3 }, peasants: 16,
               map: { forest: 0.4, rock: 0.5, water: 0.2, waste: 0.15, fertile: 0.4, ruins: 0.65,
                      plaza: { r: 7, monument: 'Ратуша (годинник чекає на батарейку)' }, landmarks: ['opera'] } },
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
    chapter: 'c2',
    story: [
      S('city', 'Одеса, Потьомкінські сходи', L, 'Тут ніхто нікуди не поспішає, а встигають усі. На сходах зійшлись Орда, Комісія й Мародери — вони не домовлялись, просто в усіх закінчилась гречка.'),
      S('ksenia', 'Остання оборона', K, '«П’ятнадцять хвилин. Ліфта нема — ніколи й не було. Решту — вилами, а настрій — салом. Рівняйсь!»'),
    ],
    outro: [
      S('victory', 'Україна об’єднана', K, '«Усі міста — з нами, і в усіх — світла нема, зате є ми. А тепер — похід. Вони ходили до нас у гості, час віддати візит».'),
      S('march', 'Кінець розділу II', L, 'Так збирались землі. Попереду — Болото, Брюссель і Степ. Прийом гостей закінчено, починається візит ввічливості.'),
    ],
    intro: 'Одеса. Потьомкінські сходи, море, порт, гумор, який переживе будь-яку цивілізацію. Тут ніхто нікуди не поспішає, а якщо й поспішає — то «в Одесі не поспішають, але встигають».\n\nУсі разом: Орда, Комісія й Мародери зійшлися на сходах. Не домовлялися — просто в усіх одночасно скінчилася гречка. Ліфта на сходах, звісно, нема (ніколи й не було), тож нагору потрібен план. Протримайся п\'ятнадцять хвилин і добий усіх, хто ще стоїть. Решту — вилами. І, можливо, трохи сала.',
    goalText: 'Вистояти 15 хвилин і добити всіх, хто ще стоїть.',
    newGame: { seed: 808, stock: { wood: 260, stone: 200, hrechka: 400, pitchfork: 10, bow: 8, sabre: 4, bread: 60, potato: 50 }, peasants: 18,
               map: { forest: 0.35, rock: 0.5, water: 0.35, waste: 0.15, fertile: 0.35, ruins: 0.7, river: 'h',
                      plaza: { r: 6, monument: 'Потьомкінські сходи (ліфт не працює)' }, landmarks: ['potemkin'] } },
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
  // ================================================================ РОЗДІЛ III. ПОХІД
  // ---------------------------------------------------------------- Болота: Штаб Орди
  {
    id: 'sw', name: 'Болота: Штаб Орди', city: 'Болота', chapter: 'c3', offensive: true,
    story: [
      S('swamp', 'Болота', L, 'Там, де закінчується асфальт, починається Орда. Штаб — на сухому острові серед трясовини: частокіл, вежі й комендант, який обіцяє дійти «за три дні».'),
      S('ksenia', 'Візит ввічливості', K, '«Збираємо Січ, кують вила, шаблі — й виступаємо. Вежі — не страшно, вежі — просто великі пні. Штаб Орди треба знести. А унітази — повернути власникам».'),
      S('swamp', 'Увага', L, 'Орда теж не сидить: із Штабу час від часу виходять загони «за три дні». Тримай оборону вдома — і вперед.'),
    ],
    outro: [
      S('victory', 'Штаб Орди — в болоті', K, '«Парад скасовано, комендант пішов по воду. Орда знає: наступного разу ми прийдемо вдруге. Далі — Брюссель».'),
    ],
    intro: 'Болота. Тут колись була траса, тепер — трясовина з характером. Орда оселилась на сухому острові серед багнюки й називає це «стратегічною глибиною».\n\nТвоя мета — Штаб Орди: частокіл, вежі та гарнізон з ординців. Збери військо (Січ, вила, шаблі), дійди до острова й знищ Штаб. Орда, зі свого боку, час від часу висилає рейди — «за три дні», але вже реально.',
    goalText: 'Знищити Штаб Орди на північному сході карти.',
    newGame: { seed: 1101, stock: { wood: 300, stone: 200, hrechka: 450, bread: 60, potato: 50, pitchfork: 14, bow: 10, sabre: 6 }, peasants: 18,
               map: { w: 110, h: 80, forest: 0.4, rock: 0.4, water: 0.35, waste: 0.5, fertile: 0.3, ruins: 0.4 } },
    setup(g) {
      setupOffense(g, [
        { fx: 0.8, fy: 0.25, faction: 'orda', name: 'Штаб Орди', tag: 'sw', wall: 'palisade', towers: 3, barracks: 2, keepHpMul: 4,
          fallMsg: 'Парад скасовано остаточно — навіть «за три дні».',
          guards: { orda_grunt: 10, orda_brute: 3 }, guardR: 9 },
      ], { first: 300, every: 170, faction: 'orda', units: { orda_grunt: 4 }, grow: 0.5, cap: 12 },
      { vylonosets: 6, luchnyk: 4, kozak: 2 },
      [W(520, 'raiders', { raider: 3 }, 's')]);
    },
    hints: [
      { at: 10, text: 'Підказка: Січ — і наймай бійців. Штаб Орди — на північному сході. Вежі б’ють по всьому, що рухається. Ти рухаєшся.' },
      { at: 240, text: 'Військо виходить на контакт? Тапни на Штаб Орди, коли вистачить сил. Вежі спершу — вони дратують.' },
    ],
    check: offenseCheck, progress: offenseProgress,
  },

  // ---------------------------------------------------------------- Брюссель: Комісія
  {
    id: 'br', name: 'Брюссель: фортеця Комісії', city: 'Брюссель', chapter: 'c3', offensive: true,
    story: [
      S('brussels', 'Брюссель', L, 'Велична кам’яна споруда, обкладена довідками. Кожна цегла має печатку, кожна печатка — підпис, кожен підпис — три примірники.'),
      S('ksenia', 'Лист від Ксени', K, '«Шановна Комісіє! Ваш захід з форми D-17 розглянуто. Відповідаємо одразу: вилами, шаблями й луками. Вхід — через пролом у стіні. Печатку не забудьте».'),
      S('brussels', 'Тим часом у Комісії', 'Чиновник з Брюсселя', '«Нам повідомили про вторгнення. Просимо заповнити форму вторгнення… у трьох примірниках. Також перенести на після обіду».'),
    ],
    outro: [
      S('victory', 'Комісія розглянула', K, '«Ваша капітуляція прийнята. Заповнювати нічого не треба — я за вас підписала. У трьох примірниках».'),
    ],
    intro: 'Брюссель: фортеця Комісії. Кам\'яні стіни, вежі, лицарі й клерки — у цієї Комісії сила не в зброї, а в довідках. Усе одно треба штурмувати: «Комісія» — штаб, звідки приходили всі ті листи.\n\nПроти кам\'яних стін потрібні шаблі та терпіння. Лицарі міцні й повільні, клерки стріляють здалеку. Збери облогове військо — і здай їм формуляр капітуляції, усно.',
    goalText: 'Захопити (знищити) Комісію на заході карти.',
    newGame: { seed: 1102, stock: { wood: 320, stone: 260, hrechka: 520, bread: 70, potato: 60, pitchfork: 12, bow: 12, sabre: 8 }, peasants: 20,
               map: { w: 110, h: 80, forest: 0.4, rock: 0.45, water: 0.2, waste: 0.15, fertile: 0.35, ruins: 0.5 } },
    setup(g) {
      setupOffense(g, [
        { fx: 0.18, fy: 0.55, faction: 'eu', name: 'Комісія', tag: 'br', wall: 'wall', towers: 4, barracks: 2, keepHpMul: 4,
          fallMsg: 'Печатку розбито, формуляри розвіяв вітер. Комісія просить розглянути її капітуляцію протягом 6 місяців.',
          guards: { eu_knight: 8, eu_clerk: 6 }, guardR: 10 },
      ], { first: 330, every: 190, faction: 'eu', units: { eu_knight: 2, eu_clerk: 2 }, grow: 0.5, cap: 12 },
      { vylonosets: 6, luchnyk: 5, kozak: 4 },
      [W(480, 'raiders', { raider: 3, raider_archer: 2 }, 's')]);
    },
    hints: [
      { at: 10, text: 'Підказка: Комісія — на заході. Кам’яні стіни міцніші за частокіл — шаблі й терпіння.' },
      { at: 300, text: 'Лист від Комісії: «Ваша атака отримана, розглядається, відхилена». Що ж, наступний лист — вилами.' },
    ],
    check: offenseCheck, progress: offenseProgress,
  },

  // ---------------------------------------------------------------- Степ: Кубло мародерів
  {
    id: 'sp', name: 'Степ: Кубло мародерів', city: 'Степ', chapter: 'c3', offensive: true,
    story: [
      S('steppe', 'Степ', L, 'Рівна пустка до обрію, а посеред неї — Кубло: вози, частокіл і лише одне правило — «що погано лежить, те вже лежить у нас».'),
      S('ksenia', 'Повернути своє', K, '«Мародери забрали з комор і хліб, і гречку, і нерви. Повертаємо все, що можна, і виселяємо всіх, кого можна. Швидко — вони теж швидкі».'),
    ],
    outro: [
      S('victory', 'Степ порожній', K, '«Кубло зруйноване. Мародери розбіглись по кущах — безкоштовно. Лишилось одне діло. Останнє».'),
    ],
    intro: 'Степ. Рівнина без межі, вітер, ковила — і Кубло мародерів посередині, як прищ на карті. Звідси виходять усі ті, хто «щось взяв і втік».\n\nМародери швидкі: рейди з Кубла приходять часто й малими групами. Тримай варту вдома — і не марнуй часу: Кубло на півдні, а гречка сама себе не поверне.',
    goalText: 'Знищити Кубло мародерів на півдні карти.',
    newGame: { seed: 1103, stock: { wood: 320, stone: 240, hrechka: 560, bread: 70, potato: 60, pitchfork: 12, bow: 14, sabre: 8 }, peasants: 20,
               map: { w: 110, h: 80, forest: 0.2, rock: 0.3, water: 0.1, waste: 0.5, fertile: 0.3, ruins: 0.25 } },
    setup(g) {
      setupOffense(g, [
        { fx: 0.7, fy: 0.84, faction: 'raiders', name: 'Кубло мародерів', tag: 'sp', wall: 'palisade', towers: 3, barracks: 2, keepHpMul: 3,
          fallMsg: 'Кубло розкидано. Усе награбоване — повернути законним власникам, акт підписаний усно.',
          guards: { raider: 10, raider_archer: 6 }, guardR: 10 },
      ], { first: 240, every: 130, faction: 'raiders', units: { raider: 3, raider_archer: 1 }, grow: 0.5, cap: 14 },
      { vylonosets: 4, luchnyk: 6, kozak: 4 },
      [W(520, 'orda', { orda_grunt: 6, orda_brute: 1 }, 'ne')]);
    },
    hints: [
      { at: 10, text: 'Підказка: Кубло — на півдні. Мародери швидкі, але тендітні. Лучники й вежі — твої друзі.' },
      { at: 260, text: 'Мародери вже їдуть. Тримай склад під вартою — у них свій «логістичний підхід».' },
    ],
    check: offenseCheck, progress: offenseProgress,
  },

  // ---------------------------------------------------------------- Фінал
  {
    id: 'fin', name: 'Фінал: Трикутник', city: 'Усі землі', chapter: 'c3', offensive: true,
    story: [
      S('border', 'Три фортеці', L, 'Орда на північному сході, Комісія на заході, Мародери на півдні. Вони так і не домовились, але жодне Кубло не відмовиться від допомоги сусіда.'),
      S('ksenia', 'Остання кампанія', K, '«Усі три — і до вечері. Хто хоче поспівчувати — нехай співчуває письмово, в трьох примірниках. Рівняйсь!»'),
    ],
    outro: [
      S('victory', 'Кінець війни', K, '«Болото затихло, Комісія заповнила форму, Степ — порожній. Світла нема, гречка є. Здається, ми виграли».'),
      S('feast', 'Борщ', K, '«Столи — надвір! Кум, не ховайся: тобі теж налито. Але декларацію принеси». Гетьмана-Втікача теж запросили — але він, як завжди, десь у відрядженні.'),
    ],
    intro: 'Фінал. Усі три вороги відбудували укріплення і сидять у своїх фортецях: Орда — на північному сході, Комісія — на заході, Мародери — на півдні. Усі троє слухають одне радіо — те, якого нема.\n\nЗбери сили й знищ усі три ставки — Штаб Орди, Комісію й Кубло мародерів. Рейди йтимуть з усіх трьох. Швидкість — на твоєму боці, терпіння — в твоєму обозі.',
    goalText: 'Знищити усі три ворожі ставки: Штаб Орди, Комісію й Кубло мародерів.',
    newGame: { seed: 1104, stock: { wood: 400, stone: 320, hrechka: 800, bread: 90, potato: 80, salo: 20, pitchfork: 16, bow: 16, sabre: 12 }, peasants: 24,
               map: { w: 110, h: 80, forest: 0.35, rock: 0.4, water: 0.2, waste: 0.3, fertile: 0.35, ruins: 0.4 } },
    setup(g) {
      setupOffense(g, [
        { fx: 0.82, fy: 0.2, faction: 'orda', name: 'Штаб Орди', tag: 'fin_o', wall: 'palisade', towers: 2, barracks: 1, keepHpMul: 2.5,
          fallMsg: 'Парад скасовано. Навічно.', guards: { orda_grunt: 7, orda_brute: 2 }, guardR: 9 },
        { fx: 0.17, fy: 0.6, faction: 'eu', name: 'Комісія', tag: 'fin_e', wall: 'wall', towers: 3, barracks: 1, keepHpMul: 3,
          fallMsg: 'Печатку розбито, формуляри — на вітер.', guards: { eu_knight: 5, eu_clerk: 4 }, guardR: 9 },
        { fx: 0.62, fy: 0.85, faction: 'raiders', name: 'Кубло мародерів', tag: 'fin_r', wall: 'palisade', towers: 2, barracks: 1, keepHpMul: 2.5,
          fallMsg: 'Кубло розкидано.', guards: { raider: 7, raider_archer: 4 }, guardR: 9 },
      ], { first: 360, every: 200, units: { orda_grunt: 2 },
           byFaction: { orda: { orda_grunt: 3 }, eu: { eu_knight: 1, eu_clerk: 2 }, raiders: { raider: 2, raider_archer: 1 } },
           grow: 0.3, cap: 14 },
      { vylonosets: 8, luchnyk: 6, kozak: 6 }, []);
    },
    hints: [
      { at: 10, text: 'Підказка: три ставки — три напрями. Спершу — найближчу, але найкраще — всі разом.' },
      { at: 400, text: 'Тримай оборону: рейди йдуть з усіх трьох. Вежі вдома — найкращий резервний план.' },
    ],
    check: offenseCheck, progress: offenseProgress,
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
