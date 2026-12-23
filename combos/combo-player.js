/* Plays a whole combination on the shared fight skeleton. One code path: no fighter or species is special.
   Every fighter has the same 19 joints and bone lengths, so only the look differs.
   Review only: the game does not load this file. */
(() => {
  const T=window.THREE,V=(...p)=>new T.Vector3(...p);
  const TURN=.59; // the take was authored at this angle to the opponent (+z)
  const flexed=new WeakMap();

  // Heel raise: bend the front of the boot so the toe stays on the floor (from pull request 164).
  function bend(foot,pitch){
    let parts=flexed.get(foot);
    if(!parts){
      parts=[];
      for(const child of foot.children){
        if(child===foot.userData.bootAnkle)continue;
        child.traverse(o=>{
          if(!o.isMesh)return;
          const p=o.geometry.attributes.position,n=o.geometry.attributes.normal;
          parts.push({p,n,rest:p.array.slice(),norm:n.array.slice()});
        });
      }
      flexed.set(foot,parts);
    }
    for(const {p,n,rest,norm} of parts){
      p.array.set(rest);n.array.set(norm);
      if(pitch>=.012)for(let i=0;i<p.count;i++){
        const j=3*i,z=rest[j+2],y=rest[j+1]+.086;
        if(z<=.075)continue;
        const a=pitch*T.MathUtils.smoothstep(z,.075,.15),c=Math.cos(a),s=Math.sin(a);
        p.setXYZ(i,rest[j],-.086+y*c+(z-.114)*s,.114+(z-.114)*c-y*s);
        n.setXYZ(i,norm[j],norm[j+1]*c+norm[j+2]*s,norm[j+2]*c-norm[j+1]*s);
      }
      p.needsUpdate=true;n.needsUpdate=true;
    }
  }

  const duration=(take,id)=>(take.combos[id].frames.length-1)/take.fps;

  function apply(coach,take,id,seconds){
    const {frames}=take.combos[id];
    const x=T.MathUtils.clamp(seconds*take.fps,0,frames.length-1),i=Math.floor(x),t=x-i;
    const a=frames[i],b=frames[i+1]||a,j=coach.joints;
    const turn=new T.Quaternion().setFromAxisAngle(V(0,1,0),TURN);
    // Start every combination on the fighter's own mark.
    const origin=V(frames[0][0],0,frames[0][2]).applyQuaternion(turn);
    take.names.forEach((key,n)=>{
      const k=n*7,bone=j[key];
      bone.position.fromArray(a,k).lerp(V().fromArray(b,k),t);
      bone.quaternion.fromArray(a,k+3).slerp(new T.Quaternion().fromArray(b,k+3),t);
      if(key==='hips'){bone.position.applyQuaternion(turn).sub(origin);bone.quaternion.premultiply(turn);}
    });
    coach.root.updateMatrixWorld(true);
    ['footL','footR'].forEach((key,n)=>{
      const foot=j[key],ankle=foot.userData.bootAnkle;
      if(ankle)ankle.quaternion.setFromUnitVectors(V(0,1,0),
        foot.position.clone().negate().normalize().applyQuaternion(foot.quaternion.clone().invert()));
      const k=take.names.length*7+n;
      bend(foot,T.MathUtils.lerp(a[k],b[k],t));
    });
    coach.syncSkin();
  }
  window.BoxingCombos={apply,duration};
})();
