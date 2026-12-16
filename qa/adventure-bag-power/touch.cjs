'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js');
(async()=>{
 const out=process.argv[2]||'/tmp/adventure-bag-power',langs=(process.argv[3]||'en,he,ru').split(','),link=process.env.GOTR_BAG_QA_URL,render=process.env.GOTR_BAG_QA_DRAW==='1';
 fs.mkdirSync(out,{recursive:true});
 const server=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']});
 try{
  const reports=[];
  for(const lang of langs){
   const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block',deviceScaleFactor:1}),errs=[];
   p.on('pageerror',e=>{errs.push(e.message);console.error(lang,e.stack);});
   const storeData=new Map(),store=new CareerStore({getItem:k=>storeData.get(k)??null,setItem:(k,v)=>storeData.set(k,String(v)),removeItem:k=>storeData.delete(k)});
   await store.withWrite(()=>store.create('Disposable bag touch QA'));
   const actions=[
    ...['dream_arrival','dream_gym_talk','first_brick'].map(step=>({adventure:'story',step,...(step==='first_brick'?{outcome:'lost'}:{})})),
    {adventure:'gym-delivery',pairs:12,play:1},
    {adventure:'mission',missionId:'night_shadow',measured:{combos:26}}
   ];
   for(const a of actions)assert.equal((await store.actionAsync({type:'adventure',...a})).ok,true,JSON.stringify(a));
   await p.addInitScript(({key,value,lang})=>{if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language',lang);Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});},{key:store.key,value:storeData.get(store.key),lang});
   await p.route('**/assets/vendor/three.min.js*',async q=>{
    const res=await q.fetch(),src=await res.text();
    const shim=render?`;{
      const R=THREE.WebGLRenderer;THREE.WebGLRenderer=function(...a){const r=new R(...a),draw=r.render.bind(r);r.render=(s,c)=>{if(window.__bagCapture)return draw(s,c);};r.compile=()=>{};r.initTexture=()=>{};return r;};
    }`:`;window.THREE.WebGLRenderer=class {
     constructor(o={}){this.domElement=o.canvas||document.createElement('canvas');this.shadowMap={};this.capabilities={getMaxAnisotropy:()=>1};this.info={render:{calls:0,triangles:0,frame:0},programs:[]};this.width=this.height=this.ratio=1;this.viewport=new THREE.Vector4(0,0,1,1);}
     setPixelRatio(r){this.ratio=r||1;}getPixelRatio(){return this.ratio;}
     setSize(w,h,style=true){this.width=w;this.height=h;this.domElement.width=w*this.ratio;this.domElement.height=h*this.ratio;if(style){this.domElement.style.width=w+'px';this.domElement.style.height=h+'px';}}
     getSize(v){return v.set(this.width,this.height);}getDrawingBufferSize(v){return v.set(this.domElement.width,this.domElement.height);}
     render(){this.info.render.frame++;}compile(){}initTexture(){}dispose(){}forceContextLoss(){}
     getRenderTarget(){return this.target||null;}setRenderTarget(v){this.target=v;}
     getClearColor(o){return o.copy(this.clearColor||new THREE.Color(0));}getClearAlpha(){return this.alpha??1;}
     setClearColor(c,a=1){this.clearColor=new THREE.Color(c);this.alpha=a;}clear(){}
     getViewport(v){return v.copy(this.viewport);}setViewport(x,y,w,h){typeof x==='object'?this.viewport.copy(x):this.viewport.set(x,y,w,h);}
     setScissor(){}setScissorTest(){}getContext(){return {getExtension:()=>null};}
    };`;
    await q.fulfill({response:res,body:src+shim});
   });
   await p.goto((link||'http://127.0.0.1:'+server.address().port)+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:70000});
   const until=(fn,arg,timeout=80000)=>p.waitForFunction(fn,arg,{timeout,polling:80});
   await until(()=>window.app?.engine?.renderer&&window.FreeWalkTown&&window.ringfighterGame?.store?.current());
   if(render)await p.evaluate(()=>{const build=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async fn=>{fn?.(1);return true;};return t;};});
   p.setDefaultTimeout(45000);
   await p.locator('.first-menu [data-entry=adventure]').tap();
   await p.locator('.first-menu [data-adventure-action=continue]').tap();
   await until(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
   console.log(lang,'Adventure > Continue > real city',await p.evaluate(()=>FreeWalk.snapshot().ticket));
   const outside=await p.evaluate(()=>{
    const t=FreeWalk.qa.town,b=t.targets.bruno;
    for(let i=0;i<16;i++){const a=i*Math.PI/8;if(FreeWalk.qa.teleport(b.x+7*Math.cos(a),b.z+7*Math.sin(a)))return true;}
    return false;
   });assert.ok(outside);
   await until(()=>!FreeWalk.snapshot()?.arrived);
   await p.waitForTimeout(450);
   assert.ok(await p.evaluate(()=>{const b=FreeWalk.qa.town.targets.bruno;return FreeWalk.qa.teleport(b.x,b.z);}));
   await p.locator('#sfBeat .sf-beat-main').tap();
   await until(()=>AdventureOldTown.run?.id==='night_bag'&&AdventureOldTown.run.caller&&app.engine.targetMode==='heavy');
   await p.evaluate(()=>{
    const e=app.engine,original=e.onImpact;window.__bagImpact=[];
    e.onImpact=function(h){
     const r=AdventureOldTown.run?.caller, before=r?.value??0, view=r?.view();
     original.call(this,h);
     const power=PowerMeter.power(h,'heavy');
     if(power!=null) __bagImpact.push({move:h.move, actor:h.actor,power,before,after:r?.value??0,waiting:view?.waiting,ord:view?.calls,seq:view?.seq});
    };
   });
   let screenshot=false, multiScored=false;const beforeMode=process.env.GOTR_BAG_QA_BASE==='1', multi=process.env.GOTR_BAG_QA_MULTI==='1';
   const states=new Set(), labels=new Set(),controls=[];
   for(let i=0;i<(multi?175:45);i++){
    const s=await p.evaluate(()=>{
     const v=AdventureOldTown.run.caller.view(),chips=[...document.querySelectorAll('#advCalls .adv-calls-row .adv-call')];
     return {v,chips:chips.map(c=>({name:c.textContent,tag:c.tagName,css:c.className})),fake:!!document.querySelector('.adv-call-power'),note:document.querySelector('.adv-bag-call-note')?.textContent,noteState:document.querySelector('.adv-bag-call-note')?.dataset.state,natural:__bagImpact.some(h=>h.after>h.before&&h.seq?.length>1&&CallCore.moveOf(h.move)===h.seq.at(-1)),prior:__bagImpact.some(h=>h.ord===v.calls),phase:app.engine.isPlaying,gauge:document.querySelector('#powerGauge')?.textContent};
    });
    multiScored=multiScored||s.natural;
    if(!beforeMode&&s.note){
     states.add(s.noteState);labels.add(s.note);
     if(!['waiting','missed'].includes(s.noteState))assert.match(s.note,(s.v.seq||s.v.flash?.seq)?.at(-1)==='uppercut'?/45/:/48/);
    }
    if(s.v.seq){
     assert.equal(s.chips.length,s.v.seq.length+(beforeMode?1:0));
     assert.equal(s.fake,beforeMode);
     assert.ok(s.chips.every(c=>c.tag==='SPAN'));
     if(!beforeMode)assert.ok(s.note);
     if(!screenshot&&!s.v.waiting&&(s.v.seq.length>1||!multi&&i>8)){
      screenshot=true;
      if(render)await p.evaluate(()=>{const e=app.engine;window.__bagCapture=true;e.renderer.render(e.scene,e.camera);window.__bagCapture=false;});
      await p.screenshot({path:path.join(out,`${lang}-called-bag.png`)});
     }
     if(!s.v.waiting&&s.v.at<s.v.seq.length&&(multi?!multiScored:s.v.value<2)&&(!multi||s.v.at===0||s.prior)){
      const k=s.v.seq[s.v.at];controls.push(k);
      await p.locator(`#fighterPad [data-pad="${k}"]`).tap({timeout:4000});
     }
    }
    if((multi?multiScored:s.v.value>=2)&&screenshot)break;
    await p.waitForTimeout(130);
   }
   const results=await p.evaluate(()=>({contacts:__bagImpact,pad:fighterPad.log.filter(c=>c.ok),v:AdventureOldTown.run.caller.view(),schema:GameDomain.wallet(ringfighterGame.store.game()).coins,
    hasPowerButton:[...document.querySelectorAll('#fighterPad button')].some(b=>/power|עוצמה|мощн/i.test(b.textContent))}));
   console.log(lang,'calls',results.v.value,'actual contact',JSON.stringify(results.contacts));
   assert.ok(results.v.value>=2,'two combos scored through the real phone pad, got '+results.v.value);
   if(multi)assert.ok(multiScored,'a multi-punch call scored on the actual final move’s contact');
   assert.ok(results.contacts.some(h=>h.power>=(h.seq?.at(-1)==='uppercut'?.45:.48)&&h.after>h.before&&h.waiting),'a scoring impulse came from the genuine bag contact callback');
   assert.ok(results.pad.some(a=>a.source==='pad')&&!results.hasPowerButton&&controls.length);
   assert.deepEqual(errs,[]);
   reports.push({lang,labels:[...labels],states:[...states],...results});await p.close();
  }
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({render,reports},null,2));
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
