#!/usr/bin/env python3
import hashlib, hmac, json, os, re, secrets, sqlite3, sys, threading, time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import quote, unquote, urlparse, parse_qs

BASE = os.path.dirname(os.path.abspath(__file__))
STATIC = os.path.realpath(os.path.join(BASE, 'static'))
SEED = os.path.join(BASE, 'seed', 'games.json')
DATA = os.environ.get('DATA_DIR', '/data')
DB_PATH = os.path.join(DATA, 'sharkgames.db')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', '')
COOKIE_SECURE = os.environ.get('COOKIE_SECURE', 'auto')
TRUST_PROXY = os.environ.get('TRUST_PROXY', '0') == '1'
PORT = int(os.environ.get('PORT', '8080'))
MAX_BODY = 2 * 1024 * 1024
MAX_FONT = 1_500_000
MAX_IMAGE = 3 * 1024 * 1024
MAX_IMAGES = 200
SESSION_TTL = 8 * 3600
MIN_PW = 4
ADMIN_ENABLED = len(ADMIN_PASSWORD) >= MIN_PW
PW_DIGEST = hashlib.sha256(ADMIN_PASSWORD.encode()).digest()

ID_RE = re.compile(r'^[a-z0-9][a-z0-9_-]{0,47}$')
COLOR_RE = re.compile(r'^#[0-9a-fA-F]{6}$')
FONT_RE = re.compile(r'^[A-Za-z0-9][A-Za-z0-9 _-]{0,39}$')
URL_RE = re.compile(r'^https://[^\s"\'<>\\]{1,290}$')
IMG_RE = re.compile(r'^assets/[A-Za-z0-9_./-]+\.(png|jpe?g|webp|gif|svg)$', re.I)
IMG_ID_RE = re.compile(r'^[a-f0-9]{16}$')
IMG_REF_RE = re.compile(r'^/img/[a-f0-9]{16}$')
STATUS_RE = re.compile(r'^[a-z0-9 _-]{0,20}$')
COLOR_KEYS = ['base', 'b1', 'b2', 'b3', 'fg', 'mut', 'ac', 'ink']
MAX_THEMES, MAX_GAMES, MAX_FONTS = 40, 300, 10

DEFAULT_THEMES = [
    ('ocean', 'Ocean', '#07131f', '#19c2c9', '#2563eb', '#0ea5a4', '#e8f4f8', '#8fb0c4', '#19c2c9', '#04222a', 0.07),
    ('neon', 'Neon', '#0a0614', '#ff2bd6', '#00e5ff', '#7c3aed', '#f5eaff', '#b7a3d6', '#00e5ff', '#02222a', 0.06),
    ('aurora', 'Aurora', '#06130f', '#34d399', '#38bdf8', '#a78bfa', '#e9fff6', '#8fbfae', '#34d399', '#032016', 0.07),
    ('sunset', 'Sunset', '#170a10', '#fb7185', '#f59e0b', '#c026d3', '#fff0ea', '#d5a99a', '#fb923c', '#2a0f02', 0.07),
    ('light', 'Light', '#eef3f8', '#67e8f9', '#a5b4fc', '#f9a8d4', '#0f2233', '#52677a', '#0e7490', '#ffffff', 0.55),
]
DEFAULT_SETTINGS = {
    'siteTitle': 'hAI.SharkGames', 'kicker': 'Spielesammlung',
    'lead': 'Strategie, Quiz, Shooter und Unterrichtsspiele an einem Ort \u2013 direkt spielen oder den Code zum Selberbauen holen.',
    'defaultTheme': 'ocean', 'fontDisplay': '', 'fontBody': '', 'radius': 18,
    'animations': True, 'themeSwitcher': True,
}

WLOCK = threading.Lock()
SESSIONS = {}
FAILS = {}


class VErr(Exception):
    pass


def db():
    c = sqlite3.connect(DB_PATH, timeout=10)
    c.row_factory = sqlite3.Row
    return c


