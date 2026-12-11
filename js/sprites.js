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

const WALL = '#f3ecd8', WALL_SH = '#d6ccb0', STRAW = '#d4b04c', STRAW_D = '#a98a30', LOG = '#7a5230', LOG_D = '#5a3a20', STONE = '#a9a496', STONE_D = '#837e70', STONE_L = '#cbc6b6';

// ---------------- будівельні блоки ----------------
// Біла хата з солом'яним дахом. (x,y,w,h) — область у px.
function house(c, x, y, w, h, o = {}) {
  const roof = o.roof || STRAW, roofD = o.roofD || STRAW_D, wall = o.wall || WALL;
  const wy = y + h * 0.42;
  rect(c, x + 2, wy, w - 4, h - (wy - y) - 2, wall);
  rect(c, x + 2, y + h - 5, w - 4, 3, o.wallSh || WALL_SH);
  // дах
  poly(c, [x - 1, wy + 3, x + w * 0.12, y + 2, x + w * 0.88, y + 2, x + w + 1, wy + 3], roof);
  rect(c, x - 1, wy, w + 2, 4, roofD);
  c.strokeStyle = roofD; c.lineWidth = 1;
  for (let i = 1; i < 5; i++) { const yy = y + 2 + (wy - y) * i / 5; c.beginPath(); c.moveTo(x + w * 0.1 - 2 + i, yy); c.lineTo(x + w * 0.9 + 2 - i, yy); c.stroke(); }
  // вікно й двері
  if (!o.noDoor) {
    const dw = Math.min(10, w * 0.22);
    rect(c, x + w / 2 - dw / 2, wy + 6, dw, h - (wy - y) - 8, o.door || '#6a4527');
  }
  if (w >= 48) {
    rect(c, x + 8, wy + 6, 8, 8, '#2a5db0'); rect(c, x + w - 16, wy + 6, 8, 8, '#2a5db0');
    rect(c, x + 11.5, wy + 6, 1, 8, WALL); rect(c, x + w - 12.5, wy + 6, 1, 8, WALL);
  } else rect(c, x + 5, wy + 5, 6, 6, '#2a5db0');
}
function chimney(c, x, y, g, active, id) {
  rect(c, x, y, 6, 9, '#8a5a40'); rect(c, x - 1, y - 1, 8, 2, '#5a3a2a');
  if (active) for (let i = 0; i < 3; i++) {
    const ph = ((g.t * 0.5 + i / 3 + id * 0.13) % 1);
    c.globalAlpha = (1 - ph) * 0.6; circ(c, x + 3 + Math.sin(ph * 6 + i) * 3, y - 4 - ph * 22, 2.5 + ph * 4, '#e8e8e8');
  }
  c.globalAlpha = 1;
}
function sack(c, x, y, col) { ell(c, x, y, 4.5, 5, col || '#cdb98a'); rect(c, x - 2, y - 6, 4, 2, '#8a7650'); }
function crate(c, x, y, s) { rect(c, x, y, s, s, '#a07a48'); c.strokeStyle = '#6a4a28'; c.lineWidth = 1; c.strokeRect(x + .5, y + .5, s - 1, s - 1); line(c, x, y, x + s, y + s, '#6a4a28', 1); }
function flag(c, x, y, h, g, id) {
  rect(c, x, y - h, 2, h, '#4a3a2a');
  const w = Math.sin(g.t * 3 + id) * 1.5;
  rect(c, x + 2, y - h, 14, 5, PLAYER_COLOR2);
  rect(c, x + 2, y - h + 5, 14 + w, 5, PLAYER_COLOR);
}
function fence(c, x, y, w, h) {
  c.strokeStyle = LOG; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
  c.lineWidth = 1; c.strokeStyle = LOG_D;
  for (let i = 4; i < w; i += 6) { line(c, x + i, y, x + i, y + 4, LOG_D, 2); line(c, x + i, y + h - 4, x + i, y + h, LOG_D, 2); }
}
function shadow(c, x, y, w, h) { c.globalAlpha = 0.22; ell(c, x + w / 2 + 3, y + h - 2, w / 2, h * 0.14, '#000'); c.globalAlpha = 1; }

