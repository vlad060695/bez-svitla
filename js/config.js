// Усі ігрові дані. Баланс міняємо тут.

export const TILE = 32; // базовий розмір клітинки в пікселях (при zoom=1)

export const RESOURCES = {
  wood:      { name: 'Дерево',   icon: '🪵', food: false },
  stone:     { name: 'Камінь',   icon: '🪨', food: false },
  wheat:     { name: 'Зерно',    icon: '🌾', food: false },
  flour:     { name: 'Борошно',  icon: '🥡', food: false },
  bread:     { name: 'Хліб',     icon: '🍞', food: true },
  potato:    { name: 'Картопля', icon: '🥔', food: true },
  salo:      { name: 'Сало',     icon: '🥓', food: true },
  samohon:   { name: 'Самогон',  icon: '🍶', food: false },
  hrechka:   { name: 'Гречка',   icon: '🪙', food: false },
  pitchfork: { name: 'Вила',     icon: '🔱', food: false },
  bow:       { name: 'Луки',     icon: '🏹', food: false },
  sabre:     { name: 'Шаблі',    icon: '🗡️', food: false },
};

// Де зберігається ресурс: 'store' = Склад, 'granary' = Комора, 'armory' = Збройня
export const STORAGE_OF = {
  wood: 'store', stone: 'store', wheat: 'store', flour: 'store', samohon: 'store',
  bread: 'granary', potato: 'granary', salo: 'granary',
  pitchfork: 'armory', bow: 'armory', sabre: 'armory',
  hrechka: 'keep',
};

export const START_STOCK = {
  wood: 120, stone: 40, wheat: 0, flour: 0, bread: 40, potato: 30, salo: 0,
  samohon: 0, hrechka: 200, pitchfork: 4, bow: 2, sabre: 0,
};

