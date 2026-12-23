/* Puts movement measured from a video (body landmarks per frame) on the shared fight skeleton.
   Trial only: the game does not load this file. One code path for every fighter. */
(() => {
  const T=window.THREE,V=(...p)=>new T.Vector3(...p);
  const state=new WeakMap();
  function frame(ref,seconds){
    const x=T.MathUtils.clamp(seconds*ref.fps,0,ref.w.length-1),i=Math.floor(x),j=Math.min(ref.w.length-1,i+1),t=x-i;
    return {p:ref.w[i].map((a,k)=>V().fromArray(a).lerp(V().fromArray(ref.w[j][k]),t)),travel:T.MathUtils.lerp(ref.travel[i],ref.travel[j],t)};
  }
  const mid=(a,b)=>a.clone().add(b).multiplyScalar(.5);
  function basis(right,up){
    const y=up.clone().normalize(),x=right.clone().addScaledVector(y,-right.dot(y)).normalize(),z=x.clone().cross(y);
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  }
  function apply(coach,ref,seconds){
    const j=coach.joints;
    let rest=state.get(coach);
    if(!rest){rest=Object.values(j).map(b=>[b,b.position.clone(),b.quaternion.clone()]);state.set(coach,rest);}
    for(const [b,p,q] of rest){b.position.copy(p);b.quaternion.copy(q);}
    const {p,travel}=frame(ref,seconds);
    const hipMid=mid(p[23],p[24]),shoulderMid=mid(p[11],p[12]),up=shoulderMid.clone().sub(hipMid);
    const hips=basis(p[24].clone().sub(p[23]),up);
    const chest=basis(p[12].clone().sub(p[11]),up);
    // Legs keep each segment's measured direction with this fighter's lengths; the lower ankle stands on the floor.
    const dir=(from,to)=>p[to].clone().sub(p[from]).normalize();
    const reach=(hip,knee,ankle,side)=>dir(hip,knee).multiplyScalar(j['knee'+side].position.length()).addScaledVector(dir(knee,ankle),j['foot'+side].position.length());
    j.hips.position.set(travel,.14-Math.min(reach(23,25,27,'L').y,reach(24,26,28,'R').y),0);
    coach.root.updateMatrixWorld(true);
    coach.orient(j.hips,hips);
    coach.orient(j.spine,hips.clone().slerp(chest,.5));
    coach.orient(j.chest,chest);
    const face=basis(p[8].clone().sub(p[7]),up);
    const nose=p[0].clone().sub(mid(p[7],p[8])).normalize();
    face.setFromUnitVectors(V(0,0,1).applyQuaternion(face),nose.setY(T.MathUtils.clamp(nose.y,-.35,.1)).normalize()).multiply(basis(p[8].clone().sub(p[7]),up));
    coach.orient(j.neck,chest.clone().slerp(face,.4));
    coach.orient(j.head,chest.clone().slerp(face,.8));
    for(const [side,hip,knee,ankle,heel,toe] of [['L',23,25,27,29,31],['R',24,26,28,30,32]]){
      const thigh=dir(hip,knee),shin=dir(knee,ankle);
      const goal=coach.point(j['thigh'+side]).addScaledVector(thigh,j['knee'+side].position.length()).addScaledVector(shin,j['foot'+side].position.length());
      goal.y=Math.max(.12,goal.y);
      coach.solve(j['thigh'+side],j['knee'+side],j['foot'+side],goal,thigh.clone().sub(shin));
      const along=p[toe].clone().sub(p[heel]).setY(0).normalize();
      coach.orient(j['foot'+side],new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.atan2(along.x,along.z)));
      const boot=j['foot'+side].userData.bootAnkle;
      if(boot)boot.quaternion.setFromUnitVectors(V(0,1,0),coach.point(j['knee'+side]).sub(coach.point(j['foot'+side])).normalize()
        .applyQuaternion(coach.parentRotation(j['foot'+side]).multiply(j['foot'+side].quaternion).invert()));
    }
    for(const [side,shoulder,elbow,wrist] of [['L',11,13,15],['R',12,14,16]]){
      const start=coach.point(j['arm'+side]);
      // Keep each segment's measured direction and use this fighter's own lengths, so a straight arm stays straight.
      const upper=p[elbow].clone().sub(p[shoulder]).normalize(),fore=p[wrist].clone().sub(p[elbow]).normalize();
      const goal=start.clone().addScaledVector(upper,j['elbow'+side].position.length()).addScaledVector(fore,j['hand'+side].position.length());
      const pole=upper.clone().sub(fore);
      coach.solve(j['arm'+side],j['elbow'+side],j['hand'+side],goal,pole);
    }
    if(ref.exact)place(coach,ref,seconds);
    coach.syncSkin();
  }
  // Put every joint exactly where the video has it (the clip's own proportions) and turn the head as it does.
  function place(coach,ref,seconds){
    const j=coach.joints,x=T.MathUtils.clamp(seconds*ref.fps,0,ref.exact.length-1),i=Math.floor(x),t=x-i;
    const a=ref.exact[i],b=ref.exact[Math.min(ref.exact.length-1,i+1)],at=k=>V().fromArray(a[k]).lerp(V().fromArray(b[k]),t);
    const head=new T.Quaternion().fromArray(a.headTurn).slerp(new T.Quaternion().fromArray(b.headTurn),t);
    const move=(name,target)=>{
      const bone=j[name],parent=bone.parent===coach.root?V():coach.point(bone.parent);
      bone.position.copy(target.sub(parent).applyQuaternion(coach.parentRotation(bone).invert()));coach.root.updateMatrixWorld(true);
    };
    // Back curve: each back segment is turned toward the next traced point, then placed on it.
    const aim=(name,child,to)=>{
      const from=coach.point(j[child]).sub(coach.point(j[name])).normalize(),want=to.clone().sub(coach.point(j[name])).normalize();
      coach.orient(j[name],new T.Quaternion().setFromUnitVectors(from,want).multiply(coach.parentRotation(j[name]).multiply(j[name].quaternion)));
      move(child,to);
    };
    move('hips',at('hips'));move('spine',at('spine'));aim('spine','chest',at('chest'));
    // The head sits at its traced place; the neck runs from it toward the top of the back.
    const top=at('head').sub(V(0,.13,.04).applyQuaternion(head)),base=top.clone().add(at('neck').sub(top).setLength(.14));
    aim('chest','neck',base);
    coach.orient(j.neck,coach.parentRotation(j.neck).slerp(head,.5));move('head',top);coach.orient(j.head,head);
    for(const s of ['L','R']){
      // The shoulder blade goes with the shoulder, so the shoulder rounds and rises with the punch.
      const before=coach.point(j['arm'+s]),after=at('arm'+s);
      move('scapula'+s,coach.point(j['scapula'+s]).add(after.sub(before).multiplyScalar(.6)));
    }
    for(const s of ['L','R'])for(const name of ['arm','elbow','hand','thigh','knee','foot'])move(name+s,at(name+s));
    for(const s of ['L','R']){
      const sole=at('sole'+s).normalize();
      coach.orient(j['foot'+s],new T.Quaternion().setFromEuler(new T.Euler(T.MathUtils.clamp(-Math.asin(sole.y),-.2,.8),Math.atan2(sole.x,sole.z),0,'YXZ')));
      const boot=j['foot'+s].userData.bootAnkle;
      if(boot)boot.quaternion.setFromUnitVectors(V(0,1,0),coach.point(j['knee'+s]).sub(coach.point(j['foot'+s])).normalize()
        .applyQuaternion(coach.parentRotation(j['foot'+s]).multiply(j['foot'+s].quaternion).invert()));
    }
  }
  window.ReferenceMotion={apply};
})();
