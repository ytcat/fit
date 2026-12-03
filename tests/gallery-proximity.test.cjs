'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../adventure/free-walk/free-walk-core.js');
test('all nine exhibits have independent localized definitions and no blanket doorway caption',()=>{
  const items=C.galleryAnchors();
  assert.equal(items.length,9);assert.equal(new Set(items.map(v=>v.id)).size,9);
  for(const {id,copy,x,z} of items){
    assert.equal(C.galleryExhibit(x,z,null,items)?.id,id);
    for(const l of C.LANGS){assert.ok(C.COPY['fair_'+id][l]);assert.ok(C.COPY[copy][l]);}
  }
  assert.equal(C.galleryExhibit(0,1,null,items),null);
});
test('blocked anchors move to the aisle while remaining distinct; inaccessible displays do not force a caption',()=>{
  const allowed=(x,z)=>Math.abs(x)<.82&&z>-.9;
  const items=C.galleryAnchors(allowed);
  assert.equal(items.length,9);assert.ok(items.every(e=>allowed(e.x,e.z)));
  for(const a of items)for(const b of items)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=.22);
  assert.equal(C.galleryAnchors(()=>false).length,0);
});
test('retain the old caption just past entry radius; leave without a tap; switch to a new nearer exhibit',()=>{
  const anchors=C.galleryAnchors(),a=anchors.find(e=>e.id==='trophiesB'),b=anchors.find(e=>e.id==='statueB');
  assert.equal(C.galleryExhibit(a.x-.33,a.z,null,anchors),null);
  assert.equal(C.galleryExhibit(a.x-.33,a.z,a.id,anchors)?.id,a.id);
  assert.equal(C.galleryExhibit(a.x-.42,a.z,a.id,anchors),null);
  assert.equal(C.galleryExhibit(b.x,b.z,a.id,anchors)?.id,b.id);
});
