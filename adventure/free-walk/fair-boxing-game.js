/* Midnight Fair's fictional arcade punch machine. Gameplay and animation only:
   the caller owns confirmed entry, earned-coin payment and reward settlement. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.FairBoxingGame=api;
})(typeof window==='undefined'?globalThis:window,function(){
  'use strict';
  const ID='boxing-machine',MAX=1500,TRIES=3,WIN=1050,PERIOD=1710;
  const clamp=(n,l=0,h=1)=>Math.max(l,Math.min(h,n));
  const needle=(ms,attempt=0)=>{
    const turn=((ms+attempt*177)%PERIOD+PERIOD)%PERIOD/PERIOD;
    return turn<.5?turn*2:2*(1-turn);
  };
  const points=n=>Math.round(150+1350*Math.pow(clamp(1-Math.abs(n-.74)/.60),3.1));
  const words={
    en:{kai:'KAI ROO',held:'Release at gold',name:'The Midnight Bell',sub:'PUNCH MACHINE',hint:'Hold, then release in gold.',hit:'Hold Power',leave:'Back to Fair',power:'Power',best:'Best',try:'Punch',win:'Bell rung!',lose:'The bell is still waiting',ready:'Press and hold to charge.',done:'Result',perfect:'Clean hit!',good:'Strong hit',miss:'Off the mark',finish:'Done'},
    he:{kai:'קאי רוּ',held:'שחררו באזור הזהב',name:'פעמון חצות',sub:'מכונת איגרוף',hint:'החזיקו ושחררו באזור הזהב.',hit:'החזיקו לצבירת כוח',leave:'חזרה ליריד',power:'כוח',best:'שיא',try:'מכה',win:'הפעמון צלצל!',lose:'הפעמון עדיין מחכה',ready:'לחצו והחזיקו כדי לצבור כוח.',done:'תוצאה',perfect:'פגיעה מדויקת!',good:'מכה חזקה',miss:'לא מדויק',finish:'סיום'},
    ru:{kai:'КАЙ РУ',held:'Отпустите на золотом',name:'Полуночный звон',sub:'БОКСЁРСКИЙ АВТОМАТ',hint:'Удерживайте и отпустите на золотом.',hit:'Удерживайте силу',leave:'Назад на ярмарку',power:'Сила',best:'Рекорд',try:'Удар',win:'Колокол звенит!',lose:'Колокол ждёт',ready:'Нажмите и удерживайте для набора силы.',done:'Результат',perfect:'Точное попадание!',good:'Сильный удар',miss:'Мимо цели',finish:'Готово'}
  };
  function match(){
    let total=0,best=0;
    return {
      strike(p){if(total>=TRIES||!Number.isFinite(p))return null;
        const score=points(p);total++;best=Math.max(score,best);return {score,total,best,done:total===TRIES};},
      result(){return total===TRIES?{id:ID,won:best>=WIN,score:best,punches:total}:null;}
    };
  }
  // Presentation only. A hinge drops the target into the hit lane, then the
  // punch loads the leather and drives it back up into the cabinet catch.
  const CONTACT=400, SETTLED=850, STOW=-1.56;
  const ease=x=>{const n=clamp(x);return n*n*(3-2*n);};
  function pearResponse(age,power,reduced=false){
    if(reduced)return {press:0,angle:0,load:0};
    const heavy=clamp(power),ms=age-CONTACT;
    if(age>=SETTLED)return {press:0,angle:STOW,load:0};
    if(age<CONTACT){
      return {press:0,angle:STOW*(1-ease((age-12)/206)),
        load:ease((age-25)/245)*(1-ease((age-287)/110))};
    }
    const press=(.33+.67*heavy)*ease(ms/16)*(1-ease((ms-25)/58));
    const launch=ease((ms-25)/returnDuration(heavy));
    const catchBounce=ms>126&&ms<260&&heavy>.7
      ?Math.sin((ms-126)/37)*Math.exp(-(ms-126)/46)*.09:0;
    return {press,angle:STOW*launch+catchBounce,load:0};
  }
  // Strong scores trip the catch with a correspondingly faster return.
  const returnDuration=power=>215-109*power;
  // Cabinet digits are decorative; the match, reward and accessible Best
  // value always use the original exact result, never a counter sample.
  function dialScore(score,age,reduced=false){
    const elapsed=age-CONTACT;
    if(elapsed<0)return 0;
    if(reduced)return score;
    const progress=clamp((elapsed-14)/306);
    return Math.round(score*(1-Math.pow(1-progress,2.05)));
  }
  // A single lead step: flight and flat landing are separate from the
  // hip transfer. The rear toe anchors until the punch is back in guard.
  function boxerStep(age,reduced=false){
    if(reduced)return {step:0,lift:0,transfer:0,coil:0,chamber:0,reset:0};
    const forward=clamp((age-276)/113),back=clamp((age-637)/158);
    const step=ease(forward)*(1-ease(back));
    const lift=.073*Math.sin(Math.PI*forward)**2+.046*Math.sin(Math.PI*back)**2;
    const transfer=ease((age-307)/93)*(1-ease((age-546)/247));
    // First coils the thorax, then the wrist settles a little along its sleeve.
    const coil=ease((age-25)/182)*(1-ease((age-249)/140));
    const chamber=ease((age-95)/148)*(1-ease((age-261)/124));
    return {step,lift,transfer,coil,chamber,reset:ease(back)};
  }
  // Own the preview geometry, never the city player's rig. The Arcade freezes City
  // Walk while the ticket is open, so both views can safely use one WebGL context.
  function strengthStage(W,canvas,look={}){
    const T=W.THREE,e=W.app?.engine,r=e?.renderer,data=e?.roster?.data||e?.arena?.data;
    if(!T||!r||!data||!W.LionCoach)return null;
    if(r.getContext().isContextLost())throw new Error('Fair renderer unavailable');
    const ctx=canvas.getContext('2d'),scene=new T.Scene(),rig=new W.LionCoach(data,{species:'lion'});
    // Same hoodie, jeans and sneakers as the player wears walking into
    // the Fair. Only the two protective gloves are latched back on this
    // dedicated booth clone; the city actor's outfit is left untouched.
    const handGroups=['L','R'].map(k=>rig.joints['hand'+k]),
      gloveParts=handGroups.map(g=>g.children.filter(o=>!o.isBone&&o.visible));
    const street=!!W.StoryCast?.outfit?.(rig,'street');
    if(street)for(let i=0;i<handGroups.length;i++){
      const g=handGroups[i];
      for(const o of g.children)if(!o.isBone)o.visible=gloveParts[i].includes(o);
    }
    const day=look.light==='day';
    scene.name='Midnight Bell • training rig';scene.background=new T.Color(day?0x758d91:0x18232a);rig.root.name='Midnight Bell Lion';scene.add(rig.root);
    const canvasView=new T.PerspectiveCamera(38,canvas.width/canvas.height,.1,30);
    const cameraHome=new T.Vector3(5.43,2.53,1.79),cameraLook=new T.Vector3(.00,1.46,.86);
    canvasView.position.copy(cameraHome);canvasView.lookAt(cameraLook);
    const materials=new Set(),geometries=new Set(),textures=new Set(),solids=[];
    const mat=(color,roughness=.74,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});materials.add(m);return m;};
    const edge=mat(0x4b1926,.65),gold=mat(0xdca758,.38,.32),rubber=mat(0x1b2326),wood=mat(0x72533b),line=mat(0x44352e);
    const lacquer=mat(0x223c3c,.61),green=mat(0x31605c),greenDark=mat(0x234c50);
    const filament=mat(day?0xffd48b:0xffe1ad,.67);filament.emissive.setHex(0xff9c42);filament.emissiveIntensity=day?.24:.58;
    const boxGeo=new T.BoxGeometry(1,1,1),sphGeo=new T.SphereGeometry(1,24,14),fittingGeo=new T.IcosahedronGeometry(1,0);
    function put(geometry,material,x,y,z,parent=scene,staticProps=false){
      geometries.add(geometry);const o=new T.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);if(staticProps)solids.push(o);return o;
    }
    const block=(a,b,c,m,x,y,z,parent=scene)=>{
      const o=put(boxGeo,m,x,y,z,parent,parent===scene);o.scale.set(a,b,c);return o;
    };
    const ball=(x,y,z,a,b,c,m,parent=scene)=>{
      const o=put(parent===scene?fittingGeo:sphGeo,m,x,y,z,parent,parent===scene);o.scale.set(a,b,c);return o;
    };
    const key=new T.DirectionalLight(day?0xfff3db:0xffcc92,day?1.32:1.46),rim=new T.DirectionalLight(0xabcfff,day?.77:.63);
    key.position.set(3,6,1);rim.position.set(-3,4,-2.4);scene.add(key,rim,new T.HemisphereLight(0xe6f3ff,0x63403b,day?1.08:.64));
    block(9,.1,10,wood,0,-.051,0);
    for(let i=-13;i<14;i++)block(.008,.004,10,line,i*.31,.004,0);
    // A timber-and-canvas side wall. The curtain and low kick boards provide depth,
    // without a textured backdrop or separate real-time shadow pass.
    for(let i=-5;i<5;i++){
      const z=i*.66;
      block(.10,3.67,.653,i%2?green:greenDark,-1.97,1.84,z);
      block(.098,3.64,.045,lacquer,-1.89,1.83,z+.31);
      if(i%2===0)block(.16,3.75,.09,wood,-1.88,1.9,z+.31);
    }
    block(.25,.095,7.22,gold,-1.89,2.91,-.32);
    block(.14,.19,7.24,lacquer,-1.89,.37,-.32);
    const linePoints=[];
    for(let i=-7;i<9;i++){
      const z=i*.39,y=2.96+.54*Math.abs(i/9)**2;linePoints.push(new T.Vector3(-1.81,y+.084,z));
      block(.052,.047,.071,gold,-1.82,y+.072,z);
      ball(-1.80,y+.025,z,.029,.044,.027,filament);
    }
    const cordGeometry=new T.BufferGeometry().setFromPoints(linePoints);
    const cordMaterial=new T.LineBasicMaterial({color:0xd3a262});
    geometries.add(cordGeometry);materials.add(cordMaterial);scene.add(new T.Line(cordGeometry,cordMaterial));
    block(.15,3.2,.18,wood,-1.86,1.63,2.63);
    // Use the game's actual terminal training cross to put the near bag face
    // against its striking glove, not merely next to an approximate fist.
    const swing=(phase,t,drive=0,load=0,power=1.32)=>{
      rig.root.rotation.y=.54*load;
      rig.root.position.set(.15*load,.190,-.16*load);
      rig.update(phase*1.22,'cross','one_two',{simulationTime:t,keepFaceClear:true,
        guardCover:1,power,advance:.065,levelChange:.025,recoil:.11*load,contactDrive:drive});
    };
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const baseZ=-.218,stepReach=.255,bootLine=street?.193:.195,
      soleDepth=street?.090:.102,soleLength=street?.208:.215;
    // The Lion rig is mirrored; anatomical left is +X in this booth.
    // Keep each sneaker below its own hip and in its own lane.
    const mirror=rig.root.scale.x<0?-1:1;
    // Keep the old cabinet and hinge calibrated in the original full-cross
    // frame; this booth-only blocking adds the visible run-up to that pose.
    function stepPose(phase,t,drive,load,choreography,rest=false,fixedBase=false){
      const j=rig.joints;
      const {step,lift,transfer,coil,chamber}=choreography;
      const yaw=.251*load;
      rig.root.rotation.y=yaw;
      rig.root.position.set(.048*load-.023*transfer,.190,(fixedBase?0:baseZ*(1-transfer))-.037*load);
      const loadRecoil=.079*load;
      rig.update(rest?t:phase*1.22,rest?'guard':'cross','one_two',{simulationTime:t,
        keepFaceClear:true,guardCover:1,power:1.32,advance:.065,levelChange:.019,
        recoil:loadRecoil,contactDrive:drive,deferVisuals:true});
      // Keep both knees soft without a bounce between guard and load.
      // The shallow forward shift sinks into the lead leg at the strike.
      j.hips.position.y=Math.min(j.hips.position.y,.850-.092*load-.118*transfer);
      rig.root.updateMatrixWorld(true);
      const feet=[];
      for(const side of ['L','R']){
        const lead=side==='L',lane=(lead?-.220:.228)*mirror;
        const z=(lead?.466:.078)+(fixedBase?-.070:baseZ)+(lead?stepReach*step:0);
        const toe=V(lane,bootLine+(lead?lift:0),z);
        const heel=lead?0:.045+.146*transfer;
        const toeYaw=lead?.026:-.31+.175*transfer;
        const q=new T.Quaternion().setFromEuler(new T.Euler(heel,(toeYaw-yaw)*mirror,0,'YXZ'));
        const ankle=rig.root.worldToLocal(toe.clone()).add(V(0,soleDepth,-soleLength).applyQuaternion(q));
        feet.push({side,lead,q,ankle,toe});
      }
      let drop=0;
      for(const {side,ankle} of feet){
        const h=rig.point(j['thigh'+side]),limit=j['knee'+side].position.length()+j['foot'+side].position.length()-.003;
        const dx=h.x-ankle.x,dz=h.z-ankle.z;
        const allowedY=Math.sqrt(Math.max(.006,limit*limit-dx*dx-dz*dz));
        drop=Math.max(drop,h.y-ankle.y-allowedY);
      }
      if(drop){j.hips.position.y-=Math.min(.34,drop);rig.root.updateMatrixWorld(true);}
      for(const {side,lead,q,ankle} of feet){
        const foot=j['foot'+side],knee=j['knee'+side];
        rig.solve(j['thigh'+side],knee,foot,ankle,V(lead?-.13:.13,0,1));
        rig.orient(foot,q);
        const shin=rig.point(knee).sub(ankle).normalize().applyQuaternion(q.clone().invert());
        foot.userData.bootAnkle.quaternion.setFromUnitVectors(V(0,1,0),shin);
      }
      if(coil>.001){
        const chest=j.chest;
        const inChest=o=>chest.worldToLocal(o.getWorldPosition(V()));
        const wristR=inChest(j.handR),elbowR=inChest(j.elbowR);
        const wristL=rig.point(j.handL),elbowL=rig.point(j.elbowL);
        // The ribs turn first, then the shoulder blade retracts. Carry the
        // bent arm around in chest space so the glove cannot swing ahead of it.
        j.spine.rotation.y+=.156*coil;j.spine.rotation.z+=.055*coil;
        chest.rotation.y+=.492*coil;chest.rotation.x-=.057*coil;
        j.armR.position.z-=.097*coil;j.armR.position.x+=.013*coil;
        j.scapulaR.rotation.y+=.21*coil;j.scapulaR.position.z-=.039*coil;
        j.head.rotation.y-=.42*coil;
        rig.root.updateMatrixWorld(true);
        const inRig=p=>rig.root.worldToLocal(chest.localToWorld(p));
        const wrist=inRig(wristR.add(V(.038,-.086,-.125).multiplyScalar(chamber)));
        const bend=inRig(elbowR).sub(rig.point(j.armR)).normalize();
        rig.solve(j.armR,j.elbowR,j.handR,wrist,bend);
        rig.orientGlove('R',.18,V(0,-1,0));
        const leadBend=elbowL.sub(rig.point(j.armL)).normalize();
        rig.solve(j.armL,j.elbowL,j.handL,wristL,leadBend);
        rig.orientGlove('L',.35,V(0,-1,0));
      }
      rig.syncSkin();
    }
    const strikePhase=.449,contactDrive=.032;
    swing(strikePhase,0,contactDrive);scene.updateMatrixWorld(true);
    const strikeGlove=new T.Box3().setFromObject(rig.gloveMeshes.R);
    const gloveCenter=strikeGlove.getCenter(new T.Vector3()),radius=.150;
    const bagZ=strikeGlove.max.z+radius-.021,bagX=gloveCenter.x,bagY=gloveCenter.y;
    const pivotY=bagY+.417,back=bagZ+.87;
    const shellYellow=mat(0xf4ad13,.32,.10),canary=mat(0xffca25,.34,.08),dark=mat(0x17191b,.59,.09);
    const goldDark=mat(0x9c5110,.50,.13),rubberMat=mat(0x27282a,.78),screenBlack=mat(0x20282d,.38,.13);
    const lamp=mat(0xffe79d,.49);lamp.emissive.setHex(0xff9830);lamp.emissiveIntensity=.75;
    // Rounded solid foam/moulded panels. In plan, x is the width and shape.y
    // maps back towards the player. The underside is an open ring, not a
    // black box disguising a bag/canopy intersection.
    function rr(shape,w,h,r,cx=0,cy=0) {
      const l=cx-w*.5,t=cy-h*.5,k=l+w,b=t+h;
      shape.moveTo(l+r,t);shape.lineTo(k-r,t);shape.quadraticCurveTo(k,t,k,t+r);
      shape.lineTo(k,b-r);shape.quadraticCurveTo(k,b,k-r,b);shape.lineTo(l+r,b);
      shape.quadraticCurveTo(l,b,l,b-r);shape.lineTo(l,t+r);shape.quadraticCurveTo(l,t,l+r,t);return shape;
    }
    function enamel(w,len,r,depth,m,x,y,z,{bevel=.029,recess=null}={}){
      const shape=rr(new T.Shape(),w,len,r);
      if(recess)shape.holes.push(rr(new T.Path(),...recess));
      const o=put(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,
        bevelThickness:bevel,bevelSegments:2,curveSegments:4,steps:1}),m,x,y,z);
      o.rotation.x=-Math.PI/2;return o;
    }
    // A broad low foot joins the cabinet to the player's textured rubber deck.
    enamel(1.34,3.54,.23,.062,rubberMat,bagX,.041,back-1.09);
    enamel(1.24,3.49,.205,.046,shellYellow,bagX,.105,back-1.08);
    enamel(1.115,3.36,.19,.011,dark,bagX,.176,back-1.10,{bevel:.006});
    for(let i=0;i<7;i++)block(.98,.003,.007,goldDark,bagX,.195,back-2.51+i*.064);
    for(const x of [bagX-.43,bagX+.43])block(.024,.004,.69,canary,x,.194,back-2.19);
    enamel(.91,.762,.15,2.37,shellYellow,bagX,.189,back+.165,{bevel:.043}).name='Boxer upright solid shell';
    enamel(.76,.086,.038,1.70,goldDark,bagX,.31,back-.224,{bevel:.021});
    enamel(.68,.070,.030,1.65,canary,bagX,.34,back-.249,{bevel:.013});
    const canopyZ=bagZ+.254,slot=[.65,.965,.25,0,-.125];
    const canopyLip=enamel(1.14,1.46,.30,.085,canary,bagX,pivotY-.05,canopyZ,{bevel:.028,recess:slot});
    canopyLip.name='Broad hood rim • real open return cavity';
    enamel(1.16,1.469,.32,.187,shellYellow,bagX,pivotY+.027,canopyZ,{bevel:.034,recess:slot});
    enamel(1.10,1.38,.30,.040,canary,bagX,pivotY+.211,canopyZ,{bevel:.045});
    enamel(1.02,1.335,.29,.047,dark,bagX,pivotY-.076,canopyZ,{bevel:.005,recess:slot});
    enamel(.70,.96,.25,.015,dark,bagX,pivotY+.172,bagZ+.366,{bevel:0});
    // The pivot is carried by two short blocks beside the dark recessed slot.
    for(const x of [-.338,.338]){
      block(.108,.084,.155,goldDark,bagX+x,pivotY+.024,bagZ);
      ball(bagX+x,pivotY-.029,bagZ-.06,.032,.012,.033,lamp);
    }
    const hinge=put(new T.CylinderGeometry(.028,.028,.72,12),goldDark,bagX,pivotY,bagZ);
    hinge.rotation.z=Math.PI/2;
    const mount=put(new T.CylinderGeometry(.044,.044,.065,12),dark,bagX,pivotY,bagZ);
    mount.rotation.z=Math.PI/2;
    // Cabinet face integrates an oval dial as on a mechanical fairground boxer,
    // with original MIDNIGHT graphics and actual live digits.
    const dial=new T.Group();dial.position.set(bagX+.457,1.53,back+.166);dial.rotation.y=Math.PI/2;scene.add(dial);
    const ovalDisc=new T.CylinderGeometry(1,1,.10,44);ovalDisc.rotateX(Math.PI/2);
    const rimDial=put(ovalDisc,canary,0,0,0,dial);rimDial.scale.set(.325,.710,.49);
    const innerDial=put(ovalDisc,screenBlack,0,0,.026,dial);innerDial.scale.set(.304,.678,.33);
    const plaque=W.document.createElement('canvas');plaque.width=384;plaque.height=640;
    const pc=plaque.getContext('2d'),print=new T.CanvasTexture(plaque);print.encoding=T.sRGBEncoding;textures.add(print);
    const printed=new T.MeshBasicMaterial({map:print,transparent:true,alphaTest:.1,toneMapped:false});materials.add(printed);
    put(new T.PlaneGeometry(.613,1.36),printed,0,0,.049,dial);
    let plaqueScore=-1,kaiPortrait=null;
    const kaiImage=new W.Image();
    kaiImage.onload=()=>{
      if(closed)return;
      kaiPortrait=kaiImage;scene.userData.boxerChecks.kaiReady=true;
      const keep=plaqueScore;plaqueScore=-1;printScore(Math.max(keep,0));
      if(atRest)paint(W.performance.now(),SETTLED,0,true,plaqueScore);
    };
    // The existing Fair exhibition's exact Kai image, not new character art.
    kaiImage.src='./assets/adventure/kai-roo-campaign.webp?v=20261201Kai1';
    function printScore(score){
      if(plaqueScore===score)return;plaqueScore=score;
      pc.clearRect(0,0,384,640);pc.save();
      pc.beginPath();pc.ellipse(192,320,186,316,0,0,Math.PI*2);pc.clip();
      const sheen=pc.createLinearGradient(0,0,384,640);
      sheen.addColorStop(0,'#161d23');sheen.addColorStop(.45,'#383c35');sheen.addColorStop(1,'#12161c');
      pc.fillStyle=sheen;pc.fillRect(0,0,384,640);
      pc.strokeStyle='#f8bf3b';pc.lineWidth=8;pc.beginPath();pc.ellipse(192,320,173,299,0,0,Math.PI*2);pc.stroke();
      pc.lineWidth=2;pc.strokeStyle='#af7527';pc.beginPath();pc.ellipse(192,320,154,283,0,0,Math.PI*2);pc.stroke();
      if(kaiPortrait){
        // Top-left quadrant: the existing Midnight Fair exhibition art.
        // Cropping the recognizable ears, head and raised red gloves keeps
        // the champion readable on the actual phone-size oval.
        pc.save();pc.beginPath();pc.ellipse(192,207,145,143,0,0,Math.PI*2);pc.clip();
        pc.drawImage(kaiPortrait,155,7,218,224,46,64,291,286);pc.restore();
        pc.strokeStyle='#ffce62';pc.lineWidth=5;pc.beginPath();pc.ellipse(192,207,144,142,0,0,Math.PI*2);pc.stroke();
      }
      pc.font='950 27px system-ui';pc.fillStyle='#fff0a5';pc.textAlign='center';pc.textBaseline='middle';
      pc.strokeStyle='#261516';pc.lineWidth=5;pc.strokeText(look.words?.kai||'KAI ROO',192,316,233);
      pc.fillText(look.words?.kai||'KAI ROO',192,316,233);
      pc.fillStyle='#100f13';pc.fillRect(73,363,238,103);
      pc.strokeStyle='#daaa50';pc.lineWidth=4;pc.strokeRect(73,363,238,103);
      pc.font='850 77px ui-monospace,monospace';pc.fillStyle='#ff724f';
      pc.fillText(String(score).padStart(4,'0'),192,420,215);
      for(let i=0;i<9;i++){
        const f=i/8,a=Math.PI*(1.14+.72*f),x=192+111*Math.cos(a),y=563+46*Math.sin(a);
        pc.fillStyle=i<6?'#e5bd67':'#ff6945';pc.fillRect(x-2,y-3,5,8);
      }
      pc.fillStyle='#dec486';pc.font='800 16px system-ui';pc.fillText(look.words?.power||'POWER',192,553);
      pc.restore();print.needsUpdate=true;
    }
    printScore(0);
        for(const y of [.41,.47,.53,.59,.65])block(.008,.027,.43,goldDark,bagX+.459,y,back+.165);
    const emblem=put(new T.OctahedronGeometry(.064),canary,bagX+.465,.755,back+.168);emblem.scale.x=.24;
    for(const pos of [[.44,.34],[.82,.34],[.44,2.22],[.82,2.22]]){
      ball(bagX+.465,pos[1],back+pos[0]-.46,.024,.019,.024,goldDark);
    }
    const footPeak=new T.Box3().setFromObject(rig.root).min.y;
    // Small QA handles on the scene used only by the exact-play test. They
    // identify the rigid cabinet and the true stock gloves without exposing UI.
    scene.userData.boxerChecks={gloves:Object.values(rig.gloveMeshes),minCabinetZ:back-.286,
      minCanopyY:pivotY-.084,pivotY,footPeak,feet:[rig.joints.footL,rig.joints.footR],hips:rig.joints.hips,soleDepth,soleLength,
      shoulders:[rig.joints.armL,rig.joints.armR],knees:[rig.joints.kneeL,rig.joints.kneeR],thighs:[rig.joints.thighL,rig.joints.thighR],chest:rig.joints.chest,street};
    const bag=new T.Group();bag.name='Pear swivel';bag.position.set(bagX,pivotY,bagZ);scene.add(bag);
    put(new T.CylinderGeometry(.022,.027,.132,12),dark,0,-.068,0,bag);
    const coupling=put(new T.CylinderGeometry(.038,.031,.040,14),gold,0,-.119,0,bag);coupling.rotation.y=Math.PI/2;
    const contour=new T.CatmullRomCurve3([[0,-.176],[.062,-.162],[.112,-.121],[.137,-.065],[radius,0],
      [.120,.058],[.088,.109],[.060,.158],[.038,.217],[.03,.273],[0,.291]].map(([x,y])=>new T.Vector3(x,y,0)));
    const lathe=new T.LatheGeometry(contour.getPoints(23).map(v=>new T.Vector2(Math.max(0,v.x),v.y)),28);
    const leather=W.document.createElement('canvas');leather.width=128;leather.height=128;
    const lc=leather.getContext('2d'),skin=new T.CanvasTexture(leather);skin.encoding=T.sRGBEncoding;textures.add(skin);
    const dy=lc.createLinearGradient(0,0,0,128);dy.addColorStop(0,'#48303a');dy.addColorStop(.42,'#a94a42');dy.addColorStop(.67,'#752b30');dy.addColorStop(1,'#30242b');
    lc.fillStyle=dy;lc.fillRect(0,0,128,128);
    for(let panel=0;panel<4;panel++){
      const x=panel*32;lc.fillStyle=panel%2?'#1b202a85':'#6a26294c';lc.fillRect(x,0,panel%2?31:2,128);
      lc.fillStyle='#e8aa77a8';for(let y=5;y<125;y+=7)lc.fillRect(x+2,y,2,3);
    }
    const leatherMat=mat(0xffffff,.55,.03);leatherMat.map=skin;
    const pear=put(lathe,leatherMat,0,-.417,0,bag);pear.name='Soft leather pear';
    const positions=lathe.attributes.position;positions.setUsage(T.DynamicDrawUsage);
    const restPositions=positions.array.slice(),foldWeights=new Float32Array(positions.count);
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
      foldWeights[i]=Math.exp(-((x/.074)**2+(y/.084)**2))*clamp(-z/.105);
    }
    let previousPress=-1;
    function setCompression(press){
      if(Math.abs(previousPress-press)<.005&&!(press===0&&previousPress!==0))return;previousPress=press;
      for(let i=0;i<positions.count;i++){
        const index=3*i,w=foldWeights[i],y=restPositions[index+1];
        // Cave in just under the fist: preserve the hanging neck and tether.
        positions.setXYZ(i,restPositions[index]*(1+.075*press*w),
          y+.013*press*w*Math.sin(y*39),restPositions[index+2]+.083*press*w);
      }
      positions.needsUpdate=true;lathe.computeVertexNormals();
    }
    const bell=new T.Group();bell.position.set(bagX+.417,pivotY+.08,back-.19);scene.add(bell);
    const returnLever=block(.032,.063,.093,dark,0,0,0,bell);returnLever.rotation.y=.5;
    // Real cabinet bulbs: one small instance batch along the hood and
    // around the oval. No screen flash, added lights, or heavy renderer pass.
    scene.updateMatrixWorld(true);
    const bulbsMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});materials.add(bulbsMat);
    const bulbGeometry=new T.SphereGeometry(1,8,5);geometries.add(bulbGeometry);
    const bulbs=new T.InstancedMesh(bulbGeometry,bulbsMat,21);bulbs.name='Midnight contact bulb chase';scene.add(bulbs);
    bulbs.frustumCulled=false;
    const socket=new T.Object3D();
    for(let i=0;i<21;i++){
      if(i<11){
        socket.position.set(bagX+.624,pivotY+.109,canopyZ-.525+i*.100);socket.scale.set(.019,.032,.032);
      }else{
        const a=(i-11)*Math.PI/5;
        socket.position.set(.337*Math.sin(a),.699*Math.cos(a),.050).applyMatrix4(dial.matrixWorld);
        socket.scale.set(.018,.025,.025);
      }
      socket.updateMatrix();bulbs.setMatrixAt(i,socket.matrix);
    }
    const palette=[0xff5652,0xffd762,0x7ad7a1,0x79cfff,0xd99cff].map(c=>new T.Color(c)),
      amber=new T.Color(0xffbf72),idleBulb=new T.Color(0x61441e),bulbColor=new T.Color();
    let oldBulbAge=NaN;
    function accentBulbs(age,s){
      const phase=age>=CONTACT&&age<CONTACT+430?age-CONTACT:-1;
      scene.userData.boxerChecks.bulbAge=phase;
      if(phase===oldBulbAge)return;oldBulbAge=phase;
      for(let i=0;i<21;i++){
        const lane=(i%11)/10;
        const fall=phase<0?0:1-ease((phase-270)/160);
        const wave=look.reduced? .33*ease(phase/85)
          :(.20+.80*Math.sin(Math.PI*clamp((phase-lane*148)/166))**2);
        const color=look.reduced?amber:palette[(i+Math.floor(Math.max(0,phase)/102))%palette.length];
        bulbColor.copy(idleBulb).lerp(color,fall*wave*(.72+.28*s));
        bulbs.setColorAt(i,bulbColor);
      }
      bulbs.instanceColor.needsUpdate=true;
    }
    // Batch static solids by geometry and material. No heavier lion mesh, extra
    // uniforms on the street, camera passes, or animated light buffers.
    scene.updateMatrixWorld(true);const buckets=new Map();
    for(const o of solids){const k=o.geometry.id+'|'+o.material.id;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(o);}
    for(const members of buckets.values()){
      if(members.length<2)continue;
      const packed=new T.InstancedMesh(members[0].geometry,members[0].material,members.length);packed.frustumCulled=false;
      members.forEach((o,i)=>{packed.setMatrixAt(i,o.matrix);o.parent.remove(o);});scene.add(packed);
    }
    const smooth=x=>{const k=clamp(x);return k*k*(3-2*k);};
    const viewport=new T.Vector4(),scissor=new T.Vector4(),size=new T.Vector2();
    const accent=new T.Vector3();
    let closed=false,lastPaint=-200,atRest=false;
    function paint(t,age=1000,impact=0,force=false,score=0){
      if(closed||r.getContext().isContextLost())return;
      const rest=age>=SETTLED;
      if(!force&&((rest&&atRest&&plaqueScore===score)||t-lastPaint<35))return;
      lastPaint=t;atRest=rest;printScore(score);scene.userData.boxerChecks.dial=score;
      const response=pearResponse(age,impact,look.reduced),fromContact=age-CONTACT;
      if(look.reduced){
        const snap=ease((age-300)/100),reset=ease((fromContact-58)/235);
        const phase=.03+(strikePhase-.03)*snap+(1-strikePhase)*reset;
        const follow=(1-ease((fromContact-26)/102))*ease((age-320)/77);
        // Both feet stay on the same grounded stance in reduced motion;
        // only the existing, shortened arm strike plays.
        stepPose(phase,t/1000,contactDrive*follow,0,boxerStep(age,true),rest||age>=734,true);
      }else{
        const snap=ease((age-275)/125),reset=ease((fromContact-66)/236),
          phase=.03+(strikePhase-.03)*snap+(1-strikePhase)*reset,
          follow=(1-ease((fromContact-32)/112))*ease((age-320)/77),
          load=response.load*(.76+.24*impact);
        stepPose(phase,t/1000,contactDrive*follow+.065*response.press,load,boxerStep(age),rest||age>=746);
      }
      bag.rotation.x=response.angle;setCompression(response.press);accentBulbs(age,impact);
      // One brief kick at the booth camera. No global flash or simulation pause.
      const kickAge=age-CONTACT,bellAge=kickAge-51;
      const kick=!look.reduced&&kickAge>=0&&kickAge<165
        ?Math.sin(kickAge/19)*Math.exp(-kickAge/38)*(.24+.76*impact):0;
      canvasView.position.copy(cameraHome);canvasView.lookAt(cameraLook);
      canvasView.rotateZ(kick*.023);canvasView.rotateX(-kick*.013);
      bell.rotation.z=bellAge>0&&bellAge<470&&impact>=WIN/MAX&&!look.reduced
        ?Math.sin(bellAge/30)*Math.exp(-bellAge/158)*.30:0;
      const vp=r.getViewport(viewport),clip=r.getScissor(scissor),clipOn=r.getScissorTest(),target=r.getRenderTarget(),
        shadows=r.shadowMap.enabled,clear=r.autoClear,dpr=r.getPixelRatio();
      r.getSize(size);
      // Fixed low-risk pixel cap only for this small surface; city settings stay intact.
      const scale=Math.min(1,size.x*dpr/canvas.width,size.y*dpr/canvas.height,480/canvas.width);
      const w=Math.floor(canvas.width*scale),h=Math.floor(canvas.height*scale);
      if(w<1||h<1)return;
      try{
        r.setRenderTarget(null);r.autoClear=true;r.shadowMap.enabled=false;
        r.setViewport(0,0,w/dpr,h/dpr);r.setScissor(0,0,w/dpr,h/dpr);r.setScissorTest(true);
        r.render(scene,canvasView);
        ctx.drawImage(r.domElement,0,r.domElement.height-h,w,h,0,0,canvas.width,canvas.height);
        // Small directional accents at the actual contact plane, not a
        // full-screen flash or another WebGL rendering pass.
        if(!look.reduced&&impact>.7&&kickAge>=0&&kickAge<98){
          accent.set(bagX,bagY,bagZ-radius).project(canvasView);
          const x=(accent.x+1)*canvas.width*.5,y=(1-accent.y)*canvas.height*.5;
          const v=kickAge/98;ctx.save();ctx.lineCap='round';ctx.lineWidth=2;
          ctx.globalAlpha=(1-v)**2*impact*.75;ctx.strokeStyle='#ffe0b3';
          for(let i=0;i<3;i++){
            const offset=15+v*24,dir=2.59+i*.62;
            ctx.beginPath();ctx.moveTo(x+Math.cos(dir)*offset,y+Math.sin(dir)*offset);
            ctx.lineTo(x+Math.cos(dir)*(offset+9),y+Math.sin(dir)*(offset+9));ctx.stroke();
          }
          ctx.restore();
        }
      }finally{
        r.setRenderTarget(target);r.autoClear=clear;r.shadowMap.enabled=shadows;
        r.setViewport(vp);r.setScissor(clip);r.setScissorTest(clipOn);
      }
    }
    function dispose(){
      if(closed)return;closed=true;
      rig.root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of [].concat(o.material||[]))if(m)materials.add(m);});
      rig.skeleton?.dispose?.();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const x of textures)x.dispose();
    }
    try{paint(W.performance.now(),1000,0,true);}catch(error){dispose();throw error;}
    return {paint,dispose};
  }
  function open({parent,lang='en',light='night',onFinish=()=>{},onExit=()=>{}}={}){
    if(!parent?.append||typeof document==='undefined')return null;
    const w=words[lang]||words.en,M=match(),D=parent.ownerDocument,W=D.defaultView;
    const el=(tag,c,t='')=>{const e=D.createElement(tag);if(c)e.className=c;e.textContent=t;return e;};
    const box=el('section','fair-punch');box.setAttribute('aria-label',w.name);box.lang=lang;box.dataset.fairLight=light==='day'?'day':'night';
    const bar=el('header','fair-punch-head'),mark=el('span','fair-punch-brand','◆'),head=el('div','fair-punch-title');
    head.append(el('p','fair-punch-eyebrow',w.sub),el('h2','',w.name));bar.append(mark,head);
    const count=el('p','fair-punch-round'),best=el('strong','fair-punch-best','0');
    count.append(el('span','',w.best),best);box.append(bar);
    const stage=el('canvas','fair-punch-machine');stage.width=720;stage.height=570;stage.setAttribute('aria-hidden','true');stage.dir='ltr';box.append(stage);
    const instructions=el('p','fair-punch-instructions',w.hint);instructions.dir='auto';count.dir='auto';
    const scoring=el('div','fair-punch-score-line');scoring.append(instructions,count);box.append(scoring);
    instructions.id='midnight-bell-power-instructions';
    const info=el('p','fair-punch-info');info.setAttribute('role','status');info.dir='auto';box.append(info);
    const actions=el('footer','fair-punch-actions'),exit=el('button','fair-punch-exit'),hit=el('button','fair-punch-hit');
    const hitCopy=el('span','fair-punch-hit-copy'),face=el('span','fair-punch-face');
    hitCopy.dir='auto';exit.type=hit.type='button';exit.setAttribute('aria-label',w.leave);exit.title=w.leave;
    hit.setAttribute('aria-describedby',instructions.id);

    // A Blender-rendered physical face behind a crisp, live 270° instrument.
    // Every painted part is decorative so the actual button keeps the native hit target.
    const art=(name,css)=>{const img=el('img',css);img.src='./assets/adventure/fair-controls/'+name+'.webp';
      img.alt='';img.setAttribute('aria-hidden','true');img.draggable=false;return img;};
    const ns='http://www.w3.org/2000/svg';
    const svg=(name,attrs)=>{const o=D.createElementNS(ns,name);
      for(const [k,v] of Object.entries(attrs))o.setAttribute(k,v);return o;};
    const gauge=svg('svg',{class:'fair-punch-gauge',viewBox:'0 0 88 88','aria-hidden':'true',focusable:'false'});
    const dialArc=(kind,pattern,offset=0)=>svg('circle',{class:kind,cx:44,cy:44,r:39,pathLength:100,
      fill:'none','stroke-dasharray':pattern,'stroke-dashoffset':offset,transform:'rotate(135 44 44)'});
    const track=dialArc('fair-punch-track','75 25'),live=dialArc('fair-punch-live','0 100');
    const sweet=dialArc('fair-punch-sweet-ring','7.95 92.05',-51.525);
    const dot=svg('circle',{class:'fair-punch-needle-dot',r:'2.8',cx:'16.42',cy:'71.58'});
    gauge.append(track,sweet,live,dot);
    exit.append(art('boxing-back','fair-punch-back-art'));face.append(art('boxing-power','fair-punch-power-art'),gauge);
    hit.append(face,hitCopy);actions.append(exit,hit);box.append(actions);parent.append(box);
    function setAction(label,state='idle'){
      hitCopy.textContent=label;hit.setAttribute('aria-label',label);hit.title=label;hit.dataset.state=state;
    }
    setAction(w.hit);
    const ctx=stage.getContext('2d');if(!ctx){box.remove();return null;}
    const reduced=!!W.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let actor;try{actor=strengthStage(W,stage,{light,words:w,reduced});}catch(error){box.remove();throw error;}
    let frame=0,closed=false,done=false,total=0,top=0,visibleTop=0,dial=0,last=null,heldAt=null,itemAt=0,stamp=0,backdrop=null,shown=0,pointer=null,key=null;
    const put=(s)=>{info.textContent=s;};
    put(w.try+' 1 / '+TRIES);
    function gradient(x0,y0,x1,y1,stops){const g=ctx.createLinearGradient(x0,y0,x1,y1);for(const [a,c] of stops)g.addColorStop(a,c);return g;}
    function rounded(x,y,ww,h,r,fill,stroke,sw=1){
      ctx.beginPath();ctx.roundRect(x,y,ww,h,r);ctx.fillStyle=fill;ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=sw;ctx.stroke();}
    }
    function oval(x,y,rx,ry,fill){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();}
    function line(x,y,x2,y2,stroke,width=2){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
    function text(s,x,y,font,color,max=280){ctx.textAlign='center';ctx.fillStyle=color;ctx.font=font;ctx.fillText(s,x,y,max);}
    function render(t){
      const age=last?t-itemAt:1000;
      if(last)dial=dialScore(last.score,age,reduced);
      if(actor){actor.paint(t,age,last?last.score/MAX:0,false,dial);return;}
      if(backdrop)ctx.drawImage(backdrop,0,0);else{
      const background=gradient(0,0,0,570,[[0,'#10252c'],[.62,'#18292a'],[1,'#110f0e']]);
      ctx.fillStyle=background;ctx.fillRect(0,0,720,570);
      const glow=ctx.createRadialGradient(360,215,70,360,250,420);
      glow.addColorStop(0,'#e6a85f32');glow.addColorStop(1,'#111d2800');ctx.fillStyle=glow;ctx.fillRect(0,0,720,540);
      // Fallback uses the cabinet silhouette too, not the rejected open stand.
      for(let n=0;n<13;n++){const x=n*56;rounded(x-15,0,92,446,22,gradient(x-15,0,x+76,0,[[0,'#14282a'],[.35,'#263c37'],[1,'#162527']]));}
      ctx.fillStyle=gradient(0,410,0,570,[[0,'#544336'],[1,'#211817']]);ctx.fillRect(0,420,720,150);
      for(let x=-320;x<1100;x+=85)line(360+(x-360)*.22,420,x,570,'#9369434b',2);
      oval(365,509,210,37,'#040909a8');rounded(217,457,328,58,22,'#d49129','#fbc339',4);
      rounded(209,445,313,32,15,'#342b25','#ffcf41',5);
      rounded(220,130,126,339,28,gradient(220,140,350,430,[[0,'#fddb57'],[.44,'#cf7d16'],[1,'#a95d0f']]),'#fff276',5);
      oval(281,320,49,95,'#191b20');oval(281,319,44,90,'#32312e');
      rounded(248,294,67,40,6,'#1e1513','#b77c2a',2);
      rounded(219,74,241,113,42,gradient(218,74,460,183,[[0,'#ffd249'],[.54,'#f7a918'],[1,'#a95815']]),'#fce365',4);
      oval(349,169,104,29,'#18181a');
      text(w.name.toLocaleUpperCase(lang),337,125,'900 19px system-ui','#3a2411',187);
      // Cache the scenery once; only the bag, score and glove move.
      backdrop=D.createElement('canvas');backdrop.width=stage.width;backdrop.height=stage.height;
      backdrop.getContext('2d').drawImage(stage,0,0);
      }
      text(String(dial||0).padStart(4,'0'),281,320,'700 20px ui-monospace,monospace','#f36e51');
      const elapsed=last?Math.max(0,t-itemAt):1000,response=pearResponse(elapsed,last?last.score/MAX:0,reduced);
      const swing=-response.angle,fold=response.press*18;
      const ring=last?.score>=WIN&&elapsed>CONTACT+50&&elapsed<730;
      ctx.save();ctx.translate(442,192);if(ring&&!reduced)ctx.rotate(Math.sin(elapsed/19)*.18);
      if(ring){ctx.shadowColor='#ffd68a';ctx.shadowBlur=16;}
      ctx.beginPath();ctx.moveTo(-19,17);ctx.quadraticCurveTo(-11,9,-12,-1);
      ctx.bezierCurveTo(-10,-22,11,-23,13,-1);ctx.quadraticCurveTo(13,9,19,17);ctx.closePath();
      ctx.fillStyle=gradient(-20,-20,20,19,[[0,'#9e644b'],[.45,'#ffe3a5'],[1,'#986344']]);ctx.fill();
      oval(0,17,20,4,'#f0c489');oval(0,22,4,4,'#9f6d47');ctx.restore();
      ctx.save();ctx.translate(356,178);ctx.rotate(swing);
      line(0,-7,0,28,'#dbb77d',8);
      ctx.beginPath();ctx.moveTo(-11,23);ctx.bezierCurveTo(-13,51,-53+fold,65,-50+fold,106);
      ctx.bezierCurveTo(-49+fold,153,52,153,49,105);ctx.bezierCurveTo(48,68,14,51,11,23);ctx.closePath();
      ctx.fillStyle=gradient(-49,50,57,135,[[0,'#d07863'],[.34,'#b64c43'],[.66,'#8e3337'],[1,'#391d29']]);ctx.fill();ctx.strokeStyle='#542630';ctx.lineWidth=3;ctx.stroke();
      ctx.beginPath();ctx.moveTo(2,28);ctx.bezierCurveTo(8,72,37,88,29,111);ctx.quadraticCurveTo(19,134,0,137);
      ctx.setLineDash([3,5]);ctx.lineWidth=2;ctx.strokeStyle='#f2b783';ctx.stroke();ctx.setLineDash([]);
      ctx.restore();
      if(last&&elapsed>70&&elapsed<720){
        const progress=reduced?1:ease((elapsed-270)/130)*(1-ease((elapsed-440)/210)),x=540-progress*113,y=490-progress*212;
        ctx.save();ctx.translate(x,y);ctx.rotate(-.45);
        const glove=gradient(-45,-55,46,35,[[0,'#f3bc70'],[.3,'#a45b3a'],[1,'#45252a']]);
        rounded(-48,-45,96,83,35,glove,'#ffe5ac',3);rounded(-12,14,71,38,14,glove,'#c08758',3);
        line(27,14,47,41,'#f3c480',2);ctx.restore();
        if(!reduced&&elapsed>CONTACT&&elapsed<CONTACT+115){
          ctx.save();ctx.globalAlpha=1-(elapsed-CONTACT)/115;
          for(let n=0;n<8;n++){const a=n*Math.PI/4,b=25+elapsed/8;line(358+Math.cos(a)*b,317+Math.sin(a)*b,358+Math.cos(a)*(b+19),317+Math.sin(a)*(b+19),'#ffd78e',3);}
          ctx.restore();
        }
      }
      const tier=last&&elapsed>=CONTACT&&elapsed<735?last.score:null;
      if(tier!==null){
        rounded(244,200,222,41,12,'#132a2ceb','#f5ce8e',1.6);
        text('+'+tier,355,229,'900 25px system-ui','#fff0ba');
      }

    }
    const meterAt=n=>{
      shown=n;box.style.setProperty('--punch-phase',String(n));
      const a=(135+n*270)*Math.PI/180;
      live.setAttribute('stroke-dasharray',(n*75)+' 100');
      dot.setAttribute('cx',(44+39*Math.cos(a)).toFixed(2));
      dot.setAttribute('cy',(44+39*Math.sin(a)).toFixed(2));
    };
    function update(t){
      if(closed)return;
      if(last&&!last.sounded&&t-itemAt>=CONTACT){
        last.sounded=true;visibleTop=top;best.textContent=String(visibleTop);
        put((last.score>=WIN?w.perfect:last.score>650?w.good:w.miss)+' · '+last.score);
        dial=dialScore(last.score,t-itemAt,reduced);
        if(t-itemAt<CONTACT+58)actor?.paint(t,t-itemAt,last.score/MAX,true,dial);
        if(t-itemAt<CONTACT+130){
          try{
            const audio=W.app?.audio,strength=last.score/MAX;
            // Hosted game samples, one layer for the thump and one for leather.
            if(!audio?.playSample?.('body-2',.25+strength*.44,.94+strength*.045,0,2450))
              audio?.hit?.({receiver:'heavy',kind:'body',closingSpeed:1+7*strength,power:strength});
            audio?.playSample?.('pad',strength*.29,1.06,0,6100);
            if(last.score>=WIN)audio?.playSample?.('bell',.28,1.08,.051,3300);
          }catch{}
        }
      }
      if(last&&t-itemAt>SETTLED){
        // Return the bag and camera to rest even if the final display frame
        // falls between render ticks.
        dial=last.score;actor?.paint(t,SETTLED,0,true,dial);
        if(last.done){
          if(!done){done=true;const result=M.result();put(w.done+' · '+(result.won?w.win:w.lose)+' · '+result.score);
            hit.disabled=false;setAction(w.finish,'done');onFinish(result);}
        }else{
          last=null;meterAt(0);hit.disabled=false;setAction(w.hit);put(w.try+' '+(total+1)+' / '+TRIES);
        }
      }
      if(heldAt!==null&&!last)meterAt(needle(Math.max(0,t-heldAt)));
      if(t-stamp>(reduced?29:15)){stamp=t;render(t);}
      if(!done&&(last||heldAt!==null))frame=W.requestAnimationFrame(update);
    }
    function schedule(){W.cancelAnimationFrame(frame);frame=W.requestAnimationFrame(update);}
    function begin(){
      if(closed||done||last||heldAt!==null)return false;
      heldAt=W.performance.now();dial=0;meterAt(0);setAction(w.held,'held');schedule();return true;
    }
    function release(){
      if(heldAt===null||closed)return;
      // Score the visible meter, not hidden clock progress during a delayed frame.
      const n=shown;heldAt=null;itemAt=W.performance.now();
      last={...M.strike(n),needle:n};total=last.total;top=last.best;
      hit.disabled=true;setAction(w.hit,'strike');
      schedule();
    }
    function cancel(){
      if(heldAt===null)return;
      heldAt=null;pointer=key=null;meterAt(0);setAction(w.hit);W.cancelAnimationFrame(frame);
    }
    function reset(announce){
      if(closed)return;closed=true;W.cancelAnimationFrame(frame);W.removeEventListener('blur',cancel);actor?.dispose();box.remove();
      if(announce)onExit();
    }
    exit.addEventListener('click',()=>reset(true));
    hit.onpointerdown=e=>{if(e.button!==0||!begin())return;e.preventDefault();pointer=e.pointerId;hit.setPointerCapture?.(pointer);};
    hit.onpointerup=e=>{if(e.pointerId!==pointer)return;e.preventDefault();pointer=null;release();};
    hit.onpointercancel=e=>{if(e.pointerId===pointer)cancel();};
    hit.onlostpointercapture=e=>{if(e.pointerId===pointer)cancel();};
    hit.onkeydown=e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat&&begin()){e.preventDefault();key=e.key;}};
    hit.onkeyup=e=>{if(e.key===key){e.preventDefault();key=null;release();}};
    hit.onclick=e=>{if(done){reset(true);return;}if(e.detail===0&&pointer===null&&key===null){if(heldAt===null)begin();else release();}};
    W.addEventListener('blur',cancel);if(!actor)render(W.performance.now());hit.focus({preventScroll:true});
    return {dispose:()=>reset(false),element:box};
  }
  return {open,strengthStage,match,needle,points,pearResponse,boxerStep,dialScore,CONTACT,SETTLED,WIN,MAX,TRIES,PERIOD,ID};
});
