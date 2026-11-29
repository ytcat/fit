'use strict';
const assert=require('node:assert/strict'),C=require('../adventure/free-walk/free-walk-core.js');
const examples=['compact','van','truck','bus','motorcycle','bicycle','scooter'];
for(const kind of examples){
 const size=C.trafficSize({kind}),car={kind,s:0,speed:size.cruise};
 for(let i=0;i<240;i++){
  C.carStep(car,1/30,{u:20,v:.05});
  assert.equal(C.carHits(car,20,.05),false,kind+' avoids walking player');
 }
 assert.equal(car.speed,0,kind+' yields before the player');
 const waiting=car.s;
 for(let i=0;i<100;i++)C.carStep(car,1/30,{u:20,v:5});
 assert.ok(car.speed>1&&car.s>waiting+3,kind+' resumes on a clear path');
}
const testGap=2.15;
assert.equal(C.carHits({s:0,kind:'truck'},3.2,0),true,'long truck nose is blocked');
assert.equal(C.carHits({s:0,kind:'compact'},3.2,0),false,'compact retains stock blocker');
assert.equal(C.carHits({s:0,kind:'bicycle'},testGap,.88),false,'space beside smaller road user not blocked');
for(const kind of examples)for(const leaderKind of examples){
 const c={kind,s:0,speed:7},o={kind:leaderKind,s:20};
 for(let i=0;i<190;i++)C.carStep(c,1/9,null,o.s-c.s,o);
 assert.ok(o.s-c.s+C.trafficSize(c).body/100>=C.bumperSpacing(c,o),kind+' queues safely behind '+leaderKind);
}
const roads=C.roadGraph([{a:[0,0],b:[20,0],w:8},{a:[20,0],b:[40,0],w:3},{a:[20,0],b:[20,20],w:8}]);
assert.equal(C.roadFits(roads.edges[1],{kind:'truck'}),false);
assert.equal(C.roadFits(roads.edges[1],{kind:'motorcycle'}),true);
assert.deepEqual(C.nextEdge(roads,0,1,()=>0,e=>C.roadFits(e,{kind:'truck'})),{e:2,dir:1},'long traffic does not take a road that is too narrow');
for(const kind of examples){
 const pose=C.lanePose(roads,2,1,9),box=C.footprint(pose,{kind});
 assert.equal(box.length,4);
 assert.ok(Math.abs(Math.max(...box.map(q=>q.z))-pose.z-C.trafficSize({kind}).halfLen)<1e-6);
 assert.ok(Math.abs(Math.max(...box.map(q=>q.x))-pose.x-C.trafficSize({kind}).halfWidth)<1e-6);
}
console.log('PASS mixed vehicle footprints, yield and resume, 49 leader pairs, lane width and turn eligibility');
