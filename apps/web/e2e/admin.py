import json, time
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:4173'
SESSION = {'access_token': 'x.y.z', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600,
           'user': {'id': 'u1', 'aud': 'authenticated', 'email': 'a@b.fr', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for theme, w in (('club', 1280), ('chaleureux', 390)):
        ctx = b.new_context(viewport={'width': w, 'height': 800})
        ctx.add_cookies([{'name': 'theme', 'value': theme, 'url': BASE}])
        ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)" % json.dumps(json.dumps(SESSION)))
        pg = ctx.new_page(); pg.goto(BASE + '/admin/imports-tournois', wait_until='networkidle')
        pg.get_by_role('region', name='État des tournois').wait_for()
        pg.get_by_text('Olivier Pleynet').wait_for()
        print(theme, w, 'scrollWidth', pg.evaluate('document.documentElement.scrollWidth'),
              'menu:', pg.get_by_role('navigation', name='Administration').inner_text().split('\n'),
              'topAdmin:', pg.get_by_role('link', name='Admin', exact=True).count())
        print(pg.get_by_role('region', name='État des tournois').inner_text().replace('\n', ' | '))
        small = pg.evaluate("""() => [...document.querySelectorAll('a,button')].filter(e => e.offsetParent !== null && !e.classList.contains('sr')).map(e => ({t:(e.innerText||'').slice(0,24), h:Math.round(e.getBoundingClientRect().height)})).filter(x => x.h < 44)""")
        print('cibles <44px:', small)
        pg.screenshot(path=f'/tmp/admin-{theme}-{w}.png', full_page=True); ctx.close()
    b.close()
