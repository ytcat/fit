'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.GOTR_PLAYWRIGHT||'playwright');
const base='http://127.0.0.1:9950/', root=path.resolve(__dirname,'../..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
 const ctx=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const scripts=['assets/vendor/three.min.js','adventure/fair-arcade-domain.js','game-domain.js','career-progress.js','adventure/free-walk/fair-striker-game.js','adventure/free-walk/fair-arcade-entry.js'];
 const styles=['adventure/free-walk/free-walk.css','adventure/free-walk/fair-striker-game.css'];
 const errors=[];
 await ctx.route(base+'**',r=>{
  const fn=new URL(r.request().url()).pathname.slice(1);
  if(!fn)return r.fulfill({contentType:'text/html; charset=utf-8',body:'<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0;background:#223234}main{position:relative;height:100dvh}</style>'+styles.map(f=>'<link rel=stylesheet href="/'+f+'">').join('')+'<main class=free-walk></main>'+scripts.map(f=>'<script src="/'+f+'"></script>').join('')});
  if(!scripts.includes(fn)&&!styles.includes(fn))return r.fulfill({status:404});
  return r.fulfill({contentType:fn.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8',body:fs.readFileSync(path.join(root,fn),'utf8')});
 });
 const open=async(lang,first)=>{
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base);
  await p.evaluate(async({lang,first})=>{
   const d=window.db=new CareerProgress.CareerStore(localStorage);
   if(first){const p=await d.withWrite(()=>d.create('Hammer QA'));await d.awardAsync({id:'hammer-fixture-reward',profileId:p.id,species:'lion',mode:'rope',seconds:60,jumps:98});}
   const scene=new THREE.Scene(),host=document.querySelector('main');
   window.town={S:3,grid:{allowed:()=>true,top:()=>0,height:()=>0},map:{layout:{fairOperatingHours:{activities:'always'},fairAttendants:[{id:'fair-booth-5',theme:'high-striker',yaw:0,x:.41,z:-.59}]}},blocked:()=>false,hasFairAttendant:()=>true,night:false,scene};
   const position=FairArcadeEntry.points(town)[0];
   window.arcade=FairArcadeEntry.mount({host,town,store:d,lang:()=>lang,position:()=>position,available:()=>true,freeze:on=>{host.dataset.freeze=on;}});
   window.dispatchEvent(new Event('resize'));arcade.tick();setInterval(arcade.tick,50);
  },{lang,first});
  return p;
 };
 const p=await open('he',true);
 const coins=p=>p.evaluate(()=>{db.refresh();return db.wallet().coins;});
 const previous=await p.evaluate(async()=>{
  const profile=db.current().id, unlock=await db.fairLease(profile);
  const spec={type:'fair-arcade',profile,owner:'prior-owner',id:'prior-boxing-ticket',gameId:'boxing-machine'};
  await db.actionAsync({...spec,move:'start'});
  const completed=await db.actionAsync({...spec,move:'finish',score:1365,tries:3});
  unlock();return completed.attempt;
 });
 assert.equal(previous.state,'won');
 const start=await coins(p);
 await p.getByText('מבחן הפטיש',{exact:true}).waitFor();
 // The Fair now operates all day: the same entry must be available before and after nightfall.
 await p.locator('.fw-arcade-enter').waitFor({state:'visible'});assert.equal(await coins(p),start);
 await p.evaluate(()=>{town.night=true;arcade.tick();});
 await p.locator('.fw-arcade-enter').waitFor({state:'visible'});
 await p.locator('.fw-arcade-enter').tap();
 assert.equal(await coins(p),start);await p.locator('.fw-arcade-cancel').tap();assert.equal(await coins(p),start);
 await p.locator('.fw-arcade-enter').tap();await p.locator('.fw-arcade-enter').tap();
 const hit=p.locator('.fair-striker-hit');await hit.waitFor();await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
 assert.equal(await coins(p),start-5);
 const other=await open('ru',false);await other.evaluate(()=>{town.night=true;arcade.tick();});
 await other.locator('.fw-arcade-enter').tap();await other.locator('.fw-arcade-enter').tap();
 await other.getByText('В другой вкладке уже идёт игра.',{exact:true}).waitFor();assert.equal(await coins(other),start-5);
 await p.bringToFront();
 const bounds=await hit.boundingBox();assert.ok(bounds.y+bounds.height<=852&&bounds.height>=44);
 const dev=await ctx.newCDPSession(p),at={x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2};
 const startTouch=()=>dev.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[at]});
 const endTouch=type=>dev.send('Input.dispatchTouchEvent',{type,touchPoints:[]});
 await startTouch();await p.waitForTimeout(180);await endTouch('touchCancel');
 assert.match(await p.locator('.fair-striker-feedback').innerText(),/מכה 1 מתוך 3/);
 for(const delay of [1040,700,840]){
  await startTouch();await p.waitForTimeout(delay);await endTouch('touchEnd');
  if(delay===1040){await p.waitForTimeout(470);assert.notEqual(await p.locator('[data-strike-puck]').getAttribute('transform'),'translate(0 0)');}
  await p.waitForTimeout(920);
 }
 await p.locator('.fw-arcade-receipt:not([hidden])').waitFor();
 const result=await p.evaluate(()=>db.game().fairStriker);
 assert.equal(result.state,'won');assert.ok(result.score>=1000);assert.equal(await coins(p), start-5+(10+Math.floor(5*(result.score-1000)/500)));
 assert.equal(await p.evaluate(()=>db.game().ledger.filter(x=>x.gameId==='high-striker'&&x.type==='earn').length),1);
 if(process.env.GOTR_STRIKER_SCREENSHOT)await p.screenshot({path:process.env.GOTR_STRIKER_SCREENSHOT});
 await p.locator('.fw-arcade-receipt button').tap();
 await p.locator('.fw-arcade-layer[hidden]').waitFor({state:'attached'});
 // Early exit by native touch: settle as forfeit without adding a reward.
 await p.locator('.fw-arcade-enter').tap();await p.locator('.fw-arcade-enter').tap();await hit.waitFor();
 await p.waitForFunction(()=>!document.querySelector('.fw-arcade-game').inert);
 await p.locator('.fair-striker-back').tap();await p.locator('.fw-arcade-layer[hidden]').waitFor({state:'attached'});
 assert.equal(await p.evaluate(()=>db.game().fairStriker.state),'forfeit');
 // Round-trip the same save bytes through exact predecessor script on an independent test origin.
 const raw=await p.evaluate(()=>db.export()), before=await p.evaluate(()=>({ledger:db.game().ledger,box:db.game().fairArcade,hammer:db.game().fairStriker}));
 const oldOrigin='http://127.0.0.1:9951/', old=await browser.newContext(), files=['adventure/fair-arcade-domain.js','adventure/fair-maze-domain.js','game-domain.js','career-progress.js'];
 await old.route(oldOrigin+'**',r=>{
  const file=new URL(r.request().url()).pathname.slice(1);
  if(!file)return r.fulfill({contentType:'text/html; charset=utf-8',body:files.map(f=>'<script src="/'+f+'"></script>').join('')});
  if(!files.includes(file))return r.fulfill({status:404});
  const body=require('node:child_process').execFileSync('git',['show',(process.env.GOTR_STRIKER_BASE||'03b5dd2e')+':'+file],{cwd:root,encoding:'utf8'});
  return r.fulfill({contentType:'text/javascript; charset=utf-8',body});
 });
 const rollback=await old.newPage();await rollback.goto(oldOrigin);
 const rewritten=await rollback.evaluate(async raw=>{
  localStorage.setItem('ringfighter-career-v1',raw);
  const old=new CareerProgress.CareerStore(localStorage);
  if(old.locked||old.error)throw Error(old.error);
  const out={wallet:old.wallet().coins,ledger:old.game().ledger,box:old.game().fairArcade,hammer:old.game().fairStriker};
  await old.withWrite(()=>old.rename('Rollback copy'));
  return {...out,raw:old.export()};
 },raw);
 assert.equal(rewritten.wallet,await coins(p));assert.deepEqual(rewritten.ledger,before.ledger);assert.deepEqual(rewritten.box,before.box);assert.deepEqual(rewritten.hammer,before.hammer);
 const latest=await browser.newContext();
 await latest.route(base+'**',r=>{
  const fn=new URL(r.request().url()).pathname.slice(1);
  if(!fn)return r.fulfill({contentType:'text/html; charset=utf-8',body:files.map(f=>'<script src="/'+f+'"></script>').join('')});
  if(!files.includes(fn))return r.fulfill({status:404});
  return r.fulfill({contentType:'text/javascript; charset=utf-8',body:fs.readFileSync(path.join(root,fn),'utf8')});
 });
 const reopen=await latest.newPage();await reopen.goto(base);
 const returned=await reopen.evaluate(raw=>{localStorage.setItem('ringfighter-career-v1',raw);const d=new CareerProgress.CareerStore(localStorage);return {error:d.error,name:d.current()?.name,coins:d.wallet().coins,ledger:d.game()?.ledger,box:d.game()?.fairArcade,hammer:d.game()?.fairStriker};},rewritten.raw);
 assert.equal(returned.error,'');assert.equal(returned.name,'Rollback copy');assert.equal(returned.coins,rewritten.wallet);
 assert.deepEqual(returned.ledger,before.ledger);assert.deepEqual(returned.box,previous);assert.deepEqual(returned.hammer,before.hammer);
 assert.deepEqual(errors,[]);
 console.log({portrait:[393,852],result,webErrors:errors.length});
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
