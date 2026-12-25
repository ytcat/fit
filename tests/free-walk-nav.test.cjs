'use strict';
const assert=require('node:assert/strict'), C=require('../adventure/free-walk/free-walk-core.js');
const N=require('../adventure/free-walk/free-walk-nav.js');
const nx=70,nz=48,walk=new Uint8Array(nx*nz).fill(1),heights=new Float32Array(nx*nz).fill(1);
for(let z=0;z<40;z++)for(let x=32;x<=35;x++)walk[z*nx+x]=0;
for(let z=10;z<16;z++)for(let x=12;x<20;x++)walk[z*nx+x]=0;
const g=C.grid({nx,nz,walk,heights,x0:0,z0:0,cell:.5});
const A={x:7,z:11},B={x:27.1,z:10.3};
const nav=N.planner(g,{nodes:[{x:5,z:20},{x:28,z:20}],edges:[{a:0,b:1,w:3}]});
const p=nav.find(A,B);
assert.ok(p?.points.length>8);
assert.deepEqual(p.points[0],A);assert.deepEqual(p.points.at(-1),B);
assert.ok(p.points.some(v=>v.z>=20),'walk around the wall');assert.ok(p.distance>27);
for(let i=1;i<p.points.length;i++)assert.ok(N.visible(g,p.points[i-1],p.points[i]),'every drawn segment is walkable');
const beg=N.guide(g,p,A);assert.ok(beg.next&&!beg.arrived&&N.visible(g,A,beg.next));
assert.ok(!N.guide(g,p,{x:21,z:12.2}).arrived,'nearby across geometry does not mean arrived');
assert.ok(N.guide(g,p,{x:26.9,z:10.4}).arrived);
assert.ok(nav.find(B,{x:16.1,z:10}).snapped);
assert.equal(nav.find(B,{x:16.1,z:10},{snap:0}),null);
assert.equal(nav.find(A,{x:200,z:220}),null);
assert.equal(nav.find(A,A).distance,0);
assert.equal(N.title(null,'he',()=> 'Wrong'),'נקודה במפה');
assert.equal(N.text('en','go'),'Go');
const dotted=N.mapDots([[0,0],[10,0],[10,20]],7);
assert.deepEqual(dotted.dots,[[0,0,0],[7,0,7],[10,4,14],[10,11,21],[10,18,28]]);
assert.equal(dotted.distance,30);
for(const l of ['en','he','ru']){
  assert.ok(N.text(l,'walkIntro').length>15);
  assert.ok(N.text(l,'missionIntro').length>N.text(l,'walkIntro').length);
}
const corner=C.grid({nx:2,nz:2,cell:1,x0:0,z0:0,heights:new Float32Array(4),walk:Uint8Array.of(1,0,0,1)});
assert.equal(N.visible(corner,{x:.5,z:.5},{x:1.5,z:1.5}),false);
assert.equal(N.planner(corner).find({x:.5,z:.5},{x:1.5,z:1.5}),null);
const walkSave=C.serialize(A,{id:'fair',story:false,target:B,points:[A,B]});
assert.deepEqual(C.savedWaypoint(walkSave),{id:'fair',target:B});
assert.deepEqual(C.savedWaypoint(C.serialize(A,{id:null,story:false,target:B})),{id:null,target:B});
assert.equal(C.savedWaypoint(C.serialize(A,{id:'bruno',story:true,target:B})),null,'story auto-guidance never becomes manual');
assert.equal(C.savedWaypoint(C.serialize(A,{id:'fair',target:{x:'27',z:3}})),null,'bad saves cannot set waypoints');
assert.equal(C.savedWaypoint(C.serialize(A)),null);
assert.equal(C.savedWaypoint('not a save'),null);
console.log('PASS map path uses the player grid, keeps exact open positions, never shortcuts through corners, and handles unreachable destinations');

// The story determines the destination. The separate route planner supplies
// the origin, regardless of which part of town is closest.
const Adv=require('../adventure-progress.js'),Flow=require('../adventure/story-flow.js');
const progressThrough=(last)=>{
  const g={adventure:Adv.fresh(),stats:{}};
  const i=Adv.dreamSteps.indexOf(last);
  g.adventure.story.done=Adv.dreamSteps.slice(0,i+1);
  if(i>=Adv.dreamSteps.indexOf('first_brick'))g.adventure.story.firstBrick='lost';
  if(i>=Adv.dreamSteps.indexOf('first_brick'))g.adventure.missions.clean_gym={stars:3};
  return g;
};
for(const [prior,step,target] of [
  ['dream_arrival','dream_gym_talk','bruno'],
  ['dream_apology','market_robber','market_stall'],
  ['market_robber','buy_heavy_bag','otto'],
  ['buy_heavy_bag','bag_drill','bruno'],
  ['fight_prep','docks_fight','docks_quay'],
  ['docks_fight','advanced_training','bruno']
]){
  const g=progressThrough(prior),expected={chapter:1,step,target,done:false};
  assert.deepEqual(C.storyMission(g,Adv,Flow),expected);
}
assert.equal(C.storyMission(progressThrough(null),Adv,Flow).target,null,'unplayed arrival is a film, not a walking destination');
const later=progressThrough('advanced_training');
later.adventure.bosses.brick={wins:1,losses:0,free:false};
assert.equal(C.storyMission(later,Adv,Flow).chapter,2);
assert.ok(C.storyMission(later,Adv,Flow).step);
assert.equal(C.storyMission(later,Adv,Flow).target,'bruno','Chapter 2 opens at Bruno’s gym (the league poster)');
later.adventure.league={done:['league_form']};assert.equal(C.storyMission(later,Adv,Flow).target,'market_stall','then its own landmark at the market');
console.log('PASS real story progress gives Bruno, market, Otto, Docks and return, independently of route location');
