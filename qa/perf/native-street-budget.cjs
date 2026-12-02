'use strict';
const { chromium } = require('playwright');
const { serve } = require('../free-walk-city/serve.cjs');
const { CareerStore } = require('../../career-progress.js');
const assert = require('node:assert/strict');

(async () => {
  const server = await serve(), browser = await chromium.launch({
    executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader','--disable-dev-shm-usage'],
  });
  try {
    const errors = [];
    const ctx = await browser.newContext({
      viewport: { width: 393, height: 852 }, deviceScaleFactor: 3,
      isMobile: true, hasTouch: true, serviceWorkers: 'block',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    });
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message));
    p.on('crash', () => errors.push('renderer crashed'));
    const save = new Map();
    const store = new CareerStore({ getItem: k => save.get(k) ?? null, setItem: (k,v) => save.set(k,String(v)), removeItem: k => save.delete(k) });
    await store.withWrite(() => store.create('Disposable street performance'));
    assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
    await p.addInitScript(data => {
      // Safari offers no deviceMemory. This only exercises the budget policy in Chromium, not Safari's GPU.
      Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined, configurable: true });
      for (const [k,v] of data) if (localStorage.getItem(k) === null) localStorage.setItem(k,v);
      window.budgetSamples=[];
      addEventListener('pointerdown', e => { if(e.isTrusted) window.lastPointerAt=performance.now(); }, true);
    }, [...save]);
    await p.goto('http://127.0.0.1:'+server.address().port+'/' + (process.env.GOTR_QUERY || ''), {waitUntil:'domcontentloaded',timeout:80000});
    const wait = (fn, data=null) => p.waitForFunction(fn,data,{timeout:90000,polling:125});
    await wait(() => window.app?.engine?.coach?.anatomy && document.querySelector('.first-menu[open]'));
    await p.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
    const t0 = Date.now();
    await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
    await wait(() => window.FreeWalk?.qa.town && !document.querySelector('.free-walk .fw-fade.active'));
    const openMs = Date.now()-t0;
    const first = await p.evaluate(() => {
      const e=app.engine,t=FreeWalk.qa.town,r=e.renderer,c=r.domElement,s=FreeWalk.snapshot();
      const start=performance.now();
      let last=start;
      const frame=now=>{
        budgetSamples.push(now-last);last=now;
        if (now-start<4500) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      return {look:t.look(),townTier:t.tier,fill:c.width*c.height,canvas:[c.width,c.height],stats:r.info.render,mem:r.info.memory,heap:performance.memory?.usedJSHeapSize,start:s.s};
    });
    console.log('ready', JSON.stringify({openMs,first}));
    const wire=await ctx.newCDPSession(p);
    const dir=await p.evaluate(() => {
      const w=FreeWalk.snapshot(), t=FreeWalk.qa.town,gym=t.targets.bruno;
      for(const [dx,dy] of [[0,-1],[1,0],[-1,0],[0,1],[.707,-.707],[-.707,-.707]]){
        const yaw=w.yaw,vx=dx*Math.cos(yaw)+dy*Math.sin(yaw),vz=-dx*Math.sin(yaw)+dy*Math.cos(yaw);
        if(Array.from({length:16},(_,i)=>.25*(i+1)).every(d=>t.grid.allowed(w.s.x+vx*d,w.s.z+vz*d)&&Math.hypot(w.s.x+vx*d-gym.x,w.s.z+vz*d-gym.z)>6))return [dx,dy];
      }return [0,-1];
    });
    const rec=await p.locator('.fw-pad .fw-stick').boundingBox(), x=Math.round(rec.x+rec.width/2),y=Math.round(rec.y+rec.height/2);
    const a=Date.now();
    await wire.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    try{
      await wire.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.round(x+dir[0]*34),y:Math.round(y+dir[1]*34)}]});
      await wait(s=>{const w=FreeWalk.snapshot();return w&&Math.hypot(w.s.x-s.x,w.s.z-s.z)>.7;},first.start);
    } finally { await wire.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); }
    const touchMs=Date.now()-a;
    const preOverlay = await p.evaluate(() => {
      const r=app.engine.renderer,t=FreeWalk.qa.town,w=FreeWalk.snapshot(),a=budgetSamples.slice(1).sort((p,q)=>p-q);
      return {look:t.look(),stats:r.info.render,mem:r.info.memory,heap:performance.memory?.usedJSHeapSize,pos:w.s,touchSeen:!!window.lastPointerAt,frame:{n:a.length,p50:a[Math.floor(a.length*.5)],p90:a[Math.floor(a.length*.9)],max:a.at(-1)}};
    });
    await p.locator('.fw-exit').tap({timeout:35000});
    await wait(()=>FreeWalk.snapshot()?.mapOpen);
    await p.locator('.fw-city-map .adv-live-back').tap({timeout:35000});
    await wait(()=>!FreeWalk.snapshot()?.mapOpen);
    console.log('movement', JSON.stringify({touchMs, preOverlay}));
    const after = await p.evaluate(() => ({ contextLost:app.engine.renderer.getContext().isContextLost(),s:FreeWalk.snapshot().s, look:FreeWalk.qa.town.look() }));
    assert.ok(!after.contextLost);
    assert.equal(preOverlay.touchSeen,true);
    const location = ({x,z,ry}) => [x,z,ry];
    assert.deepEqual(location(preOverlay.pos),location(after.s),'Map must not move the saved walking position');
    assert.deepEqual(errors,[]);
    console.log('PASS', JSON.stringify({openMs,touchMs,first,preOverlay,after}));
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
