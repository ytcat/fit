'use strict';
const assert=require('node:assert/strict'),D=require('../adventure/free-walk/fair-duck-game.js'),A=require('../adventure/fair-arcade-domain.js'),M=require('../adventure/fair-maze-domain.js');
const courseTime=D.COURSE.reduce((n,p)=>n+p[0]+D.GAP,0),m=D.model();
assert.ok(D.COURSE.every(pass=>pass[0]>=2500&&pass[0]<=3200));
assert.equal(D.CUTOUTS,14);assert.equal(new Set(D.COURSE.flatMap(p=>p.slice(1))).size,5);
assert.ok(new Set(D.COURSE.map(p=>p[0])).size>=5);
assert.equal(m.tag(true),false);assert.equal(m.result(),null);
for(let i=0;i<D.TOTAL;i++){
 const pass=D.duration(i),full=pass+D.GAP;
 if(i<D.GOAL){
  m.advance(pass*.5);assert.equal(m.tag(true),true);assert.equal(m.tag(),false);
  m.advance(full-pass*.5);
 }else{m.advance(pass+1);assert.equal(m.tag(),false);m.advance(D.GAP-1);}
}
assert.deepEqual(m.result(),{id:'duck-targets',score:7,throws:10,won:true});
m.advance(courseTime*2);assert.equal(m.tag(),false);assert.equal(m.snap().pass,10);
assert.equal(m.snap().cutouts,14);
const no=D.model();no.advance(courseTime);assert.deepEqual(no.result(),{id:'duck-targets',score:0,throws:10,won:false});
const p={id:'duck-local-fixture'},g={ledger:[]}, t={id:'duck-credit-ticket',profile:p.id,owner:'test-owner',gameId:'duck-targets'};
const c=(move,msg={},time=3000)=>A.apply(g,{...t,move,...msg},p,30,time);
assert.throws(()=>A.apply(g,{...t,move:'start'},p,4,1000),/Not enough/);
c('start');c('start');assert.equal(g.ledger.length,1);
assert.throws(()=>M.apply(g,{...t,move:'start',id:'maze-other-ticket'},p,20,3050),/already active/);
assert.throws(()=>c('start',{id:'hammer-other-token',gameId:'high-striker'}),/Another game/);
assert.throws(()=>c('finish',{score:7,tries:9}),/Invalid completed/);
assert.equal(c('finish',{score:7,tries:10}).attempt.state,'won');
c('finish',{score:10,tries:10});A.validate(g);
assert.deepEqual(g.ledger.map(x=>[x.id,x.coins]),[['fair-duck:duck-credit-ticket:fee',-5],['fair-duck:duck-credit-ticket:prize',15]]);
assert.throws(()=>c('start',{gameId:'high-striker'}),/already used/);
const lose={id:'duck-lost-ticket'};
c('start',lose);assert.equal(c('finish',{...lose,tries:10,score:6}).attempt.state,'lost');A.validate(g);
const quit={id:'duck-quit-ticket'};
c('start',quit);assert.equal(c('forfeit',quit).attempt.state,'forfeit');assert.equal(c('finish',{...quit,tries:10,score:10}).attempt.state,'forfeit');A.validate(g);
assert.deepEqual(g.ledger.map(x=>x.coins),[-5,15,-5,-5]);
console.log('PASS unique cutout tags, equivalent timing input, earned virtual coins, cross-game lock, loss and forfeit');
