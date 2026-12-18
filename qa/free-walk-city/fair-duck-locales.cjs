'use strict';
const D=require('../../adventure/free-walk/fair-duck-game.js');
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
(async()=>{
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  const clock=Date.now();await p.clock.install({time:clock});await p.clock.pauseAt(clock+1000);
  const base='http://127.0.0.1:'+s.address().port+'/';
  await p.route('**/duck-locale-fixture',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#18282d;margin:8px}</style><link rel="stylesheet" href="./adventure/free-walk/fair-duck-game.css"><main></main><script src="./adventure/free-walk/fair-duck-game.js"></script>'}));
  await p.goto(base+'duck-locale-fixture');
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{...point,id:1}]:[]});
  for(const [lang,title,tag] of [['en','Duck Targets','Tag'],['he','מטרות ברווזים','סימון'],['ru','Уточки','Метка']]){
   await p.evaluate(l=>{window.sample?.dispose();window.sample=FairDuckGame.open({parent:document.querySelector('main'),lang:l});},lang);
   const heading=p.getByRole('heading',{name:title,exact:true}),button=p.getByRole('button',{name:tag,exact:true});
   assert.ok(await heading.isVisible());await button.focus();
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.fd-shell')).direction),'ltr');
   const at=await button.boundingBox();assert.ok(at.height>=44&&at.y+at.height<852);
   const firstCenter=Math.floor(D.duration(0)/2);
   await p.clock.runFor(firstCenter);
   assert.ok(await p.locator('.fd-tag.fd-ready').isVisible());
   await p.keyboard.press('Space');
   assert.equal(await p.locator('.fd-shell').getAttribute('data-score'),'1');
   await p.clock.runFor(D.duration(0)+D.GAP-firstCenter+Math.floor(D.duration(1)/2)); // second pass: the two cutouts approach in opposite directions
   assert.equal(await p.locator('.fd-shell').getAttribute('data-pass'),'1');
   const ducks=p.locator('.fd-duck:visible');assert.equal(await ducks.count(),2);
   assert.notEqual(await ducks.nth(0).getAttribute('data-outfit'),await ducks.nth(1).getAttribute('data-outfit'));
   const board=await p.locator('.fd-board').boundingBox(),second=await ducks.nth(1).boundingBox();
   assert.ok(second.width>=44&&second.height>=44&&await p.locator('.fd-toy').isVisible());
   const start={x:board.x+board.width*.35,y:board.y+board.height*.90},end={x:second.x+second.width/2,y:second.y+second.height/2};
   await touch('touchStart',start);await touch('touchMove',end);
   const cross=await p.locator('.fd-sight').boundingBox();
   assert.ok(Math.abs(cross.x+cross.width/2-end.x)<4&&Math.abs(cross.y+cross.height/2-end.y)<4);
   await touch('touchCancel');
   assert.equal(await p.locator('.fd-shell').getAttribute('data-score'),'1');
   await touch('touchStart',start);await touch('touchMove',end);await touch('touchEnd');
   assert.equal(await p.locator('.fd-shell').getAttribute('data-score'),'2');
   assert.equal(await ducks.count(),0,'a two-cutout pass still gives only one point');
   await touch('touchStart',start);await touch('touchMove',end);await touch('touchEnd');
   assert.equal(await p.locator('.fd-shell').getAttribute('data-score'),'2');
   if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/locale-'+lang+'.png'});
  }
  assert.equal(await p.evaluate(()=>{sample.exit();return document.querySelector('.fd-shell');}),null);
  console.log('PASS locales, keyboard timing, native touch drag/release/cancel, and one score per paired pass (393×852 Chromium).');
 }finally{await b.close();s.closeAllConnections();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
