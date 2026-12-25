'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const p=new URL('../adventure/oldtown.js',require('node:url').pathToFileURL(__filename));
const s=fs.readFileSync(p,'utf8'),code=s.slice(s.indexOf('  async function bossDone(view)'),s.indexOf('  // ---- development build only')).trim();
function setup({rematch,won}){
 const order=[], scheduled=[], checkpoints=[];
 const store={game:()=>({})}, ui={root:{remove(){ order.push('hide-goal');}}};
 const view={careerEntry:{species:'lion'},match:{result:{winner:won?'lion':'rabbit'}}};
 const state={id:'brick',rematch,ended:false,profileId:'player',view,ctx:{store},ui,restore(){order.push('remove-art');}};
 let complete,owner=true;
 const scope={run:state,window:{app:{engine:{arena:{fightView:view}}},gotrBoot:{checkpoint(kind){checkpoints.push(kind);}},StoryScenes:{play(){order.push('film');}}},A:()=>({bossWon:()=>false}),markVictoryFilm(){},careerAction(){order.push('save-called');return new Promise(r=>{complete=r});},currentBout(r){return owner&&r===state;},toast(){},W:()=>({}),bossVerdict(){},stamp(){},pendingAfter:false,BOSS:{brick:{chapter:1}},chapterOfId:()=>1,BOSS_SCENE:{brick:['intro','outro']},pinOf:()=>0,afterBeat(_id,options){order.push(options.inGym?'gym-verdict':'verdict');},brickStreet(){order.push('city');},lsSet(){},restoreCast(r){r.restore?.();r.restore=null;},setTimeout(fn,ms){scheduled.push({fn,ms})}};
 vm.createContext(scope);vm.runInContext(code,scope);
 const lifecycle=scope.bossDone(view);
 return {order,checkpoints,lifecycle,commit(){complete({ok:true});},stale(){owner=false;},runTimer(ms){const t=scheduled.find(t=>t.ms===ms);assert(t);t.fn();}};
}
(async()=>{
 const loss=setup({rematch:true,won:false});
 assert(!loss.order.includes('remove-art'),'rematch result must retain Brick while save is pending');
 loss.commit();await loss.lifecycle;loss.runTimer(1200);
 assert.deepEqual(loss.order,['hide-goal','save-called','gym-verdict'],'loss stays in gym, with original Brick art mounted for retry/exit');
 assert.deepEqual(loss.checkpoints,['brick-rematch'],'same-tab reload keeps the retry checkpoint when the loss verdict opens');
 const win=setup({rematch:true,won:true});
 assert(!win.order.includes('remove-art'));win.commit();await win.lifecycle;
 assert(!win.order.includes('remove-art'));win.runTimer(600);
 assert.deepEqual(win.order,['hide-goal','save-called','remove-art','film'],'result retains Brick and detaches before film borrows cached rig');
 assert.deepEqual(win.checkpoints,['brick'],'the established victory recovery checkpoint is unchanged');
 const staleLoss=setup({rematch:true,won:false});staleLoss.commit();await staleLoss.lifecycle;staleLoss.stale();staleLoss.runTimer(1200);
 assert.deepEqual(staleLoss.checkpoints,[],'a loss timer cannot claim a former bout after departure');
 const stale=setup({rematch:true,won:true});stale.commit();await stale.lifecycle;stale.stale();stale.runTimer(600);
 assert.deepEqual(stale.order,['hide-goal','save-called'],'former owner of view cannot detach or replay after player leaves');
 const old=setup({rematch:false,won:false});assert(old.order.includes('remove-art'),'nonrematch behavior unchanged');old.commit();await old.lifecycle;old.runTimer(1200);
 assert(old.order.includes('city'));console.log('PASS actual bossDone source: keep Brick through pending save + verdict, retain on loss, detach on win before film, stale owner ignored, existing nonrematch behavior retained.');
})().catch(e=>{console.error(e);process.exitCode=1});
