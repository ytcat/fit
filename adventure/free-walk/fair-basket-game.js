/* Three-basket skill booth. Payment belongs to the caller, never this module. */
(() => {
 'use strict';
 const ID='basket-toss',LIMIT=5,G=9.81,R=.155,ANGLE=-.19;
 const targets=[
   {id:'I',x:1.45,z:4.55,y:1.22,color:'#e7ad65'},
   {id:'II',x:0,z:6.12,y:1.54,color:'#51c8bf'},
   {id:'III',x:-1.51,z:7.75,y:1.86,color:'#d799bd'}
 ];
 const radius=.46;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), lerp=(a,b,t)=>a+(b-a)*t;
 const normal={y:Math.cos(ANGLE),z:Math.sin(ANGLE)};
 const origin={x:0,y:.91,z:0};
 function launch(aim,pull){
   // From behind the throw line, screen-right is negative world X.
   const side=-clamp(aim,-1,1)*2.32,p=clamp(pull,0,1),flight=lerp(.91,1.43,p),range=lerp(3.55,9.14,p);
   const reference=lerp(1.01,1.98,p);
   return {x:side/flight,y:(reference-origin.y+.5*G*flight*flight)/flight,z:range/flight};
 }
 const at=(v,t)=>({x:origin.x+v.x*t,y:origin.y+v.y*t-.5*G*t*t,z:origin.z+v.z*t});
 const plane=(p,q)=>(p.y-q.y)*normal.y+(p.z-q.z)*normal.z;
 function crossing(v,q){
   const a=-.5*G*normal.y,b=v.y*normal.y+v.z*normal.z,c=plane(origin,q)-R*.28;
   const d=b*b-4*a*c;if(d<0)return null;
   const t=(-b-Math.sqrt(d))/(2*a);if(!(t>0)||2*a*t+b>=0)return null;
   const p=at(v,t), s=(p.z-q.z)*normal.y-(p.y-q.y)*normal.z;
   return {t,p,radial:Math.hypot(p.x-q.x,s)};
 }
 function inspect(v){
   const falls=targets.map(q=>({q,event:crossing(v,q)})).filter(x=>x.event).sort((a,b)=>a.event.t-b.event.t);
   for(const {q,event} of falls) {
     if(event.radial<radius-R*.94){
       // The opening alone does not score: continue the same arc to the
       // padded catch floor and require the ball to remain inside the taper.
       const retained=at(v,event.t+.048),dy=retained.y-q.y,dz=retained.z-q.z;
       const inside=Math.hypot(retained.x-q.x,dz*normal.y-dy*normal.z)<radius+R*.1;
       if(inside&&plane(retained,q)<-.11)return {kind:'basket',target:q.id,t:event.t+.048,p:retained};
     }
     if(event.radial<=radius+R*.59)return {kind:'rim',target:q.id,t:event.t,p:event.p};
   }
   const t=(v.y+Math.sqrt(v.y*v.y+2*G*(origin.y-R)))/G;
   return {kind:'floor',t,p:at(v,t)};
 }
 function next(state,shot){
   if(state.throws>=LIMIT||state.hits.length===3)return state;
   const hits=state.hits.slice();if(shot.kind==='basket'&&!hits.includes(shot.target))hits.push(shot.target);
   return {throws:state.throws+1,hits};
 }
 const labels={
  en:{sign:'BASKET TOSS',title:'Three Basket Toss',kicker:'MIDNIGHT FAIR',help:'Pull back to set power • Drag sideways to aim • Release to throw',meter:'Throw power',count:'Balls',goal:'Land one in each basket',exit:'Leave booth',shoot:'Throw',short:'Short or wide. Try a different arc.',rim:'Off the rim!',hit:'Basket!',again:'Already marked. Aim at another.',win:'All three baskets!',done:'Round complete',close:'Back to the fair',browser:'This browser could not open the 3D booth.'},
  he:{sign:'קליעה לסלים',title:'קליעה לשלושה סלים',kicker:'יריד חצות',help:'משכו לאחור לעוצמה • הזיזו לצדדים לכיוון • שחררו לזריקה',meter:'עוצמת זריקה',count:'כדורים',goal:'קלעו פעם אחת לכל סל',exit:'יציאה מהביתן',shoot:'זריקה',short:'לא נכנס. נסו קשת אחרת.',rim:'פגע בשפה!',hit:'סל!',again:'כבר קלעתם לסל הזה. כוונו לסל אחר.',win:'קלעתם לכל שלושת הסלים!',done:'הסיבוב נגמר',close:'חזרה ליריד',browser:'הדפדפן לא הצליח לפתוח את הביתן בתלת־ממד.'},
  ru:{sign:'ТРИ КОРЗИНЫ',title:'Три корзины',kicker:'ПОЛУНОЧНАЯ ЯРМАРКА',help:'Потяните назад для силы • Двигайте вбок для прицела • Отпустите',meter:'Сила броска',count:'Мячи',goal:'Попадите в каждую корзину',exit:'Выйти',shoot:'Бросок',short:'Мимо. Попробуйте другую дугу.',rim:'Отскок от края!',hit:'Попадание!',again:'Уже засчитано. Цельтесь в другую.',win:'Все три корзины!',done:'Раунд завершён',close:'На ярмарку',browser:'Не удалось открыть 3D-павильон.'}
 };
 function open({parent,lang='en',light='night',onFinish,onExit}={}){
   if(!parent?.isConnected)throw Error('An attached booth parent is required');
   const L=labels[lang]||labels.en, make=(tag,cl,label,holder)=>{const e=document.createElement(tag);e.className=cl;if(label){e.textContent=label;e.dir='auto';}if(holder)holder.append(e);return e;};
   const el=make('section','fair-basket',null,parent);
   el.dataset.game=ID;el.dataset.fairLight=light==='day'?'day':'night';el.lang=lang;el.dir='ltr';el.tabIndex=0;el.setAttribute('aria-label',L.title);
   const header=make('header','fb-title',null,el);
   make('span','fb-kicker',L.kicker,header);make('h2','',L.title,header);
   const exit=make('button','fb-exit','',header);
   exit.append(make('span','fb-medal-face','←'));exit.firstChild.setAttribute('aria-hidden','true');exit.type='button';exit.setAttribute('aria-label',L.exit);
   const status=make('div','fb-bank',null,el),count=make('span','fb-balls','',status),marks=make('span','fb-marks',null,status);
   const badges=targets.map(q=>{const s=make('span','',q.id,marks);s.style.setProperty('--basket-tone',q.color);return s;});
   const objective=make('p','fb-objective',L.goal,el);
   const stage=make('div','fb-stage',null,el);stage.dir='ltr';
   const tail=make('footer','fb-controls',null,el);
   const feedback=make('p','fb-feedback',L.help,tail);feedback.setAttribute('role','status');
   const row=make('div','fb-actions',null,tail),power=make('div','fb-power',null,row);power.setAttribute('role','meter');power.setAttribute('aria-label',L.meter);
   const fill=make('i','',null,power),shoot=make('button','fb-shoot','',row);shoot.type='button';
   const shotIcon=make('span','fb-medal-face','',shoot);shotIcon.setAttribute('aria-hidden','true');
   shotIcon.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4v16M6 7c5 2 6 8 0 10m12-10c-5 2-6 8 0 10"/></svg>';
   const shootLabel=make('span','fb-medal-label',L.shoot,shoot);
   let draw, disposed=false, finished=false, spent={throws:0,hits:[]}, aim=0,pull=.48,drag=null,fly=null,raf=0,last=0,dirty=true,fault=false,pausedAt=null;
   let observer;const focusFrom=document.activeElement;
   const value=()=>({id:ID,won:spent.hits.length===3,score:spent.hits.length,throws:spent.throws});
   function refresh(){
     dirty=true;
     count.textContent=L.count+' '+(LIMIT-spent.throws)+' / '+LIMIT;el.dataset.hits=String(spent.hits.length);el.dataset.throws=String(spent.throws);
     badges.forEach((m,i)=>m.classList.toggle('fb-scored',spent.hits.includes(targets[i].id)));
     fill.style.width=(pull*100).toFixed(1)+'%';power.setAttribute('aria-valuenow',String(Math.round(pull*100)));
     shoot.disabled=!!fly;shootLabel.textContent=finished?L.close:L.shoot;
   }
   const snapshot=()=>({...value(),aim,pull,inFlight:!!fly,finished,fault,renderStats:draw?.stats()||null});
   function onVisibility(){
     if(document.hidden){if(pausedAt===null)pausedAt=performance.now();drag=null;}
     else if(pausedAt!==null){
       if(fly)fly.start+=performance.now()-pausedAt;
       pausedAt=null;last=0;dirty=true;
     }
   }
   document.addEventListener('visibilitychange',onVisibility);
   onVisibility();
   function dispose(){
     if(disposed)return;disposed=true;document.removeEventListener('visibilitychange',onVisibility);cancelAnimationFrame(raf);observer?.disconnect();draw?.dispose();el.remove();
     if(focusFrom?.isConnected)focusFrom.focus({preventScroll:true});
   }
   function leave(){if(disposed)return;dispose();onExit?.(finished?value():null);}
   function gameError(){if(fault||disposed)return;fault=true;fly=null;cancelAnimationFrame(raf);feedback.textContent=L.browser;shoot.disabled=true;stage.hidden=true;}
   exit.onclick=leave;
   function throwBall(){
     if(finished){leave();return;}
     if(fly||!draw||disposed||fault||document.hidden)return;const v=launch(aim,pull);
     fly={v,event:inspect(v),start:performance.now(),settle:false};draw.preview.visible=false;refresh();
   }
   shoot.onclick=throwBall;
   el.addEventListener('keydown',e=>{
     if(e.key==='Escape'){e.preventDefault();leave();return;}
     if(e.target===exit||e.target===shoot)return;
     if(e.key==='ArrowLeft')aim=clamp(aim-.055,-1,1);
     else if(e.key==='ArrowRight')aim=clamp(aim+.055,-1,1);
     else if(e.key==='ArrowUp')pull=clamp(pull+.04,0,1);
     else if(e.key==='ArrowDown')pull=clamp(pull-.04,0,1);
     else if(e.code==='Space'||e.key==='Enter'){e.preventDefault();throwBall();return;}
     else return;
     e.preventDefault();refresh();
   });
   stage.addEventListener('pointerdown',e=>{
     if(fly||finished||!draw||fault||drag||e.button!==0)return;
     drag={id:e.pointerId,x:e.clientX,y:e.clientY,aim,pull,changed:false};
     stage.setPointerCapture(e.pointerId);el.focus({preventScroll:true});e.preventDefault();
   });
   stage.addEventListener('pointermove',e=>{
     if(!drag||drag.id!==e.pointerId)return;
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>7)drag.changed=true;
     aim=clamp(drag.aim+dx/(stage.clientWidth*.34),-1,1);
     pull=clamp(drag.pull+dy/(Math.max(96,stage.clientHeight*.34)),0,1);refresh();
   });
   function end(e,release){if(!drag||drag.id!==e.pointerId)return;const moved=drag.changed;drag=null;if(release&&moved)throwBall();}
   stage.addEventListener('pointerup',e=>end(e,true));
   stage.addEventListener('pointercancel',e=>end(e,false));
   stage.addEventListener('lostpointercapture',e=>end(e,false));
   refresh();el.focus({preventScroll:true});
   try{draw=art(stage,L,lang,el.dataset.fairLight);draw.canvas.addEventListener('webglcontextlost',()=>{if(!disposed)gameError();});observer=new ResizeObserver(()=>{draw.resize();dirty=true;});observer.observe(stage);draw.resize();
     // Complete a healthy actual draw while the paid entry overlay is still inert.
     // Allocation alone does not prove the WebGL context can render.
     draw.trajectory(launch(aim,pull));draw.render();
   }catch(e){console.warn('FairBasketGame',e);gameError();return {dispose,exit:leave,snapshot};}
   function finishShot(event){
     const was=spent.hits.includes(event.target);spent=next(spent,event);
     if(event.kind==='basket')draw.settle(event.target);
     fly=null;draw.ball.visible=true;
     if(spent.hits.length===3||spent.throws>=LIMIT){
       finished=true;feedback.textContent=spent.hits.length===3?L.win:L.done;el.dataset.complete='true';refresh();onFinish?.(value());
     }else{feedback.textContent=event.kind==='basket'?(was?L.again:L.hit):event.kind==='rim'?L.rim:L.short;refresh();}
   }
   function frame(t){
     if(disposed||fault)return;
     if(pausedAt!==null){raf=requestAnimationFrame(frame);return;}
     const dt=Math.min(.05,(t-(last||t))/1000);last=t;
     if(!fly&&!dirty){raf=requestAnimationFrame(frame);return;}
     dirty=false;
     if(fly){
       const age=(t-fly.start)/1000,event=fly.event;
       if(age<event.t){const p=at(fly.v,age);draw.ball.position.set(p.x,p.y,p.z);draw.ball.rotation.x+=dt*7;}
       else {
         const d=age-event.t,q=targets.find(x=>x.id===event.target);
         if(event.kind==='basket'){
           const u=clamp(d/.24,0,1);
           draw.ball.position.set(lerp(event.p.x,q.x,u),lerp(event.p.y,q.y-.21,u),lerp(event.p.z,q.z,u));
         }else{
           const recoil=event.kind==='rim'?-1:1;
           draw.ball.position.set(event.p.x+d*fly.v.x*.46,Math.max(R,event.p.y+(event.kind==='rim'?2.2:1.6)*d-G*d*d*.5),event.p.z+d*fly.v.z*.35*recoil);
         }
         if(d>.55)finishShot(event);
       }
     }
     if(disposed)return;
     if(!fly){draw.ball.position.set(origin.x,origin.y,origin.z);draw.ball.visible=!finished;
       if(!finished)draw.trajectory(launch(aim,pull));
     }
     try{draw.render();}catch(e){console.warn('FairBasketGame',e);gameError();return;}
     if(!disposed&&!fault)raf=requestAnimationFrame(frame);
   }
   raf=requestAnimationFrame(frame);
   return {dispose,exit:leave,snapshot};
 }
 function art(stage,L,lang,light){
   const T=window.THREE;if(!T)throw Error('Three.js unavailable');
   const r=new T.WebGLRenderer({alpha:false,antialias:true,powerPreference:'low-power'});
   r.setPixelRatio(Math.min(1.5,devicePixelRatio||1));r.outputEncoding=T.sRGBEncoding;
   r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.03;
   r.domElement.setAttribute('aria-hidden','true');stage.append(r.domElement);
   const linear=color=>new T.Color(color).convertSRGBToLinear();
   const day=light==='day',sky=day?'#566d75':'#191519';
   const scene=new T.Scene();scene.name='Fair basket toss';scene.background=linear(sky);scene.fog=new T.Fog(sky,15,26);
   const cam=new T.PerspectiveCamera(44,1,.06,35);cam.position.set(0,2.96,-4.05);cam.lookAt(0,1.22,4.62);
   const made=new Set(),keep=o=>(made.add(o),o),group=(x,y,z,parent=scene)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;};
   const std=(color,extra={})=>keep(new T.MeshStandardMaterial({color:linear(color),roughness:.82,...extra}));
   const unlit=(color,extra={})=>keep(new T.MeshBasicMaterial({color:linear(color),...extra}));
   const box=keep(new T.BoxGeometry(1,1,1)),sphere=keep(new T.SphereGeometry(1,17,11));
   const cylinder=keep(new T.CylinderGeometry(1,1,1,16));
   const lampGeo=keep(new T.IcosahedronGeometry(1,1));
   const add=(g,m,x,y,z,sx=1,sy=1,sz=1,parent=scene)=>{
     const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;
   };
   const brass=std('#c19353',{roughness:.42,metalness:.31}),ink=std('#251e26'),ruby=std('#572137'),red=std('#9b3e4c');
   const plank=std('#684332'),darkWood=std('#372635'),trim=std('#9d694a'),canvas=std('#e5bb8c',{side:T.DoubleSide});
   const lamps=unlit(day?'#eac98e':'#ffe2ac'),lampEdge=unlit(day?'#e3b97c':'#ffbd64');
   const floorCanvas=document.createElement('canvas');floorCanvas.width=256;floorCanvas.height=512;
   const ct=floorCanvas.getContext('2d');
   const noise=(a,b)=>{let n=Math.imul(a+29,397)&65535;n^=Math.imul(b+513,1787)&65535;return ((Math.imul(n^n>>>5,3271)>>>0)%997)/997;};
   for(let j=0;j<12;j++){
     const x=j*256/12;
     ct.fillStyle=['#664339','#704c3c','#795342','#61413b'][j%4];ct.fillRect(x,0,22,512);
     ct.fillStyle='rgba(24,11,21,.55)';ct.fillRect(x,0,1.7,512);
     ct.strokeStyle='rgba(205,139,89,.10)';ct.beginPath();ct.moveTo(x+3,0);ct.lineTo(x+3,512);ct.stroke();
     for(let i=0;i<92;i++){
       const ux=x+noise(j,i)*18,uy=noise(i,j)*512;
       ct.fillStyle=i%3?'rgba(249,195,112,.08)':'rgba(35,20,28,.13)';ct.fillRect(ux,uy,.55+noise(2*i,j),9+noise(i,8*j)*50);
     }
     for(let j2=0;j2<4;j2++){
       const yy=(j2*150+(j%2)*67)%512;
       ct.fillStyle='rgba(30,12,19,.55)';ct.fillRect(x+1,yy,20,2);
     }
   }
   const floorTex=keep(new T.CanvasTexture(floorCanvas));floorTex.encoding=T.sRGBEncoding;floorTex.anisotropy=Math.min(6,r.capabilities.getMaxAnisotropy());
   const floor=std('#d5aa8c',{map:floorTex});add(box,floor,0,-.075,4,7.3,.15,15.5);
   const back=group(0,0,9.45);
   add(box,ink,0,2.2,.3,6.36,4.4,.27,back);
   // The prize cabinet lives behind the targets, never inside their physics volume.
   add(box,plank,0,.80,-.03,5.23,1.23,.25,back);
   add(box,brass,0,1.41,-.18,5.24,.04,.11,back);
   for(let i=0;i<15;i++)add(box,i%2?ruby:red,(i-7)*.395,2.07,.012,.374,3.95,.045,back);
   add(box,darkWood,0,.34,-.17,6.65,.68,.2,back);
   for(let x=-2.95;x<3.05;x+=.38)add(box,plank,x,.46,-.28,.315,.38,.045,back);
   for(const y of [.72,3.85])add(box,brass,0,y,-.122,6.25,.05,.08,back);
   for(const x of [-2.61,2.61]){
     add(box,darkWood,x,1.94,-.24,.13,3.88,.2,back);
     add(box,trim,x,2.0,-.354,.053,3.92,.025,back);
     for(const y of [.32,3.58])add(sphere,brass,x,y,-.40,.066,.058,.03,back);
   }
   const stageSign=(label,sub,w=2.65,h=.62)=>{
     const v=document.createElement('canvas');v.width=512;v.height=148;
     const c=v.getContext('2d');c.fillStyle='#352334';c.fillRect(0,0,512,148);
     c.strokeStyle='#c6995e';c.lineWidth=4;c.strokeRect(8,8,496,132);
     c.strokeStyle='#754852';c.lineWidth=2;c.strokeRect(17,16,478,116);
     c.textAlign='center';c.textBaseline='middle';
     c.fillStyle='#b9916c';c.font='800 19px Georgia';c.fillText(sub,256,36,434);
     c.fillStyle='#ffe7bd';c.font=sub?'900 49px Georgia':'900 64px Georgia';c.direction=lang==='he'&&sub?'rtl':'ltr';
     if(sub){c.lineWidth=5;c.strokeStyle='#190f1b';c.strokeText(label,256,89,447);}
     c.fillText(label,256,sub?89:77,447);
     const tx=keep(new T.CanvasTexture(v));tx.encoding=T.sRGBEncoding;
     const plane=keep(new T.PlaneGeometry(w,h));const m=unlit('#ffffff',{map:tx,side:T.DoubleSide,toneMapped:false});
     return [plane,m];
   };
   const [mainSign,signMat]=stageSign(L.sign,'· '+L.kicker+' ·');
   add(box,darkWood,0,3.31,-.29,2.94,.78,.14,back);
   const outlineSign=keep(new T.TorusGeometry(1,.012,5,28));
   for(const edge of [-1,1]){
     add(outlineSign,brass,1.56*edge,3.31,-.389,.15,.15,1,back);
     const spark=add(box,brass,1.56*edge,3.31,-.39,.09,.09,.018,back);spark.rotation.z=Math.PI/4;
   }
   const sign=add(mainSign,signMat,0,3.31,-.373,1,1,1,back);sign.rotation.y=Math.PI;
   // Precisely mounted bulb sockets and sidelight ledges, not floating glows.
   for(const side of [-1,1]){
     add(box,ruby,side*2.24,1.8,5.1,.11,3.6,8.2);
     for(const z of [.9,4.5,7.8]){
       add(box,darkWood,side*2.54,1.59,z,.16,3.18,.23);
       add(box,trim,side*2.455,1.68,z,.028,2.95,.115);
       for(const y of [.21,2.94])add(box,brass,side*2.54,y,z,.19,.055,.26);
     }
     for(const y of [.18,.45,2.79])add(box,trim,side*2.178,y,5.03,.056,.063,8);
     for(const z of [2.1,3.88,5.66,7.44]){
       add(box,ink,side*2.175,1.49,z,.052,1.88,1.52);
       add(box,ruby,side*2.145,1.49,z,.022,1.71,1.34);
       for(const dz of [-.67,.67]){
         add(box,brass,side*2.128,1.49,z+dz,.023,1.74,.029);
         for(const y of [.68,2.31])add(sphere,brass,side*2.124,y,z+dz,.020,.028,.028);
       }
       for(const y of [.63,2.35])add(box,trim,side*2.127,y,z,.029,.045,1.37);
       // Short fixed wall lozenges catch the angled sidelight.
       const tile=add(box,trim,side*2.122,1.48,z,.018,.23,.23);tile.rotation.x=Math.PI/4;
     }
   }
   // Overhead festoon follows a shallow sag rather than floating off the canopy.
   for(let i=0;i<24;i++){
     const x=(i-11.5)*.24,y=4.18-.31*Math.sin(i/23*Math.PI);
     add(box,brass,x,y+.051,8.37,.067,.087,.065);
     add(lampGeo,i%4===0?lampEdge:lamps,x,y,8.35,.044,.067,.044);
   }
   add(box,plank,0,4.22,8.45,5.95,.14,.19);
   // Two instanced fabrics, with genuine sag in each stripe and a scalloped hem.
   const stripe=keep(new T.PlaneGeometry(.421,8.3,4,9).rotateX(-Math.PI/2));
   const sv=stripe.attributes.position;
   for(let i=0;i<sv.count;i++){const x=sv.getX(i),z=sv.getZ(i);sv.setY(i,-.035*Math.cos(x/.421*Math.PI)-.12*Math.cos(z/8.3*Math.PI));}
   stripe.computeVertexNormals();
   const valance=new T.Shape();valance.moveTo(-.21,.08);valance.lineTo(.21,.08);valance.lineTo(.21,-.035);
   valance.quadraticCurveTo(0,-.22,-.21,-.035);valance.closePath();
   const valanceGeo=keep(new T.ShapeGeometry(valance,8));
   const scarlet=std('#a33d4f',{side:T.DoubleSide});
   for(let i=0;i<15;i++){
     const x=(i-7)*.42;add(stripe,i%2?scarlet:canvas,x,4.15,4.46);
     add(valanceGeo,i%2?scarlet:canvas,x,4.04,.325);
   }
   const weavePad=document.createElement('canvas');weavePad.width=256;weavePad.height=128;
   const wx=weavePad.getContext('2d');wx.fillStyle='#4a2723';wx.fillRect(0,0,256,128);
   // Woven reed is a texture on the real tapered vessel, not eighty heavy slats.
   for(let y=0;y<128;y+=8)for(let x=-8;x<256;x+=16){
     const a=x+(y/8%2)*8;
     wx.fillStyle='#382020';wx.fillRect(a,y,14,7);
     wx.fillStyle=['#915437','#b87846','#a5663d'][(y/8+(x+8)/16)%3];wx.fillRect(a+1,y+1,13,6);
     wx.fillStyle='#e5a36066';wx.fillRect(a+2,y+1,11,1.5);
   }
   const reeds=keep(new T.CanvasTexture(weavePad));reeds.encoding=T.sRGBEncoding;
   const net=std('#dfbf96',{side:T.DoubleSide,map:reeds}),felt=std('#251d2d');
   const rimGeo=keep(new T.TorusGeometry(radius,.043,6,30).rotateX(Math.PI/2));
   const cupGeo=keep(new T.CylinderGeometry(radius*.98,.315,.305,28,1,true));
   const dishGeo=keep(new T.CylinderGeometry(.325,.325,.042,28));
   const baskets=new Map();
   for(const q of targets){
     const tone=std(q.color,{roughness:.57}), base=group(q.x,0,q.z);
     const feet=std(q.color,{roughness:.95});
     add(cylinder,ink,0,.067,0,.57,.127,.54,base);
     add(cylinder,darkWood,0,(q.y-.37)/2,0,.29,q.y-.37,.28,base);
     for(let j=0;j<8;j++){
       const a=j*Math.PI/4;
       add(cylinder,plank,.27*Math.cos(a),.10+(q.y-.46)/2,.27*Math.sin(a),.035,q.y-.46,.035,base);
     }
     add(cylinder,feet,0,q.y-.47,0,.40,.059,.40,base);
     const bowl=group(0,q.y,0,base);bowl.rotation.x=ANGLE;
     add(cupGeo,net,0,-.161,0,1,1,1,bowl);
     add(dishGeo,felt,0,-.285,0,1,1,1,bowl);
     add(rimGeo,tone,0,-.105,0,.91,.55,.91,bowl);
     for(const side of [-1,1]){
       const handle=add(rimGeo,brass,side*.397,-.123,0,.24,.5,.24,bowl);handle.rotation.z=Math.PI/2;
     }
     add(rimGeo,tone,0,0,0,1,1,1,bowl);
     add(rimGeo,brass,0,-.23,0,.77,.67,.77,bowl);
     // Sign the physical podium, above the support and below the rim.
     const [pl,pm]=stageSign(q.id,'',.51,.30);const badge=add(pl,pm,0,q.y-.53,-.308,1,1,1,base);badge.rotation.y=Math.PI;
     const held=[];baskets.set(q.id,{bowl,held,tone});
   }
   const throwMat=std('#d57440',{roughness:.58});
   const outline=std('#542b3a'),seamGeo=keep(new T.TorusGeometry(R*.995,.008,6,30));
   function makeBall(parent){
     const b=group(0,0,0,parent);add(sphere,throwMat,0,0,0,R,R,R,b);
     add(seamGeo,outline,0,0,0,1,1,1,b);
     add(seamGeo,outline,0,0,0,1,1,1,b).rotation.y=Math.PI/2;
     return b;
   }
   const ball=makeBall(scene);
   // Low throw pedestal: the waiting ball is physically supported rather
   // than floating in empty air. The paid toss starts from this release spot.
   add(cylinder,ink,0,.038,0,.285,.075,.26);
   add(cylinder,darkWood,0,.414,0,.11,.685,.10);
   add(cylinder,brass,0,.743,0,.190,.027,.173);
   add(cylinder,ink,0,.754,0,.142,.016,.131);
   add(box,brass,0,.011,.40,3.10,.010,.033);
   add(box,trim,0,.010,.455,3.20,.010,.021);
   const throwStage=group(0,0,-.66);
   add(box,darkWood,0,.067,0,2.6,.13,.29,throwStage);
   add(box,brass,0,.146,.03,2.58,.025,.041,throwStage);
   for(const side of [-1,1])add(box,red,side*1.3,.31,-.02,.13,.61,.37,throwStage);
   const eave=unlit('#ffe3a2',{transparent:true,opacity:.65,depthWrite:false});
   const preview=group(0,0,0),dots=Array.from({length:10},()=>add(lampGeo,eave,0,0,0,.035,.035,.035,preview));
   const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;
   const sx=shadowCanvas.getContext('2d'),gr=sx.createRadialGradient(32,32,4,32,32,32);
   gr.addColorStop(0,'#241222b5');gr.addColorStop(1,'#24122200');sx.fillStyle=gr;sx.fillRect(0,0,64,64);
   const shadowTx=keep(new T.CanvasTexture(shadowCanvas));
   const shadeGeo=keep(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2));
   const shadow=add(shadeGeo,unlit('#ffffff',{map:shadowTx,transparent:true,depthWrite:false}),0,.012,0,.60,1,.52);
   for(const q of targets)add(shadeGeo,shadow.material,q.x,.01,q.z,1.65,1,1.45);
   scene.add(new T.HemisphereLight(day?'#e5f4ff':'#eec9bd',day?'#8d695a':'#624253',day?1.35:1.02));
   const key=new T.DirectionalLight('#ffd7a0',1.44);key.position.set(-3,8,-3.9);scene.add(key);
   const backlight=new T.PointLight('#ff9162',day?.62:1.70,14,1.6);backlight.position.set(2.6,3.8,8);scene.add(backlight);
   const cool=new T.PointLight('#88bbb7',.92,12,1.65);cool.position.set(-2.4,3.2,5.5);scene.add(cool);
   // Bake repeated static pieces into shared draws. The 3D meshes remain
   // real objects, but mobile does not submit each weave/slat/screw separately.
   scene.updateMatrixWorld(true);
   const grouped=new Map(),animatedRoots=new Set([ball,preview,shadow]);
   scene.traverse(o=>{
     if(!o.isMesh||o.material.transparent)return;
     for(let p=o;p;p=p.parent)if(animatedRoots.has(p))return;
     const k=o.geometry.id+'|'+o.material.id;
     if(!grouped.has(k))grouped.set(k,[]);
     grouped.get(k).push(o);
   });
   for(const group of grouped.values()){
     if(group.length<3)continue;
     const packed=keep(new T.InstancedMesh(group[0].geometry,group[0].material,group.length));
     packed.frustumCulled=false;
     group.forEach((o,i)=>{packed.setMatrixAt(i,o.matrixWorld);o.parent.remove(o);});
     packed.instanceMatrix.needsUpdate=true;scene.add(packed);
   }
   return {
     preview,ball,canvas:r.domElement,
     stats:()=>({calls:r.info.render.calls,triangles:r.info.render.triangles,textures:r.info.memory.textures}),
     resize(){
       const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);r.setSize(w,h,false);
       cam.aspect=w/h;
       // Narrow devices need enough horizontal coverage to keep every rim
       // and the release point inside the same unbroken camera frame.
       cam.fov=Math.max(44,2*Math.atan(.270/Math.max(.32,cam.aspect))*180/Math.PI);
       cam.updateProjectionMatrix();
     },
     settle(id){
       const b=baskets.get(id);if(!b||b.held.length>=2)return;
       const saved=makeBall(b.bowl);saved.position.set((b.held.length?1:-1)*.12,-.142,.025);b.held.push(saved);
       b.tone.emissive.setHex(0x563420);b.tone.emissiveIntensity=.43;
     },
     trajectory(v){
       preview.visible=true;
       // Preview only the first segment, so players still judge distance.
       for(let i=0;i<dots.length;i++){
         const p=at(v,.105+i*.047);dots[i].position.set(p.x,p.y,p.z);
       }
     },
     render(){
       shadow.position.x=ball.position.x;shadow.position.z=ball.position.z;shadow.material.opacity=.62;
       shadow.visible=ball.visible&&ball.position.z<9;
       if(r.getContext().isContextLost())throw Error('The booth WebGL context is lost');
       r.render(scene,cam);
       if(r.getContext().isContextLost()||r.info.render.calls===0)throw Error('The booth rendered no frame');
     },
     dispose(){for(const o of made)o.dispose();r.dispose();r.forceContextLoss();r.domElement.remove();}
   };
 }
 const api={open};
 if(typeof module!=='undefined'&&module.exports)module.exports={ID,LIMIT,targets,launch,at,crossing,inspect,next};
 else window.FairBasketGame=api;
})();
