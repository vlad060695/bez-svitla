// Дотики і миша: пан одним пальцем, щипок для зуму, тап — дія.
// Стіни: у режимі будівництва стіни/частоколу протягування пальцем «малює» стіну.
import { BUILDINGS } from './config.js';
import { camera, screenToTile, clampCamera, hover } from './render.js';

// UI реєструє обробники сюди
export const hooks = {
  tap: (tile, sx, sy) => {},        // короткий тап/клік по карті
  paint: (tile) => {},              // протягування в режимі стіни
  paintEnd: () => {},
  selectRect: (x0, y0, x1, y1) => {}, // рамка виділення (миша, Shift або права кнопка)
  rightClick: (tile) => {},          // ПК: права кнопка = наказ
};

let game = null;
const pointers = new Map();
let gesture = null; // {type:'pan'|'pinch'|'paint'|'rect', ...}

export function init(canvas, getGame) {
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => {
    game = getGame(); if (!game) return;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY, x0: e.offsetX, y0: e.offsetY, t0: performance.now() });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gesture = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), z0: camera.zoom,
                  mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: camera.x, cy: camera.y };
    } else if (pointers.size === 1) {
      const isWall = game.ui.mode === 'build' && BUILDINGS[game.ui.buildType]?.wall;
      if (e.button === 2) gesture = { type: 'right' };
      else if (isWall) { gesture = { type: 'paint' }; hooks.paint(screenToTile(e.offsetX, e.offsetY)); }
      else if (e.pointerType === 'mouse' && e.shiftKey) gesture = { type: 'rect', x0: e.offsetX, y0: e.offsetY };
      else gesture = { type: 'pan', cx: camera.x, cy: camera.y, moved: false };
    }
  });
  canvas.addEventListener('pointermove', e => {
    game = getGame(); if (!game) return;
    const t = screenToTile(e.offsetX, e.offsetY);
    hover.x = t.x; hover.y = t.y; hover.visible = true;
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.offsetX; p.y = e.offsetY;
    if (!gesture) return;
    if (gesture.type === 'pinch' && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      camera.zoom = gesture.z0 * d / Math.max(10, gesture.d0);
      clampCamera(game);
      camera.x = gesture.cx - (mx - gesture.mx) / camera.zoom;
      camera.y = gesture.cy - (my - gesture.my) / camera.zoom;
      clampCamera(game);
    } else if (gesture.type === 'pan') {
      const dx = p.x - p.x0, dy = p.y - p.y0;
      if (Math.hypot(dx, dy) > 8) gesture.moved = true;
      if (gesture.moved) {
        camera.x = gesture.cx - dx / camera.zoom; camera.y = gesture.cy - dy / camera.zoom;
        clampCamera(game);
      }
    } else if (gesture.type === 'paint') {
      hooks.paint(t);
    } else if (gesture.type === 'rect') {
      game.ui.selRect = { x0: gesture.x0, y0: gesture.y0, x1: p.x, y1: p.y };
    }
  });
  const end = e => {
    game = getGame();
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!game || !p || !gesture) { if (pointers.size === 0) gesture = null; return; }
    const t = screenToTile(e.offsetX, e.offsetY);
    if (gesture.type === 'pan' && !gesture.moved && performance.now() - p.t0 < 600) hooks.tap(t, e.offsetX, e.offsetY);
    else if (gesture.type === 'paint') hooks.paintEnd();
    else if (gesture.type === 'rect') { game.ui.selRect = null; hooks.selectRect(gesture.x0, gesture.y0, e.offsetX, e.offsetY); }
    else if (gesture.type === 'right') hooks.rightClick(t);
    if (gesture.type === 'pinch') { gesture = pointers.size ? { type: 'none' } : null; }
    if (pointers.size === 0) gesture = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); if (!pointers.size) gesture = null; });
  canvas.addEventListener('pointerleave', () => { hover.visible = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    game = getGame(); if (!game) return;
    e.preventDefault();
    const before = screenToTile(e.offsetX, e.offsetY);
    camera.zoom *= Math.exp(-e.deltaY * 0.0015);
    clampCamera(game);
    const after = screenToTile(e.offsetX, e.offsetY);
    camera.x += (before.fx - after.fx) * 32; camera.y += (before.fy - after.fy) * 32;
    clampCamera(game);
  }, { passive: false });
  // клавіатура (ПК)
  window.addEventListener('keydown', e => {
    game = getGame(); if (!game) return;
    const s = 40 / camera.zoom;
    if (e.key === 'ArrowLeft' || e.key === 'a') camera.x -= s;
    if (e.key === 'ArrowRight' || e.key === 'd') camera.x += s;
    if (e.key === 'ArrowUp' || e.key === 'w') camera.y -= s;
    if (e.key === 'ArrowDown' || e.key === 's') camera.y += s;
    if (e.key === 'Escape') { game.ui.mode = 'none'; game.ui.buildType = null; game.selection = []; }
    clampCamera(game);
  });
}
