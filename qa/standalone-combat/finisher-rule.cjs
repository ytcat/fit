'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const vm=require('node:vm'),fs=require('node:fs');
const {serve}=require('../free-walk-city/serve.cjs');
const fighter={window:{}};vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../../boxing-fight.js'),'utf8'),fighter);
const threshold=fighter.window.BoxingFight.standaloneFinisherHealth;
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  for(const [width,height,lang] of [[393,852,'en'],[320,568,'he'],[320,568,'ru']]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block'});
   const errors=[],fighterAssets=[];page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(/\/(?:coach-surface-v2|rabbit-surface-r78|equipment-surfaces-r76|shoulder-correctives-v2)\.json(?:\?|$)/.test(r.url()))fighterAssets.push(r.url());});
   await page.addInitScript(lang=>localStorage.setItem('shadowbox-language',lang),lang);
   await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:120000});
   await page.waitForSelector('dialog.career-welcome[open],dialog.first-menu[open]',{timeout:110000});
   if(await page.locator('dialog.career-welcome[open]').count()){
    await page.locator('dialog.career-welcome[open] input[name=player]').fill('Guest');
    await page.locator('dialog.career-welcome[open] button[type=submit]').tap();
   }
   await page.locator('dialog.first-menu[open] [data-entry=fight]').tap();
   const dialog=page.locator('dialog.fight-dialog[open]'),rule=dialog.locator('.fight-finisher-rule');
   await rule.waitFor({state:'visible',timeout:12000});
   assert.equal(threshold,20);
   assert.ok((await rule.textContent()).includes(threshold+'%')&&(await rule.textContent()).includes('Super Punch'));
   assert.match(await rule.textContent(),{en:/misses or is blocked/,he:/מחטיאה או נחסמת/,ru:/При промахе или блоке/}[lang]);
   assert.deepEqual(await dialog.locator('[data-fight-preset]').evaluateAll(buttons=>buttons.map(b=>b.dataset.fightPreset)),['six','standalone90','standalone180']);
   const fits=await rule.evaluate(p=>{const r=p.getBoundingClientRect(), d=p.closest('dialog'), q=d.getBoundingClientRect();return r.width>0&&r.left>=q.left&&r.right<=q.right&&r.top>=q.top&&r.bottom<=q.bottom});
   assert.equal(fits,true);
   await dialog.locator('.practice-control-heading button').tap();
   assert.equal(await dialog.count(),0);
   assert.deepEqual(fighterAssets,[],'reading the guide does not load fighter models');
   assert.deepEqual(errors,[]);
   console.log('PASS real phone Home → Fight',width,height,lang,'localized exact threshold and all three bout lengths');
   await page.close();
  }
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
