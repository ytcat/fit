'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const src=fs.readFileSync(path.join(root,'adventure/oldtown.js'),'utf8');
const body=src.slice(src.indexOf('  function before(ctx, id, o = {})'),src.indexOf('  // Records a story event'));
async function trial({how={},result,stale=false,staleAfter=false,arenaFails=0}){
 let listener,profile='p',pending,stage={}, calls={runs:[],marks:[],briefings:[],paints:0};
 const ctx={store:{current:()=>({id:profile}),game:()=>({})}},
 s={id:'night_shadow',title:'Night Shadowboxing',scene:'dream_night_training',chapter:1},
 S={sceneIds:[s.scene],play(_,o){listener=o.onDone}},
 W={StoryScenes:S,app:{engine:{stage}}};
 const sandbox={window:W,closeBeat(){},HOW:how,chainLine:()=>null,SF:()=>({find:()=>s,playable:()=>true,doneOf:()=>false,firstBrick:()=>null}),
 devMode:()=>false,A:()=>({blockedByGymShift:()=>false}),walkGate:()=>false,DEFS:{night_shadow:{kind:'training'}},
 rg:()=>({store:ctx.store}),seen:()=>false,chapterEntry:()=>null,mark:x=>calls.marks.push(x),
 coverWhile:async fn=>fn(),launch:async(_,id,o)=>{calls.runs.push({id,stayAtVenue:o.stayAtVenue,profile});return calls.runs.length>arenaFails;},
 FWalk:()=>({playing:false}),said:()=>[{text:'Back to basics. One punch at a time.'}],FW:()=>({go:'Start',back:'Back'}),
 beatHost:()=>stage,beat:o=>{calls.briefings.push({lines:o.lines,inGym:o.inGym,prompt:o.gymPrompt});pending=o.buttons[0][1];},
 kickerOf:()=>'',T:x=>x,goalLine:()=>'',standLine:()=>'',arenaPaint:async()=>{calls.paints++;},run:null};
 const before=vm.runInNewContext(body+';before',sandbox);
 before(ctx,s.id,{walked:true,chapterShown:true});
 if(stale)profile='q';
 listener(result);await new Promise(r=>setImmediate(r));
 const initial=JSON.parse(JSON.stringify(calls));
 if(staleAfter)profile='q';
 if(pending){await pending();await new Promise(r=>setImmediate(r));}
 const next=JSON.parse(JSON.stringify(calls));
 if(arenaFails&&pending){await pending();await new Promise(r=>setImmediate(r));}
 return{initial,next,final:JSON.parse(JSON.stringify(calls))};
}
(async()=>{
 const failure={error:'renderer failure',skipped:true};
 const f=await trial({result:failure});
 if(baseline){assert.equal(f.initial.runs.length,1);assert.equal(f.initial.briefings.length,0);assert.deepEqual(f.initial.marks,[]);console.log('REPRODUCED: Night Shadow starts after failed story film, with no briefing');return;}
 assert.equal(f.initial.runs.length,0);assert.deepEqual(f.initial.marks,[]);assert.deepEqual(f.initial.briefings,[{lines:[{text:'Back to basics. One punch at a time.'}],inGym:true,prompt:'night_shadow'}]);
 assert.deepEqual(f.next.runs,[{id:'night_shadow',stayAtVenue:true,profile:'p'}]);
 const retry=await trial({result:failure,arenaFails:1});assert.equal(retry.next.briefings.length,2);assert.equal(retry.final.runs.length,2);assert.deepEqual(retry.final.runs.map(r=>r.stayAtVenue),[true,true]);
 for(const result of [{skipped:true},{skipped:false}]){
  const ok=await trial({result});assert.equal(ok.initial.briefings.length,0);assert.equal(ok.initial.runs.length,1);assert.deepEqual(ok.initial.marks,['dream_night_training']);
 }
 for(const r of [{result:failure,stale:true},{result:{...failure,replaced:true}}]){const x=await trial(r);assert.equal(x.initial.runs.length,0);assert.equal(x.initial.briefings.length,0);}
 // With its how-to card (what the pads will call) a film that played is followed by that card, and one tap starts the drill once.
 {const x=await trial({result:{skipped:false},how:{night_shadow:'One call at a time.'}});assert.equal(x.initial.briefings.length,1);assert.equal(x.initial.runs.length,0);assert.deepEqual(x.initial.marks,['dream_night_training']);assert.deepEqual(x.next.runs,[{id:'night_shadow',stayAtVenue:true,profile:'p'}]);assert.equal(x.next.briefings.length,1);}
 const staleAfter=await trial({result:failure,staleAfter:true});assert.equal(staleAfter.initial.briefings.length,1);assert.equal(staleAfter.next.runs.length,0);
 console.log('PASS: exact Night Shadow failed-film fallback, same-venue retry, normal Skip, stale ownership');
})().catch(e=>{console.error(e);process.exitCode=1});
