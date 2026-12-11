import * as SV from './state.js';
import * as SY from './sync.js';
import { DIFFS, getDifficulty, setDifficulty } from './config.js';
// HUD, меню, панелі, наказі військові. Усе в DOM усередині #ui; тексти українською.
import { BUILDINGS, BUILD_CATEGORIES, RESOURCES, STORAGE_OF, UNITS, TAX_LEVELS, RATIONS } from './config.js';
import * as world from './world.js';
import * as render from './render.js';
import * as input from './input.js';
import * as economy from './economy.js';
import * as population from './population.js';
import * as combat from './combat.js';
import * as ai from './ai.js';
import * as missions from './missions.js';
import * as TX from './text.js';
import * as events from './events.js';
import * as story from './story.js';

const SAVE_KEY = 'bez_svitla_save_v1';
const PROG_KEY = 'bez_svitla_prog_v1';
const PRO_KEY = 'bez_svitla_prologue_v1';
const SEEN_KEY = 'bez_svitla_seen_v1';
const HERO = 'Жинка Главнокомандуюча — Ксена Воїн';
const $ = s => document.querySelector(s);
const fn = (mod, name) => (typeof mod[name] === 'function' ? mod[name] : null);

const S = {
  api: null, game: null, tab: 'hutir', demolish: false, preview: null, lastPtr: 'mouse', paintLast: null,
  overlay: null, pausedBy: false, endShown: false, lastTick: 0, qty: 10, htmlCache: {}, hintShown: false,
  trackerOpen: Math.min(window.innerWidth, window.innerHeight) >= 600, selB: null, paintWarn: 0, sd: null, sdP: null, stopBg: null,
};
let els = {};
const bcardRefs = [];
let chipEls = [];

// ---------- прогрес кампанії ----------
function getProg() { try { return JSON.parse(localStorage.getItem(PROG_KEY)) || { done: {} }; } catch (e) { return { done: {} }; } }
function seenStory(id) { try { return !!(JSON.parse(localStorage.getItem(SEEN_KEY)) || {})[id]; } catch (e) { return false; } }
function markSeen(id) { try { const o = JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; o[id] = 1; localStorage.setItem(SEEN_KEY, JSON.stringify(o)); } catch (e) {} }
function setDone(id) { const p = getProg(); p.done[id] = true; try { localStorage.setItem(PROG_KEY, JSON.stringify(p)); } catch (e) {} }
const campaign = () => missions.MISSIONS.filter(m => !m.free);
function unlocked(idx) { if (idx === 0) return true; return !!getProg().done[campaign()[idx - 1].id]; }

// ---------- утиліти ----------
function setHTML(el, html, key) {
  key = key || el.id;
  if (S.htmlCache[key] === html) return;
  S.htmlCache[key] = html; el.innerHTML = html;
}
function costHTML(cost, game) {
  const parts = Object.entries(cost || {}).map(([r, n]) => {
    const lack = game && (game.stock[r] || 0) < n;
    return `<span class="${lack ? 'lack' : ''}">${RESOURCES[r]?.icon || r}${n}</span>`;
  });
  return parts.length ? parts.join(' ') : '<span>безкоштовно</span>';
}
function lackText(cost, game) {
  const miss = Object.entries(cost || {}).filter(([r, n]) => (game.stock[r] || 0) < n)
    .map(([r, n]) => `${RESOURCES[r]?.icon || ''} ${RESOURCES[r]?.name || r} (ще ${Math.ceil(n - (game.stock[r] || 0))})`);
  return miss.length ? 'Не вистачає: ' + miss.join(', ') : '';
}
const isMil = u => u.owner === 'player' && !u.dead && (fn(combat, 'isMilitary') ? combat.isMilitary(u) : ['vylonosets', 'luchnyk', 'kozak'].includes(u.type));
const signed = v => (v > 0 ? '+' : '') + (Math.round(v * 10) / 10);

export function toast(text, kind = 'info') {
  if (!els.toasts) return;
  const last = els.toasts.lastElementChild;
  if (last && last.dataset.t === text) { last.remove(); }
  const d = document.createElement('div');
  d.className = 'toast ' + kind; d.textContent = text; d.dataset.t = text;
  els.toasts.appendChild(d);
  while (els.toasts.children.length > 3) els.toasts.firstChild.remove();
  setTimeout(() => d.classList.add('out'), 2600);
  setTimeout(() => d.remove(), 3100);
}

// ---------- діалоги подій і репліки персонажів ----------
const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Модальний діалог: {speaker, portrait, title, text, options:[{label, cost?, costLabel?, onPick(game)}]}.
// Пауза гри на час діалогу; після вибору попередній стан паузи відновлюється.
export function showDialog(spec) {
  const el = document.getElementById('dialog');
  if (!el) return;
  const g = S.game;
  if (S.dlg) closeDialog();
  const prev = g ? !!g.paused : false;
  if (g) g.paused = true;
  S.dlg = { prev, spec, game: g };
  const opts = (spec.options && spec.options.length ? spec.options : [{ label: 'Гаразд' }]);
  el.innerHTML = `<div class="dcard"><div class="dhead"><div class="dport">${esc(spec.portrait || '💬')}</div>
    <div class="dwho"><div class="dname">${esc(spec.speaker || '')}</div><div class="dtitle">${esc(spec.title || '')}</div></div></div>
    <div class="dtext">${esc(spec.text || '')}</div>
    <div class="dopts">${opts.map((o, i) => {
      const poor = o.cost && g && Object.entries(o.cost).some(([r, n]) => (g.stock[r] || 0) < n);
      const cl = o.costLabel || (o.cost ? costHTML(o.cost, null).replace(/<[^>]+>/g, '') : '');
      return `<button class="dopt${poor ? ' poor' : ''}" data-dlg="${i}"${poor ? ' disabled' : ''}><span>${esc(o.label)}</span>${cl ? `<small>${esc(cl)}</small>` : ''}</button>`;
    }).join('')}</div></div>`;
  el.classList.remove('hidden');
  el.onclick = e => {
    const b = e.target.closest('[data-dlg]');
    if (!b || b.disabled) return;
    const d = S.dlg; if (!d) return;
    const o = opts[+b.dataset.dlg];
    closeDialog();
    try { o && o.onPick && o.onPick(d.game); } catch (err) { console.error(err); }
  };
}
function closeDialog() {
  const el = document.getElementById('dialog');
  const d = S.dlg; S.dlg = null;
  if (el) { el.classList.add('hidden'); el.innerHTML = ''; el.onclick = null; }
  if (d && d.game && S.game === d.game) d.game.paused = d.prev;
}
// Неблокуюча репліка-«бульбашка»: {speaker, portrait, text}
export function showQuote(q) {
  const box = document.getElementById('quotes');
  if (!box) return;
  const d = document.createElement('div');
  d.className = 'quote';
  d.innerHTML = `<span class="qp">${esc(q.portrait || '💬')}</span><span class="qt"><b>${esc(q.speaker || '')}</b> ${esc(q.text || '')}</span>`;
  box.appendChild(d);
  while (box.children.length > 2) box.firstChild.remove();
  setTimeout(() => d.classList.add('out'), 6500);
  setTimeout(() => d.remove(), 7200);
}

