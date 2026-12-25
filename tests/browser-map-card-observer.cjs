'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(ROOT,'career-progress.js'));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.glb':'model/gltf-binary','.wav':'audio/wav','.mp4':'video/mp4','.webm':'video/webm'};
async function main(){
 const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
 await store.withWrite(()=>store.create('Disposable Options QA'));
 const r=await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'});assert.ok(r.ok,r.error);
 const id=store.current().id;
 let server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');const p=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(!p.startsWith(ROOT)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end('not found')};
  res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const uri='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
 const ctx=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,reducedMotion:'reduce',serviceWorkers:'block'});const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
 try{
  await p.addInitScript(({key,record,id})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(localStorage.getItem(key))return;localStorage.setItem(key,record);localStorage.setItem('gotr.adv.intro.'+id,'1');},{key:store.key,record:data.get(store.key),id});
  await p.goto(uri+'/?gfx=low',{timeout:120000});await p.waitForFunction(()=>window.FreeWalk&&window.app?.engine?.renderer&&window.ringfighterGame,null,{timeout:120000});
  await p.locator('.first-menu[open] [data-entry=adventure]').tap({timeout:60000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  await p.waitForFunction(()=>FreeWalk.playing&&FreeWalk.snapshot()?.s&&!FreeWalk.snapshot().busy&&FreeWalk.snapshot().perf.frames>0,null,{timeout:180000});
  // The independent arrival recovery now correctly presents the father's
  // Journal when this saved arrival has no walk record. Dismiss it by its
  // actual Continue button before interacting with city Options.
  const father=p.locator('[data-cm-panel][data-cm-father]:not([hidden])');
  if(await p.locator('dialog.free-walk[open][data-cm-journal-active=yes]').count()){
    await father.locator('[data-cm-continue-walk=bruno]').tap({timeout:60000});
    await father.waitFor({state:'hidden',timeout:60000});
    console.log('ACTUAL FATHER JOURNAL CONTINUED');
  }
  // Install instrumentation after real city has loaded, before opening story overview.
  await p.evaluate(()=>{
    const Native=window.MutationObserver;
    window.qaCardObservers=[];window.qaRetiredHandles=[];
    window.MutationObserver=class extends Native {
      constructor(callback){
        const item={tracked:false,active:false,deliveries:0,mutations:0,disconnects:0};
        super((records,self)=>{if(item.tracked&&item.active){item.deliveries++;item.mutations+=records.length;}callback(records,self);});
        this.qaItem=item;
      }
      observe(target,options){
        if(target instanceof Element&&target.classList.contains('adv-card')&&options?.attributeFilter?.includes('class')){
          if(!this.qaItem.tracked){this.qaItem.tracked=true;qaCardObservers.push(this.qaItem);}
          this.qaItem.active=true;
        }
        return super.observe(target,options);
      }
      disconnect(){if(this.qaItem.tracked){this.qaItem.active=false;this.qaItem.disconnects++;}return super.disconnect();}
    };
  });
  await p.locator('dialog.free-walk[open] .fw-options').tap({timeout:60000});
  const tools=p.locator('dialog.game-player-options[open] [data-option=dev-missions]');
  await tools.waitFor({timeout:60000});await tools.tap({timeout:60000});
  const map=p.locator('dialog.game-dialog[open][data-tab=adventure]');
  const card=map.locator('.adv-card'),handle=card.locator('.adv-handle'),pin=map.locator('.adv-pin[data-place=oldtown]');
  await handle.waitFor({timeout:180000});
  await p.waitForFunction(()=>qaCardObservers.length>0&&!!document.querySelector('.adv-card .adv-handle'),null,{timeout:120000});
  const observation=()=>p.evaluate(()=>({created:qaCardObservers.length,active:qaCardObservers.filter(o=>o.active).length,deliveries:qaCardObservers.reduce((n,o)=>n+o.deliveries,0),disconnects:qaCardObservers.reduce((n,o)=>n+o.disconnects,0),retired:qaRetiredHandles.map(h=>({connected:h.isConnected,expanded:h.getAttribute('aria-expanded')})),current:document.querySelector('.adv-card .adv-handle')?.getAttribute('aria-expanded')}));
  const initial=await observation();console.log('ACTUAL STORY MAP INITIAL',JSON.stringify(initial));assert.equal(initial.created,1);assert.equal(initial.active,1);
  // Repeated genuine card/pin user actions. Always collapse old handle before
  // replacing it, so stale aria-expanded=true writes are observable later.
  for(let i=0;i<4;i++){
    if(await handle.getAttribute('aria-expanded')==='true'){
      await handle.tap({timeout:60000});
      await p.waitForFunction(()=>document.querySelector('.adv-card .adv-handle').getAttribute('aria-expanded')==='false');
    }
    assert.equal(await handle.getAttribute('aria-expanded'),'false');
    await p.evaluate(()=>qaRetiredHandles.push(document.querySelector('.adv-card .adv-handle')));
    await card.locator('.adv-card-close').tap({timeout:60000});
    await card.waitFor({state:'hidden'});
    // Use only real controls to bring the visible pins back into the portable
    // viewport. Whole city frames the whole map; Route off restores card selection.
    await map.locator('.adv-tools').getByRole('button',{name:'Whole city',exact:true}).tap({timeout:60000});
    const route=map.locator('.adv-route-tool');
    if(await route.getAttribute('aria-pressed')==='true')await route.tap({timeout:60000});
    await p.waitForFunction(()=>document.querySelector('.adv-route-tool')?.getAttribute('aria-pressed')==='false');
    const probe=()=>Array.from(document.querySelectorAll('.adv-pin')).map(b=>{const r=b.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;return {id:b.dataset.place,display:getComputedStyle(b).display,x,y,hit:r.width>0&&r.height>0&&x>0&&x<innerWidth&&y>0&&y<innerHeight&&document.elementFromPoint(x,y)?.closest('.adv-pin')===b};});
    await p.waitForFunction(()=>Array.from(document.querySelectorAll('.adv-pin')).some(b=>{const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return r.width>0&&r.height>0&&x>0&&x<innerWidth&&y>0&&y<innerHeight&&document.elementFromPoint(x,y)?.closest('.adv-pin')===b;}),null,{timeout:60000});
    const visible=await p.evaluate(probe);console.log('REAL WHOLE CITY PINS',JSON.stringify(visible));
    const chosen=visible.find(v=>v.id==='oldtown'&&v.hit)||visible.find(v=>v.hit);assert(chosen);
    await p.touchscreen.tap(chosen.x,chosen.y);
    await card.waitFor({state:'visible'});
    await p.waitForFunction(()=>!qaRetiredHandles.at(-1).isConnected&&!!document.querySelector('.adv-card .adv-handle'));
    assert.equal(await handle.getAttribute('aria-expanded'),'false');
  }
  await p.waitForTimeout(300);
  const before=await observation();console.log('REAL SELECTED FOUR TIMES',JSON.stringify(before));
  assert(before.retired.every(h=>!h.connected&&h.expanded==='false'));
  assert.equal(before.active,baseline?5:1);assert.equal(before.created,baseline?5:1);
  await handle.tap({timeout:60000});
  await p.waitForFunction(()=>document.querySelector('.adv-card .adv-handle').getAttribute('aria-expanded')==='true');
  await p.waitForTimeout(100);
  const expanded=await observation();console.log('REAL EXPAND CALLBACK DELIVERY',JSON.stringify(expanded));
  assert.equal(expanded.deliveries-before.deliveries,baseline?5:1);
  assert(expanded.retired.every(h=>!h.connected&&h.expanded===(baseline?'true':'false')));
  // The real Walk control is intentionally hidden when the card is collapsed.
  // Keep the observed expanded card open and tap the actual visible Walk button.
  await card.locator('[data-walk]').waitFor({state:'visible',timeout:60000});
  await card.locator('[data-walk]').tap({timeout:60000});
  await p.waitForFunction(()=>!document.querySelector('dialog.game-dialog[open][data-tab=adventure]')&&!!FreeWalk.playing,null,{timeout:180000});
  const closed=await observation();console.log('REAL MAP TEARDOWN',JSON.stringify(closed));
  assert.equal(closed.active,baseline?5:0);assert.equal(closed.disconnects,baseline?0:1);
  console.log(baseline?'REPRODUCED repeated active observers and updates to four detached handles, no cleanup disconnect':'PASS one live observer, current handle only, actual map teardown disconnect');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
}
main().catch(e=>{console.error(e);process.exitCode=1});
