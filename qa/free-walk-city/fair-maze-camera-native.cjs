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
  seed.create('Disposable Maze Camera QA',false,'lion');const id=seed.current().id;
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
  if(process.env.GOTR_MAZE_STEP_CLOCK){
   const fs=require('node:fs'),body=fs.readFileSync(require('node:path').resolve(__dirname,'../../adventure/free-walk/free-walk.js'),'utf8');
   const probe=`window.mazeCameraQA={stepped:false,tick(n){let ms=this.ms||performance.now();for(let k=0;k<n;k++)step(1/60,ms+=1000/60,false);this.ms=ms;},hiddenLionHint(){
       const R=run,{x,z}=R.s,ground=R.groundY,T=R.town,b=T.map.layout.fairMaze.bounds,S=T.S;
       let found=null;
       for(let z=b.z0*S+.45;z<b.z1*S-.4&&!found;z+=.96)for(let x=b.x0*S+.45;x<b.x1*S-.4&&!found;x+=.96){
        if(!T.grid.allowed(x,z))continue;
        Object.assign(R.s,{x,z});R.groundY=T.grid.height(x,z);R.mazeSight=null;place(true);
        if(R.mazeSight?.hit)found={x,z,visible:!R.mazeLocator.hidden,heading:R.camYaw};
       }
       Object.assign(R.s,{x,z});R.groundY=ground;R.mazeSight=null;place(true);return found;
      },render(){run.e.renderer.render(run.town.scene,run.camera);}};`;
   const changed=body.replace('function frame(delta) {','function frame(delta) { if(window.mazeCameraQA?.stepped)return;');
   const i=changed.lastIndexOf('})();');
   await p.route('**/free-walk.js?*',route=>route.fulfill({contentType:'text/javascript',body:changed.slice(0,i)+probe+changed.slice(i)}));
  }
  await p.goto(gameUrl,{waitUntil:'domcontentloaded',timeout:50000});
  await p.waitForFunction(()=>!!window.FreeWalk&&!!window.FreeWalkTown&&window.app?.engine?.renderer,null,{timeout:95000});
  console.log('Game booted');
  if(expected) assert.equal(await p.evaluate(()=>window.APP_VERSION?.number),expected);
  if(process.env.GOTR_FAIR_INPUT_ONLY)await p.evaluate(()=>{app.engine.renderer.render=()=>{};const open=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=open(...a);t.ready=async()=>true;return t;};});
  if(process.env.GOTR_MAZE_STEP_CLOCK)await p.evaluate(()=>{
   const build=FreeWalkTown.build;
   FreeWalkTown.build=opts=>{const town=build(opts);town.ready=async()=>true;return town;};
  });
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  const snap=()=>p.evaluate(()=>FreeWalk.snapshot()),wallet=()=>p.evaluate(()=>ringfighterGame.store.wallet().coins);
  try{await p.getByRole('button',{name:'Enter maze',exact:true}).waitFor({timeout:150000});}
  catch(e){console.error(await p.evaluate(()=>({street:FreeWalk.snapshot(),dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>[d.className,d.innerText.slice(0,120)])})),errors);throw e;}
  console.log('Reached hedge maze entrance');
  const stepped=!!process.env.GOTR_MAZE_STEP_CLOCK;
  if(stepped)await p.evaluate(()=>mazeCameraQA.stepped=true);
  const frames=async(n=40)=>{if(stepped)await p.evaluate(n=>mazeCameraQA.tick(n),n);};
  const near=(a,b,d=.035)=>assert.ok(Math.abs(a-b)<=d,`${a} differs from ${b}`);
  const center=async sel=>{const b=await p.locator(sel).boundingBox();assert.ok(b);return [b.x+b.width/2,b.y+b.height/2];};
  const button=n=>p.locator('.fw-maze').getByRole('button',{name:n,exact:true});
  const input=await ctx.newCDPSession(p),touch=(type,touchPoints)=>input.send('Input.dispatchTouchEvent',{type,touchPoints});
  const drag=async (x,y,dx,dy,hold=300)=>{
    await touch('touchStart',[{x,y,id:1}]);await touch('touchMove',[{x:x+dx,y:y+dy,id:1}]);
    if(stepped)await frames(Math.round(hold/1000*60));else await p.waitForTimeout(hold);await touch('touchEnd',[]);
  };
  const pad='.free-walk .fw-pad .fw-stick',look='.free-walk .fw-look-pad';
  const plus=p.locator('.fw-zoom button').first(),minus=p.locator('.fw-zoom button').last();
  const s0=await snap();
  await plus.tap();await minus.tap();await minus.tap();await frames();
  let prior=await snap();
  await p.waitForFunction(z=>Math.abs(FreeWalk.snapshot().zoom-z)<.02,1.15);
  prior=await snap(); assert.ok(prior.zoom>s0.zoom+.10);
  assert.equal(prior.time,'night');
  const lookWasVisible=await p.locator(look).isVisible();
  await button('Enter maze').tap();await p.waitForTimeout(400);await button('Pay 5 coins and start').tap();
  await p.locator('.fw-maze-active').waitFor({timeout:25000});
  console.log('Paid attempt started');assert.equal(await wallet(),coins-5);
  assert.ok(await p.evaluate(()=>FreeWalk.qa.town.scene.getObjectByName('Maze local path fill')?.isPointLight));
  let first=await snap(); near(first.yaw,-Math.PI/2);near(first.camPitch,1.12);near(first.camDist,9.7);assert.ok(await plus.isVisible());assert.equal(await p.locator(look).isVisible(),false);
  // Corridor entry, running straight toward the first hedge. Let steady frames establish real displacement.
  const [x,y]=await center(pad);
  await drag(x,y,0,-33,1400);
  const walked=await snap();assert.ok(walked.s.x>first.s.x+.24, JSON.stringify({before:first.s,after:walked.s})); near(walked.s.z,first.s.z,.20);
  await drag(x,y,0,-33,1600);
  const atWall=await snap(),wall=await p.evaluate(s=>{const g=FreeWalk.qa.town.grid;return [.16,.30,.46,.64,.82,1,1.24].some(dx=>!g.allowed(s.x+dx,s.z));},atWall.s);
  assert.ok(wall,'player actually approached a blocked east hedge, x='+atWall.s.x);
  near(atWall.camDist,9.7);near(atWall.camPitch,1.12);near(atWall.yaw,first.yaw);
  await drag(310,280,57,81);
  await touch('touchStart',[{id:1,x:272,y:245},{id:2,x:329,y:325}]);await touch('touchMove',[{id:1,x:269,y:206},{id:2,x:370,y:389}]);await touch('touchEnd',[]);
  await p.keyboard.down('q');await p.waitForTimeout(300);await p.keyboard.up('q');await p.keyboard.press('Equal');await p.mouse.wheel(0,-300);
  const locked=await snap();near(locked.yaw,first.yaw);near(locked.camPitch,first.camPitch);near(locked.camDist,first.camDist);
  await plus.tap();await frames();await p.waitForFunction(()=>FreeWalk.snapshot().camDist<9);
  for(let n=0;n<4&&!(await plus.isDisabled());n++)await plus.tap();
  await frames();await p.waitForFunction(()=>FreeWalk.snapshot().camDist<7.46);assert.ok(await plus.isDisabled());
  near((await snap()).yaw,first.yaw);
  if(stepped){const hint=await p.evaluate(()=>mazeCameraQA.hiddenLionHint());assert.ok(hint?.visible,JSON.stringify(hint));console.log('At real hedge',hint);}
  for(let n=0;n<6&&!(await minus.isDisabled());n++)await minus.tap();
  await frames();await p.waitForFunction(()=>FreeWalk.snapshot().camDist>11.44);assert.ok(await minus.isDisabled());
  if(process.env.OUT){if(stepped)await p.evaluate(()=>mazeCameraQA.render());await p.screenshot({path:process.env.OUT+'/maze-camera-portrait.png'});}
  await button('Leave maze').tap();await p.waitForTimeout(400);await button('Leave and lose entry fee').tap();
  await p.locator('.fw-maze-active').waitFor({state:'hidden'});
  const returned=await snap();near(returned.zoom,prior.zoom);near(returned.headingTarget,prior.headingTarget);near(returned.cameraPitchTarget,prior.cameraPitchTarget);
  assert.equal(await p.evaluate(()=>!!FreeWalk.qa.town.scene.getObjectByName('Maze local path fill')),false);
  assert.ok(!(await p.locator('.fw-maze-locator').isVisible()),'the obstacle hint never persists outside');
  assert.equal(await p.locator(look).isVisible(),lookWasVisible);assert.equal(await wallet(),coins-5);
  await plus.tap();await frames();await p.waitForFunction(()=>Math.abs(FreeWalk.snapshot().zoom-1)<.03);
  assert.deepEqual(errors,[]);console.log('PASS paid maze: native phone movement to hedge; fixed camera, touch/pinch/keys/wheel ignored; bounded zoom buttons; town zoom restored.');
 }finally{await b.close();server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
