'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const repo = process.env.GOTR_REPO || path.resolve(__dirname,'../..');
const content = `<!doctype html><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link href="/adventure/free-walk/free-walk.css" rel="stylesheet"><link href="/journal-book.css" rel="stylesheet"><div class="free-walk" style="position:fixed;inset:0"><button id="map">Map</button></div><script src="/adventure/free-walk/city-mystery.js"></script><script>
const langCode=new URL(location.href).searchParams.get('lang');
const R={d:document.querySelector('.free-walk'),opts:{},s:{x:0,z:0}};
localStorage.setItem('gotr.mystery.otto-visited.v1.qa','1');
localStorage.setItem('gotr.mystery.v2.qa',JSON.stringify({found:['father_letter','medal','trophy','trophy_tag']}));
let maps=0;
document.querySelector('#map').onclick=()=>maps++;
const j=CityMystery.mount({R,lang:()=>langCode,pause:()=>{},complete:()=>true,profile:'qa'});
j.bind({targets:{market_stall:{x:0,z:0},ottoshop:{x:15,z:15},trophy_buyer:{x:50,z:50},...Object.fromEntries(Object.values(CityMystery.rows).map((r,i)=>[r.location,{x:20*i,z:0}]))},grid:{allowed:()=>true},blocked:()=>false});
const a=j.anchors.trophy_end; R.s={x:a.x,z:a.z}; j.tick();
window.qa=()=>({maps,position:{...R.s},open:R.mysteryOpen,state:localStorage.getItem('gotr.mystery.v2.qa')});
</script>`;
const server=http.createServer((q,r)=>{
 const u=new URL(q.url,'http://localhost');
 if(u.pathname==='/'){r.setHeader('content-type','text/html');r.end(content);return}
 const file=path.join(repo,u.pathname);
 const type={'.css':'text/css','.js':'application/javascript','.webp':'image/webp','.svg':'image/svg+xml'};
 try {r.setHeader('content-type',type[path.extname(file)]||'application/octet-stream');r.end(fs.readFileSync(file));} catch {r.statusCode=404;r.end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE||'/usr/bin/chromium',args:['--no-sandbox']});
 try{

 for(const [width,height,lang] of [[393,852,'en'],[320,568,'he'],[320,568,'ru']]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/?lang='+lang);
  const before=await page.evaluate(()=>qa());
  await page.locator('[data-cm-journal]').tap();
  const prev=page.locator('[data-cm-page-turn=prev]'), next=page.locator('[data-cm-page-turn=next]'), count=page.locator('.cm-book-count');
  const left=page.locator('[data-cm-tab=index]'), close=page.locator('[data-cm-close]');
  const labels={en:['Previous page','Next page'],he:['העמוד הקודם','העמוד הבא'],ru:['Предыдущая страница','Следующая страница']}[lang];
  assert.equal(await count.textContent(),'01 / 04');
  assert.equal(await prev.isDisabled(),true);
  assert.equal(await prev.isVisible(),false);
  assert.equal(await next.getAttribute('aria-label'),labels[1]);
  await next.tap();
  assert.equal(await count.textContent(),'02 / 04');
  assert.equal(await prev.getAttribute('aria-label'),labels[0]);
  assert.equal(await next.evaluate(el=>document.activeElement===el),true);
  const layout=await count.evaluate(el=>{
    const rect=e=>e.getBoundingClientRect().toJSON(),panel=el.closest('[data-cm-panel]'),p=rect(panel);
    return {p,left:rect(panel.querySelector('[data-cm-page-turn=prev]')),right:rect(panel.querySelector('[data-cm-page-turn=next]')),count:rect(el),actions:rect(panel.querySelector('.cm-book-controls'))};
  });
  for(const r of [layout.left,layout.right]){
   assert.ok(r.width>=44&&r.height>=44&&r.left>=layout.p.left&&r.right<=layout.p.right&&r.bottom<=layout.p.bottom,JSON.stringify(layout));
   assert.ok(layout.actions.bottom<=r.top,JSON.stringify(layout));
  }
  assert.ok(layout.left.right<layout.count.left&&layout.count.right<layout.right.left,JSON.stringify(layout));
  await page.keyboard.press('Enter');
  assert.equal(await count.textContent(),'03 / 04');
  assert.equal(await next.isEnabled(),true);
  await prev.tap();
  assert.equal(await count.textContent(),'02 / 04');
  // Existing finger swipe beginning over the inline Clues / Notes action.
  const btn=await left.boundingBox(),stream=await page.context().newCDPSession(page);
  const x=Math.round(btn.x+btn.width/2),y=Math.round(btn.y+btn.height/2);
  await stream.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
  for(let k=1;k<=5;k++)await stream.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-16*k,y:y+1,id:1}]});
  await stream.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await count.textContent(),'03 / 04');
  await next.tap();
  assert.equal(await page.locator('[data-cm-father=yes] [data-cm-clue=father_letter]').isVisible(),true);
  assert.equal(await count.textContent(),'04 / 04');
  assert.equal(await next.isVisible(),false);
  assert.equal(await prev.isVisible(),true);
  assert.equal(await prev.textContent(),'←');
  const letter=await prev.evaluate(el=>{
   const rect=e=>e.getBoundingClientRect().toJSON(),p=el.closest('[data-cm-panel]');
   return { arrow:rect(el), back:rect(p.querySelector('[data-cm-continue-walk]')), panel:rect(p) };
  });
  assert.ok(letter.arrow.width>=44&&letter.arrow.height>=44&&letter.arrow.left>=letter.back.right&&letter.arrow.bottom<=letter.panel.bottom,JSON.stringify(letter));
  await prev.tap();
  assert.equal(await page.locator('[data-cm-clue=medal]').isVisible(),true);
  await left.tap();
  assert.equal(await page.locator('[data-cm-goto]').count(),4);
  assert.equal(await next.count(),0);
  await close.tap();
  assert.equal(await page.locator('[data-cm-panel]').isVisible(),false);
  assert.deepEqual(await page.evaluate(()=>{const q=qa();return {maps:q.maps,position:q.position,state:q.state};}),{maps:before.maps,position:before.position,state:before.state});
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height,lang,'actual touch, key, swipe, boundaries and unchanged notebook/save');
  await page.close();
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
