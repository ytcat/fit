'use strict';
const {chromium}=require(process.env.GOTR_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
 const ctx=await b.newContext(),url='http://127.0.0.1:9914/';
 ctx.setDefaultTimeout(7000);
 await ctx.route(url+'**',r=>{
  const p=new URL(r.request().url()).pathname;
  if(p==='/')return r.fulfill({contentType:'text/html',body:'<meta charset=utf-8><script src="/adventure-progress.js"></script><script src="/adventure/fair-maze-domain.js"></script><script src="/game-domain.js"></script><script src="/career-progress.js"></script><script src="/adventure/free-walk/fair-maze.js"></script><script>window.db=new CareerProgress.CareerStore(localStorage);</script>'});
  return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(__dirname,'../..',p),'utf8')});
 });
 const mk=async()=>{const p=await ctx.newPage();await p.goto(url);return p;};
 const a=await mk();
 const profiles=await a.evaluate(async()=>{
  const one=await db.withWrite(()=>db.create('First')),two=await db.withWrite(()=>db.create('Other'));
  for(const p of [one,two])for(let i=0;i<5;i++)await db.awardAsync({id:p.id+'-seed'+i,profileId:p.id,species:'lion',mode:'rope',seconds:60,jumps:98});
  await db.withWrite(()=>db.select(one.id));
  return [one.id,two.id];
 });
 const buy=async(p,id)=>p.evaluate(id=>db.actionAsync({type:'buy',itemId:id}),id);
 const status=p=>p.evaluate(()=>({id:db.current()?.id,wallet:db.wallet().coins,maze:db.game()?.fairMaze,ledger:db.game()?.ledger}));
 const go=(p,profile,id,cmd)=>p.evaluate(async({profile,id,cmd})=>{
  if(cmd==='enter'){window.release=await db.mazeLease(profile);if(!release)return {ok:false,occupied:true};}
  const move=cmd==='enter'?'start':cmd;
  const r=await db.actionAsync({type:'fair-maze',move,profile,id,owner:id+'-tab-token',recover:cmd==='enter'});
  if(!r.ok&&cmd==='enter'||r.attempt&&r.attempt.state!=='active'){window.release?.();window.release=null;}
  return r;
 },{profile,id,cmd});
 const other=await mk(), same=await mk();await other.evaluate(id=>db.withWrite(()=>db.select(id)),profiles[1]);
 const [first,second]=await Promise.all([go(a,profiles[0],'fair-first','enter'),go(same,profiles[0],'fair-second','enter')]);
 assert.equal(Number(first.ok)+Number(second.ok),1);
 const winner=first.ok?a:same,loser=first.ok?same:a,winnerId=first.ok?'fair-first':'fair-second',loserId=first.ok?'fair-second':'fair-first';
 assert.equal((first.ok?second:first).occupied,true);
 assert.equal((await go(other,profiles[1],'fair-other','enter')).ok,true,'different saves run at same time');
 const item=await loser.evaluate(()=>GameDomain.catalog.find(x=>x.price>0&&x.price<45).id);
 const [bought,rewarded,checkpoint]=await Promise.all([
  buy(loser,item),loser.evaluate(profileId=>db.awardAsync({id:'interleaved-reward',profileId,species:'lion',mode:'rope',seconds:60,jumps:45}),profiles[0]),go(winner,profiles[0],winnerId,'checkpoint')
 ]);
 assert.equal(bought.ok,true);assert.ok(rewarded.coins>0);assert.equal(checkpoint.attempt.checkpoint,true);
 const [payout,exitReward]=await Promise.all([
  go(winner,profiles[0],winnerId,'exit'),loser.evaluate(profileId=>db.awardAsync({id:'parallel-with-payout',profileId,species:'lion',mode:'rope',seconds:60,jumps:49}),profiles[0])
 ]);
 assert.equal(payout.attempt.state,'won');assert.ok(exitReward.coins>0);
 assert.equal((await go(loser,profiles[0],loserId,'enter')).ok,true,'queue opens as soon as prior run ends');
 await loser.reload(); // release a crashed/reloaded document's per-save ownership
 assert.equal((await go(loser,profiles[0],'fair-reload','enter')).ok,true,'orphaned fee retained, fresh run admitted');
 assert.equal((await go(loser,profiles[0],'fair-reload','forfeit')).attempt.state,'forfeit');
 const end=await status(loser), tx=end.ledger;
 assert.equal(tx.filter(x=>x.id.startsWith('fair-maze:')&&x.type==='spend').length,3);
 assert.equal(tx.filter(x=>x.id.startsWith('fair-maze:')&&x.type==='earn').length,1);
 assert.ok(tx.find(x=>x.id==='reward:interleaved-reward'));assert.ok(tx.find(x=>x.id==='reward:parallel-with-payout'));
 assert.ok(tx.find(x=>x.id==='purchase:'+item));
 assert.equal((await status(other)).maze.state,'active');
 // Rehearse rollback on a disposable copy, never on the candidate save.
 const paid=await loser.evaluate(()=>db.export()), oldCtx=await b.newContext();
 const legacy='http://127.0.0.1:9915/', cp=require('node:child_process');
 const names=['adventure-progress','game-accessories','game-world','game-tournament','fight-iq','game-domain','career-progress'];
 await oldCtx.route(legacy+'**',r=>{
  const p=new URL(r.request().url()).pathname;
  if(p==='/')return r.fulfill({contentType:'text/html',body:names.map(name=>'<script src="/'+name+'.js"></script>').join('')});
  if(!names.includes(p.slice(1,-3)))return r.fulfill({status:404});
  return r.fulfill({contentType:'text/javascript',body:cp.execFileSync('git',['show','ce9162fe8341fcd826bae3e025fbc5360769c874:'+p.slice(1)],{encoding:'utf8'})});
 });
 const copy=await oldCtx.newPage();await copy.goto(legacy);
 const reverted=await copy.evaluate(({paid,profile})=>{
  localStorage.setItem('ringfighter-career-v1',paid);
  const old=new CareerProgress.CareerStore(localStorage),p=old.data.profiles.find(x=>x.id===profile);
  const before={error:old.error,closed:old.locked,coins:old.wallet(p).coins,entryState:p.game.fairMaze.state};
  if(!old.select(profile))throw Error('2.04 could not save a copy after reading it');
  const reread=new CareerProgress.CareerStore(localStorage);
  return {...before,rewritten:reread.game().fairMaze.state,ledger:reread.game().ledger};
 },{paid,profile:profiles[0]});
 assert.equal(reverted.error,'');assert.equal(reverted.closed,false);
 assert.equal(reverted.coins,end.wallet);assert.equal(reverted.entryState,'forfeit');assert.equal(reverted.rewritten,'forfeit');
 assert.deepEqual(reverted.ledger,end.ledger);
 await oldCtx.close();
 // Touch actual HTML buttons on a small fixture; only the scene position is simulated.
 const hud=(p,lang)=>p.evaluate(lang=>{
  document.documentElement.lang=lang;
  window.testPosition={x:89.48,z:-3.54};
  window.hud=FairMaze.mount({host:document.body,store:db,S:1,lang:()=>lang,position:()=>testPosition,relocate:at=>testPosition=at,
    layout:{entrance:{x:89.48,z:-3.54},start:{x:90.52,z:-3.54},checkpoint:{x:99.88,z:-2.5},exit:{x:89.48,z:-.42},bounds:{x0:90,x1:101.44,z0:-5.1,z1:1.14}}});
  window.tick=setInterval(()=>hud.tick(),25);
 },lang);
 // Reset both same-save pages to the latest public wallet before checking the HTML.
 await winner.reload();await loser.reload();
 await Promise.all([winner,loser].map(t=>t.evaluate(id=>db.withWrite(()=>db.select(id)),profiles[0])));
 await hud(winner,'he');await hud(loser,'ru');
 const press=async p=>{const button=p.locator('.fw-maze button').first();await button.click();await p.waitForTimeout(380);await button.click();};
 const bal=(await status(loser)).wallet;
 await press(winner);await winner.waitForSelector('.fw-maze-active');
 await press(loser);await loser.waitForFunction(()=>document.querySelector('.fw-maze p')?.textContent.includes('Лабиринт занят'),null,{polling:50});
 await loser.evaluate(()=>db.refresh());assert.equal((await status(loser)).wallet,bal-5,'exactly one fee persisted after contender was blocked');
 assert.equal(await loser.evaluate(()=>hud.allowed(91,-3.54)),false);
 assert.equal(await winner.evaluate(()=>hud.allowed(89.48,-.42)),false);
 await winner.evaluate(()=>{testPosition={x:99.88,z:-2.5};});
 await winner.waitForFunction(()=>document.querySelector('.fw-maze p')?.textContent.includes('נקודת הביקורת נמצאה'));
 assert.equal(await winner.evaluate(()=>hud.allowed(89.48,-.42)),true);
 await winner.evaluate(()=>{testPosition={x:89.48,z:-.42};});
 await winner.waitForFunction(()=>document.querySelector('.fw-maze p')?.textContent.includes('זכיתם'));
 assert.equal((await status(winner)).wallet,bal+10);

 const poor=await mk();
 await poor.evaluate(async()=>{
  await db.withWrite(()=>db.create('No earned fare'));
  window.marker={visible:false};window.moves=0;window.pos={x:83,z:-3.54};
  window.poorHUD=FairMaze.mount({host:document.body,store:db,S:1,lang:()=>'en',position:()=>pos,
   entryRing:marker,relocate:()=>{moves++;},accessible:()=>true,
   layout:{entrance:{x:89.48,z:-3.54},start:{x:90.52,z:-3.54},checkpoint:{x:99.88,z:-2.5},exit:{x:89.48,z:-.42},bounds:{x0:90,x1:101.44,z0:-5.1,z1:1.14}}});
  for(let x=83;x<89.49;x+=.01){pos.x=x;poorHUD.tick();}
 });
 const passage=await poor.evaluate(()=>({wallet:db.wallet().coins,moves,marker:marker.visible,active:poorHUD.active}));
 assert.deepEqual(passage,{wallet:0,moves:0,marker:true,active:false});
 await press(poor);
 await poor.getByText('You need 5 earned coins to enter.',{exact:true}).waitFor();
 assert.deepEqual(await poor.evaluate(()=>({wallet:db.wallet().coins,moves,marker:marker.visible,active:poorHUD.active})),passage);
 await poor.getByRole('button',{name:'Cancel',exact:true}).click();
 await poor.evaluate(()=>{pos.x=58;poorHUD.tick();});
 assert.equal(await poor.evaluate(()=>marker.visible),false);
 console.log('PASS proximity shows cue without relocation or payment; insufficient earned fare is rejected');
 console.log('PASS two same-save tabs, independent save, concurrent shop + award + checkpoint, single payout and orphan recovery');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
