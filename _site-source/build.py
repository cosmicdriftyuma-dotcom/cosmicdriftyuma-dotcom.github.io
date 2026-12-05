"""Generate the public GitHub Pages site using only public catalog data."""
from html import escape as h
from pathlib import Path
from urllib.parse import quote
import json

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(__file__).parent
CATALOG = json.loads((SOURCE / 'catalog.json').read_text())
PRODUCTS = {item['id']: item for item in CATALOG}
EMAIL = 'cosmicdriftyuma@gmail.com'
SITE_URL = 'https://cosmicdrift.me'
NAV = [('Catalog', '/catalog/'), ('Apps', '/apps/'), ('Services', '/subscriptions/'),
       ('Affordability', '/payment-options/'), ('Company', '/about/')]
UTILITY_ROUTES = {'/cart/', '/compare/', '/payment-options/dashboard/'}
SITE_ROUTES = set()
TIERS = {'Services': 'Proposed service', 'Bundles': 'Proposed bundle'}


def money(value):
    return f'${value:,.2f}'.removesuffix('.00')


def email(subject):
    return f'mailto:{EMAIL}?subject={quote(subject)}'


def link(label, url, css=''):
    return f'<a class="{h(css)}" href="{h(url)}">{h(label)}</a>'


def button(label, url):
    return link(label, url, 'button')


def product_url(item):
    return f"/products/{item['id']}/"


def picture(art, eager=False):
    load = 'eager' if eager else 'lazy'
    return (f'<img src="{h(art["src"])}" width="{art["width"]}" height="{art["height"]}" '
            f'alt="{h(art["alt"])}" loading="{load}" decoding="async">')


def eyebrow(text):
    return f'<p class="eyebrow">{h(text)}</p>'


def heading(title, description='', label=''):
    return (f'<header class="page-heading">{eyebrow(label) if label else ""}<h1>{h(title)}</h1>'
            f'<p class="lede">{h(description)}</p></header>' if description else
            f'<header class="page-heading">{eyebrow(label) if label else ""}<h1>{h(title)}</h1></header>')


def panel(title, body):
    return f'<section class="panel"><h2>{h(title)}</h2>{body}</section>'


def grid(*panels):
    return '<div class="grid">' + ''.join(panels) + '</div>'


def page(route, title, body, description=''):
    SITE_ROUTES.add(route)
    indexing = ('<meta name="robots" content="noindex">' if route in UTILITY_ROUTES
                else f'<link rel="canonical" href="{SITE_URL}{route}">')
    mark = ('<span class="logomark" aria-hidden="true"></span>'
            '<span>COSMIC<span class="wordmark-accent"> DRIFT</span></span>')
    navigation = ''.join(
        f'<a href="{url}"{" aria-current=page" if route == url else ""}>{label}</a>'
        for label, url in NAV
    )
    document = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="{h(description or title + ' from Cosmic Drift in Yuma, Arizona.')}">
