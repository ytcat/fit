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
  // Bend the fighter into the traced pose. Only rotations: no bone is moved, so proportions never change.
  // (The hips are the one exception: they carry the whole body over the floor.)
  function place(coach,ref,seconds){
    const j=coach.joints,x=T.MathUtils.clamp(seconds*ref.fps,0,ref.exact.length-1),i=Math.floor(x),t=x-i;
    const a=ref.exact[i],b=ref.exact[Math.min(ref.exact.length-1,i+1)],at=k=>V().fromArray(a[k]).lerp(V().fromArray(b[k]),t);
    const dir=(from,to)=>at(to).sub(at(from)).normalize(),len=n=>j[n].position.length();
    const head=new T.Quaternion().fromArray(a.headTurn).slerp(new T.Quaternion().fromArray(b.headTurn),t);
    // Turn a bone so the bone after it points the way the video shows, at most `limit` radians.
    const bend=(name,child,want,limit)=>{
      const from=coach.point(j[child]).sub(coach.point(j[name])).normalize(),full=new T.Quaternion().setFromUnitVectors(from,want.clone().normalize());
      const angle=from.angleTo(want),turn=new T.Quaternion().slerp(full,Math.min(1,limit/Math.max(angle,1e-6)));
      coach.orient(j[name],turn.multiply(coach.parentRotation(j[name]).multiply(j[name].quaternion)));coach.root.updateMatrixWorld(true);
    };
    // Legs first: the lower ankle stands on the floor and the hips follow.
    const reach=s=>dir('thigh'+s,'knee'+s).multiplyScalar(len('knee'+s)).addScaledVector(dir('knee'+s,'foot'+s),len('foot'+s));
    j.hips.position.set(at('hips').x,.14-Math.min(reach('L').y,reach('R').y),0);coach.root.updateMatrixWorld(true);
    // Back curve, then the head: the lean from the hips to the head is shared by the chest and the neck.
    bend('spine','chest',dir('spine','chest'),.6);
    bend('chest','neck',dir('chest','neck').add(dir('chest','head')),.6);
    bend('neck','head',dir('neck','head'),.7);
    // Chin tuck: upper back, neck and head curl forward, more as a punch reaches out, as in the video.
    const out=Math.max(...['L','R'].map(s=>at('hand'+s).distanceTo(at('arm'+s))/at('elbow'+s).distanceTo(at('arm'+s))/2));
    const curl=.3+.4*T.MathUtils.clamp((out-.65)/.3,0,1);
    const ahead=V(0,0,1).applyQuaternion(head).setY(0).normalize(),axis=V(0,1,0).cross(ahead).normalize();
    const nod=a=>new T.Quaternion().setFromAxisAngle(axis,a);
    const turn=(name,a)=>{coach.orient(j[name],nod(a).multiply(coach.parentRotation(j[name]).multiply(j[name].quaternion)));coach.root.updateMatrixWorld(true);};
    turn('chest',curl*.35);turn('neck',curl*.35);
    coach.orient(j.head,nod(curl).multiply(head));coach.root.updateMatrixWorld(true);
    for(const s of ['L','R']){
      for(const [top,mid,end] of [['arm','elbow','hand'],['thigh','knee','foot']]){
        const first=dir(top+s,mid+s),second=dir(mid+s,end+s),root=coach.point(j[top+s]);
        const goal=root.addScaledVector(first,len(mid+s)).addScaledVector(second,len(end+s));
        if(top==='thigh')goal.y=Math.max(.12,goal.y);
        coach.solve(j[top+s],j[mid+s],j[end+s],goal,first.clone().sub(second));
      }
      const sole=at('sole'+s).normalize();
      coach.orient(j['foot'+s],new T.Quaternion().setFromEuler(new T.Euler(T.MathUtils.clamp(-Math.asin(sole.y),-.2,.8),Math.atan2(sole.x,sole.z),0,'YXZ')));
      const boot=j['foot'+s].userData.bootAnkle;
      if(boot)boot.quaternion.setFromUnitVectors(V(0,1,0),coach.point(j['knee'+s]).sub(coach.point(j['foot'+s])).normalize()
        .applyQuaternion(coach.parentRotation(j['foot'+s]).multiply(j['foot'+s].quaternion).invert()));
    }
  }
  window.ReferenceMotion={apply};
})();
