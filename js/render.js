// Камера і малювання світу.
import { TILE, BUILDINGS } from './config.js';
import { T, canPlace, canAfford } from './world.js';
import * as sprites from './sprites.js';

export const camera = { x: 0, y: 0, zoom: 1, minZoom: 0.35, maxZoom: 2.5 };
let canvas, ctx, dpr = 1, terrainCanvas = null, viewW = 0, viewH = 0;
export const hover = { x: -1, y: -1, visible: false };

export function init(cv) {
  canvas = cv; ctx = canvas.getContext('2d');
  resize();
  window.addEventListener('resize', resize);
}

export function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = canvas.clientWidth; viewH = canvas.clientHeight;
  canvas.width = Math.round(viewW * dpr); canvas.height = Math.round(viewH * dpr);
}

export function centerOn(tx, ty) { camera.x = tx * TILE; camera.y = ty * TILE; }

// екран (CSS px) → світ (px при zoom 1)
export function screenToWorld(sx, sy) {
  return { x: (sx - viewW / 2) / camera.zoom + camera.x, y: (sy - viewH / 2) / camera.zoom + camera.y };
}
export function screenToTile(sx, sy) {
  const w = screenToWorld(sx, sy);
  return { x: Math.floor(w.x / TILE), y: Math.floor(w.y / TILE), fx: w.x / TILE, fy: w.y / TILE };
}
export function tileToScreen(tx, ty) {
  return { x: (tx * TILE - camera.x) * camera.zoom + viewW / 2, y: (ty * TILE - camera.y) * camera.zoom + viewH / 2 };
}

export function clampCamera(game) {
  const W = game.map.w * TILE, H = game.map.h * TILE;
  camera.zoom = Math.max(camera.minZoom, Math.min(camera.maxZoom, camera.zoom));
  camera.x = Math.max(0, Math.min(W, camera.x));
  camera.y = Math.max(0, Math.min(H, camera.y));
}

const TERRAIN_COLORS = {
  [T.GRASS]: ['#6f8f45', '#76964a', '#6a8a42', '#7a9a4e'],
  [T.FOREST]: ['#587638', '#557235', '#5d7c3a', '#506c32'],
  [T.ROCK]: ['#8a8578', '#938e80', '#7f7a6e', '#8e897b'],
  [T.WATER]: ['#3d6e8f', '#3a6a8a', '#41739a', '#3b6c90'],
  [T.WASTE]: ['#8b7d62', '#857759', '#91836a', '#887a5e'],
  [T.FERTILE]: ['#5b4a32', '#614f36', '#57462f', '#5e4c34'],
  [T.RUIN]: ['#7d756a', '#776f64', '#827a6f', '#7a7268'],
  [T.PAVED]: ['#8d877c', '#948e83', '#878176', '#918b80'],
};
const MEAN = { [T.GRASS]: '#6f8f45', [T.FOREST]: '#587638', [T.ROCK]: '#8a8578', [T.WATER]: '#3d6e8f', [T.WASTE]: '#8b7d62', [T.FERTILE]: '#5b4a32', [T.RUIN]: '#7d756a', [T.PAVED]: '#8d877c' };

function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }
// згладжений шум (великі плями світліше/темніше)
function vnoise(x, y, s) {
  const gx = x / s, gy = y / s, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c2 = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a + (b - a) * sx) * (1 - sy) + (c2 + (d - c2) * sx) * sy;
}

