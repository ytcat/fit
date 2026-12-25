'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const base=process.env.BASE||path.resolve(__dirname,'..');
const club=fs.readFileSync(process.env.CLUB_PATH||path.join(base,'club-interface.js'),'utf8');
const pad=fs.readFileSync(path.join(base,'fighter-pad.js'),'utf8');
const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
assert(html.indexOf('club-interface.js')<html.indexOf('fighter-pad.js'));
const extract=(src,start,end)=>{const a=src.indexOf(start),b=src.indexOf(end,a);assert(a>=0&&b>a);return src.slice(a,b);};
const padListener=extract(pad,"  document.addEventListener('keydown',ev=>{","  document.addEventListener('keyup'");
const clubListener=extract(club,"  document.addEventListener('keydown',event=>{","  // Persist only preferences.");
const legacyRoute=club.split('\n').find(l=>l.includes('fightNav.onclick='));
const splitPunches=pad.split('\n').find(l=>l.includes('const splitPunches='));
const ownsStory=club.split('\n').find(l=>l.includes('const ownsStoryBout='));
const pressFinisher=extract(pad,'  function finisherMatch(){','  // Pointer-down');
const env={window:{}};vm.runInNewContext(fs.readFileSync(path.join(base,'boxing-fight.js'),'utf8'),env);
const {BoxingFight}=env.window,{finisherView}=require(path.join(base,'fighter-pad.js'));
function fixture(scenario){
 const match=new BoxingFight({seed:21,preset:'six',standaloneFight:true});match.setPlayer('lion');match.decide=()=>{};while(match.phase==='intro')match.advance(.05);
 match.fighters.rabbit.condition=scenario==='ready'||scenario==='story'||scenario==='paused'?20:100;
 if(scenario==='ended')match.finish('lion','health');
 const mode=scenario==='training'?'heavy':'fight',e={targetMode:mode,arena:{mode,fightView:{match,storyFight:scenario==='story'}},isPlaying:scenario!=='paused',player:{enabled:true,actor:()=> 'lion'}};
 const handlers=[],log=[];let configure=0,modal=false,lastPractice='none';
 const document={addEventListener(type,fn,capture){assert.equal(type,'keydown');handlers.push({fn,capture:!!capture});},querySelector(sel){assert.equal(sel,'dialog[open]');return modal?{}:null;}};
 const window={fightUI:{configure(){configure++;modal=true;}}},fightNav={click(){this.onclick();}},app={toggle(){throw Error('irrelevant shortcut');}};
 const finisher={hidden:!finisherView(match.finisherState('lion'),{mode}).show};
 const paint=()=>{},player=()=>e.player,shown=scenario!=='ended',held=new Map(),arrows={},fight=()=>match,rail={querySelector(){return null;}};
 const get=new Function('document','window','app','e','fightNav','lastPractice','finisher','player','shown','log','paint','performance','fight','held','arrows','rail',[splitPunches,ownsStory,legacyRoute,clubListener,pressFinisher,padListener].join('\n'));
 get(document,window,app,e,fightNav,lastPractice,finisher,player,shown,log,paint,performance,fight,held,arrows,rail);
 const event={key:'f',code:'KeyF',target:{tagName:'BODY'},defaultPrevented:false,preventDefault(){this.defaultPrevented=true;}};
 for(const h of [...handlers.filter(h=>h.capture),...handlers.filter(h=>!h.capture)])h.fn(event);
 return {scenario,modal,configure,prevented:event.defaultPrevented,finisher:!!match.finisherChallenge,sequence:match.finisherChallenge?[...match.finisherChallenge.sequence]:null,log:log.map(x=>[x.control,x.ok]),result:!!match.result};
}
const scenarios=['ready','healthy','paused','story','training','ended'],results=scenarios.map(fixture);for(const r of results)console.log(JSON.stringify(r));
const actual=Object.fromEntries(results.map(r=>[r.scenario,[r.modal,r.finisher]]));
assert.deepEqual(actual,{ready:[false,true],healthy:[false,false],paused:[false,false],story:[false,true],training:[true,false],ended:[true,false]});
assert.deepEqual(results[0].sequence,['jab','cross','cross','uppercut']);
assert.deepEqual(results[0].log,[['finisher',true]]);
console.log('PASS F belongs to live Fight finisher, never launches setup while bout active; Training and finished Fight entry remain');

