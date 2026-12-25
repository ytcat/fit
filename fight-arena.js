/* Fight-only scene/controller. Practice choreography remains independent. */
(() => {
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const travelPlanes=[[1,0,1.2],[-1,0,1.2],[0,1,1.2],[0,-1,1.2],[1,-1,.88]];
 const minimumTravelGap=1.30,minimumTravelGap2=minimumTravelGap**2;
 const other=a=>a==='lion'?'rabbit':'lion',rear=move=>['cross','rear_hook','rear_uppercut'].includes(move);
 // Only the authored Fight menu may select these rules. Adventure, cup, watch,
 // and scripted results keep their own pacing and progression.
 const standalone=opts=>opts.standaloneFight===true&&['quick','six','title','club','standalone90','standalone180'].includes(opts.preset)
  &&!opts.place&&!opts.scriptFirstBrick&&!opts.rivalId&&!opts.cupEntry&&!opts.watch;
 const RING_DISTANCE=Object.freeze({scale:1.15,stride:.54,stepTime:.47,opponentPause:.42});
 // A ring-space home for the official, inset from the ropes and outside
 // the fighters' diagonal travel corridor. Camera orbit never moves him.
 const REFEREE_STATION=Object.freeze({x:1.0,z:-1.0});
 // Fight-only clocks. Landmarks refer to the unchanged authored 3D poses.
 // Each limb type keeps its own path; a monotone Hermite clock changes how
 // fast that path is traversed, from load to sharp impact to settled guard.
 const rhythmClocks={
  straight:[[0,0,.49],[.33,.218,.76],[.48,.424,1.96],[.58,.520,.62],[.805,.671,.96],[.94,.93,1.12],[1,1,.62]],
  hook:[[0,0,.46],[.32,.219,.80],[.485,.423,1.86],[.59,.523,.64],[.805,.674,.98],[.94,.936,1.10],[1,1,.62]],
  upper:[[0,0,.47],[.35,.245,.77],[.50,.461,1.98],[.61,.547,.63],[.81,.687,.95],[.94,.938,1.08],[1,1,.62]]
 };
 function attackRhythm(move,phase,finisher){
  const k=move.includes('hook')?'hook':move.includes('uppercut')?'upper':'straight',a=rhythmClocks[k],x=clamp(phase);
  for(let i=1;i<a.length;i++){
   const [b,q,d]=a[i];if(x>b)continue;
   const [c,p,e]=a[i-1],w=b-c,t=(x-c)/w,t2=t*t,t3=t2*t;
   return (2*t3-3*t2+1)*p+(t3-2*t2+t)*w*e+(-2*t3+3*t2)*q+(t3-t2)*w*d;
  }
  return 1;
 }
 class FightArena {
  recoveryState(actor){
   const m=this.match,f=m.fighters[actor];this.downStarts=this.downStarts||{};
   if(!f.down){delete this.downStarts[actor];return {tilt:0,roll:0,down:0,sit:0,kneel:0,stand:0,shake:0,collapse:0};}
   if(this.downStarts[actor]==null)this.downStarts[actor]=m.time-m.phaseTime;
   const t=Math.max(0,m.time-this.downStarts[actor]),smooth=(a,b)=>{const v=clamp((t-a)/(b-a));return v*v*(3-2*v);};
   const fall=smooth(.14,.78),collapse=smooth(.035,.28)*(1-smooth(.40,.76)),sit=m.result?0:smooth(1.05,1.80),kneel=m.result?0:smooth(1.80,2.55),stand=m.result?0:smooth(2.55,3.60);
   const shock=m.result?0:clamp((t-3.60)/.85),shake=Math.sin(shock*Math.PI*4)*Math.sin(shock*Math.PI)*.075;
   const side=m.fighters[actor].reaction?.side===-1?-1:1;
   const impact=smooth(0,.13)*(1-smooth(.15,.43)),brace=smooth(.19,.52)*(1-smooth(.69,1.16));
   const rotate=fall*(1-.48*sit)*(1-.85*kneel)*(1-stand);
   return {tilt:-1.47*rotate-.10*impact,roll:side*(.15*brace+.07*rotate),down:fall*(1+.25*kneel)*(1-stand),sit,kneel,stand,shake,
    collapse,brace,side,impact,rest:fall*(1-sit),age:t};
  }
  downPose(coach,state){
   const j=coach.joints,weight=state.down,{collapse,impact,brace,side,rest}=state;
   // First lose balance at the hips and knees, then the shoulder catches
   // up. Incoming impact sets the direction; limbs land on separate beats.
   if(collapse>.001||impact>.001||rest>.001){
    j.hips.position.y-=.20*collapse;j.hips.position.z-=.065*collapse;
    j.hips.rotation.z+=side*.09*collapse;
    j.spine.rotation.x+=.20*collapse-.09*impact;
    j.chest.rotation.x+=.10*collapse-.05*impact;
    j.head.rotation.y-=side*.16*impact;j.head.rotation.x-=.15*impact;
    coach.root.updateMatrixWorld(true);
   }
   if(weight>.001||collapse>.001){
    for(const [side,s] of [['L',-1],['R',1]]){
     const foot=j['foot'+side],current=coach.point(foot),fold=s===state.side?1:.54,
       lying=V(s*.19,.105+.13*rest*fold,(side==='L'?.04:-.015)-.085*rest*fold),kneeling=V(s*.20,.105,side==='L'?.32:-.20);
     const target=lying.lerp(kneeling,state.kneel).lerp(current,state.stand);
     current.lerp(target,clamp(weight*1.4));
     current.y+=.10*collapse*fold;current.z-=.14*collapse*fold;
     coach.solve(j['thigh'+side],j['knee'+side],foot,current,V(s*.10,.05,1));
     const footQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12*weight,0,0));coach.orient(foot,footQ);
     const shin=coach.point(j['knee'+side]).sub(coach.point(foot)).normalize().applyQuaternion(footQ.clone().invert());foot.userData.bootAnkle.quaternion.setFromUnitVectors(V(0,1,0),shin);
    }
   }
   if(brace>.001||rest>.001){
    for(const [arm,s] of [['L',-1],['R',1]]){
     const hip=coach.point(j['arm'+arm]),release=clamp(brace*(s===side?.85:.42)+rest*(s===side?.90:.69));
     const wrist=coach.point(j['hand'+arm]).lerp(V(s*(s===side?.60:.47),s===side?1.58:1.25,.075+.14*brace),release);
     const max=j['elbow'+arm].position.length()+j['hand'+arm].position.length()-.003;
     wrist.copy(hip.clone().add(wrist.sub(hip).clampLength(.05,max)));
     coach.solve(j['arm'+arm],j['elbow'+arm],j['hand'+arm],wrist,V(s*.55,-.65,.20));
     const i=arm==='L'?0:1;
     coach.metrics.gloves[i]=coach.orientGlove(arm,0,V(0,-.48,-1));coach.metrics.hands[i]=coach.point(j['hand'+arm]).toArray();
    }
   }
   const rising=state.sit*(1-state.stand);
   if(rising>.001){
    const shoulder=coach.point(j.armR),target=coach.point(j.handR).lerp(V(.29,.55,.20),rising),reach=j.elbowR.position.length()+j.handR.position.length()-.002;
    target.copy(shoulder.clone().add(target.clone().sub(shoulder).clampLength(.05,reach)));
    coach.solve(j.armR,j.elbowR,j.handR,target,V(.4,-.6,.2));
    coach.metrics.gloves[1]=coach.orientGlove('R',0,V(0,-1,0));coach.metrics.hands[1]=coach.point(j.handR).toArray();
   }
   j.head.rotation.y+=state.shake;j.chest.rotation.z+=state.shake*.12;coach.syncSkin();
   // World-space support follows the articulated limbs, not a fixed root lift.
   // Ellipsoid supports cover body volume; boot/glove boxes cover their mesh.
   let low=Infinity;
   const ell=(bone,centre,r)=>{const p=bone.localToWorld(V(...centre)),a=bone.matrixWorld.elements;low=Math.min(low,p.y-Math.hypot(a[1]*r[0],a[5]*r[1],a[9]*r[2]));};
   ell(j.hips,[0,.06,0],[.25,.23,.19]);ell(j.spine,[0,.10,0],[.25,.23,.19]);ell(j.chest,[0,.13,-.018],[.34,.27,.22]);ell(j.head,[0,.13,.03],[.19,.22,.20]);
   for(const side of ['L','R']){
    ell(j['thigh'+side],[0,-.20,.01],[.14,.24,.15]);ell(j['knee'+side],[0,-.18,-.01],[.10,.22,.11]);
    const sign=side==='L'?-1:1;ell(j['arm'+side],[sign*.17,0,0],[.20,.13,.13]);ell(j['elbow'+side],[sign*.15,0,0],[.18,.075,.08]);
    for(const root of [j['foot'+side],coach.gloveMeshes[side]])root.traverse(part=>{if(!part.isMesh)return;const g=part.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])low=Math.min(low,V(x,y,z).applyMatrix4(part.matrixWorld).y);});
   }
   // Visible skin can extend beyond the normal ellipsoids on individual
   // heads/manes. Sweep the skin's real vertices in this sparse state.
   if(weight>.20&&window.SundayPunch?.skinLowest){
    low=Math.min(low,window.SundayPunch.skinLowest(coach,5));
   }
   if(low<.004){coach.root.position.y+=.004-low;coach.syncSkin();}
  }
  constructor(arena,options){
   this.fastLab=standalone(options);
   this.rhythmLab=this.reachLab=this.fastLab;
   const venue=arena.engine.career?.store?.game?.()?.venue||'default';
   this.distanceLab=this.fastLab&&venue==='default'&&options.preset==='quick'?RING_DISTANCE:null;
   options={...options,...arena.engine.career?.fightOptions()};
   // A story finale belongs to this construction, not to a later legacy retry.
   if(options.scriptFirstBrick&&arena.engine.fightOptions?.scriptFirstBrick){
    const {scriptFirstBrick,...regular}=arena.engine.fightOptions;arena.engine.fightOptions=regular;
   }
   this.arena=arena;this.engine=arena.engine;this.match=new BoxingFight(options);this.tick=0;this.previous={};this.compressions={lion:{L:0,R:0},rabbit:{L:0,R:0}};this.contacts=[];this.eventCursor=0;this.pendingSwings=[];this.travelTime=0;this.travelLast=null;this.reach={lion:{shift:0,model:{}},rabbit:{shift:0,model:{}}};
   if(this.fastLab){
    this.match.shortBout=options.preset==='six';
    this.match.punchTimeScale=.88;this.match.longBurst=true;
    const q=new URLSearchParams(typeof location==='undefined'?'':location.search);
    this.match.finisherLab=q.get('ringlab')==='6'&&['sunday_punch','thunder_cross','cyclone_hook'].includes(q.get('finish'));
   }
   if(this.distanceLab)this.match.labPressure={warnUntil:0,openUntil:0,cooldown:0};
   this.careerEntry=options.careerEntry;
   this.coaches=this.engine.coach.species==='rabbit'?{lion:arena.rabbit,rabbit:this.engine.coach}:{lion:this.engine.coach,rabbit:arena.rabbit};
   if(this.engine.player?.enabled)this.match.setPlayer(this.engine.player.actor());
   // GOTR-0074: the whole in-ring cast (both fighters and the referee) lives in one frame mirrored left-to-right.
   // Inside it the bout is exactly the choreography the game was built and tuned on; seen from the arena every
   // fighter is orthodox (left side forward). Outside the bout a fighter carries the same mirror on its own root.
   this.cast=new THREE.Group();this.cast.name='Ring cast (mirrored)';this.cast.scale.x=-1;arena.group.add(this.cast);
   for(const coach of Object.values(this.coaches)){coach.root.scale.x=1;this.cast.add(coach.root);}
   this.referee=new RhinoReferee({
    preparedOnly:this.fastLab,
    maxAnisotropy:this.engine.renderer?.capabilities?.getMaxAnisotropy?.()||1
   });this.cast.add(this.referee.root);
   this.audience=new FightAudience(arena.group);
   // GOTR-0083: a story fight on the gym floor (no ring, ropes or crowd; Coach Bruno referees). adventure/story/gym-fight.js
   const gymPlace=this.engine.fightOptions?.place;if((gymPlace==='gym'||gymPlace==='gym_ring')&&window.StoryGymFight)queueMicrotask(()=>{try{if(this.arena.fightView===this||!this.arena.fightView)window.StoryGymFight.install(this,gymPlace==='gym_ring'?'ring':'floor');}catch(error){console.warn('gym fight',error);}});
   this.ring=new THREE.Group();arena.group.add(this.ring);
   // Raised canvas and apron make the ring a complete visible platform.
   const canvas=new THREE.Mesh(new THREE.BoxGeometry(3.48,.16,3.48),new THREE.MeshStandardMaterial({color:0x263449,roughness:.92,side:THREE.DoubleSide}));
   canvas.position.y=-.08;canvas.receiveShadow=true;this.ring.add(canvas);
   const apron=new THREE.Mesh(new THREE.BoxGeometry(3.65,.14,3.65),new THREE.MeshStandardMaterial({color:0x141c2a,roughness:.8,side:THREE.DoubleSide}));
   apron.position.y=-.24;apron.receiveShadow=true;this.ring.add(apron,ringLivery());
   for(const x of [-1.65,1.65])for(const z of [-1.65,1.65])
    arena.rod(this.ring,V(x,.02,z),V(x,1.30,z),.035).userData.ringPost=true;
   for(const y of [.36,.65,.94,1.23]){
    // All four complete sides, at identical heights, with shared corner posts.
    for(const z of [-1.65,1.65])arena.rod(this.ring,V(-1.65,y,z),V(1.65,y,z),.012,arena.accent);
    for(const x of [-1.65,1.65])arena.rod(this.ring,V(x,y,-1.65),V(x,y,1.65),.012,arena.accent);
   }
   this.ring.add(ringCornerFittings());
   window.GymDetails?.ring(this.ring);
   if(this.distanceLab){
    this.ring.scale.set(this.distanceLab.scale,1,this.distanceLab.scale);
    this.distanceMarker=new THREE.Group();this.distanceMarker.name='Fight distance guide';
    for(const radius of [.30,.36]){
     const line=new THREE.Mesh(new THREE.RingGeometry(radius-.018,radius,48),new THREE.MeshBasicMaterial({color:0x9dabbb,transparent:true,opacity:.48,side:THREE.DoubleSide,depthWrite:false}));
     line.rotation.x=-Math.PI/2;this.distanceMarker.add(line);
    }
    this.distanceMarker.visible=false;this.ring.add(this.distanceMarker);
   }
   arena.group.rotation.y=.90;
   // GOTR-0076: the corner break between rounds (fight-corner.js): walk to the corner, stool, towel, water, back out.
   this.corner=window.FightCorner?.create(this);this.pose();
  }
  dispose(){
   window.GymDetails?.releaseRing?.(this.ring);
   window.BrickVisual?.detach(this);
   this.restoreFirstBrickCamera();
   this.corner?.dispose();
   this.referee.modelOff=true;this.referee.offLanguage?.(); // the language list held every finished bout's referee (the canvas print: releaseRing above)
   for(const coach of Object.values(this.coaches||{})){coach.root.scale.x=-1;if(coach.root.parent===this.cast)this.arena.group.add(coach.root);}this.cast?.parent?.remove(this.cast);
   const materials=new Set(),refereeSkeletons=new Set();for(const root of [this.referee.root,this.audience.root,this.ring]){
    root.traverse(node=>{if(!node.isMesh)return;if(root===this.referee.root&&node.isSkinnedMesh&&node.skeleton)refereeSkeletons.add(node.skeleton);node.geometry.dispose();for(const material of (Array.isArray(node.material)?node.material:[node.material])){if(root!==this.ring||![this.arena.dark,this.arena.leather,this.arena.accent].includes(material))materials.add(material);}});
    root.parent?.remove(root);
   }const textures=new Set();for(const material of materials){for(const key of ['map','bumpMap','normalMap','roughnessMap'])if(material[key])textures.add(material[key]);material.dispose();}for(const texture of textures)texture.dispose();
   // Every prepared referee rig is consumed by exactly one bout. Its bone
   // textures belong to the rig, not the mesh materials disposed above.
   for(const skeleton of refereeSkeletons)skeleton.dispose();
   // A bout's referee is used once: his unpacked pictures go with him (the camera's last bout and the language lists: above and setTarget).
   const refereeScene=this.referee.model?.scene;refereeScene?.traverse?.(o=>{for(const m of [].concat(o.material||[]))for(const k of ['map','normalMap']){const t=m[k];if(t?.image){t.image.close?.();t.image=null;}}});
  }
  reaction(actor){
   const r=this.match.fighters[actor].reaction;if(!r)return null;const age=this.match.time-r.time;
   // GOTR-0024: a snap, not a held pose. Peaks ~45 ms after contact in
   // proportion to the blow (the old curve saturated every clean hit and
   // held it ~0.4 s), then recovers; a blocked blow jolts the guard.
   const scale=r.part==='guard'?clamp((r.move==='jab'?.45:.6)+r.severity*2.5,0,.95):clamp(r.severity*1.05,0,1.2);
   return {...r,amount:scale*(1-Math.exp(-age/.016))*Math.exp(-age/.21)/.76};
  }
  travelCapacity(point,direction){
   let limit=Infinity;
   for(const [x,z,bound] of travelPlanes){
    const outward=x*direction.x+z*direction.z;
    if(outward>1e-9)limit=Math.min(limit,Math.max(0,(bound*(this.distanceLab?.scale??1)-x*point.x-z*point.z)/outward));
   }
   return limit;
  }
  impactOffset(actor){return this.impactOffsets?.[actor]?.clone()||V();}
  impactIntent(actor){
   const r=this.match.fighters[actor].reaction;if(!r?.pushDirection)return V();
   const age=Math.max(0,this.match.time-r.time),amount=Math.min(.11,r.severity*.09)*(1-Math.exp(-age/.020))*Math.exp(-age/.32);
   return V(...r.pushDirection).multiplyScalar(amount);
  }
  target(actor,spec){
   const receiver=this.coaches[other(actor)],coach=this.coaches[actor],action=this.match.fighters[actor].action;
   if(action.aim)return V(...action.aim);
   const side=rear(spec.move)?1:-1;
   const point=spec.target==='body'?V(side*.055,1.37,.155):spec.target==='shoulder'?V(side*.29,1.59,.08):spec.move.includes('hook')?V(side*.085,1.90,.19):spec.move.includes('uppercut')?V(side*.012,1.90,.19):V(side*.012,1.94,.30);
   const accuracy=this.match.fighters[actor].accuracy;if(accuracy!=null){const spread=.085*(1-accuracy);point.x+=Math.sin(action.id*12.9898+this.match.seed)*spread;point.y+=Math.cos(action.id*7.233+this.match.seed)*spread;}
   const world=receiver.root.localToWorld(point),local=coach.root.worldToLocal(world.clone());
   // Commit to the target's arena position; a late slip can actually miss.
   if(spec.phase>=.18){action.aim=this.cast.worldToLocal(world.clone()).toArray();action.aimInArena=true;if(spec.move==='jab'||spec.move==='cross')action.aimRoot=receiver.root.position.toArray();}
   return local;
  }
  setScreenWalk(sign, tap=false){
   // Independent of the punch queue: a thumb release cannot leave steps queued.
   if(!sign){this.screenWalk=0;return true;}
   const m=this.match,f=m.fighters[m.playerActor];
   if(!f||m.phase!=='round'||m.result||f.down)return false;
   this.screenWalk=tap?0:Math.sign(sign);this.screenStep=Math.sign(sign);this.walkAxis=this.screenAxis(this.screenStep);return true;
  }
  cancelScreenWalk(){this.screenWalk=0;this.screenStep=0;this.walkAxis=null;}
  screenAxis(sign){
   const c=this.engine.camera,o=this.cast.worldToLocal(V()),end=this.cast.worldToLocal(V(sign,0,0).applyQuaternion(c.quaternion));
   return end.sub(o).setY(0).normalize();
  }
  // First time a relative movement would breach the allowed gap. A step
  // checked against only the other current position can still intersect an
  // already moving step. The two trajectories must be accepted together.
  travelClearFraction(relative,delta){
   const a=delta.lengthSq(),b=relative.dot(delta);
   if(a<1e-14||b>=0)return 1;
   const c=Math.max(0,relative.lengthSq()-minimumTravelGap2),t=Math.min(1,-b/a);
   if(a*t*t+2*b*t+c>=0)return 1;
   return clamp(c/(-b+Math.sqrt(Math.max(0,b*b-a*c))));
  }
  settleTravel(you,foe,positions,origin,planned,steps,paths){
   const relative=origin[you].clone().sub(origin[foe]);
   const dy=positions[you].clone().sub(origin[you]),df=positions[foe].clone().sub(origin[foe]);
   const sweep=(p,f)=>this.travelClearFraction(relative,dy.clone().multiplyScalar(p).addScaledVector(df,-f));
   const full=sweep(1,1);
   if(full===1){for(const step of Object.values(planned))step.checked=0;return;}
   // Prefer responsive input, but give the rival its largest safe portion
   // of the frame where possible. Ropes are still enforced by the step.
   let accepted=[full,full];
   for(const f of [.8,.6,.4,.2,0]){
    const q=sweep(1,f),p=q,n=f*q;
    if(p>accepted[0]+1e-7||Math.abs(p-accepted[0])<1e-7&&n>accepted[1]+1e-7)accepted=[p,n];
    if(accepted[0]>=1-1e-7)break;
   }
   for(const [actor,fraction,delta] of [[you,accepted[0],dy],[foe,accepted[1],df]]){
    const step=planned[actor];
    if(!step)continue;
    if(fraction>=1-1e-9){step.checked=0;continue;}
    const here=positions[actor].copy(origin[actor]).addScaledVector(delta,fraction);
    const displacement=step.to.clone().sub(step.from);
    const ease=clamp(here.clone().sub(step.from).dot(displacement)/displacement.lengthSq());
    const phase=.5-Math.sin(Math.asin(1-2*ease)/3);
    step.age=phase*step.duration;
    paths[actor]={from:step.from,to:step.to,phase,ease,weight:1};
    // A fully checked foot can settle and choose a new lane next tick if its
    // old endpoint was blocked. Don't accumulate an unreachable stride.
    step.checked=delta.lengthSq()*fraction**2<8e-7?(step.checked??0)+1:0;
    if(step.checked>=3)delete steps[actor];else steps[actor]=step;
   }
  }
  manualRingTravel(dt){
   const m=this.match,you=m.playerActor,foe=other(you);
   if(!this.controlTravel||this.controlTravel.actor!==you){
    const positions=Object.fromEntries(['lion','rabbit'].map((k,i)=>[k,this.coaches[k].root.position.clone().setY(0)]));
    if(positions.lion.distanceTo(positions.rabbit)<.2){positions.lion.set(0,0,-.90);positions.rabbit.set(0,0,.90);}
    this.controlTravel={actor:you,positions,steps:{},trail:positions[foe].clone().sub(positions[you]).normalize().multiplyScalar(1.75)};
    this.footPlants={};
   }
   const {positions,steps,trail}=this.controlTravel,paths={},planned={},origin={[you]:positions[you].clone(),[foe]:positions[foe].clone()};
   m.manualGap=positions[you].distanceTo(positions[foe]);
   for(const actor of [you,foe]){
    const f=m.fighters[actor],p=positions[actor];let step=steps[actor];
    if(!step&&!f.down&&!f.action?.attack&&!f.burst?.run){
     let axis=null,stride=0;
     if(actor===you){
      const direct=this.screenStep||this.screenWalk;this.screenStep=0;
      if(direct){axis=this.walkAxis||this.screenAxis(direct);stride=this.distanceLab?.stride??.31;}
     }else{
      const to=positions[you].clone().sub(p),gap=to.length();
      if(m.labPressure){
       const lab=m.labPressure;
       if(m.time>=Math.max(this.resumeOpponentAt||0,lab.warnUntil,lab.openUntil)&&gap>1.79){
        axis=to.divideScalar(gap);stride=Math.min(.40,gap-1.62);
       }else if(m.time>=Math.max(lab.warnUntil,lab.openUntil)&&gap<1.37&&gap>.01){
        axis=to.divideScalar(-gap);stride=Math.min(.20,1.51-gap);
       }
      }else if(gap>1.92){axis=to.divideScalar(gap);stride=Math.min(.34,gap-1.75);}
      else if(gap<1.53&&gap>.01){axis=to.divideScalar(-gap);stride=Math.min(.24,1.70-gap);}
      else if(steps[you]||this.screenWalk){
       const track=positions[you].clone().add(trail).sub(p);
       if(track.length()>.16){stride=Math.min(.31,track.length()-.07);axis=track.normalize();}
      }
     }
     if(axis){
      // Try a shallow arc around an occupied lane or corner, never through
      // the other boxer. Preserve the screen direction of the held arrow.
      const gap=positions[other(actor)].clone().sub(p),heading=axis,lengthFor=d=>{
       const across=gap.dot(d),sideSq=gap.lengthSq()-across*across;
       const room=across>0&&sideSq<minimumTravelGap2?Math.max(0,across-Math.sqrt(minimumTravelGap2-sideSq)):Infinity;
       return Math.min(stride,room,this.travelCapacity(p,d));
      };
      let length=lengthFor(axis);
      if(actor===you&&length<stride*.68){
       let best=length;
       for(const angle of [.55,-.55,1.05,-1.05,1.33,-1.33]){
        const next=heading.clone().applyAxisAngle(V(0,1,0),angle),cap=lengthFor(next),progress=cap*Math.cos(angle);
        if(progress>best+.012){best=progress;axis=next;length=cap;}
       }
      }
      if(length>.015){if(actor===you&&this.distanceLab)this.resumeOpponentAt=m.time+this.distanceLab.opponentPause;step=steps[actor]={from:p.clone(),to:p.clone().addScaledVector(axis,length),age:0,duration:actor===you?(this.distanceLab?.stepTime??.39):.44};}
     }
    }
    if(!step){paths[actor]={from:p.clone(),to:p.clone(),phase:0,ease:0,weight:0};continue;}
    planned[actor]=step;step.age+=dt;
    const phase=clamp(step.age/step.duration),ease=phase*phase*(3-2*phase);
    p.copy(step.from).lerp(step.to,ease);
    paths[actor]={from:step.from,to:step.to,phase,ease,weight:1};
    if(phase>=1)delete steps[actor];
   }
   this.settleTravel(you,foe,positions,origin,planned,steps,paths);
   return paths;
  }
  frozenRingTravel(){
   return Object.fromEntries(Object.entries(this.controlTravel.positions).map(([actor,pos])=>[actor,{from:pos.clone(),to:pos.clone(),phase:0,ease:0,weight:0}]));
  }
  ringTravel(){
   const m=this.match,dt=this.travelLast==null?0:clamp(m.time-this.travelLast,0,.05);this.travelLast=m.time;
   if(m.phase==='round'&&m.playerActor&&!m.finisherChallenge)return this.manualRingTravel(dt);
   if(m.phase==='round'&&m.finisherChallenge&&this.controlTravel)return this.frozenRingTravel();
   m.manualGap=null;
   if(m.phase!=='round'){this.cancelScreenWalk();this.controlTravel=null;}
   else if(this.controlTravel){this.controlTravel=null;this.footPlants={};}
   if(!this.walkers)this.walkers={lion:{time:0,stride:.72},rabbit:{time:0,stride:.86}};
   const paths={};
   for(const [actor,index] of [['lion',0],['rabbit',1]]){
    const w=this.walkers[actor],f=m.fighters[actor],mobile=m.phase==='round'&&!f.down&&!f.action?.attack,half=w.stride/2;
    if(mobile){w.stop=null;w.time+=dt;}
    else{
     if(w.stop==null){w.start=w.time;w.age=0;w.stop=Math.max(w.time,Math.ceil((w.time-1e-8)/half)*half);}
     const duration=w.stop-w.start;w.age+=dt;const q=duration>1e-8?Math.min(1,w.age/duration):1;
     w.time=q===1?w.stop:w.start+duration*(q+q*q-q*q*q);
    }
    const beat=Math.floor(w.time/w.stride),phase=(w.time/w.stride)%1,ease=phase*phase*(3-2*phase),sign=index?1:-1;
    const anchor=n=>{
     // Independent bounded waypoints: neither fighter is translated by the
     // opponent's clock. Convex corner exclusion also holds between anchors.
     const offset=index?1.7:0,p=V(.64*(Math.sin(n*.56+offset)-Math.sin(offset)),0,sign*(.60+.08*Math.sin(n*.71+offset))+.20*(Math.sin(n*.35+offset)-Math.sin(offset)));
     p.x=clamp(p.x,-.88,.88);p.z=clamp(p.z,-.96,.96);const spill=Math.max(0,p.x-p.z-.78)*.5;p.x-=spill;p.z+=spill;return p;
    };
    const from=anchor(beat),to=anchor(beat+1);paths[actor]={from,to,centre:from.clone().lerp(to,ease),delta:to.clone().sub(from),phase,ease,mobile,weight:m.phase==='round'?1:0};
   }
   this.travelTime=this.walkers.lion.time;return paths;
  }

  plantFeet(){
   if(this.match.phase!=='round'){this.footPlants={};return;}
   this.footPlants=this.footPlants||{};
   for(const actor of ['lion','rabbit']){
    const coach=this.coaches[actor],parent=coach.root.parent;
    if(this.match.fighters[actor].down||this.match.fighters[actor].action?.finisher==='sunday_punch'){delete this.footPlants[actor+'L'];delete this.footPlants[actor+'R'];continue;} // GOTR-0088: the feet step in with the Sunday Punch
    let changed=false;
    for(const plan of coach.metrics.footTargets){
     const side=plan.side,key=actor+side,foot=coach.joints['foot'+side];
     if(plan.lift>1e-7){delete this.footPlants[key];continue;}
     const sole=foot.localToWorld(V(0,-.102,.215)),current=parent.worldToLocal(sole.clone());
     if(!this.footPlants[key]){this.footPlants[key]=current;continue;}
     // Anchor in ring coordinates, so orbiting the whole scene does not drag
     // the feet. Keep the authored heel pivot around this forward sole point.
     const delta=parent.localToWorld(this.footPlants[key].clone()).sub(sole);
     if(delta.lengthSq()<1e-14)continue;
     const worldQ=foot.getWorldQuaternion(new THREE.Quaternion()),localQ=coach.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(worldQ);
     const target=coach.root.worldToLocal(foot.getWorldPosition(V()).add(delta));
     const authored=V(...plan.ankle);
     plan.error=coach.solve(coach.joints['thigh'+side],coach.joints['knee'+side],foot,target,V(side==='L'?-.07:.07,0,1));coach.orient(foot,localQ);
     // A planted sole the leg can no longer reach (the body was driven away from it, e.g. onto the ropes) is
     // released and re-planted under the fighter instead of leaving an unreachable foot target.
     if(plan.error>=.0015){delete this.footPlants[key];plan.error=coach.solve(coach.joints['thigh'+side],coach.joints['knee'+side],foot,authored,V(side==='L'?-.07:.07,0,1));coach.orient(foot,localQ);changed=true;continue;}
     const shin=coach.point(coach.joints['knee'+side]).sub(coach.point(foot)).normalize().applyQuaternion(localQ.clone().invert());foot.userData.bootAnkle.quaternion.setFromUnitVectors(V(0,1,0),shin);
     plan.ankle=coach.point(foot).toArray();plan.contact=coach.root.worldToLocal(parent.localToWorld(this.footPlants[key].clone())).toArray();changed=true;
    }
    if(changed)coach.syncSkin();
   }
  }

  firstBrickPose(){
   const m=this.match,beat=m.storyFinale, t=m.result?beat.length:m.phaseTime,
     B=beat.striker,L=beat.fallen,b=this.coaches[B],l=this.coaches[L],A=this.arena;
   const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
   if(!this.brickShot){
    const pb=b.root.position.clone().setY(0),pl=l.root.position.clone().setY(0);
    const direction=pl.clone().sub(pb).normalize();
    this.brickShot={pb,pl,direction,far:pb.distanceTo(pl)};
    this.previous={};this.footPlants={};
   }
   const c=this.brickShot, axis=c.direction, yaw=Math.atan2(axis.x,axis.z), lyaw=yaw+Math.PI;
   const poseOpts={stance:1,guardElbowBack:.55,guardWidth:.24,guardHeight:1.72,guardCover:1,simulationTime:m.time};
   const draw=(coach,clock,move,opts)=>coach.update(clock,move,'one_two',{...poseOpts,...opts});
   const metrics={};
   if(!c.fall){
    l.root.position.copy(c.pl);l.root.quaternion.setFromEuler(new THREE.Euler(0,lyaw,0,'YXZ'));l.ringYaw=lyaw;
    metrics[L]=draw(l, .35*1.22,'guard',{stance:1-.64*smooth(t/beat.hit),guardCover:1-.86*smooth(t/beat.hit),guardHeight:1.72-.34*smooth(t/beat.hit),guardWidth:.25+.13*smooth(t/beat.hit)});
    if(t>=beat.hit)c.fall=window.SundayPunch?.startStoryFall?.(this,L);
   }
   if(c.fall)metrics[L]=window.SundayPunch.poseFallen(this,L,Math.max(0,t-beat.hit),c.fall);
   const reach=smooth(t/.57)*(1-.61*smooth((t-.84)/.72)),step=clamp(c.far-1.37,.13,.52)*reach;
   b.root.position.copy(c.pb).addScaledVector(axis,step);
   b.root.quaternion.setFromEuler(new THREE.Euler(0,yaw,0,'YXZ'));b.ringYaw=yaw;
   A.group.updateMatrixWorld(true);
   // Use the exact head surface at contact, then let the fist recover
   // toward the guard rather than tracking the falling actor into the mat.
   if(t<=beat.hit+1/60||!c.aim){
    const target=l.joints.head.localToWorld(V(0,-.015,.18));
    c.aim=b.root.worldToLocal(target);
   }
   const a=c.aim, phase=t<beat.hit?.465*smooth(t/beat.hit):.465+.535*smooth((t-beat.hit)/.54);
   metrics[B]=draw(b,phase*1.22,t>1.36?'guard':'cross',{planStraight:true,extendStraight:true,
     strikeDirection:[0,0,1],knuckleTarget:a.toArray(),strikeHeight:a.y-.035,advance:.07,contactDrive:.035,power:1.15});
   if(beat.landed&&!c.hit){
    c.hit=true;
    const impact=l.joints.head.getWorldPosition(V());
    try{window.app?.audio?.playSample?.('body-2',.58,.70);this.engine.impactFx?.spray?.(impact.toArray(),[Math.cos(yaw),.40,Math.sin(yaw)],1.25,'head');}catch{}
   }
   // Bruno watches the live spar, then calls the stoppage next to the mat.
   const ref=this.referee, head=l.joints.head.getWorldPosition(V()),w=smooth((t-beat.hit-.75)/.35);
   ref.update(m.time,null,1,{lookAt:head,waveOff:{t:Math.max(0,t-1.48),w},alert:w});
   A.group.updateMatrixWorld(true);
   this.metrics=metrics;this.specs={lion:m.spec('lion'),rabbit:m.spec('rabbit')};
   return metrics;
  }
  firstBrickCamera(){
   const c=this.brickShot,m=this.match,cam=this.engine.camera;
   if(!c||!cam||!m.storyFinale)return;
   const t=m.result?m.storyFinale.length:m.phaseTime;
   if(!c.savedCamera)c.savedCamera={p:cam.position.clone(),q:cam.quaternion.clone(),fov:cam.fov,zoom:cam.zoom};
   const b=this.coaches[m.storyFinale.striker],l=this.coaches[m.storyFinale.fallen];
   const a=b.root.getWorldPosition(V()),d=l.root.getWorldPosition(V()),line=d.clone().sub(a).setY(0).normalize(),side=V(-line.z,0,line.x);
   const mid=a.clone().lerp(d,.55);
   if(!c.side){
    const r=this.referee.root.getWorldPosition(V()).sub(mid);c.side=r.dot(side)>0?-1:1;
   }
   const down=clamp((t-m.storyFinale.hit)/1.1),turn=t<1.62?-.13:-.44;
   const view=side.multiplyScalar(c.side).addScaledVector(line,turn+.10*down).setY(.10+.11*down).normalize();
   const across=V(0,1,0).cross(view).normalize(), up=view.clone().cross(across).normalize();
   const points=[];
   for(const coach of [b,l]){
    for(const n of ['head','hips','footL','footR','handL','handR']){
     const p=coach.joints[n].getWorldPosition(V()),r=n==='head'?.32:n.startsWith('foot')?.19:.15;
     points.push(p.clone().addScaledVector(across,r),p.clone().addScaledVector(across,-r));
     points.push(p.clone().addScaledVector(up,r),p.clone().addScaledVector(up,-r));
    }
   }
   if(t>1.62)points.push(this.referee.root.localToWorld(V(0,2.1,0)));
   const scalars=axis=>points.map(p=>p.dot(axis)),xs=scalars(across),ys=scalars(up);
   const cx=(Math.max(...xs)+Math.min(...xs))*.5,cy=(Math.max(...ys)+Math.min(...ys))*.5;
   const target=mid.clone().addScaledVector(across,cx-mid.dot(across)).addScaledVector(up,cy-mid.dot(up));
   const aspect=Math.max(.25,cam.aspect),tv=Math.tan(Math.PI*55/360),th=tv*aspect;
   const deltas=points.map(p=>p.clone().sub(target));
   const wanted=Math.max(2.8,...deltas.map(d=>d.dot(view)+
    Math.max(Math.abs(d.dot(across))/(th*.87),Math.abs(d.dot(up))/(tv*.72))));
   let limit=9.0;
   const room=this.gymFight?.set?.group;
   if(room){
    // Room dimensions in dream-sets.js. Stay inside each wall and below
    // the rafters; on tall phones use a wider lens, not a camera outside.
    const origin=room.worldToLocal(target.clone()),localView=room.worldToLocal(target.clone().add(view)).sub(origin);
    for(const [key,lo,hi] of [['x',-10.44,10.44],['z',-6.90,10.9],['y',.20,4.35]]){
     const v=localView[key];if(Math.abs(v)>.00001){const d=((v<0?lo:hi)-origin[key])/v;if(d>=0)limit=Math.min(limit,d);}
    }
   }
   const dist=Math.max(1.8,Math.min(wanted,limit));
   const lens=Math.max(tv,...deltas.map(d=>Math.max(Math.abs(d.dot(across))/(aspect*.87),Math.abs(d.dot(up))/.72)/Math.max(.15,dist-d.dot(view))));
   cam.fov=360/Math.PI*Math.atan(lens);cam.zoom=1;
   cam.position.copy(target).addScaledVector(view,dist);
   cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   const stage=this.engine.stage;
   if(stage){stage.classList.add('first-brick-film');stage.classList.toggle('first-brick-film-active',!m.result);window.SuperPunchFilm?.overlay?.(stage,{bars:true,lines:t>=m.storyFinale.hit&&t<m.storyFinale.hit+.09});}
  }
  restoreFirstBrickCamera(){
   const cam=this.engine.camera,c=this.brickShot?.savedCamera;
   if(c&&cam){cam.position.copy(c.p);cam.quaternion.copy(c.q);cam.fov=c.fov;cam.zoom=c.zoom;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);}
   const stage=this.engine.stage;
   if(stage?.classList.contains('first-brick-film')){stage.classList.remove('first-brick-film','first-brick-film-active');window.SuperPunchFilm?.overlay?.(stage,{bars:false});}
  }
  placeReferee(ceremony,ease){
   const ref=this.referee.root;
   if(this.fastLab){
    const scale=this.distanceLab?.scale??1,x=REFEREE_STATION.x*scale,z=REFEREE_STATION.z*scale;
    const yaw=Math.atan2(-x,-z);
    // Only the result ceremony moves the official, easing across the canvas
    // to raise the winner's hand. Counting and corner breaks keep his post.
    ref.position.set(ceremony?x*(1-ease):x,0,ceremony?z+(-.12-z)*ease:z);
    ref.rotation.y=ceremony?yaw*(1-ease):yaw;
   }else{
    ref.position.set(ceremony?1.13*(1-ease):1.13,0,ceremony?-.83+.71*ease:-.83);ref.rotation.y=ceremony?-.55*(1-ease):-.55;
   }
  }
  pose(){
   if(this.match.storyFinale)return this.firstBrickPose();
   const m=this.match,a=this.arena,ceremony=m.phase==='scoring'||m.phase==='ceremony',reveal=m.phase==='ceremony',raiseAt=reveal&&window.RhinoReferee?.raiseAt?RhinoReferee.raiseAt(m.phaseTime):{raise:reveal?clamp((m.phaseTime-.4)/1.5):0,hold:1},raise=raiseAt.raise;
   if(ceremony&&!this.lineupStart)this.lineupStart=Object.fromEntries(['lion','rabbit'].map(actor=>[actor,{position:this.coaches[actor].root.position.clone(),yaw:this.coaches[actor].ringYaw??this.coaches[actor].root.rotation.y}]));
   const travel=this.ringTravel();
   const lineup=ceremony?clamp((reveal?10:m.phaseTime)/2):0,ease=lineup*lineup*(3-2*lineup);
   if(ceremony&&!this.userView&&this.lineupEase!==1)a.group.rotation.y=.90*(1-ease);this.lineupEase=ease;
   for(const [actor,index] of [['lion',0],['rabbit',1]]){
    const coach=this.coaches[actor],f=m.fighters[actor];
    if(ceremony){coach.root.position.copy(this.lineupStart[actor].position).lerp(V(index?.96:-.96,0,.05),ease);coach.ringYaw=this.lineupStart[actor].yaw*(1-ease);}
    else {const path=travel[actor];coach.root.position.copy(path.from).lerp(path.to,path.ease);coach.ringDelta=path.to.clone().sub(path.from);}
   }
   if(!ceremony){
    this.keepRange();
    for(const [actor,index] of [['lion',0],['rabbit',1]]){
     const coach=this.coaches[actor],direction=index?-1:1,corner=m.phase==='rest'&&!this.corner?.34*clamp(m.phaseTime/1.4):0;const reaction=this.reaction(actor),push=reaction?.pushDirection?0:reaction?.move?.includes('uppercut')?Math.min(.06,(reaction.amount||0)*.04):Math.min(.045,(reaction?.amount||0)*.032);
     coach.root.position.z-=direction*(corner+push);const impulse=this.impactIntent(actor);impulse.multiplyScalar(Math.min(1,this.travelCapacity(coach.root.position,impulse)));this.impactOffsets=this.impactOffsets||{};this.impactOffsets[actor]=impulse;coach.root.position.add(impulse);
    }
    this.applyReach();
    // GOTR-0088: the Sunday Punch steps inside during the dip (root toward the Opponent), so the forearm stands up under the jaw.
    for(const actor of ['lion','rabbit']){const act=m.fighters[actor].action;if(!act?.finisher||m.phase!=='round')continue;const p=clamp((m.time-act.start)/act.duration),e=x=>{x=clamp(x);return x*x*(3-2*x);},want=(act.finisher==='sunday_punch'?.36:act.finisher==='cyclone_hook'?.13:.095)*e(p/.30)*(1-e((p-.70)/.30));
     const c=this.coaches[actor],o=this.coaches[other(actor)],dir=o.root.position.clone().sub(c.root.position).setY(0);if(dir.lengthSq()<1e-6)continue;dir.normalize();c.root.position.addScaledVector(dir,Math.min(want,this.travelCapacity(c.root.position,dir)));}
   }
   if(!ceremony){for(const actor of ['lion','rabbit']){const c=this.coaches[actor],op=this.coaches[other(actor)];const d=op.root.position.clone().sub(c.root.position);c.ringYaw=Math.atan2(d.x,d.z);}}
   const corner=!ceremony&&!!this.corner?.place({lion:{position:this.coaches.lion.root.position.clone(),yaw:this.coaches.lion.ringYaw},rabbit:{position:this.coaches.rabbit.root.position.clone(),yaw:this.coaches.rabbit.ringYaw}});

   for(const actor of ['lion','rabbit']){
    const coach=this.coaches[actor],state=this.recoveryState(actor),yaw=coach.ringYaw;
    coach.root.quaternion.setFromEuler(new THREE.Euler(state.tilt,yaw,state.roll||0,'YXZ'));coach.root.position.y=0;
   }
   a.group.updateMatrixWorld(true);
   // Establish boxing range before committing wrist/impact targets. Moving
   // roots only after IK moved a latched contact point twice on the next frame.
   if(m.phase==='round')this.separateTorso(false);
   const specs={lion:this.punchSpec('lion'),rabbit:this.punchSpec('rabbit')},metrics={};
   for(const actor of ['lion','rabbit']){
    const coach=this.coaches[actor],spec=specs[actor],f=m.fighters[actor],state=this.recoveryState(actor),options={stance:1,guardElbowBack:.55,guardWidth:.24,guardHeight:1.72,guardCover:1,keepFaceClear:true,legReachMargin:.002+(m.phase==='round'?.012*(this.straightPreparationWeight||0):0),simulationTime:m.time,defenceSide:spec.defenceSide,stepDirection:spec.stepDirection,stepAdvance:spec.stepAdvance,guardStyle:spec.guardStyle,playerGuard:actor===m.playerActor,brace:spec.brace,hitReaction:this.reaction(actor),damage:f.damage,stamina:f.stamina,down:state.down,duckDepth:.28*(f.footwork||1)};
    if(this.distanceLab&&m.phase==='round'&&actor===m.playerActor&&!f.down&&!spec.guardStyle){
     const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
     const blend=spec.attack?Math.max(1-ease(spec.phase/.20),ease((spec.phase-.60)/.27)):
       !spec.attack&&(spec.move==='guard'||spec.move==='step')?1:0;
     const compact=(this.distanceGuard||0)*blend;options.stanceDrop=.10*compact;options.guardTightness=Math.max(options.guardTightness||0,.80*compact);
    }
    if(m.phase==='round'&&this.footPlants){
     options.plantedContacts={};for(const side of ['L','R']){const anchor=this.footPlants[actor+side];if(anchor)options.plantedContacts[side]=coach.root.worldToLocal(coach.root.parent.localToWorld(anchor.clone())).toArray();}
    }
    // GOTR-0051: when a punch is coming the forward lead glove tightens back to the cheek cover, so blocks keep
    // the proven guard geometry (a straight caught on the glove still lands extended); it opens again afterwards.
    {const threat=specs[other(actor)];if(threat.attack&&!spec.attack)options.blockCover=clamp(threat.phase/.05)*(1-clamp((threat.phase-.62)/.25));
     // GOTR-0088: a hurt Opponent caught by the Sunday Punch (no high guard when it was ordered) lets his gloves sag for the dip.
     const fin=m.fighters[other(actor)].action;if(fin?.finisher&&fin.opening&&!spec.attack){const drop=clamp(threat.phase/.12);options.blockCover=0;options.stance=1-drop;options.guardCover=1-drop;options.guardHeight=1.72-.34*drop;options.guardWidth=.24+.10*drop;options.brace=0;}}
    // GOTR-0075: a Guard the player orders (held on the pad) closes both gloves to that blocking cover for as long as it is
    // held, eased in/out over ~60 ms so the repeated guard orders of a hold never flicker. Idle stays the open stance.
    {const want=m.phase==='round'&&actor===m.playerActor&&spec.move==='guard'&&spec.defend&&spec.id>0?1:0,c=(this.heldCover=this.heldCover||{})[actor]||(this.heldCover[actor]={v:0,t:m.time}),dt=clamp(m.time-c.t,0,.1);c.t=m.time;c.v+=(want-c.v)*(1-Math.exp(-dt/.06));if(want&&c.v<.35)c.v=.35;if(c.v>.01)options.blockCover=Math.max(options.blockCover||0,c.v);}
    const path=travel[actor];
    if(m.phase==='round'&&path.weight>.001&&!ceremony){const yaw=coach.ringYaw,local=coach.ringDelta.clone().applyAxisAngle(V(0,1,0),-yaw),first=Math.abs(local.z)>=Math.abs(local.x)?(local.z>=0?-1:1):(local.x>=0?1:-1);options.ringStep={first,phase:path.phase,ease:path.ease,weight:path.weight,turn:0,delta:local.toArray()};}
    if(spec.attack){
     options.planStraight=true;options.extendStraight=spec.move==='jab'||spec.move==='cross';if(options.extendStraight)options.armReachMargin=.003;options.strikeDirection=[0,0,1];
     let target=this.target(actor,spec);
     // A committed straight still tracks the opponent's steps across the
     // ring; only a slip, roll or duck takes the head off its line.
     if(f.action.aimInArena)target=coach.root.worldToLocal(this.cast.localToWorld(f.action.aimRoot?V(...f.action.aim).add(this.coaches[other(actor)].root.position).sub(V(...f.action.aimRoot)).setY(f.action.aim[1]):V(...f.action.aim)));
     // GOTR-0032: bent-arm punches aim deeper through the target (hooks across, uppercuts up through the chin),
     // so the glove still accelerates at contact; the contact constraint keeps it on the receiver's surface.
     const upper=spec.move.includes('uppercut'),bent=upper||spec.move.includes('hook'),through=target.clone().sub(V(0,target.y,0)).normalize().multiplyScalar(bent?.07:.035);
     options.knuckleTarget=target.add(through).add(V(0,upper?.06:0,0)).toArray();options.strikeHeight=target.y-.035;
     options.advance=spec.move.includes('uppercut')?.08:spec.move.includes('hook')?.065:.025;
     if(this.reachLab&&(!f.action.finisher||f.action.finisher!=='sunday_punch')){
      const ramp=x=>{x=clamp(x);return x*x*(3-2*x);},p=spec.phase;
      const body=ramp((p-.135)/.255)*(1-ramp((p-(upper?.49:.45))/.29));
      // Actual bone/torso drive in the rig, never extra contact radius.
      const gap=m.manualGap??this.chestGap(),room=.64+.36*ramp((gap-1.70)/.32);
      options.bodyReach=body*room*(options.extendStraight?1:upper?.58:.62);
     }
     if(options.extendStraight)this.reach[actor].aim=options.knuckleTarget;
     else{
      // Hooks and uppercuts are inside punches: step in from boxing range
      // with both feet and step back out, instead of swinging a long arm.
      if(f.action.closing==null)f.action.closing=clamp((this.chestGap()-1.22)/1.32,0,.14);
      options.advance+=f.action.closing;
     }
     options.power=1.32;options.contactDrive=options.extendStraight?.025:.075;options.levelChange=spec.target==='body'?.065:.015;
     if(spec.move.includes('uppercut')){
      options.upperLoadHeight=spec.target==='body'?1.02:1.28;
      // The wrist chamber stays on the striker's side of the torso. Drive the
      // knuckle crown up under the target instead of sweeping through ribs.
      options.uppercutBagTarget=[target.x,target.y-.19,target.z-.08];
      // GOTR-0088 Sunday Punch: a short dip and step inside, then the rear Uppercut driven up from the legs and hips,
      // the glove aimed up THROUGH the chin, rising on the centre line between the Opponent's forearms (the contact constraint still stops it on the receiver's surface).
      if(f.action.finisher){
       // The knees bend and the torso drops straight down (~15-20 cm) with a lean to the rear side, not a forward lunge.
       Object.assign(options,{guardTightness:1,upperDip:.6,upperPitch:.35,upperLean:1.2,upperDrive:1,loadDuration:.22,riseStart:.27,riseDuration:.20,upperLoadHeight:1.08,power:1.45});options.advance+=.20; // a real step inside: the forearm can stand under the chin
       // Aimed at the live underside of the Opponent's jaw: the wrist goes where the top of the fist ends 4 cm up through the chin.
       const rc=this.coaches[other(actor)],chin=coach.root.worldToLocal(rc.joints.head.localToWorld(V(...FightArena.chin))),aim=coach.root.worldToLocal(rc.joints.head.localToWorld(V(...FightArena.chinAim))),g=coach.metrics?.gloves?.[1],h=coach.metrics?.hands?.[1];
       const fist=g&&h?V(...g.strikePoint).sub(V(...h)):V(0,.14,.03);if(fist.y<.08)fist.set(0,.14,.03);
       options.uppercutBagTarget=aim.clone().sub(fist).add(V(0,.04,0)).toArray();
       // the chamber: the fist low and well forward, nearly under the jaw, so it rises almost straight up (forearm near vertical)
       {const u=options.uppercutBagTarget,b=.16;options.upperLoad=[u[0]*.6+.08,1.02,u[2]-b];}options.knuckleTarget=chin.clone().add(V(0,.04,0)).toArray();
      }
     }
     if(f.action?.returnHand){
      const action=f.action,clock=action.timeScale||1,returned=action.returnHand;
      const hold=(returned.followReceiver?.055:.025)*clock;
      const resetTime=this.rhythmLab?clamp(action.start+action.duration-action.contactTime-hold-.025,.115,.44):.21*clock;
      const t=clamp((m.time-action.contactTime-hold)/resetTime),blend=t*t*(3-2*t),point=V(...returned.point);
      if(returned.followReceiver){
       const receiver=this.coaches[returned.followReceiver],delta=receiver.root.position.clone().sub(V(...returned.receiverRoot)),direction=V(...returned.pushDirection);
       point.addScaledVector(direction,clamp(delta.dot(direction),0,.11)*(1-blend));
      }
      options.contactReturn={...returned,point:coach.root.worldToLocal(this.cast.localToWorld(point)).toArray(),blend,guide:returned};
      options.advance*=1-blend;options.contactDrive*=1-blend;
     }
    }
    // GOTR-0098: lined up for the result both stand square to the camera (no bladed stance), so the raised arm goes straight up.
    if(ceremony){options.stance=1-ease;options.presentation={mode:!reveal?'waiting':!m.result.winner?'winner':m.result.winner===actor?'winner':'loser',side:actor==='lion'?'R':'L',raise:!m.result.winner||m.result.winner===actor?raise:0};}
    if(corner){metrics[actor]=this.corner.pose(actor,options,m.time);continue;}
    const time=ceremony?m.time:spec.phase*1.22;(this.poseOptions||(this.poseOptions={}))[actor]=options;
    metrics[actor]=coach.update(time,ceremony?(ease<1?'step':'guard'):spec.move,'one_two',options);
    // A planted sole the posed leg cannot reach (the body was driven away from it) is released and the pose redone.
    if(options.plantedContacts&&metrics[actor].footTargets.some(f=>f.error>=.0015&&options.plantedContacts[f.side])){
     for(const f of metrics[actor].footTargets)if(f.error>=.0015&&options.plantedContacts[f.side]){delete this.footPlants[actor+f.side];delete options.plantedContacts[f.side];}
     metrics[actor]=coach.update(time,ceremony?(ease<1?'step':'guard'):spec.move,'one_two',options);
    }
    if(f.down)this.downPose(coach,state);
   }
   if(m.phase==='round')this.bonesOnly(()=>{this.stabilizeBends();this.clearOwnFaces();});
   // Only the fighters moved since the arena was brought up to date above; a corner break also moves its own props.
   if(corner)a.group.updateMatrixWorld(true);else this.bonesOnly(()=>{for(const coach of Object.values(this.coaches))coach.root.updateMatrixWorld(true);});
   if(m.phase==='round')this.bonesOnly(()=>this.separateTorso());
   this.plantFeet();
   // GOTR-0098: the referee stands in the middle, the two fighters far enough apart for his arms and theirs
   this.placeReferee(ceremony,ease);
   if(corner)a.group.updateMatrixWorld(true);else this.bonesOnly(()=>this.cast.updateMatrixWorld(true));
   let grip=null,side=1;
   if(reveal&&m.result.winner){const winner=m.result.winner,coach=this.coaches[winner],hand=coach.joints[winner==='lion'?'handR':'handL'];grip=hand.getWorldPosition(V());side=winner==='lion'?-1:1;}
   if(reveal&&!m.result.winner)grip={'-1':this.coaches.lion.joints.handR.getWorldPosition(V()),'1':this.coaches.rabbit.joints.handL.getWorldPosition(V())};
   if(m.phase==='count'){grip=this.referee.root.localToWorld(V(.32,1.76,.27));side=1;}
   const leftReaction=this.reaction('lion')?.amount||0,rightReaction=this.reaction('rabbit')?.amount||0;
   this.referee.update(m.time,grip,side,{lookAt:ceremony?null:this.coaches[leftReaction>rightReaction?'lion':'rabbit'].joints.head.getWorldPosition(V()),alert:Math.max(leftReaction,rightReaction),hold:reveal?raiseAt.hold:1});this.audience.update(m.time,reveal);
   if(corner)this.corner.after();
   // Crowd occlusion is determined in WORLD space, not by fixed side IDs.
   // Hide every spectator in the camera-facing half of the arena, including
   // diagonal near-side seats, so no crowd meshes cover the fighters.
   a.group.updateMatrixWorld(true);
   const ringCentre=this.ring.getWorldPosition(V());
   const cameraVector=this.engine.camera.getWorldPosition(V()).sub(ringCentre);
   cameraVector.y=0;cameraVector.normalize();
   for(const spectator of this.audience.root.children){
    if(spectator.userData.audienceSide===undefined)continue;
    const offset=spectator.getWorldPosition(V()).sub(ringCentre);offset.y=0;
    spectator.visible=offset.dot(cameraVector)<-.15;
   }
   // Ring posts and ropes are physical geometry: keep all four sides visible
   // regardless of camera rotation. Camera-facing culling hid entire sides.
   for(const part of this.ring.children)part.visible=true;
   this.metrics=metrics;this.specs=specs;
   return metrics;
  }
  punchSpec(actor){
   // GOTR-0025: punches drive into the target faster (shared punch clock),
   // and a punch followed by another punch of the same combination ends
   // once its hand is back at the guard, so the next one starts at once.
   const m=this.match,a=m.fighters[actor].action,R=window.BOXING_ROUTINES;
   if(!a?.attack||!R?.punchPhase)return m.spec(actor);
   if(this.rhythmLab){
    const spec=m.spec(actor),raw=spec.phase;
    spec.phase=attackRhythm(spec.move,raw,a.finisher);
    if(this.match.finisherLab&&a.finisher)a.animationPhase=spec.phase;
    // Physical swept contact is still measured in real time. Separate the
    // animation envelope from scoring strength; changing timing isn't a damage buff.
    a.rhythmRate=Math.max(.7,(attackRhythm(spec.move,raw+.008,a.finisher)-attackRhythm(spec.move,raw-.008,a.finisher))/.016);
    return spec;
   }
   if(a.baseDuration==null)a.baseDuration=a.duration;
   if(!a.linked&&m.phase==='round'){
    const next=actor===m.playerActor?m.playerQueue?.[0]||m.pendingPlayerCombo?.commands?.[0]:m.fighters[actor].plan?.[0];
    if(next&&['jab','cross','hook','rear_hook','uppercut','rear_uppercut'].includes(next.move)&&(m.time-a.start)<a.baseDuration*.5){a.linked=true;a.duration=a.baseDuration*R.punchSpan();}
   }
   const spec=m.spec(actor);spec.phase=R.punchPhase(spec.phase*a.duration/a.baseDuration);return spec;
  }
  chestGap(){
   const a=this.coaches.lion.joints.chest.getWorldPosition(V()),b=this.coaches.rabbit.joints.chest.getWorldPosition(V());return Math.hypot(a.x-b.x,a.z-b.z);
  }
  keepRange(){
   // Boxing range. At the old 1.2 m the guards touched and every straight
   // was stopped while the elbow was still folded near 90-110 degrees. A
   // straight covers shoulder drive + arm + glove, so stance roots stay
   // far enough apart for it to land extended on the guard or the head.
   const m=this.match,a=this.coaches.lion,b=this.coaches.rabbit,axis=b.root.position.clone().sub(a.root.position).setY(0),distance=axis.length();
   if(distance<1e-4)return;axis.divideScalar(distance);
   const inside=['lion','rabbit'].some(x=>m.fighters[x].action?.finisher==='sunday_punch')?.80:1,near=(this.distanceLab&&this.controlTravel&&inside===1?1.43:FightArena.range.near)*inside,far=FightArena.range.far,/* GOTR-0088: the Sunday Punch steps inside the normal range */change=distance<near?near-distance:m.phase==='round'&&!this.controlTravel&&distance>far?far-distance:0;
   if(!change)return;
   if(change<0){a.root.position.addScaledVector(axis,-change*.5);b.root.position.addScaledVector(axis,change*.5);return;}
   // Opening the range yields to the ropes and the referee's corner: each
   // fighter gives ground in proportion to the room behind, so both keep
   // space to be driven back by a clean hit.
   const directions=[axis.clone().negate(),axis],coaches=[a,b],caps=coaches.map((c,i)=>this.travelCapacity(c.root.position,directions[i])),room=caps[0]+caps[1];
   if(room>1e-6)for(let i=0;i<2;i++)coaches[i].root.position.addScaledVector(directions[i],Math.min(caps[i],change*caps[i]/room));
  }
  applyReach(){
   // The striker's own weight shift fine-tunes the distance of a straight.
   for(const actor of ['lion','rabbit']){
    const shift=this.reach[actor].shift;if(Math.abs(shift)<1e-6)continue;
    const coach=this.coaches[actor],opponent=this.coaches[other(actor)],direction=opponent.root.position.clone().sub(coach.root.position).setY(0).normalize().multiplyScalar(Math.sign(shift));
    const own=Math.min(Math.abs(shift),this.travelCapacity(coach.root.position,direction));coach.root.position.addScaledVector(direction,own);
    // With the ropes or the referee's corner behind the striker, the
    // opponent gives the remaining ground; never store unreachable range.
    if(shift<0){const rest=Math.min(-shift-own,this.travelCapacity(opponent.root.position,direction.clone().negate()));opponent.root.position.addScaledVector(direction,-rest);this.reach[actor].shift=-(own+rest);}
    else this.reach[actor].shift=own;
   }
  }
  straightExcess(actor,terminal=false){
   // Signed distance by which the planned, fully extended glove would pass
   // the first surface on its path (guard, arm, head or body). Positive:
   // the punch would be stopped short of extension; negative: out of reach.
   const coach=this.coaches[actor],spec=this.specs[actor],state=this.reach[actor],side=rear(spec.move)?'R':'L',j=coach.joints;
   if(!state.aim)return null;
   const key=spec.move+(spec.target==='body'?'Body':'Head'),model=state.model[key]||FightArena.straightShoulder[key],now=coach.point(j['arm'+side]);
   // Until the body drive has delivered the shoulder, use where it will be.
   const settle=terminal?1:clamp((spec.phase-.33)/.065),shoulder=V(...model).lerp(now,settle*settle*(3-2*settle));
   if(spec.phase>=.395&&!state.sampled&&!this.match.fighters[actor].action.returnHand){state.sampled=true;state.model[key]=now.toArray();}
   const direction=V(...state.aim).sub(shoulder).normalize(),reach=j['elbow'+side].position.length()+j['hand'+side].position.length()-.003;
   // Sweep the knuckle sphere along the glove's own line, from the guard it
   // leaves to full extension and well past it. The launch point is kept in
   // ring coordinates once the hand has left the guard.
   // On the final approach the sweep starts at the glove itself.
   const group=this.cast,knuckle=coach.root.localToWorld(V(...coach.metrics.gloves[side==='R'?1:0].knuckles));if(spec.phase<.22||!state.launch)state.launch=group.worldToLocal(coach.root.localToWorld(V(...coach.metrics.gloves[side==='R'?1:0].knuckles).sub(V(...(coach.stanceShift?.[side]||[0,0,0])))));
   const finish=coach.root.localToWorld(shoulder.clone().addScaledVector(direction,reach+.140)),line=finish.clone().sub(terminal?knuckle:group.localToWorld(state.launch.clone())),span=line.length();if(span<1e-4)return null;line.divideScalar(span);
   const length=terminal?span:.36,total=length+.34,from=finish.clone().addScaledVector(line,-length),beyond=finish.clone().addScaledVector(line,.34);
   const touches=s=>this.collision(from.clone().lerp(beyond,s/total),other(actor)).penetration>0;
   for(let s=0;s<=total+1e-6;s+=.03){
    if(!touches(s))continue;
    let lo=Math.max(0,s-.03),hi=s;if(s>0)for(let k=0;k<5;k++){const mid=(lo+hi)/2;if(touches(mid))hi=mid;else lo=mid;}
    return length-hi;
   }
   return null;
  }
  updateReach(){
   const m=this.match;
   for(const actor of ['lion','rabbit']){
    const state=this.reach[actor],spec=this.specs[actor],action=m.fighters[actor].action,straight=m.phase==='round'&&spec.attack&&(spec.move==='jab'||spec.move==='cross');
    if(state.action!==(straight?action.id:0)){state.action=straight?action.id:0;state.sampled=false;state.launch=null;state.gap=null;if(!straight)state.aim=null;}
    if(straight&&!action.recorded&&spec.phase<.47){
     const gap=this.coaches.lion.root.position.distanceTo(this.coaches.rabbit.root.position);let change=0;
     if(spec.phase<.22||state.gap==null){
      // Before the hand leaves the guard, pick the distance at which the
      // padded knuckles land in the last centimetres of the extension.
      const excess=this.straightExcess(actor);if(excess!=null)change=-(excess-.016)*.5;state.gap=gap+change;
     // In flight, a glancing guard makes that sweep jump; just keep the
     // chosen distance while the opponent keeps moving.
     }else if(spec.phase<.35)change=gap-state.gap;
     else{
      // Final approach: compare the glove's remaining travel with the free
      // path in front of it and close or open the last centimetres.
      const excess=this.straightExcess(actor,true);change=excess==null?gap-state.gap:-(excess-.010)*.7;state.gap=gap+change;
     }
     state.shift=clamp(state.shift+clamp(change,-FightArena.range.rate,FightArena.range.rate),-FightArena.range.back,this.reachLab?.10:FightArena.range.forward);
    }else if(!straight||spec.phase>.60||action.recorded&&m.time-action.contactTime>.10)state.shift*=Math.exp(-(1/60)/.16);
   }
  }
  separateTorso(sync=true){
   const a=this.coaches.lion,b=this.coaches.rabbit;
   const ca=a.joints.chest.getWorldPosition(V()),cb=b.joints.chest.getWorldPosition(V()),axis=cb.clone().sub(ca);axis.y=0;
   // Straights need room for the shoulder, forearm and padded fist. Ease the
   // spacing during preparation/recovery rather than snapping roots at contact.
   const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};let weight=0;
   for(const actor of ['lion','rabbit']){const spec=this.match.spec(actor);if(spec.attack&&(spec.move==='jab'||spec.move==='cross')){
    // Punching room is held by keepRange() and tuned by the reach controller;
    // only the leg reserve still follows the straight's preparation.
    const stage=smooth(spec.phase/.20)*(1-smooth((spec.phase-.66)/.25));weight=Math.max(weight,stage);
   }}
   this.straightPreparationWeight=weight;
   const distance=axis.length();
   if(distance>.001)axis.divideScalar(distance);else axis.copy(b.root.getWorldPosition(V()).sub(a.root.getWorldPosition(V()))).setY(0).normalize();
   // Baseline range correction must not absorb the registered impact recoil.
   const offset=this.impactOffset('rabbit').sub(this.impactOffset('lion')),recoil=offset.clone().transformDirection(this.cast.matrixWorld).multiplyScalar(offset.length());
   const body=['lion','rabbit'].some(x=>this.match.fighters[x].action?.finisher==='sunday_punch')?.80:1.02; // GOTR-0088: inside the Opponent's chest for the Sunday Punch
   const clearance=body+Math.max(0,recoil.dot(axis));if(distance>=clearance)return;
   // Preserve mandatory body separation; only the new optional range expansion
   // yields to ropes/referee space. Do not clamp bodies back into each other.
   const hard=Math.max(0,body-distance)*.5;
   for(const [coach,sign] of [[a,-1],[b,1]])if(hard){const world=coach.root.getWorldPosition(V()).addScaledVector(axis,hard*sign);coach.root.position.copy(coach.root.parent.worldToLocal(world));}
   const extra=Math.max(0,clearance-Math.max(body,distance)),localAxis=axis.clone().transformDirection(new THREE.Matrix4().copy(this.cast.matrixWorld).invert());
   const directions=[localAxis.clone().negate(),localAxis],coaches=[a,b],caps=coaches.map((c,i)=>this.travelCapacity(c.root.position,directions[i])),amounts=caps.map(c=>Math.min(extra*.5,c));
   let remaining=extra-amounts[0]-amounts[1];
   for(let i=0;i<2;i++){const take=Math.min(remaining,caps[i]-amounts[i]);amounts[i]+=take;remaining-=take;}
   for(let i=0;i<2;i++){coaches[i].root.position.addScaledVector(directions[i],amounts[i]);if(sync)coaches[i].syncSkin();else coaches[i].root.updateMatrixWorld(true);}
  }

  collision(point,receiver,options={}){
   const a=this.arena,c=this.coaches[receiver],candidates=[];
   if(!options.bodyOnly)for(const side of ['L','R'])candidates.push({...a.closest(point,c.joints['hand'+side],{centre:[0,-.137,0],radius:[.091,.067,.068]}),part:'glove',side});
   const guard=candidates.filter(h=>h.penetration>0).sort((x,y)=>x.distance-y.distance)[0];if(guard)return guard;
   candidates.length=0;
   if(!options.bodyOnly)for(const side of ['L','R'])for(const [from,to,radius] of [['arm','elbow',.092],['elbow','hand',.063]]){
    const start=c.joints[from+side].getWorldPosition(V()),end=c.joints[to+side].getWorldPosition(V()),axis=end.clone().sub(start),t=clamp(point.clone().sub(start).dot(axis)/axis.lengthSq());
    const centre=start.addScaledVector(axis,t),delta=point.clone().sub(centre),length=delta.length(),normal=length>1e-8?delta.divideScalar(length):V(0,0,1),distance=length-radius;
    candidates.push({point:centre.addScaledVector(normal,radius),normal,distance,penetration:.064-distance,part:'arm',side});
   }
   const radius=options.radius??.064;
   candidates.push(...a.bodyContacts(point,c,radius).map(hit=>({...hit,part:hit.kind})));
   return candidates.sort((x,y)=>x.distance-y.distance)[0];
  }
  solidContact(point,receiver,actor,radius=.064){
   let hit=this.arena.solidContact(point,this.coaches[receiver],this.coaches[actor],radius);
   // Solve both contact constraints together. An opponent correction must not
   // push the same glove or forearm into its owner's skull on the next pass.
   const head=this.coaches[actor].joints.head;
   for(const shape of [{centre:[0,.13,.03],radius:[.17,.20,.17]},{centre:[0,.065,.195],radius:[.135,.105,.125]}]){
    const own=this.arena.closest(point,head,shape,radius+.040);if(own.penetration>hit.penetration)hit=own;
   }
   return hit;
  }
  clearOwnFaces(){
   let anyChanged=false;
   for(const coach of Object.values(this.coaches)){let changed=false;
    for(const side of ['L','R']){
     const before=coach.point(coach.joints['hand'+side]),i=side==='L'?0:1,reference=coach.armBendReference(side),glove=coach.metrics.gloves[i];
     const safe=coach.clearOwnFace(side,glove,V(...glove.palmTarget),reference.bend,{...reference,lateral:true});
     coach.metrics.gloves[i]=safe.glove;coach.metrics.hands[i]=coach.point(coach.joints['hand'+side]).toArray();coach.metrics.handErrors[i]=safe.error;changed=changed||before.distanceToSquared(coach.point(coach.joints['hand'+side]))>1e-12;
    }
    if(changed){coach.syncSkin();anyChanged=true;}
   }
   return anyChanged;
  }
  stabilizeBends(){
   this.bendFrames=this.bendFrames||{};
   for(const actor of ['lion','rabbit'])for(const side of ['L','R']){
    const coach=this.coaches[actor],key=actor+side,old=this.bendFrames[key],now=coach.armBendReference(side),dt=this.match.time-(old?.time??-1);
    if(old&&dt>0&&dt<.1){
     const previous=coach.contactBendPole(side,coach.point(coach.joints['hand'+side]),old);
     const angle=Math.atan2(now.axis.dot(previous.clone().cross(now.bend)),previous.dot(now.bend));
     const pole=previous.applyAxisAngle(now.axis,clamp(angle,-dt*12,dt*12));
     coach.solve(coach.joints['arm'+side],coach.joints['elbow'+side],coach.joints['hand'+side],coach.point(coach.joints['hand'+side]),pole);
     const i=side==='R'?1:0,glove=coach.metrics.gloves[i];coach.metrics.gloves[i]=coach.orientGlove(side,glove.turn,V(...glove.palmTarget),(this.gloveRoll||(this.gloveRoll={}))[actor]||(this.gloveRoll[actor]={})); // arm-fixes: no glove flip where its roll crosses 180 deg
    }
   }
   for(const coach of Object.values(this.coaches))coach.syncSkin();
  }
  // Both fighters solve on their skeletons (boxing-coach-v2.js bonesOnly); whoever ends a step brings every part up to date.
  bonesOnly(work){const [a,b]=[this.coaches.lion,this.coaches.rabbit];return a.bonesOnly?a.bonesOnly(()=>b.bonesOnly(work)):work();}
  resolveTrades(){
   this.bonesOnly(()=>this.solveTrades());
   for(const coach of Object.values(this.coaches))coach.root.updateMatrixWorld(true);
  }
  solveTrades(){
   // Leave padding margin for the subsequent arm/own-face projections.
   // Body constraints are independent of the other fighter's moving guard.
   // Repeat the coupled solve, then finish on the solid torso/head constraint.
   const poles={};for(const actor of ['lion','rabbit'])for(const side of ['L','R'])poles[actor+side]=this.coaches[actor].armBendReference(side);
   for(let pass=0;pass<3;pass++){
    for(const actor of ['lion','rabbit'])for(const side of ['L','R'])this.coaches[actor].constrainGlove(side,p=>this.collision(p,other(actor)),.008,poles[actor+side]);
    for(const actor of ['lion','rabbit'])for(const side of ['L','R'])this.coaches[actor].constrainArm(side,(p,r)=>this.solidContact(p,other(actor),actor,r),.012,poles[actor+side]);
   }
   // Contact correction can change the reach axis again. Retain continuity
   // after the coupled solve, then recheck the surfaces with that elbow plane.
   this.stabilizeBends();
   for(const actor of ['lion','rabbit'])for(const side of ['L','R']){
    const coach=this.coaches[actor],pole=coach.armBendReference(side);
    coach.constrainGlove(side,p=>this.collision(p,other(actor)),.008,pole);
    coach.constrainArm(side,(p,r)=>this.solidContact(p,other(actor),actor,r),.012,pole);
   }
   this.clearOwnFaces();
   // Clearing a muzzle or forearm can move the padded knuckles back into
   // the opponent's arm. Finish on the coupled glove/face constraints too.
   const finishPoles={};for(const actor of ['lion','rabbit'])for(const side of ['L','R'])finishPoles[actor+side]=this.coaches[actor].armBendReference(side);
   for(let pass=0;pass<6;pass++){
    const faceChanged=this.clearOwnFaces();let overlap=false;const armOverlaps=[];
    for(const actor of ['lion','rabbit'])for(const [i,side] of ['L','R'].entries()){
     const coach=this.coaches[actor],p=coach.root.localToWorld(V(...coach.metrics.gloves[i].knuckles));
     if(this.collision(p,other(actor)).penetration>.010)overlap=true;
     const elbow=coach.joints['elbow'+side].getWorldPosition(V()),wrist=coach.joints['hand'+side].getWorldPosition(V());
     const samples=[{p,r:.078},{p:wrist,r:.05},... [.35,.65].map(t=>({p:elbow.clone().lerp(wrist,t),r:.052}))];
     if(samples.some(s=>this.solidContact(s.p,other(actor),actor,s.r).penetration>.014)){armOverlaps.push([actor,side]);overlap=true;}
    }
    if(!faceChanged&&!overlap)break;
    for(const actor of ['lion','rabbit'])for(const side of ['L','R']){
     const coach=this.coaches[actor];coach.constrainGlove(side,p=>{
      const opponent=this.collision(p,other(actor)),solid=this.solidContact(p,other(actor),actor);
      return solid.penetration>opponent.penetration?solid:opponent;
     },.008,finishPoles[actor+side]);
    }
    for(const [actor,side] of armOverlaps)this.coaches[actor].constrainArm(side,(p,r)=>this.solidContact(p,other(actor),actor,r),.012,finishPoles[actor+side]);
   }
   this.clearOwnFaces();
   for(const actor of ['lion','rabbit'])for(const side of ['L','R'])this.bendFrames[actor+side]={...this.coaches[actor].armBendReference(side),time:this.match.time};
  }
  distanceGuide(){
   const guide=this.distanceMarker,m=this.match,you=m.playerActor;
   if(!guide||!you||m.phase!=='round'||m.result){if(guide)guide.visible=false;return;}
   const source=this.coaches[you],op=this.coaches[other(you)],gap=source.root.position.distanceTo(op.root.position);
   const mode=gap<1.68?'inside':gap<=1.95?'straight':'outside',cue=this.pressureCue();
   this.distanceGuard=(this.distanceGuard||0)+((mode==='outside'?0:1)-(this.distanceGuard||0))*.13;
   this.distanceRead={mode,gap};
   const point=this.ring.worldToLocal(op.root.getWorldPosition(V()));guide.position.set(point.x,.004,point.z);guide.visible=true;
   const [first,second]=guide.children;
   first.material.color.setHex(cue==='opening'?0x71eeab:cue?0xff816f:mode==='outside'?0x9dabbb:mode==='straight'?0x68d5e8:0xffcb74);
   first.material.opacity=!cue&&mode==='outside'?.48:.93;
   second.visible=mode==='inside';second.material.color.setHex(0xffcb74);second.material.opacity=.90;
  }
  pressureCue(){
   const m=this.match,b=m.labPressure;
   return !b||m.phase!=='round'||!m.playerActor?'':m.time<b.warnUntil&&m.time>=(m.fighters[other(m.playerActor)].dazedUntil||0)?(b.target==='body'?'bodyWarning':'headWarning'):m.time<b.openUntil?'opening':'';
  }
  step(){
   const dt=1/60,m=this.match,b=m.labPressure;
   if(b){
    const y=m.playerActor,travel=this.controlTravel,step=travel?.steps[y];
    const intent=step?step.to.clone().sub(step.from):(this.screenStep||this.screenWalk)?this.walkAxis:null;
    b.advance=!!(intent&&travel&&intent.dot(travel.positions[other(y)].clone().sub(travel.positions[y]))>.10);
    if(y&&m.time<(m.fighters[other(y)].dazedUntil||0))b.warnUntil=0;
   }
   m.advance(dt);
   this.pose();this.distanceGuide();this.contacts=[];
   if(m.storyFinale){this.pendingSwings.length=0;return this.contacts;}
   // The KO is already settled. Do not let live-fight glove correction
   // override the dab's separately clearance-checked cinematic pose.
   if(m.finisherLab&&m.result?.finisher==='cyclone_hook'&&m.finisherHold())return this.contacts;
   const goals={lion:{L:0,R:0},rabbit:{L:0,R:0}};
   // Capture both fists before resolving either actor so simultaneous trades are fair.
   const samples=[];for(const actor of ['lion','rabbit']){
    const action=m.fighters[actor].action,spec=this.specs[actor];
    if(action?.attack&&!action.swingPlayed&&spec.phase>=.22&&spec.phase<.65){action.swingPlayed=true;this.pendingSwings.push({actor,move:spec.move});}
   }
   for(const actor of ['lion','rabbit']){const action=m.fighters[actor].action;if(action?.attack&&this.specs[actor].phase>.22&&this.specs[actor].phase<.65&&this.specs[other(actor)].defend)action.facedDefence=true;}
   for(const actor of ['lion','rabbit'])for(const [index,side] of ['L','R'].entries()){
    const coach=this.coaches[actor],spec=this.specs[actor],key=actor+side,world=coach.root.localToWorld(V(...this.metrics[actor].gloves[index].knuckles));
    const current=this.cast.worldToLocal(world.clone()),previous=this.previous[key]||current,velocity=current.clone().sub(previous).divideScalar(dt);
    // A straight now lands at the end of its extension, where the hand is
    // already easing out. Score half the peak drive of the last 0.1 s, which
    // matches the contact speeds measured when straights landed mid-flight.
    const drive=(this.drives=this.drives||{})[key]||(this.drives[key]=[]);drive.push(velocity);if(drive.length>6)drive.shift();
    if(spec.attack&&side===(rear(spec.move)?'R':'L')&&spec.phase>(m.fighters[actor].action?.finisher?.30:.18)&&spec.phase<.78&&!m.fighters[actor].action?.recorded){
     const count=Math.max(1,Math.ceil(previous.distanceTo(current)/.018));let contact=null;
     for(let i=1;i<=count;i++){const hit=this.collision(this.cast.localToWorld(previous.clone().lerp(current,i/count)),other(actor));if(hit.penetration>0&&!(m.fighters[actor].action?.finisher&&hit.part==='body')){contact=hit;break;}/* GOTR-0088: the Sunday Punch rises along the chest to the jaw; grazing the body on the way up is not the blow */}
     if(contact){const normal=contact.normal.clone().transformDirection(new THREE.Matrix4().copy(this.cast.matrixWorld).invert()),impact=spec.move==='jab'||spec.move==='cross'?drive.reduce((best,v)=>-v.dot(normal)>-best.dot(normal)?v:best,velocity):velocity,speed=Math.max(0,-velocity.dot(normal),impact===velocity?0:-impact.dot(normal)*.5,spec.move.includes('uppercut')?Math.max(0,velocity.y)*.70:0);const direction=this.coaches[other(actor)].localDirection(impact.clone().transformDirection(this.cast.matrixWorld)).normalize().toArray();samples.push({normal:contact.normal.toArray(),direction,pushDirection:impact.clone().setY(0).normalize().toArray(),actor,action:spec.id,part:contact.part,speed,point:contact.point.toArray(),side:contact.side==='L'?-1:contact.side==='R'?1:(this.coaches[other(actor)].root.worldToLocal(contact.point.clone()).x<0?-1:1),hand:side,receiver:other(actor)});}
    }
    this.previous[key]=current;
    if(spec.attack&&spec.phase>.15&&spec.phase<.7&&m.phase==='round'){m.roundStats[actor].control+=dt;m.totals[actor].control+=dt;}
   }
   for(const sample of samples){
    const receiver=this.coaches[sample.receiver],bone=receiver.joints[sample.part==='head'?'head':'chest'];
    const bind=receiver.skeleton.boneInverses[receiver.bones.indexOf(bone)].clone().invert();
    sample.surfacePoint=bone.worldToLocal(V(...sample.point)).applyMatrix4(bind).toArray();
    sample.surfaceNormal=V(...sample.normal).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()).invert()).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(bind)).toArray();
    const event=m.contact(sample);
    // GOTR-0088 QA: where the Sunday Punch met the jaw, measured on this frame's pose (before any reaction moves the head)
    if(event?.finisher){const st=this.coaches[sample.actor],rc=this.coaches[sample.receiver],chin=rc.joints.head.localToWorld(V(...FightArena.chin)),top=st.root.localToWorld(V(...this.metrics[sample.actor].gloves[1].strikePoint)),fore=st.joints.handR.getWorldPosition(V()).sub(st.joints.elbowR.getWorldPosition(V())).normalize();event.chinGap=V(...sample.point).distanceTo(chin);event.fistTopToChin=top.distanceTo(chin);event.forearmUp=fore.y;event.contactInHead=rc.joints.head.worldToLocal(V(...sample.point)).toArray();}
    if(event){
     if(event.move==='jab'||event.move==='cross')m.fighters[sample.receiver].reaction.pushDirection=sample.pushDirection;
     this.contacts.push({...event,kind:sample.part,impulse:event.severity,closingSpeed:sample.speed});goals[sample.actor][sample.hand]=clamp(.3+event.severity*.45);if(sample.part==='glove')goals[sample.receiver][sample.side<0?'L':'R']=.5;}}
   // Always constrain the rendered glove, including follow-through/recovery
   // after an action has already scored. Previously a.recorded skipped the
   // only collision path and let the animation continue through the opponent.
   this.resolveTrades();this.updateReach();
   for(const event of this.contacts){
    const action=m.fighters[event.actor].action;if(!action||action.returnHand)continue;
    const coach=this.coaches[event.actor],side=rear(action.move)?'R':'L',reference=coach.armBendReference(side),glove=coach.metrics.gloves[side==='R'?1:0];
    action.returnHand={side,point:this.cast.worldToLocal(coach.joints['hand'+side].getWorldPosition(V())).toArray(),axis:reference.axis.toArray(),bend:reference.bend.toArray(),palm:glove.palmTarget||[0,-1,0],turn:glove.turn};
    if(event.move==='jab'||event.move==='cross')Object.assign(action.returnHand,{followReceiver:event.receiver,receiverRoot:this.coaches[event.receiver].root.position.toArray(),pushDirection:m.fighters[event.receiver].reaction.pushDirection});
   }
   for(const actor of ['lion','rabbit'])for(const [i,side] of ['L','R'].entries())this.previous[actor+side]=this.cast.worldToLocal(this.coaches[actor].root.localToWorld(V(...this.coaches[actor].metrics.gloves[i].knuckles)));
   for(const actor of ['lion','rabbit'])for(const side of ['L','R']){const old=this.compressions[actor][side],goal=goals[actor][side],value=goal>old?goal:old*Math.exp(-dt/ .08);this.compressions[actor][side]=value;this.coaches[actor].deformGlove(side,value);}
   return this.contacts;
  }
  update(time){
   // A story opponent goes home while the last picture of the bout still stands: nothing left to move (this threw an error on every frame)
   if(Object.values(this.coaches||{}).some(c=>!c.root?.parent))return this.arena.metrics;
   const target=Math.max(0,Math.floor((time+1e-8)*60)),contacts=[];
   if(target<this.tick)return this.arena.metrics;
   while(this.tick<target){contacts.push(...this.step());this.tick++;}
   const m=this.match,snapshot=m.snapshot();
   this.arena.metrics={mode:'fight',fight:snapshot,hero:this.metrics.lion,partner:this.metrics.rabbit,contacts,swings:this.pendingSwings.splice(0),loads:[]};
   for(const event of m.events.filter(e=>e.id>this.eventCursor)){
    if(event.type==='bell'||event.type==='final-bell')this.engine.onFightEvent?.(event,this);
    if(event.type==='announcement')this.engine.onFightEvent?.(event,this);
    this.eventCursor=event.id;
   }
   this.firstBrickCamera();
   window.fightUI?.render(this);
   this.engine.career?.onFight(this);
   return this.arena.metrics;
  }
 }
 const setTarget=TrainingArena.prototype.setTarget,update=TrainingArena.prototype.update,fit=TrainingArena.prototype.fitCamera;
 TrainingArena.prototype.setTarget=function(mode){
  this.fightView?.dispose();const director=this.engine.cameraDirector;if(director){director.stagedFight=director.stagedBreak=null;if(director.seenFight)director.seenFight=undefined;/* not null: the director still notices that the bout is gone */} // or the finished bout stays in memory with everyone in it
  if(mode!=='fight'){this.fightView=null;return setTarget.call(this,mode);}
  this.engine.technique='guard';setTarget.call(this,'rabbit');this.mode='fight';this.engine.targetMode='fight';this.engine.technique='fight';this.engine.animTime=0;this.engine.speed=1;this.engine.isPlaying=true;
  this.fightView=new FightArena(this,this.engine.fightOptions||{seed:Date.now()>>>0});this.fitCamera(this.engine.camera);this.fightView.update(0);
  window.BrickVisual?.attach(this.engine,this.fightView);
 };
 TrainingArena.prototype.update=function(time,technique,combo){return this.mode==='fight'&&this.fightView?this.fightView.update(time):update.call(this,time,technique,combo);};
 TrainingArena.prototype.fitCamera=function(camera){
  if(this.mode!=='fight')return fit.call(this,camera);const fov=THREE.MathUtils.degToRad(camera.fov),distance=Math.max(3.15/(2*Math.tan(fov/2)),3.15/(2*Math.tan(fov/2)*Math.max(.2,camera.aspect)))+.55;
  camera.position.set(0,1.82,distance);camera.lookAt(0,1.30,0);this.engine.viewControls?.refit(V(0,1.30,0));
 };
 // Stance range in metres between fighter roots, and how far a striker may
 // shift its own weight back/forward to land a straight at full extension.
 // rate: most the weight shift may change per frame (GOTR-0025: raised from
 // .022 with the faster punch clock so a straight still lands extended).
 // The underside of the jaw in the head bone's frame (below the muzzle volume of training-arena bodyContacts).
 FightArena.chin=[0,-.04,.20];
 // Where the fist is steered so that, after the glove's own lean, its top meets that point (measured on lion and rabbit rigs).
 FightArena.chinAim=[.015,-.04,.185];
 FightArena.range={near:1.74,far:1.88,back:.26,forward:.14,rate:.028};
 // Shoulder position (fighter-local) when a fight straight lands; refined
 // from each fighter's own completed punches during a bout.
 FightArena.straightShoulder={jabHead:[-.115,1.491,.512],jabBody:[-.106,1.441,.521],crossHead:[-.035,1.500,.560],crossBody:[-.035,1.450,.560]};
 // Rounded vinyl pads, their edge binding, and the actual padded rope
 // junctions. Group all four corners into one mesh instead of 20 pad meshes.
 // The existing rope centre lines, posts, collision and camera stay unchanged.
 function ringCornerFittings(){
  const p=[],col=[],idx=[],segments=8;
  function sleeve(profile,point,rise,yaw=0){
   const start=p.length/3,cs=Math.cos(yaw),sn=Math.sin(yaw);
   for(const [h,r,color,power] of profile){
    const c=new THREE.Color(color);
    for(let i=0;i<segments;i++){
     const a=i/segments*2*Math.PI,u=Math.cos(a),v=Math.sin(a);
     const x=r*Math.sign(u)*Math.pow(Math.abs(u),power),
           z=r*Math.sign(v)*Math.pow(Math.abs(v),power);
     p.push(...point(h,cs*x-sn*z,sn*x+cs*z));col.push(c.r,c.g,c.b);
    }
   }
   for(let j=1;j<profile.length;j++)for(let i=0;i<segments;i++){
    const a=start+(j-1)*segments+i,b=start+(j-1)*segments+(i+1)%segments,c=b+segments,d=a+segments;
    if(rise)idx.push(a,d,b,b,d,c);else idx.push(a,b,d,b,c,d);
   }
  }
  for(const x of [-1.65,1.65])for(const z of [-1.65,1.65]){
   const [vinyl,binding,sleeveColor]=x>0&&z<0?[0x9e393a,0x552529,0x803131]:
    x<0&&z>0?[0x3c73a8,0x243b59,0x355d84]:[0xc0c7ca,0x5d6975,0xa0abb2];
   const upright=(h,u,v)=>[x+u,h,z+v];
   for(const end of [.043,1.275])sleeve([
    [end-.016,.036,0x323d49,1],[end-.012,.048,0x65727c,1],
    [end+.012,.048,0x485460,1],[end+.016,.036,0x303a44,1]
   ],upright,true);
   for(const y of [.36,.65,.94,1.23]){
    // Visible rounded vinyl and darker sewn perimeter; no decorative
    // lighting or texture request on mobile.
    sleeve([
     [y-.054,.019,binding,.56],[y-.053,.047,binding,.56],
     [y-.045,.065,binding,.56],[y-.035,.069,vinyl,.56],
     [y+.031,.069,vinyl,.56],[y+.044,.065,binding,.56],
     [y+.053,.047,binding,.56],[y+.054,.019,binding,.56]
    ],upright,true,Math.PI/4);
    // Two short protective sleeves lie ON the rope axes, not floating
    // between square pads. End collars expose the rope continuing through.
    const wrap=[
     [.053,.024,binding,1],[.071,.025,sleeveColor,1],
     [.174,.025,sleeveColor,1],[.187,.023,binding,1],
     [.196,.023,binding,1],[.207,.013,0x566373,1]
    ],sx=Math.sign(x),sz=Math.sign(z);
    sleeve(wrap,(h,u,v)=>[x-sx*h,y+u,z+v],sx>0);
    sleeve(wrap,(h,u,v)=>[x+u,y+v,z-sz*h],sz>0);
   }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.71}));
  mesh.name='Boxing ring padded corner fittings';mesh.castShadow=mesh.receiveShadow=true;return mesh;
 }
 // One static draw call for canvas markings and sewn apron bands. This sits
 // under the fighters, is discarded with the ring, and changes no collision.
 function ringLivery(){
  const positions=[],colors=[];
  const quad=(rgb,a,b,c,d)=>{
   const color=new THREE.Color(rgb);
   for(const v of [a,b,c,a,c,d]){positions.push(...v);colors.push(color.r,color.g,color.b);}
  };
  const top=(color,x0,x1,z0,z1)=>quad(color,[x0,.002,z0],[x0,.002,z1],[x1,.002,z1],[x1,.002,z0]);
  const inset=1.48,width=.018;
  for(const s of [-1,1]){
   const e=s*inset;
   top(0xa6b8bf,e-width,e+width,-inset,inset);
   top(0xa6b8bf,-inset+width,inset-width,e-width,e+width);
  }
  // Opposite corners read the same from the canvas and from the apron.
  for(const x of [-1,1])for(const z of [-1,1]){
   const color=x>0&&z<0?0xc86155:x<0&&z>0?0x629bd3:0xc2c9c5;
   const a=x*1.35,b=x*1.055,c=z*1.35,d=z*1.055;
   top(color,Math.min(a,b),Math.max(a,b),c-.028,c+.028);
   top(color,a-.028,a+.028,Math.min(c,d)+.028,Math.max(c,d)-.028);
   const p=x*1.69,q=x*1.29,r=z*1.69,t=z*1.29;
   const edge=1.826;
   quad(color,[q,-.273,z*edge],[p,-.273,z*edge],[p,-.207,z*edge],[q,-.207,z*edge]);
   quad(color,[x*edge,-.273,t],[x*edge,-.273,r],[x*edge,-.207,r],[x*edge,-.207,t]);
  }
  for(const s of [-1,1]){
   const e=s*1.826;
   quad(0x697987,[-1.16,-.274,e],[1.16,-.274,e],[1.16,-.262,e],[-1.16,-.262,e]);
   quad(0x697987,[e,-.274,-1.16],[e,-.274,1.16],[e,-.262,1.16],[e,-.262,-1.16]);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,side:THREE.DoubleSide}));
  mesh.name='Fight ring canvas and apron livery';mesh.receiveShadow=true;return mesh;
 }
 window.FightArena=FightArena;
})();