function buildTerrain(game) {
  const { w, h, terrain } = game.map;
  if (!terrainCanvas) terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = w * TILE; terrainCanvas.height = h * TILE;
  const c = terrainCanvas.getContext('2d');
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? -1 : terrain[y * w + x];
  const px1 = (px, py, x, y, col) => { c.fillStyle = col; c.fillRect(px + x, py + y, 1, 1); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = terrain[y * w + x];
    const cols = TERRAIN_COLORS[t] || TERRAIN_COLORS[0];
    const r = hash(x, y), px = x * TILE, py = y * TILE;
    const R = k => hash(x * 31 + k * 7, y * 17 + k * 3);
    c.fillStyle = cols[(r * 4) | 0];
    c.fillRect(px, py, TILE, TILE);
    // великі плями освітлення
    const sh = vnoise(x * TILE, y * TILE, 90) - 0.5;
    c.fillStyle = sh > 0 ? 'rgba(255,255,220,' + (sh * 0.16).toFixed(3) + ')' : 'rgba(10,20,0,' + (-sh * 0.2).toFixed(3) + ')';
    c.fillRect(px, py, TILE, TILE);
    if (t === T.GRASS || t === T.FOREST) {
      const forest = t === T.FOREST;
      c.fillStyle = forest ? 'rgba(20,40,10,0.18)' : 'rgba(255,255,200,0.06)';
      c.beginPath(); c.ellipse(px + 8 + R(1) * 16, py + 8 + R(2) * 16, 6 + R(3) * 6, 4 + R(4) * 4, 0, 0, 7); c.fill();
      for (let k = 0; k < (forest ? 4 : 8); k++) {
        const bx = (R(10 + k) * 30) | 0, by = (R(20 + k) * 28) | 0;
        c.fillStyle = k % 3 === 0 ? 'rgba(190,225,120,0.35)' : 'rgba(35,65,22,0.32)';
        c.fillRect(px + bx, py + by, 1, 3); if (k % 2) c.fillRect(px + bx + 1, py + by + 1, 1, 2);
      }
      if (!forest) {
        if (R(40) < 0.1) { const fc = ['#f2e266', '#f4f4ee', '#e88aa8', '#a8b8f0'][(R(41) * 4) | 0]; const fx = 4 + (R(42) * 24) | 0, fy = 6 + (R(43) * 20) | 0; px1(px, py, fx, fy, fc); px1(px, py, fx + 1, fy, fc); px1(px, py, fx, fy + 1, '#4a7a30'); }
        if (R(44) < 0.05) { c.fillStyle = '#a8a496'; c.fillRect(px + 6 + R(45) * 18, py + 8 + R(46) * 16, 3, 2); c.fillStyle = '#6e6a60'; c.fillRect(px + 7 + R(45) * 18, py + 10 + R(46) * 16, 3, 1); }
      } else {
        for (let k = 0; k < 3; k++) { c.fillStyle = k % 2 ? 'rgba(150,110,40,0.3)' : 'rgba(110,70,30,0.28)'; c.fillRect(px + R(50 + k) * 28, py + R(60 + k) * 28, 3, 2); }
      }
    } else if (t === T.ROCK) {
      c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(px, py + TILE - 3, TILE, 3);
      for (const [k, ox, oy, rx, ry, col, hi] of [[1, 10, 14, 9, 7, '#6e6a60', '#8a8578'], [2, 21, 21, 7, 5, '#a7a294', '#c8c4b4']]) {
        const bx = px + ox + (R(k) - .5) * 6, by = py + oy - R(k + 3) * 4;
        c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(bx + 1.5, by + ry * .7, rx, ry * .6, 0, 0, 7); c.fill();
        c.fillStyle = col; c.beginPath(); c.ellipse(bx, by, rx, ry, 0, 0, 7); c.fill();
        c.fillStyle = hi; c.beginPath(); c.ellipse(bx - rx * .25, by - ry * .3, rx * .55, ry * .45, 0, 0, 7); c.fill();
      }
      c.strokeStyle = 'rgba(40,36,30,0.35)'; c.beginPath(); c.moveTo(px + 6 + R(7) * 10, py + 3); c.lineTo(px + 10 + R(8) * 10, py + 9); c.stroke();
    } else if (t === T.WATER) {
      const deep = at(x - 1, y) === T.WATER && at(x + 1, y) === T.WATER && at(x, y - 1) === T.WATER && at(x, y + 1) === T.WATER;
      if (deep) { c.fillStyle = 'rgba(10,30,60,0.14)'; c.fillRect(px, py, TILE, TILE); }
      c.strokeStyle = 'rgba(255,255,255,0.2)'; c.lineWidth = 1;
      for (let k = 0; k < 2; k++) { const rx = 3 + R(70 + k) * 14, ry = 5 + R(75 + k) * 22; c.beginPath(); c.moveTo(px + rx, py + ry); c.lineTo(px + rx + 5 + R(80 + k) * 6, py + ry - 1); c.stroke(); }
      c.strokeStyle = 'rgba(10,40,80,0.2)'; c.beginPath(); c.moveTo(px + 14, py + 20 + R(5) * 6); c.lineTo(px + 24, py + 21 + R(5) * 6); c.stroke();
    } else if (t === T.FERTILE) {
      for (let k = 5; k < TILE; k += 8) { c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(px + 1, py + k, TILE - 2, 2); c.fillStyle = 'rgba(255,230,180,0.08)'; c.fillRect(px + 1, py + k - 1, TILE - 2, 1); }
      for (let k = 0; k < 4; k++) px1(px, py, (R(90 + k) * 30) | 0, (R(95 + k) * 30) | 0, 'rgba(110,170,70,0.5)');
    } else if (t === T.PAVED) {
      c.fillStyle = 'rgba(30,26,22,0.4)'; c.fillRect(px, py, TILE, TILE);
      let sy = 0;
      for (let row = 0; row < 4; row++) {
        const hh = 7 + ((R(100 + row) * 2) | 0); let sx = -((R(110 + row) * 6) | 0);
        while (sx < TILE) {
          const ww = 6 + ((R(sx + 120 + row * 9) * 6) | 0), x0 = Math.max(0, sx), x1 = Math.min(TILE, sx + ww);
          if (x1 - x0 > 1 && sy < TILE) {
            const v = hash(x * 5 + sx, y * 5 + row), hy = Math.min(hh, TILE - sy);
            c.fillStyle = v < .3 ? '#928c80' : v < .65 ? '#9c968a' : '#8a8478'; c.fillRect(px + x0 + 1, py + sy + 1, x1 - x0 - 1, hy - 1);
            c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(px + x0 + 1, py + sy + 1, x1 - x0 - 1, 1); c.fillRect(px + x0 + 1, py + sy + 1, 1, hy - 1);
            if (v > .92) { c.fillStyle = 'rgba(70,50,30,0.7)'; c.fillRect(px + x0 + 1, py + sy + 1, x1 - x0 - 1, hy - 1); } // вибита плитка
          }
          sx += ww;
        }
        sy += hh;
      }
      if (r < 0.14) { c.fillStyle = 'rgba(70,110,40,0.65)'; c.fillRect(px + R(130) * 22, py + 6 + R(131) * 18, 6, 2); c.fillRect(px + R(130) * 22 + 2, py + 5 + R(131) * 18, 2, 1); }
      if (r > 0.9) { c.strokeStyle = 'rgba(20,16,12,0.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(px + 4 + R(132) * 8, py + 2); c.lineTo(px + 10 + R(133) * 8, py + 12); c.lineTo(px + 8 + R(134) * 8, py + 24); c.stroke(); }
    } else if (t === T.RUIN) {
      c.fillStyle = 'rgba(30,26,22,0.3)'; c.fillRect(px, py, TILE, TILE);
      for (let k = 0; k < 6; k++) {
        const bx = px + R(140 + k) * 26, by = py + R(150 + k) * 26, s = 3 + R(160 + k) * 5;
        c.fillStyle = ['#6a665c', '#8a857a', '#5a5650', '#8a5a44'][k % 4]; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + s, by + 1); c.lineTo(bx + s * .7, by + s * .7); c.lineTo(bx - 1, by + s * .6); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(bx, by, s * .8, 1);
      }
      if (R(170) < 0.4) { c.strokeStyle = '#7a4a28'; c.lineWidth = 1; const rx = px + R(171) * 24, ry = py + 18 + R(172) * 8; c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + 3, ry - 6); c.lineTo(rx + 6, ry - 8); c.stroke(); }
    } else if (t === T.WASTE) {
      if (R(180) < 0.45) { c.fillStyle = 'rgba(40,30,20,0.14)'; c.beginPath(); c.ellipse(px + 10 + R(181) * 14, py + 12 + R(182) * 10, 8, 5, 0, 0, 7); c.fill(); }
      for (let k = 0; k < 5; k++) { c.fillStyle = k % 2 ? 'rgba(60,48,34,0.45)' : 'rgba(200,180,140,0.35)'; c.fillRect(px + R(190 + k) * 29, py + R(200 + k) * 29, 2, 1 + (k & 1)); }
      if (R(210) < 0.3) { c.strokeStyle = 'rgba(40,30,20,0.4)'; c.lineWidth = 1; const cx0 = px + 4 + R(211) * 16, cy0 = py + 4 + R(212) * 16; c.beginPath(); c.moveTo(cx0, cy0); c.lineTo(cx0 + 5, cy0 + 3); c.lineTo(cx0 + 7, cy0 + 8); c.lineTo(cx0 + 12, cy0 + 9); c.stroke(); }
      if (R(213) < 0.2) { c.strokeStyle = '#a89a58'; c.lineWidth = 1; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(px + 8 + k * 2, py + 22); c.lineTo(px + 7 + k * 3, py + 17); c.stroke(); } }
      if (r < 0.22) { c.fillStyle = 'rgba(60,50,40,0.4)'; c.fillRect(px + 8, py + 10, 14, 6); }
      if (r > 0.82) { c.fillStyle = '#5a5a5a'; c.fillRect(px + 12, py + 6, 3, 18); c.fillStyle = '#7a7a7a'; c.fillRect(px + 12, py + 6, 1, 18); c.fillRect(px + 9, py + 8, 9, 1); }
    }
  }
  // м'які переходи між різними типами місцевості
  const strips = [[2, 0.34], [2, 0.2], [2, 0.09]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = terrain[y * w + x], px = x * TILE, py = y * TILE;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const n = at(x + dx, y + dy); if (n < 0 || n === t) continue;
      if (t === T.WATER) { // піна
        c.fillStyle = 'rgba(235,245,255,0.34)';
        if (dx) c.fillRect(dx < 0 ? px : px + TILE - 1, py, 1, TILE); else c.fillRect(px, dy < 0 ? py : py + TILE - 1, TILE, 1);
        c.fillStyle = 'rgba(235,245,255,0.14)';
        if (dx) c.fillRect(dx < 0 ? px + 1 : px + TILE - 3, py, 2, TILE); else c.fillRect(px, dy < 0 ? py + 1 : py + TILE - 3, TILE, 2);
        continue;
      }
      if (n === T.WATER) { // вологий пісок
        const sand = [[3, 'rgba(176,160,110,0.55)'], [2, 'rgba(120,100,60,0.28)']]; let off = 0;
        for (const [wd, col] of sand) { c.fillStyle = col; if (dx) c.fillRect(dx < 0 ? px + off : px + TILE - off - wd, py, wd, TILE); else c.fillRect(px, dy < 0 ? py + off : py + TILE - off - wd, TILE, wd); off += wd; }
        continue;
      }
      if (t === T.FOREST && n === T.GRASS || t === T.GRASS && n === T.FOREST) { /* ліс — м'якше */ }
      c.fillStyle = MEAN[n] || '#000'; let off = 0;
      for (const [wd, al] of strips) {
        c.globalAlpha = al;
        if (dx) c.fillRect(dx < 0 ? px + off : px + TILE - off - wd, py, wd, TILE); else c.fillRect(px, dy < 0 ? py + off : py + TILE - off - wd, TILE, wd);
        off += wd;
      }
      c.globalAlpha = 1;
    }
  }
  game.map.dirty = false;
}

