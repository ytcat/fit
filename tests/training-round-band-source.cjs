'use strict';
/* Evaluate the exact production placement block against the current round
 * toolbar's 44px icons / 6px gap and 8px stage inset. These are deterministic
 * rectangle unit tests, not a substitute for browser text/hit testing. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'.'),mode=process.argv[3]||'candidate';
assert(['baseline','candidate'].includes(mode));
const js=fs.readFileSync(path.join(root,'modes-menu.js'),'utf8');
const start=js.indexOf('    const sr = st.getBoundingClientRect(), M = 8, busy =');
const end=js.indexOf("line.style.right = '';",start)+"line.style.right = '';".length;
assert(start>0&&end>start);
const block=js.slice(start,end);
const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
let count=0,failures=0;
for(const width of [264,304,344,377,552,651,836]){
 const stage=rect(8,60,width,400);
 for(const withGauge of [false,true]){
  const toolbarTop=stage.top+8+(withGauge?40:0);
  const buttons=Array.from({length:4},(_,i)=>rect(stage.right-8-44-i*50,toolbarTop,44,44));
  const gauge=rect(stage.right-8-108,stage.top+8,108,34);
  const node=box=>({offsetParent:{},hidden:false,getBoundingClientRect:()=>box});
  const line={style:{}};
  vm.runInNewContext(block,{line,st:node(stage),root:{querySelectorAll:()=>buttons.map(node)},document:{querySelectorAll:()=>withGauge?[node(gauge)]:[]}});
  const r=rect(stage.left+parseInt(line.style.left),stage.top+parseInt(line.style.top),parseInt(line.style.width),60);
  const hits=buttons.some(b=>overlap(b,r)>0);
  if(hits)failures++;
  assert(r.left>=stage.left&&r.right<=stage.right&&r.top>=stage.top,'round status outside stage');
  const free=buttons.at(-1).left-8-stage.left-8;
  if(mode==='candidate'){
   assert(!hits,'round geometry overlaps real edge-tool band');
   if(withGauge)assert(!overlap(r,gauge),'round overlaps power gauge');
   if(free>=150){assert.equal(r.top,stage.top+8);assert.equal(r.width,Math.min(300,free));}
   else {assert(r.top>=toolbarTop+44+6);assert.equal(r.width,Math.min(300,width-16));}
  }
  console.log(mode,width,withGauge?'with meter':'no meter',JSON.stringify({free,r,hits}));
  count++;
 }
}
if(mode==='baseline')assert(failures>=3,'No overlap in actual released placement code: discard hypothesis');
else assert.equal(failures,0);
console.log(mode,count,'exact-source geometry cases;',failures,'edge-band overlaps');
