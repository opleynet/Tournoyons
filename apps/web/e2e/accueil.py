from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:4173'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for theme, w in (('club', 1280), ('chaleureux', 390)):
        ctx = b.new_context(viewport={'width': w, 'height': 900})
        ctx.add_cookies([{'name': 'theme', 'value': theme, 'url': BASE}])
        pg = ctx.new_page(); pg.goto(BASE + '/', wait_until='networkidle')
        arts = pg.get_by_role('article')
        print(theme, w, 'scrollWidth', pg.evaluate('document.documentElement.scrollWidth'), 'colonnes:', [a.get_by_role('heading').inner_text() for a in arts.all()])
        xs = pg.evaluate("[...document.querySelectorAll('article')].map(a=>[Math.round(a.getBoundingClientRect().x),Math.round(a.getBoundingClientRect().y)])")
        print('positions', xs)
        print(pg.get_by_role('article').nth(1).inner_text().replace('\n', ' | '))
        small = pg.evaluate("""() => [...document.querySelectorAll('main a,main button')].filter(e => e.offsetParent !== null).map(e => ({t:(e.innerText||'').slice(0,24), h:Math.round(e.getBoundingClientRect().height)})).filter(x => x.h < 44)""")
        print('cibles <44px:', small)
        pg.screenshot(path=f'/tmp/accueil-{theme}-{w}.png', full_page=True); ctx.close()
    b.close()
