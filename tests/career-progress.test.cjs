const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const {CareerStore,attrs}=require('../career-progress.js');let raw;const storage={getItem:()=>raw,setItem:(k,v)=>raw=v};
const s=new CareerStore(storage),p=s.create('Alex'),event={id:'rope-1',profileId:p.id,species:'lion',mode:'rope',seconds:60,jumps:98};
const a=s.award(event);assert.ok(a.xp>0);assert.ok(a.gains.footwork>a.gains.speed);assert.equal(a.gains.power,0);assert.equal(s.award(event),null);assert.equal(s.current().boxers.rabbit.xp,0);
const loaded=new CareerStore(storage);assert.equal(loaded.current().boxers.lion.xp,a.xp);assert.ok(loaded.ratings('lion').footwork>20);assert.equal(loaded.ratings('lion').power,20);
assert.equal(s.award({...event,id:'short',seconds:4}),null);assert.equal(s.award({...event,id:'idle',jumps:0}),null);
const identity=s.current().id,preRename=JSON.stringify(s.game());
assert.equal(s.rename('  עמי  ').name,'עמי');assert.equal(s.current().id,identity);
assert.equal(JSON.stringify(s.game()),preRename);assert.equal(new CareerStore(storage).current().name,'עמי');
assert.throws(()=>s.rename('   '),/Enter a player name/);
const second=s.create('Jamie');s.award({...event,id:'bag-1',mode:'heavy',seconds:60,hits:40,attempts:50});assert.equal(second.boxers.lion.xp,0,'reward stays with the player captured at session start');
const source=s.export(),count=s.import(source);assert.equal(count,2);assert.equal(s.data.profiles.length,4);assert.throws(()=>s.import('{"version":1,"profiles":[{}]}'));assert.equal(s.data.profiles.length,4);
const bad=JSON.parse(source).data;bad.profiles[0].boxers.lion.points.power=-100;assert.throws(()=>s.import(JSON.stringify(bad)));assert.equal(s.data.profiles.length,4);
const noStorage=new CareerStore({getItem(){throw Error();},setItem(){throw Error();}});assert.throws(()=>noStorage.guest());assert.equal(noStorage.current(),null);assert.match(noStorage.error,/Export a backup/);
global.window=global;vm.runInThisContext(fs.readFileSync('boxing-fight.js','utf8'));
const low=new BoxingFight({seed:13,careerActor:'lion',careerStats:Object.fromEntries(attrs.map(k=>[k,20]))}),high=new BoxingFight({seed:13,careerActor:'lion',careerStats:Object.fromEntries(attrs.map(k=>[k,99]))});
for(const m of [low,high])m.phase='round';const lo=low.attack('lion','cross','head'),hi=high.attack('lion','cross','head');assert.ok(hi.duration<lo.duration);assert.ok(high.fighters.lion.stamina>low.fighters.lion.stamina);assert.ok(high.fighters.lion.power>low.fighters.lion.power);assert.ok(high.fighters.lion.skill>low.fighters.lion.skill);assert.ok(high.fighters.lion.footwork>low.fighters.lion.footwork);assert.equal(high.fighters.lion.accuracy,1);assert.deepEqual(high.fighters.rabbit,low.fighters.rabbit,'training must not secretly strengthen the opponent');
const {state,Clock}=require('../fight-presentation.js'),m=new BoxingFight({rounds:2,roundSeconds:20,restSeconds:5}),clock=new Clock();assert.equal(state(m).text,'Lion vs Rabbit');m.advance(3);assert.equal(state(m).text,'Fight');m.roundTime=10.01;assert.equal(state(m).seconds,10);assert.equal(clock.tick(m,false),null);assert.equal(clock.tick(m,true),10);assert.equal(clock.tick(m,true),null);m.roundTime=11.01;assert.equal(clock.tick(m,true),9);m.endRound();assert.equal(state(m).text,'Break');m.advance(5);m.roundTime=10.01;assert.equal(clock.tick(m,true),10);for(const actor of ['lion','rabbit']){m.phase='ceremony';m.result={winner:actor};assert.equal(state(m).text,actor==='lion'?'Lion Wins':'Rabbit Wins');}
console.log('PASS career persistence, isolation, exercise rewards, duplicate rejection, backups, six real fight benefits, labels and pause-safe countdown');
