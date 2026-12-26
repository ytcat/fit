/* Street people: everybody who walks, stands and sits in the walk town. A person is a Group with userData.townFolk (town-folk.js); here he gets a kind, a coat, a body.
 *   StreetPeople.load()                                          moves, bones and the light body of every kind, before the street opens
 *   StreetPeople.near(people, dt, p, camera, { ground, dark })   every frame, from TownFolk.near: who he is (never two of a kind side by side), how finely he is drawn
 *   actor.drive(kind, phase, dt, f)                              from TownFolk.pose: move, feet, face, cloth, what he holds
 *   StreetPeople.drop()                                          gives everything back (the walk closes)
 * One person at every distance: hi to 6 m, lo to 12 m (five at most), far to 30 m, all on the same bones; a picture card beyond.
 * A new kind of person: one line in KINDS, its name in ROLE, its folder in assets/characters/street-people/ (tools/street-people/).
 * Net, pictures and programs of a kind are there once; every person has own bones, face, tints. Metres, y up, faces +z. */
(() => {
  'use strict';
  const T = window.THREE; if (!T || !window.CastBody) return;
  const BASE = document.currentScript ? document.currentScript.src.replace(/adventure\/free-walk\/[^/]*$/, '') : './', DIR = BASE + 'assets/characters/street-people/', VER = '20261226b';
  // dye: a cloth colour as painted, then what it can become (0: as painted); keen: how near a colour must be to the painted one to be dyed; fur: tints of the coat; nod: chin down on the way (rad); hip: from the hip joint down to the chair (m)
  const KINDS = {
    docker: { keen: [.985, .90], nod: .03, hip: .125, dye: [[[160, 75, 45], 0, [58, 98, 78], [66, 78, 118], [128, 112, 84]], [[55, 85, 135], 0, [84, 76, 64], [58, 62, 72]]], fur: [[1, 1, 1], [.80, .74, .68], [.66, .64, .64]] },
    market: { keen: [.955, .980], nod: .03, hip: .115, dye: [[[105, 35, 80], [44, 86, 112], 0, [158, 84, 54], [70, 98, 66]], [[75, 80, 45], [92, 66, 52], 0, [56, 66, 92], [104, 92, 78]]], fur: [[1, 1, 1], [.80, .77, .76], [1, .88, .74]] },
    kid: { keen: [.92, .962], nod: .02, hip: .08, dye: [[[30, 115, 115], 0, [172, 72, 52], [66, 82, 150], [186, 138, 48]], [[150, 45, 30], [44, 84, 124], 0, [88, 104, 54]]], fur: [[1, 1, 1], [.68, .62, .58], [1.08, .98, .86]] },
    older: { keen: [.985, .95], nod: .10, hip: .11, dye: [[[95, 130, 142], 0, [150, 96, 84], [108, 122, 92], [122, 104, 134]], [[150, 70, 68], 0, [74, 92, 120], [92, 104, 74], [120, 98, 70]]], fur: [[1, 1, 1], [.78, .74, .72], [1.04, .97, .88]] },
    teen: { keen: [.96, .96], nod: .06, hip: .10, dye: [[[125, 28, 45], 0, [40, 84, 98], [52, 74, 58], [58, 58, 96]], [[95, 130, 175], 0, [88, 88, 92], [128, 112, 86]]], fur: [[1, 1, 1], [.74, .66, .60], [1.02, .92, .80]] },
    slim: { keen: [.93, .955], nod: .13, hip: .10, dye: [[[110, 155, 205], 0, [112, 116, 98], [160, 108, 76], [84, 90, 108]], [[75, 85, 45], 0, [74, 80, 102], [112, 98, 72], [70, 66, 64]]], fur: [[1, 1, 1], [.70, .60, .54], [.86, .84, .82]] },
  };
  // who may be what, the likeliest first; anybody grown up may also be any other grown-up kind when these stand near already
  const ROLE = { porter: ['docker', 'slim'], flower: ['market', 'older', 'teen'], kid: ['kid', 'teen'], runner: ['teen', 'slim'], paper: ['slim', 'docker'], baker: ['slim', 'market', 'docker'], old: ['older', 'market'] }, GROWN = Object.keys(KINDS).filter(k => k !== 'kid');
  const DRAWN = 5, FINE = 2, FAR = 12, HI = [6, 7.2], LO = [12, 13.4], BODY = [30, 32], SEAT = [42, 45], GONE = [52, 58], FADE = .35, SWAP = .25, APART = 8; // finished bodies at once, fine ones among them, light ones; metres from the camera (coming nearer, going away); seconds; metres between two of a kind
  const MOVE = { walk: 'walk', stand: 'stand', read: 'read', lean: 'stand', talk: 'talk', listen: 'listen', wave: 'wave', sit: 'sit', sip: 'sip' }, TALK = ['Good morning, my friend, how are you today', 'You should have seen it, what a fight that was', 'No, not at all, come over to the market later', 'The bread is warm and the coffee is good here', 'He runs past my window every single morning'];
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), SIDES = ['L', 'R'], X = V(1, 0, 0), Y = V(0, 1, 0);
  const lin = c => new T.Color(c[0] / 255, c[1] / 255, c[2] / 255).convertSRGBToLinear(), noise = 'fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))';
  let moves = null, failed = 0, queue = null, dark = false, ground = null, eye = V(), run = {}; const kinds = {}, actors = [];

  // ---------------------------------------------------------------- the moves, once per body: turns of its own bones, where the feet stand, metres a stride covers
  async function table() { if (moves) return moves; const r = await fetch(DIR + 'moves.json?v=' + VER); if (!r.ok) throw Error('moves ' + r.status); const j = await r.json(), b = atob(j.data), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); j.d = new Int16Array(u.buffer); return moves = j; }
  const LEG = ['UpLeg.', 'LowLeg.', 'Foot.', 'Toes.'];
  /** places and turns of a leg in the body's own space */
  function leg(b, s, o) {
    const [U, L, F, B] = LEG.map(n => b.bone[n + s]), H = b.bone.Hips; o.Uq.copy(H.quaternion).multiply(U.quaternion); o.U.copy(U.position).applyQuaternion(H.quaternion).add(H.position); o.Lq.copy(o.Uq).multiply(L.quaternion); o.L.copy(L.position).applyQuaternion(o.Uq).add(o.U);
    o.Fq.copy(o.Lq).multiply(F.quaternion); o.F.copy(F.position).applyQuaternion(o.Lq).add(o.L); o.B.copy(B.position).applyQuaternion(o.Fq).add(o.F); return o;
  }
  const blankLeg = () => ({ U: V(), L: V(), F: V(), B: V(), Uq: Q(), Lq: Q(), Fq: Q(), to: V(), tq: Q() });
  function bake(K) {
    const b = K.doll, N = moves.bones, tracks = K.track = {}, q = Q(), hy = b.rest.Hips.p.y, o = blankLeg(), rest = {}; b.toRest(); for (const s of SIDES) { leg(b, s, o); rest[s] = { a: o.F.y, b: o.B.y }; }
    const make = (name, from, lay, extra, rounds = 1) => {
      const c0 = moves.clips[from], c = { ...c0, n: c0.n * rounds, sec: c0.sec * rounds }, t = tracks[name] = { n: c.n, sec: c.sec, q: new Float32Array(c.n * N.length * 4), h: new Float32Array(c.n * 3), on: { L: new Uint8Array(c.n), R: new Uint8Array(c.n) }, hand: lay?.hand || { L: 'relaxed', R: 'relaxed' }, dy: 0 }, balls = { L: [], R: [] }; let low = 9;
      for (let i = 0; i < c.n; i++) {
        N.forEach((n, k) => { const at = c.at + (i % c0.n * N.length + k) * 3, x = moves.d[at] / 32767, y = moves.d[at + 1] / 32767, z = moves.d[at + 2] / 32767, B = b.bone[n]; if (!B) return; B.quaternion.copy(b.rest[n].q).multiply(q.set(x, y, z, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)))); const l = lay?.turn[n]; if (l) B.quaternion.multiply(q.set(l[1], l[2], l[3], l[0])); });
        const h = i % c0.n * 3; b.bone.Hips.position.set(c.hip[h] * hy, c.hip[h + 1] * hy, c.hip[h + 2] * hy); if (lay?.shift) b.bone.Hips.position.add(V(...lay.shift)); extra?.(i / c.n);
        N.forEach((n, k) => b.bone[n]?.quaternion.toArray(t.q, (i * N.length + k) * 4)); b.bone.Hips.position.toArray(t.h, i * 3); for (const s of SIDES) { leg(b, s, o); balls[s].push([o.B.y - rest[s].b, o.B.z, o.F.y - rest[s].a]); low = Math.min(low, o.B.y - rest[s].b); }
      }
      t.dy = -low; if (name === 'walk') { const v = []; for (const s of SIDES) balls[s].forEach((p, i) => { const g = balls[s][(i + 1) % c.n]; if (p[0] - low < .022 && g[0] - low < .022 && g[1] < p[1]) { t.on[s][i] = 1; v.push(p[1] - g[1]); } }); v.sort((x, y) => x - y); t.stride = v[v.length >> 1] * c.n; const z = balls.L.filter((_, i) => t.on.L[i]).map(p => p[1]); t.mid = (Math.max(...z) + Math.min(...z)) / 2; } else for (const s of SIDES) t.on[s].fill(1);
      if (from === 'sit') { let h = 0; for (const s of SIDES) { leg(b, s, o); h += o.U.y / 2; } t.seat = h; } return t;
    };
    make('walk', 'walk'); make('stand', 'stand', K.rig.stand); make('talk', 'talk'); make('listen', 'listen'); make('sit', 'sit', K.rig.sit);
    // a greeting: the stand of this person with one arm up, the forearm goes to and fro
    const P = n => V().setFromMatrixPosition(b.bone[n].matrixWorld), W = n => Q().setFromRotationMatrix(b.bone[n].matrixWorld), set = (n, w) => { const B = b.bone[n]; B.quaternion.copy(new T.Quaternion().setFromRotationMatrix(B.parent.matrixWorld).invert().multiply(w)); b.refresh(); }, aim = (n, to, d) => set(n, Q().setFromUnitVectors(P(to).sub(P(n)).normalize(), d.normalize()).multiply(W(n)));
    const s = K.rig.stand.hand.R === 'relaxed' || K.rig.stand.hand.R === 'open' ? 'R' : 'L', side = Math.sign(b.inv && V().setFromMatrixPosition(new T.Matrix4().copy(b.inv['UpperArm.' + s]).invert()).x) || 1, still = { ...K.rig.stand, turn: Object.fromEntries(Object.entries(K.rig.stand.turn).filter(([n]) => !(n.endsWith('.' + s) && /Arm|arm|Shoulder|Hand/.test(n)))) };
    const w = make('wave', 'stand', still, u => { const a = Math.sin(u * TAU * 10) * .30; b.refresh(); aim('UpperArm.' + s, 'Forearm.' + s, V(side * .70, -.42, .58)); aim('Forearm.' + s, 'Hand.' + s, V(side * (.20 + a), .95, .26)); const f = P('Hand.' + s).sub(P('Forearm.' + s)).normalize(), across = V(-side, 0, .25).addScaledVector(f, -V(-side, 0, .25).dot(f)).normalize(), F = (x, y) => Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, V().crossVectors(x, y))), fd = P('Fingers1.' + s).sub(P('Hand.' + s)).normalize(), ac = P('Index1.' + s).sub(P('Little1.' + s)); ac.addScaledVector(fd, -ac.dot(fd)).normalize(); set('Hand.' + s, F(across, f.clone().add(V(side * a * .4, 0, .06)).normalize()).multiply(F(ac, fd).invert()).multiply(W('Hand.' + s))); });
    w.hand = { ...K.rig.stand.hand, [s]: 'open' };
    // both arms free of the own stand: a paper held before the chest, a cup that goes up to the mouth now and then, a hand that holds a string
    const bare = l => ({ ...l, turn: Object.fromEntries(Object.entries(l.turn).filter(([n]) => !/Arm|arm|Shoulder|Hand/.test(n))) }), of = k => k === s ? side : -side, wrist = (k, x, y, z) => { const H = 'Hand.' + k, f = P(H).sub(P('Forearm.' + k)).normalize(), pal = V(x, y, z).addScaledVector(f, -V(x, y, z).dot(f)).normalize(), F = (n, d) => { const u = V().crossVectors(d, n); return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(u, d, n)); }, d = P('Fingers1.' + k).sub(P(H)).normalize(), a = P('Index1.' + k).sub(P('Little1.' + k)); a.addScaledVector(d, -a.dot(d)).normalize(); set(H, F(pal, f).multiply(F(a, d).invert()).multiply(W(H))); }; // the thumb side of the hand to x, y, z
    make('read', 'stand', bare(K.rig.stand), u => { const v = Math.sin(u * TAU * 2) * .02; b.refresh(); for (const k of SIDES) { const x = of(k); aim('UpperArm.' + k, 'Forearm.' + k, V(x * .20, -.88, .42)); aim('Forearm.' + k, 'Hand.' + k, V(-x * .20, .34 + v, .92)); wrist(k, 0, 1, -.2); } b.bone.Head.quaternion.multiply(q.setFromAxisAngle(X, .20 + v)); b.bone.Neck.quaternion.multiply(q.setFromAxisAngle(X, .10)); }).hand = { L: 'grip', R: 'grip' };
    const sip = make('sip', 'sit', { ...K.rig.sit, turn: Object.fromEntries(Object.entries(K.rig.sit.turn).filter(([n]) => !(n.endsWith('.' + s) && /Arm|arm|Shoulder|Hand/.test(n)))) }, u => { const up = sm((u - .42) / .13) * (1 - sm((u - .70) / .13)); b.refresh(); aim('UpperArm.' + s, 'Forearm.' + s, V(side * .30, -.85, .42).lerp(V(side * .42, -.42, .80), up)); aim('Forearm.' + s, 'Hand.' + s, V(-side * .22, .02, .97).lerp(V(-side * .55, .80, -.05), up)); wrist(s, 0, 1, 0); b.bone.Head.quaternion.multiply(q.setFromAxisAngle(X, -.10 * up)); }, 2); sip.hand = { ...K.rig.sit.hand, [s]: 'grip' }; sip.side = s;
    b.toRest(); b.refresh(); aim('UpperArm.' + s, 'Forearm.' + s, V(side * .42, -.80, .36)); aim('Forearm.' + s, 'Hand.' + s, V(side * .30, .42, .86)); wrist(s, 0, 1, 0); K.string = { side: s, q: ['UpperArm.', 'Forearm.', 'Hand.'].map(n => [n + s, b.bone[n + s].quaternion.clone()]) }; b.toRest();
  }
  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------- a kind: its files, loaded when the first of them comes near; one file at a time
  function steal(K, level) { const b = K.doll, t = { meshes: b.meshes, mix: b.mix, names: b.meshes[0].userData.bones }; for (const m of t.meshes) { b.group.remove(m); m.geometry.boundingSphere = new T.Sphere(V(0, b.rig.skull * .5, 0), b.rig.skull * .72); } for (const x of t.mix) { const g = x.mesh.geometry; g.deleteAttribute('position'); g.deleteAttribute('normal'); x.pos = x.nor = null; } b.kept?.clear(); b.meshes = []; b.mix = []; b.skeleton?.dispose(); b.skeleton = null; b.shown = b.want = b.job = null; K.level[level] = t; }
  function want(id, level) {
    const K = kinds[id] ||= { id, level: {}, ask: {} }; if (K.level[level] || K.ask[level] || queue || performance.now() < failed) return queue; const mine = run;
    return K.ask[level] = queue = (async () => {
      await table(); if (!K.doll) { const d = await window.CastBody.load(id, { dir: DIR, level, outfit: 'street', version: VER, renderer: window.app?.engine?.renderer }); if (!d.shown) throw Error('no ' + id); if (mine !== run) { d.dispose(); return; } K.doll = d; K.rig = d.rig; bake(K); }
      else if (!await K.doll.use(level, 'street') && mine === run) throw Error('no ' + id + ' ' + level); if (mine !== run) return; steal(K, level);
    })().catch(x => { console.warn('street people', x); failed = performance.now() + 8000; K.ask[level] = null; }).then(() => { if (mine === run) queue = null; });
  }
  let ready = null;
  function load() { return ready ||= (async () => { const mine = run; for (const id in KINDS) { while (queue) await queue; await want(id, 'far'); if (mine !== run) return false; } await cards.load(); return mine === run && Object.keys(KINDS).every(id => kinds[id]?.level.far); })().then(ok => { if (!ok) ready = null; return ok; }, x => { console.warn('street people', x); ready = null; return false; }); }

  // ---------------------------------------------------------------- one body
  function tint(m, a, part, cut, far) { // dyes and coat of this person, and coming and going as fine grain
    const f = m.onBeforeCompile, key = m.customProgramCacheKey.call(m), U = a.u, cloth = part === 'Body'; // cut: this level fills the grains between x and y
    m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.uniforms.castFill = a.body.fill; if (sh.uniforms.foldW) sh.uniforms.foldW = { value: a.body.foldW }; Object.assign(sh.uniforms, U); sh.uniforms.spCut = { value: cut };
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 spA, spB, spTA, spTB, spFur; uniform vec2 spKeen; uniform vec2 spCut;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n if (spCut.y - spCut.x < .999) { float gr = ${noise}; if (gr < spCut.x || gr >= spCut.y) discard; }`)
        .replace('float castRough = 1.;', cloth ? `{ vec3 sn = normalize(diffuseColor.rgb + vec3(1e-4)); float a1 = step(spKeen.x, 1.) * smoothstep(spKeen.x, mix(spKeen.x, 1., .5), dot(sn, spA)), b1 = step(spKeen.y, 1.) * smoothstep(spKeen.y, mix(spKeen.y, 1., .5), dot(sn, spB)) * (1. - a1); ${far ? 'a1 *= step(.5, vColor.a); b1 *= step(.5, vColor.a); ' : ''}float lu = dot(diffuseColor.rgb, vec3(.3, .6, .1)); diffuseColor.rgb = mix(mix(diffuseColor.rgb * spFur, spTA * lu, a1), spTB * lu, b1); }\n float castRough = 1.;` : 'diffuseColor.rgb *= spFur;\n float castRough = 1.;'); };
    m.customProgramCacheKey = () => key + '|street' + (cloth ? 1 : 0) + (far ? 'far' : '');
  }
  class Actor {
    constructor(K) {
      this.K = K; const b = this.body = new window.CastBody.Body(K.id, { dir: DIR, level: 'lo', outfit: 'street' }), rig = b.rig = K.rig, top = b.topNode = new T.Group(); top.name = 'Rig'; b.group.add(top); b.bone = {}; b.inv = {}; b.rest = {}; // as Body.open does, without a file
      for (const j of rig.bones) { const x = new T.Bone(); x.name = j.name.replace(/[.\s]/g, ''); x.position.fromArray(j.t); x.quaternion.fromArray(j.q); (b.bone[j.parent] || top).add(x); b.bone[j.name] = x; b.inv[j.name] = K.doll.inv[j.name]; b.rest[j.name] = K.doll.rest[j.name]; }
      b.scale = rig.height / rig.skull; b._start(); b.shown = 'street'; b.failedAt = 0; b.face.r = Math.random; this.hang = window.SkirtHang?.(b) || null;
      this.root = new T.Group(); this.root.name = 'street person ' + K.id; this.root.add(b.group); this.level = {}; this.now = null; this.u = { spA: { value: V() }, spB: { value: V() }, spTA: { value: V(1, 1, 1) }, spTB: { value: V(1, 1, 1) }, spFur: { value: V(1, 1, 1) }, spKeen: { value: new T.Vector2(...KINDS[K.id].keen) } };
      this.legs = { L: blankLeg(), R: blankLeg() }; this.feet = { L: {}, R: {} }; this.of = null; this.fade = 0; this.time = Math.random() * 50; actors.push(this);
    }
    wear(level) {
      const t = this.K.level[level], b = this.body; if (this.level[level] || !t) return this.level[level]; const S = new T.Skeleton(t.names.map(n => b.bone[n]), t.names.map(n => b.inv[n])), o = this.level[level] = { meshes: [], mix: [], S, seen: 0, own: new Set(), cut: new T.Vector2(0, .002) }; // while it comes it is there for the graphics chip, not for the eye
      for (const m of t.meshes) {
        const g = new T.BufferGeometry(), x = t.mix.find(q => q.mesh === m); for (const n in m.geometry.attributes) g.setAttribute(n, m.geometry.attributes[n]); g.setIndex(m.geometry.index); g.boundingSphere = m.geometry.boundingSphere;
        const keep = m.material.userData; m.material.userData = {}; const M = m.material.clone(); m.material.userData = keep; M.userData = { ...keep }; M.onBeforeCompile = m.material.onBeforeCompile; M.customProgramCacheKey = m.material.customProgramCacheKey; tint(M, this, m.userData.part, o.cut, level === 'far');
        const s = new T.SkinnedMesh(g, M); s.name = m.name; s.bind(S, new T.Matrix4()); s.receiveShadow = true; s.castShadow = false; s.visible = false; s.userData = { ...m.userData, fwSolid: false }; o.meshes.push(s); b.group.add(s);
        if (x) { const y = Object.assign(Object.create(Object.getPrototypeOf(x)), x); y.mesh = s; y.L = x.L.map(l => ({ ...l, w: 0 })); y.pos = new T.BufferAttribute(x.base.slice(), 3); y.pos.usage = T.DynamicDrawUsage; g.setAttribute('position', y.pos); y.nbuf = new T.InterleavedBuffer(x.nbuf.array.slice(), 4); y.nbuf.setUsage(T.DynamicDrawUsage); y.nor = new T.InterleavedBufferAttribute(y.nbuf, 3, 0, true); g.setAttribute('normal', y.nor); o.own.add(y.pos).add(y.nor); o.mix.push(y); }
      }
      window.CityFinish?.bodyLight?.({ traverse: f => o.meshes.forEach(f) }); if (dark) for (const m of o.meshes) window.CityFinish?.lamplight?.(m.material);
      const mix = b.mix, bend = b.bend, on = new Set(t.names); b.mix = o.mix; b._bends(); o.bend = b.bend; b.mix = mix; b.bend = bend; o.J = { ...b.rig.helpers, rules: b.rig.helpers.rules.filter(q => on.has(q.bone)) }; return o;
    }
    /** The next mesh; its pictures go up before it, one a frame, and their unpacked copies are let go. */
    reveal(o) { const m = o.meshes[o.seen], M = m.material, R = window.app?.engine?.renderer, t = [M.map, M.normalMap, M.userData.foldMap].find(t => t && t.onUpdate && !t.sent); if (t && R?.initTexture) { t.sent = true; R.initTexture(t); return; } m.visible = true; o.seen++; }
    /** Shows this fineness as soon as it is there (its meshes come one a frame); the one before goes grain by grain, on the same bones. */
    show(level) {
      if (this.now === level) return true; if (this.old) return !!this.now; const o = this.wear(level); if (!o) return !!this.now;
      if (o.seen < o.meshes.length) { if (cold && level === 'far') for (const m of o.meshes) { m.visible = true; o.seen++; } else this.reveal(o); if (o.seen < o.meshes.length) return !!this.now; }
      const b = this.body; this.old = this.now; this.swap = this.old && this.of.out < 1.3 ? 0 : 1; this.now = level; b.meshes = o.meshes; b.mix = o.mix; b.skeleton = o.S; b.level = level; b.bend = o.bend; b.helpers.J = o.J; b.fresh = true; return true;
    }
    /** How much of him is seen: against the card, against the level before, against the lens. */
    grain(dt) {
      const F = this.fade * this.lens; if (this.swap < 1) this.swap = Math.min(1, this.swap + dt / SWAP); if (this.swap >= 1) this.old = null; const d = this.of.far;
      for (const k in this.level) { const o = this.level[k], on = k === this.now || k === this.old; if (o.seen < o.meshes.length) continue; if (on) k === this.now ? o.cut.set(0, F * this.swap) : o.cut.set(F * this.swap, F); for (const m of o.meshes) { m.visible = on && F > .01 && !m.userData.off; m.castShadow = k === this.now && F > .5 && d < 14 && m.userData.part !== 'Hair'; } }
      if (this.prop) this.prop.visible = F > .5;
    }
    take(m) {
      const f = m.userData.townFolk, r = k => { const x = Math.sin((f.no + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }, D = this.K.id, spec = KINDS[D], u = this.u; this.of = f; this.m = m; f.cast = this; this.fade = f.card > 0 && f.out < 1.3 ? 0 : 1; this.go = true; this.from = this.move = null; this.posed = false; this.lens = 1; this.drop = 0; this.rootY = null; this.gaze = null; this.next = 0; this.mouth = 1 + r(5) * 3; this.p = f.no * 1.37 % 7;
      this.size = f.size; this.stoop = (r(2) - .5) * .07; this.arms = 1.15 + .4 * r(3); const s = this.body.scale * this.size; this.root.scale.set(-s, s, s); this.root.position.set(0, 0, 0);
      const w = dyes(D, f.coat); this.old = null; this.swap = 1;
      u.spFur.value.set(...w.fur); u.spTA.value.set(...w.A); u.spTB.value.set(...w.B); u.spKeen.value.set(...w.keen); for (const [n, i] of [['spA', 0], ['spB', 1]]) { const k = lin(spec.dye[i][0]); u[n].value.set(k.r, k.g, k.b).normalize(); }
      this.feet.L = {}; this.feet.R = {}; m.add(this.root); this.hang?.reset(); this.body.last = null;
    }
    give() { const f = this.of; if (!f) return; f.cast = null; this.root.parent?.remove(this.root); this.prop?.parent?.remove(this.prop); this.prop = null; this.of = this.m = null; this.fade = 0; for (const k in this.level) for (const m of this.level[k].meshes) m.visible = false; this.now = this.old = null; }
    get metres() { return this.K.track.walk.stride * this.body.scale * this.size; }

    // ------------------------------------------------------------ one step of his life
    drive(kind, ph, dt, f) {
      if (!(dt >= 0) || !this.now) return; const b = this.body, K = this.K, N = moves.bones, name = MOVE[kind] || 'stand', m = this.m, S = b.scale * this.size; dt = Math.min(dt, .12); this.time += dt;
      if (name !== this.move) { this.from = this.move; this.fph = this.ph; this.move = name; this.mix = this.from ? 0 : 1; this.since = 0; const h = K.track[name].hand; b.hand = { ...h, ...(f.holds ? { [K.string.side]: 'fist' } : {}) }; b.mood(name === 'talk' || name === 'wave' ? 'smile' : 'calm', name === 'wave' ? 1 : .8); }
      this.since += dt; this.mix = Math.min(1, this.mix + dt / (name === 'wave' || this.from === 'wave' ? .5 : .36)); const t = K.track[name], at = name === 'walk' ? ph : (ph + this.p) / t.sec, fr = ((at % 1) + 1) % 1; this.ph = fr; if (this.from) this.fph = this.from === 'walk' ? this.fph : (this.fph + dt / K.track[this.from].sec) % 1;
      const old = this.mix < 1 ? K.track[this.from] : null, k = sm(this.mix), H = b.bone.Hips, n = t.n, i = Math.floor(fr * n) % n, j = (i + 1) % n, w = fr * n - Math.floor(fr * n), oi = old ? Math.floor(this.fph * old.n) % old.n : 0, c4 = N.length;
      for (let c = 0; c < c4; c++) { const B = b.bone[N[c]]; if (!B) continue; const q = B.quaternion.fromArray(t.q, (i * c4 + c) * 4).slerp(_q.fromArray(t.q, (j * c4 + c) * 4), w); if (old) q.copy(_p.fromArray(old.q, (oi * c4 + c) * 4).slerp(q, k)); }
      for (let a = 0; a < 3; a++) { let v = t.h[i * 3 + a] * (1 - w) + t.h[j * 3 + a] * w; if (a === 1) v += t.dy; if (old) v = (old.h[oi * 3 + a] + (a === 1 ? old.dy : 0)) * (1 - k) + v * k; H.position.setComponent(a, v); }
      b.bone.Chest.quaternion.multiply(_q.setFromAxisAngle(X, this.stoop)); b.bone.Head.quaternion.multiply(_q.setFromAxisAngle(X, (name === 'stand' || name === 'sit' || name === 'sip' ? 0 : KINDS[K.id].nod) - this.stoop * .7));
      if (name === 'walk' || this.from === 'walk' && old) { const g = 1 - this.arms; for (const s of SIDES) { const B = b.bone['UpperArm.' + s]; B.quaternion.slerp(_q.fromArray(K.track.walk.mean ||= this.mean(N), N.indexOf('UpperArm.' + s) * 4), g * (name === 'walk' ? k : 1 - k)); } }
      if (f.holds) for (const [n, q] of K.string.q) b.bone[n].quaternion.slerp(q, n[0] === 'U' ? .8 : .92);
      const sit = name === 'sit' || name === 'sip'; if (!sit && name !== 'walk') { const g = Math.sin(this.time * .55 + this.p) * sm(this.since * .6), a = Math.sign(g) * sm(Math.abs(g) * 1.6); H.position.x += a * .020 / S; H.position.y -= .004 * Math.abs(a) / S; b.bone.Spine.quaternion.multiply(_q.setFromAxisAngle(Y, a * .03)); } // weight from one leg to the other
      if (sit) H.position.y += (.52 + KINDS[K.id].hip * this.size - t.seat * S) / S - t.dy; this.stand(name, t, i, dt, S, sit, m);
      const far = this.now === 'far' && !this.old; if (!far) this.look(f, dt, name); m.updateMatrix(); m.parent ? m.matrixWorld.multiplyMatrices(m.parent.matrixWorld, m.matrix) : m.matrixWorld.copy(m.matrix); this.root.updateMatrix(); this.root.matrixWorld.multiplyMatrices(m.matrixWorld, this.root.matrix);
      this.posed = true; if (far) b.refresh(); else b.after(null, null, this.time); if (this.hang) { this.hang.after(this.time); b.refresh(); } this.holding(name, S);
    }
    /** A paper between both hands, a cup in one: they follow the hands, whatever the body. */
    holding(name, S) {
      const kind = name === 'read' ? 'paper' : name === 'sip' ? 'cup' : null, b = this.body; if (this.prop?.userData.kind !== kind) { this.prop?.parent?.remove(this.prop); this.prop = kind && this.mix > .3 ? thing(kind, this.of.no) : null; if (this.prop) { this.prop.visible = false; this.m.add(this.prop); } } if (!this.prop) return;
      const P = this.prop, inv = _m.copy(this.m.matrixWorld).invert(), at = (n, v) => v.setFromMatrixPosition(b.bone[n].matrixWorld).applyMatrix4(inv);
      if (kind === 'cup') { const s = this.K.track.sip.side; at('Fingers1.' + s, _a); at('Thumb1.' + s, _b); at('Hand.' + s, _c); const up = clamp((_a.y - this.K.track.sip.seat * 0 - 1.0) / .2), l = Math.sign(_a.x) || 1; P.position.copy(_a).lerp(_b, .35).addScaledVector(_c.sub(_a).normalize(), -.012 * S); P.position.x -= l * .012; P.rotation.set(-.55 * up, 0, l * .15 * up); P.position.y -= .045; return; }
      at('Fingers1.L', _a); at('Fingers1.R', _b); if (_a.x > _b.x) { _c.copy(_a); _a.copy(_b); _b.copy(_c); } const w = _a.distanceTo(_b); at('Head', _c); _c.y += .10; const X1 = _n.copy(_b).sub(_a).normalize(), mid = _a.add(_b).multiplyScalar(.5), N = _c.sub(mid); N.addScaledVector(X1, -N.dot(X1)).normalize().lerp(_f.set(0, 0, -1), .25).normalize(); const Y1 = _f.crossVectors(N, X1).normalize(); P.quaternion.setFromRotationMatrix(_m2.makeBasis(X1, Y1, N.crossVectors(X1, Y1))); P.position.copy(mid).addScaledVector(Y1, .085); P.scale.set(Math.max(.18, w + .03) / .42, 1, 1);
    }
    mean(N) { const t = this.K.track.walk, o = new Float32Array(N.length * 4), a = Q(); N.forEach((_, c) => { a.fromArray(t.q, c * 4); for (let i = 1; i < t.n; i++) a.slerp(_q.fromArray(t.q, (i * N.length + c) * 4), 1 / (i + 1)); a.toArray(o, c * 4); }); return o; }
    /** Feet stay where they were put down, on the stone that is there; a standing person who turns takes small steps. */
    stand(name, t, i, dt, S, sit, m) {
      const b = this.body, H = b.bone.Hips, th = m.rotation.y, c = Math.cos(th), s = Math.sin(th), px = m.position.x, pz = m.position.z, own = m.position.y, G = ground && !sit ? (x, z) => Math.min(1.32, ground(x, z)) : null, flat = !G || Math.abs(G(px, pz) - own) > .05;
      if (this.lx !== undefined && Math.hypot(px - this.lx, pz - this.lz) > 1.5) { this.feet.L = {}; this.feet.R = {}; this.rootY = null; } 
      const go = name === 'walk'; let mx = 0, mz = 0; // his feet go where he goes: sideways, back, a longer or shorter step than the clip's
      if (go) { const dx = px - (this.lx ?? px), dz = pz - (this.lz ?? pz), dp = wrap((this.ph - (this.was ?? this.ph)) * TAU) / TAU, l = Math.hypot(dx, dz), W = this.way ||= [0, 1]; if (dt > 0 && Math.abs(dp) > 1e-4 && l > 1e-4) { const q = Math.sign(dp) * clamp(l / (Math.abs(dp) * this.metres), .5, 1.6) / l, X1 = (dx * c - dz * s) * q, Z1 = Math.max(.1, (dx * s + dz * c) * q), u = 1 - Math.exp(-dt / .10); W[0] += (X1 - W[0]) * u; W[1] += (Z1 - W[1]) * u; } mx = W[0]; mz = W[1] - 1; } else this.way = null;
      this.was = this.ph; this.lx = px; this.lz = pz; let low = 9;
      for (const k of SIDES) {
        const o = leg(b, k, this.legs[k]), F = this.feet[k], other = this.feet[k === 'L' ? 'R' : 'L'], reach = go ? o.B.z * S - t.mid * S : 0, bx = -o.B.x * S + reach * mx, bz = o.B.z * S + reach * mz, wx = px + bx * c + bz * s, wz = pz - bx * s + bz * c, walk = go; let lift = 0;
        if (F.x === undefined) Object.assign(F, { x: wx, z: wz, a: th, ox: 0, oz: 0, oa: 0, on: true, t: 0 });
        const down = walk ? t.on[k][i] : 1;
        if (F.t > 0) { F.t += dt / (walk ? .2 : .36); const u = sm(F.t); F.ox = F.sx * (1 - u); F.oz = F.sz * (1 - u); F.oa = F.sa * (1 - u); lift = .045 * Math.sin(Math.PI * clamp(F.t)); if (F.t >= 1) { F.t = 0; F.on = false; } }
        else if (down) { if (!F.on) { F.on = true; F.x = wx + F.ox; F.z = wz + F.oz; F.a = th + F.oa; } F.ox = F.x - wx; F.oz = F.z - wz; F.oa = wrap(F.a - th); const d = Math.hypot(F.ox, F.oz), far = Math.abs(F.oa); if (d > .42 || far > 1) { const e = Math.min(1, .42 / Math.max(d, 1e-6)); F.ox *= e; F.oz *= e; F.oa = clamp(F.oa, -1, 1); }
          if (walk ? d > .34 && !(other.t > 0) : !(other.t > 0) && (d > .10 || far > .32 || this.since > .5 && (d > .03 || far > .14))) { F.sx = F.ox; F.sz = F.oz; F.sa = F.oa; F.t = 1e-3; } }
        else { F.on = false; const e = Math.exp(-dt / .08); F.ox *= e; F.oz *= e; F.oa *= e; }
        const g = flat ? own : G(wx + F.ox, wz + F.oz); F.g = F.g === undefined || Math.abs(F.g - g) > .5 ? g : F.g + (g - F.g) * (1 - Math.exp(-dt / (g > F.g ? .035 : .07))); low = Math.min(low, F.g);
        const rx = (o.B.x - o.F.x) * S, rz = (o.F.z - o.B.z) * S, ca = Math.cos(F.oa), sa = Math.sin(F.oa), tx = bx + F.ox * c - F.oz * s + rx * ca + rz * sa, tz = bz + F.ox * s + F.oz * c - rx * sa + rz * ca; o.to.set(-tx / S, 0, tz / S); o.lift = lift; o.tq.setFromAxisAngle(Y, -F.oa).multiply(o.Fq);
      }
      this.rootY = this.rootY === null || Math.abs(this.rootY - low) > .5 ? low : this.rootY + (low - this.rootY) * (1 - Math.exp(-dt / .09)); this.root.position.y = this.rootY - own; let need = 0;
      const seat = sit ? H.position.y - this.legs.L.U.y : 0; for (const k of SIDES) { const o = this.legs[k], a = o.U.distanceTo(o.L), e = o.L.distanceTo(o.F), max = (a + e) * .997; o.a = a; o.e = e; o.to.y = (sit ? b.rest['Foot.' + k].y ||= this.sole(k) : o.F.y) + (o.lift + this.feet[k].g - this.rootY) / S; const h2 = (o.to.x - o.U.x) ** 2 + (o.to.z - o.U.z) ** 2; if (!sit && h2 < max * max) need = Math.max(need, o.U.y - o.to.y - Math.sqrt(max * max - h2)); }
      this.drop += (need - this.drop) * (need > this.drop ? 1 : 1 - Math.exp(-dt / .12)); const d = Math.min(this.drop, .16); H.position.y -= d;
      for (const k of SIDES) if (!sit || this.legs[k].U.y - this.legs[k].to.y < .84 * (this.legs[k].a + this.legs[k].e)) this.reach(b, k, this.legs[k], d); // a child's feet hang from the chair
    }
    sole(k) { return _v.setFromMatrixPosition(_m.copy(this.body.inv['Foot.' + k]).invert()).y; }
    /** hip and knee so that the foot is at o.to */
    reach(b, k, o, d) {
      o.U.y -= d; o.L.y -= d; o.F.y -= d; const v1 = _a.copy(o.L).sub(o.U), v2 = _b.copy(o.F).sub(o.L), to = _c.copy(o.to).sub(o.U), D = clamp(to.length(), Math.abs(o.a - o.e) + .02, (o.a + o.e) * .9985), b0 = v1.angleTo(v2), b1 = Math.acos(clamp((D * D - o.a * o.a - o.e * o.e) / (2 * o.a * o.e), -1, 1)), n = _n.crossVectors(v1, v2), f = _f.copy(X).applyQuaternion(b.bone.Hips.quaternion); if (n.dot(f) < 0) n.set(0, 0, 0); n.addScaledVector(f, .002).normalize();
      _q.setFromAxisAngle(n, b1 - b0); o.Lq.premultiply(_q); v2.applyQuaternion(_q).add(v1); _q.setFromUnitVectors(v2.normalize(), to.normalize()); o.Uq.premultiply(_q); o.Lq.premultiply(_q);
      b.bone['UpLeg.' + k].quaternion.copy(b.bone.Hips.quaternion).invert().multiply(o.Uq); b.bone['LowLeg.' + k].quaternion.copy(o.Uq).invert().multiply(o.Lq); b.bone['Foot.' + k].quaternion.copy(o.Lq).invert().multiply(o.tq);
    }
    look(f, dt, name) {
      const face = this.body.face, want = f.want || 0; this.next -= dt; this.mouth -= dt;
      if (want) { const d = this.far || 3, z = clamp(Math.atan2(this.body.rig.height * this.size * .93 - 1.86, d) * 57.3, -12, 10); if (this.gaze === null || Math.abs(this.gaze - want) > .05) { this.gaze = want; face.look(want * 57.3, z, .1, .72); } this.next = Math.max(this.next, .6); }
      else if (this.next < 0) { this.gaze = null; this.next = 2 + Math.random() * 4; const a = name === 'walk' ? 14 : name === 'sit' ? 30 : 24; Math.random() < .4 ? face.look(0, 2) : face.look((Math.random() * 2 - 1) * a, Math.random() * 6 - 1); }
      if ((name === 'talk' || name === 'sit') && this.mouth < 0) this.mouth = this.body.say(TALK[Math.floor(Math.random() * TALK.length)], .95, .85) + .4 + Math.random() * (name === 'sit' ? 5 : 1.6);
    }
    /** where the hand with the string is, seen from his place */
    hand(out) { return out.setFromMatrixPosition(this.body.bone['Fingers1.' + this.K.string.side].matrixWorld).sub(this.m.position); }
    /** Gives back what is his alone; buffers that he shares with his kind stay. */
    unwear(l) { const o = this.level[l]; if (!o) return; delete this.level[l]; o.S.dispose(); for (const m of o.meshes) { m.parent?.remove(m); for (const n of Object.keys(m.geometry.attributes)) if (!(o.own.has(m.geometry.attributes[n]))) m.geometry.deleteAttribute(n); m.geometry.setIndex(null); m.geometry.dispose(); m.material.dispose(); } }
    dispose() { this.give(); for (const l in this.level) this.unwear(l); }
  }
  const _q = Q(), _p = Q(), _a = V(), _b = V(), _c = V(), _n = V(), _f = V(), _v = V(), _m = new T.Matrix4(), _m2 = new T.Matrix4();
  // ---------------------------------------------------------------- what they hold: a folded newspaper, a cup
  const things = {};
  function thing(kind, no) {
    const t = things[kind] ||= (() => {
      if (kind === 'cup') { const g = new T.LatheGeometry([[0, 0], [.024, 0], [.028, .004], [.034, .03], [.038, .075], [.0395, .082], [.037, .083], [.034, .072], [.030, .02], [0, .016]].map(q => new T.Vector2(...q)), 20); return { g, m: ['#e9e3d6', '#7f9a93', '#b4694e'].map(c => new T.MeshStandardMaterial({ color: new T.Color(c).convertSRGBToLinear(), roughness: .38, side: T.DoubleSide })) }; }
      const g = new T.PlaneGeometry(.42, .30, 12, 6), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) / .21, y = a.getY(i) / .15; a.setZ(i, .035 * Math.pow(Math.abs(x), 1.4) - .012 * Math.sin(Math.abs(x) * 3.1) + .012 * y * y * (y > 0 ? 1 : .2)); } g.computeVertexNormals();
      const c = document.createElement('canvas'); c.width = c.height = 256; const k = c.getContext('2d'); if (k) { k.scale(1, 4 / 3); k.fillStyle = '#e6e0d2'; k.fillRect(0, 0, 256, 192); k.fillStyle = '#6d675d'; for (const x0 of [10, 136]) { k.fillRect(x0, 10, 110, 9); for (let q = 0; q < 2; q++) for (let r = 0; r < 24; r++) if (q || r > 9) k.fillRect(x0 + q * 57, 28 + r * 6.4, 52 - (r % 5 === 4 ? 20 : 0), 1.6); k.fillStyle = '#a19b8f'; k.fillRect(x0, 28, 52, 52); k.fillStyle = '#6d675d'; } k.fillStyle = 'rgba(60,50,40,.18)'; k.fillRect(127, 0, 2, 192); } const map = new T.CanvasTexture(c); map.encoding = T.sRGBEncoding; return { g, m: [new T.MeshStandardMaterial({ map, roughness: .95, side: T.DoubleSide })] };
    })(), o = new T.Mesh(t.g, t.m[no % t.m.length]); o.name = 'street person ' + kind; o.userData = { kind, fwSolid: false }; o.castShadow = false; o.receiveShadow = true; return o;
  }

  // ---------------------------------------------------------------- where they touch the ground: one soft dark mesh for all of them (a spot under each shoe, a wide faint one under the body)
  let touch = null; const _s = V(), SPOTS = 100;
  function contact(root, list) {
    const on = actors.filter(a => a.of && a.posed && a.of.far < 26); if (!touch) { if (!list.length) return; const g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec3 c; void main() { c = vec3(uv * 2. - 1., instanceMatrix[1][1]); vec4 p = instanceMatrix * vec4(position.x, 0., position.z, 1.); gl_Position = projectionMatrix * modelViewMatrix * p; }', fragmentShader: 'varying vec3 c; void main() { float r = max(0., 1. - dot(c.xy, c.xy)); gl_FragColor = vec4(.03, .03, .05, r * r * c.z); }' }); touch = new T.InstancedMesh(g, m, SPOTS); touch.name = 'street people contact'; touch.frustumCulled = false; touch.renderOrder = 1; touch.userData.fwSolid = false; }
    if (touch.parent !== root) root.add(touch); let n = 0; const put = (x, y, z, a, w, l, k) => { if (n < SPOTS && k > .01) touch.setMatrixAt(n++, _m.compose(_v.set(x, y, z), _q.setFromAxisAngle(Y, a), _s.set(w, k, l))); };
    for (const a of on) { const k = a.fade * a.lens, S = a.size * a.body.rig.height / 1.8, y = a.m.position.y + a.root.position.y; put(a.lx, y + .012, a.lz, 0, 1.05 * S, 1.05 * S, .34 * k); for (const s of SIDES) { const e = a.body.bone['Toes.' + s].matrixWorld.elements, f = a.body.bone['Foot.' + s].matrixWorld.elements, dx = e[12] - f[12], dz = e[14] - f[14], g = a.feet[s].g ?? y, up = Math.max(0, f[13] - g - .1); put((e[12] + f[12]) / 2 + dx * .12, g + .014, (e[14] + f[14]) / 2 + dz * .12, Math.atan2(dx, dz), .21 * S, .40 * S, .62 * k * Math.max(0, 1 - up * 7)); } }
    for (const m of list) { const f = m.userData.townFolk; if (f.card > .01 && f.out < 2) put(m.position.x, m.position.y + .012, m.position.z, 0, .95, .95, .34 * f.card * f.haze); }
    touch.count = n; touch.visible = n > 0; touch.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- far away: picture cards, one mesh a kind
  // pictures: cards/<kind>.webp, 8 x 6 cells of 1:2, cell = pose * 5 + direction; pose 0 stands, 1 to 8 walk; front, 45, 90, 135, 180 degrees, the other side mirrored; the cell is 1.16 times his height
  const cards = {
    count: 0, sheets: {}, ROOM: 40, light: { value: new T.Vector3(.9, .9, .9) },
    async load() {
      const mine = run; await Promise.all(Object.keys(KINDS).map(async id => {
        if (this.sheets[id]) return; const map = await new Promise(ok => { const L = T.TextureLoader && typeof Image !== 'undefined' ? new T.TextureLoader() : null; L ? L.load(DIR + 'cards/' + id + '.webp?v=' + VER, ok, undefined, () => ok(null)) : ok(new T.Texture()); }); if (!map) return; if (mine !== run) { map.dispose(); return; }
        map.generateMipmaps = false; map.minFilter = T.LinearFilter; map.onUpdate = () => { map.onUpdate = null; const m = map.image; map.image = { width: m?.width, height: m?.height }; };
        const g = new T.InstancedBufferGeometry(), at = this.at = [['foot', 4], ['how', 4], ['tA', 3], ['tB', 3], ['fur', 3], ['keen', 2]], spec = KINDS[id], unit = c => { const k = lin(c); return V(k.r, k.g, k.b).normalize(); }; g.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [n, k] of at) g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(this.ROOM * k), k).setUsage(T.DynamicDrawUsage));
        const m = new T.ShaderMaterial({ fog: true, side: T.DoubleSide, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), map: { value: map }, kA: { value: unit(spec.dye[0][0]) }, kB: { value: unit(spec.dye[1][0]) }, light: this.light }, vertexShader: `#include <common>
#include <fog_pars_vertex>
attribute vec4 foot, how; attribute vec3 tA, tB, fur; attribute vec2 keen; varying vec2 a0, a1, cut, ke; varying float mixed; varying vec3 vA, vB, vF; // foot: place and heading; how: height, pose, grains from and to
vec2 cell(float f, vec2 c) { float k = f > 4.5 ? 8. - f : f, i = how.y * 5. + k; return vec2((mod(i, 8.) + c.x * (f > 4.5 ? -1. : 1.) + .5) / 8., 1. - (floor(i / 8.) + 1. - c.y) / 6.); }
void main() { vec2 d = normalize(cameraPosition.xz - foot.xz + 1e-4); float h = how.x * 1.16, s = (atan(d.x, d.y) - foot.w) / .78539816, f = floor(s); mixed = smoothstep(.35, .65, s - f); f = mod(f, 8.); vec2 c = position.xy; a0 = cell(f, c); a1 = cell(mod(f + 1., 8.), c); cut = how.zw; vA = tA; vB = tB; vF = fur; ke = keen;
 vec4 mvPosition = viewMatrix * vec4(foot.xyz + vec3(d.y, 0., -d.x) * c.x * h * .5 + vec3(0., c.y * h, 0.), 1.); gl_Position = projectionMatrix * mvPosition;
 #include <fog_vertex>
}`, fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform sampler2D map; uniform vec3 kA, kB, light; varying vec2 a0, a1, cut, ke; varying float mixed; varying vec3 vA, vB, vF;
void main() { float n = ${noise}; if (n < cut.x || n >= cut.y) discard; vec4 t = texture2D(map, fract(n * 7.13) < mixed ? a1 : a0); if (t.a < .5) discard; vec3 c = sRGBToLinear(t).rgb, u = normalize(c + 1e-4); float lu = dot(c, vec3(.3, .6, .1));
 float a = step(ke.x, 1.) * smoothstep(ke.x, mix(ke.x, 1., .5), dot(u, kA)), b = step(ke.y, 1.) * smoothstep(ke.y, mix(ke.y, 1., .5), dot(u, kB)) * (1. - a); c = mix(mix(c * vF, vA * lu, a), vB * lu, b); gl_FragColor = vec4(c * light, 1.);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
 #include <fog_fragment>
}` }); const o = new T.Mesh(g, m); o.name = 'street people cards ' + id; o.frustumCulled = false; o.visible = false; o.userData.fwSolid = false; g.instanceCount = 0; this.sheets[id] = o;
      }));
    },
    draw(root, list) {
      this.count = 0; const n = {}; for (const m of list) {
        const f = m.userData.townFolk; if (!(f.card > .01) || !(f.haze > .01) || f.out > 2) continue; const o = this.sheets[f.kindId]; if (!o) continue; const i = n[f.kindId] || 0; if (i >= this.ROOM) continue; n[f.kindId] = i + 1; this.count++;
        const A = o.geometry.attributes, w = dyes(f.kindId, f.coat); A.foot.setXYZW(i, m.position.x, m.position.y, m.position.z, m.rotation.y); A.how.setXYZW(i, size(f), f.state === 'walk' ? 1 + Math.floor((((f.ph % 1) + 1) % 1) * 8) % 8 : 0, 1 - f.card, f.haze); A.tA.setXYZ(i, ...w.A); A.tB.setXYZ(i, ...w.B); A.fur.setXYZ(i, ...w.fur); A.keen.setXY(i, ...w.keen);
      }
      for (const id in this.sheets) { const o = this.sheets[id], k = n[id] || 0; if (o.parent !== root) root.add(o); o.geometry.instanceCount = k; o.visible = k > 0; if (k) for (const [a, size] of this.at) { const b = o.geometry.attributes[a]; b.updateRange.count = k * size; b.needsUpdate = true; } }
    },
    hide() { for (const id in this.sheets) this.sheets[id].visible = false; },
    drop() { for (const id in this.sheets) { const o = this.sheets[id]; o.parent?.remove(o); o.geometry.dispose(); o.material.uniforms.map.value?.dispose(); o.material.dispose(); delete this.sheets[id]; } }
  };
  const TONE = { day: [.9, .9, .9], morning: [.86, .82, .78], evening: [.62, .50, .46], night: [.34, .34, .42] }, worn = {}; // how bright a card is by the hour
  /** What a coat number means for a kind: fur and cloth as factors in linear light. */
  function dyes(id, no) { return worn[id + no] ||= (() => { const spec = KINDS[id], keen = [], one = (d, n, i) => { const k = lin(d[0]), to = d[1 + n % (d.length - 1)], c = to ? lin(to) : k, lu = .3 * k.r + .6 * k.g + .1 * k.b; keen[i] = to ? spec.keen[i] : 2; return [c.r / lu, c.g / lu, c.b / lu]; }; return { fur: spec.fur[no % spec.fur.length], A: one(spec.dye[0], no, 0), B: one(spec.dye[1], no * 2 + (no >> 1), 1), keen }; })(); }

  // ---------------------------------------------------------------- who he is: never two of a kind within 8 m where another kind is possible, on the ways of those who walk too
  const spots = f => f.path || [f.at ||= [0, 0]], shades = id => KINDS[id].fur.length * (KINDS[id].dye[0].length - 1);
  function cast(m, people) {
    const f = m.userData.townFolk, may = ROLE[f.id] || ROLE.paper, all = f.id === 'kid' ? may : [...new Set([...may, ...GROWN])], cost = all.map((id, i) => i < may.length ? i * .8 : 4 + i * .1), near = []; f.at = [m.position.x, m.position.z];
    for (const q of people) { const g = q.userData.townFolk; if (q === m || !g.kindId) continue; g.at = [q.position.x, q.position.z]; let d = 99; for (const a of spots(f)) for (const b of spots(g)) d = Math.min(d, Math.hypot(a[0] - b[0], a[1] - b[1])); if (d > 26) continue; near.push([g, d]); const i = all.indexOf(g.kindId); if (i >= 0) cost[i] += f.path && f.path === g.path ? 300 : d < APART ? (f.path && g.path ? .5 : 1) * (6 + (APART - d) * (APART - d) * .6) : (26 - d) * .03; }
    const id = all[cost.indexOf(Math.min(...cost))]; if (id === f.kindId) return; f.cast?.give(); f.kindId = id; f.height = 0; const n = shades(id); let best = 1e9; // his own coat and shirt among those of his kind
    for (let k = 0; k < n; k++) { const no = f.no + k, F = KINDS[id].fur.length, D = KINDS[id].dye[0].length - 1; let c = k * .01; for (const [g, d] of near) if (g.kindId === id) c += ((g.coat % D === no % D ? 2 : 0) + (g.coat % F === no % F ? 1 : 0)) * (30 - d); if (c < best) { best = c; f.coat = no; } }
  }
  // ---------------------------------------------------------------- who is near
  let cold = true, tick = 0, made = -1, swept = 0; const shown = m => { let a = m; while (a) { if (!a.visible) return false; if (!a.parent) return !!a.isScene; a = a.parent; } return false; };
  function near(people, dt, p, camera, o = {}) {
    if (!p || !camera) return; if (dark !== !!o.dark) { for (const a of actors.splice(0)) a.dispose(); dark = !!o.dark; } cards.light.value.set(...(TONE[o.hour] || TONE.day)); ground = o.ground || null; eye.setFromMatrixPosition(camera.matrixWorld); const fx = -camera.matrixWorld.elements[8], fz = -camera.matrixWorld.elements[10], fl = Math.hypot(fx, fz) || 1, wide = 1 / (camera.projectionMatrix.elements[0] || 1);
    if (!kinds.docker?.level.far) load(); const list = [], back = Math.hypot(eye.x - p.x, eye.z - p.z), bx = (p.x - eye.x) / (back || 1), bz = (p.z - eye.z) / (back || 1);
    for (const m of people) {
      const f = m.userData.townFolk, vis = shown(m), dx = m.position.x - eye.x, dz = m.position.z - eye.z, d = Math.hypot(dx, dz); f.far = d; f.unseen = vis ? 0 : (f.unseen || 0) + dt; if (f.card === undefined) f.card = 0;
      if (f.px !== undefined && Math.hypot(m.position.x - f.px, m.position.z - f.pz) > 2.5) { f.cast?.give(); if (!f.path) f.kindId = null; } f.px = m.position.x; f.pz = m.position.z; // put somewhere else: another person
      const ahead = (dx * fx + dz * fz) / fl; f.out = ahead < .3 ? 9 : Math.max(0, Math.abs(dx * fz - dz * fx) / fl - .45) / ahead / wide; /* 1 at the edge of the picture */ if (!vis || d > GONE[1]) { if (f.unseen > .4 || d > GONE[1] + 2) f.cast?.give(); f.card = 0; if (f.cast) f.cast.go = false; continue; }
      if (!f.kindId || (f.no + tick) % 30 === 0 && f.out > 1.7) cast(m, people); f.rank = d + (f.out < 1.1 ? 0 : f.out < 2 ? 4 : 10) - (f.cast ? 1.2 : 0); list.push(m);
    }
    if (cold) for (let k = 0; k < 4; k++) for (const m of list) cast(m, people); // the first look: they agree on who is what
    list.sort((a, b) => a.userData.townFolk.rank - b.userData.townFolk.rank); let n = 0, all = 0, fine = 0;
    for (const m of list) {
      const f = m.userData.townFolk, d = f.far, K = kinds[f.kindId], sit = f.state === 'sit' || f.state === 'sip', R = sit ? SEAT : BODY; let a = f.cast; const on = !!K?.level.far && all < DRAWN + FAR && d < R[a ? 1 : 0] && !(d > 10 && f.out > (a ? 3.2 : 2.4)); if (on) all++;
      if (on && !a) { a = actors.find(q => !q.of && q.K === K); if (!a && (cold || made !== tick)) { if (actors.length >= DRAWN + FAR + 4) { const i = actors.findIndex(q => !q.of); if (i >= 0) actors.splice(i, 1)[0].dispose(); } a = new Actor(K); made = tick; } if (a) a.take(m); }
      if (a) {
        a.go = on; const is = a.now === 'lo' || a.now === 'hi', finer = on && n < DRAWN && d < LO[is ? 1 : 0] && (f.out < 2 || is); let level = 'far';
        if (finer) { n++; const hi = fine < FINE && d < HI[a.now === 'hi' ? 1 : 0]; if (hi) fine++; if (!K.level.lo) want(K.id, 'lo'); else if (hi && !K.level.hi) want(K.id, 'hi'); level = hi && K.level.hi ? 'hi' : K.level.lo ? 'lo' : 'far'; }
        if (level !== a.now && !(level !== 'far' && !a.level[level] && made === tick)) { if (level !== 'far' && !a.level[level]) made = tick; a.show(level); }
        a.fade = clamp(a.fade + (a.go && a.now && a.posed ? dt : a.go ? 0 : -dt) / (f.out > 1.3 ? .01 : FADE));
        // nobody's back between the lens and the player: who comes from behind the lens is left out before he is in the picture, until he is past the player; who gets there otherwise goes
        const dx = m.position.x - eye.x, dz = m.position.z - eye.z, l = dx * bx + dz * bz, w = Math.abs(dx * bz - dz * bx), seen = f.out < 1.12, hide = a.away ? !(l > back + .3 || w > .95 && d > 1.9 && !seen && d > back + .5) : !seen && l < back - .3 && d < back + .3 || l > -.3 && l < back - .55 && w < .64 || d < 1.5; a.away = hide; a.lens = seen ? clamp(a.lens + (hide ? -dt : dt) / .22) : hide ? 0 : 1; a.grain(dt); if (!a.go && a.fade <= 0) { a.give(); a = null; }
      }
      f.card = sit ? 0 : 1 - (a && a.posed && a.now ? a.fade : 0); f.haze = 1 - clamp((d - GONE[0]) / (GONE[1] - GONE[0]));
    }
    let top = list[0]; while (top?.parent) top = top.parent; if (top) { contact(top, list); cards.draw(top, list); } else { if (touch) touch.visible = false; cards.hide(); } sweep(); cold = false; tick++;
  }
  const scrap = t => { for (const m of t.meshes) { const M = m.material; for (const x of [M.map, M.normalMap, M.userData.foldMap]) x?.dispose(); m.geometry.dispose(); M.dispose(); } };
  /** What nobody has needed for a while goes back: spare bodies, the finer files of a kind that is not close by. */
  function sweep() {
    const t = performance.now(); if (t - swept < 1000) return; swept = t; for (const a of actors) { if (a.of) a.used = t; for (const l in a.level) { const o = a.level[l]; if (a.of && (a.now === l || a.old === l || o.seen < o.meshes.length)) o.used = t; else if (l !== 'far' && t - (o.used ||= t) > (l === 'hi' ? 3000 : 6000)) a.unwear(l); } }
    for (const a of actors.filter(a => !a.of && t - a.used > 9000)) { a.dispose(); actors.splice(actors.indexOf(a), 1); }
    for (const id in kinds) { const K = kinds[id]; for (const l of ['hi', 'lo']) { if (!K.level[l]) continue; const u = K.used ||= {}; if (actors.some(a => a.K === K && (a.level[l] || a.of && a.of.far < (l === 'hi' ? HI : LO)[0] + 3))) u[l] = t; else if (t - (u[l] ||= t) > (l === 'hi' ? 3000 : 8000) && !queue) { scrap(K.level[l]); delete K.level[l]; delete K.ask[l]; } } }
  }
  function drop() { ground = null; if (touch) { touch.parent?.remove(touch); touch.geometry.dispose(); touch.material.dispose(); touch.dispose(); touch = null; } cards.drop(); for (const k in things) { things[k].g.dispose(); for (const m of things[k].m) { m.map?.dispose(); m.dispose(); } delete things[k]; } run = {}; queue = ready = null; cold = true; for (const a of actors.splice(0)) a.dispose(); for (const id in kinds) { const K = kinds[id]; for (const l in K.level) scrap(K.level[l]); K.doll?.dispose(); delete kinds[id]; } }
  const size = f => { const K = kinds[f.kindId]; return K?.rig ? K.rig.height * f.size : 1.75; }, metres = f => { const K = kinds[f.kindId]; return K?.track ? K.track.walk.stride * K.doll.scale * f.size : 1.2; };
  const stats = () => { let triangles = 0, calls = 0; const n = { hi: 0, lo: 0, far: 0 }, who = actors.filter(a => a.of).map(a => { const o = a.level[a.now]; if (o) { n[a.now]++; for (const m of o.meshes) { triangles += m.geometry.index.count / 3; calls++; } } return a.K.id + ' ' + (a.now || '-') + ' ' + a.of.far.toFixed(1) + ' ' + a.move; }); return { bodies: actors.length, drawn: who.length, ...n, cards: cards.count, triangles, calls, who }; };
  window.StreetPeople = { load, near, drop, stats, cards, size, metres, KINDS, ROLE, get actors() { return actors; }, get kinds() { return kinds; }, get ready() { return Object.keys(KINDS).every(id => kinds[id]?.level.far); }, limits: { DRAWN, FINE, FAR, HI, LO, BODY, APART } };
})();
