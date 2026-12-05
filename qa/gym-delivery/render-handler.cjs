// Offline only. Bake the actual street-clothed story player relaxed beside his incoming shipment.
// This keeps the full skinned fighter and its renderer out of the phone's memory minigame.
const { chromium }=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {serve,root}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try {
  const page=await browser.newPage(),base='http://localhost:'+server.address().port;
  await page.route('**/delivery-studio',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Delivery asset studio</title>'}));
  await page.goto(base+'/delivery-studio');
  for(const src of ['assets/vendor/three.min.js','boxing-routines.js','avatar-anatomy.js','avatar-detail.js','avatar-shoulder.js','boxing-footwear.js','padding-deformation.js','boxing-pose.js','boxing-coach-v2.js','adventure/story/paws.js','adventure/story/story-cast.js','adventure/story/street-wear.js','adventure/story/dream-pose.js'])await page.addScriptTag({url:base+'/'+src});
  const img=await page.evaluate(async()=>{
   const [data,corr,equip]=await Promise.all(['coach-surface-v2','shoulder-correctives-v2','equipment-surfaces-r76'].map(n=>fetch('./assets/models/'+n+'.json').then(r=>r.json())));
   data.shoulderCorrectives=corr;window.EQUIPMENT_SURFACES=equip;
   const rig=new LionCoach(data,{species:'lion'});rig.root.scale.set(-1,1,1);StoryCast.outfit(rig,'street');
   const T=THREE,s=new T.Scene(),r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}),cam=new T.OrthographicCamera(-.867,.867,1.156,-1.156,.01,40);
   const w=192,h=256,frames=24,sheet=document.createElement('canvas');sheet.width=w*frames;sheet.height=h;
   const ctx=sheet.getContext('2d');r.setSize(w,h);r.setClearColor(0,0);r.outputEncoding=T.sRGBEncoding;
   s.add(rig.root,new T.HemisphereLight(0xfff1dc,0xceaca1,.95));const light=new T.DirectionalLight(0xffdfac,1.2);light.position.set(-2,4,3);s.add(light);
   cam.position.set(5.55,5.32,3.45);cam.lookAt(0,1.03,0);DreamPose.reset(rig);
   const feet={L:[-.118,0,.026,-.10],R:[.118,0,-.019,.11]};
   let firstFeet,minHips=Infinity,maxHips=-Infinity,maxSlip=0;
   for(let i=0;i<frames;i++){const a=i*2*Math.PI/frames,b=(1-Math.cos(a))*.5;
    DreamPose.civil(rig,{t:3.3*i/frames,dt:0,walk:0,dist:0,feet,
      lean:.012+.012*b,drop:0,hipYaw:-.026*b,twist:.07*b,shift:.021*b-.010,
      look:{yaw:-.055-.11*b,pitch:-.035-.075*b},arms:{R:'hang',L:'hang'},
      reach:{R:[.315+.018*b,.970+.020*b,.066+.024*b],L:[-.315,.971,.059]},paws:{R:'relaxed',L:'relaxed'}});
    const joints=DreamPose.feet(rig),hips=rig.joints.hips.position.y;firstFeet??=joints;
    maxSlip=Math.max(maxSlip,...joints.map((f,j)=>Math.hypot(...f.map((v,k)=>v-firstFeet[j][k]))));
    minHips=Math.min(minHips,hips);maxHips=Math.max(maxHips,hips);
    r.render(s,cam);ctx.drawImage(r.domElement,i*w,0,w,h);
   }
   if(minHips<.90||maxHips-minHips>.025||maxSlip>.012)throw Error(JSON.stringify({minHips,maxHips,maxSlip}));
   // All 24 exposed poses must be fully inside the sprite frame, with room on every edge.
   const dataPx=ctx.getImageData(0,0,sheet.width,h).data,bounds=[];
   for(let f=0;f<frames;f++){let xmin=w,ymin=h,xmax=-1,ymax=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(dataPx[(y*sheet.width+f*w+x)*4+3]>32){
      xmin=Math.min(x,xmin);xmax=Math.max(x,xmax);ymin=Math.min(y,ymin);ymax=Math.max(y,ymax);
    }
    if(xmin<3||xmax>w-4||ymin<3||ymax>h-4||ymax-ymin<.80*h)throw Error('BAD FRAME '+JSON.stringify({f,xmin,ymin,xmax,ymax}));
    bounds.push({xmin,ymin,xmax,ymax});
   }
   r.dispose();return {encoded:sheet.toDataURL('image/webp',.91).split(',')[1],stats:{minHips,maxHips,maxSlip,first:bounds[0],peak:bounds[12]}};
  });
  fs.writeFileSync(path.join(root,'assets/adventure/delivery/lion-stocktake-inward.webp'),Buffer.from(img.encoded,'base64'));
  console.log(JSON.stringify(img.stats));
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
