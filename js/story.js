// Кіно-слайдшоу сюжету: процедурні піксель-арт ілюстрації на <canvas>, друкарський текст, пропуск.
// Експорт: play(slides, onDone), isPlaying(), backdrop(canvas) -> stop(), SCENES, drawScene(ctx, key, t).
// Слайд: {scene, title, text, speaker?, portrait?}. Усі персонажі вигадані, без реальних облич.

let W = 192, H = 108, c = null;

// ---------- піксельні примітиви ----------
const R = (x, y, w, h, col) => {
  if (col) c.fillStyle = col;
  c.fillRect(Math.floor(x), Math.floor(y), Math.max(0, Math.ceil(w)), Math.max(0, Math.ceil(h)));
};
const rng = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const PI2 = Math.PI * 2;

function bands(cols, y0 = 0, y1 = H) {
  const h = (y1 - y0) / cols.length;
  cols.forEach((col, i) => R(0, y0 + i * h, W, h + 1, col));
}
function disc(cx, cy, r, col) {
  c.fillStyle = col;
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.5));
    c.fillRect(Math.floor(cx - dx), Math.floor(cy + dy), dx * 2 + 1, 1);
  }
}
function cloud(x, y, col, s = 1) {
  R(x, y, 18 * s, 3 * s, col); R(x + 3 * s, y - 2 * s, 10 * s, 3 * s, col); R(x + 10 * s, y - 3 * s, 6 * s, 3 * s, col);
}
function clouds(t, y, col, speed, n, s = 1) {
  for (let i = 0; i < n; i++) cloud(((i * 83 + t * speed) % (W + 50)) - 25, y + (i * 13) % 17, col, s);
}
function stars(t, n, ymax, col = '#fff4c0') {
  const r = rng(7);
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * ymax;
    if (Math.sin(t * 2 + i * 1.7) > -0.3) R(x, y, 1, 1, col);
  }
}
function ash(t, n, col = '#8a8378') {
  for (let i = 0; i < n; i++) {
    const x = (i * 47.3 + t * (3 + i % 5) + Math.sin(t * 0.7 + i) * 4 + W * 4) % W;
    const y = (i * 29 + t * (9 + i % 7)) % H;
    R(x, y, 1, 1, col);
  }
}
function motes(t, n, col) { // золотий пил, що здіймається вгору
  for (let i = 0; i < n; i++) {
    const x = (i * 53.7 + Math.sin(t + i) * 5 + W * 4) % W;
    const y = H - ((i * 31 + t * (6 + i % 5)) % H);
    R(x, y, 1, 1, col);
  }
}
function panel(x, base, w, h, col, lit, dark, sky, t = 0) {
  R(x, base - h, w, h, col);
  for (let wy = base - h + 3; wy < base - 3; wy += 5) {
    for (let wx = x + 2; wx < x + w - 2; wx += 4) {
      const k = (Math.floor(wx) * 7 + Math.floor(wy) * 13) % 7;
      R(wx, wy, 2, 3, k === 0 && lit ? (((t * 3 + wx) % 5) < 4 ? lit : dark) : dark);
    }
  }
  if (sky) for (let i = 0; i < w; i += 3) { const cut = (Math.floor(x + i) * 5) % 7; if (cut > 3) R(x + i, base - h, 3, cut - 2, sky); }
}
function skyline(seed, base, hmin, hmax, wmin, wmax, col, lit, dark, sky, t, gap = 1) {
  const r = rng(seed);
  for (let x = -6; x < W;) {
    const w = Math.floor(wmin + r() * (wmax - wmin)), h = Math.floor(hmin + r() * (hmax - hmin));
    panel(x, base, w, h, col, lit, dark, sky, t);
    x += w + gap + Math.floor(r() * 3);
  }
}
function person(x, y, col, head = '#e0b088', arm = 0) {
  R(x, y - 2, 1, 2, '#1c1612'); R(x + 2, y - 2, 1, 2, '#1c1612');
  R(x, y - 5, 3, 3, col); R(x, y - 8, 3, 3, head);
  if (arm) R(x - 1, y - 9, 1, 4, col);
}
function rocket(x, base, h, body = '#e8e4da', shade = '#a9a59a', band = '#c0392b') {
  R(x - 2, base - h, 5, h, body); R(x + 1, base - h, 2, h, shade);
  R(x - 1, base - h - 4, 3, 4, body); R(x, base - h - 8, 1, 4, shade);
  R(x - 2, base - h * 0.6, 5, 2, band); R(x - 2, base - h * 0.3, 5, 2, band);
  const bh = Math.floor(h * 0.45);
  R(x - 5, base - bh, 3, bh, body); R(x + 3, base - bh, 3, bh, shade);
  R(x - 5, base - bh - 2, 3, 2, shade); R(x + 3, base - bh - 2, 3, 2, body);
  R(x - 7, base - 3, 2, 3, shade); R(x + 6, base - 3, 2, 3, shade);
  R(x - 3, base - 2, 7, 2, '#555');
}
function flag(x, y, h, t, w = 14, c1 = '#2a5db0', c2 = '#f2c230') {
  R(x, y, 1, h, '#3a2a1a');
  for (let i = 0; i < w; i++) {
    const wv = Math.round(Math.sin(t * 4 - i * 0.5) * 1.5);
    R(x + 1 + i, y + wv, 1, 3, c1); R(x + 1 + i, y + 3 + wv, 1, 3, c2);
  }
}
function smoke(x, base, t, cols, n = 7, rise = 40) {
  for (let i = 0; i < n; i++) {
    const k = (t * 0.25 + i / n) % 1, s = 2 + k * 6;
    R(x + Math.sin(k * 6 + i) * 4 + k * 10, base - k * rise, s, s, cols[Math.min(cols.length - 1, Math.floor(k * cols.length))]);
  }
}
function fire(x, y, t) {
  const f = Math.floor(t * 8 + x) % 3;
  R(x, y, 3, 2, '#d8321e'); R(x + (f === 0 ? 0 : 1), y - 2, 2, 2, '#f2a52a'); R(x + 1, y - (f === 2 ? 4 : 3), 1, 2, '#ffe070');
}
function sunflower(x, base, h, sway) {
  R(x, base - h, 1, h, '#3f7a2a'); R(x + 1, base - h * 0.5, 2, 1, '#3f7a2a');
  R(x - 2 + sway, base - h - 2, 5, 5, '#f2c230'); R(x - 1 + sway, base - h - 1, 3, 3, '#5a3a1a');
}
function bag(x, y) { R(x, y, 6, 5, '#c7a86a'); R(x + 1, y - 1, 4, 1, '#a88848'); R(x + 2, y + 1, 2, 3, '#f2c230'); }
function ground(y, cols) { bands(cols, y, H); }
function vline(x0, y0, x1, y1, col) { // піксельна лінія
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) R(x0 + (x1 - x0) * i / (n || 1), y0 + (y1 - y0) * i / (n || 1), 1, 1, col);
}
function tri(x1, y1, x2, y2, x3, y3, col, a = 1) {
  c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); c.fill(); c.globalAlpha = 1;
}
function tint(col, a) { c.globalAlpha = a; R(0, 0, W, H, col); c.globalAlpha = 1; }

// ---------- сцени ----------
const SC = {};

