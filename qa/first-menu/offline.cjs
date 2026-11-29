const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {serve} = require('../free-walk-city/serve.cjs');

(async () => {
  const server = await serve(), browser = await chromium.launch({args:['--no-sandbox']});
  let serverStopped = false;
  try {
    const context = await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true});
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('gotr.adv.nointro','1'));
    await page.goto('http://localhost:'+server.address().port+'/');
    const welcome = page.locator('dialog.career-welcome[open]');
    await welcome.locator('input[name=player]').fill('Offline QA',{timeout:180000});
    await welcome.locator('button[type=submit]').tap();
    await page.locator('dialog.first-menu[open] [data-entry=adventure]').tap({timeout:60000});
    await page.locator('.game-wallet').tap({timeout:60000});
    await page.getByRole('button',{name:'⤓',exact:true}).tap();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller,null,{timeout:90000});
    const pack = await page.evaluate(async () => {
      const name = (await caches.keys()).find(key => key.startsWith('ringfighter-offline-'));
      const cache = await caches.open(name);
      return {
        name,
        assets: (await cache.keys()).length,
        menu: !!await cache.match('./assets/brand/first-menu-option-3.png?v=20261128menu1'),
        head: !!await cache.match('./assets/characters/bruno/bruno-head.glb?v=2026112604')
      };
    });
    assert.ok(pack.name && pack.assets >= 227 && pack.menu && pack.head, JSON.stringify(pack));
    await new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    });
    serverStopped = true;
    await context.setOffline(true);
    await page.reload({timeout:120000});
    await page.locator('dialog.first-menu[open]').waitFor({timeout:60000});
    await page.waitForFunction(() => !!window.app?.engine?.coach?.anatomy,null,{timeout:90000});
    const requests = await page.evaluate(async () => {
      const ok = async url => fetch(url).then(response => response.ok, () => false);
      return {
        art: await ok('./assets/brand/first-menu-option-3.png?v=20261128menu1'),
        uncached: await ok('./offline-network-negative-control?no-store')
      };
    });
    assert.deepEqual(requests, {art:true,uncached:false});
    await page.locator('dialog.first-menu[open] [data-entry=adventure]').tap();
    await page.locator('dialog.game-home[open]').waitFor({timeout:30000});
    console.log('PASS player-installed pack, offline menu and Adventure with the server stopped', JSON.stringify(pack));
  } finally {
    await browser.close();
    if (!serverStopped) server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
