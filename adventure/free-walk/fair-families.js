/* Fair visitors only: small animal families on validated, nonblocking strolls.
 * The layout, rides and venue staff own their real paths; this dressing never
 * alters the walk raster, route planner, story interactions or the aerial map. */
(() => {
  'use strict';
  const T=window.THREE, TAU=Math.PI*2;
  const PLAN=[
    {id:'arrival',  species:'hare',    center:[86, .03],       heading:[0,1],        colors:['#425e70','#bfe4d1','#e98c74'], balloon:['#ff756f','#ffd17a'], pace:.88},
    {id:'midway',   species:'bear',    center:[83.60,-11.10],  heading:[0,-1],    colors:['#9b633f','#e7d7a9','#6f9fd3'], balloon:['#5eced0'],           pace:.98},
    {id:'lagoon',   species:'raccoon', center:[89.02,-16.95],  heading:[.6,-.8],     colors:['#616d63','#a58eaf','#d67e9d'], balloon:['#bba0ed','#ffc667'], pace:.93}
  ];
  // Locally owned promenades, not doorways. Each oval stays on one lane.
  const OFF=[[0,0],[.48,0],[-.48,0],[.82,0],[-.82,0],[0,.72],[0,-.72],[.5,.55],[-.5,-.55]];
  const DIST=.40, BEADS=8, NEAR=31, SAMPLES=76;
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  function distToSegment(x,z,A,B){
    const dx=B[0]-A[0],dz=B[1]-A[1], k=clamp(((x-A[0])*dx+(z-A[1])*dz)/(dx*dx+dz*dz||1),0,1);
    return Math.hypot(x-A[0]-dx*k,z-A[1]-dz*k);
  }
  function plan(layout,grid,scale=3) {
    if(!layout?.fairAttractions?.length||!grid)return [];
    const terminal=layout.fairAttractions.flatMap(a=>{
      const p=a.path||[], B=p.at(-1), A=p.at(-2)||B;
      // Exclude only the final 3.6 metres into each doorway/queue, not the
      // long boulevard shared between attractions.
      if(!B)return [];
      const b=B.map(x=>x*scale),a0=A.map(x=>x*scale),n=Math.hypot(b[0]-a0[0],b[1]-a0[1]);
      const entry=n>3.6?b.map((v,i)=>v+(a0[i]-v)*3.6/n):a0;
      return [[entry,b]];
    });
    const stations=(layout.fairAttendants||[]).map(a=>[a.x*scale,a.z*scale]);
    const clear=(x,z)=>{
      if(!grid.allowed(x,z))return false;
      if(stations.some(p=>Math.hypot(x-p[0],z-p[1])<1.20))return false;
      if(terminal.some(([a,b])=>distToSegment(x,z,a,b)<1.25))return false;
      return true;
    };
    return PLAN.flatMap(spec=>{
      const [fx,fz]=spec.heading, nx=fz,nz=-fx;
      for(const long of [4.9,4.0,3.2,2.7])for(const [slide,advance] of OFF){
        const cx=spec.center[0]*scale+nx*slide+fx*advance,cz=spec.center[1]*scale+nz*slide+fz*advance;
        let len=0,last=null;
        const pts=Array.from({length:SAMPLES+1},(_,i)=>{
          const t=i/SAMPLES*TAU,along=long*Math.sin(t), across=.86*Math.cos(t);
          const point={x:cx+fx*along+nx*across,z:cz+fz*along+nz*across};
          if(last)len+=Math.hypot(last.x-point.x,last.z-point.z);
          last=point;return {...point,d:len};
        });
        if(!pts.every((p,i)=>{
          const q=pts[(i+1)%SAMPLES],dx=q.x-p.x,dz=q.z-p.z,m=Math.hypot(dx,dz)||1;
          return clear(p.x,p.z)&&[-1,1].every(s=>clear(p.x+dz/m*DIST*s,p.z-dx/m*DIST*s));
        }))continue;
        return [{...spec,center:[cx,cz],pts,len,clear}];
      }
      return [];
    });
  }
  function sample(route,d){
    d=((d%route.len)+route.len)%route.len;
    let l=0,h=route.pts.length-1;
    while(h-l>1){const m=(h+l)>>1;if(route.pts[m].d<d)l=m;else h=m;}
    const a=route.pts[l],b=route.pts[h],k=(d-a.d)/(b.d-a.d);
    return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,ry:Math.atan2(b.x-a.x,b.z-a.z)};
  }
  const roleScale=[.99,.69,.94];
  // town-crew.js people per family (parent, child, second parent)
  const FAMILY={arrival:['mom','kid','dad'],midway:['ewe','girl','grandpa'],lagoon:['lanky','kid','granny']};
  function lookFor(SL,r,i){
    const base=SL.civilianLooks?.find(x=>x.species===r.species);
    return base&&{...base,id:`Fair ${r.id} ${i===1?'child':'parent '+(i===0?'A':'B')}`,
      fit:i===1?.93:base.fit, coat:i===1?'bomber':i===2?'knit':base.coat,
      top:r.colors[i===1?2:i===2?1:0],inset:i===1?r.colors[1]:base.inset,
      carry:i===1?null:i===2?'satchel':base.carry,shoes:i===1?'#e7c9a7':base.shoes,scarf:false};
  }
  function mount(parent,layout,grid,{tier='high',scale=3}={}){
    const SL=window.StreetLife, routes=plan(layout,grid,scale).filter(r=>SL?.civilianLooks?.some(o=>o.species===r.species));
    if(!T||!SL?.civilianWalker||!routes.length)return null;
    const group=new T.Group();group.name='Fair families and balloons';parent.add(group);
    let walkerMaterial=null;
    const TC=tier!=='low'&&window.TownCrew?.complete?window.TownCrew:null;
    const low=tier==='low', people=routes.map((r,j)=>({
      route:r, colors:low?[r.balloon[0]]:r.balloon, d:r.len*(.11+.19*j), speed:r.pace, visible:false,
      actors:(j===0&&!low?[0,1,2]:[0,1]).map(i=>{
        // The realistic town people (town-crew.js picture cards) once all their pictures ship: parent, child, second parent.
        if(TC){
          const who=FAMILY[r.id][i],v=TC.vary(who,j*3+i),m=TC.person(who,{height:v.height*2.03/1.76,wide:v.wide,lazy:true,body:!!window.TownFolk?.ready,holds:i===1});m.children[1].visible=false; // the soft contacts below are the shadow
          m.userData.fairFamily={route:r.id,role:i===1?'child':'parent',species:TC.info(who).animal,who};group.add(m);
          return {m,i,look:{fit:1},card:true,x:0,z:0,yaw:null};
        }
        const look=lookFor(SL,r,i),m=SL.civilianWalker(look);
        if (walkerMaterial) { m.material.dispose(); m.material=walkerMaterial; }
        else walkerMaterial=m.material;
        m.geometry.computeBoundingBox();
        const oldHeight=m.geometry.boundingBox.max.y-m.geometry.boundingBox.min.y;
        // Adults share operator scale; children retain their own stature.
        m.scale.setScalar(i===1?roleScale[i]:(i===0?2.03:1.98)/oldHeight);m.castShadow=false; // no extra dynamic shadow pass
        m.userData.fairFamily={route:r.id,role:i===1?'child':'parent',species:r.species};
        if(i===1)m.userData.bones.head.scale.setScalar(1.12);
        group.add(m);return {m,i,look,x:0,z:0,yaw:null};
      })
    }));
    const count=people.reduce((n,f)=>n+f.colors.length,0);
    const shell=new T.SphereGeometry(1,12,9),P=shell.attributes.position;
    for(let i=0;i<P.count;i++){
      const y=P.getY(i),r=1+Math.min(0,y)*.26;
      P.setXYZ(i,P.getX(i)*.174*r,.229*y,P.getZ(i)*.174*r);
    }
    shell.computeVertexNormals();shell.computeBoundingSphere();
    // Fuse the shell and tied knot, with a bounded number of actual latex
    // colors. Avoid the empty colored instance batch that rendered black in
    // the walking scene on this project's r128 renderer.
    shell.translate(0,.229,0);
    const knotGeo=new T.ConeGeometry(.031,.055,6).translate(0,-.022,0);
    const shellStream=shell.toNonIndexed(),knotStream=knotGeo.toNonIndexed(),balloonGeo=new T.BufferGeometry();
    for(const key of ['position','normal']){
      const a=shellStream.attributes[key].array,b=knotStream.attributes[key].array,tmp=new Float32Array(a.length+b.length);
      tmp.set(a);tmp.set(b,a.length);balloonGeo.setAttribute(key,new T.BufferAttribute(tmp,3));
    }
    balloonGeo.computeBoundingSphere();
    shell.dispose();knotGeo.dispose();shellStream.dispose();knotStream.dispose();
    const latex=[];
    for(const f of people)f.props=f.colors.map(hex=>{
      const mat=new T.MeshStandardMaterial({roughness:.44,metalness:0,color:new T.Color(hex).convertSRGBToLinear()});
      latex.push(mat);
      const mesh=new T.Mesh(balloonGeo,mat);
      mesh.name='Tethered Fair balloon';mesh.visible=false;group.add(mesh);return mesh;
    });
    // Soft floor contacts give a planted read on the low tier too, without
    // introducing 7 additional animated draws into the street shadow pass.
    const texels=new Uint8Array(16*16*4);
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const k=(y*16+x)*4,d=Math.hypot((x-7.5)/7.5,(y-7.5)/7.5);
      texels[k]=texels[k+1]=texels[k+2]=255;texels[k+3]=Math.round(255*Math.max(0,1-d)**1.35);
    }
    const contactTex=new T.DataTexture(texels,16,16,T.RGBAFormat);
    contactTex.minFilter=contactTex.magFilter=T.LinearFilter;contactTex.needsUpdate=true;
    const contactGeo=new T.PlaneGeometry(.88,.73).rotateX(-Math.PI/2);
    const contactMat=new T.MeshBasicMaterial({color:0x33291e,map:contactTex,transparent:true,opacity:.37,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
    const contacts=new T.InstancedMesh(contactGeo,contactMat,people.reduce((n,f)=>n+f.actors.length,0));
    contacts.name='Fair visitor soft foot contacts';contacts.count=0;contacts.frustumCulled=false;contacts.renderOrder=2;group.add(contacts);
    const contactMatrix=new T.Matrix4(),contactSize=new T.Vector3(),contactAt=new T.Vector3(),contactTurn=new T.Quaternion();
    const stringBuf=new Float32Array(count*BEADS*2*3),g=new T.BufferGeometry();
    const A=new T.BufferAttribute(stringBuf,3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',A);
    const lineMat=new T.LineBasicMaterial({color:0x6a605b});
    const strings=new T.LineSegments(g,lineMat);strings.name='Strings from balloon to child’s hand';strings.frustumCulled=false;
    g.setDrawRange(0,0);group.add(strings);
    const paw=new T.Vector3(),tail=new T.Vector3(),at=new T.Vector3(),drift=new T.Vector3();
    let phase=0,shown=0,maxAnchorError=0;
    // they give the player and each other room like everybody in town (street-dressing.js: crowd)
    let scene=parent;while(scene.parent)scene=scene.parent;
    const ways=window.StreetDressing?.crowd?.(scene,grid)||null;
    if(ways)for(const f of people){
      const R=f.route;
      ways.join(f.way={v:R.pace,s:f.d,dir:1,at:d=>{const q=sample(R,d);return [q.x,q.z,Math.sin(q.ry),Math.cos(q.ry)];},
        p:f.actors.map(a=>({side:a.i===1?.33:a.i===2?-.23:-.34,along:a.i===1?.4:a.i===2?-1.03:0}))});
    }
    function update(dt,player){
      if(!player||!Number.isFinite(dt))return;
      dt=Math.max(0,Math.min(.10,dt));phase+=dt; shown=0;let contactCount=0;
      for(const f of people){
        const R=f.route,q=sample(R,f.d);
        const distance=Math.hypot(q.x-player.x,q.z-player.z),next=distance<NEAR;
        f.visible=next;
        for(const a of f.actors){a.m.visible=next;a.m.userData.townVisible?.(next);}
        for(const prop of f.props)prop.visible=next;
        // Group continues coherently while off camera; no bones or props run off-screen.
        f.speed+=(R.pace*(next&&distance<1.75?.38:1)-f.speed)*Math.min(1,dt*5);
        f.d=(f.d+f.speed*dt)%R.len;
        if(ways&&next){ways.walk(f.way,dt,player);f.d=f.way.s;f.speed=R.pace*f.way.pace;}
        else if(f.way&&!next){f.way.s=f.d;f.way.lag=0;for(const w of f.way.p)w.x=undefined;}
        if(!next)continue;
        for(const [n,a] of f.actors.entries()){
          const w=f.way?.p[n];
          const i=a.i, p=sample(R,f.d+(i===1?.4:i===2?-1.03:0)), lead=i===1?-.33:i===2?.23:.34;
          const sx=p.x+Math.cos(p.ry)*lead,sz=p.z-Math.sin(p.ry)*lead;
          const safe=R.clear(sx,sz);a.x=w?w.x:safe?sx:p.x;a.z=w?w.z:safe?sz:p.z;
          const diff=a.yaw===null?0:Math.atan2(Math.sin(p.ry-a.yaw),Math.cos(p.ry-a.yaw));
          a.yaw=w?w.ry:a.yaw===null?p.ry:a.yaw+diff*Math.min(1,dt*13);
          const y=grid.height(a.x,a.z);
          a.m.position.set(a.x,y,a.z);a.m.rotation.y=a.yaw;
          const shape=a.m.scale.y;
          contactSize.set(shape,1,shape);contactAt.set(a.x,y+.014,a.z);
          contactMatrix.compose(contactAt,contactTurn,contactSize);contacts.setMatrixAt(contactCount++,contactMatrix);
          // Continuous stride phase independent of oval wrap.
          a.walk=(a.walk||i*.24)+(w?w.step:f.speed*dt)/(SL.WALK_STRIDE*shape);
          if(a.card)TC.walkPose(a.m,a.walk,w?w.walking:f.speed>.05);else SL.walkPose(a.m,a.walk,Math.min(1,(w?w.sp:f.speed)/.8));
          if(i!==1)continue;
          if(a.card){ // the card child's right paw: beside the hip at the child's own height (the picture's hand, from every side)
            const h=a.m.userData.townCrew.height;if(TC.hand?.(a.m,paw))paw.add(a.m.position);else paw.set(a.x+Math.cos(a.yaw)*-.13*h,y+.43*h,a.z-Math.sin(a.yaw)*-.13*h);
          }else{
          const {armR,foreR}=a.m.userData.bones;
          armR.rotation.x=-.33+.09*Math.sin(phase*2.1);
          foreR.rotation.x=-.84+.04*Math.sin(phase*2.9);
          a.m.updateWorldMatrix(true,true);
          const x=.231+(a.look.fit-1)*.05;
          foreR.localToWorld(paw.set(x-.23,.967-1.24,.025));
          }
          const {colors}=f, out=a.card?.42:0; // away from the head, on the side of the hand that holds the string
          for(let j=0;j<colors.length;j++){
            const bob=phase*1.93+j*1.72+(R.center[0]%4),side=colors.length===1?0:(j===0?-1:1);
            drift.set(Math.cos(a.yaw)*(side*.20+out)+Math.sin(bob)*.06,1.12+j*.22+Math.cos(bob*.78)*.066,-Math.sin(a.yaw)*(side*.20+out)+Math.cos(bob)*.06);
            tail.copy(paw).add(drift);
            f.props[j].position.copy(tail);
            for(let k=0;k<BEADS;k++)for(let v=0;v<2;v++){
              const t=(k+v)/BEADS, f1=Math.sin(Math.PI*t)*.056;
              at.copy(paw).lerp(tail,t); at.y-=.048*t+f1*.23;at.x+=f1*Math.sin(bob*.58);at.z+=f1*Math.cos(bob*.58);
              at.toArray(stringBuf,(shown*BEADS*2+k*2+v)*3);
            }
            const start=shown*BEADS*6;
            maxAnchorError=Math.max(maxAnchorError,Math.hypot(stringBuf[start]-paw.x,stringBuf[start+1]-paw.y,stringBuf[start+2]-paw.z));
            shown++;
          }
        }
      }
      contacts.count=contactCount;contacts.visible=contactCount>0;if(contactCount)contacts.instanceMatrix.needsUpdate=true;
      strings.visible=shown>0;
      if(shown)A.needsUpdate=true;g.setDrawRange(0,shown*BEADS*2);
    }
    function stats(){
      return {groups:people.length,visible:people.filter(f=>f.visible).length,balloons:shown,maxAnchorError,
        maxActorTriangles:people.flatMap(f=>f.actors).reduce((n,a)=>{const g=a.card?a.m.userData.townCrew.card.geometry:a.m.geometry;return n+(g.index?.count||g.attributes.position.count)/3;},0),
        routes:people.map(f=>({id:f.route.id,length:f.route.len,center:f.route.center,actors:f.actors.map(a=>({role:a.m.userData.fairFamily.role,species:a.m.userData.fairFamily.species,size:a.card?a.m.userData.townCrew.height/2.03:a.m.scale.y,x:a.x,z:a.z}))}))};
    }
    function dispose(){
      if(ways)for(const f of people)ways.leave(f.way);
      group.parent?.remove(group);
      people.forEach(f=>f.actors.forEach(({m,card})=>{if(card)m.userData.dispose();else{m.geometry.dispose();m.skeleton?.dispose?.();}}));
      walkerMaterial?.dispose();balloonGeo.dispose();for(const mat of latex)mat.dispose();g.dispose();lineMat.dispose();contacts.dispose?.();contactGeo.dispose();contactMat.dispose();contactTex.dispose();
    }
    update(0,{x:Infinity,z:Infinity});
    return {group,update,stats,dispose};
  }
  window.FreeWalkFairFamilies={mount,plan,sample};
})();
