const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const base=path.resolve(process.argv[2]||path.join(__dirname,'..')),runtime=path.resolve(process.argv[3]||base),mode=process.argv[4]||'candidate';
const A=require(path.resolve(base,'adventure-progress.js')),SF=require(path.resolve(base,'adventure/story-flow.js')),C=require(path.resolve(base,'adventure/free-walk/free-walk-core.js'));
const {CareerStore}=require(path.resolve(base,'career-progress.js'));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function scenario(kind){
 const storage={v:new Map(),getItem(k){return this.v.get(k)||null},setItem(k,v){this.v.set(k,v)},removeItem(k){this.v.delete(k)}};
 const store=new CareerStore(storage);store.create('Arrival test',false,'lion',true);
 const nodes=[],plays=[],opens=[],checkpoints=[],unhandled=[];
 const node=()=>({children:[],open:false,disabled:false,style:{},dataset:{},classList:{remove(){},add(){},toggle(){}},remove(){this.removed=true;this.open=false},addEventListener(){},showModal(){this.open=true},close(){this.open=false},append(...xs){this.children.push(...xs);if(this===body)nodes.push(...xs)},setAttribute(){}});
 const body=node();const panel=()=>nodes.find(n=>n.className==='game-dialog sf-fair-walk-retry'&&n.open);
 const walk=()=>A.dreamDone(store.game(),'dream_arrival')&&!A.dreamDone(store.game(),'dream_gym_talk')?{step:'dream_gym_talk',...C.walkFor('dream_gym_talk'),record:record}:null;
 let record=null,ready=kind==='healthy'?0:kind==='once'?1:2,scene=null,finish=null,menus=0;
 const F={available:()=>kind!=='unsupported',get playing(){return !!record},storyWalk:walk,open:async o=>{opens.push(o);if(ready-- > 0)return false;record={phase:'walk',open:true};return true;}};
 const S={sceneIds:['dream_opening','dream_gym_talk'],get playing(){return scene},play(id,o){plays.push(id);scene=id;finish=()=>{scene=null;return o.onDone({id,skipped:true});};return true}};
 const document={body,createElement:node,getElementById:()=>null,querySelector:s=>s==='dialog.sf-fair-walk-retry[open]'?panel():null,querySelectorAll:()=>[],documentElement:{dir:'ltr'}};
 const w={AdventureProgress:A,StoryFlow:SF,FreeWalkCore:C,app:{lang:'en',engine:{}},dispatchEvent(){},ringfighterGame:{store,apply(){},close(){},home(){},open(){}},StoryScenes:S,FreeWalk:F,GameMainMenu:{returnToMainMenu(){menus++}},gotrBoot:{adventure(){},checkpoint(v){checkpoints.push(v)}}};
 const context=vm.createContext({window:w,document,localStorage:storage,navigator:{userAgent:'Chromium',maxTouchPoints:1},console,setTimeout,clearTimeout,requestAnimationFrame:f=>setTimeout(f,0),CustomEvent:class{}});
 vm.runInContext(fs.readFileSync(path.join(runtime,'adventure/oldtown.js'),'utf8'),context);
 const OT=w.AdventureOldTown,ctx={store};
 const key='gotr.adv.arrival-retry.'+store.current().id;
 if(kind==='legacy'){
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  assert.equal(walk()?.step,'dream_gym_talk');assert.equal(walk()?.record,null);
  assert.equal(storage.getItem(key),null);
  if(mode!=='baseline')assert.equal(OT.resumeFreshArrival(),false,'ordinary Continue with no walk record may not replace the saved street position');
  assert.equal(opens.length,0);assert.deepEqual(plays,[]);console.log(mode,'legacy Continue remains ordinary');return;
 }
 await OT.launch(ctx,'dream_arrival');assert.deepEqual(plays,['dream_opening']);
 const before=store.wallet().coins; await finish();await delay(220);
 const snapshot={kind,plays:[...plays],opens:JSON.parse(JSON.stringify(opens)),arrival:A.dreamDone(store.game(),'dream_arrival'),gym:A.dreamDone(store.game(),'dream_gym_talk'),coins:store.wallet().coins,retry:!!panel(),walk:!!record};
 assert.equal(snapshot.arrival,true);assert.equal(snapshot.gym,false);assert.equal(snapshot.coins,before);
 console.log(mode,JSON.stringify(snapshot));
 if(kind==='unsupported'){assert.deepEqual(plays,['dream_opening','dream_gym_talk']);assert.equal(opens.length,0);assert.equal(storage.getItem(key),null);return;}
 if(kind==='healthy'||kind==='once'){assert.deepEqual(plays,['dream_opening']);assert.ok(record);assert.equal(opens.length,kind==='healthy'?1:2);assert.equal(panel(),undefined);assert.equal(storage.getItem(key),null);return;}
 assert.equal(opens.length,2);
 if(mode==='baseline'){assert.deepEqual(plays,['dream_opening','dream_gym_talk']);assert.equal(panel(),undefined);return;}
 assert.deepEqual(plays,['dream_opening']);assert.ok(panel());assert.equal(record,null);assert.equal(checkpoints.at(-1),'arrival');assert.equal(storage.getItem(key),'1');
 if(kind==='menu'||kind==='reload'){
  await panel().children[3].onclick();assert.equal(menus,1);assert.equal(panel(),undefined);
  if(kind==='reload')vm.runInContext(fs.readFileSync(path.join(runtime,'adventure/oldtown.js'),'utf8'),context);
  assert.equal(w.AdventureOldTown.resumeFreshArrival(),true);await delay(220);assert.equal(w.AdventureOldTown.resumeFreshArrival(),false);
 }
 else await panel().children[2].onclick();
 assert.ok(record);assert.equal(panel(),undefined);assert.equal(opens.at(-1).arrivalStart,true);assert.equal(opens.at(-1).walk,'dream_gym_talk');assert.equal(storage.getItem(key),null);
 assert.deepEqual(plays,['dream_opening']);assert.equal(A.dreamDone(store.game(),'dream_gym_talk'),false);assert.equal(store.wallet().coins,before);
 console.log(mode,'retry control',JSON.stringify({kind,opens:opens.length,last:opens.at(-1),walk:!!record,coins:store.wallet().coins}));
}
(async()=>{for(const kind of ['legacy','fault','healthy','once','unsupported','menu','reload'])await scenario(kind);console.log('SOURCE PASS')})().catch(e=>{console.error(e);process.exitCode=1});

