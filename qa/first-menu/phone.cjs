const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('../free-walk-city/serve.cjs');

async function main() {
  const destination = process.argv[2];
  const server = await serve();
  const browser = await chromium.launch({ executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE || undefined, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('gotr.adv.nointro', '1'));
    await page.goto('http://localhost:' + server.address().port);
    const welcome = page.locator('dialog.career-welcome[open]');
    await welcome.locator('input[name=player]').fill('Leo King', { timeout: 180000 });
    await welcome.locator('button[type=submit]').tap();

    const menu = page.locator('dialog.first-menu[open]');
    await menu.waitFor({ timeout: 30000 });
    assert.equal(await menu.locator('.first-menu-choice').count(), 6);
    assert.equal(await menu.getAttribute('dir'), 'ltr');
    const initial = await menu.locator('.first-menu-language').evaluate(el => ({
      text: el.textContent, background: getComputedStyle(el).backgroundColor,
      border: getComputedStyle(el).borderTopWidth, outline: getComputedStyle(el).outlineStyle,
      hit: el.getBoundingClientRect().height
    }));
    assert.deepEqual(initial, { text: 'EN', background: 'rgba(0, 0, 0, 0)', border: '0px', outline: 'none', hit: 44 });
    for (const [width, height] of [[393, 852], [393, 650], [375, 667], [320, 568]]) {
      await page.setViewportSize({ width, height });
      const layout = await menu.evaluate(el => ({
        artWidth: el.querySelector('.first-menu-art').getBoundingClientRect().width,
        artHeight: el.querySelector('.first-menu-art').getBoundingClientRect().height,
        nameCenter: (() => {
          const name = el.querySelector('.first-menu-player-name').getBoundingClientRect();
          return name.y + name.height / 2;
        })(),
        height: el.clientHeight, scrollHeight: el.scrollHeight,
        rows: [...el.querySelectorAll('.first-menu-choice')].map(row => {
          const rect = row.getBoundingClientRect();
          return [rect.height, rect.bottom, getComputedStyle(row, '::before').clipPath];
        }),
        adventureEdge: getComputedStyle(el.querySelector('.first-menu-primary'), '::after').clipPath,
      }));
      assert.equal(Math.round(layout.artWidth), width);
      assert.ok(Math.abs(layout.artHeight - width * 436 / 393) < 1, JSON.stringify(layout));
      assert.ok(Math.abs(layout.nameCenter - Math.min(layout.artHeight * .949, layout.artHeight - 22)) < 2, JSON.stringify(layout));
      assert.ok(layout.scrollHeight <= layout.height + 1, JSON.stringify(layout));
      assert.ok(layout.rows.every(([hit, bottom]) => hit >= 30 && bottom <= height + 1), JSON.stringify(layout));
      assert.ok(layout.rows.slice(0, 5).every(row => row[2] === layout.rows[0][2]), JSON.stringify(layout));
      const run = Number(layout.adventureEdge.match(/polygon\(([\d.]+)px/)[1]);
      assert.ok(Math.abs(run - (layout.rows[0][0] - 2) * .4245) < .05, JSON.stringify(layout));
      // At these widths the Adventure line inset and the other four strips follow the same angle.
      assert.match(layout.rows[0][2], /10px 100%, 5px 100%/);
      if (destination) await page.screenshot({ path: path.join(destination, `menu-${width}x${height}-en.png`) });
    }
    await page.setViewportSize({ width: 393, height: 650 });
    const pen = menu.getByRole('button', { name: 'Edit name' });
    assert.equal(await pen.locator('svg').count(), 1);
    assert.equal(await pen.textContent(), '');
    assert.ok(await pen.evaluate(el => el.offsetWidth >= 44 && el.offsetHeight >= 44));
    const nameStyle = await menu.locator('.first-menu-player-name').evaluate(el => {
      const box = el.getBoundingClientRect(), row = el.parentElement.getBoundingClientRect();
      return { centerError: Math.abs(box.x + box.width / 2 - row.x - row.width / 2), weight: getComputedStyle(el).fontWeight, size: parseFloat(getComputedStyle(el).fontSize), plane: getComputedStyle(el).transform };
    });
    assert.ok(nameStyle.centerError >= 7 && nameStyle.centerError <= 9 && Number(nameStyle.weight) >= 800 && nameStyle.size >= 24 && nameStyle.plane.startsWith('matrix3d('), JSON.stringify(nameStyle));
    const nib = await pen.locator('svg').boundingBox();
    const pressedPen = await page.evaluate(({x, y}) => document.elementFromPoint(x, y)?.closest('.first-menu-name-edit') !== null, { x: nib.x + nib.width / 2, y: nib.y + nib.height / 2 });
    assert.ok(pressedPen);
    await page.touchscreen.tap(nib.x + nib.width / 2, nib.y + nib.height / 2);
    await menu.getByRole('textbox', { name: 'Player name' }).fill('Menu Preview');
    await menu.getByRole('button', { name: 'Save', exact: true }).tap();
    assert.equal(await menu.locator('.first-menu-player-name').textContent(), 'Menu Preview');
    await menu.getByRole('button', { name: 'Language' }).tap();
    assert.ok(await menu.getByRole('button', { name: 'English' }).isVisible());
    await menu.getByRole('button', { name: 'Back' }).tap();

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
    assert.ok(await menu.locator('[data-adventure-action=new]').isVisible());
    await menu.locator('[data-adventure-action=continue]').tap();
    await page.locator('dialog.game-home[open]').waitFor({ timeout: 30000 });
    assert.equal(await menu.count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS four touchscreen viewports, plain language button, edit name, localized LTR settings, sound and Adventure Continue');
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