SC.peace = t => {
  bands(['#6fb7e8', '#7cc1ee', '#8ccaf0', '#a3d5f2', '#bfe2f4'], 0, 72);
  disc(150, 22, 9, '#fff3b0'); disc(150, 22, 6, '#ffe27a');
  clouds(t, 14, '#ffffff', 3, 4); clouds(t, 34, '#e4f1f9', 1.5, 3);
  R(0, 62, W, 12, '#7aa86a');
  ground(72, ['#6aa84f', '#5f9a46', '#548c3d']);
  const cols = ['#b9b2a2', '#a8a090', '#c4bdac'];
  [[8, 28, 34], [40, 24, 26], [68, 30, 40], [102, 24, 30], [130, 28, 36], [162, 26, 28]].forEach(([x, w, h], i) => panel(x, 78, w, h, cols[i % 3], '#ffe58a', '#5b7a96', null, t));
  R(0, 86, W, 7, '#c9b78a'); R(0, 93, W, 1, '#a89868');
  for (let k = 0; k < 2; k++) { const jy = 93 - Math.abs(Math.sin(t * 5 + k * 1.6)) * 5; person(88 + k * 12, jy, k ? '#2a5db0' : '#d94a3a', '#f0c8a0', 1); }
  R(100 + Math.sin(t * 3) * 3, 86 - Math.abs(Math.sin(t * 5)) * 6, 3, 3, '#f2c230');
  for (let i = 0; i < 15; i++) sunflower(i * 13 + 4, 108, 14 + (i * 5) % 7, Math.round(Math.sin(t * 1.6 + i)));
};

SC.war = t => {
  bands(['#2a1a2e', '#4a1f2a', '#7a2a22', '#b0442a', '#d9742f'], 0, 74);
  disc(40, 58, 9, '#e07a30'); disc(40, 58, 6, '#f4b050');
  smoke(30, 76, t, ['#3a2a2a', '#2a1e1e', '#1e1616'], 9, 60); smoke(130, 76, t + 3, ['#3a2a2a', '#2a1e1e', '#1e1616'], 9, 64);
  skyline(11, 82, 24, 52, 14, 26, '#3a2e2a', '#ff9a30', '#1a1412', '#7a2a22', t);
  ground(82, ['#2a2420', '#221c18', '#1a1512']);
  for (let i = 0; i < 9; i++) fire(10 + i * 21, 82 + (i * 7) % 10, t + i);
  for (let i = 0; i < 3; i++) { // ракети в небі
    const k = ((t * 0.35 + i / 3) % 1), x = k * (W + 40) - 20, y = 6 + k * 40 + i * 6;
    for (let j = 0; j < 14; j++) R(x - j * 2, y - j * 0.8, 2, 1, j < 3 ? '#fff4c0' : j < 8 ? '#ffb040' : '#8a6a5a');
    R(x, y, 3, 2, '#e8e4da');
  }
  R(165, 56, 2, 26, '#555'); const on = Math.floor(t * 4) % 2; R(163, 52, 6, 4, on ? '#ff3a2a' : '#2a5db0');
  if (on) tint('#ff2200', 0.12);
};

SC.nuke = t => {
  const tt = t % 14, k = Math.min(1, tt / 6);
  bands(['#12081a', '#2a0f26', '#5a1a28', '#a8381e', '#e8782a', '#f4b448'], 0, 80);
  stars(t, 30, 30);
  const cx = 96, by = 80;
  if (k > 0) {
    R(cx - 3, by - 48 * k, 7, 48 * k, '#c8581e'); R(cx, by - 48 * k, 3, 48 * k, '#f08a2a');
    disc(cx, by, 15 * k + 2, '#e8782a'); disc(cx, by - 2, 10 * k + 1, '#ffd060');
    const cy = by - 52 * k;
    disc(cx, cy, 22 * k + 3, '#b83e1e'); disc(cx - 3, cy - 3, 18 * k + 2, '#e8782a'); disc(cx - 5, cy - 5, 11 * k + 1, '#ffd060');
    R(cx - 24 * k, cy + 12 * k, 48 * k, 3, '#7a2a1a');
    for (let i = 0; i < 6; i++) R(cx - 28 * k + i * 11 * k + Math.sin(t * 2 + i) * 1.5, cy - 10 * k + (i % 2) * 6 * k, 3, 3, '#ffe9a0');
  }
  const sw = tt * 26;
  for (let a = 0; a < PI2; a += 0.05) { const x = cx + Math.cos(a) * sw, y = by - Math.abs(Math.sin(a)) * sw * 0.18; if (x > 0 && x < W && tt < 7) R(x, y, 1, 1, '#ffe9c0'); }
  skyline(23, 84, 6, 20, 6, 14, '#0e0810', '#ffb040', '#1c1018', '#a8381e', t);
  R(0, 84, W, 24, '#0a060a');
  for (let i = 0; i < 40; i++) R((i * 37 + t * (3 + i % 4)) % W, 40 + (i * 13) % 60 + Math.sin(t + i) * 2, 1, 1, '#c8a080');
  if (tt < 1.3) tint('#ffffff', 1 - tt / 1.3);
};

SC.abroad = t => {
  bands(['#4fb8ea', '#68c6f0', '#86d4f4', '#a8e2f8'], 0, 52);
  disc(36, 18, 8, '#fff7b0'); clouds(t, 12, '#ffffff', 2, 3);
  bands(['#2a8ad0', '#2f98d8', '#38a6e0', '#4ab4e8'], 52, 74);
  for (let i = 0; i < 22; i++) R((i * 37 + t * 8) % W, 54 + (i * 7) % 19, 3, 1, '#c8f0ff');
  R(0, 72, W, 2, '#ffffff');
  ground(74, ['#f0d890', '#e8cc80', '#e0c070']);
  // пальма
  for (let i = 0; i < 24; i++) R(26 + Math.sin(i * 0.12) * 4, 90 - i, 3, 1, i % 4 ? '#7a5a2a' : '#5a3e1a');
  const px = 30 + Math.sin(23 * 0.12) * 4, sway = Math.sin(t * 2);
  for (let a = 0; a < 6; a++) { const ang = a * 1.05 - 0.4 + sway * 0.05; vline(px + 1, 66, px + 1 + Math.cos(ang) * 13, 66 + Math.sin(ang) * 6 + 4, '#2f8a3a'); vline(px + 1, 67, px + 1 + Math.cos(ang) * 11, 67 + Math.sin(ang) * 6 + 5, '#3fa84a'); }
  // парасоля й шезлонги (порожні)
  R(146, 66, 1, 26, '#8a6a3a');
  for (let i = 0; i < 10; i++) R(138 + i * 2, 64 + Math.abs(5 - i) * 0.6, 2, 3, i % 2 ? '#fff' : '#d8321e');
  for (let i = 0; i < 3; i++) { const x = 122 + i * 12; R(x, 86, 8, 2, '#2a5db0'); R(x + 6, 80, 2, 6, '#2a5db0'); R(x, 88, 1, 3, '#8a6a3a'); }
  // телефон на штативі й сам оратор
  R(80, 86, 1, 10, '#333'); R(84, 86, 1, 10, '#333'); R(79, 78, 7, 8, '#111'); R(80, 79, 5, 5, '#3a5a7a');
  if (Math.floor(t * 2) % 2) R(84, 77, 1, 1, '#ff2a2a');
  R(98, 96, 3, 2, '#1c1612'); R(103, 96, 3, 2, '#1c1612');
  R(98, 89, 8, 7, '#f2f0e8'); R(98, 90, 8, 1, '#d8321e'); R(98, 92, 8, 1, '#2a8ad0'); R(99, 82, 6, 6, '#e0b088'); R(99, 83, 6, 2, '#101010'); R(99, 82, 6, 1, '#4a3020');
  R(106, 88 + (Math.floor(t * 4) % 2), 2, 5, '#e0b088'); R(107, 85, 2, 3, '#222');
  // бульбашка «ПОТУЖНО!!!»
  const bw = 10 + (Math.floor(t * 3) % 3) * 4;
  R(92, 66, 26, 11, '#fff'); R(98, 77, 3, 2, '#fff');
  for (let i = 0; i < 3; i++) if (i * 4 < bw) { R(96 + i * 6, 68, 2, 5, '#d8321e'); R(96 + i * 6, 74, 2, 2, '#d8321e'); }
  // чайка, краб, сумна тиша
  const gx = (t * 12) % (W + 20) - 10; R(gx, 30 + Math.sin(t * 3) * 3, 2, 1, '#fff'); R(gx + 2, 31 + Math.sin(t * 3) * 3, 2, 1, '#fff'); R(gx + 4, 30 + Math.sin(t * 3) * 3, 2, 1, '#fff');
  const cx = 60 + Math.sin(t * 0.8) * 20; R(cx, 102, 5, 2, '#d84a2a'); R(cx - 1, 101, 1, 1, '#d84a2a'); R(cx + 5, 101, 1, 1, '#d84a2a');
  R(150 + Math.sin(t) * 0, 98, 3, 5, '#e8402a'); R(151, 96, 1, 2, '#2fa84a');
};

