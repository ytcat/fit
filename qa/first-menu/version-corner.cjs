'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { serve } = require('../free-walk-city/serve.cjs');

(async () => {
  const server = await serve();
  const browser = await chromium.launch({
    executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE || undefined,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  const url = 'http://127.0.0.1:' + server.address().port;
  const labels = [['English', 'Version'], ['עברית', 'גרסה'], ['Русский', 'Версия']];
  async function boot(mobile, viewport) {
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const menu = page.locator('dialog.first-menu[open]');
    const badge = menu.locator('.first-menu-version');
    const home = page.locator('dialog.first-menu[open][data-menu-page=home]');
    await home.waitFor({ timeout: 30000 });
    const version = await page.evaluate(() => window.APP_VERSION.number);
    const tap = locator => mobile ? locator.tap({ timeout: 30000 }) : locator.click({ timeout: 30000 });
    async function assertHome(caption) {
      await badge.waitFor();
      assert.equal(await badge.count(), 1, 'one Home badge');
      assert.equal(await badge.locator('bdi').innerText(), 'v' + version);
      assert.match(await badge.ariaSnapshot(), new RegExp(caption + ' ' + version.replaceAll('.', '\\.')));
      assert.equal(await badge.evaluate(el => el.tabIndex), -1);
      const fit = await badge.evaluate(el => {
        const b = el.getBoundingClientRect(), style = getComputedStyle(el);
        const overlaps = [...el.closest('dialog').querySelectorAll('button')].some(button => {
          const r = button.getBoundingClientRect();
          return b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top;
        });
        return { top: b.top, right: innerWidth - b.right, size: parseFloat(style.fontSize), overlaps, pointer: style.pointerEvents };
      });
      assert.ok(fit.top >= 8 && fit.right >= 8 && fit.size >= 12 && !fit.overlaps && fit.pointer === 'none', JSON.stringify(fit));
    }
    return { page, menu, badge, home, tap, assertHome, errors };
  }
  try {
    const phone = await boot(true, { width: 393, height: 852 });
    for (const [name, caption] of labels) {
      await phone.tap(phone.home.locator('.first-menu-settings-row'));
      await phone.page.locator('dialog.first-menu[open][data-menu-page=settings]').waitFor();
      assert.equal(await phone.badge.count(), 0, 'Settings has no badge');
      await phone.tap(phone.menu.getByRole('button', { name, exact: true }));
      await phone.tap(phone.menu.locator('.first-menu-square'));
      await phone.assertHome(caption);
    }
    if (process.argv[2]) await phone.page.screenshot({ path: process.argv[2], animations: 'disabled' });
    for (const viewport of [{ width: 320, height: 568 }, { width: 852, height: 393 }]) {
      await phone.page.setViewportSize(viewport);
      await phone.assertHome('Версия');
    }
    await phone.tap(phone.home.locator('[data-entry=adventure]'));
    await phone.page.locator('dialog.first-menu[open][data-menu-page=adventure]').waitFor();
    assert.equal(await phone.badge.count(), 0, 'Adventure submenu has no badge');
    await phone.tap(phone.menu.locator('.first-menu-adventure-back'));
    await phone.assertHome('Версия');
    assert.deepEqual(phone.errors, []);
    await phone.page.close();
    const desktop = await boot(false, { width: 1440, height: 900 });
    await desktop.assertHome('Version');
    assert.deepEqual(desktop.errors, []);
    console.log('PASS canonical version badge on Home: EN/HE/RU, 393/320/landscape + desktop, accessibility, no overlap, no duplicate/submenu badge');
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
