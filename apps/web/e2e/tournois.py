# Page tournois : zone par défaut (profil), filtres Pays/Région/Département, pagination numérotée.
import json, time, urllib.request
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:4173'
SESSION = {'access_token': 'x.y.z', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600,
           'user': {'id': 'u1', 'aud': 'authenticated', 'email': 'a@b.fr', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}}
seen = lambda: json.load(urllib.request.urlopen('http://127.0.0.1:8788/_seen'))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for w in (1280, 390):
        ctx = b.new_context(viewport={'width': w, 'height': 900})
        ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)" % json.dumps(json.dumps(SESSION)))
        pg = ctx.new_page(); pg.goto(BASE + '/tournois', wait_until='networkidle'); pg.wait_for_timeout(800)
        print(w, 'URL:', pg.url)
        print('pays/région/dép:', pg.input_value('#pays'), pg.input_value('#region'), pg.input_value('#dep'), 'du:', pg.input_value('#du'))
        print('dernier appel API:', seen()[-1])
        nav = pg.get_by_role('navigation', name='Pagination')
        print('pagination:', nav.inner_text().replace('\n', ' '), '| texte précédente/suivante:', pg.get_by_text('Page suivante').count())
        print('scrollWidth', pg.evaluate('document.documentElement.scrollWidth'), 'cibles<44:', pg.evaluate("[...document.querySelectorAll('nav[aria-label=Pagination] a')].filter(e=>e.getBoundingClientRect().height<44).length"))
        pg.get_by_role('link', name='Page 3', exact=True).click(); pg.wait_for_url('**page=3**'); pg.wait_for_load_state('networkidle')
        print('page 3 →', pg.url.split('?')[1], '| courante:', pg.locator('.num.current').inner_text())
        pg.screenshot(path=f'/tmp/tournois-{w}.png', full_page=True)
        ctx.close()
    b.close()
