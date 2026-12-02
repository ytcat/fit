'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../adventure/free-walk/free-walk-look.js'),'utf8');
const iphone={userAgent:'iPhone AppleWebKit Mobile Instagram',platform:'iPhone',maxTouchPoints:5}, ipad={userAgent:'Macintosh AppleWebKit Safari',platform:'MacIntel',maxTouchPoints:5}, desktop={userAgent:'Macintosh AppleWebKit Safari',platform:'MacIntel',maxTouchPoints:0};
function fixture(nav=iphone,tier='high',search=''){
  let now=0,ratio=1.5;
  const document={visibilityState:'visible'};
  const window={navigator:nav,devicePixelRatio:3};
  class Vector3 {subVectors(){return this;};normalize(){return this;};}
  vm.runInNewContext(source,{window,THREE:{Vector3,PCFSoftShadowMap:'soft'},document,location:{search},performance:{now:()=>now}});
  const position=()=>({set(){}}), updateMatrixWorld=()=>{};
  const sun={position:position(),target:{position:position(),updateMatrixWorld},updateMatrixWorld,shadow:{camera:{updateProjectionMatrix(){}},mapSize:{x:1024,set(x){this.x=x;}}}};
  const scene={traverse(){},fog:null};
  const renderer={getPixelRatio:()=>ratio,setPixelRatio:v=>ratio=v,shadowMap:{enabled:true,type:'soft',autoUpdate:true}};
  const map={sun,group:{children:[]},layout:{scale:3}};
  const look=window.FreeWalkLook.attach({renderer,map,scene,time:'night',tier});
  const step=ms=>{now+=ms;look.update(ms/1000);return look.stats();};
  return {window,document,look,step,renderer};
}
test('Apple touch Safari/WebView begins on lighter buffer, keeps shadow and auto-upgrade ceiling',()=>{
 for(const nav of [iphone,ipad]){const {look}=fixture(nav);assert.equal(look.stats().level,1);assert.equal(look.stats().pixelRatio,1.5);assert.equal(look.stats().shadow,1024);assert.equal(look.stats().top,3);}
 assert.equal(fixture(desktop).look.stats().level,3);
 assert.equal(fixture(iphone,'low').look.stats().level,0);
 assert.equal(fixture(iphone,'low').look.stats().shadow,0);
});
test('repeated heavy foreground frames adapt before the ordinary 45-frame window',()=>{
 const {step}=fixture(desktop);
 assert.equal(step(16).level,3);assert.equal(step(650).level,3);assert.equal(step(650).level,1);
 assert.equal(step(650).level,1);assert.equal(step(650).level,0);
});
test('single hitch, per-device override, and renderer restoration are safe',()=>{
 const {step,document,look,renderer}=fixture(iphone);
 step(16);step(750);step(17);assert.equal(step(800).level,1);
 document.visibilityState='hidden';step(600);step(600);document.visibilityState='visible';assert.equal(step(600).level,1);
 assert.equal(fixture(iphone,'high','?walkq=3').step(800).level,3);
 const q=fixture(iphone,'high','?walkq=3');q.step(16);assert.equal(q.step(800).level,3);assert.equal(q.step(800).level,3);
 look.dispose();assert.equal(renderer.getPixelRatio(),1.5);assert.equal(renderer.shadowMap.autoUpdate,true);
});
