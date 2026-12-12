// Read-only diagnostics and ordinary UI actions in a disposable browser context.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

const { values: args } = parseArgs({
  options: {
    url: { type: 'string' },
    out: { type: 'string' },
    sha: { type: 'string' },
    engine: { type: 'string', default: 'webkit' },
    executable: { type: 'string' },
    width: { type: 'string', default: '402' },
    height: { type: 'string', default: '874' },
    arrival: { type: 'string' },
    video: { type: 'boolean' },
    headful: { type: 'boolean' }
  }
});
const { url, out, engine, executable, arrival } = args;
const width = Number(args.width), height = Number(args.height);
const validSize = size => Number.isSafeInteger(size) && size >= 200 && size <= 4096;
if (!url || !out || !['webkit', 'chromium'].includes(engine) || !validSize(width) || !validSize(height) ||
    (arrival && !['natural', 'skip'].includes(arrival)) || (args.sha && !/^[a-f\d]{40}$/.test(args.sha))) {
  throw Error('Usage: probe.cjs --url URL --out NEW_DIRECTORY [--sha COMMIT --engine webkit|chromium --executable PATH --width 402 --height 874 --arrival natural|skip --video --headful]');
}
if (!['http:', 'https:'].includes(new URL(url).protocol)) throw Error('HTTP(S) only');
fs.mkdirSync(out);

const report = {
  url, sha: args.sha ?? null, engine, viewport: { width, height }, touch: true,
  physicalDevice: false, profile: 'fresh disposable context', coverage: [], events: []
};
let browser, context, page, tracing, stage = 'browser launch';
const log = (type, data) => report.events.push({ at: new Date().toISOString(), type, data });
const check = (test, ok, actual) => report.coverage.push({ test, status: ok ? 'PASS' : 'FAIL', actual });
const shot = name => page.screenshot({ path: path.join(out, name + '.png'), timeout: 30000 });
async function tap(target, label, timeout = 20000) {
  log('action', label);
  await target.tap({ timeout });
}

