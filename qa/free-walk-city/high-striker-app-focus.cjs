'use strict';
// Seeded disposable actual Fair street, native strength control and real booth WebGL. Only unrelated street drawing/warm-up bypassed.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const server=await serve();
 const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const ctx=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  seed.create('Disposable Striker QA',false,'lion');const id=seed.current().id;
  seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
  for(let i=0;i<4;i++)seed.award({id:'striker-native-earned-'+i,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  const coins=seed.wallet().coins;assert.ok(coins>=10);
  data.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
  data.set('gotr.adv.intro.'+id,'1');data.set(C.saveKey(id),C.serialize({x:279.92,z:-62.47,ry:Math.PI/2}));data.set('shadowbox-language','en');
  await ctx.addInitScript(kv=>{for(const [k,v] of kv)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:50000});
  await p.waitForFunction(()=>!!window.FreeWalk&&!!window.FreeWalkTown&&window.app?.engine?.renderer,null,{timeout:95000});
  await p.evaluate(()=>{
   const r=app.engine.renderer,draw=r.render;
   window.highStrikerDraws=0;
   r.render=function(scene,camera){if(scene.name==='High Striker • training rig'){highStrikerDraws++;return draw.call(this,scene,camera);}};
   const raw=FreeWalkTown.build;FreeWalkTown.build=(...args)=>{const town=raw(...args);town.ready=async()=>true;return town;};
  });
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  const snap=()=>p.evaluate(()=>FreeWalk.snapshot()),wallet=()=>p.evaluate(()=>ringfighterGame.store.wallet().coins);
  await p.waitForFunction(()=>FreeWalk.snapshot()?.fairSkillEntries?.some(q=>q.game==='high-striker'&&q.visible),null,{timeout:110000});
  const entry=(await snap()).fairSkillEntries.find(q=>q.game==='high-striker');
  assert.ok(await p.evaluate(({x,z})=>FreeWalk.qa.teleport(x,z),entry));
  await p.waitForFunction(()=>document.querySelector('.fw-arcade-title')?.textContent==='High Striker');
  const old=(await snap()).s,show=n=>p.locator('.fw-arcade').getByRole('button',{name:n,exact:true});
  assert.equal(await wallet(),coins);
  await show('Play').tap();assert.equal(await wallet(),coins);
  const time=Date.now();await p.clock.install({time});
  await show('Pay 5 coins and play').tap();await p.clock.pauseAt(time+1500);
  const hit=p.locator('.fair-striker-hit');await hit.waitFor();
  await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
  assert.equal(await wallet(),coins-5);
  assert.equal(await p.locator('.fair-striker-stage').getAttribute('data-rig'),'on');
  const input=await ctx.newCDPSession(p),box=await hit.boundingBox();
  const backBox=await p.locator('.fair-striker-back').boundingBox();
  assert.ok(Math.abs(box.width-box.height)<1&&Math.abs(backBox.width-backBox.height)<1&&backBox.width>=44,'round touch medallions missing');
  assert.equal(await hit.getAttribute('aria-label'),'Hold, then release');
  assert.equal(await hit.getAttribute('title'),'Hold, then release');
  assert.equal(await hit.locator('.fair-striker-caption').evaluate(e=>getComputedStyle(e).textAlign),'center');
  assert.equal(await p.locator('.fair-striker-back').getAttribute('title'),'Back to fair');
  const stageBox=await p.locator('.fair-striker-stage').boundingBox();
  assert.ok(box.width>=66&&backBox.y>=stageBox.y&&backBox.y<stageBox.y+15&&Math.abs(backBox.x-stageBox.x)<15,'control construction and corner return');
  await p.waitForFunction(()=>document.querySelector('.fair-striker-device')?.dataset.baked==='yes');
  const meter=p.locator('.fair-striker-meter'),arc=p.locator('.fair-striker-rim-amount');
  assert.ok(await meter.evaluate(e=>e.getBoundingClientRect().width<=1.1),'generic power strip should no longer be drawn');
  assert.equal(await arc.getAttribute('stroke-dasharray'),'0 100');
  await p.evaluate(()=>{
   const a=app.audio,c=a?.ctx;if(!c)return;
   const make=c.createBuffer.bind(c),source=c.createBufferSource.bind(c),owned=new WeakSet();window.__fairThuds={start:[],sample:null};
   c.createBuffer=(channels,len,rate)=>{const b=make(channels,len,rate);if(channels===1&&Math.abs(len/rate-.25)<.00005)owned.add(b);return b;};
   c.createBufferSource=()=>{const node=source(),start=node.start.bind(node);node.start=(...args)=>{
    if(owned.has(node.buffer)){window.__fairThuds.start.push(performance.now());if(!window.__fairThuds.sample)window.__fairThuds.sample={rate:node.buffer.sampleRate,data:Array.from(node.buffer.getChannelData(0))};}
    return start(...args);
   };return node;};
  });
  assert.ok(box?.height>=44&&box.y+box.height<=852);
  const pt={x:box.x+box.width/2,y:box.y+box.height/2,id:1};
  const down=()=>input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});
  const up=(type='touchEnd')=>input.send('Input.dispatchTouchEvent',{type,touchPoints:[]});
  const capture=name=>process.env.OUT?p.screenshot({path:process.env.OUT+'/'+name+'.png'}):Promise.resolve();
  await capture('ready-paid');
  await down();await p.clock.runFor(180);
  assert.ok(Number((await arc.getAttribute('stroke-dasharray')).split(' ')[0])>8);
  await up('touchCancel');
  assert.equal(Number((await arc.getAttribute('stroke-dasharray')).split(' ')[0]),0);
  assert.equal(await meter.getAttribute('aria-valuenow'),'0');
  assert.match(await p.locator('.fair-striker-feedback').textContent(),/Swing 1 \/ 3/);
  for(const [idx,hold] of [1040,700,840].entries()){
   await down();assert.equal(await hit.textContent(),'Release to swing');
   if(idx===0&&process.env.OUT){
    for(let i=1;i<=8;i++){await p.clock.runFor(130);if(i===5){assert.ok(Number((await arc.getAttribute('stroke-dasharray')).split(' ')[0])>52);await capture('charging-paid');}await capture('load-'+String(i).padStart(2,'0'));}
    await capture('windup-paid');
   }else await p.clock.runFor(hold);
   await up();
   const expected=await p.evaluate(hold=>FairStrikerGame.score(hold),hold);
   const before=await p.locator('.fair-striker-feedback').textContent();
   assert.match(before,new RegExp('Swing '+(idx+1)+' / 3'));assert.doesNotMatch(before,/\b\d{3,}\b/,'must show score after impact');
   const after=async()=>{const actual=await p.locator('.fair-striker-feedback').textContent();assert.equal(Number(actual.split('·')[1]),expected);};
   if(idx===1)await p.evaluate(()=>{app.audio.muted=true;});
   if(idx===2)await p.evaluate(()=>{app.audio.muted=false;});
   if(idx===0&&process.env.OUT){
    for(let i=1;i<=29;i++){await p.clock.runFor(41);if(i===19)await after();await capture('swing-'+String(i).padStart(2,'0'));}
    await p.clock.runFor(121);
   }else{await p.clock.runFor(760);await after();await p.clock.runFor(510);}
  }
  await p.locator('.fw-arcade-receipt').getByText(/Prize: \d+ coins/).waitFor({timeout:12000});
  const result=await p.evaluate(()=>ringfighterGame.store.game().fairStriker),winner=10+Math.floor(5*(result.score-1000)/500);
  assert.equal(result.state,'won');assert.equal(await wallet(),coins-5+winner);
  await p.locator('.fw-arcade-receipt button').evaluate(e=>e.click());
  assert.deepEqual((await snap()).s,old);assert.equal((await snap()).arcadeOpen,false);
  const dataOut=await p.evaluate(()=>({draws:highStrikerDraws,rows:ringfighterGame.store.game().ledger.filter(x=>x.gameId==='high-striker').map(x=>[x.type,x.coins])}));
  assert.ok(dataOut.draws>=5);assert.deepEqual(dataOut.rows,[['spend',-5],['earn',winner]]);assert.deepEqual(errors,[]);
  const audible=await p.evaluate(()=>({state:app.audio.ctx?.state,proof:window.__fairThuds}));
  if(audible.state==='running'){
   assert.equal(audible.proof.start.length,2,'shared mixer must skip the muted punch entirely');
   const {data,rate}=audible.proof.sample;assert.ok(data.length/rate>=.249&&data.some(v=>Math.abs(v)>.3));
   if(process.env.OUT){
    const fs=require('node:fs'),wave=Buffer.alloc(44+data.length*2);
    wave.write('RIFF');wave.writeUInt32LE(wave.length-8,4);wave.write('WAVEfmt ',8);wave.writeUInt32LE(16,16);
    wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);wave.writeUInt32LE(rate,24);wave.writeUInt32LE(rate*2,28);
    wave.writeUInt16LE(2,32);wave.writeUInt16LE(16,34);wave.write('data',36);wave.writeUInt32LE(data.length*2,40);
    data.forEach((v,i)=>wave.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*.34*32767),44+i*2));
    fs.writeFileSync(process.env.OUT+'/exact-thud.wav',wave);
   }
  }
  const localization=await ctx.newPage();
  const source='http://127.0.0.1:'+server.address().port+'/adventure/free-walk/fair-striker-game.js';await localization.addScriptTag({url:source});
  const labels=await localization.evaluate(()=>{
   const result={};for(const lang of ['en','he','ru']){
    const wrap=document.createElement('div');document.body.append(wrap);
    const game=FairStrikerGame.open({parent:wrap,lang});const hit=wrap.querySelector('.fair-striker-hit'),back=wrap.querySelector('.fair-striker-back');
    result[lang]=[hit.getAttribute('aria-label'),back.getAttribute('aria-label'),hit.title,back.title];
    game.dispose();wrap.remove();
   }return result;
  });
  assert.deepEqual(labels,{en:['Hold, then release','Back to fair','Hold, then release','Back to fair'],he:['החזיקו ושחררו','חזרה ליריד','החזיקו ושחררו','חזרה ליריד'],ru:['Удерживайте, затем отпустите','На ярмарку','Удерживайте, затем отпустите','На ярмарку']});
  await localization.close();
  console.log(JSON.stringify({score:result.score,initialCoins:coins,finalCoins:await wallet(),audio:audible.state,thuds:audible.proof?.start.length,medallions:true,localized:['en','he','ru'],...dataOut}));
 }finally{await b.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
