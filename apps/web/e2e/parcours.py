from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    # T267 : cibles >= 44 px (téléphone)
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.goto('http://127.0.0.1:4173/tournois', wait_until='networkidle')
    small = pg.evaluate("""() => [...document.querySelectorAll('a,button,input,select')]
      .filter(e => e.offsetParent !== null && !e.classList.contains('sr'))
      .map(e => ({t:(e.innerText||e.id||e.tagName).slice(0,25), h:Math.round(e.getBoundingClientRect().height)}))
      .filter(x => x.h < 44)""")
    print('T267 cibles < 44px:', small)
    # T265 : clavier
    pg = b.new_page(viewport={'width': 1280, 'height': 900})
    pg.goto('http://127.0.0.1:4173/tournois', wait_until='networkidle')
    seen = []
    for _ in range(14):
        pg.keyboard.press('Tab')
        seen.append(pg.evaluate("document.activeElement.id || document.activeElement.innerText.slice(0,14)"))
    print('T265 ordre Tab:', seen)
    pg.focus('#q'); pg.keyboard.type('paris'); pg.keyboard.press('Enter'); pg.wait_for_url('**q=paris**')
    print('T265 Entrée lance la recherche ->', pg.url)
    # T218 : recherche -> fiche
    pg.click('text=Voir la fiche >> nth=0'); pg.wait_for_url('**/tournois/1111*')
    print('T218 fiche ->', pg.url.split('/')[-1][:8], '|', pg.inner_text('h1'))
    # connexion + profil (garde)
    pg.goto('http://127.0.0.1:4173/connexion', wait_until='networkidle')
    print('connexion boutons:', [x for x in pg.locator('button').all_inner_texts() if x])
    pg.goto('http://127.0.0.1:4173/profil', wait_until='networkidle'); pg.wait_for_timeout(1500)
    print('T233 /profil sans session ->', pg.url.replace('http://127.0.0.1:4173',''))
    pg.goto('http://127.0.0.1:4173/page-inconnue'); print('404 ->', pg.inner_text('h1'))
    # T206 : visiteur change de thème, mémorisé
    pg.goto('http://127.0.0.1:4173/tournois', wait_until='networkidle')
    pg.click('button:has-text("Chaleureux")'); pg.reload(wait_until='networkidle')
    print('T206 thème après rechargement:', pg.evaluate("document.documentElement.dataset.theme"))
    b.close()