// ---------- ініціалізація ----------
export function init(api) {
  S.api = api;
  const root = $('#ui');
  root.innerHTML = `
  <div id="hud" class="hidden">
    <div id="topcol">
      <div id="topbar">
        <button id="btn-menu" class="ibtn" data-act="pause" title="Меню">☰</button>
        <div id="res" class="chips"></div>
        <div id="stat" class="chips">
          <span id="chip-pop" class="chip btn-chip" data-act="mood" title="Настрій: тапни, щоб побачити причини"></span>
          <span id="chip-peas" class="chip" title="Селяни / місця"></span>
          <span id="chip-wave" class="chip" title="Наступна хвиля ворогів"></span>
        </div>
        <div id="speed">
          <button class="ibtn sp" data-act="speed" data-v="0">⏸</button>
          <button class="ibtn sp-cyc" data-act="speedcyc" title="Швидкість">1×</button>
          <button class="ibtn sp" data-act="speed" data-v="1">1×</button>
          <button class="ibtn sp" data-act="speed" data-v="2">2×</button>
          <button class="ibtn sp" data-act="speed" data-v="3">3×</button>
        </div>
      </div>
      <div id="tracker" data-act="tracker"></div>
      <div id="feed"></div>
    </div>
    <div id="mood-pop" class="popover hidden"></div>
    <div id="bag" class="popover hidden"></div>
    <div id="side" class="panel hidden"></div>
    <div id="botcol">
      <div id="modebar" class="hidden"></div>
      <div id="fabs"><button id="fab-build" class="fab" data-act="drawer">🏗️<small>Будувати</small></button></div>
      <div id="tabsrow"><div id="tabs"></div><div id="tools"></div></div>
      <div id="blist"></div>
    </div>
  </div>
  <div id="toasts"></div>
  <div id="quotes"></div>
  <div id="overlay" class="hidden"></div>
  <div id="dialog" class="hidden"></div>`;
  els = { hud: $('#hud'), res: $('#res'), chipPop: $('#chip-pop'), chipPeas: $('#chip-peas'), chipWave: $('#chip-wave'),
    tracker: $('#tracker'), feed: $('#feed'), mood: $('#mood-pop'), side: $('#side'), modebar: $('#modebar'),
    tabs: $('#tabs'), tools: $('#tools'), blist: $('#blist'), toasts: $('#toasts'), overlay: $('#overlay'),
    bag: $('#bag'), topbar: $('#topbar'), botcol: $('#botcol'), speed: $('#speed') };

  // ресурси: головні в рядку, решта — у шухляді 🎒
  const mk = (r) => `<span class="chip r-${r}" title="${RESOURCES[r].name}"><i>${RESOURCES[r].icon}</i><b data-v="${r}">0</b></span>`;
  const rows = rs => rs.map(r => `<span class="chip wide" title="${RESOURCES[r].name}"><i>${RESOURCES[r].icon}</i><b data-v="${r}">0</b><small>${RESOURCES[r].name}</small></span>`).join('');
  els.res.innerHTML = ['wood', 'stone', 'wheat', 'hrechka'].map(mk).join('') +
    `<span class="chip" title="Їжа разом: хліб, картопля, сало"><i>🍞</i><b data-v="food">0</b></span>` +
    `<button class="ibtn bagbtn" data-act="bag" title="Решта запасів">🎒</button>`;
  els.bag.innerHTML = `<div class="st-t">🎒 Запаси</div><div class="bagrows">${rows(['wheat', 'hrechka']).replace(/chip wide/g, 'chip wide ph-only') + rows(['flour', 'bread', 'potato', 'salo', 'samohon'])}</div>
    <div class="st-t">Зброя</div><div class="bagrows">${rows(['pitchfork', 'bow', 'sabre'])}</div>`;
  chipEls = [...root.querySelectorAll('#res [data-v], #bag [data-v]')].map(e => ({ e, r: e.dataset.v, v: -1 }));

  // вкладки будівництва
  els.tabs.innerHTML = BUILD_CATEGORIES.map(c => `<button class="tab" data-act="tab" data-id="${c.id}">${c.name}</button>`).join('');
  els.tools.innerHTML = `<button class="tool" id="tool-army" data-act="army" title="Вибрати все військо">🛡️<span class="tl"> Все військо</span> <b></b></button>
    <button class="tool" id="tool-demo" data-act="demolish" title="Знести будівлю">🔨<span class="tl"> Знести</span></button>`;

  // делегування кліків
  root.addEventListener('click', onClick);
  input.hooks.tap = onTap;
  input.hooks.paint = onPaint;
  input.hooks.paintEnd = () => { S.paintLast = null; S.paintWarn = 0; };
  input.hooks.selectRect = onSelectRect;
  input.hooks.rightClick = onRightClick;
  window.addEventListener('pointerdown', e => { S.lastPtr = e.pointerType || 'mouse'; }, true);
  window.addEventListener('keydown', onKey);
  // тап по карті закриває випливаюче вікно настрою
  $('#view').addEventListener('pointerdown', () => { els.mood.classList.add('hidden'); els.bag.classList.add('hidden'); if (isPhone() && S.game && S.game.ui && S.game.ui.mode !== 'build') els.botcol.classList.remove('open'); });
  S.sdP = import('./storydata.js').then(m => { S.sd = m; return m; }).catch(() => null);
  events.setDialogHandler(showDialog, showQuote);
  setAppleIcon();
  applyLayout();
  window.addEventListener('resize', () => { const was = document.documentElement.classList.contains('phone'); applyLayout(); if (was !== isPhone() && S.overlay === 'menuwrap') showMenu(); });
  showMenu();
}

function setAppleIcon() {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 180;
    const x = c.getContext('2d');
    x.fillStyle = '#1d1a16'; x.fillRect(0, 0, 180, 180);
    x.fillStyle = '#2a5db0'; x.beginPath(); x.arc(90, 90, 70, Math.PI, 0); x.fill();
    x.fillStyle = '#f2c230'; x.beginPath(); x.arc(90, 90, 70, 0, Math.PI); x.fill();
    x.fillStyle = '#1d1a16'; x.beginPath(); x.moveTo(40, 120); x.lineTo(40, 88); x.lineTo(90, 52); x.lineTo(140, 88); x.lineTo(140, 120); x.fill();
    x.fillStyle = '#f2c230'; x.fillRect(80, 92, 20, 28);
    const l = document.createElement('link'); l.rel = 'apple-touch-icon'; l.href = c.toDataURL('image/png');
    document.head.appendChild(l);
  } catch (e) {}
}

// ---------- екрани / оверлей ----------
function showOverlay(html, cls = '') {
  if (S.stopBg) { S.stopBg(); S.stopBg = null; }
  els.overlay.className = cls; els.overlay.innerHTML = html; S.overlay = cls || 'card';
  const g = S.game;
  if (g && !S.pausedBy && !g.paused) { g.paused = true; S.pausedBy = true; }
}
function closeOverlay() {
  if (S.stopBg) { S.stopBg(); S.stopBg = null; }
  els.overlay.className = 'hidden'; els.overlay.innerHTML = ''; S.overlay = null;
  if (S.game && S.pausedBy) { S.game.paused = false; }
  S.pausedBy = false;
}

// ---------- телефон / планшет ----------
const LAYOUT_KEY = 'bez_svitla_layout';
const LAYOUTS = { auto: 'Авто', phone: 'Телефон', tablet: 'Планшет' };
function layoutPref() { try { const v = localStorage.getItem(LAYOUT_KEY); return LAYOUTS[v] ? v : 'auto'; } catch (e) { return 'auto'; } }
function isPhone() {
  const p = layoutPref();
  if (p !== 'auto') return p === 'phone';
  return Math.min(window.innerWidth, window.innerHeight) < 600;
}
function applyLayout() {
  const ph = isPhone();
  document.documentElement.classList.toggle('phone', ph);
  document.documentElement.classList.toggle('tablet', !ph);
  if (!ph && els.botcol) els.botcol.classList.remove('open');
}
function layoutLabel() { const p = layoutPref(); return p === 'auto' ? `Авто (${isPhone() ? 'телефон' : 'планшет'})` : LAYOUTS[p]; }

