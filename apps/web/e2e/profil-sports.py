import json, time
from playwright.sync_api import sync_playwright
BASE='http://127.0.0.1:4173'
SESSION={'access_token':'x.y.z','refresh_token':'r','token_type':'bearer','expires_in':3600,'expires_at':int(time.time())+3600,'user':{'id':'u1','aud':'authenticated','email':'a@b.fr','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for w in (1280,390):
        ctx=b.new_context(viewport={'width':w,'height':900}); ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)"%json.dumps(json.dumps(SESSION)))
        pg=ctx.new_page(); pg.goto(f'{BASE}/profil',wait_until='networkidle'); pg.get_by_label('Téléphone').wait_for()
        print(w,'tel',pg.get_by_label('Téléphone').input_value(),'mail',pg.get_by_label('E-mail de contact').input_value(),'scrollW',pg.evaluate('document.documentElement.scrollWidth'))
        pg.screenshot(path=f'/tmp/p-{w}.png',full_page=True)
        box=pg.get_by_role('checkbox',name='Afficher : Mon compte ChessBar'); print(w,'chessbar visible avant',pg.get_by_label('Pseudo ChessBar').count())
        box.uncheck(); pg.wait_for_timeout(600); print(w,'après décoché',pg.get_by_label('Pseudo ChessBar').count(),'case',box.is_checked())
        pg.screenshot(path=f'/tmp/p2-{w}.png',full_page=True)
        pg.reload(wait_until='networkidle'); pg.get_by_label('Téléphone').wait_for(); print(w,'après rechargement',pg.get_by_label('Pseudo ChessBar').count())
        ctx.close()
    b.close()