SC.corruption = t => {
  bands(['#0a0c1c', '#10142a', '#181c38', '#24264a'], 0, 70);
  stars(t, 40, 40); disc(160, 16, 6, '#e8e8f0');
  tri(0, 70, 70, 70, 0, 40, '#d8321e', 0.28); // зарево війни за горизонтом
  skyline(5, 72, 6, 16, 8, 14, '#0c0a14', '#c87a30', '#14101c', null, t);
  // будівля уряду
  R(96, 36, 92, 40, '#9a948a'); R(92, 32, 100, 5, '#b8b2a6'); R(130, 22, 24, 11, '#b8b2a6'); R(138, 14, 8, 8, '#8a847a');
  for (let i = 0; i < 7; i++) { R(100 + i * 12, 38, 5, 38, '#c8c2b6'); R(100 + i * 12, 38, 1, 38, '#e8e2d6'); }
  for (let i = 0; i < 6; i++) R(106 + i * 12, 44, 5, 8, ((i + Math.floor(t * 0.5)) % 3) ? '#ffd870' : '#6a5a3a');
  flag(142, 4, 12, t, 10);
  R(0, 76, W, 32, '#2a2a30'); R(0, 76, W, 1, '#4a4a52');
  for (let i = 0; i < 8; i++) R(i * 26 + (t * 4 % 26), 94, 12, 1, '#5a5a62');
  // джип
  R(14, 84, 54, 12, '#3a4a2a'); R(14, 84, 54, 2, '#4e6038'); R(46, 76, 20, 9, '#3a4a2a'); R(49, 78, 14, 6, '#7ab0c8'); R(10, 86, 5, 8, '#555');
  R(18, 94, 10, 10, '#111'); R(52, 94, 10, 10, '#111'); R(21, 97, 4, 4, '#888'); R(55, 97, 4, 4, '#888');
  R(66, 88, 3, 3, '#ffe27a'); tri(69, 88, 120, 80, 120, 104, '#ffe27a', 0.18);
  for (let i = 0; i < 4; i++) bag(17 + i * 8, 79 - (i % 2) * 3);
  // чиновники з мішками
  for (let i = 0; i < 3; i++) {
    const k = (Math.sin(t * 0.9 + i * 2.1) + 1) / 2, x = 76 + k * 34 - i * 4, y = 100 - i * 2;
    person(x, y, '#15151c', '#e0b088'); R(x + 1, y - 5, 1, 3, '#d8321e');
    if (k < 0.5) bag(x + 3, y - 9); else bag(x - 5, y - 6);
  }
  for (let i = 0; i < 10; i++) R((i * 31 + t * 18) % W, 30 + ((i * 17 + t * 14) % 60), 3, 2, i % 2 ? '#7fcf6a' : '#a8e890');
};

SC.coup = t => {
  bands(['#4a3a6a', '#8a4a7a', '#d8707a', '#f0a06a', '#f8cf80'], 0, 60);
  disc(96, 58, 14, '#fff0b0'); clouds(t, 18, '#f8b8a0', 4, 3);
  // будівля з балконом
  R(50, 28, 92, 40, '#8a7a6a'); R(46, 24, 100, 5, '#6a5a4a'); R(86, 10, 20, 14, '#8a7a6a'); R(92, 4, 8, 6, '#6a5a4a');
  for (let i = 0; i < 6; i++) R(56 + i * 14, 34, 6, 10, ((i + Math.floor(t)) % 4) ? '#ffd870' : '#3a2a1a');
  R(80, 50, 32, 3, '#5a4a3a'); R(78, 53, 36, 15, '#6a5a4a');
  flag(60, 8, 18, t, 14); flag(132, 8, 18, t + 1, 14);
  ground(68, ['#5a4a3a', '#4a3c30', '#3e3228', '#32281f']);
  const r = rng(99);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 20; i++) {
      const x = i * 10 + r() * 6 - 2 + row * 3, y = 80 + row * 11, up = r() < 0.5 && Math.sin(t * 3 + i + row) > 0;
      person(x, y, ['#1a1410', '#241a14', '#2e221a'][row], row === 2 ? '#c89a70' : '#a07a58', up ? 1 : 0);
      if (r() < 0.4) { R(x + 3, y - 18, 1, 14, '#6a4a2a'); R(x + 2, y - 20, 3, 1, '#c8c8c8'); R(x + 2, y - 21, 1, 1, '#c8c8c8'); R(x + 4, y - 21, 1, 1, '#c8c8c8'); }
    }
  }
  for (let i = 0; i < 4; i++) flag(20 + i * 46, 56 + (i % 2) * 6, 30, t + i, 13);
  for (let i = 0; i < 3; i++) { const x = 30 + i * 62; R(x, 70, 2, 8, '#4a3220'); fire(x - 1, 68, t + i); }
};

