'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
const filename='adventure/gloryland-map.js',out=process.argv[2],base=process.argv[3]||'89169b6e1b7234afdf2e4dc079e450f8f60fcd53';
const source=fs.readFileSync(filename,'utf8'),old=cp.execFileSync('git',['show',base+':'+filename],{encoding:'utf8'});
const instrument=s=>s.replace('function building(W, o) {',"function building(W, o) {\n if(W.walk&&!W.sinking)root.__roofChecks.push({...o});");
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/roof-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><script src="./assets/vendor/three.min.js"></script>'}));
  await p.goto(`http://127.0.0.1:${server.address().port}/roof-fixture.html`);
  const stats={};
  for(const [variant,s] of [['before',old],['after',source]]){
   await p.addScriptTag({content:instrument(s)});
   for(const [time,quality] of [['day','low'],['night','low'],['day','high']]){
    const {images,...result}=await p.evaluate(async ({time,quality})=>{
     const T=THREE,S=3,R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
     R.setSize(393,852);R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;
     const c=new T.PerspectiveCamera(49,393/852,.08,900),sc=new T.Scene();
     const sha=async buf=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join('');
     const base=GlorylandMap.build(new T.Scene(),{quality,time,environment:false});
     const geom=base.group.getObjectByName('solid').geometry;
     const aerial=await Promise.all(['position','normal','color'].map(k=>sha(geom.attributes[k].array)));
     const aerialCameraIndependent=!base.group.getObjectByName('street building roof soffits');
     base.dispose();
     window.__roofChecks=[];
     const m=GlorylandMap.build(sc,{quality,time,walk:true,scale:S,curb:.05,renderer:R});
     const solid=m.group.getObjectByName('solid');
     const collision=await sha(solid.geometry.attributes.position.array);
     const roofs=window.__roofChecks;
     const capture = (id,x,z,kind)=>{
      const ranked=roofs.filter(o=>kind===o.roof).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
      const coord=(o,ax,h,az)=>{const c=Math.cos(o.ry||0),s=Math.sin(o.ry||0);return new T.Vector3(o.x+ax*c+az*s,h,o.z-ax*s+az*c);};
      const contains=(o,p)=>{const c=Math.cos(o.ry||0),s=Math.sin(o.ry||0),x=p.x-o.x,z=p.z-o.z;
        return Math.abs(x*c-z*s)<o.w/2+.22&&Math.abs(x*s+z*c)<o.d/2+.22;};
      const wallTop=o=>(o.y0??m.layout.blockY)+o.floors*GlorylandMap.kit.FACADE[o.style].floor+(o.shop?GlorylandMap.kit.FACADE.shop.floor:0);
      let shot=null;
      for(const o of ranked.slice(0,30)){
        const along=o.w>=o.d,top=wallTop(o),y0=(o.y0??m.layout.blockY);
        const axes=o.roof==='gable'?[along?'x':'z']:['z','x'];
        for(const axis of axes)for(const sign of [1,-1])for(const gap of [1.7,1.3,.85]){
          const t=axis==='x'?o.w/2:o.d/2, g=sign*(t+gap), f=sign*(t+.12);
          const eye=axis==='x'?coord(o,g,y0+.56,.14):coord(o,.14,y0+.56,g);
          const aim=axis==='x'?coord(o,f,top+.39,0):coord(o,0,top+.39,f);
          const probes=[.0,.16,.33,.50,.66,.83].map(d=>eye.clone().lerp(aim,d));
          if(roofs.some(other=>other!==o&&probes.some(p=>p.y<wallTop(other)&&contains(other,p))))continue;
          const score=Math.hypot(o.x-x,o.z-z)+2*(1.7-gap);
          if(!shot||score<shot.score)shot={o,eye,aim,score,axis,sign,gap};
        }
      }
      if(!shot)throw Error('No open street roof viewpoint: '+id);
      const {o,eye,aim}=shot;
      c.position.copy(eye).multiplyScalar(S);
      c.lookAt(aim.multiplyScalar(S));
      m.update(1.3,c,R);
      R.render(sc,c);
      return [id,{o:{x:o.x,z:o.z,roof:o.roof,w:o.w,d:o.d,axis:shot.axis,sign:shot.sign,gap:shot.gap}, image:R.domElement.toDataURL('image/png'),tris:R.info.render.triangles,calls:R.info.render.calls}];
     };
     const images=Object.fromEntries([capture('oldtown-gable',62,-53,'gable'),capture('market-hip',37,-29,'hip'),capture('suburb-hip',21,-67,'hip')]);
     m.dispose();R.dispose();R.forceContextLoss();
     return {images,aerial,collision,aerialCameraIndependent,viewport:[innerWidth,innerHeight],touch:navigator.maxTouchPoints};
    },{time,quality});
    const key=`${time}-${quality}`;
    stats[variant] ||= {};stats[variant][key]={...result,images:{}};
    for(const [id,{image,...numbers}] of Object.entries(images)){
     fs.writeFileSync(path.join(out,`${variant}-${key}-${id}.png`),Buffer.from(image.split(',')[1],'base64'));
     stats[variant][key].images[id]=numbers;
    }
    console.log(variant,key,JSON.stringify(stats[variant][key]));
   }
  }
  for(const k in stats.before){
   const a=stats.before[k],b=stats.after[k];
   assert.deepEqual(a.aerial,b.aerial);assert.equal(a.collision,b.collision);
   assert.ok(a.aerialCameraIndependent&&b.aerialCameraIndependent&&b.touch);
   assert.deepEqual(b.viewport,[393,852]);
   for(const id in a.images){
    const i=a.images[id],j=b.images[id];
    assert.deepEqual(i.o,j.o);
    assert.ok(j.calls<=i.calls+1,`${id} roof repair does not require per-building draw calls`);
    assert.ok(j.tris-i.tris<=5000,`${id} new roof repair remains small: ${j.tris-i.tris}`);
   }
  }
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'proof.json'),JSON.stringify(stats,null,2));
  console.log('PASS original map buffers/solid geometry unchanged and matched WebGL roof captures');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
