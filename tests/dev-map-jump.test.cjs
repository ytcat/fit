'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Nav=require('../adventure/free-walk/free-walk-nav.js');
const g={cell:.5,allowed:(x,z)=>Math.abs(x)<50&&Math.abs(z)<50,idx:(x,z)=>Math.floor(x*2)*200+Math.floor(z*2)};
const a={x:0,z:10},b={x:0,z:0};
const route={points:[a,b],target:b,requested:b};
test('DEV map jump follows the route onto clear ground, outside every trigger',()=>{
  const p=Nav.jumpLanding(g,route,[b,{x:0,z:7}],(x,z)=>z>11,5);
  assert.ok(Nav.visible(g,p,b));
  const routeOnly=Nav.jumpLanding(g,route,[b],()=>false,5);assert.equal(routeOnly.x,0);assert.ok(routeOnly.z<6);
  assert.ok(Math.hypot(p.x,p.z)>=5);
  assert.ok(Math.hypot(p.x,p.z-7)>=5);
});
test('DEV map jump can land safely when player is already at the destination',()=>{
  const p=Nav.jumpLanding(g,{...route,points:[b,b]},[b],()=>false);
  assert.ok(Math.hypot(p.x,p.z)>=5);
  assert.ok(Nav.visible(g,p,b));
});
test('DEV map jump refuses blocked, unconnected, or excessively snapped destinations',()=>{
  assert.equal(Nav.jumpLanding(g,route,[b],()=>true),null);
  assert.equal(Nav.jumpLanding({...g,allowed:(x,z)=>Math.hypot(x,z)<3},route,[b],()=>false),null);
  assert.equal(Nav.jumpLanding(g,{...route,requested:{x:40,z:40}},[b],()=>false),null);
  assert.equal(Nav.jumpLanding(g,null,[b],()=>false),null);
});
