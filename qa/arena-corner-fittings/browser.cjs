'use strict';
const fs=require('node:fs'),path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
const out=process.env.QA_OUT||'/tmp/ring-corners';const legacy=process.env.QA_BASE&&require(path.join(process.env.QA_BASE,'qa/free-walk-city/serve.cjs')).serve;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 fs.mkdirSync(out,{recursive:true});
 try {
  for(const [label,start] of [['baseline',legacy],['candidate',serve]].filter(([,h])=>h)){
   const server=await start();const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   try{
    await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded'});
    console.log(label,'loaded');
    await p.waitForSelector('dialog.career-welcome[open],dialog.first-menu[open]',{timeout:120000});
    if(await p.locator('dialog.career-welcome[open]').count()){
     await p.locator('dialog.career-welcome[open] input[name=player]').fill('Guest');
     await p.locator('dialog.career-welcome[open] button[type=submit]').tap();
    }
    await p.locator('dialog.first-menu[open] [data-entry=fight]').tap();
    await p.locator('dialog.fight-dialog[open] [data-fight-preset=quick]').tap({timeout:60000});
    console.log(label,'tapped 20-second Fight');
    const state=()=>p.evaluate(()=>{
     const e=app.engine,v=e.arena.fightView, r=v?.ring, M=r?.getObjectByName('Boxing ring padded corner fittings'),m=v?.match;
     return {duration:m?.roundSeconds,phase:m?.phase,draws:e.renderer.info.render.calls,camera:e.camera.position.toArray(),mesh:M&&{faces:M.geometry.index.count/3,vertexColors:M.material.vertexColors},
       rods:r?.children.filter(n=>n.userData.ringPost).length, wrapped:r?.children.filter(n=>n.name==='Wrapped tensioned ring rope').length};
    });
    try {
     await p.waitForFunction(()=>app.engine.arena.fightView?.match&&app.engine.renderer.info.render.calls>0,null,{timeout:65000,polling:150});
    }catch(error){console.log(label,await state(),errors);await p.screenshot({path:out+'/'+label+'-debug.png',timeout:30000}).catch(()=>{});throw error;}
    const s=await state();
    assert.equal(s.duration,20);assert.equal(s.wrapped,16);assert.ok(s.draws>0);
    if(label==='candidate'){assert.equal(s.rods,4);assert.ok(s.mesh?.vertexColors&&s.mesh.faces>1000);}
    else assert.equal(s.rods,8);
    await p.screenshot({path:out+'/'+label+'.png',timeout:60000});
    assert.deepEqual(errors,[]);
    fs.writeFileSync(out+'/'+label+'.json',JSON.stringify({browser:browser.version(),physicalIPhone:false,render:s,errors},null,2));
    console.log(label,s);
   }finally{await p.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