def sniff_image(b):
    if b[:8] == b'\x89PNG\r\n\x1a\n':
        return 'image/png'
    if b[:3] == b'\xff\xd8\xff':
        return 'image/jpeg'
    if b[:6] in (b'GIF87a', b'GIF89a'):
        return 'image/gif'
    if b[:4] == b'RIFF' and b[8:12] == b'WEBP':
        return 'image/webp'
    return None


def v_str(v, name, mx, req=False):
    if v is None:
        v = ''
    if not isinstance(v, str):
        raise VErr(f'{name}: Text erwartet')
    v = v.strip()
    if len(v) > mx:
        raise VErr(f'{name}: max. {mx} Zeichen')
    if req and not v:
        raise VErr(f'{name}: Pflichtfeld')
    if any(ord(ch) < 32 for ch in v):
        raise VErr(f'{name}: Steuerzeichen nicht erlaubt')
    return v


def v_url(v, name):
    v = v_str(v, name, 300)
    if v and not URL_RE.match(v):
        raise VErr(f'{name}: nur https://-Links erlaubt')
    return v


def v_shot(v, name):
    s = v_str(v, name, 300)
    if s and not (URL_RE.match(s) or IMG_REF_RE.match(s) or (IMG_RE.match(s) and '..' not in s)):
        raise VErr(f'{name}: https-Link, hochgeladenes Bild oder assets/... Pfad')
    return s


def v_id(v, name='id'):
    if not isinstance(v, str) or not ID_RE.match(v):
        raise VErr(f'{name}: nur a-z, 0-9, _ und - (max. 48 Zeichen)')
    return v


def v_theme(d):
    if not isinstance(d, dict):
        raise VErr('Theme: Objekt erwartet')
    out = {'label': v_str(d.get('label'), 'label', 24, True)}
    for k in COLOR_KEYS:
        c = d.get(k)
        if not isinstance(c, str) or not COLOR_RE.match(c):
            raise VErr(f'Farbe {k}: Format #rrggbb erwartet')
        out[k] = c.lower()
    try:
        a = float(d.get('glassAlpha', 0.07))
    except (TypeError, ValueError):
        raise VErr('glassAlpha: Zahl erwartet')
    if not 0.03 <= a <= 0.8:
        raise VErr('glassAlpha: 0.03 bis 0.8')
    out['glassAlpha'] = round(a, 2)
    return out


def v_game(d):
    if not isinstance(d, dict):
        raise VErr('Spiel: Objekt erwartet')
    shot = v_shot(d.get('screenshot'), 'screenshot')
    shots_in = d.get('screenshots') or []
    if not isinstance(shots_in, list) or len(shots_in) > 3:
        raise VErr('screenshots: max. 3 Bilder')
    shots = [s for s in (v_shot(x, 'screenshots') for x in shots_in) if s]
    tech = d.get('tech') or []
    if not isinstance(tech, list) or len(tech) > 8:
        raise VErr('tech: Liste mit max. 8 Eintraegen')
    status = v_str(d.get('status'), 'status', 20).lower()
    if not STATUS_RE.match(status):
        raise VErr('status: ungueltig')
    return {
        'title': v_str(d.get('title'), 'title', 80, True),
        'description': v_str(d.get('description'), 'description', 600),
        'screenshot': shot or (shots[0] if shots else ''),
        'screenshots': shots,
        'repo': v_url(d.get('repo'), 'repo'),
        'play': v_url(d.get('play'), 'play'),
        'apk': v_url(d.get('apk'), 'apk'),
        'genre': v_str(d.get('genre'), 'genre', 30),
        'tech': [v_str(t, 'tech', 24, True) for t in tech],
        'status': status,
    }


