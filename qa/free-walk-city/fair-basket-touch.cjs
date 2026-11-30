'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
const root=process.argv[2]||'/tmp/fair-basket-proof';
(async()=>{
 fs.mkdirSync(root,{recursive:true});
 const service=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const host='http://127.0.0.1:'+service.address().port;
 const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('**/basket-local.html',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#170d17;height:100%;}main{height:100%;padding:9px;box-sizing:border-box}</style><link rel="stylesheet" href="/adventure/free-walk/fair-basket-game.css"><main id="overlay"></main><script src="/assets/vendor/three.min.js"></script><script src="/adventure/free-walk/fair-basket-game.js"></script><script>
   window.finishes=[];window.exits=[];window.start=lang=>window.current=FairBasketGame.open({parent:document.getElementById('overlay'),lang,onFinish:x=>finishes.push(x),onExit:x=>exits.push(x)});start('en');
   </script>`}));
  await page.goto(host+'/basket-local.html');
  await page.locator('.fb-stage canvas').waitFor();
  await page.waitForTimeout(230);
  await page.screenshot({path:root+'/basket-pregame.png'});
  const box=await page.locator('.fb-stage').boundingBox();
  const size=await page.locator('.fb-stage').evaluate(e=>[e.clientWidth,e.clientHeight]);
  const client=await page.context().newCDPSession(page);
  const snapshot=()=>page.evaluate(()=>current.snapshot());
  const pre=await snapshot();assert.ok(pre.renderStats.calls>0&&pre.renderStats.calls<115);assert.ok(pre.renderStats.textures<=8);console.log('prefire WebGL budget '+JSON.stringify(pre.renderStats));
  async function dragTo(a,p,n){
    const from=await snapshot(),dx=(a-from.aim)*size[0]*.34,dy=(p-from.pull)*Math.max(96,size[1]*.34);
    assert.ok(Math.hypot(dx,dy)>8);
    const x=box.x+box.width*.50,y=box.y+box.height*.49;
    const point=(x,y)=>[{x,y,id:1}];
    const touch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
    await touch('touchStart',point(x,y));for(let k=1;k<=4;k++)await touch('touchMove',point(x+k*dx/4,y+k*dy/4));await touch('touchEnd',[]);
    if(n===1){await page.waitForTimeout(405);await page.screenshot({path:root+'/basket-first-arc.png'});}
    await page.waitForFunction(n=>current.snapshot().throws===n,n,{timeout:10000});
  }
  await dragTo(-.635,.19,1);
  assert.equal((await snapshot()).score,1);
  // Tap the explicit Throw button from the same aim; do not spend or reward a duplicate point.
  await page.getByRole('button',{name:'Throw',exact:true}).tap();
  await page.waitForFunction(()=>current.snapshot().throws===2);
  assert.equal((await snapshot()).score,1);
  await dragTo(1,0,3);assert.equal((await snapshot()).score,1);
  await dragTo(0,.48,4);assert.equal((await snapshot()).score,2);
  await dragTo(.665,.775,5);assert.equal((await snapshot()).score,3);
  await page.screenshot({path:root+'/basket-win.png'});
  assert.deepEqual(await page.evaluate(()=>finishes),[{id:'basket-toss',won:true,score:3,throws:5}]);
  await page.getByRole('button',{name:'Back to the fair',exact:true}).tap();
  assert.deepEqual(await page.evaluate(()=>exits),[{id:'basket-toss',won:true,score:3,throws:5}]);
  await page.evaluate(()=>start('he'));
  assert.equal(await page.locator('.fair-basket').getAttribute('dir'),'ltr');
  assert.equal(await page.locator('h2').getAttribute('dir'),'auto');
  assert.equal(await page.locator('h2').textContent(),'קליעה לשלושה סלים');
  await page.screenshot({path:root+'/basket-he.png'});
  await page.getByRole('button',{name:'יציאה מהביתן',exact:true}).tap();
  assert.equal(await page.evaluate(()=>finishes.length),1,'early exit must not issue a result');
  assert.equal(await page.evaluate(()=>exits[1]),null);
  await page.evaluate(()=>start('en'));
  await page.locator('.fair-basket').focus();
  for(let i=0;i<20;i++)await page.keyboard.press('ArrowRight');
  for(let i=0;i<5;i++){
   await page.keyboard.press('Space');
   await page.waitForFunction(n=>current.snapshot().throws===n,i+1,{timeout:10000});
  }
  assert.deepEqual(await page.evaluate(()=>finishes[1]),{id:'basket-toss',won:false,score:0,throws:5});
  await page.getByRole('button',{name:'Back to the fair',exact:true}).tap();
  await page.evaluate(()=>start('en'));
  await page.getByRole('button',{name:'Throw',exact:true}).tap();
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForTimeout(2300);
  assert.ok((await snapshot()).inFlight);assert.equal((await snapshot()).throws,0);
  await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForFunction(()=>current.snapshot().throws===1);
  assert.equal((await snapshot()).score,1);
  await page.evaluate(()=>current.dispose());
  await page.setViewportSize({width:852,height:393});
  await page.evaluate(()=>start('ru'));
  await page.locator('.fb-stage canvas').waitFor();await page.waitForTimeout(200);
  await page.screenshot({path:root+'/basket-ru-landscape.png'});
  await page.evaluate(()=>current.dispose());
  assert.equal(await page.locator('.fair-basket').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS 393×852 native touch: retained first basket, duplicate + miss, all three on fifth release, exactly one result; keyboard loss, RTL and landscape verified');
 }finally{await browser.close();service.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
