'use strict';
const assert=require('node:assert/strict'),G=require('../adventure/free-walk/fair-boxing-game.js');
assert.equal(G.points(.74),1500);assert.ok(G.points(.73)>G.points(.61));
assert.ok(G.points(.8)>=G.WIN&&G.points(.64)<G.WIN);
assert.equal(G.needle(0),0);assert.equal(G.needle(G.PERIOD/2),1);assert.equal(G.needle(G.PERIOD),0);
assert.ok(G.needle(0,1)>0);
const a=G.match(),b=G.match();
assert.equal(a.strike(Infinity),null);assert.equal(a.result(),null);
assert.equal(a.strike(.74).best,1500);a.strike(0);a.strike(.15);
assert.equal(a.strike(.74),null);assert.deepEqual(a.result(),{id:'boxing-machine',won:true,score:1500,punches:3});
for(let i=0;i<3;i++)b.strike(.13);assert.equal(b.result().won,false);
console.log('PASS three discrete swings, monotonic timing quality toward the gold zone, stable win/loss.');

const R=G.pearResponse,c=G.CONTACT,end=G.SETTLED;
assert.ok(R(0,1).angle< -1.5&&Object.is(R(c-1,1).angle,-0));
assert.ok(R(c-100,1).load>.85&&R(c,1).load===0);
assert.ok(R(c+21,1).press>.9&&R(c+21,1).press>R(c+21,.25).press);
assert.ok(R(c+105,1).angle<R(c+105,.25).angle);
assert.deepEqual(R(end,1),{press:0,angle:-1.56,load:0});
assert.deepEqual(R(c+120,1,true),{press:0,angle:0,load:0});

const F=G.boxerStep;
assert.deepEqual(F(330,true),F(0));
assert.ok(F(253).chamber>.95);
assert.ok(F(330).lift>.065&&F(330).transfer>0&&F(330).step>0);
assert.ok(Math.abs(F(c).lift)<1e-9&&F(c).step===1&&F(c).transfer===1);
assert.equal(F(600).step,1);
assert.ok(F(850).step===0&&Math.abs(F(850).lift)<1e-9);

const D=G.dialScore;
assert.equal(D(956,c-1),0);
assert.equal(D(956,c),0);
assert.ok(D(956,c+62)>0&&D(956,c+62)<D(956,c+190));
assert.equal(D(956,c+352),956);
assert.equal(D(956,c,true),956);
assert.equal(D(956,c-1,true),0);
assert.ok(F(110).coil>F(110).chamber);

assert.equal(G.points(G.needle(554)),956);
