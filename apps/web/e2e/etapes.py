import json, time
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:4173'; EID = '11111111-1111-1111-1111-111111111111'
SESSION = {'access_token': 'x.y.z', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600,
           'user': {'id': 'u1', 'aud': 'authenticated', 'email': 'a@b.fr', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for w in (1280, 390):
        ctx = b.new_context(viewport={'width': w, 'height': 900})
        ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)" % json.dumps(json.dumps(SESSION)))
        pg = ctx.new_page(); pg.goto(f'{BASE}/tournois/{EID}/covoiturage/nouveau', wait_until='networkidle'); pg.get_by_label('Ville de départ').wait_for()
        pg.get_by_label('Ville de départ').fill('lyo'); pg.get_by_role('option').first.wait_for()
        print(w, 'propositions:', pg.get_by_role('option').all_inner_texts()[:2]); pg.get_by_role('option').first.click()
        pg.get_by_role('button', name='Ajouter une étape').click(); pg.get_by_label('Étape 1', exact=True).fill('lyo'); pg.get_by_role('option').first.wait_for(); pg.get_by_role('option').last.click()
        pg.get_by_role('button', name='Ajouter une étape').click()
        print('valeurs:', pg.input_value('#city'), '|', pg.input_value('#stop-0'), '| scrollWidth', pg.evaluate('document.documentElement.scrollWidth'))
        print('cibles<44:', pg.evaluate("[...document.querySelectorAll('form button,form input,form select,form textarea')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44&&e.type!='radio').map(e=>(e.innerText||e.id).slice(0,20))"))
        pg.screenshot(path=f'/tmp/etapes-{w}.png', full_page=True); ctx.close()
    b.close()
