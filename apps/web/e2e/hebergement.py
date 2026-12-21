import json, struct, time, zlib
from playwright.sync_api import sync_playwright
BASE='http://127.0.0.1:4173'; EID='11111111-1111-1111-1111-111111111111'
SESSION={'access_token':'x.y.z','refresh_token':'r','token_type':'bearer','expires_in':3600,'expires_at':int(time.time())+3600,
 'user':{'id':'u1','aud':'authenticated','email':'a@b.fr','app_metadata':{},'user_metadata':{},'created_at':'2026-01-01T00:00:00Z'}}
def png(rgb, w=240, h=180):
    raw=b''.join(b'\x00'+bytes(rgb)*w for _ in range(h))
    def ch(t,d): c=struct.pack('>I',len(d))+t+d; return c+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    return b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+ch(b'IDAT',zlib.compress(raw))+ch(b'IEND',b'')
COL={'a':(200,120,60),'b':(60,140,200),'c':(90,170,90)}
def small(pg):
    return pg.evaluate("[...document.querySelectorAll('main button, main a.btn, main input:not([type=file]):not([type=radio]):not([type=checkbox]), main select')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44&&!e.closest('.thumbs')).map(e=>(e.getAttribute('aria-label')||e.id||e.textContent||'').trim().slice(0,30))")
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    open('/tmp/a.png','wb').write(png(COL['a'])); open('/tmp/b.png','wb').write(png(COL['b']))
    for w in (1280,390):
        ctx=b.new_context(viewport={'width':w,'height':900})
        ctx.add_init_script("localStorage.setItem('sb-osxmohxirtqlbwuixoos-auth-token', %s)"%json.dumps(json.dumps(SESSION)))
        ctx.route('https://img.test/**',lambda r: r.fulfill(status=200,content_type='image/png',body=png(COL[r.request.url.rsplit('/',1)[1][0]])))
        pg=ctx.new_page()
        pg.goto(f'{BASE}/logement',wait_until='networkidle'); pg.get_by_text('Lyon 3e').first.wait_for()
        print(w,'liste scrollW',pg.evaluate('document.documentElement.scrollWidth'),'imgs',pg.evaluate("document.querySelectorAll('main img').length"),'chargées',pg.evaluate("[...document.querySelectorAll('main img')].filter(i=>i.complete&&i.naturalWidth>0).length"),'petits',small(pg)); pg.screenshot(path=f'/tmp/h-liste-{w}.png',full_page=True)
        pg.goto(f'{BASE}/tournois/{EID}',wait_until='networkidle'); pg.get_by_text('Lyon 3e').first.wait_for()
        print(w,'tournoi scrollW',pg.evaluate('document.documentElement.scrollWidth'),'imgs',pg.evaluate("document.querySelectorAll('main img').length")); pg.screenshot(path=f'/tmp/h-tournoi-{w}.png',full_page=True)
        pg.goto(f'{BASE}/annonces/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',wait_until='networkidle'); pg.get_by_role('heading',name='Hébergement à Lyon 3e').wait_for()
        pg.get_by_role('button',name='Voir la photo 2').click(); pg.get_by_role('button',name='Proposer ma candidature pour un séjour').click(); pg.get_by_label('Arrivée').wait_for()
        print(w,'fiche scrollW',pg.evaluate('document.documentElement.scrollWidth'),'petits',small(pg),'total estimé absent',pg.get_by_text('Total estimé').count()==0,'quartier',pg.get_by_text('Lyon 3e (Part-Dieu)').count()); pg.screenshot(path=f'/tmp/h-fiche-{w}.png',full_page=True)
        pg.goto(f'{BASE}/annonces/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3',wait_until='networkidle'); pg.get_by_role('heading',name='Hébergement à Villeurbanne').wait_for()
        print(w,'auteur scrollW',pg.evaluate('document.documentElement.scrollWidth'),'adresse',pg.get_by_text('12 rue de la République').count(),'petits',small(pg)); pg.screenshot(path=f'/tmp/h-auteur-{w}.png',full_page=True)
        pg.goto(f'{BASE}/tournois/{EID}/hebergement/nouveau',wait_until='networkidle'); pg.get_by_label('Adresse du logement').wait_for()
        pg.get_by_label('Photo principale').set_input_files('/tmp/a.png'); pg.get_by_label('Autres photos (8 au plus)').set_input_files(['/tmp/a.png','/tmp/b.png'])
        pg.get_by_role('img',name='Aperçu de la photo principale').wait_for()
        pg.wait_for_timeout(500); print(w,'form imgs',pg.evaluate("[...document.querySelectorAll('form img')].map(i=>[i.src.slice(0,20),i.complete,i.naturalWidth])")); print(w,'form scrollW',pg.evaluate('document.documentElement.scrollWidth'),'apercus',pg.evaluate("document.querySelectorAll('form img').length"),'petits',small(pg)); pg.screenshot(path=f'/tmp/h-form-{w}.png',full_page=True)
        ctx.close()
    b.close()
