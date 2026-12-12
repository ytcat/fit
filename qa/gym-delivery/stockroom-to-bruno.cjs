'use strict';
const assert=require('node:assert/strict');
const A=require('../../adventure-progress.js');

// Called after the real 24-carton touch run, using the same disposable save.
// Only the hall renderer and training clock are shortened; punches are scored
// through the normal input and career paths, never by writing a passing score.
async function check(p,errors){
  const wait=(fn,arg=null,timeout=65000)=>p.waitForFunction(fn,arg,{polling:80,timeout});
  const read=()=>p.evaluate(()=>{
    const store=ringfighterGame.store,m=store.game();
    return {
      id:store.current().id,coins:store.wallet().coins,
      pairs:m.adventure.missions.clean_gym.value,
      wage:m.ledger.filter(t=>t.rule==='job-pay-v1').length,
      shadow:m.adventure.missions.night_shadow?.plays??0,
      bag:m.adventure.missions.night_bag?.plays??0,
      step:StoryFlow.state(m,1).current?.id,
      maps:window.stockroomRouteMaps
    };
  });
  await p.evaluate(()=>{
    app.engine.renderer.render=()=>{};
    app.engine.renderer.compile=()=>{};
    window.stockroomRouteMaps=0;
    const render=AdventureUI.render;
    AdventureUI.render=function(...args){window.stockroomRouteMaps++;return render.apply(this,args);};
  });
  const original=await read();
  assert.equal(original.wage,1);
  assert.equal(original.step,'night_shadow');
  const skip=()=>p.locator('dialog.dream-scene[open] .dream-skip:visible').first().tap({timeout:40000});
  const punches=async id=>{
    const target=A.missions.find(m=>m.id===id).thresholds[0];
    await wait(id=>AdventureOldTown.run?.id===id&&!!AdventureOldTown.run.session,id);
    let serial=0, score=0;
    for(let attempt=0;score<target&&attempt<target*3;attempt++){
      const cue=await wait(({id,serial})=>{
        const run=AdventureOldTown.run,v=run?.caller?.view();
        if(run?.id!==id||!v?.seq||v.calls<=serial)return;
        const move=v.seq[0], chip=document.querySelector('.adv-call-now');
        if(!['jab','cross','hook','uppercut'].includes(move)||!chip?.classList.contains('adv-call-'+move)||chip.classList.contains('adv-call-done'))return;
        return {serial:v.calls,move};
      },{id,serial},6500);
      const chosen=await cue.jsonValue();
      await cue.dispose();
      await p.locator('.fighter-pad[data-split=true] [data-pad="'+chosen.move+'"]').tap({timeout:4500});
      const result=await wait(({id,prior,serial})=>{
        const run=AdventureOldTown.run,v=run?.caller?.view();
        if(run?.id===id&&v&&(v.value>prior||v.calls>serial||v.flash&&!v.seq))return {score:v.value};
      },{id,prior:score,serial:chosen.serial},5000);
      score=(await result.jsonValue()).score;
      await result.dispose();
      serial=chosen.serial;
    }
    assert.ok(score>=target,id+' scored '+score+' of '+target+' through actual taps');
    await p.evaluate(()=>app.engine.career.finish());
    return score;
  };
  await skip();
  const shadow=await punches('night_shadow'),bag=await punches('night_bag');
  await wait(()=>StoryScenes.playing==='dream_bag_break');
  await skip();
  await wait(()=>StoryScenes.playing==='dream_apology');
  const final=await read();
  assert.equal(final.id,original.id);
  assert.equal(final.pairs,original.pairs);
  assert.equal(final.wage,1);
  assert.equal(final.shadow,1);
  assert.equal(final.bag,1);
  assert.equal(final.step,'dream_apology');
  assert.equal(final.maps,0);
  assert.deepEqual(errors,[]);
  console.log('PASS same profile: cartons → night shadow → old bag → Bruno',JSON.stringify({shadow,bag,wages:final.wage,maps:final.maps}));
}
module.exports={check};