<title>{h(title)} | Cosmic Drift</title>
{indexing}
<link rel="icon" href="/assets/brand-icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/cosmic-style.css">
<script src="/assets/catalog-data.js" defer></script>
<script src="/assets/site.js" defer></script>
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<div class="topbar"><div class="shell topbar-inner">
<a class="wordmark" href="/" aria-label="Cosmic Drift home">{mark}</a>
<nav aria-label="Main navigation">{navigation}</nav>
<div class="toolbar">
<a href="/cart/" class="utility">Demo cart <span id="cart-count" aria-hidden="true"></span></a>
<button class="utility" type="button" id="theme" aria-label="Toggle light display" aria-pressed="false">◐</button>
</div></div></div>
<main class="shell" id="main">{body}</main>
<footer><div class="shell footer-inner">
<div><a class="wordmark" href="/" aria-label="Cosmic Drift home">{mark}</a><p>Yuma, Arizona · Technology Beyond Limits</p></div>
<nav aria-label="Footer navigation">
{''.join(link(label,url) for label,url in [('Ecosystem','/ecosystem/'),('Partnerships','/partners/'),('Support','/support/'),('Contact','/contact/'),('Privacy','/privacy/'),('Terms','/terms/')])}
</nav></div></footer>
<div id="announcement" role="status" class="announcement"></div>
</body>
</html>
'''
    output = ROOT / route.strip('/') / 'index.html'
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(document, encoding='utf-8')


def item_art(item):
    return item.get('image') or next((option['image'] for option in item.get('options', []) if 'image' in option), None)


def service_price(item):
    return ('$8–$12 per user/month' if item['monthly'] is None
            else f"{money(item['monthly'])}/month")


def card(item, tools=False, eager=False):
    art = item_art(item)
    price = item.get('options', [{}])[0].get('price')
    if item['category'] == 'Services':
        caption = service_price(item)
    elif price is None:
        caption = 'Target price pending'
    else:
        prefix = 'From ' if sum(o['price'] is not None for o in item['options']) > 1 else ''
        caption = f'{prefix}{money(price)} target'
    image_link = f'<a class="card-art" href="{product_url(item)}" tabindex="-1" aria-hidden="true">{picture(art, eager)}</a>' if art else ''
    actions = (f'<div class="card-actions"><button type="button" data-favorite="{item["id"]}" aria-pressed="false">Favorite</button>'
               f'<button type="button" data-compare="{item["id"]}" aria-pressed="false">Compare</button></div>') if tools else ''
    kind = TIERS.get(item['category'], 'Concept product')
    return (f'<article class="product-card" data-item="{item["id"]}" data-category="{h(item["category"])}">'
            f'{image_link}<div class="card-body">{eyebrow(item["category"])}'
            f'<h3>{link(item["name"], product_url(item))}</h3><p>{h(item["summary"])}</p>'
            f'<p class="price">{h(caption)}</p><small>{kind}</small>{actions}</div></article>')


def home():
    hero_art = item_art(PRODUCTS['ecamera-pro'])
    featured = ['home-hub-plus', 'cosmic-drift-play', 'karaoke-party-tower']
    body = f'''<section class="hero">
<div class="hero-copy">{eyebrow('Yuma, Arizona · Independent technology design')}
<h1>Technology<br><span>Beyond Limits.</span></h1>
<p class="lede">Explore the Cosmic Drift concept portfolio, from creator cameras and connected homes to gaming and everyday inventions.</p>
<div class="actions">{button('Explore the catalog →','/catalog/')}{link('Try our apps','/apps/','button secondary')}</div></div>
<figure class="hero-art">{picture(hero_art, True)}
<figcaption><span>eCamera Pro</span><span>Concept illustration</span></figcaption></figure>
</section>
<section class="feature-section"><div class="section-heading"><h2>Explore the lineup</h2>{link('Browse all concepts →','/catalog/')}</div>
<div class="grid">{''.join(card(PRODUCTS[key]) for key in featured)}</div></section>
<section class="feature-section"><div class="section-heading"><h2>Explore Cosmic Drift</h2></div>
{grid(panel('Application prototypes','<p>Try the eCamera Pro and Smart Hub Pro software builds.</p>'+link('Open applications →','/apps/')),
panel('Payment and affordability','<p>Learn about proposed hardship assistance, installments and credit-building opportunities.</p>'+link('Explore affordability →','/payment-options/')),
panel('Build with us','<p>Connect with Cosmic Drift about engineering, manufacturing, retail or investment.</p>'+link('Partnership inquiries →','/partners/')))}</section>'''
    page('/', 'Technology Beyond Limits', body)


def catalog():
    categories = sorted({item['category'] for item in CATALOG})
    options = ''.join(f'<option>{h(name)}</option>' for name in categories)
    body = heading('Product catalog', 'Browse 63 concepts, eight bundles and five proposed subscription services.')
    body += f'''<div class="catalog-controls" id="catalog-controls">
