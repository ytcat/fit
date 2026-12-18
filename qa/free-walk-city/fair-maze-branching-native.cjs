'use strict';
// Real paid entry and native touch throughout the maze. Only the temporary profile's initial street save is seeded.
// The test drives rendered gameplay's fixed steps without city drawing, so browser/CDP overhead does not spend the player's timer.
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
   const probe=`window.mazeCameraQA={stepped:false,tick(n){let ms=this.ms||performance.now();for(let k=0;k<n;k++){if(this.epoch!=null)this.epoch+=1000/60;step(1/60,ms+=1000/60,false);}this.ms=ms;},
     plan(which){
      const R=run,T=R.town,g=T.grid,S=T.S,goal=T.map.layout.fairMaze[which];
      const stride=.16, x0=R.s.x,z0=R.s.z,k=(i,j)=>i+':'+j;
      const q=[[0,0]],prev=new Map([[k(0,0),null]]);
      const point=(i,j)=>({x:x0+i*stride,z:z0+j*stride});
      const free=(x,z)=>g.allowed(x,z)&&R.maze.allowed(x,z)&&!T.blocked(x,z);
      function pass({x,z}){
        return free(x,z)&&[[.043,0],[-.043,0],[0,.043],[0,-.043]].every(([dx,dz])=>free(x+dx,z+dz));
      }
      let found=null;
      for(const [i,j] of q){
       const p=point(i,j);
       const end=which==='exit'?p.x<(T.map.layout.fairMaze.bounds.x0-.19)*S&&Math.abs(p.z-goal.z*S)<.16*S:Math.hypot(p.x-goal.x*S,p.z-goal.z*S)<.17*S;
       if(end){found=[i,j];break;}
       for(const [a,b] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]){
        if(prev.has(k(a,b)))continue;
        if(pass(point(a,b))&&pass(point((i+a)*.5,(j+b)*.5))){q.push([a,b]);prev.set(k(a,b),[i,j]);}
       }
       if(q.length>80000)break;
      }
      if(!found)return [];
      const out=[];for(let v=found;v&&k(...v)!==k(0,0);v=prev.get(k(...v)))out.push(v);
      out.reverse();
      const ans=[];
      for(let i=0;i<out.length;i++){
       const current=out[i], prevPt=out[i-1]||[0,0],next=out[i+1];
       if(!next||current[0]-prevPt[0]!==next[0]-current[0]||current[1]-prevPt[1]!==next[1]-current[1])ans.push(point(...current));
      }
      return ans;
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
  await p.evaluate(()=>{const now=Date.now.bind(Date);mazeCameraQA.epoch=now();Date.now=()=>Math.floor(mazeCameraQA.epoch);});
  near(first.yaw,-Math.PI/2);near(first.camPitch,1.12);
  let ticks=0,gestures=0;
  async function reach(which){
   const path=await p.evaluate(which=>mazeCameraQA.plan(which),which);console.log(which,path.length);
   assert.ok(path.length>0,'a real raster route exists for '+which);
   for(const target of path){
    const clockBefore=ticks;
    if(which==='exit'&&!(await p.locator('.fw-maze-active').isVisible()))break;
    let here=(await snap()).s,gap=Math.hypot(target.x-here.x,target.z-here.z);
    if(gap<.085)continue;
    // Each corrective pulse starts from rest. This follows the same stick
    // path as a human lifting the thumb to make a tight right-angle turn.
    const major=Math.abs(target.x-here.x)>Math.abs(target.z-here.z)?'x':'z';
    let nudge=0;
    for(let correction=0;correction<38&&gap>=.085;correction++){
     let dx=target.x-here.x,dz=target.z-here.z;
     if(nudge===0){
      if(major==='x'&&Math.abs(dz)>.075&&Math.abs(dx)>.36)dx=0;
      if(major==='z'&&Math.abs(dx)>.075&&Math.abs(dz)>.36)dz=0;
     }
     if(nudge>2&&gap>.15){
       const angle=[0,.33,-.33,.64,-.64,1.0,-1.0][nudge%7],c=Math.cos(angle),s=Math.sin(angle);
       [dx,dz]=[dx*c-dz*s,dx*s+dz*c];
     }
     const span=Math.hypot(dx,dz),gain=span>.55?45:span>.22?32:29;
     const steps=span>.55?Math.min(132,Math.floor((span-.13)*18)+10):span>.34?11:span>.22?8:span>.145?6:4;
     if(span<.026)break;
     await touch('touchStart',[{x,y,id:1}]);gestures++;
     await touch('touchMove',[{x:x+gain*dz/span,y:y-gain*dx/span,id:1}]);
     await frames(steps);
     await touch('touchEnd',[]);const brake=span>.55?4:span>.22?3:2;await frames(brake);ticks+=steps+brake;
     const current=await snap();
     if(which==='exit'&&!current.mazeActive&&!(await p.locator('.fw-maze-active').isVisible()))break;
     const old=gap;here=current.s;gap=Math.hypot(target.x-here.x,target.z-here.z);
     nudge=old-gap<.008?nudge+1:0;
    }
    if(which==='exit'&&!(await p.locator('.fw-maze-active').isVisible()))break;
    if(ticks-clockBefore>270)console.log('Slow corner',target,((ticks-clockBefore)/60).toFixed(2),gap);
    if(!(gap<.22)) {
      const status=await p.evaluate(()=>({active:!!document.querySelector('.fw-maze-active'),hud:document.querySelector('.fw-maze')?.innerText,engine:FreeWalk.snapshot().s,path:mazeCameraQA.plan('checkpoint')}));
      assert.fail(JSON.stringify({which,target,here,gap,gestures,ticks,status}));
    }
   }
  }
  await reach('checkpoint');
  await p.getByText('Checkpoint found. Find the exit!',{exact:true}).waitFor({timeout:12000});
  assert.equal(await wallet(),coins-5,'checkpoint alone does not award any coins');
  console.log('Checkpoint with '+(ticks/60).toFixed(2)+' simulated seconds');
  await reach('exit');
  console.log(JSON.stringify({phase:'exit attempted',ticks,gestures,position:(await snap()).s,hud:await p.locator('.fw-maze').innerText(),coins:await wallet()}));
  await p.getByText('Escaped! You won 15 coins.',{exact:true}).waitFor({timeout:12000});
  assert.equal(await wallet(),coins+10);
  assert.ok(ticks/60<90,'physical input route fits the paid 90 seconds');
  const receipts=await p.evaluate(()=>{const game=ringfighterGame.store.game();return {attempt:game.fairMaze,ledger:game.ledger.filter(x=>x.id.startsWith('fair-maze:'))};});
  assert.equal(receipts.attempt.state,'won');assert.equal(receipts.attempt.checkpoint,true);
  assert.deepEqual(receipts.ledger.map(x=>[x.id,x.type,x.coins]),[
    ['fair-maze:'+receipts.attempt.id+':entry','spend',-5],['fair-maze:'+receipts.attempt.id+':prize','earn',15]
  ]);
  console.log(JSON.stringify({gestures,walkSeconds:ticks/60,before:coins,after:await wallet(),state:receipts.attempt.state,receipts:receipts.ledger.map(x=>[x.type,x.coins])}));
  assert.deepEqual(errors,[]);
 }finally{await b.close();server?.closeAllConnections();server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
