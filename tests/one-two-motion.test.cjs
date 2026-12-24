const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
global.THREE=require('../assets/vendor/three.min.js');
global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,key)=>key==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
for(const f of ['boxing-footwear.js','boxing-routines.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'));
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')),coach=new LionCoach(data),e={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),coach,animTime:0,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};e.demoModel=coach.root;e.scene.add(coach.root);
const arena=e.arena=new TrainingArena(e,data);
const solo=process.argv.includes('--reference'),direct=process.argv.includes('--contact');
if(solo||direct){
  global.location={search:solo?'?aryeh=reference':'?aryeh=contact'};
  global.fetch=async()=>({json:()=>require('../approved-lion.json')});
}
for(const f of ['boxing-input.js','flex-clips.js','flex-motion.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'));
function bout(enabled,gap=1.68,guardStyle='body'){
  const input=new BoxingInput(e);
  e.fightOptions={seed:190,rounds:1,roundSeconds:30,preset:'quick',standaloneFight:true};
  arena.setTarget('fight');
  const v=arena.fightView,m=v.match;
  m.phase='round';
  m.decide=()=>{};input.setEnabled(true);
  for(const f of Object.values(m.fighters)){f.next=Infinity;f.action=null;f.tempo=1;f.reaction=null;}
  v.step();
  const pos=v.controlTravel.positions;
  pos.lion.z=-gap/2;
  pos.rabbit.z=gap/2;
  v.footPlants={};
  v.resumeOpponentAt=Infinity;
  m.fighters.rabbit.action={id:900,actor:'rabbit',move:'guard',guardStyle,start:m.time-1.75,duration:5,attack:false,defend:true};
  const c=v.coaches.lion,j=c.joints,rows=[],events=[],ticks=[];
  for(let i=0;i<110;i++){
   if(i===10)assert.equal(input.press('combo_one_two'),true);
   v.step();
   const spec=v.specs.lion;
   ticks.push([m.time,spec.move,spec.phase]);
   for(const hit of v.contacts)events.push([i,hit.actor,hit.move,hit.part,hit.legal,hit.blocked,hit.severity]);
   if(!enabled)continue;
   const striking=spec.move==='jab'?j.handL:j.handR;
   const contact=v.contacts.some(hit=>hit.actor==='lion')&&c.point(striking);
   FlexMotion.draw(v,()=>{
     const foot=j.footL,sole=foot.children.find(x=>x.name==='Boxing boot sole');
     const p=sole.geometry.attributes.position;
     sole.updateWorldMatrix(true,false);
     const point=index=>c.root.parent.worldToLocal(new THREE.Vector3().fromBufferAttribute(p,index).applyMatrix4(sole.matrixWorld));
     const floor=Math.min(...Array.from({length:p.count},(_,k)=>point(k).y));
     const q=c.parentRotation(foot).multiply(foot.quaternion);
     const yaw=new THREE.Euler().setFromQuaternion(q,'YXZ').y;
     if(contact)assert.ok(c.point(striking).distanceTo(contact)<.001,'glove left contact');
     const hand=c.point(j.handR),arm=c.point(j.armR);
     const head=c.parentRotation(j.head).multiply(j.head.quaternion);
     rows.push({toe:point(7),floor,yaw,
       pitch:new THREE.Euler().setFromQuaternion(head,'YXZ').x,
       rise:Math.atan2(hand.y-arm.y,hand.z-arm.z),
       wrist:hand.z+c.root.position.z,headZ:c.point(j.head).z+c.root.position.z});
   });
  }
  return {rows,simulation:{ticks,events,totals:JSON.parse(JSON.stringify(m.totals))}};
}
setImmediate(()=>{
if(solo){
  const {names,frames}=require('../approved-lion.json');
  assert.equal(frames.length,641);
  assert.equal(names.length,19);
  for(const [index,row] of frames.entries()){
    e.animTime=index/30;
    const before=names.flatMap(k=>[...coach.joints[k].position.toArray(),...coach.joints[k].quaternion.toArray()]);
    FlexMotion.arena(arena,()=>{
      for(const [n,name] of names.entries()){
        const joint=coach.joints[name];
        const pose=[...joint.position.toArray(),...joint.quaternion.toArray()];
        assert.ok(pose.every((v,k)=>Math.abs(v-row[7*n+k])<1e-9),name+' frame '+index);
      }
    });
    assert.deepEqual(names.flatMap(k=>[...coach.joints[k].position.toArray(),...coach.joints[k].quaternion.toArray()]),before);
  }
  console.log('641 frames verified and restored');
  return;
}
const off=bout(false),on=bout(true);
assert.deepEqual(on.simulation,off.simulation);
const {events,ticks}=on.simulation;
console.log(events);
assert.deepEqual(events.map(event=>event.slice(0,6)),[
  [23,'lion','jab','head',true,false],
  [58,'lion','cross','head',true,false]
]);
const planted=on.rows.filter((r,i)=>ticks[i][1]==='jab'&&ticks[i][2]>=.52||ticks[i][1]==='cross'&&ticks[i][2]<=.65);
const slide=Math.max(...planted.map(r=>Math.hypot(r.toe.x-planted[0].toe.x,r.toe.z-planted[0].toe.z)));
const range=a=>Math.max(...a)-Math.min(...a);
const drift=range(planted.map(r=>r.floor));
console.log({slide,drift,count:planted.length,angles:[25,60].map(i=>on.rows[i].yaw),end:ticks.at(-1)});
// Recovery clears the mat, then sets the boot back before returning to guard.
const recovery=on.rows.filter((r,i)=>ticks[i][1]==='cross'&&ticks[i][2]>.66);
assert.ok(Math.max(...recovery.map(r=>r.floor))-planted[0].floor>.02);
assert.ok(Math.abs(on.rows.at(-1).floor-planted[0].floor)<.005);
assert.ok(Math.abs(on.rows.at(-1).toe.z-planted[0].toe.z)>.12);
assert.ok(planted.length>30&&slide<.01&&drift<.005);
assert.ok(Math.abs(on.rows[25].yaw-.08)<.005);
assert.ok(Math.abs(on.rows[60].yaw+.01)<.005);
assert.equal(ticks.at(-1)[1],'guard');

// Verify the rear shoulder carries the punch and the chin follows the turn.
if(!direct){
const peak=on.rows[60];
assert.ok(peak.rise<.46&&peak.rise>.25);
assert.ok(peak.pitch>on.rows[44].pitch+.16);
}
const returning=on.rows.slice(62,79);
for(let i=1;i<returning.length;i++){
  const prev=returning[i-1],now=returning[i];
  assert.ok(now.wrist<=prev.wrist+.005,'rear hand reached out a second time');
  if(!direct)assert.ok(Math.abs(now.headZ-prev.headZ)<.05,'head snapped back');
}
for(const [gap,guard] of [[1.39,'high'],[1.92,'body']]){
  const baseline=bout(false,gap,guard).simulation;
  const rendered=bout(true,gap,guard).simulation;
  assert.deepEqual(rendered,baseline);
  console.log(gap,rendered.events,rendered.totals.lion);
  if(guard==='high')assert.deepEqual(rendered.events.map(event=>event[5]),[true,true]);
  else assert.equal(rendered.totals.lion.missed,2);
}
});
