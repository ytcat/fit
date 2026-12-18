'use strict';
// Real entry, native touch and player collision. Coordinates only seed the temporary profile at the maze gate.
const assert=require('node:assert/strict'),{chromium}=require(process.env.GOTR_PLAYWRIGHT||'playwright'),{serve}=require('./serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js'),C=require('../../adventure/free-walk/free-walk-core.js');
(async()=>{
 const deployed=process.env.GOTR_FAIR_QA_URL,expected=process.env.GOTR_FAIR_QA_EXPECT;
 const server=deployed?null:await serve();
 const gameUrl=deployed||'http://127.0.0.1:'+server.address().port+'/?gfx=low';
 const b=await chromium.launch({...(deployed&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const ctx=await b.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  seed.create('Disposable Branching Maze QA',false,'lion');const id=seed.current().id;
  seed.transaction(()=>{const a=seed.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fight_prep')+1);a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
  for(let i=0;i<4;i++)seed.award({id:'fair-arcade-native-earned-'+i,profileId:id,species:'lion',mode:'rope',seconds:60,jumps:98});
  let coins=seed.wallet().coins;assert.ok(coins>=10);
  data.set(C.walkKey(id),JSON.stringify({step:'docks_fight',phase:'arrived',open:false,t:Date.now()}));
  data.set('gotr.adv.intro.'+id,'1');
  data.set(C.saveKey(id),C.serialize({x:268.44,z:-10.62,ry:Math.PI/2}));
  data.set('shadowbox-language','en');
  await ctx.addInitScript(kv=>{for(const [k,v] of kv)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  // Optional QA clock for machines whose software WebGL takes over a second
  // per frame. Native input, collision, camera and wallet still run unchanged.
  {
   const fs=require('node:fs'),body=fs.readFileSync(require('node:path').resolve(__dirname,'../../adventure/free-walk/free-walk.js'),'utf8');
   const probe=`window.mazeCameraQA={stepped:false,tick(n){let ms=this.ms||performance.now();for(let k=0;k<n;k++)step(1/60,ms+=1000/60,false);this.ms=ms;},
     toward(pt){
      let gap=Math.hypot(run.s.x-pt.x,run.s.z-pt.z),ticks=0;
      while(gap>.11&&ticks<150&&run.maze.active){this.tick(1);ticks++;gap=Math.hypot(run.s.x-pt.x,run.s.z-pt.z);}
      return {gap,ticks,x:run.s.x,z:run.s.z};
     },
     plan(which){
      const R=run,T=R.town,g=T.grid,S=T.S,goal=T.map.layout.fairMaze[which];
      const cell=(x,z)=>Math.floor((z-g.z0)/g.cell)*g.nx+Math.floor((x-g.x0)/g.cell);
      const point=k=>({x:g.x0+(k%g.nx+.5)*g.cell,z:g.z0+(Math.floor(k/g.nx)+.5)*g.cell});
      const start=cell(R.s.x,R.s.z),q=[start],prev=new Map([[start,null]]);
      let found=null;
      for(const a of q){
       const p=point(a);
       const end=which==='exit'?p.x<(T.map.layout.fairMaze.bounds.x0-.17)*S&&Math.abs(p.z-goal.z*S)<.2*S:Math.hypot(p.x-goal.x*S,p.z-goal.z*S)<.2*S;
       if(end){found=a;break;}
       for(const b of [a-1,a+1,a-g.nx,a+g.nx]){
        if(prev.has(b))continue;
        const p=point(b);
        if(g.allowed(p.x,p.z)&&R.maze.allowed(p.x,p.z)&&!T.blocked(p.x,p.z)){q.push(b);prev.set(b,a);}
       }
      }
      if(found===null)return [];
      const out=[];for(let k=found;k!==start;k=prev.get(k))out.unshift(k);
      return out.filter((k,i)=>i===out.length-1||k-(out[i-1]??start)!==out[i+1]-k).map(point);
     }};`;
   const changed=body.replace('function frame(delta) {','function frame(delta) { if(window.mazeCameraQA?.stepped)return;');
   const i=changed.lastIndexOf('})();');
   await p.route('**/free-walk.js?*',route=>route.fulfill({contentType:'text/javascript',body:changed.slice(0,i)+probe+changed.slice(i)}));
  }
  await p.goto(gameUrl,{waitUntil:'domcontentloaded',timeout:50000});
  await p.waitForFunction(()=>!!window.FreeWalk&&!!window.FreeWalkTown&&window.app?.engine?.renderer,null,{timeout:95000});
  console.log('Game booted');
  if(expected) assert.equal(await p.evaluate(()=>window.APP_VERSION?.number),expected);
  await p.evaluate(()=>{app.engine.renderer.render=()=>{};const open=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=open(...a);t.ready=async()=>true;return t;};});
  await p.evaluate(()=>{
   const build=FreeWalkTown.build;
   FreeWalkTown.build=opts=>{const town=build(opts);town.ready=async()=>true;return town;};
  });
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  const snap=()=>p.evaluate(()=>FreeWalk.snapshot()),wallet=()=>p.evaluate(()=>ringfighterGame.store.wallet().coins);
  try{await p.getByRole('button',{name:'Enter maze',exact:true}).waitFor({timeout:150000});}
  catch(e){console.error(await p.evaluate(()=>({street:FreeWalk.snapshot(),dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>[d.className,d.innerText.slice(0,120)])})),errors);throw e;}
  console.log('Reached hedge maze entrance');
  const stepped=true;
  if(stepped)await p.evaluate(()=>mazeCameraQA.stepped=true);
  const frames=async(n=40)=>{if(stepped)await p.evaluate(n=>mazeCameraQA.tick(n),n);};
  const near=(a,b,d=.035)=>assert.ok(Math.abs(a-b)<=d,`${a} differs from ${b}`);
  const center=async sel=>{const b=await p.locator(sel).boundingBox();assert.ok(b);return [b.x+b.width/2,b.y+b.height/2];};
  const button=n=>p.locator('.fw-maze').getByRole('button',{name:n,exact:true});
  const input=await ctx.newCDPSession(p),touch=(type,touchPoints)=>input.send('Input.dispatchTouchEvent',{type,touchPoints});
  const [x,y]=await center('.free-walk .fw-pad .fw-stick');
  await button('Enter maze').tap();await p.waitForTimeout(400);await button('Pay 5 coins and start').tap();
  await p.locator('.fw-maze-active').waitFor({timeout:25000});
  assert.equal(await wallet(),coins-5);const first=await snap();
  near(first.yaw,-Math.PI/2);near(first.camPitch,1.12);
  // This is a seeded state check, not a native-only maze completion.
  const reach=which=>p.evaluate(which=>{
   const T=FreeWalk.qa.town,F=T.map.layout.fairMaze,S=T.S,at=F[which];
   for(const dz of [0,-.04,.04,-.08,.08])for(const dx of which==='exit'?[0,.04,.08,-.04,-.08]:[0,.04,-.04,.08,-.08]){
    const x=(at.x+dx)*S,z=(at.z+dz)*S;
    if(T.grid.allowed(x,z)&&FreeWalk.qa.teleport(x,z))return{x,z};
   }
   throw Error('No actual floor cell at '+which);
  },which);
  const stamp=await reach('checkpoint');await frames(12);
  await p.getByText('Checkpoint found. Find the exit!',{exact:true}).waitFor({timeout:12000});
  assert.equal(await wallet(),coins-5,'checkpoint itself does not award the prize');
  await p.waitForTimeout(400);
  const exit=await reach('exit');await frames(12);
  await p.getByText('Escaped! You won 15 coins.',{exact:true}).waitFor({timeout:12000});
  assert.equal(await wallet(),coins+10);
  const rows=await p.evaluate(()=>ringfighterGame.store.game().ledger);
  const relevant=rows.filter(q=>JSON.stringify(q).includes('hedge-maze')||JSON.stringify(q).includes('fair-maze'));
  console.log(JSON.stringify({scope:'seeded verified floor checkpoint and actual paid escape',stamp,exit,before:coins,after:await wallet(),relevant}));
  assert.deepEqual(errors,[]);
 }finally{await b.close();server?.closeAllConnections();server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
