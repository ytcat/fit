const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
const D=require('../../game-domain.js');
(async()=>{
 const server=await serve(),browser=await chromium.launch({args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('shadowbox-language','en'));
  await page.goto('http://localhost:'+server.address().port);
  const welcome=page.locator('dialog.career-welcome[open]');
  await welcome.locator('input[name=player]').fill('Delivery QA',{timeout:150000});
  await welcome.locator('button[type=submit]').tap();
  await page.locator('dialog.first-menu[open] [data-entry=train]').tap();
  await page.locator('dialog#trainingDrawer[open] .ringside-dismiss').tap();
  await page.waitForFunction(()=>window.ringfighterGame?.store?.current()&&app.engine.coach?.anatomy);
  await page.evaluate(()=>{
   window.APP_VERSION={...window.APP_VERSION,channel:'live'};
   const store=ringfighterGame.store,p=store.current();
   for(let i=0;i<25;i++)store.award({id:'wear-wallet-'+i,profileId:p.id,species:'lion',mode:'heavy',control:'play',seconds:60,hits:45,attempts:45});
  });
  await page.locator('.game-wallet').tap();
  const shop=page.locator('dialog.game-store[open]'),detail=shop.locator('.store-detail');
  const measured=new Set();
  for(const item of D.catalog.filter(i=>i.delivery)){
   await shop.locator('.store-category[data-category="'+item.slot+'"]').tap();
   const card=shop.locator('[data-item-id="'+item.id+'"]');
   await card.tap();
   assert.ok(await card.locator('img').evaluate(n=>n.complete&&n.naturalWidth===160));
   assert.ok((await card.locator('.store-thumb').boundingBox()).height>=50);
   const before=await page.evaluate(()=>ringfighterGame.store.wallet().coins);
   await detail.getByRole('button',{name:new RegExp('^Buy · '+item.price)}).tap();
   await detail.getByRole('button',{name:new RegExp('^Pay '+item.price)}).tap();
   assert.equal(await page.evaluate(()=>ringfighterGame.store.wallet().coins),before-item.price);
   await detail.getByRole('button',{name:'Equip',exact:true}).tap();
   assert.equal(await card.getAttribute('data-state'),'equipped');
   const worn=await page.evaluate(it=>{
    const coach=app.engine.coach;
    let piece;
    if(it.slot==='gloves')piece=coach.gloveMeshes?.L;
    else if(it.slot==='shorts')piece=coach.shorts;
    else coach.joints.footL.traverse(n=>{if(n.isMesh&&n.material?.map?.image?.width===256&&n.geometry?.attributes?.uv)piece=n;});
    return {gear:ringfighterGame.store.game().equipment[it.slot],material:piece?.material?.map?.uuid,
     resolution:piece?.material?.map?.image?.width,uv:!!piece?.geometry?.attributes?.uv};
   },{id:item.id,slot:item.slot});
   assert.equal(worn.gear,item.id);
   assert.ok(worn.uv&&worn.resolution===256&&worn.material,JSON.stringify(worn));
   assert.ok(!measured.has(worn.material),'distinct authored design on the fitted mesh');
   measured.add(worn.material);
   if(process.argv[2]&&item.style===2)await page.screenshot({path:path.join(process.argv[2],item.slot+'-equipped.png')});
  }
  assert.equal(measured.size,12);
  assert.deepEqual(errors,[]);
  console.log('PASS browser: twelve exact carton thumbnails, real paid checkout and distinct fitted gear materials');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
