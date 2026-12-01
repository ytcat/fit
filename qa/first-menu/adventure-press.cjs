'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true});
  const errors=[];p.on('pageerror',error=>errors.push(error.message));
  await p.setContent('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><body></body>');
  await p.addStyleTag({content:fs.readFileSync(path.join(root,'main-menu.css'),'utf8').replace(/url\([^)]+\)/g,'none')});
  await p.evaluate(()=>{
   let saved={id:'guest',name:'Guest'}; window.flow=[];
   window.app={lang:'en',engine:{career:{async forkAdventure(){window.flow.push('fork');saved={id:'new',name:'Guest'};}},fightOptions:{}}};
   window.ringfighterGame={store:{current:()=>saved}};
   window.CareerProgress={displayName:r=>r?.name};
   window.GameModes={copy:{en:{adventure:'Adventure',train:'Training',fight:'Fight',world:'World',learn:'Learn'}},go:(mode,opts)=>window.flow.push([mode,opts])};
  });
  await p.addScriptTag({path:path.join(root,'main-menu.js')});
  const show=()=>p.evaluate(()=>GameMainMenu.show());
  const menu=p.locator('.first-menu[open]'), home=menu.locator('[data-entry=adventure]');
  const existing=menu.locator('[data-adventure-action=continue]'), fresh=menu.locator('[data-adventure-action=new]');
  const back=menu.getByRole('button',{name:'Back',exact:true});
  const color=row=>row.evaluate(el=>getComputedStyle(el,'::before').backgroundColor);
  const red='rgb(255, 53, 46)', pending=()=>p.locator('.first-menu[open] .is-selected').count();
  const flow=()=>p.evaluate(()=>window.flow);
  const open=async()=>{await home.tap();await menu.locator('[data-adventure-action=continue]').waitFor();};
  await show();assert.equal(await pending(),0);await open();
  assert.equal(await pending(),0);assert.notEqual(await color(existing),red);assert.notEqual(await color(fresh),red);
  await existing.tap();assert.equal(await color(existing),red);assert.notEqual(await color(fresh),red);assert.equal(await pending(),1);
  await fresh.tap();assert.equal(await pending(),1);assert.deepEqual(await flow(),[]);
  await menu.waitFor({state:'hidden'});assert.deepEqual(await flow(),[['adventure',{resumePosition:true}]]);
  await show();await open();await fresh.focus();await p.keyboard.press('Enter');
  assert.equal(await color(fresh),red);assert.notEqual(await color(existing),red);assert.equal((await flow()).length,1);
  await back.tap();await home.waitFor();await p.waitForTimeout(1100);
  assert.equal(await pending(),0);assert.equal((await flow()).length,1,'Back cancels the pending new save');
  await open();await fresh.tap();assert.equal(await color(fresh),red);
  await menu.waitFor({state:'hidden'});
  assert.deepEqual(await flow(),[['adventure',{resumePosition:true}],'fork',['adventure',{freshAdventure:true}]]);
  assert.deepEqual(errors,[]);
  console.log('PASS iPhone-sized touch and keyboard: selected row red; no default or duplicate action; Back cancels; Continue/New preserve routes');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
