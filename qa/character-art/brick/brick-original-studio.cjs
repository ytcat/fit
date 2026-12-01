// Fast real WebGL close-ups of the exact game's rig and its pose fixtures,
// without booting a second copy of the city/Adventure menu.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('../../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve(), b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']});
 const dir=process.env.OUT||'/tmp/gotr-brick-studio';fs.mkdirSync(dir,{recursive:true});
 try{
  const p=await b.newPage({viewport:{width:402,height:690},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const root='http://127.0.0.1:'+server.address().port;
  await p.route(root+'/__brick_studio__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"></body>'}));
  await p.goto(root+'/__brick_studio__');
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/Shader Error|WebGLProgram|GLSL/i.test(m.text()))errors.push(m.text());});
  for(const u of ['assets/vendor/three.min.js','assets/vendor/GLTFLoader.js','boxing-routines.js','avatar-anatomy.js','avatar-detail.js','avatar-shoulder.js',
    'boxing-footwear.js','padding-deformation.js','boxing-pose.js','boxing-coach-v2.js','adventure/story/story-cast.js','adventure/story/cast-market.js',
    'adventure/story/dream-pose.js','qa/avatar-joins/poses.js'])await p.addScriptTag({url:root+'/'+u});
  await p.evaluate(x=>window.__brickShadows=x,process.env.BRICK_SHADOWS==='1');
  await p.evaluate(async()=>{
   const fetchJson=p=>fetch(p).then(r=>r.json());
   const [data,eq,shoulder]=await Promise.all(['coach-surface-v2.json','equipment-surfaces-r76.json','shoulder-correctives-v2.json'].map(x=>fetchJson('/assets/models/'+x)));
   data.shoulderCorrectives=shoulder; window.EQUIPMENT_SURFACES=eq;
   const T=THREE,R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(402,690);R.outputEncoding=T.sRGBEncoding;document.body.append(R.domElement);
   const S=new T.Scene();
   if(window.__brickShadows) {
     R.shadowMap.enabled=true;
     const light1=new T.DirectionalLight(0xf6f2ff,.28), light2=new T.PointLight(0xfff0ef,.20,7);
     light1.castShadow=true;light2.castShadow=true;light1.shadow.mapSize.set(256,256);light2.shadow.mapSize.set(128,128);
     light1.position.set(-2,4,3);light2.position.set(2,3,-2);
     light1.shadow.camera.far=10;light2.shadow.camera.far=7;S.add(light1,light2);
   }
   S.background=new T.Color('#728192');S.add(new T.HemisphereLight(0xeef3ff,0x5f554d,1.15));
   for(const [x,y,z,i,c] of [[-2,4,3,1.55,0xffede1],[.7,4,-3,1.05,0xf2f4ff],[0,1,-3,.25,0xffe9da]]){
    const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);S.add(l);
   }
   const H=StoryCast.market.heads.brick,c=StoryCast.rig('brick',{roster:{data}});if(await H.ready(35000)!=='ready')throw Error('bad head');
   S.add(c.root);c.root.rotation.set(0,0,0);c.root.position.set(0,0,0);c.root.scale.set(-1,1,1);c.root.visible=true;
   const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), camera=new T.PerspectiveCamera(35,402/690,.06,30);
   const all=AJ.posesFor('brick'), h=c.castHead, F=h.group.userData.face;
   window.captureBrick=({pose,angle,alt,old,show,forced})=>{
    H.on(c,!old);for(let k=0;k<3;k++) {
      if(pose==='guard'||pose==='jab'||pose==='slip')
        c.update(({guard:0,jab:.40,slip:.40}[pose])*1.22,pose,'one_two',{stance:1,guardElbowBack:.55,guardWidth:.24,guardHeight:1.72,guardCover:1,keepFaceClear:true,simulationTime:3+k*.033});
      else if(pose==='turn') { all.idle(c); c.joints.head.rotation.y=.28; c.updateMane(1.35); }
      else all[pose](c);
    }
    c.root.updateMatrixWorld(true);
    const apex=c.joints.head.getWorldPosition(V()), a=angle*Math.PI/180;
    camera.position.copy(apex).add(V(Math.sin(a)*2.12,alt,Math.cos(a)*2.12));camera.lookAt(apex.add(V(0,-.085,0)));
    h.group.visible=show!=='body';c.skin.visible=show!=='head';
    if(forced)for(const [name,n] of Object.entries(forced))for(const [ob,i] of F[name])ob.morphTargetInfluences[i]=n;
    R.render(S,camera);
    return {image:R.domElement.toDataURL('image/jpeg',.91).split(',')[1],calls:R.info.render.calls,triangles:R.info.render.triangles};
   };
  });
  if(process.env.BRICK_QUICK_REAR==='1') {
    await shot({pose:'guard',angle:172,alt:.18},'guard-back');
    await shot({pose:'guard',angle:90,alt:.09},'guard-profile-right');
    await shot({pose:'turn',angle:150,alt:-.25},'turn-rear-low');
    assert.deepEqual(errors,[]);return;
  }
  const views=process.env.BRICK_SIDE_ONLY==='1'?[['profile-right',90,.09],['profile-left',-90,.09],['back',172,.18],['rear-low',150,-.25]]:[['front',0,.12],['three-quarter',-38,.17],['profile',76,.35],['back',172,.18],['below',-44,-.38]];
  for(const pose of (process.env.BRICK_SIDE_ONLY==='1'?['idle','guard','turn']:['idle','guard','jab','slip'])) {
   for(const [view,angle,alt] of views){
    if((pose==='jab'||pose==='slip')&&view!=='front'&&view!=='three-quarter')continue;
    await shot({pose,angle,alt},pose+'-'+view);
   }
  }
  if(process.env.BRICK_SIDE_ONLY!=='1') {
  await shot({pose:'idle',angle:0,alt:.12,old:true},'before-front');
  await shot({pose:'idle',angle:76,alt:.35,old:true},'before-profile');
  await shot({pose:'idle',angle:0,alt:.12,show:'body'},'body-only-front');
  await shot({pose:'idle',angle:0,alt:.12,forced:{jaw:0,blink:0,ears:0,gazeLeft:0,gazeRight:0,jowls:0}},'motion-neutral');
  await shot({pose:'idle',angle:0,alt:.12,forced:{jaw:1,blink:1,ears:1,gazeLeft:1,gazeRight:0,jowls:0}},'motion-sample');
  }
  assert.deepEqual(errors,[]);
  async function shot(opts,label){
   const {image,calls,triangles}=await p.evaluate(o=>window.captureBrick(o),opts); assert.ok(image.length>9000);
   fs.writeFileSync(path.join(dir,label+'.jpg'),Buffer.from(image,'base64'));console.log(label,calls,triangles);
  }
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
