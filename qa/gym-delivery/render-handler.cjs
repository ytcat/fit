// Offline only. Bake the actual street-clothed story player checking his incoming shipment.
// This keeps the full skinned fighter and its renderer out of the phone's memory minigame.
const { chromium }=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {serve,root}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve(),browser=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try {
  const page=await browser.newPage(),base='http://localhost:'+server.address().port;
  await page.route('**/delivery-studio',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Delivery asset studio</title>'}));
  await page.goto(base+'/delivery-studio');
  for(const src of ['assets/vendor/three.min.js','boxing-routines.js','avatar-anatomy.js','avatar-detail.js','avatar-shoulder.js','boxing-footwear.js','padding-deformation.js','boxing-pose.js','boxing-coach-v2.js','adventure/story/paws.js','adventure/story/story-cast.js','adventure/story/street-wear.js','adventure/story/dream-pose.js'])await page.addScriptTag({url:base+'/'+src});
  const img=await page.evaluate(async()=>{
   const [data,corr,equip]=await Promise.all(['coach-surface-v2','shoulder-correctives-v2','equipment-surfaces-r76'].map(n=>fetch('./assets/models/'+n+'.json').then(r=>r.json())));
   data.shoulderCorrectives=corr;window.EQUIPMENT_SURFACES=equip;
   const rig=new LionCoach(data,{species:'lion'});rig.root.scale.set(-1,1,1);StoryCast.outfit(rig,'street');
   const T=THREE,s=new T.Scene(),r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}),cam=new T.OrthographicCamera(-.9,.9,1.22,-1.22,.01,40);
   const w=144,h=192,frames=24,sheet=document.createElement('canvas');sheet.width=w*frames;sheet.height=h;
   const ctx=sheet.getContext('2d');r.setSize(w,h);r.setClearColor(0,0);r.outputEncoding=T.sRGBEncoding;
   s.add(rig.root,new T.HemisphereLight(0xfff1dc,0xceaca1,.95));const light=new T.DirectionalLight(0xffdfac,1.2);light.position.set(-2,4,3);s.add(light);
   cam.position.set(-2.1,2.7,4.6);cam.lookAt(0,1.01,0);DreamPose.reset(rig);
   for(let i=0;i<frames;i++){const a=i*2*Math.PI/frames,b=(1-Math.cos(a))*.5;
    DreamPose.civil(rig,{t:4*i/frames,dt:0,walk:0,dist:0,lean:.06+.39*b,drop:.04+.28*b,twist:.13*b,shift:.04*Math.sin(a),look:{yaw:.14+.25*b,pitch:-.08-.28*b},arms:{R:'hang',L:'hang'},reach:{R:[.3+.02*b,1.03-.22*b,.10+.40*b]},paws:{R:'relaxed',L:'relaxed'}});
    r.render(s,cam);ctx.drawImage(r.domElement,i*w,0,w,h);
   }
   r.dispose();return sheet.toDataURL('image/webp',.91).split(',')[1];
  });
  fs.writeFileSync(path.join(root,'assets/adventure/delivery/lion-stocktake.webp'),Buffer.from(img,'base64'));
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