def v_settings(d, theme_ids, base):
    if not isinstance(d, dict):
        raise VErr('Einstellungen: Objekt erwartet')
    s = dict(base)
    if 'siteTitle' in d:
        s['siteTitle'] = v_str(d['siteTitle'], 'siteTitle', 60, True)
    if 'kicker' in d:
        s['kicker'] = v_str(d['kicker'], 'kicker', 40)
    if 'lead' in d:
        s['lead'] = v_str(d['lead'], 'lead', 300)
    for k in ('fontDisplay', 'fontBody'):
        if k in d:
            f = v_str(d[k], k, 40)
            if f and not FONT_RE.match(f):
                raise VErr(f'{k}: ungueltiger Schriftname')
            s[k] = f
    if 'radius' in d:
        try:
            r = int(d['radius'])
        except (TypeError, ValueError):
            raise VErr('radius: Zahl erwartet')
        if not 4 <= r <= 32:
            raise VErr('radius: 4 bis 32')
        s['radius'] = r
    for k in ('animations', 'themeSwitcher'):
        if k in d:
            if not isinstance(d[k], bool):
                raise VErr(f'{k}: true/false erwartet')
            s[k] = d[k]
    if 'defaultTheme' in d:
        s['defaultTheme'] = d['defaultTheme']
    if s['defaultTheme'] not in theme_ids:
        s['defaultTheme'] = 'ocean' if 'ocean' in theme_ids else sorted(theme_ids)[0]
    return s


def init_db():
    os.makedirs(DATA, exist_ok=True)
    c = db()
    c.executescript(
        'CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);'
        'CREATE TABLE IF NOT EXISTS themes(id TEXT PRIMARY KEY, data TEXT NOT NULL, pos INTEGER NOT NULL DEFAULT 0);'
        'CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY, data TEXT NOT NULL, pos INTEGER NOT NULL DEFAULT 0);'
        'CREATE TABLE IF NOT EXISTS fonts(name TEXT PRIMARY KEY, data BLOB NOT NULL);'
        'CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL);')
    if not c.execute('SELECT 1 FROM themes').fetchone():
        for i, t in enumerate(DEFAULT_THEMES):
            d = {'label': t[1], **dict(zip(COLOR_KEYS, t[2:10])), 'glassAlpha': t[10]}
            c.execute('INSERT OR IGNORE INTO themes VALUES(?,?,?)', (t[0], json.dumps(d), i))
    if not c.execute('SELECT 1 FROM games').fetchone() and os.path.isfile(SEED):
        try:
            seed = json.load(open(SEED, encoding='utf-8')).get('games', [])
            for i, g in enumerate(seed[:MAX_GAMES]):
                c.execute('INSERT OR IGNORE INTO games VALUES(?,?,?)', (v_id(g.get('id')), json.dumps(v_game(g), ensure_ascii=False), i))
        except (VErr, ValueError, OSError) as e:
            print('Seed uebersprungen:', e, file=sys.stderr)
    c.commit()
    c.close()


def get_settings(c):
    s = dict(DEFAULT_SETTINGS)
    for r in c.execute('SELECT key,value FROM settings'):
        if r['key'] in s:
            try:
                s[r['key']] = json.loads(r['value'])
            except ValueError:
                pass
    return s


def list_rows(c, table):
    out = []
    for r in c.execute(f'SELECT id,data FROM {table} ORDER BY pos,id'):
        d = json.loads(r['data'])
        d['id'] = r['id']
        out.append(d)
    return out


def upsert(c, table, rid, data):
    pos = c.execute(f'SELECT COALESCE(MAX(pos),-1)+1 FROM {table}').fetchone()[0]
    c.execute(f'INSERT INTO {table}(id,data,pos) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',
              (rid, json.dumps(data, ensure_ascii=False), pos))


def save_settings(c, s):
    for k, v in s.items():
        c.execute('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', (k, json.dumps(v)))


def font_names(c):
    return [r[0] for r in c.execute('SELECT name FROM fonts ORDER BY name')]


def export_json(c):
    return {'schema': 2, 'exported': datetime.now(timezone.utc).isoformat(timespec='seconds'),
            'settings': get_settings(c), 'themes': list_rows(c, 'themes'), 'games': list_rows(c, 'games')}


