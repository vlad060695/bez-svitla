#!/usr/bin/env python3
"""Сервер синхронізації збережень «Без світла».

Лише стандартна бібліотека Python, без Docker і без залежностей.
Слухає тільки 127.0.0.1; назовні (в мережу Tailscale) його віддає `tailscale serve` з HTTPS.

  GET  /health  -> {"ok": true}
  GET  /save    -> {"at": <ms>, "data": "<json з exportAll()>"} або 404
  PUT  /save    -> зберегти; тіло = JSON з exportAll(); стара версія йде в backups/
"""
import json
import os
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = os.environ.get('BEZ_SYNC_HOST', '127.0.0.1')
PORT = int(os.environ.get('BEZ_SYNC_PORT', '8787'))
DATA_DIR = os.environ.get('BEZ_SYNC_DIR', os.path.expanduser('~/bez-svitla-sync'))
MAX_BODY = 20 * 1024 * 1024
KEEP_BACKUPS = 30
ALLOWED_ORIGINS = {
    'https://vlad060695.github.io',
    'http://localhost:8765', 'http://localhost:8766',
    'http://127.0.0.1:8765', 'http://127.0.0.1:8766',
}
SAVE_FILE = os.path.join(DATA_DIR, 'save.json')
BACKUP_DIR = os.path.join(DATA_DIR, 'backups')


def rotate_backups():
    files = sorted(f for f in os.listdir(BACKUP_DIR) if f.endswith('.json'))
    for f in files[:-KEEP_BACKUPS]:
        try:
            os.remove(os.path.join(BACKUP_DIR, f))
        except OSError:
            pass


class Handler(BaseHTTPRequestHandler):
    server_version = 'BezSvitlaSync/1'

    def log_message(self, fmt, *args):  # тихий лог у journald
        sys.stderr.write('%s %s\n' % (self.command, self.path))

    def cors(self):
        origin = self.headers.get('Origin', '')
        if origin in ALLOWED_ORIGINS:
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.send_header('Access-Control-Allow-Private-Network', 'true')
            self.send_header('Access-Control-Max-Age', '600')

    def reply(self, code, obj=None, raw=None):
        body = raw if raw is not None else json.dumps(obj or {}).encode()
        self.send_response(code)
        self.cors()
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        if self.path == '/health':
            return self.reply(200, {'ok': True})
        if self.path == '/save':
            if not os.path.exists(SAVE_FILE):
                return self.reply(404, {'error': 'немає збереження'})
            with open(SAVE_FILE, 'rb') as f:
                return self.reply(200, raw=f.read())
        self.reply(404, {'error': 'not found'})

    def do_PUT(self):
        if self.path != '/save':
            return self.reply(404, {'error': 'not found'})
        n = int(self.headers.get('Content-Length') or 0)
        if n <= 0 or n > MAX_BODY:
            return self.reply(413, {'error': 'завеликий або порожній запит'})
        text = self.rfile.read(n).decode('utf-8')
        try:
            d = json.loads(text)
            assert isinstance(d, dict) and d.get('app') == 'bez-svitla' and isinstance(d.get('keys'), dict)
        except Exception:
            return self.reply(400, {'error': 'це не збереження «Без світла»'})
        at = int(time.time() * 1000)
        if os.path.exists(SAVE_FILE):
            os.replace(SAVE_FILE, os.path.join(BACKUP_DIR, time.strftime('%Y%m%d-%H%M%S') + '-%03d.json' % (at % 1000)))
            rotate_backups()
        tmp = SAVE_FILE + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump({'at': at, 'data': text}, f, ensure_ascii=False)
        os.replace(tmp, SAVE_FILE)
        self.reply(200, {'ok': True, 'at': at})


def main():
    os.makedirs(BACKUP_DIR, exist_ok=True)
    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    print('bez-svitla sync on http://%s:%d, data in %s' % (HOST, PORT, DATA_DIR), flush=True)
    srv.serve_forever()


if __name__ == '__main__':
    main()
