const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
const A=require('../../game-accessories.js');
const ids=A.catalog.filter(x=>['wrap','headguard'].includes(x.delivery?.family));
(async()=>{
 const server=await serve(),browser=await chromium.launch({args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('shadowbox-language','en'));
  await page.goto('http://localhost:'+server.address().port);
  const welcome=page.locator('dialog.career-welcome[open]');
  await welcome.locator('input[name=player]').fill('Delivery Accessories QA',{timeout:150000});
  await welcome.locator('button[type=submit]').tap();
  await page.locator('dialog.first-menu[open] [data-entry=train]').tap();
  await page.locator('dialog#trainingDrawer[open] .ringside-dismiss').tap();
  await page.waitForFunction(()=>window.ringfighterGame?.store?.current()&&app.engine.coach?.anatomy);
  await page.evaluate(()=>{
    window.APP_VERSION={...window.APP_VERSION,channel:'live'};
    const store=ringfighterGame.store,p=store.current();
    for(let i=0;i<20;i++)store.award({id:'accessory-wallet-'+i,profileId:p.id,species:'lion',mode:'heavy',control:'play',seconds:60,hits:45,attempts:45});
  });
  const open=async()=>{
    await page.locator('.game-wallet').tap();
    await page.locator('dialog.game-store[open] .store-category[data-category=accessory]').tap();
  };
  const shop=page.locator('dialog.game-store[open]'), detail=shop.locator('.store-detail');
  const card=id=>shop.locator('[data-item-id="'+id+'"]');
  const shot=async name=>{if(process.argv[2])await page.screenshot({path:path.join(process.argv[2],name+'.png')});};
  async function detailShot(name, joint, sideView){
    if(!process.argv[2])return;
    const png=await page.evaluate(({joint,sideView})=>{
      const e=app.engine,T=THREE,r=e.renderer,b=e.coach.joints[joint];
      e.coach.root.updateMatrixWorld(true);
      const target=b.getWorldPosition(new T.Vector3());
      if(joint==='head')target.y+=.188;else target.y+=.072;
      const camera=new T.PerspectiveCamera(32,1,.01,12),direction=e.coach.root.getWorldDirection(new T.Vector3());
      direction.applyAxisAngle(new T.Vector3(0,1,0),sideView?.9:.32);
      camera.position.copy(target).addScaledVector(direction,joint==='head'?1.62:1.15);camera.position.y+=joint==='head'?.075:.08;
      camera.lookAt(target);
      const n=384,rt=new T.WebGLRenderTarget(n,n,{encoding:T.sRGBEncoding});
      const was=r.getRenderTarget(),out=new Uint8Array(n*n*4);
      try{
        r.setRenderTarget(rt);r.render(e.scene,camera);r.readRenderTargetPixels(rt,0,0,n,n,out);
        const canvas=document.createElement('canvas');canvas.width=canvas.height=n;const ctx=canvas.getContext('2d'),frame=ctx.createImageData(n,n);
        for(let y=0;y<n;y++)frame.data.set(out.subarray((n-y-1)*n*4,(n-y)*n*4),y*n*4);
        ctx.putImageData(frame,0,0);return canvas.toDataURL('image/png').split(',')[1];
      }finally{r.setRenderTarget(was);rt.dispose();}
    },{joint,sideView});
    fs.writeFileSync(path.join(process.argv[2],name+'.png'),Buffer.from(png,'base64'));
  }
  async function proof(item){
    const result=await page.evaluate(it=>{
      const c=app.engine.coach,g=c.root.getObjectByName('Cosmetic '+it.id),head=it.family==='headguard';
      const refs=head?[g]:g?.userData.knots;
      return {species:c.species,fit:!!refs?.length&&refs.every((n,i)=>n?.visible&&n.parent===(head?c.joints.head:c.joints['hand'+['L','R'][i]])),
        kind:ringfighterGame.store.game().accessories.equipped.filter(id=>GameAccessories.catalog.some(x=>x.id===id&&x.kind===it.kind))};
    },{id:item.id,family:item.delivery.family,kind:item.kind});
    assert.ok(result.fit,JSON.stringify(result));
    assert.deepEqual(result.kind,[item.id]);
  }
  await open();
  for(const item of ids){
    await card(item.id).tap();
    assert.ok(await card(item.id).locator('img').evaluate(n=>n.complete&&n.naturalWidth===160));
    assert.ok((await card(item.id).locator('.store-thumb').boundingBox()).height>=50);
    const before=await page.evaluate(()=>ringfighterGame.store.wallet().coins);
    await detail.getByRole('button',{name:new RegExp('^Buy · '+item.price)}).tap();
    await detail.getByRole('button',{name:new RegExp('^Pay '+item.price)}).tap();
    assert.equal(await page.evaluate(()=>ringfighterGame.store.wallet().coins),before-item.price);
    await detail.getByRole('button',{name:'Equip',exact:true}).tap();
    assert.equal(await card(item.id).getAttribute('data-state'),'equipped');
    await proof(item);
    if(item.style===3){
      await shot('lion-'+item.delivery.family);
      const joint=item.delivery.family==='headguard'?'head':'handL';
      await detailShot('lion-detail-'+item.delivery.family,joint,false);
      if(joint==='head')await detailShot('lion-detail-headguard-side',joint,true);
    }
  }
  await shop.getByRole('button',{name:'Back to game',exact:true}).tap();
  await page.evaluate(()=>{
    app.engine.roster.select('rabbit');ringfighterGame.apply();
  });
  await page.waitForFunction(()=>app.engine.coach.species==='rabbit');
  await open();
  for(const item of ids.filter(x=>x.style===3)){
    await card(item.id).tap();
    await proof(item);
    await shot('rabbit-'+item.delivery.family);
    const joint=item.delivery.family==='headguard'?'head':'handL';
    await detailShot('rabbit-detail-'+item.delivery.family,joint,false);
  }
  await card('delivery-wrap-sand').tap();
  await page.evaluate(()=>{
    const c=app.engine.coach;
    for(const s of ['L','R']){
      const hand=c.joints['hand'+s];for(const n of hand.children)if(n===c.gloveMeshes[s]||/cuff|wrist strap/i.test(n.name))n.visible=false;
    }
    app.engine.lastRenderStamp=null;
  });
  await proof(ids.find(x=>x.id==='delivery-wrap-sand'));
  await shot('rabbit-bare-wrists');
  await detailShot('rabbit-detail-bare-wrist','handL',true);
  await shop.getByRole('button',{name:'Back to game',exact:true}).tap();
  await page.evaluate(()=>{app.engine.roster.select('lion');ringfighterGame.apply();});
  await page.locator('.game-wallet').tap();
  const count=await page.evaluate(()=>app.engine.coach.joints.handL.children.filter(n=>n.visible&&n.name.startsWith('Fitted delivery-wrap-')).length);
  assert.equal(count,1,'reopening Shop never resurfaces old wrapped variants');
  assert.deepEqual(errors,[]);
  console.log('PASS browser: eight shared accessory products paid and equipped, visible head/hand fitting on Lion and Rabbit');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
