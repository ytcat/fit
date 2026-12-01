/* One public beach angler. Authored 3D meshes, one visual loop and no rewards. */
(() => {
  'use strict';
  const SITES=[[70.7,42.58,.47],[73.15,42.6,.40],[66.7,42.45,.30]];
  const PERIOD=13.6, ROD=1.58, N=13;
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const mix=(a,b,f)=>a+(b-a)*f;
  const aim=(a,e)=>[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)];
  const transform=(x,z,yaw,u,v)=>[x+u*Math.cos(yaw)+v*Math.sin(yaw),z-u*Math.sin(yaw)+v*Math.cos(yaw)];
  function plan(grid,scale,loops=[]){
    for(const [a,b,yaw] of SITES){
      const x=a*scale,z=b*scale,y=grid.top(x,z), point=(u,v)=>transform(x,z,yaw,u,v);
      if(!grid.allowed(x,z)||!Number.isFinite(y)||y<.02||y>.85)continue;
      const close=(p,q)=>{
        const dx=q.x-p.x,dz=q.z-p.z,t=clamp(((x-p.x)*dx+(z-p.z)*dz)/(dx*dx+dz*dz||1));
        return Math.hypot(p.x+dx*t-x,p.z+dz*t-z)<2.3;
      };
      if(loops.some(l=>l.pts.some((p,i)=>close(p,l.pts[(i+1)%l.pts.length]))))continue;
      const feet=[point(-.16,.10),point(.16,.10)], cool=point(-.76,-.43), coolY=grid.top(...cool);
      if(!feet.every(p=>grid.allowed(...p)&&Math.abs(grid.top(...p)-y)<.1)||!Number.isFinite(coolY)||Math.abs(coolY-y)>.2)continue;
      const dry=[[-2,-1.7],[0,-1.7],[2,-1.7],[-2,-2.4],[0,-2.4],[2,-2.4]];
      if(!dry.every(([u,v])=>grid.allowed(...point(u,v))))continue;
      if([3.44,4.2,5.5].some(v=>grid.top(...point(.39,v))>0))continue;
      const shadows=[[0,.07,.43,.31],[-.76,-.43,.27,.245]].map(([u,v,w,d])=>{
        const g=(X,Z)=>grid.top(...point(X,Z))-y+.015;
        const mid=[u,g(u,v),v];
        const ring=(f,i)=>{const a=i*Math.PI/8,X=u+Math.cos(a)*w*f,Z=v+Math.sin(a)*d*f;return [X,g(X,Z),Z];};
        return {mid,inner:Array.from({length:16},(_,i)=>ring(.53,i)),outer:Array.from({length:16},(_,i)=>ring(1,i))};
      });
      return {x,y,z,yaw,shadows,footY:feet.map(p=>grid.top(...p)-y),coolY:coolY-y,radius:.58};
    }
    return null;
  }
  // Each key gives the two-flipper grip point, rod heading and elevation.
  // The curve resets to the same authored pose, without reparenting the line.
  const ACTION=[
    [0,.35,.83,.38,.03,.65], [.38,.35,.82,.37,.04,.68], [.91,.25,1.00,.24,-.56,1.96],
    [1.17,.38,1.00,.49,.17,.15], [1.40,.36,.87,.49,.15,.18], [2.15,.33,.78,.43,.08,.13],
    [6.16,.33,.78,.43,.08,.13], [6.38,.34,.79,.44,.09,.04], [6.68,.34,.79,.44,.07,.21],
    [7.20,.35,.88,.46,.05,.75], [8.63,.33,.88,.42,.08,.77],
    [9.38,.405,.97,.52,.11,1.12], [10.34,.405,.95,.51,.13,1.06],
    [11.45,.34,.89,.43,.06,.79], [12.7,.35,.83,.38,.03,.65], [PERIOD,.35,.83,.38,.03,.65],
  ];
  function pose(seconds,floor){
    const t=((seconds%PERIOD)+PERIOD)%PERIOD;
    let i=1;while(ACTION[i][0]<t)i++;const a=ACTION[i-1],b=ACTION[i],f=ease((t-a[0])/(b[0]-a[0]));
    const [x,y,z,h,e]=a.slice(1).map((v,j)=>mix(v,b[j+1],f));
    const ready=[.43,.28,.89];
    let bob,fish=null,angle=0,beat='ready';
    if(t<.91){bob=[ready[0],ready[1]+.11*ease(t/.91),mix(ready[2],.48,ease(t/.91))];beat=t<.38?'ready':'backswing';}
    else if(t<2.15){
      const k=clamp((t-.91)/1.24);
      bob=[mix(.43,.44,k),mix(.39,floor,k)+Math.sin(k*Math.PI)*1.48,mix(.48,5.50,k)];
      beat='cast';
    }else if(t<7.20){
      const nib=ease((t-6.14)/.32)*(1-ease((t-6.61)/.36));
      bob=[.44+Math.sin(t*1.7)*.018,floor+Math.sin(t*4.4)*.018-nib*.055,5.5+Math.sin(t*1.3)*.027];
      beat=t<6.14?'wait':'bite';
    }else if(t<9.38){
      const k=ease((t-7.2)/2.18),f=ease((k-.60)/.40);
      bob=[mix(.44,.40,k),mix(floor,.73,f),k<.60?mix(5.5,3.45,k/.60):mix(3.45,1.00,f)];
      if(f>.32){fish=[bob[0],bob[1]-.18,bob[2]];angle=Math.sin(t*25)*.18;}
      beat='reel';
    }else if(t<10.7){
      bob=[.40,.73+Math.sin(t*3.9)*.028,1.00];
      fish=[bob[0],bob[1]-.18,bob[2]];angle=Math.sin(t*25)*.21;beat='catch';
    }else{
      const f=ease((t-10.7)/1.19);
      bob=[mix(.40,ready[0],f),mix(.73,ready[1],f),mix(1,ready[2],f)];
      if(t<11.88){fish=[mix(.4,-.76,f),mix(.55,.09,f)+Math.sin(f*Math.PI)*.33,mix(1,-.43,f)];angle=f*.68;beat='stow';}
    }
    return {beat,handle:[x,y,z],dir:aim(h,e),bob,fish,angle};
  }
  function mount(scene,at,{tier='low'}={}){
    if(!at||!window.GlorylandMap?.kit)return null;
    const T=THREE,{Batch,P,M,C,initProtos}=GlorylandMap.kit;initProtos();
    const group=new T.Group();group.name='Penguin shore angler';group.position.set(at.x,at.y,at.z);group.rotation.y=at.yaw;group.userData.placement=at;scene.add(group);
    const owned=[],own=o=>(owned.push(o),o);
    const mat=own(new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:0,emissive:0x7899b2,emissiveIntensity:.025}));
    const shape=(parent,name,draw)=>{
      const b=new Batch();
      draw((g,x,y,z,w,h,d,c,ry=0,rx=0,rz=0)=>b.add(g,M(x,y,z,w,h,d,ry,rx,rz),C(c)));
      const m=new T.Mesh(own(b.geometry()),mat);m.name=name;m.userData.fwSolid=false;parent.add(m);return m;
    };
    const n='#22313e', shadow='#111c2a', cream='#eef1df', gold='#f3ae42', white='#f4f3df', oil='#2c6872', seam='#409391', orange='#e3a038';
    // Rounded penguin proportions: tuxedo belly, black tail, short webbed feet,
    // short flippers, distinct orange wedge beak and a fisherman’s cold-weather cap.
    shape(group,'Tuxedo, oilskin vest and webbed feet',s=>{
      s(P.sph,0,.50,0,.34,.47,.29,n);
      s(P.sph,0,.51,.126,.29,.42,.205,cream);
      s(P.sph,0,.18,-.13,.15,.13,.23,shadow,0,.22);
      for(const sign of [-1,1]){
        const f=sign<0?at.footY[0]:at.footY[1];
        s(P.sph,sign*.155,.055+f,.107,.118,.057,.184,gold,sign*.22);
        for(const u of [-.060,0,.060])s(P.sph,sign*.155+u,.038+f,.236,.038,.038,.055,orange,sign*.18);
        s(P.sph,sign*.299,.54,.03,.089,.285,.239,oil,0,0,-sign*.10);
        s(P.sph,sign*.187,.60,.258,.094,.23,.063,oil,sign*.15,0,-sign*.17);
        s(P.box,sign*.180,.495,.316,.13,.087,.022,seam,sign*.18);
        s(P.box,sign*.180,.574,.329,.130,.016,.020,gold,sign*.18);
      }
      s(P.sph,0,.81,-.074,.273,.109,.262,oil);
    });
    const head=new T.Group();head.name='Hinged head';head.position.set(0,.84,.025);group.add(head);
    shape(head,'Cap, beak and face',s=>{
      s(P.sph,0,.173,.023,.276,.261,.236,n);
      for(const side of [-1,1]){
        s(P.sph,side*.11,.126,.185,.144,.168,.086,cream,side*.15);
        s(P.sph,side*.104,.207,.244,.032,.037,.024,shadow);
        s(P.ico,side*.095,.219,.266,.010,.010,.009,'#f6f4da');
      }
      // Upper and lower orange bill meet at the same dark hinge.
      s(P.ico1,0,.105,.268,.081,.051,.139,gold,0,-.10);
      s(P.ico1,0,.080,.298,.068,.025,.091,'#c67c38');
      s(P.sph,0,.350,.003,.264,.117,.242,'#c17a36');
      s(P.sph,0,.315,.025,.273,.048,.241,'#a25d28');
      s(P.ico1,-.048,.468,-.028,.056,.056,.056,'#db9653');
      for(let k=0;k<11;k++){const a=k*Math.PI*2/11;s(P.box,.247*Math.sin(a),.317,.216*Math.cos(a)+.025,.017,.040,.017,'#e99a4d',a);}
    });
    // Lightweight radial contact shadows on the sampled sloping beach. No
    // shadow-casting lights, shadow maps or texture allocation for the NPC.
    const shadowPos=[],shadowAlpha=[];
    for(const {mid,inner,outer} of at.shadows){
      const vert=(p,a)=>{shadowPos.push(...p);shadowAlpha.push(a);};
      for(let k=0;k<16;k++){
        const j=(k+1)%16;
        vert(mid,.34);vert(inner[j],.25);vert(inner[k],.25);
        vert(inner[k],.25);vert(inner[j],.25);vert(outer[j],0);
        vert(inner[k],.25);vert(outer[j],0);vert(outer[k],0);
      }
    }
    const shadeGeo=own(new T.BufferGeometry());
    shadeGeo.setAttribute('position',new T.Float32BufferAttribute(shadowPos,3));
    shadeGeo.setAttribute('ink',new T.Float32BufferAttribute(shadowAlpha,1));
    const shade=new T.Mesh(shadeGeo,own(new T.ShaderMaterial({
      vertexShader:'attribute float ink; varying float vInk; void main(){ vInk=ink; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:'varying float vInk; void main(){ gl_FragColor=vec4(.15,.17,.22,vInk); }',
      transparent:true,depthWrite:false,side:T.DoubleSide
    })));shade.name='Feathered sand contact';group.add(shade);
    const makeWing=name=>shape(group,name,s=>{
      s(P.sph,0,0,0,.079,.500,.079,n);s(P.sph,0,-.07,.033,.058,.365,.050,'#364955');s(P.sph,0,.395,0,.059,.135,.052,shadow);
    });
    const wings=[makeWing('Left operating flipper'),makeWing('Right gripping flipper')];
    const pole=new T.Group();pole.name='Fishing rod and reel';group.add(pole);
    // All rod dimensions are in pole-local Y; the line begins at y=ROD.
    shape(pole,'Tapered rod, eyes and hand reel',s=>{
      s(P.cyl8,0,-.265,0,.036,.452,.036,'#895b3b');
      s(P.cyl6,0,.143,0,.014,.583,.014,'#394553');
      s(P.cyl6,0,.726,0,.010,.477,.010,'#2f5660');
      s(P.cyl6,0,1.203,0,.006,ROD-1.203,.006,'#568888');
      for(const at of [.41,.74,1.07,1.34,ROD-.035]){
        s(P.cyl6,0,at,.011,.015,.024,.015,'#d1ddbc');
      }
      s(P.cyl8,.064,.035,0,.089,.052,.089,'#50717b',0,Math.PI/2);
      s(P.cyl8,.064,.041,.039,.059,.014,.059,'#b7ccd0',0,Math.PI/2);
    });
    const crank=new T.Group();crank.position.set(.064,.06,.057);pole.add(crank);
    shape(crank,'Moving reel crank',s=>{
      s(P.box,.024,-.012,0,.066,.021,.013,'#a9bec1');
      s(P.ico1,.072,0,.013,.026,.021,.021,'#e0a44f');
    });
    const bucketWall=own(new T.CylinderGeometry(1,1,1,12,1,true).translate(0,.5,0)).toNonIndexed();
    own(bucketWall);
    const cuff=own(own(new T.TorusGeometry(1,.095,5,16).rotateX(Math.PI/2)).toNonIndexed());
    shape(group,'Bait bucket, folding handle and lid',s=>{
      const x=-.76,y=at.coolY,z=-.43;
      s(bucketWall,x,y,z,.225,.33,.218,'#346374');
      s(bucketWall,x,y+.310,z,.210,.275,.204,'#203b48',0,Math.PI);
      s(cuff,x,y+.33,z,.222,.188,.217,'#75a3a2');
      s(P.cyl12,x,y+.020,z,.206,.031,.191,'#1d3843');
      for(const p of [-1,1])s(P.cyl6,x+p*.208,y+.27,z,.022,.15,.021,'#9eaf9f',0,0,-p*.31);
      s(P.box,x,y+.411,z,.34,.027,.024,'#9eaf9f');
      s(P.box,x,y+.13,z+.212,.19,.097,.016,'#cabc84');
    });
    const bobber=shape(group,'Floating red-and-cream bobber',s=>{
      s(P.ico1,0,0,0,.053,.065,.053,'#e25f45');
      s(P.sph,0,.012,0,.043,.041,.043,white);
      s(P.cyl6,0,.030,0,.013,.051,.013,'#df7041');
    });
    const fish=shape(group,'Silver fish landed in the bucket',s=>{
      s(P.ico1,0,-.05,0,.068,.153,.046,'#87bed0');
      s(P.ico,0,-.085,.032,.055,.075,.030,'#cfddc6');
      s(P.ico,0,-.184,0,.096,.067,.030,'#5b8799');
      s(P.ico,0,-.079,-.046,.020,.090,.042,'#769fac');
      for(const d of [-1,1])s(P.ico,d*.046,.029,.015,.011,.011,.011,'#182d38');
    });
    const lineGeo=own(new T.BufferGeometry());
    lineGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(N*3),3).setUsage(T.DynamicDrawUsage));
    const line=new T.Line(lineGeo,own(new T.LineBasicMaterial({color:0xc8e0dc,opacity:.83,transparent:true})));
    line.name='Rod-tip to bobber line';line.frustumCulled=false;group.add(line);
    let last=-Infinity,visible=true,current=null;
    const yAxis=new T.Vector3(0,1,0),direction=new T.Vector3(),ends=[new T.Vector3(),new T.Vector3()];
    const wingAxes=[new T.Vector3(),new T.Vector3()];
    const shoulders=[new T.Vector3(-.269,.78,.101),new T.Vector3(.269,.78,.101)];
    const floor=-at.y+.031;
    function setFrame(t){
      current=pose(t,floor);
      const {handle,dir,bob,beat}=current;
      pole.position.fromArray(handle);direction.fromArray(dir);pole.quaternion.setFromUnitVectors(yAxis,direction);
      const x=handle[0]+dir[0]*ROD,y=handle[1]+dir[1]*ROD,z=handle[2]+dir[2]*ROD;
      const activeReel=beat==='reel'?Math.sin(t*19)*.034:0;
      for(let i=0;i<2;i++){
        const e=ends[i],dist=i?-.05:.14;
        e.set(handle[0]+dir[0]*dist-(i?-.011:.042),handle[1]+dir[1]*dist+activeReel*(i===0),handle[2]+dir[2]*dist);
        wings[i].position.copy(e).lerp(shoulders[i],.5);
        const axis=wingAxes[i].copy(e).sub(shoulders[i]);wings[i].scale.y=axis.length()+.071;
        wings[i].quaternion.setFromUnitVectors(yAxis,axis.normalize());
      }
      const local=((t%PERIOD)+PERIOD)%PERIOD, pulse=(a,b,c,d)=>ease((local-a)/(b-a))*(1-ease((local-c)/(d-c)));
      head.rotation.set(.06-.15*pulse(.37,.80,1.03,1.42)+.13*pulse(6.10,6.40,6.64,7.11),.065-.33*pulse(10.40,10.93,11.65,12.20)+.09*pulse(9.18,9.64,10.10,10.58),Math.sin(local*Math.PI*8/PERIOD)*.035);
      crank.rotation.z=2*Math.PI*5*ease((local-7.20)/2.18);
      bobber.position.fromArray(bob);bobber.rotation.z=Math.sin(t*4.9)*.16;
      fish.visible=!!current.fish;if(fish.visible){fish.position.fromArray(current.fish);fish.rotation.z=current.angle;}
      const d=Math.hypot(x-bob[0],z-bob[2]),sag=Math.min(.44,d*.086);
      const attr=lineGeo.attributes.position;
      for(let i=0;i<N;i++){
        const f=i/(N-1),h=mix(y,bob[1]+.075,f)-sag*4*f*(1-f);
        attr.setXYZ(i,mix(x,bob[0],f),i===N-1?bob[1]+.075:Math.max(floor-.02,h),mix(z,bob[2],f));
      }
      attr.needsUpdate=true;
    }
    setFrame(3.0);
    const r=tier==='low'?30:43;
    function update(player,t){
      const d=Math.hypot(player.x-at.x,player.z-at.z),show=d<(visible?r+2:r);
      if(show!==visible){group.visible=visible=show;last=-Infinity;}
      if(show&&(t-last>=1/28||t<last)){last=t;setFrame(t);}
    }
    const stats=()=>({visible,beat:current.beat,position:[at.x,at.y,at.z],maxDraws:11});
    const dispose=()=>{group.parent?.remove(group);for(const o of owned)o.dispose();};
    return {group,update,setFrame,stats,dispose};
  }
  window.FreeWalkShoreAngler={mount,plan,pose,PERIOD,ROD};
})();
