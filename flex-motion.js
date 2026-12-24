// Fight presentation only. The authoritative contact pose lives outside draw().
(() => {
  const T=window.THREE, clips=window.FlexClips;
  const V=(...p)=>new T.Vector3(...p), Q=()=>new T.Quaternion();
  const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
  const torso=['hips','spine','chest','neck','head'];
  const mirror={hook:'rear_hook',rear_uppercut:'uppercut'};
  // Both target heights use the same striking side. Hook mirrors the rear take.
  const primarySide=Object.freeze({jab:'L',cross:'R',hook:'L',rear_hook:'R',uppercut:'L',rear_uppercut:'R'});
  const bootParts=new WeakMap();

  // The arena owns the step and toe contact. Flex the front of the shoe
  // against its pitch, restoring the actual vertices after the draw.
  function bend(foot,pitch,undo){
    if(pitch<.012)return;
    let parts=bootParts.get(foot);
    if(!parts){
      parts=[];
      for(const child of foot.children){
        if(child===foot.userData.bootAnkle)continue;
        child.traverse(o=>{
          if(!o.isMesh)return;
          const g=o.geometry,p=g.attributes.position,n=g.attributes.normal;
          const indices=[];
          for(let i=0;i<p.count;i++)if(p.getZ(i)>.075)indices.push(i);
          if(indices.length)parts.push({p,n,indices,rest:p.array.slice(),norm:n?.array.slice()});
        });
      }
      bootParts.set(foot,parts);
    }
    undo.push(()=>{
      for(const {p,n,rest,norm} of parts){
        p.array.set(rest);p.needsUpdate=true;
        if(n){n.array.set(norm);n.needsUpdate=true;}
      }
    });
    for(const {p,n,indices,rest,norm} of parts){
      for(const i of indices){
        const j=3*i,z=rest[j+2],y=rest[j+1]+.086;
        const a=pitch*smooth(z,.075,.15),c=Math.cos(a),s=Math.sin(a);
        p.setXYZ(i,rest[j],-.086+y*c+(z-.114)*s,.114+(z-.114)*c-y*s);
        if(n)n.setXYZ(i,norm[j],norm[j+1]*c+norm[j+2]*s,norm[j+2]*c-norm[j+1]*s);
      }
      p.needsUpdate=true;if(n)n.needsUpdate=true;
    }
  }

  function sample(clip,phase){
    const x=phase<=.46?clip.peak*phase/.46:
      clip.peak+(clip.frames.length-1-clip.peak)*(phase-.46)/.54;
    const i=Math.floor(x),a=clip.frames[i],b=clip.frames[i+1]||a;
    // C1 cubic interpolation between source samples, including the wrist arcs.
    const prev=clip.frames[i-1]||a,next=clip.frames[i+2]||b,t=x-i;
    return a.map((v,k)=>{
      const d=b[k]-v,m=(b[k]-prev[k])*.5,n=(next[k]-v)*.5;
      return (v+t*(m+t*(3*d-2*m-n+t*(m+n-2*d))))*.0001;
    });
  }
  const histories=new WeakMap();
  // Smooth the body in local space before solving the planted legs and glove
  // constraints. A redraw of one tick must never integrate the filter twice.
  function continuity(coach,context,time,strength){
    if(!context)return (_,value)=>value;
    const old=histories.get(coach);
    const dt=old&&old.context===context?time-old.time:Infinity;
    const prior=dt===0?old.previous:dt>0&&dt<.11?old.values:null;
    const blend=prior?(dt===0?old.blend:Math.exp(-dt/.043)*strength):0;
    const values={};
    histories.set(coach,{time,context,previous:prior,values,blend,limit:dt===0?old.limit:dt*11});
    return (key,value,axis)=>{
      const last=prior?.[key];
      if(last){
        if(axis){
          // Project the previous bend onto the new limb plane. Limiting the
          // signed arc avoids a half-turn as a straight elbow folds again.
          const from=last.clone().addScaledVector(axis,-last.dot(axis));
          if(from.lengthSq()>1e-6){
            from.normalize();
            const angle=Math.atan2(axis.dot(from.clone().cross(value)),from.dot(value));
            const limit=dt===0?old.limit:dt*11;
            value.copy(from).applyAxisAngle(axis,T.MathUtils.clamp(angle*(1-blend*.65),-limit,limit));
          }
        }else if(value.isQuaternion)value.slerp(last,blend);
        else value.lerp(last,blend);
      }
      values[key]=value.clone();
      return value;
    };
  }
  // Private reference review. Load only when explicitly requested.
  let take;
  const review=new URLSearchParams(window.location?.search).get('aryeh');
  const normal=!!window.location&&review===null;
  if(review==='reference'||review==='contact'){
    fetch('./approved-lion.json').then(r=>r.json()).then(data=>{take=data;})
      .catch(error=>console.error('Lion reference unavailable',error));
  }
  function direct(coach,time,undo,weight=1,fight=null){
    const j=coach.joints,frames=take.frames;
    const x=Math.min(frames.length-1,Math.max(0,time)),i=Math.floor(x);
    const a=frames[i],b=frames[i+1]||a,t=x-i;
    const saved=take.names.map(k=>[j[k],j[k].position.clone(),j[k].quaternion.clone()]);
    const turn=Q().setFromAxisAngle(V(0,1,0),.59);
    undo.push(()=>{
      for(const [bone,p,q] of saved){bone.position.copy(p);bone.quaternion.copy(q);}
      coach.syncSkin();
    });
    for(const [n,key] of take.names.entries()){
      const offset=n*7,bone=j[key];
      const p=V().fromArray(a,offset).lerp(V().fromArray(b,offset),t);
      const q=Q().fromArray(a,offset+3).slerp(Q().fromArray(b,offset+3),t);
      if(fight&&key==='hips'){
        p.applyQuaternion(turn).add(fight.offset);
        q.premultiply(turn);
      }
      bone.position.lerp(p,weight);
      bone.quaternion.slerp(q,weight);
    }
    coach.root.updateMatrixWorld(true);
    for(const [n,key] of ['footL','footR'].entries()){
      const foot=j[key],ankle=foot.userData.bootAnkle;
      if(ankle){
        saved.push([ankle,ankle.position.clone(),ankle.quaternion.clone()]);
        ankle.quaternion.setFromUnitVectors(V(0,1,0),foot.position.clone().negate().normalize().applyQuaternion(foot.quaternion.clone().invert()));
      }
      bend(foot,weight*T.MathUtils.lerp(a[133+n],b[133+n],t),undo);
    }
    // Keep the toe fixed in ring space while the game root moves beneath it.
    if(fight?.plant){
      const foot=j.footL,sole=foot.children.find(o=>o.name==='Boxing boot sole');
      sole.updateWorldMatrix(true,false);
      const point=V().fromBufferAttribute(sole.geometry.attributes.position,7).applyMatrix4(sole.matrixWorld);
      const here=coach.root.parent.worldToLocal(point);
      const pinned=fight.history.previous?.toe||here;
      fight.history.values.toe=pinned;
      const inv=coach.root.matrix.clone().invert();
      const correction=pinned.clone().applyMatrix4(inv).sub(here.clone().applyMatrix4(inv));
      correction.y=0;
      if(correction.length()<.1)j.hips.position.addScaledVector(correction,weight);
      coach.root.updateMatrixWorld(true);
    }
    // The game retreats farther than the take. Clear the mat during the
    // return step, and keep the wrist retracting after the contact pin.
    if(fight?.release){
      const foot=j.footL;
      const q=coach.parentRotation(foot).multiply(foot.quaternion);
      const goal=coach.point(foot);
      goal.y+=.043*Math.sin(Math.PI*fight.release);
      coach.solve(j.thighL,j.kneeL,foot,goal,coach.point(j.kneeL).sub(coach.point(j.thighL)));
      coach.orient(foot,q);
    }
    if(fight?.pin){
      const side=fight.side,arm=j['arm'+side],elbow=j['elbow'+side],hand=j['hand'+side];
      const target=coach.point(hand).lerp(fight.target,fight.pin);
      if(fight.returning){
        const guard=coach.point(j.head).add(V().fromArray(clips.cross.frames.at(-1),41).multiplyScalar(.0001));
        target.lerp(guard,fight.returning);
      }
      const pole=coach.point(elbow).sub(coach.point(arm));
      const rot=coach.parentRotation(hand).multiply(hand.quaternion).slerp(fight.rot,fight.pin);
      coach.solve(arm,elbow,hand,target,pole);
      coach.orient(hand,rot);
    }
    coach.syncSkin();
  }
  function referenceFight(coach,spec,history,undo,strength){
    const jab=spec.move==='jab',phase=spec.phase;
    const side=jab?'L':'R',hand=coach.joints['hand'+side];
    const key=jab?20:43,start=jab?7:33,end=jab?33:55;
    const frame=phase<.46?T.MathUtils.lerp(start,key,phase/.46):T.MathUtils.lerp(key,end,(phase-.46)/.54);
    const weight=strength*(jab?smooth(phase,0,.21):1-smooth(phase,.67,1));
    const root=coach.root;
    const anchor=history.previous?.origin||root.position.clone();
    history.values.origin=anchor;
    const offset=anchor.clone().applyMatrix4(root.matrix.clone().invert());
    offset.y=0;
    // Seeded Lion/Rabbit diagnostic only. Match the opening gap without
    // extending the arm bones. Preserve the step through the handoff.
    const gap=anchor.distanceTo(history.context.coaches.rabbit.root.position);
    const step=history.previous?.step??T.MathUtils.clamp(gap-1.34,.04,.34);
    history.values.step=step;
    offset.z+=step;
    direct(coach,frame,undo,weight,{side,offset,history,plant:!jab||phase>=.50,target:coach.point(hand),
      rot:coach.parentRotation(hand).multiply(hand.quaternion),
      release:jab?0:smooth(phase,.66,1),
      returning:jab?0:smooth(phase,.51,.615)*(1-smooth(phase,.84,.96)),
      pin:smooth(phase,.22,.34)*(1-smooth(phase,.54,jab?.68:.96))});
  }
  function apply(coach,spec,time,undo,strength=1,incoming=0,context=null){
    const move=spec.move,clip=clips[mirror[move]||move];
    if(!clip||spec.finisher||!Number.isFinite(spec.phase))return;
    const filter=continuity(coach,context,time,strength);
    const j=coach.joints;
    const reflected=!!mirror[move]||(['roll','slip'].includes(move)&&spec.defenceSide<0);
    const phase=Math.min(1,Math.max(0,spec.phase));
    const idle=sample(clips.guard,.5-.5*Math.cos(time*4.6));

    // The jab ends on source frame 33, exactly where the cross starts.
    // Carry the torso through that shared frame instead of dipping into
    // idle for one tick between two punches in the same one-two.
    const combo=spec.combo;
    const joined=combo?.id==='combo_one_two'&&context?.coaches?.lion===coach&&
      coach.species==='lion'&&!coach.character&&
      ((move==='jab'&&combo.step===1)||(move==='cross'&&combo.step===2));
    if(review==='contact'&&take&&joined&&context.coaches.rabbit?.species==='rabbit'&&
       !context.coaches.rabbit.character&&spec.target!=='body'){
      return referenceFight(coach,spec,histories.get(coach),undo,strength);
    }
    const follow=joined&&move==='cross';
    const link=joined&&move==='jab';
    const history=context&&histories.get(coach);
    // The contact clock compresses the last part of recovery. Spread the
    // torso release over the available frames without shifting impact.
    const release=follow ? .68*smooth(phase,.49,.77)+.32*smooth(phase,.68,1):0;
    const pose=sample(clip,follow&&phase>.49 ? .49+.51*release:phase);
    const active=move==='guard'?0:!joined?smooth(phase,0,.24)*(1-smooth(phase,.62,1)):(follow?1:smooth(phase,0,.25))*
      (link?1:1-release);
    const strike=j['hand'+primarySide[move]];
    const body=spec.target==='body';
    const primary=strike?strength*active*(1-incoming):0;
    const weight=primary+(1-primary)*strength*(spec.guardStyle ? .32 : spec.target==='body' ? .48 : .68);
    const head=coach.point(j.head);
    const originalMotion=coach.motionState;
    const saved=Object.values(j).map(b=>[b,b.position.clone(),b.quaternion.clone()]);
    for(const side of ['L','R']){
      const ankle=j['foot'+side].userData.bootAnkle;
      if(ankle)saved.push([ankle,ankle.position.clone(),ankle.quaternion.clone()]);
    }
    undo.push(()=>{
      coach.motionState=originalMotion;
      for(const [b,p,q] of saved){b.position.copy(p);b.quaternion.copy(q);}
      coach.syncSkin();
    });
    const chains=[];
    for(const side of ['L','R']){
      const slot=(side==='R')!==reflected?28:21;
      for(const arm of [true,false]){
        const [a,b,c]=(arm?['arm','elbow','hand']:['thigh','knee','foot']).map(k=>j[k+side]);
        const goal=coach.point(c),rot=coach.parentRotation(c).multiply(c.quaternion);
        const axis=goal.clone().sub(coach.point(a)).normalize();
        const pole=coach.point(b).sub(coach.point(a));
        pole.addScaledVector(axis,-pole.dot(axis)).normalize();
        const at=slot+(arm?0:3);
        const ref=V().fromArray(pose,at);
        if(reflected)ref.x*=-1;
        const neutral=V().fromArray(idle,(side==='R'?28:21)+(arm?0:3));
        pole.lerp(neutral.lerp(ref,active),primary+(1-primary)*strength*(arm ? .32 : .38)).normalize();
        if(!arm)filter('leg'+side,pole).normalize();
        chains.push({arm,a,b,c,goal,rot,pole,slot});
      }
    }
    // Shift weight in the rig's own stance, keeping its arena root fixed.
    const drop=T.MathUtils.clamp((idle[20]+(pose[20]-idle[20])*active-.8)*.38,-.04,.014);
    j.hips.position.y+=strength*Math.min(drop,0)*(1-primary);
    if(primary){
      const start=clip.frames[0],end=clip.frames[clip.frames.length-1];
      // Remove clip-to-clip drift while preserving the approved weight arc.
      const shift=V().fromArray(pose,35);
      for(let i=0;i<3;i++)shift.setComponent(i,shift.getComponent(i)-
        T.MathUtils.lerp(start[35+i],end[35+i],phase)*.0001);
      if(reflected)shift.x*=-1;
      // Respect stance height and the game’s committed step on each rig.
      const base=j.hips.position.clone();
      const carry=link?smooth(phase,.48,.98):follow?1-smooth(phase,0,.45):0;
      base.z+=carry*.12;
      base.y=body?base.y:T.MathUtils.lerp(base.y,.92,.5);
      base.x*=.5;base.z*=.5;
      j.hips.position.lerp(base.add(shift),primary);
    }
    filter('pelvis',j.hips.position);
    for(let i=0;i<torso.length;i++){
      const q=Q().fromArray(pose,i*4).normalize();
      if(reflected){q.y*=-1;q.z*=-1;}
      const target=Q().fromArray(idle,i*4).normalize().slerp(q,active);
      filter(torso[i],j[torso[i]].quaternion.slerp(target,weight));
    }
    coach.root.updateMatrixWorld(true);
    // Elevate the rear shoulder through chest rotation. The hand target
    // stays fixed, so the glove still meets the simulated contact point.
    const drive=follow&&!body?primary*smooth(phase,.13,.42):0;
    if(drive){
      j.chest.rotateZ(.24*drive);
      coach.root.updateMatrixWorld(true);
    }
    // Carry the planted torso toward the scoring target before the shoulder
    // runs out of reach. Keep the reference elbow bend and shoulder attachment.
    if(primary){
      const lead=chains.find(x=>x.c===strike);
      const delta=lead.goal.clone().sub(coach.point(lead.a));
      const excess=delta.length()-lead.b.position.length()-lead.c.position.length()+.006;
      if(excess>0){
        j.hips.position.add(delta.setLength(Math.max(excess*primary,excess-.025)));
        coach.root.updateMatrixWorld(true);
      }
    }
    // Resolve both sole targets before solving the spine. At full stride
    // a pelvis twist can otherwise pull a planted foot beyond leg reach.
    let lowerBy=0;
    for(const {arm,a,b,c,goal,rot,slot} of chains){
      if(arm)continue;
      const forward=V(0,0,1).applyQuaternion(rot);
      const pitch=Math.max(0,-Math.asin(T.MathUtils.clamp(forward.y,-1,1)));
      let extra=strength*active*Math.min(.21,pose[slot+6]*1.05),turn=0;
      if(joined){
        const lead=c===j.footL,index=lead?44:46;
        const yaw=pose[index+1]-(lead?0:clip.frames[0][index+1]*.0001);
        const existing=Math.atan2(forward.x,forward.z);
        extra=strength*active*T.MathUtils.clamp(pose[index]-pitch,-pitch,.42);
        turn=strength*active*T.MathUtils.clamp(yaw-existing,-.55,.55);
      }
      const sole=c.children.find(o=>o.name==='Boxing boot sole')?.geometry.attributes.position;
      function bottom(){
        let y=Infinity;
        const p=V();
        for(let i=0;i<sole.count;i++)y=Math.min(y,p.fromBufferAttribute(sole,i).applyQuaternion(rot).y);
        return goal.y+y;
      }
      let floor=sole&&bottom();
      // Capture the actual lead toe in ring coordinates before the jab
      // retracts. The body can travel over that planted foot during the cross.
      if(history&&c===j.footL&&(link||follow)){
        const plan=coach.metrics.footTargets?.find(p=>p.side==='L');
        if(plan?.contact){
          const contact=V().fromArray(plan.contact);
          const planted=history.previous?.plant;
          const here=contact.clone().applyMatrix4(coach.root.matrix);
          const anchor=link&&phase<.52?here:planted||here;
          history.values.plant=anchor;
          const release=follow?smooth(phase,.66,.98):0;
          const delta=anchor.clone().sub(here);
          if((follow||phase>=.52)&&delta.length()<.32){
            const local=anchor.clone().applyMatrix4(coach.root.matrix.clone().invert()).sub(contact);
            local.y=0;
            const amount=strength*(1-release);
            goal.addScaledVector(local,amount);
            // A short arc clears the floor only while the foot is returning.
            if(sole)floor+=strength*(.032*smooth(delta.length(),.01,.12)*Math.sin(Math.PI*release)-(plan.lift||0)*(1-release));
          }
        }
      }
      if(!joined){
        const pivot=V(0,-.095,.114);
        goal.add(pivot.clone().applyQuaternion(rot));
        rot.multiply(Q().setFromAxisAngle(V(1,0,0),extra));
        goal.sub(pivot.applyQuaternion(rot));
        bend(c,(pitch*strength+extra)*.94,undo);
      }else{
        // The engine pins the toe at z=.215. The boot mesh bends around
        // z=.114, so carry the deformed contact point through BOTH rotations.
        const toe=V(0,-.102,.215),hinge=V(0,-.086,.114);
        const curl=(pitch*strength+extra)*.94;
        goal.add(toe.clone().applyQuaternion(rot));
        rot.premultiply(Q().setFromAxisAngle(V(0,1,0),turn));
        rot.multiply(Q().setFromAxisAngle(V(1,0,0),extra));
        if(curl>=.012)toe.sub(hinge).applyAxisAngle(V(1,0,0),-curl).add(hinge);
        goal.sub(toe.applyQuaternion(rot));
        bend(c,curl,undo);
      }
      if(sole)goal.y+=floor-bottom();
      const d=coach.point(a).sub(goal);
      const reach=b.position.length()+c.position.length()-.001;
      lowerBy=Math.max(lowerBy,d.y-Math.sqrt(Math.max(0,reach*reach-d.x*d.x-d.z*d.z)));
    }
    if(lowerBy>0){
      j.hips.position.y-=lowerBy;
      coach.root.updateMatrixWorld(true);
    }
    // Keep the visible head on the simulation's head line. Correct the
    // spine direction while retaining twist and the clip's neck articulation.
    const base=coach.point(j.spine);
    const direction=Q().setFromUnitVectors(coach.point(j.head).sub(base).normalize(),
      head.lerp(coach.point(j.head),primary*(body?.72:1)).sub(base).normalize());
    coach.orient(j.spine,direction.multiply(coach.parentRotation(j.spine)).multiply(j.spine.quaternion));
    if(primary){
      // Reorient the single-performer take toward the other fighter.
      // Preserve the neck arc, roll and a small amount of gaze follow-through.
      const look=coach.parentRotation(j.head).multiply(j.head.quaternion);
      const forward=V(0,0,1).applyQuaternion(look);
      const yaw=Math.atan2(forward.x,forward.z);
      look.premultiply(Q().setFromAxisAngle(V(0,1,0),-.87*primary*yaw));
      if(joined){
        // Couple skull to rib cage via the neck, as in the source renderer.
        // The gaze stays on the opponent but the neck shares the turn.
        look.multiply(Q().setFromAxisAngle(V(1,0,0),.27*drive));
        const chest=coach.parentRotation(j.neck);
        const neck=chest.clone().multiply(j.neck.quaternion);
        neck.slerp(chest.clone().slerp(look,.54),primary);
        coach.orient(j.neck,neck);
      }
      coach.orient(j.head,look);
    }
    for(const {arm,a,b,c,goal,rot,pole} of chains){
      if(arm){
        // The scoring hand follows the game through the whole contact window.
        // The opposite wrist follows the source head instead of the punching arm.
        if(primary){
          const lead=c===strike;
          const free=lead?1-smooth(phase,0,.16)*(1-smooth(phase,.80,1)):1;
          const leftSource=(c===j.handL)!==reflected;
          const wrist=V().fromArray(pose,leftSource?38:41);
          if(reflected)wrist.x*=-1;
          if(c===j.handL&&joined){
            // Avoid reaching out again when the scoring constraint releases.
            const returning=link?smooth(phase,.74,.84):1-smooth(phase,.1,.32);
            wrist.z+=returning*(Math.min(wrist.z,.32)-wrist.z);
          }
          // Approach the final guard wrist after contact, avoiding a second reach.
          const recover=follow&&lead?smooth(phase,.54,.72)*(1-smooth(phase,.72,.96)):0;
          goal.lerp(coach.point(j.head).add(wrist),primary*free);
          if(recover){
            const guard=V().fromArray(clip.frames[clip.frames.length-1],41).multiplyScalar(.0001);
            goal.lerp(coach.point(j.head).add(guard),recover*strength*(1-incoming));
          }
        }
        if(c!==strike&&!spec.guardStyle){
          const local=goal.clone().sub(coach.point(j.head));
          const target=filter(c===j.handL?'guardL':'guardR',local);
          goal.copy(coach.point(j.head)).add(target);
        }
        const delta=goal.clone().sub(coach.point(a)),len=delta.length();
        const reach=b.position.length()+c.position.length()-.001;
        const upper=b.position.length(),lower=c.position.length();
        const min=Math.sqrt(upper*upper+lower*lower-2*upper*lower*Math.cos(Math.PI/6));
        const offset=len-T.MathUtils.clamp(len,min,reach);
        if(offset)a.position.add(delta.setLength(offset).applyQuaternion(coach.parentRotation(a).invert()));
      }
      if(arm){
        const axis=goal.clone().sub(coach.point(a)).normalize();
        pole.addScaledVector(axis,-axis.dot(pole)).normalize();
        filter(c===j.handL?'bendL':'bendR',pole,axis);
      }
      coach.solve(a,b,c,goal,pole);
      coach.orient(c,rot);
      if(!arm&&c.userData.bootAnkle)c.userData.bootAnkle.quaternion.setFromUnitVectors(V(0,1,0),
        coach.point(b).sub(goal).normalize().applyQuaternion(rot.clone().invert()));
    }
    if(joined&&originalMotion&&coach.anatomy){
      // Drive the existing skin correctives from rendered joint loads.
      // Everything here is restored along with the pose after the draw.
      const state={...originalMotion};
      const shoulders=coach.point(j.armL).sub(coach.point(j.armR));
      const hipLine=coach.point(j.thighL).sub(coach.point(j.thighR));
      const twist=shoulders.angleTo(hipLine);
      const energy=filter('energy',V(originalMotion.strike||0,originalMotion.drive||0,originalMotion.load||0));
      state.strike=T.MathUtils.clamp(energy.x+.24*twist*active,0,1);
      state.drive=T.MathUtils.clamp(energy.y+.3*active*twist,0,1);
      state.load=T.MathUtils.clamp(energy.z+.42*twist*active,0,1);
      for(const side of ['L','R']){
        const key=side==='L'?'left':'right',arm=j['arm'+side],hand=j['hand'+side];
        const reach=coach.point(hand).distanceTo(coach.point(arm))/(j['elbow'+side].position.length()+hand.position.length());
        const load=hand===strike?.55*state.strike+.45*smooth(reach,.55,.96):.2*state.load;
        state[key]=T.MathUtils.clamp((originalMotion[key]||0)*.55+active*load*.65,0,1);
      }
      coach.motionState=state;
    }
    coach.syncSkin();
  }
  function draw(view,render){
    // Ordinary play: only the existing player Lion in standalone Fight.
    // Story, other characters, training and the opponent retain their original renderer.
    if(normal&&(!view?.match?.standaloneFinishers||view.storyFight||!view.engine?.player?.enabled||view.engine.player.actor()!=='lion'||view.coaches?.lion?.species!=='lion'||view.coaches.lion.character))return render();
    if(view?.match?.phase!=='round'||!view.specs)return render();
    if(Object.values(view.match.fighters).some(f=>f.action?.finisher||f.down))return render();
    const undo=[];
    try{
      for(const [actor,coach] of Object.entries(view.coaches)){
        if(normal&&actor!=='lion')continue;
        const spec=view.specs[actor];
        // A reaction decays exponentially and may never reach exactly zero.
        const strength=1-smooth(view.reaction(actor)?.amount||0,.015,.18);
        if(!spec||!strength)continue;
        const opponent=view.specs[actor==='lion'?'rabbit':'lion'];
        // A concurrent enemy wind-up must not hide a player's committed punch.
        // Keep actual hit-stun strength above, and keep defensive blending as before.
        // Explicit reference/shared reviews retain the original Codex behavior.
        const incoming=normal&&spec.attack?0:opponent?.attack?smooth(opponent.phase,0,.16)*(1-smooth(opponent.phase,.8,1)):0;
        if(incoming<1)window.FlexMotion.apply(coach,spec,view.match.time,undo,strength*(1-incoming),incoming,view);
      }
      return render();
    }finally{for(let i=undo.length-1;i>=0;i--)undo[i]();}
  }
  // Use the pose actually chosen by each training clock, including combos,
  // held pads and character substitutions. Never pose the mitt holder.
  function practice(context,hero,partner,time,render){
    if(normal)return render();
    const undo=[];
    try{
      for(const coach of [hero,partner]){
        const spec=coach?.metrics;
        if(!spec?.move||!coach.joints)continue;
        const rival=(coach===hero?partner:hero)?.metrics;
        const incoming=primarySide[rival?.move]?smooth(rival.phase,0,.16)*(1-smooth(rival.phase,.8,1)):0;
        if(incoming<1)apply(coach,spec,time,undo,1-incoming,incoming,context);
      }
      return render();
    }finally{for(let i=undo.length-1;i>=0;i--)undo[i]();}
  }
  function arena(stage,render){
    if(!stage)return render();
    if(normal)return stage.mode==='fight'?draw(stage.fightView,render):render();
    if(review==='reference'&&take&&stage.mode==='none'&&stage.engine.coach?.species==='lion'&&!stage.engine.coach.character){
      const undo=[];
      try{
        direct(stage.engine.coach,stage.engine.animTime*30,undo);
        return render();
      }finally{for(const restore of undo.reverse())restore();}
    }
    if(stage.mode==='fight')return draw(stage.fightView,render);
    if(!['none','heavy','dummy','rabbit','pads'].includes(stage.mode))return render();
    const hero=stage.engine.coach;
    return practice(stage.group,hero,stage.mode==='rabbit'?stage.rabbit:null,hero.renderTime,render);
  }
  // The normal renderer uses the same baked Codex clips, only for the player Lion.
  // Full reference/one-two diagnostic and roster-wide modes remain explicit reviews.
  if(normal || !window.location || ['reference','contact','shared'].includes(review))
    window.FlexMotion={apply,draw,practice,arena};
})();
