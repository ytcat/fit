/* GOTR-0005 Burst control: one button with a charge ring, shown in fights in Play and Watch.
   It only reads the match (BoxingFight.burstState) and gives one order (BoxingFight.requestBurst);
   the engine decides when it starts (next action boundary) and plays it through the normal punch pipeline. */
(() => {
 const TIP_KEY='gotr-burst-tip';
 const WORDS={
  en:{burst:'Burst',charging:'Charging',bell:'After bell',down:'Knockdown',round:'Round over',bout:'Bout over',paused:'Paused',ordered:'Ordered',queued:'Queued',active:'Bursting',tip:'Burst ready — four fast jabs',label:'Burst: four rapid jabs. Three clean hits briefly stagger the opponent. You’re open for a moment afterwards.',ready:'Burst ready'},
  he:{burst:'Burst',charging:'נטען',bell:'אחרי הפעמון',down:'נוקדאון',round:'הסיבוב נגמר',bout:'הקרב נגמר',paused:'מושהה',ordered:'ניתנה פקודה',queued:'בתור',active:'פורץ!',tip:'\u2068Burst\u2069 מוכן — ארבע מכות Jab מהירות',label:'\u2068Burst\u2069: ארבע מכות Jab מהירות. שלוש פגיעות נקיות מהממות את היריב לרגע. בסוף אתם חשופים לזמן קצר.',ready:'\u2068Burst\u2069 מוכן'},
  ru:{burst:'Burst',charging:'Заряд',bell:'После гонга',down:'Нокдаун',round:'Раунд окончен',bout:'Бой окончен',paused:'Пауза',ordered:'Приказ дан',queued:'В очереди',active:'Burst!',tip:'Burst готов — четыре быстрых джеба',label:'Burst: четыре быстрых джеба. Три чистых попадания ненадолго ошеломляют соперника. После серии защита открыта.',ready:'Burst готов'}
 };
 const SIX={
  en:{tip:'Burst ready: six alternating punches',label:'Burst: six quick punches, alternating hands. The combination adapts to range. Three clean hits briefly stagger the opponent.'},
  he:{tip:'Burst מוכן: שש מכות לסירוגין',label:'Burst: שש מכות מהירות לסירוגין בשתי הידיים. הרצף משתנה לפי המרחק. שלוש פגיעות נקיות מהממות את היריב לרגע.'},
  ru:{tip:'Burst готов: шесть ударов поочерёдно',label:'Burst: шесть быстрых ударов поочерёдно обеими руками. Серия зависит от дистанции. Три чистых попадания ненадолго ошеломляют соперника.'}
 };
 const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+d+'</svg>';
 const ICONS={
  bolt:svg('<path d="M13.5 2 5 13.2h5.6L9.4 22l9.1-12.1h-5.8z" fill="currentColor"/>'),
  bell:svg('<path d="M12 3a5.5 5.5 0 0 0-5.5 5.5v3.7L4.8 15.6c-.3.6.1 1.4.8 1.4h12.8c.7 0 1.1-.8.8-1.4l-1.7-3.4V8.5A5.5 5.5 0 0 0 12 3z" fill="currentColor"/><path d="M9.8 19a2.3 2.3 0 0 0 4.4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  pause:svg('<rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/>'),
  down:svg('<path d="M12 4v12m0 0-5-5m5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
  over:svg('<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/>')
 };
 // Pure mapping from engine state + screen state to what the button shows (exported for tests).
 function view(state,{paused=false,watch=false}={}){
  if(!state)return null;const s=state.status;
  const reason=s==='over'?(state.final?'bout':'round'):s==='bell'?'bell':s==='down'?'down':paused&&s!=='active'?'paused':s==='queued'?(watch?'ordered':'queued'):s==='active'?'active':s==='ready'?'ready':'charging';
  const icon={bout:'over',round:'over',bell:'bell',down:'down',paused:'pause'}[reason]||'bolt';
  const fill=reason==='ready'||reason==='queued'||reason==='ordered'?1:reason==='active'?Math.max(0,1-state.step/state.total):Math.max(0,Math.min(1,state.charge||0));
  return {reason,icon,fill,enabled:reason==='ready',caption:reason==='ready'?'burst':reason};
 }
 function boot(){
  const app=window.app,e=app?.engine,stage=document.getElementById('stageContainer');if(!e||!stage)return;
  const w=()=>WORDS[app.lang]||WORDS.en,details=state=>state?.total===6?(SIX[app.lang]||SIX.en):w();
  const button=document.createElement('button');button.type='button';button.id='burstControl';button.className='burst-control';button.hidden=true;
  const meter=document.createElement('span');meter.className='burst-meter';meter.setAttribute('aria-hidden','true');
  const caption=document.createElement('span');caption.className='burst-caption';
  const name=document.createElement('span');name.className='burst-name';name.setAttribute('aria-hidden','true');name.textContent='Burst';button.append(meter,caption,name);
  const tip=document.createElement('div');tip.className='burst-tip';tip.id='burstTip';tip.setAttribute('role','status');tip.hidden=true;
  stage.append(button,tip);
  let last='',tipAt=null,tipShown=new Set();
  const match=()=>e.targetMode==='fight'&&e.arena?.mode==='fight'?e.arena.fightView?.match:null;
  const actor=()=>e.player?.actor?.()||(e.coach?.species==='rabbit'?'rabbit':'lion');
  const suspended=()=>!!(e.fightIQDemo||stage.classList.contains('game-preview-live'));
  // The tip stays while Burst is ready, for up to 6 s of fight time (it waits during pause), or until pressed.
  function hideTip(){tip.hidden=true;tipAt=null;}
  // Beside the button on its own row, stopping short of the Side lock / pause buttons, so it never covers the status line.
  function placeTip(){
   const sr=stage.getBoundingClientRect(),br=button.getBoundingClientRect();let right=sr.right-8,upperRight=right;
   for(const n of [document.getElementById('camLock'),document.getElementById('playBtn')]){if(!n||n.offsetParent===null)continue;const r=n.getBoundingClientRect();if(r.width&&r.left>br.right){upperRight=Math.min(upperRight,r.left-8);if(r.bottom>br.top-4&&r.top<br.bottom+4)right=Math.min(right,r.left-8);}}
   const available=Math.round(right-br.right-8);
   // On a short narrow Watch screen the lock and pause share this row.
   // If the row cannot hold the tip, put it above Burst, clear of both tools.
   if(available<120&&!document.body.classList.contains('fighter-pad-on')){
    tip.style.left=Math.round(br.left-sr.left)+'px';tip.style.bottom=Math.round(sr.bottom-br.top+8)+'px';
    tip.style.maxWidth=Math.max(0,Math.min(220,Math.floor(upperRight-br.left)))+'px';
   }else{
    tip.style.left=Math.round(br.right-sr.left+8)+'px';tip.style.bottom=Math.round(sr.bottom-br.bottom)+'px';tip.style.maxWidth=Math.max(120,available)+'px';
   }
   tip.style.minHeight=Math.round(br.height)+'px';
  }
  function showTip(time,state){const key=state?.total===6?TIP_KEY+'-six':TIP_KEY;if(tipShown.has(key))return;tipShown.add(key);try{if(window.localStorage.getItem(key)==='1')return;window.localStorage.setItem(key,'1');}catch{/* Private mode: once in this session. */}tip.textContent=details(state).tip;tip.hidden=false;tipAt=time;placeTip();}
  function paint(){
   const m=match(),state=m&&!suspended()?m.burstState?.(actor()):null,v=view(state,{paused:!e.isPlaying,watch:!e.player?.enabled});
   if(tipAt!=null&&(!v||v.reason!=='ready'&&v.reason!=='paused'||m.time-tipAt>6))hideTip();
   if(tipAt!=null)tip.hidden=v.reason!=='ready';// kept through a pause, shown again on resume
   // Keep the active Burst display, but allow a paused manual bout to receive
   // the first resume-only tap even while the current sequence is in flight.
   const canResume=!!(v&&!e.isPlaying&&e.player?.enabled&&(v.reason==='paused'||v.reason==='active'));
   const key=v?[v.reason,Math.round(v.fill*50),app.lang,v.icon,state.total,!!e.player?.enabled,canResume].join('|'):'hidden';if(key===last)return v;last=key;
   button.hidden=!v;document.body.classList.toggle('burst-visible',!!v);if(!v){hideTip();return v;}
   const words=w(),copy=details(state),captionKey=canResume?'paused':v.caption;button.dataset.state=v.reason;button.disabled=!v.enabled&&!canResume;button.style.setProperty('--burst-fill',v.fill.toFixed(3));
   meter.innerHTML=ICONS[v.icon];caption.textContent=words[captionKey];
   button.setAttribute('aria-label',(v.enabled?words.ready:words.burst+' · '+words[captionKey]+(v.reason==='charging'?' '+Math.round(v.fill*100)+'%':''))+'. '+copy.label);button.title=copy.label;
   if(v.reason==='ready')showTip(m.time,state);if(!tip.hidden)placeTip();
   return v;
  }
  function press(){
   if(!e.isPlaying&&e.player?.resumeFight?.()){paint();return true;} // first tap resumes, and immediately refreshes disabled state
   const m=match();if(!m||suspended()||!e.isPlaying)return false;const ok=m.requestBurst?.(actor());hideTip();
   if(ok){e.lastRenderStamp=null;e.onInputState?.();}paint();return ok;
  }
  button.addEventListener('click',press);
  document.addEventListener('keydown',event=>{
   if(event.altKey||event.ctrlKey||event.metaKey||event.repeat||event.key?.toLowerCase()!=='b'||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT|BUTTON/.test(event.target.tagName)||event.target.isContentEditable||button.hidden)return;
   event.preventDefault();press();
  });
  const setLanguage=app.setLanguage.bind(app);app.setLanguage=lang=>{setLanguage(lang);last='';if(!tip.hidden)tip.textContent=details(match()?.burstState?.(actor())).tip;paint();};
  setInterval(paint,100);paint();
  window.burstControl={paint,press,view:state=>view(state),resetTip(){tipShown.clear();try{window.localStorage.removeItem(TIP_KEY);window.localStorage.removeItem(TIP_KEY+'-six');}catch{/* ignore */}}};
 }
 window.BurstUI={view,WORDS};
 if(typeof document==='undefined')return;
 if(document.readyState==='loading'||!window.app)document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
