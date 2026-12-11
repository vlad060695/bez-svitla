// Випадкові події, діалоги та сатира. Усі персонажі ВИГАДАНІ.
// Модуль імпортується і в Node (без DOM): UI реєструє обробники через setDialogHandler().
// Стан зберігається в game.events (JSON): { next, quoteT, last, cd:{}, pending:[], n }.
import { RESOURCES, STORAGE_OF } from './config.js';
import * as economy from './economy.js';
import * as unitcore from './unitcore.js';

// ---------- обробники UI ----------
let dialogFn = null, quoteFn = null;
export function setDialogHandler(dialog, quote) { dialogFn = dialog || null; quoteFn = quote || null; }

// ---------- вигадані персонажі ----------
export const CAST = {
  hetman:  { name: 'Гетьман-Втікач',          portrait: '🏃‍♂️' },
  bee:     { name: 'Пасічник',                 portrait: '🐝' },
  potuzh:  { name: 'Потужний Гетьман',        portrait: '💪' },
  ksena:   { name: 'Ксена Воїн',               portrait: '👩‍✈️' },
  kum:     { name: 'Депутат Кум',              portrait: '🎩' },
  tck:     { name: 'Капітан ТЦК',              portrait: '🚐' },
  eu:      { name: 'Чиновник з Брюсселя',      portrait: '📎' },
  horde:   { name: 'Агітатор Орди',            portrait: '📢' },
  rail:    { name: 'Дрезинист Укрзалізниці',   portrait: '🚂' },
};
const who = k => ({ speaker: CAST[k].name, portrait: CAST[k].portrait });

// ---------- утиліти ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const stock = (g, r) => g.stock[r] || 0;
const canPay = (g, cost) => !cost || Object.entries(cost).every(([r, n]) => stock(g, r) >= n);
function pay(g, cost) { if (cost) for (const r in cost) g.stock[r] = Math.max(0, stock(g, r) - cost[r]); }
// видати ресурс з урахуванням місткості складу
function give(g, res, n) {
  const kind = STORAGE_OF[res] || 'store';
  const room = Math.max(0, economy.storageCap(g, kind) - economy.storageUsed(g, kind));
  const k = Math.max(0, Math.min(n, room));
  g.stock[res] = stock(g, res) + k;
  return k;
}
function lose(g, res, n) { const k = Math.min(n, stock(g, res)); g.stock[res] = stock(g, res) - k; return k; }
function mood(g, d) { g.pop.popularity = Math.max(0, Math.min(100, (g.pop.popularity ?? 60) + d)); }
const idlePeasants = g => g.units.filter(u => !u.dead && u.owner === 'player' && u.type === 'peasant' && u.job === null);
const peasantCount = g => g.units.reduce((n, u) => n + (!u.dead && u.owner === 'player' && u.type === 'peasant' ? 1 : 0), 0);
const soldiers = g => g.units.filter(u => !u.dead && u.owner === 'player' && u.type !== 'peasant');
const countB = (g, t) => g.buildings.reduce((n, b) => n + (b.owner === 'player' && b.type === t ? 1 : 0), 0);
const foodSum = g => stock(g, 'bread') + stock(g, 'potato') + stock(g, 'salo');
const tavernOK = g => g.buildings.some(b => b.owner === 'player' && b.type === 'tavern' && economy.tavernSupplied?.(g, b));
const costLabel = c => Object.entries(c).map(([r, n]) => `${RESOURCES[r]?.icon || r}${n}`).join(' ');

