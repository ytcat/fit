// The gym cleaning of Chapter 1 is a film (adventure/story/gym-sweep.js): opened from its story card on a phone-size touch page, skipped, saved once,
// and the story stands at the next step. Usage: node qa/gym-sweep/phone.cjs [screenshot folder]
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs');
const { chromium } = require('playwright');
const { serve } = require('../free-walk-city/serve.cjs');
(async () => {
  const server = await serve(), browser = await chromium.launch({ executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
    const errors = []; page.on('pageerror', e => errors.push(e.message)); if (process.argv[2]) fs.mkdirSync(process.argv[2], { recursive: true });
    const shot = async name => { if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], name) }); };
    await page.addInitScript(() => { localStorage.setItem('shadowbox-language', 'en'); localStorage.setItem('gotr.adv.nointro', '1'); });
    await page.goto('http://localhost:' + server.address().port, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForSelector('dialog.career-welcome[open],dialog.first-menu[open]', { timeout: 120000 });
    const welcome = page.locator('dialog.career-welcome[open]');
    if (await welcome.count()) { await welcome.locator('input[name=player]').fill('Sweep QA'); await welcome.locator('button[type=submit]').tap(); }
    await page.waitForFunction(() => window.ringfighterGame?.store?.game() && window.AdventureOldTown && window.StoryScenes && window.StoryFlow, null, { timeout: 120000 });
    const before = await page.evaluate(async () => {
      const g = ringfighterGame; localStorage.setItem('gotr.adv.intro.' + g.store.current().id, '1');
      for (const [step, outcome] of [['dream_arrival'], ['dream_gym_talk'], ['first_brick', 'lost']]) await g.store.actionAsync({ type: 'adventure', adventure: 'story', step, outcome });
      return { step: StoryFlow.state(g.store.game(), 1).current.id, coins: GameDomain.wallet(g.store.game()).coins, cartons: !!window.GymDelivery };
    });
    assert.equal(before.step, 'clean_gym'); assert.equal(before.cartons, false, 'the carton game is not part of the story any more');
    await page.evaluate(() => history.replaceState(null, '', '#chapter1-story'));
    await page.locator('dialog.first-menu[open] [data-entry=adventure]').tap({ timeout: 90000 });
    await page.locator('dialog.first-menu[open] [data-adventure-action=continue]').tap({ timeout: 90000 });
    await page.locator('.sf-quest').filter({ hasText: 'Sweep the gym' }).locator('.sf-primary').tap({ timeout: 60000 });
    const main = page.locator('#sfBeat .sf-beat-main'); if (await main.count()) await main.tap();
    const film = page.locator('dialog.dream-scene[open]'); await film.waitFor({ timeout: 120000 });
    await page.waitForFunction(() => window.StoryScenes?.playing === 'dream_clean_gym', null, { timeout: 120000 }); await shot('sweep-start.png');
    await film.locator('.dream-skip').tap();
    await page.waitForFunction(() => StoryFlow.state(ringfighterGame.store.game(), 1).current?.id === 'night_shadow', null, { timeout: 60000 });
    const after = await page.evaluate(() => ({ m: ringfighterGame.store.game().adventure.missions.clean_gym, coins: GameDomain.wallet(ringfighterGame.store.game()).coins }));
    assert.equal(after.m.stars, 3); assert.equal(after.m.plays, 1); assert.ok(after.coins > before.coins, 'the wage is paid'); await shot('sweep-done.png');
    assert.deepEqual(errors, []);
    console.log('PASS gym cleaning film: opened by touch, skipped, saved once with three stars and its wage, next step is the first night');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
