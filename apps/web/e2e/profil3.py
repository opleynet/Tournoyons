# Profil en 3 colonnes : bureau et téléphone, deux thèmes ; clic sur « Enregistrer et récupérer mes infos ».
import json, time
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:4173'
SESSION = {'access_token': 'x.y.z', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600,
           'user': {'id': 'u1', 'aud': 'authenticated', 'email': 'a@b.fr', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for theme, w, h in (('club', 1280, 900), ('chaleureux', 390, 900)):
        ctx = b.new_context(viewport={'width': w, 'height': h})
        ctx.add_cookies([{'name': 'theme', 'value': theme, 'url': BASE}])
        ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)" % json.dumps(json.dumps(SESSION)))
        pg = ctx.new_page(); pg.goto(BASE + '/profil', wait_until='networkidle'); pg.wait_for_selector('form[aria-label="Mon profil"]')
        pg.get_by_role('button', name='Enregistrer et récupérer mes infos').click()
        pg.get_by_text('Infos FIDE et FFE récupérées').wait_for()
        print(theme, w, 'scrollWidth', pg.evaluate('document.documentElement.scrollWidth'), 'colonnes:', pg.locator('h2').all_inner_texts())
        small = pg.evaluate("""() => [...document.querySelectorAll('a,button,input')].filter(e => e.offsetParent !== null && e.type !== 'radio' && !e.classList.contains('sr')).map(e => ({t:(e.innerText||e.id||'').slice(0,24), h:Math.round(e.getBoundingClientRect().height)})).filter(x => x.h < 44)""")
        print('cibles <44px:', small)
        pg.screenshot(path=f'/tmp/profil3-{theme}-{w}.png', full_page=True); ctx.close()
    b.close()
