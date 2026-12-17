# Parcours « compte » : page de connexion, profil d'un compte neuf, suppression. Session simulée dans le navigateur.
import json, time
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:4173'
SESSION = {'access_token': 'x.y.z', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600,
           'expires_at': int(time.time()) + 3600, 'user': {'id': 'u1', 'aud': 'authenticated', 'email': 'alice@exemple.fr', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for theme in ('club', 'chaleureux'):
        ctx = b.new_context(viewport={'width': 390, 'height': 844})
        ctx.add_cookies([{'name': 'theme', 'value': theme, 'url': BASE}])
        pg = ctx.new_page()
        pg.goto(BASE + '/connexion', wait_until='networkidle')
        print(theme, 'T435 titre:', pg.inner_text('h1'))
        pg.screenshot(path=f'/tmp/connexion-{theme}.png')
        ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)" % json.dumps(json.dumps(SESSION)))
        pg.goto(BASE + '/profil', wait_until='networkidle'); pg.wait_for_selector('form[aria-label="Mon profil"]')
        print(theme, 'T433 accueil nouveau compte:', pg.get_by_role('note').inner_text()[:40])
        sw = pg.evaluate('document.documentElement.scrollWidth')
        small = pg.evaluate("""() => [...document.querySelectorAll('a,button,input,select')].filter(e => e.offsetParent !== null && !e.classList.contains('sr') && e.type !== 'radio').map(e => ({t:(e.innerText||e.id||'').slice(0,22), h:Math.round(e.getBoundingClientRect().height)})).filter(x => x.h < 44)""")
        print(theme, 'T436 scrollWidth', sw, 'vs 390 | cibles<44:', small)
        pg.click('text=Supprimer mon compte >> nth=-1')  # bouton de la zone
        pg.screenshot(path=f'/tmp/profil-{theme}.png', full_page=True)
        btn = pg.get_by_role('button', name='Supprimer définitivement')
        print(theme, 'bouton désactivé avant saisie:', btn.is_disabled())
        pg.fill('#mot', 'SUPPRIMER'); print(theme, 'bouton actif après saisie:', btn.is_enabled())
        if theme == 'chaleureux':
            btn.click(); pg.wait_for_url('**/?compte=supprime')
            print('SC09 retour ->', pg.url.replace(BASE, ''), '|', pg.get_by_role('status').inner_text())
            print('SC09 session locale effacée:', pg.evaluate("localStorage.getItem('sb-osxmohxirtqlbwuixoos-auth-token')") is None)
        ctx.close()
    b.close()