def do_import(c, payload):
    if not isinstance(payload, dict):
        raise VErr('Anfrage: Objekt erwartet')
    mode, data = payload.get('mode'), payload.get('data')
    if mode not in ('merge', 'replace'):
        raise VErr('mode: merge oder replace')
    if not isinstance(data, dict):
        raise VErr('data: JSON-Objekt erwartet')
    themes_in, games_in, settings_in = data.get('themes'), data.get('games'), data.get('settings')
    if themes_in is None and games_in is None and settings_in is None:
        raise VErr('Keine Abschnitte themes, games oder settings gefunden')
    new_themes, new_games = {}, {}
    if themes_in is not None:
        if not isinstance(themes_in, list) or len(themes_in) > MAX_THEMES:
            raise VErr(f'themes: Liste mit max. {MAX_THEMES} Eintraegen')
        for t in themes_in:
            new_themes[v_id(t.get('id') if isinstance(t, dict) else None, 'theme.id')] = v_theme(t)
    if games_in is not None:
        if not isinstance(games_in, list) or len(games_in) > MAX_GAMES:
            raise VErr(f'games: Liste mit max. {MAX_GAMES} Eintraegen')
        for g in games_in:
            new_games[v_id(g.get('id') if isinstance(g, dict) else None, 'game.id')] = v_game(g)
    cur_theme_ids = {t['id'] for t in list_rows(c, 'themes')}
    final_themes = set(new_themes) if (mode == 'replace' and themes_in is not None) else cur_theme_ids | set(new_themes)
    if not final_themes:
        raise VErr('Mindestens ein Theme noetig')
    if len(final_themes) > MAX_THEMES:
        raise VErr('Zu viele Themes nach dem Import')
    cur_game_ids = {g['id'] for g in list_rows(c, 'games')}
    final_games = set(new_games) if (mode == 'replace' and games_in is not None) else cur_game_ids | set(new_games)
    if len(final_games) > MAX_GAMES:
        raise VErr('Zu viele Spiele nach dem Import')
    settings = v_settings(settings_in if settings_in is not None else {}, final_themes, get_settings(c))
    if mode == 'replace':
        if themes_in is not None:
            c.execute('DELETE FROM themes')
        if games_in is not None:
            c.execute('DELETE FROM games')
    for tid, t in new_themes.items():
        upsert(c, 'themes', tid, t)
    for gid, g in new_games.items():
        upsert(c, 'games', gid, g)
    save_settings(c, settings)
    return {'themes': len(final_themes), 'games': len(final_games)}


MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
        '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png',
        '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon'}
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; font-src 'self'; "
       "connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")


