const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
const A=require('../../game-accessories.js');
(async()=>{
 const server=await serve(),browser=await chromium.launch({args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('shadowbox-language','en'));
  await page.goto('http://localhost:'+server.address().port);
  const welcome=page.locator('dialog.career-welcome[open]');
  await welcome.locator('input[name=player]').fill('Delivery Shop QA',{timeout:150000});
  await welcome.locator('button[type=submit]').tap();
  await page.locator('dialog.first-menu[open] [data-entry=train]').tap();
  await page.locator("dialog#trainingDrawer[open] .ringside-dismiss").tap();
  await page.waitForFunction(()=>window.ringfighterGame?.store?.current() && app.engine.coach?.anatomy);
  await page.evaluate(()=>{
   window.APP_VERSION={...window.APP_VERSION,channel:'live'};
   const store=ringfighterGame.store,p=store.current();
   for(let i=0;i<10;i++)store.award({id:'test-wallet-'+i,profileId:p.id,species:'lion',mode:'heavy',control:'play',seconds:60,hits:45,attempts:45});
  });
  await page.locator('.game-wallet').tap();
  const shop=page.locator('dialog.game-store[open]');
  await shop.locator('[data-category=accessory]').first().tap();
  for(const [i,item] of A.catalog.filter(x=>x.delivery?.family==='belt').entries()){
   const card=shop.locator('[data-item-id="'+item.id+'"]');
   await card.tap();
   assert.ok(await card.locator('img').evaluate(n=>n.complete&&n.naturalWidth===160),'rendered carton mesh thumbnail loads');
   assert.ok((await card.locator('.store-thumb').boundingBox()).height>=50,'rendered thumbnail stays large enough to inspect');
   const before=await page.evaluate(()=>ringfighterGame.store.wallet().coins);
   const detail=shop.locator('.store-detail');
   await detail.getByRole('button',{name:new RegExp('^Buy · '+item.price)}).tap();
   if(i===0){
    await detail.getByRole('button',{name:'Cancel',exact:true}).tap();
    assert.equal(await page.evaluate(()=>ringfighterGame.store.wallet().coins),before);
    await detail.getByRole('button',{name:new RegExp('^Buy · '+item.price)}).tap();
   }
   await detail.getByRole('button',{name:new RegExp('^Pay '+item.price)}).tap();
   assert.equal(await page.evaluate(()=>ringfighterGame.store.wallet().coins),before-item.price);
   await detail.getByRole('button',{name:'Equip',exact:true}).tap();
   assert.equal(await card.getAttribute('data-state'),'equipped');
   const worn=await page.evaluate(id=>{
    const g=app.engine.coach.root.getObjectByName('Cosmetic '+id);
    return {vis:g?.visible===true,parent:g?.parent===app.engine.coach.joints.hips,parts:g?.children[0]?.children.map(c=>[c.name,c.geometry.attributes.position.count,c.material.color.getHex()]),
       equipped:ringfighterGame.store.game().accessories.equipped};
   },item.id);
   assert.ok(worn.vis&&worn.parent&&worn.parts?.length===3&&worn.parts.every(x=>x[1]>100),JSON.stringify(worn));
   assert.deepEqual(worn.equipped,[item.id]);
   if(process.argv[2]&&i===3)await page.screenshot({path:path.join(process.argv[2],'delivery-belt-equipped.png')});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS browser: four exact carton renders, real phone Shop buy/confirm/wear, cancellation and fitted meshes');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
