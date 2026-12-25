'use strict';
/* Isolate the existing Atlas overlay on a real Three camera + small ground
 * scene. No authored city assets/story state are changed by this fixture.
 * The mounted route controls, locale strings and pointer handlers are exact
 * production sources; the seeded active route represents reopening the Map. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'), baseline=process.argv[3]==='baseline';
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const styles=[...index.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map(m=>m[1]);
assert(styles.some(h=>h.includes('adventure/adventure.css')));
const fixture='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+styles.map(x=>'<link rel="stylesheet" href="'+x+'">').join('')+'</head><body><script src="/assets/vendor/three.min.js"></script><script src="/adventure/free-walk/free-walk-core.js"></script><script src="/adventure/free-walk/free-walk-nav.js"></script><script src="/adventure/adventure-ui.js"></script><script>'+
`const lang=new URLSearchParams(location.search).get('lang')||'en';
const point={x:0,z:0},active={id:'otto',target:point,requested:point,points:[{x:-116,z:0},point],distance:116,snapped:false}; 
const calls=[];window.qaCalls=calls;window.qaActive=active;
window.GlorylandMap={build(scene){
 const geo=new THREE.PlaneGeometry(1200,1200),mat=new THREE.MeshBasicMaterial({color:0x405766});
 const floor=new THREE.Mesh(geo,mat);floor.rotation.x=-Math.PI/2;scene.add(floor);
 return {layout:{blockY:0,scale:1},bounds:{x0:-500,x1:500,z0:-500,z1:500},places:[],focusShadows(){},update(){},dispose(){scene.remove(floor);geo.dispose();mat.dispose();}};
}};
const api=AdventureUI.mountNavigation({store:{game:()=>null,current:()=>null},app:{lang},navigation:{
 scale:3,active,target:id=>id==='otto'?point:null,nextMission:()=>null,player:null,
 metres:n=>FreeWalkCore.text(lang,'metres',{n}),label:id=>FreeWalkCore.text(lang,id),
 preview(p){calls.push({type:'preview',p});return null;},height:()=>0,
 go(route){calls.push({type:'go',route});},close(){calls.push({type:'close'});}
}});
document.body.append(api.box); window.qaApi=api;`+'</script></body></html>';
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.mp4':'video/mp4','.webm':'video/webm'};
const server=http.createServer((req,res)=>{
 try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(rel==='/fixture.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(fixture);}
 const f=path.resolve(root,'.'+rel);if(!f.startsWith(root+path.sep)||!fs.statSync(f).isFile())return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(res);
 }catch{res.writeHead(404).end();}
});
async function geometry(page){
 return page.evaluate(()=>{
   const stage=document.querySelector('.adv-stage'),caption=stage.querySelector('.adv-live-caption'),go=stage.querySelector('.adv-live-go'),actions=stage.querySelector('.adv-live-actions');
   const rect=e=>{const {top,bottom,left,right,width,height}=e.getBoundingClientRect();return{top,bottom,left,right,width,height};};
   const s=rect(stage),c=rect(caption),b=rect(go),a=rect(actions);
   const range=document.createRange();range.selectNodeContents(caption);const r=rect(range);
   const gx=(b.left+b.right)/2,gy=(b.top+b.bottom)/2;
   return {stage:s,caption:c,textRect:r,go:b,text:caption.textContent,rawWidth:caption.scrollWidth,clientWidth:caption.clientWidth,
    clip:Math.max(0,s.left-c.left,c.right-s.right),textClip:Math.max(0,c.left-r.left,r.right-c.right),
    leftGap:c.left-s.left,rightGap:s.right-c.right,
    goHit:!go.hidden&&document.elementFromPoint(gx,gy)?.closest('button')===go,
    anchor:parseFloat(stage.querySelector('.adv-live-nav').style.getPropertyValue('--atlas-x')),
    actionCenter:(a.left+a.right)/2-s.left,actionVisible:!actions.hidden,ready:stage.dataset.routeDots,
    captionPointer:getComputedStyle(caption).pointerEvents};
 });
}
async function pan(page,cdp,direction){
 const r=await page.locator('.adv-stage').boundingBox(),start=direction>0?.14:.86,end=1-start;
 // A map drag starts on a clear portion of the ground, not a route button.
 const candidates=[.88,.72,.58,.4,.25];
 let y;
 for(const ratio of candidates){
   const v=r.y+r.height*ratio;
   const clear=await page.evaluate(({x,y})=>!!document.elementFromPoint(x,y)?.closest('.adv-stage')&&!document.elementFromPoint(x,y).closest('.adv-live-nav,.adv-pin,.adv-tools'),{x:r.x+r.width*start,y:v});
   if(clear){y=v;break;}
 }
 assert(y!==undefined,'clear start for trusted map pan');
 const point=x=>({x,y,id:1,radiusX:2,radiusY:2,force:1});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(r.x+r.width*start)]});
 for(let i=1;i<=8;i++){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(r.x+r.width*(start+(end-start)*i/8))]});
   await page.waitForTimeout(18);
 }
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.waitForTimeout(120);
}
(async()=>{
 await new Promise((r,j)=>server.listen(0,'127.0.0.1',r).once('error',j));let browser;
 const records=[];
 try{
 browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
 for(const [width,height] of [[280,568],[320,568],[393,852],[568,320]])for(const lang of ['en','he','ru']){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   try{
     await page.goto('http://127.0.0.1:'+server.address().port+'/fixture.html?lang='+lang);
     await page.waitForFunction(()=>document.querySelector('.adv-stage canvas')&&!document.querySelector('.adv-status')&&document.querySelector('.adv-live-nav').style.getPropertyValue('--atlas-x').endsWith('px'),null,{timeout:30000});
     assert(await page.evaluate(()=>CSS.supports('width','1cqw')));
     const cdp=await ctx.newCDPSession(page);
     const center=await geometry(page);
     const edges=[];
     // The retained active route remains selected through camera panning.
     // Use both directions; one action has a 36px minimum center on each edge.
     for(const dir of [-1,1]){
       for(let i=0;i<8;i++){
         const before=await geometry(page);
         if(dir<0?before.anchor<=36.1:before.anchor>=width-36.1)break;
         await pan(page,cdp,dir);
       }
       const g=await geometry(page);
       assert(dir<0?g.anchor<=36.1:g.anchor>=width-36.1,'pan reached action edge: '+JSON.stringify(g));
       edges.push({...g,dir});
     }
     for(const g of [center,...edges]){
       assert(g.text.includes('116'),'distance and destination unchanged');
       assert(g.actionVisible&&g.goHit,'Go still has its original real hit target');
       assert.equal(g.captionPointer,'none','caption never steals route control touch');
       assert(Math.abs(g.actionCenter-g.anchor)<.75,'action center stays exactly on existing projected position');
       const record={width,height,lang,dir:g.dir||0,...g};records.push(record);console.log('ATLAS_CAPTION',JSON.stringify(record));
       if(!baseline){
         assert(g.leftGap>=7.5&&g.rightGap>=7.5,'caption kept within both map edges '+JSON.stringify(record));
         assert(g.clip<=.01&&g.textClip<=.75&&g.rawWidth<=g.clientWidth+1,'full local destination and distance remain readable '+JSON.stringify(record));
       }
     }
     if(process.env.GOTR_CAPTURE_DIR&&width===280&&lang==='ru'){
       fs.mkdirSync(process.env.GOTR_CAPTURE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.GOTR_CAPTURE_DIR,(baseline?'baseline':'fixed')+'-atlas-ru-right.png')});
     }
     // Native click at the real Go position must give the unchanged route to
     // the existing walk handoff, rather than hitting the caption or a pin.
     const g=edges.at(-1);
     await page.touchscreen.tap((g.go.left+g.go.right)/2,(g.go.top+g.go.bottom)/2);
     await page.waitForFunction(()=>qaCalls.some(c=>c.type==='go'));
     assert.deepEqual(await page.evaluate(()=>qaCalls.filter(c=>c.type==='go').map(c=>c.route)),[await page.evaluate(()=>qaActive)]);
     // On a real map tap for an unwalkable point, the error retains its center
     // and no route/action remains; the caption itself stays non-interactive.
     await page.touchscreen.tap(width*.5,height*.68);
     await page.waitForFunction(()=>document.querySelector('.adv-live-actions').hidden&&document.querySelector('.adv-live-caption').classList.contains('adv-atlas-callout'));
     const error=await geometry(page);
     assert(!error.actionVisible&&error.captionPointer==='none');
     if(!baseline){
       assert(error.leftGap>=7.5&&error.rightGap>=7.5,'error fits stage');
       assert(Math.abs((error.caption.left+error.caption.right)/2-(error.stage.left+error.stage.right)/2)<.75,'error remains centered');
     }
     assert.deepEqual(errors,[]);
     await page.evaluate(()=>qaApi.close());
   }finally{await ctx.close();}
 }
 if(baseline){
   const bad=records.filter(r=>r.dir&&(r.clip>1||r.textClip>1||r.rawWidth>r.clientWidth+1));
   assert(bad.length>0,'BASELINE DID NOT REPRODUCE AN EDGE CAPTION CLIP; DO NOT SHIP');
   console.log('REPRODUCED',bad.length,'edge caption clips in mounted real Atlas UI and trusted pan.');
 }else console.log('PASS',records.length,'Atlas caption layouts; trusted pan/Go/error route transitions across 4 mobile viewports x 3 locales.');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