function hasAnySave() { return SV.SLOTS.some(sl => SV.slotMeta(sl.id)); }
function showMenu() {
  const hasSave = S.api.hasSave();
  els.hud.classList.add('hidden');
  showOverlay(`<canvas class="bgc"></canvas><div class="menu">
    <div class="logo">БЕЗ <span>СВІТЛА</span></div>
    <div class="tape"></div>
    <div class="sub">${TX.pick(TX.SUBTITLES)}</div>
    <div class="hero-tag">👩‍✈️ ${HERO}</div>
    <div class="menubtns">
      <button class="btn big" data-act="campaign">🏰 ${TX.MENU_BUTTONS.campaign}</button>
      ${hasSave ? `<button class="btn big" data-act="continue">▶️ ${TX.MENU_BUTTONS.cont}</button>` : ''}
      <button class="btn big sec" data-act="free">🌾 ${TX.MENU_BUTTONS.free}</button>
      ${hasAnySave() || SY.syncUrl() ? `<button class="btn sec" data-act="saves">📂 Збереження</button>` : ''}
      <div class="row2"><button class="btn sec" data-act="prologue">📜 Передісторія</button>
      <button class="btn sec" data-act="help">❓ ${TX.MENU_BUTTONS.help}</button></div>
      <div class="row2"><button class="btn sec" data-act="diff">⚖️ Складність: ${DIFFS[getDifficulty()].name}</button>
      <button class="btn sec" data-act="layout">${isPhone() ? '📱' : '📟'} ${layoutLabel()}</button></div>
    </div>
    <div class="tip">💡 ${TX.pick(TX.TIPS)}</div>
  </div>`, 'menuwrap');
  const cv = els.overlay.querySelector('.bgc');
  if (cv) { try { S.stopBg = story.backdrop(cv); } catch (e) {} }
}

async function playPrologue(after) {
  const sd = await S.sdP;
  const slides = sd && Array.isArray(sd.PROLOGUE) ? sd.PROLOGUE : null;
  if (!slides || !slides.length) { toast('Передісторія ще пишеться. Слава героям, що її пишуть.', 'warn'); if (after) after(); return; }
  story.play(slides, after);
}

async function openCampaign() {
  let seen = false; try { seen = !!localStorage.getItem(PRO_KEY); } catch (e) {}
  const sd = await S.sdP;
  if (!seen && sd && Array.isArray(sd.PROLOGUE) && sd.PROLOGUE.length) {
    try { localStorage.setItem(PRO_KEY, '1'); } catch (e) {}
    story.play(sd.PROLOGUE, showCampaign);
  } else showCampaign();
}

function showCampaign() {
  const prog = getProg(), all = campaign();
  let cur = all.findIndex((m, i) => unlocked(i) && !prog.done[m.id]);
  const card = (m) => {
    const i = all.indexOf(m), ok = unlocked(i), done = prog.done[m.id];
    return `<button class="mcard ${ok ? '' : 'locked'} ${done ? 'done' : ''} ${i === cur ? 'cur' : ''}" ${ok ? '' : 'disabled'} data-act="mission" data-id="${m.id}">
      <span class="mnum">${done ? '✅' : ok ? i + 1 : '🔒'}</span>
      <span class="mtxt"><b>${m.name}</b>${m.city ? `<em>📍 ${m.city}</em>` : ''}<small>${ok ? m.goalText : 'Спершу заверши попередню місію.'}</small></span></button>`;
  };
  const chs = S.sd && Array.isArray(S.sd.CHAPTERS) && S.sd.CHAPTERS.length ? S.sd.CHAPTERS : null;
  let body = '';
  if (chs) {
    const used = new Set();
    chs.forEach((ch, n) => {
      const ms = (ch.missions || []).map(id => all.find(m => m.id === id)).filter(Boolean);
      if (!ms.length) return;
      ms.forEach(m => used.add(m.id));
      const d = ms.filter(m => prog.done[m.id]).length;
      body += `<div class="chap"><div class="chn">Розділ ${n + 1} · ${d}/${ms.length}</div><h3>${ch.name || ''}</h3>${ch.subtitle ? `<p>${ch.subtitle}</p>` : ''}</div><div class="mgrid">${ms.map(card).join('')}</div>`;
    });
    const rest = all.filter(m => !used.has(m.id));
    if (rest.length) body += `<div class="chap"><h3>Інше</h3></div><div class="mgrid">${rest.map(card).join('')}</div>`;
  } else body = `<div class="mgrid">${all.map(card).join('')}</div>`;
  showOverlay(`<div class="card wide camp"><h2>Кампанія</h2><div class="hero-tag">👩‍✈️ ${HERO}</div><div class="mscroll">${body}</div>
    <div class="btns"><button class="btn sec" data-act="menu">← Назад</button></div></div>`, 'dim');
}

function showHelp() {
  showOverlay(`<div class="card wide helpcard">${TX.HELP_HTML}<div class="btns"><button class="btn" data-act="${S.game ? 'resume' : 'menu'}">${S.game ? 'Зрозуміло' : '← Назад'}</button></div></div>`, 'dim');
}

function showPause() {
  showOverlay(`<div class="card"><h2>Пауза</h2><p class="joke">${TX.pick(TX.FLAVOR)}</p>
    <div class="menubtns">
      <button class="btn big" data-act="resume">▶️ Продовжити</button>
      <button class="btn big sec" data-act="saves">💾 Зберегти / завантажити</button>
      <button class="btn big sec" data-act="help">❓ Як грати</button>
      <button class="btn big sec" data-act="quit">🚪 Вийти в меню (автозбереження)</button>
    </div></div>`, 'dim');
}

function fmtAgo(ts) {
  if (!ts) return '';
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'щойно';
  if (m < 60) return m + ' хв тому';
  const h = Math.round(m / 60); if (h < 24) return h + ' год тому';
  const d = new Date(ts); return d.toLocaleDateString('uk-UA') + ' ' + d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
}

