'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const filename=path.resolve(root,'.'+rel);
  if(filename!==root&&!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable arena retry QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try {
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value)},{key:store.key,value:data.get(store.key)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});

  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await p.waitForFunction(version=>window.TrainingArena&&window.app?.engine?.renderer&&window.APP_VERSION?.number===version,version,{timeout:120000});

  await p.evaluate(()=>{
    const e=app.engine, original=TrainingArena.prototype.setTarget;
    if(e.coach||e.arena)throw Error('expected cold arena');
    const q=window.qaMount={mounts:0,failed:0,ready:0,errors:0,firstCoach:null,firstArena:null};
    window.addEventListener('shadowbox-ready',()=>q.ready++);
    window.addEventListener('shadowbox-load-error',()=>q.errors++);
    TrainingArena.prototype.setTarget=function(...args){
      q.mounts++;
      if(this===e.arena&&!q.failed){
        q.failed++;q.firstCoach=e.coach;q.firstArena=e.arena;
        throw Error('controlled first target mount failure');
      }
      return original.apply(this,args);
    };
  });
  const train=p.locator('.first-menu[open] [data-entry=train]').first();
  await train.tap({timeout:120000});
  await p.waitForFunction(()=>qaMount.errors===1&&!!document.querySelector('.first-menu-scene-loading')?.textContent?.match(/failed|נכשלה|Ошибка/i),null,{timeout:180000});
  const failed=await p.evaluate(()=>({ready:qaMount.ready,failed:qaMount.failed,mounts:qaMount.mounts,loadError:app.engine.loadError,hasCoach:!!app.engine.coach,hasArena:!!app.engine.arena}));
  assert.equal(failed.ready,0);assert.equal(failed.failed,1);assert.equal(failed.loadError,true);assert(failed.hasCoach&&failed.hasArena);console.log('FAILED REAL FIRST MOUNT',failed);
  await train.tap({timeout:120000});
  await p.waitForFunction(()=>!document.querySelector('.first-menu[open]'),null,{timeout:180000});
  const result=await p.evaluate(()=>({ready:qaMount.ready,failed:qaMount.failed,mounts:qaMount.mounts,loadError:app.engine.loadError,coachSame:qaMount.firstCoach===app.engine.coach,arenaSame:qaMount.firstArena===app.engine.arena,trainingBoxerReady:app.engine.trainingBoxerReady,mode:window.gotrBoot?.mode()}));
  console.log('REAL SECOND TRAINING TOUCH',JSON.stringify(result));assert(result.coachSame&&result.arenaSame);
  if(baseline){assert.equal(result.ready,0);assert.equal(result.loadError,true);console.log('REPRODUCED stale failed arena accepted as ready');}
  else{assert.equal(result.ready,1);assert.equal(result.trainingBoxerReady,true);assert.equal(result.loadError,false);assert(result.mounts>=2);assert.equal(result.mode,'train');assert.deepEqual(errors,[]);console.log('PASS genuine retry remounts same arena and enters Training');}
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
