import json, time
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:4173'
EID = '11111111-1111-1111-1111-111111111111'
SESSION = {'access_token': 'x.y.z', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600,
           'user': {'id': 'u1', 'aud': 'authenticated', 'email': 'a@b.fr', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for w in (1280, 390):
        ctx = b.new_context(viewport={'width': w, 'height': 900})
        # anonyme d'abord
        pg = ctx.new_page(); pg.goto(f'{BASE}/tournois/{EID}', wait_until='networkidle'); pg.wait_for_timeout(500)
        print(w, 'anonyme:', pg.get_by_role('link', name='Connectez-vous').count(), 'boutons proposer:', pg.get_by_role('link', name='Proposer un covoiturage').count())
        ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)" % json.dumps(json.dumps(SESSION)))
        pg.close(); pg = ctx.new_page()
        pg.goto(f'{BASE}/tournois/{EID}', wait_until='networkidle'); pg.get_by_role('link', name='Proposer un covoiturage').wait_for()
        xs = pg.evaluate("[...document.querySelectorAll('section[aria-labelledby^=h-]')].map(s=>{const r=s.getBoundingClientRect();return [s.querySelector('h2').innerText,Math.round(r.x),Math.round(r.y),Math.round(r.width)]})")
        print('colonnes:', xs, 'scrollWidth', pg.evaluate('document.documentElement.scrollWidth'))
        print('cibles<44:', pg.evaluate("[...document.querySelectorAll('main a,main button')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44&&!e.closest('header,footer,nav')).map(e=>e.innerText.slice(0,30))"))
        pg.screenshot(path=f'/tmp/annonces-fiche-{w}.png', full_page=True)
        pg.get_by_role('link', name='Voir le covoiturage').first.click(); pg.wait_for_url('**/annonces/**'); pg.get_by_role('heading', level=1).wait_for()
        print('détail:', pg.get_by_role('heading', level=1).inner_text(), '| réponses:', pg.get_by_role('heading', name=pg.get_by_role('heading', name='Réponses (1)')).count() if False else pg.get_by_text('Une place disponible ?').count())
        pg.screenshot(path=f'/tmp/annonces-detail-{w}.png', full_page=True)
        pg.goto(f'{BASE}/tournois/{EID}/hebergement/nouveau', wait_until='networkidle'); pg.get_by_label('Ville ou quartier').wait_for()
        print('form hébergement: du', pg.input_value('#du'), 'au', pg.input_value('#au'), 'scrollWidth', pg.evaluate('document.documentElement.scrollWidth'))
        pg.screenshot(path=f'/tmp/annonces-form-{w}.png', full_page=True)
        ctx.close()
    b.close()
