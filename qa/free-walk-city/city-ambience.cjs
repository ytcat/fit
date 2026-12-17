'use strict';

// Seed just the game position. Enter via real phone touch menu; zone placement
// via the QA hook is labeled as a separate diagnostic, not natural traversal.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {chromium,webkit}=require('playwright'), {serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js');
const dir=path.resolve(process.argv[2]||'/tmp/gotr-ambience-browser'), engine=process.argv[3]||'chromium';
fs.mkdirSync(dir,{recursive:true});
function wav(filename, samples, rate) {
  const out=Buffer.alloc(44+samples.length*2);
  out.write('RIFF');out.writeUInt32LE(out.length-8,4);out.write('WAVEfmt ',8);
  out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);
  out.writeUInt32LE(rate,24);out.writeUInt32LE(rate*2,28);out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(samples.length*2,40);
  samples.forEach((s,i)=>out.writeInt16LE(Math.max(-32768,Math.min(Math.round(s*32767),32767)),44+i*2));
  fs.writeFileSync(filename,out);
}
(async()=>{
  const server=await serve();
  let browser;
  const errors=[],samples={};
  let walked=null;
  const sampled=process.env.GOTR_SOUND_SAMPLE_RENDER==='1', footsteps=process.env.GOTR_FOOTSTEPS==='1';
  try {
    const args=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage'];
    browser=engine==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args});
    const ctx=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const page=await ctx.newPage();
    page.on('pageerror',e=>errors.push(e.message)); page.on('crash',()=>errors.push('Browser renderer crashed'));
    if(sampled) {
      // Slow software-WebGL hosts only; keep real inputs and game logic,
      // 1/32 on-screen draws. This is not an FPS or GPU verification.
      await page.route('**/assets/vendor/three.min.js*',async route=>{
        const res=await route.fetch(), js=await res.text();
        await route.fulfill({response:res,body:js+`;{const Base=THREE.WebGLRenderer;THREE.WebGLRenderer=function(...args){const r=new Base(...args),draw=r.render.bind(r);let n=0;r.render=(...a)=>{if(r.getRenderTarget()||++n%32===1)return draw(...a)};return r};}`});
      });
    }
    const mem=new Map();
    const store=new CareerStore({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)});
    await store.withWrite(()=>store.create('Disposable ambience QA'));
    assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
    await page.addInitScript(data=>{
      Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
      for(const [k,v] of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);
    },[...mem]);
    const url='http://127.0.0.1:'+server.address().port+'/?gfx=low';
    if(footsteps)await page.addInitScript(()=>{
      window.qaFootStarts=[];
      const proto=window.AudioBufferSourceNode?.prototype, start=proto?.start;
      if(start)proto.start=function(...args){
        if(this.buffer?.length===1728)window.qaFootStarts.push(performance.now());
        return start.apply(this,args);
      };
    });
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:80000});
    console.log('App document loaded:',engine);
    const wait=(fn,param=null,to=120000)=>page.waitForFunction(fn,param,{timeout:to,polling:120});
    // Home intentionally defers the training boxer until an actual mode needs it.
    await wait(()=>window.CityAmbience && window.app?.audio && !!document.querySelector('.first-menu[open]'));
    assert.equal(await page.evaluate(()=>!!app.engine.coach),false,'Home must not load the training boxer for a city audio test');
    assert.deepEqual(await page.evaluate(()=>[CityAmbience.mixer.snapshot().bed,!!app.audio.ctx]),[null,false]);
    await page.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});console.log('Adventure tapped');
    await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});console.log('Continue tapped');
    await wait(()=>FreeWalk.qa.town && !FreeWalk.snapshot().busy && !!CityAmbience.mixer.snapshot().bed);
    const baseline=await page.evaluate(()=>({ bed:CityAmbience.mixer.snapshot().bed,ctx:app.audio.ctx.state,unlocked:app.audio.unlocked, district:FreeWalk.snapshot().district, renderer:!!app.engine.renderer }));
    assert.equal(baseline.bed,'street-day'); assert.equal(baseline.ctx,'running'); assert.equal(baseline.unlocked,true); assert.equal(baseline.renderer,true);
    console.log('Native Adventure Continue → street audio:',baseline);
    if(footsteps){
      const wire=await ctx.newCDPSession(page), t0=await page.evaluate(()=>({s:FreeWalk.snapshot().s, steps:qaFootStarts.length}));
      // Choose a clear nearby heading rather than walking into Bruno's story ring.
      const choice=await page.evaluate(()=>{
        const w=FreeWalk.snapshot(), t=FreeWalk.qa.town, target=t.targets.bruno;
        for(const [dx,dy] of [[0,-1],[1,0],[-1,0],[0,1],[.707,-.707],[-.707,-.707]]){
          const yaw=w.yaw, vx=dx*Math.cos(yaw)+dy*Math.sin(yaw), vz=-dx*Math.sin(yaw)+dy*Math.cos(yaw);
          if(Array.from({length:16},(_,i)=>.3*(i+1)).every(d=>{
            const x=w.s.x+vx*d,z=w.s.z+vz*d;
            return t.grid.allowed(x,z)&&Math.hypot(x-target.x,z-target.z)>6;
          })) return [dx,dy];
        }
        return [0,-1];
      });
      const rect=await page.locator('.fw-pad .fw-stick').boundingBox();
      assert.ok(rect);
      const x=Math.round(rect.x+rect.width/2), y=Math.round(rect.y+rect.height/2), id=11;
      await wire.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id,x,y}]});
      try{
        await wire.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id,x:Math.round(x+choice[0]*34),y:Math.round(y+choice[1]*34)}]});
        await wait(n=>qaFootStarts.length>=n,t0.steps+2,22000);
      } finally{await wire.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
      const moved=await page.evaluate(()=>({s:FreeWalk.snapshot().s,when:qaFootStarts.slice()}));
      assert.ok(Math.hypot(moved.s.x-t0.s.x,moved.s.z-t0.s.z)>.6);
      assert.ok(moved.when.length-t0.steps>=2);
      assert.ok(moved.when.slice(1).every((t,i)=>t-moved.when[i]>=80),'gait sound cannot double trigger');
      walked={metres:Math.hypot(moved.s.x-t0.s.x,moved.s.z-t0.s.z),startTimes:moved.when};
      console.log('Native stick walking triggered boot contacts:',moved.when.map(Math.round));
    }

    await page.locator('.fw-exit').tap();
    await wait(()=>FreeWalk.snapshot()?.mapOpen && !CityAmbience.mixer.snapshot().bed,null,35000);
    await page.locator('.fw-city-map .adv-live-back').tap({timeout:20000});
    await wait(()=>!FreeWalk.snapshot()?.mapOpen && CityAmbience.mixer.snapshot().bed==='street-day',null,35000);
    // The shared stage control is deliberately behind the modal; drive the
    // actual game's handler to test its integration without leaving town.
    await page.evaluate(()=>document.getElementById('soundBtn').click());
    await wait(()=>app.audio.muted && !CityAmbience.mixer.snapshot().bed,null,15000);
    await page.evaluate(()=>document.getElementById('soundBtn').click());
    await wait(()=>!app.audio.muted && CityAmbience.mixer.snapshot().bed==='street-day',null,15000);
    for(const [district,expected] of [['fair','fair-day'],['docks','coast-day']]) {
      const ok=await page.evaluate(name=>{
        const p=FreeWalk.qa.town.places.find(p=>p.id===name);
        if(!p)return false;
        return FreeWalk.qa.teleport(p.spawn.x,p.spawn.z);
      },district);
      assert.equal(ok,true);
      await wait(k=>CityAmbience.mixer.snapshot().bed===k,expected,20000);
    }
    console.log('Real scene integration: map closes, shared mute, Fair and coast selectors.');
    // Render the actual graph into PCM (emulation, not device speaker capture).
    for(const key of ['street-day','street-night','fair-night','coast-day']) {
      const proof=await page.evaluate(async key=>{
        const rate=12000, length=6*rate, Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
        const context=new Offline(1,length,rate);
        const proxy=new Proxy(context,{ get(o,k) {
          if(k==='state')return 'running';if(k==='currentTime')return 0;
          const v=Reflect.get(o,k,o);return typeof v==='function'?v.bind(o):v;
        }});
        const a={ctx:proxy, muted:false, unlocked:true};
        const m=CityAmbience.createMixer({engine:()=>a,visible:()=>true});
        const at=performance.now();m.sync(key);const buildMS=performance.now()-at;
        const data=(await context.startRendering()).getChannelData(0);
        let peak=0,sum=0;
        for(const x of data){peak=Math.max(peak,Math.abs(x));sum+=x*x;}
        return {peak,rms:Math.sqrt(sum/length),rate,buildMS,array:[...data]};
      },key);
      assert.ok(proof.rms>.001&&proof.rms<.06&&proof.peak<.35,{key,rms:proof.rms,peak:proof.peak});
      wav(path.join(dir,key+'.wav'),proof.array,proof.rate);
      delete proof.array;samples[key]=proof;
    }
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify({sha:require('child_process').execSync('git rev-parse HEAD').toString().trim(),engine,sampled,baseline,samples,walked,errors,notes:'Native touch start, actual map and audio handling. Fair/coast seeded with QA position only; offline graph PCM; not physical iPhone.'},null,2));
    console.log('PASS',JSON.stringify(samples));
  } finally { if(browser)await browser.close(); server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