async function run() {
  const pw = require('playwright');
  report.playwrightVersion = require('playwright/package.json').version;
  browser = await pw[engine].launch({
    executablePath: executable, headless: !args.headful,
    args: engine === 'chromium' ? ['--enable-unsafe-swiftshader'] : []
  });
  report.browserVersion = browser.version();
  context = await browser.newContext({
    viewport: { width, height }, screen: { width, height },
    isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'en-US',
    ...(args.video ? { recordVideo: { dir: out } } : {})
  });
  await context.tracing.start({ screenshots: true, snapshots: true });
  tracing = true;
  page = await context.newPage();
  page.on('pageerror', error => log('pageerror', error.message));
  page.on('crash', () => log('crash', page.url()));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) log('console', message.text());
  });
  page.on('requestfailed', request => log('requestfailed', { url: request.url(), error: request.failure()?.errorText }));
  page.on('response', response => {
    if (response.status() >= 400) log('http-error', { url: response.url(), status: response.status() });
  });
  await page.addInitScript(() => {
    const perf = window.__gotrProbe = { contextLost: 0, gapsOver100Ms: 0, maxGapMs: 0, frames: 0 };
    document.addEventListener('webglcontextlost', () => perf.contextLost++, true);
    let last;
    function frame(now) {
      if (last !== undefined) {
        const gap = Math.round(now - last);
        if (gap > 100) perf.gapsOver100Ms++;
        perf.maxGapMs = Math.max(perf.maxGapMs, gap);
      }
      last = now;
      perf.frames++;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });

  stage = 'boot';
  const start = Date.now();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  const home = page.locator('dialog.first-menu[open][data-menu-page=home]');
  const welcome = page.locator('dialog.career-welcome[open]');
  await home.or(welcome).first().waitFor({ state: 'visible', timeout: 120000 });
  report.initialReadyMs = Date.now() - start;
  report.version = await page.evaluate(() => window.APP_VERSION ?? null);
  check('runtime version reported', typeof report.version?.number === 'string', report.version);
  await shot('initial');
  if (await welcome.isVisible()) {
    stage = 'welcome';
    await welcome.locator('input[name=player]').fill('Disposable GOTR QA');
    await tap(welcome.locator('button[type=submit]'), 'Submit the welcome profile');
    await welcome.waitFor({ state: 'hidden', timeout: 20000 });
    await home.waitFor({ timeout: 20000 });
    check('welcome reaches Home', true);
  }

  stage = 'Home';
  const menu = page.locator('dialog.first-menu[open]');
  const layout = await home.locator('.first-menu-choice').evaluateAll(rows => rows.map(row => {
    const { x, y, width, height, right, bottom } = row.getBoundingClientRect();
    const hit = document.elementFromPoint(x + width / 2, y + height / 2);
    return {
      text: row.querySelector('span')?.textContent.trim(), x, y, width, height,
      id: row.dataset.entry ?? (row.classList.contains('first-menu-settings-row') ? 'settings' : null),
      usable: width > 0 && height > 0 && x >= -1 && y >= -1 &&
        right <= innerWidth + 1 && bottom <= innerHeight + 1 && row.contains(hit) && !row.disabled
    };
  }));
  const expectedHome=['adventure','train','fight','settings'];
  check('approved Home actions', layout.map(row=>row.id).join(',')===expectedHome.join(','), layout.map(row=>row.id));
  check('Home actions fit and receive input', layout.length > 0 && layout.every(row => row.usable), layout);

  stage = 'Adventure submenu';
  await tap(home.locator('[data-entry=adventure]'), 'Adventure');
  const newGame = menu.locator('[data-adventure-action=new]');
  const continueGame = menu.locator('[data-adventure-action=continue]');
  await newGame.waitFor({ timeout: 15000 });
  check('Adventure offers inline New Game and Continue',
    await newGame.isEnabled() && await continueGame.isVisible() && await continueGame.isEnabled());
  await shot('adventure');

  if (arrival) {
    stage = 'opening film';
    const arrivalStart = Date.now();
    await tap(newGame, 'New Game');
    await page.waitForFunction(() => window.DreamScenes?.playing === 'dream_opening' &&
      window.DreamScenes.debug?.phase === 'play', null, { timeout: 240000, polling: 200 });
    report.filmReadyMs = Date.now() - arrivalStart;
    await shot('bus');
    if (arrival === 'skip') await tap(page.locator('dialog.dream-scene[open] .dream-skip'), 'Skip opening film');

    stage = 'arrival handoff';
    await page.waitForFunction(() => {
      const walk = window.FreeWalk?.snapshot();
      return walk?.s && !walk.busy && !window.DreamScenes?.playing;
    }, null, { timeout: 300000, polling: 200 });
    const state = await page.evaluate(() => {
      const walk = window.FreeWalk.snapshot();
      const stop = window.FreeWalk.qa.town.targets.bus_stop;
      return { distanceFromStop: Math.hypot(walk.s.x - stop.x, walk.s.z - stop.z), goal: walk.goal,
        target: walk.destination, ticket: walk.ticket, carry: walk.carry,
        home: !!document.querySelector('dialog.first-menu[open], dialog.game-home[open]') };
    });
    report.streetReadyMs = Date.now() - arrivalStart;
    check('opening reaches the bus stop with Bruno as the active goal',
      state.distanceFromStop < 1 && state.target === 'bruno' && state.ticket === 'dream_gym_talk' &&
      state.carry === 'duffel' && !state.home, state);
    await shot('street');

    // The opening letter intentionally blocks movement until the player closes it.
    // Require it when the runtime advertises the feature; older published builds
    // still use this same probe and go straight to the walking stick.
    if (await page.evaluate(() => Boolean(window.CityMystery?.rows?.father_letter))) {
      stage = 'arrival letter';
      const letter = page.locator('dialog.free-walk[open] [data-cm-panel][data-cm-father]:not([hidden])');
      await letter.waitFor({ state: 'visible', timeout: 45000 });
      await page.waitForFunction(() => {
        const panel = document.querySelector('[data-cm-panel][data-cm-father]:not([hidden])');
        const art = panel?.querySelector('.cm-father-art');
        return !!(art?.naturalWidth && !panel.hasAttribute('data-cm-opening'));
      }, null, { timeout: 45000, polling: 150 });
      const evidence = await letter.evaluate(panel => {
        const paper = panel.querySelector('.cm-father-page');
        const art = panel.querySelector('.cm-father-art');
        return { image: art.getAttribute('src'), noScroll: paper.scrollHeight === paper.clientHeight };
      });
      check('the arrival letter opens in the journal without scrolling',
        /father-letter-en\.webp(?:\?|$)/.test(evidence.image) && evidence.noScroll, evidence);
      await tap(letter.locator('[data-cm-close]'), 'Close the arrival letter', 40000);
      await letter.waitFor({ state: 'hidden', timeout: 25000 });
      check('the letter closes before returning control to walking', true);
    }

    if (engine === 'chromium') {
      stage = 'street touch';
      const stick = page.locator('dialog.free-walk[open] .fw-pad .fw-stick');
      const box = await stick.boundingBox();
      if (!box) throw Error('Missing walking stick');
      const input = await context.newCDPSession(page);
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      const before = await page.evaluate(() => window.FreeWalk.snapshot().s);
      const touch = (type, points) => input.send('Input.dispatchTouchEvent', { type, touchPoints: points });
      log('action', { label: 'Drag walking stick up', x, y });
      await touch('touchStart', [{ x, y }]);
      try {
        await touch('touchMove', [{ x, y: y - 32 }]);
        await page.waitForFunction(from => {
          const now = window.FreeWalk?.snapshot()?.s;
          return now && Math.hypot(now.x - from.x, now.z - from.z) > 0.18;
        }, before, { timeout: 20000, polling: 150 });
      } finally {
        await touch('touchEnd', []);
        await input.detach();
      }
      check('native touch moves the fighter', true);
    }
  }
}

