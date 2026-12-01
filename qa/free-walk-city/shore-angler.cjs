'use strict';
const assert=require('node:assert/strict');
global.THREE=require('../../assets/vendor/three.min.js');global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const ctx=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:ctx})};
global.FreeWalkCore=require('../../adventure/free-walk/free-walk-core.js');
global.ArenaSets=require('../../arena-sets.js');
for(const f of ['gloryland-map.js','story/dog-walker.js','story/street-life.js','free-walk/street-bins.js','free-walk/shore-angler.js','free-walk/free-walk-town.js'])require('../../adventure/'+f);
const API=FreeWalkShoreAngler,renderer={domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}};
for(const time of ['day','night']){
  // Compare actual built town with and without its angler, not fake empty geometry.
  delete window.FreeWalkShoreAngler;
  const before=FreeWalkTown.build({renderer,time,quality:'low',defer:true});
  window.FreeWalkShoreAngler=API;
  const after=FreeWalkTown.build({renderer,time,quality:'low',defer:true}), {grid,scene}=after;
  const g=scene.getObjectByName('Penguin shore angler'),at=g?.userData.placement;
  assert.ok(at&&before.grid.allowed(at.x,at.z)&&!grid.allowed(at.x,at.z),'stable shoreline station, collision only over its body');
  for(let dx=-7;dx<=7;dx+=.25)for(let dz=-9;dz<7;dz+=.25){
    const x=at.x+dx,z=at.z+dz;
    assert.equal(grid.top(x,z),before.grid.top(x,z),'no altered terrain');
    if(Math.hypot(dx,dz)>1.25)assert.equal(grid.allowed(x,z),before.grid.allowed(x,z),'no blocked paths beyond station');
  }
  let passed=0;
  for(const off of [-1.55,-2.1,-2.75,-3.4,-4.1]){
    const x=at.x-4.15,z=at.z+off;
    const trace=town=>{const p={x,z,dist:0,ry:0,walking:false};
      for(let i=0;i<90;i++)town.grid.move(p,2,0,1/30,town.blocked);
      return p;
    };
    const bef=trace(before),aft=trace(after);
    assert.deepEqual(aft,bef,'every inland trace matches base including existing obstacles');
    if(aft.x-x>5.85)passed++;
  }
  assert.ok(passed>=2,'two independent inland routes stay fully open');
  const group=API.mount(new THREE.Scene(),at,{tier:'low'});
  const obj=name=>group.group.getObjectByName(name), rod=obj('Fishing rod and reel'), bob=obj('Floating red-and-cream bobber'), line=obj('Rod-tip to bobber line'),fish=obj('Silver fish landed in the bucket');
  let maxDraws=0,maxTriangles=0;
  for(let t=0;t<=API.PERIOD;t+=.027){
    group.setFrame(t);
    const attr=line.geometry.attributes.position, end=new THREE.Vector3(0,API.ROD,0).applyQuaternion(rod.quaternion).add(rod.position);
    assert.ok(end.distanceTo(new THREE.Vector3().fromBufferAttribute(attr,0))<1e-5,'line never separates from rod');
    assert.ok(bob.position.clone().add(new THREE.Vector3(0,.075,0)).distanceTo(new THREE.Vector3().fromBufferAttribute(attr,attr.count-1))<1e-5,'line always reaches bobber');
    if(t>2.17&&t<7.20){
      const p=bob.position.clone().applyQuaternion(g.quaternion).add(g.position);
      assert.ok(grid.top(p.x,p.z)<0 && Math.abs(p.y)<.075,'bobber floats in the sea while waiting');
    }
    let draws=0,tri=0;group.group.traverseVisible(m=>{if(m.isMesh){draws++;tri+=m.geometry.attributes.position.count/3;}if(m.isLine)draws++;});
    maxDraws=Math.max(draws,maxDraws);maxTriangles=Math.max(tri,maxTriangles);
  }
  for(const [t,phase,catching] of [[.8,'backswing',false],[1.35,'cast',false],[4,'wait',false],[6.4,'bite',false],[7.8,'reel',false],[9.8,'catch',true],[11.5,'stow',true],[13.3,'ready',false]]){
    group.setFrame(t);assert.equal(group.stats().beat,phase);assert.equal(fish.visible,catching);
  }
  assert.deepEqual(API.pose(0,-at.y),API.pose(API.PERIOD,-at.y));
  assert.ok(maxDraws<=12&&maxTriangles<=10000);
  group.update({x:at.x+50,z:at.z},0);assert.equal(group.group.visible,false);
  group.update({x:at.x,z:at.z},1);assert.equal(group.group.visible,true);
  group.dispose();assert.equal(group.group.parent,null);
  after.park();assert.ok(!after.scene.getObjectByName('Penguin shore angler'));
  after.resume(true);assert.ok(after.scene.getObjectByName('Penguin shore angler'));
  after.destroy(); before.destroy();
  console.log(time,JSON.stringify({position:[at.x,at.y,at.z],maxDraws,maxTriangles}));
}
