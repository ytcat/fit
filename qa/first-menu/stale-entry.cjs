'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true});
  await p.setContent('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body></body>');
  await p.addStyleTag({content:fs.readFileSync(path.join(root,'main-menu.css'),'utf8').replace(/url\([^)]+\)/g,'none')});
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.evaluate(()=>{
   const save={id:'guest',name:'Guest'};window.flow=[];window.demands=[];
   let done;const gate=new Promise(r=>done=r);window.release=done;
   window.app={lang:'en',engine:{career:{},fightOptions:{},ensureTrainingBoxer(active){demands.push(active);return gate;}}};
   window.ringfighterGame={store:{current:()=>save,data:{profiles:[save]}}};
   window.CareerProgress={displayName:r=>r?.name};
   window.GameModes={copy:{en:{adventure:'Adventure',train:'Training',fight:'Fight'}},go:(mode,o)=>flow.push([mode,o])};
  });
  await p.addScriptTag({path:process.env.GOTR_MENU_SOURCE||path.join(root,'main-menu.js')});
  await p.evaluate(()=>GameMainMenu.show());
  const menu=p.locator('.first-menu[open]'),home=menu.locator('[data-entry=adventure]'),cont=menu.locator('[data-adventure-action=continue]');
  const back=menu.getByRole('button',{name:'Back',exact:true});
  await home.tap();await cont.waitFor();await cont.tap();
  await p.waitForFunction(()=>demands.length===1);
  await back.tap();await home.waitFor();await home.tap();await cont.waitFor();
  const active=await p.evaluate(()=>typeof demands[0]==='function'&&demands[0]());
  await p.evaluate(()=>release(true));await p.waitForTimeout(200);
  assert.equal(await p.locator('.first-menu[open][data-menu-page=adventure]').count(),1,'old Continue must not close new Adventure menu');
  assert.deepEqual(await p.evaluate(()=>flow),[]);
  assert.equal(active,false);
  await cont.tap();await p.waitForFunction(()=>flow.length===1);await menu.waitFor({state:'hidden'});
  assert.deepEqual(await p.evaluate(()=>flow),[['adventure',{resumePosition:true}]]);
  assert.deepEqual(errs,[]);
  console.log('Continue → Back → Adventure remains at choice; second intentional Continue alone resumes.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
