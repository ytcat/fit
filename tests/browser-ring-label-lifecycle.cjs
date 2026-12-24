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

  assert.equal(await p.evaluate(()=>app.lang),'en');
  await p.locator('.first-menu[open] [data-entry=fight]').first().tap({timeout:120000});
  await p.waitForSelector('dialog.fight-dialog[open] [data-fight-preset=six]',{timeout:120000});
  await p.locator('dialog.fight-dialog[open] [data-fight-preset=six]').tap({timeout:120000});
  await p.waitForFunction(()=>{const v=app.engine.arena?.fightView;return !!v?.ring?.getObjectByName('Printed canvas mark')&&!document.querySelector('dialog.fight-dialog[open]');},null,{timeout:240000});
  const initial=await p.evaluate(()=>{
    const v=app.engine.arena.fightView,ring=v.ring,tex=ring.getObjectByName('Printed canvas mark').material.map,canvas=tex.image,ctx=canvas.getContext('2d'),q=window.qaRing={ring,tex,paints:0,disposes:0};
    const old=ctx.clearRect;
    ctx.clearRect=function(...args){q.paints++;return old.apply(this,args);};
    tex.addEventListener('dispose',()=>q.disposes++);
    return {lang:app.lang,version:tex.version,disposes:q.disposes,width:canvas.width,height:canvas.height,attached:!!ring.parent};
  });
  assert.equal(initial.width,1024);assert.equal(initial.height,512);assert.equal(initial.attached,true);assert.equal(initial.disposes,0);console.log('REAL FIGHT TOUCH',JSON.stringify(initial));
  // Controlled result, not a natural completed bout; actual result panel and Home touch.
  await p.evaluate(()=>{const e=app.engine,v=e.arena.fightView;v.match.phase='round';v.match.finish('lion','KO');e.isPlaying=false;fightUI.render(v);});
  await p.locator('#fightResults:not([hidden]) .fight-result-actions button').filter({hasText:'Main menu'}).tap({timeout:120000});
  await p.waitForSelector('.first-menu[open][data-menu-page=home]',{timeout:120000});
  const read=()=>p.evaluate(()=>({lang:app.lang,version:qaRing.tex.version,paints:qaRing.paints,disposes:qaRing.disposes,attached:!!qaRing.ring.parent,fight:!!app.engine.arena?.fightView,menu:document.querySelector('.first-menu[open]')?.dataset.menuPage}));
  const retired=await read();
  assert.equal(retired.disposes,1);assert.equal(retired.attached,false);assert.equal(retired.fight,false);assert.equal(retired.menu,'home');
  await p.locator('.first-menu[open] .first-menu-settings-row').tap({timeout:120000});
  await p.waitForSelector('.first-menu[open][data-menu-page=settings]',{timeout:120000});
  await p.locator('.first-menu[open] .first-menu-languages button[lang=ru]').tap({timeout:120000});
  await p.waitForFunction(()=>app.lang==='ru'&&document.querySelector('.first-menu[open][data-menu-page=settings]'),null,{timeout:120000});
  const russian=await read();
  console.log('REAL RESULT HOME → SETTINGS → RUSSIAN TOUCH',JSON.stringify({before:retired,after:russian}));
  assert.equal(russian.disposes,1);assert.equal(russian.attached,false);assert.equal(russian.fight,false);
  await p.locator('.first-menu[open] .first-menu-languages button[lang=he]').tap({timeout:120000});
  await p.waitForFunction(()=>app.lang==='he'&&document.querySelector('.first-menu[open][data-menu-page=settings]'),null,{timeout:120000});
  const hebrew=await read();console.log('REAL HEBREW TOUCH',JSON.stringify(hebrew));
  if(baseline){
    assert.equal(russian.paints,retired.paints+1);assert.equal(russian.version,retired.version+1);
    assert.equal(hebrew.paints,retired.paints+2);assert.equal(hebrew.version,retired.version+2);
    console.log('REPRODUCED actual Settings repaint of disposed Fight ring texture');
  }else{
    for(const q of [russian,hebrew]){assert.equal(q.paints,retired.paints);assert.equal(q.version,retired.version);assert.equal(q.disposes,1);}
    console.log('PASS actual Settings locale switches do not repaint retired Fight ring; clean teardown preserved');
  }
  assert.deepEqual(errors,[]);
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});

