// Точка входу: ігровий цикл і порядок систем.
import * as state from './state.js';
import * as render from './render.js';
import * as input from './input.js';
import * as unitcore from './unitcore.js';
import * as economy from './economy.js';
import * as population from './population.js';
import * as combat from './combat.js';
import * as ai from './ai.js';
import * as missions from './missions.js';
import * as events from './events.js';
import * as ui from './ui.js';
import * as sync from './sync.js';
import { getBuilding } from './world.js';

let game = null;
const STEP = 1 / 30;      // крок симуляції, сек
let acc = 0, last = performance.now();

const api = {
  getGame: () => game,
  // почати місію кампанії (або 'free' — вільна гра)
  startMission(id) {
    const m = missions.getMission(id);
    game = state.newGame({ missionId: id, ...(m?.newGame || {}) });
    initSystems();
    render.centerOn(game.map.w / 2, game.map.h / 2);
    render.camera.zoom = Math.min(window.innerWidth, window.innerHeight) < 600 ? 0.8 : 1;
    ui.onGameStart(game);
  },
  loadSaved(slot) {
    const g = state.load(slot);
    if (!g) return false;
    game = g;
    initSystems(true);
    const k = getBuilding(game, game.keepId);
    render.centerOn(k ? k.x + 1.5 : game.map.w / 2, k ? k.y + 1.5 : game.map.h / 2);
    ui.onGameStart(game);
    return true;
  },
  hasSave: () => state.hasSave(),
  save: (slot) => game && state.save(game, slot, missions.getMission(game.mission?.id)?.name || ''),
  quitToMenu() { if (game && !game.over) api.save(); game = null; ui.onQuit(); },
};

function initSystems(loaded = false) {
  economy.init(game, loaded);
  population.init(game, loaded);
  combat.init(game, loaded);
  ai.init(game, loaded);
  missions.init(game, loaded);
  events.init(game, loaded);
}

function simulate(dt) {
  game.t += dt;
  unitcore.update(game, dt);
  economy.update(game, dt);
  population.update(game, dt);
  combat.update(game, dt);
  ai.update(game, dt);
  missions.update(game, dt);
  events.update(game, dt);
  // ефекти
  for (const f of game.fx) f.t = (f.t || 0) + dt;
  game.fx = game.fx.filter(f => f.t < (f.dur || 1));
  // поразка: зруйнована Хата Гетьмана
  if (!game.over && !getBuilding(game, game.keepId)) {
    game.over = 'lose';
    ui.onGameOver?.(game, 'lose');
  }
}

let autosaveT = 0;
function frame(now) {
  const real = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (game && !game.paused && !game.over) {
    acc += real * game.speed;
    let n = 0;
    while (acc >= STEP && n++ < 20) { simulate(STEP); acc -= STEP; }
    autosaveT += real;
    if (autosaveT > 30) { autosaveT = 0; api.save(); sync.autoUpload(); }
  }
  if (game) render.draw(game);
  ui.update(game);
  requestAnimationFrame(frame);
}

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('view');
  render.init(canvas);
  input.init(canvas, () => game);
  if (sync.takeUrlParam()) setTimeout(() => ui.toast('☁️ Сервер синхронізації запам\'ятано. Так!'), 800);
  ui.init(api);
  state.persistStorage();
  // для налагодження в консолі
  window.__game = () => game;
  window.__api = api;
  requestAnimationFrame(frame);
});

// зберегти при згортанні (iPad)
document.addEventListener('visibilitychange', () => { if (document.hidden && game && !game.over) { api.save(); sync.autoUpload(true); } });
