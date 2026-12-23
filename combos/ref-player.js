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
    // Scale each limb by its own length so reach and stance carry over.
    const length=(a,b,c)=>p[a].distanceTo(p[b])+p[b].distanceTo(p[c]);
    const rigLeg=j.kneeL.position.length()+j.footL.position.length();
    const leg=rigLeg/Math.max(.3,(length(23,25,27)+length(24,26,28))/2);
    const hipMid=mid(p[23],p[24]),shoulderMid=mid(p[11],p[12]),up=shoulderMid.clone().sub(hipMid);
    const hips=basis(p[24].clone().sub(p[23]),up.clone().lerp(V(0,up.length(),0),.5));
    const chest=basis(p[12].clone().sub(p[11]),up);
    // Stand the lower ankle on the floor; the pelvis follows from the legs.
    const low=Math.min(p[27].y,p[28].y)-hipMid.y;
    j.hips.position.set(travel,.14-low*leg,0);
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
      const start=coach.point(j['thigh'+side]);
      const goal=start.clone().add(p[ankle].clone().sub(p[hip]).multiplyScalar(leg));
      goal.y=Math.max(.12+Math.max(0,p[ankle].y-Math.min(p[27].y,p[28].y))*leg,.12);
      const pole=p[knee].clone().sub(mid(p[hip],p[ankle]));
      coach.solve(j['thigh'+side],j['knee'+side],j['foot'+side],goal,pole);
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
    coach.syncSkin();
  }
  window.ReferenceMotion={apply};
})();