function ksenia(t) {
  bands(['#2a1c12', '#33231a', '#3d2a1c'], 0, H);
  for (let i = 0; i < 18; i++) { // промені
    const a = i * (PI2 / 18) + t * 0.04, a2 = a + PI2 / 36;
    tri(96, 52, 96 + Math.cos(a) * 160, 52 + Math.sin(a) * 160, 96 + Math.cos(a2) * 160, 52 + Math.sin(a2) * 160, i % 2 ? '#7a4a22' : '#a8742c', 0.32);
  }
  disc(96, 48, 40 + Math.round(Math.sin(t * 1.5)), '#6a4222'); disc(96, 48, 34, '#8a5a2a');
  // прапор і геральдика
  flag(14, 14, 60, t, 40);
  vline(150, 100, 178, 20, '#cfd2d8'); vline(151, 100, 179, 20, '#8a8e98'); R(147, 92, 8, 2, '#d9b24c'); // шабля
  vline(176, 100, 150, 24, '#6a4a2a'); vline(177, 100, 151, 24, '#6a4a2a'); // вила
  [[149, 23], [151, 21], [153, 23]].forEach(([x, y]) => R(x - 1, y - 3, 1, 4, '#cfd2d8'));
  // плечі, шинель
  R(58, 76, 80, 32, '#4f5d2e'); R(54, 84, 88, 24, '#4f5d2e'); R(58, 74, 80, 3, '#66773c');
  R(54, 88, 10, 20, '#3b4722'); R(132, 88, 10, 20, '#3b4722'); R(96, 90, 1, 18, '#3b4722');
  for (let i = 0; i < 22; i++) { R(58 + i * 3, 100 + (i % 3), 2, 1, '#43512a'); }
  // погони
  R(60, 72, 14, 4, '#d9b24c'); R(122, 72, 14, 4, '#d9b24c'); R(65, 72, 2, 4, '#7a5a10'); R(127, 72, 2, 4, '#7a5a10');
  R(66, 73, 2, 2, '#fff1a0'); R(129, 73, 2, 2, '#fff1a0');
  // шия
  R(90, 62, 12, 12, '#e4ae88'); R(90, 62, 12, 3, '#c98e6a'); R(98, 62, 4, 12, '#d29c78');
  // вишиванка — комір і груди
  for (let r = 0; r < 18; r++) {
    const hw = 11 - r * 0.55;
    R(96 - hw, 70 + r, hw * 2, 1, '#f4efe2');
    if (r % 3 === 0) for (let x = -hw + 1; x < hw - 1; x += 3) R(96 + x, 70 + r, 1, 1, (x + r) % 2 ? '#c8202a' : '#17110d');
    R(96 - hw - 3, 70 + r, 3, 1, r % 2 ? '#c8202a' : '#17110d'); R(96 + hw, 70 + r, 3, 1, r % 2 ? '#c8202a' : '#17110d');
  }
  R(83, 69, 7, 2, '#c8202a'); R(102, 69, 7, 2, '#c8202a');
  // коса
  const br = [[110, 52], [112, 58], [113, 64], [113, 70], [112, 76], [111, 82], [110, 88]];
  R(106, 40, 8, 14, '#4a2a1a');
  br.forEach(([x, y], i) => { R(x - 1, y, 6, 6, i % 2 ? '#4a2a1a' : '#6a3a22'); R(x + 1, y + 1, 2, 2, '#8a5232'); });
  R(109, 91, 4, 2, '#2a5db0'); R(109, 93, 4, 2, '#f2c230');
  // обличчя
  for (let y = 31; y <= 61; y++) {
    let hw = 12 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 45) / 15.5, 2)));
    if (y > 52) hw *= 1 - (y - 52) / 9 * 0.38;
    R(96 - hw, y, hw * 2, 1, '#eebb96'); R(96 + hw - 3, y, 3, 1, '#dca37e'); R(96 - hw, y, 1, 1, '#f6cfae');
  }
  R(83, 46, 2, 5, '#dca37e'); R(107, 46, 2, 5, '#dca37e'); // вуха
  R(107, 49, 1, 2, '#d4af37'); // сережка
  // волосся
  for (let y = 27; y <= 38; y++) {
    const hw = 14 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 44) / 17, 2)));
    R(96 - hw, y, hw * 2, 1, '#4a2a1a'); R(96 - hw + 3, y, hw * 2 - 8, 1, y % 3 ? '#4a2a1a' : '#6a3a22');
  }
  R(84, 34, 3, 14, '#4a2a1a'); R(105, 34, 3, 14, '#4a2a1a');
  for (let i = 0; i < 14; i++) R(84 + i, 36, 1, 1 + ((13 - i) / 4 | 0), '#4a2a1a'); // чубчик набік
  R(91, 30, 9, 1, '#8a5232');
  // очі, брови, ніс, вуста
  const blink = (t % 4.2) < 0.14;
  [[88, 95], [99, 106]].forEach(([a], i) => {
    const x = i ? 100 : 88;
    if (blink) R(x, 45, 5, 1, '#8a5a40');
    else { R(x, 44, 5, 3, '#fff'); R(x + 1, 44, 3, 3, '#2f5a3a'); R(x + 2, 45, 1, 1, '#0a1a10'); R(x + 1, 44, 1, 1, '#9ad8aa'); R(x, 43, 5, 1, '#3a2012'); }
  });
  R(87, 41, 3, 1, '#3a2012'); R(90, 40, 4, 1, '#3a2012'); R(100, 40, 4, 1, '#3a2012'); R(104, 41, 3, 1, '#3a2012');
  R(96, 46, 2, 5, '#e0a47e'); R(95, 51, 4, 1, '#c88a64'); R(94, 50, 1, 1, '#d29470');
  R(92, 55, 9, 1, '#a8383a'); R(93, 56, 7, 1, '#c4524a'); R(91, 54, 1, 1, '#a8383a'); R(101, 54, 1, 1, '#a8383a'); R(102, 53, 1, 1, '#a8383a');
  R(88, 50, 3, 1, '#f0a090'); R(102, 50, 3, 1, '#f0a090');
  // нарукавна пов'язка, нагороди
  R(56, 92, 12, 3, '#2a5db0'); R(56, 95, 12, 3, '#f2c230');
  R(118, 90, 8, 3, '#2a5db0'); R(118, 93, 8, 3, '#f2c230'); R(121, 97, 4, 4, '#e8c040'); R(122, 98, 2, 2, '#fff1a0');
  R(84, 100, 3, 3, '#e8c040'); R(90, 100, 3, 3, '#d8d8e0');
  R(100, 104, 1, 1, '#e8c040'); R(95, 104, 1, 1, '#e8c040');
  motes(t, 24, '#ffd870');
}
SC.ksenia = ksenia;

SC.zhytomyr = t => {
  bands(['#7ab8e0', '#94c8e8', '#b0d8ee', '#d0e6ee', '#f0e4c0'], 0, 66);
  disc(30, 20, 7, '#fff3b0'); clouds(t, 12, '#fff', 2.5, 4);
  skyline(41, 74, 22, 42, 16, 28, '#a8a090', '#ffe58a', '#5a7088', '#94c8e8', t);
  ground(74, ['#8a8478', '#7e786c', '#74706a', '#6a665e']);
  for (let y = 78; y < H; y += 5) for (let x = (y % 10 ? 0 : 3); x < W; x += 6) R(x, y, 5, 1, 'rgba(0,0,0,.22)');
  R(80, 64, 32, 14, '#8a8478'); R(84, 60, 24, 6, '#9a9488'); // постамент
  rocket(96, 62, 40, '#f0ece2', '#b0aca0');
  R(86, 66, 20, 3, '#5a5448'); R(94, 66, 4, 1, '#f2c230');
  flag(20, 52, 24, t, 14); flag(168, 52, 24, t + 2, 14);
  const cols = ['#d94a3a', '#2a5db0', '#6a8a3a', '#e8c040', '#8a4a8a'];
  for (let i = 0; i < 12; i++) { const x = (i * 17 + Math.sin(t * 0.4 + i) * 6 + 8) % (W - 8); person(x, 92 + (i % 3) * 5, cols[i % 5], '#e0b088'); }
  for (let i = 0; i < 4; i++) { const x = (t * 8 + i * 40) % W; R(x, 84 + Math.sin(t * 6 + i), 2, 1, '#bbb'); }
  motes(t, 10, '#fff6c0');
};

