/* Walking-only public litter bins. Furniture belongs in the curb strip,
 * never in the crossing, central sidewalk or story approach. Metres, y up. */
(() => {
  const SIDEWALK_OFFSET=.74, WALK_RADIUS=.33, WALKER_CLEARANCE=1.82, LIMIT=42;
  const districtStyles={oldtown:'heritage',market:'heritage',suburb:'heritage',downtown:'civic'};
  const districtCaps={oldtown:12,market:8,suburb:10,downtown:12,promenade:7,docks:4};
  const near=(ax,az,x,z,r)=>{const u=ax-x,v=az-z;return u*u+v*v<r*r;};
  function plan(...a){const steps=planSteps(...a);for(;;){const r=steps.next();if(r.done)return r.value;}}
  function* planSteps(layout,grid,places,targets,S=3,loops=[]){ // the same with pauses (slices.js)
    const out=[],counts={},land=layout.landY*S,block=layout.blockY*S,mf=layout.marketFrame;
    const blocked=Object.values(targets).filter(q=>q&&Number.isFinite(q.x)).map(q=>[q.x,q.z]);
    for(const p of places)if(p.spawn)blocked.push([p.spawn.x,p.spawn.z]);
    const loopEdges=loops.flatMap(o=>o.pts.map(([ax,az],i)=>{
      const [bx,bz]=o.pts[(i+1)%o.pts.length],dx=bx-ax,dz=bz-az;
      return {ax,az,dx,dz,n:dx*dx+dz*dz};
    }));
    function clearOfWalker(x,z){
      return loopEdges.every(({ax,az,dx,dz,n})=>{
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/n));
        // Full ±.85m sidestep plus the .33m disc and the half-cell/corner allowance.
        const u=x-ax-t*dx,v=z-az-t*dz;return u*u+v*v>=WALKER_CLEARANCE*WALKER_CLEARANCE;
      });
    }
    const props=['lamps','trees','pines','palms','umbrellas','statues'].flatMap(k=>(layout.inst[k]?.list||[]).map(o=>[o.x*S,o.z*S]));
    const inMarket=(x,z)=>{
      if(!mf)return false;
      const a=x/S-mf.o[0],b=z/S-mf.o[1],u=a*mf.U[0]+b*mf.U[1],w=a*mf.Wv[0]+b*mf.Wv[1];
      return u>=-2&&u<=51&&Math.abs(w)<4.1;
    };
    const closeToBlockDoor=(x,z)=>Object.values(layout.landmarks||{}).some(o=>o&&Number.isFinite(o.x)&&Number.isFinite(o.z)&&Math.hypot(x-o.x*S,z-o.z*S)<9);
    const lineClear=(x,z,u,v,n,m,y,base)=>{
      for(const d of [1.15,1.67,2.19]){
        const at=l=>[x+n*d+u*l,z+m*d+v*l];
        for(const l of [-2.1,-1.1,0,1.1,2.1]){
          const [a,b]=at(l);
          if(!grid.allowed(a,b)||Math.abs(grid.height(a,b)-y)>.16||grid.height(a,b)<base-.04)return false;
        }
        const [a,b]=at(-2.1), [c,dest]=at(2.1), p={x:a,z:b,ry:0,dist:0,walking:false};
        for(let i=0;i<63;i++)grid.move(p,u*2,v*2,1/30);
        if(Math.hypot(c-p.x,dest-p.z)>=.14)return false;
      }
      return true;
    };
    function tryPoint(x,z,u,v,n,m,district,base,ignoreMarket=false){
      if((counts[district]||0)>=districtCaps[district]||out.length>=LIMIT)return;
      if(!ignoreMarket&&inMarket(x,z)||closeToBlockDoor(x,z)||!grid.allowed(x,z)||blocked.some(q=>near(q[0],q[1],x,z,7.6))||props.some(q=>near(q[0],q[1],x,z,1.9))||
        out.some(q=>near(q.x,q.z,x,z,district==='promenade'?19:17)))return;
      if(!clearOfWalker(x,z))return;
      const y=grid.top(x,z);
      if(!grid.allowed(x,z)||!Number.isFinite(y)||Math.abs(y-base)>.075)return;
      // Four physically supported footing samples, then three parallel
      // walking lines tested past both ends of the proposed footprint.
      for(const [a,b] of [[.26,0],[-.26,0],[0,.23],[0,-.23]]){
       const xx=x+n*a+u*b,zz=z+m*a+v*b;
       if(!grid.allowed(xx,zz)||Math.abs(grid.top(xx,zz)-y)>.045)return;
      }
      if(!lineClear(x,z,u,v,n,m,y,base))return;
      out.push({x,y,z,yaw:Math.atan2(n,m),u,v,n,m,district,style:districtStyles[district]||'coast',radius:WALK_RADIUS});
      counts[district]=(counts[district]||0)+1;
    }
    // Quay bollard line and promenade lamp line: authored eye-level sites
    // beside the public paths, not open sand/stall space or the hangar door.
    for(const x of [40,52,64,76,88,100,112])tryPoint(x*S,31.43*S,1,0,0,1,'promenade',block,true);
    for(const x of [-14,-3,8,19])tryPoint(x*S,51.95*S,1,0,0,-1,'docks',land,true);
    if(mf)for(const u of [4.2,10.5,17.5,22.8,29,36,43.7,48.9])for(const side of [1,-1]){
      const [ux,uz]=mf.U,[wx,wz]=mf.Wv,w=side*3.24,x=(mf.o[0]+ux*u+wx*w)*S,z=(mf.o[1]+uz*u+wz*w)*S;
      tryPoint(x,z,ux,uz,-side*wx,-side*wz,'market',block,true);
    }
    // Street ends are the marked crossings. Choose the middle span only,
    // sample both actual curb heights and retain the raised public sidewalk.
    for(const s of layout.streets||[]){
      if(!districtStyles[s.district])continue;
      const [ax,az]=s.a.map(x=>x*S),[bx,bz]=s.b.map(x=>x*S),len=Math.hypot(bx-ax,bz-az);
      if(len<15)continue;
      yield;
      const u=(bx-ax)/len,v=(bz-az)/len;
      for(const k of [.47,.67,.32,.56])for(const side of [1,-1])for(const off of [SIDEWALK_OFFSET,.91,1.16,1.42,1.75,2.05,2.28]){
        if(Math.min(k,1-k)*len<5.8)continue;
        const n=-v*side,m=u*side,hit=s.w*S*.5+off;
        tryPoint(ax+u*len*k+n*hit,az+v*len*k+m*hit,u,v,n,m,s.district,block);
      }
    }
    return out;
  }
  function mount(scene,entries){
    if(!entries.length)return null;
    const T=THREE,K=GlorylandMap.kit,{P,M,C}=K;
    const group=new T.Group();group.name='walk public litter bins';group.userData.bins=entries;
    const palettes={heritage:['#283e35','#66715a','#be9c63'],civic:['#344951','#768989','#dcba77'],coast:['#305953','#528981','#d6ae62']};
    const output=[];
    for(const [style,colors] of Object.entries(palettes)){
      const list=entries.filter(o=>o.style===style);if(!list.length)continue;
      const [body,trim,detail]=colors,b=new K.Batch(),c=(p,x,y,z,a,h,d,col,ry=0)=>b.add(p,M(x,y,z,a,h,d,ry),C(col));
      // Seated foot, tucked-in body, rim and readable opening on the public side.
      if(style==='heritage'){
        c(P.cyl12,0,.001,0,.205,.075,.205,trim);
        c(P.cyl12,0,.085,0,.201,.68,.201,body);
        for(let i=0;i<10;i++){const a=i*Math.PI*.2;c(P.box,.199*Math.sin(a),.16,.199*Math.cos(a),.018,.55,.019,trim,a);}
        c(P.cyl12,0,.71,0,.228,.075,.228,trim);
        c(P.cyl12,0,.775,0,.20,.038,.20,body);
        c(P.cyl12,0,.817,0,.118,.012,.118,'#141b19');
        c(P.box,0,.54,.203,.126,.088,.009,detail);
      }else{
        const round=style==='coast',w=round?.43:.48;
        c(P.box,0,.001,0,w-.045,.078,.36,trim);
        c(P.box,0,.089,0,w,.68,.40,body);
        for(const x of [-1,1])c(P.box,x*(w*.5-.01),.16,.05,.024,.58,.19,trim);
        c(P.box,0,.74,-.095,w,.12,.20,trim);
        c(P.box,0,.863,-.003,w+.018,.045,.41,trim);
        c(P.box,0,.79,.186,w-.10,.072,.019,'#161b1c');
        c(P.box,0,.56,.204,.10,.084,.012,detail);
      }
      const geo=b.geometry(),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.82}),mesh=new T.InstancedMesh(geo,mat,list.length);
      mesh.name='Litter bins · '+style;mesh.userData.fwSolid=false;mesh.receiveShadow=true;mesh.castShadow=false;mesh.frustumCulled=false;
      list.forEach((row,i)=>{const m=new T.Matrix4().makeRotationY(row.yaw);m.setPosition(row.x,row.y,row.z);mesh.setMatrixAt(i,m);});
      mesh.instanceMatrix.needsUpdate=true;group.add(mesh);output.push(mesh);
    }
    scene.add(group);
    return {group,park(){for(const m of output)m.dispose();},dispose(){scene.remove(group);for(const m of output){m.dispose();m.geometry.dispose();m.material.dispose();}}};
  }
  window.FreeWalkStreetBins={plan,planSteps,mount};
})();