// ---------- ЕВЕНТИ ----------
// Кожна опція: { label, cost?, do(g) -> рядок-результат (кажемо голосом персонажа) }.
// who: ключ у CAST; res: ключ персонажа, що відповідає (за замовчуванням той самий).
const EVENTS = [
  {
    id: 'tck', w: 9, cd: 360, minT: 150, risky: true,
    ok: g => idlePeasants(g).length >= 1 && peasantCount(g) >= 5,
    build: g => ({
      ...who('tck'), title: 'Бусик на горизонті',
      text: 'До хутора, торохтячи, під\'їхав «бусик» на конячій тязі. Капітан ТЦК зачитує з берестяної грамоти: «Хлопці, у кого відстрочка? Ні в кого? Дивно, а на ватрі сидить ціла бригада…»',
      options: [
        { label: 'Дати хабар «на благоустрій бусика»', cost: { hrechka: 40 },
          do: () => 'Ваш внесок у розвиток бусика зараховано. Квитанції усно. Хлопці лишаються, бусик — задоволений.' },
        { label: 'Сховати хлопців у льосі',
          do: g => {
            mood(g, -3);
            if (Math.random() < 0.5) {
              const idle = idlePeasants(g); const v = idle[0];
              if (v && peasantCount(g) > 4) { unitcore.removeUnit(g, v); return 'Знайшли в льосі по запаху картоплі. Одного забрали «на співбесіду». Решта сидить тихіше за воду.'; }
            }
            return 'Льох витримав. Бусик покрутився, понюхав повітря і поїхав. Народ нервує (−3 настрою), але всі при собі.';
          } },
        { label: 'Нехай забирають…',
          do: g => {
            const idle = idlePeasants(g); const maxTake = Math.max(0, Math.min(3, idle.length, peasantCount(g) - 4));
            for (let i = 0; i < maxTake; i++) unitcore.removeUnit(g, idle[i]);
            const k = give(g, 'hrechka', 15);
            return maxTake ? `Забрали ${maxTake}. Видали «компенсацію» ${k}🪙 і подяку усно. Бусик відбув у бік заходу сонця.` : 'Бусик глянув на хутір і зрозумів: тут лишились лише потрібні люди. Поїхав.';
          } },
      ],
    }),
  },
  {
    id: 'tender', w: 8, cd: 300, minT: 150,
    ok: g => true,
    build: g => ({
      ...who('kum'), title: 'Тендер на дорогу',
      text: 'Депутат Кум, у капелюсі і з джипом на кінній тязі: «Є ініціатива — відремонтувати дорогу до вашого хутора! Тендер уже виграла фірма мого шваґра «Дорога Дружби». Ямок лишиться стільки ж, зате яка стрічка!»',
      options: [
        { label: 'Фінансувати тендер', cost: { hrechka: 100 },
          do: g => { mood(g, 2); return 'Стрічку перерізано, ямку підфарбовано. Дорога? Дорога — це метафора. Народ задоволений (+2 настрою).'; } },
        { label: 'Відмовитися',
          do: g => { mood(g, -3); return 'Кум образився і пустив чутку, що ви «проти розвитку інфраструктури». Народ зашепотів (−3).'; } },
      ],
    }),
  },
  {
    id: 'kickback', w: 5, cd: 420, minT: 300, risky: true,
    ok: g => true,
    build: g => ({
      ...who('kum'), title: 'Відкат по-дружньому',
      text: 'Депутат Кум нахиляється і шепоче: «Є вигідна пропозиція. Ви підписуєте мені «бабусину спадщину» на ваш хутір, а я вам — скромні 60 гречки. Це не відкат, це… благодійний внесок».',
      options: [
        { label: 'Взяти «внесок»',
          do: g => { const k = give(g, 'hrechka', 60); mood(g, -8); return `Кум витяг ${k}🪙 з-за пазухи. Народ дізнався за годину — «у нас таких не беруть» (−8 настрою).`; } },
        { label: 'Показати на двері',
          do: g => { mood(g, 2); return 'Кум вийшов, бурмочучи про «недоторканість». Селяни аплодують (+2 настрою).'; } },
      ],
    }),
  },
  {
    id: 'runaway', w: 6, cd: 480, minT: 240,
    ok: g => true,
    build: g => ({
      ...who('hetman'), title: 'Гетьман-Втікач просить притулку',
      text: 'З лісу вийшов чоловік у мішковині, але з золотим батоном під пахвою: «Елкі-палкі! Я — Гетьман-Втікач. Страусину ферму лишив, ідея в мене одна: притулок! За це — золотий батон, мінімум ювелірний». Інтелігентно натякає, що він «проффесор».',
      options: [
        { label: 'Прийняти (+150 гречки, але народ незадоволений)',
          do: g => { const k = give(g, 'hrechka', 150); mood(g, -10); return `Батон виявився позолоченим, але гречки ${k}🪙 дали. Селяни хмуряться: «Знову цей…» (−10 настрою).`; } },
        { label: 'Показати на ворота',
          do: g => { mood(g, 3); return '«Проффесор, ти вже не наш хліб їси», — відповіла вся громада. Хоч раз одностайно (+3 настрою).'; } },
      ],
    }),
  },
  {
    id: 'bee', w: 7, cd: 330, minT: 150,
    ok: g => true,
    build: g => ({
      ...who('bee'), title: 'Пасічник: медові перемовини',
      text: 'Пасічник з диму й бджіл урочисто питає: «Вам потрібні реформи?» — «Ні». — «Так! А мед?» — «…Так». — «Так!» Він серйозно простягає глечик і вимагає поставити підпис… бджолою.',
      options: [
        { label: '«Так!» (взяти медові пряники)',
          do: g => { const k = give(g, 'bread', 20); mood(g, 1); return `Пасічник: «Так!» (це все, що він сказав.) Медові пряники — +${k}🍞, і трохи радості.`; } },
        { label: 'Відмовитись від реформ і меду',
          do: () => 'Пасічник: «Так!» — і пішов. Мабуть, це «так» означало «зрозумів».' },
      ],
    }),
  },
  {
    id: 'potuzh', w: 7, cd: 400, minT: 200,
    ok: g => true,
    build: g => ({
      ...who('potuzh'), title: 'Потужне звернення',
      text: '«Звернення до нації! Наші потужні потужності потужно потужнішають! Потужно!» Звернення, як завжди, відео — а в нас, нагадую, електрики нема. Тому гінець читає з берестяної грамоти, а ви мусите влаштувати «телемарафон» на вогнищі.',
      options: [
        { label: '«Потужно!» (телемарафон)', cost: { hrechka: 30 },
          do: g => { mood(g, 5); return 'Телемарафон на вогнищі пройшов потужно. Вогнище горіло, піснями співали, а вірили — майже всі (+5 настрою).'; } },
        { label: 'Ігнорувати (нема світла — нема відео)',
          do: g => { mood(g, -1); return 'Гінець зітхнув: «Ну і не дивіться. Виграємо без вас». Потужно образився.'; } },
      ],
    }),
  },
  {
    id: 'ksena_rules', w: 13, cd: 200, minT: 130, safe: true,
    ok: g => true,
    build: g => ({
      ...who('ksena'), title: 'Ксена Воїн наводить лад',
      text: 'Ксена Воїн стоїть на ґанку Ставки, схрестивши руки: «Хто не працює — той не їсть. Це не жарт, це закон Всесвіту. А хто працює — той їсть борщ. Але спершу — діло».',
      options: [
        { label: '«Слухаю, Главнокомандуюча!»',
          do: g => { mood(g, 3); return 'Порядок на хуторі наведено без жодного вироку. Народ дивується: «Оце вміє» (+3 настрою).'; } },
        { label: 'Піднести борщ усім', cost: { potato: 15 },
          do: g => { mood(g, 6); return 'Борщ, як і обіцяла. Усі при ложках, настрій при смаку (+6 настрою). Хто казав, що вона не стратег?'; } },
      ],
    }),
  },
  {
    id: 'ksena_army', w: 9, cd: 260, minT: 170, safe: true,
    ok: g => soldiers(g).length > 0,
    build: g => ({
      ...who('ksena'), title: 'Огляд війська',
      text: 'Ксена Воїн оглядає вилоносців і козаків: «Стрій гарний, шаблі наточені, чоботи — як у людей. Але хтось тут пошепки питає про премію. Це що, тендер на премію?»',
      options: [
        { label: 'Видати премію війську', cost: { hrechka: 30 },
          do: g => { for (const u of soldiers(g)) u.hp = u.maxHp; mood(g, 2); return 'Військо нагодували, перев\'язали й підлікували — всі при здоров\'ї. Козаки співають (+2 настрою).'; } },
        { label: 'Лише підбадьорити словом',
          do: g => { for (const u of soldiers(g)) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.4); return 'Слово Ксени Воїн лікує краще за мазь. Козаки підтягли ремені.'; } },
      ],
    }),
  },
  {
    id: 'ksena_praise', w: 9, cd: 300, minT: 200, safe: true,
    ok: g => (g.pop.popularity ?? 0) >= 55,
    build: g => ({
      ...who('ksena'), title: 'Подяка від Главнокомандуючої',
      text: 'Ксена Воїн усміхається, що буває рідко: «Хутір росте, народ співає, вила блищать. Я у глечику знайшла заначку — це вам за розвиток. Тільки не кажіть Депутату Куму: він одразу декларацію подасть».',
      options: [
        { label: '«Дякуємо!» (взяти заначку)',
          do: g => { const k = give(g, 'hrechka', 25); mood(g, 2); return `+${k}🪙 і +2 настрою. Заначка пройшла без одного відкату — вперше в історії.`; } },
        { label: '«А борщ буде?»',
          do: g => { const k = give(g, 'bread', 12); return `Борщ буде. А поки — хліб із салом: +${k}🍞. Вона все продумала заздалегідь.`; } },
      ],
    }),
  },
  {
    id: 'ksena_food', w: 11, cd: 240, minT: 150, safe: true,
    ok: g => foodSum(g) < 25 && peasantCount(g) >= 4,
    build: g => ({
      ...who('ksena'), title: 'Ксена радить: діставай із льоху',
      text: 'Ксена Воїн заглядає до комори й піднімає брову: «Їжі — як у депутата совісті. Беріть із мого льоху картоплю й не відмовляйтесь. А далі — або ферми, або вчимося говорити «ще вчора було»».',
      options: [
        { label: 'Взяти картоплю з льоху',
          do: g => { const k = give(g, 'potato', 25); return `Льох порожній, комора рада: +${k}🥔. Ксена не любить повторювати: «Ферми. Ферми, друзі».`; } },
        { label: 'Самі розберемось',
          do: g => { mood(g, 1); return 'Ксена кивнула: «Гордість — це добре. Але не з голодним шлунком». І все ж лишила шматок сала на столі.'; } },
      ],
    }),
  },
  {
    id: 'ksena_tender', w: 7, cd: 420, minT: 260,
    ok: g => true,
    build: g => ({
      ...who('ksena'), title: 'Тендерний скандал',
      text: 'У таборі скандал: тендер на «будівництво частоколу» виграла фірма «Паркан і Син». Паркан є лише на папері, а Син — у Депутата Кума. Ксена Воїн дивиться в папери довше, ніж Кум дивиться на казну: «Хтось хоче пояснити мені цей кошторис? Повільно».',
      options: [
        { label: 'Скасувати тендер, провести «тендер вилами»', cost: { wood: 20 },
          do: g => { mood(g, 5); return 'Частокіл побудували самі — за три години й без субпідрядників. Кум написав скаргу, Ксена підшила її до розтопки (+5 настрою).'; } },
        { label: 'Дати Куму шанс «виправитись»',
          do: g => { mood(g, -2); const k = give(g, 'hrechka', 30); return `Кум повернув ${k}🪙 «на благоустрій совісті». Він, звісно, образився — зате цілий (−2 настрою).`; } },
      ],
    }),
  },
  {
    id: 'ksena_bribe', w: 6, cd: 480, minT: 300, safe: true,
    ok: g => true,
    build: g => ({
      ...who('kum'), title: 'Пропозиція, від якої не відмовляються',
      text: 'Депутат Кум підсуває до Ксени Воїн валізу: «Це так, на «розвиток хутора». Ви підписуєте мені дозвіл на монополію сала, а я вам — п\'ятсот гречки. Благодійність!» Ксена Воїн дивиться на валізу, потім на Кума: «Ви помилились адресою. Тут усе — усно, але чесно».',
      options: [
        { label: 'Вказати на двері (Ксена знає, як)',
          do: g => { mood(g, 5); return 'Ксена Воїн: «Двері — там. Валіза — теж ваша. Тільки не забудьте совість — вона за ширмою». Селяни аплодують (+5 настрою).'; } },
        { label: 'Забрати валізу «в конфіскат»',
          do: g => { const k = give(g, 'hrechka', 80); mood(g, 2); return `Валізу конфісковано на користь хутора: +${k}🪙. Кум вийшов, мовчки й босоніж (+2 настрою).`; } },
      ],
    }),
  },
  {
    id: 'ksena_letter', w: 6, cd: 520, minT: 300, safe: true,
    ok: g => true,
    build: g => ({
      ...who('ksena'), title: 'Відповідь до Брюсселя',
      text: 'Прийшов лист із Брюсселя: «Просимо додати довідку про вила, висновок про стіни та три підписи». Ксена Воїн бере перо: «Що ж, напишемо відповідь. Коротко, у трьох примірниках».',
      options: [
        { label: '«Шановна Комісіє, вила — вільні!»',
          do: g => { mood(g, 3); return 'Відповідь: «Довідку про вила додаємо. Вони гострі. Підписи — на кожному вилі». Народ регоче (+3 настрою).'; } },
        { label: 'Дипломатично: «Розглянемо протягом 6 місяців»', cost: { hrechka: 20 },
          do: g => { mood(g, 1); const k = give(g, 'hrechka', 45); return `Комісія вперше отримала власний шаблон у відповідь. Заплутались і надіслали ${k}🪙 «за моральну шкоду» (+1 настрою).`; } },
      ],
    }),
  },
  {
    id: 'inherit', w: 7, cd: 360, minT: 160,
    ok: g => true,
    build: g => ({
      ...who('kum'), title: 'Бабусина спадщина',
      text: 'У Складі, між дровами, селяни знайшли вузол з написом «Бабусина спадщина». Депутат Кум одразу вигукнув: «Це не моє! Але декларацію я вже подав». Вузол — справжній.',
      options: [
        { label: 'Розв\'язати вузол',
          do: g => {
            const pickR = pick(['wood', 'stone', 'hrechka', 'potato', 'salo']);
            const n = { wood: 40, stone: 25, hrechka: 60, potato: 30, salo: 15 }[pickR];
            const k = give(g, pickR, n);
            return `У вузлі: ${RESOURCES[pickR].icon} ${k} ${RESOURCES[pickR].name}. Бабуся, мабуть, була дуже запасливою.`;
          } },
      ],
    }),
  },
  {
    id: 'brussels', w: 6, cd: 500, minT: 260,
    ok: g => !g.events.pending.some(p => p.kind === 'grant'),
    build: g => ({
      ...who('eu'), title: 'Грант на сталий розвиток',
      text: 'Чиновник з Брюсселя розкладає на столі папери: «Грант — 160 гречки, але лише після трьох форм у трьох примірниках: «Про сталий вітряк», «Про інклюзивний частокіл» та «Про гендерно-нейтральні вила». Розгляд займе… дві хвилини».',
      options: [
        { label: 'Заповнити 3 форми (6 дерева на папір)', cost: { wood: 6 },
          do: g => { g.events.pending.push({ at: g.t + 120, kind: 'grant', hrechka: 160 }); return 'Форми подано. Чекайте відповіді — дві хвилини. Чиновник: «Можливі затримки. Нас і так багато».'; } },
        { label: 'Відмовитись',
          do: () => 'Чиновник зітхнув: «Тоді — попередження в трьох примірниках». Ви лишаєтеся незалежними. І без гранту.' },
      ],
    }),
  },
  {
    id: 'horde', w: 6, cd: 400, minT: 240,
    ok: g => true,
    build: g => {
      const t = tavernOK(g);
      return {
        ...who('horde'), title: 'Листівка з-за болота',
        text: 'Агітатор Орди роздає листівки: «Добровільно віддай унітаз — отримаєш світле майбутнє!» ' +
          (t ? 'Але в Шинку вже наливають, і народ жартує лише над листівками: пропаганда не береться.' : 'Селяни заворожено слухають, бо програють у карти й не мають що пити.'),
        options: [
          { label: 'Взяти «гуманітарку» (+40 гречки)',
            do: g => { const k = give(g, 'hrechka', 40); const d = t ? 0 : 6; mood(g, -d); return t ? `+${k}🪙 — Шинок врятував репутацію: ніхто не повірив.` : `+${k}🪙, але чутки пішли: «купилися» (−6 настрою). Шинок допоміг би.`; } },
          { label: 'Виставити за ворота',
            do: g => { mood(g, 1); return 'Агітатор пішов, залишивши по собі запах болота й залишки логіки. Народ пожвавішав (+1).'; } },
        ],
      };
    },
  },
  {
    id: 'draisine', w: 6, cd: 400, minT: 200,
    ok: g => true,
    build: g => ({
      ...who('rail'), title: 'Дрезина Укрзалізниці прибула вчасно',
      text: 'Дрезина гуркоче по уцілілій колії і… прибуває ВЧАСНО. Дрезинист тримає в руках розклад: «Рейс 1-й, поїзд №0 «Надія — Хутір». Не запізнились! Є пропозиція: дерево і камінь за гречку — ціна «залізнична»».',
      options: [
        { label: '60 дерева за 50 гречки', cost: { hrechka: 50 },
          do: g => { const k = give(g, 'wood', 60); return `+${k}🪵. Дрезинист козирнув: «Приємно вести справи із клієнтом, що вчасно платить».`; } },
        { label: '30 каменю за 60 гречки', cost: { hrechka: 60 },
          do: g => { const k = give(g, 'stone', 30); return `+${k}🪨. «Без ПДВ і без квитка», — підморгнув дрезинист.`; } },
        { label: 'Дякую, не треба',
          do: () => 'Дрезинист зазирнув у розклад: «Наступний — рівно через рік. Ми ж не метро».' },
      ],
    }),
  },
  {
    id: 'blackout', w: 5, cd: 450, minT: 180,
    ok: g => true,
    build: g => ({
      ...who('ksena'), title: 'Блекаут? Ми вже тренувались!',
      text: 'Над хутором повільно згасли останні вогні. Ксена Воїн спокійно: «Світла нема? Дивина. Ми ж уже тренувались. Дістаньте свічки — і будемо вечеряти при них, романтично».',
      options: [
        { label: '«Ми це вже тренували!»',
          do: g => { mood(g, 2); return 'Вечеря при свічках пройшла чудово (+2 настрою). Усі вирішили: світло — це просто пережиток минулого.'; } },
      ],
    }),
  },
  {
    id: 'elki', w: 6, cd: 420, minT: 200,
    ok: g => stock(g, 'wood') >= 20,
    build: g => ({
      ...who('hetman'), title: 'Свято «Елкі-палкі»',
      text: 'У лісі селяни знайшли гарну ялинку. Гетьман-Втікач (проїздом, ніби на гастролях) вигукує: «Елкі-палкі! Давайте влаштуємо свято! Дерево, дерево, золото…» — а головне, треба 20 дерев на прикраси й ватру.',
      options: [
        { label: 'Влаштувати свято', cost: { wood: 20 },
          do: g => { mood(g, 6); return 'Ялинку прикрасили сірниковими коробками. «Елкі-палкі, яка краса!» — розчулився навіть Кум (+6 настрою).'; } },
        { label: 'Не до свят',
          do: () => 'Ялинка стояла сумно. Гетьман-Втікач: «Проффесор казав — не варто». Хто його слухав?' },
      ],
    }),
  },
];

