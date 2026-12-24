'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const MIME={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
let stall=null,held=[],reqCount=0;
const assets=/\/assets\/models\/(coach-surface-v2|equipment-surfaces-r76|rabbit-surface-r78)\.json$/;
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const file=path.resolve(root,'.'+rel);
  if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(file).size,range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':MIME[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(assets.test(rel)){
    reqCount++;
    if(stall){
      const entry={rel,phase:stall,closed:false,released:false,size:sz,bytes:0};held.push(entry);
      res.on('close',()=>{if(!entry.released)entry.closed=true;});
      if(stall==='body'){
        const prefix=fs.readFileSync(file).subarray(0,16384);
        res.writeHead(200,{...h,'Content-Length':sz});res.flushHeaders();res.write(prefix);entry.bytes=prefix.length;
      }
      entry.release=()=>{
        if(entry.closed||entry.released)return;
        entry.released=true;
        if(!res.headersSent)res.writeHead(200,{...h,'Content-Length':sz});
        fs.createReadStream(file,{start:entry.bytes}).pipe(res);
      };
      return;
    }
  }
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(file).pipe(res);}
 }catch{res.writeHead(404).end();}
});
const poll=async(fn,ms=10000)=>{const then=Date.now();while(!fn()){if(Date.now()-then>ms)throw Error('server predicate timed out');await new Promise(r=>setTimeout(r,50));}};
(async()=>{
 await store.withWrite(()=>store.create('Disposable load ownership QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let browser,p;
 try {
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value)},{key:store.key,value:data.get(store.key)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const expectedVersion=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await p.waitForFunction(version=>window.app?.engine?.renderer&&window.TrainingArena&&window.APP_VERSION?.number===version,expectedVersion,{timeout:120000});
  assert.equal(reqCount,0,'Home should be cold');
  await p.evaluate(()=>{window.qaLoad={ready:0,errors:0};window.addEventListener('shadowbox-ready',()=>qaLoad.ready++);window.addEventListener('shadowbox-load-error',()=>qaLoad.errors++);});
  const snapshot=()=>p.evaluate(()=>({menu:document.querySelector('.first-menu[open]')?.dataset.menuPage,pending:!!app.engine.trainingBoxerLoad,coach:!!app.engine.coach,arena:!!app.engine.arena,ready:qaLoad.ready,errors:qaLoad.errors,loadError:app.engine.loadError,mode:window.gotrBoot?.mode()}));
  for(const phase of ['headers','body']){
    stall=phase;held=[];
    await p.locator('.first-menu[open] [data-entry=train]').tap({timeout:120000});
    await poll(()=>held.length===3);
    await p.locator('.first-menu[open] .first-menu-settings-row').tap({timeout:120000});
    await p.waitForSelector('.first-menu[open][data-menu-page=settings]',{timeout:120000});
    await p.waitForTimeout(1100);
    const state=await snapshot(),closed=held.filter(r=>r.closed).length;
    console.log('REAL TRAINING TOUCH → SETTINGS',JSON.stringify({phase,closed,state,bytesHeld:held.reduce((n,r)=>n+r.size-r.bytes,0),assets:held.map(({rel,closed,size,bytes})=>({rel,closed,size,bytes}))}));
    assert.equal(state.menu,'settings');assert(!state.coach&&!state.arena);assert.equal(state.ready,0);assert.equal(state.errors,0);
    if(baseline){
      assert.equal(closed,0);assert.equal(state.pending,true);
      held.forEach(r=>r.release());
    }else{
      assert.equal(closed,3);assert.equal(state.pending,false);
    }
    stall=null;
    await p.waitForFunction(()=>!app.engine.trainingBoxerLoad,null,{timeout:120000});
    await p.locator('.first-menu[open] .first-menu-square').tap({timeout:120000});
    await p.waitForSelector('.first-menu[open][data-menu-page=home]',{timeout:120000});
  }
  assert.equal(reqCount,6);
  if(!baseline){
    await p.locator('.first-menu[open] [data-entry=train]').tap({timeout:120000});
    await p.waitForFunction(()=>!document.querySelector('.first-menu[open]')&&app.engine.trainingBoxerReady===true,null,{timeout:180000});
    const state=await snapshot();
    console.log('REAL FRESH TRAINING RETRY',JSON.stringify({state,reqCount}));
    assert(state.coach&&state.arena);assert.equal(state.pending,false);assert.equal(state.ready,1);assert.equal(state.errors,0);assert.equal(state.loadError,false);assert.equal(state.mode,'train');assert.equal(reqCount,9);
  }
  assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED real abandoned header and body transfers persist':'PASS real abandoned HTTP header/body transfers cancelled; fresh Training reaches arena once');
 }finally{held.forEach(r=>r.release());await p?.close().catch(()=>{});await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
