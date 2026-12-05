# Cosmic Drift website

Static GitHub Pages website for cosmicdrift.me. The eCamera Pro and Smart Hub Pro production Expo exports have independent entry points in `ecamera/` and `smart-hub/`.

## Update the catalog

Edit `_site-source/catalog.json` for product concepts, configurations, target prices, related items, bundles and services. The `page` fields identify illustrated offer pages in the approved portfolio. Store approved, product-only WebP illustrations in `assets/concepts/` and supply dimensions and alternative text. Keep the original portfolio, private diagrams and engineering records outside this repository.

Edit `_site-source/pages.json` for general pages. The static templates in `_site-source/build.py` preserve directory-style product URLs. Run the generator and commit both the source and the generated pages.

```sh
python3 _site-source/build.py
python3 -m http.server 3000
```

Open the local server root to check internal paths. GitHub Pages serves the generated files directly. There is no production build dependency.

## Customer interactions

Favorites, comparisons, display preferences and cart selections use browser-local storage. Product and partner inquiries open the visitor's email app. The checkout, billing and financing interfaces are informational demonstrations and do not transmit financial or account data. The CNAME and Expo exports are managed independently of the site generator.

## Browser checks

With the local server running, execute `node _site-source/test-browser.cjs` in a development environment that has Playwright and Chromium. The checks exercise catalog routes, internal links, illustrations, shopping interactions, responsive views and both Expo builds. Set `LIVE_SITE_ORIGIN=https://cosmicdrift.me` to also check the deployed prototypes.
