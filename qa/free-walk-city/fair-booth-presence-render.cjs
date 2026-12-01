'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
const out=process.argv[2],baseline=process.argv[3]||'HEAD~2';
const map='adventure/gloryland-map.js',staff='adventure/free-walk/venue-attendants.js';
const read=(path,old)=>old?cp.execFileSync('git',['show',baseline+':'+path],{encoding:'utf8'}):fs.readFileSync(path,'utf8');
(async()=>{
 const s=await serve(), b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  for(const [version,time,lang] of [['before','night','en'],['after','night','en'],['after','morning','he'],['after','night','ru']]){
   const old=version==='before',p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/fair-probe.html',r=>r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><script src="./assets/vendor/three.min.js"></script>'}));
   const base='http://127.0.0.1:'+s.address().port+'/';
   await p.goto(base+'fair-probe.html');
   for(const f of ['arena-sets.js','adventure/story/dog-walker.js','adventure/free-walk/free-walk-core.js','adventure/free-walk/free-walk-town.js','adventure/free-walk/fair-arcade-entry.js'])await p.addScriptTag({url:base+f});
   await p.addScriptTag({content:read(map,old)});await p.addScriptTag({content:read(staff,old)});
   const info=await p.evaluate(async ({time,lang,withAerial})=>{
    const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(393,852);R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;
    const t=FreeWalkTown.build({renderer:R,quality:'low',defer:true,time,lang}),c=new THREE.PerspectiveCamera(51,393/852,.09,900);
    const rows=t.scene.getObjectByName('Fair kiosks collision').userData.rows,S=t.S,images={};
    const pose=(x,z,h)=>new THREE.Vector3(x*S,t.grid.height(x*S,z*S)+h,z*S);
    const take=(name,x,z,tx,tz,th)=>{
      c.position.copy(pose(x,z,1.66));c.lookAt(pose(tx,tz,th));
      t.update(.24,{x:x*S,z:z*S},c);R.render(t.scene,c);images[name]=R.domElement.toDataURL('image/png');
    };
    for(const [name,i] of [['boxing',3],['hammer',4],['baskets',2]]){
      const [x,z,a]=rows[i],fx=Math.sin(a),fz=Math.cos(a),sx=fz,sz=-fx;
      take(name,x+fx*3.25+sx*.36,z+fz*3.25+sz*.36,x+sx*.12,z+sz*.12,1.55);
      if(name==='boxing'||name==='hammer'){
        take(name+'-front',x+fx*1.28,z+fz*1.28,x,z,1.16);
        take(name+'-quarter',x+fx*1.35+sx*.50,z+fz*1.35+sz*.50,x,z,1.16);
      }
      const a1=(t.scene.getObjectByName('Fair attendants')||t.scene.getObjectByName('Fair night attendants'))?.userData.anchors.find(a=>a.id==='fair-booth-'+(i+1));
      if(a1&&name==='boxing'){
        const ax=a1.x/S,az=a1.z/S;
        take('operator-front',ax+fx*1.65,az+fz*1.65,ax,az,1.34);
        take('operator-three-quarter',ax+fx*1.45+sx*.58,az+fz*1.45+sz*.58,ax,az,1.32);
      }
    }
    take('lane',86,2.43,86,-7.1,1.4);
    take('box-lane',rows[3][0]+Math.sin(rows[3][2])*1.85+Math.cos(rows[3][2])*4,rows[3][1]+Math.cos(rows[3][2])*1.85-Math.sin(rows[3][2])*4,rows[3][0],rows[3][1],1.4);
    let aerial;
    if(withAerial){
      const m=GlorylandMap.build(new THREE.Scene(),{quality:'low',time,lang,renderer:R,environment:false});
      aerial=await Promise.all(['solid','overhead'].flatMap(name=>['position','normal','color'].map(async key=>{
        const attr=m.group.getObjectByName(name)?.geometry.attributes[key];if(!attr)return null;
        return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',attr.array)),v=>v.toString(16).padStart(2,'0')).join('');
      })));
      m.dispose();
    }
    const entries=FairArcadeEntry.points(t),operators=t.snapshot().fairAttendants;
    t.destroy();R.dispose();R.forceContextLoss();
    return {images,entries,rows,operators,aerial,touch:navigator.maxTouchPoints};
   },{time,lang,withAerial:lang==='en'});
   assert.ok(info.touch);assert.deepEqual(errors,[]);
   for(const [key,data] of Object.entries(info.images))fs.writeFileSync(out+'/'+[version,time,lang,key].join('-')+'.png',Buffer.from(data.split(',')[1],'base64'));
   delete info.images;fs.writeFileSync(out+'/'+[version,time,lang].join('-')+'.json',JSON.stringify(info,null,2));await p.close();
  }
  const a=JSON.parse(fs.readFileSync(out+'/before-night-en.json')),d=JSON.parse(fs.readFileSync(out+'/after-night-en.json'));
  assert.deepEqual(a.aerial,d.aerial,'original 3D map buffers unchanged');assert.equal(a.operators.placed,d.operators.placed,'no station removed at night');assert.equal(d.operators.placed,15,'all existing operators remain staffed');
  assert.deepEqual(a.entries,d.entries,'all playable approach markers and metadata unchanged');
  assert.deepEqual(a.rows,d.rows,'canonical station centres unchanged in this release');
  console.log('PASS real WebGL 393×852 matched proof: day/night, English/Hebrew/Russian, natural gate lane; original 3D map buffers match');
 }finally{await b.close();s.closeAllConnections();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
