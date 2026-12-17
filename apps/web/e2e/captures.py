from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    out = []
    for theme in ('club', 'chaleureux'):
        for name, w, h in (('desk', 1280, 900), ('tel', 390, 844)):
            ctx = b.new_context(viewport={'width': w, 'height': h})
            ctx.add_cookies([{'name': 'theme', 'value': theme, 'url': 'http://127.0.0.1:4173'}])
            pg = ctx.new_page()
            pg.goto('http://127.0.0.1:4173/tournois', wait_until='networkidle')
            sw = pg.evaluate('document.documentElement.scrollWidth')
            print(theme, name, 'scrollWidth', sw, 'vs', w)
            pg.screenshot(path=f'/tmp/shot-{theme}-{name}.png', full_page=True)
            ctx.close()
    b.close()
