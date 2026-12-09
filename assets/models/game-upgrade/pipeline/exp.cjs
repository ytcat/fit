'use strict';
const fs = require('node:fs');
const { chromium } = require('playwright'), { serve, boot } = require('/home/user/fit/qa/free-walk-city/serve.cjs');
const WHO = process.env.WHO || 'lion_kit', OUT = process.env.OUT || __dirname + '/exp';
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve(), browser = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=3500'] });
  try {
    const p = await browser.newPage({ viewport: { width: 540, height: 960 }, serviceWorkers: 'block' });
    p.on('pageerror', e => console.log('PAGEERROR', e.message)); p.on('console', m => { if (/error|warn/.test(m.type())) console.log('C', m.text().slice(0, 300)); });
    await boot(p, 'http://127.0.0.1:' + server.address().port, 'en', 'Cap');
    await p.addScriptTag({ path: __dirname + '/node_modules/three/examples/js/exporters/GLTFExporter.js' });
    const res = await p.evaluate(async (WHO) => {
      const e = app.engine, data = e.roster?.data || e.arena?.data, T = THREE;
      let c;
      if (WHO.startsWith('lion')) { c = new LionCoach(data, { species: 'lion' }); const o = WHO.split('_')[1]; if (o !== 'kit') StoryCast.outfit(c, o === 'wraps' ? 'track_wraps' : o); }
      else { c = StoryCast.rig('fang', e); for (let i = 0; i < 80 && !c.castHead?.on; i++) { await new Promise(r => setTimeout(r, 500)); try { c.update(i * .1, 'guard', 'one_two', {}); } catch (x) {} } console.warn('castHead on', !!c.castHead?.on); if (WHO === 'fang_fight') { try { StoryCast.market.wear(c, 'fight'); } catch (x) { console.warn('wear', x.message); } } }
      if (c.faceActing?.inner) { c.faceActing.inner.visible = true; c.faceActing.inner.scale.y = .001; }
      const keepInner = () => { const f = c.faceActing; if (f?.inner) f.inner.visible = true; };
      const root = c.root; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.updateMatrixWorld(true);
      const info = { skinned: [], obc: [], n: 0 };
      root.traverse(o => { info.n++; if (o.isSkinnedMesh) info.skinned.push([o.name, o.geometry.attributes.position.count, o.skeleton.bones.length, o.visible, Object.keys(o.geometry.attributes).join('|'), Object.keys(o.geometry.morphAttributes || {}).join('|')].join(' ')); const m = [o.material || []].flat(); for (const k of m) if (k.onBeforeCompile && k.onBeforeCompile.toString().length > 40) info.obc.push((o.name || '-') + ':' + k.type + ':' + k.onBeforeCompile.toString().length); });
      const nodes = []; root.traverse(o => nodes.push(o));
      const env = (t, a, b, c2, d) => t < a ? 0 : t < b ? (t - a) / (b - a) : t < c2 ? 1 : t < d ? 1 - (t - c2) / (d - c2) : 0, sm = x => x * x * (3 - 2 * x);
      const FPS = 30, D = 1.22, clips = [], errs = {};
      const run = (name, move, optf, dur = D, combo = 'one_two', pre) => { try {
        const rec = nodes.map(() => ({ p: [], q: [], s: [], m: [] })), times = []; const J = new Set(Object.values(c.joints));
        const N = Math.round(dur * FPS);
        for (let i = 0; i <= N; i++) { const t = i / FPS; if (pre) pre(t); c.update(move === 'combo' ? t : Math.min(t, dur - 1e-4), move, combo, optf ? optf(t) : {}); if (pre) pre(t, true); keepInner(); times.push(t);
          nodes.forEach((o, k) => { rec[k].p.push(...o.position.toArray()); rec[k].q.push(...o.quaternion.toArray()); rec[k].s.push(...o.scale.toArray()); if (o.morphTargetInfluences?.length) rec[k].m.push(...o.morphTargetInfluences); }); }
        const tracks = []; const varies = (a, n) => { for (let i = n; i < a.length; i++) if (Math.abs(a[i] - a[i % n]) > 1e-5) return true; return false; };
        nodes.forEach((o, k) => { if (o === root) return; const r = rec[k]; const base = o.uuid;
          if (name === 'Guard_Idle' || J.has(o) || varies(r.q, 4)) tracks.push(new T.QuaternionKeyframeTrack(base + '.quaternion', times, r.q));
          if (name === 'Guard_Idle' || J.has(o) || varies(r.p, 3)) tracks.push(new T.VectorKeyframeTrack(base + '.position', times, r.p));
          if (varies(r.s, 3)) tracks.push(new T.VectorKeyframeTrack(base + '.scale', times, r.s));
          if (r.m.length && o.visible) tracks.push(new T.NumberKeyframeTrack(base + '.morphTargetInfluences', times, r.m)); });
        clips.push(new T.AnimationClip(name, dur, tracks)); } catch (x) { errs[name] = String(x.message || x); } };
      run('Guard_Idle', 'guard'); run('Jab', 'jab'); run('Cross', 'cross'); run('Hook', 'hook'); run('Rear_Hook', 'rear_hook');
      run('Uppercut', 'uppercut'); run('Rear_Uppercut', 'rear_uppercut'); run('Slip_Left', 'slip', () => ({ defenceSide: 1 })); run('Slip_Right', 'slip', () => ({ defenceSide: -1 }));
      run('Roll', 'roll'); run('Step', 'step');
      run('Block', 'guard', t => ({ guardTightness: 1, brace: sm(env(t, .05, .22, .8, 1.1)), hitReaction: { part: 'guard', amount: sm(env(t, .35, .42, .5, .8)) } }));
      run('Hit_Head', 'guard', t => ({ hitReaction: { part: 'head', amount: sm(env(t, .05, .14, .22, .75)), side: 1 }, recoil: .05 * sm(env(t, .05, .14, .22, .75)) }));
      run('Hit_Body', 'guard', t => ({ hitReaction: { part: 'body', amount: sm(env(t, .05, .14, .25, .8)) } }));
      run('Combo_One_Two', 'combo', null, 2.0, 'one_two'); run('Combo_One_Two_Hook', 'combo', null, 3.0, 'one_two_hook');
      const civ = (name, dur, st) => { try {
        const rec = nodes.map(() => ({ p: [], q: [], s: [], m: [] })), times = [], N = Math.round(dur * FPS), J = new Set(Object.values(c.joints));
        for (let i = 0; i <= N; i++) { const t = i / FPS; DreamPose.civil(c, Object.assign({ t, dist: 0, walk: 0, arms: { L: 'hang', R: 'hang' }, dt: i ? 1 / FPS : 0 }, st(t))); if (st(t).talk != null) StoryCast.talk(c, st(t).talk); keepInner(); try { StoryCast.market?.headFace?.(c, t); } catch (x) {}
          times.push(t); nodes.forEach((o, k) => { rec[k].p.push(...o.position.toArray()); rec[k].q.push(...o.quaternion.toArray()); rec[k].s.push(...o.scale.toArray()); if (o.morphTargetInfluences?.length) rec[k].m.push(...o.morphTargetInfluences); }); }
        const tracks = [], varies = (a, n) => { for (let i = n; i < a.length; i++) if (Math.abs(a[i] - a[i % n]) > 1e-5) return true; return false; };
        nodes.forEach((o, k) => { if (o === root) return; const r = rec[k], base = o.uuid;
          if (J.has(o) || varies(r.q, 4)) tracks.push(new T.QuaternionKeyframeTrack(base + '.quaternion', times, r.q));
          if (J.has(o) || varies(r.p, 3)) tracks.push(new T.VectorKeyframeTrack(base + '.position', times, r.p));
          if (varies(r.s, 3)) tracks.push(new T.VectorKeyframeTrack(base + '.scale', times, r.s));
          if (r.m.length && o.visible) tracks.push(new T.NumberKeyframeTrack(base + '.morphTargetInfluences', times, r.m)); });
        clips.push(new T.AnimationClip(name, dur, tracks)); } catch (x) { errs[name] = String(x.message || x); } };
      const mouth = t => Math.max(0, .55 + .45 * Math.sin(t * 13) * Math.sin(t * 3.1 + .5)) * (t > .15 && t < 3.3 ? 1 : 0);
      civ('Idle_Stand', 2.0, t => ({}));
      civ('Talk', 3.5, t => ({ talk: mouth(t), arms: { L: 'hang', R: t > .5 && t < 2.6 ? 'open' : 'hang' }, nod: .5 + .5 * Math.sin(t * 2.2), look: { yaw: .12 * Math.sin(t * 1.3), pitch: 0 } }));
      const WV = 1.25, ST = DreamPose.STRIDE; civ('Walk', ST / WV, t => ({ dist: t * WV, walk: 1 }));
      civ('Shrug', 2.0, t => ({ arms: { L: t > .3 && t < 1.6 ? 'shrug' : 'hang', R: t > .3 && t < 1.6 ? 'shrug' : 'hang' } }));
      try { DreamPose.reset(c); } catch (x) {}
      c.update(0, 'guard', 'one_two', {}); try { StoryCast.talk(c, 0); } catch (x) {}
      info.clips = clips.map(k => k.name + ':' + k.tracks.length); info.errs = errs;
      // exporter
      const okT = a => a instanceof Float32Array || a instanceof Uint32Array || a instanceof Uint16Array || a instanceof Int16Array || a instanceof Uint8Array || a instanceof Int8Array;
      info.conv = [];
      root.traverse(o => { o.userData = {}; const g = o.geometry; if (!g) return; for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; if (a.isInterleavedBufferAttribute) continue; if (!okT(a.array)) { info.conv.push((o.name||'-') + ':' + k + ':' + a.array.constructor.name); g.setAttribute(k, new T.BufferAttribute(new Float32Array(a.array), a.itemSize, a.normalized)); } else if (!['position','normal','uv','uv2','color','skinIndex','skinWeight','tangent'].includes(k)) { g.deleteAttribute(k); info.conv.push('del:' + k); } }
        for (const k of Object.keys(g.morphAttributes || {})) g.morphAttributes[k] = g.morphAttributes[k].map(a => okT(a.array) ? a : new T.BufferAttribute(new Float32Array(a.array), a.itemSize)); });
      info.conv = [...new Set(info.conv)].slice(0, 30);
      const buf = await new Promise((res, rej) => new T.GLTFExporter().parse(root, res, { binary: true, animations: clips, onlyVisible: true, embedImages: true }));
      let s = ''; const u = new Uint8Array(buf); const CH = 0x8000; for (let i = 0; i < u.length; i += CH) s += String.fromCharCode.apply(null, u.subarray(i, i + CH));
      info.bytes = u.length; return { info, b64: btoa(s) };
    }, WHO);
    console.log(JSON.stringify(res.info).slice(0, 3000));
    fs.writeFileSync(`${OUT}/${WHO}.glb`, Buffer.from(res.b64, 'base64'));
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
