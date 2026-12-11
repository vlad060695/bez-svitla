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
  [T.GRASS]: ['#6f8f45', '#76964a', '#6a8a42'],
  [T.FOREST]: ['#5d7c3a', '#5a7838', '#607f3d'],
  [T.ROCK]: ['#8a8578', '#938e80', '#7f7a6e'],
  [T.WATER]: ['#3d6e8f', '#3a6a8a', '#41739a'],
  [T.WASTE]: ['#8b7d62', '#857759', '#91836a'],
  [T.FERTILE]: ['#5b4a32', '#614f36', '#57462f'],
  [T.RUIN]: ['#7d756a', '#776f64', '#827a6f'],
  [T.PAVED]: ['#8d877c', '#948e83', '#878176'],
};

function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }

function buildTerrain(game) {
  const { w, h, terrain, wood } = game.map;
  if (!terrainCanvas) terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = w * TILE; terrainCanvas.height = h * TILE;
  const c = terrainCanvas.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = terrain[y * w + x];
    const cols = TERRAIN_COLORS[t] || TERRAIN_COLORS[0];
    const r = hash(x, y);
    c.fillStyle = cols[(r * 3) | 0];
    c.fillRect(x * TILE, y * TILE, TILE, TILE);
    // деталі
    const px = x * TILE, py = y * TILE;
    if (t === T.GRASS || t === T.FOREST) {
      c.fillStyle = 'rgba(255,255,200,0.07)';
      for (let k = 0; k < 4; k++) c.fillRect(px + hash(x + k, y) * 30, py + hash(x, y + k) * 30, 2, 2);
    } else if (t === T.ROCK) {
      c.fillStyle = '#6e6a60';
      c.beginPath(); c.ellipse(px + 10 + r * 10, py + 14, 9, 7, 0, 0, 7); c.fill();
      c.fillStyle = '#a7a294';
      c.beginPath(); c.ellipse(px + 20, py + 20 - r * 6, 7, 5, 0, 0, 7); c.fill();
    } else if (t === T.WATER) {
      c.strokeStyle = 'rgba(255,255,255,0.15)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(px + 6, py + 12 + r * 8); c.lineTo(px + 16, py + 10 + r * 8); c.stroke();
    } else if (t === T.FERTILE) {
      c.strokeStyle = 'rgba(0,0,0,0.18)';
      for (let k = 6; k < TILE; k += 8) { c.beginPath(); c.moveTo(px + 2, py + k); c.lineTo(px + TILE - 2, py + k); c.stroke(); }
    } else if (t === T.PAVED) {
      c.strokeStyle = 'rgba(40,35,30,0.25)'; c.lineWidth = 1;
      for (let k = 0; k < TILE; k += 8) { c.beginPath(); c.moveTo(px, py + k + 0.5); c.lineTo(px + TILE, py + k + 0.5); c.stroke(); }
      for (let k = 0; k < 4; k++) { const ox = ((k % 2) * 8 + 4); for (let q = ox; q < TILE; q += 16) { c.beginPath(); c.moveTo(px + q + 0.5, py + k * 8); c.lineTo(px + q + 0.5, py + k * 8 + 8); c.stroke(); } }
      if (r < 0.15) { c.fillStyle = 'rgba(60,90,40,0.5)'; c.fillRect(px + r * 100 % 24, py + 12, 6, 3); } // трава крізь бруківку
    } else if (t === T.RUIN) {
      c.fillStyle = 'rgba(50,45,40,0.35)';
      for (let k = 0; k < 5; k++) c.fillRect(px + hash(x + k, y * 3) * 26, py + hash(x * 3, y + k) * 26, 4 + k, 3);
    } else if (t === T.WASTE) {
      c.fillStyle = 'rgba(60,50,40,0.35)';
      if (r < 0.25) c.fillRect(px + 8, py + 10, 14, 6); // уламки
      if (r > 0.8) { c.fillStyle = '#5a5a5a'; c.fillRect(px + 12, py + 6, 4, 18); } // стовп без проводів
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
    if (!visible(r)) continue;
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
