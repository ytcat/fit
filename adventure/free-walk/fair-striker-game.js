/* Fictional Fair High Striker. Fee and settlement stay in FairArcadeEntry. */
(function(root,factory){
 const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api;else root.FairStrikerGame=api;
})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const ID='high-striker', MAX=1500, WIN=1000, TRIES=3, PEAK=1050, FADE=1100;
 const PRIZE_HEIGHT=196, BELL_HEIGHT=262;
 const tower=score=>score<=WIN?(score/WIN)*PRIZE_HEIGHT:PRIZE_HEIGHT+(score-WIN)/(MAX-WIN)*(BELL_HEIGHT-PRIZE_HEIGHT);
 const clamp=x=>Math.max(0,Math.min(1,x));
 const strength=ms=>clamp(ms<=PEAK?ms/PEAK:1-(ms-PEAK)/FADE);
 const score=ms=>{const p=strength(ms);return p>=.95?MAX:Math.round(MAX*Math.pow(p,1.44));};
 function match(){
  let tries=0,best=0;
  return {strike(ms){
   if(tries===TRIES||!Number.isFinite(ms)||ms<0)return null;
   const points=score(ms);tries++;best=Math.max(best,points);
   return {id:ID,score:points,tries,best,ring:points>=1475,done:tries===TRIES};
  },result(){return tries===TRIES?{id:ID,score:best,tries,won:best>=WIN}:null;}};
 }
 const words={
  en:{name:'High Striker',eyebrow:'FAIR • HAMMER CHALLENGE',back:'Back to fair',hit:'Hold, then release',charge:'Release to swing',help:'Hold to build power, then release. 1,000 wins; the bell is a bonus.',best:'Best',attempt:(a,b)=>'Swing '+a+' / '+b,ready:'Ready',miss:'Below the prize line',good:'Above the prize line!',bell:'You rang the bell!',result:'Round complete',power:'Swing power'},
  he:{name:'מבחן הפטיש',eyebrow:'יריד • אתגר הפטיש',back:'חזרה ליריד',hit:'החזיקו ושחררו',charge:'שחררו כדי להכות',help:'החזיקו כדי לצבור כוח ושחררו. מ־1,000 נקודות זוכים; הפעמון הוא בונוס.',best:'שיא',attempt:(a,b)=>'מכה '+a+' מתוך '+b,ready:'מוכנים',miss:'לא הגעתם לקו הפרס',good:'עברתם את קו הפרס!',bell:'צלצלתם בפעמון!',result:'הסיבוב הסתיים',power:'עוצמת המכה'},
  ru:{name:'Силомер с молотом',eyebrow:'ЯРМАРКА • УДАР МОЛОТОМ',back:'На ярмарку',hit:'Удерживайте, затем отпустите',charge:'Отпустите для удара',help:'Удерживайте для силы, затем отпустите. Приз с 1 000 очков; колокол — бонус.',best:'Рекорд',attempt:(a,b)=>'Удар '+a+' / '+b,ready:'Готово',miss:'Ниже призовой отметки',good:'Призовая отметка пройдена!',bell:'Колокол зазвонил!',result:'Раунд завершён',power:'Сила удара'}
 };
 const ART=`<svg viewBox="0 0 560 450" focusable="false" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
 <defs>
  <linearGradient id="strike-bg" x2="0" y2="1"><stop stop-color="#13232d"/><stop offset="1" stop-color="#40352e"/></linearGradient>
  <linearGradient id="strike-board"><stop stop-color="#774330"/><stop offset=".23" stop-color="#ac6f43"/><stop offset=".77" stop-color="#8a5035"/><stop offset="1" stop-color="#593325"/></linearGradient>
  <linearGradient id="strike-gold" x2="0" y2="1"><stop stop-color="#ffe2a0"/><stop offset=".55" stop-color="#c18a43"/><stop offset="1" stop-color="#8b5329"/></linearGradient>
  <linearGradient id="strike-iron" x2="0" y2="1"><stop stop-color="#a2bbb6"/><stop offset=".4" stop-color="#516662"/><stop offset="1" stop-color="#324544"/></linearGradient>
 </defs>
 <rect width="560" height="450" rx="22" fill="url(#strike-bg)"/>
 <g stroke="#99714e" stroke-width="1" opacity=".24"><path d="M0 377h560M0 402h560M0 434h560 M68 377l-59 73m115-73-34 73m103-73-18 73m87-73v73m78-73 14 73m55-73 34 73m21-73 88 73"/></g>
 <path d="M0 36q130 47 270 12t290-12" fill="none" stroke="#79644f" stroke-width="2"/>
 <g fill="#ffbf70"><circle cx="37" cy="48" r="4"/><circle cx="94" cy="59" r="5"/><circle cx="160" cy="64" r="5"/><circle cx="404" cy="52" r="5"/><circle cx="470" cy="49" r="5"/><circle cx="524" cy="43" r="4"/></g>
 <ellipse cx="262" cy="414" rx="165" ry="16" fill="#0b1012" opacity=".6"/>
 <path d="M209 370V109l15-38h85l16 38v261Z" fill="#301e1b" stroke="#c08755" stroke-width="3"/>
 <path d="M183 374V108l16-37h91l17 37v266Z" fill="url(#strike-board)" stroke="#c89865" stroke-width="3"/>
 <path d="M206 113h78v259h-78z" fill="#192924" stroke="#e0a76b" stroke-width="3"/>
 <path d="M219 129v218m35-218v218" stroke="#997444" stroke-width="3"/>
 <path d="M222 355V129h8v226z" fill="#111c21"/>
 <path d="M283 111v44h-29v-44z" fill="#d39c51" opacity=".42"/>
 <path d="M250 155h53" stroke="#ffe69c" stroke-width="3" stroke-dasharray="5 3"/>
 <g stroke="#d4a870"><path d="M265 128h16m-16 16h12m-12 17h12m-12 17h12m-12 18h16m-16 18h12m-12 18h12m-12 18h12m-12 18h16m-16 18h12m-12 18h12m-12 18h12m-12 19h16"/></g>
 <g fill="#f2d4aa" font-family="system-ui" font-size="16" font-weight="700"><text x="315" y="100">1,500</text><text x="315" y="160" fill="#ffe69c">1,000</text><text x="316" y="347">0</text></g>
 <g data-strike-bell><path d="M213 89q8-5 10-22t21-23q19 5 21 23t10 22z" fill="url(#strike-gold)" stroke="#e4b67b" stroke-width="3"/><ellipse cx="244" cy="89" rx="31" ry="6.5" fill="#a16c3f"/><circle cx="244" cy="95" r="6" fill="#deaa65"/></g>
 <g data-strike-puck><rect x="214" y="345" width="36" height="13" rx="5" fill="url(#strike-iron)" stroke="#b0c8bd" stroke-width="2"/><path d="M215 351h34" stroke="#324443"/></g>
 <path d="M162 375h156l19 29-8 11H156l-8-11z" fill="#403a36" stroke="#a27c58" stroke-width="3"/>
 <ellipse cx="233" cy="385" rx="44" ry="13" fill="#64413c" stroke="#e1ac78" stroke-width="3"/>
 <ellipse cx="233" cy="383" rx="35" ry="8" fill="#9a4e40"/>
 <g data-strike-hammer>
  <path d="M347 405l28-4-70-119-12 5z" fill="#a97c49" stroke="#392922" stroke-width="3"/>
  <path d="M350 403l24-3-18-27-19 8z" fill="#402d25"/>
  <path d="M264 275l46-25 26 40-46 25-24-8-12-20z" fill="url(#strike-iron)" stroke="#2c3534" stroke-width="3"/>
  <path d="M255 284l44-25 10 16-43 25z" fill="#a8bcb9" opacity=".7"/>
  <path d="M290 315l46-25-7-10-47 24z" fill="#3c5050"/>
 </g>
 </svg>`;
 // This is a stock game rig and a disposable scene on the existing city renderer.
 // No second WebGL context, no downloads, and no mutations to street/player assets.
 function strikerStage(W,canvas){
  const T=W.THREE,e=W.app?.engine,r=e?.renderer,data=e?.roster?.data||e?.arena?.data;
  if(!T||!r||!data||!W.LionCoach||r.getContext().isContextLost())return null;
  const ctx=canvas.getContext('2d'),scene=new T.Scene(),rig=new W.LionCoach(data,{species:'lion'}),V=(...a)=>new T.Vector3(...a);
  const materials=new Set(),geometries=new Set(),vport=new T.Vector4(),scissor=new T.Vector4(),size=new T.Vector2();
  scene.name='High Striker • training rig';scene.background=new T.Color(0x182333);scene.add(rig.root);
  const camera=new T.PerspectiveCamera(37,canvas.width/canvas.height,.1,24);
  camera.position.set(-3.48,2.68,5.62);camera.lookAt(.52,1.67,.51);
  const mat=(color,roughness=.72,metalness=0,emissive=0)=>{let m=new T.MeshStandardMaterial({color,roughness,metalness,emissive});materials.add(m);return m;};
  const teal=mat(0x16404c),dark=mat(0x101e27),red=mat(0xa33233),deep=mat(0x671d29),gold=mat(0xe6b866,.38,.42),line=mat(0xc9a06a),wood=mat(0x74452e),deck=mat(0x413635),trim=mat(0x27202b),ivory=mat(0xffd47a,.42,.18,0x735723),metal=mat(0x96b8b5,.43,.26);
  const mesh=(g,m,x,y,z,parent=scene)=>{geometries.add(g);const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;};
  const box=(a,b,c,m,x,y,z,parent)=>mesh(new T.BoxGeometry(a,b,c),m,x,y,z,parent);
  const cyl=(a,b,h,n,m,x,y,z,parent)=>mesh(new T.CylinderGeometry(a,b,h,n),m,x,y,z,parent);
  const light=new T.DirectionalLight(0xffead3,1.5),rim=new T.DirectionalLight(0x97cdff,.53);
  light.position.set(3,6,4);rim.position.set(-3,4,-2);scene.add(light,rim,new T.HemisphereLight(0xffefd8,0x563f58,.83));
  box(12,.12,11,deck,0,-.07,0);
  for(let i=-10;i<11;i++)box(.01,.002,11,trim,i*.31,.0,0);
  box(6,3.5,.16,teal,0,1.75,-1.74);box(6,.09,.21,gold,0,2.82,-1.65);
  for(let i=-5;i<=5;i++){box(.14,3.45,.055,i%2?deep:dark,i*.53,1.73,-1.64);const bulb=mesh(new T.SphereGeometry(.046,8,6),ivory,i*.52,2.86,-1.56);bulb.scale.z=.5;}
  // Physical red enamel tower, raised gold rails, ticks, polished decorative cap.
  const tower=new T.Group();tower.position.set(.76,0,1.59);scene.add(tower);
  box(.76,.16,.68,deep,0,.08,0,tower);box(.60,.08,.57,gold,0,.17,0,tower);
  box(.505,2.81,.24,red,0,1.61,0,tower);box(.328,2.48,.055,dark,0,1.65,.145,tower);
  for(const x of [-.202,.202]){box(.049,2.55,.072,gold,x,1.64,.15,tower);box(.026,2.49,.035,metal,x* .39,1.65,.187,tower);}
  box(.585,.145,.29,deep,0,2.99,0,tower);box(.623,.068,.32,gold,0,3.077,0,tower);
  cyl(.089,.175,.18,16,gold,0,3.204,.04,tower);cyl(.167,.195,.046,16,gold,0,3.104,.04,tower);
  const y0=.39,y1=2.952,prizeY=y0+(y1-y0)*PRIZE_HEIGHT/BELL_HEIGHT;
  for(let i=0;i<=10;i++)box(i%5?.083:.126,.009,.022,line,.13,y0+(y1-y0)*i/10,.185,tower);
  box(.44,.025,.039,ivory,0,prizeY,.19,tower);
  const marker=mesh(new T.OctahedronGeometry(.075),ivory,.28,prizeY,.20,tower);marker.scale.y=.82;
  const puck=box(.143,.088,.087,metal,-.01,y0,.224,tower);
  // Mallet assembly stays in two solved hands and touches the middle of the pad.
  const mallet=new T.Group();scene.add(mallet);
  cyl(.027,.027,.96,12,wood,0,.265,0,mallet);
  cyl(.036,.036,.39,12,dark,0,.027,0,mallet);
  for(const y of [-.167,.224,.571])cyl(.044,.044,.023,12,gold,0,y,0,mallet);
  const hammer=cyl(.14,.14,.35,16,deep,0,.731,0,mallet);hammer.rotation.z=Math.PI/2;
  for(const x of [-.175,.175]){const cap=cyl(.145,.145,.043,16,gold,x,.731,0,mallet);cap.rotation.z=Math.PI/2;}
  const padX=.065,padZ=.82;
  box(.74,.14,.66,dark,padX,.071,padZ);
  cyl(.205,.239,.071,24,red,padX,.169,padZ);cyl(.177,.198,.023,24,gold,padX,.208,padZ);
  const pad=cyl(.165,.165,.024,24,deep,padX,.227,padZ);
  const smooth=x=>{let a=clamp(x);return a*a*(3-2*a);},axis=V(0,1,0);
  const ready=[V(.035,1.19,.52),V(.74,.48,.30)],wind=[V(.21,1.55,.41),V(.65,.75,-.13)],hit=[V(.065,1.103,.56),V(0,-.938,.357)];
  const pose=(from,to,m)=>[from[0].clone().lerp(to[0],m),from[1].clone().lerp(to[1],m).normalize()];
  const grips=[['L',.025,-1],['R',-.15,1]],gaps=[];
  function move(t,age,charge){
   let p;
   if(age<0)p=pose(ready,wind,smooth(charge));
   else if(age<=200)p=pose(wind,hit,smooth(age/200));
   else if(age<265)p=pose(hit,hit,0);
   else p=pose(hit,ready,smooth((age-265)/380));
   rig.update(age>=0&&age<550?.20+Math.sin(Math.PI*smooth(age/550))*.22:t/1000,age>=0&&age<550?'cross':'guard','one_two',{simulationTime:t/1000,keepFaceClear:true,advance:0,recoil:0,contactDrive:0});
   mallet.position.copy(p[0]);mallet.quaternion.setFromUnitVectors(axis,p[1]);mallet.updateMatrixWorld(true);
   for(let i=0;i<grips.length;i++){
    const [side,y,sign]=grips[i],j=rig.joints,palm=V(-sign,-.4,.2),pole=V(sign*.78,-.64,-.12);
    const destination=rig.root.worldToLocal(mallet.localToWorld(V(0,y,0)));
    const aim=destination.clone().add(V(sign*.10,.085,-.055));
    let actual;
    // Invert the hand's fixed anatomical wrist-to-palm offset without breaking either wrist.
    for(let n=0;n<6;n++){
     rig.solve(j['arm'+side],j['elbow'+side],j['hand'+side],aim,pole);
     rig.orientGlove(side,.9,palm);rig.root.updateMatrixWorld(true);
     actual=rig.root.worldToLocal(j['hand'+side].localToWorld(V(0,-.111,.016)));
     aim.addScaledVector(destination.clone().sub(actual),.83);
    }
    gaps[i]=destination.distanceTo(actual);
   }
  }
  let disposed=false,lastPaint=-200,wasRest=false;
  const point=V(0,0,0),bounds=new T.Box3();
  function paint(t,age=-1,charge=0,lift=0,force=false){
   if(disposed||r.getContext().isContextLost())return;
   const rest=(age<0&&charge===0)||age>=645;
   if(!force&&((rest&&wasRest)||(t-lastPaint<36)))return;
   lastPaint=t;wasRest=rest;
   move(t,age,charge);
   puck.position.y=y0+(y1-y0)*clamp(lift/BELL_HEIGHT);
   pad.scale.y=age>=200&&age<315?1-.30*Math.sin((age-200)/115*Math.PI):1;
   const vp=r.getViewport(vport),sc=r.getScissor(scissor),scOn=r.getScissorTest(),target=r.getRenderTarget(),shadow=r.shadowMap.enabled,clear=r.autoClear,dpr=r.getPixelRatio();
   r.getSize(size);const scale=Math.min(1,size.x*dpr/canvas.width,size.y*dpr/canvas.height,480/canvas.width);
   const w=Math.floor(canvas.width*scale),h=Math.floor(canvas.height*scale);if(w<1||h<1)return;
   try{
    r.setRenderTarget(null);r.autoClear=true;r.shadowMap.enabled=false;
    r.setViewport(0,0,w/dpr,h/dpr);r.setScissor(0,0,w/dpr,h/dpr);r.setScissorTest(true);r.render(scene,camera);
    ctx.drawImage(r.domElement,0,r.domElement.height-h,w,h,0,0,canvas.width,canvas.height);
    ctx.font='800 23px system-ui';ctx.textBaseline='middle';ctx.lineWidth=5;
    for(const [y,title,color] of [[y1,'1,500','#f5d9ad'],[prizeY,'1,000','#fff4a3'],[y0,'0','#d7cbb9']]){
     point.set(.31,y,.21);tower.localToWorld(point);point.project(camera);
     const x=(point.x*.5+.5)*canvas.width+7,b=(.5-point.y*.5)*canvas.height;
     ctx.strokeStyle='#17232f';ctx.strokeText(title,x,b);ctx.fillStyle=color;ctx.fillText(title,x,b);
    }
   }finally{
    r.setRenderTarget(target);r.autoClear=clear;r.shadowMap.enabled=shadow;r.setViewport(vp);r.setScissor(sc);r.setScissorTest(scOn);
   }
  }
  function dispose(){
   if(disposed)return;disposed=true;
   rig.root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of [].concat(o.material||[]))if(m)materials.add(m);});
   rig.skeleton?.dispose?.();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();
  }
  try{paint(W.performance.now(),-1,0,0,true);}catch(error){dispose();throw error;}
  return {paint,dispose,measure(){scene.updateMatrixWorld(true);bounds.setFromObject(hammer);return {gaps:[...gaps],hammerMin:bounds.min.toArray(),hammerMax:bounds.max.toArray(),padTop:.239,pad:[padX,padZ],puckY:puck.position.y,prizeY,maxY:y1,cam:camera};}};
 }
 function open({parent,lang='en',onFinish=()=>{},onExit=()=>{}}={}){
  if(!parent?.ownerDocument)return null;
  const D=parent.ownerDocument,W=D.defaultView,w=words[lang]||words.en, model=match(), reduced=W.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const el=(tag,cls,s='')=>{const e=D.createElement(tag);e.className=cls;e.textContent=s;e.dir='auto';return e;};
  const board=el('section','fair-striker');board.lang=lang;board.setAttribute('aria-label',w.name);
  const head=el('header','fair-striker-head'),title=el('div','');
  title.append(el('small','',w.eyebrow),el('h2','',w.name));
  const best=el('strong','fair-striker-best',w.best+' · 0');head.append(title,best);
  const stage=el('div','fair-striker-stage');stage.innerHTML=ART;
  const puck=stage.querySelector('[data-strike-puck]'),hammer=stage.querySelector('[data-strike-hammer]'),bell=stage.querySelector('[data-strike-bell]');
  const hint=el('p','fair-striker-hint',w.help),bubble=el('p','fair-striker-feedback',w.attempt(1,TRIES)+' · '+w.ready);
  bubble.setAttribute('role','status');
  const meter=el('div','fair-striker-meter');meter.setAttribute('role','meter');meter.setAttribute('aria-label',w.power);
  meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax','100');meter.setAttribute('aria-valuenow','0');
  const fill=el('div','fair-striker-charge');meter.append(fill);
  const actions=el('footer','fair-striker-actions'), back=el('button','fair-striker-back',w.back), hit=el('button','fair-striker-hit',w.hit);
  back.type=hit.type='button';actions.append(back,hit);board.append(head,stage,hint,meter,bubble,actions);parent.append(board);
  const canvas=el('canvas','fair-striker-view');canvas.width=720;canvas.height=600;canvas.setAttribute('aria-hidden','true');stage.prepend(canvas);
  let actor=null;try{actor=strikerStage(W,canvas);}catch{/* retain same playability on unsupported or lost context */}
  if(actor)stage.dataset.rig='on';else canvas.remove();
  let charging=null,id=null,key=null,strike=null,frame=0,finished=false,disposed=false,latest=null;
  const now=()=>W.performance.now();
  const displayPower=n=>{fill.style.transform='scaleX('+n+')';meter.setAttribute('aria-valuenow',String(Math.round(n*100)));};
  function paint(t){
   if(disposed)return;
   if(charging!==null){
    const p=strength(t-charging);displayPower(p);actor?.paint(t,-1,p,0);
    hammer.setAttribute('transform',`rotate(${reduced?0:-49*p} 361 398)`);
   }else if(strike){
    const d=t-strike.at, flight=Math.max(0,d-200), target=strike.ring?BELL_HEIGHT:tower(strike.score),
      peak=reduced?target:target*Math.sin(Math.min(flight/300,1)*Math.PI/2)*Math.exp(-Math.max(0,d-680)/390);
    actor?.paint(t,reduced?(d<200?200:645):d,0,d<200?0:peak);
    puck.setAttribute('transform',`translate(0 ${-peak})`);
    hammer.setAttribute('transform',`rotate(${reduced?0:24*Math.sin(Math.min(d,390)/390*Math.PI)} 361 398)`);
    bell.style.filter=strike.ring&&d>380&&d<760?'brightness(1.45)':'';
    if(d>=850){
     latest=strike;strike=null;hammer.removeAttribute('transform');
     if(latest.done&&!finished){
      actor?.paint(t,850,0,tower(latest.best),true);
      finished=true;hit.disabled=true;actions.hidden=true;
      puck.setAttribute('transform',`translate(0 ${-tower(latest.best)})`);bell.style.filter=latest.best>=1475?'brightness(1.25)':'';
      bubble.textContent=w.result+' · '+w.best+': '+latest.best;
      onFinish(model.result());
     }else{puck.setAttribute('transform','translate(0 0)');actor?.paint(t,-1,0,0,true);hit.disabled=false;}
     return;
    }
   }
   if(charging!==null||strike)frame=W.requestAnimationFrame(paint);
  }
  function begin(stamp=now()){
   if(disposed||finished||strike||charging!==null)return false;
   charging=stamp;hit.textContent=w.charge;displayPower(0);
   W.cancelAnimationFrame(frame);frame=W.requestAnimationFrame(paint);return true;
  }
  function release(stamp=now()){
   if(charging===null||disposed)return false;
   const ms=Math.max(0,stamp-charging);charging=null;
   const v=model.strike(ms);if(!v)return false;
   strike={...v,at:now()};hit.textContent=w.hit;hit.disabled=true;
   best.textContent=w.best+' · '+v.best;
   bubble.textContent=w.attempt(v.tries,TRIES)+' · '+v.score+' · '+(v.ring?w.bell:v.score>=WIN?w.good:w.miss);
   displayPower(strength(ms));W.cancelAnimationFrame(frame);frame=W.requestAnimationFrame(paint);return true;
  }
  function cancel(){
   charging=null;id=key=null;displayPower(0);hammer.removeAttribute('transform');hit.textContent=w.hit;if(!strike&&!finished)actor?.paint(now(),-1,0,0,true);
  }
  function dispose(){
   if(disposed)return;disposed=true;W.cancelAnimationFrame(frame);W.removeEventListener('blur',cancel);actor?.dispose();board.remove();
  }
  function exit(){if(disposed)return;dispose();onExit();}
  // A real held pointer or physical key charges; accessibility click is a two-press alternative.
  hit.onpointerdown=e=>{if(e.button!==0||!begin(e.timeStamp))return;e.preventDefault();id=e.pointerId;hit.setPointerCapture?.(id);};
  hit.onpointerup=e=>{if(id!==e.pointerId)return;e.preventDefault();id=null;release(e.timeStamp);};
  hit.onpointercancel=e=>{if(id===e.pointerId)cancel();};
  hit.onlostpointercapture=e=>{if(id===e.pointerId)cancel();};
  hit.onkeydown=e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();if(begin(e.timeStamp))key=e.key;}};
  hit.onkeyup=e=>{if(key===e.key){e.preventDefault();key=null;release(e.timeStamp);}};
  hit.onclick=e=>{if(e.detail===0&&!key&&id===null){if(charging===null)begin();else release();}};
  back.onclick=exit;W.addEventListener('blur',cancel);hit.focus({preventScroll:true});
  return {dispose,exit,snapshot:()=>({charging:charging!==null,points:latest?.score??null,busy:!!strike,finished,result:model.result()})};
 }
 return {ID,MAX,WIN,TRIES,PEAK,strength,score,tower,match,open,strikerStage};
});
