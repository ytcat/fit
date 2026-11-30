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
    await page.waitForFunction(()=>!!ringfighterGame.store.current(),null,{timeout:120000});
    assert.equal(await page.locator('dialog.career-welcome[open]').count(),0);
    await page.evaluate(()=>app.engine.career.editPlayerName('Alexander Stone'));
    await page.evaluate(()=>GameMainMenu.refreshProfile());
    const menu = page.locator('dialog.first-menu[open]');
    await menu.waitFor({ timeout: 30000 });
    assert.equal(await menu.locator('.first-menu-choice').count(), 6);
    assert.equal(await menu.getAttribute('dir'), 'ltr');
    assert.equal(await menu.locator('.first-menu-art filter feColorMatrix').count(), 1);
    assert.equal(await menu.locator('.first-menu-bar').count(), 0);
    assert.equal(await menu.getByRole('button', { name: 'Language', exact: true }).count(), 0);
    const idleColors = await menu.locator('.first-menu-choice').evaluateAll(rows => rows.map(row => getComputedStyle(row, '::after').backgroundImage));
    assert.equal(new Set(idleColors).size, 1, 'all six rows have the same idle background');
    assert.match(idleColors[0], /rgb\(28, 28, 28\).*rgb\(17, 17, 17\)/);

    async function tapAndVerifySelection(choice, destination, doubleTap = false) {
      await menu.evaluate((el, { destination, doubleTap }) => {
        window.menuSelectionProof = [];
        el.addEventListener('click', event => {
          const row = event.target.closest('.first-menu-choice');
          if (!row) return;
          const start = performance.now();
          if (doubleTap) [...el.querySelectorAll('.first-menu-choice')].find(candidate => candidate !== row).click();
          window.menuSelectionProof.push({
            selected: [...el.querySelectorAll('.is-selected')].map(node => node === row),
            home: el.dataset.menuPage,
            color: getComputedStyle(row, '::after').backgroundImage,
          });
          const observer = new MutationObserver(() => {
            if (el.dataset.menuPage !== destination) return;
            window.menuSelectionProof.push(performance.now() - start);
            observer.disconnect();
          });
          observer.observe(el, { attributes: true, attributeFilter: ['data-menu-page'] });
        }, { once: true });
      }, { destination, doubleTap });
      await choice.tap();
      await page.waitForFunction(() => window.menuSelectionProof?.length === 2);
      const [firstFrame, elapsed] = await page.evaluate(() => window.menuSelectionProof);
      assert.deepEqual(firstFrame.selected, [true], 'only the touched row is selected, even on a second tap');
      assert.equal(firstFrame.home, 'home', 'menu stays on Home while red');
      assert.match(firstFrame.color, /rgb\(201, 35, 25\)/);
      assert.ok(elapsed >= 995, `navigation did not wait one second: ${elapsed}ms`);
    }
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
        adventureEdge: getComputedStyle(el.querySelector('[data-entry=adventure]'), '::after').clipPath,
      }));
      assert.equal(Math.round(layout.artWidth), width);
      assert.ok(Math.abs(layout.artHeight - width * 436 / 393) < 1, JSON.stringify(layout));
      assert.ok(Math.abs(layout.nameCenter - (layout.artHeight + 13.5)) < 2, JSON.stringify(layout));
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
    assert.equal(await menu.locator('input').count(), 0);
    assert.equal(await menu.getByRole('button', { name: 'Edit name' }).count(), 0);
    const player = menu.locator('.first-menu-player-name');
    const display = await player.evaluate(el => {
      const box = el.getBoundingClientRect(), row = el.parentElement.getBoundingClientRect();
      return { center: Math.abs(box.x + box.width / 2 - row.x - row.width / 2), transform: getComputedStyle(el).transform, clipped: el.scrollWidth > el.clientWidth + 1 };
    });
    assert.ok(display.center < 1 && display.transform === 'none' && !display.clipped, JSON.stringify(display));
    await tapAndVerifySelection(menu.getByRole('button', { name: 'Settings' }), 'settings', true);
    assert.ok(await menu.getByRole('button', { name: 'English' }).isVisible());
    const field = menu.getByLabel('Player name');
    assert.equal(await field.inputValue(), 'Alexander Stone');
    await field.fill('A longer menu profile name');
    await menu.getByRole('button', { name: 'Save', exact: true }).tap();
    assert.equal(await menu.locator('.first-menu-settings-profile [role=status]').textContent(), 'Name saved.');
    await menu.getByRole('button', { name: 'Back' }).tap();
    assert.equal(await player.textContent(), 'A longer menu profile name');
    await menu.getByRole('button', { name: 'Settings' }).tap();
    assert.equal(await field.inputValue(), 'A longer menu profile name');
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
    assert.equal(await menu.locator('.first-menu-bar').count(), 0);
    const adventure = menu.getByRole('button', { name: 'Приключение' });
    if (destination) await page.screenshot({ path: path.join(destination, 'menu-393-ru.png') });
    await tapAndVerifySelection(adventure, 'adventure');
    assert.ok(await menu.locator('[data-adventure-action=new]').isVisible());
    await menu.locator('[data-adventure-action=continue]').tap();
    await page.locator('dialog.game-home[open]').waitFor({ timeout: 30000 });
    assert.equal(await menu.count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS four touchscreen viewports, Settings-only language and name, localized LTR settings, sound, one-second tap feedback and Adventure Continue');
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
