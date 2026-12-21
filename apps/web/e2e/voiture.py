import json, time
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:4173'; EID='11111111-1111-1111-1111-111111111111'
SESSION = {'access_token': 'x.y.z', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600,
           'user': {'id': 'u1', 'aud': 'authenticated', 'email': 'a@b.fr', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for w in (1280, 390):
        ctx = b.new_context(viewport={'width': w, 'height': 900})
        ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)" % json.dumps(json.dumps(SESSION)))
        pg = ctx.new_page()
        pg.goto(f'{BASE}/tournois/{EID}/covoiturage/nouveau', wait_until='networkidle'); pg.get_by_label('Motorisation').wait_for()
        print(w, 'form scrollW', pg.evaluate('document.documentElement.scrollWidth'), '| cibles<44', pg.evaluate("[...document.querySelectorAll('form input,form select,form button')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44&&e.type!=='radio'&&e.type!=='checkbox').map(e=>e.id||e.type)"))
        pg.screenshot(path=f'/tmp/voiture-form-{w}.png', full_page=True)
        pg.goto(f'{BASE}/annonces/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', wait_until='networkidle'); pg.get_by_text('Renault Zoé').wait_for()
        print(w, 'detail scrollW', pg.evaluate('document.documentElement.scrollWidth')); pg.screenshot(path=f'/tmp/voiture-detail-{w}.png'); ctx.close()
    b.close()
