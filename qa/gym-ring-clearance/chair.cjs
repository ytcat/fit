'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const out=process.argv[2]||'/tmp/gotr-chair-proof',base=process.env.GOTR_RING_BASE;
assert.match(base||'',/^[0-9a-f]{40}$/);
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const server=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const states=[];
  for(const before of [true,false]){
   const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   if(before)for(const f of ['docks-core.js','docks-sets.js']){
    const body=execFileSync('git',['show',base+':adventure/story/'+f],{encoding:'utf8'});
    await p.route('**/adventure/story/'+f+'?*',r=>r.fulfill({contentType:'text/javascript',body}));
   }
   await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'commit',timeout:180000});
   await p.waitForFunction(()=>window.ringfighterGame&&window.app?.engine.coach?.anatomy&&window.DreamCore?.scenes.dream_chapter_end,null,{timeout:150000});
   await p.evaluate(()=>{
    document.querySelectorAll('dialog[open]').forEach(x=>x.close());
    if(!ringfighterGame.store.current())ringfighterGame.store.create('Disposable Chapter Finale QA');
    const r=app.engine.renderer,draw=r.render.bind(r);
    r.render=(s,c)=>{if(!DreamScenes.debug||r.getRenderTarget()||window.chairProof)return draw(s,c);};
    if(!StoryScenes.play('dream_chapter_end',{timeScale:1}))throw Error('Cannot open chapter finale');
   });
   await p.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&DreamScenes.debug?.rigs?.brick?.castHead?.on,null,{timeout:150000});
   const shots=await p.evaluate(()=>{
    const d=DreamScenes.debug,r=app.engine.renderer,frame=d.frame,snaps=[];
    const holder=d.scene.children.find(g=>g.isGroup&&g.children.length===4&&g.children[2].position.distanceTo(new THREE.Vector3(.25,0,.84))<.002);
    if(!holder)throw Error('Authored chair not found');
    const chair=holder.children[2],rig=d.rigs.fighter;
    d.frame=()=>{};d.seek(16.5);
    const gates=[17.75,18.62,19.36,19.7,20.25,21.4],v=(...a)=>new THREE.Vector3(...a);
    for(let i=0;i<320&&gates.length;i++){
     frame(1/60);if(d.t<gates[0])continue;
     const sample=gates.shift(),face=v(0,0,1).applyAxisAngle(v(0,1,0),rig.root.rotation.y),at=chair.position.clone().sub(rig.root.position).setY(0);
     chair.updateWorldMatrix(true,false);
     const gap=['L','R'].map((side,j)=>chair.localToWorld(v(j===0?.131:-.131,.904,-.132)).distanceTo(rig.joints['hand'+side].getWorldPosition(v())));
     window.chairProof=true;r.render(d.scene,d.camera);window.chairProof=false;
     snaps.push({sample,t:d.t,front:face.dot(at.normalize()),yaw:chair.rotation.y,lift:chair.position.y,gap,image:r.domElement.toDataURL('image/jpeg',.9)});
    }
    return snaps;
   });
   assert.equal(shots.length,6);
   const pose=shots.map(({image,...state})=>{fs.writeFileSync(out+'/'+(before?'before':'after')+'-'+state.sample+'.jpg',Buffer.from(image.split(',')[1],'base64'));return state;});
   states.push(pose);assert.deepEqual(errors,[]);await p.close();
  }
  const [before,after]=states;
  if(process.env.GOTR_CHAIR_EXPECT_BROKEN_BASE==='1')assert.ok(before.slice(0,4).some(q=>q.front<.8||q.gap.some(x=>x>.10)),'record the original bad pickup');
  assert.ok(after.slice(0,4).every(q=>q.front>.95),'Lion faces the chair before and during lift');
  assert.ok(after[1].lift<.025&&after[2].lift>.10&&after[3].lift>.23&&after[4].lift>.23);
  assert.ok(Math.abs(after[3].yaw-Math.PI)<.06&&Math.abs(after[4].yaw-Math.PI)>.18,'wait until lifted before turning');
  assert.ok(after.slice(1).every(q=>q.gap.every(x=>x<.065)),'both wrists remain on the chair grip');
  fs.writeFileSync(out+'/state.json',JSON.stringify(states,null,2));
 }finally{await b.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