// Екран збережень: з гри можна і зберегти, і завантажити; з меню — лише завантажити.
function showSaves() {
  const inGame = !!(S.game && !S.game.over);
  const name = SV.playerName();
  const rows = SV.SLOTS.map(sl => {
    const m = SV.slotMeta(sl.id);
    const info = m ? `<b>${m.missionName || 'Гра'}</b><small>${m.t ? '⏱ ' + Math.floor(m.t / 60) + ' хв гри · ' : ''}${m.peasants != null ? '🧑‍🌾 ' + m.peasants + ' · ' : ''}${fmtAgo(m.at)}</small>` : '<i class="empty">порожньо</i>';
    return `<div class="slot"><div class="slot-n">${sl.auto ? '🔄' : '💾'} ${sl.name}</div><div class="slot-i">${info}</div><div class="slot-b">
      ${inGame && !sl.auto ? `<button class="btn sm" data-act="slot-save" data-id="${sl.id}">Зберегти${m ? ' поверх' : ''}</button>` : ''}
      ${m ? `<button class="btn sm sec" data-act="slot-load" data-id="${sl.id}">Завантажити</button>` : ''}
      ${m && !sl.auto ? `<button class="btn sm sec" data-act="slot-del" data-id="${sl.id}" title="Видалити">🗑</button>` : ''}
    </div></div>`;
  }).join('');
  showOverlay(`<div class="card wide saves"><h2>💾 Збереження</h2>
    <div class="who">👩‍✈️ Гравчиня: <b>${name || 'Ксена Воїн'}</b> <button class="btn sm sec" data-act="set-name">✏️ Змінити</button></div>
    <p class="sm">Збереження живуть на цьому пристрої (у цьому браузері). Гра сама зберігається кожні 30 секунд і при згортанні.</p>
    <div class="slots">${rows}</div>
    <div class="row2"><button class="btn sec" data-act="export">📤 Перенести на інший пристрій</button>
      <button class="btn sec" data-act="import">📥 Відкрити файл збереження</button></div>
    <div class="cloud">${SY.syncUrl() ? `<div class="cloud-h">☁️ Домашній сервер <small id="cloud-st">перевіряю…</small></div>
      <div class="row2"><button class="btn sec" data-act="sync-up">⬆️ Відправити на сервер</button>
      <button class="btn sec" data-act="sync-down">⬇️ Забрати з сервера</button></div>
      <button class="btn sm sec" data-act="sync-cfg">⚙️ Адреса сервера</button>`
      : `<button class="btn sm sec" data-act="sync-cfg">☁️ Підключити домашній сервер</button>`}</div>
    <div class="btns"><button class="btn big" data-act="${inGame ? 'pause' : 'menu'}">← Назад</button></div></div>`, 'dim');
  if (SY.syncUrl()) refreshCloud();
}
async function refreshCloud() {
  const el = () => document.getElementById('cloud-st');
  try {
    const i = await SY.serverInfo();
    if (el()) el().textContent = i ? 'там збереження ' + fmtAgo(i.at) + (i.name ? ' · ' + i.name : '') : 'там поки порожньо';
  } catch (e) { if (el()) el().textContent = 'недоступний (Tailscale вимкнено?)'; }
}
async function syncUp() {
  if (S.game && !S.game.over) S.api.save();
  toast('Відправляю на сервер…');
  try { await SY.upload(); toast('☁️ Збереження на сервері! Потужно.'); refreshCloud(); }
  catch (e) { toast(e.message, 'warn'); }
}
async function syncDown() {
  let i;
  try { i = await SY.serverInfo(); } catch (e) { return toast(e.message, 'warn'); }
  if (!i) return toast('На сервері ще немає збережень', 'warn');
  if (!confirm('Забрати збереження з сервера (' + fmtAgo(i.at) + ')? Збереження на цьому пристрої буде замінено.')) return;
  try { const r = await SY.download(); toast('⬇️ Забрано! Записів: ' + r.n + '. Елкі-палкі, працює.'); showSaves(); }
  catch (e) { toast(e.message, 'warn'); }
}
function syncCfg() {
  const u = prompt('Адреса домашнього сервера (https://…). Порожньо — відключити.', SY.syncUrl());
  if (u == null) return;
  try { SY.setSyncUrl(u); toast(u.trim() ? '☁️ Сервер підключено' : 'Сервер відключено'); } catch (e) { toast(e.message, 'warn'); }
  showSaves();
}

async function exportSaves() {
  const data = SV.exportAll();
  const fname = 'bez-svitla-' + (SV.playerName() || 'save').replace(/[^\p{L}\d]+/gu, '_') + '-' + new Date().toISOString().slice(0, 10) + '.json';
  const blob = new Blob([data], { type: 'application/json' });
  try {
    const file = new File([blob], fname, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Без світла — збереження' }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast('Файл збереження завантажено. Відкрий його на іншому пристрої через «📥 Відкрити файл».');
}
function importSaves() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try { const n = SV.importAll(String(r.result)); toast('Перенесено! Записів: ' + n + '. Тендер чесний, без відкатів.'); showSaves(); }
      catch (e) { toast((e && e.message) || 'Файл не підходить', 'warn'); }
    };
    r.readAsText(f);
  };
  inp.click();
}
function askName() {
  const cur = SV.playerName();
  const n = prompt('Як звати Главнокомандуючу?', cur || 'Ксена');
  if (n != null && n.trim()) { SV.setPlayerName(n.trim()); toast('Вітаємо, ' + n.trim() + '! Так!'); }
}

function showIntro(g) {
  const m = missions.getMission(g.mission?.id);
  showOverlay(`<div class="card wide"><div class="kicker">${m.free ? 'Вільна гра' : 'Місія'}</div><h2>${m.name}</h2>${m.city ? `<div class="city-tag">📍 ${m.city}</div>` : ''}
    <p class="story">${m.intro.replace(/\n\n?/g, '<br><br>')}</p>
    <div class="goal">🎯 <b>Мета:</b> ${m.goalText}</div>
    <div class="tip">💡 ${TX.pick(TX.TIPS)}</div>
    <div class="btns"><button class="btn big" data-act="start">Поїхали!</button></div></div>`, 'dim');
}

function showEnd(result, afterOutro) {
  const g = S.game; if (!g) return;
  S.endShown = true;
  const m = missions.getMission(g.mission?.id);
  const idx = campaign().findIndex(x => x.id === m.id);
  const next = result === 'win' ? campaign()[idx + 1] : null;
  const first = !getProg().done[m.id];
  if (result === 'win' && idx >= 0) setDone(m.id);
  if (result === 'win' && !afterOutro && first && Array.isArray(m.outro) && m.outro.length) {
    story.play(m.outro, () => { if (S.game === g) showEnd(result, true); });
    return;
  }
  const stats = `⏱ ${TX.fmtTime(g.t)} · 🧑‍🌾 ${g.pop.peasants} · 🪙 ${Math.floor(g.stock.hrechka || 0)}`;
  const body = result === 'win'
    ? `<h2 class="win">🏆 Перемога!</h2><p class="story">${TX.pick(TX.WIN_LINES)}</p>${next ? `<p class="goal">Відкрито: «${next.name}»</p>` : (idx >= 0 ? `<p class="goal">Кампанію пройдено. ${HERO} довела: світла ще немає, зате є гречка, вила і характер (і Корольов пишається).</p>` : '')}`
    : `<h2 class="lose">💀 Поразка</h2><p class="story">${TX.pick(TX.LOSE_LINES)}</p>`;
  showOverlay(`<div class="card"><div class="kicker">${m.name}</div>${body}<div class="stats">${stats}</div>
    <div class="btns col">
      ${next ? `<button class="btn big" data-act="mission" data-id="${next.id}">Наступна місія →</button>` : ''}
      <button class="btn ${next ? 'sec' : 'big'}" data-act="retry" data-id="${m.id}">${result === 'win' ? 'Зіграти ще раз' : 'Спробувати ще'}</button>
      <button class="btn sec" data-act="endmenu">До меню</button>
    </div></div>`, 'dim');
}

