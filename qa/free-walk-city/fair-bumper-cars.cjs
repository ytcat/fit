'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
const dir=process.argv[2],mode=process.argv[3]||'day';
const baseCommit=process.argv[4]||'dcef4a72e652ff359869d5351ec4946ce19db997';
const source=execFileSync('git',['show',baseCommit+':adventure/gloryland-map.js'],{encoding:'utf8'});
(async()=>{
  if(dir)fs.mkdirSync(dir,{recursive:true});
  const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const out={};
  try{
    for(const variant of ['before','after']){
      const errors=[],p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
      p.on('pageerror',e=>errors.push(e.message));
      await p.addInitScript(()=>Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true}));
      if(variant==='before')await p.route('**/adventure/gloryland-map.js*',r=>r.fulfill({body:source,contentType:'text/javascript'}));
      await boot(p,`http://127.0.0.1:${server.address().port}`,'en','Fair Vehicle QA');
      await p.evaluate(look=>FreeWalk.open({start:'fair',look}),mode);
      await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:180000});
      const { image,...proof }=await p.evaluate(async({mode})=>{
        const t=FreeWalk.qa.town, T=THREE, g=t.grid, S=t.S;
        const head=t.scene.getObjectByName('Midnight Fair detailed bumper cars'), floor=t.scene.getObjectByName('Midnight Fair bumper car unchanged collision');
        const sha=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',v)),v=>v.toString(16).padStart(2,'0')).join('');
        const over=GlorylandMap.build(new T.Scene(),{quality:'low',time:mode,environment:false});
        const overhead=await sha(over.group.getObjectByName('solid').geometry.attributes.position.array);
        const overheadHasCarDetail=!!over.group.getObjectByName('Midnight Fair detailed bumper cars');
        over.dispose();
        const hashes=[await sha(g.walk),await sha(g.heights)];
        const layout=t.map.layout;
        const route=JSON.stringify(layout.fairAttractions);
        const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
        R.setSize(393,852); R.outputEncoding=T.sRGBEncoding;
        R.toneMapping=app.engine.renderer.toneMapping;
        R.toneMappingExposure=app.engine.renderer.toneMappingExposure;
        const base=layout.blockY*S,c=new T.PerspectiveCamera(49,393/852,.08,900);
        c.position.set(79.55*S,base+2.24,1.72*S);c.lookAt(78.55*S,base+.64,-1.4*S);
        let image;try{R.render(t.scene,c);image=R.domElement.toDataURL('image/png');}finally{R.dispose();R.forceContextLoss();}
        return {image,hashes,overhead,overheadHasCarDetail,route,cells:g.walk.length,viewport:[innerWidth,innerHeight],touch:navigator.maxTouchPoints,
          detailedVerts:head?.geometry.attributes.position.count||0,detailIsSolid:head?.userData.fwSolid??null,
          floorVerts:floor?.geometry.attributes.position.count||0,floorIsSolid:floor?.userData.fwSolid??null,hiddenFloor:floor?.material.colorWrite===false};
      },{mode});
      assert.deepEqual(errors,[]);out[variant]=proof;console.log(variant,JSON.stringify(proof));
      if(dir)fs.writeFileSync(path.join(dir,`${mode}-${variant}.png`),Buffer.from(image.split(',')[1],'base64'));
      await p.close();
    }
    const {before,after}=out;
    assert.deepEqual(after.hashes,before.hashes,'identical full collision/height rasters');
    assert.equal(after.route,before.route,'same route metadata');
    assert.equal(after.overhead,before.overhead,'original 3D map solid positions stay byte-identical');
    assert.ok(!after.overheadHasCarDetail&&!before.overheadHasCarDetail);
    assert.strictEqual(after.floorVerts,7*36);assert.ok(after.floorIsSolid&&after.hiddenFloor);
    assert.ok(after.detailedVerts>1000&&after.detailedVerts<=10500&&after.detailIsSolid===false&&!before.detailedVerts);
    assert.deepEqual(after.viewport,[393,852]);assert.ok(after.touch);
    if(dir){assert.notDeepEqual(fs.readFileSync(path.join(dir,`${mode}-before.png`)),fs.readFileSync(path.join(dir,`${mode}-after.png`)));
      fs.writeFileSync(path.join(dir,`${mode}-proof.json`),JSON.stringify(out,null,2));}
    console.log(`PASS ${mode} phone-size walk-only bumper cars; exact collision, approach routes and overhead map unchanged`);
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
