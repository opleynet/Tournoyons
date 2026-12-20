# Champ Ville à propositions : saisie, choix, enregistrement ; bureau et téléphone.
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
        pg = ctx.new_page(); pg.goto(BASE + '/profil', wait_until='networkidle'); pg.wait_for_selector('#ville')
        pg.fill('#ville', ''); pg.type('#ville', 'lyo'); pg.get_by_role('option').first.wait_for()
        print(w, 'options:', pg.get_by_role('option').all_inner_texts(), 'scrollWidth', pg.evaluate('document.documentElement.scrollWidth'))
        print('hauteur option', pg.get_by_role('option').first.bounding_box()['height'])
        pg.screenshot(path=f'/tmp/ville-{w}.png')
        pg.get_by_role('option').first.click()
        print('valeur:', pg.input_value('#ville'))
        pg.get_by_role('button', name='Enregistrer', exact=True).click(); pg.get_by_role('status').first.wait_for()
        pg.reload(wait_until='networkidle'); pg.wait_for_selector('#ville'); print('après rechargement:', pg.input_value('#ville'))
        ctx.close()
    b.close()
