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
        pg = ctx.new_page(); pg.goto(BASE + '/covoiturage', wait_until='networkidle'); pg.wait_for_timeout(500)
        print(w, 'anonyme: lien connexion', pg.get_by_role('link', name='Connectez-vous').count())
        ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)" % json.dumps(json.dumps(SESSION)))
        pg.close(); pg = ctx.new_page(); pg.goto(BASE + '/covoiturage', wait_until='networkidle'); pg.get_by_role('heading', level=2).wait_for()
        print('appel initial:', seen()[-1], '| titre:', pg.get_by_role('heading', level=2).inner_text(), '| lignes:', pg.get_by_role('listitem').count() - 0)
        pg.get_by_label('Région').select_option('84'); pg.get_by_label('Département').select_option('69')
        pg.get_by_label('Tournoi').fill('open'); pg.get_by_role('button', name='Rechercher').click(); pg.wait_for_url('**region=84**'); pg.wait_for_load_state('networkidle'); pg.wait_for_timeout(300)
        print('après recherche:', seen()[-1], '| URL:', pg.url.split('/covoiturage')[1])
        print('pagination:', pg.get_by_role('navigation', name='Pagination').inner_text().replace('\n', ' '), '| scrollWidth', pg.evaluate('document.documentElement.scrollWidth'))
        print('cibles<44:', pg.evaluate("[...document.querySelectorAll('main a,main button,#contenu a,#contenu button,#contenu select,#contenu input')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).map(e=>(e.innerText||e.id).slice(0,25))"))
        pg.screenshot(path=f'/tmp/annonces-liste-{w}.png', full_page=True)
        pg.get_by_role('link', name='Hébergements').click(); pg.wait_for_url('**/logement**'); pg.get_by_role('heading', level=2).wait_for()
        print('logement:', pg.get_by_role('heading', level=2).inner_text(), '| dernier appel kind:', seen()[-1]['kind'])
        ctx.close()
    b.close()