// ---------- життєвий цикл ----------
export function onGameStart(game) {
  if (S.dlg) closeDialog();
  S.game = game; S.wasOver = false; S.selB = null; S.demolish = false; S.preview = null; S.endShown = false; S.pausedBy = false;
  S.tab = 'hutir'; S.htmlCache = {};
  game.ui = game.ui || { mode: 'none', buildType: null };
  game.ui.mode = 'none'; game.ui.buildType = null; game.ui.selB = null; game.selection = [];
  if (S.stopBg) { S.stopBg(); S.stopBg = null; }
  els.overlay.className = 'hidden'; els.overlay.innerHTML = ''; S.overlay = null;
  els.hud.classList.remove('hidden'); els.mood.classList.add('hidden');
  renderBuildList();
  if (game.t < 1 && !game.over) {
    game.paused = true; S.pausedBy = true;
    const m = missions.getMission(game.mission?.id);
    const sl = m && !m.free && Array.isArray(m.story) && m.story.length && !seenStory(m.id) ? m.story : null;
    if (sl) { markSeen(m.id); story.play(sl, () => { if (S.game === game && !S.overlay) showIntro(game); }); }
    else showIntro(game);
    S.pausedBy = true;
  } else game.paused = false;
  game.log(TX.pick(TX.FLAVOR), 'info');
}
export function onQuit() {
  if (S.dlg) closeDialog();
  S.game = null; S.selB = null; els.hud.classList.add('hidden'); S.htmlCache = {};
  if (S.wasOver) { SV.deleteSlot(SAVE_KEY); S.wasOver = false; }
  showMenu();
}
export function onGameOver(game, result) { if (!S.endShown) { S.game = game; showEnd(result); } }

// ---------- кліки по DOM ----------
function onClick(e) {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const a = t.dataset.act, g = S.game;
  switch (a) {
    case 'campaign': return openCampaign();
    case 'prologue': return playPrologue();
    case 'diff': { setDifficulty(getDifficulty() === 'easy' ? 'normal' : 'easy'); return showMenu(); }
    case 'bag': els.mood.classList.add('hidden'); els.bag.classList.toggle('hidden'); return;
    case 'menu': return showMenu();
    case 'help': return showHelp();
    case 'free': return S.api.startMission('free');
    case 'continue': if (!S.api.loadSaved()) toast('Збереження не знайдено'); return;
    case 'saves': return showSaves();
    case 'layout': { const order = ['auto', 'phone', 'tablet']; const n = order[(order.indexOf(layoutPref()) + 1) % 3]; try { localStorage.setItem(LAYOUT_KEY, n); } catch (e) {} applyLayout(); return showMenu(); }
    case 'drawer': els.botcol.classList.toggle('open'); els.mood.classList.add('hidden'); els.bag.classList.add('hidden'); return;
    case 'speedcyc': { if (!g) return; if (g.paused) { g.paused = false; g.speed = 1; } else g.speed = g.speed >= 3 ? 1 : g.speed + 1; return; }
    case 'slot-load': {
      if (S.game && !S.game.over) S.api.save(); // поточну гру — в автозбереження
      S.pausedBy = false; closeOverlay();
      if (!S.api.loadSaved(t.dataset.id)) toast('Не вдалося завантажити', 'warn'); else toast('Завантажено. Продовжуємо будувати державу!');
      return;
    }
    case 'slot-save': { if (S.api.save(t.dataset.id)) { toast('Збережено! 💾'); showSaves(); } else toast('Не вдалося зберегти — забагато місця зайнято', 'warn'); return; }
    case 'slot-del': { if (confirm('Видалити це збереження? Повернути не вийде.')) { SV.deleteSlot(t.dataset.id); showSaves(); } return; }
    case 'set-name': askName(); return showSaves();
    case 'export': return exportSaves();
    case 'import': return importSaves();
    case 'sync-up': return syncUp();
    case 'sync-down': return syncDown();
    case 'sync-cfg': return syncCfg();
    case 'mission': return S.api.startMission(t.dataset.id);
    case 'retry': return S.api.startMission(t.dataset.id);
    case 'start': { closeOverlay(); if (g) { g.paused = false; S.pausedBy = false; } return; }
    case 'resume': return closeOverlay();
    case 'pause': return showPause();
    case 'quit': S.pausedBy = false; S.wasOver = false; return S.api.quitToMenu();
    case 'endmenu': S.wasOver = true; S.pausedBy = false; return S.api.quitToMenu();
  }
  if (!g) return;
  switch (a) {
    case 'speed': { const v = +t.dataset.v; if (v === 0) g.paused = true; else { g.paused = false; g.speed = v; } return; }
    case 'tracker': S.trackerOpen = !S.trackerOpen; return;
    case 'mood': els.bag.classList.add('hidden'); els.mood.classList.toggle('hidden'); return;
    case 'tab': S.tab = t.dataset.id; return renderBuildList();
    case 'build': return pickBuild(t.dataset.id);
    case 'demolish': return toggleDemolish();
    case 'army': return selectAllArmy();
    case 'cancel': return cancelMode();
    case 'confirm': if (S.preview && g.ui.buildType) { tryPlace(g.ui.buildType, S.preview); } return;
    case 'close': return closeInfo();
    case 'razing': { const b = world.getBuilding(g, S.selB); if (b) doDemolish(b); return; }
    case 'tax-': case 'tax+': { const lv = (g.pop.tax ?? 0) + (a === 'tax+' ? 1 : -1); if (lv >= -2 && lv <= 3) fn(population, 'setTax')?.(g, lv); return; }
    case 'rat-': case 'rat+': { const lv = (g.pop.ration ?? 2) + (a === 'rat+' ? 1 : -1); if (lv >= 0 && lv <= 3) fn(population, 'setRation')?.(g, lv); return; }
    case 'hire': return doHire(t.dataset.t);
    case 'qty': S.qty = +t.dataset.n; return;
    case 'trade': return doTrade(t.dataset.r, t.dataset.k);
  }
}

function onKey(e) {
  const g = S.game; if (!g || story.isPlaying()) return;
  if (S.dlg) { if (e.key === ' ' || '123'.includes(e.key) || e.key === 'Escape') e.preventDefault(); return; }
  if (e.key === 'Escape') { cancelMode(); closeInfo(); els.mood.classList.add('hidden'); els.bag.classList.add('hidden'); }
  else if (e.key === ' ' && !S.overlay) { g.paused = !g.paused; e.preventDefault(); }
  else if (!S.overlay && '123'.includes(e.key) && e.key) { g.paused = false; g.speed = +e.key; }
}

