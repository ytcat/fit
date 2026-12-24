/* Super Punch challenge HUD. The fight model owns deadlines, inputs, and all results. */
(() => {
 'use strict';
 const WORDS={
  en:{title:'Super Punch',hint:'Tap your fight buttons in this order',cancel:'Cancel',progress:(i,n)=>i+' of '+n,wrong:'Wrong move. Sequence stopped.',expired:'Time ran out.',blocked:'Super Punch blocked. Keep boxing.',missed:'Super Punch missed. Keep boxing.',landed:'Hit landed. Keep boxing.',cancelled:'Sequence cancelled.',canceled:'Sequence cancelled.',ready:'Sequence complete!',active:'Finishing punch',success:'Sequence complete!',help:'Super Punch: follow the shown punch sequence to unleash a finishing move.',moves:{jab:'Jab',cross:'Cross',hook:'Hook',uppercut:'Uppercut'},names:{sunday_punch:'Sunday Uppercut',thunder_cross:'Thunder cross',cyclone_hook:'Cyclone hook'}},
  he:{title:'מכת סיום',hint:'לחצו על כפתורי הקרב לפי הסדר',cancel:'ביטול',progress:(i,n)=>i+' מתוך '+n,wrong:'מכה שגויה. הרצף הופסק.',expired:'הזמן נגמר.',blocked:'מכת הסיום נחסמה. הקרב ממשיך.',missed:'מכת הסיום החטיאה. הקרב ממשיך.',landed:'המכה פגעה. הקרב ממשיך.',cancelled:'הרצף בוטל.',canceled:'הרצף בוטל.',ready:'הרצף הושלם!',active:'מכת סיום',success:'הרצף הושלם!',help:'כשהמכה זמינה, בצעו את רצף האגרופים שמופיע על המסך כדי להפעיל אותה.',moves:{jab:'ג׳אב',cross:'קרוס',hook:'הוק',uppercut:'אפרקאט'},names:{sunday_punch:'אפרקאט סאנדיי',thunder_cross:'קרוס רעם',cyclone_hook:'הוק ציקלון'}},
  ru:{title:'Суперудар',hint:'Нажимайте боевые кнопки по порядку',cancel:'Отмена',progress:(i,n)=>i+' из '+n,wrong:'Не тот удар. Серия прервана.',expired:'Время вышло.',blocked:'Суперудар заблокирован. Бой продолжается.',missed:'Суперудар не попал. Бой продолжается.',landed:'Удар попал. Бой продолжается.',cancelled:'Серия отменена.',canceled:'Серия отменена.',ready:'Серия выполнена!',active:'Добивающий удар',success:'Серия выполнена!',help:'Чтобы выполнить суперудар, повторите показанную последовательность ударов.',moves:{jab:'Джеб',cross:'Кросс',hook:'Хук',uppercut:'Апперкот'},names:{sunday_punch:'Сандей-апперкот',thunder_cross:'Громовой кросс',cyclone_hook:'Хук-циклон'}}
 };
 const moves=new Set(['jab','cross','hook','uppercut']);
 const t=lang=>WORDS[lang]||WORDS.en;
 const finite=(v,f=0)=>Number.isFinite(v)?v:f;
 const clamp=x=>Math.min(1,Math.max(0,x));
 function view(m,actor){
  if(!m||!actor||m.result||m.phase!=='round')return null;
  const c=m.finisherChallenge;
  if(c?.actor===actor&&Array.isArray(c.sequence)&&c.sequence.length&&c.sequence.every(x=>moves.has(x))){
   const n=c.sequence.length,index=Math.min(n,Math.max(0,Math.floor(finite(c.index)))),deadline=finite(c.deadline,Infinity);
   return {type:'challenge',id:c.id,sequence:c.sequence,index,deadline,remaining:Math.max(0,deadline-finite(m.time))};
  }
  const f=m.finisherChallengeFeedback;
  if(f?.actor===actor&&typeof f.status==='string'&&finite(f.until)>finite(m.time)){
   const sequence=Array.isArray(f.sequence)&&f.sequence.every(x=>moves.has(x))?f.sequence:[];
   const complete=f.status==='ready'||f.status==='success';
   return {type:'feedback',status:f.status,id:f.id,sequence,index:complete?sequence.length:Math.min(sequence.length,Math.max(0,finite(f.index)))};
  }
  // The sequence-complete cue expires as the actual standalone strike
  // begins. Keep its name visible while that move is still being played.
  const a=m.fighters?.[actor]?.action;
  if(m.standaloneFinishers&&a?.standaloneFinisher&&typeof a.finisher==='string'&&
      !(f?.actor===actor&&['blocked','missed','landed'].includes(f.status))){
   return {type:'active',status:'active',id:a.finisher,sequence:[],index:0};
  }
  return null;
 }
 function boot(){
  const stage=document.getElementById('stageContainer'),app=window.app,e=app?.engine;
  if(!stage||!e||stage.querySelector('.sp-challenge'))return;
  const make=(tag,cls)=>{const a=document.createElement(tag);a.className=cls;return a;};
  const panel=make('section','sp-challenge'),top=make('div','sp-challenge-top'),title=make('strong','sp-challenge-title');
  const cancel=make('button','sp-challenge-cancel'),steps=make('ol','sp-challenge-steps'),message=make('p','sp-challenge-message'),clock=make('div','sp-challenge-clock'),track=make('span','sp-challenge-track'),bar=make('i','sp-challenge-bar'),timer=make('span','sp-challenge-time');
  const live=make('span','sp-challenge-sr');
  panel.hidden=true;cancel.type='button';steps.dir='ltr';clock.dir='ltr';clock.setAttribute('aria-hidden','true');
  live.setAttribute('role','status');live.setAttribute('aria-live','polite');live.setAttribute('aria-atomic','true');
  top.append(title,cancel);track.append(bar);clock.append(track,timer);panel.append(top,message,steps,clock,live);stage.append(panel);
  const match=()=>e.targetMode==='fight'&&e.arena?.mode==='fight'?e.arena.fightView?.match:null;
  const player=()=>e.player?.enabled?e.player.actor?.():null;
  let previous='',shownMatch=null,windowKey='',windowSize=0,highlight=null;
  function setHighlight(move){
   const b=move&&stage.querySelector('#fighterPad [data-pad="'+move+'"]');
   if(b===highlight)return;
   highlight?.removeAttribute('data-sp-cue');highlight=b||null;
   highlight?.setAttribute('data-sp-cue','true');
  }
  cancel.addEventListener('pointerdown',ev=>ev.stopPropagation());
  cancel.addEventListener('click',ev=>{
   ev.stopPropagation();const m=match();
   if(view(m,player())?.type==='challenge')m.cancelFinisherChallenge?.(player());
   paint();
  });
  function paint(){
   const m=match(),actor=player(),v=view(m,actor),lang=app.lang||'en',w=t(lang);
   if(m!==shownMatch){shownMatch=m;previous='';windowKey='';}
   const status=(v?.type==='feedback'||v?.type==='active')&&w[v.status];
   if(!v||v.type!=='challenge'&&!status){if(!panel.hidden){panel.hidden=true;live.textContent='';window.GameModes?.place?.();}setHighlight(null);previous='';windowKey='';return;}
   if(panel.hidden)panel.hidden=false;
   panel.dir='ltr';title.dir=message.dir=cancel.dir='auto';
   panel.dataset.presentation=v.type;
   panel.dataset.status=v.status||'';
   const challenge=v.type==='challenge';
   const strip=v.sequence?.length>0;
   panel.dataset.hasSequence=String(strip);
   const k=[lang,v.type,v.status,v.id,v.sequence?.join(','),v.index,v.deadline,typeof m.cancelFinisherChallenge].join('|');
   if(k!==previous){
    previous=k;
    title.textContent=w.names[v.id]||w.title;
    cancel.hidden=!challenge||typeof m.cancelFinisherChallenge!=='function';cancel.textContent=w.cancel;
    message.textContent=challenge?w.hint:status;
    steps.hidden=!strip;clock.hidden=!challenge;
    if(strip){
     steps.replaceChildren(...v.sequence.map((move,i)=>{
      const li=make('li','sp-challenge-step'),num=make('b','sp-challenge-index'),name=make('span','sp-challenge-move');
      li.dataset.move=move;li.dataset.step=i<v.index?'passed':i===v.index?'current':'pending';
      if(challenge&&i===v.index)li.setAttribute('aria-current','step');
      num.textContent=String(i+1);num.setAttribute('aria-hidden','true');
      name.textContent=w.moves[move];name.dir='auto';
      const source=stage.querySelector('#fighterPad [data-pad="'+move+'"] .fp-fist');
      const art=source?.cloneNode(true);
      if(art){art.classList.add('sp-challenge-fist');art.setAttribute('aria-hidden','true');li.append(art);}
      li.append(name,num);return li;
     }));
     live.textContent=challenge?w.progress(v.index,v.sequence.length)+(v.index<v.sequence.length?' · '+w.moves[v.sequence[v.index]]:''):status;
    }else live.textContent=status;
    // Reflow measured edge controls before a newly shown challenge can receive a touch.
    window.GameModes?.place?.();
   }
   if(challenge){
    setHighlight(v.sequence[v.index]);
    const key=[v.id,v.sequence.join(','),v.deadline].join('|');
    if(key!==windowKey){windowKey=key;windowSize=Math.max(.1,v.remaining);}
    if(Number.isFinite(v.remaining)){clock.hidden=false;bar.style.transform='scaleX('+clamp(v.remaining/windowSize)+')';timer.textContent=Math.max(0,Math.ceil(v.remaining*10)/10).toFixed(1)+'s';}
    else clock.hidden=true;
   }else{windowKey='';setHighlight(null);}
  }
  setInterval(paint,50);paint();
 }
 window.SuperPunchChallengeUI={view,help:lang=>t(lang).help,boot};
 if(typeof document==='undefined')return;
 if(document.readyState==='loading'||!window.app)document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();