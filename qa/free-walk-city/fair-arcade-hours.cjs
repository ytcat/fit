'use strict';
const assert=require('node:assert/strict');
global.THREE=require('../../assets/vendor/three.min.js');
global.window=global;
global.crypto ??= require('node:crypto').webcrypto;
class Element {
  constructor(){this.hidden=false;this.children=[];this.classList={toggle(){}};}
  append(el){el.parent=this;this.children.push(el);}
  setAttribute(){}
  replaceChildren(){this.children=[];}
  remove(){this.parent.children=this.parent.children.filter(c=>c!==this);}
}
global.document={createElement:()=>new Element()};
global.FairArcadeDomain={FEE:5};
global.FairBasketGame={open(){throw Error('Blocked actions must not open a game');}};
global.FairBoxingGame=global.FairBasketGame;
require('../../adventure/free-walk/fair-arcade-entry.js');
const host=new Element(), town={S:3,scene:new THREE.Scene(),
  night:false,hasFairAttendant:()=>staffed,blocked:()=>false,
  grid:{allowed:()=>true,top:()=>0,height:()=>0},map:{layout:{fairOperatingHours:{activities:'always'},fairAttendants:[
    {id:'fair-booth-3',theme:'ball-toss',x:0,z:0,yaw:0},
    {id:'fair-booth-4',theme:'boxing',x:10,z:0,yaw:0}
  ]}}};
let staffed=false,onRoute=true,allow=true,language='en',attempts=0;
const store={current:()=>({id:'fixture'}),atomic(){},async fairLease(){attempts++;return null;}};
const points=FairArcadeEntry.points(town);
const pos={...points[0]};
const run=FairArcadeEntry.mount({host,town,store,lang:()=>language,position:()=>pos,available:()=>allow,onStoryRoute:()=>onRoute,freeze(){}});
const [wrap]=host.children;
const [title,text,offer,cancel]=wrap.children;
run.tick();
assert.equal(title.textContent,'Three Basket Toss');
assert.match(text.textContent,/currently unavailable/);
assert.equal(offer.hidden,true);
assert.ok(run.snapshot().every(s=>!s.visible&&s.closedVisible));
(async()=>{
  await offer.onclick();assert.equal(attempts,0);
  language='he'; run.tick();assert.match(text.textContent,/לא זמינה/);
  staffed=true;language='ru';run.tick();assert.match(text.textContent,/сюжетный маршрут/);
  assert.equal(offer.hidden,true);await offer.onclick();assert.equal(attempts,0);
  onRoute=false;language='en';run.tick();
  assert.ok(run.snapshot().every(s=>s.visible&&!s.closedVisible));
  assert.equal(offer.hidden,false);await offer.onclick();
  assert.equal(offer.textContent,'Pay 5 coins and play');assert.equal(attempts,0);
  onRoute=true;run.tick();
  assert.equal(cancel.hidden,true);await offer.onclick();assert.equal(attempts,0);
  onRoute=false;run.tick();assert.equal(offer.textContent,'Play');
  allow=false;run.tick();assert.ok(run.snapshot().every(s=>!s.visible&&!s.closedVisible));assert.equal(wrap.hidden,true);
  run.dispose();assert.equal(town.scene.children.length,0);
  console.log('PASS Fair: opens even by day, missing operator/story route block, no blocked charges, language and disposal');
})().catch(e=>{console.error(e);process.exitCode=1;});
