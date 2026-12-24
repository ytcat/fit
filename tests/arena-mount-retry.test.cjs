const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),src=html.slice(html.indexOf('      ensureTrainingBoxer(stillNeeded)'),html.indexOf('      useDefaultCoach()'));
async function scenario(){
 let mounts=0,coaches=0,arenas=0,fetches=0,events=[];const status={textContent:''};
 const env={console:{error(){},warn(){}},setTimeout,clearTimeout,AbortController,URLSearchParams,location:{search:'?shoulderSurface=v1'},document:{getElementById:()=>status},uiSay:x=>x,window:{dispatchEvent:e=>events.push(e.type)},CustomEvent:class{constructor(type){this.type=type}},fetch:async()=>{fetches++;return {ok:true,body:null,json:async()=>({body:{}})}},LionCoach:class{constructor(){coaches++;this.root={}}},CoachRoster:class{static preferred(){return 'lion'}},TrainingArena:class{constructor(){arenas++}setTarget(){if(++mounts===1)throw Error('controlled first arena mount failure')}}};
 const Engine=vm.runInNewContext('class Engine { constructor(){this.renderer={};this.targetMode="none"} useDefaultCoach(){} '+src+'}; Engine',env);
 const e=new Engine(),first=await e.ensureTrainingBoxer();assert.equal(first,false);assert.equal(e.loadError,true);assert(e.coach&&e.arena);
 const second=await e.ensureTrainingBoxer();console.log({first,second,mounts,coaches,arenas,fetches,events,ready:e.trainingBoxerReady});
 if(baseline){assert.equal(second,true);assert.equal(mounts,1);assert.equal(events.filter(s=>s==='shadowbox-ready').length,0);console.log('REPRODUCED false ready on second attempt');return}
 assert.equal(second,true);assert.equal(mounts,2);assert.equal(coaches,1);assert.equal(arenas,1);assert.equal(fetches,3);assert.equal(events.filter(s=>s==='shadowbox-ready').length,1);assert.equal(e.trainingBoxerReady,true);assert.equal(await e.ensureTrainingBoxer(),true);assert.equal(mounts,2);
 // Closing demand before a retry must not mark the incomplete pair ready.
 const e2=new Engine();e2.coach={};e2.arena={setTarget(){mounts++}};e2.trainingBoxerReady=false;assert.equal(await e2.ensureTrainingBoxer(()=>false),false);assert.equal(e2.trainingBoxerReady,false);assert.equal(await e2.ensureTrainingBoxer(()=>true),true);
 console.log('PASS reattempts exact same arena, no extra asset download; abandonment never falsely ready');
}
scenario().catch(e=>{console.error(e);process.exitCode=1});
