'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
(async()=>{
  const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  try{
    const base='http://127.0.0.1:'+server.address().port;
    const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
    const errors=[];p.on('pageerror',e=>errors.push(e.stack));p.on('console',m=>{if(/Otto|Error/.test(m.text())&&m.type()!=='error')console.log('console',m.type(),m.text());});
    await p.route('**/version.js?*',r=>r.fulfill({contentType:'application/javascript',body:'window.APP_VERSION=Object.freeze({number:"2.05",date:"2026-11-30",channel:"production"});'}));
    await p.addInitScript(()=>Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true}));
    await boot(p,base,'en','Otto Walk QA');
    await p.evaluate(async()=>{
      app.engine.renderer.render=()=>{};
      const orig=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=orig(...a);t.ready=async()=>true;return t;};
      const store=ringfighterGame.store;
      for(let i=0;i<4;i++)await store.awardAsync({id:'otto-qa-'+i,profileId:store.current().id,species:'lion',mode:'heavy',seconds:60,hits:30,attempts:40});
      FreeWalk.open({start:'market',look:'day'});
    });
    await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:240000});
    const before=await p.evaluate(()=>{
      const T=FreeWalk.qa.town,door=T.targets.otto,market=T.targets.market_stall;
      const away=document.querySelector('.fw-otto-door').hidden;
      if(!FreeWalk.qa.teleport(door.x,door.z))throw Error('Otto threshold blocked');
      FreeWalk.qa.walk(0,0,.25);
      const b=document.querySelector('.fw-otto-door'),first=FreeWalk.snapshot().s,buttonHidden=b.hidden,api=typeof ringfighterGame.openOttoShop;
      if(!b.hidden)b.click();
      return {door,away,buttonHidden,api,entered:FreeWalk.snapshot()?.shopOpen,title:document.querySelector('.game-store h2')?.textContent,
        marketDist:Math.hypot(door.x-market.x,door.z-market.z),first,balance:ringfighterGame.store.wallet().coins,renderer:app.engine.scene.name,
        room:!!app.engine.scene.getObjectByName('shop room'),store:!!document.querySelector('.game-store[data-outlet="otto"]')};
    });
    console.log('entry',JSON.stringify(before));assert.ok(before.away&&before.entered&&before.store&&before.room);
    assert.equal(before.title,'Otto Boxing Shop');assert.equal(before.renderer,'Otto Boxing Shop interior');
    if(process.env.OTTO_QA_SCREENSHOT)await p.screenshot({path:process.env.OTTO_QA_SCREENSHOT});
    const payload=await p.evaluate(()=>{
      const d=document.querySelector('.game-store'),st=ringfighterGame.store;
      d.querySelector('.store-otto-skip')?.click();
      const purchase=(category,id)=>{
        d.querySelector('[data-category="'+category+'"].store-category').click();
        const card=d.querySelector('[data-item-id="'+id+'"]');card.click();
        d.querySelector('.store-detail button').click();
        const panel=d.querySelector('.store-detail'),confirmed=panel.dataset.state;
        panel.querySelector('.store-pay').click();
        const bought=panel.dataset.state;
        panel.querySelector('button').click();
        return {id,bought,confirmed,equipped:st.game().equipment[category]};
      };
      const results=[purchase('gloves','delivery-glove-oxblood'),purchase('belt','belt_midnight')];
      d.querySelector('.game-close').click();
      return {results,street:FreeWalk.snapshot(),balance:st.wallet().coins,
        purchases:st.game().ledger.filter(t=>['delivery-glove-oxblood','belt_midnight'].includes(t.itemId)).map(t=>t.id),
        stage:document.getElementById('stageContainer').closest('dialog')?.classList.contains('free-walk'),
        opened:document.querySelector('dialog[data-outlet="otto"][open]')!==null};
    });
    assert.deepEqual(payload.street.s,before.first);assert.equal(payload.street.shopOpen,false);
    assert.equal(payload.stage,true);assert.equal(payload.opened,false);assert.equal(payload.balance,before.balance-61);
    assert.equal(new Set(payload.purchases).size,2);
    for(const r of payload.results){assert.equal(r.bought,'owned');assert.equal(r.confirmed,'confirm');assert.equal(r.equipped,r.id);}
    const bout=await p.evaluate(()=>{
      FreeWalk.close('quiet');
      const G=ringfighterGame;G.startFight({place:'gym',roundSeconds:30,rounds:2});
      const e=app.engine,v=e.arena.fightView,who=v.careerEntry?.species||e.coach.species;
      const c=v.coaches[who];
      const oxblood=GamePresentation.deliveryFinish(GameDomain.catalog.find(i=>i.id==='delivery-glove-oxblood'));
      return {place:e.fightOptions.place,hasMatch:!!v.match,red:!!oxblood&&['L','R'].every(side=>c.gloveMeshes[side].material.map===oxblood),
        band:c.trunkWaistband?.visible,vested:!!c.trunkWaistband?.material?.map,ids:G.store.game().equipment};
    });
    assert.equal(bout.place,'gym');assert.ok(bout.hasMatch&&bout.red&&bout.band&&bout.vested);
    assert.equal(bout.ids.gloves,'delivery-glove-oxblood');assert.equal(bout.ids.belt,'belt_midnight');
    assert.deepEqual(errors,[]);console.log('Otto entry, shared ledger, paid cosmetics, exact return and Adventure gym fight',JSON.stringify({payload,bout}));
  }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
