'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
const path='adventure/gloryland-map.js',out=process.argv[2],prior=process.argv[3]||'89169b6e1b7234afdf2e4dc079e450f8f60fcd53';
const old=cp.execFileSync('git',['show',prior+':'+path],{encoding:'utf8'}),source=fs.readFileSync(path,'utf8');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const proof={};
 try{
  const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/fast.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><script src="./assets/vendor/three.min.js"></script>'}));
  await p.goto('http://127.0.0.1:'+s.address().port+'/fast.html');
  for(const [rev,seed] of [['before',old],['after',source]]){
   await p.addScriptTag({content:seed});
   proof[rev]={};
   for(const time of ['day','night']){
    const {cue,approach,...info}=await p.evaluate(async time=>{
     const sc=new THREE.Scene(), R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),S=3;
     R.setSize(393,852);R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;
     const aerial=GlorylandMap.build(new THREE.Scene(),{quality:'low',time,renderer:R,environment:false});
     const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)),v=>v.toString(16).padStart(2,'0')).join('');
     const geo=aerial.group.getObjectByName('solid').geometry;
     const aerialGeometry=await Promise.all(['position','normal','color'].map(k=>sha(geo.attributes[k].array)));
     const overhead=aerial.group.getObjectByName('overhead')?.geometry;
     if(overhead)aerialGeometry.push(await sha(overhead.attributes.position.array));
     const aerialIds=aerial.layout.fairAttendants.map(x=>x.id);
     if(aerial.group.getObjectByName('Fair maze ticket ground ring'))throw Error('Ticket markers belong only to street walks');
     aerial.dispose();
     const map=GlorylandMap.build(sc,{quality:'low',walk:true,scale:S,time,renderer:R});
     const floor=map.layout.landY, p=(x,z,h)=>new THREE.Vector3(x*S,floor*S+h,z*S);
     const ring=map.group.getObjectByName('Fair maze ticket ground ring');
     const c=new THREE.PerspectiveCamera(55,393/852,.08,900);
     let cue,approach;
     if(ring)ring.visible=true; // controller separately tested with real UI
     c.position.copy(p(87.8,-3.17,2.35));c.lookAt(p(89.55,-3.59,.43));
     map.update(2,c,R);R.render(sc,c);cue=R.domElement.toDataURL('image/png');
     const raw=R.getContext(),pixels=new Uint8Array(393*852*4);
     raw.readPixels(0,0,393,852,raw.RGBA,raw.UNSIGNED_BYTE,pixels);
     let amberPixels=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]>239&&pixels[i+1]>=171&&pixels[i+1]<=214&&pixels[i+2]<=105)amberPixels++;
     c.position.copy(p(94.85,-8.5,2.6));c.lookAt(p(98.8,-6.71,.48));
     map.update(0,c,R);R.render(sc,c);approach=R.domElement.toDataURL('image/png');
     const ids=map.layout.fairAttendants.map(x=>x.id),routes=map.layout.fairAttractions;
     map.dispose();R.dispose();R.forceContextLoss();
     return {cue,approach,ring:!!ring,amberPixels,ids,routes,aerialGeometry,aerialIds,touch:navigator.maxTouchPoints};
    },time);
    proof[rev][time]=info;
    for(const [id,image] of Object.entries({cue,approach}))fs.writeFileSync(out+'/'+rev+'-'+time+'-'+id+'.png',Buffer.from(image.split(',')[1],'base64'));
   }
  }
  const removed=['cider-cart','sweet-cart','prize-counter','photo-cart','ride-tickets'];
  const retiredDuplicateStands=['fair-booth-6','fair-booth-7','fair-booth-8','fair-booth-9'];
  for(const time of ['day','night']){
   const before=proof.before[time],after=proof.after[time];
   assert.ok(!before.ring&&after.ring&&after.touch);
   assert.deepEqual(before.aerialGeometry,after.aerialGeometry);
   assert.deepEqual(before.aerialIds,after.aerialIds);
   assert.ok(after.amberPixels>before.amberPixels+350,'marker visibly amber in '+time);
   assert.deepEqual(before.ids.filter(x=>!removed.includes(x)&&!retiredDuplicateStands.includes(x)),after.ids);
   assert.deepEqual(after.ids.filter(x=>x.startsWith('fair-booth-')),['fair-booth-1','fair-booth-2','fair-booth-3','fair-booth-4','fair-booth-5']);
   for(const id of retiredDuplicateStands)assert.ok(before.ids.includes(id)&&!after.ids.includes(id)&&after.aerialIds.includes(id));
   for(const id of removed)assert.ok(before.ids.includes(id)&&!after.ids.includes(id));
   // The walking approach alone detours around the newly lit teal-tent verge.
   // Keep every other route and all original overhead geometry byte-exact.
   const expectedRoutes=before.routes.filter(x=>!removed.includes(x.id)).map(o=>o.id==='teal-big-top'
     ? {...o,path:[...o.path.slice(0,2),[90.37,-21.10],[90.36,-22.05],...o.path.slice(2)]}:o);
   assert.deepEqual(after.routes,expectedRoutes);
  }
  assert.deepEqual(errors,[]);
  fs.writeFileSync(out+'/ring-render.json',JSON.stringify(proof,null,2));
  console.log('PASS amber ground cue visibly distinct by day/night; remaining approach definitions exact');
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
