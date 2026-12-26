/* The new lion (LionBody) in the city: a thin adapter. His own driver `lion.stride` (part of his package) decides
 * how he starts, walks, runs, turns and stops, and where his feet stand; the same driver everywhere he walks.
 *
 *   const gait = await LionGait.create({ lion, T: THREE, ground: (x, z) => height, free: (x, z) => true or false, onStep: side => {} });
 *   const v = gait.pace(dt, { x, z });          // the joystick's wish (m/s, world) -> velocity he goes with in this picture
 *   gait.place(dt, { x, y, z });                // where the city really let him go, then lion.update(dt)
 *   gait.reset(x, z, heading); gait.stop(); gait.release('talk', .3); gait.resume(); gait.dispose();
 *
 * Added here and nowhere else: a wall or a car holds him back, doors, giving him away for a talk.
 * Speed and heading are his driver's: nothing is smoothed a second time. */
(function (G) {
  'use strict';
  /** The new lion's speeds (m/s): stick on the rim, stick past it. The old lion keeps his own (free-walk.js). */
  const SPEED = Object.freeze({ walk: 1.35, run: 4.0 });
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, soft = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const HELD = .06, REACH = 3.4; // seconds in which a wall takes his speed; how far he looks ahead for one (m)
  const SIDES = ['L', 'R'], DEG = 180 / Math.PI;

  async function create(o) {
    const { lion, T } = o, st = lion.stride; if (!st) throw Error('this lion has no stride: package 1.7 or newer');
    for (const n of ['stand', 'walk']) { const c = lion.clipName(n); if (c) await lion.kit.clip(c); }
    const P = Object.assign({}, SPEED, o.speed), ground = (a, b) => o.ground ? o.ground(a, b) : y; st.o.walk = P.walk; st.o.run = P.run;
    const g = { lion, stride: st, stats: { steps: 0, pushed: 0 } }, proto = Object.getPrototypeOf(st), wall = { x: 0, z: 0, left: 0 };
    let x = 0, y = 0, z = 0, on = false, leaving = false, first = true, take = null, taken = 0, want = 0;
    Object.defineProperties(g, { settling: { get: () => leaving }, heading: { get: () => st.S ? st.S.h : 0 }, speed: { get: () => st.S ? st.speed : 0 }, moving: { get: () => on && st.moving ? 1 : 0 } });

    /* ---- kerbs, setts and slopes are his driver's own work: he only asks for the height of a place */
    st.ground = o.ground ? (a, b) => ground(a, b) : null;
    function pose(dt) { // back from somebody else's clip: the driver's pose comes in softly
      proto._pose.call(st, dt);
      if (take) { taken += dt; const u = soft(0, .3, taken); if (u >= 1) { take = null; delete st._pose; } else for (const [b, q, p] of take) { b.quaternion.slerp(q, 1 - u); b.position.lerp(p, 1 - u); } }
    }

    const seat = () => { lion.root.position.x = x; lion.root.position.z = z; if (!st.ground) lion.root.position.y = y; lion.root.rotation.set(0, st.S.h, 0); };
    /** at once at another place: a door, the map, a load */
    g.reset = (nx, nz, heading, ny) => { x = nx; z = nz; y = ny === undefined ? (o.ground ? o.ground(nx, nz) : lion.root.position.y) : ny; wall.left = 0; leaving = false; st.begin(x, z, heading * DEG); on = true; first = false; seat(); return g; };
    g.stop = () => { if (on) g.reset(x, z, st.S.h, y); };

    /** the wish goes in, his driver moves him: the way of this picture as a speed, for the city to check */
    g.pace = (dt, w) => {
      if (!on || first || !(dt > 0)) return { x: 0, z: 0 };
      if (leaving) w = null; // his last steps to where the clip wants his feet
      let wx = w ? w.x : 0, wz = w ? w.z : 0; want = Math.hypot(wx, wz);
      const run = want > P.walk * 1.02, top = run ? P.run : P.walk;
      if (wall.left > 0) { wall.left -= dt; const into = wx * wall.x + wz * wall.z; if (into > 0) { wx -= wall.x * into; wz -= wall.z * into; } } // he does not walk on the spot against a wall
      const S = st.S, n = Math.hypot(wx, wz);
      if (o.free && n > .3 && o.free(S.x, S.z)) { // he sees a wall or a car coming and slows down before it, or his feet would be past it when he stands
        const v = st.speed, clear = (a, b, far) => { for (let d = .15; d <= far; d += .15) if (!o.free(S.x + a * d, S.z + b * d)) return d - .15; return 9; }, slower = left => left > 8 ? 9 : Math.max(.4, 2.6 * (-.3 + Math.sqrt(.09 + 2 * left / 2.6)));
        let a = wx / n, b = wz / n, most = n;
        if (clear(a, b, .3) < 9) { // right at it: along it if that is nearly his way, or he stands
          const side = Math.abs(a) > Math.abs(b) ? [Math.sign(a), 0] : [0, Math.sign(b)], part = Math.max(Math.abs(a), Math.abs(b)); if (part > .7 && part < .999 && clear(...side, .45) > 8) { [a, b] = side; most = n * part; } else most = 0;
        }
        const far = Math.min(REACH, .6 + v * .9); if (most) most = Math.min(most, slower(clear(a, b, far))); if (most && v > .5) most = Math.min(most, slower(clear(S.vx / v, S.vz / v, far)));
        wx = a * most; wz = b * most;
      }
      const ox = S.x, oz = S.z, was = { L: st.F.L.sw, R: st.F.R.sw };
      st.go(dt, wx / top, wz / top, run);
      for (const s of SIDES) if (was[s] && !st.F[s].sw) { g.stats.steps++; if (o.onStep && st.speed > .2) o.onStep(s); }
      const v = { x: (S.x - ox) / dt, z: (S.z - oz) / dt }; if (leaving && !st.on) on = leaving = false; return v;
    };
    /** where the city really put him */
    g.place = (dt, p) => {
      const ny = p.y === undefined ? ground(p.x, p.z) : p.y;
      if (!on) { x = p.x; y = ny; z = p.z; first = false; return g; }
      if (first || Math.hypot(p.x - x, p.z - z) > Math.max(1.2, 12 * dt)) return g.reset(p.x, p.z, p.jump === undefined ? st.S.h : p.jump, ny); // his heading comes with the door
      const S = st.S, dx = S.x - p.x, dz = S.z - p.z, d = Math.hypot(dx, dz);
      if (d > 1e-6 && dt > 0) { // held back: what goes into the wall is braked away in a few pictures, so that his feet can follow
        const nx = dx / d, nz = dz / d, gone = 1 - Math.exp(-dt / HELD), into = S.vx * nx + S.vz * nz; if (into > 0) { S.vx -= nx * into * gone; S.vz -= nz * into * gone; } const push = S.ax * nx + S.az * nz; if (push > 0) { S.ax -= nx * push; S.az -= nz * push; }
        if (d / dt > .05) { wall.x = nx; wall.z = nz; wall.left = .3; g.stats.pushed++; } S.x = p.x; S.z = p.z;
      }
      x = p.x; y = ny; z = p.z; seat(); return g;
    };

    /** somebody else moves him (a talk, a wave): his clip begins, the driver rests */
    g.release = (clip = 'stand', fade = .3) => { if (!on) return null; take = null; delete st._pose; leaving = true; st.into(clip || 'stand', fade); return clip; }; // go on calling pace and place: he stops, puts his feet where the clip has them, then the clip has him
    g.resume = () => { if (on && !leaving) return g; const old = lion.kit.names.filter(n => lion.bone[n]).map(n => [lion.bone[n], lion.bone[n].quaternion.clone(), lion.bone[n].position.clone()]); st._pose = pose; g.reset(x, z, lion.root.rotation.y, y); take = old; taken = 0; return g; };
    g.dispose = () => { if (on) { on = leaving = false; st.end('stand', 0); } delete st._pose; st.ground = null; };

    /** what a check wants to know: every sole point in the world, whether the foot stands */
    const at = n => new T.Vector3().setFromMatrixPosition(lion.kit.rest[n]), sole = {};
    for (const s of SIDES) { const F = at('Foot.' + s), B = at('Toes.' + s), inF = lion.kit.rest['Foot.' + s].clone().invert(), inT = lion.kit.rest['Toes.' + s].clone().invert(); sole[s] = { heel: ['Foot.', new T.Vector3(F.x, 0, -.08).applyMatrix4(inF)], ball: ['Toes.', new T.Vector3(B.x, 0, B.z).applyMatrix4(inT)], tip: ['Toes.', new T.Vector3(B.x, 0, B.z + .095).applyMatrix4(inT)] }; }
    g.report = () => {
      const S = st.S, v = st.speed, run = soft(1.75, 2.5, v), out = { state: !st.step ? 'stand' : st._goes() ? 'go' : 'settle', speed: v, wanted: want, heading: S.h, turn: S.wh, phase: st.ph, rate: st.T_ ? 1 / st.T_ : 0, run, drop: st.drop, lean: st.lean || 0, look: st.lead || 0, feet: {} };
      lion.root.updateMatrixWorld(true);
      for (const s of SIDES) { const f = st.F[s], r = out.feet[s] = { on: !f.sw, over: !!f.over, ankle: [f.ax, lion.root.position.y + f.y + (st.ground ? st._up(f) : 0), f.az] }; for (const k in sole[s]) r[k] = lion.bone[sole[s][k][0] + s].localToWorld(sole[s][k][1].clone()).toArray(); }
      return out;
    };
    return g;
  }
  /** The old lion's points leave the page's memory while the new one walks: each list goes into a blob, is read back at once and compared, and only then
   *  let go (one list a picture). give() puts every list back in one go, exactly as it was. Where a blob can't be read at once, everything stays. */
  function stow(attributes) {
    const away = [], bytes = u => { const x = new XMLHttpRequest(); x.open('GET', u, false); x.overrideMimeType('text/plain; charset=x-user-defined'); x.send(); const s = x.responseText, o = new Uint8Array(s.length); for (let i = 0; i < o.length; i++) o[i] = s.charCodeAt(i) & 255; return o; }; let done = false;
    const s = { get megabytes() { return away.reduce((n, a) => n + a.size, 0) / 1048576; } };
    s.ready = (async () => {
      const by = new Map(); for (const a of attributes) { const v = a.array; if (!v?.buffer || v.byteLength < 65536 || v.byteLength !== v.buffer.byteLength || a.isInterleavedBufferAttribute) continue; by.has(v) ? by.get(v).push(a) : by.set(v, [a]); }
      const list = [...by.keys()]; for (const v of list) { const users = by.get(v); by.delete(v); if (done) return s; let url = null, ok = false;
        try { url = URL.createObjectURL(new Blob([v])); const b = bytes(url), w = new Uint8Array(v.buffer); ok = b.length === w.length; for (let i = 0; ok && i < w.length; i++) ok = b[i] === w[i]; } catch { /* no reading at once here */ }
        if (!ok || users.some(a => a.array !== v)) { if (url) URL.revokeObjectURL(url); if (!ok) return s; continue; }
        away.push({ url, size: v.byteLength, C: v.constructor, users: users.map(a => [a, a.count]) }); for (const a of users) { a.array = new v.constructor(0); a.count = 0; } list[list.indexOf(v)] = null; await new Promise(r => setTimeout(r, 0)); }
      return s; })();
    s.give = () => { done = true; for (const a of away.splice(0)) { const b = bytes(a.url); if (b.length !== a.size) throw Error('the old lion did not come back'); const v = new a.C(b.buffer); for (const [q, n] of a.users) { q.array = v; q.count = n; } URL.revokeObjectURL(a.url); } };
    return s;
  }
  G.LionGait = { create, SPEED, stow };
  if (typeof module !== 'undefined' && module.exports) module.exports = G.LionGait;
})(typeof window !== 'undefined' ? window : globalThis);
