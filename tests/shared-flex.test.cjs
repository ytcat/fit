const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');global.THREE=require('../assets/vendor/three.min.js');global.window=global;global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,key)=>key==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};for(const f of ['boxing-footwear.js','boxing-routines.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'));
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')),coach=new LionCoach(data),e={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),coach,animTime:0,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};e.demoModel=coach.root;e.scene.add(coach.root);const arena=e.arena=new TrainingArena(e,data);
for(const f of ['flex-clips.js','flex-motion.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'));
e.fightOptions={seed:123,rounds:1,roundSeconds:30};arena.setTarget('fight');
const view=arena.fightView,m=view.match;m.phase='round';
const state=c=>Object.values(c.joints).map(b=>[...b.position.toArray(),...b.quaternion.toArray()]);
const moves=['guard','jab','cross','hook','rear_hook','uppercut','rear_uppercut','step','slip','roll'];
const actors=Object.keys(view.coaches);
function ground(c,k){
 const foot=c.joints[k],p=foot.children.find(m=>m.name==='Boxing boot sole').geometry.attributes.position;
 let y=Infinity;foot.updateWorldMatrix(true,false);
 for(let i=0;i<p.count;i++)y=Math.min(y,new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(foot.matrixWorld).y);
 return y;
}
let floorError=0,changed=0;
let max=0,drift=0,head=0,ankle=0;
for(const move of moves)for(const phase of [0,.15,.25,.36,.46,.52,.6,.78,.96]){
 for(const actor of actors){
  const c=view.coaches[actor],attack=moves.indexOf(move)>0&&moves.indexOf(move)<7;
  c.update(phase*1.22,move,'one_two',{stance:1,keepFaceClear:true,cheekGuard:true,simulationTime:1});
  const primary=attack,strike=move==="cross"||move.startsWith("rear_")?1:0;
  const before=state(c),j=c.joints;
  const points=['handL','handR','head','footL','footR'].map(k=>c.point(j[k]));
  const soles=['footL','footR'].map(k=>ground(c,k));
  const undo=[];
  FlexMotion.apply(c,{move,phase,attack,defenceSide:actor==='lion'?1:-1},1,undo);
  if(JSON.stringify(state(c))!==JSON.stringify(before))changed++;
  for(const [i,k] of ['footL','footR'].entries())floorError=Math.max(floorError,Math.abs(ground(c,k)-soles[i]));
  assert(state(c).flat().every(Number.isFinite));
  for(const [i,k] of ['handL','handR','head','footL','footR'].entries()){
    const d=points[i].distanceTo(c.point(j[k]));
    if(i<2&&(!primary||(i===strike&&phase>=.18&&phase<=.78)))drift=Math.max(drift,d);
    if(i===2&&!primary)head=Math.max(head,d);
    if(i>2)ankle=Math.max(ankle,d);
  }
  for(const k of ['armL','armR']){
    const d=j[k].position.distanceTo(new THREE.Vector3(...before[Object.keys(j).indexOf(k)].slice(0,3)));
    if(d>max){console.log('shoulder',move,phase,k,d);max=d;}
  }
  undo.reverse().forEach(f=>f());
  assert.deepEqual(state(c),before);
 }
}
console.log({max,drift,head,ankle,floorError,changed});
assert.equal(changed,180);
assert.ok(max<.05&&drift<1e-6&&head<.04&&floorError<1e-6);

function bout(enabled){
 e.fightOptions={seed:190,rounds:1,roundSeconds:12,restSeconds:1};
 arena.setTarget('fight');
 const view=arena.fightView, sequence=[],hits=[],moves=new Set();
 let draws=0,soleDelta=0;
 const heights=()=>actors.flatMap(k=>["footL","footR"].map(f=>ground(view.coaches[k],f)));
 for(let i=0;i<=60*26;i++){
   const frame=arena.update(i/60,'fight','one_two');
   const match=view.match;
   sequence.push([match.time,match.phase,...actors.map(k=>{
     const a=match.fighters[k].action;
     if(a)moves.add(a.move);
     return a&&[a.id,a.move,a.start,a.duration,a.contactTime];
   })]);
   for(const hit of frame.contacts)hits.push([i,hit.actor,hit.move,hit.part,hit.legal,hit.severity]);
   if(enabled&&i%2===0){
     const original=heights();
     FlexMotion.draw(view,()=>{
       draws++;
       heights().forEach((y,j)=>soleDelta=Math.max(soleDelta,Math.abs(y-original[j])));
     });
   }
 }
 if(enabled) assert.equal(draws,781);
 if(enabled)console.log({soleDelta,winner:view.match.result?.winner});
 assert.ok(view.match.result);
 assert.ok(soleDelta<1e-6);
 assert.ok(hits.length>0);
 return {sequence,hits,totals:view.match.totals,result:view.match.result};
}
const off=bout(false),on=bout(true);
assert.deepEqual(on,off);
console.log('seed 190 matched',JSON.stringify({contacts:on.hits,totals:on.totals}));
const active=arena.fightView;
active.match.phase='round';
for(const k of actors){active.match.fighters[k].reaction=null;active.match.fighters[k].down=false;active.match.fighters[k].action=null;}
active.pose();
const before=actors.map(k=>state(active.coaches[k]));
assert.throws(()=>FlexMotion.draw(active,()=>{throw Error('draw failure');}),/draw failure/);
assert.deepEqual(actors.map(k=>state(active.coaches[k])),before);

