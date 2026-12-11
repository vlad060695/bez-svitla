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

// ---------------- юніти ----------------
const OWNER_STYLE = {
  // body, head-gear
  vylonosets: ['#2a5db0', '#f2c230'], luchnyk: ['#2f7a4a', '#f2c230'], kozak: ['#1f4a9a', '#d83030'],
  peasant: ['#e6dcc0', '#c9a24a'],
  orda_grunt: ['#8a6a44', '#5a3a1e'], orda_brute: ['#6a4a2a', '#3a2412'],
  eu_knight: ['#b8c0c8', '#2b4fa8'], eu_clerk: ['#2b4fa8', '#e8e8e8'],
  raider: ['#a83b2b', '#2a1a10'], raider_archer: ['#c4512e', '#2a1a10'],
};
export function drawUnit(c, u, ts, g) {
  if (u.hidden) return;
  const def = UNITS[u.type] || {};
  const moving = u.moving && u.path && u.path.length > 0 || (u.path && u.path.length > 0);
  const bob = moving ? -Math.abs(Math.sin(g.t * 11 + u.id)) * 1.6 : 0;
  const big = u.type === 'orda_brute' ? 1.3 : u.type === 'eu_knight' ? 1.15 : u.type === 'kozak' ? 1.08 : 1;
  const px = u.x * ts, py = u.y * ts + 5, d = u.dir || 1;
  const [body, trim] = OWNER_STYLE[u.type] || (u.owner === 'player' ? ['#2a5db0', '#f2c230'] : ['#a33', '#222']);
  c.save();
  c.translate(px, py + bob); c.scale(big, big);
  ell(c, 0, 5 - bob / big, 6, 2.5, 'rgba(0,0,0,0.28)');
  // ноги
  const sw = moving ? Math.sin(g.t * 11 + u.id) * 2 : 0;
  rect(c, -3 + sw, 2, 2.5, 4, '#3a2a1c'); rect(c, 0.5 - sw, 2, 2.5, 4, '#3a2a1c');
  // тулуб
  rect(c, -4, -5, 8, 8, body);
  rect(c, -4, 0, 8, 1.5, trim); // пояс
  // голова
  circ(c, 0, -8, 3.6, '#ecc9a0');
  drawHeadgear(c, u.type, trim, d);
  // зброя
  drawWeapon(c, u, d, moving, g);
  // ноша
  if (u.carry && u.carry.n > 0) {
    if (u.carry.res === 'wood') { rect(c, -6, -7, 12, 3, '#7a5230'); rect(c, -6, -7, 2.5, 3, '#c9a070'); }
    else if (u.carry.res === 'stone') { circ(c, -d * 3, -6, 3.5, '#9a968a'); }
    else { ell(c, -d * 3, -6, 4, 4.5, '#cdb98a'); rect(c, -d * 3 - 1.5, -11, 3, 2, '#8a7650'); }
  }
  c.restore();
  // смуга здоров'я
  if (u.hp < u.maxHp) hpBar(c, px - 7, py - 20 * big + bob, 14, u.hp / u.maxHp);
}
function drawHeadgear(c, t, trim, d) {
  switch (t) {
    case 'peasant': poly(c, [-5, -8.5, 5, -8.5, 0, -13], '#d9b650'); rect(c, -5, -9, 10, 1.5, '#b8943a'); break;
    case 'vylonosets': rect(c, -3.5, -12, 7, 3.5, '#6a6a72'); rect(c, -0.7, -13.5, 1.4, 2, '#f2c230'); break;
    case 'luchnyk': poly(c, [-4, -9, 4, -9, 0, -14], '#2f7a4a'); rect(c, 1, -13, 1.5, 3, '#f2c230'); break;
    case 'kozak': rect(c, -3.6, -12.5, 7.2, 4, '#1a1a1a'); rect(c, -1, -15, 2, 3, '#d83030'); circ(c, -d * 4, -8, 1.5, '#f2c230'); break; // оселедець
    case 'orda_grunt': rect(c, -4, -12, 8, 3.5, '#5a3a1e'); poly(c, [-4, -12, -6, -15, -3, -12], '#e8e0c8'); poly(c, [4, -12, 6, -15, 3, -12], '#e8e0c8'); break;
    case 'orda_brute': rect(c, -4, -12.5, 8, 4, '#3a2412'); circ(c, 0, -11, 1.2, '#e8e0c8'); break;
    case 'eu_knight': rect(c, -4, -12, 8, 6, '#cfd6dd'); rect(c, -3, -9.5, 6, 1, '#2a3a4a'); rect(c, -0.7, -16, 1.4, 4.5, '#2b4fa8'); break;
    case 'eu_clerk': rect(c, -3.5, -12, 7, 2.5, '#444'); rect(c, -1, -9, 2, 3.5, '#e8e8e8'); break;
    case 'raider': rect(c, -4, -11, 8, 2, '#a83b2b'); rect(c, -4, -9, 8, 1.4, '#7a2a1e'); break;
    case 'raider_archer': rect(c, -4, -11.5, 8, 2.5, '#c4512e'); poly(c, [-4, -9, -7 * d, -7, -4, -7.5], '#c4512e'); break;
    default: rect(c, -3.5, -12, 7, 3, trim);
  }
}
function drawWeapon(c, u, d, moving, g) {
  const t = u.type, swing = (u.cd > 0 && u.state === 'attack') ? Math.sin(g.t * 20) * 3 : 0;
  c.lineCap = 'round';
  switch (t) {
    case 'peasant': if (!u.carry) { line(c, 5 * d, 1, 6 * d, -9, '#7a5230', 1.4); line(c, 4 * d, -9, 8 * d, -9, '#9a9a9a', 1); } break;
    case 'vylonosets': line(c, 5 * d, 3, 6 * d + swing * d, -13, '#7a5230', 1.5); line(c, 3.5 * d + swing * d, -13, 8.5 * d + swing * d, -13, '#b8b8b8', 1.2); line(c, 3.5 * d + swing * d, -13, 3.5 * d + swing * d, -16, '#b8b8b8', 1.2); line(c, 8.5 * d + swing * d, -13, 8.5 * d + swing * d, -16, '#b8b8b8', 1.2); break;
    case 'luchnyk': c.strokeStyle = '#7a5230'; c.lineWidth = 1.5; c.beginPath(); c.arc(5 * d, -3, 6, d > 0 ? -1.3 : Math.PI - 1.3 + 0.0, d > 0 ? 1.3 : Math.PI + 1.3, d < 0 ? false : false); c.stroke(); line(c, 5 * d + 0, -9, 5 * d, 3, '#ddd', 0.7); break;
    case 'kozak': line(c, 4 * d, -2, 10 * d + swing * d, -9 + swing, '#e8eef2', 1.6); line(c, 4 * d, -2, 5.5 * d, -3.5, '#d4b04c', 2); break;
    case 'orda_grunt': line(c, 5 * d, 0, 8 * d + swing * d, -9, '#6a4a2a', 2); circ(c, 8 * d + swing * d, -10, 2.2, '#8a8a8a'); break;
    case 'orda_brute': line(c, 5 * d, 1, 9 * d + swing * d, -9, '#5a3a1e', 3); circ(c, 9.5 * d + swing * d, -10, 3.2, '#4a3a2a'); break;
    case 'eu_knight': line(c, 4 * d, -2, 11 * d + swing * d, -8, '#dfe6ee', 2); rect(c, -7 * d - 2, -5, 5, 8, '#2b4fa8'); circ(c, -7 * d + 0.5, -1, 1.3, '#f2c230'); break;
    case 'eu_clerk': rect(c, 3 * d - 1, -4, 8 * d > 0 ? 8 : -8, 2, '#5a3a20'); line(c, 6 * d, -7, 6 * d, -1, '#aaa', 1); break;
    case 'raider': line(c, 4 * d, -2, 9 * d + swing * d, -8, '#cfcfcf', 1.6); break;
    case 'raider_archer': line(c, 4 * d, -4, 8 * d, -8, '#6a4a2a', 1); circ(c, 8 * d, -8.5, 1.8, '#999'); break;
  }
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
    case 'death': {
      const x = f.x * ts, y = f.y * ts - 2;
      c.globalAlpha = (1 - p) * 0.8;
      for (let i = 0; i < 5; i++) { const a = i * 1.3; circ(c, x + Math.cos(a) * (3 + p * 9), y + Math.sin(a) * (2 + p * 5) - p * 8, 3 + p * 4, i % 2 ? '#ccc' : '#999'); }
      c.globalAlpha = 1;
      break;
    }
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