// ---------------- будівлі ----------------
export function drawBuilding(c, b, ts, g) {
  const x = b.x * ts, y = b.y * ts, w = b.w * ts, h = b.h * ts;
  const active = b.workers && b.workers.length > 0;
  c.save();
  switch (b.type) {
    case 'wall': drawWall(c, b, ts, g, false); break;
    case 'palisade': drawWall(c, b, ts, g, true); break;
    case 'gate': drawGate(c, b, ts, g); break;
    case 'wheatfarm': {
      rect(c, x + 1, y + 1, w - 2, h - 2, '#6b4f2f');
      for (let i = 0; i < b.w * 3; i++) {
        const xx = x + 4 + i * (w - 8) / (b.w * 3);
        rect(c, xx, y + 4, 4, h - 8, i % 2 ? '#d9b640' : '#c8a032');
        for (let k = 0; k < h - 10; k += 5) rect(c, xx + 1, y + 6 + k, 2, 2, '#f1d36a');
      }
      c.strokeStyle = '#4a3720'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
      break;
    }
    case 'potatofarm': {
      rect(c, x + 1, y + 1, w - 2, h - 2, '#5a4430');
      for (let r = 0; r < b.h * 3; r++) {
        const yy = y + 5 + r * (h - 8) / (b.h * 3);
        rect(c, x + 3, yy + 2, w - 6, 2, '#463421');
        for (let k = 0; k < b.w * 3; k++) circ(c, x + 6 + k * (w - 10) / (b.w * 3), yy, 3, r % 2 ? '#5f9a3a' : '#4f8a30');
      }
      c.strokeStyle = '#3a2a18'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
      break;
    }
    case 'pigfarm': {
      rect(c, x + 1, y + 1, w - 2, h - 2, '#8a7048');
      fence(c, x, y, w, h);
      const pigs = [[0.28, 0.62], [0.62, 0.7], [0.5, 0.5]];
      pigs.forEach(([px, py], i) => {
        const bx = x + w * px + Math.sin(g.t * 0.7 + i * 2 + b.id) * 3, by = y + h * py;
        ell(c, bx, by, 6, 4, '#f0a8b4'); circ(c, bx + 6, by - 1, 3, '#f4b6c0'); circ(c, bx + 8.5, by, 1.2, '#d77f8e');
        rect(c, bx - 4, by + 2, 2, 3, '#d98fa0'); rect(c, bx + 2, by + 2, 2, 3, '#d98fa0');
      });
      house(c, x + 5, y + 4, 26, 22, { noDoor: true });
      break;
    }
    case 'mill': {
      shadow(c, x, y, w, h);
      poly(c, [x + 14, y + h - 3, x + w - 14, y + h - 3, x + w - 20, y + h * 0.32, x + 20, y + h * 0.32], WALL);
      poly(c, [x + 14, y + h - 3, x + 20, y + h * 0.32, x + 24, y + h * 0.32, x + 19, y + h - 3], WALL_SH);
      poly(c, [x + 18, y + h * 0.34, x + w - 18, y + h * 0.34, x + w / 2, y + h * 0.12], '#a0522d');
      rect(c, x + w / 2 - 4, y + h - 14, 8, 11, '#6a4527');
      const cx = x + w / 2, cy = y + h * 0.3, a0 = g.t * (active ? 1.2 : 0.3);
      for (let i = 0; i < 4; i++) {
        const a = a0 + i * Math.PI / 2, ex = cx + Math.cos(a) * 24, ey = cy + Math.sin(a) * 24;
        line(c, cx, cy, ex, ey, '#5a3a20', 2.5);
        const nx = -Math.sin(a), ny = Math.cos(a);
        poly(c, [cx + Math.cos(a) * 7 + nx * 1, cy + Math.sin(a) * 7 + ny * 1, ex + nx * 1, ey + ny * 1, ex + nx * 6, ey + ny * 6, cx + Math.cos(a) * 7 + nx * 6, cy + Math.sin(a) * 7 + ny * 6], 'rgba(240,235,215,0.9)');
      }
      circ(c, cx, cy, 3, '#3a2a18');
      break;
    }
    case 'bakery': {
      house(c, x + 1, y + 6, w - 2, h - 6, { roof: '#b5532f', roofD: '#8a3a20' });
      chimney(c, x + w - 16, y + 2, g, active, b.id);
      emoji(c, '🥖', x + w * 0.5, y + h * 0.8, 13);
      break;
    }
    case 'distillery': {
      house(c, x + 1, y + 6, w - 2, h - 6, { roof: '#a07040', roofD: '#6a4828' });
      circ(c, x + w - 13, y + h - 12, 8, '#c87533'); circ(c, x + w - 15, y + h - 14, 3, '#e9a35c');
      line(c, x + w - 13, y + h - 20, x + w - 13, y + h - 26, '#c87533', 3);
      if (active) { c.globalAlpha = .5; circ(c, x + w - 13 + Math.sin(g.t * 3) * 2, y + h - 30 - (g.t * 8 % 8), 3, '#fff'); c.globalAlpha = 1; }
      break;
    }
    case 'tavern': {
      house(c, x + 1, y + 6, w - 2, h - 6, { roof: '#8a4a30', roofD: '#5a2a18' });
      rect(c, x + w - 8, y + h * 0.5, 2, 12, LOG_D); rect(c, x + w - 14, y + h * 0.5 + 8, 14, 9, '#e0b050');
      emoji(c, '🍺', x + w - 7, y + h * 0.5 + 13, 9);
      break;
    }
    case 'hata': {
      house(c, x + 1, y + 2, w - 2, h - 2);
      circ(c, x + 7, y + h - 4, 2, '#e24c8e'); circ(c, x + 11, y + h - 3, 2, '#f0c030'); // мальви
      if (active || b.data?.housed) chimney(c, x + w - 14, y + 1, g, false, b.id);
      break;
    }
    case 'store': {
      shadow(c, x, y, w, h);
      rect(c, x + 2, y + 10, w - 4, h - 12, '#9a7448'); rect(c, x + 2, y + 10, w - 4, 4, '#7a5430');
      poly(c, [x, y + 14, x + w / 2, y + 1, x + w, y + 14], '#7a5230');
      sack(c, x + 12, y + h - 10); sack(c, x + 24, y + h - 8, '#b9a578'); crate(c, x + w - 20, y + h - 16, 12);
      break;
    }
    case 'granary': {
      shadow(c, x, y, w, h);
      rect(c, x + 5, y + 14, w - 10, h - 17, '#c7a465'); rect(c, x + 5, y + 14, w - 10, 3, '#9a7a40');
      poly(c, [x + 2, y + 16, x + w / 2, y + 2, x + w - 2, y + 16], STRAW);
      rect(c, x + w / 2 - 5, y + h - 16, 10, 13, '#6a4527');
      sack(c, x + 10, y + h - 8); sack(c, x + w - 10, y + h - 8, '#d6c590');
      break;
    }
    case 'woodcutter': {
      rect(c, x + 3, y + 10, w - 6, h - 12, '#8a6038'); poly(c, [x + 1, y + 12, x + w / 2, y + 2, x + w - 1, y + 12], STRAW);
      rect(c, x + 22, y + 22, 7, 5, '#a07a48'); rect(c, x + 5, y + 24, 8, 4, '#6a4a28');
      break;
    }
    case 'quarry': {
      rect(c, x + 1, y + 1, w - 2, h - 2, '#6e6a60'); circ(c, x + 16, y + 20, 8, '#8a8578'); circ(c, x + 40, y + 36, 9, '#a7a294');
      rect(c, x + 36, y + 8, 14, 10, '#9a7a48'); line(c, x + 12, y + 44, x + 22, y + 36, '#5a3a20', 2); line(c, x + 20, y + 34, x + 26, y + 38, '#aaa', 2);
      break;
    }
    case 'market': {
      shadow(c, x, y, w, h);
      rect(c, x + 3, y + 3, w - 6, h - 6, '#b79c68');
      for (let i = 0; i < 6; i++) rect(c, x + 4 + i * 14, y + 12, 14, 18, i % 2 ? '#d9362d' : '#f3ecd8');
      rect(c, x + 4, y + 30, w - 8, 3, '#6a4527');
      emoji(c, '🧺', x + 20, y + h - 20, 14); emoji(c, '🥬', x + 48, y + h - 18, 13); emoji(c, '⚖️', x + w - 22, y + h - 20, 14);
      break;
    }
    case 'armory': case 'forkmaker': case 'bowyer': case 'sabresmith': {
      const roofs = { armory: ['#6a6a72', '#4a4a52'], forkmaker: ['#7a5230', '#5a3a20'], bowyer: ['#5f7a3a', '#3f5a28'], sabresmith: ['#7a3a2a', '#5a2418'] };
      const [r1, r2] = roofs[b.type];
      house(c, x + 1, y + 6, w - 2, h - 6, { roof: r1, roofD: r2, wall: b.type === 'armory' ? '#cfcabb' : WALL });
      const ic = { armory: '🛡️', forkmaker: '🔱', bowyer: '🏹', sabresmith: '🗡️' }[b.type];
      emoji(c, ic, x + w / 2, y + h * 0.78, 15);
      if (b.type !== 'armory') chimney(c, x + w - 14, y + 3, g, active, b.id);
      if (b.type === 'sabresmith' && active) { c.globalAlpha = 0.5 + Math.sin(g.t * 9) * 0.3; circ(c, x + 10, y + h - 10, 4, '#ff8a2a'); c.globalAlpha = 1; }
      break;
    }
    case 'barracks': {
      shadow(c, x, y, w, h);
      rect(c, x + 2, y + 2, w - 4, h - 4, '#7a6a44');
      // частокіл
      c.fillStyle = LOG; for (let i = 0; i < b.w * 6; i++) { const xx = x + 2 + i * (w - 4) / (b.w * 6); rect(c, xx, y + 2, 4, 7, i % 2 ? LOG : LOG_D); rect(c, xx, y + h - 9, 4, 7, i % 2 ? LOG_D : LOG); }
      for (let i = 0; i < b.h * 6; i++) { const yy = y + 2 + i * (h - 4) / (b.h * 6); rect(c, x + 2, yy, 7, 4, LOG); rect(c, x + w - 9, yy, 7, 4, LOG_D); }
      // шатро/курінь
      poly(c, [x + 24, y + h - 20, x + w / 2, y + 22, x + w - 24, y + h - 20], '#b23a2a');
      poly(c, [x + w / 2, y + 22, x + w - 24, y + h - 20, x + w / 2 + 6, y + h - 20], '#8a2a1e');
      rect(c, x + w / 2 - 4, y + h - 32, 8, 12, '#2a1a10');
      flag(c, x + w - 14, y + 26, 22, g, b.id);
      emoji(c, '⚔️', x + 22, y + h - 14, 11);
      break;
    }
    case 'tower': {
      shadow(c, x, y, w, h);
      rect(c, x + 6, y + 12, w - 12, h - 14, STONE); rect(c, x + 6, y + 12, 6, h - 14, STONE_L); rect(c, x + w - 14, y + 12, 8, h - 14, STONE_D);
      rect(c, x + 3, y + 5, w - 6, 10, STONE_L);
      for (let i = 0; i < 5; i++) rect(c, x + 3 + i * (w - 9) / 4, y + 1, 5, 6, i % 2 ? STONE : STONE_L);
      rect(c, x + w / 2 - 3, y + h - 18, 6, 10, '#2a2218'); rect(c, x + w / 2 - 1, y + 20, 2, 8, '#1a1612');
      // лучник
      circ(c, x + w / 2, y + 9, 3.5, '#e8c9a0'); rect(c, x + w / 2 - 3, y + 10, 6, 4, PLAYER_COLOR2);
      c.strokeStyle = '#7a5230'; c.lineWidth = 1.5; c.beginPath(); c.arc(x + w / 2 + 6, y + 9, 5, -1.2, 1.2); c.stroke();
      break;
    }
    case 'campfire': {
      const cx = x + ts / 2, cy = y + ts / 2 + 3;
      ell(c, cx, cy + 4, 9, 4, 'rgba(0,0,0,0.25)');
      line(c, cx - 8, cy + 3, cx + 8, cy - 1, LOG_D, 3); line(c, cx - 8, cy - 1, cx + 8, cy + 3, LOG, 3);
      const f = 1 + Math.sin(g.t * 12 + b.id) * 0.15;
      poly(c, [cx - 6, cy, cx, cy - 15 * f, cx + 6, cy], '#ff8a1e'); poly(c, [cx - 3, cy, cx + 0.5, cy - 9 * f, cx + 3.5, cy], '#ffd23a');
      break;
    }
    case 'keep': {
      shadow(c, x, y, w, h);
      // кам'яна основа
      rect(c, x + 4, y + h * 0.5, w - 8, h * 0.5 - 4, '#d9d0b4'); rect(c, x + 4, y + h - 10, w - 8, 6, STONE);
      // бічні башточки
      for (const tx of [x + 3, x + w - 21]) { rect(c, tx, y + h * 0.36, 18, h * 0.55, STONE); rect(c, tx, y + h * 0.36, 18, 5, STONE_L); poly(c, [tx - 2, y + h * 0.36, tx + 9, y + h * 0.16, tx + 20, y + h * 0.36], '#7a2a1e'); }
      // головний дах
      poly(c, [x + 18, y + h * 0.5, x + w * 0.3, y + 6, x + w * 0.7, y + 6, x + w - 18, y + h * 0.5], STRAW);
      rect(c, x + 18, y + h * 0.5 - 3, w - 36, 5, STRAW_D);
      c.strokeStyle = STRAW_D; c.lineWidth = 1;
      for (let i = 1; i < 6; i++) { const yy = y + 6 + (h * 0.44) * i / 6; c.beginPath(); c.moveTo(x + w * 0.3 - i * 2.5, yy); c.lineTo(x + w * 0.7 + i * 2.5, yy); c.stroke(); }
      // вікна, двері
      rect(c, x + w / 2 - 8, y + h - 34, 16, 28, '#5a3a20'); poly(c, [x + w / 2 - 8, y + h - 34, x + w / 2, y + h - 42, x + w / 2 + 8, y + h - 34], '#5a3a20');
      rect(c, x + 28, y + h * 0.62, 10, 10, '#2a5db0'); rect(c, x + w - 38, y + h * 0.62, 10, 10, '#2a5db0');
      flag(c, x + w / 2 - 1, y + 8, 22, g, b.id);
      break;
    }
    default:
      rect(c, x + 2, y + 2, w - 4, h - 4, '#a0784a');
  }
  c.restore();
  if (g.ui && g.ui.selB === b.id) { c.strokeStyle = '#ffe14d'; c.lineWidth = 2; c.setLineDash([6, 4]); c.strokeRect(x - 1, y - 1, w + 2, h + 2); c.setLineDash([]); }
  // ворожі будівлі — червоний відтінок
  if (b.owner !== 'player') { c.globalAlpha = 0.25; rect(c, x, y, w, h, '#a02020'); c.globalAlpha = 1; }
  // пошкодження
  if (b.hp < b.maxHp) {
    const f = b.hp / b.maxHp;
    if (f < 0.6 && b.type !== 'wheatfarm' && b.type !== 'potatofarm') {
      c.strokeStyle = 'rgba(30,20,10,0.7)'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x + w * 0.3, y + h * 0.4); c.lineTo(x + w * 0.38, y + h * 0.55); c.lineTo(x + w * 0.3, y + h * 0.7);
      c.moveTo(x + w * 0.7, y + h * 0.5); c.lineTo(x + w * 0.62, y + h * 0.65); c.stroke();
    }
    if (f < 0.35) for (let i = 0; i < 3; i++) {
      const ph = (g.t * 0.6 + i / 3) % 1; c.globalAlpha = (1 - ph) * 0.55;
      circ(c, x + w * (0.3 + i * 0.2) + Math.sin(ph * 5) * 3, y + h * 0.35 - ph * 22, 3 + ph * 4, '#555');
    }
    c.globalAlpha = 1;
    if (b.w > 1 || b.type !== 'wall') hpBar(c, x + 2, y - 3, w - 4, f);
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
    const y = ub;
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
  if (walk) ub = f & 1 ? -1 : 0; else if (k === 'idle') ub = f ? -1 : 0; else if (k === 'work') ub = f >= 2 ? 1 : 0;
  const half = walk ? [-1, 0, 1, 0][f] : 0;
  const slv = S.bare ? SKIN : S.sh, slvD = S.bare ? SKIN_D : S.shD;
  backItems(S, o, tx, bw, ub);
  // задня рука
  const hy0 = -14 + ub;
  let ranged = RANGED[S.w] ? S.w : null;
  const aimSt = ranged && (k === 'aim' ? p : 0);
  const shBack = [tx + 1, -8 + ub];
  const hx0 = tx + bw + 1;
  const bowHand = [hx0 + 2, -8 + ub];
  if (!(ranged === 'bow' && aimSt) && !(S.brief)) { R(tx - 1 + half, -9 + ub, 2, 4, slvD); R(tx - 1 + half, -5 + ub, 2, 1, SKIN); }
  if (S.brief) { R(tx - 1, -9 + ub, 2, 4, slvD); R(tx - 1, -5 + ub, 2, 1, SKIN); R(tx - 4, -4, 6, 4, '#5a3a1e'); R(tx - 4, -4, 6, 1, '#7a5230'); L(tx - 3, -5, tx, -5, '#9a9a9a'); R(tx - 1, -3, 1, 1, '#d4b04c'); }
  // ноги
  const lw = S.wide ? 3 : 2;
  const ax = tx + 1 - (S.wide ? 1 : 0), bx = tx + bw - 3 - (S.wide ? 0 : 0);
  let dA = 0, dB = 0, liftA = 0, liftB = 0;
  if (walk) { dA = [-1, 0, 1, 0][f]; dB = -dA; liftA = f === 1 ? 1 : 0; liftB = f === 3 ? 1 : 0; }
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
  if (moving) { o.k = 'walk'; o.f = Math.floor(g.t * 9 + u.id * 1.7) & 3; return o; }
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
export function drawTree(c, px, py, ts, r, wood) {
  const s = Math.max(0.5, Math.min(1.08, 0.45 + (wood || 40) / 70));
  const cx = px + ts / 2 + (r - 0.5) * 6, cy = py + ts / 2 + (r * 7 % 1 - 0.5) * 4;
  const kind = (r * 3) | 0;
  c.globalAlpha = 0.22; ell(c, cx + 2, cy + 11, 11 * s, 4, '#000'); c.globalAlpha = 1;
  rect(c, cx - 2, cy + 2, 4, 10 * s + 2, '#5a3a20');
  const g1 = ['#2f5a23', '#3a6a2a', '#2c5a3a'][kind], g2 = ['#3d7030', '#4a8035', '#37704a'][kind];
  if (kind === 2) { // ялина
    poly(c, [cx - 11 * s, cy + 6, cx, cy - 14 * s, cx + 11 * s, cy + 6], g1);
    poly(c, [cx - 8 * s, cy - 1, cx, cy - 17 * s, cx + 8 * s, cy - 1], g2);
  } else {
    circ(c, cx - 4 * s, cy + 1, 8 * s, g1); circ(c, cx + 5 * s, cy + 1, 7.5 * s, g1);
    circ(c, cx, cy - 6 * s, 9 * s, g2); circ(c, cx - 3 * s, cy - 8 * s, 4 * s, 'rgba(255,255,160,0.12)');
  }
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
const RUIN_UP = { panelka: 10, panelka_v: 6, zhk: 74, kiosk: 10, car: 4, pole: 56, billboard: 18, monument: 22 };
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

const RUIN_DRAW = { panelka: panelkaH, panelka_v: panelkaV, zhk, kiosk, car, pole, billboard, monument };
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
