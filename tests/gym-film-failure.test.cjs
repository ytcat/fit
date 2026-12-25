'use strict';
// Exact extracted playFilm handoff, controlled callback and store owner.
// Full browser test separately exercises the real StorySets failure and native UI.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const content=fs.readFileSync(path.join(root,'adventure/oldtown.js'),'utf8');
const segment=content.slice(content.indexOf('  function playFilm(ctx, id)'),content.indexOf('  // The cut ends at the bus stop'));
async function trial({result,staleBefore=false,staleAfter=false,id='dream_gym_talk',fresh=true}){
 const calls={records:[],advanced:[],dialogs:[],checkpoints:[],marks:[]};let listener,confirm,profile='p';
 const window={StoryScenes:{sceneIds:[id],play(_,opts){listener=opts.onDone}},gotrBoot:{checkpoint:x=>calls.checkpoints.push(x)}};
 const ctx={store:{game:()=>({}),current:()=>({id:profile})}};
 const context={window,DEFS:{[id]:{scene:id}},SF:()=>({find:()=>({}),doneOf:()=>!fresh,firstBrick:()=>null}),rg:()=>({close(){}}),FWalk:()=>({available:()=>true}),mark:x=>calls.marks.push(x),coverWhile:async fn=>fn(),recordStory:async(_,step)=>{calls.records.push({profile,step});return{ok:true}},filmDone:async(_,step)=>calls.advanced.push({profile,step}),chapterTitle:()=>'title',said:(_,kind)=>[{text:kind}],conversation:(_g,_s,pages,d,o)=>{calls.dialogs.push({pages,inGym:o.inGym});confirm=d},T:x=>x,L:x=>x};
 const play=vm.runInNewContext(segment+'; playFilm',context);
 play(ctx,id);if(staleBefore)profile='q';
 listener(result);await new Promise(resolve=>setImmediate(resolve));
 const before=JSON.parse(JSON.stringify(calls));
 if(staleAfter)profile='q';
 if(confirm){await confirm();await new Promise(resolve=>setImmediate(resolve));}
 return {before,after:JSON.parse(JSON.stringify(calls))};
}
(async()=>{
 const failure={skipped:true,error:'renderer failure'};
 const r=await trial({result:failure});
 if(baseline){
  assert.deepEqual(r.before.records,[{profile:'p',step:'dream_gym_talk'}]);assert.deepEqual(r.before.advanced,[{profile:'p',step:'dream_gym_talk'}]);assert.equal(r.before.dialogs.length,0);
  const stale=await trial({result:failure,staleBefore:true});assert.deepEqual(stale.before.records,[{profile:'q',step:'dream_gym_talk'}]);console.log('REPRODUCED failed gym film auto-completion and stale profile handoff');return;
 }
 assert.deepEqual(r.before.records,[]);assert.deepEqual(r.before.advanced,[]);assert.deepEqual(r.before.checkpoints,[]);
 assert.deepEqual(r.before.dialogs,[{pages:[[{text:'intro'}],[{text:'outro'}]],inGym:true}]);
 assert.deepEqual(r.after.records,[{profile:'p',step:'dream_gym_talk'}]);assert.deepEqual(r.after.advanced,[{profile:'p',step:'dream_gym_talk'}]);assert.deepEqual(r.after.checkpoints,['first-brick-start']);
 for(const result of [{skipped:true},{skipped:false}]){
  const ok=await trial({result});assert.equal(ok.before.dialogs.length,0);assert.equal(ok.before.records.length,1);assert.equal(ok.before.advanced.length,1);
 }
 const replay=await trial({result:{skipped:true},fresh:false});assert.equal(replay.before.records.length,0);assert.equal(replay.before.advanced.length,1);
 for(const result of [{replaced:true,skipped:true,error:'superseded'},failure,{skipped:true}]){
  const stale=await trial({result,staleBefore:true});assert.equal(stale.before.records.length,0);assert.equal(stale.before.advanced.length,0);assert.equal(stale.before.dialogs.length,0);
 }
 const staleAfter=await trial({result:failure,staleAfter:true});assert.equal(staleAfter.before.dialogs.length,1);assert.equal(staleAfter.after.records.length,0);assert.equal(staleAfter.after.advanced.length,0);
 const apology=await trial({id:'dream_apology',result:failure});assert.equal(apology.before.dialogs.length,1);assert.equal(apology.before.dialogs[0].inGym,true);assert.equal(apology.after.records.length,1);
 console.log('PASS exact film handoff: failed gym portrait confirmation, intentional Skip/normal/replay, stale/replaced callbacks, existing apology fallback');
})().catch(e=>{console.error(e);process.exitCode=1});
