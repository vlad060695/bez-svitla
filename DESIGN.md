# «БЕЗ СВІТЛА» — дизайн-документ

Оригінальна стратегія-будівництво фортеці. Постапокаліптична Україна: після Третьої світової
вся техніка й електроніка зникла. Люди пам'ятають смартфони, але живуть із сокирою, вилами й салом.
Тон — іронічний, теплий, з українським гумором («блекаути ми вже тренували»).

Платформа: браузер на iPad (Safari, додається на головний екран), також ПК.
Технології: чистий JavaScript (ES-модулі), Canvas 2D, без збирання і без залежностей.

## Ігровий цикл
1. Будуєш хутір-фортецю навколо **Хати Гетьмана** (якщо її зруйнують — поразка).
2. Селяни приходять до **Ватри**, якщо є **Настрій** (популярність) > 50 і є місце в **Хатах**.
3. Вільні селяни йдуть працювати у виробничі будівлі, носять товари на **Склад** / **Комору**.
4. Їжа + податки + самогон впливають на Настрій.
5. Хвилі ворогів приходять з країв карти. Будуєш стіни, вежі, наймаєш військо.
6. Місії кампанії мають різні цілі.

## Ресурси (game.stock)
| key | назва | звідки |
|---|---|---|
| wood | Дерево | Лісоруб (з лісу) |
| stone | Камінь | Каменоломня (на скелях) |
| wheat | Зерно | Пшеничне поле |
| flour | Борошно | Млин (зерно → борошно) |
| bread | Хліб | Пекарня (борошно → хліб) — їжа |
| potato | Картопля | Картопляне поле — їжа |
| salo | Сало | Свиноферма — їжа |
| samohon | Самогон | Самогонна (зерно → самогон), споживає Шинок |
| hrechka | Гречка | Валюта постапокаліпсису. Податки, торгівля |
| pitchfork | Вила | Кузня (дерево → вила) |
| bow | Луки | Майстерня луків (дерево → лук) |
| sabre | Шаблі | Кузня шабель (камінь(руда) → шабля) |

Їжа: bread, potato, salo. Різноманіття їжі дає бонус до Настрою.

## Будівлі (config.js → BUILDINGS)
Кожна: `{ name, w, h, cost:{wood:..}, hp, workers, category, produces?, consumes?, needsTerrain? }`.
Категорії меню: «Хутір», «Їжа», «Ремесла», «Оборона», «Військо».

## Фракції ворогів (config.js → FACTIONS)
- **Болотяна Орда** (з північного сходу): багато дешевої піхоти, обожнюють красти унітази.
  Слабкі поодинці, сильні кількістю.
- **Брюссельська Комісія** (із заходу): повільні, важкоозброєні. Перед атакою надсилають
  «попередження в трьох примірниках». Багато лицарів у бляшаних обладунках.
- **Степові Мародери** (з півдня): швидкі, нападають раптово, грабують склади.

## Юніти (config.js → UNITS)
Гравець: `peasant` (селянин-працівник), `vylonosets` (вилоносець), `luchnyk` (лучник), `kozak` (козак з шаблею).
Вороги: `orda_grunt`, `orda_brute`, `eu_knight`, `eu_clerk`(лучник-бюрократ), `raider`, `raider_archer`.

---

## Архітектура коду (КОНТРАКТ для всіх розробників)

```
index.html, style.css
js/main.js        — завантаження, ігровий цикл, порядок систем       [ядро]
js/config.js      — ВСІ дані: ресурси, будівлі, юніти, фракції       [ядро, агенти доповнюють свої секції]
js/state.js       — newGame(), save/load (localStorage)               [ядро]
js/world.js       — карта, генерація, canPlace/placeBuilding          [ядро]
js/path.js        — A* пошук шляху                                    [ядро]
js/unitcore.js    — spawnUnit, moveTo, крок по шляху, removeUnit      [ядро]
js/render.js      — камера, малювання світу                           [ядро]
js/input.js       — дотики/миша: пан, щипок-зум, тап                  [ядро]
js/economy.js     — робота будівель, працівники, виробництво          [агент ЕКОНОМІКА]
js/population.js  — настрій, селяни, хати, податки, їжа               [агент ЕКОНОМІКА]
js/combat.js      — бій, військо, накази, вежі стріляють               [агент ВІЙНА]
js/ai.js          — хвилі ворогів, поведінка фракцій                  [агент ВІЙНА]
js/sprites.js     — малювання будівель/юнітів/ефектів                 [агент ІНТЕРФЕЙС]
js/ui.js          — HUD, меню будівництва, панелі, повідомлення       [агент ІНТЕРФЕЙС]
js/text.js        — усі тексти укр. мовою, жарти                      [агент ІНТЕРФЕЙС]
js/missions.js    — кампанія, цілі, перемога/поразка                  [агент ІНТЕРФЕЙС]
```

