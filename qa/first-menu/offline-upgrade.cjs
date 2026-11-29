// node --require ../pw-use-workspace.cjs qa/first-menu/offline-upgrade.cjs ../v199-offline ../offline-upgrade-proof
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const oldRoot = path.resolve(process.argv[2]), newRoot = path.join(__dirname,'../..');
const out = process.argv[3] && path.resolve(process.argv[3]);
const sha = data => createHash('sha256').update(data).digest('hex');
const oldPack = 'ringfighter-offline-v199-20261127';
const newPack = 'ringfighter-offline-v200-20261129';
const retired = 'ringfighter-offline-qa-older';
const assets = {
  './assets/brand/first-menu-option-3.png?v=20261128menu1': 'option-3',
  './assets/characters/bruno/bruno-head.glb?v=2026112604': 'bruno',
  './game-shell.js?v=20261129deliveryfull': 'game-shell'
};
const types = {html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',glb:'model/gltf-binary',png:'image/png',svg:'image/svg+xml',webp:'image/webp',wav:'audio/wav',opus:'audio/ogg',m4a:'audio/mp4'};
const manifest = root => JSON.parse(fs.readFileSync(path.join(root,'offline-manifest.json')));
async function main() {
  let root = oldRoot, serverStopped = false;
  const log = [], faults = [], failed = [];
  const server = await new Promise(resolve => {
    const s = http.createServer((req,res) => {
      let rel = new URL(req.url,'http://localhost').pathname.slice(1) || 'index.html';
      const f = path.join(root,rel);
      log.push([root === oldRoot ? '1.99' : '2.00',req.url]);
      if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) {
        res.writeHead(404); return res.end();
      }
      res.writeHead(200,{'content-type':types[rel.split('.').pop()] || 'application/octet-stream','cache-control':'no-store'});
      fs.createReadStream(f).pipe(res);
    }).listen(0,() => resolve(s));
  });
  const browser = await chromium.launch({args:['--no-sandbox']});
  const track = page => {
    page.on('pageerror', error => faults.push(error.message));
    page.on('requestfailed',request=>failed.push([request.url(),request.failure()?.errorText]));
    page.on('console',message=>{if(message.type()==='error')console.log('browser error:', message.text());});
  };
  try {
    const ctx = await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
    const page = await ctx.newPage();
    track(page);
    await ctx.addInitScript(() => {if(location.protocol==='http:')localStorage.setItem('gotr.adv.nointro','1');});
    const url = 'http://localhost:' + server.address().port + '/';
    await page.goto(url);
    const ready = p => p.waitForFunction(() => !!window.app?.engine?.coach?.anatomy && !!window.ringfighterGame?.store,null,{timeout:90000,polling:250});
    await ready(page);
    assert.equal(await page.locator('.club-ver').textContent(),'v1.99');
    const welcome = page.locator('dialog.career-welcome[open]');
    await welcome.locator('input[name=player]').fill('Upgrade QA',{timeout:60000});
    await welcome.locator('button[type=submit]').tap();
    await page.waitForFunction(() => !!window.ringfighterGame?.store.current());
    const result = await page.evaluate(() => {
      const store = ringfighterGame.store;
      const outcomes = [
        store.gameAction({type:'school',name:'Offline Upgrade Gym',crest:'star',philosophy:'precision'}),
        store.gameAction({type:'buy',itemId:'gloves_midnight'}),
        store.gameAction({type:'equip',slot:'gloves',itemId:'gloves_midnight'})
      ];
      localStorage.setItem('gotr.adv.intro.'+store.current().id,'1');
      return outcomes;
    });
    assert.ok(result.every(action=>action.ok),JSON.stringify(result));
    // Language is a real setting used by both builds. Select it using the existing control.
    await page.evaluate(() => document.getElementById('langRU').click());
    const snapshot = p => p.evaluate(() => ({
      raw:localStorage.getItem('ringfighter-career-v1'),
      name:ringfighterGame.store.current()?.name, id:ringfighterGame.store.current()?.id,
      school:ringfighterGame.store.game()?.school, equipped:ringfighterGame.store.game()?.equipment.gloves, lang:document.documentElement.lang,
      langSetting:localStorage.getItem('shadowbox-language'),
      mode:localStorage.getItem('gotr.mode'), error:ringfighterGame.store.error
    }));
    // Seed a labeled synthetic third-generation cache, not a fake copy of the real v1.99 pack.
    await page.evaluate(name => caches.open(name),retired);
    await page.locator('.game-wallet').tap({timeout:60000});
    await page.getByRole('button',{name:'⤓',exact:true}).tap();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller,null,{timeout:90000});
    const state = (p,name) => p.evaluate(async key => {
      const keys = await caches.keys();
      return {keys,count:keys.includes(key)?(await (await caches.open(key)).keys()).length:0};
    },name);
    const one = await state(page,oldPack);
    assert.deepEqual(one.keys.filter(x => x.startsWith('ringfighter-offline-')),[retired,oldPack]);
    assert.equal(one.count,manifest(oldRoot).urls.length);
    const before = await snapshot(page);
    assert.equal(before.name,'Upgrade QA');
    assert.equal(before.school.name,'Offline Upgrade Gym');
    assert.equal(before.langSetting,'ru');
    assert.equal(before.equipped,'gloves_midnight');
    assert.equal(before.error,'');
    assert.ok(before.raw);
    console.log('baseline player-installed',one.count,before.langSetting,before.mode);
    if(out) await page.screenshot({path:path.join(out,'old-pack.png')});

    root = newRoot;
    console.log('serving candidate');
    // Try a normal reload first. A freshly installed worker can have its update
    // check throttled; if so, use the advertised real download control again.
    await page.reload({timeout:120000});
    await ready(page);
    const firstMenu = page.locator('dialog.first-menu[open]');
    await firstMenu.waitFor({timeout:60000});
    const waitForNewPack = async ms => {
      const deadline = Date.now() + ms;
      let installed;
      do {
        installed = await state(page,newPack);
        if (installed.count && installed.keys.includes(oldPack) && !installed.keys.includes(retired)) break;
        await new Promise(r=>setTimeout(r,500));
      } while (Date.now() < deadline);
      return installed;
    };
    let two = await waitForNewPack(15000);
    const automatic = !!two.count && !two.keys.includes(retired);
    if(!automatic) {
      console.log('reload did not activate a new pack in 15 seconds; tapping Download');
      await firstMenu.locator('[data-entry=adventure]').tap();
      await page.locator('.game-wallet').tap({timeout:60000});
      await page.getByRole('button',{name:'⤓',exact:true}).tap();
      await page.getByText('Офлайн-пакет готов',{exact:true}).waitFor({timeout:90000});
      two = await waitForNewPack(90000);
    }
    assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller?.state),'activated');
    assert.deepEqual(two.keys.filter(k=>k.startsWith('ringfighter-offline-')),[oldPack,newPack]);
    assert.equal(two.count,manifest(newRoot).urls.length);
    assert.equal((await state(page,oldPack)).count,one.count);
    assert.equal(await page.locator('.club-ver').textContent(),'v2.00');
    assert.equal(await page.locator('#appSubtitle').getAttribute('data-version'),'v2.00');
    assert.deepEqual(await snapshot(page),before);
    assert.ok(log.find(([build,request]) => build==='2.00' && request==='/offline-worker.js'));
    assert.ok(log.find(([build,request]) => build==='2.00' && request==='/offline-manifest.json'));
    const actual = await page.evaluate(async ({name,urls}) => {
      const pack = await caches.open(name), matches = await Promise.all(urls.map(u=>pack.match(u)));
      return Promise.all(matches.map(async response => response && Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')));
    },{name:newPack,urls:Object.keys(assets)});
    const expected = Object.keys(assets).map(u=>sha(fs.readFileSync(path.join(newRoot,u.split('?')[0]))));
    assert.deepEqual(actual,expected);
    console.log('online upgrade verified, automatic:',automatic,two);
    await page.close();
    console.log('old tab closed');

    await new Promise(resolve => {server.close(resolve);server.closeAllConnections();});
    serverStopped = true;
    console.log('server stopped');
    await ctx.setOffline(true);
    // New page, not a BFCache snapshot of the upgraded page. Same mobile browser and profile.
    const cold = await ctx.newPage();
    track(cold);
    await cold.bringToFront();
    const navigation = await cold.goto(url,{timeout:120000});
    assert.ok(navigation.fromServiceWorker());
    console.log('cold tab served cached navigation');
    try { await ready(cold); }
    catch(error) {
      console.log('cold failure',await cold.evaluate(()=>({
        app:!!window.app,three:!!window.THREE,engine:!!window.app?.engine,coach:!!window.app?.engine?.coach,
        shell:!!window.ringfighterGame,cache:document.querySelector('.club-ver')?.textContent,
        scripts:[...document.scripts].map(s=>s.src).filter(Boolean).length,
        boot:document.documentElement.getAttribute('data-boot'),dialog:[...document.querySelectorAll('dialog[open]')].map(d=>d.className)
      })),{faults,failed});
      throw error;
    }
    const menu = cold.locator('dialog.first-menu[open]');
    await menu.waitFor({timeout:60000});
    assert.equal(await cold.locator('.club-ver').textContent(),'v2.00');
    assert.deepEqual(await snapshot(cold),before);
    console.log('cold game and unchanged save ready');
    const responses = [];
    for (const rel of Object.keys(assets)) {
      const request = cold.waitForResponse(r => r.url()===new URL(rel,url).href);
      const digest = await cold.evaluate(async u=>{
        const r=await fetch(u);
        if(!r.ok)throw Error('HTTP '+r.status+' for '+u);
        const data=await r.arrayBuffer(); // Fully consume the actual offline response.
        return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
      },rel);
      const response = await request;
      assert.ok(response.fromServiceWorker(),rel);
      responses.push(digest);
      console.log('verified fresh offline asset',rel);
    }
    assert.deepEqual(responses,expected);
    assert.ok(await cold.evaluate(() => fetch('./offline-network-negative-control?nofallback',{cache:'no-store'}).then(()=>false,()=>true)));
    if(out) await cold.screenshot({path:path.join(out,'new-cold-menu.png')});
    await menu.locator('[data-entry=adventure]').tap();
    await cold.locator('dialog.game-home[open]').waitFor({timeout:60000});
    await cold.waitForFunction(() => {
      const dlg=document.querySelector('dialog.game-home[open]');
      return dlg?.querySelector('canvas.adv-canvas') && dlg.querySelectorAll('.adv-pin').length === 11 && !dlg.querySelector('.adv-status');
    },null,{timeout:60000,polling:250});
    const map = await cold.locator('dialog.game-home[open] canvas.adv-canvas').boundingBox();
    assert.ok(map.width > 350 && map.height > 500,JSON.stringify(map));
    if(out) await cold.screenshot({path:path.join(out,'new-cold-adventure.png')});
    const after = await snapshot(cold);
    assert.deepEqual({...after,mode:before.mode},before); // newly entering Adventure may set the launch mode
    assert.equal(after.mode,'adventure');
    assert.deepEqual(faults,[]);
    const report = {viewport:[393,852],old:one,new:two,retired,profile:{name:after.name,school:after.school,equipped:after.equipped,lang:after.lang,mode:after.mode,storedBytes:Buffer.byteLength(after.raw),saveSHA256:sha(after.raw)},assetSHA256:Object.fromEntries(Object.values(assets).map((id,i)=>[id,responses[i]])),offline:{automatic,serverStopped,fromServiceWorker:true,uncachedFailed:true,adventure:true,map,failed},faults};
    console.log('PASS',JSON.stringify(report));
    if(out) fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));
  } catch(error) {
    console.error('failed at',error);
    throw error;
  } finally {
    if(out) fs.writeFileSync(path.join(out,'requests.json'),JSON.stringify(log,null,2));
    await browser.close();
    if (!serverStopped) server.close();
  }
}
function detectMixedVersionKeys() {
  // Before the new worker activates, v1.99 serves shared exact cache keys.
  // Each such key must still identify the same bytes (navigation is network-first).
  const prior = new Set(manifest(oldRoot).urls), overlaps = [];
  for (const u of manifest(newRoot).urls) {
    if (u === './index.html' || !prior.has(u)) continue;
    const f = u.split('?')[0];
    assert.equal(sha(fs.readFileSync(path.join(oldRoot,f))),sha(fs.readFileSync(path.join(newRoot,f))), 'Changed bytes share a cache key with 1.99: '+u);
    overlaps.push(u);
  }
  console.log('byte-verified same cache keys',overlaps.length);
}
if(out) fs.mkdirSync(out,{recursive:true});
Promise.resolve().then(detectMixedVersionKeys).then(main).catch(error=>{console.error(error);process.exitCode=1});
