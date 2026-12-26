/* Training sessions, player selection and a persistent boxer development panel. */
(() => {
 const names={none:'Shadowboxing',heavy:'Heavy bag',dummy:'Body dummy',speed:'Speed bag',rope:'Jump rope',pads:'Coach mitts',rabbit:'Sparring'};
 const focus={none:'Speed · accuracy · footwork',heavy:'Power · accuracy',dummy:'Accuracy · power',speed:'Speed · accuracy',rope:'Footwork · speed · stamina',pads:'Defence · accuracy · reactions',rabbit:'Defence · footwork · fight craft'};
 const make=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls||'';if(text!=null)n.textContent=text;return n;};
 // Player-facing words (GOTR-0031 R1): the player's place is the Gym, the player's boxer is the Fighter.
 const words={
  en:{reset:'Reset game',resetAsk:'This erases your progress on this device. Export a backup first?',resetGo:'Reset',resetCancel:'Cancel',choose:'Choose your fighter',yours:'Your fighter',intro:'Train. Learn. Fight.',lion:'Lion',rabbit:'Rabbit',lionNote:'Fights rabbit opponents',rabbitNote:'Fights lion opponents',name:'Your name (optional)',placeholder:'Your ring name',start:'Start',create:'Add player',players:'Players on this device',selected:'Selected',backup:'Backup',export:'Export backup',import:'Import backup',imported:'{n} players imported. Existing players were kept.',busy:'Finish the session or go back to training before changing player or fighter.',close:'Close',player:'Choose player',train:'Train 15s',trainLong:'Train · 15 seconds',finish:'Finish · {n}s',finishLong:'Finish session',idle:'Start a 15-second session to earn XP and coins.',fight:'Finish the bout to earn XP.',fightHint:'Your training ratings count in this bout.',training:'Training',paused:'Paused',hits:'clean hits',jumps:'jumps',stats:'Fighter stats ↗',back:'Back to gym',statsNote:'Train to improve punch power and speed, aim, defence, movement and stamina.'},
  he:{reset:'איפוס המשחק',resetAsk:'הפעולה מוחקת את ההתקדמות שלכם במכשיר הזה. לייצא גיבוי קודם?',resetGo:'איפוס',resetCancel:'ביטול',choose:'בחרו את המתאגרף שלכם',yours:'המתאגרף שלכם',intro:'מתאמנים. לומדים. נלחמים.',lion:'אריה',rabbit:'ארנב',lionNote:'מתמודד מול יריבים ארנבים',rabbitNote:'מתמודד מול יריבים אריות',name:'השם שלכם (לא חובה)',placeholder:'השם שלכם בזירה',start:'התחלה',create:'הוספת שחקן',players:'שחקנים במכשיר הזה',selected:'נבחר',backup:'גיבוי',export:'ייצוא גיבוי',import:'ייבוא גיבוי',imported:'יובאו {n} שחקנים. השחקנים הקיימים נשמרו.',busy:'סיימו את האימון או חזרו לאימון לפני החלפת שחקן או מתאגרף.',close:'סגירה',player:'בחירת שחקן',train:'אימון 15 שנ׳',trainLong:'אימון · 15 שניות',finish:'סיום · {n} שנ׳',finishLong:'סיום האימון',idle:'התחילו אימון של 15 שניות כדי להרוויח ניסיון ומטבעות.',fight:'סיימו את הקרב כדי להרוויח ניסיון.',fightHint:'דירוגי האימון שלכם פעילים בקרב הזה.',training:'באימון',paused:'מושהה',hits:'פגיעות נקיות',jumps:'קפיצות',stats:'נתוני המתאגרף ↗',back:'חזרה לאולם',statsNote:'התאמנו כדי לשפר עוצמה ומהירות, דיוק, הגנה, תנועה וסיבולת.'},
  ru:{reset:'Сбросить игру',resetAsk:'Это сотрёт ваш прогресс на этом устройстве. Сначала сохранить копию?',resetGo:'Сбросить',resetCancel:'Отмена',choose:'Выберите бойца',yours:'Ваш боец',intro:'Тренируйтесь. Учитесь. Выходите на ринг.',lion:'Лев',rabbit:'Кролик',lionNote:'Бьётся с кроликами',rabbitNote:'Бьётся со львами',name:'Ваше имя (необязательно)',placeholder:'Имя на ринге',start:'Начать',create:'Добавить игрока',players:'Игроки на этом устройстве',selected:'Выбран',backup:'Резервная копия',export:'Экспорт копии',import:'Импорт копии',imported:'Импортировано игроков: {n}. Прежние игроки сохранены.',busy:'Завершите занятие или вернитесь к тренировке, чтобы сменить игрока или бойца.',close:'Закрыть',player:'Выбрать игрока',train:'Тренировка 15с',trainLong:'Тренировка · 15 секунд',finish:'Готово · {n}с',finishLong:'Завершить',idle:'Начните занятие на 15 секунд, чтобы получить опыт и монеты.',fight:'Завершите бой, чтобы получить опыт.',fightHint:'Ваши тренировочные рейтинги действуют в этом бою.',training:'Тренировка',paused:'Пауза',hits:'точных ударов',jumps:'прыжков',stats:'Данные бойца ↗',back:'Назад в зал',statsNote:'Тренируйтесь, чтобы улучшить силу и скорость, точность, защиту, движение и выносливость.'}
 };
 Object.assign(words.en,{xp:'XP',ropeTail:'soft landings, relaxed shoulders, wrist turns',ropeNames:{mixed:'Mixed footwork',two_feet:'Two feet',alternating:'Alternating feet',left_leg:'Left leg',right_leg:'Right leg'},guest:'Guest',progress:'Progress to next rank',attrs:{power:'Power',speed:'Speed',accuracy:'Accuracy',footwork:'Footwork',defence:'Defence',stamina:'Stamina'},ranks:{Rookie:'Rookie',Amateur:'Amateur',Prospect:'Prospect',Contender:'Contender',Professional:'Professional',Champion:'Champion','World champion':'World champion'},wld:['W','L','D'],focus:{none:'Speed · accuracy · footwork',heavy:'Power · accuracy',dummy:'Accuracy · power',speed:'Speed · accuracy',rope:'Footwork · speed · stamina',pads:'Defence · accuracy · reactions',rabbit:'Defence · footwork · fight craft'},recovered:'Recovered rewards · +{xp} XP',session:'+{xp} XP · {quality}% work rate · {accuracy}% contact accuracy',rope:'+{xp} XP · {jumps} jumps · Footwork + speed',pending:'Reward pending in this session. Retry after browser storage recovers.',short:'Session too short. Train for at least 10 seconds.',empty:'No completed reps yet. Land punches or complete jumps to earn XP.',bout:'Bout complete · +{xp} XP · {rank}',errors:{}});
 Object.assign(words.he,{xp:'נק׳ ניסיון',ropeTail:'נחיתות רכות, כתפיים רפויות, סיבוב פרקי הידיים',ropeNames:{mixed:'רגליים משתנות',two_feet:'שתי רגליים',alternating:'רגליים לסירוגין',left_leg:'רגל שמאל',right_leg:'רגל ימין'},guest:'אורח',progress:'התקדמות לדרגה הבאה',attrs:{power:'עוצמה',speed:'מהירות',accuracy:'דיוק',footwork:'עבודת רגליים',defence:'הגנה',stamina:'סיבולת'},ranks:{Rookie:'מתחיל',Amateur:'חובב',Prospect:'מבטיח',Contender:'מתמודד',Professional:'מקצוען',Champion:'אלוף','World champion':'אלוף העולם'},wld:['נ','ה','ת'],focus:{none:'מהירות · דיוק · עבודת רגליים',heavy:'עוצמה · דיוק',dummy:'דיוק · עוצמה',speed:'מהירות · דיוק',rope:'עבודת רגליים · מהירות · סיבולת',pads:'הגנה · דיוק · תגובות',rabbit:'הגנה · עבודת רגליים · חוכמת קרב'},recovered:'תגמולים שוחזרו · +{xp} ניסיון',session:'+{xp} ניסיון · {quality}% קצב עבודה · {accuracy}% דיוק פגיעות',rope:'+{xp} ניסיון · {jumps} קפיצות · עבודת רגליים ומהירות',pending:'התגמול ממתין באימון הזה. נסו שוב כשהאחסון בדפדפן יחזור לפעול.',short:'האימון קצר מדי. התאמנו לפחות 10 שניות.',empty:'עוד אין חזרות שהושלמו. פגעו באגרופים או השלימו קפיצות כדי להרוויח ניסיון.',bout:'הקרב הסתיים · +{xp} ניסיון · {rank}',errors:{'Enter a player name.':'הקלידו שם שחקן.','This device already has 30 players.':'במכשיר הזה כבר יש 30 שחקנים.','That name already exists. Choose it from saved players.':'השם הזה כבר קיים. בחרו אותו מרשימת השחקנים.','Backup is too large.':'קובץ הגיבוי גדול מדי.','Import would exceed 30 players.':'הייבוא יעבור את מגבלת 30 השחקנים.','Browser storage is unavailable. Export a backup before leaving.':'האחסון בדפדפן אינו זמין. ייצאו גיבוי לפני היציאה.'}});
 Object.assign(words.ru,{xp:'опыта',ropeTail:'мягкое приземление, расслабленные плечи, вращение кистями',ropeNames:{mixed:'Смена ног',two_feet:'На двух ногах',alternating:'Попеременно',left_leg:'На левой ноге',right_leg:'На правой ноге'},guest:'Гость',progress:'Прогресс до следующего ранга',attrs:{power:'Сила',speed:'Скорость',accuracy:'Точность',footwork:'Работа ног',defence:'Защита',stamina:'Выносливость'},ranks:{Rookie:'Новичок',Amateur:'Любитель',Prospect:'Перспективный',Contender:'Претендент',Professional:'Профессионал',Champion:'Чемпион','World champion':'Чемпион мира'},wld:['В','П','Н'],focus:{none:'Скорость · точность · работа ног',heavy:'Сила · точность',dummy:'Точность · сила',speed:'Скорость · точность',rope:'Работа ног · скорость · выносливость',pads:'Защита · точность · реакция',rabbit:'Защита · работа ног · тактика боя'},recovered:'Награды восстановлены · +{xp} опыта',session:'+{xp} опыта · темп {quality}% · точность {accuracy}%',rope:'+{xp} опыта · прыжков: {jumps} · работа ног и скорость',pending:'Награда ожидает в этом занятии. Повторите, когда хранилище браузера заработает.',short:'Слишком короткое занятие. Тренируйтесь не меньше 10 секунд.',empty:'Пока нет выполненных повторов. Наносите удары или прыгайте, чтобы получить опыт.',bout:'Бой окончен · +{xp} опыта · {rank}',errors:{'Enter a player name.':'Введите имя игрока.','This device already has 30 players.':'На этом устройстве уже 30 игроков.','That name already exists. Choose it from saved players.':'Такое имя уже есть. Выберите его в списке игроков.','Backup is too large.':'Резервная копия слишком большая.','Import would exceed 30 players.':'После импорта будет больше 30 игроков.','Browser storage is unavailable. Export a backup before leaving.':'Хранилище браузера недоступно. Экспортируйте копию перед уходом.'}});
 // GOTR-0071: the timer button says what it does (start a round / stop it), also read by the edge timer tool.
 Object.assign(words.en,{roundStart:'Start a 15-second round',roundStop:'Stop the round · {n}s left'});Object.assign(words.he,{roundStart:'התחלת סיבוב של 15 שניות',roundStop:'עצירת הסיבוב · נותרו {n} שנ׳'});Object.assign(words.ru,{roundStart:'Начать раунд на 15 секунд',roundStop:'Остановить раунд · осталось {n} с'});
 Object.assign(words.en,{shadowSession:'+{xp} XP · {quality}% work rate',throws:'punches thrown',shadowEmpty:'No punches yet. Throw punches to earn XP.'});
 Object.assign(words.he,{shadowSession:'+{xp} ניסיון · {quality}% קצב עבודה',throws:'אגרופים באוויר',shadowEmpty:'עדיין לא נרשמו אגרופים. הכו באוויר כדי לצבור ניסיון.'});
 Object.assign(words.ru,{shadowSession:'+{xp} опыта · темп {quality}%',throws:'ударов в воздух',shadowEmpty:'Пока нет ударов. Наносите удары в воздух, чтобы заработать опыт.'});
 const fill=(text,values)=>text.replace(/\{(\w+)\}/g,(_,k)=>values[k]??'');
 // A Latin player name inside Hebrew text keeps its own direction (first-strong isolate).
 const isolate=name=>'\u2068'+name+'\u2069';
 function boot(){const app=window.app;if(!app||!window.CareerProgress)return;const e=app.engine;let storage;try{storage=localStorage;}catch{}const store=new CareerProgress.CareerStore(storage);const wrote=(work)=>store.withWrite?store.withWrite(work):work(), done=(v,f)=>v&&typeof v.then==='function'?v.then(f):f(v);const t=()=>words[app.lang]||words.en,say=message=>t().errors?.[message]||message,shown=p=>CareerProgress.displayName?CareerProgress.displayName(p,app.lang):p?.name||'',rankName=name=>t().ranks?.[name]||name;let active=null,lastPaint='',recap='',lastSave=0,latestTrainingSession=null;const pending=new Map(),pendingViews=new Map();
  const punchMoves=['jab','cross','hook','rear_hook','uppercut','rear_uppercut'];
  const identity=value=>(window.GameDomain?.cleanName?window.GameDomain.cleanName(value):String(value||'')).replace(/[<>]/g,'').slice(0,48);
  function publishAward(event,award){window.dispatchEvent(new CustomEvent('ringfighter-award',{detail:{data:event,event,award}}));e.account?.queueAward(event,award);}
  const awardKey=id=>'gotr.pending-career-award.'+id;
  function submitAward(data,view){
   // Deposit the unique event before the asynchronous cross-tab write so a
   // pagehide/reload cannot discard a completed activity while queued.
   if(store.atomic)try{storage?.setItem(awardKey(data.id),JSON.stringify(data));}catch{}
   const clean=()=>{try{if(store.atomic)storage?.removeItem(awardKey(data.id));}catch{}};
   const submit=()=>store.award(data);
   const outcome=award=>{if(award){clean();pending.delete(data.id);if(view)view.careerAwarded=true;publishAward(data,award);}else if(store.lastAwardError){pending.set(data.id,JSON.parse(JSON.stringify(data)));if(view)pendingViews.set(data.id,view);}else clean();return award;};
   const queued=wrote(submit);return queued?.catch?queued.then(outcome,()=>{pending.set(data.id,data);if(view)pendingViews.set(data.id,view);return null;}):outcome(queued);
  }
  function retryAwards(){const awarded=[],items=[...pending];function run(n){if(n===items.length){if(awarded.length)recap=fill(t().recovered,{xp:awarded.reduce((sum,r)=>sum+r.award.xp,0)});paint(true);return {awarded,pending:pending.size};}const [id,data]=items[n],view=pendingViews.get(id);return done(submitAward(data,view),award=>{if(award){awarded.push({data,award});pendingViews.delete(id);}else if(store.data.profiles.find(p=>p.id===data.profileId)?.game.processed.includes(id)){pending.delete(id);pendingViews.delete(id);if(view)view.careerAwarded=true;}return run(n+1);});}return run(0);}
  function trackControls(){const input=e.player;if(!input||input.careerControlTracking)return;const original=input.setEnabled;if(typeof original!=='function')return;input.careerControlTracking=true;input.setEnabled=function(enabled){if(!enabled){if(active)active.control='coach';const entry=e.arena?.fightView?.careerEntry;if(entry)entry.watchSeen=true;}return original.call(this,enabled);};}
  trackControls();
  // The active player's fighter is the first rig to load, so the other species is not built first.
  try{const own=store.species();if(own&&!e.coach)storage?.setItem('shadowbox-coach',own);}catch{}
  const profileButton=make('button','career-profile-button','Player');profileButton.type='button';profileButton.id='playerProfile';document.querySelector('.club-head-tools').prepend(profileButton);
  const panel=make('section','career-panel'),head=make('div','career-heading'),rank=make('strong'),xp=make('span');head.append(rank,xp);panel.append(head);
  const bar=make('progress','career-xp');bar.max=1;bar.setAttribute('aria-label','Progress to next rank');panel.append(bar);
  const stats=make('div','career-stat-grid'),statNodes={};for(const key of CareerProgress.attrs){const row=make('div','career-stat'),label=make('span','',key[0].toUpperCase()+key.slice(1)),value=make('strong'),meter=make('progress');meter.max=99;meter.setAttribute('aria-label',key);row.append(label,value,meter);stats.append(row);statNodes[key]={value,meter,label};}panel.append(stats);
  const details=make('button','career-secondary career-stats-link',words.en.stats);details.type='button';details.onclick=()=>{const d=make('dialog','training-dialog career-dialog'),p=store.current(),species=e.coach?.species||'lion',r=store.rank(species),v=store.ratings(species);d.dir='ltr';d.append(make('h2','',rankName(r.name)+' · '+r.xp+' '+t().xp));for(const k of CareerProgress.attrs)d.append(make('p','career-dialog-intro',(t().attrs[k]||k)+'  '+v[k]+' / 99'));d.append(make('p','career-storage-note',t().statsNote));const close=make('button','club-primary',t().back);d.tabIndex=-1;close.onclick=()=>d.close();d.append(close);d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();d.focus?.({preventScroll:true});};panel.append(details);
  const record=make('p','career-record'),hint=make('p','career-focus'),start=make('button','club-primary career-start'),session=make('p','career-session-status'),result=make('p','career-recap');start.type='button';start.id='startTraining';session.setAttribute('role','status');result.setAttribute('aria-live','polite');panel.append(record,hint,start,session,result);document.querySelector('.club-equipment-section').after(panel);
  const cue=make('div','career-drill-cue');cue.hidden=true;document.getElementById('stageContainer').append(cue);
  // First screen and player menu: the fighter (Lion or Rabbit) is the main choice; the name is optional (GOTR-0031 R1).
  function setFighter(species){if(!['lion','rabbit'].includes(species))return false;const p=store.current();if(p&&(active||e.targetMode==='fight'))return false;if(e.coach&&e.roster&&e.coach.species!==species&&!e.roster.select(species))return false;if(!e.coach)try{storage?.setItem('shadowbox-coach',species);}catch{}if(p)wrote(()=>store.setSpecies(species,p));return true;}
  function applyFighter(){const p=store.current();if(!p||!e.coach||!e.roster||active||e.targetMode==='fight')return;const own=store.species(p);if(own!==e.coach.species)e.roster.select(own);}
  function activateProfile(id){return wrote(()=>{
   if(active||e.targetMode==='fight')throw Error(t().busy);
   if(store.current()?.id!==id&&!store.select(id))throw Error(store.error||t().player);
   recap='';applyFighter();paint(true);return store.current();
  });}
  function createAdventure(name){return wrote(()=>{
   if(active||e.targetMode==='fight')throw Error(t().busy);
   const p=store.create(name,false,store.species()||'lion',true);
   recap='';applyFighter();paint(true);return p;
  });}
  function forkAdventure(){return wrote(()=>{
   if(active||e.targetMode==='fight')throw Error(t().busy);
   const p=store.forkAdventure();
   recap='';applyFighter();paint(true);return p;
  });}
  function editPlayerName(name,owner=store.current()?.id){return wrote(()=>{
   // Selection can be queued ahead of this edit under the same storage lock.
   // Never let a form for one player rename another player when it finally saves.
   if(!owner||store.current()?.id!==owner)throw Error('Choose a player first.');
   const p=store.rename(name);paint(true);return p;
  });}
  let returningProfile=null;
  const inFightFlow=()=>e.targetMode==='fight'||document.querySelector('dialog.fight-dialog[open]')?.open===true;
  function backupControls(onImported, notice=make('p','career-error'), busy=false){
   const w=t();notice.setAttribute('role','status');
   const backup=make('details','career-backup-group'),summary=make('summary','',w.backup),row=make('div','career-backup'),save=make('button','career-secondary',w.export),load=make('button','career-secondary',w.import),file=make('input');save.type=load.type='button';file.type='file';file.accept='application/json,.json';file.hidden=true;load.disabled=busy;load.onclick=()=>file.click();save.disabled=!store.current();save.onclick=()=>{const url=URL.createObjectURL(new Blob([store.export()],{type:'application/json'})),a=make('a');a.href=url;a.download='ringfighter-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};file.disabled=busy;file.onchange=async()=>{try{const f=file.files?.[0];if(!f)return;if(f.size>8e6)throw Error('Backup is too large.');const raw=await f.text(),count=await wrote(()=>store.import(raw));notice.textContent=w.imported.replace('{n}',count);applyFighter();paint(true);save.disabled=!store.current();onImported?.();}catch(err){notice.textContent=say(err.message);}};row.append(save,load,file);backup.append(summary,row);
   return {backup,notice};
  }
  let bootProfile;
  function ensureBootProfile(){
   if(store.current())return Promise.resolve(store.current());
   if(store.locked)return Promise.resolve(null);
   bootProfile ||= Promise.resolve().then(()=>wrote(()=>{
    if(store.current())return store.current();
    if(store.locked)return null;
    const saved=store.data.profiles.at(-1);
    if(saved){if(!store.select(saved.id))return null;return store.current();}
    return store.guest(e.coach?.species||window.CoachRoster?.preferred?.()||'lion');
   })).then(p=>{if(p){applyFighter();paint(true);}return p;},()=>null).finally(()=>{bootProfile=null;});
   return bootProfile;
  }
  function profileDialog(){
   const first=!store.data.profiles.length;
   if(!first&&inFightFlow())return;
   const w=t(),busy=!!active||e.targetMode==='fight',d=make('dialog','training-dialog career-dialog career-welcome'),top=make('div','practice-control-heading'),title=make('h2','',first?w.choose:w.yours),close=make('button','','×');close.type='button';close.setAttribute('aria-label',w.close);close.onclick=()=>d.close();top.append(title,close);d.append(top);d.dir='ltr';
   if(!first){d.classList.add('career-returning');returningProfile=d;}
   if(first)d.append(make('p','career-dialog-intro',w.intro));
   if(e.account){const note=make('p','career-storage-note',e.account.status||'');d.append(note);e.account.controls(d,()=>{paint(true);d.close();});}
   let chosen=store.species()||e.coach?.species||window.CoachRoster?.preferred?.()||'lion';
   const picker=make('div','career-fighter-picker'),cards={};picker.setAttribute('role','radiogroup');picker.setAttribute('aria-label',w.yours);
   for(const species of ['lion','rabbit']){const b=make('button','career-fighter');b.type='button';b.setAttribute('role','radio');b.setAttribute('data-fighter',species);b.append(make('strong','',w[species]),make('span','career-fighter-note',w[species+'Note']));b.disabled=busy&&!first;b.onclick=()=>{if(!setFighter(species))return;chosen=species;mark();};cards[species]=b;picker.append(b);}
   const rows=[],rowText=p=>isolate(shown(p))+' · '+w[store.species(p)]+(p.id===store.data.active?' · '+w.selected:'');
   function mark(){for(const [species,b] of Object.entries(cards)){b.setAttribute('aria-checked',String(species===chosen));}for(const row of rows){const p=store.data.profiles.find(x=>x.id===row.id);if(p)row.b.textContent=rowText(p);}}
   mark();d.append(picker);
   const error=make('p','career-error'),notice=make('p','career-error');error.setAttribute('role','alert');notice.setAttribute('role','status');
   if(!first){const list=make('div','career-player-list');list.append(make('h3','career-list-title',w.players));for(const p of store.data.profiles){const b=make('button','career-player-choice',rowText(p));rows.push({b,id:p.id});b.type='button';b.disabled=busy;b.onclick=async()=>{if(await wrote(()=>store.select(p.id))){recap='';applyFighter();paint(true);d.close();}else notice.textContent=say(store.error);};list.append(b);}d.append(list);}
   if(busy&&!first)d.append(make('p','career-storage-note',w.busy));
   const form=make('form','career-create'),label=make('label','',w.name),input=make('input');input.name='player';input.maxLength=32;input.placeholder=w.placeholder;input.autocomplete='nickname';label.append(input);const create=make('button','club-primary',first?w.start:w.create);create.type='submit';create.disabled=busy;form.append(label,create,error);
   form.onsubmit=async event=>{event.preventDefault();try{const name=input.value.trim();await wrote(()=>name?store.create(name,false,chosen):store.guest(chosen));applyFighter();paint(true);d.close();}catch(err){error.textContent=say(err.message);}};
   // Returning players: adding another player is a secondary step, folded away and named.
   if(first)d.append(form);else{input.required=true;const more=make('details','career-backup-group career-add-group');more.append(make('summary','',w.create),form);d.append(more);}
   const {backup}=backupControls(null,notice,busy);d.append(backup,notice);
   // Reset game (all builds): a plain confirm step, then the device storage is cleared and the page reloads (welcome + opening film again).
   const reset=make('details','career-backup-group career-reset-group'),rsum=make('summary','',w.reset),ask=make('p','career-storage-note',w.resetAsk),rrow=make('div','career-backup'),go=make('button','career-secondary career-reset-go',w.resetGo),no=make('button','career-secondary',w.resetCancel);
   go.type=no.type='button';go.disabled=busy;no.onclick=()=>{reset.open=false;};go.onclick=async()=>{try{await (CareerProgress.resetDeviceAsync??CareerProgress.resetDevice)(localStorage,sessionStorage);location.reload();}catch(err){notice.textContent=say(err.message);}};rrow.append(go,no);reset.append(rsum,ask,rrow);if(!first)d.append(reset);
   d.addEventListener('close',async()=>{if(returningProfile===d)returningProfile=null;if(!store.current())try{await wrote(()=>store.guest(chosen));applyFighter();}catch(err){recap=say(err.message);}d.remove();paint(true);if(first){window.GameMainMenu?.show();window.gotrBoot?.done();}},{once:true});document.body.append(d);d.showModal();d.tabIndex=-1;d.focus?.({preventScroll:true});
  }
  function paint(force=false){const species=e.coach?.species||'lion',p=store.current(),r=store.rank(species),values=store.ratings(species),mode=e.targetMode||'none',fight=mode==='fight';const key=[app.lang,p?.id,species,r.xp,mode,inFightFlow(),!!e.coach,e.compactLayout,active?.id,Math.floor(active?.seconds||0),e.isPlaying,recap,store.error,e.account?.status].join('|');if(!force&&key===lastPaint)return;lastPaint=key;
   const blockedProfile=!!p&&inFightFlow();
   profileButton.hidden=blockedProfile;profileButton.disabled=blockedProfile;
   if(blockedProfile&&returningProfile?.open)returningProfile.close();
   const w=t();profileButton.textContent=p?shown(p):w.player;profileButton.dir='auto';details.textContent=w.stats;rank.textContent=rankName(r.name);xp.textContent=r.xp+' '+w.xp;bar.setAttribute('aria-label',w.progress);for(const k of CareerProgress.attrs){statNodes[k].label.textContent=w.attrs[k]||k;statNodes[k].meter.setAttribute('aria-label',w.attrs[k]||k);}bar.value=r.next?(r.xp-r.floor)/(r.next-r.floor):1;for(const k of CareerProgress.attrs){statNodes[k].value.textContent=String(values[k]);statNodes[k].meter.value=values[k];}
   const boxer=p?.boxers[species];record.textContent=w[species]+' · '+(boxer?.wins||0)+' '+w.wld[0]+' / '+(boxer?.losses||0)+' '+w.wld[1]+' / '+(boxer?.draws||0)+' '+w.wld[2];hint.textContent=fight?w.fightHint:w.focus[mode]||'';
   start.hidden=fight;start.disabled=!e.coach;const left=active?Math.ceil((active.duration||60)-active.seconds):0;start.textContent=active?(e.compactLayout?w.finish.replace('{n}',left):w.finishLong):(e.compactLayout?w.train:w.trainLong);start.setAttribute('aria-label',active?w.roundStop.replace('{n}',left):w.roundStart);session.textContent=active?(e.isPlaying?w.training:w.paused)+' · '+left+({he:' ש׳',ru:' с'}[app.lang]||'s')+' · '+(mode==='none'?active.attempts+' '+w.throws:active.hits+' '+w.hits+' · '+active.jumps+' '+w.jumps):fight?w.fight:w.idle;result.textContent=say(store.error)||recap;
  }
  // GOTR-0071: a round is framed by the ring bell (one strike at the start, three at the final second) and announced as an event
  // (`ringfighter-round`) so the stage can explain it in plain text; reason 'time' = the clock ran out, 'stop' = the timer tapped again.
  function round(detail){try{window.dispatchEvent(new CustomEvent('ringfighter-round',{detail}));}catch{}}
  function discardSession(){if(!active||!window.GameDomain?.freeMode?.())return false;active=null;e.isPlaying=false;recap='';paint(true);return true;}
  function finish(reason){if(!active)return;const a=active;active=null;return done(submitAward(a),award=>{let message;if(award){message=fill(t().session,{xp:award.xp,quality:award.quality,accuracy:award.accuracy});if(a.mode==='rope')message=fill(t().rope,{xp:award.xp,jumps:a.jumps});else if(a.mode==='none')message=fill(t().shadowSession,{xp:award.xp,quality:award.quality});}else message=pending.has(a.id)?t().pending:a.seconds<10?t().short:a.mode==='none'?t().shadowEmpty:t().empty;if(!active&&latestTrainingSession===a.id&&store.current()?.id===a.profileId&&e.coach?.species===a.species&&(e.targetMode||'none')===a.mode)recap=message;round({phase:'end',sessionId:a.id,profileId:a.profileId,reason:reason||'left',mode:a.mode,duration:a.duration,seconds:a.seconds,hits:a.hits,attempts:a.attempts,jumps:a.jumps,control:a.control,xp:award?.xp||0,recap:message});paint(true);return award;});}
  function opportunityEvidence(mode){const op=store.game()?.world?.opportunity,rules=window.GameWorld;if(!op||!rules)return {};let rivalId,eventId;
   if(op.kind==='rival'&&mode==='fight')rivalId=op.id;
   if(op.kind==='event'){const event=rules.events.find(x=>x.eventId===op.id);if(!event||((op.id==='E02')!==(mode==='fight')))return {};eventId=op.id;rivalId=event.opponentId||undefined;}
   const rival=rules.rivals.find(r=>r.id===rivalId);if(rival&&rival.species===e.coach.species)return {};
   return {...(eventId?{eventId}:{}),...(rivalId?{rivalId}:{})};
  }
  function startSession(options={}){if(active){finish('stop');return;}if(!store.current()){window.GameMainMenu?.show();return;}const mode=e.targetMode||'none';if(mode==='fight'||!e.coach)return;trackControls();active={id:CareerProgress.id(),profileId:store.current().id,species:e.coach.species,mode,control:e.player?.enabled?'play':'coach',seconds:0,hits:0,attempts:0,defences:0,jumps:0,pendingSwings:{},speedAttemptKey:null,speedManualAttemptKey:null,duration:Number.isFinite(options.duration)?Math.max(10,Math.min(60,options.duration)):15,evidence:{...opportunityEvidence(mode),playerName:identity(store.current().name)||'Player'},chainStep:0,chainDeadline:0};latestTrainingSession=active.id;recap='';e.isPlaying=true;e.speed=1;lastSave=0;/* owner 2026-11-13: no bell in training — the bell belongs to fights */round({phase:'start',sessionId:active.id,profileId:active.profileId,mode,duration:active.duration,control:active.control});paint(true);return active;}
  // A new speed-bag drill resets its authored clock and contact solver.
  // Keep the round totals, but retire keys and unfinished strokes from
  // the discarded clock so its first beat can be counted independently.
  function restartSpeedClock(){if(active?.mode!=='speed')return;active.speedAttemptKey=null;active.speedManualAttemptKey=null;delete active.pendingSwings.speedbag;}
  function onFrame(frame,dt){const custom=['rope','pads'].includes(e.targetMode);cue.hidden=!custom;if(custom){const w=t(),rope=frame.rope&&w.ropeNames[frame.rope.exercise];cue.textContent=rope?rope+' · '+w.ropeTail:frame.cue||'';}
   if(!active||!(dt>0))return;if(active.mode!==(e.targetMode||'none')||active.species!==e.coach.species){finish();return;}
   if(!e.player?.enabled)active.control='coach';
   active.seconds=Math.min(active.duration||60,active.seconds+Math.min(dt,.05));
   // Speed-bag strokes have their own authored clock, not boxing swing events.
   // Variable-rhythm recovery holds the previous pose and can rewind the
   // projected speed index. A rest cannot begin a stroke or count a miss.
   const speed=frame.speedDrill;
   if(active.mode==='speed'&&speed&&!frame.frame?.rest&&!speed.defenceMove&&Number.isFinite(speed.index)){
    // Auto's authored beat index and Play's input serial can have the same
    // number. Keep each clock's last attempt independently; returning to
    // an already-counted Auto beat must not count it a second time.
    const key=frame.frame?.manual?'speedManualAttemptKey':'speedAttemptKey';
    if(active[key]!==speed.index){active[key]=speed.index;active.attempts++;active.pendingSwings.speedbag=(active.pendingSwings.speedbag||0)+1;}
   }
   for(const swing of (frame.swings||[]).filter(h=>h.actor==='lion')){const key=swing.move||'unknown';if(active.chainStep&&(active.seconds>active.chainDeadline||key!==['jab','cross','hook'][active.chainStep]))active.chainStep=0;active.attempts++;active.pendingSwings[key]=(active.pendingSwings[key]||0)+1;}
   for(const hit of (frame.contacts||[]).filter(h=>h.actor==='lion'&&!h.blocked&&(active.mode==='pads'||!['glove','arm','shoulder'].includes(h.kind)))){const key=hit.move||'unknown';if(active.pendingSwings[key]>0){active.pendingSwings[key]--;active.hits++;if(active.evidence.eventId==='E01'){if(active.seconds>active.chainDeadline)active.chainStep=0;if(key===['jab','cross','hook'][active.chainStep]){if(!active.chainStep)active.chainDeadline=active.seconds+3;active.chainStep++;if(active.chainStep===3){active.evidence.cleanChains=(active.evidence.cleanChains||0)+1;active.chainStep=0;}}else active.chainStep=key==='jab'?1:0;}}}
   active.jumps+=frame.jumps||0;active.defences+=(frame.defences||0)+(active.mode==='rabbit'?(frame.contacts||[]).filter(h=>h.actor==='rabbit'&&['glove','arm'].includes(h.kind)).length:0);
   if(active.seconds>=(active.duration||60)){finish('time');}else if(active.seconds-lastSave>=1){lastSave=active.seconds;paint(true);}
  }
  function fightOptions(){
   if(active)finish();trackControls();const species=e.coach.species,requested=e.fightOptions?.cupEntry;
   // Entry permission belongs to this construction only. Keep the caller's local
   // descriptor for its NPC setup, while later legacy bouts receive ordinary options.
   if(requested){const {cupEntry,...options}=e.fightOptions;e.fightOptions=options;}
   let p=store.current();if(!p&&store.atomic)return {careerActor:species,careerStats:store.ratings(species),careerEntry:null};if(!p)try{p=store.guest();}catch{return {careerActor:species,careerStats:store.ratings(species),careerEntry:null};}
   const cup=store.game(p)?.cup,activeCup=cup?.active,pendingCup=activeCup?.pending;
   if(requested&&(!window.GameTournament||!pendingCup||requested.matchId!==pendingCup.matchId||requested.profileId!==p.id||pendingCup.profileId!==p.id||requested.cupId!==activeCup.id||requested.stage!==activeCup.stage||requested.species!==species||activeCup.species!==species||requested.seed!==((activeCup.seed+activeCup.stage)>>>0)||e.fightOptions.seed!==requested.seed||requested.opponent?.id!==GameTournament.roster(species)[activeCup.stage].id))throw Error('Cup entry no longer matches the saved checkpoint.');
   const opponent=requested?GameTournament.roster(species)[activeCup.stage]:null;
   const activityEvidence=requested?{cupId:activeCup.id,cupStage:activeCup.stage,cupOpponentId:opponent.id}:opportunityEvidence('fight'),rival=window.GameWorld?.rivals.find(r=>r.id===activityEvidence.rivalId);
   return {careerActor:species,careerStats:store.ratings(species,p),adventureEdge:window.AdventureProgress?.fightEdge(store.game(p)),finishers:window.GameDomain?.finishersOwned?.(store.game(p))||[],careerEntry:{id:requested?pendingCup.matchId:CareerProgress.id(),profileId:p.id,species,playerName:identity(p.name)||'Player',opponentName:opponent?.names.en||rival?.names.en||(species==='lion'?'Shadow':'Ember'),activityEvidence,watchSeen:!e.player?.enabled,moveCounts:Object.fromEntries(punchMoves.map(move=>[move,0])),eventCursor:0}};
  }
  function onFight(view){
   if(!view?.match||view.careerAwarded||view.careerRewardAttempted||!view.careerEntry)return;
   const m=view.match,entry=view.careerEntry;
   // Any observed spectator interval keeps this whole bout on the reduced Watch reward path.
   if(!e.player?.enabled||m.playerActor!==entry.species)entry.watchSeen=true;
   for(const event of m.events||[]){if(event.id<=entry.eventCursor)continue;if(event.type==='punch'&&event.actor===entry.species&&punchMoves.includes(event.move))entry.moveCounts[event.move]++;entry.eventCursor=Math.max(entry.eventCursor,event.id);}
   if(!m.result)return;view.careerRewardAttempted=true;
   const totals=m.result.totals||m.totals,t=totals[entry.species];
   const evidence={...entry.activityEvidence,seed:m.seed,rounds:m.rounds,method:m.result.method,decision:m.result.decision,playerName:entry.playerName,opponentName:entry.opponentName,stats:Object.fromEntries(['lion','rabbit'].map(actor=>[actor,{landed:totals[actor].landed,thrown:totals[actor].thrown}])),cardTotals:m.result.cards.map(card=>card.totals.slice()),moveCounts:{...entry.moveCounts}};
   const data={id:entry.id,profileId:entry.profileId,species:entry.species,mode:'fight',control:entry.watchSeen?'watch':'play',seconds:(m.round-1)*m.roundSeconds+Math.min(m.roundSeconds,m.roundTime),hits:t.landed,attempts:t.thrown,defences:t.blocked+t.evaded,jumps:0,result:m.result.winner?(m.result.winner===entry.species?'win':'loss'):'draw',evidence};
   return done(submitAward(data,view),award=>{if(award){recap=fill((words[app.lang]||words.en).bout,{xp:award.xp,rank:rankName(award.rank)});}else if(pending.has(data.id))recap=(words[app.lang]||words.en).pending;paint(true);});
  }
  e.career={store,onFrame,onFight,fightOptions,startSession,startTraining:startSession,restartSpeedClock,finish,discardSession,retryAwards,get pendingAwards(){return JSON.parse(JSON.stringify([...pending.values()]));},paint,profileDialog,backupControls,ensureBootProfile,activateProfile,createAdventure,forkAdventure,editPlayerName,get active(){return active;}};profileButton.onclick=profileDialog;start.onclick=()=>{if(!active&&e.coach&&e.targetMode!=='fight'&&e.player&&!e.player.enabled){e.player.setEnabled(true);window.fighterPad?.paint?.();}return startSession();};
  if(store.atomic)try{
   for(let i=0;i<storage.length;i++){
    const k=storage.key(i);if(!k?.startsWith(awardKey('')))continue;
    try{const ev=JSON.parse(storage.getItem(k));if(ev?.id&&awardKey(ev.id)===k)pending.set(ev.id,ev);}catch{}
   }
   if(pending.size)retryAwards();
  }catch{}
  window.addEventListener('pagehide',finish);window.addEventListener('shadowbox-character',()=>{finish();if(store.current()&&e.coach){const profile=store.current(),species=e.coach.species;wrote(()=>store.setSpecies(species,profile));}paint(true);});window.addEventListener('storage',ev=>{if(ev.key===store.key&&store.refresh?.()){paint(true);window.GameMainMenu?.syncExternalProfile?.();}});window.addEventListener('shadowbox-ready',applyFighter);setInterval(()=>paint(),250);paint(true);
 }
 if(document.readyState==='loading'||!window.app)document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