SC.march = t => {
  bands(['#3a2a5a', '#7a3a6a', '#c8506a', '#f08a4a', '#f8c060'], 0, 62);
  disc(120, 62, 20, '#ffd890'); disc(120, 62, 14, '#fff0b0');
  R(0, 62, W, 3, '#f8c060');
  [['#5a3a5a', 54, 14, 0.5], ['#43304a', 62, 18, 1.2]].forEach(([col, y, h, sp], j) => {
    for (let x = -10; x < W + 10; x += 2) R(x, y - h * (0.5 + 0.5 * Math.sin((x + t * sp * 6 * (j ? 1 : 0.4)) * 0.06 + j * 2)), 2, 40, col);
  });
  ground(68, ['#4a3a30', '#3e3028', '#32261f']);
  R(0, 86, W, 10, '#6a5440'); for (let i = 0; i < 12; i++) R((i * 20 - t * 20 % 20 + 20) % W, 90, 8, 1, '#7a6450');
  for (let i = 0; i < 10; i++) { const x = ((i * 22 + t * 14) % (W + 30)) - 15, bob = Math.floor(t * 6 + i) % 2; person(x, 84 + bob, '#1c1410', '#b08a60'); R(x + 3, 70 + bob, 1, 14, '#5a3a1a'); R(x + 2, 69 + bob, 3, 1, '#aaa'); }
  for (let i = 0; i < 9; i++) { const x = ((i * 24 + 6 + t * 18) % (W + 30)) - 15, bob = Math.floor(t * 7 + i * 1.3) % 2; person(x, 100 + bob, i % 3 ? '#2e3a1e' : '#3a2a1a', '#d0a070'); R(x + 3, 88 + bob, 1, 12, '#6a4a2a'); R(x + 2, 87 + bob, 3, 1, '#ccc'); if (i % 3 === 0) R(x - 4, 94 + bob, 4, 1, '#d9b24c'); }
  const bx = ((t * 18 + 50) % (W + 80)) - 40; flag(bx, 60, 36, t, 16);
  const cx = ((t * 14 + 120) % (W + 70)) - 30; R(cx, 92, 22, 5, '#6a4a2a'); R(cx + 2, 97, 5, 5, '#2a1a10'); R(cx + 14, 97, 5, 5, '#2a1a10'); R(cx + 4, 88, 12, 4, '#c8a060');
  for (let i = 0; i < 16; i++) R(((i * 13 + t * 14) % W) - 3, 98 + (i * 5) % 8, 2 + (i % 3), 2, 'rgba(210,170,120,.5)');
};

SC.city = t => {
  bands(['#1a1030', '#2a1a48', '#4a2a5a', '#7a3a5a', '#b05a4a'], 0, 66);
  stars(t, 30, 30); disc(150, 22, 8, '#f0ecd8'); disc(153, 20, 7, '#4a2a5a');
  skyline(61, 70, 30, 64, 10, 20, '#2a1e36', '#ffd870', '#120c1c', '#4a2a5a', t);
  skyline(62, 80, 14, 34, 12, 22, '#1a1224', '#ffa040', '#0c0812', '#7a3a5a', t * 0.8);
  R(148, 20, 3, 40, '#2a1e36'); if (Math.floor(t * 1.5) % 2) R(148, 18, 3, 3, '#ff3a2a');
  smoke(40, 66, t, ['#5a4a5a', '#3a2e3a', '#2a2230'], 8, 44);
  // стіна й брама
  R(0, 84, W, 24, '#4a4036'); for (let x = 0; x < W; x += 8) R(x, 80, 5, 4, '#4a4036');
  R(80, 70, 32, 38, '#3a3028'); R(84, 76, 24, 32, '#1a1410'); for (let i = 0; i < 6; i++) R(86 + i * 4, 76, 1, 32, '#5a4a38');
  R(76, 62, 10, 22, '#4a4036'); R(106, 62, 10, 22, '#4a4036');
  flag(81, 50, 14, t, 10); flag(111, 50, 14, t + 1, 10);
  [[60, 90], [128, 90]].forEach(([x, y], i) => { R(x, y, 2, 10, '#2a1a10'); fire(x - 1, y - 3, t + i); disc(x + 1, y - 2, 6, 'rgba(255,160,40,.12)'); });
  person(100, 108, '#2e3a1e'); person(76, 108, '#3a2a1a');
};

SC.border = t => {
  bands(['#6a7280', '#8a8c90', '#aaa496', '#cabf9c', '#e0d0a0'], 0, 64);
  clouds(t, 16, '#d8d8dc', 2, 4, 1); R(0, 64, W, 2, '#a89a70');
  ground(66, ['#8a8a4a', '#7a7a42', '#6e6a3a', '#5e5a32']);
  for (let i = 0; i < 24; i++) R(i * 9 + 2, 70 + (i * 7) % 20, 1, 2 + (i % 3), '#9a9a52');
  // колючий дріт
  for (let x = 0; x < W; x += 16) R(x, 60, 2, 22, '#3a2a1a');
  [64, 70, 76].forEach(y => { for (let x = 0; x < W; x++) R(x, y + (x % 6 === 0 ? 1 : 0) + (x % 4 < 2 ? 0 : 0), 1, 1, '#2a2a2a'); });
  // вишка з прожектором
  R(168, 40, 14, 4, '#4a3a2a'); R(170, 44, 2, 30, '#4a3a2a'); R(178, 44, 2, 30, '#4a3a2a'); R(166, 36, 18, 5, '#5a4a3a');
  const a = 2.2 + Math.sin(t * 0.8) * 0.5; tri(172, 44, 172 + Math.cos(a) * 160, 44 + Math.sin(a) * 160, 172 + Math.cos(a + 0.18) * 160, 44 + Math.sin(a + 0.18) * 160, '#fff6c0', 0.22);
  // КПП
  R(60, 62, 24, 28, '#7a6a52'); R(58, 58, 28, 5, '#5a4a38'); R(64, 68, 10, 8, '#7ab0c8'); R(76, 70, 6, 20, '#3a2a1a');
  flag(88, 40, 22, t, 14); flag(40, 40, 22, t + 1.5, 14, '#c8c8d0', '#2a2a36');
  // шлагбаум
  const up = (Math.sin(t * 0.7) + 1) / 2; R(90, 78, 4, 14, '#6a6a6a');
  for (let i = 0; i < 40; i++) { const bx = 92 + i * Math.cos(up * 0.9), by = 80 - i * Math.sin(up * 0.9); R(bx, by, 2, 3, (i >> 2) % 2 ? '#d8321e' : '#f4f4f4'); }
  for (let i = 0; i < 3; i++) person(120 + i * 8, 100, i === 0 ? '#2e3a1e' : '#3a3a42', '#d0a070');
  R(110, 94, 10, 6, '#6a5a3a'); R(112, 90, 6, 4, '#7ab0c8');
  ash(t, 24, '#b8b0a0');
};

