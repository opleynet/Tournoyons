import json, time, urllib.request
from playwright.sync_api import sync_playwright
BASE='http://127.0.0.1:4173'
SESSION={'access_token':'x.y.z','refresh_token':'r','token_type':'bearer','expires_in':3600,'expires_at':int(time.time())+3600,'user':{'id':'u1','aud':'authenticated','email':'a@b.fr','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}}
seen=lambda: json.load(urllib.request.urlopen('http://127.0.0.1:8788/_seen'))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for w in (1280,390):
        ctx=b.new_context(viewport={'width':w,'height':900}); ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)"%json.dumps(json.dumps(SESSION)))
        pg=ctx.new_page(); pg.goto(f'{BASE}/profil',wait_until='networkidle'); pg.get_by_role('tab',name='Échecs').wait_for()
        print(w,'scrollW',pg.evaluate('document.documentElement.scrollWidth'),'select',pg.get_by_role('combobox',name='Sport').is_visible(),pg.get_by_role('combobox',name='Sport').inner_text())
        pg.screenshot(path=f'/tmp/s-{w}.png',full_page=True)
        pg.get_by_role('tab',name='Poker').click(); pg.screenshot(path=f'/tmp/s-poker-{w}.png',full_page=True)
        pg.get_by_role('combobox',name='Sport').click(); pg.get_by_role('option',name='Poker').click(); pg.wait_for_timeout(500)
        print(w,'cookie',[c['value'] for c in ctx.cookies() if c['name']=='sport'])
        pg.goto(f'{BASE}/tournois',wait_until='networkidle'); pg.wait_for_timeout(500)
        print(w,'recherche tournois sport=',[x.get('sport') for x in seen() if 'q' in x or 'page' in x][-1:])
        ctx.close()
    b.close()
