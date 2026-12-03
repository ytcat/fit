/* Duck Targets: painted mechanical cutouts. Pointer targets plus an equivalent timing control. */
(function(root){
'use strict';
const TOTAL=10, GOAL=7, PASS=1550, GAP=230;
// Ten paid scoring passes are part of the legacy receipt contract. Four
// passes offer a choice of two cutouts, but can still award only one point.
const COURSE=Object.freeze([
 [1660,0], [1280,1,4], [1790,2], [1430,3,0], [1170,4],
 [1710,0], [1340,2,3], [1860,1], [1240,3,4], [1510,4]
].map(Object.freeze));
const CUTOUTS=COURSE.reduce((n,p)=>n+p.length-1,0);
const duration=pass=>COURSE[pass]?.[0]??PASS;
const copy={
 en:['Duck Targets','MIDNIGHT FAIR · TIN DUCKS','Tap a tin duck, or drag the sight and release to fire. The gold band works with the Tag button. Score in seven of ten passes.','Tag','Score','Pass','Tagged!','Missed','Round complete','Back to fair','Tin duck','Ready','Cutouts'],
 he:['מטרות ברווזים','יריד חצות · ברווזי פח','געו בברווז פח, או גררו את הכוונת ושחררו כדי לקלוע. כפתור הסימון פועל בפס הזהוב. צברו נקודה בשבעה מעשרה מעברים.','סימון','ניקוד','מעבר','סומן!','פספוס','הסיבוב הסתיים','חזרה ליריד','ברווז פח','מוכנים','מטרות'],
 ru:['Уточки','ПОЛУНОЧНАЯ ЯРМАРКА · ЖЕСТЯНЫЕ УТКИ','Коснитесь утки или перетащите прицел и отпустите. Кнопка «Метка» работает в золотой полосе. Попадите в семи из десяти проходов.','Метка','Очки','Проход','Есть!','Мимо','Раунд окончен','На ярмарку','Жестяная утка','Готово','Мишени']
};
const COSTUMES=[
 '<path d="M28 16v-3q4-12 19-11 13 1 13 11v4l-15-2z" fill="#53bcd0" stroke="#163756" stroke-width="2"/><path d="M26 14q18-5 36 1l-1 3-33-1z" fill="#fff2c9"/>',
 '<path d="M26 36q18 8 29-1l-2 6q-14 7-27-1zm10 8-2 11 10-4-4-9" fill="#df5274" stroke="#6a2147" stroke-width="2"/>',
 '<path d="M28 17q1-17 17-16 11 0 13 13l-3 3z" fill="#ae89e8" stroke="#45335c" stroke-width="2"/><circle cx="59" cy="15" r="5" fill="#f6e0ff"/>',
 '<path d="M11 47q16-3 21-11l9 3 5 16q-22 5-35-1z" fill="#469c79" stroke="#245d64" stroke-width="2"/><path d="M24 51l10-3" stroke="#fff2c9" stroke-width="2"/>',
 '<path d="M30 13q8-12 21-8l6 8-8 3-12-1z" fill="#f8bc64" stroke="#84434b" stroke-width="2"/><path d="M27 14q14-4 32-1" stroke="#b84f67" stroke-width="4" stroke-linecap="round"/>'
];
function model(){
 let elapsed=0,pass=0,score=0,tagged=false,done=false,cutouts=0;
 const snap=()=>{
  const span=duration(pass),progress=Math.min(1,elapsed/span);
  return {pass,score,done,tagged,cutouts,span,progress,visible:!done&&elapsed<span&&!tagged,
    styles:done?[]:COURSE[pass].slice(1)};
 };
 function advance(dt){
  if(done||!Number.isFinite(dt)||dt<=0)return snap();
  elapsed+=dt;
  while(elapsed>=duration(pass)+GAP&&!done){
   elapsed-=duration(pass)+GAP;cutouts+=COURSE[pass].length-1;pass++;tagged=false;done=pass===TOTAL;
  }
  return snap();
 }
 function tag(timing=false){
  const s=snap();
  if(!s.visible||timing&&(s.progress<.35||s.progress>.65))return false;
  tagged=true;score++;return true;
 }
 return {snap,advance,tag,result:()=>done?{id:'duck-targets',score,throws:TOTAL,won:score>=GOAL}:null};
}
function open({parent,lang='en',onExit=()=>{},onFinish=()=>{}}={}){
 if(!parent?.isConnected)return null;
 const L=copy[lang]||copy.en;
 const make=(name,cls,host,txt)=>{const e=document.createElement(name);e.className=cls;if(txt){e.textContent=txt;e.dir='auto';}host.append(e);return e;};
 const shell=make('section','fd-shell',parent);shell.dir='ltr';
 const head=make('header','fd-head',shell), title=make('div','fd-heading',head);
 make('small','fd-kicker',title,L[1]);make('h2','fd-title',title,L[0]);
 const exit=make('button','fd-exit',head,L[9]);exit.type='button';
 make('p','fd-help',shell,L[2]);
 const board=make('div','fd-board',shell);
 for(let k=0;k<3;k++)make('div','fd-rail',board);
 make('div','fd-gold',board);
 const duckArt='<svg viewBox="0 0 72 64" aria-hidden="true"><path d="M5 44Q10 49 19 43L31 35c-5-5-6-12-2-19C35 5 51 4 57 15c2 3 2 5 2 8l11 3-3 7-11 1-2 5c4 6 3 11-2 16-7 7-38 6-45-1z" fill="#ffe08b" stroke="#3c241e" stroke-width="3"/><path d="M56 23l13 3-2 7-11 1" fill="#ed8e32"/><circle cx="49" cy="18" r="3" fill="#30352d"/><path d="M15 50q12-9 29-7-5 11-21 11" fill="#df9a47" stroke="#a36136" stroke-width="2"/><path d="M35 56v6h10v-6" stroke="#73442f" stroke-width="3" /></svg>';
 const targets=[0,1].map(k=>{
  const duck=make('button','fd-duck',board);duck.type='button';duck.tabIndex=-1;
  duck.setAttribute('aria-label',L[10]+' '+(k+1));return duck;
 });
 const sight=make('div','fd-sight',board);sight.setAttribute('aria-hidden','true');
 const toy=make('div','fd-toy',board);toy.setAttribute('aria-hidden','true');
 toy.innerHTML='<svg viewBox="0 0 104 63"><path d="M18 42q-8-2-8-9v-9q0-9 12-11l13-3 3-6h22l4 9 18 3q11 3 12 12v9q-1 7-9 8l-19 2-4 10H42l-7-14z" fill="#48b8cf" stroke="#153848" stroke-width="4"/><path d="M31 15h42l-4 19H35z" fill="#a56fe0"/><path d="M82 17h12q6 2 6 9v10q0 7-8 8H79l4-10z" fill="#ff9a51" stroke="#713c53" stroke-width="3"/><path d="m51 15 3 6 7 1-5 4 2 7-7-4-6 4 2-7-5-4 7-1z" fill="#ffe595"/><circle cx="23" cy="27" r="4" fill="#ffe595"/></svg>';
 const footer=make('footer','fd-footer',shell);
 const counter=(tag,cls,label)=>{const n=make(tag,cls,footer,label+': ');const v=make('bdi','fd-value',n);v.dir='ltr';return v;};
 const points=counter('strong','fd-points',L[4]),passLabel=counter('span','fd-count',L[5]),cutoutLabel=counter('span','fd-cutouts',L[12]);
 const hit=make('button','fd-tag',shell,L[3]);hit.type='button';
 if(!document.activeElement||document.activeElement===document.body)hit.focus({preventScroll:true});
 const status=make('p','fd-status',shell,L[11]);status.setAttribute('role','status');
 const game=model();let frame=0,last=null,dead=false,reported=false,seen=-1,lastTag=-1;
 function paint(s){
  points.textContent=s.score+' / '+GOAL;
  passLabel.textContent=Math.min(TOTAL,s.pass+1)+' / '+TOTAL;
  if(s.pass!==seen){if(seen>=0&&s.pass<TOTAL)status.textContent=lastTag===seen?L[6]:L[7];seen=s.pass;}
  shell.dataset.pass=s.pass;shell.dataset.score=s.score;
  cutoutLabel.textContent=Math.min(CUTOUTS,s.cutouts+s.styles.length)+' / '+CUTOUTS;
  shell.dataset.cutouts=s.cutouts; shell.dataset.span=s.span;
  targets.forEach((duck,k)=>{
   const style=s.styles[k],reverse=(s.pass+k)%2===1,travel=k?s.progress**1.32:s.progress,u=reverse?1-travel:travel;
   duck.hidden=!s.visible||style===undefined;
   if(style===undefined)return;
   if(duck.dataset.outfit!==String(style)){
    duck.innerHTML=duckArt.replace('</svg>',COSTUMES[style]+'</svg>');duck.dataset.outfit=style;
   }
   duck.style.left='clamp(32px, '+(9+82*u)+'%, calc(100% - 32px))';
   duck.style.top=(28+((s.pass+k)%3)*22)+'%';duck.classList.toggle('fd-reverse',reverse);
  });
  hit.classList.toggle('fd-ready',s.progress>=.35&&s.progress<=.65&&s.visible);
  if(s.done&&!reported){reported=true;hit.disabled=true;status.textContent=L[8];onFinish(game.result());}
 }
 function loop(t){
  if(dead)return;
  if(document.hidden||parent.inert){last=null;frame=requestAnimationFrame(loop);return;}
  const s=game.advance(last===null?0:Math.min(90,t-last));last=t;paint(s);
  if(!s.done)frame=requestAnimationFrame(loop);
 }
 let pointer=null;
 function aim(x,y){
  const r=board.getBoundingClientRect(), px=Math.max(0,Math.min(1,(x-r.left-board.clientLeft)/Math.max(1,board.clientWidth))),
    py=Math.max(0,Math.min(1,(y-r.top-board.clientTop)/Math.max(1,board.clientHeight)));
  sight.style.left=px*100+'%';sight.style.top=py*100+'%';
  const dx=(px-.5)*board.clientWidth,dy=(py-.94)*board.clientHeight;
  const angle=Math.atan2(Math.min(-12,dy),dx)*180/Math.PI;
  toy.style.setProperty('--fd-aim',Math.round(angle)+'deg');
 }
 function pick(timing){if(dead||document.hidden||parent.inert)return;if(game.tag(timing)){status.textContent=L[6];lastTag=game.snap().pass;paint(game.snap());}else status.textContent=L[7];}
 board.addEventListener('pointerdown',e=>{
  if(pointer!==null||!e.isPrimary||e.button!==0)return;
  pointer=e.pointerId; aim(e.clientX,e.clientY);
  board.setPointerCapture?.(e.pointerId);
 });
 board.addEventListener('pointermove',e=>{if(pointer===e.pointerId||pointer===null&&e.pointerType==='mouse')aim(e.clientX,e.clientY);});
 board.addEventListener('pointercancel',e=>{if(pointer===e.pointerId)pointer=null;});
 board.addEventListener('lostpointercapture',e=>{if(pointer===e.pointerId)pointer=null;});
 board.addEventListener('pointerup',e=>{
  if(pointer!==e.pointerId)return;
  pointer=null;aim(e.clientX,e.clientY);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)toy.animate?.(
   [{filter:'brightness(1.65)',translate:'0 3px'},{filter:'brightness(1)',translate:'0 0'}],{duration:155});
  const selected=document.elementFromPoint(e.clientX,e.clientY)?.closest('.fd-duck');
  if(selected&&targets.includes(selected)&&!selected.hidden)pick(false);
  else if(game.snap().visible)status.textContent=L[7];
 });
 // Keyboard activation stays equivalent to the visible gold timing band.
 hit.addEventListener('click',()=>pick(true));
 function dispose(){if(dead)return;dead=true;cancelAnimationFrame(frame);shell.remove();}
 function leave(){if(dead)return;dispose();onExit();}
 exit.addEventListener('click',leave);
 paint(game.snap());frame=requestAnimationFrame(loop);
 return {dispose,exit:leave,snapshot:game.snap};
}
const api={open,model,TOTAL,GOAL,PASS,GAP,COURSE,CUTOUTS,duration};
if(typeof module==='object'&&module.exports)module.exports=api;else root.FairDuckGame=api;
})(typeof window==='undefined'?globalThis:window);