(async () => {
  try {
    await run();
  } catch (error) {
    log('probe-error', { stage, message: String(error) });
    const unreachable = stage === 'browser launch' || (stage === 'boot' && !page?.url().startsWith(url));
    report.coverage.push({ test: stage, status: unreachable ? 'BLOCKED' : 'FAIL', actual: error.message });
    if (page && !page.isClosed()) {
      try {
        report.lastState = await page.evaluate(() => ({
          dialogs: [...document.querySelectorAll('dialog[open]')].map(d => d.innerText.trim().slice(0, 350)),
          film: window.DreamScenes?.playing ?? null, phase: window.DreamScenes?.debug?.phase ?? null,
          filmTime: window.DreamScenes?.debug?.t ?? null, walkBusy: window.FreeWalk?.snapshot()?.busy ?? null,
          renderer: !!window.app?.engine?.renderer, anatomyReady: !!window.app?.engine?.coach?.anatomy
        }));
        await shot('last-state');
      } catch (error) { log('last-state-error', String(error)); }
    }
  } finally {
    if (page && !page.isClosed()) {
      try {
        report.metrics = await page.evaluate(() => ({
          frames: window.__gotrProbe, touchPoints: navigator.maxTouchPoints,
          viewport: { width: innerWidth, height: innerHeight },
          lang: document.documentElement.lang, dir: getComputedStyle(document.documentElement).direction
        }));
      } catch (error) { log('metrics-error', String(error)); }
    }
    const pageErrors = report.events.filter(event => ['pageerror', 'crash'].includes(event.type));
    if (page) check('no uncaught page errors or crashes', pageErrors.length === 0, pageErrors);
    if (tracing) try { await context.tracing.stop({ path: path.join(out, 'trace.zip') }); }
    catch (error) { log('trace-error', String(error)); }
    if (context) try { await context.close(); } catch (error) { log('context-close-error', String(error)); }
    if (browser) try { await browser.close(); } catch (error) { log('browser-close-error', String(error)); }

    report.status = report.coverage.some(entry => entry.status === 'FAIL') ? 'FAIL' :
      report.coverage.some(entry => entry.status === 'BLOCKED') ? 'BLOCKED' : 'PARTIAL';
    report.coverage.push({ test: 'full chapter, visual assessment and physical iPhone', status: 'NOT RUN' });
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    const problems = report.status === 'PARTIAL' ? undefined :
      report.events.filter(event => event.type !== 'action').slice(-12);
    console.log(JSON.stringify({ status: report.status, out, version: report.version,
      coverage: report.coverage, lastState: report.lastState, problems }, null, 2));
    if (report.status === 'FAIL') process.exitCode = 1;
    if (report.status === 'BLOCKED') process.exitCode = 2;
  }
})();