SC.swamp = t => {
  bands(['#0a1a14', '#12281c', '#1c3a26', '#2a4a30'], 0, 56);
  disc(140, 20, 7, '#c8d8a0'); disc(143, 18, 6, '#12281c'); stars(t, 20, 24, '#c8e8a0');
  bands(['#1c3a26', '#143020', '#0e261a', '#0a1c14'], 56, H);
  R(0, 56, W, 1, '#4a7a50');
  for (let i = 0; i < 16; i++) { const y = 62 + i * 3; R((i * 37 + Math.sin(t + i) * 4 + W) % W, y, 14, 1, 'rgba(120,170,120,.25)'); }
  [[20, 56, 30], [150, 56, 38], [100, 56, 20]].forEach(([x, y, h]) => { R(x, y - h, 3, h + 2, '#0a140e'); vline(x + 1, y - h + 6, x + 10, y - h, '#0a140e'); vline(x + 1, y - h + 12, x - 8, y - h + 4, '#0a140e'); vline(x, y - h + 18, x + 8, y - h + 14, '#0a140e'); });
  for (let i = 0; i < 40; i++) { const x = (i * 29) % W, h = 8 + (i * 7) % 14, sw = Math.round(Math.sin(t * 1.5 + i) * 1); R(x + sw, 100 - h, 1, h, '#2a5a30'); R(x + sw - 1, 100 - h, 3, 3, '#4a3a22'); }
  if ((t % 6) < 5) { R(70, 70, 3, 2, '#e8e030'); R(78, 70, 3, 2, '#e8e030'); }
  if ((t % 9) < 7) { R(124, 80, 2, 1, '#ff6a30'); R(129, 80, 2, 1, '#ff6a30'); }
  for (let i = 0; i < 8; i++) { const x = 40 + i * 18 + Math.sin(t * 0.9 + i) * 8, y = 60 + Math.sin(t * 1.3 + i * 2) * 12 + (i % 3) * 10; R(x, y, 2, 2, '#9af0b0'); R(x - 1, y - 1, 4, 4, 'rgba(154,240,176,.2)'); }
  for (let i = 0; i < 4; i++) R(((i * 80 + t * (2 + i)) % (W + 80)) - 60, 44 + i * 14, 60, 4, 'rgba(180,220,190,.13)');
  R(0, 98, W, 10, '#0a1410');
};

SC.brussels = t => {
  bands(['#5a6a7a', '#6a7a8a', '#7a8a98', '#8a98a4'], 0, 70);
  clouds(t, 10, '#9aa8b4', 4, 5, 1.4);
  R(0, 80, W, 28, '#4a5058'); R(0, 80, W, 1, '#6a7078');
  // скляний офіс
  R(40, 18, 112, 66, '#7a98b0'); R(36, 14, 120, 5, '#4a5a68'); R(86, 6, 20, 9, '#4a5a68');
  for (let y = 22; y < 80; y += 8) for (let x = 44; x < 148; x += 9) R(x, y, 7, 6, ((x + y * 3) % 5 === 0) ? '#ffe9a0' : '#a8c8dc');
  R(86, 66, 20, 18, '#2a3a48'); R(94, 66, 4, 18, '#8aa8bc');
  // прапор із зірками
  R(112, 2, 28, 18, '#1a3a9a');
  for (let i = 0; i < 12; i++) { const a = i * PI2 / 12 + t * 0.3; R(126 + Math.cos(a) * 6, 11 + Math.sin(a) * 6, 1, 1, '#ffd820'); }
  R(111, 2, 1, 40, '#3a3a3a');
  // стоси папірців і черга
  for (let i = 0; i < 6; i++) { const x = 8 + i * 4; for (let j = 0; j < 4 + i; j++) R(x, 98 - j * 3, 14, 3, j % 2 ? '#f0ece0' : '#d8d4c8'); }
  for (let i = 0; i < 9; i++) person(104 + i * 9, 102, '#6a6a74', '#c8b098');
  const st = Math.abs(Math.sin(t * 2)) * 6; R(160, 82 - st, 10, 6, '#c8c8c8'); R(163, 80 - st, 4, 2, '#d8321e'); R(158, 90, 18, 3, '#f0ece0');
  for (let i = 0; i < 60; i++) R((i * 29 - t * 10 + W * 4) % W, (i * 17 + t * 90) % H, 1, 3, '#a8b8c8');
};

SC.steppe = t => {
  bands(['#8ac0e8', '#a8d4f0', '#c8e4f4', '#f0e8c0', '#f8d880'], 0, 64);
  disc(146, 54, 14, '#fff0a8'); disc(146, 54, 9, '#fffbe0'); clouds(t, 14, '#fff', 8, 3, 1.5);
  ground(64, ['#d8b84a', '#cca43c', '#bd9430', '#ae8628', '#a07a22']);
  for (let x = 0; x < W; x += 2) R(x, 62 - Math.round(3 * Math.sin(x * 0.04 + 1)), 2, 3, '#a88a30');
  R(30, 56, 22, 8, '#8a7a3a'); R(34, 53, 14, 4, '#8a7a3a'); // курган
  // вітряк
  R(150, 40, 8, 24, '#c8b898'); R(148, 36, 12, 5, '#7a5a3a'); R(152, 30, 4, 6, '#7a5a3a');
  const an = t * 1.2; for (let b = 0; b < 4; b++) { const a = an + b * Math.PI / 2; vline(154, 38, 154 + Math.cos(a) * 16, 38 + Math.sin(a) * 16, '#e8dcc0'); vline(155, 38, 155 + Math.cos(a) * 16, 38 + Math.sin(a) * 16, '#e8dcc0'); }
  // вершники
  for (let i = 0; i < 3; i++) {
    const x = ((t * 22 + i * 46) % (W + 30)) - 15, y = 76 + i * 3, g = Math.floor(t * 8 + i) % 2;
    R(x, y - 5, 8, 3, '#2a1a10'); R(x + 6, y - 8, 2, 4, '#2a1a10'); R(x, y - 2 + g, 1, 3, '#2a1a10'); R(x + 7, y - 2 - g + 1, 1, 3, '#2a1a10'); R(x + 3, y - 9, 2, 4, '#1a0e08'); R(x + 3, y - 11, 2, 2, '#1a0e08'); R(x + 5, y - 14, 1, 8, '#555');
    for (let j = 1; j < 8; j++) R(x - j * 3, y - 1, 2, 1, 'rgba(220,190,120,.5)');
  }
  for (let i = 0; i < 70; i++) { const x = (i * 23) % W, y = 70 + (i * 11) % 38, sw = Math.round(Math.sin(t * 3 + i * 0.7) * 1.5); R(x + sw, y, 1, 3, '#7a6a20'); }
  const tx = (t * 30) % (W + 20) - 10; R(tx, 96 + Math.abs(Math.sin(t * 6)) * -4, 4, 4, '#8a6a30');
};

