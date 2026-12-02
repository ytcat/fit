// Mobile DOM/gameplay diagnostic. Only venue positioning and profile follow-up are seeded.
const {chromium} = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs');
const {serve,boot} = require('./serve.cjs');
(async()=>{
  const out=process.argv[2]; fs.mkdirSync(out,{recursive:true});
  const s=await serve(); let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
    const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const errors=[];p.on('pageerror',err=>errors.push(err.message));
    const uri='http://127.0.0.1:'+s.address().port+(process.env.GOTR_DIALOGUE_LOW==='1'?'?gfx=low&qa=1&':'');
    await boot(p,uri,'en','Noa <7>');
    await p.evaluate(()=>ringfighterGame.store.withWrite(()=>ringfighterGame.store.rename('Noa <7>')));
    console.log('booted',await p.evaluate(()=>ringfighterGame.store.current()?.name));
    if(process.env.DIALOGUE_SAMPLE_RENDER==="1")await p.evaluate(()=>{const e=app.engine;const draw=e.renderer.render.bind(e.renderer);let frames=0;e.renderer.render=(...args)=>{if(frames++%120===0)draw(...args);};const old=FreeWalkTown.build; FreeWalkTown.build=(...args)=>{const t=old(...args);t.ready=async()=>true;return t;};});
    await p.locator('#freeWalkBtn').tap({timeout:45000});
    console.log('walk tapped');
    await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,{},{timeout:150000,polling:300});
    console.log('walk ready');
    const pos=await p.evaluate(()=>{const t=FreeWalk.qa.town,p=t.targets.market_stall,g=t.grid;
      for(let i=0;i<24;i++){const a=i*Math.PI/12,x=p.x+5*Math.cos(a),z=p.z+5*Math.sin(a);
        if(Math.abs(g.height(x,z)-g.height(p.x,p.z))<=.5&&FreeWalk.qa.teleport(x,z))return {x,z};}
      return null;});
    assert.ok(pos,'reachable QA positioning outside market ring');
    const panel=p.locator('dialog.free-walk[data-thought="market_stall"] .fw-exhibit');
    await panel.waitFor({timeout:15000}); const resolve=p.locator('.fw-exhibit-speaker');
    const first=await resolve.textContent(); assert.equal(first,'Noa <7>');
    assert.match(await panel.textContent(),/Everyone here knows each other/);
    assert.equal(await resolve.getAttribute('dir'),'auto');
    const checks=await p.evaluate(async()=>{
      const store=ringfighterGame.store, el=document.querySelector('.fw-exhibit-speaker'), out=[];
      await store.withWrite(()=>store.rename('יוסי / Sasha')); for(const lang of ['he','ru']){
       app.setLanguage(lang);out.push({lang,name:el.textContent,safe:el.children.length===0});}
      const p=store.current(); p.name=''; app.setLanguage('he');out.push({lang:'he',name:el.textContent,safe:el.children.length===0});return out;
    });
    assert.deepEqual(checks,[{lang:'he',name:'יוסי / Sasha',safe:true},{lang:'ru',name:'יוסי / Sasha',safe:true},{lang:'he',name:'האריה',safe:true}]);
    assert.deepEqual(errors,[]);
    await p.screenshot({path:out+'/market-phone.png'}).catch(()=>{});
    fs.writeFileSync(out+'/report.json',JSON.stringify({first,checks,errors,qaPosition:pos,engine:'Chromium touch 393x852'},null,2));
    console.log('PASS', first, checks);
  } finally {await browser?.close();s.close();}
})().catch(e=>{console.error(e);process.exit(1);});
