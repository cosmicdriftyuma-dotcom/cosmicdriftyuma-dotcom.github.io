const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = process.cwd();
const catalog = JSON.parse(fs.readFileSync(root + '/_site-source/catalog.json'));
const origin = process.env.SITE_ORIGIN || 'http://127.0.0.1:3000';
const live = process.env.LIVE_SITE_ORIGIN;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000},colorScheme:'dark'});
    const errors = [];
    page.on('pageerror', e => errors.push('Script error: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('Console error: ' + m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    const go = async (route) => assert.equal((await page.goto(origin + route)).status(), 200, route);
    const sections = JSON.parse(fs.readFileSync(root + '/_site-source/pages.json'));
    const routes = ['/', '/catalog/','/subscriptions/',...Object.keys(sections),...catalog.map(p => '/products/' + p.id + '/')];
    const assets = new Set();
    const links = new Set();
    for (const route of routes) {
      await go(route);
      assert.equal(await page.locator('h1').count(),1,route);
      assert.equal(await page.locator('html').getAttribute('lang'),'en',route);
      assert.equal(await page.locator('main').count(),1,route);
      const extracted = await page.evaluate(() => ({
        links: [...document.querySelectorAll('a[href^="/"]')].map(a => a.getAttribute('href')),
        images: [...document.images].map(i => [i.getAttribute('src'),i.alt]),
        unnamed: [...document.querySelectorAll('input,select')].filter(e => !e.labels.length && !e.getAttribute('aria-label')).map(e=>e.id),
      }));
      assert.deepEqual(extracted.unnamed,[],route);
      for (const [src,alt] of extracted.images) { assert(alt,src); assets.add(src); }
      for (const link of extracted.links) links.add(link);
      const product = catalog.find(p => route === '/products/' + p.id + '/');
      if (product?.options) {
        for (const option of product.options) if (option.image) assets.add(option.image.src);
        assert.equal(await page.locator('.price-list li').count(),product.options.length,route);
      }
    }
    const sitemap = await page.request.get(origin + '/sitemap.xml');
    assert(sitemap.ok());
    const entries = [...(await sitemap.text()).matchAll(/<loc>https:\/\/cosmicdrift\.me([^<]+)<\/loc>/g)]
      .map((match) => match[1]).sort();
    const utilities = ['/cart/', '/compare/', '/payment-options/dashboard/'];
    assert.deepEqual(entries, [...routes.filter((route) => !utilities.includes(route)), '/ecamera/', '/smart-hub/'].sort());
    for (const route of utilities) {
      await go(route);
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex');
    }
    for (const link of links) {
      const [path, fragment] = link.split('#');
      assert(routes.includes(path)||['/ecamera/','/smart-hub/'].includes(path),link);
      if (fragment) assert(fs.readFileSync(root+path+'index.html','utf8').includes('id="'+fragment+'"'),link);
    }
    for (const src of assets) {
      const result = await page.request.get(origin+src);
      assert(result.ok(),src);
      assert.equal(result.headers()['content-type'],'image/webp');
      assert.equal(await page.evaluate(async url => {
        const img = new Image(); img.src = url; await img.decode(); return img.naturalWidth > 0;
      },src),true,src);
    }
    console.log('Routes checked:',routes.length,'Internal link targets:',links.size,'Decoded illustrations:',assets.size);

    await go('/catalog/');
    assert.equal(await page.locator('.catalog-grid article:visible').count(),76);
    await page.locator('#catalog-search').fill('4 inch flip out');
    assert.equal(await page.locator('.catalog-grid article:visible').count(),1);
    await page.locator('#catalog-category').selectOption('Gaming');
    assert.equal(await page.locator('.catalog-grid article:visible').count(),0);
    await page.locator('#catalog-search').fill('');
    assert.equal(await page.locator('.catalog-grid article:visible').count(),3);
    await page.locator('[data-favorite="cosmic-drift-play"]').click();
    await page.locator('#favorites-only').check();
    assert.equal(await page.locator('.catalog-grid article:visible').count(),1);
    await page.reload();
    assert.equal(await page.locator('[data-favorite="cosmic-drift-play"]').getAttribute('aria-pressed'),'true');
    await page.locator('[data-compare="cosmic-drift-play"]').click();
    await go('/compare/');
    await page.locator('#compare-select').selectOption('home-hub');
    await page.locator('#compare-add').click();
    assert.equal(await page.locator('td').getByText(/10-inch touchscreen/).count(),1);
    await page.getByRole('button',{name:'Remove Cosmic Drift Play from comparison'}).click();
    assert.equal(await page.locator('#comparison').getByText('Cosmic Drift Play').count(),0);

    await go('/products/cosmic-python/');
    assert.match(await page.locator('[data-product-image] img').getAttribute('src'), /-electric\.webp$/);
    await page.locator('[data-configuration]').selectOption('2');
    assert(await page.locator('[data-product-image]').isHidden());
    assert(await page.locator('[data-no-product-image]').isVisible());
    await page.locator('[data-image="1"]').click();
    assert(await page.locator('[data-product-image]').isVisible());
    assert.match(await page.locator('[data-product-image] img').getAttribute('src'), /-gas\.webp$/);
    assert.equal(await page.locator('[data-configuration]').inputValue(), '1');

    await go('/products/ecamera-pro/');
    await page.locator('[data-configuration]').selectOption('1');
    assert.match(await page.locator('[data-product-image] img').getAttribute('src'),/-52\.webp$/);
    await page.locator('[data-add]').click();
    await go('/cart/');
    assert.equal(await page.getByText('Estimated subtotal $499.00').count(),1);
    await page.locator('[data-quantity]').fill('2');
    await page.locator('[data-quantity]').press('Tab');
    assert.equal(await page.getByText('Estimated subtotal $998.00').count(),1);
    assert(await page.locator('[data-remove]').evaluate((button) => button === document.activeElement));
    await page.locator('[data-quantity]').fill('100');
    await page.locator('[data-quantity]').press('Tab');
    assert.equal(await page.locator('[data-quantity]').inputValue(),'2');
    await page.locator('[data-quantity]').fill('3');
    await page.locator('[data-remove]').click();
    assert.equal(await page.getByText('Your demo cart is empty.').count(),1);

    await go('/payment-options/');
    assert.match(await page.locator('output').textContent(),/\$33\.25/);
    await page.locator('#calculator-price').fill('240');
    await page.locator('#calculator-term').selectOption('24');
    assert.match(await page.locator('output').textContent(),/\$10\.00/);
    await go('/payment-options/dashboard/');
    await page.getByText('Preview a sample hardship request').click();
    assert(await page.getByText(/Example approved month/).isVisible());
    assert.equal(await page.locator('form').count(),0);
    await go('/');
    await page.locator('#theme').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
    await page.locator('#theme').click();
    if (process.env.SITE_SCREENSHOT) await page.screenshot({path:process.env.SITE_SCREENSHOT,fullPage:true});

    for (const width of [320,390,768,1024,1440]) {
      await page.setViewportSize({width,height:900});
      for (const route of ['/','/catalog/','/products/ecamera-pro/','/compare/','/subscriptions/','/payment-options/','/cart/']) {
        await go(route);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),width+' '+route);
      }
    }
    assert.deepEqual(errors,[]);
    await go('/');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to content');
    console.log('Search, filtering, favorites, comparison, gallery, cart, calculator, dashboard, theme and layout checks passed.');

    for (const base of [origin,live].filter(Boolean)) {
      for (const route of ['/ecamera/','/smart-hub/']) {
        const app = await browser.newPage({ignoreHTTPSErrors: base === live && process.env.CHROMIUM_PROXY_TLS === '1'});
        const faults = new Set();
        const scripts = [];
        app.on('pageerror', e => faults.add(e.message));
        app.on('requestfailed', r => faults.add(r.failure().errorText + ' ' + new URL(r.url()).pathname));
        app.on('response', r => {
          if (r.status() >= 400) faults.add(r.status() + ' ' + new URL(r.url()).pathname);
          if (r.url().includes('/_expo/static/js/')) scripts.push(r.status());
        });
        try {
          const result = await app.goto(base + route,{waitUntil:'networkidle',timeout:20000});
          assert.equal(result.status(),200);
          await app.waitForFunction(() => document.querySelector('#root')?.children.length > 0,{},{timeout:8000});
          const iconStatus = await app.evaluate(async () => (await fetch('/favicon.ico')).status);
          if (iconStatus !== 200) faults.add(iconStatus + ' /favicon.ico');
          assert(scripts.length && scripts.every(n => n === 200));
          console.log('Expo',base,route,'bundle loaded and root mounted.', 'Asset findings:',JSON.stringify([...faults]));
          if (base === origin) assert.deepEqual([...faults],[]);
          else assert([...faults].every(fault => fault === '404 /favicon.ico'));
        } catch (error) {
          console.log('Expo',base,route,'FAILED',error.message,[...faults]);
          process.exitCode = 1;
        } finally {
          await app.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