// ---------- будівництво ----------
function renderBuildList() {
  const g = S.game;
  els.tabs.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.id === S.tab));
  bcardRefs.length = 0;
  const items = Object.entries(BUILDINGS).filter(([, d]) => d.category === S.tab);
  els.blist.innerHTML = items.map(([id, d]) => `<button class="bcard" data-act="build" data-id="${id}" title="${d.desc || ''}">
      <span class="bi">${TX.BUILDING_ICONS[id] || '🏠'}</span><span class="bn">${d.name}</span><span class="bc"></span></button>`).join('');
  [...els.blist.children].forEach((el, i) => bcardRefs.push({ el, id: items[i][0], cost: el.querySelector('.bc'), key: '' }));
  refreshBuildList();
  els.blist.scrollLeft = 0;
}
function refreshBuildList() {
  const g = S.game; if (!g) return;
  for (const r of bcardRefs) {
    const def = BUILDINGS[r.id];
    const ok = world.canAfford(g, r.id);
    const key = (ok ? '1' : '0') + (g.ui.buildType === r.id && g.ui.mode === 'build' ? 'S' : '') + Object.keys(def.cost || {}).map(k => k + Math.floor(g.stock[k] || 0)).join();
    if (key === r.key) continue;
    r.key = key;
    r.el.classList.toggle('poor', !ok);
    r.el.classList.toggle('sel', g.ui.buildType === r.id && g.ui.mode === 'build');
    r.cost.innerHTML = costHTML(def.cost, g);
  }
}
function pickBuild(id) {
  const g = S.game;
  if (g.ui.mode === 'build' && g.ui.buildType === id) return cancelMode();
  g.selection = []; S.demolish = false; closeInfo(false);
  g.ui.mode = 'build'; g.ui.buildType = id; S.preview = null;
  if (isPhone()) els.botcol.classList.remove('open');
  const def = BUILDINGS[id];
  if (!world.canAfford(g, id)) toast(lackText(def.cost, g) + ' (можна подивитись, де поставити)', 'warn');
  else if (def.wall) toast('Веди пальцем по карті, щоб малювати.', 'info');
  else if (S.lastPtr !== 'mouse' && !S.hintShown) { S.hintShown = true; toast('Тапни на карті — побачиш привид. Тапни ще раз — збудуємо.', 'info'); }
}
function cancelMode() {
  const g = S.game; if (!g) return;
  g.ui.mode = 'none'; g.ui.buildType = null; S.preview = null; S.demolish = false; g.selection = [];
}
function toggleDemolish() {
  const g = S.game;
  const on = !S.demolish; cancelMode(); closeInfo(false); S.demolish = on;
  if (on) toast('Тапни на свою будівлю, щоб знести.', 'info');
}
function tryPlace(type, o) {
  const g = S.game, def = BUILDINGS[type];
  if (!world.canPlace(g, type, o.x, o.y)) {
    toast(def.needsTerrain === 'rock' ? 'Каменоломню ставлять на скелі.' : 'Тут не можна будувати.', 'warn'); return false;
  }
  if (!world.canAfford(g, type)) { toast(lackText(def.cost, g), 'warn'); return false; }
  const b = world.placeBuilding(g, type, o.x, o.y);
  if (!b) { toast('Не вдалося побудувати.', 'warn'); return false; }
  S.preview = null; render.hover.visible = S.lastPtr === 'mouse';
  g.fx.push({ kind: 'text', x: o.x + def.w / 2, y: o.y, text: '🔨', color: '#fff', t: 0, dur: 0.9 });
  refreshBuildList();
  return true;
}
function tapBuild(tile) {
  const g = S.game, type = g.ui.buildType, def = BUILDINGS[type];
  if (def.wall) { placeWallAt(tile.x, tile.y, true); return; }
  const o = render.ghostOrigin(type, tile.x, tile.y);
  if (S.lastPtr === 'mouse') { tryPlace(type, o); return; }
  const p = S.preview;
  if (p && tile.x >= p.x && tile.x < p.x + def.w && tile.y >= p.y && tile.y < p.y + def.h) { tryPlace(type, p); return; }
  S.preview = { x: o.x, y: o.y, hx: tile.x, hy: tile.y };
  render.hover.x = tile.x; render.hover.y = tile.y; render.hover.visible = true;
  setTimeout(() => { if (S.preview) render.hover.visible = true; }, 0);
}
function placeWallAt(x, y, loud) {
  const g = S.game, type = g.ui.buildType;
  if (!world.canPlace(g, type, x, y)) return;
  if (!world.canAfford(g, type)) { if (loud || !S.paintWarn) { toast(lackText(BUILDINGS[type].cost, g), 'warn'); S.paintWarn = 1; } return; }
  world.placeBuilding(g, type, x, y);
}
function onPaint(tile) {
  const g = S.game; if (!g || g.ui.mode !== 'build' || !BUILDINGS[g.ui.buildType]?.wall || S.overlay) return;
  const p = S.paintLast;
  if (!p) placeWallAt(tile.x, tile.y, true);
  else { // лінія Брезенхема між попередньою і поточною клітинками
    let x = p.x, y = p.y; const dx = Math.abs(tile.x - x), dy = Math.abs(tile.y - y), sx = x < tile.x ? 1 : -1, sy = y < tile.y ? 1 : -1;
    let err = dx - dy, n = 0;
    while (n++ < 200) {
      if (x !== p.x || y !== p.y) placeWallAt(x, y, false);
      if (x === tile.x && y === tile.y) break;
      const e2 = 2 * err; if (e2 > -dy) { err -= dy; x += sx; } if (e2 < dx) { err += dx; y += sy; }
    }
  }
  S.paintLast = { x: tile.x, y: tile.y };
}

function doDemolish(b) {
  const g = S.game;
  if (b.type === 'keep') { toast('Ставку Главнокомандуючої зносити не можна. Тут ще люди живуть.', 'warn'); return; }
  if (b.owner !== 'player') return;
  const name = BUILDINGS[b.type].name;
  if (fn(economy, 'demolish')) economy.demolish(g, b); else world.removeBuilding(g, b);
  toast('Знесено: ' + name, 'info');
  if (S.selB === b.id) closeInfo();
}
function tapDemolish(tile) {
  const b = world.buildingAt(S.game, tile.x, tile.y);
  if (b) doDemolish(b);
}

// ---------- тапи по карті ----------
function unitAt(g, fx, fy, pred) {
  let best = null, bd = 0.85;
  for (const u of g.units) {
    if (u.hidden || u.dead || !pred(u)) continue;
    const d = Math.hypot(u.x - fx, u.y - 0.2 - fy);
    if (d < bd) { bd = d; best = u; }
  }
  return best;
}
function setSelection(g, ids) { g.selection = ids; g.ui.mode = ids.length ? 'command' : 'none'; if (ids.length) { closeInfo(false); S.demolish = false; } }

