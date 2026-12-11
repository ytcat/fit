'use strict';
// Matched real Town camera, after Home → Adventure → Continue via phone taps.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
const BASE='50c7791088585fec46c41e5e15defb55647d3e23';
const out=path.resolve(process.argv[2]||'/tmp/tactile-crossing-native');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 let previous;
 try{
  for(const mode of (process.env.GOTR_TACTILE_CASES||'before,after').split(',')){
   const ctx=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
   const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
   seed.create('Crossing QA',false,'lion');const id=seed.current().id;
   seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
   data.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
   data.set('gotr.adv.intro.'+id,'1');
   data.set(C.saveKey(id),C.serialize({x:106.5,z:5.7,ry:Math.PI/2}));
   data.set('shadowbox-language','en');
   await ctx.addInitScript(kv=>{for(const [k,v] of kv)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
   const p=await ctx.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   if(mode==='before'){
    const body=execFileSync('git',['show',BASE+':adventure/gloryland-map.js'],{encoding:'utf8'});
    await p.route('**/adventure/gloryland-map.js*',r=>r.fulfill({body,contentType:'text/javascript; charset=utf-8'}));
   }
   await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:85000});
   await p.locator('.first-menu [data-entry=adventure]').tap({timeout:40000});
   await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:40000});
   await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:100000});
   const audit=await p.evaluate(()=>{
    const town=FreeWalk.qa.town,{map,grid,S,scene}=town,layout=map.layout;
    const crosses=layout.sidewalkCrossings.filter(x=>x.marked);
    const audit=crosses.map(({center,ends})=>({center,walk:ends.map(e=>e.walk),
     transect:[.10,.25,.5,.75,.9].map(f=>{
     const x=(ends[0].walk[0]*(1-f)+ends[1].walk[0]*f)*S,z=(ends[0].walk[1]*(1-f)+ends[1].walk[1]*f)*S;
     return [grid.allowed(x,z),grid.height(x,z)];})}));
    // Compare the same checked crossing from the same curb in the actual active scene.
    const nearest=crosses.filter(x=>x.parkLink).sort((a,b)=>Math.hypot(a.center[0]-35.5,a.center[1]-1.9)-Math.hypot(b.center[0]-35.5,b.center[1]-1.9))[0];
    const [a,b]=nearest.ends.map(e=>e.walk.map(v=>v*S));
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/d,uz=(b[1]-a[1])/d;
    const renderer=app.engine.renderer;
    const host=renderer.domElement.parentElement;
    const cam=new THREE.PerspectiveCamera(51,393/852,.1,220),x=a[0]-.75*ux-.65*uz,z=a[1]-.75*uz+.65*ux;
    const h=grid.height(...a);
    cam.position.set(x,h+1.62,z);cam.lookAt(a[0]+2.9*ux,h+.15,a[1]+2.9*uz);
    const render=renderer.render;
    renderer.render=function(target,activeCamera){
     if(target===scene)return render.call(this,target,cam);
     return render.call(this,target,activeCamera);
    };
    renderer.render(scene,cam);
    const local=map.group.children.filter(m=>m.name==='Verified sidewalk crossing paint');
    return {audit,park:nearest.parkLink,center:nearest.center,host:host.className,
      marked:crosses.length,unmarked:layout.sidewalkCrossings.length-crosses.length,scale:S,
      marksTriangles:local.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0),
      tiles:local.length,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,
      active:document.querySelector('dialog.free-walk[open]')!==null};
   });
   assert.ok(audit.active&&audit.marked>60&&audit.draws>5&&audit.triangles>1000);
   assert.ok(audit.host.includes('story-live'),String(audit.host));
   assert.ok(audit.audit.every(c=>c.transect.every(([a,h])=>a&&Number.isFinite(h))));
   await p.screenshot({path:path.join(out,mode+'.png'),animations:'disabled'});
   assert.deepEqual(errors,[]);
   if(mode==='before')previous=audit;
   if(mode==='after'&&previous){
    assert.deepEqual(audit.audit,previous.audit,'real city keeps exactly the original walk grid and all marked crossing locations');
    const changed=audit.marksTriangles-previous.marksTriangles;
    assert.equal(changed,2*50*audit.marked,'two complete inset assemblies, on marked crossings only');
   }
   fs.writeFileSync(path.join(out,mode+'.json'),JSON.stringify(audit,null,2));
   console.log(mode,JSON.stringify(Object.fromEntries(Object.entries(audit).filter(([k])=>k!=='audit'))));
   await ctx.close();
  }
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
