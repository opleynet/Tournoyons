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
        for name, id_ in (('membre', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'), ('auteur', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3')):
            pg.goto(f'{BASE}/annonces/{id_}', wait_until='networkidle'); pg.get_by_role('heading', level=2, name='Places').wait_for()
            print(w, name, 'scrollWidth', pg.evaluate('document.documentElement.scrollWidth'), '| + :', pg.get_by_role('button', name='Proposer ma candidature pour une place libre').count(),
                  '| valider:', pg.get_by_role('button', name='Valider').count(), '| frais:', pg.get_by_role('region', name='Frais par personne').count())
            print('  cibles<44:', pg.evaluate("[...document.querySelectorAll('main button,main a,main select')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).map(e=>(e.innerText||e.getAttribute('aria-label')||'').slice(0,25))"))
            if name == 'membre':
                pg.get_by_role('button', name='Proposer ma candidature pour une place libre').first.click()
                pg.get_by_label('Votre ville de montée').fill('mâc'); pg.get_by_role('option').first.wait_for(); pg.get_by_role('option').first.click()
                pg.get_by_label('Je monte après').select_option(index=1)
            pg.screenshot(path=f'/tmp/frais-{name}-{w}.png', full_page=True)
        pg.goto(f'{BASE}/profil', wait_until='networkidle'); pg.get_by_label('Choisir une photo').wait_for(state='attached')
        print(w, 'profil scrollWidth', pg.evaluate('document.documentElement.scrollWidth')); pg.screenshot(path=f'/tmp/profil-{w}.png'); ctx.close()
    b.close()
