'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs'),{CareerStore}=require('../../career-progress.js');
const data=new Map(),backup=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
const player=backup.create('Saved Safari QA',false,'rabbit');const key=backup.key;
const args={viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'};
(async()=>{
 const server=await serve(),url='http://127.0.0.1:'+server.address().port+'/?gfx=low';
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  for(const mode of (process.argv[2]?[process.argv[2]]:['fresh','returning','blocked'])){
   const ctx=await browser.newContext(args),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(({key,mode,bytes,id})=>{
    localStorage.setItem('shadowbox-language','en');
    if(mode==='returning'){
     localStorage.setItem(key,bytes);localStorage.setItem('gotr.mode','adventure');sessionStorage.setItem('gotr.active.adventure',id);
    }
    if(mode==='blocked')localStorage.setItem(key,'intact unreadable career record');
    new MutationObserver(muts=>{
     if(muts.some(m=>[...m.addedNodes].some(n=>n.matches?.('dialog.career-welcome'))))window._pickerAppeared=true;
     if(!window._firstShown&&document.documentElement&&!document.documentElement.hasAttribute('data-boot')){
      const d=document.querySelector('dialog[open]');if(d)window._firstShown=d.className;
     }
    }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-boot']});
   },{key,mode,bytes:data.get(key),id:player.id});
   await p.goto(url,{waitUntil:'domcontentloaded',timeout:65000});
   const menu=p.locator('dialog.first-menu[open][data-menu-page=home]');
   await menu.waitFor({timeout:95000});
   assert.equal(await p.evaluate(()=>document.documentElement.hasAttribute('data-boot')),false);
   assert.equal(await p.evaluate(()=>window._firstShown),'first-menu');
   assert.equal(await p.evaluate(()=>!!window._pickerAppeared),false);
   assert.equal(await p.locator('dialog.career-welcome').count(),0);
   const rendered=await p.evaluate(async()=>{
    const renderer=window.app.engine.renderer,first=renderer.info.render.frame;
    for(let i=0;i<6;i++)await new Promise(resolve=>requestAnimationFrame(resolve));
    return renderer.info.render.frame-first;
   });
   assert.equal(rendered,0,'the static Home modal does not render the hidden 3D scene');
   assert.equal(await p.evaluate(()=>document.activeElement.classList.contains('first-menu-art')),true,'no action is highlighted on open');
   await p.keyboard.press('Tab');
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.entry),'adventure','the first keyboard Tab still reaches Adventure');
   assert.notEqual(await p.locator('[data-entry=adventure]').evaluate(el=>getComputedStyle(el).outlineStyle),'none','keyboard focus is still visible');
   if(mode==='fresh'){
    await p.waitForFunction(()=>!!ringfighterGame.store.current()?.guest,null,{timeout:12000});
    const fresh=await p.evaluate(()=>({id:ringfighterGame.store.current().id,count:ringfighterGame.store.data.profiles.length}));
    assert.equal(fresh.count,1);
    await p.reload({waitUntil:'domcontentloaded',timeout:65000});await menu.waitFor({timeout:95000});
    assert.equal(await p.evaluate(()=>ringfighterGame.store.current()?.id),fresh.id);
    assert.equal(await p.evaluate(()=>!!window._pickerAppeared),false);
   }
   if(mode==='returning'){
    assert.equal(await p.evaluate(()=>ringfighterGame.store.current()?.id),player.id);
    assert.equal(await p.evaluate(()=>DreamScenes.playing),null);
   }
   const info=await p.evaluate(()=>Array.from(document.querySelectorAll('dialog[open]')).map(d=>({class:d.className,page:d.dataset.menuPage,texts:[...d.querySelectorAll('button')].map(x=>x.textContent.trim())})));
   console.log('Home ready:',mode,JSON.stringify(info),errors);
   await menu.locator('.first-menu-settings-row').tap({timeout:75000});
   const settings=p.locator('dialog.first-menu[open][data-menu-page=settings]');
   await settings.locator('.career-backup-group summary').tap();
   const file=settings.locator('input[type=file]');
   assert.equal(await file.count(),1);
   if(mode==='blocked'){
    assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),'intact unreadable career record');
    assert.equal(await p.evaluate(()=>ringfighterGame.store.current()),null);
    await file.setInputFiles({name:'previous-save.json',mimeType:'application/json',buffer:Buffer.from(backup.export())});
    await p.getByText('1 players imported. Existing players were kept.',{exact:true}).waitFor({timeout:20000});
    assert.match(await p.evaluate(()=>ringfighterGame.store.current().name),/^Saved Safari QA /);
   }
   assert.deepEqual(errors,[]);
   await ctx.close();
   console.log('PASS direct Home / no fighter picker:',mode);
  }
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
