/* Fictional Fair High Striker. Fee and settlement stay in FairArcadeEntry. */
(function(root,factory){
 const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api;else root.FairStrikerGame=api;
})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const ID='high-striker', MAX=1500, WIN=1000, TRIES=3, PEAK=1050, FADE=1100;
 const PRIZE_HEIGHT=196, BELL_HEIGHT=262, IMPACT_AT=365, ROUND_BEAT=1170;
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
  en:{name:'High Striker',eyebrow:'FAIR • HAMMER CHALLENGE',back:'Back to fair',hit:'Hold, then release',charge:'Release to swing',swinging:'Swinging…',help:'Hold to build power, then release. 1,000 wins; the bell is a bonus.',best:'Best',attempt:(a,b)=>'Swing '+a+' / '+b,ready:'Ready',miss:'Below the prize line',good:'Above the prize line!',bell:'You rang the bell!',result:'Round complete',power:'Swing power'},
  he:{name:'מבחן הפטיש',eyebrow:'יריד • אתגר הפטיש',back:'חזרה ליריד',hit:'החזיקו ושחררו',charge:'שחררו כדי להכות',swinging:'הפטיש בתנועה…',help:'החזיקו כדי לצבור כוח ושחררו. מ־1,000 נקודות זוכים; הפעמון הוא בונוס.',best:'שיא',attempt:(a,b)=>'מכה '+a+' מתוך '+b,ready:'מוכנים',miss:'לא הגעתם לקו הפרס',good:'עברתם את קו הפרס!',bell:'צלצלתם בפעמון!',result:'הסיבוב הסתיים',power:'עוצמת המכה'},
  ru:{name:'Силомер с молотом',eyebrow:'ЯРМАРКА • УДАР МОЛОТОМ',back:'На ярмарку',hit:'Удерживайте, затем отпустите',charge:'Отпустите для удара',swinging:'Взмах…',help:'Удерживайте для силы, затем отпустите. Приз с 1 000 очков; колокол — бонус.',best:'Рекорд',attempt:(a,b)=>'Удар '+a+' / '+b,ready:'Готово',miss:'Ниже призовой отметки',good:'Призовая отметка пройдена!',bell:'Колокол зазвонил!',result:'Раунд завершён',power:'Сила удара'}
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
 <g data-strike-bell><circle cx="244" cy="74" r="32" fill="#872f35" stroke="#913c34" stroke-width="4"/><circle cx="244" cy="74" r="26" fill="url(#strike-gold)" stroke="#e4b67b" stroke-width="2"/><circle cx="244" cy="74" r="18" fill="none" stroke="#a56c32"/><circle cx="244" cy="74" r="5" fill="#f5cf81"/></g>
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
  scene.name='High Striker • training rig';scene.background=new T.Color(0x152b37);scene.add(rig.root);
  const camera=new T.PerspectiveCamera(39,canvas.width/canvas.height,.1,24);
  camera.position.set(-5.64,1.98,3.94);camera.lookAt(.040,1.98,.63);
  rig.root.position.set(-.296,-.023,-.017);rig.root.rotation.y=.39;
  const mat=(color,roughness=.72,metalness=0,emissive=0)=>{let m=new T.MeshStandardMaterial({color,roughness,metalness,emissive});materials.add(m);return m;};
  const teal=mat(0x16404c),dark=mat(0x101e27),red=mat(0xa33233),deep=mat(0x671d29),gold=mat(0xe6b866,.38,.42),line=mat(0xc9a06a),wood=mat(0x74452e),deck=mat(0x483d34),trim=mat(0x362929),ivory=mat(0xffd47a,.42,.18,0x735723),metal=mat(0x96b8b5,.43,.26);
  const mesh=(g,m,x,y,z,parent=scene)=>{geometries.add(g);const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;};
  const box=(a,b,c,m,x,y,z,parent)=>mesh(new T.BoxGeometry(a,b,c),m,x,y,z,parent);
  const cyl=(a,b,h,n,m,x,y,z,parent)=>mesh(new T.CylinderGeometry(a,b,h,n),m,x,y,z,parent);
  const light=new T.DirectionalLight(0xffead3,1.5),rim=new T.DirectionalLight(0x97cdff,.53);
  light.position.set(-2,5,4);light.intensity=1.28;rim.position.set(-3,4,-2);scene.add(light,rim,new T.HemisphereLight(0xffefd8,0x45505a,.78));
  const textures=new Set();
  const streetCostume=Boolean(W.StoryCast?.outfit?.(rig,'street'));
  if(streetCostume){rig.pawOverride={L:'grip',R:'grip'};rig.root.position.y=-.029;rig.root.updateMatrixWorld(true);}
  const grain=W.document.createElement('canvas');grain.width=128;grain.height=128;
  const gc=grain.getContext('2d');const stain=gc.createLinearGradient(0,0,128,0);
  stain.addColorStop(0,'#5a4232');stain.addColorStop(.08,'#9f7657');stain.addColorStop(.58,'#8b6549');stain.addColorStop(.96,'#78563f');stain.addColorStop(1,'#412e26');
  gc.fillStyle=stain;gc.fillRect(0,0,128,128);
  let prng=5273;const rnd=()=>{prng=(Math.imul(1664525,prng)+1013904223)>>>0;return prng/4294967296;};
  for(let k=0;k<700;k++){gc.fillStyle=k%2?'#ba916a26':'#37221735';gc.fillRect(rnd()*128,rnd()*128,.8,5+rnd()*48);}
  gc.fillStyle='#3d2e25';gc.fillRect(0,0,2,128);gc.fillStyle='#bc976b68';gc.fillRect(2,0,1,128);
  const boards=new T.CanvasTexture(grain);boards.wrapS=boards.wrapT=T.RepeatWrapping;boards.repeat.set(24,1);boards.encoding=T.sRGBEncoding;deck.map=boards;deck.color.setHex(0xbfa98d);textures.add(boards);
  // Floor and its straight seams stay in the common booth plane. No pitch/roll on the camera.
  const floor=box(9,.118,11,deck,0,-.059,0);
  const beams=mat(0x39251d),woodFace=mat(0x77503c),darkWall=mat(0x262732),valance=mat(0x641f2e),clothGold=mat(0xb68a4d),stripe=mat(0x803a41),cream=mat(0xc3a77f),deepCloth=mat(0x2d3343);
  const lampLed=mat(0xffcb80,.35,.02,0xdd7d31),lampGlass=mat(0xffce83,.36,.01,0x93501b);
  box(9.6,4.5,.17,darkWall,.37,2.25,-1.97);box(.13,4.47,4.24,darkWall,3.56,2.235,-.105);
  for(let i=-7;i<=8;i++){
   const x=i*.542;
   box(.516,1.125,.061,i%2?woodFace:wood,x,.564,-1.855);
   box(.535,.016,.078,beams,x,.194,-1.82);box(.021,1.13,.068,beams,x+.261,.566,-1.81);
   for(let j=0;j<4;j++)box(.119,2.3,.035,(i+j)%4===0?stripe:(i%2?deepCloth:darkWall),x-.191+j*.126,2.317,-1.867+Math.cos(j*.97)*.034).rotation.y=Math.sin(j*1.24)*.13;
  }
  for(const x of [-3.58,-2.22,-.87,.50,1.86,3.20]){
   box(.127,3.87,.125,beams,x,1.945,-1.748);box(.041,3.82,.024,woodFace,x-.033,1.945,-1.673);
   box(.22,.154,.179,woodFace,x,1.165,-1.718);
  }
  for(const y of [.094,1.155,3.61]){box(9.15,.096,.173,beams,0,y,-1.751);box(.09,.09,3.83,beams,3.426,y,.08);}
  for(let i=0;i<=6;i++){
   const z=-1.70+i*.53;
   box(.027,1.03,.493,i%2?woodFace:wood,3.477,.549,z);box(.027,2.34,.51,i%2?deepCloth:valance,3.477,2.29,z);
   if(i%2===0)box(.078,3.83,.093,beams,3.422,1.93,z+.24);
  }
  for(let i=-8;i<=8;i++){
   const x=i*.454;
   box(.444,.208,.48,i%2?valance:cream,x,3.674,-1.562);
   mesh(new T.CylinderGeometry(.224,.224,.043,20,1,false,-Math.PI/2,Math.PI),i%2?valance:cream,x,3.583,-1.31).rotation.x=Math.PI/2;
   box(.021,.205,.513,clothGold,x+.207,3.647,-1.553);
   mesh(new T.SphereGeometry(.020,8,6),clothGold,x,3.336,-1.288).scale.y=.80;
  }
  for(const x of [-3.05,-1.54,-.03,1.48]){
   const cable=new T.CatmullRomCurve3([V(x,3.31,-1.35),V(x+.76,3.086,-1.262),V(x+1.51,3.31,-1.35)]);
   mesh(new T.TubeGeometry(cable,16,.009,5,false),beams,0,0,0);
   for(const f of [.17,.43,.70,.93]){
    const p=cable.getPoint(f);box(.029,.045,.031,beams,p.x,p.y-.028,p.z);
    mesh(new T.SphereGeometry(.032,9,6),lampLed,p.x,p.y-.061,p.z).scale.set(.79,1.10,.79);
   }
  }
  // Deep prize shelves and practical lamps, installed into the booth.
  for(const x of [-2.60,2.11]){
   box(1.015,1.51,.082,beams,x,1.92,-1.755);box(.892,1.285,.074,darkWall,x,1.92,-1.681);
   for(const y of [1.34,1.84,2.34])box(.94,.044,.293,woodFace,x,y,-1.597);
   for(let k=0;k<4;k++){
    const px=x-.312+k*.208;
    mesh(new T.TorusGeometry(.074,.015,8,12),k%2?stripe:clothGold,px,2.102,-1.439).rotation.y=.07*(k-1);
    box(.095,.14,.102,k%2?woodFace:deepCloth,px,1.451,-1.466);box(.018,.141,.107,cream,px,1.451,-1.462);
   }
   box(.225,.091,.215,beams,x,2.765,-1.62);mesh(new T.SphereGeometry(.063,14,9),lampGlass,x,2.698,-1.568).scale.y=1.17;
  }
  // Contact shadows on the shared renderer, without switching city shadow maps.
  const shadowArt=W.document.createElement('canvas');shadowArt.width=shadowArt.height=64;
  const sh=shadowArt.getContext('2d'),shade=sh.createRadialGradient(32,32,4,32,32,31);
  shade.addColorStop(0,'#1715289f');shade.addColorStop(.50,'#1b152752');shade.addColorStop(1,'#17152800');sh.fillStyle=shade;sh.fillRect(0,0,64,64);
  const shadowMap=new T.CanvasTexture(shadowArt);textures.add(shadowMap);
  const shadowMat=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false});materials.add(shadowMat);
  for(const [x,z,w,d] of [[-.32,.215,1.58,1.14],[.53,1.29,1.90,1.12]]){
   const o=mesh(new T.PlaneGeometry(w,d),shadowMat,x,.002,z);o.rotation.x=-Math.PI/2;
  }
  // Lacquered fairground rail with brass edging and a large separate cast bell.
  const redPaint=new T.MeshPhysicalMaterial({color:0xb81924,roughness:.26,metalness:.22,clearcoat:1,clearcoatRoughness:.17});
  materials.add(redPaint);
  const redDark=mat(0x701422,.44,.30),brass=mat(0xf2bb59,.29,.55),copper=mat(0x933925,.52,.38),inset=mat(0x202530,.52,.32),rubber=mat(0x321c29,.82),leather=mat(0x312018,.90),ash=mat(0xe4a951,.44);
  function profile(poly,depth,m,z,parent){
   const sh=new T.Shape();poly.forEach(([x,y],i)=>i?sh.lineTo(x,y):sh.moveTo(x,y));sh.closePath();
   return mesh(new T.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelSize:.028,bevelThickness:.018,bevelSegments:3,steps:1}),m,0,0,z,parent);
  }
  const cabinet=[[-.38,.11],[-.26,.38],[-.21,.78],[-.196,3.24],[-.31,3.36],[-.32,3.495],[-.22,3.61],[0,3.68],[.22,3.61],[.32,3.495],[.31,3.36],[.196,3.24],[.21,.78],[.26,.38],[.38,.11]];
  const tower=new T.Group(),towerX=.68,towerZ=1.53;tower.position.set(towerX,0,towerZ);tower.rotation.y=-.49;scene.add(tower);
  const towerBody=profile(cabinet,.25,redDark,-.22,tower);
  profile(cabinet.map(([x,y])=>[x*.94,.018+y*.993]),.055,brass,.03,tower);
  profile(cabinet.map(([x,y])=>[x*.88,.036+y*.984]),.055,redPaint,.079,tower);
  profile([[-.092,.34],[-.092,3.27],[-.056,3.34],[.056,3.34],[.092,3.27],[.092,.34]],.018,inset,.144,tower);
  for(const x of [-.082,.082])box(.013,2.93,.017,metal,x,1.81,.176,tower);
  const y0=.397,y1=3.34,prizeY=y0+(y1-y0)*PRIZE_HEIGHT/BELL_HEIGHT;
  for(let i=0;i<=20;i++){
   const yp=y0+(y1-y0)*i/20;box(i%5?.035:.073,.012,.015,i%5?line:ivory,.139,yp,.174,tower);
   if(i%5===0)box(.038,.012,.014,brass,-.147,yp,.175,tower);
  }
  box(.39,.027,.027,ivory,0,prizeY,.188,tower);
  const arrow=mesh(new T.OctahedronGeometry(.051),ivory,.225,prizeY,.202,tower);arrow.scale.x=.82;
  const star=[];
  for(let i=0;i<24;i++){const a=i*Math.PI/12,r=i%2?.159:.254;star.push([Math.cos(a)*r,3.48+Math.sin(a)*r]);}
  profile(star,.018,brass,.168,tower);
  cyl(.128,.128,.036,28,redPaint,0,3.48,.215,tower).rotation.x=Math.PI/2;
  for(const x of [-.157,.157])for(const y of [.68,1.09,1.48,1.87,2.26,2.64,3.04]){
   cyl(.019,.019,.024,9,brass,x,y,.158,tower).rotation.x=Math.PI/2;
  }
  const puck=cyl(.063,.063,.062,16,ivory,0,y0,.193,tower);
  const puckEnds=[-.032,.032].map(y=>cyl(.069,.069,.009,16,brass,0,y0+y,.193,tower));
  // Circular brass gong directly mounted against the crown, without a hat-shaped bell or handle.
  const bell=new T.Group(),bellY=3.59;tower.add(bell);bell.position.set(0,bellY,.207);
  const disk=(r,h,m,z,group)=>{const o=cyl(r,r,h,48,m,0,0,z,group);o.rotation.x=-Math.PI/2;return o;};
  disk(.325,.082,redPaint,-.048,bell);disk(.302,.038,redDark,-.006,bell);
  const gong=new T.Group();bell.add(gong);
  const bellProfile=[[.002,.060],[.061,.061],[.103,.049],[.169,.026],[.224,.013],[.267,.018],[.274,.011],[.273,-.005],[.239,-.011],[.177,-.006],[.111,.016],[.002,.031]];
  const resonator=mesh(new T.LatheGeometry(bellProfile.map(([x,y])=>new T.Vector2(x,y)),48),brass,0,0,.025,gong);
  resonator.rotation.x=Math.PI/2;
  mesh(new T.TorusGeometry(.266,.011,10,48),copper,0,0,.040,gong);
  mesh(new T.TorusGeometry(.189,.003,7,40),line,0,0,.051,gong);
  disk(.060,.022,ivory,.074,gong);disk(.024,.012,copper,.089,gong);
  for(const x of [-.292,.292])cyl(.016,.016,.016,9,brass,x,3.59,.222,tower).rotation.x=Math.PI/2;
  // Low floor chassis supports the pedestal and the separate rubber press.
  const padX=.055,padZ=.992,PAD_Y=.225,HEAD_Y=.655,HEAD_R=.137,HEAD_FACE=.266,SHAFT_R=.033;
  const base=[[-.70,.029],[-.73,.057],[-.66,.105],[-.46,.132],[.44,.132],[.62,.109],[.73,.056],[.68,.029]];
  const plinth=new T.Group();plinth.position.set(.49,.0,1.35);scene.add(plinth);
  const mainBase=profile(base,.74,redDark,-.49,plinth);
  profile(base.map(([x,y])=>[x*.98,y+.025]),.70,redPaint,-.47,plinth);
  profile(base.map(([x,y])=>[x*.97,y*.23+.079]),.72,brass,-.481,plinth);
  for(const x of [-.52,.50])for(const z of [-.37,.19])cyl(.024,.024,.012,9,brass,x,.139,z,plinth);
  cyl(.209,.225,.059,32,redDark,padX,.149,padZ);
  cyl(.180,.188,.036,32,brass,padX,.189,padZ);
  const padPress=new T.Group();padPress.position.set(padX,PAD_Y,padZ);scene.add(padPress);
  cyl(.172,.173,.019,40,rubber,0,-.0095,0,padPress);
  for(const x of [-.10,-.067,-.033,0,.033,.067,.10])box(.007,.0007,.224*(1-.22*Math.abs(x)/.1),trim,x,.00035,0,padPress);
  const mallet=new T.Group();mallet.name='High Striker mallet';scene.add(mallet);
  cyl(.025,.027,.935,18,ash,0,.188,0,mallet);
  cyl(SHAFT_R,SHAFT_R,.49,20,leather,0,.014,0,mallet);
  for(let y=-.202;y<.252;y+=.039)cyl(.0335,.0335,.003,18,copper,0,y,0,mallet);
  for(const y of [-.232,.269,.537])cyl(.037,.037,.020,18,brass,0,y,0,mallet);
  const headGroup=new T.Group();headGroup.position.y=HEAD_Y;mallet.add(headGroup);
  // Crucial geometry: the barrel axis is the mallet's LOCAL +Z, not +X.
  // The X-axis swing rotates +Z to world -Y at strike, laying a complete
  // flat rubber striking FACE onto the pad. The barrel side cannot touch.
  const cap=(r,h,n,m,z)=>{const o=cyl(r,r,h,n,m,0,0,z,headGroup);o.rotation.x=Math.PI/2;return o;};
  const barrel=cap(.111,.303,36,redPaint,0),face=cap(HEAD_R,.057,40,rubber,HEAD_FACE-.0285);
  cap(HEAD_R,.057,40,rubber,-HEAD_FACE+.0285);
  for(const z of [-.169,.169])cap(.123,.030,36,brass,z);
  for(const z of [-.148,.148])cap(.115,.014,32,redDark,z);
  const vertex=V(),headBounds=new T.Box3(),faces=[],faceN=V(0,0,1),ring=Array.from({length:32},(_,i)=>V(Math.cos(i*Math.PI/16)*HEAD_R,Math.sin(i*Math.PI/16)*HEAD_R,HEAD_FACE));
  const axisX=V(1,0,0),axisZ=V(0,0,1),bank=new T.Quaternion(),shaft=V(),offset=V(),gaps=[],surface=[],wristGaps=[],footPose=[];
  const A=(x,y,z,a,crouch,lean,leanZ,twist)=>({p:V(x,y,z),a,crouch,lean,leanZ,twist});
  const ready=A(-.083,1.169,.471,.56,.018,.02,0,.02);
  const lift=A(.121,1.780,.453,-.10,.013,-.010,-.017,.17);
  const wind=A(.159,1.862,.154,-1.166,0,-.112,-.048,.27);
  const apex=A(.121,1.859,.354,-.24,.062,.10,.015,.10);
  const drive=A(.071,1.120,.502,1.07,.150,.43,.13,-.04);
  const hit=A(padX,PAD_Y+HEAD_FACE,padZ-HEAD_Y,Math.PI/2,.276,.75,.135,-.12);
  const kick=A(padX+.026,PAD_Y+HEAD_FACE+.176,padZ-HEAD_Y+.035,1.39,.217,.63,.121,-.09);
  const rise=A(-.044,1.009,.555,.91,.078,.220,.063,.0);
  const smooth=x=>{let a=clamp(x);return a*a*(3-2*a);};
  const mix=(a,b,t)=>a+(b-a)*t;
  const blend=(from,to,t)=>({p:from.p.clone().lerp(to.p,t),a:mix(from.a,to.a,t),crouch:mix(from.crouch,to.crouch,t),lean:mix(from.lean,to.lean,t),leanZ:mix(from.leanZ,to.leanZ,t),twist:mix(from.twist,to.twist,t)});
  const loadPose=p=>p<.55?blend(ready,lift,smooth(p/.55)):blend(lift,wind,smooth((p-.55)/.45));
  const anchors=new WeakMap();
  const palmAnchors=(part,side)=>{
   const g=part.geometry,old=anchors.get(g);if(old)return old;
   const a=g.attributes.position;
   const indices=[side==='R'?.118:.094,.075,.095,.141,.166].map(station=>{
    let best=-Infinity,index=0;
    for(let i=0;i<a.count;i++){
     const q=a.getZ(i)-.87*Math.abs(a.getY(i)+station)-.44*Math.abs(a.getX(i));
     if(q>best){best=q;index=i;}
    }
    return index;
   });
   anchors.set(g,indices);return indices;
  };
  const grips=[['L',.171,-1],['R',-.076,1]].map(([side,y,sign])=>{
   const hand=rig.joints['hand'+side],foot=rig.joints['foot'+side],paw=hand.children.find(o=>o.userData.paw?.side===side&&o.geometry);
   const glove=paw||rig.gloveMeshes[side],ga=new T.Group(),boot=new T.Group();
   const shoe=foot.children.find(o=>o.visible&&o.userData.storyPart&&o.geometry);
   if(paw){hand.add(ga);ga.add(paw);ga.scale.set(1.12,1.02,1.09);}
   else{[...hand.children].forEach(o=>ga.add(o));hand.add(ga);ga.scale.set(1.19,1.07,1.16);}
   (shoe?[shoe]:[...foot.children]).forEach(o=>boot.add(o));foot.add(boot);boot.scale.set(1.10,1,1.085);
   return {side,y,sign,glove,foot,boot,paw,shoe};
  });
  function actualBox(obj,box=new T.Box3()){
   box.makeEmpty();
   obj.traverseVisible(o=>{
    if(!o.geometry)return;
    const a=o.geometry.attributes.position;
    for(let i=0;i<a.count;i++)box.expandByPoint(o.localToWorld(vertex.fromBufferAttribute(a,i)));
   });
   return box;
  }
  function solveLowerBody(){
   const j=rig.joints;
   // Root moves toward the pedestal during force transfer. Re-solve both
   // legs to the original floor anchors, then articulate the cuffs to shins.
   for(let i=0;i<2;i++){
    const {side,foot}=grips[i];
    const ankle=footPose[i].p,q=footPose[i].q;
    rig.solve(j['thigh'+side],j['knee'+side],foot,ankle,V(i?.10:-.10,0,1));
    rig.orient(foot,q.clone());
    const shin=rig.point(j['knee'+side]).sub(ankle).normalize().applyQuaternion(q.clone().invert());
    foot.userData.bootAnkle.quaternion.setFromUnitVectors(V(0,1,0),shin);
   }
  }
  let currentPad=PAD_Y;
  const deflect=(age,power)=>age>=IMPACT_AT&&age<414?(0.005+.008*clamp(power))*Math.sin(Math.PI*(age-IMPACT_AT)/49):0;
  function move(t,age,charge,swingLoad){
   const realAge=age,sink=deflect(realAge,swingLoad),padY=PAD_Y-sink;
   currentPad=padY;padPress.position.y=padY;
   if(realAge>=140&&realAge<IMPACT_AT)age=200*Math.pow((realAge-140)/(IMPACT_AT-140),1.26);
   else if(realAge>=IMPACT_AT&&realAge<=414)age=200+(realAge-IMPACT_AT)*.4;
   else if(realAge>414&&realAge<=530)age=221+65*(realAge-414)/116;
   else if(realAge>530)age=286+414*(realAge-530)/500;
   let p;
   if(realAge>=0&&realAge<140)p=blend(loadPose(swingLoad),wind,smooth(realAge/88));
   else if(age<0)p=loadPose(charge);
   else if(age<=78)p=blend(wind,apex,.38*(age/78)**2+.62*(age/78));
   else if(age<=156)p=blend(apex,drive,smooth((age-78)/78));
   else if(age<=200)p=blend(drive,hit,smooth((age-156)/44));
   else if(age<=221)p=hit;
   else if(age<=286)p=blend(hit,kick,smooth((age-221)/65));
   else if(age<=465)p=blend(kick,rise,smooth((age-286)/179));
   else p=blend(rise,ready,smooth((age-465)/235));
   // Route the handle around the near edge of the mane as it clears the crown.
   const pass=(age-78)/78;if(realAge>=140&&realAge<IMPACT_AT&&pass>0&&pass<1)p.p.x+=.133*Math.sin(Math.PI*pass);
   const j=rig.joints;
   rig.update(.088,'guard','one_two',{simulationTime:t/1000,keepFaceClear:true,advance:0,recoil:0,contactDrive:0,deferVisuals:true,stance:0,stanceWidth:.63,stanceDepth:.51});
   for(let i=0;i<2;i++){
    const side=grips[i].side,b=j['foot'+side];
    footPose[i]={p:rig.point(b),q:rig.parentRotation(b).multiply(b.quaternion)};
   }
   j.hips.position.y-=p.crouch;j.hips.position.z+=p.leanZ;j.hips.rotation.x+=p.lean*.26;
   j.hips.rotation.y+=p.twist*.53;j.spine.rotation.y+=p.twist*.24;j.chest.rotation.y+=p.twist*.23;
   j.spine.rotation.x+=p.lean*.47;j.chest.rotation.x+=p.lean*.27;
   j.head.rotation.x-=p.lean*.37;
   rig.root.updateMatrixWorld(true);solveLowerBody();
   mallet.position.copy(p.p);if(realAge>=IMPACT_AT&&realAge<=414)mallet.position.y-=sink;const loadBank=realAge<0?smooth(charge):realAge<140?mix(smooth(swingLoad),1,smooth(realAge/88)):1-smooth((realAge-140)/185);
   mallet.position.x-=.061*loadBank;
   mallet.quaternion.setFromAxisAngle(axisX,p.a).premultiply(bank.setFromAxisAngle(axisZ,-.375*loadBank));mallet.updateMatrixWorld(true);
   // On frames near impact check rendered vertices so corner bevels do not
   // cut inside the floor pad during approach or rebound.
   if(age>=150&&age<=286){
    actualBox(headGroup,headBounds);
    if(headBounds.min.y<padY)mallet.position.y+=padY-headBounds.min.y;
    mallet.updateMatrixWorld(true);
   }
   shaft.set(0,1,0).applyQuaternion(mallet.quaternion);
   for(let i=0;i<grips.length;i++){
    const {side,y,sign,glove}=grips[i],hand=j['hand'+side],elbow=j['elbow'+side],indices=palmAnchors(glove,side);
    const worldGrip=mallet.localToWorld(V(0,y,0)),dest=rig.root.worldToLocal(worldGrip.clone());
    const lift=Math.min(1,Math.max(0,(p.p.y-1.2)*1.9));
    const pole=V(sign*(.67+.13*lift),-.70+.19*lift,.18-.30*lift);
    const shoulder=rig.point(j['arm'+side]),lo=.185,hi=.662;
    const reach=aim=>aim.copy(shoulder.clone().add(aim.clone().sub(shoulder).clampLength(lo,hi)));
    const contact=V(),palm=V(),residual=V();
    let active=indices[0],bestAnchor=active;
    const run=aim=>{
     rig.solve(j['arm'+side],elbow,hand,reach(aim),pole);
     palm.copy(dest).sub(rig.point(hand)).normalize();rig.orientGlove(side,1,palm);
     glove.localToWorld(contact.fromBufferAttribute(glove.geometry.attributes.position,active));
     offset.copy(contact).sub(worldGrip);offset.addScaledVector(shaft,-offset.dot(shaft));
     if(offset.lengthSq()<1e-9)offset.set(sign,0,0);
     const skin=worldGrip.clone().add(offset.setLength(SHAFT_R+.001));
     return residual.copy(rig.root.worldToLocal(skin)).sub(rig.root.worldToLocal(contact.clone()));
    };
    const aim=dest.clone().add(V(sign*.105,.086,-.10));
    let best=aim.clone(),cost=Infinity;
    const relax=(seed,n)=>{
     for(let phase=0;phase<n;phase++){
      const dd=run(seed);
      if(dd.lengthSq()<cost){best.copy(seed);cost=dd.lengthSq();bestAnchor=active;}
      if(cost<.000004)return;
      seed.add(dd.clone().clampLength(0,.13).multiplyScalar(.67));
     }
    };
    relax(aim,12);
    if(cost>.000016){
     for(const [x,y,z] of [[.073,.137,.056],[.064,-.105,.082],[.094,.123,-.031],[-.069,.073,-.076],[.09,-.085,-.054],[-.065,.123,.07]]){
      relax(dest.clone().add(V(sign*x,y,z)),13);
      if(cost<.000004)break;
     }
    }
    if(cost>.00010){
     // The same held ring can meet different places on the same curved
     // palm during pronation. The wrist/cuff stays anatomically together.
     for(const candidate of indices.slice(1)){
      active=candidate;relax(best.clone(),10);
      if(cost<.000014)break;
     }
    }
    active=bestAnchor;run(best);
    const pa=contact.clone().sub(worldGrip),axial=pa.dot(shaft);
    gaps[i]=Math.hypot(pa.addScaledVector(shaft,-axial).length()-SHAFT_R,axial);
    wristGaps[i]=rig.point(hand).distanceTo(best);
   }
   // The displayed arms must use the final two-hand solve, not the original
   // boxing guard skeleton cached in the skinning shader.
   rig.syncSkin();
  }
  let disposed=false,lastPaint=-200,wasRest=false;
  const point=V(0,0,0);
  function paint(t,age=-1,charge=0,lift=0,force=false,swingLoad=1){
   if(disposed||r.getContext().isContextLost())return;
   const rest=(age<0&&charge===0)||age>=1030;
   if(!force&&((rest&&wasRest)||(t-lastPaint<36)))return;
   lastPaint=t;wasRest=rest;
   move(t,age,charge,swingLoad);
   puck.position.y=y0+(y1-y0)*clamp(lift/BELL_HEIGHT);
   puckEnds.forEach((o,i)=>{o.position.y=puck.position.y+(i?1:-1)*.035;});
   gong.rotation.z=lift>BELL_HEIGHT-7?.015*Math.sin((age-672)*.10)*clamp((960-age)/255):0;
   const vp=r.getViewport(vport),sc=r.getScissor(scissor),scOn=r.getScissorTest(),target=r.getRenderTarget(),shadow=r.shadowMap.enabled,clear=r.autoClear,dpr=r.getPixelRatio();
   r.getSize(size);const scale=Math.min(1,size.x*dpr/canvas.width,size.y*dpr/canvas.height,480/canvas.width);
   const w=Math.floor(canvas.width*scale),h=Math.floor(canvas.height*scale);if(w<1||h<1)return;
   try{
    r.setRenderTarget(null);r.autoClear=true;r.shadowMap.enabled=false;
    r.setViewport(0,0,w/dpr,h/dpr);r.setScissor(0,0,w/dpr,h/dpr);r.setScissorTest(true);r.render(scene,camera);
    ctx.drawImage(r.domElement,0,r.domElement.height-h,w,h,0,0,canvas.width,canvas.height);
    ctx.font='bold 23px Georgia, serif';ctx.textBaseline='middle';ctx.lineWidth=5;
    for(const [y,title,color] of [[y1,'1,500','#f5d9ad'],[prizeY,'1,000','#fff4a3'],[y0,'0','#d7cbb9']]){
     point.set(.245,y,.22);tower.localToWorld(point);point.project(camera);
     const x=(point.x*.5+.5)*canvas.width+7,b=(.5-point.y*.5)*canvas.height;
     ctx.strokeStyle='#122435';ctx.strokeText(title,x,b);ctx.fillStyle=color;ctx.fillText(title,x,b);
    }
   }finally{
    r.setRenderTarget(target);r.autoClear=clear;r.shadowMap.enabled=shadow;r.setViewport(vp);r.setScissor(sc);r.setScissorTest(scOn);
   }
  }
  function dispose(){
   if(disposed)return;disposed=true;
   rig.root.traverse(o=>{if(o.userData.paw||o.geometry?.userData.paw)return;if(o.geometry)geometries.add(o.geometry);for(const m of [].concat(o.material||[]))if(m)materials.add(m);});
   rig.skeleton?.dispose?.();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const tex of textures)tex.dispose();
  }
  try{paint(W.performance.now(),-1,0,0,true);}catch(error){dispose();throw error;}
  return {paint,dispose,measure(){
   scene.updateMatrixWorld(true);actualBox(headGroup,headBounds);
   for(let i=0;i<grips.length;i++){
    const {y,glove}=grips[i],a=glove.geometry.attributes.position,center=mallet.localToWorld(V(0,y,0));
    let near=Infinity,min=Infinity,ring=0;
    for(let q=0;q<a.count;q+=4){
     if(a.getZ(q)<.026||a.getY(q)>-.043||Math.abs(a.getX(q))>.077)continue;
     const delta=glove.localToWorld(vertex.fromBufferAttribute(a,q)).sub(center),span=delta.dot(shaft);
     if(Math.abs(span)<.075){const radial=delta.addScaledVector(shaft,-span).length()-SHAFT_R;near=Math.min(near,Math.abs(radial));min=Math.min(min,radial);ring++;}
    }
    surface[i]={near,min,ring};
   }
   const support=headGroup.getWorldPosition(V()),floorFace=headGroup.localToWorld(V(0,0,HEAD_FACE));
   const normal=faceN.clone().transformDirection(headGroup.matrixWorld);
   const ringY=ring.map(p=>headGroup.localToWorld(p.clone()).y);
   const centerFace=[floorFace.x,floorFace.z];
   const bodyHead=rig.joints.head.getWorldPosition(V()),neck=rig.joints.neck.getWorldPosition(V());
   const faceToHeadCenter=support.distanceTo(bodyHead),inMallet=new T.Matrix4().copy(mallet.matrixWorld).invert();
   const signed=(a,b)=>Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(0,Math.max(a,b));
   let skullToHead=Infinity,skullToShaft=Infinity;
   rig.joints.head.traverseVisible(o=>{
    if(!o.geometry)return;
    const a=o.geometry.attributes.position,tr=new T.Matrix4().multiplyMatrices(inMallet,o.matrixWorld);
    for(let n=0;n<a.count;n+=4){
     const p=vertex.fromBufferAttribute(a,n).applyMatrix4(tr);
     const headDistance=signed(Math.hypot(p.x,p.y-HEAD_Y)-HEAD_R,Math.abs(p.z)-HEAD_FACE);
     const shaftDistance=signed(Math.hypot(p.x,p.z)-.039,Math.max(-.279-p.y,p.y-.675));
     skullToHead=Math.min(skullToHead,headDistance);skullToShaft=Math.min(skullToShaft,shaftDistance);
    }
   });
   const obstacleTower=actualBox(towerBody),obstacleBase=actualBox(mainBase);
   const boxes=grips.map(({glove,boot})=>({boot:actualBox(boot),glove:actualBox(glove)}));
   const gapsFrom=(a,b)=>Math.max(b.min.x-a.max.x,a.min.x-b.max.x,b.min.y-a.max.y,a.min.y-b.max.y,b.min.z-a.max.z,a.min.z-b.max.z);
   const obstacles=boxes.map(x=>({boot:Math.min(gapsFrom(x.boot,obstacleTower),gapsFrom(x.boot,obstacleBase)),glove:Math.min(gapsFrom(x.glove,obstacleTower),gapsFrom(x.glove,obstacleBase)),soleY:x.boot.min.y}));
   const actorClear={head:bodyHead.toArray(),neck:neck.toArray(),headDistance:faceToHeadCenter,skullToHead,skullToShaft};
   const faceContact={normal:normal.toArray(),center:centerFace,y:floorFace.y,span:Math.max(...ringY)-Math.min(...ringY),barrelY:actualBox(barrel).min.y};
   const skinGap=Math.max(...grips.map(({side})=>{
    const joint=rig.joints['hand'+side],i=rig.bones.indexOf(joint),m=new T.Matrix4().multiplyMatrices(joint.matrixWorld,rig.skeleton.boneInverses[i]);
    const q=new T.Quaternion().setFromRotationMatrix(m),v=m.elements,tr=new T.Quaternion(v[12],v[13],v[14],0).multiply(q);
    return Math.max(...q.toArray().map((x,k)=>Math.abs(x-rig.dqReal[i].getComponent(k))),...tr.toArray().map((x,k)=>Math.abs(x*.5-rig.dqDual[i].getComponent(k))));
   }));
   return {skinGap,faceContact,actorClear,obstacles,deck:{planeY:actualBox(floor).max.y,plinthY:obstacleBase.min.y,mastUp:V(0,1,0).transformDirection(tower.matrixWorld).toArray()},outfit:streetCostume?'street':'kit',paws:grips.map(x=>x.paw?.userData.shape||''),gaps:[...gaps],surface:surface.map(x=>({...x})),wristGaps:[...wristGaps],hammerMin:headBounds.min.toArray(),hammerMax:headBounds.max.toArray(),headCenter:support.toArray(),padTop:currentPad,pad:[padX,padZ],puckY:puck.position.y,prizeY,maxY:y1,cam:camera,towerTop:[towerX,4.03,towerZ]};
  }};
 }
 function thudVoice(W){
  // Shared game mixer, one tiny filtered buffer. No independent audio output
  // to bypass the user's sound setting.
  const mix=W.app?.audio,ctx=mix?.ctx;
  if(!ctx||!mix.playSample||!ctx.createBuffer)return null;
  const out=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.25),ctx.sampleRate),d=out.getChannelData(0);let seed=991,lp=0;
  for(let i=0;i<d.length;i++){
   const t=i/ctx.sampleRate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   lp=lp*.83+(seed/2147483648-1)*.17;
   d[i]=(Math.sin(2*Math.PI*(70*t-92*t*t))*.61*Math.exp(-t*22)+lp*.53*Math.exp(-t*39))*Math.min(1,t/.004);
  }
  return {play(power){
   try{mix.playSample(out,.12+.22*clamp(power),1,0,420);}catch{/* audio optional */}
  }};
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
  // A baked mechanical face, live gauge around its recess, and a quiet
  // exit control on the booth frame. The meter also stays exposed in the AX tree.
  const actions=el('footer','fair-striker-actions'),back=el('button','fair-striker-back'),hit=el('button','fair-striker-hit');
  back.type=hit.type='button';back.setAttribute('aria-label',w.back);back.title=w.back;
  back.innerHTML='<svg aria-hidden="true" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="11.15" stroke="#936b47"/><path d="m17.8 11.4-4.7 4.6 4.7 4.6" stroke="#f4d399" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 16h1.6m17.8 0h1.6" stroke="#c39b71" stroke-width="1.25" stroke-linecap="round"/></svg>';
  const face=el('span','fair-striker-device');face.setAttribute('aria-hidden','true');
  face.innerHTML='<svg class="fair-striker-face-fallback" viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="34" fill="#20292b" stroke="#b48652" stroke-width="3"/><path d="m29 49 18-19m-8-7 16 15m-13-17-7 8m21 5-7 8" stroke="#ffdfa2" stroke-width="3.7" stroke-linecap="round"/></svg><img alt="" width="192" height="192" class="fair-striker-face-image" src="./assets/fair/high-striker-medallion.webp"><svg class="fair-striker-rim" viewBox="0 0 80 80" fill="none"><defs><linearGradient id="striker-gauge-hot" x1="9" y1="66" x2="64" y2="15" gradientUnits="userSpaceOnUse"><stop stop-color="#e9a057"/><stop offset=".75" stop-color="#ffe4a7"/><stop offset="1" stop-color="#fff6d0"/></linearGradient></defs><path class="fair-striker-rim-track" pathLength="100" d="M18 62 A31.12 31.12 0 1 1 62 62"/><path class="fair-striker-rim-amount" pathLength="100" stroke-dasharray="0 100" d="M18 62 A31.12 31.12 0 1 1 62 62"/><path class="fair-striker-rim-target" d="m67.4 29.7 4.7-1.8"/></svg>';
  const baked=face.querySelector('img');
  baked.addEventListener('load',()=>{face.dataset.baked='yes';},{once:true});
  if(baked.complete&&baked.naturalWidth)face.dataset.baked='yes';
  const ringAmount=face.querySelector('.fair-striker-rim-amount');
  const caption=el('span','fair-striker-caption',w.hit);
  const hitCaption=value=>{caption.textContent=value;hit.setAttribute('aria-label',value);hit.title=value;};
  hitCaption(w.hit);hit.append(face,caption);
  stage.append(back);actions.append(hit);board.append(head,stage,hint,bubble,meter,actions);parent.append(board);
  const canvas=el('canvas','fair-striker-view');canvas.width=720;canvas.height=630;canvas.setAttribute('aria-hidden','true');stage.prepend(canvas);
  let actor=null;try{actor=strikerStage(W,canvas);}catch{/* retain same playability on unsupported or lost context */}
  if(actor)stage.dataset.rig='on';else canvas.remove();
  let thud=null;
  let charging=null,id=null,key=null,strike=null,frame=0,finished=false,disposed=false,latest=null;
  const now=()=>W.performance.now();
  const displayPower=n=>{
   const power=clamp(n)*100;
   ringAmount.setAttribute('stroke-dasharray',power.toFixed(2)+' 100');
   meter.setAttribute('aria-valuenow',String(Math.round(power)));
   hit.dataset.zone=power>=75.5?'prize':'normal';
  };
  function paint(t){
   if(disposed)return;
   if(charging!==null){
    const p=strength(t-charging);displayPower(p);actor?.paint(t,-1,p,0);
    hammer.setAttribute('transform',`rotate(${reduced?0:-49*p} 361 398)`);
   }else if(strike){
    const d=t-strike.at, flight=Math.max(0,d-IMPACT_AT), target=strike.ring?BELL_HEIGHT:tower(strike.score),
      peak=reduced?target:target*Math.sin(Math.min(flight/300,1)*Math.PI/2)*Math.exp(-Math.max(0,d-855)/390);
    actor?.paint(t,reduced?(d<IMPACT_AT?IMPACT_AT:1030):d,0,d<IMPACT_AT?0:peak,false,strike.load);
    if(d>=IMPACT_AT&&!strike.hit){
     strike.hit=true;thud?.play(strike.load);
     best.textContent=w.best+' · '+strike.best;
     bubble.textContent=w.attempt(strike.tries,TRIES)+' · '+strike.score+' · '+(strike.score>=WIN?w.good:w.miss);
    }
    if(strike.ring&&flight>=300&&!strike.rung){
     strike.rung=true;bubble.textContent=w.attempt(strike.tries,TRIES)+' · '+strike.score+' · '+w.bell;
    }
    puck.setAttribute('transform',`translate(0 ${-peak})`);
    hammer.setAttribute('transform',`rotate(${reduced?0:24*Math.sin(Math.min(d,390)/390*Math.PI)} 361 398)`);
    bell.style.filter=strike.ring&&d>605&&d<990?'brightness(1.45)':'';
    if(d>=ROUND_BEAT){
     latest=strike;strike=null;hammer.removeAttribute('transform');
     if(latest.done&&!finished){
      actor?.paint(t,ROUND_BEAT,0,tower(latest.best),true);
      finished=true;hit.disabled=true;actions.hidden=true;back.hidden=true;
      puck.setAttribute('transform',`translate(0 ${-tower(latest.best)})`);bell.style.filter=latest.best>=1475?'brightness(1.25)':'';
      bubble.textContent=w.result+' · '+w.best+': '+latest.best;
      onFinish(model.result());
     }else{puck.setAttribute('transform','translate(0 0)');actor?.paint(t,-1,0,0,true);displayPower(0);hit.disabled=false;}
     return;
    }
   }
   if(charging!==null||strike)frame=W.requestAnimationFrame(paint);
  }
  function begin(stamp=now()){
   if(disposed||finished||strike||charging!==null)return false;
   charging=stamp;hit.dataset.holding='yes';thud=thud||thudVoice(W);hitCaption(w.charge);displayPower(0);
   W.cancelAnimationFrame(frame);frame=W.requestAnimationFrame(paint);return true;
  }
  function release(stamp=now()){
   if(charging===null||disposed)return false;
   const ms=Math.max(0,stamp-charging);charging=null;delete hit.dataset.holding;
   const v=model.strike(ms);if(!v)return false;
   strike={...v,at:now(),load:strength(ms)};hitCaption(w.hit);hit.disabled=true;
   bubble.textContent=w.attempt(v.tries,TRIES)+' · '+w.swinging;
   displayPower(strength(ms));W.cancelAnimationFrame(frame);frame=W.requestAnimationFrame(paint);return true;
  }
  function cancel(){
   charging=null;id=key=null;delete hit.dataset.holding;displayPower(0);hammer.removeAttribute('transform');hitCaption(w.hit);if(!strike&&!finished)actor?.paint(now(),-1,0,0,true);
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
 return {ID,MAX,WIN,TRIES,PEAK,IMPACT_AT,ROUND_BEAT,strength,score,tower,match,open,strikerStage};
});
