/* Free Walk city bus. Occupants use the existing StreetLife rig and the authored bus seat coordinates. */
(() => {
  'use strict';
  const V = (...xyz) => new THREE.Vector3(...xyz);
  function occupant(id, position, scale, hands, feet) {
    const look = StreetLife.walkers.find(walker => walker.id === id);
    const mesh = StreetLife.walker({ ...look, bag: null });
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.position.fromArray(position);
    mesh.rotation.y = Math.PI / 2;
    mesh.scale.setScalar(scale);
    const bones = mesh.userData.bones, contacts = [];
    bones.spine.rotation.x = .16;
    const fit = (upper, lower, offset, goal, pole) => {
      mesh.updateMatrixWorld(true);
      const from = upper.getWorldPosition(V()), axis = goal.clone().sub(from);
      const distance = axis.length(), arm = lower.position.length() * scale, forearm = offset.length() * scale;
      if (distance >= arm + forearm || distance <= Math.abs(arm - forearm)) throw new RangeError(`${upper.name} at ${goal.toArray()} is ${distance} m from ${from.toArray()}`);
      axis.normalize();
      const align = (bone, rest, target) => {
        const dir = target.clone().sub(bone.getWorldPosition(V())).normalize();
        dir.applyQuaternion(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
        bone.quaternion.setFromUnitVectors(rest.clone().normalize(), dir);
        mesh.updateMatrixWorld(true);
      };
      const along = (distance ** 2 + arm ** 2 - forearm ** 2) / (2 * distance);
      const side = pole.clone().sub(from);
      side.addScaledVector(axis, -side.dot(axis)).normalize();
      const joint = from.clone().addScaledVector(axis, along).addScaledVector(side, Math.sqrt(Math.max(0, arm ** 2 - along ** 2)));
      align(upper, lower.position, joint);
      align(lower, offset, goal);
      contacts.push({ joint: upper.name, goal: goal.toArray(), error: lower.localToWorld(offset.clone()).distanceTo(goal) });
    };
    for (const [side, sign] of [['L', -1], ['R', 1]]) {
      const hand = V(hands[0], hands[1], hands[2] - sign * hands[3]);
      const foot = V(feet[0], feet[1], feet[2] - sign * feet[3]);
      fit(bones['arm' + side], bones['fore' + side], V(sign * .01, -.28, .01), hand, V(position[0] - .12, hand.y - .25, position[2] - sign * .28));
      fit(bones['thigh' + side], bones['shin' + side], V(0, -.455, .05), foot, V(position[0] + .30, position[1] + .58, foot.z));
    }
    const dark = new THREE.MeshStandardMaterial({ color: 0x201816, roughness: .8 });
    for (const x of [-.047, .047]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.013, 8, 6), dark);
      eye.position.set(x, .155, .111);
      bones.head.add(eye);
    }
    return { mesh, contacts };
  }
  const crew = () => ({
    driver: occupant('dog in a suit', [4.08, .405, .70], .82, [4.50, 1.42, .67, .18], [4.49, .762, .69, .113]),
    passenger: occupant('rabbit in a coat', [-1.53, .405, .68], .76, [-1.32, 1.22, .68, .105], [-1.16, .755, .68, .106])
  });
  function skin(source, distance){
    const body=source.scene.clone(true),far=distance.scene.clone(true);
    const {driver,passenger}=crew(),root=new THREE.Group();
    root.name='Gloryland occupied city bus';root.add(body,far,driver.mesh,passenger.mesh);
    const wheels=[body,far].flatMap(m=>['Front','Rear'].flatMap(axle=>['curb','road'].map(side=>({
      ax:axle,steer:m.getObjectByName(axle+'_'+side+'_steer'),wheel:m.getObjectByName(axle+'_'+side+'_wheel')
    }))));
    if(wheels.some(w=>!w.steer||!w.wheel))throw Error('City bus wheel pivots missing');
    let last=null,roll=0,steer=0,state=null;root.visible=false;
    return {root,kind:'bus',attach(scene){scene.add(root);},begin(){root.visible=false;state=null;},
      place(car,q,y,dt){
        if(last?.car!==car){last=null;roll=steer=0;}
        const ds=last?Math.hypot(q.x-last.x,q.z-last.z):0;
        const dh=last?Math.atan2(Math.sin(q.ry-last.ry),Math.cos(q.ry-last.ry)):0;
        roll-=ds/.515;
        const target=ds>1e-4?Math.min(.58,Math.max(-.58,Math.atan(6.43*dh/ds))):0;
        if(dt>0)steer+=(target-steer)*Math.min(1,dt*13);
        for(const w of wheels){w.steer.rotation.y=w.ax==='Front'?steer:0;w.wheel.rotation.z=roll;}
        car.busNear=car.distance<=(car.busNear?48:38);
        body.visible=driver.mesh.visible=passenger.mesh.visible=car.busNear;far.visible=!car.busNear;
        root.visible=true;root.position.set(q.x,y,q.z);root.rotation.y=q.ry-Math.PI/2;
        state={near:body.visible,far:far.visible,occupied:driver.mesh.visible&&passenger.mesh.visible,roll,steer};
        last={car,x:q.x,z:q.z,ry:q.ry};
      },
      read:()=>state,
      remove(scene){scene.remove(root);const disposed=new Set();
        for(const actor of [driver.mesh,passenger.mesh])actor.traverse(o=>{
          for(const d of [o.geometry,o.material,o.skeleton])if(d?.dispose&&!disposed.has(d)){disposed.add(d);d.dispose();}
        });
      }
    };
  }
  window.FreeWalkBus={skin};
})();
