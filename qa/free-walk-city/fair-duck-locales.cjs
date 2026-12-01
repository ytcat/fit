'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
(async()=>{
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  const base='http://127.0.0.1:'+s.address().port+'/';
  await p.route('**/duck-locale-fixture',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{background:#18282d;margin:8px}</style><link rel="stylesheet" href="./adventure/free-walk/fair-duck-game.css"><main></main><script src="./adventure/free-walk/fair-duck-game.js"></script>'}));
  await p.goto(base+'duck-locale-fixture');
  for(const [lang,title,tag] of [['en','Duck Targets','Tag'],['he','מטרות ברווזים','סימון'],['ru','Уточки','Метка']]){
   await p.evaluate(l=>{window.sample?.dispose();window.sample=FairDuckGame.open({parent:document.querySelector('main'),lang:l});},lang);
   const heading=p.getByRole('heading',{name:title,exact:true}),button=p.getByRole('button',{name:tag,exact:true});
   assert.ok(await heading.isVisible());await button.focus();
   assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.fd-shell')).direction),'ltr');
   const at=await button.boundingBox();assert.ok(at.height>=44&&at.y+at.height<852);
   await p.waitForFunction(()=>document.querySelector('.fd-tag').classList.contains('fd-ready'));
   await p.keyboard.press('Space');
   assert.equal(await p.locator('.fd-shell').getAttribute('data-score'),'1');
   if(process.env.OUT)await p.screenshot({path:process.env.OUT+'/locale-'+lang+'.png'});
  }
  assert.equal(await p.evaluate(()=>{sample.exit();return document.querySelector('.fd-shell');}),null);
  console.log('PASS locale headings and keyboard score in EN, HE and RU; LTR and mobile viewport.');
 }finally{await b.close();s.closeAllConnections();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
