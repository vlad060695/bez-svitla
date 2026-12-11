// Процедурна графіка: будівлі, юніти, дерева, ефекти. Усе малюється в світових пікселях (1 клітинка = ts).
import { UNITS, PLAYER_COLOR, PLAYER_COLOR2 } from './config.js';
import { buildingAt } from './world.js';

const TAU = Math.PI * 2;
const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const circ = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const ell = (c, x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
const line = (c, x0, y0, x1, y1, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
const poly = (c, pts, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
function emoji(c, ch, x, y, size) { c.font = size + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(ch, x, y); }

const WALL = '#f3ecd8', WALL_SH = '#d6ccb0', STRAW = '#d4b04c', STRAW_D = '#a98a30', STRAW_L = '#ecd070', LOG = '#7a5230', LOG_D = '#5a3a20', LOG_L = '#9a6a3a', STONE = '#a9a496', STONE_D = '#837e70', STONE_L = '#cbc6b6';
const BLUE = '#2a5db0', RED = '#c23a32';
const hr = (a, b = 0) => { let h = Math.imul(a * 374761393 + b * 668265263 + 1, 1274126177); h ^= h >>> 13; return ((h >>> 0) % 10000) / 10000; };

// ---------------- будівельні блоки ----------------
// Солом'яний/кущовий дах-«шатро» (вид 3/4): передній схил + затінені боки, смуги, торочки по краю.
function roofHip(c, x0, x1, yT, yE, ins, col, colD, colL, seed = 1) {
  poly(c, [x0, yE, x0 + ins, yT, x1 - ins, yT, x1, yE], col);
  poly(c, [x0, yE, x0 + ins, yT, x0 + ins + 4, yT, x0 + 5, yE], colD);
  poly(c, [x1, yE, x1 - ins, yT, x1 - ins - 4, yT, x1 - 5, yE], colD);
  for (let y = yT + 3; y < yE; y += 3) {
    const t = (y - yT) / (yE - yT), lx = x0 + ins * (1 - t) + 3, rx = x1 - ins * (1 - t) - 3;
    c.globalAlpha = 0.45; rect(c, lx, y, rx - lx, 1, colD); c.globalAlpha = 1;
    for (let xx = lx + hr(seed, y) * 3; xx < rx - 2; xx += 4 + hr(xx | 0, y) * 3) rect(c, xx, y - 1, 2, 1, colL);
  }
  rect(c, x0 - 1, yE, x1 - x0 + 2, 2, colD);
  for (let xx = x0; xx < x1; xx += 2) rect(c, xx, yE + 2, 1, 1 + ((hr(xx | 0, seed) * 2) | 0), colD);
  rect(c, x0 + ins - 1, yT - 1, x1 - x0 - 2 * ins + 2, 2, colD); rect(c, x0 + ins, yT - 1, x1 - x0 - 2 * ins, 1, colL);
}
function windowHata(c, x, y, w = 8, h = 8, sh = BLUE) {
  rect(c, x - 3, y, 3, h, sh); rect(c, x + w, y, 3, h, sh);
  rect(c, x - 1, y - 1, w + 2, h + 2, '#f8f4e8'); rect(c, x, y, w, h, '#233f66'); rect(c, x, y, w, 2, '#3d6a9e');
  rect(c, x + w / 2 - .5, y, 1, h, '#f8f4e8'); rect(c, x, y + h / 2 - .5, w, 1, '#f8f4e8'); rect(c, x - 2, y + h + 1, w + 4, 2, '#b8a888');
}
function doorHata(c, x, y, w, h, col = '#6a4527') {
  rect(c, x - 1, y - 1, w + 2, h + 1, '#f8f4e8'); rect(c, x, y, w, h, col); rect(c, x + w / 2, y, .8, h, '#3a2412');
  rect(c, x + w - 2.5, y + h / 2, 1.2, 1.2, '#d4b04c'); rect(c, x, y, w, 1.5, 'rgba(0,0,0,0.25)');
}
function trimBand(c, x, y, w) { for (let i = 0; i < w; i += 3) rect(c, x + i, y, 2, 2, i % 6 ? RED : '#f3ecd8'); rect(c, x, y + 2, w, .8, '#8a2a22'); }
function brickChimney(c, x, y) { rect(c, x, y, 7, 12, '#9a5a40'); rect(c, x + 5, y, 2, 12, '#7a4430'); for (let i = 0; i < 3; i++) rect(c, x, y + 3 + i * 3, 7, .6, '#5a3020'); rect(c, x - 1, y - 2, 9, 3, '#5a3a2a'); rect(c, x + 1, y - 2, 5, 1.2, '#1a1210'); }
function tarpPatch(c, x, y, w, h, col = '#3f74b0') { poly(c, [x, y, x + w, y + 1, x + w - 1, y + h, x + 2, y + h - 1], col); rect(c, x + 1, y + 1, w - 3, 1, 'rgba(255,255,255,.25)'); line(c, x + w * .5, y, x + w * .45, y + h, 'rgba(0,0,0,.25)', .8); rect(c, x + 2, y + h - 1, 3, 2, '#2a2a2a'); rect(c, x + w - 6, y + h - 2, 3, 2, '#2a2a2a'); }
function sheetPatch(c, x, y, w, h) { rect(c, x, y, w, h, '#9aa2a6'); for (let i = 1; i < w; i += 3) rect(c, x + i, y, 1, h, '#7e868a'); rect(c, x, y, w, 1, '#c8d0d4'); rect(c, x + w - 2, y + h - 2, 1.5, 1.5, '#8a4a2a'); rect(c, x + 2, y + 2, 2, 1, '#9a5a30'); }
function hataBody(c, x, y, w, h, o = {}) {
  const wy = y + Math.round(h * 0.44), bot = y + h - 2, wl = o.wall || WALL, ws = o.wallSh || WALL_SH;
  rect(c, x + 2, wy, w - 4, bot - wy, wl); rect(c, x + 2, wy, w - 4, 3, ws); rect(c, x + w - 7, wy, 5, bot - wy, ws);
  rect(c, x + 2, bot - 4, w - 4, 4, o.plinth || '#4373b4'); rect(c, x + 2, bot - 4, w - 4, 1, '#6a96d0');
  for (let i = 0; i < 12; i++) rect(c, x + 4 + hr(i, w) * (w - 10), wy + 5 + hr(w, i) * (bot - wy - 10), 1, 1, 'rgba(150,130,90,.35)');
  roofHip(c, x - 2, x + w + 2, y + 2, wy + 2, Math.round(w * 0.2), o.roof || STRAW, o.roofD || STRAW_D, o.roofL || STRAW_L, o.seed || 1);
  if (o.patch === 'tarp') tarpPatch(c, x + w * .5, y + 6, w * .26, 11, o.patchCol);
  else if (o.patch === 'sheet') sheetPatch(c, x + w * .3, y + 7, w * .3, 10);
  if (o.patch2 === 'sheet') sheetPatch(c, x + w * .12, y + 12, 10, 8);
  if (o.trim !== false && w >= 40) trimBand(c, x + 4, wy + 4, w - 8);
  if (w >= 48) {
    if (!o.noWin) { windowHata(c, x + 9, wy + 9); windowHata(c, x + w - 17, wy + 9); }
    if (!o.noDoor) doorHata(c, x + w / 2 - 5, wy + 9, 10, bot - wy - 9, o.door);
  } else { windowHata(c, x + 5, wy + 7, 6, 6); doorHata(c, x + w - 12, wy + 7, 7, bot - wy - 7, o.door); }
  return { wy, bot };
}
function barrel(c, x, y, w = 8, h = 10, col = '#8a5a30') { rect(c, x, y, w, h, col); rect(c, x + w - 2, y, 2, h, 'rgba(0,0,0,.25)'); rect(c, x, y + 2, w, 1, '#3a3a3a'); rect(c, x, y + h - 3, w, 1, '#3a3a3a'); rect(c, x + 1, y - 1, w - 2, 2, '#b8854a'); }
function sunflower(c, x, y) { rect(c, x, y, 1.5, 12, '#4a7a30'); circ(c, x + .7, y, 3, '#f2c230'); circ(c, x + .7, y, 1.4, '#5a3a18'); rect(c, x - 2, y + 5, 3, 1.5, '#5a8a38'); }
function sack(c, x, y, col) { ell(c, x, y, 4.5, 5, col || '#cdb98a'); rect(c, x - 2, y - 6, 4, 2, '#8a7650'); rect(c, x - 3, y - 2, 2, 5, 'rgba(255,255,255,.2)'); }
function crate(c, x, y, s) { rect(c, x, y, s, s, '#a07a48'); c.strokeStyle = '#6a4a28'; c.lineWidth = 1; c.strokeRect(x + .5, y + .5, s - 1, s - 1); line(c, x, y, x + s, y + s, '#6a4a28', 1); }
function logpile(c, x, y, n) { for (let r = 0; r < n; r++) for (let k = 0; k < n - r; k++) { const lx = x + k * 5 + r * 2.5, ly = y - r * 4; circ(c, lx, ly, 2.4, LOG); circ(c, lx, ly, 1.3, '#d9b080'); } }
function anvil(c, x, y) { rect(c, x, y + 4, 8, 3, '#3a3a3e'); rect(c, x + 1, y + 1, 7, 3, '#55565c'); poly(c, [x - 3, y + 1, x + 1, y + 1, x + 1, y + 3, x - 1, y + 3], '#55565c'); rect(c, x + 1, y + 1, 7, 1, '#8a8c92'); }
function fenceRect(c, x, y, w, h, post = 3) {
  rect(c, x, y + 3, w, 2, LOG); rect(c, x, y + h - 4, w, 2, LOG); rect(c, x + 1, y + 6, w - 2, 1, 'rgba(0,0,0,.15)');
  rect(c, x, y, 2, h, LOG); rect(c, x + w - 2, y, 2, h, LOG_D);
  for (let i = 0; i < w; i += 9) { rect(c, x + i, y, post, 7, i % 2 ? LOG : LOG_D); rect(c, x + i, y + h - 6, post, 7, i % 2 ? LOG_D : LOG); }
  for (let i = 0; i < h; i += 9) { rect(c, x, y + i, 5, post, LOG); rect(c, x + w - 5, y + i, 5, post, LOG_D); }
}
function stoneWall(c, x, y, w, h, seed = 1) {
  rect(c, x, y, w, h, STONE); rect(c, x + w - 7, y, 7, h, STONE_D);
  for (let j = 0; j < h; j += 4) for (let i = (j / 4 & 1) * 3; i < w; i += 7) { const q = hr(i, j + seed); rect(c, x + i, y + j, 6, 3, q < .33 ? STONE_L : q < .66 ? STONE : STONE_D); rect(c, x + i, y + j + 3, 6, 1, 'rgba(0,0,0,.18)'); }
  rect(c, x, y, 5, h, 'rgba(255,255,255,.12)');
}

// ---------------- динамічні дрібниці ----------------
function smoke(c, x, y, g, id, n = 4, sc = 1) {
  for (let i = 0; i < n; i++) {
    const ph = (g.t * 0.45 + i / n + id * 0.137) % 1, s = Math.round((2 + ph * 4) * sc);
    c.globalAlpha = (1 - ph) * 0.55; c.fillStyle = ph < .5 ? '#ececec' : '#c4c4c4';
    c.fillRect(Math.round(x + ph * 9 + Math.sin(ph * 7 + i * 2) * 2 - s / 2), Math.round(y - ph * 30 * sc), s, s);
  }
  c.globalAlpha = 1;
}
function flicker(g, id, sp = 1) { return 0.55 + 0.25 * Math.sin(g.t * 11 * sp + id) + 0.2 * Math.sin(g.t * 23 * sp + id * 2.3); }
function forgeGlow(c, x, y, w, h, g, id) {
  const f = flicker(g, id);
  c.globalAlpha = 0.9; rect(c, x, y, w, h, '#2a1208');
  c.globalAlpha = f; rect(c, x + 1, y + h * .35, w - 2, h * .65 - 1, '#ff8a2a'); rect(c, x + 2, y + h * .55, w - 4, h * .4, '#ffd070');
  c.globalAlpha = 0.18 * f; ell(c, x + w / 2, y + h / 2 + 1, w * 1.3, h * 1.2, '#ff8a2a');
  c.globalAlpha = 1;
  for (let i = 0; i < 3; i++) { // іскри
    const ph = (g.t * 1.4 + i / 3 + id * .31) % 1; c.globalAlpha = 1 - ph; rect(c, Math.round(x + w * .4 + (i - 1) * 4 + ph * 6), Math.round(y + h * .3 - ph * 12 + ph * ph * 10), 1.5, 1.5, '#ffd070');
  }
  c.globalAlpha = 1;
}
let flagCols = null; // [верх, низ] для ворожих прапорів
function flag(c, x, y, h, g, id, w = 16, hh = 10) {
  const c1 = flagCols ? flagCols[0] : PLAYER_COLOR2, c2 = flagCols ? flagCols[1] : PLAYER_COLOR;
  rect(c, x, y - h, 2, h, '#4a3a2a'); rect(c, x - .5, y - h - 2, 3, 3, '#d4b04c');
  for (let i = 0; i < w; i += 2) {
    const off = Math.round(Math.sin(g.t * 4.2 + id + i * 0.38) * (0.4 + i / w * 1.6));
    rect(c, x + 2 + i, y - h + off + 1, 2, hh / 2, c1); rect(c, x + 2 + i, y - h + off + 1 + hh / 2, 2, hh / 2, c2);
  }
}
const ENEMY_FLAGS = { orda: ['#6b5a3a', '#3a2f22'], eu: ['#2b4fa8', '#f2d230'], raiders: ['#a83b2b', '#1e1a18'] };
function pennant(c, x, y, g, id, col = PLAYER_COLOR2) {
  for (let i = 0; i < 8; i += 2) { const off = Math.round(Math.sin(g.t * 5 + id + i * 0.5) * (0.3 + i * 0.25)); poly(c, [x + 1 + i, y + off, x + 3 + i, y + off, x + 3 + i, y + 5 - i * .5 + off, x + 1 + i, y + 5 - i * .6 + off], i % 4 ? PLAYER_COLOR : col); }
}

// ---------------- кеш будівель ----------------
const BRS = 2, BPAD = 8, OUT = '#2a1c12';
const bCache = new Map();
function bake(key, w, h, up, fn, o = {}) {
  let e = bCache.get(key); if (e) return e;
  const fg = mkCv((w + BPAD * 2) * BRS, (h + up + BPAD) * BRS), x = fg.getContext('2d');
  x.scale(BRS, BRS); x.translate(BPAD, up); fn(x, w, h, o);
  const sil = mkCv(fg.width, fg.height), s = sil.getContext('2d');
  s.drawImage(fg, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = OUT; s.fillRect(0, 0, sil.width, sil.height);
  const cv = mkCv(fg.width, fg.height), c = cv.getContext('2d');
  if (o.shadow !== false) { c.globalAlpha = 0.24; c.fillStyle = '#000'; c.beginPath(); c.ellipse((BPAD + w / 2 + 3) * BRS, (up + h - 1) * BRS, (w / 2 + 1) * BRS, Math.min(8, h * 0.14) * BRS, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }
  c.drawImage(sil, -BRS, 0); c.drawImage(sil, BRS, 0); c.drawImage(sil, 0, -BRS); c.drawImage(sil, 0, BRS);
  c.drawImage(fg, 0, 0);
  e = { cv, up }; bCache.set(key, e); return e;
}
const blit = (c, e, x, y) => c.drawImage(e.cv, x - BPAD, y - e.up, e.cv.width / BRS, e.cv.height / BRS);

// ---------------- статичні шари будівель (origin = лівий верхній кут будівлі) ----------------
const SB = {};
SB.hata = (c, w, h) => {
  hataBody(c, 1, 3, w - 2, h - 3, { seed: 3, patch: 'tarp' });
  brickChimney(c, w - 20, 5);
  sunflower(c, 4, h - 20); sunflower(c, 9, h - 18);
  circ(c, 12, h - 5, 2, '#e24c8e'); circ(c, 16, h - 4, 2, '#f0c030'); circ(c, w - 8, h - 5, 2, '#e24c8e');
};
SB.keep = (c, w, h) => {
  // кам'яна основа й подвір'я
  rect(c, 6, h * .5, w - 12, h * .5 - 3, '#e6dec4'); rect(c, 6, h * .5, w - 12, 4, WALL_SH);
  stoneWall(c, 4, h - 14, w - 8, 12, 4);
  // бічні башточки
  for (const tx of [2, w - 26]) {
    stoneWall(c, tx, h * .32, 24, h * .6, tx); rect(c, tx, h * .32, 24, 4, STONE_L);
    for (let i = 0; i < 4; i++) rect(c, tx + 1 + i * 6, h * .32 - 3, 4, 4, STONE_L);
    poly(c, [tx - 3, h * .32, tx + 12, h * .08, tx + 27, h * .32], '#8a2a1e'); poly(c, [tx + 12, h * .08, tx + 27, h * .32, tx + 18, h * .32], '#6a1e16');
    rect(c, tx + 10, h * .45, 4, 8, '#1a1612');
  }
  // головний дах із мальованою «хатою»
  const body = hataBody(c, 22, 10, w - 44, h * .62, { seed: 9, trim: true, noWin: true, noDoor: true, wallSh: '#d6ccb0', patch: 'sheet' });
  // ґанок
  rect(c, w / 2 - 17, h - 40, 34, 4, LOG); for (const px of [w / 2 - 15, w / 2 + 11]) { rect(c, px, h - 36, 4, 28, LOG_L); rect(c, px + 3, h - 36, 1, 28, LOG_D); }
  rect(c, w / 2 - 17, h - 12, 34, 4, '#9a9488'); rect(c, w / 2 - 20, h - 8, 40, 4, STONE);
  doorHata(c, w / 2 - 8, h - 34, 16, 26, '#5a3a20'); poly(c, [w / 2 - 9, h - 35, w / 2, h - 44, w / 2 + 9, h - 35], '#5a3a20');
  trimBand(c, w / 2 - 13, h - 37, 26);
  // герб над дверима (тризуб)
  rect(c, w / 2 - .7, h - 50, 1.5, 6, '#f2c230'); rect(c, w / 2 - 3.5, h - 51, 1.4, 5, '#f2c230'); rect(c, w / 2 + 2.2, h - 51, 1.4, 5, '#f2c230'); rect(c, w / 2 - 3.5, h - 46, 7.5, 1.4, '#f2c230');
  windowHata(c, 31, h * .58, 9, 9); windowHata(c, w - 41, h * .58, 9, 9);
  barrel(c, w - 34, h - 17, 8, 10); sack(c, 12, h - 8); crate(c, 17, h - 14, 9);
  rect(c, w / 2 - 2, 2, 4, 5, LOG_D); // щогла
};
SB.store = (c, w, h) => {
  for (let i = 0; i < w - 6; i += 5) rect(c, 3 + i, 18, 4.5, h - 20, i % 2 ? '#9a7448' : '#a98150'); rect(c, 3, 18, w - 6, 4, '#7a5430'); rect(c, w - 12, 18, 9, h - 20, 'rgba(0,0,0,.18)');
  poly(c, [0, 20, 6, 4, w - 6, 4, w, 20], '#7a5230');
  for (let i = 0; i < 6; i++) rect(c, 3 + i * 9.5, 5, 2, 15, i % 2 ? '#8a6040' : '#6a4426');
  sheetPatch(c, 10, 6, 20, 11); tarpPatch(c, 36, 6, 18, 10, '#8a8a52'); rect(c, 2, 4, w - 4, 1.6, '#a98150');
  rect(c, w / 2 - 10, h - 24, 20, 22, '#4a3018'); rect(c, w / 2 - 10, h - 24, 20, 2, '#2a1a10'); rect(c, w / 2 - .5, h - 24, 1, 22, '#2a1a10'); line(c, w / 2 - 10, h - 24, w / 2 - .5, h - 3, '#6a4a28', 1); line(c, w / 2 + .5, h - 24, w / 2 + 10, h - 3, '#6a4a28', 1);
  sack(c, 10, h - 8); sack(c, 20, h - 6, '#b9a578'); crate(c, w - 18, h - 14, 11); crate(c, w - 13, h - 25, 9); barrel(c, 4, h - 20, 7, 9);
};
SB.granary = (c, w, h) => {
  for (const px of [7, w - 11]) rect(c, px, h - 10, 4, 7, STONE_D);
  rect(c, 5, 18, w - 10, h - 28, '#c7a465'); for (let i = 0; i < h - 30; i += 4) rect(c, 5, 20 + i, w - 10, 1, '#a88848'); rect(c, w - 16, 18, 11, h - 28, 'rgba(0,0,0,.15)');
  rect(c, 3, h - 11, w - 6, 3, LOG_D);
  roofHip(c, 0, w, 3, 22, 14, STRAW, STRAW_D, STRAW_L, 5);
  doorHata(c, w / 2 - 5, h - 30, 10, 19, '#6a4527'); line(c, w / 2 - 12, h - 10, w / 2 - 6, h - 20, LOG, 1.5); line(c, w / 2 - 14, h - 10, w / 2 - 8, h - 20, LOG, 1.5);
  sack(c, 14, h - 5); sack(c, w - 14, h - 5, '#d6c590'); sack(c, w - 20, h - 4, '#cdb98a');
  trimBand(c, 8, 24, w - 16);
};
SB.woodcutter = (c, w, h) => {
  rect(c, 3, 12, w - 6, h - 14, '#8a6038'); for (let i = 0; i < w - 8; i += 4) rect(c, 4 + i, 12, 1, h - 14, '#6a4426'); rect(c, w - 11, 12, 8, h - 14, 'rgba(0,0,0,.2)');
  poly(c, [0, 14, w / 2, 3, w, 14], STRAW); poly(c, [0, 14, w / 2, 3, w / 2, 6, 3, 14], STRAW_D); rect(c, 0, 13, w, 2, STRAW_D);
  rect(c, 8, 20, 9, h - 22, '#2a1a10'); logpile(c, w - 8, h - 4, 3); rect(c, 2, h - 8, 7, 4, '#c89a60'); circ(c, 5, h - 6, 1.6, '#e8c890');
  line(c, 20, 20, 20, 26, '#7a5230', 1.4); rect(c, 18, 19, 4, 2, '#aab2b8');
};
SB.quarry = (c, w, h) => {
  rect(c, 1, 1, w - 2, h - 2, '#6e6a60');
  for (const [x, y, rx, ry, col] of [[16, 20, 12, 9, '#8a8578'], [40, 38, 14, 10, '#a7a294'], [14, 44, 9, 6, '#7a766a'], [48, 14, 8, 6, '#948f82']]) { ell(c, x, y + 2, rx, ry, '#4a463e'); ell(c, x, y, rx, ry, col); ell(c, x - 2, y - 2, rx * .55, ry * .5, 'rgba(255,255,255,.14)'); }
  for (let i = 0; i < 18; i++) rect(c, 3 + hr(i, 1) * (w - 8), 3 + hr(1, i) * (h - 8), 2 + hr(i, 2) * 3, 2, hr(i, 3) < .5 ? '#5a564c' : '#b0ab9c');
  // дерев'яний кран і візок
  line(c, 40, 6, 52, 20, LOG, 2.5); line(c, 58, 6, 52, 20, LOG_D, 2.5); line(c, 40, 6, 58, 6, LOG, 2); line(c, 44, 6, 44, 18, '#c8c8c8', .8);
  rect(c, 42, 17, 5, 4, '#7a766a');
  rect(c, 8, 50, 14, 8, '#7a5230'); rect(c, 8, 50, 14, 2, LOG_L); circ(c, 11, 59, 2.4, '#222'); circ(c, 20, 59, 2.4, '#222'); rect(c, 9, 46, 12, 4, '#8a8578');
  line(c, 28, 50, 36, 42, '#5a3a20', 2); line(c, 33, 41, 39, 45, '#aaa', 2);
};
SB.market = (c, w, h) => {
  rect(c, 3, 8, w - 6, h - 10, '#b79c68'); for (let i = 0; i < 40; i++) rect(c, 5 + hr(i, 5) * (w - 12), 10 + hr(5, i) * (h - 14), 3, 1, hr(i, 9) < .5 ? '#a58a58' : '#c6ad78');
  const aw = [[4, 14, 26, '#d9362d'], [34, 8, 26, '#2a5db0'], [66, 14, 26, '#d9b640']];
  aw.forEach(([x, y, ww, col], k) => {
    rect(c, x + 2, y + 6, 2, 26, LOG); rect(c, x + ww - 4, y + 6, 2, 26, LOG_D);
    rect(c, x + 1, y + 28, ww - 2, 5, '#8a6a3a'); rect(c, x + 1, y + 28, ww - 2, 1.5, LOG_L);
    // товар
    for (let i = 0; i < 5; i++) circ(c, x + 5 + i * 4.4, y + 26, 2.3, ['#d44a2a', '#6aa03a', '#e8b030', '#c8d8a0', '#a8602a'][(i + k) % 5]);
    poly(c, [x - 1, y + 6, x + 2, y - 1, x + ww - 2, y - 1, x + ww + 1, y + 6], col);
    for (let i = 0; i < ww; i += 5) rect(c, x + i, y - 1, 2.5, 7, i % 10 ? 'rgba(255,255,255,.65)' : col);
    for (let i = 0; i < ww; i += 3) rect(c, x + i, y + 6, 2, 2 + (i % 2), i % 6 ? col : '#f3ecd8');
    rect(c, x - 1, y + 6, ww + 2, 1, 'rgba(0,0,0,.25)');
  });
  barrel(c, 8, h - 28, 9, 11, '#7a5230'); crate(c, 20, h - 22, 11); sack(c, 40, h - 12); sack(c, 48, h - 10, '#b9a578');
  // ваги
  rect(c, 66, h - 24, 1.4, 14, '#555'); line(c, 62, h - 22, 72, h - 22, '#777', 1); rect(c, 60, h - 20, 5, 1, '#c8c8c0'); rect(c, 70, h - 20, 5, 1, '#c8c8c0'); circ(c, 62, h - 14, 3, '#a8a8a0');
  // чорний прилавок із машин: двері-«Жигулі»
  rect(c, 76, h - 22, 14, 10, '#8a3a2a'); rect(c, 76, h - 22, 14, 2, '#a85a44'); rect(c, 78, h - 20, 8, 3, '#1c2428');
};
const forgeBody = (c, w, h, o) => {
  const { wy, bot } = hataBody(c, 1, 3, w - 2, h - 3, { roof: o.r1, roofD: o.r2, roofL: o.r3 || o.r1, seed: o.seed, wall: o.wall, patch: o.patch, noWin: true, noDoor: true, trim: false });
  brickChimney(c, w - 20, 5); return { wy, bot };
};
SB.forkmaker = (c, w, h) => {
  const { wy, bot } = forgeBody(c, w, h, { r1: '#7a5230', r2: '#5a3a20', r3: '#9a6a3a', seed: 4, patch: 'sheet' });
  rect(c, 7, wy + 8, 16, 14, '#2a1a10'); rect(c, 6, wy + 7, 18, 2, STONE_L); rect(c, 6, wy + 7, 2, 16, STONE); rect(c, 22, wy + 7, 2, 16, STONE_D); // горно
  anvil(c, 36, bot - 10); doorHata(c, 48, wy + 8, 9, bot - wy - 8);
  for (let i = 0; i < 4; i++) { line(c, 29 + i * 2.2, bot - 3, 28 + i * 2.2, wy + 2, '#7a5230', 1); line(c, 27.4 + i * 2.2, wy + 4, 30 + i * 2.2, wy + 4, '#c8ccd0', 1.2); } // вила біля стіни
  trimBand(c, 28, wy + 3, 28);
};
SB.sabresmith = (c, w, h) => {
  const { wy, bot } = forgeBody(c, w, h, { r1: '#8a3a2a', r2: '#5a2418', r3: '#a85a44', seed: 5, patch: 'tarp', wall: '#e6dcc0' });
  rect(c, 7, wy + 8, 16, 14, '#2a1a10'); rect(c, 6, wy + 7, 18, 2, STONE_L); rect(c, 6, wy + 7, 2, 16, STONE); rect(c, 22, wy + 7, 2, 16, STONE_D);
  anvil(c, 36, bot - 10); doorHata(c, 48, wy + 8, 9, bot - wy - 8, '#5a2a1a');
  for (let i = 0; i < 3; i++) { line(c, 30 + i * 3, bot - 3, 33 + i * 3, wy + 4, '#dfe6ea', 1.2); rect(c, 31.5 + i * 3, wy + 9 - i * .4, 3, 1, '#f2c230'); }
};
SB.bowyer = (c, w, h) => {
  const { wy, bot } = hataBody(c, 1, 3, w - 2, h - 3, { roof: '#5f7a3a', roofD: '#3f5a28', roofL: '#7d9a4c', seed: 6, patch2: 'sheet', noWin: false, plinth: '#3e6a3a' });
  brickChimney(c, w - 20, 5);
  // луки на стіні та мішень
  for (let i = 0; i < 2; i++) { c.strokeStyle = '#7a5230'; c.lineWidth = 1.4; c.beginPath(); c.arc(w - 8 - i * 7, wy + 14, 6, -1.2, 1.2); c.stroke(); line(c, w - 8 - i * 7 + 2.5, wy + 8.6, w - 8 - i * 7 + 2.5, wy + 19.4, '#ecebe0', .6); }
  circ(c, 10, h - 12, 7, '#e8dcc0'); circ(c, 10, h - 12, 5, '#c23a32'); circ(c, 10, h - 12, 3, '#e8dcc0'); circ(c, 10, h - 12, 1.4, '#c23a32'); rect(c, 9, h - 6, 2, 6, LOG); line(c, 10, h - 12, 14, h - 18, '#ecebe0', 1);
};
SB.armory = (c, w, h) => {
  const { wy, bot } = hataBody(c, 1, 3, w - 2, h - 3, { roof: '#6a6a72', roofD: '#4a4a52', roofL: '#8a8a94', seed: 7, wall: '#cfcabb', wallSh: '#aaa596', patch: 'sheet', plinth: '#6a6a72', noWin: true });
  brickChimney(c, w - 20, 5);
  for (const [sx, col] of [[10, '#2b4fa8'], [w - 22, '#c23a32']]) { circ(c, sx + 6, wy + 13, 7, '#b0b4b8'); circ(c, sx + 6, wy + 13, 5.4, col); rect(c, sx + 5.4, wy + 8, 1.4, 10, '#f2c230'); rect(c, sx + 2, wy + 12.4, 8, 1.4, '#f2c230'); }
  rect(c, 26, wy + 5, 12, 2, LOG); for (let i = 0; i < 4; i++) line(c, 27 + i * 3, wy + 7, 27 + i * 3, wy + 17, i % 2 ? '#c8ccd0' : '#7a5230', 1.2);
};
SB.bakery = (c, w, h) => {
  const { wy, bot } = hataBody(c, 1, 3, w - 2, h - 3, { roof: '#b5532f', roofD: '#8a3a20', roofL: '#d07040', seed: 8, noWin: true, noDoor: true, patch2: 'sheet' });
  brickChimney(c, 32, 4);
  windowHata(c, 7, wy + 9); doorHata(c, 22, wy + 9, 9, bot - wy - 9);
  // піч-купол
  poly(c, [42, bot, 44, bot - 14, 50, bot - 20, 58, bot - 14, 60, bot], '#a8603c'); rect(c, 44, bot - 14, 16, 1, '#c8805a'); for (let i = 0; i < 3; i++) rect(c, 44 + i * 5, bot - 12, 4, 1, '#8a4a2c');
  rect(c, 48, bot - 9, 7, 6, '#1a0c06');
  // хлібини на підвіконні
  ell(c, 11, wy + 19, 3, 1.6, '#c8803a'); ell(c, 16, wy + 19, 3, 1.6, '#d89a4a');
  rect(c, 3, bot - 6, 4, 6, '#c8a060'); rect(c, 3, bot - 8, 4, 2, '#8a6a3a');
};
SB.distillery = (c, w, h) => {
  const { wy, bot } = hataBody(c, 1, 3, w - 2, h - 3, { roof: '#a07040', roofD: '#6a4828', roofL: '#c09060', seed: 10, patch: 'tarp', patchCol: '#5a8a5a', noWin: true, noDoor: true });
  windowHata(c, 7, wy + 9); doorHata(c, 22, wy + 9, 9, bot - wy - 9);
  // апарат: казан + змійовик
  circ(c, 50, bot - 12, 9, '#c87533'); circ(c, 47, bot - 15, 3.4, '#f0b878'); rect(c, 42, bot - 4, 16, 3, '#6a4a28');
  rect(c, 48, bot - 28, 4, 9, '#b8662a'); rect(c, 47, bot - 30, 6, 3, '#d88a40'); line(c, 52, bot - 28, 58, bot - 20, '#b8662a', 2.4); line(c, 58, bot - 20, 58, bot - 8, '#b8662a', 2.4);
  rect(c, 56, bot - 8, 4, 5, '#8ab0c8'); rect(c, 56, bot - 8, 4, 1, '#cfe8f4');
  barrel(c, 36, bot - 10, 7, 10, '#6a4a28');
};
SB.tavern = (c, w, h) => {
  const { wy, bot } = hataBody(c, 1, 3, w - 2, h - 3, { roof: '#8a4a30', roofD: '#5a2a18', roofL: '#a8664a', seed: 11, patch: 'sheet', noWin: true, plinth: '#8a3a2a' });
  brickChimney(c, w - 20, 5);
  windowHata(c, 7, wy + 9, 8, 8, '#8a3a2a'); windowHata(c, w - 17, wy + 9, 8, 8, '#8a3a2a');
  // вивіска-кухоль
  rect(c, w - 10, wy + 4, 2, 5, LOG_D); rect(c, w - 14, wy + 7, 12, 11, '#e0b050'); rect(c, w - 14, wy + 7, 12, 1.5, '#f0cc70'); rect(c, w - 12, wy + 10, 6, 6, '#f8f0d0'); rect(c, w - 12, wy + 10, 6, 2, '#fff'); rect(c, w - 6, wy + 11, 2, 4, '#f8f0d0');
  barrel(c, 3, bot - 11, 8, 11, '#8a5a30'); barrel(c, 11, bot - 8, 7, 8, '#6a4a28');
  rect(c, 38, bot - 6, 12, 2, LOG_L); rect(c, 39, bot - 4, 2, 4, LOG_D); rect(c, 47, bot - 4, 2, 4, LOG_D); // лава
};
SB.barracks = (c, w, h) => {
  rect(c, 4, 6, w - 8, h - 8, '#7a6a44'); for (let i = 0; i < 70; i++) rect(c, 6 + hr(i, 2) * (w - 12), 10 + hr(2, i) * (h - 16), 2, 1, hr(i, 4) < .5 ? '#6a5a38' : '#8a7a54');
  // казарма-курінь (довга хата)
  const { wy, bot } = hataBody(c, 18, 26, w - 36, 46, { roof: '#9a3a2a', roofD: '#6a2418', roofL: '#b85a44', seed: 12, patch: 'tarp', patchCol: '#3f74b0', noWin: true, plinth: '#6a2418', trim: true });
  doorHata(c, w / 2 - 6, wy + 10, 12, bot - wy - 10, '#3a2412'); windowHata(c, 28, wy + 10, 7, 7); windowHata(c, w - 36, wy + 10, 7, 7);
  // стійка зі списами/вилами і мішень-опудало
  rect(c, 24, h - 22, 2, 14, LOG); for (let i = 0; i < 4; i++) { line(c, 27 + i * 3, h - 8, 28 + i * 3, h - 26, '#7a5230', 1.2); poly(c, [27 + i * 3, h - 26, 29 + i * 3, h - 26, 28 + i * 3, h - 31], '#d6d6d6'); }
  rect(c, w - 28, h - 26, 2, 18, LOG); rect(c, w - 33, h - 24, 12, 2, LOG); circ(c, w - 27, h - 29, 3.4, '#d4b04c'); rect(c, w - 31, h - 22, 8, 8, '#8a6a3a');
  circ(c, 12, h - 14, 5, '#f2c230'); circ(c, 12, h - 14, 3.4, '#2b4fa8'); // щит
  // частокіл
  const log = (px, py) => { rect(c, px, py, 5, 12, LOG); rect(c, px + 3.5, py, 1.5, 12, LOG_D); poly(c, [px, py, px + 2.5, py - 4, px + 5, py], LOG_L); };
  for (let i = 0; i < w - 6; i += 5.5) { log(i + 2, 3); if (Math.abs(i + 5 - w / 2) > 12) log(i + 2, h - 14); }
  for (let j = 10; j < h - 14; j += 5.5) { log(1, j); log(w - 6, j); }
  rect(c, w / 2 - 11, h - 18, 3, 16, LOG_L); rect(c, w / 2 + 8, h - 18, 3, 16, LOG_L); rect(c, w / 2 - 11, h - 20, 22, 3, LOG_D);
};
SB.tower = (c, w, h) => {
  stoneWall(c, 8, 14, w - 16, h - 16, 3); rect(c, 8, 14, 7, h - 16, 'rgba(255,255,255,.12)');
  // дерев'яний гурт
  rect(c, 4, 10, w - 8, 8, LOG); for (let i = 0; i < w - 10; i += 4) rect(c, 5 + i, 10, 1, 8, LOG_D); rect(c, 4, 10, w - 8, 1.5, LOG_L);
  for (let i = 0; i < 6; i++) rect(c, 5 + i * 9.4, 4, 5, 7, i % 2 ? STONE : STONE_L);
  rect(c, 12, 2, w - 24, 3, '#6a4a2a');
  rect(c, w / 2 - 5, h - 20, 10, 18, '#2a2218'); poly(c, [w / 2 - 5, h - 20, w / 2, h - 25, w / 2 + 5, h - 20], '#2a2218'); rect(c, w / 2 - 4, h - 20, 8, 1, '#4a3a28');
  for (const sy of [24, 36]) { rect(c, w / 2 - 1, sy, 2, 8, '#14100c'); }
  rect(c, 10, h - 8, w - 20, 6, '#837e70');
};
SB.pigfarm = (c, w, h) => {
  rect(c, 1, 1, w - 2, h - 2, '#8a7048'); for (let i = 0; i < 80; i++) rect(c, 3 + hr(i, 6) * (w - 8), 3 + hr(6, i) * (h - 8), 2, 1, hr(i, 7) < .5 ? '#7a6038' : '#9a8058');
  ell(c, 58, 66, 14, 7, '#5a4228'); ell(c, 58, 65, 12, 5, '#6a5030'); ell(c, 30, 78, 9, 5, '#5a4228');
  for (const [hx, hy] of [[60, 36], [70, 40]]) { ell(c, hx, hy, 6, 3, '#d4b04c'); ell(c, hx - 1, hy - 1, 4, 2, '#ecd070'); }
  hataBody(c, 5, 4, 38, 30, { roof: '#7a6a50', roofD: '#5a4a34', roofL: '#9a8a6a', seed: 13, patch: 'tarp', patchCol: '#8a4a3a', noWin: true, noDoor: true, trim: false });
  rect(c, 21, 24, 10, 8, '#1a1008');
  rect(c, 12, h - 22, 24, 6, '#6a4527'); rect(c, 12, h - 22, 24, 2, LOG_L); rect(c, 13, h - 20, 22, 3, '#7a6a48'); // корито
  fenceRect(c, 0, 0, w, h);
  rect(c, w / 2 - 10, h - 6, 20, 5, '#6a4527'); rect(c, w / 2 - 9, h - 5, 18, 2, '#4a3018'); // хвіртка
};
function fieldBase(c, w, h, soil, soilD, soilL) {
  rect(c, 1, 1, w - 2, h - 2, soil);
  for (let y = 6; y < h - 4; y += 8) { rect(c, 3, y, w - 6, 2, soilD); rect(c, 3, y - 1, w - 6, 1, soilL); }
  for (let i = 0; i < 60; i++) rect(c, 3 + hr(i, 11) * (w - 8), 3 + hr(11, i) * (h - 8), 2, 1, 'rgba(0,0,0,.18)');
  c.strokeStyle = '#4a3720'; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2);
  for (let i = 0; i < w; i += 12) { rect(c, i, -1, 3, 4, LOG_L); rect(c, i, h - 3, 3, 4, LOG_D); }
  for (let i = 0; i < h; i += 12) { rect(c, -1, i, 4, 3, LOG_L); rect(c, w - 3, i, 4, 3, LOG_D); }
}
SB.wheatfarm = (c, w, h) => {
  fieldBase(c, w, h, '#6b4f2f', '#4e3820', '#80623c');
  // опудало
  const sx = w - 12, sy = h - 14; rect(c, sx, sy - 10, 2, 22, LOG); rect(c, sx - 8, sy - 6, 18, 2, LOG); rect(c, sx - 7, sy - 4, 3, 5, '#8a6a3a'); rect(c, sx + 6, sy - 4, 3, 5, '#8a6a3a');
  rect(c, sx - 2, sy - 6, 6, 9, '#b0482e'); circ(c, sx + 1, sy - 12, 3.4, '#e0c060'); rect(c, sx - 4, sy - 15, 10, 1.6, '#a98a30'); rect(c, sx - 2, sy - 18, 6, 3, '#8a6a20'); rect(c, sx, sy - 12, 1, 1, '#222'); rect(c, sx + 2, sy - 12, 1, 1, '#222');
};
SB.potatofarm = (c, w, h) => {
  fieldBase(c, w, h, '#5a4430', '#3a2a18', '#6e553c');
  rect(c, 6, h - 14, 2, 14, LOG); rect(c, 2, h - 14, 10, 7, '#e8e0c0'); rect(c, 3, h - 13, 8, 1, '#c23a32'); rect(c, 3, h - 11, 8, 1, '#c23a32'); // табличка «картопля»
  for (const [x, y] of [[w - 12, h - 10], [w - 18, h - 8], [w - 9, h - 16]]) { ell(c, x, y, 3, 2, '#c8a060'); ell(c, x - .6, y - .6, 1.4, .8, '#e6c888'); }
};
SB.campfire = (c, w, h) => {
  const cx = w / 2, cy = h / 2 + 4;
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ell(c, cx + Math.cos(a) * 9, cy + 2 + Math.sin(a) * 4.4, 2.8, 2.2, i % 2 ? STONE : STONE_D); }
  line(c, cx - 8, cy + 3, cx + 8, cy - 1, LOG_D, 3); line(c, cx - 8, cy - 1, cx + 8, cy + 3, LOG, 3);
  rect(c, cx - 15, cy + 5, 8, 3, LOG_L); rect(c, cx + 8, cy - 8, 3, 8, LOG);
  // триніжок з казанком
  line(c, cx - 9, cy - 14, cx - 3, cy + 1, '#4a3a2a', 1.2); line(c, cx + 9, cy - 14, cx + 3, cy + 1, '#4a3a2a', 1.2); line(c, cx - 9, cy - 14, cx + 9, cy - 14, '#4a3a2a', 1.2);
  line(c, cx, cy - 14, cx, cy - 9, '#222', .8); ell(c, cx, cy - 7, 4.5, 3.4, '#2a2a2a'); rect(c, cx - 4, cy - 10, 9, 1.4, '#555');
};

SB.mill = (c, w, h) => {
  poly(c, [12, h - 3, w - 12, h - 3, w - 19, 24, 19, 24], WALL); poly(c, [w - 12, h - 3, w - 19, 24, w - 27, 24, w - 20, h - 3], WALL_SH);
  for (let i = 0; i < 6; i++) { const y = 28 + i * 6, t = (y - 24) / (h - 27); rect(c, 19 - t * 7, y, w - 38 + t * 14, 1, 'rgba(120,100,70,.25)'); }
  rect(c, 12, h - 8, w - 24, 5, '#8a8578'); rect(c, 12, h - 8, w - 24, 1, STONE_L);
  rect(c, 19 - 4, 44, w - 30, 2, '#4373b4');
  poly(c, [16, 26, w - 16, 26, w / 2, 8], '#7a4a2a'); poly(c, [w / 2, 8, w - 16, 26, w / 2 + 6, 26], '#5a3418'); for (let i = 0; i < 4; i++) line(c, 22 + i * 3, 25 - i * 2, w - 22 - i * 3, 25 - i * 2, 'rgba(0,0,0,.2)', 1);
  doorHata(c, w / 2 - 5, h - 20, 10, 17, '#6a4527'); windowHata(c, w / 2 - 3, 32, 6, 6, '#4373b4');
  sack(c, 9, h - 6); sack(c, w - 9, h - 5, '#d6c590');
};
const millAng = new Map();
const MILL_HUB = [32, 20];
// ---------------- динамічні шари ----------------
const DYN = {};
DYN.hata = (c, b, x, y, w, h, g) => { if (b.data && b.data.housed || (b.workers && b.workers.length)) smoke(c, x + w - 16, y + 4, g, b.id, 3, 0.8); };
DYN.keep = (c, b, x, y, w, h, g) => { flag(c, x + w / 2, y + 12, 22, g, b.id, 20, 12); smoke(c, x + w - 30, y + 18, g, b.id, 3, 0.9); };
DYN.mill = (c, b, x, y, w, h, g, active) => {
  const cx = x + MILL_HUB[0], cy = y + MILL_HUB[1];
  const aa = ((millAng.get(b.id) || 0) + (active ? 0.024 : 0.004)) % TAU; millAng.set(b.id, aa);
  for (let i = 0; i < 4; i++) {
    const a = aa + i * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
    const ex = cx + ca * 27, ey = cy + sa * 27;
    line(c, cx, cy, ex, ey, '#5a3a20', 2.2);
    poly(c, [cx + ca * 6 + nx * 1, cy + sa * 6 + ny * 1, ex + nx * 1, ey + ny * 1, ex + nx * 7, ey + ny * 7, cx + ca * 6 + nx * 7, cy + sa * 6 + ny * 7], 'rgba(244,238,218,0.95)');
    for (let k = 1; k < 5; k++) line(c, cx + ca * (6 + k * 4) + nx, cy + sa * (6 + k * 4) + ny, cx + ca * (6 + k * 4) + nx * 7, cy + sa * (6 + k * 4) + ny * 7, 'rgba(110,80,50,.6)', .8);
    line(c, ex + nx * 7, ey + ny * 7, cx + ca * 6 + nx * 7, cy + sa * 6 + ny * 7, '#6a4a2a', 1);
  }
  circ(c, cx, cy, 3.4, '#3a2a18'); circ(c, cx - .8, cy - .8, 1.2, '#7a5a38');
};
DYN.bakery = (c, b, x, y, w, h, g, act) => { if (act) { smoke(c, x + 35, y + 3, g, b.id, 4, 1); const f = flicker(g, b.id); c.globalAlpha = f; rect(c, x + 49, y + h - 12, 5, 4, '#ff8a2a'); rect(c, x + 50, y + h - 10, 3, 2, '#ffd070'); c.globalAlpha = 1; } };
DYN.distillery = (c, b, x, y, w, h, g, act) => { if (act) { smoke(c, x + 50, y + h - 32, g, b.id, 3, 0.8); const d = (g.t * 1.3) % 1; c.globalAlpha = 1 - d * .5; rect(c, x + 58, y + h - 8 + d * 5, 1.4, 2, '#cfe8f4'); c.globalAlpha = 1; } };
DYN.tavern = (c, b, x, y, w, h, g, act) => {
  smoke(c, x + w - 17, y + 3, g, b.id, 3, 0.9);
  const wy = y + Math.round((h - 3) * .44) + 3, f = 0.35 + flicker(g, b.id, 0.4) * 0.35; c.globalAlpha = f;
  rect(c, x + 7, wy + 9, 8, 8, '#ffb43a'); rect(c, x + w - 17, wy + 9, 8, 8, '#ffb43a'); c.globalAlpha = 1;
};
const FORGE = (smk) => (c, b, x, y, w, h, g, act) => {
  const wy = y + Math.round((h - 3) * .44) + 3;
  if (act) { forgeGlow(c, x + 8, wy + 9, 14, 12, g, b.id); smoke(c, x + w - 17, y + 3, g, b.id, 4, 1); }
  else if (smk) { c.globalAlpha = .6; rect(c, x + 12, wy + 17, 6, 3, '#6a2a10'); c.globalAlpha = 1; }
};
DYN.forkmaker = FORGE(1); DYN.sabresmith = FORGE(1);
DYN.bowyer = (c, b, x, y, w, h, g, act) => { if (act) smoke(c, x + w - 17, y + 3, g, b.id, 2, 0.7); };
DYN.barracks = (c, b, x, y, w, h, g) => { flag(c, x + w - 20, y + 30, 30, g, b.id, 20, 12); flag(c, x + 14, y + 28, 24, g, b.id + 3, 16, 10); };
DYN.tower = (c, b, x, y, w, h, g) => {
  const bob = Math.round(Math.sin(g.t * 2.2 + b.id) * 0.9 + 0.4), ax = x + w / 2;
  rect(c, ax - 3, y + 4 + bob, 6, 6, PLAYER_COLOR2); rect(c, ax - 3, y + 5 + bob, 6, 1, PLAYER_COLOR); rect(c, ax - 3, y - 2 + bob, 6, 6, '#e8c9a0'); rect(c, ax - 3, y - 3 + bob, 6, 2, '#2f6a40'); rect(c, ax + 1, y + bob, 1, 1, '#222');
  c.strokeStyle = '#7a5230'; c.lineWidth = 1.5; c.beginPath(); c.arc(ax + 6, y + 4 + bob, 5, -1.3, 1.3); c.stroke();
  pennant(c, x + w - 10, y - 10, g, b.id); rect(c, x + w - 11, y - 14, 1.5, 14, '#4a3a2a');
};
DYN.campfire = (c, b, x, y, w, h, g) => {
  const cx = x + w / 2, cy = y + h / 2 + 4, f = 1 + Math.sin(g.t * 12 + b.id) * 0.14, f2 = Math.sin(g.t * 17 + b.id * 2);
  c.globalAlpha = 0.16 + 0.05 * f2; ell(c, cx, cy + 2, 24, 14, '#ff9a30'); c.globalAlpha = 1;
  poly(c, [cx - 7, cy + 1, cx - 3, cy - 8 * f, cx - 1, cy - 3, cx + 2, cy - 12 * f, cx + 4, cy - 4, cx + 7, cy + 1], '#e8501a');
  poly(c, [cx - 5, cy + 1, cx - 1, cy - 8 * f, cx + 2, cy - 5, cx + 5, cy + 1], '#ff9a2a'); poly(c, [cx - 2.5, cy + 1, cx + .5, cy - 6 * f, cx + 3, cy + 1], '#ffd860');
  for (let i = 0; i < 3; i++) { const ph = (g.t * 1.1 + i / 3 + b.id * .21) % 1; c.globalAlpha = 1 - ph; rect(c, Math.round(cx - 3 + i * 3 + Math.sin(ph * 9 + i) * 3), Math.round(cy - 10 - ph * 20), 1.5, 1.5, '#ffd070'); }
  c.globalAlpha = 1;
  smoke(c, cx + 2, cy - 15, g, b.id, 2, 0.8);
};
function pigDraw(c, x, y, dir, step, s = 1) {
  c.save(); c.translate(x, y); c.scale(dir * s, s);
  rect(c, -5, 3, 2, 3 + step, '#d98fa0'); rect(c, 3, 3, 2, 3 - step, '#d98fa0'); rect(c, -3, 3, 2, 3 - step, '#c07888'); rect(c, 1, 3, 2, 3 + step, '#c07888');
  ell(c, 0, 0, 7, 4.4, '#f0a8b4'); ell(c, -1, -1.4, 5, 1.6, '#f8c4cc'); rect(c, -7, -2, 2, 1.4, '#e890a2');
  circ(c, 7, -0.6, 3.2, '#f4b6c0'); rect(c, 9, -.6, 2.4, 2.4, '#d77f8e'); rect(c, 5.4, -4, 2.4, 2.2, '#d98fa0'); rect(c, 7.4, -1.8, 1, 1, '#2a1a1a');
  c.restore();
}
DYN.pigfarm = (c, b, x, y, w, h, g) => {
  const pigs = [[.22, .6, 0.5, 0], [.55, .74, 0.35, 2.1], [.74, .5, 0.42, 4.3], [.42, .46, 0.3, 5.6]];
  pigs.forEach(([px, py, sp, ph], i) => {
    const t = g.t * sp + ph + b.id, mv = Math.sin(t), mv2 = Math.cos(t * 1.7);
    const moving = Math.abs(Math.cos(t)) > 0.35; // зупиняється на «розвороті»
    const bx = x + w * px + mv * 14, by = y + h * py + mv2 * 4;
    pigDraw(c, Math.round(bx), Math.round(by), Math.cos(t) >= 0 ? 1 : -1, moving ? (Math.floor(g.t * 8 + i) & 1) : 0, i === 3 ? 0.7 : 1);
  });
};
// ріст полів: прогрес береться з роботи фермера (job.el/job.dur)
const fieldProg = new Map();
function farmProgress(b, g) {
  let p = fieldProg.get(b.id); if (p === undefined) p = 0.45;
  if (b.workers && b.workers.length) {
    for (const wid of b.workers) {
      const u = g.units.find(q => q.id === wid);
      const j = u && u.job; if (!j) continue;
      if (j.ph === 'work' && j.dur) { p = Math.min(1, j.el / j.dur); break; }
      if (j.ph === 'deliver') { p = 1; break; }
      if (j.ph === 'go' || j.ph === 'start') p = 0;
    }
  }
  fieldProg.set(b.id, p); return p;
}
function cropLayer(type, w, h, stage) {
  const key = 'crop|' + type + '|' + w + '|' + h + '|' + stage;
  let e = bCache.get(key); if (e) return e;
  const cv = mkCv((w + BPAD * 2) * BRS, (h + 8 + BPAD) * BRS), c = cv.getContext('2d');
  c.scale(BRS, BRS); c.translate(BPAD, 8);
  const p = stage / 7, wheat = type === 'wheatfarm';
  for (let y = 6, r = 0; y < h - 6; y += 8, r++) for (let x = 6; x < w - 6; x += wheat ? 5 : 8) {
    const jx = x + (hr(x, y) - .5) * 2, jy = y + 2;
    if (wheat) {
      if (stage === 0) { rect(c, jx, jy - 1, 1, 1, '#7fb040'); rect(c, jx - 1, jy - 2, 1, 1, '#6a9a34'); rect(c, jx + 1, jy - 2, 1, 1, '#6a9a34'); continue; }
      const hh = 2 + p * 9 * (0.85 + hr(r, x) * .3), col = p < .45 ? '#7fb040' : p < .8 ? '#b8b440' : '#d9b640';
      rect(c, jx, jy - hh, 1.4, hh, col); rect(c, jx - 1, jy - hh * .5, 1, 1, col);
      if (p > .5) { rect(c, jx - .6, jy - hh - 2.5, 2.6, 3.4, p > .85 ? '#f1d36a' : '#c8b040'); rect(c, jx, jy - hh - 3.4, 1.4, 1, '#f1d36a'); }
    } else {
      const s = 1.4 + p * 4;
      if (stage === 0) { rect(c, jx, jy - 1, 2, 1, '#5f9a3a'); continue; }
      rect(c, jx - s, jy - s * 1.1, s * 2 + 1, s * 1.2, p > .92 ? '#7a9a30' : '#4f8a30'); rect(c, jx - s + 1, jy - s * 1.5, s * 2 - 1, s * .8, p > .92 ? '#90aa40' : '#5f9a3a');
      rect(c, jx - s * .4, jy - s * 1.5, 1.2, 1, '#79b84a');
      if (p > .55 && p < .95 && hr(x, r) > .45) rect(c, jx, jy - s * 1.5 - 1, 1.6, 1.6, '#f4f0e0');
      if (p > .92) { rect(c, jx + s, jy - 0.4, 3, 2, '#c8a060'); rect(c, jx + s, jy - .4, 3, .8, '#e6c888'); }
    }
  }
  e = { cv, up: 8 }; bCache.set(key, e); return e;
}
DYN.wheatfarm = DYN.potatofarm = (c, b, x, y, w, h, g) => {
  const st = Math.max(0, Math.min(7, Math.round(farmProgress(b, g) * 7)));
  blit(c, cropLayer(b.type, w, h, st), x, y);
};

// «щойно збудовано»: риштування й пил
const born = new Map(); let bornG = null, bornT = 0, bornStart = 0;
function bornAge(b, g) {
  if (bornG !== g || g.t < bornT - 0.5) { born.clear(); bornG = g; bornStart = g.t; }
  bornT = g.t;
  let t = born.get(b.id);
  // усе, що вже стояло в перші 2 с показу гри (нова гра чи завантажене збереження), — без анімації
  if (t === undefined) { t = g.t - bornStart < 2 ? -99 : g.t; born.set(b.id, t); }
  return g.t - t;
}
function buildFx(c, b, x, y, w, h, up, p, g) {
  const ease = 1 - (1 - p) * (1 - p), rh = (h + up) * ease, top = y + h - rh;
  c.globalAlpha = Math.min(1, (1 - p) * 3.5);
  const ph = Math.max(top - 8, y - up);
  for (const px of [x - 3, x + w + 1, x + w * .5]) rect(c, px, ph, 2, y + h - ph + 1, '#9a7448');
  for (let yy = y + h - 12; yy > ph; yy -= 12) { rect(c, x - 4, yy, w + 8, 2, '#b8905a'); line(c, x - 3, yy, x + w * .5, yy - 10, 'rgba(90,60,30,.6)', 1); }
  rect(c, x - 2, top - 3, w + 4, 2, '#c8a070');
  c.globalAlpha = 1;
  for (let i = 0; i < 7; i++) { // пил
    const a = i * 1.7 + 0.4, q = (p * 1.6 + i * .13) % 1, rr = 4 + q * 16;
    c.globalAlpha = (1 - q) * 0.6; const s = 3 + q * 4;
    rect(c, Math.round(x + w * (i / 6) + Math.cos(a) * rr * .6 - s / 2), Math.round(y + h - 3 - q * 8 + Math.sin(a) * 2), s, s, i % 2 ? '#c9bfa8' : '#a89f8a');
  }
  c.globalAlpha = 1;
}
function flames(c, x, y, g, id, n) {
  for (let i = 0; i < n; i++) {
    const f = 1 + Math.sin(g.t * 13 + i * 2.1 + id) * 0.25, fx = x + i * 13;
    poly(c, [fx - 4, y, fx - 1, y - 9 * f, fx + 1, y - 4, fx + 3, y - 12 * f, fx + 5, y], '#e8501a'); poly(c, [fx - 2, y, fx + 1, y - 6 * f, fx + 4, y], '#ff9a2a'); rect(c, fx, y - 3, 2, 3, '#ffd860');
  }
}

// ---------------- будівлі ----------------
const UPS = { keep: 24, tower: 24, mill: 30, barracks: 36, store: 8, granary: 8, tavern: 12, hata: 12, pigfarm: 4, market: 12 };
export function drawBuilding(c, b, ts, g) {
  const x = b.x * ts, y = b.y * ts, w = b.w * ts, h = b.h * ts;
  const active = !!(b.workers && b.workers.length > 0);
  const t = b.type;
  c.save();
  if (t === 'wall' || t === 'palisade') drawWall(c, b, ts, g, t === 'palisade');
  else if (t === 'gate') drawGate(c, b, ts, g);
  else {
    const sb = SB[t];
    if (!sb) { rect(c, x + 2, y + 2, w - 4, h - 4, '#a0784a'); }
    else {
      const up = UPS[t] ?? 14;
      const e = bake('b|' + t + '|' + w + '|' + h, w, h, up, sb, { shadow: !(t === 'wheatfarm' || t === 'potatofarm' || t === 'quarry' || t === 'pigfarm' || t === 'campfire') });
      const age = t === 'campfire' ? 9 : bornAge(b, g), building = age < 2;
      if (building) {
        const p = age / 2, ease = 1 - (1 - p) * (1 - p), rh = (h + up) * ease;
        c.save(); c.beginPath(); c.rect(x - BPAD, y + h - rh, w + BPAD * 2, rh + 8); c.clip();
        blit(c, e, x, y);
        c.restore();
        buildFx(c, b, x, y, w, h, up, p, g);
      } else {
        blit(c, e, x, y);
        const d = DYN[t];
        if (d) {
          if (b.owner !== 'player') {
            let f = b.data && b.data.faction;
            if (!f) { let bd = 1e9; for (const o of g.buildings) if (o.owner !== 'player' && o.type === 'keep' && o.data && o.data.faction) { const dd = Math.abs(o.x - b.x) + Math.abs(o.y - b.y); if (dd < bd) { bd = dd; f = o.data.faction; } } }
            flagCols = ENEMY_FLAGS[f] || ENEMY_FLAGS.orda;
          }
          d(c, b, x, y, w, h, g, active);
          flagCols = null;
        }
      }
    }
  }
  c.restore();
  if (g.ui && g.ui.selB === b.id) { c.strokeStyle = '#ffe14d'; c.lineWidth = 2; c.setLineDash([6, 4]); c.strokeRect(x - 1, y - 1, w + 2, h + 2); c.setLineDash([]); }
  if (b.owner !== 'player') { c.globalAlpha = 0.25; rect(c, x, y, w, h, '#a02020'); c.globalAlpha = 1; }
  if (b.hp < b.maxHp) {
    const f = b.hp / b.maxHp, field = t === 'wheatfarm' || t === 'potatofarm';
    if (f < 0.6 && !field) {
      c.strokeStyle = 'rgba(30,20,10,0.75)'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(x + w * 0.3, y + h * 0.42); c.lineTo(x + w * 0.38, y + h * 0.55); c.lineTo(x + w * 0.31, y + h * 0.64); c.lineTo(x + w * 0.37, y + h * 0.78);
      c.moveTo(x + w * 0.7, y + h * 0.5); c.lineTo(x + w * 0.62, y + h * 0.65); c.lineTo(x + w * 0.66, y + h * 0.8);
      c.moveTo(x + w * 0.52, y + h * 0.3); c.lineTo(x + w * 0.56, y + h * 0.4); c.stroke();
      rect(c, x + w * 0.2, y + h * 0.3, 3, 2, 'rgba(30,20,10,.55)');
    }
    if (f < 0.35 && !field) {
      flames(c, x + w * 0.25, y + h * 0.42, g, b.id, Math.min(3, b.w + 1));
      for (let i = 0; i < 3; i++) {
        const ph = (g.t * 0.6 + i / 3) % 1; c.globalAlpha = (1 - ph) * 0.55;
        const s = Math.round(4 + ph * 5); c.fillStyle = '#555'; c.fillRect(Math.round(x + w * (0.3 + i * 0.2) + Math.sin(ph * 5) * 3), Math.round(y + h * 0.3 - ph * 26), s, s);
      }
      c.globalAlpha = 1;
    }
    if (b.w > 1 || t !== 'wall') hpBar(c, x + 2, y - 3, w - 4, f);
  }
}

function hpBar(c, x, y, w, f) {
  rect(c, x, y, w, 4, 'rgba(0,0,0,0.6)');
  rect(c, x + 1, y + 1, (w - 2) * Math.max(0, f), 2, f > 0.5 ? '#6adf4a' : f > 0.25 ? '#f0c030' : '#e84a3a');
}

// Стіни з автоз'єднанням
function joins(game, b, dx, dy) {
  const o = buildingAt(game, b.x + dx, b.y + dy);
  if (!o) return false;
  if (o.type === b.type) return true;
  const wallish = t => t === 'wall' || t === 'gate' || t === 'tower' || t === 'palisade';
  return wallish(o.type) && wallish(b.type) && (o.type !== 'palisade' && b.type !== 'palisade');
}
function drawWall(c, b, ts, g, pal) {
  const x = b.x * ts, y = b.y * ts, cx = x + ts / 2, cy = y + ts / 2;
  const n = joins(g, b, 0, -1), s = joins(g, b, 0, 1), e = joins(g, b, 1, 0), w = joins(g, b, -1, 0);
  if (!pal) {
    const arm = (x0, y0, w0, h0) => { rect(c, x0, y0 + 4, w0, h0, STONE_D); rect(c, x0, y0, w0, h0, STONE); rect(c, x0, y0, w0, 3, STONE_L); };
    const T = 14, o = (ts - T) / 2;
    if (n) arm(x + o, y, T, o + 4); if (s) arm(x + o, cy, T, ts / 2); if (w) arm(x, y + o, o + 4, T); if (e) arm(cx, y + o, ts / 2, T);
    rect(c, x + o - 1, y + o + 5, T + 2, T, STONE_D); rect(c, x + o - 1, y + o - 1, T + 2, T, STONE); rect(c, x + o - 1, y + o - 1, T + 2, 3, STONE_L);
    // зубці
    rect(c, x + o + 1, y + o - 3, 3, 3, STONE_L); rect(c, x + o + T - 4, y + o - 3, 3, 3, STONE_L);
  } else {
    const log = (px, py, hh) => { rect(c, px, py, 5, hh, LOG); rect(c, px + 3.5, py, 1.5, hh, LOG_D); poly(c, [px, py, px + 2.5, py - 3, px + 5, py], '#9a6a3a'); };
    const T = 14, o = (ts - T) / 2;
    if (e || w) { const x0 = w ? x : cx - 3, x1 = e ? x + ts : cx + 3; for (let px = x0; px < x1 - 2; px += 5.5) log(px, y + o + 3, 12); }
    if (n || s) { const y0 = n ? y : cy - 3, y1 = s ? y + ts : cy + 3; for (let py = y0; py < y1 - 2; py += 5) log(cx - 2.5, py + 2, 8); }
    log(cx - 2.5, y + o + 1, 15); log(cx - 8, y + o + 4, 13); log(cx + 3, y + o + 4, 13);
  }
}
function drawGate(c, b, ts, g) {
  const x = b.x * ts, y = b.y * ts;
  const horiz = joins(g, b, 1, 0) || joins(g, b, -1, 0);
  rect(c, x, y + 4, ts, ts - 4, STONE_D); rect(c, x, y, ts, ts - 4, STONE); rect(c, x, y, ts, 3, STONE_L);
  if (horiz) { rect(c, x + 4, y + 8, ts - 8, ts - 12, '#5a3a20'); for (let i = 0; i < 4; i++) rect(c, x + 6 + i * 6, y + 8, 1, ts - 12, '#3a2412'); }
  else { rect(c, x + 8, y + 4, ts - 16, ts - 6, '#5a3a20'); line(c, x + ts / 2, y + 4, x + ts / 2, y + ts - 2, '#3a2412', 1); }
  circ(c, x + ts / 2, y + ts / 2 + 3, 1.5, '#d4b04c');
}

// ---------------- юніти (піксель-арт, кеш офскрін-канвасів) ----------------
// 1 «арт-піксель» = UPX світових пікселів. Спрайт малюється лицем праворуч; для dir=-1 віддзеркалюється.
const UW = 48, UH = 44, UOX = 24, UOY = 36, UPX = 2;
const SKIN = '#e9bf96', SKIN_D = '#c99870';
const unitCache = new Map();
const mkCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let K = null; // поточний арт-контекст (початок координат — стопи юніта)
const R = (x, y, w, h, col) => { K.fillStyle = col; K.fillRect(x, y, w, h); };
const P = (x, y, col) => { K.fillStyle = col; K.fillRect(Math.round(x), Math.round(y), 1, 1); };
function L(x0, y0, x1, y1, col) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy; K.fillStyle = col;
  for (let n = 0; n < 80; n++) {
    K.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
}

const ST = {
  peasant:    { sh: '#e8dfc4', shD: '#c9bc98', pa: '#6b5a48', bo: '#3a2a1c', hat: 'straw' },
  vylonosets: { sh: '#d9cfae', shD: '#b5a984', pa: '#4a4a58', bo: '#33281c', hat: 'bluecap', w: 'fork', vest: '#2a5db0' },
  luchnyk:    { sh: '#3f7a4e', shD: '#2c5a38', pa: '#5a4a32', bo: '#33281c', hat: 'hood', w: 'bow', quiver: 1 },
  kozak:      { sh: '#2a5db0', shD: '#1f4a90', pa: '#c42b2b', bo: '#1a1414', hat: 'osel', w: 'sabre', wide: 1, belt: '#f2c230' },
  orda_grunt: { sh: '#9a8f55', shD: '#766c3c', pa: '#5a5236', bo: '#2a2018', hat: 'ushanka', w: 'club', quilt: 1 },
  orda_brute: { sh: '#8a5a38', shD: '#5a3a22', pa: '#4a3a2a', bo: '#2a2018', hat: 'ushanka2', w: 'club', bw: 10, bare: 1, toilet: 1 },
  eu_knight:  { sh: '#7b9bd0', shD: '#4f6ca3', pa: '#3a4a70', bo: '#2a3550', hat: 'helm', w: 'sword', shield: 1, armor: 1, bw: 9 },
  eu_clerk:   { sh: '#36456e', shD: '#26325a', pa: '#2a2f4a', bo: '#15151c', hat: 'comb', w: 'xbow', tie: 1, brief: 1 },
  raider:     { sh: '#6a4528', shD: '#4a2e18', pa: '#4a3a2c', bo: '#2a2018', hat: 'bandana', w: 'cleaver', bare: 1 },
  raider_archer: { sh: '#b5502e', shD: '#8a3a20', pa: '#4a3a2c', bo: '#2a2018', hat: 'bandana', w: 'sling' },
};
const BIG = { orda_brute: 1.25 };
const REST = { fork: -78, sabre: -58, club: -68, sword: -62, cleaver: -55 };
const ATK = {
  fork: [[-1, -7, -30], [4, -7, -4], [1, -6, -50]],
  sabre: [[0, -11, -130], [2, -8, -35], [2, -4, 25]],
  club: [[0, -12, -125], [2, -7, -20], [2, -4, 40]],
  sword: [[-1, -11, -120], [3, -7, -10], [1, -5, 20]],
};
ATK.cleaver = ATK.sabre;
const WORK = [[-1, -11, -135], [1, -13, -85], [3, -6, 5], [3, -4, 40]];
const RANGED = { bow: 1, xbow: 1, sling: 1 };

function carryKind(res) {
  if (res === 'wood') return 'log';
  if (res === 'stone') return 'rock';
  if (res === 'wheat') return 'sheaf';
  if (res === 'pitchfork' || res === 'bow' || res === 'sabre') return 'bundle';
  return 'sack';
}

function backItems(S, o, tx, bw, ub) {
  if (S.toilet) { // краденийунітаз на плечі
    R(tx - 5, -22 + ub, 4, 6, '#eef0ee'); R(tx - 5, -22 + ub, 4, 1, '#b8c0c0'); R(tx - 2, -21 + ub, 1, 5, '#c4cccc'); P(tx - 1, -20 + ub, '#7a8a9a');
    R(tx - 7, -16 + ub, 8, 1, '#a8703c');
    R(tx - 6, -15 + ub, 6, 2, '#eef0ee'); R(tx - 5, -14 + ub, 4, 1, '#8aa0b4'); R(tx - 6, -13 + ub, 6, 1, '#b8c0c0'); R(tx - 5, -12 + ub, 4, 1, '#dde2e0');
  }
  if (S.quiver) { R(tx - 3, -12 + ub, 3, 7, '#6a4a2a'); R(tx - 3, -12 + ub, 1, 7, '#4a3220'); P(tx - 3, -13 + ub, '#e8e8e0'); P(tx - 2, -14 + ub, '#e8e8e0'); P(tx - 1, -13 + ub, '#e8e8e0'); }
  if (o.carry) {
    const y = ub + (o.k === 'walk' && (o.f & 3) === 0 ? 1 : 0);
    switch (o.carry) {
      case 'log': R(tx - 4, -13 + y, 11, 3, '#7a5230'); R(tx - 4, -13 + y, 11, 1, '#9a6a3a'); R(tx + 6, -13 + y, 1, 3, '#d9b080'); P(tx + 6, -12 + y, '#a8794a'); break;
      case 'rock': R(tx - 4, -15 + y, 6, 5, '#8e8a80'); R(tx - 4, -15 + y, 6, 1, '#b4b0a4'); R(tx - 1, -12 + y, 3, 2, '#6e6a60'); break;
      case 'sheaf': R(tx - 4, -19 + y, 6, 8, '#d4b04c'); for (let i = 0; i < 4; i++) P(tx - 4 + i * 2 - (i & 1), -20 + y, '#f1d36a'); R(tx - 4, -14 + y, 6, 1, '#8a6a20'); R(tx - 3, -16 + y, 1, 5, '#b08a30'); break;
      case 'bundle': L(tx - 4, -11 + y, tx + 1, -19 + y, '#7a5230'); L(tx - 2, -11 + y, tx + 3, -19 + y, '#6a4a2a'); R(tx - 1, -17 + y, 3, 2, '#9a9a9a'); R(tx - 4, -14 + y, 6, 1, '#c42b2b'); break;
      default: R(tx - 4, -15 + y, 7, 6, '#cdb98a'); R(tx - 4, -15 + y, 7, 1, '#e2d3a6'); R(tx + 2, -14 + y, 1, 5, '#a8956a'); R(tx - 2, -17 + y, 3, 2, '#8a7650'); R(tx - 1, -18 + y, 1, 1, '#8a7650');
    }
  }
}

function drawBow(hx, hy, st, sleeve, backSh, bwBack) {
  const xo = [0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0];
  for (let i = 0; i < 11; i++) P(hx + xo[i], hy - 5 + i, '#7a5230');
  const pull = st === 2 ? hx - 5 : st === 1 ? hx - 3 : hx;
  L(hx, hy - 5, pull, hy, '#ecebe0'); L(pull, hy, hx, hy + 5, '#ecebe0');
  if (st >= 1) {
    L(backSh[0], backSh[1], pull, hy, sleeve); P(pull, hy, SKIN);
    L(pull, hy, hx + 6, hy, '#d8cfae'); P(hx + 7, hy, '#cfcfcf'); P(pull + 1, hy - 1, '#e8e8e0'); P(pull + 1, hy + 1, '#e8e8e0');
  }
}
function drawXbow(hx, hy, st, rel) {
  const bx = hx - (rel ? 1 : 0);
  L(bx - 3, hy, bx + 5, hy, '#6a4a2a'); R(bx - 4, hy, 2, 2, '#5a3a20');
  R(bx + 4, hy - 3, 1, 7, '#222');
  if (st >= 1) { L(bx + 4, hy - 3, bx + 1, hy, '#ddd'); L(bx + 1, hy, bx + 4, hy + 3, '#ddd'); L(bx + 1, hy - 1, bx + 6, hy - 1, '#c0c0c0'); P(bx + 7, hy - 1, '#999'); }
  else L(bx + 4, hy - 3, bx + 4, hy + 3, '#ddd');
}
function drawSling(hx, hy, st) {
  L(hx, hy + 3, hx, hy - 2, '#7a5230');
  L(hx, hy - 2, hx - 2, hy - 6, '#7a5230'); L(hx, hy - 2, hx + 2, hy - 6, '#7a5230');
  if (st >= 1) {
    const px = hx - (st === 2 ? 5 : 3), py = hy - 4;
    L(hx - 2, hy - 6, px, py, '#d8b060'); L(hx + 2, hy - 6, px, py, '#d8b060'); R(px - 1, py - 1, 2, 2, '#9a9a9a'); P(px, py, SKIN);
  } else L(hx - 2, hy - 6, hx + 2, hy - 6, '#d8b060');
}

function wpn(kind, hx, hy, a) {
  const r = a * Math.PI / 180, ca = Math.cos(r), sa = Math.sin(r);
  const at = l => [hx + ca * l, hy + sa * l];
  const pp = (l, s) => [hx + ca * l - sa * s, hy + sa * l + ca * s];
  switch (kind) {
    case 'fork':
      L(...at(-3), ...at(11), '#7a5230'); L(...pp(10, -2), ...pp(10, 2), '#b8b8b8');
      L(...pp(10, -2), ...pp(14, -2), '#d6d6d6'); L(...pp(10, 2), ...pp(14, 2), '#d6d6d6'); L(...pp(10, 0), ...pp(14, 0), '#d6d6d6'); break;
    case 'sabre':
      L(...at(2), ...at(12), '#eef3f6'); L(...pp(3, 1), ...pp(11, 1), '#aab6c0'); L(...pp(1, -2), ...pp(1, 2), '#f2c230'); L(...at(-2), ...at(1), '#5a3a20'); break;
    case 'cleaver':
      L(...at(2), ...at(9), '#d8d8d8'); L(...pp(3, 1), ...pp(9, 1), '#a8a8a8'); L(...pp(4, 2), ...pp(8, 2), '#8a8a8a'); L(...at(-2), ...at(2), '#4a2e18'); break;
    case 'club':
      L(...at(-1), ...at(7), '#6a4a2a'); { const q = pp(8, 0); R(Math.round(q[0]) - 1, Math.round(q[1]) - 1, 3, 3, '#5a4030'); P(q[0] + 1, q[1] - 1, '#9a9a9a'); } break;
    case 'sword':
      L(...at(2), ...at(13), '#e2e8f0'); L(...pp(3, 1), ...pp(12, 1), '#9aa6b4'); L(...pp(1, -2), ...pp(1, 2), '#f2c230'); L(...at(-2), ...at(1), '#4a3220'); break;
    case 'hoe':
      L(...at(-2), ...at(10), '#7a5230'); L(...pp(10, 0), ...pp(11, 3), '#9a9a9a'); L(...pp(9, 1), ...pp(10, 3), '#7a7a7a'); break;
    case 'axe':
      L(...at(-2), ...at(9), '#7a5230'); L(...pp(8, -1), ...pp(8, 3), '#aab2b8'); L(...pp(9, -1), ...pp(9, 3), '#aab2b8'); L(...pp(10, 0), ...pp(10, 3), '#eef2f4'); break;
    case 'sickle':
      L(...at(-1), ...at(5), '#7a5230'); L(...at(5), ...pp(7, 2), '#c8ccd0'); L(...pp(7, 2), ...pp(8, 4), '#e4e8ec'); break;
  }
}

function drawFig(type, o) {
  const S = ST[type] || ST.peasant, bw = S.bw || 8, tx = -(bw >> 1), k = o.k, f = o.f, p = o.p;
  const walk = k === 'walk';
  let ub = 0;
  if (walk) ub = (f & 3) === 2 ? -1 : 0; else if (k === 'idle') ub = (p === 2 || p === 3) ? (f & 1 ? -1 : 0) : f ? -1 : 0; else if (k === 'work') ub = f >= 2 ? 1 : 0;
  const half = walk ? [-1, -1, 0, 1, 1, 1, 0, -1][f] : 0;
  const stretch = k === 'idle' && p === 2;
  const slv = S.bare ? SKIN : S.sh, slvD = S.bare ? SKIN_D : S.shD;
  backItems(S, o, tx, bw, ub);
  // задня рука
  const hy0 = -14 + ub;
  let ranged = RANGED[S.w] ? S.w : null;
  const aimSt = ranged && (k === 'aim' ? p : 0);
  const shBack = [tx + 1, -8 + ub];
  const hx0 = tx + bw + 1;
  const bowHand = [hx0 + 2, -8 + ub];
  if (stretch) { R(tx - 2, -19 + ub, 2, 10, slvD); P(tx - 2, -20 + ub, SKIN); P(tx - 1, -20 + ub, SKIN); }
  else if (!(ranged === 'bow' && aimSt) && !(S.brief)) { R(tx - 1 + half, -9 + ub, 2, 4, slvD); R(tx - 1 + half, -5 + ub, 2, 1, SKIN); }
  if (S.brief) { R(tx - 1, -9 + ub, 2, 4, slvD); R(tx - 1, -5 + ub, 2, 1, SKIN); R(tx - 4, -4, 6, 4, '#5a3a1e'); R(tx - 4, -4, 6, 1, '#7a5230'); L(tx - 3, -5, tx, -5, '#9a9a9a'); R(tx - 1, -3, 1, 1, '#d4b04c'); }
  // ноги
  const lw = S.wide ? 3 : 2;
  const ax = tx + 1 - (S.wide ? 1 : 0), bx = tx + bw - 3 - (S.wide ? 0 : 0);
  let dA = 0, dB = 0, liftA = 0, liftB = 0;
  if (walk) { dA = [-2, -1, 0, 1, 2, 1, 0, -1][f]; dB = -dA; liftA = f >= 1 && f <= 3 ? 1 : 0; liftB = f >= 5 && f <= 7 ? 1 : 0; }
  if (k === 'atk' && p === 1) dB = 1;
  const leg = (x, lift) => { R(x, -5, lw, lift ? 3 : 4, S.pa); R(x, lift ? -2 : -1, lw + 1, 1, S.bo); };
  leg(ax + dA, liftA); leg(bx + dB, liftB);
  // тулуб
  R(tx, -9 + ub, bw, 5, S.sh); R(tx + bw - 1, -9 + ub, 1, 5, S.shD); R(tx, -5 + ub, bw, 1, S.shD);
  if (S.vest) { R(tx, -9 + ub, 2, 4, S.vest); R(tx + bw - 3, -9 + ub, 2, 4, S.vest); R(tx, -6 + ub, bw, 1, '#f2c230'); }
  if (S.belt) { R(tx, -6 + ub, bw, 1, S.belt); P(tx + 2, -8 + ub, '#f2c230'); P(tx + 2, -7 + ub, '#f2c230'); P(tx + bw - 2, -9 + ub, '#e8d8a8'); R(tx + bw - 2, -5 + ub, 1, 2, '#c42b2b'); }
  if (S.quiver) R(tx, -6 + ub, bw, 1, '#3a2a18');
  if (S.quilt) { R(tx, -7 + ub, bw, 1, S.shD); R(tx + 3, -9 + ub, 1, 4, S.shD); R(tx + 5, -9 + ub, 1, 4, S.shD); R(tx, -5 + ub, bw, 1, '#3a2a1a'); }
  if (S.toilet) { R(tx + 3, -9 + ub, 4, 2, SKIN); R(tx + 4, -7 + ub, 2, 1, SKIN_D); R(tx, -5 + ub, bw, 1, '#3a2a1a'); L(tx, -9 + ub, tx + bw - 1, -5 + ub, '#3a2412'); }
  if (S.armor) { R(tx + 1, -9 + ub, 2, 4, '#b4caee'); R(tx, -6 + ub, bw, 1, '#3a4a70'); P(tx + bw - 3, -8 + ub, '#f2c230'); P(tx + 3, -7 + ub, '#f2c230'); P(tx + bw - 4, -5 + ub, '#f2c230'); P(tx + 2, -9 + ub, '#f2c230'); }
  if (S.tie) { R(tx + 3, -9 + ub, 3, 3, '#ececec'); P(tx + 4, -8 + ub, '#c33'); R(tx + 4, -7 + ub, 1, 2, '#c33'); }
  if (S.w === 'cleaver') { L(tx, -9 + ub, tx + bw - 1, -5 + ub, '#2a1a10'); P(tx + 5, -8 + ub, '#c0302a'); }
  if (S.w === 'sling') { R(tx + 2, -8 + ub, 2, 2, '#8a3a20'); R(tx, -7 + ub, bw, 1, '#5a3a20'); }
  if (type === 'peasant') { R(tx, -6 + ub, bw, 1, '#8a6a3a'); R(tx + 1, -9 + ub, 1, 2, S.shD); }
  if (S.shield) { R(tx - 3, -10 + ub, 6, 9, '#f2c230'); R(tx - 2, -9 + ub, 4, 7, '#2b4fa8'); P(tx - 1, -7 + ub, '#f2c230'); P(tx, -6 + ub, '#f2c230'); P(tx - 1, -6 + ub, '#f2c230'); P(tx - 1, -5 + ub, '#f2c230'); }
  // голова
  const hy = hy0;
  R(-3, hy, 6, 5, SKIN); R(-3, hy + 4, 6, 1, SKIN_D); P(3, hy + 2, SKIN_D); P(1, hy + 2, '#222');
  switch (S.hat) {
    case 'straw': R(-5, hy, 10, 1, '#e0c060'); R(-3, hy - 2, 6, 2, '#d9b650'); R(-3, hy - 1, 6, 1, '#b0482e'); R(-4, hy + 1, 1, 1, '#a98a30'); break;
    case 'bluecap': R(-3, hy - 1, 6, 2, '#2a5db0'); R(-3, hy, 6, 1, '#f2c230'); P(3, hy, '#1c4488'); P(0, hy - 2, '#2a5db0'); break;
    case 'hood': R(-4, hy - 1, 8, 2, '#2f6a40'); R(-4, hy + 1, 2, 3, '#2f6a40'); R(1, hy - 3, 1, 2, '#f2c230'); R(2, hy - 4, 1, 2, '#f2c230'); P(-3, hy, '#3d8050'); break;
    case 'osel': R(-3, hy, 6, 1, SKIN_D); R(-3, hy - 1, 3, 1, '#222'); R(-4, hy, 1, 4, '#222'); R(1, hy + 3, 3, 1, '#222'); P(-4, hy + 4, '#222'); break;
    case 'ushanka': R(-4, hy - 2, 8, 3, '#6b4a32'); R(-4, hy + 1, 2, 3, '#5a3a24'); P(2, hy - 1, '#d83030'); P(-3, hy - 2, '#8a6a4a'); break;
    case 'ushanka2': R(-4, hy - 3, 9, 4, '#4a3220'); R(-4, hy + 1, 2, 4, '#3a2418'); P(3, hy - 1, '#c8a060'); P(0, hy - 3, '#6a4a32'); P(2, hy + 3, '#eee'); P(3, hy + 3, '#eee'); R(-3, hy + 4, 6, 1, '#2a1a10'); break;
    case 'helm': R(-4, hy - 1, 8, 3, '#8fa6cf'); R(-4, hy + 2, 1, 2, '#8fa6cf'); R(0, hy + 1, 4, 1, '#1a2230'); R(-1, hy - 4, 2, 3, '#2b4fa8'); P(-1, hy - 5, '#f2c230'); P(-3, hy - 1, '#cfe0f8'); P(2, hy, '#f2c230'); break;
    case 'comb': R(-3, hy, 6, 1, '#2a2a2a'); R(-3, hy + 1, 1, 2, '#2a2a2a'); R(0, hy + 2, 4, 1, '#333'); P(1, hy + 2, '#bfe0ff'); P(3, hy + 2, '#333'); break;
    case 'bandana': R(-3, hy, 6, 2, '#c0302a'); R(-5, hy + 1, 2, 2, '#c0302a'); P(-6, hy + 3, '#c0302a'); P(-5, hy + 3, '#9a2220'); R(-3, hy + 4, 6, 1, '#3a2a1a'); break;
  }
  // права рука зі зброєю/знаряддям
  const sh = [tx + bw - 1, -8 + ub];
  let hand = null, a = 0, kind = S.w, st = 0;
  if (k === 'atk' && ATK[S.w]) { const t = ATK[S.w][p]; hand = [hx0 + t[0], t[1]]; a = t[2]; }
  else if (k === 'work') { const t = WORK[f]; hand = [hx0 + t[0], t[1]]; a = t[2]; kind = o.tool; }
  else if (k === 'idle' && p === 1) { hand = [2 + f, -12 + ub]; kind = null; }
  else if (stretch) { hand = [tx + bw + 1, -19 + ub]; kind = null; }
  else if (k === 'idle' && p === 3 && S.w === 'sabre') { hand = [hx0, -12 + ub]; a = [-115, -80, -40, -80][f & 3]; }
  else if (o.carry) hand = [tx + bw, -9 + ub];
  else if (REST[S.w] !== undefined) { hand = [hx0, -6 + ub]; a = REST[S.w]; }
  else if (ranged) {
    st = k === 'aim' ? p : 0;
    hand = bowHand; if (ranged === 'xbow') hand = [hx0 + 1, -7 + ub]; if (ranged === 'sling') hand = [hx0 + 1, -7 + ub];
  } else hand = [hx0 + (walk ? -half : 0), -5 + ub];
  L(sh[0], sh[1], hand[0], hand[1], slv); L(sh[0], sh[1] + 1, hand[0], hand[1] + 1, slvD);
  P(hand[0], hand[1], SKIN); P(hand[0] + 1, hand[1], SKIN);
  if (ranged === 'bow') drawBow(hand[0], hand[1], st, slv, shBack);
  else if (ranged === 'xbow') drawXbow(hand[0], hand[1], st, k === 'atk' && p === 0);
  else if (ranged === 'sling') drawSling(hand[0], hand[1], st);
  else if (kind && !(o.carry && k !== 'work')) wpn(kind, hand[0], hand[1], a);
  if (k === 'atk' && ATK[S.w]) { // чіткий замах і змах
    if (p === 0) { const r = a * Math.PI / 180; P(hand[0] + Math.cos(r) * 13, hand[1] + Math.sin(r) * 13, '#ffffff'); P(hand[0] + Math.cos(r) * 11, hand[1] + Math.sin(r) * 11, '#ffe8a0'); P(0, hy0 - 3, '#ff4a3a'); P(0, hy0 - 5, '#ff4a3a'); }
    else if (p === 1) for (let i = 0; i < 6; i++) { const r = (-135 + i * 19) * Math.PI / 180; P(hand[0] + Math.cos(r) * 11, hand[1] + Math.sin(r) * 11, i > 3 ? '#ffffff' : 'rgba(255,255,255,0.6)'); P(hand[0] + Math.cos(r) * 8, hand[1] + Math.sin(r) * 8, 'rgba(255,255,255,0.35)'); }
  }
}

// білий спалах поранення
function unitSprite(type, o, flash) {
  const key = type + '|' + o.k + '|' + o.f + '|' + o.p + '|' + (o.carry || '') + '|' + (o.tool || '') + '|' + (flash ? 1 : 0);
  let cv = unitCache.get(key);
  if (cv) return cv;
  const fg = mkCv(UW, UH); K = fg.getContext('2d'); K.translate(UOX, UOY);
  drawFig(type, o);
  if (flash) { const x = fg.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,235,225,0.78)'; x.fillRect(0, 0, UW, UH); }
  const sil = mkCv(UW, UH), s = sil.getContext('2d');
  s.drawImage(fg, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#1a1410'; s.fillRect(0, 0, UW, UH);
  cv = mkCv(UW, UH); const c = cv.getContext('2d');
  c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(UOX - 5, UOY - 1, 10, 2); c.fillRect(UOX - 4, UOY - 2, 8, 1); c.fillRect(UOX - 4, UOY + 1, 8, 1);
  c.drawImage(sil, -1, 0); c.drawImage(sil, 1, 0); c.drawImage(sil, 0, -1); c.drawImage(sil, 0, 1);
  c.drawImage(fg, 0, 0);
  unitCache.set(key, cv);
  return cv;
}

const seen = new Map(); // id -> останній відомий вигляд (для анімації смерті)
function poseOf(u, g, def) {
  const d = u.data || {};
  const moving = u.moving || (u.path && u.path.length > 0);
  const o = { k: 'idle', f: 0, p: 0, carry: '', tool: '' };
  if (u.carry && u.carry.n > 0 && u.type === 'peasant') o.carry = carryKind(u.carry.res);
  if (d.attacking) {
    const el = g.t - d.atkT;
    o.k = 'atk'; o.p = el < 0.12 ? 0 : el < 0.24 ? 1 : 2;
    return o;
  }
  if (moving) { o.k = 'walk'; o.f = Math.floor(g.t * 14 + u.id * 1.7) & 7; return o; }
  if (def.ranged && u.cd > 0 && u.cd < 0.5 && (d.tid || d.tb)) { o.k = 'aim'; o.p = u.cd < 0.22 ? 2 : 1; return o; }
  if (u.type === 'peasant' && u.job && !o.carry) {
    const ph = u.job.ph;
    if (ph === 'chop') { o.k = 'work'; o.tool = 'axe'; o.f = Math.floor(g.t * 4.4 + u.id * 1.3) & 3; return o; }
    if (ph === 'work' && !u.hidden) {
      const b = buildingAt(g, Math.floor(u.x), Math.floor(u.y));
      o.k = 'work'; o.tool = b && b.type === 'wheatfarm' ? 'sickle' : 'hoe'; o.f = Math.floor(g.t * 3.6 + u.id * 1.3) & 3; return o;
    }
  }
  o.f = Math.floor(g.t * 1.6 + u.id * 0.71) & 1;
  if (u.type === 'peasant' && !u.job && !o.carry) {
    const ph = (g.t + u.id * 1.37) % 13;
    if (ph < 1.4) { o.p = 1; o.f = Math.floor(g.t * 5) & 1; } else if (ph > 6 && ph < 7.8) { o.p = 2; o.f = Math.floor(g.t * 2.5) & 1; }
  } else if (u.type === 'kozak') {
    const ph = (g.t + u.id * 2.1) % 16;
    if (ph < 1.6) { o.p = 3; o.f = Math.floor(g.t * 8) & 3; }
  }
  return o;
}

export function drawUnit(c, u, ts, g) {
  if (u.hidden) return;
  const def = UNITS[u.type] || {};
  const o = poseOf(u, g, def);
  const flash = u.data && u.data.hitT !== undefined && g.t - u.data.hitT < 0.15;
  const cv = unitSprite(u.type, o, flash);
  const big = BIG[u.type] || 1, d = u.dir || 1;
  const px = Math.round(u.x * ts), py = Math.round(u.y * ts) + 8;
  c.save();
  c.translate(px, py); c.scale(UPX * big * d, UPX * big);
  c.drawImage(cv, -UOX, -UOY);
  c.restore();
  if (seen.size > 600) { for (const [k, v] of seen) if (g.t - v.t > 3) seen.delete(k); }
  let s = seen.get(u.id); if (!s) { s = {}; seen.set(u.id, s); }
  s.type = u.type; s.x = u.x; s.y = u.y; s.dir = d; s.t = g.t;
  if (u.hp < u.maxHp) hpBar(c, px - 8, py - 40 * big, 16, u.hp / u.maxHp);
}

function drawDeath(c, f, ts, g, p) {
  if (!f._ty) {
    let best = null, bd = 0.9;
    for (const [id, s] of seen) {
      if (g.t - s.t > 0.6) continue;
      const dd = Math.hypot(s.x - f.x, s.y - f.y);
      if (dd < bd && !g.units.some(u => u.id === id)) { bd = dd; best = s; }
    }
    f._ty = best ? best.type : 'peasant'; f._dir = best ? best.dir : 1;
    if (best) for (const [id, s] of seen) if (s === best) { seen.delete(id); break; }
  }
  const cv = unitSprite(f._ty, { k: 'idle', f: 0, p: 0, carry: '', tool: '' }, p < 0.12);
  const big = BIG[f._ty] || 1;
  const px = Math.round(f.x * ts), py = Math.round(f.y * ts) + 8;
  const fall = Math.min(1, p / 0.28);
  const ease = fall * fall;
  c.save();
  c.globalAlpha = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.45);
  c.translate(px, py);
  c.rotate(-f._dir * ease * Math.PI / 2);
  c.translate(0, -2 * ease);
  c.scale(UPX * big * f._dir, UPX * big);
  c.drawImage(cv, -UOX, -UOY);
  c.restore();
  // пил
  c.globalAlpha = (1 - p) * 0.7;
  for (let i = 0; i < 5; i++) {
    const a = i * 1.9 + 0.5, r = 3 + p * 12, yy = py - 2 - p * 9 * (0.4 + (i % 3) * 0.3);
    const s = 3 + (i % 2) * 2 + p * 2;
    c.fillStyle = i % 2 ? '#c9bfa8' : '#a89f8a';
    c.fillRect(Math.round(px + Math.cos(a) * r - s / 2), Math.round(yy + Math.sin(a) * 3), s, s);
  }
  c.globalAlpha = 1;
}


// ---------------- дерева ----------------
const treeCache = new Map();
const TREE_PAL = [
  ['#27481e', '#356a28', '#4a8a36', '#7ab84e'],   // дуб
  ['#2c4f22', '#3d7a2c', '#58983a', '#8cc858'],   // липа
  ['#1f4a34', '#2c6a46', '#3f8a5a', '#6ab882'],   // ялина
  ['#4a4a1e', '#6a7a28', '#8a9a34', '#b8c452'],   // осінній клен
];
function treeSprite(kind, pal, sz) {
  const key = kind + '|' + pal + '|' + sz;
  let cv = treeCache.get(key); if (cv) return cv;
  const s = 0.5 + sz * 0.1, P4 = TREE_PAL[pal];
  cv = mkCv(64, 72); const c = cv.getContext('2d'); c.scale(2, 2); c.translate(16, 22);
  c.globalAlpha = 0.25; ell(c, 2, 11, 11 * s, 4, '#000'); c.globalAlpha = 1;
  // пеньок для виснажених дерев
  rect(c, -2, 1, 4, 10 * s + 2, '#5a3a20'); rect(c, 0, 1, 2, 10 * s + 2, '#42291a');
  if (sz <= 1) { rect(c, -3, 5, 6, 5, '#6a4a2a'); ell(c, 0, 5, 3.4, 1.6, '#c8a070'); for (let i = 0; i < 3; i++) circ(c, -4 + i * 4, 4 - i % 2, 2.4, P4[1]); }
  else if (kind === 2) { // ялина (три яруси)
    for (let i = 0; i < 3; i++) {
      const by = 6 - i * 7 * s, hw = (11 - i * 2.8) * s;
      poly(c, [-hw, by, 0, by - 12 * s, hw, by], P4[i === 0 ? 0 : 1]);
      poly(c, [0, by - 12 * s, hw, by, 1.5, by], P4[0]); poly(c, [-hw + 2, by - 1, -1, by - 10 * s, -2, by - 1], P4[2]);
      rect(c, -hw * .5, by - 2, 2, 1, P4[3]); rect(c, hw * .2, by - 4, 2, 1, P4[3]);
    }
  } else { // листяне: шарувата крона
    circ(c, -5 * s, 2, 8 * s, P4[0]); circ(c, 6 * s, 2, 7.5 * s, P4[0]); circ(c, 0, -2 * s, 9.5 * s, P4[0]);
    circ(c, -3 * s, -1 * s, 8 * s, P4[1]); circ(c, 4 * s, 0, 7 * s, P4[1]);
    circ(c, 0, -7 * s, 7.5 * s, P4[2]); circ(c, -4 * s, -4 * s, 5 * s, P4[2]); circ(c, 4 * s, -5 * s, 4.5 * s, P4[2]);
    circ(c, -2 * s, -10 * s, 3.4 * s, P4[3]); circ(c, 2.5 * s, -8 * s, 2.4 * s, P4[3]);
    for (let i = 0; i < 9; i++) { const a = hr(i, kind + pal) * TAU, r = hr(pal, i) * 9 * s; rect(c, Math.cos(a) * r - 1, -3 * s + Math.sin(a) * r * .8, 2, 1, i % 2 ? P4[3] : P4[0]); }
    if (kind === 1) for (let i = 0; i < 4; i++) rect(c, -6 * s + i * 4 * s, -2 * s + (i % 2) * 4, 1.4, 1.4, '#f4f0d8'); // цвіт
  }
  // силует-обводка
  const sil = mkCv(64, 72), q = sil.getContext('2d'); q.drawImage(cv, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = 'rgba(20,34,16,0.8)'; q.fillRect(0, 0, 64, 72);
  const out = mkCv(64, 72), o = out.getContext('2d');
  o.drawImage(sil, -1, 0); o.drawImage(sil, 1, 0); o.drawImage(sil, 0, -1); o.drawImage(sil, 0, 1); o.drawImage(cv, 0, 0);
  treeCache.set(key, out); return out;
}
export function drawTree(c, px, py, ts, r, wood) {
  const sz = Math.max(0, Math.min(5, Math.round(((wood || 40) / 70) * 5.4)));
  const kind = (r * 3) | 0, pal = kind === 2 ? 2 : ((r * 97) % 1 < 0.12 ? 3 : kind);
  const cx = px + ts / 2 + (r - 0.5) * 6, cy = py + ts / 2 + (r * 7 % 1 - 0.5) * 4;
  c.drawImage(treeSprite(kind, pal, sz), Math.round(cx - 16), Math.round(cy - 22), 32, 36);
}

// ---------------- ефекти ----------------
export function drawFx(c, f, ts, g) {
  const p = Math.min(1, (f.t || 0) / (f.dur || 1));
  switch (f.kind) {
    case 'arrow': case 'bolt': {
      const x = (f.x + (f.tx - f.x) * p) * ts, y = (f.y + (f.ty - f.y) * p) * ts - 6 - Math.sin(p * Math.PI) * 6;
      const a = Math.atan2(f.ty - f.y, f.tx - f.x);
      const L = f.kind === 'bolt' ? 7 : 10;
      line(c, x - Math.cos(a) * L, y - Math.sin(a) * L, x, y, f.kind === 'bolt' ? '#3a3a3a' : '#e8dcc0', f.kind === 'bolt' ? 2.2 : 1.6);
      circ(c, x, y, 1.4, '#555');
      break;
    }
    case 'stone': {
      const x = (f.x + (f.tx - f.x) * p) * ts, y = (f.y + (f.ty - f.y) * p) * ts - 6 - Math.sin(p * Math.PI) * 18;
      circ(c, x, y, 3, '#7a766a'); circ(c, x - 0.8, y - 0.8, 1.2, '#b0ab9c');
      break;
    }
    case 'hit': {
      const x = f.x * ts, y = f.y * ts - 6;
      c.globalAlpha = 1 - p; c.strokeStyle = '#ffd84a'; c.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.4, r0 = 2 + p * 4, r1 = 5 + p * 8; line(c, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, '#ffd84a', 1.6); }
      c.globalAlpha = 1;
      break;
    }
    case 'death': drawDeath(c, f, ts, g, p); break;
    case 'text': {
      const x = f.x * ts, y = f.y * ts - 10 - p * 22;
      c.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.strokeText(f.text, x, y);
      c.fillStyle = f.color || '#fff'; c.fillText(f.text, x, y);
      c.globalAlpha = 1;
      break;
    }
  }
}

// ---------------- руїни міста (рендеряться один раз у кеш-канвас) ----------------
const RS = 2, RPAD = 10;
const RUIN_UP = { panelka: 10, panelka_v: 6, zhk: 74, kiosk: 10, car: 4, pole: 56, billboard: 18, monument: 22, rodina: 140, tvtower: 200, derzhprom: 100, opera: 100, potemkin: 40, korolev: 90, stadium: 56 };
const ruinCache = new Map();
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (rnd, arr) => arr[(rnd() * arr.length) | 0];
function rubble(c, rnd, x, y, w, h, n) {
  const cols = ['#8a8a84', '#6e6e68', '#a8a8a0', '#8a5a44', '#5a5a56', '#b4b0a4'];
  for (let i = 0; i < n; i++) {
    const px = x + rnd() * w, py = y + rnd() * h, s = 1.5 + rnd() * 4.5;
    poly(c, [px, py, px + s, py - rnd() * s * 0.6, px + s * (0.7 + rnd() * 0.5), py + s * 0.5, px + rnd() * s * 0.3, py + s * 0.6], pick(rnd, cols));
    if (rnd() < 0.3) rect(c, px, py - 0.5, s * 0.8, 0.8, 'rgba(255,255,255,0.18)');
  }
}
function rebar(c, rnd, x, y, n) {
  c.lineWidth = 0.8;
  for (let i = 0; i < n; i++) {
    const bx = x + i * 1.6, len = 3 + rnd() * 6, bend = (rnd() - 0.5) * 4;
    c.strokeStyle = rnd() < 0.5 ? '#9a4a22' : '#6e3a1e';
    c.beginPath(); c.moveTo(bx, y); c.lineTo(bx + bend * 0.3, y - len * 0.6); c.lineTo(bx + bend, y - len); c.stroke();
  }
}
function groundShadow(c, x, y, w, h) { c.globalAlpha = 0.28; ell(c, x, y, w, h, '#000'); c.globalAlpha = 1; }
function tufts(c, rnd, x, y, w, n) {
  for (let i = 0; i < n; i++) { const tx = x + rnd() * w; line(c, tx, y, tx + (rnd() - 0.5) * 2, y - 2 - rnd() * 2, rnd() < 0.5 ? '#4d6b2e' : '#6a8a3a', 0.9); }
}
function weather(c, rnd, x, y, w, h, n) {
  for (let i = 0; i < n; i++) rect(c, x + rnd() * w, y + rnd() * h * 0.5, 1 + (rnd() < 0.3 ? 1 : 0), 6 + rnd() * h * 0.5, 'rgba(50,42,34,0.14)');
}

const FH = [11, 10, 10, 10, 10]; // висота поверхів, знизу вгору
function floorTop(fb, fi) { let s = 0; for (let i = 0; i <= fi; i++) s += FH[i]; return fb - s; }
function interior(c, rnd, x, y, w, h) {
  rect(c, x, y, w, h, '#3e3b38');
  if (rnd() < 0.8) rect(c, x + 2, y + 2, w - 4, h - 5, pick(rnd, ['rgba(150,130,80,0.55)', 'rgba(90,120,110,0.5)', 'rgba(150,90,80,0.5)', 'rgba(110,110,130,0.5)']));
  if (rnd() < 0.35) rect(c, x + 3, y + h - 7, 4, 6, '#5a3a22'); // шафа
  if (rnd() < 0.2) rect(c, x + w - 6, y + 3, 3, 3, '#a8a8a0'); // рамка
  rect(c, x - 0.5, y + h - 1.5, w + 1, 2, '#8c8c86'); // плита перекриття
}
function windowAt(c, rnd, wx, wy, ww, wh, fi) {
  const v = rnd();
  rect(c, wx - 1, wy - 1, ww + 2, wh + 2, '#d4d4cc');
  if (v < 0.28) { rect(c, wx, wy, ww, wh, '#38505e'); line(c, wx + 1, wy + wh - 1, wx + ww * 0.6, wy + 1, '#7a9aaa', 1); rect(c, wx + ww / 2 - 0.4, wy, 0.8, wh, '#d4d4cc'); }
  else if (v < 0.62) { rect(c, wx, wy, ww, wh, '#10161a'); poly(c, [wx, wy, wx + 3, wy, wx, wy + 3], '#38505e'); poly(c, [wx + ww, wy + wh, wx + ww - 3, wy + wh, wx + ww, wy + wh - 2], '#38505e'); }
  else if (v < 0.75) { rect(c, wx, wy, ww, wh, '#6a5030'); line(c, wx, wy + wh * 0.35, wx + ww, wy + wh * 0.3, '#3a2a18', 0.8); line(c, wx, wy + wh * 0.7, wx + ww, wy + wh * 0.72, '#3a2a18', 0.8); }
  else if (v < 0.88) { rect(c, wx, wy, ww, wh, '#161b1e'); rect(c, wx, wy, 3, wh, pick(rnd, ['#b0554a', '#c8b070', '#6a8aa0'])); }
  else { rect(c, wx, wy, ww, wh, '#0a0d0f'); rect(c, wx - 1, wy - 3, ww + 2, 3, 'rgba(0,0,0,0.3)'); }
  if (fi >= 1) {
    const e = rnd();
    if (e < 0.14) { // балкон з білизною
      rect(c, wx - 2, wy + wh + 1, ww + 4, 2, '#77776f'); rect(c, wx - 2, wy + wh - 2, ww + 4, 0.8, '#55554f');
      for (let i = 0; i < 3; i++) rect(c, wx + i * 3, wy + wh - 5, 2, 4, pick(rnd, ['#e8e8e0', '#c0504a', '#4a6aa8', '#d8b840']));
    } else if (e < 0.22) { rect(c, wx + ww + 1.5, wy + wh - 3, 4, 3, '#d8d8d0'); rect(c, wx + ww + 2.2, wy + wh - 2.4, 2, 1.4, '#8a8a84'); }
    else if (e < 0.29) { circ(c, wx + ww + 3, wy - 1, 2.6, '#dcdcd4'); circ(c, wx + ww + 3, wy - 1, 1, '#9a9a94'); line(c, wx + ww + 3, wy - 1, wx + ww + 1, wy + 2, '#777', 0.7); }
  }
}

function panelkaH(c, W, H, rnd) {
  const cols = 8, cw = W / cols, fb = H - 3, side = rnd() < 0.5 ? 1 : 0, cwid = 2 + ((rnd() * 2) | 0);
  const missFor = col => { const d = side ? cols - 1 - col : col; if (d >= cwid) return 0; return cwid === 3 ? [4, 3, 1][d] : [4, 2][d]; };
  groundShadow(c, W / 2, fb + 1, W / 2 + 4, 4);
  for (let col = 0; col < cols; col++) {
    const x = col * cw, m = missFor(col), top = 4 - m;
    for (let fi = 0; fi < 5; fi++) {
      const y = floorTop(fb, fi), h = FH[fi];
      if (fi > top) { interior(c, rnd, x, y, cw, h); continue; }
      rect(c, x, y, cw, h, col % 2 ? '#a6a69e' : '#9e9e96');
      rect(c, x, y + h - 1, cw, 1, '#7c7c76'); rect(c, x, y, 0.8, h, '#8a8a84');
      if (fi === 0) {
        if (col % 2 === 1) { rect(c, x + 4, y + 2, 8, h - 2, '#2e2a26'); rect(c, x + 2, y - 1.5, 12, 2, '#6a6a64'); if (rnd() < 0.5) { rect(c, x + 4, y + 2, 4, h - 2, '#6a5030'); } }
        else windowAt(c, rnd, x + 4, y + 4, 8, 4, 0);
      } else windowAt(c, rnd, x + 4, y + 3, 8, 6, fi);
    }
    // дах
    if (m === 0) {
      const ft = floorTop(fb, 4);
      rect(c, x, ft - 9, cw, 9, '#585a5b'); rect(c, x, ft - 9, cw, 1, '#8a8a84'); rect(c, x, ft - 1, cw, 2, '#bcbcb4');
      if (rnd() < 0.5) ell(c, x + 4 + rnd() * 8, ft - 5, 4, 1.6, '#3a3c3e');
      if (rnd() < 0.3) { rect(c, x + 5, ft - 7, 5, 3, '#7a7a76'); rect(c, x + 5, ft - 7, 5, 1, '#9a9a94'); }
      if (rnd() < 0.18) { line(c, x + 8, ft - 8, x + 8, ft - 17, '#555', 0.8); line(c, x + 5, ft - 14, x + 11, ft - 14, '#555', 0.8); }
    }
  }
  weather(c, rnd, 0, floorTop(fb, 4), W, 50, 14);
  // край обвалу + арматура
  const ex = side ? (cols - cwid) * cw : cwid * cw;
  for (let d = 0; d < cwid; d++) {
    const col = side ? cols - 1 - d : d, nextM = missFor(side ? col - 1 : col + 1);
    const y = floorTop(fb, 4 - missFor(col)) + 0; // верх колони (колона зменшеної висоти)
    const x = col * cw;
    if (missFor(col) < 4) rebar(c, rnd, x + 2, y, 6);
    if (d === cwid - 1) rebar(c, rnd, x + (side ? 0 : cw - 4), floorTop(fb, 4) - 1, 3);
  }
  // купа уламків
  const rx = side ? ex - 6 : -6;
  rubble(c, rnd, rx, fb - 7, cwid * cw + 12, 9, 38);
  poly(c, [rx + 6, fb, rx + 6 + cwid * cw * 0.6, fb - 9, rx + 6 + cwid * cw, fb], '#9a9a92');
  tufts(c, rnd, 0, fb, W, 16);
}

function panelkaV(c, W, H, rnd) {
  const fb = H - 3, ft = floorTop(fb, 4), cols = 4, cw = W / cols, side = rnd() < 0.5 ? 1 : 0;
  groundShadow(c, W / 2, fb + 1, W / 2 + 4, 4);
  // дах у перспективі
  const bite = [(side ? 34 : 6), ft - 2, (side ? 62 : 30), ft - 2, (side ? 56 : 12), ft - 26 - rnd() * 8, (side ? 40 : 22), ft - 14];
  c.save();
  poly(c, [8, 4, 56, 4, 64, ft, 0, ft], '#585a5b');
  rect(c, 8, 3, 48, 1.5, '#8a8a84');
  line(c, 8, 4, 0, ft, '#b8b8b0', 1.4); line(c, 56, 4, 64, ft, '#b8b8b0', 1.4);
  for (const t of [0.22, 0.5, 0.78]) {
    const y = ft + (4 - ft) * t, w = 12 - t * 3;
    rect(c, 32 - w / 2, y - 6, w, 7, '#7e7e7a'); rect(c, 32 - w / 2, y - 6, w, 2.4, '#a0a09a'); rect(c, 32 - 1.5, y - 2.5, 3, 3.5, '#2a2826');
  }
  for (let i = 0; i < 5; i++) ell(c, 10 + rnd() * 44, 10 + rnd() * (ft - 16), 4 + rnd() * 5, 1.6 + rnd() * 2, '#3a3c3e');
  for (let i = 0; i < 4; i++) { const y = 10 + rnd() * (ft - 18), x = 14 + rnd() * 36; rect(c, x, y, 4, 3, '#7a7a76'); rect(c, x, y, 4, 1, '#9a9a94'); }
  line(c, 46, 22, 46, 8, '#666', 0.8); line(c, 42, 13, 50, 13, '#666', 0.8); line(c, 43, 16, 49, 16, '#666', 0.8);
  // діра в даху
  const hx = side ? 36 : 10, hy = 22 + rnd() * 14;
  poly(c, [hx, hy, hx + 10, hy - 3, hx + 16, hy + 4, hx + 13, hy + 14, hx + 4, hy + 12], '#1c1a18');
  poly(c, [hx + 2, hy + 2, hx + 9, hy, hx + 13, hy + 5, hx + 9, hy + 10, hx + 4, hy + 9], '#3a3633');
  rebar(c, rnd, hx + 1, hy, 6); rebar(c, rnd, hx + 8, hy - 3, 5);
  c.restore();
  // торцева стіна
  for (let col = 0; col < cols; col++) {
    const x = col * cw, outer = side ? cols - 1 - col : col, m = outer === 0 ? 4 : outer === 1 ? 2 : 0;
    for (let fi = 0; fi < 5; fi++) {
      const y = floorTop(fb, fi), h = FH[fi];
      if (fi > 4 - m) { interior(c, rnd, x, y, cw, h); continue; }
      rect(c, x, y, cw, h, col % 2 ? '#a6a69e' : '#9e9e96'); rect(c, x, y + h - 1, cw, 1, '#7c7c76'); rect(c, x, y, 0.8, h, '#8a8a84');
      if (fi === 0) { if (col === 1) { rect(c, x + 4, y + 3, 8, h - 3, '#2e2a26'); rect(c, x + 2, y - 1, 12, 2, '#6a6a64'); } else rect(c, x + 5, y + 5, 6, 2, '#1c2024'); }
      else if (col === 1 || col === 2) windowAt(c, rnd, x + 4, y + 3, 8, 6, fi);
    }
  }
  // вицвілий мурал
  rect(c, 3, ft + 14, 10, 12, 'rgba(200,170,90,0.32)'); circ(c, 8, ft + 18, 2.6, 'rgba(220,200,120,0.4)');
  weather(c, rnd, 0, ft, W, 50, 8);
  const ox = side ? 0 : 2 * cw;
  rebar(c, rnd, side ? 6 : 34, floorTop(fb, 4 - 4 + 0) - 0, 5);
  rebar(c, rnd, (side ? 2 * cw : cw) - 6, floorTop(fb, 2), 4);
  rubble(c, rnd, side ? -4 : 20, fb - 8, 48, 10, 34); tufts(c, rnd, 0, fb, W, 10);
}

function zhk(c, W, H, rnd) {
  const gb = H - 4, fl = 12, nf = 5, x0 = 6, bays = 4, bw = 18, top = gb - nf * fl;
  groundShadow(c, W / 2 - 4, gb + 1, W / 2, 5);
  // піщана купа й піддони
  poly(c, [60, gb + 2, 74, gb + 2, 70, gb - 6, 64, gb - 7], '#c8b27a'); poly(c, [64, gb - 7, 70, gb - 6, 69, gb - 4, 65, gb - 4], '#dcc890');
  for (let i = 0; i < 3; i++) rect(c, 82 + (i % 2), gb - 2 - i * 3, 11, 2.5, '#a07848');
  // підйомний кран
  const mx = 86, mTop = -60;
  const crane = '#c49a2a', craneD = '#8a5a22';
  c.lineWidth = 1.1;
  for (let y = gb; y > mTop + 6; y -= 8) {
    line(c, mx, y, mx + 5, y - 8, craneD, 0.9); line(c, mx + 5, y, mx, y - 8, craneD, 0.9);
    line(c, mx, y, mx + 5, y, crane, 0.9);
  }
  line(c, mx, gb, mx, mTop, crane, 1.6); line(c, mx + 5, gb, mx + 5, mTop, crane, 1.6);
  rect(c, mx - 2, mTop - 4, 9, 6, '#d8b030'); rect(c, mx, mTop - 3, 5, 3, '#1c2428'); // кабіна
  line(c, mx + 2, mTop - 4, mx + 2, mTop - 14, '#777', 0.9); // щогла
  const jy = mTop + 2;
  rect(c, -8, jy, 100, 2, crane); // стріла
  for (let x = -8; x < mx; x += 7) { line(c, x, jy + 2, x + 3.5, jy + 8, craneD, 0.8); line(c, x + 3.5, jy + 8, x + 7, jy + 2, craneD, 0.8); }
  rect(c, -8, jy + 8, mx + 8, 1, craneD);
  line(c, mx + 2, mTop - 14, -8, jy, '#6a5a3a', 0.6); line(c, mx + 2, mTop - 14, mx + 20, jy, '#6a5a3a', 0.6);
  rect(c, mx + 8, jy - 1, 12, 5, '#6a6a66'); rect(c, mx + 10, jy + 4, 8, 4, '#7a7a76'); // противага
  const hookx = 14 + rnd() * 20;
  line(c, hookx, jy + 2, hookx, jy + 46, '#222', 0.6); rect(c, hookx - 4, jy + 46, 8, 5, '#8a8a84'); rect(c, hookx - 4, jy + 46, 8, 1, '#a8a8a0');
  // каркас будівлі
  const seen = [];
  for (let b = 0; b <= bays; b++) seen.push(Math.max(2, nf - ((rnd() * 3) | 0)));
  for (let b = 0; b < bays; b++) {
    const bx = x0 + b * bw, hmax = Math.min(seen[b], seen[b + 1]);
    for (let f = 0; f < hmax; f++) {
      const y = gb - (f + 1) * fl;
      const v = rnd();
      if (v < 0.35) { rect(c, bx + 1, y + 2, bw - 1, fl - 2, '#a2a29a'); rect(c, bx + 1, y + 2, bw - 1, 1, '#b8b8b0'); if (rnd() < 0.7) rect(c, bx + 5, y + 4, 8, 6, '#1a2024'); }
      else if (v < 0.5) { rect(c, bx + 1, y + 2, bw - 1, fl - 2, '#9a5a44'); for (let r = 0; r < 4; r++) rect(c, bx + 1, y + 3 + r * 2.4, bw - 1, 0.6, 'rgba(0,0,0,0.25)'); }
      else rect(c, bx + 1, y + 2, bw - 1, fl - 2, 'rgba(34,34,34,0.38)');
    }
  }
  for (let b = 0; b <= bays; b++) { // колони
    const bx = x0 + b * bw, hh = seen[b] * fl;
    rect(c, bx - 1.5, gb - hh, 3.5, hh, '#8c8c86'); rect(c, bx + 1, gb - hh, 1, hh, '#6e6e68');
    rebar(c, rnd, bx - 1, gb - hh, 3);
  }
  for (let b = 0; b < bays; b++) { // перекриття
    const bx = x0 + b * bw, hmax = Math.min(seen[b], seen[b + 1]);
    for (let f = 1; f <= hmax; f++) { const y = gb - f * fl; rect(c, bx - 1, y, bw + 2, 2.4, '#a8a8a0'); rect(c, bx - 1, y + 2, bw + 2, 0.8, '#6e6e68'); }
  }
  // банер
  const by = gb - 2 * fl - 8;
  rect(c, 12, by, 46, 11, '#d8d0b0'); rect(c, 12, by, 46, 2, '#8aa0b8'); rect(c, 12, by + 9, 46, 2, '#8aa0b8');
  poly(c, [12, by + 11, 17, by + 11, 15, by + 15], '#d8d0b0'); poly(c, [38, by + 11, 46, by + 11, 42, by + 14], '#d8d0b0');
  line(c, 12, by, 12, by - 4, '#555', 0.6); line(c, 58, by, 58, by - 4, '#555', 0.6);
  c.font = 'bold 4.6px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#8a4a40'; c.fillText('ЖК «ЩАСЛИВЕ МАЙБУТНЄ»', 35, by + 5.4, 44); void (0, by + 5.4);
  c.font = '3.4px sans-serif'; c.fillStyle = '#6a6a6a'; c.fillText('ЗДАЧА: ВЖЕ СКОРО (2014)', 35, by + 9.2);
  rubble(c, rnd, 0, gb - 3, 56, 7, 10); tufts(c, rnd, 0, gb + 1, W, 14);
}

function kiosk(c, W, H, rnd) {
  const [wall, wallD] = pick(rnd, [['#5a8a5a', '#3e6a42'], ['#4a74a0', '#345a80'], ['#b0763a', '#8a5a28'], ['#a05050', '#7a3838']]);
  groundShadow(c, 16, 29, 14, 3);
  rect(c, 5, 15, 22, 13, wall); rect(c, 23, 15, 4, 13, wallD); rect(c, 5, 26, 22, 2, wallD);
  poly(c, [3, 14, 29, 14, 27, 9, 5, 9], '#6a6a68'); rect(c, 3, 14, 26, 1.6, '#4a4a48');
  for (let i = 0; i < 6; i++) rect(c, 3 + i * 26 / 6, 15.6, 26 / 6, 2.6, i % 2 ? '#d8d0b8' : wallD);
  rect(c, 7, 19, 12, 7, '#1a2226'); rect(c, 7, 19, 12, 3.6, '#8a8a86');
  for (let i = 0; i < 3; i++) rect(c, 7, 19.4 + i * 1.2, 12, 0.5, '#5a5a56');
  rect(c, 6, 26, 14, 1, '#c8c8c0'); rect(c, 21, 19, 4.4, 8, '#6a6a6a'); rect(c, 21, 19, 4.4, 1, '#8a8a8a');
  rect(c, 7, 3, 18, 6, '#e0d8bc'); rect(c, 7, 3, 18, 0.8, '#a8a088'); line(c, 10, 9, 10, 14, '#555', 0.8); line(c, 22, 9, 22, 14, '#555', 0.8);
  c.font = 'bold 4.6px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#b05a4a';
  c.fillText(pick(rnd, ['ПИВО', 'ШАУРМА', 'ВОДА', 'ПРОДУКТИ', 'ЧАЙ-КАВА']), 16, 6.4);
  for (let i = 0; i < 4; i++) rect(c, 6 + rnd() * 18, 15 + rnd() * 9, 1, 4 + rnd() * 6, 'rgba(120,60,20,0.35)');
  line(c, 25, 24, 27, 21, pick(rnd, ['#e060a0', '#40a0e0', '#e0e040']), 1);
  if (rnd() < 0.7) { rect(c, 1, 22, 3.6, 3, '#c04040'); rect(c, 1, 24.5, 0.8, 3.5, '#c04040'); rect(c, 3.8, 24.5, 0.8, 3.5, '#c04040'); }
  tufts(c, rnd, 2, 29, 28, 8);
}

function car(c, W, H, rnd) {
  const [col, colL] = pick(rnd, [['#a08a60', '#bca878'], ['#6a8aa0', '#88a6ba'], ['#8a3a2a', '#a85a44'], ['#5a7a50', '#78986a'], ['#b8b4a0', '#d0ccb8']]);
  groundShadow(c, 16, 28, 15, 3);
  rect(c, 3, 17, 26, 8, col); rect(c, 3, 17, 26, 1.3, colL); poly(c, [3, 17, 3, 25, 1.6, 24, 1.6, 19], col); poly(c, [29, 17, 29, 25, 30.4, 24, 30.4, 19.5], col);
  poly(c, [7, 17, 10, 10, 22, 10, 26, 17], col); rect(c, 10, 10, 12, 1.5, colL);
  poly(c, [9.2, 16.3, 11, 11.8, 15.6, 11.8, 15.6, 16.3], '#1c2428'); poly(c, [16.6, 16.3, 16.6, 11.8, 21, 11.8, 24, 16.3], '#1c2428');
  line(c, 12, 12.4, 14.4, 15.8, '#5a7078', 0.6); line(c, 18, 12.4, 22, 15, '#5a7078', 0.6); line(c, 15.9, 11.8, 15.9, 16.3, col, 1.2);
  rect(c, 27, 19, 2.4, 2, '#cfcfb8'); rect(c, 2, 19, 2, 2, '#802020'); rect(c, 1.6, 24, 28.8, 1.2, '#9a9a92');
  line(c, 15.5, 17.4, 15.5, 24.4, 'rgba(0,0,0,0.35)', 0.7); rect(c, 13.6, 19, 1.4, 0.8, '#222'); rect(c, 18, 19, 1.4, 0.8, '#222');
  for (let i = 0; i < 6; i++) { c.globalAlpha = 0.85; ell(c, 4 + rnd() * 24, 20 + rnd() * 5, 1.2 + rnd() * 2.2, 0.8 + rnd() * 1.2, pick(rnd, ['#8a4a22', '#6e3a1c', '#a05a2a'])); }
  c.globalAlpha = 1;
  const wheel = x => { ell(c, x, 26, 5, 3, '#1e1e1e'); ell(c, x, 26.2, 3, 1.8, '#8a8a80'); ell(c, x, 26.2, 1, 0.6, '#444'); };
  wheel(9);
  if (rnd() < 0.34) { rect(c, 19, 25, 4, 3, '#a05a40'); rect(c, 24, 25, 4, 3, '#8a4a34'); rect(c, 19, 25, 4, 0.8, '#c07a60'); } else wheel(23);
  tufts(c, rnd, 3, 28.5, 26, 10);
}

function pole(c, W, H, rnd) {
  groundShadow(c, 16, 29, 7, 2);
  rect(c, 12, 26, 8, 4, '#8a8a84'); rect(c, 12, 26, 8, 1, '#a8a8a0');
  poly(c, [14, 28, 18, 28, 17.4, -46, 14.6, -46], '#a4a39b'); poly(c, [16, 28, 18, 28, 17.4, -46, 16, -46], '#85847c');
  for (let i = 0; i < 5; i++) { const y = 20 - i * 14 - rnd() * 4; line(c, 15, y, 16.5, y - 5, 'rgba(50,50,45,0.5)', 0.5); }
  ell(c, 16, 8 + rnd() * 6, 1.1, 2.4, '#7a5a44');
  for (let y = 18; y > -40; y -= 9) rect(c, 13.2, y, 1.4, 1.2, '#666');
  rect(c, 6, -44, 20, 2, '#6a5a48'); rect(c, 10, -34, 12, 1.6, '#6a5a48'); line(c, 16, -43, 8, -40, '#6a5a48', 0.8); line(c, 16, -43, 24, -40, '#6a5a48', 0.8);
  for (const x of [8, 15.2, 23]) { rect(c, x, -47, 1.6, 3, '#cfd6d2'); rect(c, x - 0.4, -47.6, 2.4, 1, '#e4e8e4'); }
  for (const x of [11, 20]) rect(c, x, -37, 1.4, 2.6, '#cfd6d2');
  line(c, 8.8, -44, 6.4, -34, '#222', 0.6); line(c, 6.4, -34, 7.4, -30, '#222', 0.6);
  if (rnd() < 0.6) { const cx = 23.5, cy = -49; ell(c, cx, cy, 3, 2, '#141414'); circ(c, cx + 2.4, cy - 1.4, 1.3, '#141414'); poly(c, [cx + 3.4, cy - 1.6, cx + 5, cy - 1.2, cx + 3.4, cy - 0.8], '#8a8a40'); poly(c, [cx - 2.5, cy, cx - 6, cy + 1.4, cx - 2.5, cy + 1.2], '#141414'); }
  tufts(c, rnd, 9, 30, 14, 6);
}

function billboard(c, W, H, rnd) {
  const bg = pick(rnd, ['#bcd6e6', '#e6d8a8', '#cfe0c0', '#e6c8c8']);
  const slog = pick(rnd, [['МИ ВЖЕ', 'ПРАЦЮЄМО'], ['ТУТ БУДЕ', 'ЄВРОРЕМОНТ'], ['ЖИТТЯ —', 'ЦЕ ЗНИЖКИ'], ['ЗАВТРА БУДЕ', 'КРАЩЕ'], ['ВАША РЕКЛАМА', 'ТУТ']]);
  groundShadow(c, 32, 30, 28, 3);
  rect(c, 14, 10, 3, 21, '#5a5a56'); rect(c, 47, 10, 3, 21, '#5a5a56'); rect(c, 12, 30, 7, 2, '#6a6a64'); rect(c, 45, 30, 7, 2, '#6a6a64');
  rect(c, 4, -12, 56, 26, '#3c3c3a'); rect(c, 6, -10, 52, 22, bg);
  poly(c, [6, -10, 20, -10, 14, -4, 6, -2], '#e8e8e0'); poly(c, [58, 12, 48, 12, 54, 6, 58, 5], '#a8b8c8'); poly(c, [30, 12, 42, 12, 36, 8], '#e8e8e0');
  rect(c, 6, 9, 52, 3, 'rgba(120,120,110,0.25)');
  c.font = 'bold 7.4px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#9a3030'; c.fillText(slog[0], 32, -3); c.fillStyle = '#2a5a98'; c.fillText(slog[1], 32, 6);
  poly(c, [10, 12, 18, 12, 17, 18, 12, 16], '#c8d4dc'); poly(c, [11, 12, 17, 12, 16, 15, 12, 14.4], bg);
  for (let x = 12; x < 56; x += 11) { line(c, x, -12, x, -16, '#555', 0.8); rect(c, x - 1.5, -17, 3, 1.4, '#777'); }
  for (let i = 0; i < 3; i++) rect(c, 8 + rnd() * 44, -10 + rnd() * 20, 0.8, 4 + rnd() * 8, 'rgba(255,255,255,0.25)');
}

function monument(c, W, H, rnd) {
  groundShadow(c, 16, 29, 13, 3);
  rect(c, 5, 26, 22, 4, '#8e8e86'); rect(c, 5, 26, 22, 1, '#a8a8a0'); rect(c, 7, 23, 18, 4, '#9c9c94');
  rect(c, 10, 10, 12, 14, '#aeaea6'); rect(c, 19, 10, 3, 14, '#8a8a82'); rect(c, 8, 8, 16, 3, '#bdbdb4'); rect(c, 8, 10.4, 16, 0.7, '#8a8a82');
  rect(c, 13, 15, 6, 4, '#3a3a3a'); for (let i = 0; i < 2; i++) rect(c, 14, 16 + i * 1.6, 4, 0.5, '#8a8a8a');
  line(c, 11, 12, 14, 21, 'rgba(40,40,36,0.5)', 0.5);
  const pat = pick(rnd, ['#6a7e6e', '#7a7a74', '#847a62']), patD = '#3e4a40';
  const t = (rnd() * 3) | 0;
  if (t === 0) { rect(c, 12.5, 0, 3, 8, pat); rect(c, 16.5, 0, 3, 8, pat); rect(c, 12, -8, 8, 9, pat); rect(c, 17, -8, 3, 9, patD); rect(c, 14, -13, 4, 5, pat); line(c, 19, -7, 24, -14, pat, 2); circ(c, 24, -14.6, 1.4, pat); }
  else if (t === 1) { rect(c, 11, -1, 10, 9, pat); rect(c, 17, -1, 4, 9, patD); ell(c, 16, -6, 3.6, 4.2, pat); rect(c, 12, -2, 8, 1, patD); }
  else { rect(c, 12.5, 0, 3, 8, pat); rect(c, 16.5, 0, 3, 8, pat); rect(c, 12, -8, 8, 9, pat); rect(c, 17, -8, 3, 9, patD); rect(c, 14, -13, 4, 5, pat); rect(c, 19, -5, 5, 3.4, '#d4b04c'); line(c, 20, -5, 23, -9, '#d4b04c', 0.6); }
  rect(c, 14, -13, 4, 1, patD);
  rect(c, 14, 12, 0.9, 5, 'rgba(255,255,255,0.35)'); rect(c, 21, 17, 0.9, 6, 'rgba(255,255,255,0.3)');
  if (rnd() < 0.5) { ell(c, 16, -14.5, 2.4, 1.6, '#8a8a8a'); P2(c, 17.8, -15, '#222'); }
  rect(c, 8, 20, 3, 3, 'rgba(100,140,60,0.55)'); rect(c, 22, 24, 4, 2, 'rgba(100,140,60,0.5)');
  tufts(c, rnd, 4, 30, 24, 8);
}
function P2(c, x, y, col) { rect(c, x, y, 1, 1, col); }


// ================= ВПІЗНАВАНІ ПАМ'ЯТКИ =================
function rr(c, x, y, w, h, r, col) { c.fillStyle = col; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill(); }
function rustStreaks(c, rnd, x, y, w, h, n) { for (let i = 0; i < n; i++) { const sx = x + rnd() * w; rect(c, sx, y + rnd() * h * .3, 0.9 + rnd(), h * (.2 + rnd() * .5), 'rgba(140,74,34,' + (.25 + rnd() * .3) + ')'); } }
function crackLine(c, rnd, x, y, len, col = 'rgba(30,26,22,.65)') { let px = x, py = y; c.strokeStyle = col; c.lineWidth = .7; c.beginPath(); c.moveTo(px, py); for (let i = 0; i < len; i += 3) { px += (rnd() - .5) * 4; py += 2 + rnd() * 2; c.lineTo(px, py); } c.stroke(); }
function weeds(c, rnd, x, y, w, n) { for (let i = 0; i < n; i++) { const tx = x + rnd() * w, h = 2 + rnd() * 4; line(c, tx, y, tx + (rnd() - .5) * 3, y - h, rnd() < .5 ? '#4d7a2e' : '#7aa046', 1); if (rnd() < .25) rect(c, tx, y - h - 1, 1.2, 1.2, rnd() < .5 ? '#f0e070' : '#f4f4f0'); } }

function rodina(c, W, H, rnd) {
  const cx = W / 2, gb = H - 4;
  const TI = '#bcc6c9', TI_D = '#8d9da3', TI_L = '#e4ecee', TI_X = '#5f7077', CON = '#9a9c98', CON_D = '#78807e', CON_L = '#b8bab4';
  groundShadow(c, cx + 6, gb, 50, 6);
  // подіум-музей
  poly(c, [cx - 44, gb, cx - 36, gb - 26, cx + 36, gb - 26, cx + 44, gb], CON); poly(c, [cx + 30, gb, cx + 36, gb - 26, cx + 44, gb], CON_D);
  rect(c, cx - 40, gb - 12, 80, 2, CON_D); rect(c, cx - 36, gb - 26, 72, 3, CON_L);
  for (let i = 0; i < 8; i++) { rect(c, cx - 30 + i * 8, gb - 22, 4, 9, '#2a2e30'); rect(c, cx - 30 + i * 8, gb - 22, 4, 1.5, '#5a6468'); }
  for (let i = 0; i < 3; i++) crackLine(c, rnd, cx - 30 + rnd() * 60, gb - 26, 18);
  rect(c, cx - 16, gb - 14, 32, 14, '#3a3e40'); rect(c, cx - 16, gb - 14, 32, 2, CON_L); // вхід
  // постамент
  const py0 = gb - 26, pT = -8;
  poly(c, [cx - 17, py0, cx - 13, pT, cx + 13, pT, cx + 17, py0], CON_L); poly(c, [cx + 6, py0, cx + 8, pT, cx + 13, pT, cx + 17, py0], CON_D);
  rect(c, cx - 15, pT + 24, 30, 2, CON_D); rect(c, cx - 14, pT + 8, 28, 1.4, CON_D);
  for (let i = 0; i < 5; i++) rect(c, cx - 8 + i * 4, pT + 10, 1.2, 12, 'rgba(70,76,72,.55)');
  rustStreaks(c, rnd, cx - 14, pT, 28, py0 - pT, 7);
  crackLine(c, rnd, cx - 4, pT + 30, 30);
  // скеля під фігурою
  poly(c, [cx - 19, pT + 2, cx - 15, pT - 6, cx + 15, pT - 6, cx + 19, pT + 2, cx + 13, pT + 3, cx - 13, pT + 3], '#8a8c88');
  // риштування
  const sx = cx + 16; c.strokeStyle = '#8a6a3a'; c.lineWidth = 1.4; c.beginPath();
  for (const x of [sx, sx + 10]) { c.moveTo(x, py0); c.lineTo(x, pT - 40); }
  for (let y = py0 - 6; y > pT - 40; y -= 14) { c.moveTo(sx, y); c.lineTo(sx + 10, y); c.moveTo(sx, y); c.lineTo(sx + 10, y - 14); }
  c.stroke(); for (let y = py0 - 6; y > pT - 36; y -= 28) rect(c, sx - 1, y, 12, 1.8, '#c8a070');
  poly(c, [sx + 10, pT - 8, sx + 16, pT - 4, sx + 15, pT + 22, sx + 10, pT + 14], 'rgba(63,116,176,.8)'); // тент
  // ФІГУРА (титан)
  const fy = pT - 6;
  poly(c, [cx - 15, fy, cx - 9, fy - 30, cx + 9, fy - 30, cx + 15, fy], TI); poly(c, [cx + 3, fy, cx + 5, fy - 30, cx + 9, fy - 30, cx + 15, fy], TI_D);
  for (let i = 0; i < 5; i++) line(c, cx - 11 + i * 5, fy, cx - 6 + i * 2.5, fy - 28, 'rgba(70,86,92,.55)', .8);
  rect(c, cx - 9, fy - 33, 18, 5, TI_D); // пояс
  poly(c, [cx - 8, fy - 33, cx - 7, fy - 50, cx + 7, fy - 50, cx + 8, fy - 33], TI); rect(c, cx + 3, fy - 50, 4, 17, TI_D); // торс
  poly(c, [cx - 5, fy - 50, cx - 3, fy - 55, cx + 3, fy - 55, cx + 5, fy - 50], TI_L);
  circ(c, cx + 0.5, fy - 60, 5, TI); circ(c, cx + 2, fy - 60, 3, TI_D); rect(c, cx - 1, fy - 56, 3, 3, TI_D);
  poly(c, [cx - 4, fy - 65, cx + 4, fy - 65, cx + 14, fy - 55, cx + 12, fy - 49, cx + 3, fy - 60], TI_D); // розвіяне волосся
  // щит (лівa рука), піднятий
  line(c, cx - 7, fy - 48, cx - 15, fy - 62, TI_D, 4);
  ell(c, cx - 21, fy - 64, 11, 17, TI_D); ell(c, cx - 22, fy - 65, 9.4, 15.4, TI); ell(c, cx - 22, fy - 65, 5, 9, TI_L); ell(c, cx - 22, fy - 65, 2.4, 5, '#9a4a3a');
  rect(c, cx - 23, fy - 78, 2, 30, 'rgba(70,86,92,.5)'); line(c, cx - 30, fy - 56, cx - 14, fy - 74, 'rgba(255,255,255,.45)', 1);
  // права рука — меч відламано
  line(c, cx + 6, fy - 48, cx + 12, fy - 70, TI, 4); line(c, cx + 7, fy - 48, cx + 13, fy - 70, TI_D, 1.2);
  poly(c, [cx + 9, fy - 72, cx + 11, fy - 76, cx + 14, fy - 72, cx + 15, fy - 69], TI_X);
  line(c, cx + 12, fy - 73, cx + 17, fy - 82, '#9a4a22', 1); line(c, cx + 13, fy - 73, cx + 12, fy - 84, '#6e3a1e', .9); line(c, cx + 11, fy - 73, cx + 8, fy - 80, '#9a4a22', .8);
  // уламок меча біля підніжжя
  poly(c, [cx + 22, gb - 2, cx + 40, gb - 5, cx + 41, gb - 3.4, cx + 24, gb], TI); rect(c, cx + 21, gb - 3, 3, 3, '#6a4a2a');
  rustStreaks(c, rnd, cx - 9, fy - 50, 18, 50, 6);
  c.globalAlpha = .4; rect(c, cx - 8, fy - 20, 1, 18, TI_L); c.globalAlpha = 1;
  rubble(c, rnd, cx - 44, gb - 4, 90, 7, 14); weeds(c, rnd, cx - 44, gb + 1, 90, 22);
  // «РЕСТАВРАЦІЯ З 2023»
  rect(c, cx - 30, gb - 34, 28, 6, 'rgba(230,220,180,.9)'); c.font = 'bold 3.5px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#8a3a30'; c.fillText('РЕСТАВРАЦІЯ З 2023', cx - 16, gb - 31);
}

function tvtower(c, W, H, rnd) {
  const cx = W / 2, gb = H - 4, top = gb - 188;
  groundShadow(c, cx + 4, gb, 34, 5);
  // технічна будівля біля підніжжя
  rect(c, cx - 30, gb - 20, 60, 20, '#9a9a92'); rect(c, cx + 14, gb - 20, 16, 20, '#7a7a74'); rect(c, cx - 30, gb - 22, 60, 3, '#b4b4aa');
  for (let i = 0; i < 4; i++) rect(c, cx - 26 + i * 12, gb - 14, 6, 6, '#1a2024');
  crackLine(c, rnd, cx - 20, gb - 20, 14);
  const hw = y => 2.2 + (13 - 2.2) * Math.pow((y - top) / (gb - 24 - top), 1.35); // півширина решітки
  const bandAt = y => Math.floor((gb - y) / 26) % 2 === 0;
  const BAND_R = '#b4503e', BAND_W = '#d6d0c2';
  // ноги (4 грані → 2 видимі) і решітка
  const step = 3;
  for (let y = gb - 24; y > top; y -= step) {
    const w1 = hw(y), w2 = hw(y - step), col = bandAt(y) ? BAND_R : BAND_W;
    line(c, cx - w1, y, cx - w2, y - step, col, 2.2); line(c, cx + w1, y, cx + w2, y - step, col, 2.2);
    line(c, cx - w1 * .35, y, cx - w2 * .35, y - step, 'rgba(60,50,46,.7)', .8); line(c, cx + w1 * .35, y, cx + w2 * .35, y - step, 'rgba(60,50,46,.7)', .8);
  }
  for (let y = gb - 24, k = 0; y - 11 > top + 10; y -= 11, k++) {
    const a = hw(y), b = hw(y - 11), br = bandAt(y) ? '#8a3a2e' : '#8a8478';
    if (k === 7 || k === 8) { line(c, cx - a, y, cx + b, y - 11, br, .9); continue; } // обірвана діагональ
    line(c, cx - a, y, cx + b, y - 11, br, .9); line(c, cx + a, y, cx - b, y - 11, br, .9);
    line(c, cx - b, y - 11, cx + b, y - 11, '#6a6a62', 1.1);
  }
  // платформи
  for (const [py, ww] of [[gb - 70, 22], [gb - 112, 15], [gb - 146, 11]]) { rect(c, cx - ww, py, ww * 2, 4, '#8a8a82'); rect(c, cx - ww, py, ww * 2, 1.2, '#b4b4aa'); rect(c, cx - ww + 3, py - 7, ww * 2 - 6, 7, '#6a6e70'); for (let i = 0; i < 4; i++) rect(c, cx - ww + 5 + i * (ww * 2 - 14) / 3, py - 5, 2.5, 3, '#1a2024'); }
  // шпиль із вигином
  const sp = top + 14; rect(c, cx - 1.2, sp, 2.4, 38, '#a8a49a');
  line(c, cx, sp, cx + 4, sp - 8, '#a8a49a', 2); line(c, cx + 4, sp - 8, cx + 14, sp - 16, '#a8a49a', 1.8); line(c, cx + 14, sp - 16, cx + 19, sp - 14, '#8a8478', 1.2);
  rect(c, cx - 1.4, sp + 8, 2.8, 2, BAND_R); rect(c, cx - 1.4, sp + 18, 2.8, 2, BAND_R);
  circ(c, cx + 14, sp - 16, 1.4, '#6a2a22'); line(c, cx + 14, sp - 15, cx + 12, sp + 6, 'rgba(30,30,30,.6)', .6); line(c, cx + 13, sp - 15, cx + 18, sp + 12, 'rgba(30,30,30,.5)', .6);
  rustStreaks(c, rnd, cx - 12, gb - 120, 24, 100, 6);
  // птах-самотник
  ell(c, cx + 9, gb - 68, 2.4, 1.4, '#222'); circ(c, cx + 11.4, gb - 69.5, 1.1, '#222');
  rubble(c, rnd, cx - 34, gb - 3, 68, 6, 10); weeds(c, rnd, cx - 34, gb + 1, 68, 16);
}

function derzhprom(c, W, H, rnd) {
  const gb = H - 4, CON = '#c2bca8', CON_D = '#9a947e', CON_L = '#dad4be', ROOF = '#a8a290';
  groundShadow(c, W / 2 + 6, gb - 2, 92, 7);
  rect(c, 4, gb - 14, W - 8, 14, '#a8a290'); rect(c, 4, gb - 14, W - 8, 3, CON_L); // подіум
  const blocks = [[6, 22, 58, 0], [38, 24, 84, 1], [72, 22, 64, 0], [104, 26, 96, 1], [140, 22, 52, 0], [170, 18, 76, 1]];
  const link = [[0, 1, 34], [1, 2, 46], [2, 3, 30], [3, 4, 44], [4, 5, 26]];
  const place = blocks.map(([x, w, h, k], i) => ({ x, w, h, k, i, base: gb - 14 }));
  // з'єднувальні мости (за блоками)
  for (const [a, b, yy] of link) {
    const A = place[a], B = place[b], x0 = A.x + A.w - 2, x1 = B.x + 2, y = A.base - yy;
    if (x1 <= x0) continue;
    rect(c, x0, y, x1 - x0, 8, CON_D); rect(c, x0, y, x1 - x0, 1.5, CON_L);
    for (let i = x0 + 2; i < x1 - 2; i += 4) rect(c, i, y + 3, 2.4, 3, '#23343c');
    if (a === 3) { rect(c, x0 + (x1 - x0) * .35, y, (x1 - x0) * .3, 9, 'rgba(0,0,0,0)'); c.clearRect(x0 + (x1 - x0) * .35, y - 1, (x1 - x0) * .3, 10); line(c, x0 + (x1 - x0) * .35, y + 8, x0 + (x1 - x0) * .4, y + 15, '#6a4a30', .8); }
  }
  for (const B of place) {
    const { x, w, h, base } = B, top = base - h;
    rect(c, x - 5, base - h * .4, 6, h * .4, CON_D); rect(c, x - 5, base - h * .4, 6, 2, CON_L); rect(c, x + w - 1, base - h * .3, 6, h * .3, CON_D);
    rect(c, x, top, w, h, CON); rect(c, x + w - 5, top, 5, h, CON_D); rect(c, x, top, w, 3, CON_L); rect(c, x - 1, top - 2, w + 2, 3, ROOF);
    // вікна рядами; конструктивістські вертикальні смуги
    for (let wy = top + 7; wy < base - 8; wy += 7) for (let wx = x + 3; wx < x + w - 7; wx += 6) {
      const v = hr(wx | 0, (wy | 0) + B.i);
      rect(c, wx, wy, 4, 4, v < .55 ? '#1c2a32' : v < .8 ? '#3a5a68' : '#0c1216'); if (v < .55) rect(c, wx, wy, 4, 1, '#3a5260'); rect(c, wx - .5, wy + 4, 5, .8, CON_L);
    }
    rect(c, x + 1, top, 1.4, h, CON_L);
    // зруйновані ділянки
    if (B.i === 1 || B.i === 4 || B.i === 5) {
      const bx = x + w - 12, by = top - 2; poly(c, [bx, by, x + w + 1, by, x + w + 1, by + 16, bx + 6, by + 12, bx + 3, by + 6], 'rgba(0,0,0,0)');
      c.clearRect(bx, by, w, 3); poly(c, [bx, top + 1, x + w, top + 1, x + w, top + 18, bx + 8, top + 13, bx + 4, top + 7], '#2a2622');
      poly(c, [bx - 1, top, bx + 4, top + 8, bx + 8, top + 14, bx + 5, top], '#7a766a'); rebar(c, rnd, bx + 1, top + 1, 6);
    }
    crackLine(c, rnd, x + 6 + rnd() * (w - 12), top + 6, h * .5);
    weeds(c, rnd, x + 2, top - 2, w - 4, 4);
  }
  // сходинки-башти (характерні для Держпрому) і напис
  rect(c, place[3].x + 6, place[3].base - place[3].h - 14, 14, 14, CON); rect(c, place[3].x + 6, place[3].base - place[3].h - 14, 14, 2, CON_L); rect(c, place[3].x + 8, place[3].base - place[3].h - 11, 10, 8, '#1c2a32');
  rect(c, place[1].x + 4, place[1].base - place[1].h - 8, 16, 8, CON_D);
  rect(c, 70, gb - 11, 62, 8, 'rgba(36,30,26,.8)'); c.font = 'bold 5.4px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#d8d0b0'; c.fillText('ДЕРЖПРОМ', 101, gb - 7);
  rustStreaks(c, rnd, 10, gb - 80, 170, 70, 10); rubble(c, rnd, 4, gb - 6, W - 8, 9, 26); weeds(c, rnd, 4, gb + 1, W - 8, 40);
}

function opera(c, W, H, rnd) {
  const gb = H - 4, CR = '#e8dcb4', CR_D = '#c4b488', CR_L = '#f6eed0', OC = '#c8a460', OC_D = '#9a7a40';
  groundShadow(c, W / 2 + 6, gb - 1, 74, 6);
  // бічні крила
  for (const side of [-1, 1]) {
    const x = side < 0 ? 4 : W - 52; rect(c, x, gb - 54, 48, 54, CR); rect(c, x + (side < 0 ? 40 : 0), gb - 54, 8, 54, CR_D); rect(c, x - 1, gb - 56, 50, 4, OC); rect(c, x - 1, gb - 56, 50, 1, CR_L);
    for (let i = 0; i < 3; i++) { const wx = x + 6 + i * 13; rect(c, wx, gb - 44, 8, 16, '#2a2a30'); poly(c, [wx, gb - 44, wx + 4, gb - 49, wx + 8, gb - 44], '#2a2a30'); rect(c, wx - 1, gb - 45, 10, 1.4, CR_L); rect(c, wx, gb - 22, 8, 12, '#2a2a30'); }
    rect(c, x, gb - 12, 48, 3, OC_D);
  }
  // центральна частина
  rect(c, 50, gb - 62, W - 100, 62, CR); rect(c, W - 56, gb - 62, 6, 62, CR_D);
  rect(c, 48, gb - 66, W - 96, 5, OC); rect(c, 48, gb - 66, W - 96, 1.2, CR_L);
  // портик із колонами
  rect(c, 52, gb - 50, W - 104, 5, CR_L); const nC = 6, cw = (W - 108) / (nC - 1);
  for (let i = 0; i < nC; i++) {
    const cx = 54 + i * cw; if (i === 4) { rect(c, cx - 3, gb - 14, 6, 14, CR); rect(c, cx - 3, gb - 14, 6, 14, CR_D); continue; } // колона зламана
    rect(c, cx - 3.4, gb - 46, 7, 36, CR_L); rect(c, cx + 1, gb - 46, 2.6, 36, CR_D); for (let k = 0; k < 4; k++) rect(c, cx - 1.4 + k * 1.2, gb - 44, .5, 32, 'rgba(120,100,60,.3)');
    rect(c, cx - 4.6, gb - 49, 9, 3, OC); rect(c, cx - 4.6, gb - 11, 9, 3, OC_D);
  }
  rect(c, 56, gb - 34, W - 112, 26, '#2e2a2e'); for (let i = 0; i < 5; i++) rect(c, 62 + i * cw * .95, gb - 30, 4, 20, '#4a3a30');
  // трикутний фронтон із барельєфом
  poly(c, [48, gb - 66, W / 2, gb - 92, W - 48, gb - 66], CR); poly(c, [48, gb - 66, W / 2, gb - 92, W / 2, gb - 88, 54, gb - 66], CR_L); poly(c, [W / 2, gb - 92, W - 48, gb - 66, W - 58, gb - 66, W / 2, gb - 86], CR_D);
  poly(c, [58, gb - 67, W / 2, gb - 87, W - 58, gb - 67], OC_D); poly(c, [62, gb - 67, W / 2, gb - 83, W - 62, gb - 67], '#d8c890');
  for (let i = 0; i < 5; i++) { circ(c, W / 2 - 16 + i * 8, gb - 72 - (i === 2 ? 4 : i % 2 ? 0 : 1), 2, OC_D); rect(c, W / 2 - 17 + i * 8, gb - 70 - (i === 2 ? 3 : 0), 2, 3, OC_D); }
  c.clearRect(W - 78, gb - 94, 30, 12); poly(c, [W - 80, gb - 80, W - 62, gb - 84, W - 56, gb - 76, W - 66, gb - 70], '#2a2622'); rebar(c, rnd, W - 72, gb - 78, 4); // відколота частина
  // купол із дірою
  const dx = W / 2, dy = gb - 92;
  rect(c, dx - 20, dy - 14, 40, 15, CR); rect(c, dx + 12, dy - 14, 8, 15, CR_D); for (let i = 0; i < 5; i++) rect(c, dx - 15 + i * 7.5, dy - 11, 3, 9, '#2a2a30');
  c.fillStyle = '#5a8a78'; c.beginPath(); c.ellipse(dx, dy - 14, 19, 18, 0, Math.PI, 0); c.fill(); // позеленілий мідний купол
  c.fillStyle = '#477266'; c.beginPath(); c.ellipse(dx + 7, dy - 14, 12, 18, 0, Math.PI * 1.1, 0); c.fill();
  for (let i = -3; i <= 3; i++) line(c, dx + i * 5, dy - 14, dx + i * 2.2, dy - 31, 'rgba(30,60,50,.45)', .8);
  c.fillStyle = '#1a1612'; c.beginPath(); c.moveTo(dx - 9, dy - 26); c.lineTo(dx - 2, dy - 30); c.lineTo(dx + 3, dy - 20); c.lineTo(dx - 5, dy - 16); c.closePath(); c.fill();
  for (const rx of [-8, -5, -1, 2]) line(c, dx + rx, dy - 16, dx + rx + 3, dy - 29, '#6a4a2a', 1);
  rect(c, dx - 3, dy - 38, 6, 7, OC); poly(c, [dx - 3, dy - 38, dx, dy - 46, dx + 3, dy - 38], OC); rect(c, dx - .5, dy - 52, 1, 7, OC_D);
  // скульптури на даху
  for (const [sx, sy] of [[48, gb - 69], [W - 53, gb - 69], [14, gb - 60], [W - 20, gb - 60]]) { rect(c, sx, sy, 5, 3, OC_D); rect(c, sx + 1, sy - 9, 3, 9, '#8a9a8e'); circ(c, sx + 2.5, sy - 11, 2, '#8a9a8e'); line(c, sx + 4, sy - 8, sx + 8, sy - 15, '#8a9a8e', 1); }
  // сходи
  for (let i = 0; i < 4; i++) { rect(c, 48 - i * 2, gb + i * 2 - 2, W - 96 + i * 4, 2.2, i % 2 ? '#a8a290' : '#c4bea8'); }
  crackLine(c, rnd, 70, gb - 62, 36); crackLine(c, rnd, W - 90, gb - 60, 30); crackLine(c, rnd, 24, gb - 50, 26);
  rustStreaks(c, rnd, 20, gb - 60, W - 40, 60, 8);
  rubble(c, rnd, 20, gb - 4, W - 40, 8, 22); weeds(c, rnd, 20, gb + 2, W - 40, 30);
  c.font = 'bold 4.4px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#7a6a40'; c.fillText('ТЕАТР ОПЕРИ ТА БАЛЕТУ', W / 2, gb - 53);
}

function potemkin(c, W, H, rnd) {
  const gb = H - 6, top = 14, bw = 90, tw = 50, cx = W / 2;
  const ST = '#c8c0ac', ST_D = '#8a8472', ST_L = '#e0d8c4';
  const hw = y => (tw + (bw - tw) * (y - top) / (gb - top)) / 2;
  groundShadow(c, cx, gb, 48, 3);
  // верхня тераса з колонадою
  rect(c, cx - 30, top - 14, 60, 14, ST_D); rect(c, cx - 30, top - 14, 60, 3, ST_L);
  for (let i = 0; i < 6; i++) { rect(c, cx - 27 + i * 10.4, top - 12, 4, 12, ST); rect(c, cx - 25 + i * 10.4, top - 12, 2, 12, ST_D); }
  // бічні стіни/балюстради
  for (const s of [-1, 1]) poly(c, [cx + s * (hw(top) + 1), top, cx + s * (hw(top) + 6), top, cx + s * (hw(gb) + 7), gb, cx + s * (hw(gb) + 1), gb], s < 0 ? ST : ST_D);
  // сходи: поверхи з майданчиками
  let y = gb, k = 0;
  while (y > top) {
    const landing = k % 9 === 8, hh = landing ? 9 : 3;
    const y2 = Math.max(top, y - hh), w1 = hw(y), w2 = hw(y2);
    poly(c, [cx - w1, y, cx - w2, y2, cx + w2, y2, cx + w1, y], landing ? ST_L : (k & 1 ? ST : '#d2cab6'));
    if (!landing) { rect(c, cx - w1, y - 1, w1 * 2, 1, ST_D); }
    else { rect(c, cx - w1, y - 1, w1 * 2, 1.5, ST_D); rect(c, cx - w2, y2, w2 * 2, 1, ST_D); }
    y = y2; k++;
  }
  // лампи-ліхтарі
  for (const ly of [gb - 4, gb - 46, gb - 90, gb - 134]) for (const s of [-1, 1]) { const lx = cx + s * (hw(ly) + 3.5); rect(c, lx - .6, ly - 10, 1.2, 10, '#3a3a3a'); circ(c, lx, ly - 11, 1.6, ly === gb - 90 && s > 0 ? '#3a3a3a' : '#cfc890'); }
  // тріщини, бур'ян, візочок
  for (let i = 0; i < 6; i++) crackLine(c, rnd, cx - 36 + rnd() * 72, top + 20 + rnd() * 120, 20 + rnd() * 20);
  for (let i = 0; i < 28; i++) { const wy = top + 6 + rnd() * (gb - top - 10); weeds(c, rnd, cx - hw(wy) + 2, wy, hw(wy) * 2 - 4, 1); }
  const py = gb - 60; ell(c, cx - 8, py, 4.4, 3, '#2a2a30'); rect(c, cx - 11, py - 6, 8, 5, '#6a7a9a'); poly(c, [cx - 11, py - 6, cx - 7, py - 10, cx - 3, py - 6], '#5a6a8a'); circ(c, cx - 9, py + 3, 2, '#222'); circ(c, cx - 3, py + 3, 2, '#222'); // дитячий візочок
  rect(c, cx - 1, py - 9, 5, 1, '#444'); rect(c, cx + 3, py - 9, 1, 8, '#444');
  rubble(c, rnd, cx - 40, gb - 2, 80, 7, 12); weeds(c, rnd, cx - 44, gb + 3, 88, 14);
  c.font = 'bold 4.4px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#7a6a50'; c.fillText('192 СХОДИНКИ (ЛІФТ НЕ ПРАЦЮЄ)', cx, gb - 3);
}

function korolev(c, W, H, rnd) {
  const gb = H - 4;
  groundShadow(c, W / 2, gb - 1, 44, 5);
  // музей — модерністський корпус із зруйнованим дахом
  const mx = 2, mw = 54, mt = gb - 38;
  rect(c, mx, mt, mw, 38, '#d8d4c4'); rect(c, mx + mw - 8, mt, 8, 38, '#aaa696'); rect(c, mx - 1, mt - 3, mw + 2, 4, '#7a7a76');
  c.clearRect(mx + 22, mt - 4, 20, 5); poly(c, [mx + 22, mt - 2, mx + 28, mt + 6, mx + 34, mt, mx + 42, mt + 9, mx + 42, mt - 2], '#2a2622'); rebar(c, rnd, mx + 24, mt + 2, 8); // дірка в даху
  for (let i = 0; i < 4; i++) { rect(c, mx + 4 + i * 11, mt + 8, 8, 14, '#23343c'); rect(c, mx + 4 + i * 11, mt + 8, 8, 2, '#4a6270'); if (i === 2) { line(c, mx + 4 + i * 11, mt + 8, mx + 12 + i * 11, mt + 22, '#8ab0c0', .8); } }
  rect(c, mx + 4, mt + 24, 8, 14, '#1a2024'); rect(c, mx + 3, mt + 23, 10, 2, '#aaa696'); // двері
  c.beginPath(); c.arc(mx + 8, mt - 3, 6, Math.PI, 0); c.fillStyle = '#8a8a86'; c.fill(); rect(c, mx + 8, mt - 11, 1, 5, '#666'); // «зенітна» антена/глобус
  rect(c, mx + 12, mt + 30, 36, 8, '#4a6a98'); c.font = 'bold 4.6px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e8e0c0'; c.fillText('МУЗЕЙ КОСМОНАВТИКИ', mx + 30, mt + 34.4, 34);
  crackLine(c, rnd, mx + 20, mt, 30); crackLine(c, rnd, mx + 48, mt + 4, 20); rustStreaks(c, rnd, mx, mt, mw, 38, 6);
  // ракета (майже ціла): центральний блок + 4 бокові
  const rx = 74, rb = gb - 3;
  rect(c, rx - 10, rb - 3, 20, 3, '#555a5e'); rect(c, rx - 8, rb - 6, 16, 3, '#7a7e82'); // пускова підставка
  for (const [dx, hh, sw, nose] of [[-9, 54, 4.4, 14], [9, 54, 4.4, 14]]) { // бічні блоки
    const bx = rx + dx; rect(c, bx - sw, rb - 6 - hh, sw * 2, hh, '#e6e8e8'); rect(c, bx + sw - 2, rb - 6 - hh, 2, hh, '#b4babc'); poly(c, [bx - sw, rb - 6 - hh, bx, rb - 6 - hh - nose, bx + sw, rb - 6 - hh], '#e6e8e8'); poly(c, [bx, rb - 6 - hh - nose, bx + sw, rb - 6 - hh, bx + 1, rb - 6 - hh], '#b4babc'); rect(c, bx - sw, rb - 12, sw * 2, 4, '#9a9fa2');
  }
  const cx2 = rx, ch = 76;
  rect(c, cx2 - 6, rb - 6 - ch, 12, ch, '#f0f2f0'); rect(c, cx2 + 3, rb - 6 - ch, 3, ch, '#bcc2c4'); rect(c, cx2 - 6, rb - 28, 12, 3, '#c23a32'); rect(c, cx2 - 6, rb - 50, 12, 2, '#c23a32');
  poly(c, [cx2 - 6, rb - 6 - ch, cx2, rb - 6 - ch - 24, cx2 + 6, rb - 6 - ch], '#f0f2f0'); poly(c, [cx2, rb - 6 - ch - 24, cx2 + 6, rb - 6 - ch, cx2 + 1.5, rb - 6 - ch], '#bcc2c4');
  rect(c, cx2 - .5, rb - 6 - ch - 28, 1, 5, '#8a8a8a');
  rect(c, cx2 - 4, rb - 46, 8, 3, '#2a3a5a'); c.font = 'bold 3.4px sans-serif'; c.fillStyle = '#c23a32'; c.fillText('СРСР', cx2, rb - 36);
  rect(c, cx2 - 3, rb - 22, 6, 10, 'rgba(60,50,40,.25)'); rustStreaks(c, rnd, cx2 - 6, rb - 70, 12, 66, 3);
  // розтяжки-підпірки
  line(c, rx - 18, rb - 2, rx - 8, rb - 34, '#6a6a66', 1.2); line(c, rx + 18, rb - 2, rx + 8, rb - 34, '#6a6a66', 1.2);
  rubble(c, rnd, 2, gb - 3, 60, 6, 10); weeds(c, rnd, 2, gb + 1, W - 4, 24);
}

function stadium(c, W, H, rnd) {
  const gb = H - 6, x0 = 6, x1 = W - 6, y0 = 14, y1 = gb - 6;
  groundShadow(c, W / 2 + 4, gb, W / 2 - 6, 6);
  const WALL1 = '#b0aca0', WALL2 = '#8a867a';
  rr(c, x0, y0 + 10, x1 - x0, y1 - y0, 30, WALL2); rr(c, x0, y0, x1 - x0, y1 - y0, 30, WALL1);   // зовнішня стіна з фасадом
  for (let i = 0; i < 16; i++) { const ax = x0 + 24 + i * (x1 - x0 - 48) / 15; rect(c, ax, y1 + 1, 6, 8, '#26282a'); poly(c, [ax, y1 + 1, ax + 3, y1 - 2, ax + 6, y1 + 1], '#26282a'); }
  rr(c, x0 + 4, y0 + 4, x1 - x0 - 8, y1 - y0 - 8, 26, '#8a8a82');
  // трибуни (кольори секторів)
  rr(c, x0 + 8, y0 + 8, x1 - x0 - 16, y1 - y0 - 16, 22, '#b8a888');
  const sec = ['#3a68a8', '#e0b830', '#3a68a8', '#e0b830'];
  for (let ring = 0; ring < 3; ring++) {
    const m = 8 + ring * 6; c.strokeStyle = ring === 1 ? '#c0b8a0' : '#8a867a'; c.lineWidth = 5.2; c.beginPath();
    const rx = x0 + m + 2.6, ry = y0 + m + 2.6, rw = x1 - x0 - 2 * m - 5.2, rh = y1 - y0 - 2 * m - 5.2, r = Math.max(6, 22 - ring * 5);
    c.moveTo(rx + r, ry); c.arcTo(rx + rw, ry, rx + rw, ry + rh, r); c.arcTo(rx + rw, ry + rh, rx, ry + rh, r); c.arcTo(rx, ry + rh, rx, ry, r); c.arcTo(rx, ry, rx + rw, ry, r); c.closePath(); c.stroke();
    c.lineWidth = 3; c.strokeStyle = sec[ring]; c.globalAlpha = .55; c.stroke(); c.globalAlpha = 1;
  }
  // вибиті сидіння
  for (let i = 0; i < 70; i++) { const a = rnd() * TAU, e = 0.5 + rnd() * .5; rect(c, W / 2 + Math.cos(a) * (W / 2 - 16) * e - 1, (y0 + y1) / 2 + 5 + Math.sin(a) * ((y1 - y0) / 2 - 12) * e, 4 + rnd() * 6, 2.6, rnd() < .5 ? '#6a665c' : '#3a342e'); }
  // бігова доріжка
  rr(c, x0 + 30, y0 + 28, x1 - x0 - 60, y1 - y0 - 56, 18, '#9a5a44'); rr(c, x0 + 34, y0 + 32, x1 - x0 - 68, y1 - y0 - 64, 15, '#8a4e3a');
  // поле (зарослі)
  const px = x0 + 40, py = y0 + 36, pw = x1 - x0 - 80, ph = y1 - y0 - 72;
  rect(c, px, py, pw, ph, '#5a8a40'); for (let i = 0; i < 8; i++) rect(c, px + i * pw / 8, py, pw / 16, ph, 'rgba(0,0,0,.07)');
  for (let i = 0; i < 60; i++) rect(c, px + rnd() * pw, py + rnd() * ph, 3 + rnd() * 6, 2, rnd() < .5 ? '#3f7030' : '#6a9a48');
  c.strokeStyle = 'rgba(240,240,225,.55)'; c.lineWidth = 1; c.strokeRect(px + 1, py + 1, pw - 2, ph - 2); line(c, px + pw / 2, py, px + pw / 2, py + ph, 'rgba(240,240,225,.5)', 1);
  c.beginPath(); c.arc(px + pw / 2, py + ph / 2, 9, 0, TAU); c.stroke(); c.strokeRect(px + 1, py + ph / 2 - 12, 14, 24); c.strokeRect(px + pw - 15, py + ph / 2 - 12, 14, 24);
  for (const s of [px + 1, px + pw - 3]) { rect(c, s, py + ph / 2 - 4, 2, 8, '#d8d8d0'); } // ворота
  for (let i = 0; i < 10; i++) { const bx = px + 8 + rnd() * (pw - 16), by = py + 6 + rnd() * (ph - 12), bs = 3 + rnd() * 5; ell(c, bx, by, bs, bs * .6, '#3a6a2a'); ell(c, bx, by - 1, bs * .7, bs * .4, '#5a8a40'); } // чагарники на полі
  // кільце даху, що обвалилось: зубчасті фрагменти ферм
  c.strokeStyle = '#5a5e62'; c.lineWidth = 3;
  const roof = (a0, a1, ro) => { c.beginPath(); c.ellipse(W / 2, (y0 + y1) / 2, (W / 2 - 8) * ro, ((y1 - y0) / 2 - 4) * ro, 0, a0, a1); c.stroke(); };
  roof(Math.PI * 1.05, Math.PI * 1.85, .98); roof(Math.PI * .15, Math.PI * .45, .98); roof(Math.PI * .66, Math.PI * .92, .98);
  c.lineWidth = 1; c.strokeStyle = '#7a7e82'; roof(Math.PI * 1.05, Math.PI * 1.85, .9); roof(Math.PI * .15, Math.PI * .45, .9);
  for (let i = 0; i < 10; i++) { const a = Math.PI * 1.05 + i * Math.PI * 0.8 / 9; line(c, W / 2 + Math.cos(a) * (W / 2 - 8) * .98, (y0 + y1) / 2 + Math.sin(a) * ((y1 - y0) / 2 - 4) * .98, W / 2 + Math.cos(a) * (W / 2 - 8) * .9, (y0 + y1) / 2 + Math.sin(a) * ((y1 - y0) / 2 - 4) * .9, '#7a7e82', .9); }
  line(c, W - 40, y0 + 22, W - 28, y0 + 46, '#5a5e62', 2); line(c, W - 28, y0 + 46, W - 40, y0 + 50, '#5a5e62', 1);
  // прожекторні щогли
  for (const [mx2, my] of [[x0 + 2, y0 + 8], [x1 - 2, y0 + 8], [x0 + 2, y1 - 4], [x1 - 2, y1 - 4]]) {
    rect(c, mx2 - 1.6, my - 40, 3.2, 44, '#8a8e92'); rect(c, mx2 - 1.6, my - 40, 1.2, 44, '#aeb2b6'); rect(c, mx2 - 7, my - 46, 14, 7, '#555a5e'); for (let i = 0; i < 4; i++) rect(c, mx2 - 6 + i * 3.4, my - 45, 2.4, 5, i === 1 ? '#3a3e40' : '#d8dcc0');
    for (let y = my - 36; y < my; y += 9) line(c, mx2 - 1.6, y, mx2 + 1.6, y + 4.5, '#5a5e62', .6);
  }
  c.font = 'bold 6.6px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e8e0b0'; c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.6; c.strokeText('ОЛІМПІЙСЬКИЙ', W / 2, y1 + 0.4); c.fillText('ОЛІМПІЙСЬКИЙ', W / 2, y1 + 0.4);
  rubble(c, rnd, 10, y1 - 4, W - 20, 10, 30); weeds(c, rnd, 10, gb + 3, W - 20, 50);
}

const RUIN_DRAW = { panelka: panelkaH, panelka_v: panelkaV, zhk, kiosk, car, pole, billboard, monument, rodina, tvtower, derzhprom, opera, potemkin, korolev, stadium };

export function drawRuin(c, r, ts, game) {
  const key = r.kind + '|' + (r.seed | 0) + '|' + ts;
  let e = ruinCache.get(key);
  if (!e) {
    const up = RUIN_UP[r.kind] || 8, W = r.w * ts, H = r.h * ts;
    const cv = mkCv((W + RPAD * 2) * RS, (H + up + 8) * RS), x = cv.getContext('2d');
    x.scale(RS, RS); x.translate(RPAD, up);
    const fn = RUIN_DRAW[r.kind];
    if (fn) fn(x, W, H, mulberry((r.seed | 0) + 17)); else { rect(x, 2, 2, W - 4, H - 4, '#5c5750'); }
    e = { cv, up }; ruinCache.set(key, e);
  }
  c.drawImage(e.cv, r.x * ts - RPAD, r.y * ts - e.up, e.cv.width / RS, e.cv.height / RS);
}
