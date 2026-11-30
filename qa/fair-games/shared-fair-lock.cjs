'use strict';
// Exercise browser Web Locks and the real career wallet on disposable profiles.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),old='bca13cb6efb99819433bfaff5cf42e5f3c9d7acc';
const files=['adventure-progress.js','adventure/fair-maze-domain.js','game-domain.js','career-progress.js'];
const setup=async(ctx,url,rollback=false)=>ctx.route(url+'**',r=>{
 const p=new URL(r.request().url()).pathname.slice(1);
 if(!p){const all=rollback?files:[...files.slice(0,2),'adventure/fair-arcade-domain.js',...files.slice(2)];
  return r.fulfill({contentType:'text/html',body:all.map(f=>'<script src="/'+f+'"></script>').join('')+'<script>window.db=new CareerProgress.CareerStore(localStorage);</script>'});}
 const data=rollback?cp.execFileSync('git',['show',old+':'+p],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,p),'utf8');
 return r.fulfill({contentType:'text/javascript',body:data});
});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--disable-gpu']});
 try{
  const ctx=await browser.newContext(),url='http://127.0.0.1:9923/';await setup(ctx,url);
  const mk=async()=>{const p=await ctx.newPage();await p.goto(url);return p;};
  const a=await mk();
  const profiles=await a.evaluate(async()=>{
   const p=await db.withWrite(()=>db.create('First')),q=await db.withWrite(()=>db.create('Second'));
   for(const x of [p,q])for(let i=0;i<5;i++)await db.awardAsync({id:x.id+'-a-'+i,profileId:x.id,species:'lion',mode:'rope',seconds:60,jumps:98});
   await db.withWrite(()=>db.select(p.id));return [p.id,q.id];
  });
  const select=(tab,id)=>tab.evaluate(id=>db.withWrite(()=>db.select(id)),id);
  const b=await mk(),c=await mk();await select(b,profiles[0]);await select(c,profiles[1]);
  const go=(page,profile,type,id,move,extra={})=>page.evaluate(async({profile,type,id,move,extra})=>{
   if(move==='start'){
     window.release=await (type==='fair-maze'?db.mazeLease(profile):db.fairLease(profile));
     if(!release)return {ok:false,occupied:true};
   }
   const q=await db.actionAsync({type,profile,id,owner:id+'-owner',gameId:'boxing-machine',move,...extra,...(move==='start'?{recover:true}:{})});
   if(!q.ok&&move==='start'||q.attempt?.state&&q.attempt.state!=='active'){window.release?.();window.release=null;}
   return q;
  },{profile,type,id,move,extra});
  const [p,q]=profiles, arc='fair-arcade', maze='fair-maze';
  const expectReleased=(tab,id)=>tab.waitForFunction(async id=>!(await navigator.locks.query()).held.some(k=>k.name==='ringfighter-fair-maze:'+id),id,{timeout:1300,polling:30});
  const wallet=page=>page.evaluate(()=>{db.refresh();return {coins:db.wallet().coins,g:db.game()};});
  const initial=(await wallet(a)).coins;
  assert.equal((await go(a,p,arc,'arcade-aaa','start')).ok,true);
  assert.equal((await go(b,p,maze,'maze-bbb','start')).occupied,true);
  assert.equal((await go(c,q,maze,'own-maze-ccc','start')).ok,true);
  assert.equal((await wallet(a)).coins,initial-5);
  await a.close(); // document release frees the shared lock before persisted timeout
  await expectReleased(b,p);
  assert.equal(await b.evaluate(()=>db.current().id),p);
  const resumedMaze=await go(b,p,maze,'maze-ddd','start');assert.equal(resumedMaze.ok,true,JSON.stringify(resumedMaze));
  let state=await wallet(b);
  assert.equal(state.coins,initial-10);
  assert.equal(state.g.fairArcade.state,'forfeit');
  const d=await mk();await select(d,p);
  assert.equal((await go(d,p,arc,'arcade-eee','start')).occupied,true);
  assert.equal((await wallet(d)).coins,initial-10);
  await b.reload();await expectReleased(d,p);
  const resumedArc=await go(d,p,arc,'arcade-fff','start');assert.equal(resumedArc.ok,true,JSON.stringify(resumedArc));
  state=await wallet(d);assert.equal(state.g.fairMaze.state,'forfeit');
  const win=await go(d,p,arc,'arcade-fff','finish',{score:1500,tries:3});
  assert.equal(win.attempt.state,'won');state=await wallet(d);
  assert.equal(state.coins,initial);
  assert.equal(state.g.ledger.filter(x=>x.rule==='fair-arcade-v1'&&x.type==='earn').length,1);
  assert.equal((await go(d,p,arc,'arcade-fff','finish',{score:1500,tries:3})).ok,false,'cannot settle again without holder');
  const paid=await d.evaluate(()=>db.export()),legacy=await browser.newContext(),url2='http://127.0.0.1:9924/';
  await setup(legacy,url2,true);const copy=await legacy.newPage();await copy.goto(url2);
  const restored=await copy.evaluate(async({paid,p})=>{
   localStorage.setItem(db.key,paid);
   const prev=new CareerProgress.CareerStore(localStorage);
   if(prev.locked)throw Error(prev.error);
   await prev.withWrite(()=>prev.select(p));
   const reread=new CareerProgress.CareerStore(localStorage);
   return {coins:reread.wallet().coins,g:reread.game()};
  },{paid,p});
  assert.equal(restored.coins,state.coins);assert.deepEqual(restored.g.ledger,state.g.ledger);assert.deepEqual(restored.g.fairArcade,state.g.fairArcade);
  console.log('PASS real Web Locks: both game orders, closed tab and reload immediately, no second fee, independent save, and paid 2.08 copied rollback.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
