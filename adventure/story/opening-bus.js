/* Only the Chapter 1 opening coach. The traffic bus shares none of these overlays.
 * Reuse the game's seated animal geometry, not five copies of the high-poly fighter. */
(() => {
  'use strict';
  const LIVERY=Object.freeze({en:['MIDNIGHT FAIR','RIDES  /  LIGHTS  /  GAMES'],he:['יריד חצות','מתקנים  /  אורות  /  משחקים'],ru:['ПОЛУНОЧНАЯ ЯРМАРКА','АТТРАКЦИОНЫ  /  ОГНИ  /  ИГРЫ']});
  const T=()=>globalThis.THREE, lin=s=>new (T().Color)(s).convertSRGBToLinear();
  const CRAFT=[
    {role:'driver',species:'dog',outfit:'jacket',pose:'driving',hat:'cap',fur:'#9c8171',muzzle:'#dfc8a8',top:'#253c53',shirt:'#d6d8d4',legs:'#273744',yaw:0},
    {role:'passenger',species:'rabbit',outfit:'jacket',pose:'lap',fur:'#ddd8c5',muzzle:'#f3ede2',top:'#a85740',shirt:'#e4cc9b',legs:'#39404c',yaw:-.12},
    {role:'passenger',species:'bear',outfit:'hoodie',pose:'knees',fur:'#946943',muzzle:'#c6a277',top:'#477577',shirt:'#dfd0ad',legs:'#434b62',yaw:.09},
    {role:'passenger',species:'fox',outfit:'jacket',pose:'phone',fur:'#c48147',muzzle:'#f0dfc9',top:'#775767',shirt:'#ece4cf',legs:'#374653',yaw:-.19},
    {role:'passenger',species:'otter',outfit:'jacket',pose:'crossed',fur:'#9b9da5',muzzle:'#e6ddd0',top:'#a88148',shirt:'#f0d7a8',legs:'#3f4655',yaw:.11},
  ];
  const ART_BY_KIND={
    // [x, deck-pose root y, z, size]; model authored +X forward, curb is -Z.
    authored:[[4.10,.72,.67,1],[-4.05,.70,-.99,.98],[.73,.70,-.99,.99],[-2.30,.70,-.99,.96],[1.60,.70,.99,.95]],
    fallback:[[4.63,1.15,-.66,.93],[-4.55,1.13,.72,.88],[1.16,1.13,.72,.89],[-3.30,1.13,.72,.87],[.05,1.13,-.72,.87]],
  };
  function canvasAd(lang) {
    lang=LIVERY[lang]?lang:'en';
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=144;
    const c=canvas.getContext('2d'),[title,line]=LIVERY[lang],D='#132c43',G='#ffd58b',C='#e87853',w=640,h=144;
    c.fillStyle=D;c.fillRect(0,0,w,h);
    c.fillStyle='#1c4355';c.fillRect(160,8,472,126);c.fillStyle='#1a394c';c.fillRect(168,13,459,115);
    c.fillStyle=G;c.fillRect(151,20,2,104);c.fillRect(13,127,613,3);
    c.fillStyle=C;c.fillRect(20,16,108,108);c.fillStyle='#f1a064';c.fillRect(20,16,108,52);
    // Airy original wheel illustration, with rolling gondolas and fixed platform, not handwriting.
    const cx=73,cy=65,rad=34;
    c.lineCap='round';c.lineJoin='round';c.strokeStyle='#173447';c.lineWidth=3;
    c.beginPath();c.arc(cx,cy,rad,0,Math.PI*2);c.stroke();
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4,x=cx+Math.cos(a)*rad,y=cy+Math.sin(a)*rad;
      c.beginPath();c.moveTo(cx,cy);c.lineTo(x,y);c.stroke();
      c.fillStyle=k%2?'#183546':'#f9e6a7';c.fillRect(x-5,y-4,10,8);
    }
    c.beginPath();c.moveTo(55,111);c.lineTo(cx,cy);c.lineTo(94,111);c.stroke();
    c.fillStyle='#153347';c.fillRect(35,111,77,6);c.fillStyle='#ffe7a2';c.fillRect(cx-3,cy-3,6,6);
    c.fillStyle='#e48253';c.fillRect(172,30,16,3);c.fillRect(602,30,16,3);
    c.textAlign='center';c.textBaseline='middle';c.direction=lang==='he'?'rtl':'ltr';
    c.fillStyle='#fff6d7';c.font=lang==='ru'?'900 37px Arial, sans-serif':'900 51px Arial, sans-serif';
    c.fillText(title,394,68,438);
    c.fillStyle='#f8d289';c.font='700 21px Arial, sans-serif';c.fillText(line,394,105,416);
    return canvas;
  }
  function ad(root,kind,lang,disposables) {
    const TH=T(),map=new TH.CanvasTexture(canvasAd(lang));map.encoding=TH.sRGBEncoding;map.anisotropy=2;
    const front=new TH.MeshStandardMaterial({map,roughness:.79,metalness:.04});
    const edge=new TH.MeshStandardMaterial({color:'#4b5a5c',roughness:.51,metalness:.31});
    const faceGeo=new TH.PlaneGeometry(2.21,.454),rimGeo=new TH.BoxGeometry(2.25,.485,.023);
    disposables.push(map,front,edge,faceGeo,rimGeo);
    const pair=[new TH.Group(),new TH.Group()];
    pair.forEach((panel,i)=>{
      // Suppress the old cream letters visually without touching the GLB shared by the preview/traffic.
      const curb=i===0,side=kind==='authored'?(curb?-1:1):(curb?1:-1);
      panel.position.set(kind==='authored'?(curb?1.55:-.05):(curb?.63:.14),1.169,side*(kind==='authored'?1.285:1.253));
      panel.rotation.y=side===1?0:Math.PI;panel.name='Route 12 mounted advertisement '+(curb?'kerb':'road');
      panel.userData={kind,side,curb,locale:LIVERY[lang]?lang:'en',copy:(LIVERY[lang]||LIVERY.en)[0]};
      const back=new TH.Mesh(rimGeo,edge),image=new TH.Mesh(faceGeo,front);image.position.z=.012;
      back.name='painted plaque edge';image.name='printed Midnight Fair advertisement';panel.add(back,image);root.add(panel);
    });
    return pair;
  }
  // ArenaSets' chair part is never copied: the driver and each passenger sit
  // in the cushion/upholstery already built into the actual bus.
  function recolour(g,palette,out,offset,scale=1,removeChair=false) {
    const P=g.attributes.position,N=g.attributes.normal,S=g.attributes.slot,src=g.index;
    let base=out.p.length/3;
    for(let i=0;i<P.count;i++){
      const x=P.getX(i)*scale,y=P.getY(i)*scale,z=P.getZ(i)*scale,slot=S?.getX(i)??0,c=palette[slot]||palette[0];
      const shade=.84+.16*(.5+.5*N.getY(i));
      out.p.push(x+offset[0],y+offset[1],z+offset[2]);out.n.push(N.getX(i),N.getY(i),N.getZ(i));out.c.push(c.r*shade,c.g*shade,c.b*shade);
    }
    for(let i=0;i<src.count;i+=3) {
      const a=src.getX(i),b=src.getX(i+1),c=src.getX(i+2);
      if(removeChair&&S&&S.getX(a)===13&&S.getX(b)===13&&S.getX(c)===13) continue;
      out.idx.push(base+a,base+b,base+c);
    }
  }
  function make(seating,kind,disposables) {
    const TH=T(),parts=globalThis.ArenaSets?.spectators?.parts;
    if(!parts)return null;
    const group=new TH.Group();group.name='Opening cinematic cabin animals';seating.add(group);
    const mat=new TH.MeshStandardMaterial({vertexColors:true,roughness:.84});
    const marks=[];
    const list=[];
    disposables.push(mat);
    for(let i=0;i<CRAFT.length;i++){
      const a=CRAFT[i],q=ART_BY_KIND[kind][i], occ=new TH.Group();
      occ.name='Route 12 '+a.role+' • '+a.species;
      const profile={...a,tier:1,seated:true},source=parts(profile);
      occ.position.set(q[0],q[1],q[2]);occ.scale.setScalar(q[3]);occ.rotation.y=Math.PI/2;
      const P=[a.fur,a.muzzle,'#1c1414','#f4f1e9','#765b51','#493028',a.top,a.shirt,a.legs,'#43352d',a.top,'#e1b875','#242a2d','#36494a','#dbcdaa','#27221c'].map(lin);
      const build=(name,fill)=>{
        const out={p:[],n:[],c:[],idx:[]};fill(out);
        const g=new TH.BufferGeometry();
        g.setAttribute('position',new TH.Float32BufferAttribute(out.p,3));
        g.setAttribute('normal',new TH.Float32BufferAttribute(out.n,3));
        g.setAttribute('color',new TH.Float32BufferAttribute(out.c,3));g.setIndex(out.idx);g.computeBoundingSphere();
        const mesh=new TH.Mesh(g,mat);mesh.name=name;mesh.castShadow=false;
        disposables.push(g);return mesh;
      };
      const body=build('seated posture',o=>recolour(source.body,P,o,[0,0,0],1,true));
      const head=build('animal head',o=>{recolour(source.head,P,o,[0,0,0],1.12);if(source.hat)recolour(source.hat,P,o,[0,0,0],1.12);});
      head.position.set(0,1.14,.015);head.rotation.y=a.yaw;occ.add(body,head);group.add(occ);
      const mark=Object.freeze({role:a.role,species:a.species,x:q[0],y:q[1],z:q[2],scale:q[3],pose:a.pose});
      occ.userData=mark;marks.push(mark);
      list.push({occ,head,yaw:a.yaw,role:a.role});
    }
    const world=new TH.Vector3();
    const update=(t,camera)=>{
      group.visible=!camera||seating.getWorldPosition(world).distanceToSquared(camera.position)<529;
      if(!group.visible)return;
      for(let i=0;i<list.length;i++){
        const a=list[i],q=t*.92+i*1.71;
        // Both driver hands stay on the real wheel. Motion is in the head, not the seat/hand contacts.
        a.head.rotation.x=(i===0?-.048:0)+Math.sin(q)*.030;
        a.head.rotation.y=a.yaw+Math.sin(q*.72)*.075;
        a.head.rotation.z=i===0?0:Math.sin(q*.54)*.026;
      }
    };
    return {group,marks:Object.freeze(marks),update};
  }
  function fallbackDriver(root,disposables,occ) {
    if(!occ)return;
    const TH=T(),m=new TH.MeshStandardMaterial({color:'#303c42',roughness:.72});
    const rim=new TH.TorusGeometry(.174,.018,7,22),column=new TH.CylinderGeometry(.023,.027,.46,8);
    const wheel=new TH.Mesh(rim,m),post=new TH.Mesh(column,m);
    wheel.name='Route 12 fallback steering wheel';wheel.rotation.x=Math.PI/2;wheel.position.set(5.005,1.801,-.66);
    post.name='Route 12 fallback steering column';post.position.set(5.052,1.58,-.66);post.rotation.z=.19;
    root.add(wheel,post);disposables.push(m,rim,column);
  }
  function fitEntryRail(model,disposables) {
    const TH=T(),mounted=model.getObjectByName('Body');
    if(!mounted)return null;
    const rail=mounted.children.find(o=>o.isMesh&&/powder-coated handrails/.test(o.material?.name));
    if(!rail)return null;
    model.updateMatrixWorld(true);
    const from=new TH.Matrix4().copy(model.matrixWorld).invert().multiply(rail.matrixWorld),to=from.clone().invert(),p=new TH.Vector3();
    const mesh=rail.geometry.clone(),P=mesh.attributes.position;
    const stockZ=.35, seatSideZ=.80;
    let n=0, aisleVertices=0;
    for(let i=0;i<P.count;i++){
      p.fromBufferAttribute(P,i).applyMatrix4(from);
      // Move the two connected aisle rails and their uprights as a unit,
      // to the inner seat edges. Seat grips, doors and step trim stay put.
      if(p.y<.71||p.y>2.65||Math.abs(Math.abs(p.z)-stockZ)>.026)continue;
      if(p.x>=4.41&&p.x<=4.57&&Math.abs(p.y-2.51)<=.026&&p.z<0){
        p.x=3.73;n++; // retain head clearance above the front curb door
      }
      p.z+=Math.sign(p.z)*(seatSideZ-stockZ);p.applyMatrix4(to);P.setXYZ(i,p.x,p.y,p.z);aisleVertices++;
    }
    if(!n){mesh.dispose();return null;}
    P.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();
    rail.geometry=mesh;disposables.push(mesh);
    return {capX:3.73,curbZ:-seatSideZ,centerY:2.51,radius:.022,changedVertices:n,aisleVertices};
  }
  function mount(group,opts={}) {
    const kind=opts.kind==='authored'?'authored':'fallback',lang=opts.lang||'en',disposables=opts.disposables||[];
    const rail=kind==='authored'?fitEntryRail(group,disposables):null;
    const panels=ad(group,kind,lang,disposables),occupants=make(group,kind,disposables);
    if(kind==='fallback')fallbackDriver(group,disposables,occupants);
    return {panels,occupants,rail,update(t=0,camera){occupants?.update(t,camera);}};
  }
  globalThis.OpeningBus={mount,LIVERY,ART_BY_KIND};
})();
