from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for theme in ('club', 'chaleureux'):
        for name, w, h in (('desk', 1280, 900), ('tel', 390, 844)):
            ctx = b.new_context(viewport={'width': w, 'height': h})
            ctx.add_cookies([{'name': 'theme', 'value': theme, 'url': 'http://127.0.0.1:4173'}])
            pg = ctx.new_page(); pg.goto('http://127.0.0.1:4173/', wait_until='networkidle')
            sw = pg.evaluate('document.documentElement.scrollWidth')
            small = pg.evaluate("""() => [...document.querySelectorAll('a,button')].filter(e => e.offsetParent !== null && !e.classList.contains('sr')).map(e => ({t:(e.innerText||e.getAttribute('aria-label')||'').slice(0,20), h:Math.round(e.getBoundingClientRect().height)})).filter(x => x.h < 44)""")
            print(theme, name, 'scrollWidth', sw, 'vs', w, '| cibles<44:', small)
            pg.screenshot(path=f'/tmp/home-{theme}-{name}.png', full_page=True); ctx.close()
    pg = b.new_page(viewport={'width':1280,'height':800}); pg.goto('http://127.0.0.1:4173/', wait_until='networkidle')
    pg.click('a[aria-label="Voir les 2 tournois"]'); pg.wait_for_url('**/tournois'); print('T323 lien ->', pg.url)
    pg.click('a.logo'); pg.wait_for_url('http://127.0.0.1:4173/'); print('T329 logo ->', pg.url)
    b.close()