// ================= ECONOMY =================
// Місткість: на кожну будівлю цього виду (сума всіх ресурсів, що там зберігаються)
export const STORAGE_CAP = { store: 1000, granary: 600, armory: 150 };
// produces: {res, n, every(сек), from?: {res:n}, terrain?: T.* яку клітинку треба поруч/під}
export const BUILDINGS = {
  // --- Хутір ---
  keep:      { name: 'Ставка Главнокомандуючої', w: 3, h: 3, cost: {}, hp: 1500, workers: 0, category: null,
               desc: 'Тут сидить Ксена Воїн і веде облік усього: від вил до відкатів (останніх — нуль). Втратиш Ставку — гра закінчиться.' },
  campfire:  { name: 'Ватра', w: 1, h: 1, cost: {}, hp: 200, workers: 0, category: null,
               desc: 'Тут збираються безробітні. Співають про електрику й про «вже працюємо».' },
  store:     { name: 'Склад', w: 2, h: 2, cost: { wood: 10 }, hp: 300, workers: 0, category: 'hutir',
               desc: 'Дерево, камінь, зерно, самогон. Відкатів тут не зберігають.' },
  granary:   { name: 'Комора', w: 2, h: 2, cost: { wood: 15 }, hp: 300, workers: 0, category: 'hutir',
               desc: 'Хліб, картопля, сало. Охороняється суворіше за декларацію.' },
  hata:      { name: 'Хата', w: 2, h: 2, cost: { wood: 8 }, hp: 200, workers: 0, category: 'hutir',
               housing: 8, desc: '+8 місць для селян. Вайфаю немає, а от панельний шарм є.' },
  woodcutter:{ name: 'Лісоруб', w: 1, h: 1, cost: { wood: 3 }, hp: 150, workers: 1, category: 'hutir',
               gather: { res: 'wood', terrain: 'forest', n: 6, work: 4 },
               desc: 'Рубає ліс. Бензопили немає — є характер і сокира.' },
  quarry:    { name: 'Каменоломня', w: 2, h: 2, cost: { wood: 20 }, hp: 250, workers: 2, category: 'hutir',
               needsTerrain: 'rock', produces: { res: 'stone', n: 4, every: 12 },
               desc: 'Ставиться на скелі. Кайло — новий iPhone, і воно навіть не розряджається.' },
  tavern:    { name: 'Шинок', w: 2, h: 2, cost: { wood: 20, hrechka: 20 }, hp: 250, workers: 1, category: 'hutir',
               consumes: { res: 'samohon', n: 1, every: 15 },
               desc: 'Самогон піднімає настрій. І тиск. І хор «Реве та стогне».' },
  market:    { name: 'Базар', w: 3, h: 3, cost: { wood: 30 }, hp: 300, workers: 0, category: 'hutir',
               desc: 'Купити/продати за гречку. Тендер не потрібен, торг — обов\'язковий.' },

  // --- Їжа ---
  wheatfarm: { name: 'Пшеничне поле', w: 3, h: 3, cost: { wood: 15 }, hp: 120, workers: 1, category: 'food',
               produces: { res: 'wheat', n: 8, every: 20 }, fertileBonus: true,
               desc: 'Зерно для млина і самогонної.' },
  potatofarm:{ name: 'Картопляне поле', w: 3, h: 3, cost: { wood: 10 }, hp: 120, workers: 1, category: 'food',
               produces: { res: 'potato', n: 8, every: 16 }, fertileBonus: true,
               desc: 'Друга валюта України після гречки. Не оподатковується (поки що).' },
  pigfarm:   { name: 'Свиноферма', w: 3, h: 3, cost: { wood: 20 }, hp: 150, workers: 1, category: 'food',
               produces: { res: 'salo', n: 5, every: 22 },
               desc: 'Сало — стратегічний резерв нації. Охороняє кум.' },
  mill:      { name: 'Млин', w: 2, h: 2, cost: { wood: 20 }, hp: 200, workers: 1, category: 'food',
               produces: { res: 'flour', n: 3, every: 12, from: { wheat: 3 } },
               desc: 'Вітряк. Єдина електростанція, що лишилась (майже). Тарифи не змінюються.' },
  bakery:    { name: 'Пекарня', w: 2, h: 2, cost: { wood: 10 }, hp: 150, workers: 1, category: 'food',
               produces: { res: 'bread', n: 5, every: 14, from: { flour: 2 } },
               desc: 'Борошно → хліб. Без націнки, без кума, без акцизу.' },
  distillery:{ name: 'Самогонна', w: 2, h: 2, cost: { wood: 15 }, hp: 150, workers: 1, category: 'food',
               produces: { res: 'samohon', n: 2, every: 16, from: { wheat: 2 } },
               desc: 'Апарат дідуся пережив апокаліпсис. Дідусь теж, і пишається цим.' },

  // --- Ремесла / Військо ---
  armory:    { name: 'Збройня', w: 2, h: 2, cost: { wood: 15 }, hp: 300, workers: 0, category: 'army',
               desc: 'Зберігає вила, луки й шаблі.' },
  forkmaker: { name: 'Кузня вил', w: 2, h: 2, cost: { wood: 20, hrechka: 10 }, hp: 200, workers: 1, category: 'army',
               produces: { res: 'pitchfork', n: 1, every: 15, from: { wood: 2 } },
               desc: 'Вила: класика народного спротиву. Сертифікат якості — усмішка ковалів.' },
  bowyer:    { name: 'Майстерня луків', w: 2, h: 2, cost: { wood: 20, hrechka: 20 }, hp: 200, workers: 1, category: 'army',
               produces: { res: 'bow', n: 1, every: 18, from: { wood: 2 } },
               desc: 'Тятива з колишніх зарядних кабелів. Нарешті вони не обриваються.' },
  sabresmith:{ name: 'Шабельня', w: 2, h: 2, cost: { wood: 20, stone: 10, hrechka: 30 }, hp: 200, workers: 1, category: 'army',
               produces: { res: 'sabre', n: 1, every: 24, from: { stone: 2 } },
               desc: 'Кує шаблі з арматури. Арматура — та сама, що «пішла» з ремонту мосту.' },
  barracks:  { name: 'Січ', w: 3, h: 3, cost: { stone: 15, wood: 10 }, hp: 500, workers: 0, category: 'army',
               desc: 'Наймай військо: селянин + зброя + гречка. Зарплата — вчасно, що вже дивина.' },

  // --- Оборона ---
  wall:      { name: 'Стіна', w: 1, h: 1, cost: { stone: 2 }, hp: 400, workers: 0, category: 'defense', wall: true,
               desc: 'Кам\'яний паркан підвищеної переконливості. Без тендеру й без дірок у кошторисі.' },
  palisade:  { name: 'Частокіл', w: 1, h: 1, cost: { wood: 2 }, hp: 160, workers: 0, category: 'defense', wall: true,
               desc: 'Дешево і сердито. Як будь-яка народна ініціатива.' },
  gate:      { name: 'Ворота', w: 1, h: 1, cost: { stone: 6 }, hp: 600, workers: 0, category: 'defense', wall: true, gate: true,
               desc: 'Свої проходять, чужі — стукають. Черги не буде: ми не ДАІ.' },
  tower:     { name: 'Вежа', w: 2, h: 2, cost: { stone: 20 }, hp: 800, workers: 0, category: 'defense',
               shoots: { range: 7, dmg: 10, every: 1.6 },
               desc: 'Стріляє сама. Ну, майже сама — з лучником усередині.' },
};

