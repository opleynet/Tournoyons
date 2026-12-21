import json, time
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:4173'
SESSION = {'access_token': 'x.y.z', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600,
           'user': {'id': 'u1', 'aud': 'authenticated', 'email': 'a@b.fr', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for w in (1280, 390):
        ctx = b.new_context(viewport={'width': w, 'height': 900})
        ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)" % json.dumps(json.dumps(SESSION)))
        pg = ctx.new_page()
        pg.goto(f'{BASE}/historique', wait_until='networkidle'); pg.get_by_role('heading', level=2).wait_for()
        print(w, 'url', pg.url, '| h2', pg.get_by_role('heading', level=2).inner_text())
        for tab in ('Mes candidatures', 'Mes réponses', 'Mes trajets passés', 'Mes annonces'):
            pg.get_by_role('navigation', name='Historique').get_by_role('link', name=tab).click(); pg.wait_for_load_state('networkidle'); pg.get_by_role('heading', level=2).wait_for()
            print(' ', tab, '->', pg.url.replace(BASE, ''), '|', pg.get_by_role('heading', level=2).inner_text(), '| scrollW', pg.evaluate('document.documentElement.scrollWidth'),
                  '| img', pg.locator('main img, #contenu img').count())
        print('  cibles<44:', pg.evaluate("[...document.querySelectorAll('#contenu a,#contenu button')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44&&!e.closest('li > .event')&&!e.closest('.event')).map(e=>(e.innerText||'').slice(0,25))"))
        pg.screenshot(path=f'/tmp/histo-{w}.png', full_page=True)
        pg.goto(f'{BASE}/historique/nimporte', wait_until='networkidle'); print('  404:', pg.locator('body').inner_text()[:80].replace('\n',' '))
        ctx.close()
    b.close()