SC.victory = t => {
  bands(['#3a1a5a', '#8a3a6a', '#d8605a', '#f09a4a', '#ffd870'], 0, 64);
  for (let i = 0; i < 18; i++) { const a = i * PI2 / 18 + t * 0.05; tri(96, 60, 96 + Math.cos(a) * 140, 60 + Math.sin(a) * 140, 96 + Math.cos(a + 0.1) * 140, 60 + Math.sin(a + 0.1) * 140, '#fff0a0', 0.07); }
  // феєрверки
  for (let k = 0; k < 3; k++) {
    const age = ((t + k * 1.1) % 3.3), cyc = Math.floor((t + k * 1.1) / 3.3), r = rng(cyc * 7 + k * 13), cx = 30 + r() * 130, cy = 12 + r() * 28;
    if (age < 1.5) { const cl = ['#ffe070', '#ff6a5a', '#7ad8ff', '#a0f08a'][(cyc + k) % 4]; for (let j = 0; j < 16; j++) { const a = j * PI2 / 16; R(cx + Math.cos(a) * age * 16, cy + Math.sin(a) * age * 16 + age * age * 5, 2, 2, cl); if (age > 0.4) R(cx + Math.cos(a) * age * 11, cy + Math.sin(a) * age * 11 + age * age * 4, 1, 1, '#fff'); } }
  }
  // замок
  R(54, 56, 84, 32, '#3a2a40'); for (let x = 54; x < 138; x += 8) R(x, 52, 5, 5, '#3a2a40');
  R(46, 40, 18, 48, '#2e2234'); R(128, 40, 18, 48, '#2e2234'); R(84, 36, 24, 52, '#2e2234');
  [[46, 36], [128, 36], [84, 32]].forEach(([x, y], i) => { for (let j = 0; j < (i === 2 ? 4 : 3); j++) R(x + j * 7, y, 4, 5, '#2e2234'); });
  R(88, 66, 16, 22, '#ffd870'); for (let i = 0; i < 3; i++) R(52 + i * 6, 52, 3, 6, '#ffd870'); R(132, 52, 3, 6, '#ffd870');
  flag(54, 18, 22, t, 16); flag(136, 18, 22, t + 1, 16); flag(96, 6, 28, t + 2, 18);
  ground(88, ['#2a2030', '#1e1624', '#16101c']);
  for (let i = 0; i < 24; i++) { const x = i * 8 + 3, up = Math.sin(t * 4 + i * 1.3) > 0; person(x, 96 + (i % 3) * 5, ['#1a1220', '#241a2c'][i % 2], '#a07a58', up ? 1 : 0); }
  for (let i = 0; i < 30; i++) R((i * 41 + Math.sin(t + i) * 5 + W * 3) % W, (i * 23 + t * 20) % H, 2, 1, ['#ffd870', '#2a5db0', '#ff6a5a', '#a0f08a'][i % 4]);
};

SC.feast = t => {
  R(0, 0, W, H, '#3a2418');
  for (let x = 0; x < W; x += 12) { R(x, 0, 1, 70, '#2e1c12'); R(x + 5, 0, 1, 70, '#46301f'); }
  // вікно з ніччю
  R(14, 12, 34, 30, '#5a3a22'); R(17, 15, 28, 24, '#10183a'); R(30, 15, 2, 24, '#5a3a22'); R(17, 26, 28, 2, '#5a3a22'); stars(t, 8, 1); [[22, 20], [38, 19], [40, 33], [24, 34]].forEach(([x, y], i) => { if (Math.sin(t * 2 + i) > -0.2) R(x, y, 1, 1, '#fff4c0'); });
  // рушник
  R(120, 8, 36, 4, '#d8d0c0'); R(124, 12, 8, 34, '#f4efe2'); R(144, 12, 8, 34, '#f4efe2');
  for (let y = 14; y < 44; y += 4) { R(125, y, 6, 2, '#c8202a'); R(145, y, 6, 2, '#17110d'); }
  R(70, 16, 32, 24, '#6a4a2a'); R(72, 18, 28, 20, '#8a6a3a'); R(76, 22, 6, 10, '#2a5db0'); R(84, 22, 12, 10, '#f2c230');
  // люди за столом
  [[56, '#2e3a1e'], [96, '#6a2a2a'], [136, '#2a3a5a']].forEach(([x, col], i) => { const up = Math.sin(t * 2 + i * 2) > 0.5; person(x, 70, col, '#e0b088', up ? 1 : 0); R(x, 56, 3, 1, '#4a2a1a'); if (up) R(x - 3, 58, 2, 3, '#ccc'); });
  R(4, 70, 184, 6, '#7a4a24'); R(4, 70, 184, 1, '#9a6a34');
  R(2, 76, 188, 5, '#f4efe2'); for (let x = 2; x < 190; x += 4) R(x, 80, 2, 1, '#c8202a');
  R(6, 81, 4, 27, '#5a3a1a'); R(180, 81, 4, 27, '#5a3a1a');
  // страви: сало, борщ, хліб, самогон, огірки
  R(18, 69, 22, 3, '#f8f4e8'); for (let i = 0; i < 5; i++) { R(20 + i * 4, 66, 3, 3, i % 2 ? '#f6ecd8' : '#e8c0b0'); R(20 + i * 4, 66, 3, 1, '#c0605a'); }
  R(64, 66, 20, 5, '#e8e4d8'); R(66, 63, 16, 4, '#b8202a'); R(73, 64, 3, 2, '#fff'); R(68, 64, 2, 1, '#2a7a2a');
  for (let i = 0; i < 4; i++) { const k = (t * 0.5 + i / 4) % 1; R(72 + Math.sin(k * 7 + i) * 2, 62 - k * 14, 2, 2, `rgba(255,255,255,${0.5 - k * 0.45})`); }
  R(104, 64, 16, 6, '#c8903a'); R(106, 62, 12, 3, '#d8a448'); R(108, 62, 1, 6, '#a8702a');
  R(130, 58, 6, 12, '#d8e8e0'); R(132, 55, 2, 3, '#d8e8e0'); R(132, 53, 2, 2, '#a8702a');
  R(150, 62, 7, 8, '#7ab84a'); R(152, 60, 3, 2, '#8a8a8a');
  R(164, 58, 3, 12, '#f4efe2'); const fl = Math.floor(t * 9) % 3; R(165, 55 - (fl === 1 ? 1 : 0), 1, 3, '#ffd040'); R(165, 54, 1, 1, '#ff9a20');
  disc(165, 60, 12, 'rgba(255,170,60,.09)');
  tint('#ff9a30', 0.06 + Math.sin(t * 9) * 0.015);
  for (let i = 0; i < 8; i++) R((i * 29 + t * 4) % W, 90 + (i * 5) % 14, 1, 1, '#ffd870');
};

SC.fallback = t => {
  bands(['#1a1030', '#3a1a48', '#7a2a4a', '#c8503a', '#f09040'], 0, 74);
  stars(t, 24, 30); disc(60, 70, 14, '#ffc060'); disc(60, 70, 9, '#ffe8a0');
  skyline(81, 78, 14, 44, 10, 20, '#1a1020', '#ffb040', '#0e0812', '#c8503a', t);
  rocket(130, 80, 36, '#2a2030', '#1a1424', '#3a2a40');
  ground(78, ['#120a16', '#0e0812']);
  ash(t, 40);
};

export const SCENES = Object.keys(SC).filter(k => k !== 'fallback');
const CAPTIONS = { ksenia: 'Жинка Главнокомандуюча — Ксена Воїн' };

export function drawScene(ctx, key, t, w = 192, h = 108) {
  c = ctx; W = w; H = h;
  try { c.imageSmoothingEnabled = false; } catch (e) {}
  (SC[key] || SC.fallback)(t);
  if (key === 'war' || key === 'nuke' || key === 'swamp' || key === 'corruption') ash(t, 18, '#9a9288');
}