// ---------- фонові репліки ----------
const AMBIENT = [
  ['ksena', 'Хто не працює — той не їсть. А хто працює — той їсть двічі. Хто краде — той не їсть взагалі.'],
  ['ksena', 'Ватра, самогон, борщ: хутір працює, коли в нього є план. План — у мене.'],
  ['ksena', 'Я не командую. Я просто знаю, як краще. Це різні речі.'],
  ['ksena', 'Жинка Главнокомандуюча — це не посада, це стан душі. І ще трохи — печатка.'],
  ['ksena', 'Елкі-палкі, як каже один відомий втікач. Ми ж працюємо, а не втікаємо.'],
  ['ksena', 'Тендер? Я — за тендер. Але тільки на вила, і щоб переміг найгостріший.'],
  ['ksena', 'Вила — не прикраса. Але якщо відполірувати — гарні.'],
  ['ksena', 'Світла нема, а настрій є. Це вже стратегія.'],
  ['hetman', 'Елкі-палкі! А де мій золотий батон?'],
  ['hetman', 'Я, між іншим, проффесор. Проффесор втікання.'],
  ['bee', 'Так!'],
  ['bee', 'Так. (Реформ не буде. Буде мед.)'],
  ['potuzh', 'Потужно! Потужно! Потужно! А що саме — ми з’ясуємо пізніше.'],
  ['potuzh', 'Ми вже виграли! Це відео — потужне. Нехай хтось його подивиться, а я потім послухаю.'],
  ['kum', 'Тендер на тендер уже оголошено. Переможець — мій швагер.'],
  ['kum', 'Джип на кінній тязі — це не розкіш, це народна розкіш.'],
  ['kum', 'Декларація? Є: «вузол, бабусин».'],
  ['tck', 'Бусик заправлений вівсом і готовий до діалогу.'],
  ['tck', 'Хто тут безробітний? Я просто питаю. Для статистики.'],
  ['eu', 'Попередження в трьох примірниках — це як любов: або є, або доведеться заповнювати.'],
  ['horde', 'Унітаз — це не розкіш. Це подарунок майбутнього. Моєму.'],
  ['rail', 'Дрезина прийде за розкладом. Ми не метро — ми краще.'],
];

