// Синхронізація збережень через домашній сервер (у мережі Tailscale).
// Адреса сервера не зашита в код (репозиторій публічний): задається один раз
// через посилання ?sync=https://... або кнопкою в екрані збережень.
import * as SV from './state.js';

const URL_KEY = 'bez_svitla_sync_url';
const LAST_KEY = 'bez_svitla_sync_last';

export function syncUrl() { try { return localStorage.getItem(URL_KEY) || ''; } catch (e) { return ''; } }
export function setSyncUrl(u) {
  u = String(u || '').trim().replace(/\/+$/, '');
  if (u && !/^https:\/\//i.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(u)) throw new Error('Адреса має починатися з https://');
  try { if (u) localStorage.setItem(URL_KEY, u); else localStorage.removeItem(URL_KEY); } catch (e) {}
  return u;
}
export function lastSync() { try { return JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); } catch (e) { return null; } }
function setLast(kind, at) { try { localStorage.setItem(LAST_KEY, JSON.stringify({ kind, at })); } catch (e) {} }

// ?sync=... у посиланні — запам'ятати адресу і прибрати параметр з адресного рядка
export function takeUrlParam() {
  try {
    const p = new URLSearchParams(location.search);
    const s = p.get('sync');
    if (!s) return false;
    setSyncUrl(s);
    p.delete('sync');
    const q = p.toString();
    history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
    return true;
  } catch (e) { return false; }
}

async function req(method, path, body, timeoutMs = 8000) {
  const base = syncUrl();
  if (!base) throw new Error('Сервер синхронізації не налаштований');
  const ctl = new AbortController();
  const tm = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(base + path, {
      method, body, signal: ctl.signal, cache: 'no-store', keepalive: method === 'PUT' && body && body.length < 60000,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
    });
    const d = await r.json().catch(() => ({}));
    if (r.status === 404 && path === '/save') return null;
    if (!r.ok) throw new Error(d.error || ('Сервер відповів ' + r.status));
    return d;
  } catch (e) {
    if (e && (e.name === 'AbortError' || e.name === 'TypeError')) throw new Error('Сервер недоступний. Увімкни Tailscale на цьому пристрої.');
    throw e;
  } finally { clearTimeout(tm); }
}

// Що лежить на сервері: { at, name, missions } без розпаковування сейвів у localStorage
export async function serverInfo() {
  const d = await req('GET', '/save');
  if (!d) return null;
  let name = '';
  try { name = JSON.parse(d.data).name || ''; } catch (e) {}
  return { at: d.at, name, data: d.data };
}

export async function upload() {
  const d = await req('PUT', '/save', SV.exportAll(), 20000);
  setLast('up', d.at);
  return d.at;
}

export async function download() {
  const info = await serverInfo();
  if (!info) throw new Error('На сервері ще немає збережень');
  const n = SV.importAll(info.data);
  setLast('down', info.at);
  return { n, at: info.at };
}

// Тихе фонове відвантаження (після автозбереження). Помилки ігноруються — гра працює й без сервера.
let busy = false, lastAuto = 0;
export function autoUpload(force = false) {
  if (!syncUrl() || busy) return;
  const now = Date.now();
  if (!force && now - lastAuto < 120000) return; // не частіше ніж раз на 2 хв
  lastAuto = now; busy = true;
  upload().catch(() => {}).finally(() => { busy = false; });
}
