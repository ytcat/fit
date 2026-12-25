/* R1 offline school, locker and earned-reward interface. Classic play remains available. */
(() => {
 const text={en:{world:'World',adventure:'Adventure',circuit:'Rivals & Cup',train:'Train',fight:'Fight',lab:'Lab',club:'Shop',school:'Your gym',save:'Save gym name',name:'Gym name',crest:'Crest',philosophy:'Philosophy',close:'Back to game',quick:'Play · 20-second fight',practice:'Train · 15 seconds',shop:'Shop',locker:'Locker',combos:'Combo loadouts',history:'History',quests:'Milestones',coins:'coins',owned:'Owned',buy:'Buy',equip:'Equip',equipped:'Equipped',preview:'Preview',earned:'Activity complete',backup:'Player & backup',local:'Saved on this browser. Export a backup from your player settings.',empty:'Your sessions and fights appear here.',training:'Training',fightSlots:'Fight',restore:'Restore equipped look',classic:'Classic interface',schoolHint:'Build your gym through training. Everything is earned in play; looks do not change fight stats.',try:'Try in training',locked:'Locked',wallet:'Wallet',rules:'Coin history',next:'Next step',begin:'Start training',balance:'Balance'},he:{world:'עולם',adventure:'הרפתקה',circuit:'יריבים וגביע',train:'אימון',fight:'קרב',lab:'מעבדה',club:'חנות',school:'האולם שלכם',save:'שמירת שם האולם',name:'שם האולם',crest:'סמל',philosophy:'גישה',close:'חזרה למשחק',quick:'משחק · קרב של 20 שניות',practice:'אימון · 15 שניות',shop:'חנות',locker:'מלתחה',combos:'שילובי מהלכים',history:'היסטוריה',quests:'אבני דרך',coins:'מטבעות',owned:'בבעלותך',buy:'רכישה',equip:'לבישה',equipped:'בשימוש',preview:'תצוגה',earned:'הפעילות הושלמה',backup:'שחקן וגיבוי',local:'נשמר בדפדפן הזה. ניתן לייצא גיבוי בהגדרות השחקן.',empty:'האימונים והקרבות שלכם יופיעו כאן.',training:'אימון',fightSlots:'קרב',restore:'שחזור המראה שלך',classic:'ממשק קלאסי',schoolHint:'בונים את האולם באימונים. הכל מושג במשחק; המראה לא משנה נתוני קרב.',try:'ניסיון באימון',locked:'נעול',wallet:'ארנק',rules:'היסטוריית מטבעות',next:'השלב הבא',begin:'תחילת אימון',balance:'יתרה'},ru:{world:'Мир',adventure:'Приключение',circuit:'Соперники и кубок',train:'Тренировка',fight:'Бой',lab:'Лаборатория',club:'Магазин',school:'Ваш зал',save:'Сохранить название зала',name:'Название зала',crest:'Герб',philosophy:'Подход',close:'Вернуться в игру',quick:'Играть · бой 20 секунд',practice:'Тренировка · 15 секунд',shop:'Магазин',locker:'Гардероб',combos:'Наборы комбинаций',history:'История',quests:'Достижения',coins:'монет',owned:'Куплено',buy:'Купить',equip:'Надеть',equipped:'Надето',preview:'Примерить',earned:'Занятие завершено',backup:'Игрок и резервная копия',local:'Сохранено в этом браузере. Экспортируйте резервную копию в настройках игрока.',empty:'Здесь появятся ваши занятия и бои.',training:'Тренировка',fightSlots:'Бой',restore:'Вернуть свой комплект',classic:'Классический интерфейс',schoolHint:'Развивайте зал тренировками. Всё зарабатывается в игре; внешний вид не меняет боевые характеристики.',try:'Попробовать',locked:'Закрыто',wallet:'Кошелёк',rules:'История монет',next:'Следующий шаг',begin:'Начать тренировку',balance:'Баланс'}};
 const localized={he:{sun:'שמש',paw:'כף',shield:'מגן',star:'כוכב',balance:'איזון',precision:'דיוק',courage:'אומץ',patience:'סבלנות',hits:'פגיעות בפעילויות שהושלמו',roll:'צלילה מתחת למכה',rear_uppercut:'סנוקרת אחורית',steady_school:'השלימו חמש פעילויות',first_bout:'השלימו קרב פעיל',straight_work:'הנחיתו מאה פגיעות',school_minutes:'השלימו עשר דקות פעילות',completed:'פעילויות שהושלמו',rope:'אימוני חבל',defences:'הגנות',fights:'קרבות פעילים',play:'שליטה ישירה',coach:'אימון מודרך',watch:'צפייה',jab:'ישרה קדמית',cross:'ישרה אחורית',hook:'וו קדמי',rear_hook:'וו אחורי',uppercut:'סנוקרת קדמית',slip_right:'התחמקות ימינה',win:'ניצחון',loss:'הפסד',draw:'תיקו',earn:'הכנסה',spend:'רכישה',baseline:'התקדמות קודמת'},ru:{sun:'Солнце',paw:'Лапа',shield:'Щит',star:'Звезда',balance:'Баланс',precision:'Точность',courage:'Смелость',patience:'Терпение',hits:'Попадания в завершённых занятиях',roll:'Нырок',rear_uppercut:'Задний апперкот',steady_school:'Пять завершённых занятий',first_bout:'Завершить активный бой',straight_work:'Сто точных попаданий',school_minutes:'Десять активных минут',completed:'Занятия',rope:'Тренировки со скакалкой',defences:'Защиты',fights:'Активные бои',play:'Прямое управление',coach:'С тренером',watch:'Просмотр',jab:'Джеб',cross:'Кросс',hook:'Передний хук',rear_hook:'Задний хук',uppercut:'Передний апперкот',slip_right:'Уклон вправо',win:'Победа',loss:'Поражение',draw:'Ничья',earn:'Награда',spend:'Покупка',baseline:'Прежний прогресс'}};
 // Shop rules shown to the player (GOTR-0001 / GOTR-0004): one state per product for gloves, shorts, boots, belts, accessories and combos,
 // the exact action a tap sends, and the balance after buying. Pure, so tests/game-domain.test.cjs checks it against the real store.
 const unlockCopy={en:{completed:['Finish any activity','Finish {n} activities'],rope:'Finish {n} rope drills',defences:'Make {n} defences',fights:'Finish {n} fights',hits:'Land {n} hits'},he:{completed:['השלימו פעילות אחת','השלימו {n} פעילויות'],rope:'השלימו {n} אימוני חבל',defences:'בצעו {n} הגנות',fights:'השלימו {n} קרבות',hits:'הנחיתו {n} פגיעות'},ru:{completed:['Завершите любое занятие','Завершите занятий: {n}'],rope:'Скакалка: {n} тренировки',defences:'Защит в занятиях: {n}',fights:'Проведите боёв: {n}',hits:'Точных попаданий: {n}'}};
 const Shop={
  kind:item=>item.finisher?'finisher':item.sequence?'combo':item.slot?'gear':'accessory',
  // free: development build (GameDomain.freeMode()), every item not yet owned can be taken at no cost.
  state(item,g,coins,free=false){const kind=Shop.kind(item),a=g.accessories||{owned:[],equipped:[]};let owned,equipped;
   if(kind==='finisher'){const D=globalThis.GameDomain;owned=D?.ownsFinisher?D.ownsFinisher(g,item.id):!!g.ledger?.some(t=>t.id==='purchase:finisher:'+item.id);equipped=owned;}// GOTR-0088: an owned finisher is always ready in fights
   else if(kind==='combo'){owned=g.combos.owned.includes(item.id);equipped=owned&&(g.combos.training.includes(item.id)||g.combos.fight.includes(item.id));}
   else if(kind==='gear'){owned=g.inventory.includes(item.id);equipped=g.equipment[item.slot]===item.id;}
   else{owned=a.owned.includes(item.id);equipped=a.equipped.includes(item.id);}
   return equipped?'equipped':owned?'owned':free?'free':!item.price?'locked':coins>=item.price?'price':'short';},
  buy(item){const kind=Shop.kind(item);return kind==='finisher'?{type:'finisher-buy',finisherId:item.id}:kind==='combo'?{type:'combo-buy',comboId:item.id}:kind==='gear'?{type:'buy',itemId:item.id}:{type:'accessory',action:'buy',itemId:item.id};},
  // One tap after buying: gear takes its slot, an accessory is worn, a combo joins the first loadout with a free slot (null: both full).
  wear(item,g,species){const kind=Shop.kind(item);if(kind==='finisher')return null;if(kind==='gear')return {type:'equip',slot:item.slot,itemId:item.id};if(kind==='accessory')return {type:'accessory',action:'equip',itemId:item.id};const mode=g.combos.training.length<5?'training':g.combos.fight.length<3?'fight':null;return mode&&{type:'combo',comboId:item.id,mode,enabled:true,...(species?{species}:{})};},
  after:(item,coins)=>coins-item.price,
  short:(item,coins)=>Math.max(0,item.price-coins),
  // How to unlock an item that has no price, in four words or fewer.
  unlock(item,lang='en'){const copy=unlockCopy[lang]||unlockCopy.en,v=copy[item.key]||unlockCopy.en[item.key]||'';return (Array.isArray(v)?v[item.target===1?0:1]:v).replace('{n}',item.target);}
 };
 if(typeof module!=='undefined'&&module.exports){module.exports=Shop;return;}
 const shopCopy={
  en:{equipped:'Equipped',inLoadout:'Equipped',owned:'Owned',need:'Need {n} more ◈',needHint:'Need {n} more ◈ — a 15-second session earns about 7 ◈.',ask:'Buy {name}?',after:'Balance after: {after} ◈',pay:'Pay {price} ◈',cancel:'Cancel',bought:'Bought: {name}',useTraining:'Use in training',loadouts:'Loadouts',remove:'Take off',demo:'▶ Preview',stop:'■ Stop',free:'Get free',got:'Added: {name}',devNote:'Development build: everything is free. Prices show the launch cost.'},
  he:{equipped:'בשימוש',inLoadout:'בשימוש',owned:'בבעלותך',need:'חסרים {n} ◈',needHint:'חסרים {n} ◈ — אימון של 15 שניות מכניס בערך 7 ◈.',ask:'לרכוש את {name}?',after:'יתרה אחרי הרכישה: {after} ◈',pay:'תשלום {price} ◈',cancel:'ביטול',bought:'נרכש: {name}',useTraining:'שימוש באימון',loadouts:'ניהול שילובים',remove:'הסרה',demo:'▶ הדגמה',stop:'■ עצירה',free:'קבל בחינם',got:'נוסף: {name}',devNote:'גרסת פיתוח: הכול בחינם. המחירים מראים את העלות בהשקה.'},
  ru:{equipped:'Надето',inLoadout:'В наборе',owned:'Куплено',need:'Не хватает {n} ◈',needHint:'Не хватает {n} ◈ — занятие на 15 секунд даёт около 7 ◈.',ask:'«{name}» за {price} ◈?',after:'Останется: {after} ◈',pay:'Купить',cancel:'Отмена',bought:'Куплено: {name}',useTraining:'В тренировку',loadouts:'Наборы',remove:'Снять',demo:'▶ Показать',stop:'■ Стоп',free:'Взять бесплатно',got:'Добавлено: {name}',devNote:'Версия для разработки: всё бесплатно. Цены — стоимость после запуска.'}
 };
 // GOTR-0088: what the Finisher is, shown on its Shop card. "Super Punch", Burst and Uppercut stay in English (glossary).
 const FINISHER_NOTE={en:'Finisher. In a fight, when the Opponent is hurt and Burst is full: one knockout Uppercut. Also earned in Chapter 1.',he:'מכת סיום. בקרב, כשהיריב פגוע ו-\u2068Burst\u2069 מלא: \u2068Uppercut\u2069 אחד של נוקאאוט. אפשר גם לזכות בה בפרק 1.',ru:'Добивающий удар. В бою, когда соперник потрясён и Burst полон: один нокаутирующий Uppercut. Можно и заслужить в главе 1.'};
 const el=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;};
 function boot(){if(new URLSearchParams(location.search).get('game')==='classic')return window.gotrBoot?.done();const app=window.app,e=app?.engine,store=e?.career?.store;if(!store||!window.GamePresentation)return window.gotrBoot?.done();document.body.classList.add('game-enabled');
  const t=(key,fallback=key)=>localized[app.lang]?.[key]||fallback,moveName=id=>id==='slip_right'?t(id,'Slip right'):window.COACH_TECHNIQUES?.[id]?.[{en:1,he:3,ru:5}[app.lang]||1]||t(id),comboName=id=>{const c=GameDomain.combos.find(c=>c.id===id);return c?(window.GotrGlossary?GotrGlossary.term(c.name,app.lang):c.name):id;},w=()=>text[app.lang]||text.en,game=()=>store.game(),current=()=>store.current();let modal=null,preview=null,last='',page='train',pausedBefore=false,transitioning=false,worldTickKey='',activity=false;
  const nav=el('nav','game-nav');nav.setAttribute('aria-label','Glory of the Ring');nav.hidden=true;/* GOTR-0063: no permanent tab row; the modes button (modes-menu.js) switches Adventure / Training / Fight / Rivals & Cup */const oldNav=document.querySelector('.club-navigation'),legacy=[...oldNav.children];oldNav.hidden=true;oldNav.after(nav);
  const wallet=el('button','game-wallet');wallet.type='button';wallet.onclick=()=>{if(page==='adventure'||modal?.dataset.tab==='adventure')openOttoShop();else open('club');};document.querySelector('.club-head-tools').prepend(wallet);
  const loadout=el('div','game-loadout');document.getElementById('stageContainer').append(loadout);
  function button(label,action,cls='game-button'){const b=el('button',cls,label);b.type='button';b.onclick=action;return b;}
  const station=window.GameResumeUI?.attach({e,store,app,el,button,startTraining});
  function notify(message){const n=el('p','game-notice',message);n.setAttribute('role','status');modal?.querySelector('.game-notice')?.remove();(modal||document.querySelector('.club-studio')).append(n);}
  function apply(){const g=game();if(!g)return;window.GameWorldArt?.apply(e,g,app.lang);window.GameVenues?.apply(e,g.venue||'default',app.lang);GamePresentation.applyGameEquipment(e,g,GameDomain.catalog);e.lastRenderStamp=null;}
  async function change(a,{silent=false,notifyIf=null}={}){const result=await (store.actionAsync?.(a)??store.gameAction(a));if(!result.ok){if(!silent&&(!notifyIf||notifyIf()))notify(result.error);return false;}apply();paint(true);return true;}
  function close(){if(!modal)return;const d=modal;modal=null;page=e.targetMode==='fight'?'fight':'train';d.iqCleanup?.();d.adventureCleanup?.();preview?.close();preview=null;d.close();d.remove();e.isPlaying=pausedBefore;e.lastRenderStamp=null;apply();}
  function section(title){const s=el('section','game-section');s.append(el('h3','',title));return s;}
  // Combo preview in the Shop: the live preview fighter throws the real combo at play speed, using the same move
  // definitions and durations as a combo button (boxing-input.js) and the shadow-boxing pose options of the training stage.
  // It drives the engine's existing demo hook (e.fightIQDemo), so no fight, training, reward or input state changes.
  function comboDemo(combo,onStep){
   const defs=window.BoxingInput?.definitions,durations=window.BoxingInput?.durations,coach=e.coach;if(!defs||!durations||!coach?.update||e.fightIQDemo)return null;
   const steps=combo.sequence.map(id=>{const d=defs[id];return d&&{...d,duration:d.move==='jab'?.54:d.move==='cross'?.64:durations[d.move]};});if(!steps.length||steps.some(s=>!s||!s.duration))return null;
   const LEAD=.45,HOLD=.8,RUNS=2,cycle=LEAD+steps.reduce((n,s)=>n+s.duration,0)+HOLD;let last='';
   const demo={time:0,closed:false,steps,cycle,
    frame(delta){if(demo.closed)return;demo.time+=Math.min(Math.max(delta||0,0),.05);if(demo.time>=cycle*RUNS){demo.close(true);return;}
     let t=demo.time%cycle-LEAD,index=-1,part=t<0?'lead':'hold',spec=null,phase=0;if(t>=0)for(const [i,s] of steps.entries()){if(t<s.duration){index=i;spec=s;phase=t/s.duration;part='move';break;}t-=s.duration;}
     const sim=demo.time;if(!spec)coach.update(sim,'guard','one_two',{simulationTime:sim,guardCover:1,keepFaceClear:true,brace:1});
     else{const o={simulationTime:sim,guardCover:1,keepFaceClear:true,guardHeight:spec.attack?1.72:undefined,power:spec.attack?1.12:1,defenceSide:spec.defenceSide,stepDirection:spec.stepDirection,stepAdvance:spec.stepAdvance,guardStyle:spec.guardStyle,brace:spec.brace,recoil:0,advance:0,contactDrive:0};if(combo.finisher)Object.assign(o,{upperDip:1.6,upperDrive:1,loadDuration:.22});if(spec.attack){o.target=spec.move.includes('uppercut')?null:spec.move.includes('hook')?[-.02,1.86,.91]:[0,1.82,1.01];o.advance=spec.move.includes('hook')?.15:0;}coach.update(phase*1.22,spec.move,'one_two',o);}
     const key=part+index;if(key!==last){last=key;onStep({index,part,run:Math.floor(demo.time/cycle)});}
     e.renderer.render(e.scene,e.camera);},
    close(finished=false){if(demo.closed)return;demo.closed=true;if(e.fightIQDemo===demo)e.fightIQDemo=null;coach.maneInitialized=false;e.lastPoseStamp=null;e.lastRenderStamp=null;onStep({index:-1,part:'end',finished});}};
   coach.maneInitialized=false;e.fightIQDemo=demo;return demo;
  }
  function open(tab,options={}){close();if(!current()){window.GameMainMenu?.show();return;}pausedBefore=e.isPlaying;e.isPlaying=false;if(['world','train','fight','adventure'].includes(tab))page=tab;const outlet=options.outlet||null;const isHome=tab==='adventure';if(isHome)activity=false;modal=el('dialog','game-dialog'+(isHome?' game-home':''));modal.dataset.tab=tab;if(isHome&&options.devMissions)modal.resumeDevWalk=true;if(outlet){modal.dataset.outlet=outlet.id;modal.venueReturn=outlet.onReturn;}modal.dir='ltr';const top=el('header','game-dialog-head');top.append(el('h2','',w()[tab==='world'?'circuit':tab]||w().school),button('×',userClose,'game-close'));modal.append(top);const d=modal;modal.addEventListener('cancel',event=>{event.preventDefault();userClose();});modal.addEventListener('close',()=>{if(modal===d){if(d.venueReturn)userClose();else close();}});document.body.append(modal);/* GOTR-0063: Adventure is the home screen, a non-modal layer under the header so Level, Shop and profile stay usable */if(isHome)modal.show();else modal.showModal();modal.tabIndex=-1;modal.focus({preventScroll:true});
   if(tab==='adventure'&&window.AdventureUI)AdventureUI.render({modal,e,store,app,el,button,change,notify,close,startFight,startTraining,onReady:options.onReady,devMissions:options.devMissions,devReturn:options.devMissions?userClose:null});else if(tab==='learn'&&window.FightIQUI)FightIQUI.render({modal,e,store,app,el,button,notify,startTraining,...options});else if(tab==='venues'&&window.GameVenuesUI)GameVenuesUI.render({modal,e,store,app,el,button,change});else if(tab==='club')club(outlet);else if(tab==='history')history();else if(tab==='lab')combos();else if(window.GameWorldUI){GameWorldUI.render({modal,e,store,app,el,button,section,close,notify,change,school,refresh:()=>open(tab==='cup'?'cup':'world',{panel:options.panel}),initialPanel:tab==='cup'?'cup':options.panel,startFight,startTraining});if(tab!=='cup'&&options.panel!=='cup')station?.render(modal);}else school();
   modal.append(button(outlet?.onReturn?ottoText().leave:w().close,userClose,'game-button game-primary'));
  }
  // GOTR-0063: closing a menu by hand with no training, fight or mission running goes back to the Adventure home.
  function userClose(){const wasHome=modal?.classList.contains('game-home'),venueReturn=modal?.venueReturn,resumeDevWalk=modal?.resumeDevWalk;close();if(venueReturn){venueReturn();return;}if(resumeDevWalk&&!activity){home({resumePosition:true});return;}if(!activity&&!wasHome)home();}
  const ottoText=()=>({en:{title:'Otto Boxing Shop',leave:'Back to the street'},he:{title:'חנות האיגרוף של אוטו',leave:'חזרה לרחוב'},ru:{title:'Боксёрский магазин Отто',leave:'Вернуться на улицу'}}[app.lang]||{title:'Otto Boxing Shop',leave:'Back to the street'});
  function openOttoShop(onReturn){if(!current())return false;open('club',{outlet:{id:'otto',onReturn:typeof onReturn==='function'?onReturn:null}});return modal?.dataset.outlet==='otto';}
  function homePin(){const O=window.AdventureOldTown,A=window.AdventureProgress,g=game();let n=1;if(O?.CH&&A&&g)while(O.CH[n+1]&&A.chapterOpen(g,n+1,false))n++;return O?.CH?.[n]?.pin||'oldtown';}
  let paidBagResume=null;
  function resumePaidBag(F,resumePosition=true){
   const pid=current()?.id;
   if(!pid||F?.storyWalk?.()?.step!=='bag_drill'||!window.GameDomain?.ownsGear?.(game(),'heavy_bag'))return false;
   if(paidBagResume?.pid===pid)return true;
   const request=paidBagResume={pid,panel:null};
   const reveal=window.AdventureOldTown?.coverHandoff?.();
   const same=()=>paidBagResume===request&&current()?.id===pid&&window.gotrBoot?.mode()!=='train';
   const discard=()=>{request.panel?.close();request.panel?.remove();if(paidBagResume===request)paidBagResume=null;};
   const attempt=async()=>{
    if(!same()||F.storyWalk()?.step!=='bag_drill')return false;
    try{return !!await F.open({walk:'bag_drill',start:'resume',resumePosition,resumePaidBag:true});}
    catch(error){console.warn('paid bag walk resume',error);return false;}
   };
   void (async()=>{
    if(await attempt()){discard();return;}
    if(!same()){discard();return;}
    // Only one automatic retry of the same saved walk and rendering settings.
    // Neither doing so nor displaying the choices below spends or marks arrival.
    await new Promise(resolve=>setTimeout(resolve,180));
    if(await attempt()){discard();return;}
    if(!same()||F.storyWalk()?.step!=='bag_drill'){discard();return;}
    const text={
     en:['Adventure','The city did not load. Your bag and progress are still saved.','Retry','Main menu'],
     he:['הרפתקה','העיר לא נטענה. השק וההתקדמות שלך נשמרו.','נסה שוב','תפריט ראשי'],
     ru:['Приключение','Город не загрузился. Мешок и прогресс сохранены.','Повторить','Главное меню']
    },words=text[app.lang]||text.en;
    const box=request.panel=el('dialog','game-dialog otto-walk-recovery');
    box.lang=app.lang;box.dir='auto';box.setAttribute('aria-label',words[0]);box.addEventListener('cancel',ev=>ev.preventDefault());
    const retry=button(words[2],async()=>{retry.disabled=menu.disabled=true;if(await attempt()||!same()){discard();return;}retry.disabled=menu.disabled=false;},'game-button game-primary');
    const menu=button(words[3],()=>{discard();window.GameMainMenu?.show();},'game-button');
    const status=el('p','',words[1]);status.setAttribute('role','status');
    box.append(el('h2','',words[0]),status,retry,menu);
    document.body.append(box);box.showModal();
   })().finally(()=>reveal?.());
   return true;
  }
  function home(options={}){if(!current()){window.GameMainMenu?.show();return;}window.gotrBoot?.mode('adventure');window.gotrBoot?.adventure?.(current().id);
   // A free-roam arrival offers a way back to the native quest card, never a way to launch a step.
   const oldStoryHash=window.location.hash==='#chapter1-story',chapter1Return=oldStoryHash&&!options.freshAdventure;
   if(oldStoryHash)try{window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search);}catch{ /* history unavailable */ }
   const left=window.AdventureOldTown?.leave?.(),pin=chapter1Return?'oldtown':left||homePin(),intro=(()=>{try{return localStorage.getItem('gotr.adv.intro.'+current().id)!=='1';}catch{return false;}})();
   const F=window.FreeWalk, first=!window.AdventureProgress?.dreamDone(game(),'dream_arrival')&&(intro||window.AdventureOldTown?.openingPending?.({store}));
   // The opening film supplies its own map shot. On entry don't also start the separate
   // story-map renderer; the phone needs the film/desktop renderer for the handoff.
   if(first&&!options.story&&!chapter1Return&&window.AdventureOldTown?.onOpen?.({store})){activity=false;close();return;}
   const renderStory=()=>open('adventure',first&&!chapter1Return&&!options.story?{}:{devMissions:!!options.devMissions&&!!window.AdventureOldTown?.devMode?.(),onReady:h=>{
     h.select(options.devMissions&&!['oldtown','market'].includes(pin)?'oldtown':pin);
     if(options.devMissions&&window.AdventureOldTown?.devMode?.()){
       const panel=document.querySelector('dialog.adv-dialog[open] .sf-dev-tools');
       if(panel){
         panel.closest('.adv-card')?.classList.add('open');
         panel.open=true;
         panel.scrollIntoView({block:'nearest'});panel.querySelector('summary')?.focus({preventScroll:true});
       }
     }
   }});
   if(options.resumePosition&&!options.story&&!chapter1Return&&!first){
     if(window.AdventureOldTown?.resumeFreshArrival?.() || window.AdventureOldTown?.resumeVictoryFilm?.() || window.AdventureOldTown?.resumeFirstBrickStart?.() || window.AdventureOldTown?.resumeNightGym?.() || window.AdventureOldTown?.resumeMarketEntry?.() || window.AdventureOldTown?.resumeOttoEntry?.() || window.AdventureOldTown?.resumeLateVenue?.() || window.AdventureOldTown?.resumeBagEntry?.() || window.AdventureOldTown?.resumeFairHome?.() || window.AdventureOldTown?.resumeMorningGym?.() || window.AdventureOldTown?.resumeReadyRematch?.() || resumePaidBag(F))return;
   }
   if(options.story||chapter1Return||first||!F?.available()||F.busy()&&!F.playing){renderStory();return;}
   if(window.AdventureOldTown?.resumePreWalkFilm?.())return;
   const cityFallback=()=>{if(!activity&&!window.StoryScenes?.playing&&!document.querySelector('dialog.first-menu[open]')){F.close('quiet');renderStory();}};
   activity=false;F.open({start:'resume',resumePosition:options.resumePosition===true}).then(ok=>{if(!ok)cityFallback();},cityFallback);}
  function school(host=modal){const g=game(),s=section(({sun:'☀',paw:'✦',shield:'◇',star:'★'}[g.school.crest])+' '+(window.GameWorld?.gymName?GameWorld.gymName(g,current()?.name,app.lang,true):g.school.name));s.append(el('p','game-muted',w().schoolHint));const form=el('form','game-school-form'),label=el('label','',w().name),name=el('input');name.value=g.school.name;name.maxLength=48;name.required=true;label.append(name);form.append(label);const selects={};for(const [key,values] of Object.entries({crest:['sun','paw','shield','star'],philosophy:['balance','precision','courage','patience']})){const l=el('label','',w()[key]),select=el('select');for(const value of values){const option=el('option','',t(value));option.value=value;select.append(option);}select.value=g.school[key];selects[key]=select;l.append(select);form.append(l);}const save=button(w().save,()=>{});save.type='submit';form.append(save);form.onsubmit=async event=>{event.preventDefault();if(await change({type:'school',name:name.value,crest:selects.crest.value,philosophy:selects.philosophy.value}))notify(w().save+' ✓');};s.append(form);host.append(s);
   const actions=section(w().next);actions.append(button(w().practice,()=>{close();if(e.targetMode==='fight')trainingControls.chooseTarget('none');document.getElementById('startTraining').click();}),button(w().quick,quick));host.append(actions);
   const q=section(w().quests);for(const quest of GameDomain.quests){const row=el('p','game-quest',`${g.quests.includes(quest.id)?'✓':'○'} ${t(quest.id,quest.name)} · ${Math.min(g.activity[quest.key],quest.target)} / ${quest.target}`);q.append(row);}host.append(q);
  }
  function startFight(options={}){if(options.cupEntry&&e.targetMode==='fight'&&e.arena?.fightView?.match&&!e.arena.fightView.match.result)throw Error(window.GameTournamentUI?.copy[app.lang]?.finishBout||'Finish the current bout first.');station?.captureIfChanged();page='fight';activity=true;transitioning=true;try{e.career.finish();close();if(e.targetMode==='fight')trainingControls.chooseTarget('none');if(options.species&&options.species!==e.coach.species)e.roster.select(options.species);e.player?.setEnabled(!options.watch);e.fightOptions={preset:'quick',rounds:1,roundSeconds:20,restSeconds:10,seed:Math.floor(Math.random()*4294967296),...options};trainingControls.chooseTarget('fight');if(options.cupEntry){const m=e.arena.fightView.match,opponent=GameTournament.roster(options.species)[options.cupEntry.stage],f=m.fighters[opponent.species],openings={counter:[['slip','head'],['cross','head'],['hook','body']],outside:[['jab','head'],['cross','head'],['step','head']],pressure:[['jab','head'],['cross','body'],['hook','head']]};f.cupTactic=opponent.tactic;f.tactic=opponent.tactic;f.plan=openings[opponent.tactic].map(([move,target])=>({move,target}));m.emit('cup-intro',{actor:opponent.species,opponentId:opponent.id,tactic:opponent.tactic});if(!game().combos.fight.length)window.manualControls?.setPage?.('moves');}const rival=window.GameWorld?.rivals.find(r=>r.id===options.rivalId);if(rival){const m=e.arena.fightView.match,actor=e.coach.species==='lion'?'rabbit':'lion',f=m.fighters[actor],openings={shadow:[['slip','head'],['cross','head'],['hook','body']],ember:[['jab','body'],['cross','head'],['hook','head']],circuit:[['step','head'],['jab','head'],['cross','head']]};f.tactic=rival.tactic;f.plan=openings[rival.id].map(([move,target])=>({move,target}));m.emit('rival-intro',{actor,rivalId:rival.id,tactic:rival.tactic});}e.isPlaying=true;}finally{page='fight';transitioning=false;paint(true);}}
  function quick(){startFight();}
  function startTraining(options={}){if(options.setupOnly&&e.targetMode==='fight'&&!e.arena?.fightView?.match.result)return false;if(options.lesson&&e.targetMode==='fight'&&e.fightOptions?.cupEntry&&e.arena?.fightView?.match&&!e.arena.fightView.match.result)return false;page='train';activity=true;transitioning=true;try{e.career.finish();close();e.ropeTrick=null;e.pendingRopeTrick=null;trainingControls.chooseTarget(options.mode||'heavy');if(options.species&&options.species!==e.coach.species)e.roster.select(options.species);e.player?.setEnabled(options.play!==false);e.technique=options.technique||'combo';if(options.clip)e.currentAnim=options.clip;if(options.setupOnly||options.lesson){e.animTime=0;e.isPlaying=false;e.lastPoseStamp=null;e.lastRenderStamp=null;app.updatePlayBtnText();}else{e.career.startSession({duration:options.duration||15});e.isPlaying=true;}station?.capture();}finally{page='train';transitioning=false;paint(true);}}
  function club(outlet){
   modal.classList.add('game-store');const lang=app.lang||'en',names={en:{gloves:'Gloves',shorts:'Shorts',boots:'Boots',belt:'Waistbands',accessory:'Accessories',combo:'Combos',need:'Earn more coins in training or a fight',hint:'Cosmetic only',title:'Shop',history:'History'},he:{gloves:'כפפות',shorts:'מכנסיים',boots:'נעליים',belt:'רצועות מותן',accessory:'אביזרים',combo:'שילובים',need:'הרוויחו עוד מטבעות באימון או בקרב',hint:'מראה בלבד',title:'חנות',history:'היסטוריה'},ru:{gloves:'Перчатки',shorts:'Шорты',boots:'Ботинки',belt:'Пояса шорт',accessory:'Аксессуары',combo:'Серии',need:'Заработайте монеты на тренировке или в бою',hint:'Только внешний вид',title:'Магазин',history:'История'}}[lang],balance=el('div','store-balance');
   modal.firstChild.querySelector('h2').textContent=outlet?ottoText().title:names.title;balance.append(el('strong','',store.wallet().coins+' ◈'),button(w().backup,()=>{if(outlet)userClose();else close();e.career.profileDialog();}),button(names.history,()=>open('history',{outlet})));balance.append(button('⤓',async()=>{try{const registration=await navigator.serviceWorker.register('./offline-worker.js');const worker=registration.installing||registration.waiting;if(worker&&worker.state!=='activated')await new Promise((resolve,reject)=>worker.addEventListener('statechange',()=>{if(worker.state==='activated')resolve();if(worker.state==='redundant')reject(Error('Offline download failed'));}));notify(({en:'Offline pack ready',he:'חבילת אופליין מוכנה',ru:'Офлайн-пакет готов'}[lang]));}catch(error){notify(error.message);}}));modal.append(balance);
   const viewer=el('div','game-preview store-preview');viewer.setAttribute('aria-label',({he:'תצוגה חיה של הציוד',ru:'Живой просмотр снаряжения'})[app.lang]||'Live equipment preview');modal.append(viewer);preview=new GamePresentation.Preview(e,viewer,{outlet:outlet?.id});viewer.append(button(({en:'Full view',he:'תצוגה מלאה',ru:'Весь боец'}[lang]),()=>{preview.focus=comboFocus;preview.frame();},'game-button store-view-reset'));
   const shelf=el('div','store-shelf'),categories=el('nav','store-categories'),grid=el('div','store-products'),detail=el('div','store-detail');shelf.append(categories,grid);modal.append(shelf,detail);let category='gloves',selected=null;
   // Merchandising only: these are ordinary inventory IDs already known to 2.04.
   const featured=['delivery-glove-oxblood','belt_midnight'];
   const itemLabel=item=>item.delivery?item.names[lang]:item.slot==='belt'?item.names[lang].split(' · ').pop():item.variant?({en:{default:'Classic',midnight:'Midnight',jade:'Jade',sunrise:'Sunrise'},he:{default:'קלאסי',midnight:'חצות',jade:'ירקן',sunrise:'זריחה'},ru:{default:'Классика',midnight:'Полночь',jade:'Нефрит',sunrise:'Рассвет'}}[lang][item.variant]):item.names[lang];
   const thumb=item=>'./assets/shop/'+item.id+(item.variant==='default'&&e.coach.species==='rabbit'&&['gloves','shorts'].includes(item.slot)?'-rabbit':'')+'.webp?v=2026111130',icon=item=>(!item.slot&&window.GameAccessories?.icon?.(item))||iconBase(item),iconBase=item=>{const col='#'+((item.variant==='default'&&e.coach.species==='rabbit'?({gloves:0x205fa9,shorts:0x124d50}[item.slot]):0)||item.color||0x9e3f32).toString(16).padStart(6,'0'),slot=item.slot||item.id;let shape=slot==='gloves'?'<path d="M25 47 Q10 27 24 15 Q35 6 47 21 L54 36 Q68 41 58 55 L46 59 43 70 23 65Z"/>':slot==='shorts'?'<path d="M18 16 H64 L69 66 45 68 40 42 35 68 13 65Z"/>':slot==='boots'?'<path d="M29 12 H49 L47 49 Q70 52 69 65 L16 67 Q11 54 28 48Z"/>':slot==='armbands'?'<path d="M13 23 L48 15 53 31 18 40Z M29 43 L63 34 68 50 34 59Z M55 50 L68 69 52 63Z"/>':slot==='headband'?'<path d="M10 28 Q40 12 70 28 L67 40 Q40 25 13 40Z M59 36 L70 68 56 61 51 39Z"/>':'<path d="M9 30 H71 V51 H9Z"/><rect x="29" y="22" width="27" height="38" rx="9" fill="#d3b66c"/>';return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><defs><linearGradient id="paint" x2=".5" y2="1"><stop stop-color="'+col+'"/><stop offset="1" stop-color="#20282d"/></linearGradient></defs><ellipse cx="40" cy="71" rx="28" ry="5" fill="#000" opacity=".25"/><g fill="url(#paint)" stroke="#b59c70" stroke-width="1.3">'+shape+'</g><path d="M22 59 Q38 65 55 57" fill="none" stroke="#ffffff55" stroke-width="2"/></svg>');};
   // Combos: move-count icon, clear sequence, coin price; activity unlocks stay available.
   const comboIcon=c=>{const n=c.sequence.length,dots=c.sequence.map((_,i)=>{const row=n>3?Math.floor(i/3):0,per=n>3?3:n,col=n>3?i%3:i,x=40+(col-(Math.min(per,n-row*3)-1)/2)*22,y=n>3?28+row*24:40;return [x,y];});return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><polyline points="'+dots.map(d=>d.join(',')).join(' ')+'" fill="none" stroke="#8a7445" stroke-width="3"/>'+dots.map((d,i)=>'<circle cx="'+d[0]+'" cy="'+d[1]+'" r="8" fill="'+(i===n-1?'#e8a341':'#e2bd7b')+'" stroke="#21180c" stroke-width="2"/>').join('')+'</svg>');};
   // States, purchase confirmation and combo demo (GOTR-0001 / GOTR-0004). Gold is used for coins only.
   const s=shopCopy[lang]||shopCopy.en,fill=(text,v)=>text.replace(/\{(\w+)\}/g,(_,k)=>v[k]??''),coinsNow=()=>store.wallet().coins,nameOf=item=>item.sequence?t(item.id,item.name):itemLabel(item);
   // Whole fighter, framed by height: the default full view backs the camera into the venue walls on narrow phone previews.
   const comboFocus={y:1.12,height:2.7,width:1.15};let items=[],busy=false,demo=null;
   // GOTR-0033: development build — everything can be taken free; price tags stay visible.
   const free=!!window.GameDomain?.freeMode?.(),stateOf=(item,g,coins)=>Shop.state(item,g,coins,free);if(free){const note=el('p','store-free-note',s.devNote);note.setAttribute('role','note');modal.firstChild.after(note);modal.dataset.free='true';}
   const badgeText=(item,state)=>state==='free'?(item.price?item.price+' ◈':Shop.unlock(item,lang)):state==='equipped'?'✓ '+(item.finisher?s.owned:item.sequence?s.inLoadout:s.equipped):state==='owned'?s.owned:state==='locked'?'🔒 '+(Shop.unlock(item,lang)||w().locked):item.price+' ◈';
   const stageUi=el('div','store-demo'),chips=el('div','store-demo-moves'),play=button(s.demo,()=>demo?stopDemo():startDemo(),'game-button store-demo-play');stageUi.append(chips,play);stageUi.hidden=true;viewer.append(stageUi);modal.iqCleanup=()=>stopDemo();
   function say(message){notify(message);const n=modal?.querySelector('.game-notice');if(n)setTimeout(()=>n.remove(),3500);}
   function badges(){const g=game(),coins=coinsNow();for(const card of grid.children){const item=items.find(i=>i.id===card.dataset.itemId),state=stateOf(item,g,coins),b=card.querySelector('small');card.dataset.state=state;b.dataset.state=state;b.textContent=badgeText(item,state);b.title=b.textContent;}balance.firstChild.textContent=coins+' ◈';}
   function tryOn(item){const g=game();if(item.sequence)return;if(!item.slot)GameAccessories.look(e.coach,[...new Set([...g.accessories.equipped,item.id])]);else GamePresentation.apply(e.coach,{...g.equipment,[item.slot]:item.id},GameDomain.catalog);e.lastRenderStamp=null;}
   function moves(c){chips.replaceChildren(...c.sequence.map(id=>{const n=el('span','store-demo-move',moveName(id));n.dataset.state='idle';return n;}));play.textContent=s.demo;stageUi.dataset.playing='false';stageUi.hidden=false;}
   function startDemo(){const c=selected;if(!c?.sequence)return;stopDemo();preview.focus=comboFocus;preview.frame();const nodes=[...chips.children];
    demo=comboDemo(c,({index,part})=>{nodes.forEach((n,i)=>{n.dataset.state=part==='move'?(i<index?'done':i===index?'live':'idle'):part==='hold'?'done':'idle';});if(part==='end'){demo=null;play.textContent=s.demo;stageUi.dataset.playing='false';}});
    if(demo){play.textContent=s.stop;stageUi.dataset.playing='true';}}
   function stopDemo(){demo?.close();demo=null;}
   // Detail row: name, state badge and the one action that fits the state.
   function show(item){const g=game(),coins=coinsNow(),state=stateOf(item,g,coins),combo=!!item.sequence;detail.replaceChildren();detail.dataset.state=state;
    if(combo){detail.dataset.kind='combo';const info=el('div','store-combo-info'),sequence=item.sequence.map(moveName).join(' → ');info.append(el('strong','',nameOf(item)),el('span','store-combo-sequence',sequence));info.title=sequence;detail.append(info);}
    else{delete detail.dataset.kind;detail.append(el('strong','',nameOf(item)));if(state!=='short')detail.append(el('small','game-muted',names.hint));}
    if(state!=='price'){const badge=el('span','store-badge',state==='short'?fill(s.need,{n:Shop.short(item,coins)}):state==='locked'&&combo?badgeText(item,state)+` · ${Math.min(g.activity[item.key],item.target)}/${item.target}`:badgeText(item,state));badge.dataset.state=state;badge.title=state==='locked'&&combo?t(item.key,item.requirement):badge.textContent;detail.append(badge);}
    const act=(label,fn,secondary)=>{const b=button(label,fn);if(secondary)b.classList.add('store-secondary');detail.append(b);return b;};
    if(state==='free')act(s.free,async()=>{if(busy)return;busy=true;let ok=false;try{ok=await change(Shop.buy(item));}finally{busy=false;}after(item);if(ok)say(fill(s.got,{name:nameOf(item)}));}).classList.add('store-pay');
    else if(state==='price')act(w().buy+' · '+item.price+' ◈',()=>ask(item));
    else if(state==='short')act(w().buy+' · '+item.price+' ◈',()=>say(fill(s.needHint,{n:Shop.short(item,coinsNow())})),true).dataset.short='true';
    else if(state==='owned')act(combo?s.useTraining:w().equip,()=>wear(item));
    else if(state==='equipped'&&combo&&!item.finisher)act(s.loadouts,()=>open('lab',{outlet}),true);
    if(item.finisher)detail.append(el('small','game-muted store-finisher-note',(FINISHER_NOTE[lang]||FINISHER_NOTE.en)));
    else if(state==='equipped'&&!item.slot&&!item.finisher)act(s.remove,async()=>{if(await change({type:'accessory',action:'equip',itemId:item.id}))after(item);},true);}
   // Confirm before spending: item, price and balance after; Cancel keeps the coins. The store rejects a second charge.
   function ask(item){stopDemo();const coins=coinsNow();if(coins<item.price)return show(item);detail.replaceChildren();detail.dataset.state='confirm';const text=el('div','store-confirm');text.append(el('strong','',fill(s.ask,{name:nameOf(item),price:item.price})),el('span','',fill(s.after,{after:Shop.after(item,coins)})));text.title=text.innerText||text.textContent;detail.append(text);
    const cancel=button(s.cancel,()=>show(item));cancel.classList.add('store-secondary');const pay=button(fill(s.pay,{price:item.price}),async()=>{if(busy)return;busy=true;pay.disabled=cancel.disabled=true;let ok=false;try{ok=await change(Shop.buy(item));}finally{busy=false;}after(item);if(ok)say(fill(s.bought,{name:nameOf(item)}));});pay.classList.add('store-pay');detail.append(cancel,pay);pay.focus({preventScroll:true});}
   async function wear(item){const a=Shop.wear(item,game(),e.coach.species);if(!a){open('lab',{outlet});return;}if(await change(a))after(item);}
   function after(item){if(!modal)return;badges();if(stateOf(item,game(),coinsNow())!=='equipped')tryOn(item);if(selected===item)show(item);}
   function choose(item,previewIt=true){stopDemo();selected=item;grid.querySelectorAll('button').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.itemId===item.id)));
    if(item.sequence){preview.focus=comboFocus;apply();preview.frame();moves(item);}else{preview.focus=({gloves:{y:1.6,height:1.35,width:1.3},shorts:{y:.9,height:1.1,width:1.1},boots:{y:.2,z:.1,height:.65,width:.85},belt:{y:1,height:.9,width:.9},headband:{y:2,height:e.coach.species==='rabbit'?1.15:.9,width:1},armbands:{y:1.5,height:1.25,width:1.3,yaw:.7},wrap:{y:1.61,height:.93,width:.95,yaw:.40},champion_belt:{y:1,height:.9,width:.9}})[item.slot||({belt:'champion_belt'}[item.kind]||item.kind)||item.id];preview.frame();if(previewIt)tryOn(item);}
    show(item);}
   function list(keep){stopDemo();grid.replaceChildren();grid.dataset.category=category;stageUi.hidden=category!=='combo';for(const b of categories.children)b.setAttribute('aria-current',String(b.dataset.category===category));items=category==='combo'?GameDomain.combos.concat(GameDomain.finishers||[]):category==='accessory'?GameAccessories.catalog:GameDomain.catalog.filter(c=>c.slot===category);if(outlet)items=items.slice().sort((a,b)=>Number(featured.includes(b.id))-Number(featured.includes(a.id)));grid.dataset.many=String(items.length>6);for(const item of items){const card=button('',()=>choose(item),'store-product');card.dataset.itemId=item.id;const img=el('img');img.width=img.height=80;img.decoding='async';if(item.sequence)img.src=comboIcon(item);else{img.onerror=()=>{img.onerror=null;img.src=icon(item);};img.src=thumb(item);}img.alt=nameOf(item);const pic=el('span','store-thumb');pic.dataset.kind=item.sequence?'combo':'item';pic.append(img);card.append(pic,el('span','store-name',nameOf(item)),el('small','store-badge'));grid.append(card);}badges();choose(items.includes(keep)?keep:items[0]);}
   for(const id of ['gloves','shorts','boots','belt','accessory','combo']){const b=button(names[id],()=>{category=id;list();},'store-category');b.dataset.category=id;categories.append(b);}list();
   if(outlet)ottoWelcome(viewer,[shelf,detail],lang);
  }
  function ottoWelcome(viewer,behind,lang){
   const words=({en:{who:'Otto',line:'Welcome to my shop!',skip:'Skip'},he:{who:'אוטו',line:'ברוכים הבאים לחנות שלי!',skip:'דילוג'},ru:{who:'Отто',line:'Добро пожаловать в мой магазин!',skip:'Пропустить'}})[lang];
   const cover=el('aside','store-otto-welcome'),caption=el('p','store-otto-caption');
   cover.setAttribute('role','group');cover.setAttribute('aria-label',words.who);
   const portrait=window.StoryPortraits?.el?.('otto',{name:words.who,mono:'O',accent:'#d1a46a'})||el('span','store-otto-emblem','O');
   const finish=()=>{clearTimeout(timer);cover.remove();for(const n of behind)n.inert=false;};
   caption.setAttribute('aria-live','polite');caption.append(el('strong','',words.who),el('span','',words.line));
   const skip=button(words.skip,finish,'game-button store-otto-skip gr-skip');
   cover.append(portrait,caption,skip);viewer.append(cover);for(const n of behind)n.inert=true;
   const timer=setTimeout(finish,3300);
   const stop=modal.iqCleanup;
   modal.iqCleanup=()=>{finish();stop?.();};
  }
  function history(){if(e.career.pendingAwards?.length)modal.append(button('Retry pending rewards',()=>{e.career.retryAwards();}));const L=rowWords();for(const record of [...game().history].reverse().slice(0,15)){const raw=record.evidence?.playerName||current().name,row=section(window.CareerProgress?.displayName?CareerProgress.displayName(raw===current()?.name?current():raw,app.lang):raw);row.append(el('p','',(L.modes[record.mode]||record.mode)+' · '+(L.results[record.result||record.control]||record.result||record.control)),el('p','game-muted',record.hits+'/'+record.attempts+' · +'+record.xp+' '+L.xp+' · +'+record.coins+' ◈'));modal.append(row);}if(!game().history.length){modal.append(el('p','game-muted',w().empty));modal.append(button(w().practice,()=>{close();if(e.targetMode==='fight')trainingControls.chooseTarget('none');document.getElementById('startTraining').click();},'game-button game-primary'));}}
  // History rows and the reward card in the player's language (GOTR-0046); station names that are glossary terms stay English.
  function rowWords(){const m=({en:{xp:'XP',sec:'s',modes:{none:'Shadowboxing',heavy:'Heavy bag',dummy:'Body dummy',speed:'Speed bag',rope:'Jump rope',pads:'Coach mitts',rabbit:'Sparring',fight:'Fight'},results:{win:'Win',loss:'Loss',draw:'Draw',play:'Play',coach:'Auto',watch:'Auto bout',architect:'Play'}},he:{xp:'נק׳ ניסיון',sec:' שנ׳',modes:{none:'Shadowboxing',heavy:'שק כבד',dummy:'בובת גוף',speed:'שק מהירות',rope:'קפיצה בחבל',pads:'אימון כפפות',rabbit:'Sparring',fight:'קרב'},results:{win:'ניצחון',loss:'הפסד',draw:'תיקו',play:'משחק',coach:'אוטומטי',watch:'קרב אוטומטי',architect:'משחק'}},ru:{xp:'опыта',sec:' с',modes:{none:'Shadowboxing',heavy:'Мешок',dummy:'Манекен',speed:'Груша',rope:'Скакалка',pads:'Лапы тренера',rabbit:'Sparring',fight:'Бой'},results:{win:'Победа',loss:'Поражение',draw:'Ничья',play:'Игра',coach:'Авто',watch:'Авто-бой',architect:'Игра'}}});return m[app.lang]||m.en;}
  // GOTR-0029: Combo loadouts — loadout slots on top, then one clean card per combo with a single state and clear actions.
  function combos(){
   const owner=modal,ownerId=current()?.id;
   const ownsLab=()=>modal===owner&&owner.open&&owner.isConnected&&current()?.id===ownerId;
   const changeLab=async action=>{
    if(!ownsLab())return false;
    const ok=await change(action,{notifyIf:ownsLab});
    if(ok&&ownsLab())open('lab');
    return ok;
   };
   const g=game(),lang=app.lang||'en',sc=shopCopy[lang]||shopCopy.en,L=({en:{title:'Combo loadouts',fight:'Fight',training:'Training',empty:'Empty',locked:'Locked',earn:'Earn it',learn:'Learn in Academy',full:'Slots full',busy:'Finish the fight to change your fight combos.',hint:'Tap Fight or Training to equip.'},he:{title:'שילובי מהלכים',fight:'קרב',training:'אימון',empty:'ריק',locked:'נעול',earn:'כך משיגים',learn:'ללמוד באקדמיה',full:'אין מקום',busy:'סיימו את הקרב כדי לשנות שילובי קרב.',hint:'הקישו קרב או אימון כדי להפעיל.'},ru:{title:'Наборы комбинаций',fight:'Бой',training:'Тренировка',empty:'Пусто',locked:'Закрыто',earn:'Как получить',learn:'Изучить в академии',full:'Мест нет',busy:'Завершите бой, чтобы изменить боевой набор.',hint:'Нажмите «Бой» или «Тренировка», чтобы надеть.'}})[lang]||null,T=L||{title:'Combo loadouts',fight:'Fight',training:'Training',empty:'Empty',locked:'Locked',earn:'Earn it',learn:'Learn in Academy',full:'Slots full',busy:'Finish the fight to change your fight combos.',hint:'Tap Fight or Training to equip.'};
   modal.classList.add('game-loadouts');modal.firstChild.querySelector('h2').textContent=T.title;const coins=store.wallet().coins,fightLocked=e.targetMode==='fight'&&!e.arena?.fightView?.match?.result;
   const wrap=el('div','loadouts'),top=el('section','loadouts-top'),bal=el('strong','loadouts-balance',coins+' ◈');bal.dir='ltr';top.append(bal);
   // GOTR-0033: development build — every combo can be taken free; the launch price stays on the card.
   const free=!!window.GameDomain?.freeMode?.();if(free){const note=el('p','store-free-note',sc.devNote);note.setAttribute('role','note');wrap.append(note);}
   for(const [mode,max] of [['fight',3],['training',5]]){const row=el('div','loadout-row'),slots=el('div','loadout-slots');row.dataset.mode=mode;row.append(el('span','loadout-label',T[mode]),el('span','loadout-count',g.combos[mode].length+'/'+max));for(let i=0;i<max;i++){const id=g.combos[mode][i],c=id&&GameDomain.combos.find(x=>x.id===id),slot=el('span','loadout-slot',c?t(c.id,c.name):'+');slot.dataset.filled=String(!!c);if(!c)slot.setAttribute('aria-label',T.empty);else slot.title=t(c.id,c.name);slots.append(slot);}row.append(slots);top.append(row);}
   top.append(el('p','loadouts-hint',fightLocked?T.busy:T.hint));wrap.append(top);
   const grid=el('div','loadout-cards');
   for(const combo of GameDomain.combos){const owned=g.combos.owned.includes(combo.id),inFight=g.combos.fight.includes(combo.id),inTraining=g.combos.training.includes(combo.id),card=el('article','loadout-card');card.dataset.state=inFight||inTraining?'equipped':owned?'owned':'locked';card.dataset.combo=combo.id;
    const head=el('div','loadout-card-head');const pill=el('span','loadout-pill',owned?(inFight||inTraining?sc.equipped:sc.owned):free?(combo.price?combo.price+' ◈':Shop.unlock(combo,lang)):'🔒 '+T.locked);if(free&&!owned)pill.dataset.free='true';head.append(el('h3','',t(combo.id,combo.name)),pill);card.append(head);
    const seq=el('div','loadout-seq');combo.sequence.forEach((m,i)=>{if(i)seq.append(el('span','loadout-arrow','→'));seq.append(el('span','loadout-move',moveName(m)));});card.append(seq);
    const actions=el('div','loadout-actions');
    if(owned){for(const [mode,max,on] of [['fight',3,inFight],['training',5,inTraining]]){const full=!on&&g.combos[mode].length>=max,b=button((on?'✓ ':'+ ')+T[mode],async()=>{await changeLab({type:'combo',comboId:combo.id,mode,enabled:!on,species:e.coach.species});},'game-button loadout-toggle');b.setAttribute('aria-pressed',String(on));b.disabled=full||(mode==='fight'&&fightLocked);if(full)b.title=T.full;actions.append(b);}
     const tryButton=button(w().try,()=>{close();trainingControls.chooseTarget('none');e.player.setEnabled(true);if(e.player.pressCombo(combo.controllerId))e.isPlaying=true;},'game-button loadout-quiet');tryButton.disabled=!inTraining;actions.append(tryButton);}
    else{const done=Math.min(g.activity[combo.key],combo.target),earn=el('div','loadout-earn'),bar=el('div','loadout-progress'),fill=el('span');fill.style.width=(100*done/combo.target)+'%';bar.append(fill);earn.append(el('span','loadout-earn-text',t(combo.key,combo.requirement)),bar,el('span','loadout-earn-count',done+'/'+combo.target));card.append(earn);
     if(free){const get=button(sc.free,async()=>{get.disabled=true;if(!await changeLab({type:'combo-buy',comboId:combo.id}))get.disabled=false;},'game-button combo-buy');actions.append(get);}
     else if(combo.price){const buy=button(w().buy+' · '+combo.price+' ◈',()=>{const row=el('div','combo-confirm'),cancel=button(sc.cancel,()=>row.replaceWith(buy),'game-button loadout-quiet'),pay=button(sc.pay.replace('{price}',combo.price),async()=>{pay.disabled=cancel.disabled=true;if(!await changeLab({type:'combo-buy',comboId:combo.id}))row.replaceWith(buy);},'game-button combo-buy');row.append(el('span','loadout-after',sc.after.replace('{after}',store.wallet().coins-combo.price)),cancel,pay);buy.replaceWith(row);},'game-button combo-buy');if(coins<combo.price){buy.disabled=true;buy.title=sc.need.replace('{n}',combo.price-coins);}actions.append(buy);}
     actions.append(button(T.learn,()=>open('learn'),'game-button loadout-quiet'));}
    card.append(actions);grid.append(card);}
   wrap.append(grid);modal.append(wrap);}
  function reward(event){if(transitioning)return;const a=event.detail;if(a&&!a.data)a.data=a.event;if(!a?.award||!a.data)return;station?.capture(a.data);if(!a.data.evidence?.cupId&&window.AdventureOldTown?.reward(a))return;/* GOTR-0052: toasts + Next bar, no full-screen card */open(a.data.evidence?.cupId?'cup':'world');const s=section(w().earned);s.classList.add('game-reward');const L=rowWords();s.append(el('strong','',`+${a.award.xp} ${L.xp} · +${a.award.coins} ${w().coins}`),el('p','',`${a.data.hits}/${a.data.attempts} · ${Math.round(a.data.seconds)}${L.sec}`));for(const id of a.award.unlocks||[])s.append(el('p','',`✓ ${comboName(id)}`));modal.children[0].after(s);window.FightIQUI?.tip({modal,e,store,app,el,button},a.data);}
  function paint(force=false){station?.observe();let g=game();if(!g)return;const tickKey=current().id+'|'+Math.floor(Date.now()/86400000);if(window.GameWorld&&tickKey!==worldTickKey){worldTickKey=tickKey;(store.actionAsync??store.gameAction).call(store,{type:'world',action:'tick',day:Math.floor(Date.now()/86400000)});g=game();}const key=[page,e.coach?.root.uuid,current()?.id,app.lang,store.wallet().coins,JSON.stringify(g.equipment),JSON.stringify(g.combos),g.venue,e.arena?.fightView?.ring?.uuid,e.targetMode,e.player?.enabled].join('|');if(!force&&key===last)return;last=key;wallet.replaceChildren(el('span','game-wallet-icon','🛒'),el('span','game-wallet-label',w().shop),el('span','game-wallet-coins',`${store.wallet().coins} ◈`));wallet.setAttribute('aria-label',`${w().shop} · ${w().wallet} ${store.wallet().coins}`);learn.textContent=window.FightIQUI?.copy[app.lang]?.title||'Fight Academy';window.GameModes?.paint();loadout.replaceChildren();const mode=e.targetMode==='fight'?'fight':'training';loadout.hidden=!e.player?.enabled||['speed','rope'].includes(e.targetMode);for(const id of g.combos[mode].slice(0,3)){const c=GameDomain.combos.find(c=>c.id===id);const b=button(t(c.id,c.name),()=>{if(e.player.pressCombo(c.controllerId))e.isPlaying=true;},'game-combo-button');loadout.append(b);}apply();}
  const learn=button(window.FightIQUI?.copy[app.lang]?.title||'Fight Academy',()=>open('learn'),'game-button iq-entry');document.querySelector('.ringside-toolbar')?.append(learn);window.addEventListener('ringfighter-award',reward);window.addEventListener('shadowbox-character',()=>paint(true));window.addEventListener('shadowbox-ready',()=>paint(true));setInterval(paint,350);paint(true);window.ringfighterGame={open,openOttoShop,close,home,retryPaidBagWalk:()=>resumePaidBag(window.FreeWalk,false),quick,apply,store,startFight,startTraining,station,moveName,comboName,get isModalOpen(){return !!modal;},get modalTab(){return modal?.dataset.tab||null;},get activity(){return activity;},set activity(v){activity=!!v;}};window.GameModes?.attach();
  // A fresh tab still starts on Home. A browser recovery during a map or
  // cinema handoff may resume the same tab and same player once, with no writes
  // to story progression or wallet and without recreating the expensive map.
  // game-life.js: the page may have died in the middle of play (iOS ends pages without a word); then the player goes back there.
  // An unfinished bus arrival is the exception to "closed politely -> menu": a tab the phone restores as a new page looks closed, too.
  const life=window.GameLife?.start?.(), saved=window.gotrBoot?.recover?.(current()?.id), arriving=saved==='arrival'&&life?.cause==='closed'&&!window.gotrOwnReturn;
  const repair=life&&(!life.auto&&!arriving||window.StoryFlow?.chapterOpen?.(game(),2))?null:saved;
  if(repair){
   const pid=current().id, F=window.FreeWalk, bus=repair==='arrival'&&window.AdventureProgress?.dreamDone(game(),'dream_arrival');
   const runRepair=async()=>{
    if(current()?.id!==pid)return false;
    // A second interruption while preparing the first street (or replaying
    // an unsaved opening) must remain recoverable until the city is ready.
    if(repair==='arrival')window.gotrBoot?.checkpoint?.('arrival');
    if(e.ensureTrainingBoxer&&!await e.ensureTrainingBoxer())return false;
    if(current()?.id!==pid)return false;
    try{
     if(repair==='arrival'&&!bus){
      if(!window.AdventureOldTown?.openingPending?.({store}))return false;
      home({freshAdventure:true});return true;
     }
     if(window.AdventureOldTown?.resumeVictoryFilm?.())return true;
     if((repair==='first-brick-start'||repair==='film')&&window.AdventureOldTown?.resumeFirstBrickStart?.())return true;
     if(repair==='first-brick-start'&&window.AdventureOldTown?.resumeFirstBrickGym?.())return true;
     if(repair==='market-entry'&&window.AdventureOldTown?.resumeMarketEntry?.())return true;
     if(repair==='otto-entry'&&(window.AdventureOldTown?.resumeOttoEntry?.(true)||resumePaidBag(F)))return true;
     if((repair==='docks-entry'||repair==='advanced-entry')&&window.AdventureOldTown?.resumeLateVenue?.(repair==='docks-entry'?'docks_fight':'advanced_training'))return true;
     if(repair==='bag-entry'&&window.AdventureOldTown?.resumeBagEntry?.())return true;
     if(repair==='fair-home'&&window.AdventureOldTown?.resumeFairHome?.())return true;
     if(repair==='brick-rematch'&&window.AdventureOldTown?.resumeReadyRematch?.())return true;
     if(repair==='brick'&&window.AdventureOldTown?.resumeFirstBrickGym?.())return true;
     if((repair==='bag'||repair==='prep')&&await window.AdventureOldTown?.resumeGymAfterFilm?.(repair))return true;
     if(repair==='fair'&&F?.storyWalk?.()?.step==='fair_kai')return !!await F.open({walk:'fair_kai',quality:'low'});
     return !!await F?.open(bus?{arrivalStart:true,quality:'low'}:repair==='brick'?{start:'bruno',fromGymFight:true,quality:'low'}:repair==='market'?{start:'market_stall',marketReturn:true,quality:'low'}:{start:'resume',resumePosition:true,quality:'low'});
    }catch{return false;}
   };
   const keepAdventure=()=>{
    F?.close?.('quiet');
    const words={en:['Adventure','The city view could not restart. Your progress is saved.','Retry','Main menu'],he:['הרפתקה','לא ניתן להפעיל מחדש את תצוגת העיר. ההתקדמות נשמרה.','ניסיון נוסף','תפריט ראשי'],ru:['Приключение','Не удалось восстановить вид города. Прогресс сохранён.','Повторить','Главное меню']}[app.lang]||['Adventure','The city view could not restart. Your progress is saved.','Retry','Main menu'];
    const box=el('dialog','game-dialog');box.dir='ltr';box.lang=app.lang;box.setAttribute('aria-label',words[0]);
    const back=()=>{box.close();box.remove();window.gotrBoot?.adventure?.(null);window.GameMainMenu?.show();};
    const retry=button(words[2],async()=>{retry.disabled=menu.disabled=true;if(await runRepair()){box.close();box.remove();}else{F?.close?.('quiet');retry.disabled=menu.disabled=false;}});
    const menu=button(words[3],back);box.addEventListener('cancel',ev=>ev.preventDefault());
    box.append(el('h2','',words[0]),el('p','',words[1]),retry,menu);document.body.append(box);box.showModal();
   };
   window.GameModes?.paint();
   void runRepair().then(ok=>{if(!ok)keepAdventure();window.gotrBoot?.done();});
  }else if(life?.auto){
   window.GameModes?.paint();
   void window.GameLife.resume().then(ok=>{if(!ok)window.GameMainMenu?.show();window.gotrBoot?.done();});
  }else{
   window.GameMainMenu?.show();
   window.GameModes?.paint();window.gotrBoot?.done();
  }
  if(!current())e.career.ensureBootProfile?.()?.then(p=>{if(p){paint(true);window.GameMainMenu?.refreshProfile();}});
 }
 if(document.readyState==='loading'||!window.app)document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
