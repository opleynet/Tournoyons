import json, time
from playwright.sync_api import sync_playwright
BASE='http://127.0.0.1:4173'
SESSION={'access_token':'x.y.z','refresh_token':'r','token_type':'bearer','expires_in':3600,'expires_at':int(time.time())+3600,'user':{'id':'u1','aud':'authenticated','email':'a@b.fr','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':1280,'height':900}); ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)"%json.dumps(json.dumps(SESSION)))
    pg=ctx.new_page(); reqs=[]
    pg.on('request',lambda r: reqs.append(r.url) if '/me/history/' in r.url else None)
    pg.goto(f'{BASE}/historique/annonces',wait_until='networkidle'); pg.wait_for_timeout(800)
    print('initial',[u.split('8788')[1] for u in reqs])
    for sec in ('candidatures','reponses','trajets'):
        pg.goto(f'{BASE}/historique/{sec}',wait_until='networkidle'); pg.wait_for_timeout(500)
    print('après sections',[u.split('8788')[1] for u in reqs][-3:])
    reqs.clear()
    pg.get_by_role('combobox',name='Sport').click(); pg.get_by_role('option',name='Poker').click(); pg.wait_for_timeout(1500)
    print('après choix poker',[u.split('8788')[1] for u in reqs])
    b.close()
