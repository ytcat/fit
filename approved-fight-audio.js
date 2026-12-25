/* Approved recordings for Glory of the Ring (referee "Fight!" in English and Russian). No gameplay changes. */
(() => {
  'use strict';
  // Names are intentionally stable; unapproved sounds are never substituted.
  const paths = Object.freeze({
    // Ogg Opus first; the AAC copy of the same recording for browsers that cannot decode Opus (older iOS Safari)
    'referee-fight-en': ['./assets/audio/approved/referee-fight-en-v2.opus', './assets/audio/approved/referee-fight-en-v2.m4a'],
    'referee-fight-ru': ['./assets/audio/approved/referee-fight-ru-v2.opus', './assets/audio/approved/referee-fight-ru-v2.m4a'],
    'fang-victory-crowd': ['./assets/audio/approved/fang-victory-crowd.opus', './assets/audio/approved/fang-victory-crowd.m4a']
    // Fang uses the approved Bansemer recording. Other bouts keep their previous audio.
  });
  // Separate each audio owner's operations even if another owner shares its AudioContext.
  // A fetch/decode cannot be canceled by replacing audio.ctx, so test identity before
  // advancing to AAC or writing, and only clear the slot that owns this operation.
  const owners=new WeakMap();
  const entries=Object.entries(paths);
  function preload(audio) {
    if(!audio||audio.muted)return Promise.resolve(false);
    const ctx=audio.ctx,samples=audio.samples; // the app already created these; do not unlock here
    if(!ctx||ctx.state==='closed'||!samples||typeof ctx.decodeAudioData!=='function')return Promise.resolve(false);
    let contexts=owners.get(audio);
    if(!contexts)owners.set(audio,contexts=new WeakMap());
    let state=contexts.get(ctx);
    if(!state||state.samples!==samples)contexts.set(ctx,state={samples,tried:new Set(),pending:null});
    if(state.pending)return state.pending;
    const missing=entries.filter(([key])=>!samples.has('approved:'+key));
    if(!missing.length)return Promise.resolve(true);
    const current=()=> audio.ctx===ctx&&audio.samples===samples&&!audio.muted&&ctx.state!=='closed'&&contexts.get(ctx)===state;
    const operation=Promise.all(missing.map(async ([key,urls])=>{
      const sample='approved:'+key;
      for(const url of urls){
        if(!current()||samples.has(sample))return;
        try{
          // First use keeps the normal cache. A miss must not stick to a stale
          // HTTP error response when the network returns (offline pack is unchanged).
          const cache=state.tried.has(url)?'reload':'force-cache';
          state.tried.add(url);
          const response=await fetch(url,{cache});
          if(!current())return;
          if(!response.ok)continue;
          const file=await response.arrayBuffer();
          if(!current())return;
          const decoded=await new Promise((ok,bad)=>{const p=ctx.decodeAudioData(file,ok,bad);if(p?.then)p.then(ok,bad);});
          if(current()&&!samples.has(sample))samples.set(sample,decoded);
          return;
        }catch(_) { /* AAC is the same approved recording, never a replacement sound. */ }
      }
    })).then(()=>current()&&entries.every(([key])=>samples.has('approved:'+key))).finally(()=>{
      if(state.pending===operation)state.pending=null;
    });
    state.pending=operation;
    return operation;
  }
  function play(audio,key,volume) {
    if(!audio || audio.muted || !audio.samples?.has('approved:'+key))return false;
    return !!audio.playSample('approved:'+key,volume,1);
  }
  // Returns true only when an approved sample actually played.
  // Hebrew has no voice on purpose (no freely licensed recording exists): the ring bell sounds
  // (fight-ui.js) and fight-presentation.js writes the word on the picture. Nothing takes its place.
  function handle(event,app) {
    if(!event||!app||app.audio?.muted)return false;
    const audio=app.audio,lang=app.lang;
    if(event.type==='bell'&&event.kind==='start'){
      const command=lang==='ru'?'referee-fight-ru':lang==='en'?'referee-fight-en':null;
      return command?play(audio,command,.72):false;
    }
    if(event.type==='bell'||event.type==='final-bell')return play(audio,'boxing-bell',.48);
    if(event.type==='announcement'&&event.result?.stoppage==='KO')return play(audio,'knockout-crowd',.68);
    return false;
  }
  // The authored street bout has no ring bell. Consume the victory events
  // even on mute/offline rather than falling back to the rejected clap loop.
  const fangBout = (view,run) => !!view&&run?.id==='market_robber'&&run.view===view;
  const fangWon = (view,run,result) => fangBout(view,run)&&!!result?.winner&&result.winner===view.careerEntry?.species;
  const fangAnnouncements=new WeakSet();
  function handleFang(event,app,view,run) {
    if(!fangWon(view,run,event?.result))return false;
    if(event.type==='final-bell')return true;
    if(event.type!=='announcement')return false;
    if(!fangAnnouncements.has(view)){
      fangAnnouncements.add(view);
      play(app?.audio,'fang-victory-crowd',.74);
    }
    return true;
  }
  function impact(audio){return play(audio,'glove-impact',.36);}
  window.ApprovedFightAudio=Object.freeze({preload,handle,handleFang,fangBout,impact,paths});
})();