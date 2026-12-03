'use strict';
// Real street entrance, touch controls, Web Lock and wallet. Coordinates only seed reproducible disposable saves.
const fs=require('node:fs/promises'),assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const pear=process.env.GOTR_FAIR_PEAR==='1',art=process.env.GOTR_FAIR_ART||'night';
 const controls=process.env.GOTR_FAIR_CONTROLS==='1';
 const portHeight=Number(process.env.GOTR_FAIR_HEIGHT||852);
 const target956=process.env.GOTR_FAIR_EXACT_956==='1',view=process.env.GOTR_FAIR_STANCE_VIEW||'stock';
 const reducedMotion=art==='reduced'?'reduce':'no-preference';
 const deployed=process.env.GOTR_FAIR_QA_URL,expected=process.env.GOTR_FAIR_QA_EXPECT;
 const server=deployed?null:await serve();
 const gameUrl=deployed||'http://127.0.0.1:'+server.address().port+'/?gfx=low';
 const b=await chromium.launch({...(deployed&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const ctx=await b.newContext({viewport:{width:393,height:portHeight},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  seed.create('Disposable Booth QA',false,'lion');const id=seed.current().id;
  seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
  for(let i=0;i<4;i++)seed.award({id:'fair-arcade-native-earned-'+i,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  let coins=seed.wallet().coins;assert.ok(coins>=10);
  data.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),C.serialize({x:279.92,z:-62.47,ry:Math.PI/2}));
  data.set('shadowbox-language','en');
  await ctx.addInitScript(kv=>{for(const [k,v] of kv)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(gameUrl,{waitUntil:'domcontentloaded',timeout:50000});
  await p.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:95000});
  if(expected) assert.equal(await p.evaluate(()=>window.APP_VERSION?.number),expected);
  await p.evaluate(({art,view})=>{const renderer=app.engine.renderer,paint=renderer.render;
    window.boxingRealDraws=0;window.pearFrames=[];window.pearSounds=[];window.boxerKaiReady=false;
    const audio=app.audio,play=audio?.playSample?.bind(audio);
    if(play)audio.playSample=(name,...args)=>{const result=play(name,...args);
      if(window.pearCapturing)pearSounds.push({name,played:!!result,t:performance.now()-pearStart});return result;};
    renderer.render=function(scene,camera){
      if(scene.name!=='Midnight Bell • training rig')return;
      boxingRealDraws++;
      if(view==='side'||view==='three-quarter'){
        camera.position.set(5.60,2.56,view==='side'?1.17:-1.28);
        camera.lookAt(0,1.44,.86);camera.updateMatrixWorld(true);
      }
      const output=paint.call(this,scene,camera);
      window.fairDrawStats={calls:this.info.render.calls,triangles:this.info.render.triangles,textures:this.info.memory.textures};
      if(scene.userData.boxerChecks?.kaiReady)boxerKaiReady=true;
      if(!window.pearCapturing)return output;
      const pear=scene.getObjectByName('Soft leather pear'),tether=scene.getObjectByName('Pear swivel'),lion=scene.getObjectByName('Midnight Bell Lion');
      if(!pear||!tether||!lion)return output;
      const pos=pear.geometry.attributes.position;
      let localMin=Infinity;
      for(let i=0;i<pos.count;i++)if(Math.abs(pos.getX(i))<.06&&Math.abs(pos.getY(i))<.025)localMin=Math.min(localMin,pos.getZ(i));
      const pivot=tether.getWorldPosition(new THREE.Vector3()).toArray(),checks=scene.userData.boxerChecks;
      const bulb=scene.getObjectByName('Midnight contact bulb chase'),rgb=new THREE.Color(),
        bulbs=Array.from({length:bulb.count},(_,i)=>{bulb.getColorAt(i,rgb);return [rgb.r,rgb.g,rgb.b];});
      const score=document.querySelector('.fair-punch-best')?.textContent;
      const rightGlove=new THREE.Box3().setFromObject(checks.gloves[1]);
      const boxZ=checks.minCabinetZ-Math.max(...checks.gloves.map(g=>new THREE.Box3().setFromObject(g).max.z));
      const boxY=checks.minCanopyY-Math.max(...checks.gloves.map(g=>new THREE.Box3().setFromObject(g).max.y));
      const approxFront=new THREE.Vector3(0,0,localMin).applyMatrix4(pear.matrixWorld);
      const grip=approxFront.z-rightGlove.max.z,bodyZ=lion.position.z,bodyYaw=lion.rotation.y;
      const sole=checks.feet.map(o=>new THREE.Vector3(0,-checks.soleDepth,checks.soleLength).applyMatrix4(o.matrixWorld).toArray());
      const soles=checks.feet.map(o=>{const mesh=o.getObjectByName('Sneaker')||o.getObjectByName('Street shoe')||o.getObjectByName('Boxing boot sole'),pos=mesh.geometry.attributes.position,pt=new THREE.Vector3();let min=Infinity;
        for(let i=0;i<pos.count;i++)min=Math.min(min,pt.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).y);
        return min;});
      const point=o=>o.getWorldPosition(new THREE.Vector3()).toArray();
      const weight=point(checks.hips),knees=checks.knees.map(point),thighs=checks.thighs.map(point);
      const punch=rightGlove.getCenter(new THREE.Vector3()).toArray();
      const shoulders=checks.shoulders.map(o=>o.getWorldPosition(new THREE.Vector3()).toArray()),
        axis=Math.atan2(shoulders[1][2]-shoulders[0][2],shoulders[1][0]-shoulders[0][0]),
        chest=checks.chest.getWorldQuaternion(new THREE.Quaternion()).toArray();
      const dress=checks.street&&lion.getObjectByName('Street clothes')?.visible&&
        checks.feet.every(x=>x.getObjectByName('Sneaker')?.visible)&&!!checks.gloves[1].visible;
      const hero=new THREE.Box3().setFromObject(lion),bounds=[];
      for(const x of [hero.min.x,hero.max.x])for(const y of [hero.min.y,hero.max.y])for(const z of [hero.min.z,hero.max.z]){
        bounds.push(new THREE.Vector3(x,y,z).project(camera).y);}
      queueMicrotask(()=>{const c=document.querySelector('.fair-punch-machine');
        if(c)pearFrames.push({t:performance.now()-pearStart,angle:tether.rotation.x,localMin,pivot,
          camera:camera.quaternion.toArray(),grip,boxZ,boxY,bodyZ,bodyYaw,sole,soles,weight,punch,bulbs,score,knees,thighs,dial:checks.dial,shoulders,axis,chest,dress,bounds:[Math.min(...bounds),Math.max(...bounds)],image:c.toDataURL('image/webp',.94)});});
      return output;
    };
    const open=FreeWalkTown.build;FreeWalkTown.build=(o)=>{const t=open(art==='day'?{...o,time:'morning'}:o);t.ready=async()=>true;return t;};
  },{art,view});console.log('Exact app and coach ready');
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  const snap=()=>p.evaluate(()=>FreeWalk.snapshot()),wallet=()=>p.evaluate(()=>ringfighterGame.store.wallet().coins);
  await p.waitForFunction(()=>FreeWalk.snapshot()?.fairSkillEntries.filter(s=>s.visible).length===4,null,{timeout:110000});
  console.log('Street Fair booth ready');
  const show=n=>p.locator('.fw-arcade').getByRole('button',{name:n,exact:true});
  assert.equal(await p.locator('.fw-arcade-title').textContent(),'The Midnight Bell');
  const old=await snap();assert.equal(await p.evaluate(()=>FreeWalk.qa.town.night),art!=='day');assert.equal(await wallet(),coins);
  if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/fair-street-boxing.png'});
  await show('Play').evaluate(e=>e.click());assert.equal(await wallet(),coins);
  if(controls&&process.env.OUT)await p.screenshot({path:process.env.OUT+'/unchanged-pay-card.png'});
  await show('Cancel').evaluate(e=>e.click());assert.equal(await wallet(),coins);
  // Simulate a second tab holding the shared Fair ticket without changing the save.
  const hold=await ctx.newPage();await hold.goto(new URL('favicon.ico',gameUrl).href);
  await hold.evaluate(async id=>{window.hold=new Promise(resolve=>{navigator.locks.request('ringfighter-fair-maze:'+id,()=>new Promise(done=>{window.unlock=done;resolve(true);}));});await hold;},id);
  // The game itself must receive native touch; the ticket button need
  // not wait for a new compositing frame while the controlled clock is paused.
  await show('Play').evaluate(e=>e.click());await show('Pay 5 coins and play').evaluate(e=>e.click());
  await p.getByText('A game is occupied in another tab.').waitFor();assert.equal(await wallet(),coins);
  await hold.evaluate(()=>window.unlock());await hold.close();
  const startClock=Date.now();await p.clock.install({time:startClock});await p.clock.pauseAt(startClock+1000);
  await show('Pay 5 coins and play').evaluate(e=>e.click());
  await p.locator('.fair-punch').waitFor();await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
  assert.equal(await wallet(),coins-5);assert.equal((await snap()).arcadeOpen,true);assert.ok(await p.evaluate(()=>boxingRealDraws>0));console.log('Paid actual stock-rig 3D booth ready');
  if(pear){
    for(let i=0;i<45&&!(await p.evaluate(()=>boxerKaiReady));i++)await p.waitForTimeout(60);
    assert.ok(await p.evaluate(()=>boxerKaiReady),'actual Kai exhibition texture loaded in the paid booth');
  }
  if(controls){
    await p.locator('.fair-punch-face img').evaluate(e=>e.decode());
    await p.locator('.fair-punch-exit img').evaluate(e=>e.decode());
    const fit=await p.locator('.fair-punch').evaluate(e=>{
      const b=e.querySelector('.fair-punch-hit'),x=e.querySelector('.fair-punch-exit'),r=b.getBoundingClientRect(),
        z=x.getBoundingClientRect(),a=e.querySelector('.fair-punch-power-art'),back=e.querySelector('.fair-punch-back-art');
      return {w:r.width,h:r.height,bottom:r.bottom,returnW:z.width,returnH:z.height,
        label:b.getAttribute('aria-label'),help:!!document.getElementById(b.getAttribute('aria-describedby')),
        powerArt:a.naturalWidth,returnArt:back.naturalWidth,
        retained:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
        returnRetained:x.contains(document.elementFromPoint(z.x+z.width/2,z.y+z.height/2)),
        top:z.y-e.getBoundingClientRect().top};
    });
    assert.ok(fit.w>=44&&fit.h>=59&&fit.bottom<=portHeight,JSON.stringify(fit));
    assert.ok(fit.returnW>=44&&fit.returnH>=44&&Math.abs(fit.top)<18);
    assert.deepEqual([fit.label,fit.help,fit.powerArt,fit.returnArt,fit.retained,fit.returnRetained],['Hold Power',true,256,160,true,true]);
  }
  if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/fair-entered-boxing.png'});
  const phase=()=>p.locator('.fair-punch').evaluate(e=>Number(e.style.getPropertyValue('--punch-phase')));
  const hit=p.locator('.fair-punch-hit');
  const strengthInput=await ctx.newCDPSession(p),bounds=await hit.boundingBox();
  assert.ok(bounds?.height>=44&&bounds.y+bounds.height<=portHeight);
  const origin={x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2,id:1};
  const touchStrength=(type,down=false)=>strengthInput.send('Input.dispatchTouchEvent',{type,touchPoints:down?[origin]:[]});
  assert.equal(await phase(),0);
  if(controls){
    await hit.focus();await p.keyboard.down('Space');await p.clock.runFor(120);
    assert.ok(await phase()>.10);assert.equal(await hit.getAttribute('data-state'),'held');
    await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await p.keyboard.up('Space');assert.equal(await phase(),0);assert.equal(await hit.getAttribute('data-state'),'idle');
  }
  await touchStrength('touchStart',true);await p.clock.runFor(130);assert.ok(await phase()>.10);
  await touchStrength('touchCancel');assert.equal(await phase(),0);
  async function expectRing(value){
    const x=await p.locator('.fair-punch').evaluate(e=>({
      live:Number(e.querySelector('.fair-punch-live').getAttribute('stroke-dasharray').split(' ')[0]),
      dot:Number(e.querySelector('.fair-punch-needle-dot').getAttribute('cy')),
      state:e.querySelector('.fair-punch-hit').dataset.state,
      label:e.querySelector('.fair-punch-hit').getAttribute('aria-label')
    }));
    assert.ok(Math.abs(x.live-value*75)<.001&&x.dot<67);
    assert.deepEqual([x.state,x.label],['held','Release at gold']);
  }
  let motion=null;
  async function alignHoldTo(ms){
    // The meter reads the real requestAnimationFrame timestamp. We shift
    // the native touch start relative to that timestamp, not the meter,
    // score, result, click handler or animation data.
    await p.evaluate(()=>{window.fairRaf=null;requestAnimationFrame(t=>{fairRaf=t;});});
    await p.clock.runFor(16);
    const {next,now}=await p.evaluate(()=>({next:fairRaf,now:performance.now()}));
    assert.ok(Number.isFinite(next));
    const offset=((next-ms-now)%16+16)%16;
    if(offset>0)await p.clock.runFor(offset);
  }
  for(let i=0;i<3;i++){
   const exact=target956&&i===0,hold=exact?554:635;
   if(exact)await alignHoldTo(hold);
   await touchStrength('touchStart',true);await p.clock.runFor(hold);
   const shown=await phase();
   if(exact){
    assert.equal(shown,554/855,'native displayed meter is on exact 956 point');
    await p.clock.runFor(5);assert.equal(await phase(),shown);
   }
   else assert.ok(shown>.69&&shown<.79,'visible gold marker on hold '+i+': '+shown);
   if(controls){
     await expectRing(shown);
     if(i===1&&process.env.OUT)await p.screenshot({path:process.env.OUT+'/fair-power-holding.png'});
   }
   if(pear&&i===0)await p.evaluate(()=>{window.pearCapturing=true;window.pearStart=performance.now();});
   await touchStrength('touchEnd');assert.ok(await hit.isDisabled());await p.clock.runFor(895);
   if(pear&&i===0){
    const proof=await p.evaluate(()=>{window.pearCapturing=false;return {frames:pearFrames,sound:pearSounds,stats:fairDrawStats};});
    const frames=proof.frames.map(({image,...x},i)=>({...x,i}));
    const early=frames.filter(x=>x.t<160),hitFrame=frames.reduce((a,b)=>a.localMin>b.localMin?a:b),
      loaded=frames.reduce((a,b)=>a.bodyYaw>b.bodyYaw?a:b),deployed=frames.find(x=>x.t>=235&&x.t<=350),
      returned=frames.find(x=>x.t>480&&x.angle< -1.43),settled=frames.at(-1);
    const [start]=early;
    const theta=f=>Math.abs(Math.atan2(Math.sin(f.axis-start.axis),Math.cos(f.axis-start.axis)));
    const turned=frames.filter(x=>x.t<350).reduce((a,b)=>theta(a)>theta(b)?a:b);
    const air=frames.filter(x=>x.t>=276&&x.t<400).reduce((a,b)=>a.sole[0][1]>b.sole[0][1]?a:b),
      planted=frames.find(x=>x.t>=399&&x.t<=439),
      cocked=frames.filter(x=>x.t<=295).reduce((a,b)=>a.punch[2]<b.punch[2]?a:b);
    motion={first:start,deployed,loaded,turned,air,planted,cocked,hitFrame,returned,settled,sound:proof.sound,stats:proof.stats};
    if(process.env.OUT){
      await fs.mkdir(process.env.OUT+'/motion',{recursive:true});
      await Promise.all(proof.frames.map(({image},i)=>fs.writeFile(process.env.OUT+'/motion/frame-'+String(i).padStart(3,'0')+'.webp',Buffer.from(image.split(',')[1],'base64'))));
      await fs.writeFile(process.env.OUT+'/motion.json',JSON.stringify({frames,...motion},null,2));
    }
    assert.ok(early.length>=2&&frames.length>=(reducedMotion==='reduce'?12:16));
    assert.ok(proof.sound.some(x=>x.name==='body-2'&&x.played&&x.t>=400&&x.t<468),'existing thump sample begins at contact, not release');
    assert.equal(proof.sound.filter(x=>x.name==='body-2').length,1);
    assert.ok(frames.every(x=>x.pivot.every((v,i)=>v===early[0].pivot[i])));
    const idle=JSON.stringify(start.bulbs),lit=frames.filter(x=>x.t>=400&&x.t<810);
    for(const x of frames.filter(x=>x.t<400)){
      assert.equal(JSON.stringify(x.bulbs),idle,'no bulbs or score on windup');
      assert.equal(x.score,'0');
    }
    assert.ok(lit.some(x=>JSON.stringify(x.bulbs)!==idle),'bulbs light at actual punch');
    assert.ok(lit.every(x=>Number(x.score)>0),'score shown only once the glove hits');
    assert.equal(JSON.stringify(settled.bulbs),idle,'bulbs settle after the hit');
    assert.ok(frames.every(x=>x.dress),'real hoodie, jeans, shoes and only protective gloves from the story rig');
    assert.ok(frames.filter(x=>x.t<400).every(x=>x.dial===0));
    assert.equal(settled.dial,Number(settled.score),'cabinet lands on original earned score');
    if(target956)assert.equal(settled.dial,956,'actual earned number 956, not an overlay');
    if(reducedMotion==='reduce')assert.ok(frames.every(x=>x.dial===0||x.dial===settled.dial),'no rolling digits in reduced motion');
    else{
      const values=[...new Set(frames.map(x=>x.dial))];
      assert.ok(values.length>=6&&values[0]===0&&values.at(-1)===settled.dial&&values.every((v,i)=>i===0||v>values[i-1]),
        'visible digits run rapidly through real monotonic intermediate values');
    }
    if(reducedMotion==='reduce')assert.ok(lit.every(x=>x.bulbs.every(c=>c.every((v,i)=>v===x.bulbs[0][i]))),
      'reduced motion uses one steady warm tone without running colors');
    else assert.ok(lit.some(x=>new Set(x.bulbs.map(c=>c.map(n=>Math.round(n*28)).join(','))).size>=4),
      'normal motion uses multiple different cabinet colors');
    assert.ok(frames.every(x=>x.bounds.every(n=>Math.abs(n)<1.095)),'the full stock rig plus moving rear foot nearly fits');
    assert.ok(frames.every(x=>x.boxZ>.10&&x.boxY>.02),'neither glove intersects the solid machine or bottom of canopy');
    for(const f of frames){
      assert.ok(f.sole[0][0]-f.sole[1][0]>.36,'feet stay laterally separated, lead in its own lane');
      assert.ok(f.sole[0][2]-f.sole[1][2]>.25,'lead always stays ahead of rear');
      assert.ok(f.knees[0][0]-f.knees[1][0]>.085&&f.thighs[0][0]>f.thighs[1][0],
        'knees and hips never cross the orthodox centerline');
      assert.ok(f.soles[0]>.184&&f.soles[1]>.182,'both shoes clear the deck');
    }
    if(reducedMotion==='reduce'){
      assert.ok(frames.every(x=>x.angle===0&&x.localMin===early[0].localMin&&x.camera.every((v,i)=>v===early[0].camera[i])));
    }else{
      assert.ok(early[0].angle< -1.45&&Math.abs(deployed.angle)<.02,'pear drops out of the canopy before contact');
      assert.ok(theta(turned)>.49&&turned.shoulders[1][2]<start.shoulders[1][2]-.14&&turned.t<hitFrame.t,
        'punching shoulder and rib cage turn backwards well before contact');
      assert.ok(start.punch[2]-cocked.punch[2]>.16&&hitFrame.punch[2]-cocked.punch[2]>.85,
        'closed arm follows the chamber before the drive');
      assert.ok(air.sole[0][1]-start.sole[0][1]>.045&&air.sole[0][2]-start.sole[0][2]>.065,'visible forward step while front sole is in the air');
      assert.ok(frames.every(x=>x.soles[0]>.186&&x.soles[1]>.181),'boot soles do not cut through the rubber deck');
      assert.ok(Math.abs(planted.sole[0][1]-start.sole[0][1])<.012&&planted.sole[0][2]-start.sole[0][2]>.22,
        'lead boot has advanced and planted by the impact frame');
      assert.ok(planted.weight[2]-loaded.weight[2]>.21,'pelvis moves forward onto the planted lead foot');
      for(const frame of frames.filter(x=>x.t>=400&&x.t<637))
        assert.ok(Math.abs(frame.sole[0][2]-planted.sole[0][2])<.018,'no sliding of lead sole through impact and recoil');
      for(const frame of frames)
        assert.ok(Math.abs(frame.sole[1][2]-start.sole[1][2])<.023&&Math.abs(frame.sole[1][1]-start.sole[1][1])<.023,
          'rear toe remains planted');
      assert.ok(hitFrame.t>=400&&hitFrame.t<482&&hitFrame.localMin-early[0].localMin>.025,
        'leather compresses during the strike');
      assert.ok(frames.some(x=>x.t>=400&&x.t<440&&x.localMin-early[0].localMin>.022&&x.grip<.075&&x.grip>-.078),
        'real fist front reaches the compressing leather without punching through it');
      assert.ok(returned&&returned.t<595&&returned.t>hitFrame.t,'strong strike snaps the hanging pear up into the catch');
      assert.ok(Math.abs(settled.angle+1.56)<.012&&settled.localMin===early[0].localMin,'stable stow and original shape');
      assert.ok(frames.some(x=>x.t>400&&x.t<534&&x.camera.some((v,i)=>Math.abs(v-early[0].camera[i])>.001)));
    }
   }
  }
  await strengthInput.detach();
  await p.locator('.fw-arcade-receipt').getByText(/Prize: \d+ coins/).waitFor({timeout:10000});
  assert.ok(await p.evaluate(()=>boxingRealDraws>=5));
  if(controls&&process.env.OUT)await p.screenshot({path:process.env.OUT+'/unchanged-result-card.png'});
  const won=await p.evaluate(()=>ringfighterGame.store.game().fairArcade);
  const prize=5+Math.floor(10*(won.score-1050)/450);
  assert.equal(won.state,'won');assert.equal(await wallet(),coins-5+prize);
  await p.locator('.fw-arcade-receipt button').evaluate(e=>e.click());assert.equal((await snap()).arcadeOpen,false);assert.deepEqual((await snap()).s,old.s);
  assert.deepEqual(errors,[]);
  const rows=await p.evaluate(()=>ringfighterGame.store.game().ledger.filter(row=>row.gameId==='boxing-machine').map(row=>[row.type,row.coins]));
  assert.deepEqual(rows,[['spend',-5],['earn',prize]]);
  const draws=await p.evaluate(()=>boxingRealDraws);
  if(pear){
    await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.ringfighterGame?.store?.current());
    assert.equal(await wallet(),coins-5+prize);
    assert.deepEqual(await p.evaluate(()=>ringfighterGame.store.game().ledger.filter(row=>row.gameId==='boxing-machine').map(row=>[row.type,row.coins])),rows);
  }
  console.log(JSON.stringify({score:won.score,view,target956,delta:(await wallet())-coins,actualBoothDraws:draws,rows,art,motion}));
 }finally{await b.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
