/* GOTR-0035 Fighter pad: a game-pad controller wherever the player boxes (fight, sparring, mitts, bag,
   dummy, speed bag, shadow boxing). Left: a round D-pad (steps relative to the screen, slip, duck).
   Right: Straight / Hook / Uppercut with automatic hands, Guard, Burst and the equipped combos.
   Orders go through the same BoxingInput.press the old buttons use. The old paged panel stays in the DOM,
   hidden by the body class `fighter-pad-on`, and returns for rope, Watch mode and Fight Academy lessons
   (a lesson teaches which hand throws which punch, so it keeps its own exact move buttons). */
(() => {
 /* ---------- pure rules (also loaded by tests/fighter-pad.test.cjs) ---------- */
 const RESET_MS=800,SLIP_RESET_MS=1200;
 const PUNCHES={straight:['jab','cross'],hook:['hook','rear_hook'],uppercut:['uppercut','rear_uppercut']};
 const SPEED={straight:['tap_lead','tap_rear'],hook:['double_lead','double_rear'],uppercut:['triple_lead','triple_rear']};
 // Hands: the first punch is the lead hand, then lead and rear alternate; ~0.8 s without a punch starts again from the lead.
 function createHands(options={}){
  const resetMs=options.resetMs??RESET_MS;let last=null,lastAt=-Infinity;
  const hand=now=>last===null||now-lastAt>resetMs?'lead':last==='lead'?'rear':'lead';
  return {
   hand,
   next(kind,now,speed=false){const ids=(speed?SPEED:PUNCHES)[kind];if(!ids)return null;const h=hand(now);return {id:ids[h==='lead'?0:1],hand:h};},
   commit(h,now){if(h==='lead'||h==='rear'){last=h;lastAt=now;}},
   // While a punch is still in the air the run stays alive: the 0.8 s count from when the fighter is free again.
   hold(now){if(last!==null&&now>lastAt)lastAt=now;},
   reset(){last=null;lastAt=-Infinity;},
   get last(){return last;}
  };
 }
 // Slips alternate right, left, right…; after a pause the next slip is a right slip again.
 function createSlips(options={}){
  const resetMs=options.resetMs??SLIP_RESET_MS;let last=null,lastAt=-Infinity;
  return {next(now){return last===null||now-lastAt>resetMs||last==='slip_left'?'slip_right':'slip_left';},commit(id,now){last=id;lastAt=now;},reset(){last=null;lastAt=-Infinity;}};
 }
 // facing: +1 when the fighter faces the right of the screen, -1 when it faces the left.
 // The arrow pointing where the fighter faces steps in; the other one steps out.
 function stepFor(arrow,facing){if(arrow!=='left'&&arrow!=='right')return null;return (arrow==='right')===!(facing<0)?'step_forward':'step_back';}
 function direction(arrow,facing,slip='slip_right'){return arrow==='up'?slip:arrow==='down'?'roll':stepFor(arrow,facing);}
 // Which way the fighter faces on screen, from the projected x of the fighter and of what it faces.
 // Inside the dead zone (camera behind or in front of the fighter) the previous facing is kept.
 function facingFrom(selfX,targetX,previous=1,dead=.015){const d=targetX-selfX;if(!Number.isFinite(d)||Math.abs(d)<dead)return previous<0?-1:1;return d>0?1:-1;}
 // D-pad sector from a pointer offset to the pad centre (screen pixels, y down); null in the hub.
 function sector(dx,dy,radius,hub=.2){const r=Math.hypot(dx,dy);if(!(radius>0)||!(r>=radius*hub))return null;return Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');}
 // A held arrow or Guard repeats when the fighter is about to be free, so holding keeps moving / covering.
 function repeatDue({left=0,queued=0,sinceMs=Infinity,minMs=200,lead=.12}={}){return queued===0&&left<=lead&&sinceMs>=minMs;}
 // Portrait screens: keep the side view's fighters between the top HUD and the pad. Returns the lens
 // scale k (>=1 zooms out) and the upward shift d in pixels; head/feet are the side view's own fractions.
 function safeFrame({height,bandTop,topReserve=0,head=.235,feet=.815,margin=6,maxScale=1.3}={}){
  const H=height,top=topReserve+margin,bottom=bandTop-margin,avail=bottom-top,span=(feet-head)*H;
  if(!(H>0)||!(avail>0)||bottom>=feet*H)return {k:1,d:0};
  const k=Math.max(1,Math.min(maxScale,span/avail)),c=H/2,feetY=c+(feet*H-c)/k,headY=c+(head*H-c)/k;
  return {k,d:Math.max(0,Math.min(feetY-bottom,headY-top))};
 }
 // GOTR-0088 Finisher button (fights only, when a finisher is owned). state = BoxingFight.finisherState(actor). It lights up when
 // the Opponent is hurt and Burst is full ('ready') and pulses for PULSE_MS from that moment; otherwise it is shown dim (disabled).
 const PULSE_MS=4000;
 function finisherView(state,{mode='fight',readyAt=null,now=0,exclusive=false}={}){
  if(mode!=='fight'||!state||state.status==='none')return {show:false,enabled:false,pulse:false,lit:false};
  const ready=state.status==='ready',live=state.status==='queued'||state.status==='active'||state.status==='challenge';
  return {show:!exclusive||ready||live,enabled:ready,lit:ready||live,pulse:ready&&readyAt!=null&&now-readyAt<PULSE_MS,reason:state.status};
 }
 const api={RESET_MS,SLIP_RESET_MS,PULSE_MS,PUNCHES,SPEED,createHands,createSlips,stepFor,direction,facingFrom,sector,repeatDue,safeFrame,finisherView};
 if(typeof module!=='undefined')module.exports=api;
 if(typeof window==='undefined'||typeof document==='undefined')return;
 window.FighterPadRules=api;

 /* ---------- controller ---------- */
 const WORDS={
  en:{pad:'Fighter controls',move:'Footwork and defence',punch:'Punches',straight:'Straight',hook:'Hook',uppercut:'Uppercut',guard:'Guard',tap:'Tap',double:'Double',triple:'Triple',forward:'In',back:'Out',slip:'Slip',roll:'Duck',stepIn:'Step in',stepOut:'Step out',slipFull:'Slip (alternates sides)',rollFull:'Duck under (roll)',lead:'lead hand',rear:'rear hand',hold:'hold to keep covering',combos:'Combos',hands:'Hands switch by themselves: lead, rear, lead…'},
  he:{pad:'שליטה במתאגרף',move:'תנועה והגנה',punch:'מכות',straight:'ישרה',hook:'\u2068Hook\u2069',uppercut:'\u2068Uppercut\u2069',guard:'\u2068Guard\u2069',tap:'מכה',double:'כפול',triple:'שלישייה',forward:'פנימה',back:'החוצה',slip:'\u2068Slip\u2069',roll:'התכופפות',stepIn:'צעד פנימה',stepOut:'צעד החוצה',slipFull:'\u2068Slip\u2069 (לסירוגין)',rollFull:'התכופפות מתחת למכה',lead:'יד קדמית',rear:'יד אחורית',hold:'החזיקו כדי להמשיך להגן',combos:'שילובים',hands:'הידיים מתחלפות לבד: קדמית, אחורית, קדמית…'},
  ru:{pad:'Управление боксёром',move:'Передвижение и защита',punch:'Удары',straight:'Прямой',hook:'Hook',uppercut:'Uppercut',guard:'Guard',tap:'Удар',double:'Двойка',triple:'Тройка',forward:'Вперёд',back:'Назад',slip:'Slip',roll:'Нырок',stepIn:'Шаг вперёд',stepOut:'Шаг назад',slipFull:'Slip (поочерёдно)',rollFull:'Нырок под удар',lead:'передняя рука',rear:'задняя рука',hold:'держите, чтобы защищаться',combos:'Серии',hands:'Руки чередуются сами: передняя, задняя, передняя…'}
 };
 Object.assign(WORDS.en,{jab:'Jab',cross:'Cross',left:'Left',right:'Right',high:'High',low:'Low',highFull:'High guard (hold)',lowFull:'Low guard (hold)'});
 Object.assign(WORDS.he,{jab:'Jab',cross:'Cross',left:'שמאלה',right:'ימינה',high:'ראש',low:'גוף',highFull:'הגנת ראש (לחיצה ממושכת)',lowFull:'הגנת גוף (לחיצה ממושכת)'});
 Object.assign(WORDS.ru,{jab:'Джеб',cross:'Кросс',left:'Влево',right:'Вправо',high:'Голова',low:'Корпус',highFull:'Защита головы (удерживать)',lowFull:'Защита корпуса (удерживать)'});
  Object.assign(WORDS.en,{finisherHelp:'Super Punch: a knockout Uppercut. Opens late in the bout when the opponent is below half health and Burst is full. A miss or block spends the Burst.'});
 Object.assign(WORDS.he,{finisherHelp:'מכת סיום: \u2068Uppercut\u2069 של נוקאאוט. נפתחת בשלב מאוחר בקרב, כשליריב נשארה פחות מחצי בריאות ו-\u2068Burst\u2069 מלא; החטאה או חסימה מבזבזות את ה-\u2068Burst\u2069'});
 Object.assign(WORDS.ru,{finisherHelp:'Добивающий удар: нокаутирующий Uppercut. Доступен ближе к концу боя, если у соперника меньше половины здоровья и Burst полон; промах или блок тратят Burst'});
 // GOTR-0075: what Guard does, said where it applies ({g} = the Guard button's own label, {r} = the Duck label).
 // Fights: a punch that lands on the gloves or arms is blocked: no health lost, Burst charges. Sparring: blocks count as defence.
 // Mitts: the Coach's swing is ducked, not blocked. Bag, dummy, speed bag, shadowboxing: nothing hits back.
 const GUARD_TIPS={
  en:{fight:'Hold {g} to block. Punches on your gloves do no damage and charge Burst.',rabbit:'Hold {g} to block the partner’s punches. Each block counts as defence.',pads:'On the mitts, duck under the Coach’s swing ({r}). {g} blocks punches in fights and sparring.',solo:'Nothing hits back here. {g} blocks punches in fights and sparring.',blocked:'Blocked · no damage',blockedSpar:'Blocked'},
  he:{fight:'החזיקו את {g} כדי לחסום. מכה שפוגעת בכפפות לא מורידה חיים ומטעינה Burst.',rabbit:'החזיקו את {g} כדי לחסום את מכות השותף. כל חסימה נספרת כהגנה.',pads:'על הכפפות מתכופפים מתחת לתנופת המאמן ({r}). {g} חוסמת מכות בקרב ובאימון קרב.',solo:'כאן אף אחד לא מכה בחזרה. {g} חוסמת מכות בקרב ובאימון קרב.',blocked:'נחסם · בלי נזק',blockedSpar:'נחסם'},
  ru:{fight:'Держите «{g}», чтобы блокировать. Удар в перчатки не отнимает здоровье и заряжает Burst.',rabbit:'Держите «{g}», чтобы блокировать удары партнёра. Каждый блок засчитывается как защита.',pads:'На лапах нырните под замах тренера ({r}). «{g}» блокирует удары в бою и спарринге.',solo:'Здесь никто не бьёт в ответ. «{g}» блокирует удары в бою и спарринге.',blocked:'Блок · без урона',blockedSpar:'Блок'}
 };
 const guardContext=mode=>mode==='fight'?'fight':mode==='rabbit'?'rabbit':mode==='pads'?'pads':'solo';
 const CHEVRON='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5.5 15.5 12 9l6.5 6.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 // Controller art traced as native, lightweight vector shapes. The shell
 // is non-interactive; each real button retains its own pointer and focus.
 const DFRAME='<svg class="fp-frame" viewBox="0 0 160 160" aria-hidden="true" focusable="false"><defs><linearGradient id="fpSteel" x2="82%" y2="100%"><stop stop-color="#b0b9bb"/><stop offset=".35" stop-color="#51595e"/><stop offset=".62" stop-color="#242b2f"/><stop offset="1" stop-color="#42484b"/></linearGradient><radialGradient id="fpHub"><stop stop-color="#60676c"/><stop offset=".76" stop-color="#3c4448"/><stop offset="1" stop-color="#232a2c"/></radialGradient></defs><path d="M66 3H95Q114 3 114 21V32Q114 38 119 43L127 51Q131 55 139 55H142Q157 55 157 71V91Q157 106 142 106H136Q131 106 126 111L118 120Q114 124 114 131V140Q114 157 96 157H65Q46 157 46 140V130Q46 124 42 119L34 111Q29 106 23 106H17Q3 106 3 91V70Q3 55 17 55H23Q28 55 34 50L42 42Q46 37 46 31V21Q46 3 66 3Z" fill="#121719" stroke="#111517" stroke-width="5"/><path d="M66 3H95Q114 3 114 21V32Q114 38 119 43L127 51Q131 55 139 55H142Q157 55 157 71V91Q157 106 142 106H136Q131 106 126 111L118 120Q114 124 114 131V140Q114 157 96 157H65Q46 157 46 140V130Q46 124 42 119L34 111Q29 106 23 106H17Q3 106 3 91V70Q3 55 17 55H23Q28 55 34 50L42 42Q46 37 46 31V21Q46 3 66 3Z" fill="url(#fpSteel)" stroke="#596167" stroke-width="1.5"/><path d="m43 43 23 22m51-22L94 65m22 53L94 95m-51 23 23-23" stroke="#272119" stroke-width="8" stroke-linecap="round"/><path d="m43 43 23 22m51-22L94 65m22 53L94 95m-51 23 23-23" stroke="#cb8245" stroke-width="4" stroke-linecap="round"/><path d="m43 43 23 22m51-22L94 65m22 53L94 95m-51 23 23-23" stroke="#ffdb9c" stroke-width="1.6" stroke-linecap="round"/><circle cx="80" cy="80" r="20" fill="#2b3236" stroke="#747d80" stroke-width="1.8"/><circle cx="80" cy="80" r="16" fill="url(#fpHub)" stroke="#161c20" stroke-width="1.5"/></svg>';
 const FIST_PATH='M13 11h5.3l3.6-2.9a2.1 2.1 0 0 1 1.6-.4l3.9.4 3.5 2.8 1.1 3.3-.4 3.4-2.6 3.7-5.3 1.6-5.1-1.6H13Zm8 2.2 3.2-.5 3.3 1.1m-4.8 2.2 4.1.7m-5.1 2.3 3.8 1.1M7.4 12.4H13v7.5H7.4z';
 const PUNCH_ART={
  jab:{transform:'',trail:'M1.8 12.5h3.8m-4.2 3.7h4.2m-3 3.8h3'},
  hook:{transform:'rotate(-28 20 17)',trail:'M4 23c-2-5 1-10 5-12m-5 16c-1.6-2-2-5-1.6-7.4M4 8.5c2-2 4.6-3 8-3'},
  cross:{transform:'rotate(-26 20 17)',trail:'M1.5 11h4m-4.7 4h4.7m-3.1 4h3.1'},
  uppercut:{transform:'rotate(-59 20 17)',trail:'M3 19.5c2.4-6.1 6.7-7.8 10-8.5M4.6 23.1c1.8-4 3.7-5 6-5.8M1.5 15.8c1.2-3.7 3.2-6 6.6-7.3'}
 };
 const punchGlyph=id=>{const a=PUNCH_ART[id];return a?`<svg class="fp-fist" viewBox="-1 0 36 32" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><g transform="${a.transform}"><path class="fp-fist-trail" d="${a.trail}"/><path class="fp-fist-drawing" d="${FIST_PATH}"/></g></svg>`:'';};
 const SHIELD='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.8 4.8 5.6v5.6c0 4.6 3 8.6 7.2 10 4.2-1.4 7.2-5.4 7.2-10V5.6z" fill="currentColor" opacity=".9"/><path d="M12 6.2v12" stroke="rgb(0 0 0/.35)" stroke-width="1.6"/></svg>';
 const KEYS={straight:'J',jab:'J',cross:'H',hook:'K',uppercut:'L',guard:'↑'};
 const splitPunches=mode=>!['speed','rope'].includes(mode);
 const isSide=c=>c==='left'||c==='right';
 const make=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n;};
 // Write only what changed: the pad repaints ten times a second on phones.
 const put=(n,attr,value)=>{if(n.getAttribute(attr)!==value)n.setAttribute(attr,value);},text=(n,value)=>{if(n.textContent!==value)n.textContent=value;},off=(n,value)=>{if(n.disabled!==!!value)n.disabled=!!value;};
 const familyOf=id=>!id?null:/^(jab|cross|tap_)/.test(id)?'straight':/^(hook|rear_hook|double_)/.test(id)?'hook':/^(uppercut|rear_uppercut|triple_)/.test(id)?'uppercut':id==='guard'?'guard':/^slip/.test(id)?'up':id==='roll'?'down':id==='step_forward'?'forward':id==='step_back'?'back':null;


 /* Vector tooling from the owner-reviewed gold/emerald special keys. */
const P='M8 3H108L113 8V32Q113 35 110 35H86Q80 35 81 42L83 52Q84 58 79 65L74 74Q71 79 64 79H52Q45 79 42 74L37 65Q32 58 33 52L35 42Q36 35 30 35H6Q3 35 3 32V8Z';
const Q='M9 7H107L109 9V31H86Q76 31 77 42L79 52Q80 56 76 63L71 72Q69 75 64 75H52Q47 75 45 72L40 63Q36 56 37 52L39 42Q40 31 30 31H7V9Z';
function specialArt(invert,ready=true){
 const u=invert?'burst':'sp',flip=invert?'translate(0 84) scale(1 -1)':'',t=invert?'BURST':'SUPER PUNCH';
 const led=invert?(ready?'#69ffbb':'#61a792'):'#ffc657';
 const light=invert?(ready?'#d8ffee':'#c8dcd4'):'#fff2cc';
 const detail=invert?'<path d="M61 17l-13 13h8l-1 10 12-15h-8l2-8z" fill="#192d31" stroke-linejoin="round"/><path d="M47 24l-4 4m28 0-5 5" opacity=".65"/>':
 '<g transform="rotate(22 57.5 55.5)"><path d="M49 61c-2.9-2-5.8-5.8-5.2-9 .5-2.5 3.2-3.8 5.7-2.1-.7-3.3.8-6.2 3.5-7.9 3.5-2.2 9.2-2 12.5.2 3.8 2.6 4.5 6.7 2.5 11-1.6 3.4-4.1 5.4-5.4 8.1L49 61Z" fill="#3e2509" stroke-width="2.04"/><path d="M50 50c2.4.3 4.8 2.4 5.4 4.8m-3.9-8.5c2.8-2.3 7.3-2.8 10.1-1.2m-13 15.7 12.7.7-.5 6.1-12.5-.7z" stroke-width="1.35"/><path d="M51 64l7.2.4" stroke-width="1.15"/></g><path d="m70 41 1.3-3.8M73 44l3.3-1.6M74.5 47.7l3 .1M45 60.5l-2.8 2.4" stroke-width="1.55"/>';
 const metals=invert?['#f0fbff','#93afbf','#344a5d','#172432','#080e18']:['#fff2bb','#d4a449','#754719','#33200e','#100a05'];
 const finish=invert?['#526a7c','#182838','#111c28','#14293b']:['#8e632b','#392510','#231608','#33200a'];
 const lines=invert?['#90bad8','#101d2a','#050a12','#07111d','#a2bcc9','#0a1828','#e9f9ff','#718fa1','#05111a']:['#e1ac59','#251608','#0b0703','#1f1004','#ecc777','#2e1b09','#fff0bb','#d1a96b','#160b02'];
 const art=invert?detail:`<g id="superGloveArt" transform="translate(57.4 53.2) scale(.75) translate(-58 -53.8)">${detail}</g>`;
 const grad=invert?'gradientTransform="translate(0 84) scale(1 -1)"':'';
 return `<svg xmlns="http://www.w3.org/2000/svg" width="116" height="84" viewBox="0 0 116 84" fill="none" aria-hidden="true" focusable="false" style="overflow:visible">
 <defs>
  <linearGradient id="${u}M" x1="30" y1="0" x2="83" y2="84" gradientUnits="userSpaceOnUse" ${grad}>
   <stop stop-color="${metals[0]}"/><stop offset=".13" stop-color="${metals[1]}"/><stop offset=".26" stop-color="${metals[2]}"/><stop offset=".60" stop-color="${metals[3]}"/><stop offset="1" stop-color="${metals[4]}"/>
  </linearGradient>
  <linearGradient id="${u}F" x1="45" y1="4" x2="69" y2="78" gradientUnits="userSpaceOnUse" ${grad}>
   <stop stop-color="${finish[0]}"/><stop offset=".31" stop-color="${finish[1]}"/><stop offset=".56" stop-color="${finish[2]}"/><stop offset="1" stop-color="${finish[3]}"/>
  </linearGradient>
  <linearGradient id="${u}E" x1="14" y1="0" x2="102" y2="78" gradientUnits="userSpaceOnUse" ${grad}>
   <stop stop-color="${light}"/><stop offset=".35" stop-color="${led}"/><stop offset=".72" stop-color="${invert?'#198058':'#a66313'}"/><stop offset="1" stop-color="${led}"/>
  </linearGradient>
  <pattern id="${u}H" width="3.5" height="3.5" patternTransform="rotate(42)" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="0" y2="3.5" stroke="${lines[0]}" stroke-opacity=".15" stroke-width="1"/></pattern>
 </defs>
 <g transform="translate(0 4)"><path d="${P}" transform="${flip}" fill="${lines[1]}" stroke="${lines[2]}" stroke-width="2.8"/></g>
 <g transform="${flip}">
 <path d="${P}" fill="url(#${u}M)" stroke="${lines[3]}" stroke-width="3"/>
 <path d="${P}" stroke="${lines[4]}" stroke-width="1.3"/>
 <path d="${Q}" fill="url(#${u}F)" stroke="${lines[5]}" stroke-width="3.4"/>
 <path d="${Q}" fill="url(#${u}H)" stroke="url(#${u}E)" stroke-width="1.5"/>
 </g>
 <path d="${invert?'M50 8Q57 5 66 8M14 56H24M92 56H102':'M13 8H100M46 40L42 47'}" stroke="${lines[6]}" stroke-opacity=".65" stroke-width="1" stroke-linecap="round"/>
 <path d="M17 16H99Q102 16 102 18V25Q102 28 99 28H17Q14 28 14 25V18Q14 16 17 16Z" transform="${flip}" fill="${lines[1]}" stroke="${lines[7]}" stroke-opacity=".46" stroke-width=".6"/>
 <text x="58" y="${invert?'70.5':'25.2'}" fill="${light}" stroke="${lines[8]}" stroke-width=".8" paint-order="stroke" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="850" font-size="${invert?13:11.6}" letter-spacing=".43">${t}</text>
 <g stroke="${led}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${art}</g>
 </svg>`;
};

 function boot(){
  const app=window.app,e=app?.engine,stage=document.getElementById('stageContainer');if(!app||!e||!stage)return;
  if(!e.player||!window.manualControls){if((boot.tries=(boot.tries||0)+1)<150)setTimeout(boot,100);return;}
  if(document.getElementById('fighterPad'))return;
  const body=document.body,hands=createHands(),slips=createSlips(),w=()=>WORDS[app.lang]||WORDS.en;
  let facing=1,shown=false,lang='',chipKey='',frame={k:1,d:0},ownView=false,lastFlash=null;
  const log=[];

  /* DOM: one overlay with a move zone (left) and a punch zone (right); the layout never mirrors. */
  const pad=make('div','fighter-pad');pad.id='fighterPad';pad.dir='ltr';pad.hidden=true;pad.setAttribute('role','group');
  const left=make('div','fp-zone fp-left'),right=make('div','fp-zone fp-right');left.setAttribute('role','group');right.setAttribute('role','group');
  const dpad=make('div','fp-dpad'),face=make('div','fp-face'),hub=make('span','fp-hub'),arrows={};
  for(const dir of ['up','right','left','down']){
   const b=make('button','fp-arrow');b.type='button';b.dataset.dir=dir;b.tabIndex=0;const ink=make('span','fp-ink'),cap=make('span','fp-cap');ink.innerHTML=CHEVRON;cap.dir='auto';ink.append(cap);b.append(ink);face.append(b);arrows[dir]={b,cap};
  }
  dpad.innerHTML=DFRAME;dpad.append(face,hub);left.append(dpad);
  const skills=make('div','fp-skills'),burstSlot=make('div','fp-burst-slot'),burstDeck=make('div','fp-burst-slot fp-burst-between'),chips=make('div','fp-chips');
  // GOTR-0088: the Finisher ("Sunday Punch" — a move name, Latin in every language) above Burst.
  const finisher=make('button','fp-finisher');finisher.type='button';finisher.hidden=true;finisher.dir='ltr';const finName=make('span','fp-finisher-name');finName.textContent='Super Punch';const finKey=make('kbd','fp-key');finKey.textContent='F';finKey.setAttribute('aria-hidden','true');finisher.append(finName,finKey);
  const finArt=make('span','fp-special-art');finArt.setAttribute('aria-hidden','true');finArt.innerHTML=specialArt(false);finisher.append(finArt);
  skills.append(finisher,burstSlot,chips);let finReadyAt=null;
  const arc=make('div','fp-arc'), strikeFace=make('div','fp-strike-face'), buttons={};
  arc.append(strikeFace);
  const individualPunches=new Set(['jab','cross','hook','uppercut']);
  for(const id of ['uppercut','jab','cross','hook','straight','guard']){
   const b=make('button','fp-btn');b.type='button';b.dataset.pad=id;const label=make('span','fp-label');label.dir='auto';
   const surface=make('span','fp-strike-ink');
   if(id==='guard'){const icon=make('span','fp-icon');icon.innerHTML=SHIELD;surface.append(icon,label);}
   else{if(individualPunches.has(id))surface.innerHTML=punchGlyph(id);const handsRow=make('span','fp-hands');handsRow.setAttribute('aria-hidden','true');for(const h of ['lead','rear']){const dot=make('i');dot.dataset.hand=h;handsRow.append(dot);}surface.append(label,handsRow);}
   const key=make('kbd','fp-key');key.textContent=KEYS[id];key.setAttribute('aria-hidden','true');surface.append(key);b.append(surface);
   (individualPunches.has(id)?strikeFace:arc).append(b);buttons[id]={b,label};
  }
  right.append(skills,arc);pad.append(left,right,burstDeck);stage.append(pad);

  /* Orders */
  const player=()=>e.player, fight=()=>e.targetMode==='fight'?e.arena?.fightView:null;
  const drillMove=()=>{const v=window.AdventureOldTown?.run?.caller?.view?.();return v?.seq?.[v.at];};
  const upSlips=()=>!!fight()&&!!window.AdventureOldTown?.run?.slipUp; // King Hyena is beaten with Slip: there the up arrow is Slip, not High guard
  // The button the coach asks for now (not in the laugh drill: there the player has to read the laugh first).
  const calledControl=()=>{const v=window.AdventureOldTown?.run?.caller?.view?.();if(!v||v.tell!=null||v.waiting)return null;const m=v.seq?.[v.at];return m==='slip'||m==='high_guard'?'up':m==='duck'||m==='body_guard'?'down':m||null;};
  const upGuard=()=>!!fight()&&!upSlips()||e.targetMode==='rabbit'||drillMove()==='high_guard',lowGuard=()=>!!fight()||drillMove()==='body_guard';
  function busy(){
   const m=e.arena?.fightView?.match,p=player();
   if(m){const f=m.fighters?.[p.actor()],a=f?.action;return {left:a?Math.max(0,a.start+a.duration-m.time):0,queued:(m.playerQueue?.length||0)+(m.pendingPlayerCombo?1:0),attack:!!a?.attack,input:a?.input||a?.move};}
   const c=p.current;return {left:c?Math.max(0,c.start+c.duration-p.now()):0,queued:p.queue?.length||0,attack:!!c?.attack,input:c?.input||c?.move};
  }
  function resolve(control,now){
   const speed=e.targetMode==='speed';
   if(control==='jab'||control==='cross')return {id:control,hand:control==='jab'?'lead':'rear'};
   if(control==='guard')return {id:'guard'};
   if(control==='up'&&upGuard())return {id:'high_guard'};
   if(control==='down'&&lowGuard())return {id:'body_guard'};
   if(PUNCHES[control]){const n=hands.next(control,now,speed);return n&&{id:n.id,hand:n.hand};}
   if(control==='up')return {id:slips.next(now),slip:true};
   return {id:direction(control,facing)};
  }
  function act(control,source='pad'){
   const p=player();if(!p?.enabled||!shown)return false;
   const now=performance.now(),view=fight();
   if(view&&isSide(control)){
    const ok=!!(p.resumeFight()||p.canAct()&&view.setScreenWalk(control==='left'?-1:1,source!=='pad'&&source!=='key-hold'));
    log.push({control,id:'walk_'+control,ok,source,t:Math.round(now)});if(log.length>200)log.shift();return ok;
   }
   if(view&&p.resumeFight()){paint(true);return true;}
   const order=resolve(control,now);if(!order?.id)return false;
   const ok=!!p.press(order.id);
   if(ok){if(order.hand)hands.commit(order.hand,now);if(order.slip)slips.commit(order.id,now);app.updatePlayBtnText?.();window.clubInterface?.paint?.();}
   log.push({control,id:order.id,ok,source,t:Math.round(now)});if(log.length>200)log.shift();
   lastFlash={control,ok,until:now+180};paint(true);return ok;
  }
  function chip(id){if(!shown)return;hands.reset();window.manualControls?.press?.(id);paint(true);}

  // GOTR-0088: one press orders the Finisher (it spends the whole Burst).
  function finisherMatch(){return e.targetMode==='fight'&&e.arena?.mode==='fight'?e.arena.fightView?.match:null;}
  function pressFinisher(source='pad'){const m=finisherMatch(),p=player();if(!m||!p?.enabled||!shown)return false;if(p.resumeFight?.())return true;if(!e.isPlaying)return false;const ok=!!m.requestFinisher?.(p.actor());log.push({control:'finisher',id:'finisher',ok,source,t:Math.round(performance.now())});if(ok){e.lastRenderStamp=null;e.onInputState?.();}paint(true);return ok;}
  // Pointer-down already issues the order. A touch can also generate a
  // detail=0 click (e.g. after pointer capture). Keep Enter/Space activation
  // but never send a second punch or step from that pointer's follow-up.
  const keyActivation=ev=>ev.detail===0&&!ev.pointerType&&!ev.sourceCapabilities?.firesTouchEvents;
  finisher.addEventListener('pointerdown',ev=>{if(ev.button>0)return;ev.preventDefault();ev.stopPropagation();pressFinisher();});
  finisher.addEventListener('click',ev=>{if(keyActivation(ev))pressFinisher('key');});
  /* Pointer input: every control tracks its own pointer, so moving and punching work together. */
  const held=new Map();let holdTimer=null;
  function setPressed(node,on){node.dataset.pressed=String(!!on);}
  function hold(control,node,pointerId){held.set(control,{node,pointerId,at:performance.now()});if(!holdTimer)holdTimer=setInterval(repeat,50);}
  function release(control,allowFallback=true){
   const h=held.get(control);if(!h)return;held.delete(control);
   const view=isSide(control)?fight():null;
   if(view){
    // Releasing either direction must not cancel the other. The most
    // recently pressed direction wins until it is released; then the
    // opposite key or touch may continue without a second press.
    const other=control==='left'?'right':'left';
    const sign=allowFallback&&held.has(other)&&shown&&e.isPlaying&&player()?.canAct()?(other==='left'?-1:1):0;
    if(view.screenWalk!==sign)view.setScreenWalk(sign);
   }
   setPressed(h.node,false);if(!held.size&&holdTimer){clearInterval(holdTimer);holdTimer=null;}
  }
  function releasePausedInputs(){
   if(e.isPlaying&&!document.querySelector('dialog[open]'))return false;
   if(held.size||dpadPointer!==null||fight()?.screenWalk||fight()?.screenStep)letGo();
   return true;
  }
  function repeat(){
   if(releasePausedInputs())return;
   if(!shown){for(const c of [...held.keys()])release(c);return;}
   const b=busy(),now=performance.now();
   for(const [control,h] of held){
    // Steps and Guard repeat while held; slips and ducks are one per press.
    if(isSide(control)&&fight())continue;
    if(!['left','right','guard'].includes(control)&&!(control==='up'&&upGuard())&&!(control==='down'&&lowGuard()))continue;
    if(repeatDue({left:b.left,queued:b.queued,sinceMs:now-h.at})){h.at=now;act(control,'hold');}
   }
  }
  const stop=ev=>{ev.stopPropagation();};
  for(const [id,{b}] of Object.entries(buttons)){
   b.addEventListener('pointerdown',ev=>{if(ev.button>0)return;ev.preventDefault();stop(ev);try{b.setPointerCapture(ev.pointerId);}catch{/* capture is optional */}setPressed(b,true);act(id);if(id==='guard')hold(id,b,ev.pointerId);else held.set('btn:'+id,{node:b,pointerId:ev.pointerId,at:0});});
   const up=ev=>{for(const [c,h] of held)if(h.node===b&&h.pointerId===ev.pointerId)release(c);setPressed(b,false);};
   for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,up);
   b.addEventListener('click',ev=>{if(keyActivation(ev))act(id,'key');});// keyboard activation of a focused button
   b.addEventListener('contextmenu',ev=>ev.preventDefault());
  }
  let dpadPointer=null,dpadDir=null;
  function dpadAt(ev){const r=dpad.getBoundingClientRect();return sector(ev.clientX-(r.left+r.width/2),ev.clientY-(r.top+r.height/2),r.width/2);}
  function dpadSet(dir){
   if(dir===dpadDir)return;if(dpadDir){release(dpadDir);setPressed(arrows[dpadDir].b,false);}
   dpadDir=dir;dpad.dataset.dir=dir||'';
   if(dir){setPressed(arrows[dir].b,true);act(dir);held.set(dir,{node:arrows[dir].b,pointerId:dpadPointer,at:performance.now()});if(!holdTimer)holdTimer=setInterval(repeat,50);}
  }
  dpad.addEventListener('pointerdown',ev=>{if(ev.button>0)return;ev.preventDefault();stop(ev);if(dpadPointer!==null&&dpadPointer!==ev.pointerId)dpadSet(null);/* GOTR-0053: a lost pointerup (iOS) must never lock the pad: a new touch always takes over */dpadPointer=ev.pointerId;try{dpad.setPointerCapture(ev.pointerId);}catch{/* optional */}dpadSet(dpadAt(ev));});
  dpad.addEventListener('pointermove',ev=>{if(releasePausedInputs()||ev.pointerId!==dpadPointer)return;ev.preventDefault();dpadSet(dpadAt(ev));});
  const dpadUp=ev=>{if(ev.pointerId!==dpadPointer)return;dpadSet(null);dpadPointer=null;};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])dpad.addEventListener(type,dpadUp);for(const type of ['pointerup','pointercancel'])document.addEventListener(type,dpadUp,true);
  dpad.addEventListener('contextmenu',ev=>ev.preventDefault());
  for(const [dir,{b}] of Object.entries(arrows))b.addEventListener('click',ev=>{if(keyActivation(ev))act(dir,'key');});
  chips.addEventListener('pointerdown',stop);skills.addEventListener('pointerdown',stop);
  // Keyboard: J / K / L throw Straight / Hook / Uppercut with automatic hands. Digits, arrows, WASD and B keep their old meaning.
  document.addEventListener('keydown',ev=>{
   if(!shown||ev.altKey||ev.ctrlKey||ev.metaKey||ev.repeat||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT|BUTTON/.test(ev.target?.tagName)||ev.target?.isContentEditable)return;
   if(ev.code==='KeyF'&&!finisher.hidden){ev.preventDefault();pressFinisher('keyboard');return;}
   const arrowsKey={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
   if(fight()&&arrowsKey[ev.key]){
    const c=arrowsKey[ev.key],node=arrows[c].b;
    ev.preventDefault();if(!held.has(c)){setPressed(node,true);hold(c,node,'keyboard');act(c,'key-hold');}return;
   }
   const control={KeyJ:splitPunches(e.targetMode)?'jab':'straight',KeyH:splitPunches(e.targetMode)?'cross':null,KeyK:'hook',KeyL:'uppercut'}[ev.code];if(!control)return;ev.preventDefault();act(control,'keyboard');
  },true);
  document.addEventListener('keyup',ev=>{const c={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}[ev.key];if(c&&held.get(c)?.pointerId==='keyboard')release(c);});

  /* Facing on screen: project the fighter and what it faces (opponent, partner, bag) with the live camera. */
  const V=()=>new THREE.Vector3(),va=V(),vb=V();
  function screenFacing(){
   const c=e.camera,a=e.arena,p=player();if(!c||!e.coach?.root||typeof THREE==='undefined')return facing;
   const fv=a?.mode==='fight'?a.fightView:null;let self=e.coach.root,target=null;
   if(fv?.coaches){const me=p.actor(),other=me==='lion'?'rabbit':'lion';self=fv.coaches[me]?.root||self;target=fv.coaches[other]?.root||null;}
   else if(a)target=a.careerDrill?.trainer?.root||a.models?.[a.mode]||null;
   self.getWorldPosition(va);
   if(target&&target!==self&&target.parent){target.getWorldPosition(vb);}else vb.copy(self.localToWorld(V().set(0,0,1)));
   va.project(c);vb.project(c);return facingFrom(va.x,vb.x,facing);
  }

  /* Combo chips mirror the hidden Combos page (same list, same lock/active states, same digit keys). */
  // With combos equipped the pad keeps to the combos (and More); the loadout button is the call to action only when none are equipped.
  function railMoves(){const mc=document.getElementById('manualControls'),all=mc?.dataset.page==='combos'?[...mc.querySelectorAll('.manual-rail .manual-move')]:[];return all.some(b=>!b.dataset.meta)?all.filter(b=>b.dataset.inputMove!=='ui_combo_loadout'):[];} // no combos owned or chosen: no placeholder chip (owner 2026-11-13)
  function paintChips(){
   const rail=railMoves(),key=rail.map(b=>b.dataset.inputMove+'='+b.textContent).join('|');
   if(key!==chipKey){chipKey=key;chips.replaceChildren();let digit=0;
    for(const src of rail){const id=src.dataset.inputMove,meta=!!src.dataset.meta,b=make('button',id==='ui_combo_more'?'fp-chip fp-chip-more':'fp-chip'),faceNode=make('span','fp-chip-face'),name=make('span','fp-chip-text');b.type='button';b.dataset.inputMove=id;if(meta)b.dataset.meta='true';name.dir='auto';
     name.textContent=src.textContent.replace(/\s*·\s*🔒\s*$/,'');faceNode.append(name);
     if(!meta&&++digit<=3){const k=make('kbd','fp-key');k.textContent=String(digit);k.setAttribute('aria-hidden','true');faceNode.append(k);}
     b.append(faceNode);b.addEventListener('click',()=>chip(id));chips.append(b);}
   }
   const byId=new Map(rail.map(b=>[b.dataset.inputMove,b]));
   for(const b of chips.children){const src=byId.get(b.dataset.inputMove);if(!src)continue;off(b,src.disabled);put(b,'data-locked',src.dataset.locked||'false');put(b,'data-active',src.dataset.active||'false');if(b.classList.contains('academy-next')!==src.classList.contains('academy-next'))b.classList.toggle('academy-next');put(b,'aria-label',src.getAttribute('aria-label')||src.textContent);put(b,'title',src.title||'');}
   if(chips.hidden!==!rail.length)chips.hidden=!rail.length;
  }

  /* Visibility, placement and the portrait safe frame */
  const academy=()=>body.classList.contains('academy-lesson');
  function visible(){const p=player(),mc=document.getElementById('manualControls');return !!(p?.enabled&&e.coach&&e.targetMode!=='rope'&&!window.sundayPunchUI?.active&&!(e.targetMode==='fight'&&(e.arena?.fightView?.match?.result||e.arena?.fightView?.match?.phase==='story-finale'))&&!academy()&&!e.fightIQDemo&&!stage.classList.contains('game-preview-live')&&mc&&!mc.hidden);}
  function burstHome(on,tactile=false){
   const b=document.getElementById('burstControl');if(!b)return;
   const dest=on?(tactile?burstDeck:burstSlot):stage;
   if(b.parentNode!==dest)dest.append(b);
  }
  function placeTactileBurst(box){
   if(burstDeck.getAttribute('data-placement')!=='between')return;
   const diameter=burstDeck.getBoundingClientRect().width;
   if(!diameter)return;
   const lo=arrows.down.b.getBoundingClientRect(),hi=buttons.uppercut.b.getBoundingClientRect();
   const center=(r,k)=>k==='x'?r.left+r.width*.5:r.top+r.height*.5;
   const x0=center(lo,'x'),x1=center(hi,'x'),mid=(x0+x1)*.5,r=diameter*.5;
   if(x1<=x0)return;
   const signature=[diameter,box.left,box.bottom,lo.top,hi.top,x0,x1].map(n=>n.toFixed(2)).join('|');
   if(placeTactileBurst.last===signature)return;placeTactileBurst.last=signature;
   const punches=['jab','hook','cross','uppercut'].map(k=>buttons[k].b.getBoundingClientRect());
   const dir=Object.values(arrows).map(a=>a.b.getBoundingClientRect());
   const clear=(x,y)=>Math.min(...punches.map(b=>Math.hypot(x-center(b,'x'),y-center(b,'y'))-b.width*.5-r),
     ...dir.map(b=>Math.hypot(Math.max(b.left-x,0,x-b.right),Math.max(b.top-y,0,y-b.bottom))-r));
   const y0=(center(lo,'y')+center(hi,'y'))*.5;const bottom=box.bottom-r-3;
   // At the narrowest size the nearby lower corners are diagonal. Prefer
   // the true midpoint of the two lower keys, with a small safe nudge.
   let best=null;
   for(let j=0;j<=8;j+=2){
    const y=Math.min(y0+j,bottom);
    for(let i=-22;i<=22;i+=2){
     const x=mid+i;
     if(x<=x0||x>=x1)continue;
     const c=clear(x,y), penalty=i*i+1.6*j*j+12*Math.max(0,7-c)**2;
     if(!best||penalty<best.penalty)best={x,y,penalty};
    }
   }
   if(!best)return;
   const set=(name,value)=>{const txt=value.toFixed(2)+'px';if(burstDeck.style.getPropertyValue(name)!==txt)burstDeck.style.setProperty(name,txt);};
   set('--burst-x',best.x-box.left);set('--burst-from-bottom',box.bottom-best.y);
  }
  // The circle anchor stays stable across charging, hidden and ready states.
  // Mount the physical button skins only when the entire pair can fit.
  function placeSpecialPair(box){
   const deck=burstDeck.getBoundingClientRect(),jab=buttons.jab.b.getBoundingClientRect(),
    hook=buttons.hook.b.getBoundingClientRect(),upper=buttons.uppercut.b.getBoundingClientRect(),
    low=arrows.down.b.getBoundingClientRect(),mid=(deck.left+deck.right)/2;
   let width=Math.min(109,(upper.left-mid-7)*2,(mid-low.right-7)*2,(hook.left-mid-5)*116/25);
   if(box.width/box.height>=.95)width=Math.min(width,100);
   const h=width*84/116,bottom=Math.min(box.bottom-7,deck.bottom+9),y2=bottom-h,y1=Math.min(jab.top-8,y2-h-9);
   const on=!!(deck.width&&width>=72&&y1>=box.top+8);
   put(pad,'data-special',on?'stack':'standard');
   body.classList.toggle('fp-special-stack',on);
   if(!on){if(finisher.parentNode!==skills)skills.prepend(finisher);return false;}
   if(finisher.parentNode!==pad)pad.insertBefore(finisher,burstDeck);
   const b=document.getElementById('burstControl');
   if(b){
    let face=b.querySelector('.fp-special-art');
    if(!face){face=make('span','fp-special-art');face.setAttribute('aria-hidden','true');const charge=make('span','fp-special-charge');charge.setAttribute('aria-hidden','true');b.append(face,charge);}
    const lit=['ready','queued','ordered','active'].includes(b.dataset.state);
    if(face.dataset.lit!==String(lit)){face.dataset.lit=String(lit);face.innerHTML=specialArt(true,lit);}
   }
   for(const [key,value] of Object.entries({'--fp-special-w':width,'--fp-special-h':h,'--fp-special-x':mid-box.left,'--fp-fin-bottom':box.bottom-y1-h,'--fp-burst-offset':deck.bottom-bottom})){
    const px=value.toFixed(2)+'px';if(pad.style.getPropertyValue(key)!==px)pad.style.setProperty(key,px);
   }
   return true;
  }
  function fitEngravedLabels(){
   const fit=(button,label,punch)=>{
    label.style.removeProperty('--fp-fit-label');
    if(button.hidden||!label.getClientRects().length)return;
    const r=button.getBoundingClientRect(),l=label.getBoundingClientRect(),rad=r.width/2-(punch?3:0);
    const dy=l.top+l.height/2-r.top-r.height/2;
    const room=punch?2*Math.sqrt(Math.max(0,rad*rad-dy*dy))-1:Math.max(1,r.width-9);
    if(l.width>room&&room>0){const size=parseFloat(getComputedStyle(label).fontSize);label.style.setProperty('--fp-fit-label',Math.max(6,size*(room-1)/l.width).toFixed(2)+'px');}
   };
   for(const {b,label} of Object.values(buttons))fit(b,label,true);
   for(const {b,cap} of Object.values(arrows))fit(b,cap,false);
  }
  // Lens: k >= 1 widens the view around its centre, d moves the picture up by d pixels (no camera move).
  function setFrame(next,H){
   const c=e.camera;if(!c?.setViewOffset)return;
   if(c.view?.enabled&&!ownView)return;// someone else frames the camera: leave it alone
   const none=next.k<=1.0005&&next.d<.5;if(none&&!ownView){frame={k:1,d:0};return;}
   // three.js sets camera.aspect = fullWidth/fullHeight in setViewOffset, so the full size must carry the real picture shape.
   const cv=e.renderer?.domElement,A=cv&&cv.clientHeight?cv.clientWidth/cv.clientHeight:c.aspect;
   if(!none&&ownView&&Math.abs(next.k-frame.k)<.0015&&Math.abs(next.d-frame.d)<.4&&Math.abs(A-frame.a)<.001)return;
   frame=none?{k:1,d:0}:{k:next.k,d:next.d,a:A};
   if(none){c.clearViewOffset();if(Math.abs(c.aspect-A)>.001){c.aspect=A;c.updateProjectionMatrix();}ownView=false;}
   else{c.setViewOffset(A,1,(1-frame.k)/2*A,(1-frame.k)/2+frame.d*frame.k/(H||1),frame.k*A,frame.k);ownView=true;}
   e.lastRenderStamp=null;
  }
  // Natural (lens-free) screen extent of the boxers: top of the heads and the lowest foot, in stage pixels.
  const vp=V();
  function bodies(box){
   const a=e.arena,fv=a?.mode==='fight'?a.fightView:null,c=e.camera,list=[];
   if(fv?.coaches)list.push(fv.coaches.lion,fv.coaches.rabbit);else{list.push(e.coach);const partner=a?.careerDrill?.trainer||(a?.mode==='rabbit'?a.rabbit:null);if(partner)list.push(partner);}
   const cv=e.canvas?.getBoundingClientRect?.()||box,H=box.height,mid=H/2;let top=Infinity,bottom=-Infinity;
   const natural=y=>mid+(y+frame.d-mid)*frame.k;
   const screenY=v=>{v.project(c);return cv.top+(1-v.y)/2*cv.height-box.top;};
   for(const coach of list){const j=coach?.joints;if(!j?.head||coach.root?.visible===false)continue;
    j.head.getWorldPosition(vp);vp.y+=.24;top=Math.min(top,natural(screenY(vp)));
    for(const f of [j.footL,j.footR])if(f){f.getWorldPosition(vp);vp.y-=.07;bottom=Math.max(bottom,natural(screenY(vp)));}}
   return Number.isFinite(top)&&Number.isFinite(bottom)&&bottom>top?{top,bottom,H}:null;
  }
  function layout(){
   const box=stage.getBoundingClientRect();if(!box.width||!box.height)return;
   const portrait=box.width/box.height<.95,shortLand=!portrait&&box.height<340;
   const u=portrait?Math.max(.82,Math.min(1,box.width/390)):shortLand?Math.max(.78,Math.min(.92,box.height/310)):Math.max(1,Math.min(1.35,Math.min(box.width/1000,box.height/465)));
   const kind=portrait?'portrait':shortLand?'short':'wide';put(pad,'data-layout',kind);put(body,'data-fighter-pad',kind);
   const fitKey=u.toFixed(3)+'|'+lang;
   if(pad.style.getPropertyValue('--u')!==u.toFixed(3))pad.style.setProperty('--u',u.toFixed(3));
   // Long words (Апперкот) shrink to fit their round button instead of being clipped.
   if(fitKey!==layout.key){layout.key=fitKey;if(pad.dataset.split==='true')fitEngravedLabels();}
   // Pause and Side lock stand above the punch arc on the right edge.
   const a=arc.getBoundingClientRect(),sys=Math.round(box.bottom-a.top+8)+'px';if(a.height&&stage.style.getPropertyValue('--fp-sys-bottom')!==sys)stage.style.setProperty('--fp-sys-bottom',sys);
   placeTactileBurst(box);
   if(burstDeck.dataset.placement==='between')placeSpecialPair(box);
   else{put(pad,'data-special','standard');body.classList.remove('fp-special-stack');if(finisher.parentNode!==skills)skills.prepend(finisher);}
   if(!portrait||!e.camera||typeof THREE==='undefined'){setFrame({k:1,d:0});return;}
   const tops=[dpad,arc,skills,...(finisher.hidden?[]:[finisher])].map(n=>n.getBoundingClientRect()).filter(r=>r.height).map(r=>r.top);
   const reserve=['#fightHealth','#fightHud','.career-drill-cue'].map(s=>document.querySelector(s)).filter(n=>n&&n.offsetParent&&!n.hidden).map(n=>n.getBoundingClientRect()).filter(r=>r.height&&r.top<box.top+box.height/2).map(r=>r.bottom-box.top);
   const ext=bodies(box);if(!ext)return;
   const goal=safeFrame({height:box.height,bandTop:Math.min(...tops)-box.top,topReserve:Math.max(0,...reserve),head:ext.top/ext.H,feet:ext.bottom/ext.H});
   // Ease toward the goal (the director already damps the camera); make room quickly, give it back slowly.
   const rate=goal.k>frame.k||goal.d>frame.d?.45:.12;
   setFrame({k:frame.k+(goal.k-frame.k)*rate,d:frame.d+(goal.d-frame.d)*rate},box.height);
  }
  function show(on){
   shown=on;pad.hidden=!on;body.classList.toggle('fighter-pad-on',on);if(!on){body.classList.remove('fp-burst-middle','fp-special-stack');burstHome(false);}
   if(!on){for(const c of [...held.keys()])release(c);dpadSet(null);dpadPointer=null;setFrame({k:1,d:0});delete body.dataset.fighterPad;hands.reset();slips.reset();}
  }
  function paint(force=false){
   const on=visible();if(on!==shown)show(on);if(!on)return;
   releasePausedInputs();
   const p=player(),t=w(),now=performance.now(),speed=e.targetMode==='speed',split=splitPunches(e.targetMode),bout=!!fight();
   put(pad,'data-split',String(split));
   const tactileBurst=split&&bout;put(burstDeck,'data-placement',tactileBurst?'between':'away');
   body.classList.toggle('fp-burst-middle',tactileBurst);burstHome(true,tactileBurst);
   for(const id of ['jab','cross','straight','guard'])buttons[id].b.hidden=split?(id==='straight'||id==='guard'):(id==='jab'||id==='cross');
   const mc=document.getElementById('manualControls');if(mc&&mc.dataset.page!=='combos')window.manualControls?.setPage?.('combos');
   facing=screenFacing();const b=busy();if(b.attack)hands.hold(now);
   const can=!!p.canAct?.();if(!can&&bout)fight()?.cancelScreenWalk();
   if(lang!==app.lang+'|'+e.targetMode||force){lang=app.lang+'|'+e.targetMode;
    pad.setAttribute('aria-label',t.pad);left.setAttribute('aria-label',t.move);right.setAttribute('aria-label',t.punch);skills.setAttribute('aria-label',t.combos);
    buttons.straight.label.textContent=speed?t.tap:t.straight;buttons.hook.label.textContent=speed?t.double:t.hook;buttons.uppercut.label.textContent=speed?t.triple:t.uppercut;buttons.guard.label.textContent=t.guard;buttons.jab.label.textContent=t.jab;buttons.cross.label.textContent=t.cross;

    buttons.guard.b.setAttribute('aria-label',t.guard+' — '+t.hold);buttons.guard.b.title=t.guard+' — '+t.hold;
   }
   text(arrows.up.cap,upGuard()?t.high:t.slip);text(arrows.down.cap,lowGuard()?t.low:t.roll);put(arrows.up.b,'aria-label',upGuard()?t.highFull:t.slipFull);put(arrows.down.b,'aria-label',lowGuard()?t.lowFull:t.rollFull);
   for(const dir of ['left','right']){const forward=stepFor(dir,facing)==='step_forward',a=arrows[dir];text(a.cap,bout?t[dir]:forward?t.forward:t.back);put(a.b,'aria-label',bout?t[dir]:forward?t.stepIn:t.stepOut);put(a.b,'data-step',bout?dir:forward?'in':'out');}
   const called=calledControl(),nextHand=hands.hand(now),active=split&&['jab','cross'].includes(b.input)?b.input:familyOf(b.input),flash=lastFlash&&now<lastFlash.until?lastFlash:null;
   for(const [id,{b:btn,label}] of Object.entries(buttons)){
    off(btn,!can);put(btn,'data-active',String(active===id));put(btn,'data-called',String(called===id));if(id!=='guard'){const hand=id==='jab'?'lead':id==='cross'?'rear':nextHand;put(btn,'data-next',hand);put(btn,'aria-label',label.textContent+' — '+(hand==='lead'?t.lead:t.rear));put(btn,'title',id==='jab'||id==='cross'?label.textContent:t.hands);}
    put(btn,'data-flash',flash&&flash.control===id?(flash.ok?'ok':'no'):'');
   }
   for(const [dir,{b:btn}] of Object.entries(arrows)){const fam=dir==='up'||dir==='down'?dir:btn.dataset.step==='in'?'forward':'back';off(btn,!can);put(btn,'data-called',String(called===dir));put(btn,'data-active',String(b.input==='high_guard'&&dir==='up'||b.input==='body_guard'&&dir==='down'||active===fam));}
   put(dpad,'data-disabled',String(!can));
   {const m=finisherMatch(),st=m?.finisherState?.(p.actor()),readyNow=st?.status==='ready';if(readyNow&&finReadyAt==null)finReadyAt=now;if(!readyNow)finReadyAt=null;
    const fv=finisherView(st,{mode:e.targetMode,readyAt:finReadyAt,now,exclusive:m?.finisherLab===true});if(finisher.hidden===fv.show)finisher.hidden=!fv.show;
    if(fv.show){off(finisher,!fv.enabled||!can&&!readyNow);put(finisher,'data-state',fv.reason);put(finisher,'data-lit',String(fv.lit));put(finisher,'data-pulse',String(fv.pulse));const help=(m?.finisherLab===true||m?.standaloneFinishers===true)&&window.SuperPunchChallengeUI?window.SuperPunchChallengeUI.help(app.lang):(t.finisherHelp||WORDS.en.finisherHelp);put(finisher,'aria-label','Super Punch — '+help);put(finisher,'title',help);}}
   paintChips();layout();
  }
  // The camera director keeps placing the camera; in portrait the pad only shifts and widens the lens (setFrame).
  const setLanguage=app.setLanguage.bind(app);app.setLanguage=next=>{setLanguage(next);paint(true);};
  window.addEventListener('resize',()=>paint(true));
  // A thumb that leaves with the app (switching apps, a system dialog) never leaves a step or Guard held down.
  const letGo=()=>{fight()?.cancelScreenWalk();for(const c of [...held.keys()])release(c,false);dpadSet(null);dpadPointer=null;for(const {b} of Object.values(buttons))setPressed(b,false);};
  window.addEventListener('blur',letGo);document.addEventListener('visibilitychange',()=>{if(document.hidden)letGo();});
  /* GOTR-0075: the Guard hint (first presses per place, and the first fights) and the "Blocked" feedback, plain text in the top
     band of the stage under the round bar / training cue, never over the fighters. */
  const tip=make('p','fp-guard-tip');tip.hidden=true;tip.setAttribute('role','status');tip.setAttribute('aria-live','polite');stage.append(tip);
  let tipUntil=0;const LS='gotr.guardTip.',seen=k=>{try{return +(localStorage.getItem(LS+k)||0);}catch{return 9;}},count=k=>{try{localStorage.setItem(LS+k,String(seen(k)+1));}catch{/* optional */}};
  function placeGuardTip(){
   const host=e.targetMode==='fight'&&stage.querySelector('#storyFightHud .story-fight-guide')||stage;
   if(tip.parentElement===host)return;
   if(host===stage)tip.hidden=true;
   host.append(tip);
  }
  function say(textValue,kind,ms){if(document.querySelector('.gm-round:not([hidden])')&&kind==='tip')return false;placeGuardTip();text(tip,textValue);tip.dataset.kind=kind;tip.dir='auto';tip.hidden=false;tipUntil=performance.now()+ms;return true;}
  function guardTip(force){if(upSlips())return;const ctx=guardContext(e.targetMode),t=w(),words=GUARD_TIPS[app.lang]||GUARD_TIPS.en;if(!force&&seen(ctx)>=3)return;if(say(words[ctx].replace('{g}',upGuard()?'↑':t.guard).replace('{r}',t.roll),'tip',ctx==='fight'?5200:4800))count(ctx);}
  const pressGuard=act;act=(control,source)=>{const ok=pressGuard(control,source);if((control==='guard'||control==='up'&&upGuard())&&source!=='hold')guardTip(false);return ok;};
  const previousImpact=e.onImpact;e.onImpact=hit=>{previousImpact?.(hit);try{
   const view=e.targetMode==='fight'?e.arena?.fightView:null,mine=view?.match?hit.receiver===view.match.playerActor&&hit.blocked:e.targetMode==='rabbit'&&hit.actor==='rabbit'&&['glove','arm'].includes(hit.kind);
   if(!mine||!shown)return;const words=GUARD_TIPS[app.lang]||GUARD_TIPS.en;if(tip.dataset.kind!=='tip'||performance.now()>tipUntil)say(view?words.blocked:words.blockedSpar,'blocked',900);
   const g=splitPunches(e.targetMode)?arrows[busy().input==='body_guard'?'down':'up'].b:buttons.guard.b;g.dataset.blocked='true';clearTimeout(g._blockedTimer);g._blockedTimer=setTimeout(()=>{g.dataset.blocked='';},380);
  }catch{/* feedback only */}};
  const fightTips=new WeakSet(); // matches greeted already (never what keeps a finished one in memory)
  setInterval(()=>{if(!tip.hidden&&(performance.now()>tipUntil||!shown))tip.hidden=true;
   const m=e.targetMode==='fight'&&shown?e.arena?.fightView?.match:null;if(m&&m.phase==='round'&&!fightTips.has(m)){fightTips.add(m);if(seen('fightIntro')<2){count('fightIntro');guardTip(true);}}},150);
  setInterval(()=>paint(),100);paint(true);
  // The same pad for a game that has no bout behind it (the last round against King Hyena, adventure/minigames/host.js): same buttons, same
  // places, same words, no engine. press(control) = left | right | up | down | jab | cross | hook | uppercut; lit(...controls) lights the ones to use now.
  function copy(press){
   const n=make('div','fighter-pad'),t=w(),fresh=node=>{const h=make('div','');h.innerHTML=node.outerHTML.replace(/\bid="(\w+)"/g,'id="$1Copy"').replace(/url\(#(\w+)\)/g,'url(#$1Copy)');return h.firstElementChild;};
   n.dir='ltr';n.dataset.split='true';n.setAttribute('role','group');n.setAttribute('aria-label',t.pad);
   const l=fresh(left),r=fresh(right);r.querySelector('.fp-skills')?.remove();for(const x of r.querySelectorAll('[data-pad=straight],[data-pad=guard]'))x.remove();n.append(l,r);
   const keys={},caps={up:t.slip,down:t.low,left:t.left,right:t.right,jab:t.jab,cross:t.cross,hook:t.hook,uppercut:t.uppercut};
   for(const b of n.querySelectorAll('button')){
    const c=b.dataset.dir||b.dataset.pad;keys[c]=b;b.hidden=false;b.disabled=false;b.title='';for(const a of ['data-active','data-pressed','data-flash','data-blocked','data-next','data-sp-cue'])b.removeAttribute(a);b.dataset.called='false';
    b.querySelector('.fp-cap,.fp-label').textContent=caps[c];b.setAttribute('aria-label',caps[c]);let by=null;
    b.addEventListener('pointerdown',ev=>{if(ev.button>0)return;ev.preventDefault();ev.stopPropagation();by=ev.pointerId;b.dataset.pressed='true';press(c);});
    for(const type of ['pointerup','pointercancel','pointerleave'])b.addEventListener(type,ev=>{if(by!==null&&ev.pointerId!==by)return;by=null;b.dataset.pressed='false';});
    b.addEventListener('click',ev=>{ev.stopPropagation();if(keyActivation(ev))press(c);});b.addEventListener('contextmenu',ev=>ev.preventDefault());
   }
   const fit=(W,H)=>{if(!W||!H)return;const portrait=W/H<.95,short=!portrait&&H<340,u=portrait?Math.max(.82,Math.min(1,W/390)):short?Math.max(.78,Math.min(.92,H/310)):Math.max(1,Math.min(1.35,Math.min(W/1000,H/465)));n.dataset.layout=portrait?'portrait':short?'short':'wide';n.style.setProperty('--u',u.toFixed(3));for(const b of Object.values(keys)){const x=b.querySelector('.fp-label');if(!x)continue;x.style.removeProperty('--fp-fit-label');const bw=b.getBoundingClientRect().width-8,lw=x.getBoundingClientRect().width;if(bw>0&&lw>bw)x.style.setProperty('--fp-fit-label',Math.max(6,parseFloat(getComputedStyle(x).fontSize)*bw/lw).toFixed(2)+'px');}};
   return {el:n,keys,caps,fit,lit(...on){for(const [c,b] of Object.entries(keys))put(b,'data-called',String(on.includes(c)));}};
  }
  window.fighterPad={copy,paint,press:(c,s)=>act(c,s),pressFinisher:s=>pressFinisher(s),finisherButton:finisher,guardTip,placeGuardTip,chip,log,hands,slips,get facing(){return facing;},get shown(){return shown;},get frame(){return {...frame};},rules:api};
 }
 if(document.readyState==='loading'||!window.app)document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
