const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
class El{
 get isConnected(){return this.tag==='body'||!!this.parentElement?.isConnected;}
 querySelectorAll(tag){return this.children.filter(node=>node.tag===tag);}
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.listeners={};this.classList={toggle(){}};}
 append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parentElement=this;}}
 prepend(n){n.remove();this.children.unshift(n);n.parentElement=this;}
 remove(){if(this.parentElement){const a=this.parentElement.children;a.splice(a.indexOf(this),1);this.parentElement=null;}}
 replaceChildren(...nodes){this.children.forEach(n=>n.parentElement=null);this.children=[];this.append(...nodes);}
 setAttribute(k,v){this.attrs[k]=v;}addEventListener(k,f){(this.listeners[k]||=[]).push(f);}
 showModal(){this.open=true;}close(){this.open=false;for(const f of this.listeners.close||[])f();}
 click(){if(!this.disabled){const result=this.onclick?.();for(const f of this.listeners.click||[])f();return result;}}
}
const els=new Map(),get=id=>{if(!els.has(id)){const n=new El('div');n.id=id;els.set(id,n);}return els.get(id);};
const body=new El('body'),footer=get('footer');body.append(footer);
const techniques=['jab','cross','hook','uppercut','slip','roll','combo'].map(m=>{const n=new El('button');n.dataset.technique=m;return n;});
const e={coach:{},technique:'combo',currentAnim:'one_two',animTime:0,speed:1,isPlaying:true,arena:{setTarget(m){this.mode=m;}}};
const app={lang:'en',engine:e,drillIdx:0,setLanguage(l){this.lang=l;},updatePlayBtnText(){get('playBtn').textContent=e.isPlaying?'Pause':'Resume';},renderDrill(){e.technique='combo';e.currentAnim=ctx.BOXING_ROUTINES.list[this.drillIdx].id;e.animTime=0;}};
get('motionPause').onclick=()=>e.isPlaying=!e.isPlaying;
const ctx={THREE:require('../assets/vendor/three.min.js'),app,document:{body,readyState:'complete',createElement:t=>new El(t),getElementById:get,querySelector:s=>s==='footer'?footer:null,querySelectorAll:()=>techniques},setInterval:f=>ctx.pulse=f};ctx.window=ctx;
let resolveRhino, prepareCalls=0;
ctx.setTimeout=()=>1;ctx.clearTimeout=()=>{};
ctx.RhinoReferee={MODEL:{prepared:null},prepareModel(){prepareCalls++;return new Promise(resolve=>{resolveRhino=()=>{this.MODEL.prepared={};resolve(true);};});}};
for(const f of ['boxing-routines.js','boxing-coach-v2.js','boxing-fight.js','fight-ui.js','training-controls.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),ctx);

(async()=>{
const ui=ctx.fightUI,mainFight=footer.children.find(n=>n.id==='trainingBar').children[3];assert.equal(mainFight.id,'fightBtn');
mainFight.click();let d=body.children.at(-1);
const presets=()=>d.children.find(n=>n.className==='routine-grid').children;
assert.deepEqual(presets().map(b=>b.dataset.fightPreset),['six','standalone90','standalone180']);
assert.equal(prepareCalls,0,'the chooser must not prepare the referee');d.close();assert.equal(prepareCalls,0);
mainFight.click();d=body.children.at(-1);
const frames=[];ctx.requestAnimationFrame=f=>frames.push(f);
const abandoned=presets()[0].click();
assert.equal(d.dataset.fightPreparing,'true');
assert.equal(d.children.find(n=>n.className==='fight-note').textContent,'Preparing the ring…');
assert.equal(prepareCalls,0,'feedback gets a frame before asset work, even with a warm coach');
frames.shift()();d.close();frames.shift()();await abandoned;
assert.equal(prepareCalls,0,'closing while feedback paints must not start any preparation');
delete ctx.requestAnimationFrame;
mainFight.click();d=body.children.at(-1);
const start=presets()[0].click();assert.equal(prepareCalls,1);
assert.equal(e.targetMode,undefined,'the first fight draw waits for the bounded referee preparation');
assert.ok(presets().every(b=>b.disabled));presets()[0].click();assert.equal(prepareCalls,1,'a duplicate touch does not prepare twice');
resolveRhino();await start;
assert.equal(e.targetMode,'fight');assert.equal(e.fightOptions.preset,'six');assert.equal(e.speed,1);assert.ok(techniques.every(b=>b.disabled));assert.ok(get('speedBtn').disabled);assert.equal(get('speedBtn').textContent,'1×');assert.ok(get('prevBtn').disabled);
const m=new ctx.BoxingFight({rounds:1});m.phase='round';const attack=m.attack('rabbit','cross','head');m.contact({actor:'rabbit',action:attack.id,part:'head',speed:3});m.finish(null,'points');const view={match:m};e.arena.fightView=view;
const text=n=>(n.textContent||'')+n.children.map(text).join(' ');

 // Standalone “40 seconds”: two 20-second rounds and a single ten-second break.
 // Drive the real chooser, production phase clock and existing HUD; no combat
 // contacts are injected in the timing case so the result goes to the judges.
 {ui.configure();d=body.children.at(-1);
  const forty=presets().find(b=>b.dataset.fightPreset==='six');
  assert.match(text(forty),/40 seconds.*10-second corner break/);
  await forty.click();
  assert.equal(e.fightOptions.preset,'six');assert.equal(e.fightOptions.standaloneFight,true);
  const tick=(match,n)=>{for(let i=0;i<n;i++)match.advance(.125);};
  const live=new ctx.BoxingFight(e.fightOptions),v={match:live};e.arena.fightView=v;
  const mount=get('stageContainer'),byId=(n,id)=>n.id===id?n:n.children.map(c=>byId(c,id)).find(Boolean),hud=byId(mount,'fightHud');
  const skip=mount.children.find(n=>n.className==='fight-skip-break gr-skip');
  tick(live,24);assert.equal(live.phase,'round');assert.equal(live.round,1);
  tick(live,159);assert.equal(live.phase,'round');assert.ok(live.roundTime<20);
  tick(live,1);ui.render(v);
  assert.equal(live.phase,'rest','the 40-second preset must enter its promised break at 20 active seconds');
  assert.equal(live.result,null);assert.equal(live.snapshot().restRemaining,10);
  assert.equal(hud.dataset.phase,'rest');assert.match(text(hud),/next round.*0:10/i);assert.equal(skip.hidden,false);
  tick(live,79);assert.equal(live.phase,'rest');assert.equal(live.round,1);
  tick(live,1);ui.render(v);assert.equal(live.phase,'round');assert.equal(live.round,2);
  assert.equal(live.snapshot().remaining,20);assert.equal(skip.hidden,true);
  tick(live,160);assert.equal(live.phase,'scoring','final round goes directly to the judges, not another break');
  assert.equal(live.result.stoppage,'points');assert.equal(live.result.cards[0].rounds.length,2);
  assert.equal(live.time,53,'3-second intro plus 40 active seconds plus one 10-second break');
  assert.equal(live.events.filter(a=>a.type==='bell'&&a.kind==='end').length,1);
  assert.equal(live.events.filter(a=>a.type==='final-bell').length,1);
  const skipped=new ctx.BoxingFight(e.fightOptions),sv={match:skipped};e.arena.fightView=sv;
  tick(skipped,184);ui.render(sv);skip.click();tick(skipped,1);assert.equal(skipped.round,2);assert.equal(skipped.phase,'round');
  const ko=new ctx.BoxingFight(e.fightOptions);tick(ko,24);ko.fighters.rabbit.condition=0;
  tick(ko,1);assert.equal(ko.result.stoppage,'KO');assert.equal(ko.result.winner,'lion');assert.equal(ko.round,1);
  for(const [id,seconds,rest] of [['standalone90',30,15],['standalone180',60,20]]){
   ui.configure();d=body.children.at(-1);
   await presets().find(b=>b.dataset.fightPreset===id).click();
   const match=new ctx.BoxingFight(e.fightOptions);assert.equal(match.rounds,3);tick(match,24);
   for(let i=1;i<=3;i++){
    assert.equal(match.round,i);assert.equal(match.phase,'round');assert.equal(match.snapshot().remaining,seconds);
    tick(match,seconds*8-1);assert.equal(match.phase,'round');tick(match,1);
    if(i<3){assert.equal(match.phase,'rest');assert.equal(match.snapshot().restRemaining,rest);tick(match,rest*8);}
   }
   assert.equal(match.phase,'scoring');assert.equal(match.result.cards[0].rounds.length,3);
   assert.equal(match.time,3+3*seconds+2*rest);
  }
  const others=ctx.BoxingFight.presets;
  assert.deepEqual({...others.quick},{rounds:1,roundSeconds:20,restSeconds:0});
  assert.deepEqual({...others.club},{rounds:2,roundSeconds:20,restSeconds:20});
  assert.deepEqual({...others.title},{rounds:1,roundSeconds:60,restSeconds:10});}
 console.log('PASS 40-second standalone bout: 20 + 10 rest + 20, skips only between rounds, no break after result');

ui.render(view);let panel=footer.children.find(n=>n.id==='fightResults');assert.ok(!panel.hidden);assert.ok(!text(panel).includes('Rabbit won'),'winner must stay hidden before announcement');assert.ok(text(panel).includes('••'));
m.advance(1.2);ui.render(view);assert.ok(text(panel).includes(m.result.cards[0].totals.join(' – ')));assert.ok(text(panel).includes('••'));
m.advance(5);ui.render(view);assert.ok(!text(panel).includes('••'));assert.ok(!text(panel).includes('Rabbit won'),'all three cards must be shown before the announcement');
m.advance(4);ui.render(view);assert.ok(text(panel).includes('Rabbit won'));ui.detail(view);d=body.children.at(-1);assert.ok(d.children.some(n=>n.tag==='table'),'round-by-round cards must be inspectable');d.close();
e.animTime=51;app.setLanguage('he');ui.render(view);assert.equal(e.animTime,51);assert.ok(text(panel).includes('ארנב'));ctx.trainingControls.chooseTarget('none');assert.equal(e.technique,'combo');assert.ok(panel.hidden);assert.ok(!get('speedBtn').disabled&&techniques.every(b=>!b.disabled));
// GOTR-0075: a KO/TKO shows the winner line alone (no judges' cards); a decision on the cards shows the three cards.
{app.setLanguage('en');const k=new ctx.BoxingFight({rounds:1});k.phase='round';const hit=k.attack('lion','cross','head');k.contact({actor:'lion',action:hit.id,part:'head',speed:3});k.finish('lion','KO');for(let i=0;i<30&&k.phase!=='ceremony';i++)k.advance(.5);const kv={match:k};e.arena.fightView=kv;ctx.trainingControls.chooseTarget('fight');e.arena.fightView=kv;ui.render(kv);const kp=footer.children.find(n=>n.id==='fightResults');assert.ok(!kp.hidden);assert.equal(kp.dataset.cards,'false');assert.ok(!kp.children.some(n=>n.className==='fight-card-grid'),'no judges cards after a KO');assert.ok(!/Judge|••/.test(text(kp)),'no judges numbers after a KO');
 const d2=new ctx.BoxingFight({rounds:1});d2.phase='round';d2.finish(null,'points');for(let i=0;i<30&&d2.phase!=='ceremony';i++)d2.advance(.5);const dv={match:d2};e.arena.fightView=dv;ui.render(dv);assert.equal(kp.dataset.cards,'true');assert.equal(kp.children.find(n=>n.className==='fight-card-grid').children.length,3,'three score cards on a decision');}
console.log('PASS GOTR-0075 judges cards only when the bout goes to the cards');
// GOTR-0095: a story fight hides "New fight" (the story's Next button is the way on); a free fight keeps both; the corner break
// timer line carries "next round" (the centre text over the fighters is gone).
{app.setLanguage('en');const btns=v=>{const p=footer.children.find(n=>n.id==='fightResults');ui.render(v);const a=p.children.find(n=>n.className==='fight-result-actions');return a.children.map(b=>b.textContent);};
 const mk=story=>{const k=new ctx.BoxingFight({rounds:1});k.phase='round';k.finish('lion','KO');for(let i=0;i<30&&k.phase!=='ceremony';i++)k.advance(.5);const v={match:k,storyFight:story};e.arena.fightView=v;ctx.trainingControls.chooseTarget('fight');e.arena.fightView=v;return v;};
 const free=btns(mk(false)),story=btns(mk(true));assert.equal(free.length,2,'free fight keeps details and New fight');assert.equal(story.length,1,'story fight: details only');assert.ok(!story.includes(ui.words().new));
 let returned=0;ctx.GameMainMenu={returnToMainMenu(){returned++;}};e.fightOptions={standaloneFight:true};
 const active=new ctx.BoxingFight({rounds:1});active.phase='round';const av={match:active};e.arena.fightView=av;ui.render(av);
 assert.equal(footer.children.find(n=>n.id==='fightResults').hidden,true,'no standalone result action during a round');
 const standalone=mk(false);e.fightOptions={standaloneFight:true};assert.ok(btns(standalone).includes('Main menu'),'standalone results have an explicit exit');
 const result=footer.children.find(n=>n.id==='fightResults'),home=result.children.find(n=>n.className==='fight-result-actions').children.find(n=>n.textContent==='Main menu');
 home.click();assert.equal(returned,1,'the actual result button uses the shared Home handler');
 const storyResult=mk(true);e.fightOptions={standaloneFight:true};assert.ok(!btns(storyResult).includes('Main menu'),'story results keep existing story routing');
 delete ctx.GameMainMenu;e.fightOptions={};
 const r=new ctx.BoxingFight({rounds:2,restSeconds:20});r.phase='rest';r.phaseTime=0;const rv={match:r};e.arena.fightView=rv;ui.render(rv);const find=(n,id)=>n.id===id?n:n.children.map(c=>find(c,id)).find(Boolean),hud=find(get('stageContainer'),'fightHud');assert.ok(hud,'hud present');assert.ok(/next round/i.test(text(hud)),'break HUD line says next round: '+text(hud));}
console.log('PASS GOTR-0095 story fight has no New fight; break line in the HUD');
// GOTR-0099: a bout on the gym floor (the first Brick fight, GOTR-0083 place 'gym') is a story fight even before the story's
// flag is set: details only. The winner line and its "Final result" word are two lines (stage-hud.css), never one row.
{app.setLanguage('en');const k=new ctx.BoxingFight({rounds:1});k.phase='round';k.finish('lion','KO');for(let i=0;i<30&&k.phase!=='ceremony';i++)k.advance(.5);
 const v={match:k,gymFight:{set:null}};e.arena.fightView=v;ctx.trainingControls.chooseTarget('fight');e.arena.fightView=v;const p=footer.children.find(n=>n.id==='fightResults');ui.render(v);
 const a=p.children.find(n=>n.className==='fight-result-actions').children.map(b=>b.textContent);assert.equal(a.length,1,'gym-floor fight: details only');assert.ok(!a.includes(ui.words().new),'no New fight on the gym floor');
 const css=fs.readFileSync('stage-hud.css','utf8'),rule=css.split('\n').find(l=>l.includes('.bout-announcement[data-kind=winner]')&&l.includes('flex-direction:column'));
 assert.ok(rule,'the winner line stacks the name over the Final result word');assert.ok(css.indexOf(rule)>css.indexOf('GOTR-0095: the full winner name'),'the stacking rule comes after the GOTR-0095 one-row rules');
 const grid=/#fightResults \.fight-card-grid\{position:absolute;top:calc\(var\(--hud-status-top\) \+ (\d+)px\)/.exec(css);assert.ok(grid&&+grid[1]>=62,'the judges cards start below the two-line winner block');}
console.log('PASS GOTR-0099 gym-floor fight hides New fight; winner and Final result on two lines');
console.log('PASS fight setup, full/short presets, locked live speed, staged cards before winner, round detail, translations and clean return to practice');
})().catch(e=>{console.error(e);process.exitCode=1;});
