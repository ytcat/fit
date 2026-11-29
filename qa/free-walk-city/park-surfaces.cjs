'use strict';
const {chromium}=require('playwright'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {serve,boot}=require('./serve.cjs');
const folder=process.argv[2], base=process.argv[3]||'eae3bcefed01f2fc9ac5b9bd851f23527bf47137';
const old=execFileSync('git',['show',base+':adventure/gloryland-map.js'],{encoding:'utf8',maxBuffer:4*1024*1024});
(async()=>{
 if(folder)fs.mkdirSync(folder,{recursive:true});const s=await serve(),b=await chromium.launch(),checks={};
 try{
  for(const phase of ['before','after']){
   const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));let served=0;
   if(phase==='before')await p.route('**/adventure/gloryland-map.js*',r=>{served++;return r.fulfill({body:old,contentType:'application/javascript'});});
   await boot(p,'http://127.0.0.1:'+s.address().port,'en','Park Surface QA');
   await p.evaluate(async()=>{await CityAssets.ready(18000,[...FreeWalkSets.MODELS,...FreeWalkSets.PUBLIC_ART]);FreeWalk.open({start:'oldtown',look:'day'});});
   await p.waitForFunction(()=>!!FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:220000});
   checks[phase]=await p.evaluate(()=>{
    const t=FreeWalk.qa.town,g=t.grid,T=THREE,m=t.map.meshes.ground,canvas=m.material.map.image,c=canvas.getContext('2d');
    const px=(x,z)=>[...c.getImageData(Math.floor((x+116)/232*canvas.width),Math.floor((z+90)/160*canvas.height),1,1).data].slice(0,3);
    const at=(b,x,z)=>[b.x+x*Math.cos(b.ang)+z*Math.sin(b.ang),b.z-x*Math.sin(b.ang)+z*Math.cos(b.ang)];
    const allowed=([x,z])=>g.allowed(x*t.S,z*t.S);
    const samples=[];
    for(const P of t.map.layout.blocks.filter(x=>x.kind==='park')){
     const A=at(P,-P.w/2,-P.d/2),B=at(P,P.w/2,P.d/2),dx=B[0]-A[0],dz=B[1]-A[1],l=Math.hypot(dx,dz),rx=-dz/l,rz=dx/l;
     const atPath=(f,v)=>[A[0]+dx*f+v*rx,A[1]+dz*f+v*rz];
     for(const f of [.26,.31,.35,.68,.73]){
      const walk=atPath(f,.15),edge=atPath(f,.56),grass=atPath(f,.89);
      if(![walk,edge,grass].every(allowed))continue;
      samples.push({walk,edge,grass,rgb:[walk,edge,grass].map(([x,z])=>px(x,z))});
     }
    }
    const Q=t.map.layout.blocks.find(b=>b.district==='oldtown'&&b.kind==='square');
    const planter=at(Q,Q.w/2-1.6,Q.d/2-1.6),edge=[];
    for(let i=0;i<16;i++){
     const a=(i+.35)*Math.PI/8;edge.push(px(planter[0]+Math.cos(a)*1.045,planter[1]+Math.sin(a)*1.045));
    }
    const step=(arr)=>{let h=2166136261;for(const v of arr)h=Math.imul((h^v)>>>0,16777619);return h>>>0;};
    const hash=[step(g.walk),step(new Uint32Array(g.heights.buffer)),t.snapshot().grid.walkable];
    window.parkProof={s:samples[0],planter};
    const trim=t.scene.getObjectByName('Park paving edging');
    return {samples,planter,edge,hash,trim:trim?{triangles:trim.geometry.attributes.position.count/3,solid:!!trim.userData.fwSolid}:null,view:[innerWidth,innerHeight],touch:navigator.maxTouchPoints};
   });
   checks[phase].served=served;checks[phase].errors=errors;
   if(folder&&checks[phase].samples.length){
    const frames=await p.evaluate(()=>{
     const T=THREE,t=FreeWalk.qa.town,{s,planter}=parkProof,sc=t.S;
     const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(393,852);r.outputEncoding=T.sRGBEncoding;
     const cam=new T.PerspectiveCamera(47,393/852,.07,320),a={};
     for(const [k,f,dx,dz,h] of [['path',s.edge,2.1,2.2,6.3],['planter',planter,1.55,1.45,4.2]]){
      const x=f[0]*sc,z=f[1]*sc,y=t.grid.top(x,z);cam.position.set(x+dx,y+h,z+dz);cam.lookAt(x,y,z);
      r.render(t.scene,cam);a[k]=r.domElement.toDataURL();
     }
     r.dispose();r.forceContextLoss();return a;
    });
    for(const [id,v] of Object.entries(frames))fs.writeFileSync(path.join(folder,phase+'-'+id+'.png'),Buffer.from(v.split(',')[1],'base64'));
   }
   console.log(phase,JSON.stringify({count:checks[phase].samples.length,hash:checks[phase].hash,served}));
   await p.close();
  }
  if(folder)fs.writeFileSync(path.join(folder,'park.json'),JSON.stringify(checks,null,2));
  assert.ok(checks.before.served>0);
  assert.deepEqual(checks.before.hash,checks.after.hash,'all navigation bits and terrain floats remain identical');
  assert.equal(checks.before.trim,null);
  assert.ok(checks.after.trim&&!checks.after.trim.solid&&checks.after.trim.triangles<1800);
  assert.deepEqual(checks.after.view,[393,852]);assert.ok(checks.after.touch);
  assert.deepEqual(checks.before.errors,[]);assert.deepEqual(checks.after.errors,[]);
  assert.ok(checks.after.samples.length>=8);
  const rgbDistance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const tested=checks.after.samples.filter((p,i)=>rgbDistance(p.rgb[1],checks.before.samples[i].rgb[1])>34
      &&rgbDistance(p.rgb[1],p.rgb[2])>35&&p.rgb[2][1]>p.rgb[2][0]+16).length;
  const ring=checks.after.edge.filter((p,i)=>rgbDistance(p,checks.before.edge[i])>27).length;
  console.log('contrasting edge samples',tested,'stone ring samples',ring);
  assert.ok(tested>=checks.after.samples.length*.72);
  assert.ok(ring>=10);
  console.log('PASS real Free Walk park: readable path/shoulder/grass, retained planter and identical navigation and heights');
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