class H(BaseHTTPRequestHandler):
    server_version = 'SharkPortal'
    sys_version = ''
    protocol_version = 'HTTP/1.1'
    timeout = 20

    def log_message(self, fmt, *args):
        sys.stderr.write('%s %s\n' % (self.client_ip(), fmt % args))

    def client_ip(self):
        if TRUST_PROXY:
            xff = self.headers.get('X-Forwarded-For', '')
            if xff:
                return xff.split(',')[-1].strip()[:64]
        return self.client_address[0]

    def secure_cookie(self):
        if COOKIE_SECURE == '1':
            return True
        return COOKIE_SECURE == 'auto' and TRUST_PROXY and self.headers.get('X-Forwarded-Proto', '') == 'https'

    def out(self, code, body=b'', ctype='application/json', headers=None):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Content-Security-Policy', CSP)
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def js(self, code, obj, headers=None):
        h = {'Cache-Control': 'no-store'}
        h.update(headers or {})
        self.out(code, json.dumps(obj, ensure_ascii=False).encode(), 'application/json; charset=utf-8', h)

    def err(self, code, msg, headers=None):
        self.js(code, {'error': msg}, headers)

    def body(self, limit=MAX_BODY):
        try:
            n = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            raise VErr('Content-Length ungueltig')
        if n < 0 or n > limit:
            raise VErr('Anfrage zu gross')
        return self.rfile.read(n) if n else b''

    def json_body(self):
        if self.headers.get('Content-Type', '').split(';')[0].strip() != 'application/json':
            raise VErr('Content-Type application/json erwartet')
        try:
            return json.loads(self.body().decode('utf-8') or '{}')
        except ValueError:
            raise VErr('Ungueltiges JSON')

    def session(self):
        m = re.search(r'(?:^|;\s*)sg_session=([A-Za-z0-9_-]{20,80})', self.headers.get('Cookie', ''))
        if not m:
            return None
        now = time.time()
        for k in [k for k, v in SESSIONS.items() if v['exp'] < now]:
            SESSIONS.pop(k, None)
        s = SESSIONS.get(m.group(1))
        if s:
            s['token'] = m.group(1)
        return s

    def origin_ok(self):
        o = self.headers.get('Origin')
        return not o or urlparse(o).netloc == self.headers.get('Host', '')

    def dispatch(self, method):
        path = urlparse(self.path).path
        try:
            if path.startswith('/api/'):
                return self.api(method, path)
            if method not in ('GET', 'HEAD'):
                return self.err(405, 'Methode nicht erlaubt')
            if path == '/healthz':
                return self.out(200, b'ok', 'text/plain')
            if path == '/games.json':
                c = db()
                data = {'games': list_rows(c, 'games')}
                c.close()
                return self.js(200, data)
            if path.startswith('/fonts/'):
                return self.font(path)
            if path.startswith('/img/'):
                return self.image(path)
            return self.static(path)
        except VErr as e:
            self.err(400, str(e))
        except Exception as e:
            sys.stderr.write('Fehler: %r\n' % (e,))
            self.err(500, 'Interner Fehler')

    def do_GET(self): self.dispatch('GET')
    def do_HEAD(self): self.dispatch('HEAD')
    def do_POST(self): self.dispatch('POST')
    def do_PUT(self): self.dispatch('PUT')
    def do_DELETE(self): self.dispatch('DELETE')

    def static(self, path):
        f = 'index.html' if path in ('/', '/index.html') else 'admin.html' if path in ('/admin', '/admin/') else unquote(path).lstrip('/')
        full = os.path.realpath(os.path.join(STATIC, f))
        if not full.startswith(STATIC + os.sep) or not os.path.isfile(full):
            return self.err(404, 'Nicht gefunden')
        ext = os.path.splitext(full)[1].lower()
        with open(full, 'rb') as fh:
            data = fh.read()
        self.out(200, data, MIME.get(ext, 'application/octet-stream'), {'Cache-Control': 'no-cache'})

    def font(self, path):
        m = re.match(r'^/fonts/(.+)\.woff2$', path)
        name = unquote(m.group(1)) if m else ''
        if not FONT_RE.match(name):
            return self.err(404, 'Nicht gefunden')
        c = db()
        r = c.execute('SELECT data FROM fonts WHERE name=?', (name,)).fetchone()
        c.close()
        if not r:
            return self.err(404, 'Nicht gefunden')
        self.out(200, bytes(r['data']), 'font/woff2', {'Cache-Control': 'public, max-age=300'})

    def image(self, path):
        iid = path[len('/img/'):]
        if not IMG_ID_RE.match(iid):
            return self.err(404, 'Nicht gefunden')
        c = db()
        r = c.execute('SELECT mime,data FROM images WHERE id=?', (iid,)).fetchone()
        c.close()
        if not r:
            return self.err(404, 'Nicht gefunden')
        self.out(200, bytes(r['data']), r['mime'], {'Cache-Control': 'public, max-age=31536000, immutable'})

    def api(self, method, path):
        if path == '/api/public' and method == 'GET':
            c = db()
            data = {'settings': get_settings(c), 'themes': list_rows(c, 'themes'), 'games': list_rows(c, 'games'),
                    'fonts': [{'name': n, 'url': '/fonts/' + quote(n) + '.woff2'} for n in font_names(c)]}
            c.close()
            return self.js(200, data)
        if not path.startswith('/api/admin/'):
            return self.err(404, 'Nicht gefunden')
        if not ADMIN_ENABLED:
            return self.err(503, f'Admin deaktiviert: ADMIN_PASSWORD (min. {MIN_PW} Zeichen) setzen')
        sub = path[len('/api/admin/'):]
        if method != 'GET' and not self.origin_ok():
            return self.err(403, 'Origin nicht erlaubt')
        if sub == 'login' and method == 'POST':
            return self.login()
        s = self.session()
        if not s:
            return self.err(401, 'Nicht angemeldet')
        if method != 'GET' and not hmac.compare_digest(self.headers.get('X-CSRF-Token', ''), s['csrf']):
            return self.err(403, 'CSRF-Token ungueltig')
        if sub == 'logout' and method == 'POST':
            SESSIONS.pop(s['token'], None)
            return self.js(200, {'ok': True}, {'Set-Cookie': 'sg_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict'})
        if sub == 'state' and method == 'GET':
            c = db()
            data = {'settings': get_settings(c), 'themes': list_rows(c, 'themes'), 'games': list_rows(c, 'games'),
                    'fonts': font_names(c), 'csrf': s['csrf']}
            c.close()
            return self.js(200, data)
        if sub == 'export/db' and method == 'GET':
            c = db()
            blob = c.serialize()
            c.close()
            name = datetime.now().strftime('sharkgames-%Y%m%d-%H%M%S.db')
            return self.out(200, bytes(blob), 'application/vnd.sqlite3',
                            {'Content-Disposition': f'attachment; filename="{name}"', 'Cache-Control': 'no-store'})
        if sub == 'export/json' and method == 'GET':
            c = db()
            data = export_json(c)
            c.close()
            name = datetime.now().strftime('sharkgames-%Y%m%d-%H%M%S.json')
            return self.js(200, data, {'Content-Disposition': f'attachment; filename="{name}"'})
        return self.api_write(method, sub)

    def api_write(self, method, sub):
        c = db()
        try:
            with WLOCK:
                return self.api_write_locked(c, method, sub)
        except sqlite3.Error as e:
            c.rollback()
            sys.stderr.write('DB-Fehler: %r\n' % (e,))
            return self.err(500, 'Datenbankfehler')
        except VErr:
            c.rollback()
            raise
        finally:
            c.close()

    def api_write_locked(self, c, method, sub):
        parts = sub.split('/')
        if sub == 'settings' and method == 'PUT':
            tids = {t['id'] for t in list_rows(c, 'themes')}
            s = v_settings(self.json_body(), tids, get_settings(c))
            save_settings(c, s)
            c.commit()
            return self.js(200, {'settings': s})
        if parts[0] == 'themes' and len(parts) == 2:
            tid = v_id(unquote(parts[1]), 'theme.id')
            if method == 'PUT':
                exists = c.execute('SELECT 1 FROM themes WHERE id=?', (tid,)).fetchone()
                if not exists and c.execute('SELECT COUNT(*) FROM themes').fetchone()[0] >= MAX_THEMES:
                    raise VErr(f'Max. {MAX_THEMES} Themes')
                upsert(c, 'themes', tid, v_theme(self.json_body()))
                c.commit()
                return self.js(200, {'ok': True})
            if method == 'DELETE':
                if c.execute('SELECT COUNT(*) FROM themes').fetchone()[0] <= 1:
                    raise VErr('Das letzte Theme kann nicht geloescht werden')
                c.execute('DELETE FROM themes WHERE id=?', (tid,))
                s = get_settings(c)
                if s['defaultTheme'] == tid:
                    s['defaultTheme'] = c.execute('SELECT id FROM themes ORDER BY pos,id').fetchone()[0]
                    save_settings(c, s)
                c.commit()
                return self.js(200, {'ok': True})
        if parts[0] == 'games' and len(parts) == 2:
            gid = v_id(unquote(parts[1]), 'game.id')
            if method == 'PUT':
                exists = c.execute('SELECT 1 FROM games WHERE id=?', (gid,)).fetchone()
                if not exists and c.execute('SELECT COUNT(*) FROM games').fetchone()[0] >= MAX_GAMES:
                    raise VErr(f'Max. {MAX_GAMES} Spiele')
                upsert(c, 'games', gid, v_game(self.json_body()))
                c.commit()
                return self.js(200, {'ok': True})
            if method == 'DELETE':
                c.execute('DELETE FROM games WHERE id=?', (gid,))
                c.commit()
                return self.js(200, {'ok': True})
        if parts[0] == 'images':
            if method == 'POST' and len(parts) == 1:
                data = self.body(MAX_IMAGE)
                mime = sniff_image(data)
                if not mime:
                    raise VErr('Nur PNG, JPEG, WebP oder GIF erlaubt')
                if c.execute('SELECT COUNT(*) FROM images').fetchone()[0] >= MAX_IMAGES:
                    raise VErr(f'Max. {MAX_IMAGES} Bilder gespeichert')
                iid = secrets.token_hex(8)
                c.execute('INSERT INTO images VALUES(?,?,?)', (iid, mime, data))
                c.commit()
                return self.js(200, {'id': iid, 'url': '/img/' + iid})
            if method == 'DELETE' and len(parts) == 2:
                if not IMG_ID_RE.match(parts[1]):
                    raise VErr('Bild-ID ungueltig')
                c.execute('DELETE FROM images WHERE id=?', (parts[1],))
                c.commit()
                return self.js(200, {'ok': True})
        if parts[0] == 'fonts':
            if method == 'POST' and len(parts) == 1:
                name = (parse_qs(urlparse(self.path).query).get('name') or [''])[0].strip()
                if not FONT_RE.match(name):
                    raise VErr('Schriftname: Buchstaben, Ziffern, Leerzeichen, _ und - (max. 40)')
                data = self.body()
                if len(data) > MAX_FONT:
                    raise VErr('Schrift zu gross (max. 1,5 MB)')
                if data[:4] != b'wOF2':
                    raise VErr('Nur WOFF2-Dateien erlaubt')
                if not c.execute('SELECT 1 FROM fonts WHERE name=?', (name,)).fetchone() and \
                        c.execute('SELECT COUNT(*) FROM fonts').fetchone()[0] >= MAX_FONTS:
                    raise VErr(f'Max. {MAX_FONTS} Schriften')
                c.execute('INSERT INTO fonts VALUES(?,?) ON CONFLICT(name) DO UPDATE SET data=excluded.data', (name, data))
                c.commit()
                return self.js(200, {'ok': True})
            if method == 'DELETE' and len(parts) == 2:
                name = unquote(parts[1])
                c.execute('DELETE FROM fonts WHERE name=?', (name,))
                s = get_settings(c)
                for k in ('fontDisplay', 'fontBody'):
                    if s[k] == name:
                        s[k] = ''
                save_settings(c, s)
                c.commit()
                return self.js(200, {'ok': True})
        if sub == 'import' and method == 'POST':
            res = do_import(c, self.json_body())
            c.commit()
            return self.js(200, res)
        return self.err(404, 'Nicht gefunden')

    def login(self):
        ip = self.client_ip()
        now = time.time()
        f = FAILS.get(ip)
        if f and f['until'] > now:
            return self.err(429, 'Zu viele Versuche, bitte spaeter erneut', {'Retry-After': str(int(f['until'] - now))})
        pw = str(self.json_body().get('password', ''))
        if hmac.compare_digest(hashlib.sha256(pw.encode()).digest(), PW_DIGEST):
            FAILS.pop(ip, None)
            if len(SESSIONS) > 20:
                SESSIONS.pop(min(SESSIONS, key=lambda k: SESSIONS[k]['exp']), None)
            tok, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(24)
            SESSIONS[tok] = {'exp': now + SESSION_TTL, 'csrf': csrf}
            ck = f'sg_session={tok}; Path=/; Max-Age={SESSION_TTL}; HttpOnly; SameSite=Strict' + ('; Secure' if self.secure_cookie() else '')
            return self.js(200, {'csrf': csrf}, {'Set-Cookie': ck})
        f = FAILS.setdefault(ip, {'n': 0, 'until': 0})
        f['n'] += 1
        if f['n'] >= 5:
            f['until'], f['n'] = now + 300, 0
        time.sleep(0.5)
        return self.err(401, 'Passwort falsch')


def main():
    init_db()
    if not ADMIN_ENABLED:
        print(f'Hinweis: Admin-Bereich deaktiviert (ADMIN_PASSWORD fehlt oder < {MIN_PW} Zeichen)', file=sys.stderr)
    srv = ThreadingHTTPServer(('0.0.0.0', PORT), H)
    srv.daemon_threads = True
    srv.serve_forever()


if __name__ == '__main__':
    main()
