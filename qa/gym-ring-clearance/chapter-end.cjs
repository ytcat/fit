'use strict';
// Matched actual Chrome canvas snapshots for the Chapter One finale.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const root=path.resolve(__dirname,'../..'),out=process.argv[2]||'/tmp/gotr-ring-clear-proof',base=process.env.GOTR_RING_BASE;
const setPath='adventure/story/dream-sets.js',sha=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.match(base||'',/^[0-9a-f]{40}$/,'pass the actual exact predecessor SHA');

// Positive control only: restore the exact #101 removed line (pre-fix 963ce5be).
// Inject it into an isolated page, not either of the genuine before/after pages.
function withHistoricalObstruction(source){
 const anchor="      [[-1, -1, '#d9473b']";
 const ring='const rx = -4.6, rz = -3.3, R = 2.9, top = .92;',offset=source.indexOf(anchor);
 assert.ok(source.indexOf(ring)>=0&&offset>source.indexOf(ring)&&offset===source.lastIndexOf(anchor),'historic control needs one known gym-ring corner anchor');
 const removed="      box(S, rx, top, rz, 1.6, .004, 1.6, '#d9d2c0'); sign('gym', rx, top + .006, rz, 1.5, .75, 0); // ring canvas mark (flat board)";
 assert.ok(!source.includes(removed),'the genuine baseline should already have the old sign removed');
 return source.slice(0,offset)+removed+'\n'+source.slice(offset);
}
const readVersion=dir=>fs.readFileSync(path.join(dir,'version.js'),'utf8').match(/\bnumber\s*:\s*['"]([^'"]+)['"]/)?.[1];

async function scene(browser,server,label,expectedVersion,body){
 const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'}),errors=[];
 try{
  let fixtureRoutes=0;
  p.on('pageerror',e=>errors.push(e.message));
  if(body)await p.route('**/'+setPath+'?*',r=>{fixtureRoutes++;return r.fulfill({contentType:'text/javascript',body});});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?qa=finale',{waitUntil:'commit',timeout:180000});
  await p.waitForFunction(()=>window.ringfighterGame&&window.app?.engine.coach?.anatomy&&window.DreamCore?.scenes.dream_chapter_end,null,{timeout:150000});
  await p.evaluate(()=>{
   document.querySelectorAll('dialog[open]').forEach(x=>x.close());
   if(!ringfighterGame.store.current())ringfighterGame.store.create('Disposable Chapter Finale QA');
   const r=app.engine.renderer,draw=r.render.bind(r);
   r.render=(s,c)=>{if(!DreamScenes.debug||r.getRenderTarget()||window.ringProof)return draw(s,c);};
   if(!StoryScenes.play('dream_chapter_end',{timeScale:.0001}))throw Error('Cannot open exact chapter-end film');
  });
  await p.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&!!DreamScenes.debug?.set,null,{timeout:150000});
  const state=await p.evaluate(async()=>{
   const d=DreamScenes.debug,group=d.set.group,find=name=>group.getObjectByName(name);
   const mesh=find('signs'),mat=find('street'),hall=find('gym hall');
   const readPos=m=>m?.geometry?.attributes.position;
   const visit=(m,fn)=>{
    const a=readPos(m);if(!a)return;
    m.updateWorldMatrix(true,false);const q=new THREE.Vector3();for(let i=0;i<a.count;i++)fn(q.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld));
   };
   const box=new THREE.Box3();
   let atlasCount=0,wallCount=0,matVertices=0;
   visit(mesh,q=>{if(Math.abs(q.x+4.6)<.76&&Math.abs(q.z+3.3)<.01){box.expandByPoint(q);atlasCount++;}else wallCount++;});
   // Verify that absence of an atlas is not an empty or failed set build.
   visit(mat,q=>{if(Math.abs(q.y-.92)<.005&&Math.abs(Math.abs(q.x+4.6)-3.18)<.02&&Math.abs(Math.abs(q.z+3.3)-3.18)<.02)matVertices++;});
   const a=readPos(hall)?.array;
   const bytes=a?new Uint8Array(a.buffer,a.byteOffset,a.byteLength):null;
   const wallHash=bytes?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join(''):null;
   return {atlasCount,wallCount,bounds:atlasCount?[box.min.toArray(),box.max.toArray()]:null,matVertices,wallVertices:readPos(hall)?.count||0,wallHash,place:d.scene0.set,id:d.id,version:APP_VERSION.number};
  });
  const img=await p.evaluate(()=>{
   const d=DreamScenes.debug,r=app.engine.renderer;
   d.seek(2.25);d.clock=2.25;d.frame(.04);
   window.ringProof=true;r.render(d.scene,d.camera);window.ringProof=false;
   return r.domElement.toDataURL('image/jpeg',.95);
  });
  const bytes=Buffer.from(img.split(',')[1],'base64');
  assert.ok(bytes.length>1000,label+': actual rendered canvas');
  fs.writeFileSync(path.join(out,label+'.jpg'),bytes);
  assert.deepEqual(errors,[]);
  assert.ok(expectedVersion,label+': exact checkout version readable');
  assert.equal(state.version,expectedVersion,label+': served by exact checkout');
  assert.equal(fixtureRoutes,body?1:0,label+': historical fixture intercepted exactly once');
  const report={label,...state,frameSHA:sha(bytes)};
  console.log(JSON.stringify(report));
  return report;
 }finally{await p.close();}
}

(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gotr-finale-base-')),baseRoot=path.join(tmp,'checkout');
 const git=args=>execFileSync('git',['-C',root,...args],{stdio:'pipe'});
 const servers=[];
 let linked=false,b;
 try{
  git(['worktree','add','--detach',baseRoot,base]);linked=true;
  const main=await require(path.join(baseRoot,'qa/free-walk-city/serve.cjs')).serve();servers.push(main);
  const head=await serve();servers.push(head);
  b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const before=await scene(b,main,'before',readVersion(baseRoot));
  const after=await scene(b,head,'after',readVersion(root));
  const historic=await scene(b,main,'historical-obstruction',readVersion(baseRoot),withHistoricalObstruction(fs.readFileSync(path.join(baseRoot,setPath),'utf8')));
  fs.writeFileSync(path.join(out,'state.json'),JSON.stringify([before,after,historic],null,2));
  for(const s of [before,after,historic]){
   assert.equal(s.id,'dream_chapter_end');assert.equal(s.place,'dream_gym');
   assert.ok(s.matVertices>=4,s.label+': genuine ring canvas at the expected location');
   assert.ok(s.wallVertices>0&&s.wallHash,s.label+': genuine gym walls');
   assert.equal(s.wallHash,before.wallHash,s.label+': unchanged gym hall geometry');
   assert.equal(s.wallCount,before.wallCount,s.label+': unrelated atlas geometry unchanged');
  }
  assert.equal(before.atlasCount,0,'the current predecessor already has a clear mat');
  assert.equal(after.atlasCount,0,'candidate keeps the mat clear');
  assert.ok(historic.atlasCount>=4,'the detector catches the verified old obstruction');
  assert.ok(historic.bounds[0][1]<.92&&historic.bounds[1][1]>.92,'old sign crosses the plane of the mat');
 }finally{
  await b?.close();
  for(const s of servers){s.closeAllConnections();s.close();}
  if(linked)git(['worktree','remove','--force',baseRoot]);
  fs.rmSync(tmp,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
