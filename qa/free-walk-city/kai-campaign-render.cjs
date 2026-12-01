'use strict';
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:560},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/campaign-qa.html',r=>r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'}));
  const uri='http://127.0.0.1:'+server.address().port;
  await page.goto(uri+'/campaign-qa.html');
  const files=['assets/vendor/three.min.js','arena-sets.js','adventure/kai-campaign.js','adventure/gloryland-map.js',
   'adventure/story/story-sets.js','adventure/story/dream-sets.js','adventure/story/market-sets.js',
   'adventure/free-walk/free-walk-core.js','adventure/free-walk/free-walk-sets.js','adventure/free-walk/free-walk-town.js'];
  for(const f of files)await page.addScriptTag({url:uri+'/'+f});
  const r=await page.evaluate(async()=>{
   const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(393,560);R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;
   const cam=new THREE.PerspectiveCamera(54,393/560,.06,550),images={};
   // Decode the shared bitmap before rendering real canvases on the actual level materials.
   await new Promise((ok,fail)=>{const im=new Image();im.onload=ok;im.onerror=fail;im.src='./assets/adventure/kai-roo-campaign.webp?v=20261201Kai1';});
   const delay=()=>new Promise(ok=>setTimeout(ok,150));
   const look=(scene,m,range,shift=0)=>{
     const eye=new THREE.Vector3(Math.sin(m.ry),0,Math.cos(m.ry)),p=new THREE.Vector3(m.x,m.y,m.z);
     cam.position.copy(p).addScaledVector(eye,range);cam.position.x+=shift;cam.position.y-=range*.12;
     cam.lookAt(p.clone().add(new THREE.Vector3(0,-m.h*.17,0)));
     R.render(scene,cam);
     return R.domElement.toDataURL('image/webp',.87);
   };
   const town=FreeWalkTown.build({renderer:R,time:'day',quality:'low',lang:'he',defer:true});
   const obj=town.scene.getObjectByName('Kai campaign: city print atlas');
   if(!obj)throw Error('Missing city campaign mesh');
   await delay();
   const S=town.S,at=obj.userData.locations,locations=at.map(o=>o.id),ex=at.find(o=>o.id==='crimson-tent');
   for(const o of at){ const m={x:o.x*S,y:o.y*S,z:o.z*S,h:o.h*S,ry:o.ry};images[o.id]=look(town.scene,m,o.id==='neon-billboard'?13:o.id==='crimson-tent'?5.1:9,o.id==='crimson-tent'?-.8:0); }
   const streetPoster=(venue)=>{
     const group=town.scene.getObjectByName('walk set '+venue),m=group?.children.find(x=>x.name.startsWith('Kai campaign: '));
     if(!m)throw Error(venue+': missing street poster');
     const p=m.getWorldPosition(new THREE.Vector3());images[venue+'-street']=look(town.scene,{...p,ry:group.rotation.y,h:m.geometry.parameters.height},3.6);
   };
   streetPoster('gym');streetPoster('otto');
   const {x,z,frontZ}=town.map.layout.fairTentEntrance;
   const entry=[-.55,0,.55].every(d=>{
      const a={x:x*S+d,z:frontZ*S+1.25,dist:0,walking:false};const end=z*S+.95;
      for(let i=0;i<100;i++)town.grid.move(a,0,(end-frontZ*S-1.25)*.3,1/30,town.blocked,'straight');
      return Math.abs(a.z-end)<.18;
   });
   town.dispose();
   for(const [setId,lang,kind] of [['dream_gym','he','training'],['dream_shop','he','gloves']]){
    const scene=new THREE.Scene(),set=StorySets.build(setId,scene,{renderer:R,lang,shadows:false,ottoOutlet:setId==='dream_shop'});
    const m=set.group.getObjectByName('Kai campaign: '+kind);
    if(!m)throw Error(setId+': missing interior poster');
    await delay();
    const p=m.getWorldPosition(new THREE.Vector3());
    images[setId]=look(scene,{...p,ry:m.rotation.y,h:m.geometry.parameters.height},setId==='dream_gym'?4.5:2.5);
    set.dispose();
   }
   R.dispose();return {locations,entry,images,locales:Object.keys(KaiCampaign.copy),title:KaiCampaign.copy.he[0][0],ru:KaiCampaign.copy.ru[3][0]};
  });
  assert.deepEqual(errors,[]);
  assert.deepEqual(r.locations.sort(),['crimson-tent','docks','neon-billboard','sports-hall']);
  assert.equal(r.title,'תערוכת הכתר');assert.equal(r.ru,'СЕРИЯ «КОРОНА»');
  assert.deepEqual(r.locales.sort(),['en','he','ru']);assert.ok(r.entry,'three approaches to gallery stay passable');
  const out=process.argv[2];if(out){fs.mkdirSync(out,{recursive:true});for(const [k,v] of Object.entries(r.images))fs.writeFileSync(out+'/'+k+'.webp',Buffer.from(v.split(',')[1],'base64'));}
  console.log('PASS 8 campaign placements, 3 locales, walk-in approaches still clear');
 }finally{await browser.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