### Системи
Кожна система — модуль з `export function init(game)` і `export function update(game, dt)`
(dt у секундах гри, вже помножений на швидкість). main.js викликає по черзі:
`economy, population, combat, ai, missions`. UI: `ui.init(game)`, `ui.update(game)` раз на кадр.

### Стан гри `game` (state.js)
```js
game = {
  t: 0,                 // час гри, сек
  speed: 1, paused: false,
  map: { w, h, terrain: Uint8Array, wood: Uint16Array /*к-сть дерева на клітинці лісу*/,
         occ: Int32Array /*id будівлі на клітинці або 0*/ },
  buildings: [],        // див. нижче
  units: [],
  nextId: 1,
  stock: { wood, stone, ... },      // ключі з RESOURCES
  pop: { popularity: 60, tax: 0, ration: 1, peasants: 0, housing: 0, idle: 0 },
  mission: { id, ... },             // missions.js
  ai: {},                           // ai.js
  msgs: [],                         // {text, t, kind}
  selection: [],                    // id юнітів
  ui: { mode: 'none'|'build'|'command', buildType: null },
  over: null,                       // null | 'win' | 'lose'
  log(text, kind='info'),           // додає повідомлення
}
```
Будівля: `{ id, type, x, y, w, h, hp, maxHp, owner:'player'|'enemy', workers:[unitId], timer:0, data:{} }`
Юніт: `{ id, type, owner, x, y /*float, у клітинках, центр*/, hp, maxHp, path:[], speed, state:'idle',
  carry:null|{res,n}, job:null, target:null, home:null, cd:0, data:{} }`

### Місцевість (world.js → T)
`T.GRASS=0, T.FOREST=1, T.ROCK=2, T.WATER=3, T.WASTE=4 (руїни/пустка), T.FERTILE=5 (чорнозем)`.
Прохідні: GRASS, FOREST, WASTE, FERTILE. Будівлі займають клітинки (`occ`). Стіни/будівлі непрохідні
для ворогів, крім Воріт (прохідні для свого власника).

### Корисні функції ядра
- `world.canPlace(game, type, x, y)` → bool; `world.placeBuilding(game, type, x, y, owner='player', free=false)` → building|null
- `world.removeBuilding(game, b)`; `world.getBuilding(game,id)`; `world.findNearest(game, pred, x, y)`
- `world.isPassable(game, x, y, owner)`
- `unitcore.spawnUnit(game, type, x, y, owner)` → unit
- `unitcore.moveTo(game, unit, tx, ty)` → bool (рахує шлях; юніт сам іде в `update`)
- `unitcore.arrived(unit)` → bool; `unitcore.removeUnit(game, unit)`; `unitcore.getUnit(game,id)`
- `unitcore.update(game, dt)` — рух усіх юнітів (викликається ядром до систем)
- `path.findPath(game, sx, sy, tx, ty, owner, maxIter)` → [{x,y}...] або null
- `game.log(text, kind)` — повідомлення в стрічку UI
- `render.screenToTile(sx, sy)`; `render.camera`
- `sprites.drawBuilding(ctx, b, ts, game)`, `sprites.drawUnit(ctx, u, ts, game)` — render.js викликає їх.

### Правила командної роботи
- Кожен агент пише ТІЛЬКИ свої файли. Дані додає в config.js лише у свою секцію
  (позначені коментарями `// === ECONOMY ===` тощо).
- Не міняти сигнатури ядра. Якщо щось потрібно від ядра — написати в NOTES.md.
- Усі видимі тексти — українською.
- Код має працювати в Safari на iPad (без нових експериментальних API).