// ---------- фон меню ----------
export function backdrop(cv) {
  let stop = false, raf = 0, last = 0, lw = 0, lh = 0, wl = 0, hl = 0;
  const ctx = cv.getContext('2d'), t0 = performance.now();
  function frame(now) {
    if (stop) return;
    raf = requestAnimationFrame(frame);
    if (now - last < 66 || isPlaying()) return; // ~15 к/с, під сюжетом не малюємо
    last = now;
    const vw = cv.clientWidth || window.innerWidth, vh = cv.clientHeight || window.innerHeight;
    if (vw !== lw || vh !== lh) {
      lw = vw; lh = vh; const sc = Math.max(3, Math.ceil(vw / 320));
      wl = Math.ceil(vw / sc); hl = Math.ceil(vh / sc); cv.width = wl; cv.height = hl;
    }
    c = ctx; W = wl; H = hl; ctx.imageSmoothingEnabled = false;
    const t = (now - t0) / 1000, hz = Math.floor(H * 0.74);
    bands(['#150c2a', '#221238', '#36163e', '#52203c', '#7a2c38', '#a8402e', '#d46a2c', '#f09a3e'], 0, hz);
    stars(t, 50, hz * 0.5);
    disc(W * 0.28, hz - 3, Math.floor(H * 0.13), '#ffc860'); disc(W * 0.28, hz - 3, Math.floor(H * 0.09), '#ffe8a0');
    clouds(t, Math.floor(H * 0.2), '#5a2a44', 2, 4, 2); clouds(t, Math.floor(H * 0.4), '#8a3a40', 3, 3, 2);
    skyline(7, hz, H * 0.12, H * 0.3, 10, 22, '#2a1636', '#ffc060', '#1e1028', '#a8402e', t);
    const rx = Math.floor(W * 0.74), rh = Math.floor(H * 0.34);
    rocket(rx, hz, rh, '#34203e', '#241430', '#4a2a48'); R(rx - 1, hz - rh * 0.8, 2, 2, Math.floor(t * 2) % 5 ? '#ffc060' : '#241430');
    skyline(19, hz + 2, H * 0.14, H * 0.42, 14, 30, '#140a18', '#ffb040', '#0e0812', '#3a1830', t * 0.7, 2);
    R(0, hz + 2, W, H, '#0a060c');
    const r = rng(3); for (let i = 0; i < 30; i++) R(r() * W, hz + 3 + r() * (H - hz), 2 + r() * 4, 1 + r() * 2, '#1a0e1e');
    for (let i = 0; i < 4; i++) fire(Math.floor(W * (0.1 + i * 0.27)), hz + 6 + (i * 3) % 6, t + i);
    ash(t, Math.floor(W / 4), '#a8908a');
  }
  raf = requestAnimationFrame(frame);
  return () => { stop = true; cancelAnimationFrame(raf); };
}

// ---------- слайдшоу ----------
let st = null;
export const isPlaying = () => !!st;
const portraitOf = s => s.portrait || (/Ксен/.test(s.speaker || '') ? '👩‍✈️' : /Гетьман/.test(s.speaker || '') ? '😎' : '🗣️');
const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

export function play(slides, onDone) {
  if (!Array.isArray(slides) || !slides.length) { try { onDone && onDone(); } catch (e) { console.error(e); } return; }
  if (st) finish(false);
  const root = document.createElement('div');
  root.id = 'story';
  root.innerHTML = `<div class="st-frame"><canvas class="st-canvas" width="192" height="108"></canvas><div class="st-cap hidden"></div></div>
    <div class="st-box"><div class="st-head"><span class="st-port hidden"></span><span class="st-who hidden"></span></div>
      <div class="st-title"></div><div class="st-text"><span class="v"></span><span class="h"></span></div>
      <div class="st-foot"><span class="st-dots"></span><span class="st-next">Тапни, щоб читати далі ▶</span></div></div>
    <button class="st-skip" type="button">Пропустити ⏭</button>`;
  document.body.appendChild(root);
  const cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
  const g = typeof window.__game === 'function' ? window.__game() : null;
  st = { slides, i: -1, onDone, root, cv, ctx, g, prev: g ? !!g.paused : false, raf: 0, last: 0, t0: 0, typed: 0, total: 0, full: false, shown: -1,
    q: s => root.querySelector(s) };
  if (g) g.paused = true;
  const S = st;
  const layout = () => {
    const sc = Math.max(2, Math.floor(Math.min((window.innerWidth - 24) / 192, window.innerHeight * 0.5 / 108)));
    cv.style.width = 192 * sc + 'px'; cv.style.height = 108 * sc + 'px';
  };
  S.layout = layout; layout(); window.addEventListener('resize', layout);
  S.onKey = e => {
    if (e.key === 'Escape') { finish(true); e.preventDefault(); e.stopPropagation(); }
    else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { advance(); e.preventDefault(); e.stopPropagation(); }
  };
  window.addEventListener('keydown', S.onKey, true);
  root.addEventListener('click', e => { if (e.target.closest('.st-skip')) finish(true); else advance(); });
  show(0);
  S.raf = requestAnimationFrame(loop);
}

function show(i) {
  const S = st, s = S.slides[i] || {};
  S.i = i; S.t0 = performance.now(); S.typed = 0; S.full = false;
  const text = String(s.text || '');
  S.total = text.length; S.text = text;
  const q = S.q;
  q('.st-title').textContent = s.title || '';
  q('.st-title').classList.toggle('hidden', !s.title);
  const who = q('.st-who'), port = q('.st-port');
  who.textContent = s.speaker || ''; who.classList.toggle('hidden', !s.speaker);
  port.textContent = s.speaker ? portraitOf(s) : ''; port.classList.toggle('hidden', !s.speaker);
  q('.st-text').classList.toggle('said', !!s.speaker);
  const cap = q('.st-cap'), ct = CAPTIONS[s.scene];
  cap.textContent = ct || ''; cap.classList.toggle('hidden', !ct);
  q('.st-dots').innerHTML = S.slides.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'was' : ''}"></i>`).join('');
  q('.st-text .v').textContent = ''; q('.st-text .h').textContent = text;
  q('.st-next').textContent = i + 1 >= S.slides.length ? 'Тапни — і почнемо ▶' : 'Далі ▶';
  q('.st-next').classList.add('hidden');
  S.shown = 0;
}

function advance() {
  const S = st; if (!S) return;
  if (!S.full) { S.typed = S.total; reveal(); return; }
  if (S.i + 1 < S.slides.length) show(S.i + 1); else finish(true);
}

function reveal() {
  const S = st, n = Math.floor(S.typed);
  if (n !== S.shown) {
    S.shown = n;
    S.q('.st-text .v').textContent = S.text.slice(0, n); S.q('.st-text .h').textContent = S.text.slice(n);
  }
  if (S.typed >= S.total && !S.full) { S.full = true; S.q('.st-next').classList.remove('hidden'); }
}

function loop(now) {
  const S = st; if (!S) return;
  S.raf = requestAnimationFrame(loop);
  const el = (now - S.t0) / 1000;
  if (!S.full) { S.typed = Math.min(S.total, el * 42); reveal(); }
  if (now - S.last < 66) return; // ~15 к/с — піксельний ритм і економія батареї
  S.last = now;
  const sl = S.slides[S.i] || {};
  drawScene(S.ctx, sl.scene, el + S.i * 3.7);
  if (el < 0.6) { S.ctx.globalAlpha = 1 - el / 0.6; S.ctx.fillStyle = '#000'; S.ctx.fillRect(0, 0, 192, 108); S.ctx.globalAlpha = 1; }
}

function finish(callDone) {
  const S = st; if (!S) return;
  st = null;
  cancelAnimationFrame(S.raf);
  window.removeEventListener('keydown', S.onKey, true);
  window.removeEventListener('resize', S.layout);
  S.root.remove();
  if (S.g && typeof window.__game === 'function' && window.__game() === S.g) S.g.paused = S.prev;
  if (callDone && S.onDone) { try { S.onDone(); } catch (e) { console.error(e); } }
}