function ambient(g) {
  const pool = AMBIENT.slice();
  // контекстні репліки пані
  if (foodSum(g) < 15) pool.push(['ksena', 'Їжі мало. Це не жарт — це арифметика. Будуйте ферми.'], ['ksena', 'Голодні селяни — сердиті селяни. Нагодуйте, а потім командуйте.']);
  if ((g.pop.popularity ?? 60) < 35) pool.push(['ksena', 'Народ бурчить. Гляньте податки й пайки — я не наказую, а підказую.']);
  if (idlePeasants(g).length > 4) pool.push(['ksena', 'Стільки людей біля ватри, ніби гуманітарку роздають. Є де працювати — дайте роботу.']);
  const [k, text] = pick(pool);
  quote(g, k, text);
}

function quote(g, key, text) {
  const c = CAST[key];
  if (!c) return;
  if (quoteFn) quoteFn({ speaker: c.name, portrait: c.portrait, text });
  else g.log(`${c.portrait} ${c.name}: «${text}»`, 'info');
}

// ---------- запуск діалогу ----------
function openEvent(g, ev) {
  const spec = ev.build(g);
  g.events.open = true; // не серіалізується в зміст, але безпечно (булеве)
  const finish = () => { g.events.open = false; };
  const options = spec.options.map(o => ({
    label: o.label, cost: o.cost || null, costLabel: o.cost ? costLabel(o.cost) : '',
    onPick: gg => {
      const game = gg || g;
      finish();
      if (!canPay(game, o.cost)) return;
      pay(game, o.cost);
      const res = o.do(game);
      if (res) {
        const key = Object.keys(CAST).find(k => CAST[k].name === spec.speaker) || null;
        game.log(res, 'info');
        if (key && quoteFn) quoteFn({ speaker: spec.speaker, portrait: spec.portrait, text: res });
      }
    },
  }));
  const full = { speaker: spec.speaker, portrait: spec.portrait, title: spec.title, text: spec.text, options };
  g.events.last = ev.id; g.events.cd[ev.id] = g.t; g.events.n++;
  if (dialogFn) { dialogFn(full); return; }
  // headless: автовибір першої доступної опції
  const o = options.find(x => canPay(g, x.cost)) || options[options.length - 1];
  o.onPick(g);
}

