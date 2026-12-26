/* Local autonomous bout. Random decisions; only observed contacts earn points. */
(() => {
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),actors=['lion','rabbit'];
 const brickFinale=Object.freeze({stopAt:52,holdUntil:28,hit:.72,length:2.9});
 const other=a=>a==='lion'?'rabbit':'lion';
 const moves=['jab','cross','hook','rear_hook','uppercut','rear_uppercut'];
 // Standalone 40-second balancing: tune only real, clean contacts. Both
 // corners get the same rules; short rounds do not force a knockout.
 const shortDamage={jab:5.9,cross:8.4,hook:8.8,uppercut:9.3},shortWindow=1.8;
 const family=move=>move.replace(/^rear_/,'');
 // Short tactical phrases permit defensive reads between strikes. Targets are
 // authored independently of contacts; scoring still requires observed hits.
 const tactics={
  pressure:[[['jab','head'],['cross','body'],['hook','head']], [['jab','head'],['jab','head'],['rear_uppercut','body'],['hook','head']], [['uppercut','body'],['rear_hook','head'],['hook','head']]],
  outside:[[['jab','head'],['cross','head'],['step']], [['jab','head'],['jab','body'],['cross','head'],['step']], [['jab','body'],['cross','head'],['slip']]],
  counter:[[['slip'],['cross','head'],['hook','body']], [['roll'],['rear_uppercut','head'],['hook','head'],['step']], [['jab','head'],['roll'],['cross','body'],['hook','head']]],
  angle:[[['step'],['jab','head'],['cross','body'],['hook','head']], [['jab','body'],['rear_uppercut','head'],['hook','head'],['step']], [['cross','head'],['hook','body'],['slip'],['cross','head']]]
 };
 const empty=()=>({thrown:0,landed:0,head:0,body:0,shoulder:0,blocked:0,evaded:0,missed:0,quality:0,power:0,control:0,knockdowns:0});
 // GOTR-0005 Burst: four fast lead jabs, with a brief stagger only for three confirmed clean hits,
 // ordered once the meter is full and started only at an action boundary. Charge comes from observed
 // clean hits, successful defences and slow round time, and is empty at every bell. There is no damage
 // multiplier: faster gloves score through the normal contact solver, and the burst ends in a committed
 // recovery step during which the fighter cannot defend and the opponent does not pause to reset.
 const burst={sequence:[['jab','head'],['jab','head'],['jab','head'],['jab','head']],tempo:.56,staggerHits:3,staggerTime:.62,perSecond:.11,hit:.25,defence:.17,recover:.7,stamina:.08,durations:{jab:.64,cross:.70,hook:.78,rear_hook:.78,uppercut:.84,rear_uppercut:.84}};
 // GOTR-0088 Finisher "Super Punch" (id sunday_punch): one dipping, rising rear Uppercut under the chin, available when the Opponent is hurt
 // (health under `hurt`: half, owner 2026-11-22 "I'm not getting to the situation that I can use it"; 25 % came only seconds before a KO) AND the fighter's Burst meter is full. Pressing it spends the whole Burst at once (a miss or a block
 // wastes it). A clean head contact knocks the Opponent out cold: KO, no count. Owned per actor (options.finishers), so a
 // boss can be given its own finisher later through the same requestFinisher(actor) hook. `hold` = game seconds the result
 // waits (phase clock frozen) after the knockout so the knockout film plays out before the cards/ceremony (= super-punch-film.js FILM.hold: punch, fall, blackout, celebration); `duration` = the move.
 const burstPatterns={
  outside:[
   ['outside-quick','jab/H cross/H jab/H cross/B jab/H cross/H'],
   ['outside-body','jab/B cross/H jab/H cross/H jab/B cross/H'],
   ['outside-high-low','jab/H cross/B jab/B cross/H jab/H cross/B']
  ],
  middle:[
   ['middle-wrap','jab/H cross/H hook/B cross/H jab/H rear_hook/H'],
   ['middle-split','jab/B cross/H hook/H cross/B jab/H cross/H'],
   ['middle-switch','jab/H cross/B jab/H rear_hook/B hook/H cross/H']
  ],
  inside:[
   ['inside-rise','jab/H rear_hook/B hook/H rear_uppercut/H uppercut/B cross/H'],
   ['inside-wrap','hook/B cross/H uppercut/H rear_hook/B jab/H rear_uppercut/H'],
   ['inside-mix','uppercut/B rear_hook/H jab/H cross/B hook/H rear_uppercut/H']
  ]
 };
 for(const v of Object.values(burstPatterns))for(const r of v)r[1]=r[1].split(' ').map(word=>{
  const [move,spot]=word.split('/');return [move,spot==='B'?'body':'head'];
 });
 const finishers={sunday_punch:{id:'sunday_punch',move:'rear_uppercut',target:'head',hurt:50,earliest:.58,duration:1.32,hold:5.3,stamina:.10,read:.30,opening:.75}};
 Object.assign(finishers,{
  thunder_cross:{id:'thunder_cross',move:'cross',target:'head',duration:1.04,hold:5.3,stamina:.10,read:.30,opening:.75},
  cyclone_hook:{id:'cyclone_hook',move:'rear_hook',target:'head',duration:1.14,hold:5.3,stamina:.10,read:.30,opening:.75}
 });
 const finisherKeys=['sunday_punch','thunder_cross','cyclone_hook'];
 const finisherSequences={
  sunday_punch:['jab','cross','cross','uppercut'],
  thunder_cross:['hook','jab','uppercut','cross'],
  cyclone_hook:['cross','jab','uppercut','hook']
 };
 const STANDALONE_FINISH_HEALTH=20;
 const FINISH_HEALTH=15,FINISH_DISTANCE=1.95,FINISH_TIME=4.5,FINISH_PULSE=.42;
 const presets={standalone90:{rounds:3,roundSeconds:30,restSeconds:15},standalone180:{rounds:3,roundSeconds:60,restSeconds:20},three:{rounds:3,roundSeconds:20,restSeconds:20},club:{rounds:2,roundSeconds:20,restSeconds:20},six:{rounds:2,roundSeconds:20,restSeconds:10},title:{rounds:1,roundSeconds:60,restSeconds:10},exhibition:{rounds:2,roundSeconds:20,restSeconds:20},quick:{rounds:1,roundSeconds:20,restSeconds:0}};
 class BoxingFight {
  constructor({seed=1,preset='club',rounds,roundSeconds,restSeconds,careerStats,careerActor,adventureEdge,scriptFirstBrick=false,standaloneFight=false,finishers:owned}={}){
   this.standaloneFinishers=standaloneFight===true&&!scriptFirstBrick;this.seed=seed>>>0;this.state=this.seed;this.preset=preset;Object.assign(this,presets[preset]||presets.club);
   if(rounds!=null)this.rounds=rounds;if(roundSeconds!=null)this.roundSeconds=roundSeconds;if(restSeconds!=null)this.restSeconds=restSeconds;
   this.knockdownSeconds=5.6;this.firstBrickFighter=scriptFirstBrick&&actors.includes(careerActor)?careerActor:null;
   this.time=0;this.phase='intro';this.phaseTime=0;this.round=1;this.roundTime=0;this.eventId=0;this.actionId=0;this.events=[];this.history=[];this.roundStats={lion:empty(),rabbit:empty()};this.totals={lion:empty(),rabbit:empty()};this.seen=new Set();this.result=null;
   this.cards=[{name:'Judge 1',weights:[1,.08,.18,.003],rounds:[]},{name:'Judge 2',weights:[1.04,.16,.09,.002],rounds:[]},{name:'Judge 3',weights:[.98,.05,.25,.005],rounds:[]}];
   this.fighters={};for(const actor of actors)this.fighters[actor]={actor,condition:100,stamina:1,stun:0,down:0,action:null,next:0,plan:[],tactic:actor==='lion'?'pressure':'outside',skill:.78+this.random()*.18,power:.85+this.random()*.3,tempo:.85+this.random()*.3,reaction:null,damage:{left:0,right:0,body:0}};
   if(actors.includes(careerActor)&&careerStats){const f=this.fighters[careerActor],n=k=>clamp((Number(careerStats[k]||20)-20)/79);f.power*=1+n('power')*.55;f.tempo*=1+n('speed')*.38;f.skill=Math.min(.99,f.skill+n('defence')*.18);f.footwork=1+n('footwork')*.40;f.recovery=1+n('stamina')*.65;f.economy=1-n('stamina')*.28;f.accuracy=n('accuracy');
    // Adventure stat edge (Power/Speed/Stamina). Multipliers are 1 without an adventure profile.
    const edge=n=>Number.isFinite(adventureEdge?.[n])&&adventureEdge[n]>0?Math.min(1.5,adventureEdge[n]):1;f.power*=edge('impact');f.tempo*=edge('speed');f.recovery*=edge('stamina');}
   this.order=this.random()<.5?['lion','rabbit']:['rabbit','lion'];
   for(const a of actors)this.fighters[a].burst={charge:0,order:null,run:null,open:0,used:0};
   // Owned finishers per actor: {lion:['sunday_punch']} or an array for the player's career actor.
   const own=options=>Array.isArray(options)?{[careerActor||'lion']:options}:options||{};this.finisherOwned=own(owned);
   for(const a of actors)this.fighters[a].finisher={order:null,used:0,spent:0};
  }
  random(){this.state=(Math.imul(this.state,1664525)+1013904223)>>>0;return this.state/4294967296;}
  setPlayer(actor){
   actor=actors.includes(actor)?actor:null;if(this.playerActor===actor)return;
   const old=this.playerActor;if(this.finisherChallenge&&this.finisherChallenge.actor!==actor)this.finisherChallenge=null;this.playerActor=actor;if(actor)this.fighters[actor].plan=[];this.playerQueue=[];this.playerCombo=null;this.pendingPlayerCombo=null;
   if(old)this.fighters[old].next=this.time+.15;
  }
  requestPlayerMove(command){
   const actor=this.playerActor,f=this.fighters[actor];
   if(!f||this.phase!=='round'||this.result||f.down||this.time<(f.dazedUntil||0)||f.burst.order||f.burst.run||f.finisher.order||f.action?.finisher||!moves.concat(['guard','slip','roll','step']).includes(command.move))return false;
   if(this.finisherChallenge?.actor===actor&&moves.includes(command.move))return this.acceptFinisherInput(actor,command.move.replace(/^rear_/,''));
   // A refused tap must not erase a separately accepted buffered combo.
   // Existing active-combo replacement and legacy fights keep their own rules.
   if(this.standaloneFinishers&&!this.playerCombo&&f.action&&this.playerQueue.length>=2)return false;
   this.pendingPlayerCombo=null;if(this.playerCombo){this.playerCombo=null;this.playerQueue=[];}
   if(!f.action||command.move==='guard'&&f.action.move==='guard'&&!this.playerQueue.length){this.startPlayerMove(command);return true;}
   if(this.playerQueue.length>=2)return false;this.playerQueue.push({...command});return true;
  }
  requestPlayerCombo(commands,id){
   const f=this.fighters[this.playerActor];
   if(!f||this.phase!=='round'||this.result||f.down||this.time<(f.dazedUntil||0)||f.burst.order||f.burst.run||f.finisher.order||f.action?.finisher||this.finisherChallenge?.actor===this.playerActor||this.pendingPlayerCombo||!commands.length||commands.length>8||commands.some(c=>!moves.concat(['guard','slip','roll','step']).includes(c.move)||!(c.duration>=.25&&c.duration<=1.3)))return false;
   if(this.playerCombo||this.playerQueue.length||f.action&&(f.action.move!=='guard'||f.action.guardStyle&&f.action.guardStyle!=='high')){this.pendingPlayerCombo={id,commands:commands.map(c=>({...c}))};return true;}
   this.playerCombo={id,step:1,total:commands.length};this.playerQueue=commands.map(c=>({...c}));f.action=null;this.startPlayerMove(this.playerQueue.shift());return true;
  }
  startPlayerMove(command){
   const actor=this.playerActor,f=this.fighters[actor];
   if(moves.includes(command.move)){
    const action=this.attack(actor,command.move,command.target||'head');if(action){action.input=command.input;action.combo=command.combo;if(command.combo)action.duration=command.duration*(1+(1-f.stamina)*.3)/f.tempo*(action.timeScale||1);}
   }else f.action={...command,id:++this.actionId,actor,start:this.time,duration:(command.duration||.65)/(command.move==='step'?(f.footwork||1):1),attack:false};
   if(command.combo&&this.playerCombo)this.playerCombo.step=command.combo.step;
  }
  // Why Burst is unavailable, or ready / ordered / running, for one fighter.
  burstState(actor){
   const f=this.fighters[actor];if(!f)return null;const b=f.burst;
   const status=this.result||this.phase==='rest'||this.phase==='scoring'||this.phase==='ceremony'?'over':this.phase==='intro'?'bell':this.phase==='count'||f.down?'down':this.time<(f.dazedUntil||0)?'recover':b.run?'active':b.order?'queued':(this.time<b.open||this.standaloneFinishers&&(this.finisherChallenge?.actor===actor||f.finisher.order||f.action?.finisher))?'recover':b.charge>=1?'ready':'charging';
   return {status,charge:b.charge,step:b.run?b.run.index:0,total:this.longBurst?6:burst.sequence.length,used:b.used,final:!!this.result||this.round>=this.rounds};
  }
  // One order per full meter, in Play (the player's fighter) and Watch (the AI fighter) alike.
  requestBurst(actor){
   const f=this.fighters[actor];if(!f||this.finisherChallenge?.actor===actor||f.finisher.order||f.action?.finisher||this.burstState(actor).status!=='ready')return false;
   f.burst.order={time:this.time,player:actor===this.playerActor};if(actor===this.playerActor){this.playerQueue=[];this.pendingPlayerCombo=null;}
   this.emit('burst-order',{actor,player:actor===this.playerActor});return true;
  }
  // GOTR-0088: why the Finisher is unavailable, or 'ready' / 'queued' / 'active' (the move in the air) for one fighter.
  finisherState(actor,id){
   const f=this.fighters[actor];if(!f)return null;
   if(this.standaloneFinishers&&actor===this.playerActor&&!this.finisherLab){
    const op=this.fighters[other(actor)],active=this.phase==='round'&&!this.result&&!op.down&&op.condition>0&&op.condition<=STANDALONE_FINISH_HEALTH;
    if(!active)return {status:'none',id:null};
    const status=this.finisherChallenge?.actor===actor?'challenge':f.finisher.order?'queued':f.action?.finisher?'active':
     f.down||f.burst.order||f.burst.run||this.time<Math.max(f.dazedUntil||0,f.finisher.retryAt||0)?'busy':'ready';
    return {status,id:'sunday_punch',threshold:STANDALONE_FINISH_HEALTH,opponent:op.condition};
   }
   if(this.finisherLab&&actor===this.playerActor){
    if(!(this.finisherOwned[actor]||[]).includes('sunday_punch'))return {status:'none',id:null};
    const c=this.finisherChallenge,op=this.fighters[other(actor)],b=f.burst;
    id=c?.id||f.finisher.order?.id||f.action?.finisher||finisherKeys[((this.seed+f.finisher.used)>>>0)%finisherKeys.length];
    const status=this.result||this.phase!=='round'&&this.phase!=='count'?'over':this.phase==='count'||f.down||op.down?'down':
     c?.actor===actor?'challenge':f.finisher.order?'queued':f.action?.finisher?'active':b.run||b.order?'busy':
     this.time<(f.dazedUntil||0)||this.time<(f.finisher.retryAt||0)?'recover':op.condition>FINISH_HEALTH?'healthy':
     !(this.manualGap<=FINISH_DISTANCE)?'distance':'ready';
    return {status,id,charge:b.charge,hurt:op.condition<=FINISH_HEALTH,threshold:FINISH_HEALTH,opponent:op.condition,opensIn:0,used:f.finisher.used};
   }
   const ids=(this.finisherOwned[actor]||[]).filter(k=>k==='sunday_punch');id=id&&ids.includes(id)?id:ids[0];
   if(!id)return {status:'none',id:null};const spec=finishers[id],op=this.fighters[other(actor)],b=f.burst;
   const liveSeconds=(this.round-1)*this.roundSeconds+this.roundTime,minSeconds=this.rounds*this.roundSeconds*spec.earliest;
   const status=this.result||this.phase!=='round'&&this.phase!=='count'?'over':this.phase==='count'||f.down||op.down?'down':f.finisher.order?'queued':f.action?.finisher?'active':b.run||b.order?'busy':this.time<b.open||this.time<(f.dazedUntil||0)?'recover':b.charge<1?'charging':op.condition>=spec.hurt?'healthy':liveSeconds<minSeconds?'early':'ready';
   return {status,id,charge:b.charge,hurt:op.condition<spec.hurt,threshold:spec.hurt,opponent:op.condition,opensIn:Math.max(0,minSeconds-liveSeconds),used:f.finisher.used};
  }
  // One press: spends the full Burst at once and throws the finisher at the next action boundary (now, if the fighter is free).
  requestFinisher(actor,id){
   const state=this.finisherState(actor,id);if(state?.status!=='ready')return false;
   if((this.finisherLab||this.standaloneFinishers)&&actor===this.playerActor){
    this.finisherChallenge={actor,id:state.id,sequence:finisherSequences[state.id].slice(),standalone:this.standaloneFinishers&&!this.finisherLab,index:0,deadline:this.time+FINISH_TIME};
    this.finisherChallengeFeedback=null;this.playerQueue=[];this.playerCombo=null;this.pendingPlayerCombo=null;
    this.emit('finisher-challenge',{actor,id:state.id,total:4});
    return true;
   }
   return this.commitFinisher(actor,state.id,false);
  }
  finishChallengeFeedback(c,status,seconds){
   this.finisherChallengeFeedback={actor:c.actor,id:c.id,sequence:c.sequence.slice(),index:c.index,status,until:this.time+seconds};
  }
  cancelFinisherChallenge(status='expired'){
   const c=this.finisherChallenge;if(!c)return false;
   if(actors.includes(status)){if(status!==c.actor)return false;status='cancelled';}
   this.finisherChallenge=null;this.fighters[c.actor].finisher.retryAt=this.time+.95;
   this.finishChallengeFeedback(c,status,.84);
   this.emit('finisher-challenge-fail',{actor:c.actor,id:c.id,status});return true;
  }
  acceptFinisherInput(actor,move){
   const c=this.finisherChallenge,op=this.fighters[other(actor)];
   if(!c||c.actor!==actor||this.phase!=='round'||this.result)return false;
   if(this.time>=c.deadline||op.down||op.condition>(c.standalone?STANDALONE_FINISH_HEALTH:FINISH_HEALTH)||c.standalone&&op.condition<=0){this.cancelFinisherChallenge();return true;}
   if(move!==c.sequence[c.index]){this.cancelFinisherChallenge('wrong');return true;}
   c.index++;this.emit('finisher-challenge-step',{actor,id:c.id,step:c.index});
   if(c.index<c.sequence.length)return true;
   if(!c.standalone&&!(this.manualGap<=FINISH_DISTANCE+.09)){this.cancelFinisherChallenge('expired');return true;}
   this.finisherChallenge=null;this.finishChallengeFeedback(c,'ready',FINISH_PULSE);
   this.emit('finisher-challenge-pass',{actor,id:c.id});
   return this.commitFinisher(actor,c.id,true,c.standalone);
  }
  commitFinisher(actor,id,lab,standalone=false){
   const f=this.fighters[actor],b=f.burst;
   if(!lab&&(id!=='sunday_punch'||(this.finisherLab||this.standaloneFinishers)&&actor===this.playerActor))return false;
   if(standalone&&(!this.standaloneFinishers||!lab))return false;
   if(lab&&(!(this.finisherLab||standalone)||actor!==this.playerActor||this.finisherChallengeFeedback?.status!=='ready'||this.finisherChallengeFeedback?.actor!==actor||this.finisherChallengeFeedback?.id!==id||f.finisher.order||f.action?.finisher))return false;
   if(!lab){b.charge=0;b.used++;}
   f.finisher.used++;f.finisher.order={id,time:this.time,standalone,notBefore:this.time+(lab?FINISH_PULSE:0)};f.plan=[];
   if(actor===this.playerActor){this.playerQueue=[];this.playerCombo=null;this.pendingPlayerCombo=null;}
   // The Opponent is hurt: unless his guard was already up high when the button lit, it drops for the dip (a short opening).
   const op=this.fighters[other(actor)],guarded=op.action?.move==='guard'&&(['high','parry'].includes(op.action.guardStyle)||other(actor)===this.playerActor&&op.action.defend);
   f.finisher.order.opening=!standalone&&!guarded;if(!standalone&&!guarded&&other(actor)!==this.playerActor){if(!op.action?.attack)op.action=null;op.plan=[];op.next=Math.max(op.next||0,this.time+finishers[id].opening+(lab?FINISH_PULSE:0));}
   this.emit('finisher-order',{actor,id,player:actor===this.playerActor,opening:!guarded});
   if(!lab&&(!f.action||!f.action.attack&&!f.action.burstRecover))this.finisherStep(actor);
   return true;
  }
  finisherStep(actor){
   const f=this.fighters[actor],order=f.finisher.order;if(!order||this.phase!=='round'||this.result||f.down||this.time<(order.notBefore||0))return false;
   if(order.standalone){const op=this.fighters[other(actor)];if(actor!==this.playerActor||op.down||op.condition<=0||op.condition>STANDALONE_FINISH_HEALTH){f.finisher.order=null;return false;}}
   const spec=finishers[order.id];f.finisher.order=null;f.action=null;
   const a=this.attack(actor,spec.move,spec.target);if(!a)return false;
   // A deeper dip and a longer leg drive than the normal Uppercut; tempo and stamina still matter a little.
   a.finisher=spec.id;a.standaloneFinisher=order.standalone===true;a.input='finisher';a.opening=order.opening!==false;a.duration=spec.duration*(1+(1-f.stamina)*.15)/Math.sqrt(f.tempo)*(a.timeScale||1);f.stamina=clamp(f.stamina-spec.stamina);
   this.emit('finisher-start',{actor,id:spec.id,action:a.id,player:actor===this.playerActor});return true;
  }
  reportFinisherMiss(actor,action,blocked){
   if(action.standaloneFinisher&&actor===this.playerActor){
    this.finisherChallengeFeedback={actor,id:action.finisher,status:blocked?'blocked':'missed',sequence:[],index:0,until:this.time+1.45};
   }
   this.emit('finisher-miss',{actor,receiver:other(actor),id:action.finisher,blocked});
  }
  // True while a finisher knockout is still playing out (the result waits; the phase clock is frozen).
  finisherHold(){const r=this.result;return !!(r?.finisher&&!r.finisherSkipped&&this.time-r.finisherTime<finishers[r.finisher].hold);}
  skipFinisher(){if(this.result?.finisher)this.result.finisherSkipped=true;}
  chargeBurst(actor,amount){const b=this.fighters[actor].burst;if(this.phase==='round'&&!this.result&&!b.order&&!b.run&&!(this.time<b.open))b.charge=clamp(b.charge+amount);}
  stopBurst(actor){const b=this.fighters[actor].burst;this.fighters[actor].finisher.order=null;if(b.order||b.run)this.emit('burst-cancel',{actor,started:!!b.run});b.order=null;b.run=null;b.open=0;}
  bellStart(){for(const a of actors){this.stopBurst(a);this.fighters[a].burst.charge=0;}this.emit('bell',{kind:'start'});}
  // Called only at an action boundary: no action in progress, the round live and nobody down.
  chooseBurstPattern(b){
   const g=this.manualGap,band=Number.isFinite(g)?g<1.60?'inside':g<1.84?'middle':'outside':'middle';
   const choices=burstPatterns[band].filter(r=>r[0]!==b.lastPattern),pick=choices[Math.floor(this.random()*choices.length)];
   b.lastPattern=pick[0];
   return {id:pick[0],band,sequence:pick[1]};
  }
  burstStep(actor){
   const f=this.fighters[actor],b=f.burst;
   if(f.action||f.down||this.phase!=='round'||this.result||!b.run&&!b.order)return false;
   if(!b.run){b.order=null;b.charge=0;b.used++;f.plan=[];if(actor===this.playerActor){this.playerQueue=[];this.playerCombo=null;this.pendingPlayerCombo=null;}const pattern=this.longBurst?this.chooseBurstPattern(b):null;b.run={index:0,start:this.time,hits:0,pattern};this.emit('burst-start',{actor,player:actor===this.playerActor,previous:f.last||null,...pattern&&{pattern:pattern.id,band:pattern.band}});}
   const sequence=b.run.pattern?.sequence||burst.sequence;
   if(b.run.index<sequence.length){
    const [move,target]=sequence[b.run.index++],a=this.attack(actor,move,target);
    if(a){a.input=move;a.burst=b.run.index;a.duration=(window.BoxingInput?.durations?.[move]||burst.durations[move])*(b.run.pattern?(move.includes('uppercut')?.48:move.includes('hook')?.49:.52):burst.tempo)*(1+(1-f.stamina)*.3)/f.tempo*(a.timeScale||1);}
    return true;
   }
   b.run=null;b.open=this.time+burst.recover;f.stamina=clamp(f.stamina-burst.stamina);
   f.action={id:++this.actionId,actor,move:'step',start:this.time,duration:burst.recover,attack:false,stepAdvance:.25,burstRecover:true};this.emit('burst-end',{actor});return true;
  }
  emit(type,data={}){const event={id:++this.eventId,type,time:this.time,round:this.round,...data};this.events.push(event);if(this.events.length>300)this.events.shift();return event;}
  attack(actor,move,target){
   if(this.phase!=='round'||this.result)return null;
   const f=this.fighters[actor],timeScale=this.playerActor&&this.punchTimeScale||1,duration=(move.includes('uppercut')?.98:.85)*(1+(1-f.stamina)*.3)/f.tempo*timeScale;
   f.action={id:++this.actionId,actor,move,target,start:this.time,duration,attack:true,recorded:false,aim:null};if(timeScale!==1)f.action.timeScale=timeScale;f.stamina=clamp(f.stamina-(.045+(move==='jab'?0:.025))*(f.economy||1));
   this.roundStats[actor].thrown++;this.totals[actor].thrown++;this.emit('punch',{actor,move,target,action:f.action.id});
   return f.action;
  }
  labPressureIntent(actor){
   const lab=this.labPressure,f=this.fighters[actor],op=this.fighters[this.playerActor];
   if(!lab||!op||actor===this.playerActor)return false;
   const now=this.time,gap=this.manualGap;
   if(lab.warnUntil){
    if(now<lab.warnUntil){f.next=lab.warnUntil;return true;}
    lab.warnUntil=0;lab.cooldown=now+1.65;
    if(gap>1.82||!Number.isFinite(gap)||f.stamina<.19){
     lab.openUntil=now+.46;f.next=lab.openUntil;return true;
    }
    const a=this.attack(actor,lab.move,lab.target);
    if(a){a.labPressure=true;a.duration*=.89;}
    return true;
   }
   if(now<lab.openUntil){f.next=lab.openUntil;return true;}
   if(now<lab.cooldown||!Number.isFinite(gap)||gap>1.78||f.stamina<.26)return false;
   const vulnerable=lab.advance||(op.action?.attack&&now-op.action.start>=op.action.duration*.47);
   if(!vulnerable)return false;
   f.plan=[];
   lab.turn=(lab.turn||0)+1;
   lab.move='cross';lab.target=lab.turn%2?'body':'head';
   lab.warnUntil=now+.40;f.next=lab.warnUntil;
   return true;
  }
  decide(actor){
   const f=this.fighters[actor],op=this.fighters[other(actor)],incoming=op.action?.attack&&this.time-op.action.start<op.action.duration*.57;
   if(this.labPressureIntent(actor))return;
   if(this.playerActor&&actor!==this.playerActor&&this.manualGap>(this.labPressure?1.83:2.02)){f.next=this.time+.12;return;}
   if(incoming&&this.random()<f.skill*.72*(op.action.finisher?finishers[op.action.finisher].read:1)){
    const punch=op.action.move,choice=this.random();let move=choice<.36?'guard':punch.includes('hook')?'roll':punch.includes('uppercut')?'slip':choice<.8?'slip':'guard';
    if(op.action.target==='body'&&move==='roll')move='guard';
    const guardStyle=op.action.target==='body'?'body':punch==='hook'?'right':punch==='rear_hook'?'left':punch.includes('uppercut')?'high':'parry';
    f.action={id:++this.actionId,actor,move,guardStyle:move==='guard'?guardStyle:undefined,start:this.time,duration:Math.max(.75,op.action.duration-(this.time-op.action.start)+.1),attack:false,defend:true,defenceSide:this.random()<.5?-1:1};
   }else if(!incoming&&!(this.time<op.burst.open)&&this.random()<.22){
    // Read and reset instead of attacking on every decision. Repeated reads
    // and defensive actions are allowed; there is no turn-taking fight clock.
    f.action={id:++this.actionId,actor,move:this.random()<.7?'guard':'step',start:this.time,duration:.20+this.random()*.60,attack:false};
   }else if(f.stamina<.28&&this.random()<.72){f.action={id:++this.actionId,actor,move:'step',start:this.time,duration:1.0,attack:false};}
   else {
    if(!f.plan.length){
     const styles=['pressure','outside','counter','angle'],index=actors.indexOf(actor);
     f.tactic=f.stamina<.42||f.condition<32?'outside':f.cupTactic||styles[(Math.floor(this.roundTime/(6.5+index*1.3))+index+this.round)%styles.length];
     const library=tactics[f.tactic],selection=Math.floor(this.random()*library.length);
     f.plan=library[selection].map(([move,target])=>({move,target}));
     this.emit('combination',{actor,tactic:f.tactic,length:f.plan.length});
    }
    const next=f.plan.shift();
    if(moves.includes(next.move))this.attack(actor,next.move,next.target);
    else f.action={id:++this.actionId,actor,move:next.move,start:this.time,duration:.45+this.random()*.28,attack:false,defend:next.move!=='step',defenceSide:this.random()<.5?-1:1,stepDirection:this.random()<.5?-1:1,stepAdvance:f.tactic==='outside'?-.35:.25};
   }
  }
  firstBrickFinale(){
   const fallen=this.firstBrickFighter,striker=other(fallen);
   this.storyFinale={fallen,striker,hit:brickFinale.hit,length:brickFinale.length,started:this.time};
   this.phase='story-finale';this.phaseTime=0;this.finisherKO=null;this.downActor=null;
   for(const a of actors){const f=this.fighters[a];f.action=null;f.plan=[];f.pendingDown=false;f.down=0;this.stopBurst(a);}
   this.playerQueue=[];this.playerCombo=null;this.pendingPlayerCombo=null;
   this.emit('story-finale-start',{actor:striker,receiver:fallen});
  }
  advance(dt){
   if(!(dt>0))return;this.time+=dt;if(!this.finisherHold())this.phaseTime+=dt;
   if(this.finisherChallenge){
    const c=this.finisherChallenge,f=this.fighters[c.actor],op=this.fighters[other(c.actor)];
    if(this.phase!=='round'||this.result||f.down||op.down||this.time>=c.deadline||op.condition>(c.standalone?STANDALONE_FINISH_HEALTH:FINISH_HEALTH)||c.standalone&&op.condition<=0)this.cancelFinisherChallenge();
   }
   if(this.finisherChallengeFeedback&&this.time>=this.finisherChallengeFeedback.until)this.finisherChallengeFeedback=null;
   if(this.phase!=='round'&&this.labPressure){this.labPressure.warnUntil=0;this.labPressure.openUntil=0;}
   if(this.phase!=='round'){this.playerQueue=[];this.playerCombo=null;this.pendingPlayerCombo=null;}
   for(const a of actors){const f=this.fighters[a],reset=this.shortBout&&this.phase==='round'&&!f.action?.attack&&['guard','step','slip','roll'].includes(f.action?.move||'guard');
    f.stamina=clamp(f.stamina+dt*(this.phase==='rest'?.025:reset?.028:.018)*(f.recovery||1));f.stun=Math.max(0,f.stun-dt*2.2);}
   if(this.phase==='intro'){if(this.phaseTime>=3){this.phase='round';this.phaseTime=0;this.bellStart();}return;}
   if(this.phase==='rest'){if(this.phaseTime>=this.restSeconds){this.round++;this.roundTime=0;this.roundStats={lion:empty(),rabbit:empty()};for(const a of actors){this.fighters[a].action=null;this.fighters[a].plan=[];this.fighters[a].next=this.time+.15+this.random()*.2;this.fighters[a].condition=Math.min(100,this.fighters[a].condition+4);}this.phase='round';this.phaseTime=0;this.bellStart();}return;}
   if(this.phase==='scoring'){if(this.phaseTime>=10){this.phase='ceremony';this.phaseTime=0;this.emit('announcement',{result:this.result});}return;}
   if(this.phase==='ceremony')return;
   if(this.phase==='story-finale'){
    const f=this.storyFinale;
    if(this.phaseTime>=f.hit&&!f.landed){
     f.landed=true;this.fighters[f.fallen].down=1;this.fighters[f.fallen].condition=0;
     this.emit('story-finale-hit',{actor:f.striker,receiver:f.fallen});
    }
    if(this.phaseTime>=f.length)this.finish(f.striker,'KO');
    return;
   }
   if(this.firstBrickFighter){
    // Even if either health meter reaches zero early, the first spar stays
    // playable. The turn is authored; don't award a win or fire the bell
    // until the filmed hit and fall have completed.
    const tired=actors.some(a=>this.fighters[a].condition<=0);
    const trigger=Math.min(brickFinale.stopAt,this.roundSeconds-3);
    const min=Math.min(brickFinale.holdUntil,trigger);
    if(this.phase==='round'&&(this.roundTime+dt>=trigger||tired&&this.roundTime+dt>=min)){this.firstBrickFinale();return;}
    for(const a of actors)this.fighters[a].condition=Math.max(1,this.fighters[a].condition);
   }

   if(this.phase==='count'){
    this.roundTime+=dt;
    if(this.phaseTime>=this.knockdownSeconds){const f=this.fighters[this.downActor];f.down=0;f.stun=0;f.action=null;f.next=this.time+.25;this.fighters[other(this.downActor)].next=this.time+.45;
     if(f.condition<8&&!this.firstBrickFighter)this.finish(other(this.downActor),'TKO');else {this.phase='round';this.phaseTime=0;if(this.roundTime>=this.roundSeconds)this.endRound();}}
    return;
   }
   const stopped=actors.filter(a=>this.fighters[a].condition<=0);if(stopped.length){for(const actor of stopped)this.fighters[actor].down=1;this.finish(stopped.length===1?other(stopped[0]):null,'KO');return;}
   const fallen=actors.filter(a=>this.fighters[a].pendingDown);
   if(fallen.length){this.downActor=fallen.sort((a,b)=>this.fighters[b].stun-this.fighters[a].stun)[0];for(const actor of fallen)this.fighters[actor].pendingDown=false;const f=this.fighters[this.downActor];f.down=1;for(const actor of actors){this.fighters[actor].action=null;this.fighters[actor].plan=[];this.fighters[actor].next=this.time+8.2;this.stopBurst(actor);}this.phase='count';this.phaseTime=0;this.emit('knockdown',{actor:this.downActor});return;}
   this.roundTime+=dt;
   if(this.roundTime>=this.roundSeconds){this.endRound();return;}
   for(const a of actors)this.chargeBurst(a,dt*burst.perSecond);
   for(const actor of this.order){
    const f=this.fighters[actor];
    if(f.action&&this.time-f.action.start>=f.action.duration+(f.action.contactTime!=null?.045*(f.action.timeScale||1):0)){
     if(f.action.finisher&&!f.action.recorded)this.reportFinisherMiss(actor,f.action,false);
     if(f.action.attack&&!f.action.recorded){this.roundStats[actor].missed++;this.totals[actor].missed++;if(this.shortBout)f.shortClean=null;if(f.action.facedDefence){this.roundStats[other(actor)].evaded++;this.totals[other(actor)].evaded++;this.chargeBurst(other(actor),burst.defence);if(this.shortBout)this.fighters[other(actor)].shortDefence=this.time;}this.emit('miss',{actor,action:f.action.id});}
     if(f.action.labPressure&&this.labPressure&&!f.action.labClean)this.labPressure.openUntil=this.time+.46;
     f.last={move:f.action.move,start:f.action.start,end:this.time,attack:!!f.action.attack,burst:f.action.burst||0};f.action=null;f.next=this.time+(f.plan.length&&f.stamina>.30?.045+this.random()*.12:.10+this.random()*.52+(1-f.stamina)*.6)/(f.footwork||1);
    }
    if(this.time<(f.dazedUntil||0))continue;
    if(!f.action&&f.finisher.order&&this.finisherStep(actor))continue;
    if(!f.action&&this.burstStep(actor))continue;
    if(!f.action&&actor===this.playerActor){if(this.playerQueue.length)this.startPlayerMove(this.playerQueue.shift());else if(this.pendingPlayerCombo){const next=this.pendingPlayerCombo;this.pendingPlayerCombo=null;this.playerCombo={id:next.id,step:1,total:next.commands.length};this.playerQueue=next.commands;this.startPlayerMove(this.playerQueue.shift());}else this.playerCombo=null;}
    else if(!f.action&&this.time>=f.next)this.decide(actor);
   }
  }
  spec(actor){
   const f=this.fighters[actor],a=f.action;
   if(this.phase!=='round'||!a){const idle={move:'guard',phase:.35,attack:false,id:0,brace:1};if(this.phase==='round'&&actor===this.playerActor)Object.assign(idle,{defend:true,brace:1});return idle;}
   return {...a,phase:clamp((this.time-a.start-(a.contactTime!=null?Math.min(.045*(a.timeScale||1),Math.max(0,this.time-a.contactTime)*.70):0))/a.duration),brace:a.move==='guard'?1:0};
  }
  contact({actor,action,part,speed=1,point,side,direction,surfacePoint,surfaceNormal}){
   if(this.phase!=='round')return null;const f=this.fighters[actor],a=f.action,receiver=other(actor),victim=this.fighters[receiver];
   if(!a?.attack||a.id!==action||a.recorded||this.seen.has(action)||!(speed>.12))return null;
   // A standalone Burst stagger interrupts the punch already in flight.
   // Both contact samples gathered on the impact frame remain a fair trade;
   // a later frame must not turn that interrupted punch into a scoring hit.
   if(a.staggerInterruptedAt!=null&&this.time>a.staggerInterruptedAt)return null;
   a.recorded=true;a.contactTime=this.time;this.seen.add(action);const stats=this.roundStats[actor],total=this.totals[actor];
   const blocked=part==='glove'||part==='arm',legal=part==='head'||part==='body';
   if(a.labPressure)a.labClean=legal;
   const quality=clamp(speed*(a.timeScale||1)/(3*(a.rhythmRate?Math.min(1.50,Math.max(1,a.rhythmRate/1.26)):1)),.35,1.6)*f.power*(.65+.35*f.stamina);
   if(blocked){this.roundStats[receiver].blocked++;this.totals[receiver].blocked++;this.chargeBurst(receiver,burst.defence);}
   else if(legal){for(const s of [stats,total]){s.landed++;s[part]++;s.quality+=quality;s.power+=quality*quality;}this.chargeBurst(actor,burst.hit);}
   else if(part==='shoulder'){stats.shoulder++;total.shoulder++;}
   const severity=quality*(blocked?.14:part==='shoulder'?.30:1);
   victim.reaction={time:this.time,part:part==='glove'?'guard':part,severity,side:side||1,move:a.move,surfacePoint,surfaceNormal,direction:direction||[0,a.move.includes('uppercut')?.8:0,-1]};
   let damageScale=this.preset==='quick'?(part==='head'?12:9):(part==='head'?3:2.2);
   if(this.shortBout&&!a.finisher){
    const move=family(a.move),last=f.shortClean,joined=last?.round===this.round&&this.time-last.time<=shortWindow;
    const repeated=f.last?.attack&&family(f.last.move)===move&&this.time-f.last.end<=shortWindow;
    const counter=legal&&Number.isFinite(f.shortDefence)&&this.time-f.shortDefence<=1.30;
    const varied=joined&&last.move!==move;
    damageScale=shortDamage[move]*(part==='head'?1:.77)*(repeated?.76:1)*Math.max(counter?1.14:1,varied?1.16:1);
    f.shortClean=legal?{move,time:this.time,round:this.round}:null;
    if(counter)f.shortDefence=null;
    if(blocked)victim.shortDefence=this.time;
   }
   if(legal){const zone=part==='body'?'body':(side||1)<0?'left':'right';victim.damage[zone]+=severity;victim.condition=Math.max(0,victim.condition-severity*damageScale);victim.stamina=clamp(victim.stamina-severity*.025);victim.stun+=severity*(part==='head'?5:3);f.stamina=clamp(f.stamina+.012);}
   const event=this.emit('contact',{actor,receiver,action,part,legal,blocked,speed,quality,severity,point,move:a.move,direction});
   // The pressure bonus requires several verified clean contacts in the same
   // run. Glove/arm hits, misses and meter activation alone cannot daze anyone.
   if(legal&&a.burst&&f.burst.run&&++f.burst.run.hits===burst.staggerHits){
    victim.dazedUntil=this.time+burst.staggerTime;
    if(this.longBurst&&this.standaloneFinishers&&victim.action?.attack&&!victim.action.recorded)victim.action.staggerInterruptedAt=this.time;
    victim.next=Math.max(victim.next||0,victim.dazedUntil);
    this.emit('burst-stagger',{actor,receiver,hits:f.burst.run.hits,ends:victim.dazedUntil});
   }
   // GOTR-0088: the finisher landing clean on the head knocks the Opponent out cold (no count). Glove/arm = blocked: Burst is gone.
   if(a.finisher){event.finisher=a.finisher;if(a.standaloneFinisher&&legal){if(quality>=.70)victim.stun=Math.max(victim.stun,19);if(actor===this.playerActor&&victim.condition>0&&victim.stun<=18)this.finisherChallengeFeedback={actor,id:a.finisher,status:'landed',sequence:[],index:0,until:this.time+1.45};}else if(legal&&part==='head'){victim.condition=0;victim.stun=40;this.finisherKO={actor,receiver,id:a.finisher,time:this.time,action:{...a},point,direction};this.emit('finisher-ko',{actor,receiver,id:a.finisher});}else this.reportFinisherMiss(actor,a,blocked);}
   if(legal&&victim.stun>18&&(!a.finisher||a.standaloneFinisher)){if(!victim.pendingDown){victim.pendingDown=true;this.roundStats[receiver].knockdowns++;this.totals[receiver].knockdowns++;}}
   return event;
  }
  measure(stats,weights){const [clean,power,defence,control]=weights;return stats.quality*clean+stats.power*power+(stats.blocked+stats.evaded)*defence+stats.control*control;}
  scoreRound(){
   const stats=JSON.parse(JSON.stringify(this.roundStats));
   for(const card of this.cards){const l=this.measure(stats.lion,card.weights)-stats.lion.knockdowns*3,r=this.measure(stats.rabbit,card.weights)-stats.rabbit.knockdowns*3,difference=l-r;let scores=[10,10];
    if(Math.abs(difference)>1e-8){const winner=difference>0?0:1,loser=1-winner,dominance=Math.abs(difference)/Math.max(1,l+r);scores[loser]=dominance>.65&&Math.abs(difference)>7?8:9;scores[loser]=Math.max(7,scores[loser]-Math.max(0,stats[actors[loser]].knockdowns-stats[actors[winner]].knockdowns));}
    card.rounds.push({round:this.round,scores,stats,merit:[l,r]});
   }
   this.history.push({round:this.round,stats});
  }
  endRound(){this.scoreRound();if(this.round<this.rounds)this.emit('bell',{kind:'end'});for(const a of actors){this.fighters[a].action=null;this.stopBurst(a);}
   if(this.round>=this.rounds){if(this.preset==='quick'){const delta=this.fighters.lion.condition-this.fighters.rabbit.condition;this.finish(Math.abs(delta)<=2?null:delta>0?'lion':'rabbit','health',false);}else this.finish(null,'points',false);}else {this.phase='rest';this.phaseTime=0;}}
  finish(winner,method='points',scorePartial=true){
   if(this.result)return;
   if(this.firstBrickFighter&&this.phase!=='story-finale'){this.firstBrickFinale();return;}
   if(this.firstBrickFighter){
    if(this.phaseTime<this.storyFinale.length)return;
    winner=this.storyFinale.striker;method='KO';
   }
   if(scorePartial&&this.roundStats.lion.thrown+this.roundStats.rabbit.thrown>0)this.scoreRound();
   const cards=this.cards.map(c=>({name:c.name,totals:c.rounds.reduce((t,r)=>[t[0]+r.scores[0],t[1]+r.scores[1]],[0,0]),rounds:c.rounds}));
   const votes=cards.map(c=>c.totals[0]===c.totals[1]?null:c.totals[0]>c.totals[1]?'lion':'rabbit');
   if(method==='points'){const l=votes.filter(v=>v==='lion').length,r=votes.filter(v=>v==='rabbit').length;winner=l>=2?'lion':r>=2?'rabbit':null;}
   this.result={winner,stoppage:method,method:winner?method:'draw',decision:method!=='points'?method:!winner?'draw':votes.every(v=>v===winner)?'unanimous':votes.includes(null)?'majority':'split',cards,votes,totals:JSON.parse(JSON.stringify(this.totals))};
   const ko=this.finisherKO;if(ko&&method==='KO'&&winner===ko.actor){this.result.finisher=ko.id;this.result.finisherTime=ko.time;this.result.finisherActor=ko.actor;this.result.finisherAction=ko.action;}
   this.phase=this.preset==='quick'?'ceremony':'scoring';this.phaseTime=0;for(const a of actors){this.fighters[a].action=null;this.stopBurst(a);}this.emit('final-bell',{result:this.result});if(this.preset==='quick')this.emit('announcement',{result:this.result});
  }
  snapshot(){return {finisher:this.result?.finisher?{id:this.result.finisher,hold:this.finisherHold()}:null,phase:this.phase,round:this.round,rounds:this.rounds,remaining:Math.max(0,this.roundSeconds-this.roundTime),restRemaining:Math.max(0,this.restSeconds-this.phaseTime),count:this.phase==='count'?Math.min(8,Math.floor(this.phaseTime/(this.knockdownSeconds/8))+1):0,cardsShown:this.phase==='scoring'?(this.phaseTime<1?0:Math.min(3,Math.floor((this.phaseTime-1)/2.5)+1)):this.phase==='ceremony'?3:0,health:{lion:this.fighters.lion.condition,rabbit:this.fighters.rabbit.condition},result:this.result,totals:this.totals};}
 }
 BoxingFight.presets=presets;BoxingFight.burst=burst;BoxingFight.finishers=finishers;BoxingFight.standaloneFinisherHealth=STANDALONE_FINISH_HEALTH;window.BoxingFight=BoxingFight;
})();
