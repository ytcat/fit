// Native Chapter 1 opening photos at phone aspect; only the final frame of each
// short preroll renders, so CPU/WebGL budget isn't spent on frames not reviewed.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve,boot}=require('../free-walk-city/serve.cjs');
const dir=path.resolve(process.argv[2]||'/tmp/gotr-opening-bus-phone'),kind=process.argv[3]||'authored',lang=process.argv[4]||'en';
const moments=[['driver-quarter',4.92],['onboard-and-ad',5.40],['door-open',7.78],['center-clearance',8.09],['feet-on-curb',8.81],['standing-on-street',9.33]];
(async()=>{
 fs.mkdirSync(dir,{recursive:true});
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,
  args:['--no-sandbox','--enable-unsafe-swiftshader','--js-flags=--max-old-space-size=1500']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,reducedMotion:'reduce',deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  if(kind==='fallback')await p.route('**/gloryland-bus.glb?*',r=>r.abort());
  await boot(p,'http://127.0.0.1:'+server.address().port,lang,'Chapter 1 opening proof');
  await p.evaluate(()=>DreamScenes.quality('low'));
  await p.evaluate(()=>StoryScenes.play('dream_opening',{noMap:true,onDone:()=>{}}));
  await p.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&DreamScenes.debug?.frame,null,{timeout:230000});
  await p.evaluate(()=>{const r=DreamScenes.debug;r.__step=r.frame;r.frame=()=>{};});
  const records=[];
  for(const [name,time] of moments){
    const info=await p.evaluate(time=>{
      const r=DreamScenes.debug,R=app.engine.renderer,original=R.render,TH=THREE,cam=r.camera;
      const start=Math.max(0,time-.57);
      try{
        DreamScenes.seek(start);R.render=()=>{};
        for(let i=0;i<16;i++)r.__step(1/30);
      }finally{R.render=original;}
      r.__step(time-r.t);
      const bg=r.scene.getObjectByName('Opening cinematic cabin animals');
      const source=r.set.objects.city?.bus?'authored':'fallback';
      const host=r.set.objects.city?.bus?.model||r.set.objects.bus;
      const panels=host.children.filter(o=>o.name.startsWith('Route 12 mounted'));
      const eyes=bg.children.map(q=>{
        const point=q.children.find(m=>m.name==='animal head').getWorldPosition(new TH.Vector3());
        const ndc=point.clone().project(cam);
        return {species:q.userData.species,onFrame:Math.abs(ndc.x)<.98&&Math.abs(ndc.y)<.98&&ndc.z<1};
      });
      const c=r.rigs.fighter;
      return {url:R.domElement.toDataURL('image/webp',.92),t:r.t,source,eyes,panels:panels.map(p=>p.userData.copy),
        quality:DreamScenes.stats().quality,fighter:c.root.visible,scale:c.root.scale.toArray(),calls:DreamScenes.stats().calls,triangles:DreamScenes.stats().triangles};
    },time);
    const target=path.join(dir,kind+'-'+lang+'-'+name+'.webp');
    fs.writeFileSync(target,Buffer.from(info.url.split(',')[1],'base64'));delete info.url;
    records.push({name,...info});
    console.log(kind,lang,name,JSON.stringify(info));
    assert.equal(info.source,kind);assert.equal(info.panels.length,2);assert.equal(info.eyes.length,5);
    assert.deepEqual(info.scale,[-1,1,1]);
  }
  assert.ok(records.filter(r=>r.t>7.3).every(r=>r.fighter));
  assert.ok(records.slice(0,2).some(r=>r.eyes.find(e=>e.species==='dog')?.onFrame));
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(dir,kind+'-'+lang+'-phone-review.json'),JSON.stringify(records,null,2)+'\n');
  console.log('PASS opening cinematic entered on a 393×852 touch viewport');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