function pickEvent(g) {
  const ev = g.events;
  const tut = g.mission?.id === 'z1';
  const pool = EVENTS.filter(e => {
    if (e.id === ev.last) return false;
    if (g.t < (e.minT || 0)) return false;
    if (ev.cd[e.id] !== undefined && g.t - ev.cd[e.id] < e.cd) return false;
    if (tut && !e.safe) return false;
    try { return e.ok(g); } catch (x) { return false; }
  });
  if (!pool.length) return null;
  let sum = 0; for (const e of pool) sum += e.w;
  let r = Math.random() * sum;
  for (const e of pool) { r -= e.w; if (r <= 0) return e; }
  return pool[pool.length - 1];
}

// ---------- життєвий цикл ----------
export function init(game, loaded) {
  const e = game.events || (game.events = {});
  e.open = false;
  e.cd = e.cd || {}; e.pending = e.pending || []; e.n = e.n || 0; e.last = e.last || null;
  if (typeof e.next !== 'number' || !loaded) e.next = game.t + rnd(120, 140);
  if (typeof e.quoteT !== 'number' || !loaded) e.quoteT = game.t + rnd(60, 90);
}

export function update(game, dt) {
  const e = game.events;
  if (!e || game.over) return;
  const t = game.t;
  // відкладені ефекти
  if (e.pending.length) {
    for (let i = e.pending.length - 1; i >= 0; i--) {
      const p = e.pending[i];
      if (t >= p.at) {
        e.pending.splice(i, 1);
        if (p.kind === 'grant') {
          const k = give(game, 'hrechka', p.hrechka);
          game.log(`📎 Чиновник з Брюсселя: «Грант на сталий розвиток надійшов: ${k}🪙. Після вирахування комісії за «сталість».»`, 'good');
          quote(game, 'eu', `Грант надійшов: ${k} гречки. Ваша форма №3 була найкращою!`);
        }
      }
    }
  }
  if (e.open) return;
  const tut = game.mission?.id === 'z1';
  if (t >= e.next) {
    const ev = pickEvent(game);
    if (ev) {
      e.next = t + rnd(150, 240) * (tut ? 1.6 : 1);
      e.quoteT = Math.max(e.quoteT, t + 25);
      openEvent(game, ev);
      return;
    }
    e.next = t + 30;
  }
  if (t >= e.quoteT) {
    e.quoteT = t + rnd(60, 90) * (tut ? 1.3 : 1);
    if (t > 40) ambient(game);
  }
}

export const _EVENT_IDS = EVENTS.map(e => e.id);
