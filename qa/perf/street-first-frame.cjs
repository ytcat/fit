'use strict';
// Observe the actual default-buffer city render on a phone-sized browser.
// The scene and renderer are real; bypass warm-only work to isolate reveal order.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js'),A=require('../../adventure-progress.js');
const loss=process.argv.includes('--first-draw-loss');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Street cover QA'));
  for(const step of ['dream_arrival','dream_gym_talk','first_brick','clean_gym','night_shadow','night_bag','dream_apology','market_robber','buy_heavy_bag']){
   const m=A.missions.find(x=>x.id===step),req=step==='clean_gym'?{adventure:'gym-delivery',pairs:12,play:1}:m?{adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}}:{adventure:'story',step,...(step==='first_brick'?{outcome:'lost'}:step==='market_robber'?{outcome:'won'}:{})};
   const r=await store.actionAsync({type:'adventure',...req});assert.ok(r.ok,step+': '+r.error);
  }
  const id=store.current().id,x=178.33,z=-55.84;
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),JSON.stringify({x,z,ry:Math.PI,t:Date.now()}));
  data.set(C.walkKey(id),JSON.stringify({step:'bag_drill',phase:'walk',open:true,x,z,ry:Math.PI,t:Date.now()}));
  await page.addInitScript(v=>{for(const [k,s] of v)if(!localStorage.getItem(k))localStorage.setItem(k,s);},[...data]);
  const errs=[];page.on('pageerror',e=>errs.push(e.message));
  page.on('console',m=>{if(/walk|frame/i.test(m.text())&&['warning','error'].includes(m.type()))console.error(m.text());});
  await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
  const wait=(fn,a=null)=>page.waitForFunction(fn,a,{timeout:90000,polling:100});
  await wait(()=>window.app?.engine?.coach?.anatomy&&window.FreeWalkTown&&window.FreeWalk);
  await page.evaluate(loss=>{
   const build=FreeWalkTown.build,r=app.engine.renderer,draw=r.render;
   FreeWalkTown.build=(...a)=>{const town=build(...a);town.ready=async()=>true;return town;};
   let frame=0;const q=window.cityRevealQA=[];
   const pulse=()=>{frame++;requestAnimationFrame(pulse);};requestAnimationFrame(pulse);
   r.render=function(scene,camera){
    if(scene!==FreeWalk.qa.town?.scene||r.getRenderTarget()!==null||q.length>=10)return draw.call(this,scene,camera);
    const d=document.querySelector('dialog.free-walk[open]'),n=d?.querySelector('.fw-notice'),f=d?.querySelector('.fw-fade');
    const v={frame,cover:f?.classList.contains('active'),opacity:f?Number(getComputedStyle(f).opacity):null,notice:!!n&&!n.hidden,busy:FreeWalk.snapshot()?.busy};
    draw.call(this,scene,camera);v.calls=r.info.render.calls;v.tris=r.info.render.triangles;
    v.restored=!!window.cityRevealRestored;q.push(v);
    if(loss&&q.length===1){
     const ext=r.getContext().getExtension('WEBGL_lose_context');
     if(!ext)throw new Error('actual WebGL loss extension is unavailable');
     r.domElement.addEventListener('webglcontextrestored',()=>{window.cityRevealRestored=true;},{once:true});
     ext.loseContext();
     setTimeout(()=>ext.restoreContext(),350);
    }
   };
  },loss);
  await page.locator('.first-menu [data-entry=adventure]').tap();
  await page.locator('.first-menu [data-adventure-action=continue]').tap();
  try{await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&cityRevealQA.some(x=>!x.cover&&x.calls>10));}
  catch(error){
   console.error(JSON.stringify(await page.evaluate(()=>({frames:cityRevealQA,walk:FreeWalk.snapshot(),town:!!FreeWalk.qa.town,film:DreamScenes.playing,dialogue:[...document.querySelectorAll('dialog[open]')].map(d=>d.className),owner:!!app.engine.fightIQDemo}))));
   throw error;
  }
  const f=await page.evaluate(()=>cityRevealQA);
  assert.ok(f[0].cover&&f[0].notice&&f[0].busy&&f[0].opacity>=.99,'first real 3D frame must be behind the opaque loader');
  assert.ok(f[0].calls>10&&f[0].tris>10000,'the visible buffer received city geometry');
  const shown=f.find(x=>!x.cover&&x.calls>10);
  if(loss){
   const repaint=f.find(x=>x.restored&&x.busy&&x.cover&&x.notice&&x.calls>10);
   assert.ok(repaint,JSON.stringify(f));
   assert.ok(shown.restored&&shown.frame>repaint.frame,'graphics must repaint under cover before reveal');
  }
  assert.ok(shown.frame>f[0].frame);assert.equal(shown.notice,false);assert.equal(shown.busy,false);
  assert.equal(await page.evaluate(()=>FreeWalk.snapshot().destination),'bruno');
  assert.deepEqual(errs,[]);console.log('PASS first rendered 3D street frame precedes loader removal; Bruno walk stays playable',JSON.stringify({loss,frames:f}));
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
