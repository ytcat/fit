/* Camera direction on top of RingCamera: a lockable side view that tracks both subjects (GOTR-0019)
   and the orbiting fight intro (GOTR-0020). Poses, physics, scoring and the fight clock are untouched:
   the director only places the camera, and holds the engine clock before the match's own countdown. */
(() => {
 const TAU=Math.PI*2,KEY='gotr-side-camera';
 const wrap=a=>{a=(a+Math.PI)%TAU;return (a<0?a+TAU:a)-Math.PI;},ease=(dt,tau)=>1-Math.exp(-dt/tau);
 // Critically damped spring: position AND velocity stay continuous, so the camera never jerks
 // when its goal changes (lock engaged, fighters turn, the frame widens).
 function damp(pose,key,target,tau,dt,angle){
  const v=pose.v||(pose.v={}),omega=2/tau,x=omega*dt,decay=1/(1+x+.48*x*x+.235*x*x*x),change=angle?wrap(pose[key]-target):pose[key]-target,step=((v[key]||0)+omega*change)*dt;
  v[key]=((v[key]||0)-omega*step)*decay;pose[key]=target+(change+step)*decay;if(angle)pose[key]=wrap(pose[key]);
 }
 const WORDS={
  en:{lock:'Side lock',label:'Lock the camera to a side view',skip:'Skip',front:'Front lock',frontLabel:'Lock the camera to a front view'},
  he:{lock:'נעילת צד',label:'נעילת המצלמה למבט מהצד',skip:'דילוג',front:'נעילה מלפנים',frontLabel:'נעילת המצלמה למבט מלפנים'},
  ru:{lock:'Вид сбоку',label:'Закрепить камеру сбоку',skip:'Пропустить',front:'Вид спереди',frontLabel:'Закрепить камеру спереди'}
 };
 const INTRO={seconds:5.2,countdown:3,turn:TAU,pullBack:3.2,rise:2.4,lookRise:.35};
 // Distance at which a width x height box fills the view, with the arena framing's own margins.
 function fitDistance(width,height,fov,aspect){const t=Math.tan(fov*Math.PI/360);return Math.max(height/(2*t),width/(2*t*Math.max(.2,aspect)))*1.10+.45;}
 // Orbit pose at intro progress u (0..1) around the pose the intro must end on. At u=1 it IS that pose.
 function introPose(end,u){const r=1-Math.sin(Math.min(1,Math.max(0,u))*Math.PI/2);return {lx:end.lx,ly:end.ly+INTRO.lookRise*r,lz:end.lz,angle:end.angle-INTRO.turn*r,dist:end.dist+INTRO.pullBack*r,cy:end.cy+INTRO.rise*Math.pow(r,1.3)};}
 // GOTR-0129: a ringless set (the Street, the Docks hangar, the Basement) has no grandstand to stand behind: facades, parked cars,
 // awnings, container stands and walls stand where a portrait phone would push the camera (10-13 m back). Such a set declares
 // the floor the camera may stand over (set.userData.cameraStage: room = polygon in set space, inside the walls and clear of
 // cars and props; top = highest lens, under banners, lamps and hooks; rise = how much higher per metre of distance, to look
 // over the heads of the people round the fight; pitch = steepest broadcast angle; lens = widest lens, as a zoom-out factor).
 // The camera keeps its direction and never leaves that floor; the distance it loses it takes back by rising up to that angle,
 // then by widening the lens. Every quantity is continuous in the pose, so an orbit or a follow never jumps.
 function stageFit(p,spec,matrix){
  const inv=new THREE.Matrix4().copy(matrix).invert(),o=new THREE.Vector3(p.lx,0,p.lz).applyMatrix4(inv),d=new THREE.Vector3(Math.sin(p.angle),0,Math.cos(p.angle)).transformDirection(inv);
  // Distance from the look point along the camera's bearing to the edge of the room (first crossing of the polygon).
  const room=spec.room;let exit=Infinity;
  for(let i=0;i<room.length;i++){const a=room[i],b=room[(i+1)%room.length],ex=b[0]-a[0],ez=b[1]-a[1],den=d.x*ez-d.z*ex;if(Math.abs(den)<1e-9)continue;
   const ax=a[0]-o.x,az=a[1]-o.z,t=(ax*ez-az*ex)/den,u=(ax*d.z-az*d.x)/den;if(t>=0&&u>=0&&u<=1&&t<exit)exit=t;}
  if(!Number.isFinite(exit))exit=p.dist;
  const ly=p.ly,need=Math.hypot(p.dist,Math.max(0,p.cy-ly)),dist=Math.max(0,Math.min(p.dist,exit)),top=spec.top||Infinity;
  let cy=Math.max(p.cy,ly+(spec.rise||0)*dist);
  if(dist<p.dist)cy=Math.max(cy,ly+Math.min(Math.sqrt(Math.max(0,need*need-dist*dist)),dist*(spec.pitch||0)));
  cy=Math.min(cy,top);
  const lens=Math.min(spec.lens||1,Math.max(1,need/Math.max(.1,Math.hypot(dist,cy-ly))));
  return {dist,cy,lens};
 }
 class CameraDirector {
  constructor(engine){
   this.engine=engine;this.mode='free';this.locked=false;this.pose=null;this.side=1;this.subjectKey='';this.direction=null;this.intro=null;this.seenFight=null;this.savedZoom=1;this.settleZoom=false;this.lang='';this.last='';
   try{this.locked=window.localStorage.getItem(KEY)==='1';}catch{/* Private mode: the lock simply starts off. */}
   this.mount();
  }
  // RingCamera asks these before it moves the camera or accepts an orbit drag.
  get owns(){return this.mode!=='free'&&!this.suspended;}
  // Shop previews and Fight Academy demos frame the stage themselves: the director stands aside.
  get suspended(){const e=this.engine,list=e.stage&&e.stage.classList;return !!(e.fightIQDemo||list&&list.contains('game-preview-live'));}
  get blocksOrbit(){return (this.mode==='lock'||this.mode==='intro')&&!this.suspended;}
  // The engine clock waits until only the match's own 3 s countdown is left, so the bell meets the final framing.
  get holdsClock(){return this.mode==='intro'&&this.intro.t<this.intro.seconds-INTRO.countdown;}
  reducedMotion(){try{return !!window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;}catch{return false;}}
  mount(){
   const stage=this.engine.stage;if(typeof document==='undefined'||!stage||!stage.append)return;
   const b=document.createElement('button');b.type='button';b.id='camLock';b.className='camera-lock-toggle';
   b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="5" y="10" width="14" height="10" rx="2.5" fill="currentColor"/></svg>';const caption=document.createElement('span');b.append(caption);this.caption=caption;
   b.setAttribute('aria-pressed',String(this.locked));b.addEventListener('click',()=>this.setLock(!this.locked));
   const hint=document.createElement('button');hint.type='button';hint.className='camera-intro-skip gr-skip';hint.hidden=true;
   hint.addEventListener('click',()=>this.skipIntro());
   stage.append(b,hint);this.button=b;this.hint=hint;this.paint();
  }
  paint(){
   if(!this.button)return;const lang=(window.app&&window.app.lang)||'en',front=this.engine.arena?.mode==='rope',key=lang+(front?':front':'');if(key===this.lang)return;this.lang=key;const w=WORDS[lang]||WORDS.en,label=front?w.frontLabel:w.label;
   this.caption.textContent=front?w.front:w.lock;this.button.setAttribute('aria-label',label);this.button.title=label;this.hint.textContent=w.skip;
  }
  setLock(on,instant){
   const e=this.engine;on=!!on;if(this.mode==='intro')this.skipIntro();this.locked=on;try{window.localStorage.setItem(KEY,on?'1':'0');}catch{/* Not persisted. */}
   if(this.button)this.button.setAttribute('aria-pressed',String(on));
   if(on){if(this.mode==='free'||this.mode==='release')this.engage();}
   else if(this.mode==='lock'){
    if(instant){this.mode='free';this.pose=null;if(e.camera){e.camera.zoom=this.savedZoom;e.camera.updateProjectionMatrix();}}
    else this.mode='release';
   }
   e.lastRenderStamp=null;
  }
  engage(){const c=this.engine.camera,resume=this.mode==='release'&&this.pose;if(this.mode==='free')this.savedZoom=c.zoom;this.mode='lock';this.pose=resume||this.freePose();this.subjectKey='';this.reachKey=null;this.reach=this.pose.dist;this.settleZoom=true;}
  userZoom(){this.settleZoom=false;}
  // The free orbit camera as RingCamera would place it, in the director's cylinder form.
  freePose(){
   const v=this.engine.viewControls,t=v.target,o=v.offset.clone().applyAxisAngle(new THREE.Vector3(0,1,0),v.yaw);
   return {lx:t.x,ly:t.y,lz:t.z,angle:Math.atan2(o.x,o.z),dist:Math.max(.1,Math.hypot(o.x,o.z)),cy:t.y+o.y};
  }
  subjects(){
   const e=this.engine,a=e.arena,fight=a&&a.mode==='fight'&&a.fightView&&a.fightView.coaches;
   if(fight)return {key:'fight',nodes:[fight.lion.root,fight.rabbit.root],yaw:a.group.rotation.y+Math.PI/2,frame:2.65};
   if(a&&a.mode!=='none'&&e.coach){
    // Equipment stations keep their target in arena.models; mitt work keeps its pad holder on the drill.
    const drill=a.careerDrill,target=drill&&drill.trainer?drill.trainer.root:a.models&&a.models[a.mode],pair=target&&target.parent&&a.mode!=='rope';
    return {key:a.mode,nodes:pair?[e.coach.root,target]:[e.coach.root],yaw:a.group.rotation.y,frame:a.mode==='rope'?(e.coach.species==='rabbit'?3.12:2.86):a.mode==='pads'?2.95:2.65};
   }
   const solo=e.activeModel||(e.coach&&e.coach.root);return solo?{key:'none',nodes:[solo],yaw:solo.rotation.y,frame:2.65}:null;
  }
  // GOTR-0047: two moments are framed from the FRONT instead of the side: the result ceremony (scoring and
  // the referee raising the winner's hand, both fighters lined up facing out of the ring) and locked rope
  // jumping. "Front" is where the subjects face (+Z of the rig), averaged over both fighters.
  front(){
   const e=this.engine,a=e.arena;if(!a||typeof THREE==='undefined')return null;
   const fight=a.mode==='fight'&&a.fightView,m=fight&&fight.match,ceremony=!!(m&&fight.coaches&&(m.phase==='scoring'||m.phase==='ceremony'));
   // GOTR-0076: the corner break frames both corners, then each corner in turn (fight-corner.js chooses the shots).
   const corner=fight&&m&&m.phase==='rest'&&fight.corner?.active&&fight.corner.cameraGoal?.(e.camera,this.freePose());if(corner)return corner;
   const rope=!fight&&a.mode==='rope'&&this.locked&&!!e.coach;if(!ceremony&&!rope)return null;
   const nodes=ceremony?[fight.coaches.lion.root,fight.coaches.rabbit.root]:[e.coach.root],P=nodes.map(n=>n.getWorldPosition(new THREE.Vector3()));
   let fx=0,fz=0;for(const n of nodes){const d=n.getWorldDirection(new THREE.Vector3());fx+=d.x;fz+=d.z;}
   let len=Math.hypot(fx,fz);if(len<.2){const y=a.group?a.group.rotation.y:0;fx=Math.sin(y);fz=Math.cos(y);len=1;}fx/=len;fz/=len;
   const mx=P.reduce((t,p)=>t+p.x,0)/P.length,mz=P.reduce((t,p)=>t+p.z,0)/P.length,gap=P.length>1?Math.hypot(P[1].x-P[0].x,P[1].z-P[0].z):0;
   const c=e.camera,width=ceremony?Math.max(2.8,gap+1.6):1.9,frame=ceremony?2.75:(e.coach.species==='rabbit'?3.12:2.86);
   const free=this.freePose(),dist=Math.min(12.5,fitDistance(width,frame,this.fov(),c.aspect));
   return {key:ceremony?'ceremony':'rope-front',goal:{lx:mx,ly:free.ly,lz:mz,angle:Math.atan2(fx,fz),dist,cy:free.cy+(ceremony?Math.max(0,dist-5.2)*.42:0)}};
  }
  // True side view: perpendicular to the line between the subjects, both framed with reach to spare.
  goal(){
   const st=this.front();if(st){this.subjectKey=st.key;return st.goal;}
   const s=this.subjects();if(!s)return null;
   const e=this.engine,c=e.camera,a=s.nodes[0].getWorldPosition(new THREE.Vector3()),b=s.nodes[1]?s.nodes[1].getWorldPosition(new THREE.Vector3()):null;
   let dx=Math.sin(s.yaw),dz=Math.cos(s.yaw),gap=0,mx=a.x,mz=a.z;
   if(b){
    const x=b.x-a.x,z=b.z-a.z;gap=Math.hypot(x,z);mx=(a.x+b.x)/2;mz=(a.z+b.z)/2;
    // In a clinch the line between two roots is noise: keep the last clear direction.
    if(gap>=.35){dx=x/gap;dz=z/gap;}else if(this.direction&&this.subjectKey===s.key){dx=this.direction.x;dz=this.direction.z;}
   }else{mx+=dx*.25;mz+=dz*.25;}
   if(this.subjectKey!==s.key||!this.direction){
    // Take the side the camera is already on, then keep it: each fighter stays on the same half of the screen.
    const p=this.pose||this.freePose(),ox=p.lx+Math.sin(p.angle)*p.dist-mx,oz=p.lz+Math.cos(p.angle)*p.dist-mz;
    this.side=ox*dz-oz*dx>=0?1:-1;this.subjectKey=s.key;
    // GOTR-0074: an orthodox fighter is open (chest, both gloves) toward its right: with a partner or target the side
    // view stands on the first subject's right, which is the Fighter's open side (in a bout the first subject is the
    // red corner; when the player's boxer is the other one the view takes the opposite side).
    if(b&&s.key!=='rope'){const view=e.arena&&e.arena.fightView,other=s.key==='fight'&&view&&view.coaches&&e.coach&&view.coaches.rabbit===e.coach;this.side=other?1:-1;}
   }
   this.direction={x:dx,z:dz};
   const width=Math.max(2.4,b?gap+1.0:2.4);
   // Look height and camera height are the station's own free framing: the tilt is the one the player knows.
   const free=this.freePose(),dist=Math.min(12.5,fitDistance(width,s.frame,this.fov(),c.aspect));
   // A narrow (portrait) screen pushes the camera back behind the arena's grandstand: rise with distance to see over it.
   return {lx:mx,ly:free.ly,lz:mz,angle:Math.atan2(this.side*dz,-this.side*dx),dist,cy:free.cy+(s.key==='fight'?Math.max(0,dist-5.2)*.42:0)};
  }
  follow(dt,snap){
   const g=this.goal();if(!g)return this.pose;
   // Widen at once when the fighters separate; give the room back slowly, so the frame never breathes.
   this.reach=snap||!this.pose||this.reachKey!==this.subjectKey?g.dist:Math.max(g.dist,this.reach-.3*dt);this.reachKey=this.subjectKey;
   if(snap||!this.pose){this.pose={...g,v:{}};return this.pose;}
   const p=this.pose;
   for(const key of ['lx','ly','lz','cy'])damp(p,key,g[key],.35,dt);damp(p,'angle',g.angle,.35,dt,true);damp(p,'dist',this.reach,.35,dt);
   return p;
  }
  // An arena with a low ceiling (the Basement) declares it on its set group; the intro orbit and the
  // portrait side lock would otherwise rise above the slab and show only its top. Rechecked once a second.
  // A built arena can declare camera limits on its set group: a low ceiling (the Basement) and a radius
  // that keeps the intro orbit inside interior walls. Without them the orbit rises above the slab or passes
  // behind partitions and the screen goes black. Rechecked once a second.
  // GOTR-0129: a ringless set also declares its camera floor (cameraStage, see stageFit); the node is kept to read its placement.
  limits(){
   const e=this.engine,arena=e.world?.arena;
   // The hall can still be visible when the engine switches to a gym station:
   // world.update runs after the director. The old set must not frame training.
   if(e.arena?.mode!=='fight'){this.limitsAt=-Infinity;return {top:0,radius:0,stage:null};}
   const now=typeof performance!=='undefined'?performance.now():Date.now(),set=arena?.children.find(n=>n.userData.arenaSet);
   if(this.limitsArena!==arena||this.limitsArenaVisible!==arena?.visible||this.limitsSet!==set){
    this.limitsArena=arena;this.limitsArenaVisible=arena?.visible;this.limitsSet=set;this.limitsAt=-Infinity;
   }
   if(!(now-this.limitsAt<1000)){
    this.limitsAt=now;let top=0,radius=0,stage=null;
    e.scene?.traverse?.(n=>{const u=n.userData;if(!u||!this.shown(n))return;if(u.cameraCeiling>0&&(!top||u.cameraCeiling<top))top=u.cameraCeiling;if(u.cameraRadius>0&&(!radius||u.cameraRadius<radius))radius=u.cameraRadius;if(u.cameraStage&&!stage)stage=n;});
    this.limitsNow={top,radius,stage};
   }return this.limitsNow||{top:0,radius:0,stage:null};
  }
  shown(n){for(let q=n;q;q=q.parent)if(q.visible===false)return false;return true;}
  ceiling(){return this.limits().top;}
  // The lens the framing is computed with: the camera's own, not the one widened for a ringless set.
  fov(){return this.lensBase||this.engine.camera.fov;}
  // Widen (k > 1) or give back the lens; the camera's own field of view is restored exactly.
  lens(k){const c=this.engine.camera;if(!(k>1.0005)&&!this.lensBase)return;if(!this.lensBase)this.lensBase=c.fov;
   const fov=k>1.0005?2*Math.atan(Math.tan(this.lensBase*Math.PI/360)*k)*180/Math.PI:this.lensBase;if(!(k>1.0005))this.lensBase=null;
   if(Math.abs(c.fov-fov)>1e-6){c.fov=fov;c.updateProjectionMatrix();}}
  place(p){
   const c=this.engine.camera,l=this.limits(),stage=l.stage&&this.engine.arena?.mode!=='none'?l.stage:null;let cy=p.cy,dist=l.radius&&this.mode==='intro'?Math.min(p.dist,l.radius):p.dist;
   if(stage){
    stage.updateWorldMatrix(true,false);
    const staged=stageFit({...p,dist},stage.userData.cameraStage,stage.matrixWorld);
    dist=staged.dist;cy=staged.cy;this.lens(staged.lens);
    this.stagePose=p;this.stageNode=stage;
    (this.stageMatrix ||= new THREE.Matrix4()).copy(stage.matrixWorld);
   }else{this.stagePose=null;this.stageNode=null;this.lens(1);}
   if(l.top)cy=Math.min(cy,l.top);
   c.position.set(p.lx+Math.sin(p.angle)*dist,cy,p.lz+Math.cos(p.angle)*dist);c.lookAt(p.lx,Math.min(p.ly,cy),p.lz);c.updateMatrixWorld(true);
  }
  // The result lineup can rotate the stage after update(). Refit the same pose in the new space before rendering.
  refitStage(){
   // ClubWorld may have exposed the new fight set after update(). Its first
   // drawn frame needs the same stage-aware camera as all subsequent frames.
   if(!this.suspended&&this.engine.arena?.mode==='fight'&&this.staged()&&this.stageNode!==this.limits().stage){this.update(0);return;}
   const stage=this.stageNode;
   if(!this.stagePose||!stage?.parent||this.suspended)return;
   stage.updateWorldMatrix(true,false);
   if(!this.stageMatrix.equals(stage.matrixWorld))this.place(this.stagePose);
  }
  // Free orbit in a ringless set: RingCamera keeps the player's orbit, the camera itself stays on the set's floor.
  staged(){const l=this.limits();return !!(l.stage&&this.engine.arena?.mode!=='none'&&this.engine.viewControls?.offset);}
  freeStage(){
   const v=this.engine.viewControls,c=this.engine.camera;
   if(!this.staged()){this.stagePose=null;this.stageNode=null;if(this.freeStaged||this.lensBase){this.freeStaged=false;this.lens(1);v.apply();return this.moved('free');}return false;}
   this.freeStaged=true;const p=this.freePose();this.place(p);
   return this.moved(['stage',p.lx,p.ly,p.lz,p.angle,p.dist,p.cy,c.zoom,c.fov].map(n=>typeof n==='number'?n.toFixed(5):n).join());
  }
  startIntro(){this.intro={t:0,seconds:INTRO.seconds};if(this.mode==='free')this.savedZoom=this.engine.camera.zoom;this.mode='intro';this.pose=null;if(this.hint)this.hint.hidden=false;}
  // A tap ends the orbit: the camera takes the short way from where it is to the fight framing.
  skipIntro(){
   if(this.mode!=='intro')return false;
   const end=this.locked?this.follow(0,!this.pose):this.freePose();this.pose=introPose(end,this.intro.t/this.intro.seconds);this.pose.angle=wrap(this.pose.angle);
   this.intro=null;this.mode=this.locked?'lock':'release';if(this.hint)this.hint.hidden=true;this.engine.lastRenderStamp=null;return true;
  }
  // Called once per displayed frame, before drawing. Returns true when the camera moved.
  update(dt){
   const e=this.engine,c=e.camera,v=e.viewControls;if(!c||!v||!v.target||!v.offset)return false;
   this.paint();dt=Math.min(Math.max(dt||0,0),.05);if(this.suspended){if(this.mode==='intro')this.skipIntro();this.stagePose=null;this.stageNode=null;this.lens(1);return false;}
   const fight=e.arena&&e.arena.mode==='fight'?e.arena.fightView:null;
   if(fight!==this.seenFight){
    // Station entry already fitted its camera, potentially using a widened arena lens.
    // Restore the original lens and refit once, before the station is painted.
    if(!fight&&this.seenFight&&this.lensBase){this.lens(1);if(e.arena?.mode&&e.arena.mode!=='none')e.arena.fitCamera?.(c);}
    this.seenFight=fight;this.limitsAt=-Infinity; // a new bout may stand in a new set: read its camera limits now
    if(this.mode==='intro'&&!fight)this.skipIntro();
    if(fight&&fight.match&&fight.match.phase==='intro'&&!(fight.match.time>.05)&&!this.reducedMotion())this.startIntro();
   }
   const ceremony=fight&&fight.match&&(fight.match.phase==='scoring'||fight.match.phase==='ceremony'),cornerBreak=!!(fight&&fight.match?.phase==='rest'&&fight.corner?.active),breakKey=cornerBreak?fight.match.round:null;
   if(this.mode==='free'){
    if(!this.locked&&ceremony&&this.stagedFight!==fight&&this.subjects()){this.stagedFight=fight;this.engage();this.autoStaged=true;}
    else if(!this.locked&&cornerBreak&&(this.stagedBreak?.fight!==fight||this.stagedBreak.round!==breakKey)&&this.subjects()){this.stagedBreak={fight,round:breakKey};this.engage();this.autoStaged=true;}
    else{if(!this.locked||!this.subjects())return this.freeStage();this.engage();}
   }
   if(this.mode==='lock'&&this.autoStaged&&(this.locked||!(ceremony||cornerBreak))){this.autoStaged=false;if(!this.locked)this.mode='release';}
   let pose;
   if(this.mode==='intro'){
    const i=this.intro;i.t+=dt;
    const end=this.locked?this.follow(dt,!this.pose):this.freePose();pose=introPose(end,i.t/i.seconds);
    if(i.t>=i.seconds){this.intro=null;if(this.hint)this.hint.hidden=true;if(this.locked){this.mode='lock';this.pose=end;}else{this.mode='free';this.pose=null;v.apply();return this.freeStage()||this.moved('free');}}
   }else if(this.mode==='lock'){
    pose=this.follow(dt);
    if(this.settleZoom){c.zoom+=(1-c.zoom)*ease(dt,.3);if(Math.abs(c.zoom-1)<.004){c.zoom=1;this.settleZoom=false;}c.updateProjectionMatrix();}
   }else{
    // Release: ease back to the free camera exactly as the player left it.
    const g=this.freePose(),p=this.pose||g;
    for(const key of ['lx','ly','lz','cy','dist'])damp(p,key,g[key],.22,dt);damp(p,'angle',g.angle,.22,dt,true);
    c.zoom+=(this.savedZoom-c.zoom)*ease(dt,.16);c.updateProjectionMatrix();pose=p;
    if(Math.abs(wrap(g.angle-p.angle))<.004&&Math.abs(g.dist-p.dist)<.01&&Math.hypot(g.lx-p.lx,g.ly-p.ly,g.lz-p.lz,g.cy-p.cy)<.01){this.mode='free';this.pose=null;c.zoom=this.savedZoom;c.updateProjectionMatrix();v.apply();return this.freeStage()||this.moved('free');}
   }
   if(!pose)return false;this.place(pose);
   return this.moved([pose.lx,pose.ly,pose.lz,pose.angle,pose.dist,pose.cy,c.zoom].map(n=>n.toFixed(5)).join());
  }
  moved(stamp){const changed=stamp!==this.last||stamp==='free';this.last=stamp;if(changed)this.engine.lastRenderStamp=null;return changed;}
 }
 const api={CameraDirector,fitDistance,introPose,INTRO,WORDS};
 if(typeof module!=='undefined')module.exports=api;
 if(typeof window!=='undefined'){window.CameraDirector=CameraDirector;window.CameraDirection=api;}
})();
