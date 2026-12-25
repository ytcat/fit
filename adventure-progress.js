/* Gloryland adventure progression core (GOTR-0008 slice B): chapters, missions, stars, stats, Fighter Level, boss gate.
   Integrity style matches game-domain.js: only verifiable facts are stored (best measured value per mission, boss results);
   stars, stats and level are always derived and re-checked on load, so forged derived values are rejected.
   Works in node and the browser. Schema validation, not server verification. */
(() => {
 const L=(en,he,ru)=>({en,he,ru}),fail=message=>{throw Error(message);};
 const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
 const freeMode=()=>globalThis.APP_VERSION?.channel==='dev';
 const rules=Object.freeze({version:1,maxStat:10,startStat:1,starsPerLevel:3,bigGapLevels:5,maxEdgeLevels:5,impactPerPower:.02,speedPerSpeed:.015,staminaPerStamina:.03,trainingStatPoints:'+1 on the stat of each training mission that has 3 stars'});
 const stats=['power','speed','stamina'];
 // Measurable values the game already produces. lower=true means fewer/shorter is better.
 const metrics=freeze({cleanHits:{lower:false},landed:{lower:false},dodges:{lower:false},seconds:{lower:false},secondsToFinish:{lower:true},combos:{lower:false},powerMarks:{lower:false},guards:{lower:false},marks:{lower:false},bodyHits:{lower:false},hitsTaken:{lower:true},mistakes:{lower:true},wins:{lower:false}});
 const chapters=freeze([
  {id:1,key:'old_town',time:'morning',names:L('Old Town','העיר העתיקה','Старый город'),subtitle:L('Beginner training','אימון מתחילים','Первые тренировки'),places:['home_gym'],coach:'bruno',boss:'brick'},
  {id:2,key:'market_row',time:'evening',names:L('Market Row','שדרת השוק','Рыночный ряд'),subtitle:L('The street','הרחוב','Улица'),places:['street_fight'],coach:'vix',boss:'king_hyena'},
  {id:3,key:'the_docks',time:'night',names:L('The Docks','הנמל','Доки'),subtitle:L('The underground','המחתרת','Подполье'),places:['basement','dockside_hangar'],coach:'tusk',boss:'iron_bull'},
  {id:4,key:'downtown',time:'neon',names:L('Downtown','מרכז העיר','Даунтаун'),subtitle:L('Rising','בדרך למעלה','Восхождение'),places:['boxing_club','city_sports_hall','neon_strip','harbor_dome'],coach:'kip',boss:'onyx'},
  {id:5,key:'glory_hill',time:'stadium',names:L('Glory Hill','גבעת התהילה','Холм славы'),subtitle:L('The championship','האליפות','Чемпионат'),places:['championship_arena'],coach:'tembo',boss:'blaze'}
 ]);
 const bosses=freeze([
  {id:'brick',chapter:1,entry:5,names:L('Brick, the gym bully','בריק, הבריון של האולם','Брик, задира зала')},
  {id:'king_hyena',chapter:2,entry:5,names:L('King Hyena','מלך הצבועים','Король гиен')},
  {id:'iron_bull',chapter:3,entry:20,names:L('The Iron Bull','שור הברזל','Железный бык')},
  {id:'onyx',chapter:4,entry:30,names:L('Onyx, city champion','אוניקס, אלוף העיר','Оникс, чемпион города')},
  {id:'blaze',chapter:5,entry:40,names:L('Blaze, world champion','בלייז, אלוף העולם','Блейз, чемпион мира')}
 ]);
 // M(id, chapter, place, type, stat (training only), metric, [1,2,3 star thresholds], titles EN/HE/RU)
 const M=(id,chapter,place,type,stat,metric,t,en,he,ru)=>({id,chapter,place,type,stat,metric,thresholds:t,titles:L(en,he,ru)});
 // A changed scale must keep saved results valid: only the first threshold got easier (whistle_chase 40 -> 60, nico_name 9 -> 18, rooftop_callout 3 -> 2), or the old scale is in LEGACY below (clean_hands, influencer_challenge).
 const missions=freeze([
  M('first_stance',1,'home_gym','training','stamina','guards',[1,2,3],'First stance','עמידת פתיחה','Первая стойка'),
  M('one_two_mitts',1,'home_gym','training','speed','cleanHits',[8,14,20],'One-two on the mitts','ימין-שמאל על הכפות','Двойка на лапах'),
  M('bag_power',1,'home_gym','training','power','powerMarks',[1,3,5],'Bag power test','מבחן כוח בשק','Проверка силы на мешке'),
  M('roll_under_hook',1,'home_gym','training','speed','dodges',[4,7,10],'Roll under the hook','גלגול מתחת לאגרוף עקום','Нырок под боковой'),
  M('rope_rhythm',1,'home_gym','training','stamina','seconds',[10,20,30],'Rope rhythm','קצב חבל','Ритм скакалки'),
  M('heavy_bag_van',1,'home_gym','funny',null,'mistakes',[12,6,0],'The new heavy bag','השק הכבד החדש','Новый тяжёлый мешок'),
  M('teach_the_kid',1,'home_gym','help',null,'combos',[1,2,3],'Teach the kid a one-two','ללמד את הילד ימין-שמאל','Научить малыша двойке'),
  M('morning_sparring',1,'home_gym','training','power','landed',[5,10,15],'Morning sparring','ספארינג בוקר','Утренний спарринг'),
  M('snoring_guard',1,'home_gym','funny',null,'dodges',[3,6,9],'The snoring night guard','שומר הלילה המנחר','Храпящий ночной сторож'),
  // GOTR-0078 "The Dream" (docs/adventure/CHAPTER1_SCRIPT_V2.md): the measured beats of the new chapter 1. The older chapter-1
  // missions above stay valid in saves (and still count for stars and level) but are no longer story steps.
  M('clean_gym',1,'home_gym','help',null,'marks',[25,50,75],'Clean the gym','לנקות את האולם','Уборка зала'),
  M('night_shadow',1,'home_gym','training','speed','combos',[10,18,26],'Night Shadowboxing','Shadowboxing בלילה','Shadowboxing ночью'),
  M('night_bag',1,'home_gym','training','power','combos',[10,18,26],'The old heavy bag','השק הכבד הישן','Старый тяжёлый мешок'),
  M('bag_drill',1,'home_gym','training','stamina','landed',[15,25,35],'Two-sided bag drill','תרגיל שק משני הצדדים','Мешок с двух сторон'),
  M('fight_prep',1,'home_gym','training','speed','combos',[10,18,26],'Fight preparation','הכנה לקרב','Подготовка к бою'),
  M('advanced_training',1,'home_gym','training','power','combos',[8,14,20],'Advanced training','אימון מתקדם','Продвинутая тренировка'),
  M('morning_prep',1,'home_gym','training','speed','combos',[6,11,17],'Morning warm-up','חימום בוקר','Утренняя разминка'),
  M('curb_footwork',2,'street_fight','training','speed','marks',[5,8,12],'Curb footwork','עבודת רגליים על המדרכה','Работа ног у бордюра'),
  M('rooftop_balloons',2,'street_fight','funny',null,'dodges',[6,9,12],'Rooftop water balloons','בלוני מים מהגג','Водяные шарики с крыши'),
  M('whistle_chase',2,'street_fight','funny',null,'secondsToFinish',[60,30,20],"The coach's whistle",'משרוקית המאמן','Свисток тренера'),
  M('kids_skateboard',2,'street_fight','help',null,'bodyHits',[3,6,9],"The kid's skateboard",'הסקייטבורד של הילד','Скейтборд мальчишки'),
  M('grandma_groceries',2,'street_fight','help',null,'landed',[4,8,12],"Grandma's groceries",'הקניות של סבתא','Продукты бабушки'),
  M('influencer_challenge',2,'street_fight','funny',null,'landed',[15,24,32],'The show-off influencer','המשפיען המתנשא','Хвастливый блогер'),
  M('clean_hands',2,'street_fight','training','stamina','hitsTaken',[10,5,2],'Clean hands','ידיים נקיות','Чистые руки'),
  M('crowd_circle',2,'street_fight','event',null,'wins',[1,2,3],'Crowd circle','מעגל הקהל','Круг зрителей'),
  M('rooftop_callout',2,'street_fight','event',null,'landed',[2,4,5],'Rooftop callout','אתגר על הגג','Вызов с крыши'),
  // Chapter 2 "Junior League": the drill that teaches King Hyena's tell, and the side story of Nico's lost parcels.
  M('laugh_drill',2,'home_gym','training','power','combos',[6,10,15],'Learning the laugh','ללמוד את הצחוק','Урок смеха'),
  M('nico_name',2,'street_fight','help',null,'mistakes',[18,5,2],"Nico's name",'השם של ניקו','Имя Нико')
 ]);
 // GOTR-0055: each side zone is an optional bonus attached to a chapter; it shows once that chapter is reached. Data only: no rules, no saved state.
 const sideZones=freeze([{id:'fort',chapter:1},{id:'fair',chapter:2},{id:'cove',chapter:3},{id:'tech',chapter:4}]);
 const missionOf=id=>missions.find(m=>m.id===id),bossOf=id=>bosses.find(b=>b.id===id),chapterOf=n=>chapters.find(c=>c.id===n);
 // GOTR-0078 chapter 1 "The Dream": the 13 main beats in order (beat 0 = index 0 ... beat 12 = the boss rematch). Side job A is the
 // mission 'clean_gym'; it is now a required transition after first_brick but is not inserted into this historical index. Beats backed by a mission are done with >=1 star, the boss beat by a boss win; the others (films, talks,
 // the first Brick fight, the street and Docks fights, the purchase) are written to adventure.story.done by the 'story' action.
 const legacyDreamSteps=Object.freeze(['dream_arrival','dream_gym_talk','first_brick','night_shadow','night_bag','dream_apology','market_robber','buy_heavy_bag','bag_drill','fight_prep','docks_fight','advanced_training','brick']);
 const fairSequence=Object.freeze(['fair_kai','fair_back_gym','morning_prep']);
 const dreamSteps=Object.freeze([...legacyDreamSteps.slice(0,-1),...fairSequence,'brick']);
 const dreamEvents=Object.freeze(['dream_arrival','dream_gym_talk','first_brick','dream_apology','market_robber','buy_heavy_bag','docks_fight','fair_kai','fair_back_gym']);
 // Chapter 2 "Junior League": its story events live in their own optional record, adventure.league { done, raccoon }, written the first time one
 // is finished, so a save that has not started the chapter still opens in an older build. raccoon = the one choice of the chapter: 'freed'
 // (his tip about the King) or 'handed' (the stalls' reward). Neither locks anything. Inserted steps count as finished in a save that is
 // already past them (leaguePast: any of the listed later results).
 // rooftop_balloons and rooftop_callout are no longer steps (owner, 2026-12-25: not his kind of game, and a third way to play); their results stay valid in saves.
 const leagueEvents=Object.freeze(['league_form','league_kit','fang_form']);
 const leaguePast=freeze({league_form:['curb_footwork','clean_hands','kids_skateboard','rooftop_balloons','whistle_chase','grandma_groceries','crowd_circle'],league_kit:['kids_skateboard','rooftop_balloons','whistle_chase','grandma_groceries','crowd_circle'],fang_form:['laugh_drill'],laugh_drill:[]});
 const leagueBefore=freeze({league_form:null,league_kit:'clean_hands',fang_form:'crowd_circle'});
 const leagueChoices=freeze(['freed','handed']);
// The clue board (adventure/casebook.js): 'stamp' closes the case of the chapter, 'friday' opens it again after League night. In this order.
const leagueCase=freeze(['stamp','friday']);
 const storyEvents=Object.freeze([...dreamEvents,...leagueEvents]);
 function leagueDone(g,id){const a=adv(g);if(!a||!(id in leaguePast))return false;return !!a.league?.done?.includes(id)||(a.missions?.[id]?.stars||0)>0||bossWon(g,'king_hyena')||leaguePast[id].some(x=>(a.missions?.[x]?.stars||0)>0);}
 const raccoonChoice=g=>adv(g)?.league?.raccoon||null;
 function recordLeague(g,step,outcome,free=false){
  if(!adv(g))g.adventure=fresh();const a=g.adventure,L0=()=>a.league||(a.league={done:[]});
  if(!chapterOpen(g,2,free))fail('This chapter is not open yet.');
  if(step==='raccoon_choice'){
   if(!leagueChoices.includes(outcome))fail('Choose what to do with the raccoon.');if(!free&&!((a.missions?.grandma_groceries?.stars||0)>0))fail('Win the bet first.');
   const first=!a.league?.raccoon;if(first)L0().raccoon=outcome;return {step,first,raccoon:a.league.raccoon};
  }
  if(step==='league_case'){
   const i=leagueCase.indexOf(outcome);if(i<0)fail('Unknown answer.');if(!free&&!(leagueDone(g,'fang_form')&&(i===0||bossWon(g,'king_hyena')&&a.league?.case?.includes('stamp'))))fail('Find the clues first.');
   const first=!a.league?.case?.includes(outcome);if(first){const l=L0();l.case=leagueCase.filter(k=>k===outcome||l.case?.includes(k));}return {step,first,case:[...a.league.case]};
  }
  if(!leagueEvents.includes(step))fail('Unknown story step.');const need=leagueBefore[step];
  if(!free&&need&&!((a.missions?.[need]?.stars||0)>0))fail('Finish the step before this one first.');
  if(step==='fang_form'&&outcome!=='won')fail('Win the fight to finish this step.');
  const first=!a.league?.done.includes(step);if(first)L0().done.push(step);return {step,first,done:[...a.league.done]};
 }
 // Old chapter-1 step (GOTR-0069 list) -> the new beat it is equivalent to. A save that finished an old step keeps every new beat up
 // to and including that one (the old list was played in order too). Old side step rope_rhythm and the unplayable first_stance map to nothing.
 const legacyBeat=Object.freeze({one_two_mitts:1,heavy_bag_van:2,bag_power:4,snoring_guard:5,teach_the_kid:8,roll_under_hook:9,morning_sparring:10,brick:12});
 const fresh=()=>({version:1,missions:{},bosses:{},story:{done:[]}});
 // Runs once, when an older save without adventure.story loads: derives the finished beats from the old progress.
 function migrate(a){
  if(!a||typeof a!=='object'||a.story!==undefined)return a;
  let k=-1;for(const [id,beat] of Object.entries(legacyBeat))if(id==='brick'?(a.bosses?.brick?.wins||0)>0:(a.missions?.[id]?.stars||0)>0)k=Math.max(k,beat);
  a.story={done:legacyDreamSteps.slice(0,k+1).filter(id=>id!=='brick')};
  if(k>=2)a.story.firstBrick=(a.bosses?.brick?.wins||0)>0?'won':'lost';
  return a;
 }
 const bound=v=>Number.isFinite(v)&&v>=0&&v<=1e5;
 const round1=v=>Math.round(v*10)/10;
 // Stars for a measured value (0 = not yet earned).
 function starsFor(missionId,value){
  const m=missionOf(missionId);if(!m||!bound(value))return 0;const lower=metrics[m.metric].lower;
  return m.thresholds.reduce((n,t)=>n+((lower?value<=t:value>=t)?1:0),0);
 }
 // GOTR-0112 (v1.87): these trainings became coach-called combos (metric 'combos'). Saves from v1.86 and earlier keep the
 // result measured the old way (landed / powerMarks / dodges / combos), with these thresholds: such a record stays valid and
 // its stars are kept until a new play earns at least as many.
 const LEGACY=Object.freeze({night_shadow:[20,35,50],night_bag:[1,3,5],fight_prep:[4,7,10],advanced_training:[1,2,3],clean_hands:[4,2,0],influencer_challenge:[20,30,40]});
 const legacyStars=(missionId,value)=>LEGACY[missionId]&&bound(value)?LEGACY[missionId].reduce((n,t)=>n+((metrics[missionOf(missionId).metric].lower?value<=t:value>=t)?1:0),0):-1;
 const better=(m,a,b)=>metrics[m.metric].lower?a<b:a>b;
 const adv=g=>g?.adventure||null;
 const stars=g=>Object.values(adv(g)?.missions||{}).reduce((n,r)=>n+r.stars,0);
 function statPoints(g){
  const out={power:rules.startStat,speed:rules.startStat,stamina:rules.startStat};
  for(const [id,r] of Object.entries(adv(g)?.missions||{})){const m=missionOf(id);if(m?.stat)out[m.stat]+=r.stars===3?1:0;}
  for(const k of stats)out[k]=Math.min(rules.maxStat,out[k]);return out;
 }
 const level=g=>{const s=statPoints(g);return Math.floor(stars(g)/rules.starsPerLevel)+(s.power+s.speed+s.stamina-3*rules.startStat);};
 // Boss gate. Development build: everything open (levels and stars still compute).
 const bossWon=(g,id)=>(adv(g)?.bosses?.[id]?.wins||0)>0;
 const chapterOpen=(g,n,free=freeMode())=>!!chapterOf(n)&&(free||n===1||bossWon(g,chapterOf(n-1).boss));
 const storyRematchReady=g=>(adv(g)?.missions?.morning_prep?.stars||0)>0&&['fair_kai','fair_back_gym'].every(id=>adv(g)?.story?.done?.includes(id))&&dreamDone(g,'advanced_training');
 // League night: whoever finished every main step of Chapter 2 may fight the King, also with one star in each (14 stars, one short of his entry level since Vix's test is a single step).
 const leagueNightReady=g=>['clean_hands','kids_skateboard','whistle_chase','grandma_groceries','crowd_circle','laugh_drill'].every(id=>(adv(g)?.missions?.[id]?.stars||0)>0);
 const bossEntryMet=(g,b)=>level(g)>=b.entry||(b.id==='brick'&&storyRematchReady(g))||(b.id==='king_hyena'&&leagueNightReady(g));
 function canChallenge(g,bossId,free=freeMode()){const b=bossOf(bossId);return !!b&&(free||bossEntryMet(g,b));}
 // Estimated win chance (%) against an opponent level: 50 at equal level, +7 per level above (max +5 levels = 85), -5 per level below (floor 5).
 function chanceVs(fighterLevel,opponentLevel){const d=fighterLevel-opponentLevel;const pct=d>=0?50+7*Math.min(d,rules.maxEdgeLevels):50+5*Math.max(d,-9);return Math.round(Math.max(5,Math.min(85,pct)));}
 const chance=(g,bossId)=>{const b=bossOf(bossId);return b?chanceVs(level(g),b.entry):null;};
 // Boss reaction/damage modifiers for slices C/D: each level above entry (max 5) = 3% slower reaction and 3% softer hits.
 function bossEdge(g,bossId){const b=bossOf(bossId);const k=b?Math.max(0,Math.min(rules.maxEdgeLevels,level(g)-b.entry)):0;return {levels:k,reaction:1+.03*k,damage:1-.03*k};}
 // Fight multipliers from stats. Exactly 1 when there is no adventure profile.
 function fightEdge(g){
  if(!adv(g))return {impact:1,speed:1,stamina:1};const s=statPoints(g),up=k=>s[k]-rules.startStat;
  return {impact:1+rules.impactPerPower*up('power'),speed:1+rules.speedPerSpeed*up('speed'),stamina:1+rules.staminaPerStamina*up('stamina')};
 }
 // Opponent level/score for existing rivals and cup opponents: base score on the 20-99 rating scale plus rival practice (0-100) x .2.
 const opponentBase=Object.freeze({shadow:32,ember:36,circuit:40,swift:44,anvil:48,forge:52});
 const levelFromScore=score=>Math.max(1,Math.round((score-20)/2.5));
 function opponent(id,practice=0){
  if(!(id in opponentBase))return null;const p=Number.isFinite(practice)?Math.max(0,Math.min(100,practice)):0,score=Math.round(opponentBase[id]+p*.2);
  return {id,score,level:levelFromScore(score)};
 }
 const fighterScore=ratings=>{const v=Object.values(ratings||{}).filter(Number.isFinite);return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):20;};
 // GOTR-0042: both fighters side by side, estimated chance, and the big-gap flag (opponent >= 5 levels above the fighter).
 function compare(g,ratings,opponentId,practice=0){
  const o=opponent(opponentId,practice);if(!o)return null;const fl=level(g),gap=o.level-fl;
  return {fighter:{level:fl,score:fighterScore(ratings)},opponent:o,gap,big:gap>=rules.bigGapLevels,chance:chanceVs(fl,o.level)};
 }
 function summary(g,free=freeMode()){
  return {level:level(g),stars:stars(g),maxStars:missions.length*3,stats:statPoints(g),free,
   chapters:chapters.map(c=>({id:c.id,open:chapterOpen(g,c.id,free),boss:c.boss,bossWon:bossWon(g,c.boss),canChallenge:canChallenge(g,c.boss,free),chance:chance(g,c.boss)}))};
 }
 // Awards stars for a result and keeps the best. Replayable; a worse replay changes nothing but the play count.
 function recordMission(g,missionId,measured,free=freeMode()){
  const m=missionOf(missionId);if(!m)fail('Unknown mission.');if(!adv(g))g.adventure=fresh();
  if(!chapterOpen(g,m.chapter,free))fail('This chapter is not open yet.');
  if(blockedByGymShift(g,m.id))fail('Finish cleaning the gym first.');
  const raw=measured&&typeof measured==='object'?measured[m.metric]:measured;if(!bound(raw))fail('Invalid measured value.');
  const value=round1(raw),earned=starsFor(m.id,value),rec=g.adventure.missions[m.id],before=rec?.stars||0,levelBefore=level(g);
  if(!rec){if(earned>0)g.adventure.missions[m.id]={stars:earned,value,plays:1};}
  else{rec.plays=Math.min(1e6,rec.plays+1);if(earned>rec.stars||earned===rec.stars&&better(m,value,rec.value)){rec.value=value;rec.stars=earned;}}
  const best=g.adventure.missions[m.id]?.stars||0;
  return {missionId:m.id,stars:earned,best,improved:best>before,newStars:best-before,levelBefore,level:level(g)};
 }
 function recordBoss(g,bossId,won,free=freeMode()){
  const b=bossOf(bossId);if(!b)fail('Unknown boss.');if(!adv(g))g.adventure=fresh();
  if(blockedByGymShift(g,b.id))fail('Finish cleaning the gym first.');
  if(typeof won!=='boolean')fail('Invalid boss result.');
  if(!canChallenge(g,bossId,free))fail('Reach Level '+b.entry+' to challenge this boss.');if(!chapterOpen(g,b.chapter,free))fail('This chapter is not open yet.');
  const r=g.adventure.bosses[bossId]||(g.adventure.bosses[bossId]={wins:0,losses:0,free:false});
  if(won){r.wins=Math.min(1e6,r.wins+1);if(free&&(!bossEntryMet(g,b)||!chapterOpen(g,b.chapter,false)))r.free=true;}else r.losses=Math.min(1e6,r.losses+1); // losing costs nothing
  return {bossId,won,wins:r.wins,losses:r.losses,nextChapterOpen:b.chapter<5&&bossWon(g,bossId)};
 }
 // Is a Dream beat finished? (story.done for events and migrated beats, stars for mission beats, a win for the boss beat)
 function dreamDone(g,id){const a=adv(g);if(!a)return false;if(id in leaguePast)return leagueDone(g,id);if(a.story?.done?.includes(id))return true;if(id==='brick')return bossWon(g,id);if(fairSequence.includes(id)&&bossWon(g,'brick'))return true;if(id==='first_brick')return !!a.story?.firstBrick;return (a.missions?.[id]?.stars||0)>0;}
 // Existing saves with real recorded progress beyond Brick keep their place without receiving a synthetic cleaning star or wage.
 const firstBout=dreamSteps.indexOf('first_brick'), stepsAfterGym=dreamSteps.slice(firstBout+1);
 const gymShiftGrandfathered=g=>stepsAfterGym.some(id=>dreamDone(g,id));
 const gymShiftPending=g=>dreamDone(g,'first_brick')&&!dreamDone(g,'clean_gym')&&!gymShiftGrandfathered(g);
 const blockedByGymShift=(g,id)=>gymShiftPending(g)&&stepsAfterGym.includes(id);
 // Can this story event be recorded now? It must be a known event and the beat before it must be finished (any order in the development build).
 function storyReady(g,step,free=false){if(leagueEvents.includes(step)||step==='raccoon_choice'||step==='league_case')return true; // checked by recordLeague
  const i=dreamSteps.indexOf(step);if(!storyEvents.includes(step))fail('Unknown story step.');if(blockedByGymShift(g,step))fail('Finish cleaning the gym first.');if(!free&&i>0&&!dreamDone(g,dreamSteps[i-1]))fail('Finish the step before this one first.');return true;}
 // Records a finished story event. first_brick keeps the FIRST outcome ('lost' | 'won'): a loss advances the story too. The two
 // street fights must be won (the caller pays their reward); the purchase is charged by the caller (game-domain.js).
 function recordStory(g,step,outcome,free=false){
  if(leagueEvents.includes(step)||step==='raccoon_choice'||step==='league_case')return recordLeague(g,step,outcome,free);
  if(!adv(g))g.adventure=fresh();migrate(g.adventure);storyReady(g,step,free);const st=g.adventure.story;
  if(step==='first_brick'){if(!['lost','won'].includes(outcome))fail('Invalid fight result.');if(!st.firstBrick)st.firstBrick=outcome;}
  if(['market_robber','docks_fight'].includes(step)&&outcome!=='won')fail('Win the fight to finish this step.');
  const first=!st.done.includes(step);if(first)st.done.push(step);
  return {step,first,firstBrick:st.firstBrick||null,done:[...st.done]};
 }
 const object=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k));
 // GOTR-0099: a mission whose measure changed keeps the stars it had: a record that matches its OLD thresholds is moved to the
 // lowest value of the same stars on the new scale (clean_gym: stand-in steps 8/14/20 -> mop-game marks 25/50/75).
 const rescaled=Object.freeze({clean_gym:[8,14,20]});
 function rescale(a){for(const [id,old] of Object.entries(rescaled)){const r=a?.missions?.[id],m=missionOf(id);if(!r||!m||!bound(r.value)||starsFor(id,r.value)===r.stars)continue;const was=old.reduce((n,t)=>n+(r.value>=t?1:0),0);if(was===r.stars&&r.stars>=1&&r.stars<=3)r.value=m.thresholds[r.stars-1];}return a;}
 function validate(a){
  if(a?.version!==1)fail('Incompatible adventure version.');
  migrate(a);rescale(a);
  if(a.league!==undefined&&(!object(a.league,['done','raccoon','case'])||a.league.case!==undefined&&(!Array.isArray(a.league.case)||new Set(a.league.case).size!==a.league.case.length||a.league.case.some(id=>!leagueCase.includes(id)))||!Array.isArray(a.league.done)||new Set(a.league.done).size!==a.league.done.length||a.league.done.some(id=>!leagueEvents.includes(id))||a.league.raccoon!==undefined&&!leagueChoices.includes(a.league.raccoon)))fail('Invalid league progress.');
  if(!object(a,['version','missions','bosses','story','league'])||!object(a.story,['done','firstBrick'])||!Array.isArray(a.story.done)||new Set(a.story.done).size!==a.story.done.length||a.story.done.some(id=>!dreamSteps.includes(id)||id==='brick')||!(a.story.firstBrick===undefined||['lost','won'].includes(a.story.firstBrick))||a.story.done.includes('first_brick')&&!a.story.firstBrick||!object(a.missions,missions.map(m=>m.id))||!object(a.bosses,bosses.map(b=>b.id)))fail('Invalid adventure progress.');
  for(const [id,r] of Object.entries(a.missions)){
   if(!object(r,['stars','value','plays'])||!Number.isSafeInteger(r.plays)||r.plays<1||r.plays>1e6||!bound(r.value)||r.value!==round1(r.value)||!Number.isSafeInteger(r.stars)||r.stars<1||r.stars>3||starsFor(id,r.value)!==r.stars&&legacyStars(id,r.value)!==r.stars)fail('Mission stars do not match the recorded result.');}
  const g={adventure:a};
  for(const [id,r] of Object.entries(a.bosses)){const b=bossOf(id);
   if(!object(r,['wins','losses','free'])||![r.wins,r.losses].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e6)||typeof r.free!=='boolean'||r.free&&r.wins===0)fail('Invalid boss record.');
   if(r.wins>0&&!r.free){if(!bossEntryMet(g,b))fail('Boss result does not match the Fighter Level.');if(b.chapter>1&&!a.bosses[bosses[b.chapter-2].id]?.wins)fail('Boss result skips an earlier chapter.');}}
  return a;
 }
 // Save action used by game-domain.js: {type:'adventure',adventure:'mission',missionId,measured} | {type:'adventure',adventure:'boss',bossId,won}.
 function action(g,a,free=freeMode()){
  if(a.adventure==='mission')return recordMission(g,a.missionId,a.measured,free);
  if(a.adventure==='boss')return recordBoss(g,a.bossId,a.won,free);
  if(a.adventure==='story')return recordStory(g,a.step,a.outcome,free); // development build: any order (owner's dev skip)
  fail('Unknown adventure action.');
 }
 const api={sideZones,rules,stats,metrics,chapters,bosses,missions,opponentBase,fresh,validate,action,starsFor,stars,statPoints,level,chapterOpen,canChallenge,storyRematchReady,leagueNightReady,chance,chanceVs,bossEdge,fightEdge,opponent,levelFromScore,fighterScore,compare,summary,recordMission,recordBoss,bossWon,freeMode,dreamSteps,storyEvents,leagueEvents,leagueDone,raccoonChoice,legacyBeat,migrate,dreamDone,gymShiftGrandfathered,gymShiftPending,blockedByGymShift,storyReady,recordStory};
 if(typeof module!=='undefined')module.exports=api;else window.AdventureProgress=api;
})();
