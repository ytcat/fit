const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('../free-walk-city/serve.cjs');

async function main() {
  const destination = process.argv[2];
  const server = await serve();
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('gotr.adv.nointro', '1'));
    await page.goto('http://localhost:' + server.address().port);
    const welcome = page.locator('dialog.career-welcome[open]');
    await welcome.locator('input[name=player]').fill('Menu QA', { timeout: 180000 });
    await welcome.locator('button[type=submit]').tap();

    const menu = page.locator('dialog.first-menu[open]');
    await menu.waitFor({ timeout: 30000 });
    assert.equal(await menu.locator('.first-menu-choice').count(), 6);
    assert.equal(await menu.getAttribute('dir'), 'ltr');
    const art = await menu.locator('.first-menu-art').boundingBox();
    assert.equal(Math.round(art.width), 393);
    assert.equal(Math.round(art.height), 436);
    if (destination) await page.screenshot({ path: path.join(destination, 'menu-393-en.png') });

    await menu.getByRole('button', { name: 'Settings' }).tap();
    await menu.getByRole('button', { name: 'עברית' }).tap();
    assert.deepEqual(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir, localStorage.getItem('shadowbox-language')]), ['he', 'ltr', 'he']);
    const sound = menu.getByRole('switch');
    const before = await sound.getAttribute('aria-checked');
    await sound.tap();
    assert.notEqual(await sound.getAttribute('aria-checked'), before);
    await menu.getByRole('button', { name: 'Русский' }).tap();
    assert.deepEqual(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir, localStorage.getItem('shadowbox-language')]), ['ru', 'ltr', 'ru']);
    if (destination) await page.screenshot({ path: path.join(destination, 'settings-393-ru.png') });

    await menu.getByRole('button', { name: 'Назад' }).tap();
    const adventure = menu.getByRole('button', { name: 'Приключение' });
    if (destination) await page.screenshot({ path: path.join(destination, 'menu-393-ru.png') });
    await adventure.tap();
    await page.locator('dialog.game-home[open]').waitFor({ timeout: 30000 });
    assert.equal(await menu.count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS 393×852 touchscreen menu, localized LTR settings, sound and Adventure entry');
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
