#!/usr/bin/env python3
"""Run before every push: python3 tools/check.py
Checks the scripts, the offline file list and the stylesheet rules. If Playwright is installed it also
opens every screen, light and dark, and fails on any script error or sideways scrolling."""
import glob, http.server, os, re, subprocess, sys, threading

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
bad = []
read = lambda f: open(f, encoding='utf-8').read()

for f in sorted(glob.glob('*.js')):
    p = subprocess.run(['node', '--check', f], capture_output=True, text=True)
    if p.returncode: bad.append(f'{f}: {p.stderr.strip().splitlines()[-1] if p.stderr.strip() else "syntax error"}')

html, sw, css = read('index.html'), read('sw.js'), read('style.css')
listed = set(re.findall(r"'([^']+)'", re.search(r'FILES = \[(.*?)\]', sw, re.S).group(1))) - {'./'}
needed = set(re.findall(r'(?:src|href)="([^":]+)"', html)) | set(re.findall(r'url\(([^)]+\.woff2)\)', css)) | set(glob.glob('data/*.json')) | {'index.html'}
bad += [f'sw.js lists {f}, which does not exist' for f in sorted(listed) if not os.path.exists(f)]
bad += [f'{f} is missing from FILES in sw.js (it would not work offline)' for f in sorted(needed - listed)]
loaded = set(re.findall(r'<script src="([^"]+)"', html))
bad += [f'{f} is not loaded by index.html' for f in sorted(set(glob.glob('*.js')) - loaded - {'sw.js'})]

rules = re.sub(r'/\*.*?\*/', '', css.split('/* ---------- 2. Base')[1], flags=re.S)
bad += [f'style.css: raw colour {c} outside section 1' for c in sorted(set(re.findall(r'#[0-9a-fA-F]{6}\b', rules)))]
if rules.count('!important') > 3: bad.append('style.css: new !important; change the original rule instead')

git = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True).stdout
old = re.search(r"VERSION = '([^']+)'", git('show', 'origin/main:sw.js') or '')
if old and git('diff', '--name-only', 'origin/main') and old.group(1) in sw: bad.append(f'raise VERSION in sw.js (still {old.group(1)})')

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None
    print('Playwright is not installed: screens were not opened.')
if sync_playwright and not bad:
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{srv.server_port}/'
    with sync_playwright() as p:
        b = p.chromium.launch(); n = 0
        for look in ('pixel-day', 'pixel-night'):
            pg = b.new_context(viewport={'width': 360, 'height': 800}, service_workers='block').new_page()
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
            pg.goto(base); pg.wait_for_timeout(1200)
            pg.evaluate('t => { S.settings.theme = t; save(); render(); }', look)
            for v in pg.evaluate('Object.keys(VIEWS)'):
                pg.evaluate("v => { const a = document.querySelector('#aff'); if (a) a.remove(); go(v); }", v); pg.wait_for_timeout(120); n += 1
                if pg.evaluate('document.documentElement.scrollWidth > innerWidth'): bad.append(f'{v} ({look}): scrolls sideways at 360 px')
            pg.evaluate('openSettings()'); pg.wait_for_timeout(100)
            bad += [f'{look}: {e}' for e in errs]
        b.close(); print(f'Opened {n} screens.')

print('\n'.join('✗ ' + x for x in bad) if bad else '✓ All good')
sys.exit(1 if bad else 0)
