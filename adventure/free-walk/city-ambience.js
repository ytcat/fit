/* Original, synthesized Gloryland soundscapes. No media download, new context,
 * or sampler work before an unlocked, audible street is ready to walk. */
(() => {
  'use strict';

  const RATE = 12000, SECONDS = 20, TAU = Math.PI * 2;
  const BEDS = Object.freeze({
    'street-day':  { seed:451, gust:.34, traffic:.69, surf:0,  fair:0, calls:[2.2, 7.6, 15.7] },
    'street-night':{ seed:677, gust:.24, traffic:.31, surf:0,  fair:0, calls:[4.1, 11.4, 16.8] },
    'fair-day':    { seed:209, gust:.38, traffic:.08, surf:0,  fair:1, calls:[1.3, 9.2, 16.4] },
    'fair-night':  { seed:217, gust:.33, traffic:.06, surf:0,  fair:1, calls:[3.2, 8.4, 14.9] },
    'coast-day':   { seed:719, gust:.30, traffic:.05, surf:1,  fair:0, calls:[3.5, 10.2, 17.4] },
    'coast-night': { seed:753, gust:.26, traffic:.03, surf:.8, fair:0, calls:[] }
  });

  function bedFor(district, night) {
    const area = district === 'fair' ? 'fair' : ['docks','cove','fort'].includes(district) ? 'coast' : 'street';
    return area + (night ? '-night' : '-day');
  }

  function synthesize(key) {
    const cfg = BEDS[key];
    if (!cfg) throw new RangeError('Unknown Gloryland soundscape');
    const samples = new Float32Array(RATE * SECONDS);
    const night = key.endsWith('-night');
    let seed = cfg.seed, wind = 0, swell = 0, grit = 0, room = 0, engine = 0;
    let gust=0, pass=0, surf=0, crowd=0, mech=0, drift=0;
    const W=4096, mask=W-1, sine = new Float32Array(W);
    for (let i=0;i<W;i++) sine[i]=Math.sin(TAU*i/W);
    for (let i = 0; i < samples.length; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const noise = (seed >>> 0) / 2147483648 - 1;
      wind += .065 * (noise - wind);
      swell += .011 * (noise - swell);
      grit += .30 * (noise - grit);
      room += .21 * (grit - room);
      engine += .033 * (room - engine);
      // Only the slowly moving envelopes update every 1.33 ms. Table lookup
      // avoids evaluating several trig functions per audio sample on phones.
      if (!(i & 15)) {
        const t=i/RATE;
        gust = .64 + .21 * Math.cos(TAU*t/10) + .14 * Math.sin(TAU*t/5);
        pass = .02 + .98 * (.5 + .5*Math.cos(TAU*(t+1.1)/10)) ** 4;
        surf = (.5 + .5*Math.sin(TAU*t/5 + .39*Math.sin(TAU*t/10))) ** 2;
        crowd = .43 + .17*Math.cos(TAU*t/.8) + .16*Math.sin(TAU*t/1.25);
        mech = .028 + .012*Math.sin(TAU*t/4);
        drift = 5 * Math.sin(TAU*t/10) * W;
      }
      const surfFoam = (grit-room)*.31 + (wind-swell)*.39 + swell*.9;
      let tone = cfg.gust*gust*(.64*wind + .5*swell)
        + cfg.traffic*pass*(1.18*engine + .062*sine[(i*70*W/RATE+drift)&mask])
        + cfg.surf*(.13 + .68*surf)*surfFoam;
      // A muffled rotating fair mechanism and distant non-verbal crowd texture.
      if (cfg.fair) tone += .28*(room-engine)*crowd + .19*engine + mech*sine[(i*94*W/RATE)&mask];
      const edge = Math.min(1, i/(RATE*.12), (samples.length-1-i)/(RATE*.12));
      samples[i] = tone * edge;
    }
    // Sparse, shaped events, synthesized offline into the same buffer.
    for (const [index, at] of cfg.calls.entries()) {
      const coast = cfg.surf > .5;
      const repeat = cfg.fair ? 2 : coast || night ? 2 : 3;
      for (let chirp = 0; chirp < repeat; chirp++) {
        const span = cfg.fair ? .25 : coast ? .29 : night ? .09 : .115 + chirp*.028;
        const start = Math.round((at + chirp*(span+.058)) * RATE);
        const n = Math.round(span * RATE);
        for (let i = 0; i < n; i++) {
          const t = i/RATE, q = i/n;
          const f = cfg.fair ? 537 + chirp*177 + index*24 : coast ? 1070 + index*82 : night ? 2560+index*201 : 1530 + chirp*365 + index*114;
          const bend = cfg.fair ? -92 : coast ? -810 : night ? 40 : 1550 - chirp*425;
          const event = Math.sin(Math.PI*q) ** 2;
          const phase = TAU*(f*t + bend*t*t*.5 + (coast ? 7 : .9)*Math.sin(TAU*4*t));
          const level = cfg.fair ? .04 : coast ? .078 : night ? .027 : .065;
          samples[start+i] += level*event*(.80*Math.sin(phase)+.20*Math.sin(2.01*phase));
        }
      }
    }
    return samples;
  }

  // Tight double transient: soft boot heel followed by sole, shaped to
  // avoid a click, heavy punch, or toy-like pitched beep. Original PCM.
  function stepSample(right) {
    const y=new Float32Array(1728);
    let seed=right ? 131 : 71, low=0, mid=0;
    const env=(t,a,b)=>t<=0 ? 0 : (1-Math.exp(-t*a))*Math.exp(-t*b);
    for (let i=0;i<y.length;i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const n=(seed>>>0)/2147483648-1, t=i/RATE;
      low += .081*(n-low); mid += .25*(n-mid);
      const heel=env(t,210,38), sole=env(t-.032,290,48);
      const weight=Math.sin(TAU*((right ? 139:151)*t+.25*(1-Math.exp(-35*t))));
      y[i]=(.66*low + .25*(mid-low) + .10*weight)*heel
        + (.62*low + .28*mid)*sole;
      y[i]*=Math.min(1,(y.length-1-i)/120);
    }
    return y;
  }

  function createMixer({ engine, visible, channel=null, generate=synthesize }) {
    let focus = true, node = null, previous = null, context = null;
    let active = null, owned = false, cache = new Map(), pending = null;
    let stepCache = new Map(), lastStep = -Infinity;
    const steps=new Set();
    function release(voice, fade=0) {
      if (!voice) return;
      const {source,gain,ctx} = voice;
      try {
        const at = ctx.currentTime;
        if (fade && ctx.state === 'running') {
          // Safari does not always implement cancelAndHoldAtTime.
          const val = gain.gain.value;
          gain.gain.cancelScheduledValues(at);
          gain.gain.setValueAtTime(val,at);
          gain.gain.linearRampToValueAtTime(0,at+fade);
          source.stop(at+fade+.02);
        } else { source.stop(); source.disconnect(); gain.disconnect(); }
      } catch { /* already stopped / interrupted */ }
    }
    function silence(fade=0, keepSteps=false) {
      if (!keepSteps) { for(const step of steps) release(step); steps.clear(); }
      if (!node && !previous) return;
      release(previous);
      previous = fade ? node : null;
      release(node,fade); node = null;
    }
    function claim() {
      const a=engine();
      if (!active || !focus || !visible() || !a?.unlocked || a.muted) return;
      if (!owned) {
        owned=true;
        try { channel?.postMessage('street-audio-claim'); } catch { /* tab shutdown */ }
      }
    }
    if (channel) channel.onmessage = e => {
      if (e.data !== 'street-audio-claim') return;
      owned=false;
      silence();
    };
    function sync(state) {
      const a=engine(), ctx=a?.ctx;
      if (state !== active && !active && state && focus && visible()) {
        // The normal opener is a real tap. No claim or work for muted/unlocked=false.
        active=state; if (a?.unlocked && !a.muted) claim();
      } else active=state;
      if (!state) { silence(); owned=false; return; }
      if (ctx !== context) { silence(); context=ctx; cache=new Map(); stepCache=new Map(); lastStep=-Infinity; pending=null; }
      if (!ctx || !a.unlocked || ctx.state !== 'running' || a.muted || !visible() || !focus || !owned) {
        silence(); return;
      }
      if (node?.key === state) return;
      try {
        let buffer=cache.get(state);
        if (!buffer) {
          if (pending) return;
          const addBuffer = data => {
            if (!data || ctx!==context || ctx.state==='closed') return null;
            const next=ctx.createBuffer(1,data.length,RATE);
            next.getChannelData(0).set(data);
            if (cache.size >= 2) cache.delete(cache.keys().next().value);
            cache.set(state,next);
            return next;
          };
          const result=generate(state);
          if (typeof result?.then === 'function') {
            const job=pending={ctx,state};
            result.then(data=>{
              if (pending===job) { addBuffer(data); pending=null; }
            }).catch(()=>{
              if (pending===job) { pending=null; owned=false; silence(); }
            });
            return;
          }
          buffer=addBuffer(result);
          if (!buffer) return;
        }
        const source=ctx.createBufferSource(), gain=ctx.createGain(), at=ctx.currentTime;
        source.buffer=buffer; source.loop=true;
        gain.gain.setValueAtTime(0,at);
        gain.gain.linearRampToValueAtTime(state.startsWith('coast') ? .24 : .22,at+.42);
        source.connect(gain); gain.connect(ctx.destination);
        source.onended=() => { source.disconnect(); gain.disconnect(); };
        source.start(at, 0);
        silence(.38,true); node={ source, gain, key:state, ctx };
      } catch {
        // Optional audio can never stall street startup, rendering, or save recovery.
        silence();
        owned=false;
      }
    }
    function footfall(side, speed) {
      const a=engine(),ctx=a?.ctx;
      if (!node || !owned || !focus || !visible() || !a?.unlocked || a.muted || ctx!==context
          || ctx?.state!=='running' || speed<=.32 || ctx.currentTime-lastStep<.11 || steps.size>=2) return false;
      try {
        const right=side==='R', at=ctx.currentTime;
        let buffer=stepCache.get(right);
        if(!buffer) {
          const data=stepSample(right);
          buffer=ctx.createBuffer(1,data.length,RATE);
          buffer.getChannelData(0).set(data);
          stepCache.set(right,buffer);
        }
        const source=ctx.createBufferSource(),gain=ctx.createGain();
        source.buffer=buffer;
        gain.gain.setValueAtTime(Math.min(.28,.14+speed*.019),at);
        source.connect(gain);gain.connect(ctx.destination);
        const voice={source,gain,ctx};
        source.onended=()=>{steps.delete(voice);source.disconnect();gain.disconnect();};
        source.start(at);steps.add(voice);lastStep=at;
        return true;
      } catch { return false; }
    }
    return Object.freeze({
      sync, claim, footfall,
      focus(value) {
        focus=value;
        if (!value) { owned=false; silence(); }
        else claim();
      },
      snapshot: () => ({ bed:node?.key || null, cached:cache.size, owned, stepVoices:steps.size })
    });
  }

  // Same-origin classic worker reuses the small JavaScript source, but does
  // the 240k-sample synthesis off the main thread. Transfer ownership instead
  // of cloning PCM. An unsupported worker silently disables only this feature.
  if (typeof document === 'undefined') {
    self.onmessage = ({data:key}) => {
      const data=synthesize(key);
      self.postMessage(data,[data.buffer]);
    };
    return;
  }
  let channel=null;
  try { if (window.BroadcastChannel) channel = new window.BroadcastChannel('gotr-street-ambience-v1'); } catch { /* optional */ }
  const workerURL=document.currentScript?.src;
  let worker, generation=Promise.resolve();
  function queue(key) {
    const next=generation.catch(()=>{}).then(()=>generate(key));
    generation=next;return next;
  }
  const generate=key=>new Promise((resolve,reject)=>{
    if (!window.Worker || !workerURL) { reject(new Error('Ambient worker unavailable')); return; }
    worker ||= new window.Worker(workerURL);
    worker.onmessage = event => { worker.onmessage=null; resolve(event.data); };
    worker.onerror = err => { worker.terminate(); worker=null; reject(err); };
    worker.postMessage(key);
  });
  const mixer=createMixer({engine:()=>window.app?.audio,visible:()=>!document.hidden,channel,generate:queue});
  // pointerup/touchend match the shared engine; do not unlock another AudioContext here.
  for (const event of ['pointerup','touchend','keydown']) {
    window.addEventListener(event,e=>{ if (e.isTrusted) mixer.claim(); },{passive:true});
  }
  window.addEventListener('blur',()=>mixer.focus(false));
  window.addEventListener('focus',()=>mixer.focus(true));
  window.addEventListener('pagehide',()=>mixer.focus(false));
  window.addEventListener('pageshow',()=>mixer.focus(true));
  document.addEventListener('visibilitychange',()=>mixer.focus(!document.hidden));

  window.CityAmbience=Object.freeze({RATE, bedFor, synthesize, stepSample, createMixer, mixer});
})();
