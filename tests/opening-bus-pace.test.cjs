'use strict';
const assert=require('node:assert/strict');
const C=require('../adventure/story/dream-core');
const root=C.scenes.dream_opening;
for(const scene of [root,C.withCity(root)]){
  let t=0, last=null, peak=0, moving=0, stopT=0, dist=0;
  const delta=1/120, name=scene.cityCut?'GLB coach':'fallback';
  for(let i=0;t<8;i++){
    assert.ok(i<2000,'timeline cannot stall');
    t=C.advanceOpening(scene,t,delta);
    const {actors:{fighter:a},props:{bus}}=C.sample(scene,t);
    const x=a.x-bus[0],z=a.z;
    if(a.cabin&&a.ride===1)assert.equal(a.walking,false,'remains seated while bus arrives');
    if(a.cabin&&a.walking&&last){
      assert.equal(a.ride,0,'stands before walking');
      assert.ok(Math.abs(bus[0]-last.bus)<1e-7,'the bus is stationary while he walks');
      assert.ok(z <= 2.54,'stays inside the bus until the doorway sequence');
      const d=Math.hypot(x-last.x,z-last.z);
      assert.ok(Math.abs(a.dist-last.a.dist-d)<.004,"gait distance tracks actual movement, not an animation speed multiplier");
      dist+=d; peak=Math.max(peak,d/delta,a.speed); moving+=delta;
    }
    if(!stopT&&!a.cabin&&last?.a.cabin)stopT=t;
    if(last)assert.ok(a.dist+1e-8>=last.a.dist,'gait distance is continuous');
    last={x,z,bus:bus[0],a};
  }
  assert.ok(peak>1 && peak<1.26,name+': normal aisle pace, not a jog: '+peak);
  assert.ok(moving>=1.2 && Math.abs(dist-(last.a.dist-C.sample(scene,0).actors.fighter.dist))<2,name+': genuine continuous steps');
  assert.ok(stopT>=7.30 && stopT<7.31,'continues into the original door choreography');
  assert.ok(moving>=(scene.cityCut?5.5:1.3),name+': no rush across the deck');
  console.log(name+' '+JSON.stringify({peak:+peak.toFixed(3),movingSeconds:+moving.toFixed(2),metres:+dist.toFixed(2)}));
}
assert.equal(C.advanceOpening(root,7.8,.05),7.85);
assert.equal(C.advanceOpening(C.scenes.dream_gym_talk,6,.05),6.05);
