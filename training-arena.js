/* Local training equipment and shared-clock partner choreography. */
(() => {
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const smooth=n=>{n=Math.max(0,Math.min(1,n));return Math.max(0,Math.min(1,n*n*n*(n*(n*6-15)+10)));};
 // Body-led acceleration, very brief extension, then a fast guard recovery.
 // The whole skeleton shares this clock; the hand is never sped up in isolation.
 // Continuous timing preserves the authored pelvis/shoulder/hand lag. The
 // previous per-segment easing repeatedly stopped and rushed the entire body.
 const powerPhase=p=>p+.025*(1-Math.cos(2*Math.PI*p));
 const strikingMass=move=>move==='jab'?7.2:move.includes('hook')?12:13.4;
 const punches=['jab','cross','hook','rear_hook','uppercut','rear_uppercut'];
 const material=p=>{const m=new THREE.MeshStandardMaterial(p);m.color.convertSRGBToLinear();return m;};
 class TrainingArena {
  constructor(engine,data){
   this.engine=engine;this.data=data;this.mode='none';this.group=new THREE.Group();this.group.name='Training pair';
   this.models={};this.previousTime=0;this.metrics={};
   this.springs={heavy:new HangingBag(),dummy:new ContactSpring(6.5,.55),speed:new SpeedBagPendulum()};
   this.recoil={lion:new ContactSpring(10,1),rabbit:new ContactSpring(10,1)};
   this.pushback={heavy:new ContactSpring(7,.48),dummy:new ContactSpring(9,.65),rabbit:new ContactSpring(9,.7)};
   this.pressures={lion:{L:0,R:0},rabbit:{L:0,R:0}};this.rabbitHit=null;this.previousFists={};this.seen=new Set();this.hasFrame=false;
   this.dark=material({color:0x1b2532,roughness:.64,metalness:.3});
   this.leather=material({color:0x813432,roughness:.57});
   this.heavyLeather=material({color:0x24313e,roughness:.57,bumpMap:engine.coach.leather.bumpMap,bumpScale:.0015});
   this.accent=material({color:0xe2bc76,roughness:.56,metalness:.15});
  }
  mesh(parent,geometry,material,p=V()){
   const m=new THREE.Mesh(geometry,material);m.position.copy(p);m.castShadow=m.receiveShadow=true;parent.add(m);return m;
  }
  ellipsoid(parent,material,p,size){return this.mesh(parent,new THREE.SphereGeometry(1,28,20),material,p).scale.copy(size);}
  rod(parent,a,b,r=.018,material=this.dark){
   const d=b.clone().sub(a),m=this.mesh(parent,new THREE.CylinderGeometry(r,r,d.length(),16),material,a.clone().add(b).multiplyScalar(.5));
   m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return m;
  }
  heavy(){
   const root=new THREE.Group();root.name='Suspended heavy bag';
   // Independent floor stand, hanger and four suspension straps.
   for(const s of [-1,1]){
    this.rod(root,V(s*.48,.035,-.12),V(s*.48,2.55,-.12),.030);
    this.rod(root,V(s*.48,.035,-.45),V(s*.48,.035,.48),.035);
   }
   this.rod(root,V(-.48,2.55,-.12),V(.48,2.55,-.12),.030);
   // Triangulated overhead mount: both uprights connect directly to the
   // suspension point. No free-floating hanger, including in side views.
   const pivot=V(0,2.48,0);
   this.rod(root,V(-.48,2.55,-.12),pivot,.026);
   this.rod(root,V(.48,2.55,-.12),pivot,.026);
   this.rod(root,V(0,2.55,-.12),pivot,.035);
   this.mesh(root,new THREE.SphereGeometry(.045,20,12),this.dark,pivot);
   const swing=new THREE.Group();swing.position.y=2.48;root.add(swing);root.userData.swing=swing;
   const body=this.mesh(swing,new THREE.CylinderGeometry(.235,.235,1.15,64,32),this.heavyLeather,V(0,-.94,0));body.name='Heavy bag leather';root.userData.soft=body;
   this.mesh(swing,new THREE.SphereGeometry(.235,48,20),this.heavyLeather,V(0,-1.515,0)).scale.y=.24;
   this.mesh(swing,new THREE.CylinderGeometry(.239,.239,.10,64),this.dark,V(0,-.40,0));
   for(let i=0;i<4;i++){
    const a=i*Math.PI/2;this.rod(swing,V(0,-.06,0),V(Math.cos(a)*.16,-.36,Math.sin(a)*.16),.009,this.accent);
   }
   for(const y of [-.68,-1.10])this.mesh(swing,new THREE.TorusGeometry(.236,.004,6,64),this.accent,V(0,y,0)).rotation.x=Math.PI/2;
   window.GymDetails?.heavy(root);
   // The stand, hanging bag and stitched seam own their geometry. The
   // leather/dark/accent materials and coach's bump map belong to the arena
   // and must survive retiring the station.
   const geometries=new Set(),shared=new Set([this.dark,this.leather,this.heavyLeather,this.accent]);
   root.traverse(node=>{if(node.isMesh&&node.geometry)geometries.add(node.geometry);});
   const seam=root.getObjectByName('Fine stitched seams'),seamMaterial=seam?.material;
   root.userData.releaseArenaHeavy=()=>{
    for(const g of geometries)g.dispose();
    if(seamMaterial&&!shared.has(seamMaterial))seamMaterial.dispose();
   };
   return root;
  }
  releaseInactiveHeavy(){
   const heavy=this.models.heavy;
   if(this.mode==='heavy'||!heavy||heavy.parent||!heavy.userData.releaseArenaHeavy)return false;
   delete this.models.heavy;
   heavy.userData.releaseArenaHeavy();
   delete heavy.userData.releaseArenaHeavy;
   return true;
  }
  dummy(){
   const root=new THREE.Group();root.name='Freestanding anatomical training dummy';
   const base=this.mesh(root,new THREE.CylinderGeometry(.31,.35,.22,64),this.dark,V(0,.11,0));base.name='Weighted base';
   for(const y of [.055,.11,.17])this.mesh(root,new THREE.TorusGeometry(.335,.007,6,64),this.dark,V(0,y,0)).rotation.x=Math.PI/2;
   this.mesh(root,new THREE.CylinderGeometry(.066,.078,.71,32),this.dark,V(0,.55,0));
   this.mesh(root,new THREE.CylinderGeometry(.083,.083,.06,32),this.accent,V(0,.64,0));
   for(let y=.35;y<.70;y+=.07)this.mesh(root,new THREE.SphereGeometry(.009,8,6),this.accent,V(0,y,.069));
   // Flexible captive joint: the torso rotates around the top of the post,
   // never around a point floating above the mount.
   const swing=new THREE.Group();swing.position.y=.74;root.add(swing);root.userData.swing=swing;
   const socket=this.mesh(root,new THREE.SphereGeometry(.092,24,16),this.dark,V(0,.74,0));
   socket.name='Dummy captive pivot';
   const collar=this.mesh(swing,new THREE.CylinderGeometry(.105,.095,.18,24),this.dark,V(0,.025,0));
   collar.name='Dummy joint collar';
   // A molded anatomical bust, built as a joined surface like the coach.
   const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
   const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(256,256);let seed=7621;
   for(let i=0;i<256*256;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=115+(seed>>>25);pixels.data[i*4]=pixels.data[i*4+1]=pixels.data[i*4+2]=v;pixels.data[i*4+3]=255;}
   ctx.putImageData(pixels,0,0);const pores=new THREE.CanvasTexture(canvas);pores.wrapS=pores.wrapT=THREE.RepeatWrapping;pores.repeat.set(8,8);
   const skin=material({color:0xb78360,roughness:.64,bumpMap:pores,bumpScale:.0009,vertexColors:true});
   const rubber=material({color:0x302b29,roughness:.73});
   const inset=material({color:0x594036,roughness:.87}),eye=material({color:0x342a24,roughness:.69}),lip=material({color:0x94684f,roughness:.72});
   const volumes=[
    [[0,.27,.015],[.155,.24,.115]],[[0,.45,.015],[.215,.26,.14]],
    [[0,.61,.015],[.265,.24,.155]],[[0,.73,.025],[.265,.11,.135]],
    [[-.14,.655,-.065],[.155,.125,.135]],[[.14,.655,-.065],[.155,.125,.135]],
    [[-.278,.665,.01],[.088,.13,.105]],[[.278,.665,.01],[.088,.13,.105]],
    [[-.13,.77,.025],[.13,.115,.105]],[[.13,.77,.025],[.13,.115,.105]],
    [[0,.86,.015],[.085,.12,.085]],[[0,1.073,.012],[.135,.181,.125]],
    [[0,.984,-.025],[.113,.092,.112]],[[0,.949,-.067],[.075,.038,.075]],
    [[-.076,1.052,-.077],[.06,.076,.071]],[[.076,1.052,-.077],[.06,.076,.071]],
    [[-.052,1.12,-.112],[.048,.022,.038]],[[.052,1.12,-.112],[.048,.022,.038]],
    [[0,1.076,-.118],[.025,.057,.048]],[[0,1.036,-.151],[.030,.026,.032]]
   ];
   for(const y of [.34,.435,.525])for(const side of [-1,1])volumes.push([[side*.065,y,-.111],[.064,.043,.034]]);
   const ell=(p,c,r)=>(Math.hypot((p.x-c[0])/r[0],(p.y-c[1])/r[1],(p.z-c[2])/r[2])-1)*Math.min(...r);
   const field=p=>{
    let d=10;
    for(const [c,r] of volumes){const b=ell(p,c,r),h=Math.max(.018-Math.abs(d-b),0)/.018;d=Math.min(d,b)-h*h*.018*.25;}
    for(const side of [-1,1]){
     d=Math.max(d,-ell(p,[side*.052,1.096,-.129],[.033,.016,.022]));
     d=Math.max(d,-ell(p,[side*.018,1.027,-.172],[.009,.006,.012]));
    }
    return Math.max(d,-ell(p,[0,.994,-.137],[.047,.007,.022]));
   };
   if(!TrainingArena.dummySculpt)TrainingArena.dummySculpt=window.EQUIPMENT_SURFACES?.dummy?CoachSurface.fromPacked(window.EQUIPMENT_SURFACES.dummy):CoachSurface(field,[-.38,.03,-.215],[.38,1.27,.19],.0115);
   const geometry=TrainingArena.dummySculpt.clone(),colour=[],pos=geometry.attributes.position;
   for(let i=0;i<pos.count;i++){
    const y=pos.getY(i),x=pos.getX(i),shade=.93+.035*Math.sin(y*8)+.025*Math.cos(x*13);
    colour.push(shade,shade*.985,shade*.97);
   }
   geometry.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
   const torso=this.mesh(swing,geometry,skin);torso.name='Sculpted anatomical rubber bust';root.userData.soft=torso;
   // Eyes sit inside carved orbits, with molded lids, nostrils, lips and ears.
   for(const side of [-1,1]){
    this.ellipsoid(swing,inset,V(side*.052,1.096,-.122),V(.029,.012,.012));
    this.ellipsoid(swing,eye,V(side*.052,1.096,-.134),V(.017,.007,.005));
    this.ellipsoid(swing,skin,V(side*.136,1.07,.007),V(.024,.043,.026));
    this.ellipsoid(swing,inset,V(side*.151,1.071,-.004),V(.007,.027,.015));
    this.ellipsoid(swing,inset,V(side*.018,1.027,-.172),V(.007,.004,.006));
    this.rod(swing,V(side*.095,.756,-.097),V(side*.20,.727,-.105),.004,skin);
   }
   this.ellipsoid(swing,lip,V(0,1.003,-.145),V(.045,.010,.009));
   this.ellipsoid(swing,lip,V(0,.984,-.14),V(.044,.010,.011));
   this.mesh(swing,new THREE.CylinderGeometry(.16,.115,.12,48),rubber,V(0,.13,0));
   for(const y of [.34,.49,.66]){
    this.mesh(swing,new THREE.TorusGeometry(.026,.0015,6,40),this.accent,V(0,y,y>.6?-.176:-.151)).name='Embossed precision target';
   }
   // Mold seams and recessed adjustment hardware read as actual equipment.
   const seam=material({color:0x8e6248,roughness:.8});
   for(const side of [-1,1])this.rod(swing,V(side*.225,.43,.09),V(side*.267,.66,.06),.0025,seam);
   this.mesh(root,new THREE.CylinderGeometry(.078,.078,.035,32),this.accent,V(0,.40,0));
   this.rod(root,V(-.055,.40,.04),V(-.12,.40,.04),.012,this.dark);
   root.userData.artRevision=75;
   // Only the dummy instance owns these geometries, materials and its pore texture.
   // The arena's dark/accent materials and the static sculpt template are shared.
   const geometries=new Set();
   root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);});
   root.userData.releaseArenaDummy=()=>{
    for(const item of geometries)item.dispose();
    for(const item of [skin,rubber,inset,eye,lip,seam])item.dispose();
    pores.dispose();
   };
   return root;
  }
  releaseInactiveDummy(){
   const dummy=this.models.dummy;
   if(this.mode==='dummy'||!dummy||dummy.parent||!dummy.userData.releaseArenaDummy)return false;
   delete this.models.dummy;
   dummy.userData.releaseArenaDummy();
   delete dummy.userData.releaseArenaDummy;
   return true;
  }
  speed(){
   const root=new THREE.Group();root.name='Speed bag and rebound platform';
   this.rod(root,V(.48,.04,.12),V(.48,2.37,.12),.036);
   this.rod(root,V(.48,2.37,.12),V(0,2.37,0),.025);
   this.rod(root,V(.20,.025,-.35),V(.70,.025,.40),.04);
   const wood=material({color:0x9a7450,roughness:.75});
   this.mesh(root,new THREE.CylinderGeometry(.38,.38,.055,64),wood,V(0,2.27,0));
   this.mesh(root,new THREE.SphereGeometry(.027,16,12),this.accent,V(0,2.205,0));
   const swing=new THREE.Group();swing.position.y=2.20;root.add(swing);root.userData.swing=swing;
   const bag=this.mesh(swing,CoachSurface([[[0,-.17,0],[.115,.14,.115]],[[0,-.055,0],[.047,.085,.047]]],[-.15,-.34,-.15],[.15,.04,.15],.013),this.leather);bag.name='Pear-shaped speed bag';root.userData.soft=bag;
   this.rod(swing,V(0,0,0),V(0,-.03,0),.011,this.accent);window.GymDetails?.speed(root);
   // All meshes in this station are its own geometry. Only the platform,
   // bolts and stitched panels own their materials; the arena shares the
   // dark/accent/leather finishes with other targets (and the coach map).
   const shared=new Set([this.dark,this.leather,this.heavyLeather,this.accent]),geometries=new Set(),materials=new Set(),textures=new Set();
   root.traverse(node=>{
    if(!node.isMesh)return;
    geometries.add(node.geometry);
    for(const m of Array.isArray(node.material)?node.material:[node.material])if(m&&!shared.has(m)){materials.add(m);if(m.map)textures.add(m.map);}
   });
   root.userData.releaseArenaSpeed=()=>{
    for(const g of geometries)g.dispose();
    for(const m of materials)m.dispose();
    for(const t of textures)t.dispose();
   };
   return root;
  }
  releaseInactiveSpeed(){
   const speed=this.models.speed;
   if(this.mode==='speed'||!speed||speed.parent||!speed.userData.releaseArenaSpeed)return false;
   delete this.models.speed;
   speed.userData.releaseArenaSpeed();
   delete speed.userData.releaseArenaSpeed;
   return true;
  }
  /** Phones, before the town is built: the sparring partner of the last bout and the trainer with the pads leave memory (15 MB of
   *  numbers each, as much on the graphics chip). The next bout or pad drill builds one again. */
  releasePartners(){
   const e=this.engine,coaches=e.roster?.coaches||{},pads=this.padTrainers||{};let n=0;
   if(this.castOpponent||this.fightView||!window.GpuOnly?.small()||!window.StoryCast?.free)return n;
   for(const c of new Set([this.rabbit,...Object.values(pads)])){
    if(!c?.root||c===e.coach||c.character||c.root.parent)continue;
    for(const all of [coaches,pads])for(const k in all)if(all[k]===c)delete all[k];
    if(this.rabbit===c){this.rabbit=null;delete this.models.rabbit;}
    window.StoryCast.free(c.root);n++;
   }
   return n;
  }
  setTarget(mode){
   if(!['none','heavy','dummy','speed','rabbit'].includes(mode))mode='none';
   const e=this.engine;this.mode=mode;e.player?.reset();
   if(mode==='rabbit'){
    const species=e.coach.species==='rabbit'?'lion':'rabbit';
    // GOTR-0078: a story character (StoryCast.asOpponent) takes the partner slot while it is set.
    if(this.castOpponent){if(this.rabbit!==this.castOpponent){this.rabbit=this.castOpponent;this.models.rabbit=this.rabbit.root;}}
    else if(!this.rabbit||this.rabbit.character||this.rabbit.species!==species){this.rabbit=e.roster?.get(species)||new LionCoach(this.data,{species});this.models.rabbit=this.rabbit.root;this.rabbit.root.name=species+' sparring partner';}
   }
   // A bout can end while a fighter is tilted on the canvas. Practice always
   // starts upright, including the cached partner and both selectable species.
   e.coach.root.rotation.set(0,0,0);
   if(this.rabbit)this.rabbit.root.rotation.set(0,0,0);
   this.resetResponse(e.animTime);
   for(const child of [...this.group.children])if(child!==e.coach.root)this.group.remove(child);
   if(mode==='none'){
    e.scene.remove(this.group);e.scene.add(e.coach.root);e.coach.root.position.set(0,0,0);e.coach.root.rotation.y=0;
   }else{
    e.scene.add(this.group);this.group.add(e.coach.root);this.group.rotation.y=mode==='heavy'?1.88:1.02;
    e.coach.root.position.set(0,0,mode==='speed'?-.50:mode==='heavy'?-.675:-.61);e.coach.root.rotation.y=0;
    if(!this.models[mode]){
     if(mode==='rabbit'){
      this.rabbit=new LionCoach(this.data,{species:'rabbit'});this.models.rabbit=this.rabbit.root;this.rabbit.root.name='Rabbit sparring partner';
     }else this.models[mode]=this[mode]();
    }
    const target=this.models[mode];this.group.add(target);target.position.set(0,0,mode==='speed'?.27:mode==='dummy'?.70:mode==='rabbit'?.79:.82);
    if(mode==='rabbit')target.rotation.y=Math.PI;
   }
   this.group.updateMatrixWorld(true);e.lastRenderStamp=null;
   this.update(e.animTime,e.technique,e.currentAnim);this.fitCamera(e.camera);
  }
  fitCamera(camera){
   if(this.mode==='none'){this.engine.fitCameraToModel(this.engine.demoModel);return;}
   const height=this.mode==='rabbit'?2.65:this.mode==='heavy'?2.65:2.42;
   // Conservative swept envelope for both fighters, bag hardware and full reach.
   const width=1.9+Math.abs(Math.sin(this.group.rotation.y-(this.engine.viewControls?.yaw||0)))*.45;
   const fov=THREE.MathUtils.degToRad(camera.fov);
   const nearDepth=.65*Math.abs(Math.cos(this.group.rotation.y-(this.engine.viewControls?.yaw||0)))+.40;
   const distance=Math.max(height/(2*Math.tan(fov/2)),width/(2*Math.tan(fov/2)*Math.max(.2,camera.aspect)))*1.12+nearDepth;
   camera.position.set(0,1.78,distance);camera.lookAt(0,height*.49,0);this.engine.viewControls?.refit(V(0,height*.49,0));
  }
  aim(move){
   if(!punches.includes(move))return null;
   const s=['cross','rear_hook','rear_uppercut'].includes(move)?1:-1;
   if(move.includes('uppercut'))return null;
   if(move.includes('hook'))return [s*.19,this.mode==='rabbit'?1.88:this.mode==='dummy'?1.76:1.80,this.mode==='dummy'?.90:.86];
   return null;
  }
  heavyTarget(move,coach,shoulder){
   const body=this.models.heavy.userData.soft,s=['cross','rear_hook','rear_uppercut'].includes(move)?1:-1;
   const matrix=this.committedAim?new THREE.Matrix4().multiplyMatrices(this.group.matrixWorld,this.committedAim):body.matrixWorld;
   const toLocal=p=>p.applyMatrix4(new THREE.Matrix4().copy(matrix).invert());
   let x=move.includes('hook')?s*.16:move.includes('uppercut')?s*.045:s*.025;
   const y=move.includes('uppercut')?.02:move.includes('hook')?-.025:.14;
   let z=-Math.sqrt(.235*.235-x*x);
   if(shoulder&&move.includes('hook')){
    // Intersect the upper-arm reach circle with the elbow positions that keep
    // the forearm normal to the cylindrical bag. Do not bend the wrist to aim.
    const side=s<0?'L':'R',p=toLocal(coach.root.localToWorld(shoulder.clone()));
    const upper=coach.joints['elbow'+side].position.length(),forearm=coach.joints['hand'+side].position.length();
    const radius=.235-.105+.204+forearm,dy=p.y-(y-.026),reach2=Math.max(.001,upper*upper-dy*dy);
    const v=V(-p.x,0,-p.z),distance=v.length();v.normalize();
    const cosine=Math.max(-.995,Math.min(.995,(distance*distance+radius*radius-reach2)/(2*radius*Math.max(.001,distance))));
    const direction=v.clone().multiplyScalar(cosine).addScaledVector(V(v.z,0,-v.x),-s*Math.sqrt(1-cosine*cosine));
    x=-.235*direction.x;z=-.235*direction.z;
   }
   const normal=V(x,0,z).normalize();
   // Commit beyond the resting leather so foam receives the follow-through.
   // Limb lengths stay fixed; the bag takes momentum after the glove releases.
   const through=move==='jab'||move==='cross'?.145:.105;
   const point=V(x,y,z).addScaledVector(normal,-through);
   const target=coach.root.worldToLocal(point.applyMatrix4(matrix));
   const outward=normal.transformDirection(matrix).applyQuaternion(coach.root.getWorldQuaternion(new THREE.Quaternion()).invert());
   return {point:target,direction:outward.negate()};
  }
  solveHeavyContact(previous,current,velocity,dt,event,move){
   const bag=this.springs.heavy,swing=this.models.heavy.userData.swing,loads=[];let entry=null;
   if(!(dt>0))return {loads};
   const count=Math.max(1,Math.ceil(dt*240-1e-7)),step=dt/count;
   for(let i=1;i<=count;i++){
    bag.step(step);this.applyDynamics();
    const centre=this.group.localToWorld(previous.clone().lerp(current,i/count)),contact=this.collision(centre,'heavy');
    if(contact.penetration<=0)continue;
    const inverse=swing.getWorldQuaternion(new THREE.Quaternion()).invert();
    const localPoint=swing.worldToLocal(contact.point.clone()),normal=contact.normal.clone().applyQuaternion(inverse),speed=velocity.clone().applyQuaternion(inverse);
    let impact={impulse:0,closing:0};
    const relative=speed.clone().sub(bag.velocity.clone().cross(localPoint));
    const rising=move.includes('uppercut')?Math.max(0,relative.y):0;
    if(!this.impacts.has(event)&&Math.max(-relative.dot(normal),rising*.70)>.1){
     impact=bag.impact(localPoint,normal,speed,strikingMass(move));
     // Tangential lift transfers only friction-limited momentum. Torque comes
     // from the contact lever arm and mass, never a second arbitrary kick.
     if(rising>.1){
      const lift=Math.min(impact.impulse*.30,rising*strikingMass(move)*.20);
      bag.velocity.add(localPoint.clone().cross(V(0,lift,0)).divide(bag.inertia));
      impact.closing=Math.max(impact.closing,rising*.30);
     }
     this.impacts.add(event);
     if(this.impacts.size>64)this.impacts.delete(this.impacts.values().next().value);
     entry=contact;
    }
    const load=bag.contact(localPoint,normal,speed,contact.penetration,step);
    load.impactImpulse=impact.impulse;load.incomingSpeed=impact.closing;
    if(load.normalForce>0)loads.push({...load,point:contact.point.toArray(),normal:contact.normal.toArray()});
   }
   this.applyDynamics();return {loads,entry};
  }
  resetResponse(time=0){
   this.previousTime=time;this.previousFists={};this.swingSeen=new Set();this.seen.clear();this.hasFrame=false;this.followBeat=-1;this.followAdvance=0;this.committedAim=null;this.aimBeat=-1;this.impacts=new Set();this.impactPulse={};this.rabbitHit=null;this.partnerStep=null;for(const spring of Object.values(this.pushback))spring.reset();
   for(const spring of [...Object.values(this.springs),...Object.values(this.recoil)])spring.reset();
   for(const [actor,coach] of [['lion',this.engine.coach],['rabbit',this.rabbit]]){
    this.pressures[actor]={L:0,R:0};if(coach){coach.aimWristGuide=null;for(const side of ['L','R'])coach.deformGlove(side,0);}
   }
   for(const model of Object.values(this.models)){
    const swing=model.userData.swing;if(swing){swing.rotation.set(0,0,0);if(model===this.models.heavy||model===this.models.dummy)swing.position.z=0;}
    const soft=model.userData.soft;if(soft&&(soft.userData.softRest||window.BoxingPadding?.state(soft)))this.deformSurface(soft,null,0);
   }
  }
  // Partner footwork after a hit: step back (one foot, then the other), pause, step in again. The root
  // moves by the coach's ringStep ease while each foot only moves in its own lifted swing, so planted feet stay put.
  partnerFootwork(time){
   const step=this.partnerStep;if(!step)return;const out=.30,hold=.14,back=.40,u=time-step.start;
   if(u<0||u>=out+hold+back){this.partnerStep=null;return;}
   const phase=u<out?'out':u<out+hold?'hold':'back',p=phase==='out'?u/out:phase==='back'?(u-out-hold)/back:1,ease=p*p*(3-2*p);
   step.offset=step.distance*(phase==='out'?ease:phase==='back'?1-ease:1);
   // The partner faces the hero (root turned 180 degrees): backwards is its local -z.
   step.ring=phase==='hold'?null:{phase:p,ease,weight:1,turn:0,delta:[0,0,phase==='out'?-step.distance:step.distance]};
  }
  applyDynamics(){
   const target=this.models[this.mode],swing=target?.userData.swing;
   if(swing){const p=this.springs[this.mode].position,limit=this.mode==='heavy'?.27:this.mode==='dummy'?.14:.90;
    if(this.mode==='heavy')swing.rotation.set(p.x,p.y,p.z);
    else if(this.mode==='dummy')swing.rotation.set(.24*Math.tanh(p.x/.24),.055*Math.tanh(p.y/.18),.17*Math.tanh(p.z/.17));
    else swing.rotation.set(p.x,.18*Math.tanh(p.y/.18),p.z);
    if(this.mode==='dummy')swing.position.z=0; // Keep torso connected to its fixed stand pivot.
    // Keep the heavy bag's suspension pivot attached to the frame. Punch
    // impulse is expressed by angular swing and soft-surface deformation;
    // translating the pivot detached the chains from the hanger.
    if(this.mode==='heavy')swing.position.z=0;
   }
   // GOTR-0028: the partner gives ground only through its own steps (partnerFootwork); the root no longer glides on planted feet.
   if(this.mode==='rabbit'&&this.rabbit)this.rabbit.root.position.z=.79+(this.partnerStep?.offset||0);
   this.group.updateMatrixWorld(true);
  }
  closest(centre,object,shape,radius=.064){
   object.updateWorldMatrix(true,false);
   // Hundreds of contact samples can share a posed head/torso transform.
   // Cache by the exact world matrix, including moving parents and scale;
   // arm/guard edits invalidate it immediately, not just on a frame boundary.
   const frames=this.contactTransforms||(this.contactTransforms=new WeakMap());let frame=frames.get(object);
   if(!frame){frame={world:new THREE.Matrix4(),inverse:new THREE.Matrix4(),normal:new THREE.Matrix3()};frames.set(object,frame);frame.world.copy(object.matrixWorld);frame.inverse.copy(object.matrixWorld).invert();frame.normal.getNormalMatrix(object.matrixWorld);}
   else if(!frame.world.equals(object.matrixWorld)){frame.world.copy(object.matrixWorld);frame.inverse.copy(object.matrixWorld).invert();frame.normal.getNormalMatrix(object.matrixWorld);}
   const p=centre.clone().applyMatrix4(frame.inverse);let point,normal,distance;
   if(shape.type==='cylinder'){
    const radial=Math.hypot(p.x,p.z)||1e-8,side=V(p.x/radial,0,p.z/radial);
    point=V(side.x*shape.radius,Math.max(-shape.halfHeight,Math.min(shape.halfHeight,p.y)),side.z*shape.radius);
    distance=p.distanceTo(point)*(radial<shape.radius&&Math.abs(p.y)<shape.halfHeight?-1:1);normal=side;
   }else{
    const c=V(...shape.centre),r=V(...shape.radius),q=p.clone().sub(c),unit=V(q.x/r.x,q.y/r.y,q.z/r.z),power=shape.power||2,length=Math.pow(Math.pow(Math.abs(unit.x),power)+Math.pow(Math.abs(unit.y),power)+Math.pow(Math.abs(unit.z),power),1/power)||1e-8;
    point=c.clone().add(V(unit.x/length*r.x,unit.y/length*r.y,unit.z/length*r.z));
    distance=p.distanceTo(point)*(length<1?-1:1);normal=V(Math.sign(unit.x)*Math.pow(Math.abs(unit.x),power-1)/r.x,Math.sign(unit.y)*Math.pow(Math.abs(unit.y),power-1)/r.y,Math.sign(unit.z)*Math.pow(Math.abs(unit.z),power-1)/r.z).normalize();
   }
   const worldPoint=point.applyMatrix4(object.matrixWorld),worldNormal=normal.applyMatrix3(frame.normal).normalize();
   return {point:worldPoint,normal:worldNormal,distance,penetration:radius-distance};
  }
  bodyContacts(point,coach,radius=.064){
   const shapes=[
    [coach.joints.head,{centre:[0,.13,.03],radius:[.17,.20,.17]},'head'],
    [coach.joints.head,{centre:[0,.065,.195],radius:[.135,.105,.125]},'head'],
    [coach.joints.chest,{centre:[0,.13,0],radius:[.315,.25,.27]},'body'],
    [coach.joints.spine,{centre:[0,.10,.015],radius:[.24,.23,.19]},'body'],
    // Convert the legacy shoulder volume by +90° around its local X.
    // New anatomical arm frames must not rotate an established hit volume.
    ...['L','R'].map(side=>[coach.joints['arm'+side],coach.armHingeFrame==='posterior-z'?{centre:[0,-.015,-.025],radius:[.135,.135,.145]}:{centre:[0,-.025,.015],radius:[.135,.145,.135]},'shoulder',side])
   ];
   return shapes.map(([bone,shape,kind,side])=>({...this.closest(point,bone,shape,radius),kind,side}));
  }
  bodyCollision(point,coach,radius=.064){return this.bodyContacts(point,coach,radius).sort((a,b)=>a.distance-b.distance)[0];}
  solidContact(point,receiver,actor,radius=.064){
   const hit=this.bodyCollision(point,receiver,radius);if(hit.penetration<=.012)return hit;
   const outward=actor.root.getWorldPosition(V()).sub(receiver.root.getWorldPosition(V()));outward.y=0;outward.normalize();
   if(hit.normal.dot(outward)<-.15){
    let lo=0,hi=.8;for(let k=0;k<12;k++){const mid=(lo+hi)/2;if(this.bodyCollision(point.clone().addScaledVector(outward,mid),receiver,radius).penetration>.012)lo=mid;else hi=mid;}
    return {...hit,normal:outward,penetration:hi+.012};
   }return hit;
  }
  collision(centre,receiver){
   if(receiver==='heavy')return {...this.closest(centre,this.models.heavy.userData.soft,{type:'cylinder',radius:.235,halfHeight:.575}),kind:'bag',receiver};
   if(receiver==='dummy'||receiver==='speed'){
    const soft=this.models[receiver].userData.soft,shapes=receiver==='speed'?[{centre:[0,-.17,0],radius:[.115,.14,.115]}]:[{centre:[0,1.06,0],radius:[.145,.18,.145]},{centre:[0,.52,0],radius:[.285,.37,.17]}];
    return {...shapes.map(shape=>this.closest(centre,soft,shape)).sort((a,b)=>a.distance-b.distance)[0],kind:'bag',receiver};
   }
   const coach=receiver==='lion'?this.engine.coach:this.rabbit,candidates=[];
   for(const side of ['L','R'])candidates.push({...this.closest(centre,coach.joints['hand'+side],{centre:[0,-.137,0],radius:[.091,.067,.068]}),kind:'glove',side,receiver});
   const guard=candidates.filter(c=>c.penetration>0).sort((a,b)=>a.distance-b.distance)[0];if(guard)return guard;
   candidates.push(...this.bodyContacts(centre,coach).map(hit=>({...hit,receiver})));
   return candidates.sort((a,b)=>a.distance-b.distance)[0];
  }
  deformSurface(mesh,contact,amount){
   if(window.BoxingPadding?.surface(mesh,contact,amount,this.mode))return;
   const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal;
   if(!mesh.userData.softRest){mesh.userData.softRest=new Float32Array(p.array);mesh.userData.normalRest=new Float32Array(n.array);}
   const rest=mesh.userData.softRest,norm=mesh.userData.normalRest;
   const depth=(this.mode==='heavy'?.060:this.mode==='dummy'?.030:.018)*amount;
   for(let i=0;i<p.count;i++){
    let x=rest[i*3],y=rest[i*3+1],z=rest[i*3+2],nx=norm[i*3],ny=norm[i*3+1],nz=norm[i*3+2];
    if(contact&&amount>0){
     const dx=x-contact.point.x,dy=y-contact.point.y,dz=z-contact.point.z,radius2=this.mode==='speed'?.080*.080:.115*.115;
     const falloff=Math.exp(-(dx*dx+dy*dy+dz*dz)/radius2),dent=depth*falloff;
     x-=contact.normal.x*dent;y-=contact.normal.y*dent;z-=contact.normal.z*dent;
     const dot=dx*nx+dy*ny+dz*nz,k=2*dent/radius2;
     const tx=dx-nx*dot,ty=dy-ny*dot,tz=dz-nz*dot;
     nx-=k*tx;ny-=k*ty;nz-=k*tz;const length=Math.hypot(nx,ny,nz)||1;nx/=length;ny/=length;nz/=length;
    }
    p.setXYZ(i,x,y,z);n.setXYZ(i,nx,ny,nz);
   }
   p.needsUpdate=n.needsUpdate=true;mesh.userData.dentAmount=amount;
  }
  update(time,technique,combo){
   const context=[this.mode,technique,combo,this.engine.randomSeed,this.engine.practiceTiming,this.engine.practiceSeed,this.engine.speedDrill].join('|');
   const equipment=['heavy','dummy','speed'].includes(this.mode);
   // Fixed pose/contact ticks make a 90/144 Hz display transfer the same
   // momentum as a 60 Hz display. At most 8.3 ms of display latency.
   const target=equipment?Math.floor((time+1e-9)*120)/120:time,elapsed=target-this.previousTime;
   if(equipment&&context===this.context&&elapsed>=-1e-8&&elapsed<=.25){
    const begin=this.previousTime,beginTick=Math.round(begin*120),count=Math.round(target*120)-beginTick,contacts=[],loads=[],swings=[],platformContacts=[];let result;
    if(count===0)return this.step(begin,technique,combo);
    for(let i=1;i<=count;i++){result=this.step((beginTick+i)/120,technique,combo);contacts.push(...result.contacts);loads.push(...result.loads);swings.push(...(result.swings||[]));platformContacts.push(...(result.platformContacts||[]));}
    result.contacts=contacts;result.loads=loads;result.swings=swings;result.platformContacts=platformContacts;return result;
   }
   return this.step(target,technique,combo);
  }
  step(time,technique,combo){
   const e=this.engine,mode=this.mode,context=[mode,technique,combo,e.randomSeed,e.practiceTiming,e.practiceSeed,e.speedDrill].join('|');
   if(context!==this.context||time<this.previousTime){this.resetResponse(time);this.context=context;}
   const dt=Math.max(0,time-this.previousTime);this.previousTime=time;
   for(const [key,spring] of Object.entries(this.springs))if(key!=='heavy'||mode!=='heavy')spring.step(dt);
   for(const spring of Object.values(this.recoil))spring.step(dt);
   for(const spring of Object.values(this.pushback))spring.step(dt);
   this.partnerFootwork(time);
   this.applyDynamics();
   const practiceTime=mode==='speed'?time:time*1.12;
   let frame=BOXING_ROUTINES.frame(practiceTime,mode==='speed'?'speedbag':technique,combo),heroSpec={move:frame.move,phase:frame.phase,attack:punches.includes(frame.move)},counter=BOXING_ROUTINES.opponent(frame),random=null;
   const generated=technique==='freestyle'&&mode!=='speed';
   if(generated){
    const seed=e.randomSeed??1,timing=e.practiceTiming||'sync';if(!this.routineDeck||this.routineDeck.seed!==seed||this.routineDeck.timing!==timing)this.routineDeck=new BOXING_ROUTINES.RoutineDeck(seed,timing);
    frame=this.routineDeck.frame(practiceTime);heroSpec={move:frame.move,phase:frame.phase,attack:punches.includes(frame.move)};counter=frame.rest?{move:'guard',phase:0,attack:false}:BOXING_ROUTINES.opponent(frame);
   }
   const varied=e.practiceTiming==='random'&&technique!=='random'&&!generated;
   if(varied){
    const seed=e.practiceSeed??1;
    if(!this.practiceClock||this.practiceClock.seed!==seed)this.practiceClock=new BOXING_ROUTINES.PracticeTimeline(seed);
    frame=this.practiceClock.frame(practiceTime,mode==='speed'?'speedbag':technique,combo);
    heroSpec={move:frame.move,phase:frame.phase,attack:punches.includes(frame.move),rest:frame.rest};
    counter=frame.rest?{move:'guard',phase:0,attack:false}:BOXING_ROUTINES.opponent(frame);
   }
   if(technique==='random'&&mode==='rabbit'){
    const seed=e.randomSeed??1;if(!this.randomSession||this.randomSession.seed!==seed||this.randomSession.timing!==(e.practiceTiming||'sync'))this.randomSession=new BOXING_ROUTINES.RandomSparring(seed,e.practiceTiming||'sync');
    random=this.randomSession.frame(practiceTime);heroSpec=random.lion;counter=random.rabbit;
    frame={...frame,move:heroSpec.move,phase:heroSpec.phase,index:random.index,random:true};
   }
   const manual=e.player?.frame(time);
   if(manual){
    heroSpec=manual;frame={...manual,moves:[manual.move],slot:0};
    if(mode==='rabbit'){
     if(!this.manualPartner)this.manualPartner=new BOXING_ROUTINES.RandomSparring(e.practiceSeed??81,'random');
     const exchange=this.manualPartner.frame(practiceTime);counter={...exchange.rabbit,index:exchange.index};
    }else counter={move:'guard',phase:.35,attack:false};
   }
   if(!manual&&!random){heroSpec.stepDirection=frame.stepDirection;heroSpec.defenceSide=frame.defenceSide;}
   if(mode==='heavy'&&!heroSpec.attack){this.springs.heavy.step(dt);this.applyDynamics();}
   const aimIndex=manual?'manual:'+frame.index:frame.index;
   if(mode==='heavy'&&this.followBeat!==aimIndex){
    const centre=e.coach.root.worldToLocal(this.models.heavy.userData.soft.getWorldPosition(V()));
    const rest=this.models.heavy.position.z-e.coach.root.position.z;
    this.followAdvance=Math.max(0,Math.min(.16,centre.z-rest));this.followBeat=aimIndex;
   }
   const speedMotion=mode==='speed'?(manual?{index:manual.index,phase:manual.phase,side:manual.side,legacy:false,clock:0,defenceMove:manual.move==='speedbag'?null:manual.move}:BOXING_ROUTINES.speedFrame(varied?(frame.index+frame.phase)*.678:time,e.speedDrill)):null;
   const mapped=!!manual||varied||frame.authoredTempo||mode!=='speed';
   const powered=mode==='heavy'||mode==='dummy';
   const beatPhase=frame.phase/(!manual&&technique==='combo'?.86:1);
   if(this.aimBeat!==aimIndex){this.committedAim=null;this.aimBeat=aimIndex;}
   if(mode==='heavy'&&heroSpec.attack&&beatPhase>=.18&&!this.committedAim){
    this.committedAim=new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().copy(this.group.matrixWorld).invert(),this.models.heavy.userData.soft.matrixWorld);
   }
   const active=mode!=='none'&&mode!=='speed';
   const pose=(coach,spec,actor,isHero)=>{
    const advance=active&&spec.attack?(spec.move.includes('uppercut')?(mode==='heavy'?.28:.24):spec.move.includes('hook')?(mode==='heavy'?.22:.16):0)+(mode==='heavy'?this.followAdvance:0):0;
    // GOTR-0051: orthodox stance at the bag, dummy and shadowboxing; the sparring station keeps its square guard
    // (its guarded-shot blocks, tests/contact, are timed on it).
    const options={stance:1,simulationTime:time,guardCover:manual&&mode!=='speed'?1:0,keepFaceClear:spec.move==='guard'||!!manual,guardHeight:spec.attack?1.72:undefined,hitReaction:actor==='rabbit'&&this.rabbitHit?{part:this.rabbitHit.part,move:this.rabbitHit.move,direction:this.rabbitHit.direction,side:this.rabbitHit.side,amount:this.rabbitHit.strength*(1-Math.exp(-Math.max(0,time-this.rabbitHit.time)/.025))*Math.exp(-Math.max(0,time-this.rabbitHit.time)/.25)}:null,power:spec.attack&&(powered||mode==='none'||mode==='rabbit')?1.12:1,defenceSide:spec.defenceSide,stepDirection:spec.stepDirection,stepAdvance:spec.stepAdvance,guardStyle:spec.guardStyle,brace:spec.brace,recoil:Math.min(.06,Math.max(0,this.recoil[actor].position.z)),advance,contactDrive:active&&spec.attack?(spec.move.includes('hook')?.05:spec.move.includes('uppercut')?.045:.028):0,duckDepth:spec.defend&&actor==='rabbit'?.32:undefined};
    if(spec.move==='step'&&!options.stepDirection&&!options.stepAdvance)options.stepDirection=frame.index%2?-1:1;
    if(isHero&&mode!=='speed'&&mode!=='rabbit'){options.cheekGuard=true;options.actionKey=(spec.rest||frame.rest?'rest:':'')+spec.move+':'+(spec.index??frame.index);} // GOTR-0032/0027: guard glove at the cheek, smooth action switches (not sparring: its guarded-shot blocks, tests/contact, are timed on the old hand paths)
    // GOTR-0051: a bracing sparring partner brings both gloves from the bladed guard to the blocking cover for that beat.
    if(actor==='rabbit'&&spec.move==='guard'&&spec.defend&&spec.brace&&!spec.rest)options.blockCover=spec.brace*smooth(spec.phase/.15)*(1-smooth((spec.phase-.80)/.20));
    // GOTR-0075: the Fighter's held Guard (player input) visibly closes both gloves to the blocking cover, eased so a hold stays closed.
    if(isHero){const want=manual&&spec.move==='guard'&&spec.defend&&!spec.rest?1:0,c=this.heroCover||(this.heroCover={v:0,t:time}),dt=Math.max(0,Math.min(.1,time-c.t));c.t=time;c.v+=(want-c.v)*(1-Math.exp(-dt/.06));if(want&&c.v<.35)c.v=.35;if(c.v>.01)options.blockCover=Math.max(options.blockCover||0,c.v);}
    if(actor==='rabbit'&&this.partnerStep?.ring)options.ringStep=this.partnerStep.ring;
    if(mode==='heavy'){
     const straight=spec.move==='jab'||spec.move==='cross';
     options.guardTightness=1;options.stanceWidth=spec.move.includes('uppercut')?.48:.54;options.stanceDepth=spec.move.includes('uppercut')?.44:.55;options.stanceDrop=.015;
     options.power=spec.attack?(straight?1.16:1.12):1;options.shoulderCover=straight?.055:0;options.armReachMargin=straight?.001:.002;options.chinTuck=.035;
     options.planStraight=true;
     if(straight){options.contactDrive=.065;options.straightRecovery=.22;}
     if(spec.move.includes('uppercut')){options.loadDuration=.22;options.riseDuration=.27;}
    }
    if(mode==='speed')options.keepFaceClear=true;
    if(mode==='speed'&&!frame.rest&&!speedMotion.defenceMove){
     // Closed wrist circles pass through the bag's lower striking lobe. Opposite
     // phases let one hand recover underneath while the other delivers.
     const angle=speedMotion.clock*Math.PI*2;options.limitSpeedReach=!speedMotion.legacy;
     if(varied)options.speedBagWeight=smooth(frame.phase/.12)*(1-smooth((frame.phase-.84)/.16));
     options.speedBagTargets={};
     for(const [side,offset] of [['L',0],['R',Math.PI]]){
      const q=speedMotion.legacy?angle+offset:speedMotion.phase*Math.PI*2;
      const on=speedMotion.legacy||speedMotion.side===side,blend=speedMotion.legacy?1:smooth(speedMotion.phase/.16)*(1-smooth((speedMotion.phase-.82)/.18));
      const guard=V(side==='L'?-.185:.18,1.68,side==='L'?.31:.28),target=V(side==='L'?-.10:.10,1.84+.055*Math.sin(q),.50-.10*Math.cos(q));
      options.speedBagTargets[side]=guard.lerp(target,on?blend:0).toArray();
     }
    }
    if(isHero){options.target=active?this.aim(spec.move):null;
     if(mode==='dummy'&&spec.attack){
      options.strikeHeight=1.76;options.levelChange=.025;options.upperWristHeight=1.64;
      if(spec.move.includes('uppercut')){
       options.loadDuration=.22;
       // Aim below the live chin instead of extending beside the head.
       const side=spec.move==='uppercut'?-1:1;
       const wrist=this.models.dummy.userData.swing.localToWorld(V(side*.035,.90,-.18));
       options.uppercutBagTarget=coach.root.worldToLocal(wrist).toArray();
      }
     }
     if(mode==='heavy'&&spec.attack){
      const target=this.heavyTarget(spec.move,coach);options.target=null;options.knuckleTarget=target.point.toArray();options.strikeDirection=target.direction.toArray();
      options.knucklePlanner=shoulder=>this.heavyTarget(spec.move,coach,shoulder);
      options.strikeHeight=target.point.y-.026;options.levelChange=spec.move==='jab'||spec.move==='cross'?.018:.065;options.upperLoadHeight=1.18;options.upperWristHeight=1.76;
      if(spec.move.includes('uppercut')){
       // Use the same moving physical bag target as the jab, but keep
       // the uppercut's rising wrist path and single IK solve.
       const wrist=target.point.clone().addScaledVector(target.direction,-.12);
       options.uppercutBagTarget=wrist.toArray();
      }
     }
    }
    else if(spec.attack){options.target=spec.move.includes('uppercut')?null:spec.move.includes('hook')?[-.02,1.86,.91]:[0,1.82,1.01];options.advance=spec.move.includes('hook')?.15:advance;}
    const poseRest=manual&&!isHero?!!spec.rest:frame.rest;
    const motionTime=mapped?(poseRest?time:mode==='speed'?(frame.index+frame.phase)*1.22:powered&&spec.attack?powerPhase(beatPhase)*1.22:spec.phase*1.22):mode==='speed'?time*1.8:powered&&spec.attack?powerPhase(beatPhase)*1.22:random||!isHero?spec.phase*1.22:time;
    if(mode==='speed'&&speedMotion.defenceMove){options.defenceSide=speedMotion.index%2?1:-1;return coach.update(speedMotion.phase*1.22,speedMotion.defenceMove,combo,options);}
    return coach.update(motionTime,mapped?(poseRest?'guard':mode==='speed'?'speedbag':spec.move):mode==='speed'?'speedbag':(powered&&spec.attack)||random||!isHero?spec.move:technique,combo,options);
   };
   const hero=pose(e.coach,heroSpec,'lion',true);let partner=mode==='rabbit'?pose(this.rabbit,counter,'rabbit',false):null;
   this.group.updateMatrixWorld(true);
   const desired={lion:{L:0,R:0},rabbit:{L:0,R:0}},contacts=[],loads=[],swings=[];let dent=null;
   const examine=(actor,coach,metrics,spec,receiver)=>{
    const actorBeat=manual&&actor==='rabbit'?counter.index:frame.index;
    const actorRest=manual&&actor==='rabbit'?!!spec.rest:frame.rest;
    const scope=manual?'manual:':'';
    const swingKey=scope+actor+':'+actorBeat+':'+spec.move;
    if(mode!=='speed'&&spec.attack&&spec.phase>=.22&&spec.phase<.60&&dt>0&&dt<.1&&!this.swingSeen.has(swingKey)){
     this.swingSeen.add(swingKey);if(this.swingSeen.size>64)this.swingSeen.delete(this.swingSeen.values().next().value);
     swings.push({actor,move:spec.move});
    }
    // Only the fist rolling forward can initiate a speed-bag strike. The
    // recovering fist passes underneath while the swivel rebounds freely.
    const indices=actorRest||speedMotion?.defenceMove?[]:mode==='speed'?[speedMotion.legacy?speedMotion.index%2:speedMotion.side==='L'?0:1]:spec.attack?[['cross','rear_hook','rear_uppercut'].includes(spec.move)?1:0]:[];
    for(const index of [0,1]){
     const side=index?'R':'L',centre=coach.root.localToWorld(V(...metrics.gloves[index].knuckles));
     // Camera orbit rotates the whole scene; measure speed in the arena frame
     // so changing the view cannot add energy to a punch.
     const key=actor+side,localCentre=this.group.worldToLocal(centre.clone()),previous=this.previousFists[key];
     const velocity=previous&&dt>0?localCentre.clone().sub(previous).divideScalar(dt).applyQuaternion(this.group.getWorldQuaternion(new THREE.Quaternion())):V(...metrics.gloves[index].distal).transformDirection(coach.root.matrixWorld).multiplyScalar(1.8);
     if(!indices.includes(index)||!previous||!(dt>0)){this.previousFists[key]=localCentre;continue;}
     const beat=mode==='speed'?speedMotion.index:actorBeat,event=scope+actor+side+':'+beat;
     let heavyEntry=null;
     if(receiver==='heavy'){
      const result=this.solveHeavyContact(previous||localCentre,localCentre,velocity,dt,event,spec.move);loads.push(...result.loads);heavyEntry=result.entry;
     }
     let current=this.collision(centre,receiver),entry=heavyEntry||current;
     if(current.penetration<=0&&previous&&dt>0){const count=Math.min(16,Math.ceil(previous.distanceTo(localCentre)/.025));for(let i=1;i<count;i++){const c=this.collision(this.group.localToWorld(previous.clone().lerp(localCentre,i/count)),receiver);if(c.penetration>0){entry=c;break;}}}
     // The light speed bag yields at its swivel; leather compression stays
     // small rather than collapsing like a heavy foam target.
     const pressure=receiver==='speed'?Math.min(.12,smooth(Math.max(0,Math.min(1,current.penetration/.065)))):receiver==='heavy'?Math.max(0,Math.min(1,current.penetration*.6/.03612)):smooth(Math.max(0,Math.min(1,current.penetration/.065)));
     desired[actor][side]=Math.max(desired[actor][side],pressure);
     if(current.kind==='glove'&&pressure>0)desired[receiver][current.side]=Math.max(desired[receiver][current.side],pressure*.85);
     if(current.kind==='bag'&&pressure>0&&(!dent||pressure>dent.pressure))dent={...current,pressure:receiver==='heavy'?Math.max(0,Math.min(1,current.penetration*.4/.060)):pressure};
     if(entry.penetration>0){
      const uppercut=spec.move.includes('uppercut');
      // A rising fist can enter under the chin while moving nearly tangent to
      // the front surface: normal-only closing speed misses that impact.
      const closing=Math.max(0,-velocity.dot(entry.normal),uppercut?Math.max(0,velocity.y)*.70:0);
      if(!this.seen.has(event)&&closing>.02){
       this.seen.add(event);if(this.seen.size>64)this.seen.delete(this.seen.values().next().value);const magnitude=Math.max(.30,Math.min(1.3,.30+closing*.16));
       const force=velocity.clone().normalize().multiplyScalar(.45).addScaledVector(entry.normal,-.55).normalize().multiplyScalar(magnitude);
       if(entry.kind==='bag'&&receiver!=='heavy'){
        const target=this.models[receiver],swing=target.userData.swing,localPoint=swing.worldToLocal(entry.point.clone()),localForce=force.clone().transformDirection(new THREE.Matrix4().copy(swing.matrixWorld).invert()).multiplyScalar(magnitude);
        if(receiver==='speed'){
         // Effective angular mass at the swivel: a shallow touch cannot send
         // the bag flying, and a separating fist cannot add energy.
         const normal=entry.normal.clone().transformDirection(new THREE.Matrix4().copy(swing.matrixWorld).invert());
         const fistVelocity=velocity.clone().applyQuaternion(swing.getWorldQuaternion(new THREE.Quaternion()).invert());
         this.springs.speed.impact(localPoint,normal,fistVelocity);

        }else {
         // Torque is computed about the captive joint. Upward force at the
         // front of the face naturally tips it away without lifting its base.
         const torque=localPoint.clone().cross(localForce).multiplyScalar(1.25);
         this.springs[receiver].impulse(torque);
         const drive=velocity.clone().applyQuaternion(this.group.getWorldQuaternion(new THREE.Quaternion()).invert());
         this.pushback[receiver].impulse(V(0,0,Math.min(4.5,Math.max(0,drive.z)*.9)));}
       }else if(entry.kind!=='bag'){
        this.recoil[receiver].impulse(V(0,0,magnitude*.45));
        if(receiver==='rabbit'){
         this.rabbitHit={time,part:entry.kind==='head'?'head':entry.kind==='body'?'body':'shoulder',move:spec.move,direction:this.rabbit.localDirection(velocity).normalize().toArray(),side:side==='L'?-1:1,strength:Math.min(1.3,(uppercut?.70:.45)+closing*(uppercut?.20:.16))};
         const drive=velocity.clone().applyQuaternion(this.group.getWorldQuaternion(new THREE.Quaternion()).invert());
         // A solid blow makes the partner step back (rear foot first) and then step in again; lighter ones are absorbed by the body recoil above.
         const push=Math.min(4,Math.max(0,drive.z)*.95+(uppercut?Math.max(0,velocity.y)*.32:0));if(!this.partnerStep&&push>1.1)this.partnerStep={start:time,distance:Math.min(.16,push*.045),offset:0,ring:null};
        }
       }
       const transferred=receiver==='heavy'?loads.reduce((sum,l)=>sum+(l.impactImpulse||0),0):magnitude;
       if(entry.kind==='bag'){
        this.impactPulse[key]={time,amount:pressure,contact:entry};
        if(receiver!=='speed')this.recoil[actor].impulse(V(0,0,Math.min(.7,closing*.065)));
       }
       contacts.push({actor,side,receiver,move:spec.move,direction:velocity.clone().normalize().toArray(),kind:entry.kind,closingSpeed:closing,impulse:transferred,point:entry.point.toArray(),normal:entry.normal.toArray(),penetration:Math.max(0,current.penetration),...(receiver==='heavy'&&actor==='lion'&&manual?{bagActionId:manual.index}:{})});
      }
     }
     const pulse=this.impactPulse[key];
     if(pulse&&current.penetration>0){pulse.amount=Math.max(pulse.amount,pressure);pulse.contact=current;}
     if(pulse){
      const amount=pulse.amount*Math.exp(-(time-pulse.time)/.055);
      if(amount<.001)delete this.impactPulse[key];
      else {desired[actor][side]=Math.max(desired[actor][side],amount);if(!dent||amount*.55>dent.pressure)dent={...pulse.contact,pressure:amount*.55};}
     }
     this.previousFists[key]=localCentre;
    }
   };
   if(mode!=='none')examine('lion',e.coach,hero,heroSpec,mode);
   else if(heroSpec.attack&&heroSpec.phase>=.22&&heroSpec.phase<.60&&dt>0&&dt<.1){
    const key='solo:'+frame.index;if(!this.swingSeen.has(key)){this.swingSeen.add(key);if(this.swingSeen.size>64)this.swingSeen.delete(this.swingSeen.values().next().value);swings.push({actor:'lion',move:heroSpec.move});}
   }
   if(mode==='rabbit'){
    examine('rabbit',this.rabbit,partner,counter,'lion');
    for(let pass=0;pass<3;pass++){
     for(const [coach,receiver] of [[e.coach,'rabbit'],[this.rabbit,'lion']])for(const side of ['L','R'])coach.constrainGlove(side,p=>this.collision(p,receiver),.014);
     for(const [coach,receiver] of [[e.coach,this.rabbit],[this.rabbit,e.coach]])for(const side of ['L','R'])coach.constrainArm(side,(p,r)=>this.solidContact(p,receiver,coach,r),.012);
    }
   }
   for(const [actor,coach] of [['lion',e.coach],['rabbit',this.rabbit]])if(coach)for(const side of ['L','R']){
    const old=this.pressures[actor][side],goal=desired[actor][side],rate=goal>old?100:23;
    const amount=!this.hasFrame?goal:old+(goal-old)*(1-Math.exp(-rate*dt));
    this.pressures[actor][side]=amount<.0001?0:amount;coach.deformGlove(side,this.pressures[actor][side]);
   }
   const soft=this.models[mode]?.userData.soft;
   if(soft){
    if(dent){soft.userData.dent={point:soft.worldToLocal(dent.point.clone()),normal:dent.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(soft.matrixWorld).invert()).normalize()};}
    const old=soft.userData.dentAmount||0,goal=dent?.pressure||0,amount=!this.hasFrame?goal:old+(goal-old)*(1-Math.exp(-28*dt));
    if(amount>.0001||old>.0001)this.deformSurface(soft,soft.userData.dent,amount>.0001?amount:0);
   }
   this.hasFrame=true;this.group.updateMatrixWorld(true);
   const platformContacts=mode==='speed'?this.springs.speed.takeBounces().map(b=>({receiver:'platform',kind:'platform',closingSpeed:b.angularSpeed*.17,impulse:b.angularSpeed*.0085})):[];
   this.metrics={frame,counter,hero,partner,random,swings,platformContacts,speedDrill:speedMotion,practice:mapped?frame:null,contacts,loads,hit:desired.lion.L>0||desired.lion.R>0,mode,
    compression:{lion:{...this.pressures.lion},rabbit:{...this.pressures.rabbit}},reaction:mode in this.springs?this.springs[mode].position.toArray():null};return this.metrics;
  }
 }
 TrainingArena.powerPhase=powerPhase;
 window.TrainingArena=TrainingArena;
})();