function onTap(tile, sx, sy) {
  const g = S.game; if (!g || g.over || S.overlay) return;
  els.mood.classList.add('hidden'); els.bag.classList.add('hidden');
  if (g.ui.mode === 'build' && g.ui.buildType) return tapBuild(tile);
  if (S.demolish) return tapDemolish(tile);
  const enemyU = unitAt(g, tile.fx, tile.fy, u => u.owner !== 'player');
  const myU = unitAt(g, tile.fx, tile.fy, isMil);
  const bld = world.buildingAt(g, tile.x, tile.y);
  if (g.selection.length) {
    if (enemyU) return order('attack', { unit: enemyU }, enemyU.x, enemyU.y);
    if (bld && bld.owner !== 'player') return order('attack', { building: bld }, bld.x + bld.w / 2, bld.y + bld.h / 2);
    if (myU) return setSelection(g, [myU.id]);
    if (bld) { setSelection(g, []); return openInfo(bld); }
    return orderMove(tile);
  }
  if (myU) return setSelection(g, [myU.id]);
  if (enemyU) { toast(`${TX.UNIT_ICONS[enemyU.type] || '⚔️'} ${UNITS[enemyU.type]?.name || 'Ворог'} — ❤️ ${Math.ceil(enemyU.hp)}/${enemyU.maxHp}`, 'info'); return; }
  const pu = unitAt(g, tile.fx, tile.fy, u => u.owner === 'player');
  if (pu && !bld) { toast(`${TX.UNIT_ICONS[pu.type] || ''} ${UNITS[pu.type]?.name || ''}${pu.carry?.n ? ' (несе ' + (RESOURCES[pu.carry.res]?.icon || '') + pu.carry.n + ')' : ''}`, 'info'); return; }
  if (bld) return openInfo(bld);
  closeInfo();
}
function order(kind, target, tx, ty) {
  const g = S.game, ids = g.selection.slice();
  const f = kind === 'attack' ? fn(combat, 'commandAttack') : fn(combat, 'commandMove');
  if (!f) { toast('Військо ще не готове до наказів.', 'warn'); return; }
  if (kind === 'attack') f(g, ids, target); else f(g, ids, tx, ty);
  g.fx.push({ kind: 'text', x: tx, y: ty, text: kind === 'attack' ? '⚔️' : '📍', color: '#fff', t: 0, dur: 0.8 });
}
function orderMove(tile) {
  const g = S.game, f = fn(combat, 'commandMove');
  if (!f) { toast('Військо ще не готове до наказів.', 'warn'); return; }
  f(g, g.selection.slice(), tile.x, tile.y);
  g.fx.push({ kind: 'text', x: tile.x + 0.5, y: tile.y + 0.5, text: '📍', color: '#fff', t: 0, dur: 0.8 });
}
function onRightClick(tile) {
  const g = S.game; if (!g || g.over || S.overlay) return;
  if (g.ui.mode === 'build' || S.demolish) { cancelMode(); return; }
  if (!g.selection.length) return;
  const enemyU = unitAt(g, tile.fx, tile.fy, u => u.owner !== 'player');
  const bld = world.buildingAt(g, tile.x, tile.y);
  if (enemyU) order('attack', { unit: enemyU }, enemyU.x, enemyU.y);
  else if (bld && bld.owner !== 'player') order('attack', { building: bld }, bld.x + bld.w / 2, bld.y + bld.h / 2);
  else orderMove(tile);
}
function onSelectRect(x0, y0, x1, y1) {
  const g = S.game; if (!g || S.overlay) return;
  const a = render.screenToTile(Math.min(x0, x1), Math.min(y0, y1)), b = render.screenToTile(Math.max(x0, x1), Math.max(y0, y1));
  const ids = g.units.filter(u => isMil(u) && !u.hidden && u.x >= a.fx && u.x <= b.fx && u.y >= a.fy && u.y <= b.fy).map(u => u.id);
  if (ids.length) { cancelModeKeep(); setSelection(g, ids); }
}
function cancelModeKeep() { const g = S.game; g.ui.buildType = null; S.preview = null; S.demolish = false; }
function selectAllArmy() {
  const g = S.game;
  const ids = g.units.filter(isMil).map(u => u.id);
  if (!ids.length) { toast('Війська ще немає. Збудуй Січ і найми бійців.', 'warn'); return; }
  cancelModeKeep(); setSelection(g, ids);
  toast(`Вибрано воїнів: ${ids.length}. Тапни на землю — йти, на ворога — бити.`, 'info');
}

// ---------- панель будівлі ----------
function openInfo(b) { S.selB = b.id; S.game.ui.selB = b.id; S.htmlCache.side = ''; els.mood.classList.add('hidden'); }
function closeInfo(clear = true) {
  S.selB = null; if (S.game) S.game.ui.selB = null; els.side.classList.add('hidden'); S.htmlCache.side = '';
}
function doHire(type) {
  const g = S.game, f = fn(combat, 'hire');
  if (!f) { toast('Найм поки недоступний.', 'warn'); return; }
  const r = f(g, type);
  if (r === true) toast(`Найнято: ${UNITS[type].name}`, 'good');
  else toast(typeof r === 'string' ? r : 'Не вдалося найняти.', 'warn');
}
function doTrade(res, kind) {
  const g = S.game, f = fn(economy, 'trade');
  if (!f) { toast('Базар поки зачинено.', 'warn'); return; }
  const ok = f(g, res, S.qty, kind);
  if (!ok) toast(kind === 'buy' ? 'Не вистачає гречки (або місця на складі).' : 'Немає стільки на продаж.', 'warn');
}

function moodHTML(g) {
  const rows = fn(population, 'getMoodBreakdown')?.(g) || [];
  if (!rows.length) return '<div class="sm">Настрій складається з їжі, податків і самогону.</div>';
  return rows.map(r => `<div class="mrow2"><span>${r.label}</span><b class="${r.value < 0 ? 'neg' : 'pos'}">${signed(r.value)}</b></div>`).join('');
}

function stepper(act, title, name, sub) {
  return `<div class="stepper"><div class="st-t">${title}</div><div class="srow"><button class="sb" data-act="${act}-">−</button>
    <div class="mid"><b>${name}</b><small>${sub}</small></div><button class="sb" data-act="${act}+">＋</button></div></div>`;
}

function infoHTML(g, b) {
  const def = BUILDINGS[b.type], mine = b.owner === 'player';
  const pct = Math.max(0, Math.min(100, b.hp / b.maxHp * 100));
  let h = `<div class="ph"><span class="pt">${TX.BUILDING_ICONS[b.type] || ''} ${def.name}${mine ? '' : ' <em>(ворожа)</em>'}</span><button class="x" data-act="close">✕</button></div>`;
  h += `<div class="pd">${def.desc || ''}</div>`;
  h += `<div class="bar ${pct < 35 ? 'red' : ''}"><i style="width:${pct}%"></i></div><div class="sm">❤️ ${Math.ceil(b.hp)} / ${b.maxHp}</div>`;
  if (!mine) return h;
  if (def.workers) h += `<div class="sm">👷 Працівники: <b>${b.workers?.length || 0}/${def.workers}</b></div>`;
  if (def.housing) h += `<div class="sm">🏠 Місць: <b>${def.housing}</b> · селян: ${g.pop.peasants}/${g.pop.housing}</div>`;
  const st = fn(economy, 'buildingStatus')?.(g, b);
  if (st) h += `<div class="status">${st}</div>`;

  if (b.type === 'keep') {
    const tl = TAX_LEVELS.find(l => l.level === (g.pop.tax ?? 0)) || TAX_LEVELS[2];
    const rl = RATIONS.find(l => l.level === (g.pop.ration ?? 2)) || RATIONS[2];
    h += stepper('tax', '🪙 Податки', tl.name, `${tl.perPeasant >= 0 ? '+' : ''}${tl.perPeasant} гречки/селянина · настрій ${signed(tl.mood)}`);
    h += stepper('rat', '🍽️ Пайки', rl.name, `їжа ×${rl.eat} · настрій ${signed(rl.mood)}`);
    const food = fn(population, 'foodTotal')?.(g);
    if (food != null) h += `<div class="sm">🍞 Їжі разом: <b>${Math.floor(food)}</b></div>`;
    h += `<div class="st-t">Настрій: ${Math.round(g.pop.popularity)}%</div>` + moodHTML(g);
  }
  if (b.type === 'barracks') {
    const army = g.units.filter(isMil).length;
    h += `<div class="st-t">Найняти (військо: ${army})</div><div class="hires">` +
      ['vylonosets', 'luchnyk', 'kozak'].map(t => `<button class="hire" data-act="hire" data-t="${t}"><span class="bi">${TX.UNIT_ICONS[t]}</span><b>${UNITS[t].name}</b><small>${costHTML(UNITS[t].hire, g)}</small></button>`).join('') +
      `</div><div class="sm">Потрібен вільний селянин.</div>`;
  }
  if (b.type === 'market') {
    const P = economy.PRICES;
    h += `<div class="st-t">Базар · кількість:</div><div class="qty">` +
      [1, 5, 10, 50].map(n => `<button class="qb ${S.qty === n ? 'on' : ''}" data-act="qty" data-n="${n}">${n}</button>`).join('') + `</div>`;
    if (P && typeof P === 'object') {
      h += `<div class="sm">🪙 У тебе: <b>${Math.floor(g.stock.hrechka || 0)}</b></div><div class="trade">`;
      for (const [r, p] of Object.entries(P)) {
        if (r === 'hrechka') continue;
        h += `<div class="trow"><span class="tn">${RESOURCES[r]?.icon || ''} ${RESOURCES[r]?.name || r} <small>${Math.floor(g.stock[r] || 0)}</small></span>
          <button class="tb buy" data-act="trade" data-r="${r}" data-k="buy">Купити ${(p.buy * S.qty).toFixed(p.buy < 1 ? 1 : 0).replace('.0', '')}🪙</button>
          <button class="tb sell" data-act="trade" data-r="${r}" data-k="sell">Продати ${(p.sell * S.qty).toFixed(p.sell < 1 ? 1 : 0).replace('.0', '')}🪙</button></div>`;
      }
      h += `</div>`;
    } else h += `<div class="sm">Торгівля ще налаштовується.</div>`;
  }
  const kind = { store: 'store', granary: 'granary', armory: 'armory' }[b.type];
  if (kind) {
    const rs = Object.keys(STORAGE_OF).filter(r => STORAGE_OF[r] === kind);
    h += `<div class="st-t">На складах:</div><div class="goods">${rs.map(r => `<span class="chip"><i>${RESOURCES[r].icon}</i><b>${Math.floor(g.stock[r] || 0)}</b></span>`).join('')}</div>`;
  }
  if (b.type !== 'keep' && b.type !== 'campfire') h += `<button class="btn sec danger" data-act="razing">🔨 Знести</button>`;
  return h;
}

