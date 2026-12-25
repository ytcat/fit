'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{createRequire}=require('node:module');
const base=path.resolve(process.argv[2]||path.join(__dirname,'..'));process.chdir(base);const local=createRequire(path.join(base,'tests/club-interface.test.cjs'));
let code=fs.readFileSync('tests/club-interface.test.cjs','utf8');
const extension=String.raw`
ctx.TrainingArena=class {setTarget(){}update(){}fitCamera(){}};
vm.runInNewContext(fs.readFileSync('career-drills.js','utf8'),ctx,{filename:'career-drills.js'});
const boost=()=>pad.querySelector('[data-input-move="rope_boost"]');
const newStation=mode=>{get('openTrainingDrawer').click();station(mode);};
const prep=(drill='mixed')=>{
 if(e.targetMode!=='rope')newStation('rope');
 if(!e.player.enabled)get('compactControlMode').click();
 assert(e.player.enabled);
 e.ropeDrill=drill;e.arena.careerDrill={exercise:drill,start:0};e.animTime=12;
 ctx.manualControls.paint(true);
 assert(boost()&&!boost().disabled,'Double under starts enabled');
 boost().click();ctx.manualControls.paint(true);
 assert(e.ropeTrick&&e.ropeTrick.start>=12,'actual UI scheduled boost');assert(boost().disabled,'busy during existing boost');
 return e.ropeTrick.start;
};
const record=label=>{ctx.manualControls.paint(true);const state={label,mode:e.targetMode,time:e.animTime,trick:e.ropeTrick?{...e.ropeTrick}:null,disabled:boost()?.disabled,enabled:e.player.enabled,status:get('manualStatus').textContent};console.log('ROPE RESET',JSON.stringify(state));return state;};
const old=prep();
// Unchanged same-exercise session must keep its scheduled trick and busy state until expiry.
const rate=ctx.CareerDrill.ropeDrills.mixed.cadence;
e.animTime=old+3/rate+.01;ctx.manualControls.paint(true);assert(!boost().disabled,'uninterrupted session allows next boost when previous ends');
e.animTime=14;boost().click();ctx.manualControls.paint(true);assert(boost().disabled);
get('openTrainingDrawer').click();get('ropeExercise').value='right_leg';get('ropeExercise').onchange();e.arena.careerDrill={exercise:'right_leg',start:0};
const changed=record('exercise change');
assert.equal(changed.time,0);assert.equal(changed.trick,null,'old scheduled trick must not survive reset');assert.equal(changed.disabled,false);assert(changed.enabled);
boost().click();assert(e.ropeTrick.start<1,'fresh deliberate boost scheduled on new clock');
e.ropeTrick=null;e.animTime=0;ctx.manualControls.paint(true);
prep('right_leg');newStation('rope');e.arena.careerDrill={exercise:'right_leg',start:0};
const reselect=record('same rope reselect');assert.equal(reselect.time,0);assert.equal(reselect.trick,null);assert.equal(reselect.disabled,false);assert(reselect.enabled);
prep('right_leg');newStation('heavy');newStation('rope');if(!e.player.enabled)get('compactControlMode').click();e.arena.careerDrill={exercise:'right_leg',start:0};
const returned=record('leave and return');assert.equal(returned.time,0);assert.equal(returned.trick,null);assert.equal(returned.disabled,false);assert(returned.enabled);
console.log('PASS Rope boost busy only in its original drill, resets on exercise/reselect/re-entry and explicit Play preserved');
`;
assert(code.includes('})().catch(error=>'));
code=code.replace('})().catch(error=>',extension+'\n})().catch(error=>');
new Function('require',code)(local);

