/* Town folk: the people of the walk town as real bodies (folk-body.js, one draw call each) in place of the flat cards near the player.
 *   await TownFolk.load({ renderer }) -> true | false       the seven bodies, once (assets/town-folk/folk.json)
 *   const m = TownFolk.person(look, { size })               a Group; look: a number, picks body, coat colour and clothes (TownFolk.LOOKS)
 *   TownFolk.pose(m, state, phase, dt)                      state: walk stand talk listen wave read lean ; phase: strides for walk (metres walked / TownFolk.STRIDE), seconds for the rest
 *   TownFolk.look(m, x, z | null)                           turns the head to a place in the world, as far as a neck goes
 *   TownFolk.near(dt, p, camera, { ground, dark })          every frame: the few nearest people get their finished bodies (street-people.js)
 *   TownFolk.hand(m, out)                                   his right hand, from where he stands
 *   TownFolk.light(m, far)                                  the light triangle list, for people further away
 * Movements are worked out once per body (Puppet) and kept as turns of the bones, so a person costs next to nothing per frame. Metres, y up, faces +z. */
(() => {
  'use strict';
  const T = window.THREE; if (!T) return;
  const BASE = document.currentScript ? document.currentScript.src.replace(/adventure\/free-walk\/[^/]*$/, '') : './', VER = '20261225d';
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), E = (x = 0, y = 0, z = 0) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'YXZ')), TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const STRIDE = 1.5;
  // body, coat tint, turn of the clothes' colour (0..1), how strong the clothes' colour is, size
  const LOOKS = [['flower', '#ffffff', 0, 1, 1], ['porter', '#ffffff', 0, 1, 1], ['runner', '#ffffff', 0, 1, 1], ['old', '#ffffff', 0, 1, 1], ['paper', '#ffffff', 0, 1, 1], ['kid', '#ffffff', 0, 1, 1], ['baker', '#ffffff', 0, 1, 1],
    ['paper', '#c9a27c', .52, .9, 1.02], ['runner', '#b98a5e', .55, .8, .97], ['flower', '#a9866a', .42, .85, 1.03], ['kid', '#d8b48c', .34, 1, 1.04], ['porter', '#8f8a88', .92, .7, .97], ['old', '#a89a8c', .60, .7, 1], ['runner', '#8d8f98', .12, .85, 1.02]];
  // how a body carries itself: stoop, arm swing, step, bounce, how far the feet stand apart, sway
  const WAY = { kid: [0, 1.15, .80, 1.5, .8, .8], baker: [.02, .8, .9, .8, 1.15, 1.3], porter: [.05, .9, 1, .8, 1.1, 1.2], flower: [0, .8, .95, 1, .7, 1.3], paper: [.03, 1, 1.05, 1, .9, .9], old: [.17, .55, .70, .6, 1.05, 1], runner: [-.02, 1.1, 1.08, 1.2, .75, 1] };
  let set = null, waiting = null, count = 0; const people = new Set(); const tracks = {}, geos = {};

  // ---- movements, as poses of Puppet
  function walkPose(p, G, ph, w) {
    const [stoop, swing, step, bounce, apart, sway] = w, hy = p.rp.Hips.y, A = .31 * STRIDE * step, ST = .62, s1 = Math.sin(ph * TAU), arm = p.arm[0] + p.arm[1];
    for (const S of 'LR') {
      const x = S === 'L' ? 1 : -1, r = p.rp['Foot.' + S], q = (ph + (S === 'L' ? 0 : .5)) % 1, F = G['F' + S]; let z, y = 0, a; // a: toe down +, toe up -
      if (q < ST) { const u = q / ST; z = A * (1 - 2 * u); a = u < .14 ? -.30 * (1 - sm(u / .14)) : u > .62 ? .62 * sm((u - .62) / .38) : 0; }
      else { const u = (q - ST) / (1 - ST); z = -A + 2 * A * (u * u * (3 - 2 * u) * .75 + u * .25); a = .62 * (1 - sm(u / .45)) - .30 * sm((u - .5) / .5); y = .075 * Math.sin(Math.PI * Math.min(1, u * 1.08)) * (.8 + .3 * bounce); }
      const L = .17; F.p.set(r.x * apart * .82, r.y + y + (a > 0 ? Math.sin(a) * L : -Math.sin(-a) * -.06), z + r.z + (a > 0 ? (1 - Math.cos(a)) * L : 0)); F.q.copy(E(a, .12 * x, 0));
      const c = Math.cos((ph + (S === 'L' ? .5 : 0)) * TAU); // arms go against the legs
      G[S].h.set(x * (.13 + .03 * Math.abs(c)), -.90 + .06 * Math.abs(c), .08 + .34 * swing * c).multiplyScalar(arm); G[S].e.set(x * .45, 0, -.9 - .2 * c);
    }
    G.hip.set(sway * .022 * s1, hy - .035 - .016 * bounce * Math.cos(ph * 2 * TAU + .5), 0); G.hq.copy(E(.02 + stoop * .3, .10 * Math.cos(ph * TAU), -.035 * sway * s1)); G.cq.copy(E(.03 + stoop, -.12 * swing * Math.cos(ph * TAU), .02 * sway * s1)); G.nq.copy(E(stoop * .35 + .012 * Math.cos(ph * 2 * TAU), 0, 0));
  }
  function still(p, G, t, w, kind) {
    const [stoop, , , , apart, sway] = w, hy = p.rp.Hips.y, arm = p.arm[0] + p.arm[1], u = t * TAU, br = Math.sin(u * 2), sh = Math.sin(u); // weight goes from foot to foot
    for (const S of 'LR') { const x = S === 'L' ? 1 : -1, r = p.rp['Foot.' + S]; G['F' + S].p.set(r.x * apart, r.y, r.z + (x > 0 ? .05 : -.03)); G['F' + S].q.copy(E(0, .24 * x, 0)); G[S].h.set(x * .15, -.91, .07 + .01 * br).multiplyScalar(arm); G[S].e.set(x * .6, 0, -.8); }
    G.hip.set(.035 * sh, hy - .008, 0); G.hq.copy(E(0, .05 * sh, .035 * sway * sh)); G.cq.copy(E(.02 + stoop + .012 * br, .03 * Math.sin(u + 1), -.03 * sh)); G.nq.copy(E(stoop * .3 + .02 * Math.sin(u * 2 + 1), .10 * Math.sin(u + 2), .02 * sh));
    const g = (S, x, y, z, ex, ey, ez) => { const k = S === 'L' ? 1 : -1; G[S].h.set(k * x, y, z).multiplyScalar(arm); G[S].e.set(k * ex, ey, ez); };
    if (kind === 'talk') { const a = Math.sin(u * 3), b = Math.sin(u * 5 + 1), on = sm(Math.sin(u) * 1.6 + .6), two = sm(Math.sin(u + 2.4) * 1.8); g('R', .22 + .10 * a, -.30 + .13 * b * on - .5 * (1 - on), .52 * on + .10, .9, -.7, -.25); g('L', .20 + .08 * b, -.88 + .52 * two + .06 * a, .10 + .42 * two, .9, -.7, -.3); G.nq.multiply(E(.05 * b, .08 * a, .04 * a)); G.cq.multiply(E(.03 * on, .07 * a, 0)); }
    if (kind === 'listen') { g('R', -.12, -.38, .40, 1, -.6, .1); g('L', -.10, -.46, .36, 1, -.7, .1); G.nq.multiply(E(.07 * Math.max(0, Math.sin(u * 4)), 0, .05)); } // arms folded, nods
    if (kind === 'wave') { g('R', .40 + .16 * Math.sin(u * 4), .62, .26, 1, -.5, .1); G.cq.multiply(E(0, 0, .06)); }
    if (kind === 'read') { g('R', .02, -.34, .62, .9, -.8, -.1); g('L', .02, -.34, .62, .9, -.8, -.1); G.nq.multiply(E(.30, 0, 0)); }
    if (CROWD[kind]) for (const S of 'LR') g(S, ...CROWD[kind][S === 'R' ? 0 : 1]);
    if (kind === 'lean') { g('R', .16, -.62, -.18, .9, 0, -.8); g('L', .16, -.62, -.18, .9, 0, -.8); G.cq.multiply(E(-.06, 0, 0)); }
  }
  function seat(p, G, t, w, kind) { // on a chair of 0.52 m, hands on the table in front
    const hy = p.rp.Hips.y, arm = p.arm[0] + p.arm[1], u = t * TAU, br = Math.sin(u * 2), a = Math.sin(u * 3), b = Math.sin(u * 5 + 1), k = Math.min(1, (p.leg[0] + p.leg[1]) / 1), on = sm(Math.sin(u) * 1.7 + .3);
    G.hip.set(0, .56 + .06 * k, -.02); G.hq.copy(E(-.06, 0, 0)); G.cq.copy(E(.10 + .012 * br, .06 * Math.sin(u), 0)); G.nq.copy(E(.03 * Math.sin(u * 4), .16 * Math.sin(u + 1), .03 * a));
    for (const S of 'LR') { const x = S === 'L' ? 1 : -1, r = p.rp['Foot.' + S]; G['F' + S].p.set(r.x * 1.15, r.y, .44 * k + (x > 0 ? .06 : -.08)); G['F' + S].q.copy(E(0, .16 * x, 0)); G[S].h.set(x * .02, -.46, .58).multiplyScalar(arm); G[S].e.set(x * .8, -.7, -.4); }
    if (kind === 'sit') { G.R.h.set((-.14 - .10 * a) * arm, (-.46 + (.24 + .10 * b) * on) * arm, .60 * arm); G.R.e.set(-.9, -.6, -.2); }
    else { const up = sm(Math.sin(u) * 3 - 1.4); G.R.h.lerp(V(.16, .20, .42).multiplyScalar(arm), up); G.R.e.set(-1, -.5, 0); G.nq.multiply(E(-.12 * up, 0, 0)); }
  }
  const KINDS = { walk: [24, 1], stand: [24, 7], talk: [48, 6], listen: [24, 6], wave: [32, 2.4], read: [16, 8], lean: [16, 8], sit: [48, 7], sip: [48, 9] }; // samples, seconds of a round
  // still poses of a fight crowd (tools/town-crew/draw_crowd.js draws the pictures from them): right hand, left hand, each with its elbow
  const CROWD = { raise: [[.10, -.42, .52, .9, -.8, 0], [.10, -.42, .52, .9, -.8, 0]], clapA: [[.02, -.14, .66, .9, -.6, 0], [.02, -.14, .66, .9, -.6, 0]], clapB: [[-.17, -.12, .66, 1, -.6, 0], [-.17, -.12, .66, 1, -.6, 0]], pumpMid: [[.16, .10, .40, .8, -.7, .2], [.10, -.36, .46, .9, -.8, 0]], cheer: [[.20, .44, .22, 1, -.3, .3], [.20, .40, .26, 1, -.3, .3]] }; for (const k in CROWD) KINDS[k] = [2, 1];
  const FIST = { pumpMid: ['fist', 'fist'], cheer: ['fist', 'fist'], raise: ['open', 'open'], clapA: ['open', 'open'], clapB: ['open', 'open'], wave: ['relaxed', 'open'], talk: ['open', 'open'], read: ['fist', 'fist'], listen: ['relaxed', 'relaxed'], sip: ['relaxed', 'fist'] };
  function track(id, kind) {
    const k = id + '|' + kind; if (tracks[k]) return tracks[k]; const [n] = KINDS[kind], b = (tracks[id] ||= new window.Puppet(set.make(id), null)), names = b.B.rig.bones.map(x => x.name), G = window.Puppet.blank(), q = new Float32Array(n * names.length * 4), h = new Float32Array(n * 3);
    b.aim.L = b.aim.R = null; for (let i = 0; i < n; i++) { kind === 'walk' ? walkPose(b, G, i / n, WAY[id]) : kind === 'sit' || kind === 'sip' ? seat(b, G, i / n, WAY[id], kind) : still(b, G, i / n, WAY[id], kind); b.write(G); names.forEach((x, c) => b.b[x].quaternion.toArray(q, (i * names.length + c) * 4)); b.b.Hips.position.toArray(h, i * 3); }
    return tracks[k] = { n, q, h, names, skip: names.map(x => /^(Fingers|Jaw|Tail)/.test(x)) };
  }
  const qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion();
  function sample(tr, f, c, out) { const i = Math.floor(f) % tr.n, j = (i + 1) % tr.n, m = tr.names.length; out.fromArray(tr.q, (i * m + c) * 4); return out.slerp(qb.fromArray(tr.q, (j * m + c) * 4), f - Math.floor(f)); }

  function geometry(look) {
    if (geos[look]) return geos[look]; const [id, tint, hue, sat] = LOOKS[look], j = set.j.folk[id], g0 = set.make(id), src = g0.geometry; g0.dispose(); const g = new T.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.morphAttributes = src.morphAttributes; g.morphTargetsRelative = true; g.boundingSphere = new T.Sphere(V(0, j.height * .5, 0), j.height * .8);
    if (tint !== '#ffffff' || hue) { const M = src.attributes.folkM, C = src.attributes.color, a = new Float32Array(C.array), c = new T.Color(), H = {}, t = new T.Color(tint).convertSRGBToLinear(), dark = (t.r + t.g + t.b) / 3; // by material: fur takes the coat colour, cloth turns its colour, shoes only go darker or lighter
      for (let i = 0; i < C.count; i++) { const k = M.getX(i); if (k === 1 || k === 3 || k === 4) { a[i * 3] *= t.r; a[i * 3 + 1] *= t.g; a[i * 3 + 2] *= t.b; continue; } if (k === 2 || k === 11 || k === 12 || k === 13 || i < j.nuv) continue; c.fromArray(a, i * 3).getHSL(H);
        if (k === 9 || k === 10 || k === 14 || k === 15) { if (k === 10) c.setHSL((H.h + .22) % 1, H.s * .40, H.l * .30); else if (H.l > .3) c.setHSL(H.s > .3 ? (H.h + hue) % 1 : H.h, H.s * .8, H.l * .8); else c.multiplyScalar(.65 + dark); c.toArray(a, i * 3); continue; }
        const h = (H.h + hue) % 1, loud = h > .18 && h < .56 || h > .78 && h < .96; if (H.s > .22) c.setHSL(h, Math.min(H.s * sat, loud ? .38 : .60), H.l * (loud ? .80 : .94)).toArray(a, i * 3); } g.setAttribute('color', new T.BufferAttribute(a, 3)); }
    const b = atob(j.ix2 || ''), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i);
    let far = g; if (u.length) { far = new T.BufferGeometry(); for (const k in g.attributes) far.setAttribute(k, g.attributes[k]); far.setIndex(new T.BufferAttribute(new Uint16Array(u.buffer), 1)); far.morphAttributes = g.morphAttributes; far.morphTargetsRelative = true; far.boundingSphere = g.boundingSphere; }
    return geos[look] = { near: g, far };
  }
  /** Coming and going of the old body as fine grain; the finished body fills the other grains. */
  function grain(b) { const m = b.material, u = b.fade = { value: 0 }, f = m.onBeforeCompile, key = m.customProgramCacheKey.call(m); m.onBeforeCompile = (sh, r) => { f?.call(m, sh, r); sh.uniforms.tfFade = u; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float tfFade;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (tfFade > .001 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) < tfFade) discard;'); }; m.customProgramCacheKey = () => key + '|grain'; }
  function person(look = 0, { size = 1 } = {}) {
    if (!set) return null; look = ((look % LOOKS.length) + LOOKS.length) % LOOKS.length; const [id, , , , sz] = LOOKS[look], b = set.make(id), g = geometry(look), m = new T.Group(); b.mesh.geometry = g.near; b.mesh.frustumCulled = true; b.fill.value = .05; grain(b);
    m.name = 'town folk ' + id; m.add(b.group); b.group.scale.setScalar(size * sz); m.userData.townFolk = { b, no: count++, id, look, g, kind: 'walk', from: null, mix: 1, turn: 0, want: 0, nod: 0, hold: {} }; for (const k of ['walk', 'stand']) track(id, k); b.smile = .45;
    people.add(m); m.userData.dispose = () => { people.delete(m); m.userData.townFolk.cast?.give(); b.dispose(); }; return m;
  }
  function pose(m, kind, ph, dt = 1 / 60) {
    const f = m.userData.townFolk; if (!f) return; const { b, id } = f; if (f.cast) { f.cast.drive(kind, ph, dt, f); if (f.cast.fade >= 1) { f.kind = kind; f.ph = ph; f.mix = 1; return; } } if (kind !== f.kind) { f.from = f.kind; f.fph = f.ph || 0; f.kind = kind; f.mix = 0; const h = FIST[kind] || ['relaxed', 'relaxed']; b.hand = { L: h[0], R: h[1] }; b.smile = kind === 'wave' || kind === 'talk' ? .9 : .45; }
    f.ph = ph; f.mix = Math.min(1, f.mix + dt / .38); const tr = track(id, kind), at = kind === 'walk' ? ph : ph / KINDS[kind][1], fr = ((at % 1) + 1) % 1 * tr.n, old = f.mix < 1 && f.from ? track(id, f.from) : null, k = sm(f.mix), of = old ? (((f.from === 'walk' ? f.fph : f.fph / KINDS[f.from][1]) % 1) + 1) % 1 * old.n : 0;
    if ((kind === 'talk' || kind === 'sit') && !(b.talk > 0) && Math.random() < dt * .9) b.say(.7 + Math.random() * 1.6);
    f.turn += (f.want - f.turn) * (1 - Math.exp(-dt * 5));
    tr.names.forEach((n, c) => { if (tr.skip[c]) return; sample(tr, fr, c, qa); if (old) { sample(old, of, c, qc); qa.copy(qc.slerp(qa, k)); } b.bone[n].quaternion.copy(qa); });
    const i = Math.floor(fr) % tr.n, j = (i + 1) % tr.n, w = fr - Math.floor(fr), P = b.bone.Hips.position; for (let a = 0; a < 3; a++) { let v = tr.h[i * 3 + a] * (1 - w) + tr.h[j * 3 + a] * w; if (old) v = old.h[(Math.floor(of) % old.n) * 3 + a] * (1 - k) + v * k; P.setComponent(a, v); }
    if (Math.abs(f.turn) > .01) { qa.setFromAxisAngle(T.Object3D.DefaultUp, f.turn * .45); b.bone.Neck.quaternion.multiply(qa); b.bone.Head.quaternion.multiply(qa); }
    b.wag = kind === 'walk' ? .35 : kind === 'talk' || kind === 'wave' ? .7 : .15; b.update(dt);
  }
  function look(m, x, z) { const f = m.userData.townFolk; if (!f) return; if (x === null || x === undefined) { f.want = 0; return; } const a = Math.atan2(x - m.position.x, z - m.position.z) - m.rotation.y, d = Math.atan2(Math.sin(a), Math.cos(a)); f.want = Math.abs(d) < 1.9 ? clamp(d, -1.15, 1.15) : 0; }
  /** Metres one full stride (two steps) of this person covers. */
  function stride(m) { const f = m.userData.townFolk; return f?.cast?.now ? f.cast.metres : f ? STRIDE * WAY[f.id][2] * f.b.group.scale.x : STRIDE; }
  function light(m, far) { const f = m.userData.townFolk; if (f) f.b.mesh.geometry = far ? f.g.far : f.g.near; }
  const near = (dt, p, camera, o) => { if (set) window.StreetPeople?.near(people, dt, p, camera, o); };
  function hand(m, out) { const f = m.userData.townFolk; if (f.cast?.now) return f.cast.hand(out); f.b.hand.R = 'fist'; m.updateMatrixWorld(true); return out.setFromMatrixPosition(f.b.bone['Fingers1.R'].matrixWorld).sub(m.position); }
  function load({ renderer } = {}) { if (set) return Promise.resolve(true); if (!window.Folk || !window.Puppet) return Promise.resolve(false); return waiting ||= window.Folk.load({ renderer, url: BASE + 'assets/town-folk/folk.json?v=' + VER }).then(s => { set = s; return true; }, e => { console.warn('town folk', e); waiting = null; return false; }); }
  window.TownFolk = { load, person, pose, look, light, stride, near, hand, people, LOOKS, STRIDE, get ready() { return !!set; }, drop() { window.StreetPeople?.drop(); set?.dispose(); set = null; waiting = null; for (const o of [tracks, geos]) for (const k in o) delete o[k]; } };
})();