// Each head punch uses its own Quick Fight range and guard fixture.
const cases={
  jab:[1.74,1.39,1.88],
  cross:[1.68,1.39,1.92],
  hook:[1.48,1.39,2.04],
  rear_hook:[1.48,1.39,2.04],
  rear_uppercut:[1.8,1.48,2.04],
  uppercut:[1.8,1.48,2.04],
};
// Leave the collision solver, clock and input queue live.
for(const [move,gaps] of Object.entries(cases))
for(const actor of actors)for(const kind of ['hit','block','miss']){
  e.fightOptions={seed:190,rounds:1,roundSeconds:30,preset:'quick',standaloneFight:true};
  arena.setTarget('fight');
  const v=arena.fightView,m=v.match,other=actor==='lion'?'rabbit':'lion';
  m.phase='round';m.decide=()=>{};m.setPlayer(actor);
  for(const f of Object.values(m.fighters)){
    f.next=Infinity;f.action=null;f.tempo=1;f.reaction=null;
  }
  v.step();
  const pos=v.controlTravel.positions,gap=gaps[['hit','block','miss'].indexOf(kind)];
  pos.lion.z=-gap/2;pos.rabbit.z=gap/2;v.footPlants={};v.resumeOpponentAt=Infinity;
  const c=v.coaches[actor],target=v.coaches[other];
  m.fighters[other].action={id:900,actor:other,move:'guard',guardStyle:!move.includes('uppercut')&&kind==='block'?'high':'body',
    start:m.time-1.75,duration:5,attack:false,defend:true};
  assert.ok(m.requestPlayerMove({move,target:'head'}));
  const hits=[];
  let shoulder=0,headShift=0,guardShift=0,soleError=0;
  const right=move==='cross'||move.startsWith('rear_');
  const points=()=>[c.point(right?c.joints.handR:c.joints.handL),c.point(c.joints.head),c.point(right?c.joints.handL:c.joints.handR),
    ...['head','handL','handR','elbowL','elbowR'].map(k=>target.point(target.joints[k]))];
  const soles=()=>actors.flatMap(k=>['footL','footR'].map(f=>ground(v.coaches[k],f)));
  for(let i=0;i<72;i++){
    v.step();
    for(const hit of v.contacts){assert.equal(hit.blocked,kind==='block');hits.push([hit.part,hit.legal]);}
    const s=v.specs[actor],a=points(),feet=soles();
    const arm=c.joints[right?'armR':'armL'],start=arm.position.clone();
    FlexMotion.draw(v,()=>{
      shoulder=Math.max(shoulder,arm.position.distanceTo(start));
      const d=points().map((p,j)=>p.distanceTo(a[j]));
      if(s.move===move&&s.phase>=.18&&s.phase<=.78){
        assert.ok(Math.max(d[0],...d.slice(3))<1e-6);
        headShift=Math.max(headShift,d[1]);guardShift=Math.max(guardShift,d[2]);
      }
      soles().forEach((y,j)=>soleError=Math.max(soleError,Math.abs(y-feet[j])));
    });
  }
  console.log(move,actor,kind,{hits,shoulder,headShift,guardShift,soleError});
  assert.ok(shoulder<.05&&soleError<1e-6&&headShift>.05&&guardShift>.08);
  assert.equal(v.specs[actor].move,'guard');
  if(kind==='block')assert.ok(hits.length===1&&['glove','arm'].includes(hits[0][0])&&!hits[0][1]);
  else assert.deepEqual(hits,kind==='hit'?[['head',true]]:[]);
  assert.equal(m.totals[actor].missed,kind==='miss'?1:0);
}
