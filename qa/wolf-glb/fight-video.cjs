// The real market street fight against Fang (AdventureOldTown.storyFightStart 'market_robber'), frame by frame on a stepped clock: the fight's own AI drives
// Fang, the player's lion follows a fixed script (punches, a held guard), so two runs with the same script play the same fight. Each frame: the fight camera
// and a fixed side camera, plus a trace (Fang's model bones and the game rig's joints, the fight state).
// [OLD=1] [SECS=16] [FPS=24] [SCRIPT=t:move,...] [KD=7.2] [PROBE=1] node qa/wolf-glb/fight-video.cjs <out dir>   -> g###.jpg (fight camera), s###.jpg (side camera), trace.json
// OLD=1 sets window.__fangBoxOff (the rig-copy Fang). KD: from that fight time Fang's stun is raised so the next clean head hit knocks him down. PLAN=t:move/target,...: Fang's next phrases from then. PROBE=1: trace only.
const { chromium, devices } = require('playwright'), fs = require('fs'), path = require('path');
const [out = '/tmp/fang-fight'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const PLAN = (process.env.PLAN || '13.6:uppercut/body,rear_hook/head,hook/head,jab/head,cross/body,hook/head').split(':'), SECS = +(process.env.SECS || 16), FPS = +(process.env.FPS || 24), KD = +(process.env.KD || 7.2), PROBE = !!process.env.PROBE, SEED = +(process.env.SEED || 74);
const SCRIPT = (process.env.SCRIPT || '0.6:jab,1.5:cross,2.6:jab,3.3:hook,4.4:guard,5.6:jab,6.3:cross,7.4:jab,8.1:cross,8.9:hook,14.6:jab,15.3:cross,16.4:hook,17.4:guard,18.8:jab,19.5:uppercut')
  .split(',').map(s => { const [t, move] = s.split(':'); return { t: +t, move }; });
(async () => {
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: PROBE ? { width: 201, height: 345 } : { width: 402, height: 690 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent }), errors = [];
  p.setDefaultTimeout(900000); p.on('crash', () => console.log('PAGE CRASH')); p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 600)));
  await p.addInitScript(old => { try { localStorage.setItem('gotr.adv.nointro', '1'); } catch { } if (old) window.__fangBoxOff = true; window.__tok = 0; }, !!process.env.OLD);
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForFunction(() => window.ringfighterGame && app.engine.coach?.anatomy && window.AdventureOldTown && window.StoryCast?.market);
  await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (!app.engine.career.store.current()) app.engine.career.store.create('Fang QA'); app.engine.qualityLock = 6; app.engine.updateQuality(0);
    setInterval(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()), 400); });
  console.log('model', await p.evaluate(() => FangModel.ready(180000)));
  console.log('start', JSON.stringify(await p.evaluate(async seed => { const rg = window.ringfighterGame; try { rg.close?.(); } catch { }
    const ctx = { store: rg.store, startTraining: rg.startTraining, startFight: o => rg.startFight({ ...o, seed }), change: async a => { const r = await (rg.store.actionAsync?.(a) ?? rg.store.gameAction(a)); if (r.ok) rg.apply?.(); return r.ok; } };
    const ok = await AdventureOldTown.storyFightStart(ctx, 'market_robber'); const a = app.engine.arena; return { ok, opponent: a?.rabbit?.character, wear: a?.rabbit?.castWear, model: !!a?.rabbit?.fangModel, phase: a?.fightView?.match?.phase, player: a?.fightView?.match?.playerActor }; }, SEED)));
  // the stepped clock: every drawn frame that holds a token advances the game by 1/FPS; frames without one advance nothing
  await p.evaluate(fps => { const e = app.engine; e.framePace = () => window.__tok > 0 ? (window.__tok--, 1 / fps) : 0; e.cameraDirector?.skipIntro?.(); window.__fangClock = 0; }, FPS);
  const step = n => p.evaluate(async ([n, fps]) => { for (let i = 0; i < n; i++) { window.__tok = 1; window.__fangClock += 1 / fps; const f0 = app.engine.renderer.info.render.frame; while (window.__tok > 0 || app.engine.renderer.info.render.frame < f0 + 2) await new Promise(r => requestAnimationFrame(r)); } }, [n, FPS]);
  const tr = []; let k = 0, side = null;
  for (let fi = 0; fi < SECS * FPS + 4 * FPS; fi++) {
    await step(1);
    const res = await p.evaluate(([script, kd, probe, side, plan]) => {
      if (!app.engine.arena?.fightView?.match) return null; // the fight is over and the arena gone
      const e = app.engine, fv = e.arena.fightView, m = fv.match, r = e.arena.rabbit, M = r.fangModel, V = () => new THREE.Vector3(), F = m.fighters;
      if (m.phase === 'intro' || e.cameraDirector?.holdsClock) e.cameraDirector?.skipIntro?.();
      window.__done = window.__done || {}; for (const [i, c] of script.entries()) if (!window.__done[i] && m.phase === 'round' && m.time >= c.t) { window.__done[i] = m.requestPlayerMove({ move: c.move, target: 'head' }) ? 1 : -1; if (window.__done[i] < 0 && m.time < c.t + .6) window.__done[i] = 0; }
      if (m.phase === 'round' && m.time >= plan[0] && !window.__plan) { window.__plan = 1; F.rabbit.plan = plan[1].split(',').map(v => { const [move, target] = v.split('/'); return { move, target }; }); } // two of the fight's own phrases (tactics.pressure) for Fang's next attacks
      if (m.phase === 'round' && m.time >= kd && !window.__kd) { if (!F.rabbit.down && m.phase === 'round') { F.rabbit.stun = Math.max(F.rabbit.stun, 18); } if (m.events.some(v => v.type === 'knockdown')) window.__kd = true; }
      const w = o => { const v = o.getWorldPosition(V()); return [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)]; }, s = fv.specs?.rabbit || {}, act = F.rabbit.action;
      const row = { t: +m.time.toFixed(4), ph: m.phase, pt: +m.phaseTime.toFixed(3), mv: s.move, sp: s.phase != null ? +s.phase.toFixed(3) : null, gs: s.guardStyle || null, df: s.defend ? 1 : 0, ds: s.defenceSide, sd: s.stepDirection, sa: s.stepAdvance, tg: act?.target, down: F.rabbit.down, cond: [+F.lion.condition.toFixed(3), +F.rabbit.condition.toFixed(3)], stun: +F.rabbit.stun.toFixed(2),
        root: w(r.root), yaw: +(r.ringYaw ?? 0).toFixed(3), lion: w(fv.coaches.lion.root), rj: Object.fromEntries(['hips', 'head', 'handL', 'handR', 'footL', 'footR'].map(n => [n, w(r.joints[n])])), box: M?.bx ? { ...M.bx.dbg } : null };
      if (M) { row.mb = Object.fromEntries(['Hips', 'Head', 'Foot.L', 'Foot.R', 'Hand.L', 'Hand.R'].map(n => n.replace('.', '')).map(n => [n, w(M.B[n])]));
        const pr = FangModel.probe(r); row.bxOn = !!M.bx; row.bout = e.arena.rabbit === r && !!fv.match; row.off = { L: pr.arms.L.off, R: pr.arms.R.off }; row.fing = [pr.arms.L.finger, pr.arms.R.finger];
        let low = Infinity; M.scene.traverse(o => { if (o.isSkinnedMesh && o.visible && /Boot|Wolf$/.test(o.name)) { } }); row.low = null; }
      row.ev = m.events.filter(v => v.id > (window.__ev || 0)).map(v => ({ type: v.type, actor: v.actor, receiver: v.receiver, part: v.part, blocked: v.blocked, move: v.move, severity: v.severity != null ? +v.severity.toFixed(4) : undefined, t: +v.time.toFixed(4) })); window.__ev = m.eventId;
      let imgs = null;
      if (!probe) { const ren = e.renderer; imgs = []; ren.render(e.scene, e.camera); imgs.push(ren.domElement.toDataURL('image/jpeg', .9));
        { const a = fv.coaches.lion.root.getWorldPosition(V()), b = r.root.getWorldPosition(V()), c = a.clone().lerp(b, .5); if (!side) { const d = b.clone().sub(a).setY(0).normalize(); side = { n: [-d.z, d.x], c: [c.x, c.z] }; } side.c = [side.c[0] + (c.x - side.c[0]) * .08, side.c[1] + (c.z - side.c[1]) * .08]; side.p = [side.c[0] + side.n[0] * 6.2, 1.1, side.c[1] + side.n[1] * 6.2, side.c[0], .85, side.c[1]]; } // the side camera keeps its direction and slowly follows the pair
        const cam = e.camera.clone(); cam.fov = 44; cam.zoom = 1; cam.aspect = ren.domElement.width / ren.domElement.height; cam.updateProjectionMatrix(); cam.position.set(side.p[0], side.p[1], side.p[2]); cam.lookAt(side.p[3], side.p[4], side.p[5]); cam.updateMatrixWorld(true); ren.render(e.scene, cam); imgs.push(ren.domElement.toDataURL('image/jpeg', .9)); }
      return { row, imgs, side, over: !!m.result && m.phase !== 'round' && m.phase !== 'count' };
    }, [SCRIPT, KD, PROBE, side, [+PLAN[0], PLAN[1]]]);
    if (!res) break; side = res.side; tr.push(res.row); for (const v of res.row.ev) if (v.type === 'punch' && v.actor === 'rabbit') console.log('fang punch', v.move, v.t);
    if (res.imgs) { fs.writeFileSync(path.join(out, `g${String(k).padStart(3, '0')}.jpg`), Buffer.from(res.imgs[0].split(',')[1], 'base64')); fs.writeFileSync(path.join(out, `s${String(k).padStart(3, '0')}.jpg`), Buffer.from(res.imgs[1].split(',')[1], 'base64')); }
    k++; if (res.row.ph === 'round' || res.row.ph === 'count') { if (res.row.t > SECS + 3) break; }
    if (fi % 48 === 0) console.log('frame', k, res.row.t, res.row.ph, res.row.mv, res.row.down, JSON.stringify(res.row.cond), JSON.stringify(res.row.box), errors.length);
  }
  fs.writeFileSync(path.join(out, 'trace.json'), JSON.stringify(tr));
  console.log('frames', k, errors.length ? errors.slice(0, 4) : 'clean'); await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
