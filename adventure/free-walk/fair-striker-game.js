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
  let charging=null,id=null,key=null,strike=null,frame=0,finished=false,disposed=false,latest=null;
  const now=()=>W.performance.now();
  const displayPower=n=>{fill.style.transform='scaleX('+n+')';meter.setAttribute('aria-valuenow',String(Math.round(n*100)));};
  function paint(t){
   if(disposed)return;
   if(charging!==null){
    const p=strength(t-charging);displayPower(p);
    hammer.setAttribute('transform',`rotate(${reduced?0:-49*p} 361 398)`);
   }else if(strike){
    const d=t-strike.at, target=strike.ring?BELL_HEIGHT:tower(strike.score),
      peak=reduced?target:target*Math.sin(Math.min(d/470,1)*Math.PI/2)*Math.exp(-Math.max(0,d-680)/390);
    puck.setAttribute('transform',`translate(0 ${-peak})`);
    hammer.setAttribute('transform',`rotate(${reduced?0:24*Math.sin(Math.min(d,390)/390*Math.PI)} 361 398)`);
    bell.style.filter=strike.ring&&d>380&&d<760?'brightness(1.45)':'';
    if(d>=850){
     latest=strike;strike=null;hammer.removeAttribute('transform');
     if(latest.done&&!finished){
      finished=true;hit.disabled=true;actions.hidden=true;
      puck.setAttribute('transform',`translate(0 ${-tower(latest.best)})`);bell.style.filter=latest.best>=1475?'brightness(1.25)':'';
      bubble.textContent=w.result+' · '+w.best+': '+latest.best;
      onFinish(model.result());
     }else{puck.setAttribute('transform','translate(0 0)');hit.disabled=false;}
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
   charging=null;id=key=null;displayPower(0);hammer.removeAttribute('transform');hit.textContent=w.hit;
  }
  function dispose(){
   if(disposed)return;disposed=true;W.cancelAnimationFrame(frame);W.removeEventListener('blur',cancel);board.remove();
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
  back.onclick=exit;W.addEventListener('blur',cancel);
  return {dispose,exit,snapshot:()=>({charging:charging!==null,points:latest?.score??null,busy:!!strike,finished,result:model.result()})};
 }
 return {ID,MAX,WIN,TRIES,PEAK,strength,score,tower,match,open};
});
