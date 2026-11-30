'use strict';
const assert=require('node:assert/strict');
const B=require('../../adventure/free-walk/fair-basket-game.js');
const makers=[[-.635,.19],[0,.48],[.665,.775]];
const kept=makers.map(([a,p],i)=>{
 const v=B.launch(a,p),want=B.targets[i],event=B.inspect(v);
 assert.equal(event.kind,'basket');assert.equal(event.target,want.id);
 assert.ok(B.crossing(v,want).radial<.01);
 const t=B.crossing(v,want).t;
 assert.ok(B.at(v,t/2).y>Math.max(B.at(v,0).y,event.p.y));
 assert.ok(event.t>t,'retention is checked after crossing');
 return event;
});
assert.equal(B.inspect(B.launch(1,0)).kind,'floor');
assert.equal(B.inspect(B.launch(0,1)).kind,'floor');
let rim;
for(let a=.02;a<.23;a+=.01){const r=B.inspect(B.launch(a,.48));if(r.kind==='rim'){rim=r;break;}}
assert.ok(rim&&rim.target==='II','a lip contact does not become a retained ball');
const start=()=>({throws:0,hits:[]});
let s=start();
for(const shot of [kept[0],kept[0],rim,kept[1],kept[2]])s=B.next(s,shot);
assert.deepEqual(s,{throws:5,hits:['I','II','III']});
assert.equal(B.next(s,kept[1]),s);
s=start();for(let i=0;i<6;i++)s=B.next(s,kept[0]);
assert.deepEqual(s,{throws:5,hits:['I']});
console.log('PASS different parabolic ranges and sideways aim, descending rim vs retained center, repeated basket not rewarded, five-ball cap');
