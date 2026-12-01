'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.GOTR_PLAYWRIGHT||'playwright');
const {serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js');
const {saveKey,serialize}=require('../../adventure/free-walk/free-walk-core.js');

(async()=>{
 const server=await serve();
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const ctx=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await seed.withWrite(()=>seed.create('Disposable Mission Entry QA',false,'lion'));
  assert.ok((await seed.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  const id=seed.current().id;
  data.set('gotr.adv.intro.'+id,'1');data.set('shadowbox-language','en');
  data.set(saveKey(id),serialize({x:268.44,z:-10.62,ry:Math.PI/2}));
  await ctx.addInitScript(list=>{for(const [k,v] of list)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const p=await ctx.newPage();p.setDefaultTimeout(85000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded'});
  await p.locator('.first-menu [data-entry=adventure]').tap();
  await p.locator('.first-menu [data-adventure-action=continue]').tap();
  const ready=()=>p.waitForFunction(()=>FreeWalk.snapshot()?.s&&!FreeWalk.snapshot()?.busy);
  await ready();console.log('Ready: loaded real Adventure street');
  const snap=()=>p.evaluate(()=>FreeWalk.snapshot().s);
  const orig=await snap();
  await p.locator('dialog.free-walk .fw-options').tap();
  await p.getByRole('button',{name:'DEV Mission Tools'}).tap();console.log('Tapped DEV Mission Tools');
  await p.locator('dialog.adv-dialog[open] .sf-dev-tools[open] .sf-dev-select').waitFor({state:'visible'});
  console.log('DEV picker visible');
  assert.equal(await p.locator('dialog.free-walk[open]').count(),0);
  assert.equal(await p.locator('dialog.adv-dialog[open]').count(),1);
  await p.getByRole('button',{name:'Back to the street',exact:true}).tap();
  await ready();
  const returned=await snap();
  assert.equal(returned.x,orig.x);assert.equal(returned.z,orig.z);
  assert.equal(await p.locator('dialog.adv-dialog[open]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS real Options → DEV Mission Tools → existing quest sheet → same walking position after dismissal.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
