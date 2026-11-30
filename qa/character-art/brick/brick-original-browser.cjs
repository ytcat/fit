// Actual Dream gym talk and first Brick bout, plus matching rig close-ups.
// OUT=/path GOTR_CHROMIUM_EXECUTABLE=/path NODE_PATH=/path node qa/character-art/brick/brick-original-browser.cjs
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {serve} = require('../../free-walk-city/serve.cjs');
(async () => {
  const out = process.env.OUT || '/tmp/gotr-brick-qa', server=await serve(), browser=await chromium.launch({
    executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']
  });
  fs.mkdirSync(out,{recursive:true});
  try {
    const p=await browser.newPage({viewport:{width:402,height:690},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    p.setDefaultTimeout(90000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(['error','warning'].includes(e.type()))console.log('BROWSER',e.text());});
    await p.addInitScript(() => { localStorage.setItem('gotr.adv.nointro','1'); });
    await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:300000});
    await p.waitForFunction(()=>window.ringfighterGame && app.engine.coach?.anatomy && window.DreamScenes);
    await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();if(!ringfighterGame.store.current())ringfighterGame.store.create('Brick Replay QA');});
    console.log('booted');
    const fightOnly=process.env.GOTR_BRICK_ONLY==='fight';
    const start = await p.evaluate(fightOnly=>{
      const e=app.engine,R=e.renderer, render=R.render.bind(R);
      window.brickQA={};
      R.render=(scene,cam)=>{const brick=StoryCast.rig('brick',e);if(!brickQA.capturing&&!R.getRenderTarget())for(let n=brick?.root.parent;n;n=n.parent){if(n===scene){brickQA.scene=scene;brickQA.camera=cam;break;}}return render(scene,cam);};
      if(fightOnly)return {ready:!!ringfighterGame.store.current()};
      const out=StoryScenes.play('dream_gym_talk',{reducedMotion:true,onDone:x=>{window.brickQA.done=x;}});
      return {start:out,playing:DreamScenes.playing,actors:Object.keys(DreamCore.variant('dream_gym_talk').actors), head:StoryCast.market.heads.brick.state(), busy:!!e.fightIQDemo};
    },fightOnly);
    console.log('START',JSON.stringify(start));
    async function capture(kind,pose,angle=0,old=false,scale=1) {
      const data=await p.evaluate(({angle,old,scale})=>{
        const H=StoryCast.market.heads.brick,e=app.engine,c=StoryCast.rig('brick',e),R=e.renderer,S=brickQA.scene, main=brickQA.camera; if(!S||!main)return null;
        H.on(c,!old);const direct=!Number.isFinite(angle);
        const V=(...x)=>new THREE.Vector3(...x),head=c.joints.head.getWorldPosition(V());
        const camera=direct?main:new THREE.PerspectiveCamera(34,402/690,.08,75);
        if(!direct){const facing=V(0,0,1).applyQuaternion(c.joints.head.getWorldQuaternion(new THREE.Quaternion())), phi=angle*Math.PI/180, o=facing.applyAxisAngle(V(0,1,0),phi),d=2.04*scale;
          camera.position.copy(head).addScaledVector(o,d).add(V(0,angle===-45?-.44:.035,0));camera.lookAt(head.clone().add(V(0,-.193,.0)));
        }
        brickQA.capturing=true;try { R.render(S,camera); } finally { brickQA.capturing=false; } const jpg=R.domElement.toDataURL('image/jpeg',.92).split(',')[1];
        H.on(c,true);
        return jpg;
      },{angle,old,scale});
      assert.ok(data&&data.length>9000,'captured visible rendered scene');fs.writeFileSync(path.join(out,`${kind}-${pose}.jpg`),Buffer.from(data,'base64'));
    }
    let raw=null;const motion=[];
    if(!fightOnly){
    const wait=()=>p.waitForFunction(()=>!!window.brickQA?.scene && StoryCast.rig('brick',app.engine).castHead?.on);
    try{await wait();}catch(e){console.log('DIAG',await p.evaluate(()=>({playing:DreamScenes.playing,logic:DreamScenes.stats?.(),done:brickQA.done,scene:!!brickQA.scene,state:StoryCast.market.heads.brick.state(),children:StoryCast.rig('brick',app.engine).root.parent?.name,busy:!!app.engine.fightIQDemo})));throw e;}
    console.log('film ready');
    raw = await p.evaluate(()=>{
      const H=StoryCast.market.heads.brick,c=StoryCast.rig('brick',app.engine),h=c.castHead,F=h.group.userData.face;
      const B=h.group.getWorldPosition(new THREE.Vector3());let mat,vertices=0,tris=0;
      h.group.traverse(o=>{if(!o.isMesh)return;mat=o.material;vertices+=o.geometry.attributes.position.count;tris+=o.geometry.index.count/3;});
      return {box:B.toArray(),vertices,tris,loaded:H.state(),masked:h.hidden.every(([o])=>o.layers.mask===0),legacyCount:h.hidden.length,morphs:Object.fromEntries(['jaw','blink','jowls','ears','gazeLeft','gazeRight'].map(x=>[x,F[x].length])),texture:mat.map.image.width,pose:DreamScenes.perf?.()};
    });
    assert.equal(raw.loaded,'ready'); assert.ok(raw.masked&&raw.legacyCount>0); assert.equal(raw.tris,39480);assert.equal(raw.texture,1024);assert.ok(Object.values(raw.morphs).every(n=>n===1));
    console.log('actor',JSON.stringify(raw));
    const times=await p.evaluate(()=>DreamCore.variant('dream_gym_talk').lines.filter(l=>l.who==='brick').map(l=>l.t));console.log('brick lines',times);
    await p.evaluate(t=>DreamScenes.seek(t+.58),times[0]||18);
    await p.waitForTimeout(450);
    await capture('talk','player-view',NaN);
    await capture('talk','profile',76);


    for(let i=0;i<12;i++){
      await p.evaluate(t=>{DreamScenes.seek(t);},(times[0]||18)+i*.11);
      await p.waitForTimeout(45);
      const m=await p.evaluate(()=>{const c=StoryCast.rig('brick',app.engine),h=c.castHead, f=h.group.userData.face;return { ...Object.fromEntries(['jaw','blink','ears','gazeLeft','gazeRight'].map(k=>[k,f[k][0][0].morphTargetInfluences[f[k][0][1]]])),quat:c.joints.head.quaternion.toArray()};});
      motion.push(m);if(i<8)await capture('motion',String(i).padStart(3,'0'),-36);
    }
    assert.ok(Math.max(...motion.map(m=>m.jaw))-Math.min(...motion.map(m=>m.jaw))>.07,'mouth response varies in actual dialogue');
    assert.ok(motion.some(m=>m.ears>.1)&&motion.some(m=>m.gazeLeft+m.gazeRight>.05),'ears and eye movement in dialogue');
    console.log('talk proof',JSON.stringify(motion));
    }else{
      assert.equal(await p.evaluate(()=>StoryCast.market.heads.brick.ready(30000)),'ready');
    }
    console.log('starting first gym fight');
    await p.evaluate(()=>{
      StoryScenes.stop();brickQA.scene=null;brickQA.camera=null;const g=ringfighterGame,ctx={store:g.store,startTraining:g.startTraining,startFight:g.startFight,change:a=>{const r=g.store.gameAction(a);if(r.ok)g.apply?.();return r.ok;}};
      AdventureOldTown.storyFightStart(ctx,'first_brick');
    });
    await p.waitForFunction(()=>!!window.brickQA?.scene&&!!app.engine.arena.fightView?.gymFight&&app.engine.arena.castOpponent?.castHead?.on);
    await p.evaluate(()=>{const e=app.engine;e.cameraDirector?.skipIntro?.();const m=e.arena.fightView.match;for(let i=0;i<50&&m.phase==='intro';i++)m.advance(.25);});
    await p.waitForTimeout(650);
    console.log('fight ready');
    const info = await p.evaluate(()=>{const e=app.engine,c=e.arena.castOpponent,h=c.castHead;return {active:e.arena.fightView.match.phase, same:c===StoryCast.rig('brick',e),on:h.on,asset:h.group.children[0].children[0].userData.part};});
    assert.ok(info.same&&info.on);
    await capture('fight','guard-fight-camera',NaN);
    await capture('fight','guard-three-quarter',35);

    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({raw,motion,info,errors},null,2));
    console.log('PASS real gym dialogue and first gym fight',JSON.stringify(info));
  } finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