<label>Search the catalog<input id="catalog-search" type="search" placeholder="Search products or configurations"></label>
<label>Category<select id="catalog-category"><option value="">All categories</option>{options}</select></label>
<label class="check"><input type="checkbox" id="favorites-only"> Favorites only</label>
</div>
<div class="section-heading"><p id="catalog-count" role="status"></p>{link('Product comparison →','/compare/')}</div>
<p id="catalog-empty" hidden>No matching products. Try a different search or category.</p>
<div class="grid catalog-grid">{''.join(card(item, tools=True, eager=i<3) for i,item in enumerate(CATALOG))}</div>'''
    page('/catalog/', 'Product catalog', body)


def bundle_contents(item):
    entries = []
    subtotals = []
    for key, option, qty in item['includes']:
        if option is None:
            entries.append(f'<li>{h(key)}</li>')
            continue
        product = PRODUCTS[key]
        choice = product['options'][option]
        subtotals.append(choice['price'] * qty)
        entries.append(f'<li>{qty} × {link(product["name"], product_url(product))} · {h(choice["label"])}</li>')
    savings = sum(subtotals) - item['options'][0]['price']
    verified = len(subtotals) == len(item['includes']) and savings > 0
    savings_text = f'<p>Proposed savings of {money(savings)} against the separate target prices.</p>' if verified else ''
    return panel('Included in the bundle', '<ul>' + ''.join(entries) + '</ul>' + savings_text)


def product(item):
    name = item['name']
    category = item['category']
    art = item_art(item)
    related = [r for r in CATALOG if r['category'] == category and r is not item][:3]
    if item.get("related"):
        related = [PRODUCTS[key] for key in item["related"]]
    status = TIERS.get(category, 'Concept product · In development')
    description = item['description']
    if category == 'Services':
        meta = f'<p class="price">{service_price(item)}</p><p>Proposed subscription. Service is in development.</p>'
    else:
        options = item['options']
        selector = ''.join(
            f'<option value="{i}">{h(o["label"])} · {money(o["price"]) if o["price"] is not None else "Price pending"}</option>'
            for i, o in enumerate(options)
        )
        prices = ''.join(
            f'<li><span>{h(o["label"])}</span><strong>{money(o["price"]) if o["price"] is not None else "Pending"}</strong></li>'
            for o in options
        )
        can_add = options[0]['price'] is not None
        cart = ('<button class="button secondary" type="button" data-add>Add to demo cart</button>' if can_add else '')
        meta = (f'<h2>Configurations</h2><ul class="price-list">{prices}</ul>'
                '<p class="muted">Proposed U.S. retail targets, subject to manufacturing costs and availability.</p>'
                f'{f"<label>Choose configuration<select data-configuration>{selector}</select></label>" if len(options)>1 else ""}'
                f'{f"<p>{h(item["note"])}</p>" if item.get("note") else ""}{cart}')
    images = ''
    if art:
        thumbs = [o for o in item.get('options',[]) if 'image' in o]
        controls = ''
        if len(thumbs) > 1:
            controls = '<div class="gallery-controls" aria-label="Illustration views">' + ''.join(
                f'<button type="button" data-image="{i}" aria-pressed="{str(i==0).lower()}">{h(o["label"])}</button>'
                for i, o in enumerate(item['options']) if 'image' in o
            ) + '</div>'
        shared = ('<p class="muted">Some configurations share the same source rendering.</p>'
                  if item.get("sharedIllustration") else "")
        is_partial_gallery = bool(thumbs) and len(thumbs) < len(item['options'])
        missing = ('<p class="muted" data-no-product-image hidden>'
                   'An original illustration for this configuration is unavailable.</p>' if is_partial_gallery else '')
        caption = h(item.get('illustrationCaption', 'Original concept illustration'))
        images = (f'<div class="gallery"><figure data-product-image>{picture(art, True)}'
                  f'<figcaption>{caption}</figcaption></figure>{missing}{controls}{shared}</div>')
    inquiries = f'''<div class="actions">
{button('Register interest',email(f'Interest in {name}'))}
{link('Manufacturing inquiries',email(f'Manufacturing partnership · {name}'),'button secondary')}
</div><p class="muted">Register interest opens your email app.</p>'''
    app = {'ecamera-pro': ('Try the eCamera Pro app prototype','/ecamera/'),
           'home-hub': ('Try the Smart Hub Pro app prototype','/smart-hub/')}.get(item['id'])
    if app:
        inquiries += '<p>' + link(*app) + '</p>'
    bundle = bundle_contents(item) if category == 'Bundles' else ''
    parent_label, parent_url = ('Subscriptions', '/subscriptions/') if category == 'Services' else ('Catalog', '/catalog/')
    details = (f'<div class="detail-layout{" with-art" if art else ""}" data-product="{item["id"]}">{images}'
               f'<section class="panel"><h2>Planned features and uses</h2><p>{h(description)}</p>'
               f'{meta}{inquiries}</section></div>')
    content = f'''<p class="breadcrumbs">{link(parent_label,parent_url)} / {h(category)}</p>
{heading(name,label=status)}{details}{bundle}
<section class="feature-section"><h2>Related {('services' if category == 'Services' else 'concepts')}</h2>
<div class="grid">{''.join(card(entry) for entry in related)}</div></section>'''
    page(product_url(item), name, content, description)


def subscriptions():
    services = [r for r in CATALOG if r['category'] == 'Services']
    rows = ''.join(f'<tr><th scope="row">{link(r["name"],product_url(r))}</th>'
                   f'<td>{h(service_price(r))}</td><td>{h(r["description"])}</td></tr>' for r in services)
    page('/subscriptions/', 'Subscriptions',
         heading('Subscriptions', 'Compare the proposed backup, connected home and creative plans.') +
         '<div class="table-wrap"><table><caption>Proposed U.S. subscription pricing</caption>'
         '<thead><tr><th scope="col">Plan</th><th scope="col">Pricing</th><th scope="col">Planned benefits</th></tr></thead>'
         f'<tbody>{rows}</tbody></table></div><p>{link("Payment and affordability →","/payment-options/")}</p>')


def other_pages():
    pages = json.loads((SOURCE / 'pages.json').read_text())
    for route, spec in pages.items():
        sections = []
        for name, copy, *action in spec.get('sections', []):
            body = ''.join(f'<p>{h(p)}</p>' for p in copy)
            if action:
                label, target = action[0]
                body += button(label, email(target[7:]) if target.startswith('mailto:') else target)
            sections.append(panel(name, body))
        widget = spec.get('widget', '')
        widget_markup = (SOURCE / (widget + '.html')).read_text() if widget else ''
        page(route, spec['title'], heading(spec['title'], spec.get('intro','')) +
             (grid(*sections) if sections else '') + widget_markup)


def write_sitemap():
    routes = sorted((SITE_ROUTES - UTILITY_ROUTES) | {'/ecamera/', '/smart-hub/'})
    entries = ''.join(f'  <url><loc>{SITE_URL}{route}</loc></url>\n' for route in routes)
    (ROOT / 'sitemap.xml').write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f'{entries}</urlset>\n',
        encoding='utf-8',
    )
    (ROOT / 'robots.txt').write_text(f'User-agent: *\nSitemap: {SITE_URL}/sitemap.xml\n', encoding='utf-8')


if __name__ == '__main__':
    home()
    catalog()
    for item in CATALOG:
        product(item)
    subscriptions()
    other_pages()
    write_sitemap()
    public = {r['id']: {k: v for k,v in r.items() if k not in ('includes', 'note', 'sharedIllustration', 'related')} for r in CATALOG}
    (ROOT / 'assets/catalog-data.js').write_text(
        'window.cosmicCatalog = ' + json.dumps(public, ensure_ascii=False, separators=(',', ':')) + ';\n'
    )