function drawTrees(game, x0, y0, x1, y1) {
  const { w, terrain, wood } = game.map;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * w + x;
    if (terrain[i] !== T.FOREST) continue;
    sprites.drawTree(ctx, x * TILE, y * TILE, TILE, hash(x, y), wood[i]);
  }
}

export function draw(game) {
  if (!ctx) return;
  if (game.map.dirty || !terrainCanvas) buildTerrain(game);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1d1a16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const z = camera.zoom * dpr;
  ctx.setTransform(z, 0, 0, z, viewW / 2 * dpr - camera.x * z, viewH / 2 * dpr - camera.y * z);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(terrainCanvas, 0, 0);

  // видима область у клітинках
  const tl = screenToTile(0, 0), br = screenToTile(viewW, viewH);
  const x0 = Math.max(0, tl.x - 1), y0 = Math.max(0, tl.y - 1);
  const x1 = Math.min(game.map.w - 1, br.x + 1), y1 = Math.min(game.map.h - 1, br.y + 1);
  const visible = o => o.x + (o.w || 1) >= x0 && o.x <= x1 + 1 && o.y + (o.h || 1) >= y0 && o.y <= y1 + 1;

  // руїни міста
  for (const r of (game.map.ruins || [])) {
    // високі пам'ятки (телевежа, Батьківщина-Мати) вистають угору понад свою клітинку
    if (!(r.x + (r.w || 1) >= x0 && r.x <= x1 + 1 && r.y + (r.h || 1) >= y0 && r.y - 7 <= y1 + 1)) continue;
    if (typeof sprites.drawRuin === 'function') sprites.drawRuin(ctx, r, TILE, game);
    else { ctx.fillStyle = '#5c5750'; ctx.fillRect(r.x * TILE + 2, r.y * TILE + 2, r.w * TILE - 4, r.h * TILE - 4); }
  }

  // будівлі (поля й стіни — спершу, щоб інші були зверху)
  const bs = game.buildings.filter(visible).sort((a, b) => (a.y + a.h) - (b.y + b.h));
  for (const b of bs) sprites.drawBuilding(ctx, b, TILE, game);

  drawTrees(game, x0, y0, x1, y1);

  // юніти
  const us = game.units.filter(u => u.x >= x0 - 1 && u.x <= x1 + 2 && u.y >= y0 - 1 && u.y <= y1 + 2)
    .sort((a, b) => a.y - b.y);
  const sel = new Set(game.selection);
  for (const u of us) {
    if (sel.has(u.id)) {
      ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(u.x * TILE, u.y * TILE + 8, 10, 5, 0, 0, 7); ctx.stroke();
    }
    sprites.drawUnit(ctx, u, TILE, game);
  }

  // ефекти (снаряди, написи)
  for (const f of game.fx) sprites.drawFx(ctx, f, TILE, game);

  // привид будівлі для розміщення
  if (game.ui.mode === 'build' && game.ui.buildType && hover.visible) {
    const def = BUILDINGS[game.ui.buildType];
    const gx = hover.x - Math.floor((def.w - 1) / 2), gy = hover.y - Math.floor((def.h - 1) / 2);
    const ok = canPlace(game, game.ui.buildType, gx, gy) && canAfford(game, game.ui.buildType);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ok ? '#7dff7d' : '#ff5a5a';
    ctx.fillRect(gx * TILE, gy * TILE, def.w * TILE, def.h * TILE);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ok ? '#e8ffe8' : '#ffd0d0'; ctx.lineWidth = 2;
    ctx.strokeRect(gx * TILE + 1, gy * TILE + 1, def.w * TILE - 2, def.h * TILE - 2);
  }

  // рамка виділення (миша)
  if (game.ui.selRect) {
    const r = game.ui.selRect;
    const a = screenToWorld(r.x0, r.y0), b = screenToWorld(r.x1, r.y1);
    ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 1.5 / camera.zoom;
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
}

// Позиція привида (верхній лівий кут) для тапу в точці hover
export function ghostOrigin(type, tx, ty) {
  const def = BUILDINGS[type];
  return { x: tx - Math.floor((def.w - 1) / 2), y: ty - Math.floor((def.h - 1) / 2) };
}
