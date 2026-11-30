/* Duck Targets: painted mechanical cutouts. Pointer targets plus an equivalent timing control. */
(function(root){
'use strict';
const TOTAL=10, GOAL=7, PASS=1550, GAP=230;
const copy={
 en:['Duck Targets','MIDNIGHT FAIR · TIN DUCKS','Tag the moving cutout or press Tag as it crosses the gold band. Tag seven of ten.','Tag','Score','Pass','Tagged!','Missed','Round complete','Back to fair','Painted duck','Ready'],
 he:['מטרות ברווזים','יריד חצות · ברווזי פח','געו בברווז הנע או לחצו על סימון כשהוא חוצה את הפס הזהוב. סמנו שבעה מתוך עשרה.','סימון','ניקוד','סיבוב','סומן!','פספוס','הסיבוב הסתיים','חזרה ליריד','ברווז מצויר','מוכנים'],
 ru:['Уточки','ПОЛУНОЧНАЯ ЯРМАРКА · ЖЕСТЯНЫЕ УТКИ','Коснитесь фигурки или нажмите «Метка», когда она пересекает золотую полосу. Наберите семь из десяти.','Метка','Очки','Проход','Есть!','Мимо','Раунд окончен','На ярмарку','Нарисованная утка','Готово']
};
function model(){
 let elapsed=0, pass=0, score=0, tagged=false, done=false;
 const snap=()=>({pass,score,done,tagged,progress:Math.min(1,elapsed/PASS),visible:!done&&elapsed<PASS&&!tagged});
 function advance(dt){
  if(done||!Number.isFinite(dt)||dt<=0)return snap();
  elapsed+=dt;
  while(elapsed>=PASS+GAP&&!done){
   elapsed-=PASS+GAP;pass++;tagged=false;done=pass===TOTAL;
  }
  return snap();
 }
 function tag(timing=false){
  if(done||tagged||elapsed>=PASS||timing&&(elapsed/PASS<.35||elapsed/PASS>.65))return false;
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
 const target=make('button','fd-duck',board);target.type='button';target.tabIndex=-1;target.setAttribute('aria-label',L[10]);
 target.innerHTML='<svg viewBox="0 0 72 64" aria-hidden="true"><path d="M5 44Q10 49 19 43L31 35c-5-5-6-12-2-19C35 5 51 4 57 15c2 3 2 5 2 8l11 3-3 7-11 1-2 5c4 6 3 11-2 16-7 7-38 6-45-1z" fill="#ffe08b" stroke="#3c241e" stroke-width="3"/><path d="M56 23l13 3-2 7-11 1" fill="#ed8e32"/><circle cx="49" cy="18" r="3" fill="#30352d"/><path d="M15 50q12-9 29-7-5 11-21 11" fill="#df9a47" stroke="#a36136" stroke-width="2"/><path d="M35 56v6h10v-6" stroke="#73442f" stroke-width="3" /></svg>';
 const footer=make('footer','fd-footer',shell);
 const counter=(tag,cls,label)=>{const n=make(tag,cls,footer,label+': ');const v=make('bdi','fd-value',n);v.dir='ltr';return v;};
 const points=counter('strong','fd-points',L[4]),passLabel=counter('span','fd-count',L[5]);
 const hit=make('button','fd-tag',shell,L[3]);hit.type='button';
 const status=make('p','fd-status',shell,L[11]);status.setAttribute('role','status');
 const game=model();let frame=0,last=null,dead=false,reported=false,seen=-1,lastTag=-1;
 function paint(s){
  points.textContent=s.score+' / '+GOAL;
  passLabel.textContent=Math.min(TOTAL,s.pass+1)+' / '+TOTAL;
  if(s.pass!==seen){if(seen>=0&&s.pass<TOTAL)status.textContent=lastTag===seen?L[6]:L[7];seen=s.pass;}
  shell.dataset.pass=s.pass;shell.dataset.score=s.score;
  const dir=s.pass%2, u=dir?1-s.progress:s.progress;
  target.style.left=(9+82*u)+'%';target.style.top=(29+(s.pass%3)*22)+'%';target.classList.toggle('fd-reverse',!!dir);
  target.hidden=!s.visible;hit.classList.toggle('fd-ready',s.progress>=.35&&s.progress<=.65&&s.visible);
  if(s.done&&!reported){reported=true;hit.disabled=true;status.textContent=L[8];onFinish(game.result());}
 }
 function loop(t){
  if(dead)return;
  if(document.hidden||parent.inert){last=null;frame=requestAnimationFrame(loop);return;}
  const s=game.advance(last===null?0:Math.min(90,t-last));last=t;paint(s);
  if(!s.done)frame=requestAnimationFrame(loop);
 }
 function pick(timing){if(dead||document.hidden||parent.inert)return;if(game.tag(timing)){status.textContent=L[6];lastTag=game.snap().pass;paint(game.snap());}else if(timing)status.textContent=L[7];}
 target.addEventListener('click',()=>pick(false));
 hit.addEventListener('click',()=>pick(true));
 function dispose(){if(dead)return;dead=true;cancelAnimationFrame(frame);shell.remove();}
 function leave(){if(dead)return;dispose();onExit();}
 exit.addEventListener('click',leave);
 paint(game.snap());frame=requestAnimationFrame(loop);
 return {dispose,exit:leave,snapshot:game.snap};
}
const api={open,model,TOTAL,GOAL,PASS,GAP};
if(typeof module==='object'&&module.exports)module.exports=api;else root.FairDuckGame=api;
})(typeof window==='undefined'?globalThis:window);