// ---------- щотиковий апдейт ----------
export function update(game) {
  if (!game) return;
  if (S.game !== game) S.game = game;
  if (game.over && !S.endShown) { S.wasOver = true; showEnd(game.over); }
  if (game.over) S.wasOver = true;
  // привид на дотик
  if (S.preview) {
    if (game.ui.mode === 'build') { render.hover.x = S.preview.hx; render.hover.y = S.preview.hy; render.hover.visible = true; }
    else S.preview = null;
  }
  if (game.ui.mode === 'command' && !game.selection.length) game.ui.mode = 'none';
  const now = performance.now();
  if (now - S.lastTick < 200) return;
  S.lastTick = now;
  tick(game);
}

function tick(g) {
  if (els.hud.classList.contains('hidden')) return;
  // ресурси
  for (const c of chipEls) { const v = Math.floor(c.r === 'food' ? (g.stock.bread || 0) + (g.stock.potato || 0) + (g.stock.salo || 0) : (g.stock[c.r] || 0)); if (v !== c.v) { c.v = v; c.e.textContent = v; } }
  // настрій
  const pop = g.pop.popularity ?? 60, pr = Math.round(pop);
  const face = pop < 25 ? '😡' : pop < 45 ? '😠' : pop < 60 ? '😐' : pop < 80 ? '🙂' : '😄';
  setHTML(els.chipPop, `<i>${face}</i><b class="${pop < 40 ? 'neg' : pop >= 60 ? 'pos' : ''}">${pr}%</b>`, 'pop');
  const idle = g.pop.idle || 0;
  setHTML(els.chipPeas, `<i>🧑‍🌾</i><b>${g.pop.peasants}/${g.pop.housing}</b>${idle ? `<small title="Безробітні">💤${idle}</small>` : ''}`, 'peas');
  // хвилі
  const w = fn(ai, 'nextWaveInfo')?.(g);
  const wave = w ? `<span class="${w.inSec < 30 ? 'warn' : ''}"><i>⚔️</i><b>${TX.fmtTime(w.inSec)}</b> <small class="wn">${w.factionName || ''}${w.count ? ' ×' + w.count : ''}</small></span>` : '<i>☮️</i><small>тихо</small>';
  setHTML(els.chipWave, wave, 'wave');
  // швидкість
  els.speed.querySelectorAll('.sp').forEach(b => { const v = +b.dataset.v; b.classList.toggle('on', v === 0 ? g.paused : (!g.paused && g.speed === v)); });
  { const c = els.speed.querySelector('.sp-cyc'); const lbl = g.paused ? '▶' : g.speed + '×'; if (c && c.textContent !== lbl) { c.textContent = lbl; c.classList.toggle('on', !g.paused && g.speed > 1); } }
  // трекер цілей
  const m = missions.getMission(g.mission?.id);
  const prog = (m.progress ? m.progress(g) : []) || [];
  if (!prog.length) setHTML(els.tracker, '', 'trk');
  else setHTML(els.tracker, `<div class="th">🎯 ${m.name} ${S.trackerOpen ? '▾' : '▸'}</div>` + (S.trackerOpen ? prog.map(p => {
    const f = Math.max(0, Math.min(1, p.cur / (p.max || 1)));
    return `<div class="gl"><span>${p.label}</span><b>${Math.floor(p.cur)}/${p.max}</b><div class="bar ${f >= 1 ? 'done' : ''}"><i style="width:${f * 100}%"></i></div></div>`;
  }).join('') : ''), 'trk');
  // повідомлення
  const recent = g.msgs.filter(x => g.t - x.t < 14).slice(-4);
  setHTML(els.feed, recent.map(x => `<div class="msg ${x.kind || 'info'}" style="opacity:${Math.max(0.15, Math.min(1, (14 - (g.t - x.t)) / 5))}">${x.text}</div>`).join(''), 'feed');
  // режими, панель знизу
  refreshBuildList();
  const bt = g.ui.buildType, bdef = bt && BUILDINGS[bt];
  let mb = '';
  if (g.ui.mode === 'build' && bdef) {
    const touch = S.lastPtr !== 'mouse';
    mb = `<span class="mi">${TX.BUILDING_ICONS[bt]} <b>${bdef.name}</b> ${costHTML(bdef.cost, g)}</span><span class="mh">${bdef.wall ? 'Веди пальцем по карті' : touch ? (S.preview ? 'Тапни ще раз у привиді' : 'Тапни на карті') : 'Клік — збудувати'}</span>` +
      (S.preview ? `<button class="btn ok" data-act="confirm">✔ Поставити</button>` : '') + `<button class="btn sec cx" data-act="cancel">✕ Скасувати</button>`;
  } else if (S.demolish) mb = `<span class="mi">🔨 <b>Знос</b></span><span class="mh">Тапни на свою будівлю</span><button class="btn sec cx" data-act="cancel">✕ Готово</button>`;
  else if (g.selection.length) mb = `<span class="mi">⚔️ <b>Вибрано: ${g.selection.length}</b></span><span class="mh">Тап на землю — йти · на ворога — бити</span><button class="btn sec cx" data-act="cancel">✕ Скасувати</button>`;
  setHTML(els.modebar, mb, 'mode');
  els.modebar.classList.toggle('hidden', !mb);
  const army = g.units.reduce((n, u) => n + (isMil(u) ? 1 : 0), 0);
  const ab = $('#tool-army'); ab.querySelector('b').textContent = army ? army : ''; ab.classList.toggle('off', !army);
  $('#tool-demo').classList.toggle('on', S.demolish);
  // панель будівлі
  if (S.selB) {
    const b = world.getBuilding(g, S.selB);
    if (!b || b.dead) closeInfo();
    else { els.side.classList.remove('hidden'); setHTML(els.side, infoHTML(g, b), 'side'); }
  }
  // настрій (поповер)
  if (!els.mood.classList.contains('hidden')) setHTML(els.mood, `<div class="st-t">Настрій: ${pr}%</div>` + moodHTML(g), 'moodp');
  // відступи для панелей
  const top = Math.ceil(els.topbar.getBoundingClientRect().bottom), bot = els.botcol.offsetHeight;
  els.hud.style.setProperty('--top', top + 'px'); els.hud.style.setProperty('--bot', bot + 'px');
}