export const BUILD_CATEGORIES = [
  { id: 'hutir',   name: 'Хутір' },
  { id: 'food',    name: 'Їжа' },
  { id: 'army',    name: 'Військо' },
  { id: 'defense', name: 'Оборона' },
];

// Податки: рівень → гречка за селянина за хвилину, вплив на настрій/хв
export const TAX_LEVELS = [
  { level: -2, name: 'Роздаємо гречку', perPeasant: -0.6, mood: +6 },
  { level: -1, name: 'Трохи роздаємо',  perPeasant: -0.3, mood: +3 },
  { level: 0,  name: 'Без податків',    perPeasant: 0,    mood: +1 },
  { level: 1,  name: 'Помірні',         perPeasant: 0.4,  mood: -2 },
  { level: 2,  name: 'Високі',          perPeasant: 0.8,  mood: -5 },
  { level: 3,  name: 'Як до апокаліпсису', perPeasant: 1.2, mood: -9 },
];

// Пайки: множник споживання їжі та вплив на настрій/хв
export const RATIONS = [
  { level: 0, name: 'Без їжі',   eat: 0,   mood: -10 },
  { level: 1, name: 'Половинний', eat: 0.5, mood: -3 },
  { level: 2, name: 'Звичайний', eat: 1,   mood: +1 },
  { level: 3, name: 'Подвійний', eat: 2,   mood: +5 },
];

// ================= WAR =================
// hire: що потрібно, щоб найняти в Січі
export const UNITS = {
  peasant:   { name: 'Селянин',    hp: 30,  speed: 2.2, dmg: 0,  range: 0,   cd: 1,   owner: 'player' },
  vylonosets:{ name: 'Вилоносець', hp: 70,  speed: 2.0, dmg: 9,  range: 1.2, cd: 1.0, hire: { pitchfork: 1, hrechka: 8 } },
  luchnyk:   { name: 'Лучник',     hp: 45,  speed: 2.0, dmg: 7,  range: 6,   cd: 1.4, hire: { bow: 1, hrechka: 12 }, ranged: true },
  kozak:     { name: 'Козак',      hp: 140, speed: 2.4, dmg: 18, range: 1.2, cd: 0.9, hire: { sabre: 1, hrechka: 25 } },

  orda_grunt:   { name: 'Ординець',          hp: 40,  speed: 1.9, dmg: 6,  range: 1.2, cd: 1.1, faction: 'orda' },
  orda_brute:   { name: 'Унітазокрад',       hp: 90,  speed: 1.6, dmg: 12, range: 1.2, cd: 1.2, faction: 'orda', loves: 'toilets' },
  eu_knight:    { name: 'Регламентний лицар', hp: 160, speed: 1.3, dmg: 15, range: 1.2, cd: 1.3, faction: 'eu' },
  eu_clerk:     { name: 'Клерк-арбалетник',  hp: 50,  speed: 1.5, dmg: 9,  range: 6,   cd: 2.0, faction: 'eu', ranged: true },
  raider:       { name: 'Мародер',           hp: 55,  speed: 2.8, dmg: 8,  range: 1.2, cd: 0.9, faction: 'raiders' },
  raider_archer:{ name: 'Мародер з рогаткою', hp: 40,  speed: 2.6, dmg: 6,  range: 5,   cd: 1.3, faction: 'raiders', ranged: true },
};

export const FACTIONS = {
  orda:    { name: 'Болотяна Орда',        color: '#7a5a3a', side: 'ne',
             units: ['orda_grunt', 'orda_brute'] },
  eu:      { name: 'Брюссельська Комісія', color: '#2b4fa8', side: 'w',
             units: ['eu_knight', 'eu_clerk'] },
  raiders: { name: 'Степові Мародери',     color: '#a83b2b', side: 's',
             units: ['raider', 'raider_archer'] },
};

// ================= UI =================
export const PLAYER_COLOR = '#f2c230'; // жовто-синій
export const PLAYER_COLOR2 = '#2a5db0';

// ================= DIFFICULTY =================
// 'easy' — для спокійної гри (ворог б'є слабше, наші — сильніше), 'normal' — як задумано.
const DIFF_KEY = 'bez_svitla_diff';
export const DIFFS = {
  easy:   { name: 'Легко',      toPlayer: 0.6, toEnemy: 1.35 },
  normal: { name: 'Нормально',  toPlayer: 1,   toEnemy: 1 },
};
export function getDifficulty() {
  try { const v = localStorage.getItem(DIFF_KEY); if (v && DIFFS[v]) return v; } catch (e) {}
  return 'easy';
}
export function setDifficulty(v) { try { localStorage.setItem(DIFF_KEY, v); } catch (e) {} }
