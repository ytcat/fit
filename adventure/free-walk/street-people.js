/* Street people: finished bodies for whoever of the town folk (town-folk.js) is near the camera. The person stays the same Group with the same calls; here he only gets another body.
 *   StreetPeople.near(people, dt, p, camera, { ground, dark })   every frame, from TownFolk.near: who gets a body, who gives it back, soft changes
 *   actor.drive(kind, phase, dt, f)                              from TownFolk.pose: move, feet, face, cloth
 *   StreetPeople.drop()                                          gives everything back (the walk closes)
 * A new kind of person: one line in KINDS, its name in ROLE, its folder in assets/characters/street-people/ (tools/street-people/).
 * Net, pictures and programs of a kind are there once; every person has own bones, face, tints. Metres, y up, faces +z. */
(() => {
  'use strict';
  const T = window.THREE; if (!T || !window.CastBody) return;
  const BASE = document.currentScript ? document.currentScript.src.replace(/adventure\/free-walk\/[^/]*$/, '') : './', DIR = BASE + 'assets/characters/street-people/', VER = '20261226a';
  // dye: a cloth colour as painted, then what it can become (0: as painted); keen: how near a colour must be to the painted one to be dyed; fur: tints of the coat; nod: chin down on the way (rad); hip: from the hip joint down to the chair (m); most: how many of them at once
  const KINDS = {
    docker: { keen: [.985, .90], nod: .03, most: 2, hip: .125, dye: [[[160, 75, 45], 0, [58, 98, 78], [66, 78, 118], [128, 112, 84]], [[55, 85, 135], 0, [84, 76, 64], [58, 62, 72]]], fur: [[1, 1, 1], [.80, .74, .68], [.66, .64, .64]] },
    market: { keen: [.955, .980], nod: .03, most: 3, hip: .115, dye: [[[105, 35, 80], [44, 86, 112], 0, [158, 84, 54], [70, 98, 66]], [[75, 80, 45], [92, 66, 52], 0, [56, 66, 92], [104, 92, 78]]], fur: [[1, 1, 1], [.80, .77, .76], [1, .88, .74]] },
    kid: { keen: [.92, .962], nod: .02, most: 2, hip: .08, dye: [[[30, 115, 115], 0, [172, 72, 52], [66, 82, 150], [186, 138, 48]], [[150, 45, 30], [44, 84, 124], 0, [88, 104, 54]]], fur: [[1, 1, 1], [.68, .62, .58], [1.08, .98, .86]] },
    slim: { keen: [.93, .955], nod: .13, most: 3, hip: .10, dye: [[[110, 155, 205], 0, [112, 116, 98], [160, 108, 76], [84, 90, 108]], [[75, 85, 45], 0, [74, 80, 102], [112, 98, 72], [70, 66, 64]]], fur: [[1, 1, 1], [.70, .60, .54], [.86, .84, .82]] },
  };
  // who of the town folk becomes whom; the second name when the first already stands next to him
  const ROLE = { porter: ['docker', 'slim'], flower: ['market', 'slim'], kid: ['kid', 'slim'], runner: ['slim', 'docker'], paper: ['slim', 'docker'], baker: ['slim', 'market', 'docker'], old: ['docker', 'market', 'slim'] };
  const DRAWN = 5, FINE = 2, IN = 15, OUT = 17, HI_IN = 6, HI_OUT = 7.2, ALONE = 12, FADE = .4, SIDE = 4.5; // bodies at once, fine ones at once, metres from the camera, seconds, metres between two of one kind
  const MOVE = { walk: 'walk', stand: 'stand', read: 'stand', lean: 'stand', talk: 'talk', listen: 'listen', wave: 'wave', sit: 'sit', sip: 'sit' }, TALK = ['Good morning, my friend, how are you today', 'You should have seen it, what a fight that was', 'No, not at all, come over to the market later', 'The bread is warm and the coffee is good here', 'He runs past my window every single morning'];
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), SIDES = ['L', 'R'], X = V(1, 0, 0), Y = V(0, 1, 0);
  const lin = c => new T.Color(c[0] / 255, c[1] / 255, c[2] / 255).convertSRGBToLinear(), noise = 'fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))';
  let moves = null, failed = 0, queue = null, dark = false, serial = 0, ground = null, eye = V(), run = {}; const kinds = {}, actors = [];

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
    const make = (name, from, lay, extra) => {
      const c = moves.clips[from], t = tracks[name] = { n: c.n, sec: c.sec, q: new Float32Array(c.n * N.length * 4), h: new Float32Array(c.n * 3), on: { L: new Uint8Array(c.n), R: new Uint8Array(c.n) }, hand: lay?.hand || { L: 'relaxed', R: 'relaxed' }, dy: 0 }, balls = { L: [], R: [] }; let low = 9;
      for (let i = 0; i < c.n; i++) {
        N.forEach((n, k) => { const at = c.at + (i * N.length + k) * 3, x = moves.d[at] / 32767, y = moves.d[at + 1] / 32767, z = moves.d[at + 2] / 32767, B = b.bone[n]; if (!B) return; B.quaternion.copy(b.rest[n].q).multiply(q.set(x, y, z, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)))); const l = lay?.turn[n]; if (l) B.quaternion.multiply(q.set(l[1], l[2], l[3], l[0])); });
        b.bone.Hips.position.set(c.hip[i * 3] * hy, c.hip[i * 3 + 1] * hy, c.hip[i * 3 + 2] * hy); if (lay?.shift) b.bone.Hips.position.add(V(...lay.shift)); extra?.(i / c.n);
        N.forEach((n, k) => b.bone[n]?.quaternion.toArray(t.q, (i * N.length + k) * 4)); b.bone.Hips.position.toArray(t.h, i * 3); for (const s of SIDES) { leg(b, s, o); balls[s].push([o.B.y - rest[s].b, o.B.z, o.F.y - rest[s].a]); low = Math.min(low, o.B.y - rest[s].b); }
      }
      t.dy = -low; if (name === 'walk') { const v = []; for (const s of SIDES) balls[s].forEach((p, i) => { const g = balls[s][(i + 1) % c.n]; if (p[0] - low < .022 && g[0] - low < .022 && g[1] < p[1]) { t.on[s][i] = 1; v.push(p[1] - g[1]); } }); v.sort((x, y) => x - y); t.stride = v[v.length >> 1] * c.n; const z = balls.L.filter((_, i) => t.on.L[i]).map(p => p[1]); t.mid = (Math.max(...z) + Math.min(...z)) / 2; } else for (const s of SIDES) t.on[s].fill(1);
      if (name === 'sit') { let h = 0; for (const s of SIDES) { leg(b, s, o); h += o.U.y / 2; } t.seat = h; } return t;
    };
    make('walk', 'walk'); make('stand', 'stand', K.rig.stand); make('talk', 'talk'); make('listen', 'listen'); make('sit', 'sit', K.rig.sit);
    // a greeting: the stand of this person with one arm up, the forearm goes to and fro
    const P = n => V().setFromMatrixPosition(b.bone[n].matrixWorld), W = n => Q().setFromRotationMatrix(b.bone[n].matrixWorld), set = (n, w) => { const B = b.bone[n]; B.quaternion.copy(new T.Quaternion().setFromRotationMatrix(B.parent.matrixWorld).invert().multiply(w)); b.refresh(); }, aim = (n, to, d) => set(n, Q().setFromUnitVectors(P(to).sub(P(n)).normalize(), d.normalize()).multiply(W(n)));
    const s = K.rig.stand.hand.R === 'relaxed' || K.rig.stand.hand.R === 'open' ? 'R' : 'L', side = Math.sign(b.inv && V().setFromMatrixPosition(new T.Matrix4().copy(b.inv['UpperArm.' + s]).invert()).x) || 1, still = { ...K.rig.stand, turn: Object.fromEntries(Object.entries(K.rig.stand.turn).filter(([n]) => !(n.endsWith('.' + s) && /Arm|arm|Shoulder|Hand/.test(n)))) };
    const w = make('wave', 'stand', still, u => { const a = Math.sin(u * TAU * 10) * .30; b.refresh(); aim('UpperArm.' + s, 'Forearm.' + s, V(side * .70, -.42, .58)); aim('Forearm.' + s, 'Hand.' + s, V(side * (.20 + a), .95, .26)); const f = P('Hand.' + s).sub(P('Forearm.' + s)).normalize(), across = V(-side, 0, .25).addScaledVector(f, -V(-side, 0, .25).dot(f)).normalize(), F = (x, y) => Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, V().crossVectors(x, y))), fd = P('Fingers1.' + s).sub(P('Hand.' + s)).normalize(), ac = P('Index1.' + s).sub(P('Little1.' + s)); ac.addScaledVector(fd, -ac.dot(fd)).normalize(); set('Hand.' + s, F(across, f.clone().add(V(side * a * .4, 0, .06)).normalize()).multiply(F(ac, fd).invert()).multiply(W('Hand.' + s))); });
    w.hand = { ...K.rig.stand.hand, [s]: 'open' }; b.toRest();
  }
  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------- a kind: its files, loaded when the first of them comes near; one file at a time
  function steal(K, level) { const b = K.doll, t = { meshes: b.meshes, mix: b.mix, names: b.meshes[0].userData.bones }; for (const m of t.meshes) { b.group.remove(m); m.geometry.boundingSphere = new T.Sphere(V(0, b.rig.skull * .5, 0), b.rig.skull * .72); } for (const x of t.mix) { const g = x.mesh.geometry; g.deleteAttribute('position'); g.deleteAttribute('normal'); x.pos = x.nor = null; } b.kept?.clear(); b.meshes = []; b.mix = []; b.skeleton?.dispose(); b.skeleton = null; b.shown = b.want = b.job = null; K.level[level] = t; }
  function load(id, level) {
    const K = kinds[id] ||= { id, level: {}, ask: {} }; if (K.level[level] || K.ask[level] || queue || performance.now() < failed) return; const mine = run;
    K.ask[level] = queue = (async () => {
      await table(); if (!K.doll) { const d = await window.CastBody.load(id, { dir: DIR, level, outfit: 'street', version: VER, renderer: window.app?.engine?.renderer }); if (!d.shown) throw Error('no ' + id); if (mine !== run) { d.dispose(); return; } K.doll = d; K.rig = d.rig; bake(K); }
      else if (!await K.doll.use(level, 'street')) throw Error('no ' + id + ' ' + level); if (mine !== run) return; steal(K, level);
    })().catch(x => { console.warn('street people', x); failed = performance.now() + 8000; K.ask[level] = null; }).then(() => { if (mine === run) queue = null; });
  }

  // ---------------------------------------------------------------- one body
  function tint(m, a, part) { // dyes and coat of this person, and coming and going as fine grain
    const f = m.onBeforeCompile, key = m.customProgramCacheKey.call(m), U = a.u, cloth = part === 'Body';
    m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.uniforms.castFill = a.body.fill; if (sh.uniforms.foldW) sh.uniforms.foldW = { value: a.body.foldW }; Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 spA, spB, spTA, spTB, spFur; uniform vec2 spKeen; uniform float spFade;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n if (spFade < .999 && ${noise} >= spFade) discard;`)
        .replace('float castRough = 1.;', cloth ? '{ vec3 sn = normalize(diffuseColor.rgb + vec3(1e-4)); float a1 = step(spKeen.x, 1.) * smoothstep(spKeen.x, mix(spKeen.x, 1., .5), dot(sn, spA)), b1 = step(spKeen.y, 1.) * smoothstep(spKeen.y, mix(spKeen.y, 1., .5), dot(sn, spB)) * (1. - a1); float lu = dot(diffuseColor.rgb, vec3(.3, .6, .1)); diffuseColor.rgb = mix(mix(diffuseColor.rgb * spFur, spTA * lu, a1), spTB * lu, b1); }\n float castRough = 1.;' : 'diffuseColor.rgb *= spFur;\n float castRough = 1.;'); };
    m.customProgramCacheKey = () => key + '|street' + (cloth ? 1 : 0);
  }
  class Actor {
    constructor(K) {
      this.K = K; const b = this.body = new window.CastBody.Body(K.id, { dir: DIR, level: 'lo', outfit: 'street' }), rig = b.rig = K.rig, top = b.topNode = new T.Group(); top.name = 'Rig'; b.group.add(top); b.bone = {}; b.inv = {}; b.rest = {}; // as Body.open does, without a file
      for (const j of rig.bones) { const x = new T.Bone(); x.name = j.name.replace(/[.\s]/g, ''); x.position.fromArray(j.t); x.quaternion.fromArray(j.q); (b.bone[j.parent] || top).add(x); b.bone[j.name] = x; b.inv[j.name] = K.doll.inv[j.name]; b.rest[j.name] = K.doll.rest[j.name]; }
      b.scale = rig.height / rig.skull; b._start(); b.shown = 'street'; b.failedAt = 0; b.face.r = Math.random; this.hang = window.SkirtHang?.(b) || null;
      this.root = new T.Group(); this.root.name = 'street person ' + K.id; this.root.add(b.group); this.level = {}; this.now = null; this.u = { spA: { value: V() }, spB: { value: V() }, spTA: { value: V(1, 1, 1) }, spTB: { value: V(1, 1, 1) }, spFur: { value: V(1, 1, 1) }, spFade: { value: 0 }, spKeen: { value: new T.Vector2(...KINDS[K.id].keen) } };
      this.legs = { L: blankLeg(), R: blankLeg() }; this.feet = { L: {}, R: {} }; this.of = null; this.fade = 0; this.time = Math.random() * 50; actors.push(this);
    }
    wear(level) {
      const t = this.K.level[level], b = this.body; if (this.level[level] || !t) return this.level[level]; const S = new T.Skeleton(t.names.map(n => b.bone[n]), t.names.map(n => b.inv[n])), o = this.level[level] = { meshes: [], mix: [], S, seen: 0, own: new Set() };
      for (const m of t.meshes) {
        const g = new T.BufferGeometry(), x = t.mix.find(q => q.mesh === m); for (const n in m.geometry.attributes) g.setAttribute(n, m.geometry.attributes[n]); g.setIndex(m.geometry.index); g.boundingSphere = m.geometry.boundingSphere;
        const keep = m.material.userData; m.material.userData = {}; const M = m.material.clone(); m.material.userData = keep; M.userData = { ...keep }; M.onBeforeCompile = m.material.onBeforeCompile; M.customProgramCacheKey = m.material.customProgramCacheKey; tint(M, this, m.userData.part);
        const s = new T.SkinnedMesh(g, M); s.name = m.name; s.bind(S, new T.Matrix4()); s.receiveShadow = true; s.castShadow = false; s.visible = false; s.userData = { ...m.userData, fwSolid: false }; o.meshes.push(s); b.group.add(s);
        if (x) { const y = Object.assign(Object.create(Object.getPrototypeOf(x)), x); y.mesh = s; y.L = x.L.map(l => ({ ...l, w: 0 })); y.pos = new T.BufferAttribute(x.base.slice(), 3); y.pos.usage = T.DynamicDrawUsage; g.setAttribute('position', y.pos); y.nbuf = new T.InterleavedBuffer(x.nbuf.array.slice(), 4); y.nbuf.setUsage(T.DynamicDrawUsage); y.nor = new T.InterleavedBufferAttribute(y.nbuf, 3, 0, true); g.setAttribute('normal', y.nor); o.own.add(y.pos).add(y.nor); o.mix.push(y); }
      }
      window.CityFinish?.bodyLight?.({ traverse: f => o.meshes.forEach(f) }); if (dark) for (const m of o.meshes) window.CityFinish?.lamplight?.(m.material);
      const mix = b.mix, bend = b.bend, on = new Set(t.names); b.mix = o.mix; b._bends(); o.bend = b.bend; b.mix = mix; b.bend = bend; o.J = { ...b.rig.helpers, rules: b.rig.helpers.rules.filter(q => on.has(q.bone)) }; return o;
    }
    /** The next mesh; its pictures go up before it, one a frame, and their unpacked copies are let go. */
    reveal(o) { const m = o.meshes[o.seen], M = m.material, R = window.app?.engine?.renderer, t = [M.map, M.normalMap, M.userData.foldMap].find(t => t && t.onUpdate && !t.sent); if (t && R?.initTexture) { t.sent = true; R.initTexture(t); return; } m.visible = true; o.seen++; }
    /** Shows this fineness; both are there for the first of them. Meshes come one a frame: pictures and programs don't all arrive in one picture. */
    show(level) { const o = this.wear(level); if (!o) return false; if (o.seen < o.meshes.length) { this.reveal(o); return false; } if (this.now !== level) { const b = this.body; this.now = level; b.meshes = o.meshes; b.mix = o.mix; b.skeleton = o.S; b.level = level; b.bend = o.bend; b.helpers.J = o.J; } for (const k in this.level) for (const m of this.level[k].meshes) m.visible = k === level && !m.userData.off; return true; }
    take(m) {
      const f = m.userData.townFolk, r = k => { const x = Math.sin((f.no + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }, D = this.K.id, spec = KINDS[D], u = this.u; this.of = f; this.m = m; f.cast = this; this.fade = 0; this.go = true; this.from = this.move = null; this.posed = false; this.lens = 1; this.drop = 0; this.rootY = null; this.gaze = null; this.next = 0; this.mouth = 1 + r(5) * 3; this.p = f.no * 1.37 % 7;
      this.size = .96 + .08 * r(1); this.stoop = (r(2) - .5) * .07; this.arms = 1.15 + .4 * r(3); const s = this.body.scale * this.size; this.root.scale.set(-s, s, s); this.root.position.set(0, 0, 0);
      const others = actors.filter(q => q !== this && q.of && q.K === this.K).map(q => q.wears); let no = f.no; for (let i = 0; i < 8 && others.some(q => q.some((x, k) => x === [no % spec.fur.length, no % (spec.dye[0].length - 1)][k])); i++) no++; const F = spec.fur[no % spec.fur.length]; this.wears = [no % spec.fur.length, no % (spec.dye[0].length - 1)]; // never two in the same coat or the same shirt at once
      u.spFur.value.set(...F); [['spA', 'spTA', 0, no], ['spB', 'spTB', 1, no * 2 + (no >> 1)]].forEach(([a, b, i, n]) => { const d = spec.dye[i], k = lin(d[0]), to = d[1 + n % (d.length - 1)], c = to ? lin(to) : k, lu = .3 * k.r + .6 * k.g + .1 * k.b; u.spKeen.value.setComponent(i, to ? spec.keen[i] : 2); u[a].value.set(k.r, k.g, k.b).normalize(); u[b].value.set(c.r / lu, c.g / lu, c.b / lu); });
      this.feet.L = {}; this.feet.R = {}; m.add(this.root); this.hang?.reset(); this.body.last = null;
    }
    give() { const f = this.of; if (!f) return; f.cast = null; f.b.fade.value = 0; f.b.mesh.visible = true; f.kind = ''; this.root.parent?.remove(this.root); this.of = this.m = null; this.fade = 0; for (const k in this.level) for (const m of this.level[k].meshes) m.visible = false; this.now = null; }
    get metres() { return this.K.track.walk.stride * this.body.scale * this.size; }

    // ------------------------------------------------------------ one step of his life
    drive(kind, ph, dt, f) {
      if (!(dt >= 0) || !this.now) return; const b = this.body, K = this.K, N = moves.bones, name = MOVE[kind] || 'stand', m = this.m, S = b.scale * this.size; dt = Math.min(dt, .12); this.time += dt;
      if (name !== this.move) { this.from = this.move; this.fph = this.ph; this.move = name; this.mix = this.from ? 0 : 1; this.since = 0; const h = K.track[name].hand; b.hand = { ...h, ...(this.hold || {}) }; b.mood(name === 'talk' || name === 'wave' ? 'smile' : 'calm', name === 'wave' ? 1 : .8); }
      this.since += dt; this.mix = Math.min(1, this.mix + dt / (name === 'wave' || this.from === 'wave' ? .5 : .36)); const t = K.track[name], at = name === 'walk' ? ph : (ph + this.p) / t.sec, fr = ((at % 1) + 1) % 1; this.ph = fr; if (this.from) this.fph = this.from === 'walk' ? this.fph : (this.fph + dt / K.track[this.from].sec) % 1;
      const old = this.mix < 1 ? K.track[this.from] : null, k = sm(this.mix), H = b.bone.Hips, n = t.n, i = Math.floor(fr * n) % n, j = (i + 1) % n, w = fr * n - Math.floor(fr * n), oi = old ? Math.floor(this.fph * old.n) % old.n : 0, c4 = N.length;
      for (let c = 0; c < c4; c++) { const B = b.bone[N[c]]; if (!B) continue; const q = B.quaternion.fromArray(t.q, (i * c4 + c) * 4).slerp(_q.fromArray(t.q, (j * c4 + c) * 4), w); if (old) q.copy(_p.fromArray(old.q, (oi * c4 + c) * 4).slerp(q, k)); }
      for (let a = 0; a < 3; a++) { let v = t.h[i * 3 + a] * (1 - w) + t.h[j * 3 + a] * w; if (a === 1) v += t.dy; if (old) v = (old.h[oi * 3 + a] + (a === 1 ? old.dy : 0)) * (1 - k) + v * k; H.position.setComponent(a, v); }
      b.bone.Chest.quaternion.multiply(_q.setFromAxisAngle(X, this.stoop)); b.bone.Head.quaternion.multiply(_q.setFromAxisAngle(X, (name === 'stand' || name === 'sit' ? 0 : KINDS[K.id].nod) - this.stoop * .7));
      if (name === 'walk' || this.from === 'walk' && old) { const g = 1 - this.arms; for (const s of SIDES) { const B = b.bone['UpperArm.' + s]; B.quaternion.slerp(_q.fromArray(K.track.walk.mean ||= this.mean(N), N.indexOf('UpperArm.' + s) * 4), g * (name === 'walk' ? k : 1 - k)); } }
      const sit = name === 'sit'; if (!sit && name !== 'walk') { const g = Math.sin(this.time * .55 + this.p) * sm(this.since * .6), a = Math.sign(g) * sm(Math.abs(g) * 1.6); H.position.x += a * .020 / S; H.position.y -= .004 * Math.abs(a) / S; b.bone.Spine.quaternion.multiply(_q.setFromAxisAngle(Y, a * .03)); } // weight from one leg to the other
      if (sit) H.position.y += (.52 + KINDS[K.id].hip * this.size - t.seat * S) / S - t.dy; this.stand(name, t, i, dt, S, sit, m);
      this.look(f, dt, name); m.updateMatrix(); m.parent ? m.matrixWorld.multiplyMatrices(m.parent.matrixWorld, m.matrix) : m.matrixWorld.copy(m.matrix); this.root.updateMatrix(); this.root.matrixWorld.multiplyMatrices(m.matrixWorld, this.root.matrix);
      this.posed = true; b.after(null, null, this.time); if (this.hang) { this.hang.after(this.time); b.refresh(); }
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
    /** where his (right) hand is, seen from his place: a string, a bag */
    hand(out) { this.hold ||= {}; if (!this.side) { const x = _v.setFromMatrixPosition(_m.copy(this.body.inv['Hand.R']).invert()).x; this.side = -x < 0 ? 'R' : 'L'; } if (this.hold[this.side] !== 'fist') { this.hold = { [this.side]: 'fist' }; this.body.hand = { ...this.body.hand, ...this.hold }; } return out.setFromMatrixPosition(this.body.bone['Fingers1.' + this.side].matrixWorld).sub(this.m.position); }
    /** Gives back what is his alone; buffers that he shares with his kind stay. */
    unwear(l) { const o = this.level[l]; if (!o) return; delete this.level[l]; o.S.dispose(); for (const m of o.meshes) { m.parent?.remove(m); for (const n of Object.keys(m.geometry.attributes)) if (!(o.own.has(m.geometry.attributes[n]))) m.geometry.deleteAttribute(n); m.geometry.setIndex(null); m.geometry.dispose(); m.material.dispose(); } }
    dispose() { this.give(); for (const l in this.level) this.unwear(l); }
  }
  const _q = Q(), _p = Q(), _a = V(), _b = V(), _c = V(), _n = V(), _f = V(), _v = V(), _m = new T.Matrix4();

  // ---------------------------------------------------------------- where they touch the ground: one soft dark mesh for all of them (a spot under each shoe, a wide faint one under the body)
  let touch = null; const _s = V();
  function contact(root) {
    const on = actors.filter(a => a.of && a.posed); if (!touch) { if (!on.length) return; const g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec3 c; void main() { c = vec3(uv * 2. - 1., instanceMatrix[1][1]); vec4 p = instanceMatrix * vec4(position.x, 0., position.z, 1.); gl_Position = projectionMatrix * modelViewMatrix * p; }', fragmentShader: 'varying vec3 c; void main() { float r = max(0., 1. - dot(c.xy, c.xy)); gl_FragColor = vec4(.03, .03, .05, r * r * c.z); }' }); touch = new T.InstancedMesh(g, m, DRAWN * 3); touch.name = 'street people contact'; touch.frustumCulled = false; touch.renderOrder = 1; touch.userData.fwSolid = false; }
    if (touch.parent !== root) root.add(touch); let n = 0; const put = (x, y, z, a, w, l, k) => { if (n < DRAWN * 3 && k > .01) touch.setMatrixAt(n++, _m.compose(_v.set(x, y, z), _q.setFromAxisAngle(Y, a), _s.set(w, k, l))); };
    for (const a of on) { const k = a.fade * a.lens, S = a.size * a.body.rig.height / 1.8, y = a.m.position.y + a.root.position.y; put(a.lx, y + .012, a.lz, 0, 1.05 * S, 1.05 * S, .34 * k); for (const s of SIDES) { const e = a.body.bone['Toes.' + s].matrixWorld.elements, f = a.body.bone['Foot.' + s].matrixWorld.elements, dx = e[12] - f[12], dz = e[14] - f[14], g = a.feet[s].g ?? y, up = Math.max(0, f[13] - g - .1); put((e[12] + f[12]) / 2 + dx * .12, g + .014, (e[14] + f[14]) / 2 + dz * .12, Math.atan2(dx, dz), .21 * S, .40 * S, .62 * k * Math.max(0, 1 - up * 7)); } }
    touch.count = n; touch.visible = n > 0; touch.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- who is near
  let tick = 0; const shown = m => { let a = m; while (a) { if (!a.visible) return false; if (!a.parent) return !!a.isScene; a = a.parent; } return false; };
  function near(people, dt, p, camera, o = {}) {
    if (!p || !camera) return; if (dark !== !!o.dark) { for (const a of actors.splice(0)) a.dispose(); dark = !!o.dark; } ground = o.ground || null; eye.setFromMatrixPosition(camera.matrixWorld); const fx = -camera.matrixWorld.elements[8], fz = -camera.matrixWorld.elements[10], fl = Math.hypot(fx, fz) || 1, wide = 1 / (camera.projectionMatrix.elements[0] || 1);
    const list = [], any = Object.values(kinds).some(K => K.level.lo);
    for (const m of people) {
      const f = m.userData.townFolk, vis = shown(m), x = m.matrixWorld.elements[12], z = m.matrixWorld.elements[14], dx = m.position.x - eye.x, dz = m.position.z - eye.z, d = Math.hypot(dx, dz), a = f.cast; f.far = d; f.unseen = vis ? 0 : (f.unseen || 0) + dt;
      if (f.px !== undefined && Math.hypot(m.position.x - f.px, m.position.z - f.pz) > 2.5) { a?.give(); f.role = null; f.hush = d < ALONE ? 1 : 0; } f.px = m.position.x; f.pz = m.position.z; // another person now wears this body, or he was put somewhere else
      if (f.unseen > 1.2 || d > OUT) { if (f.cast) f.cast.go = false; if (f.unseen > 1.2) f.cast?.give(); f.hush = 0; const haze = clamp((d - 35) / 5); if (!f.cast) { f.b.fade.value = haze; f.b.mesh.visible = haze < 1; } continue; } // the far ones melt away between 35 and 40 m
      const ahead = (dx * fx + dz * fz) / fl; f.out = ahead < .3 ? 9 : Math.max(0, Math.abs(dx * fz - dz * fx) / fl - .45) / ahead / wide; f.rank = d + (f.out < 1.1 ? 0 : f.out < 2 ? 4 : 10) - (f.cast ? 1.2 : 0); /* out: 1 at the edge of the picture */ if (d < IN || f.cast) list.push(m);
    }
    list.sort((a, b) => a.userData.townFolk.rank - b.userData.townFolk.rank); const best = new Set(list.slice(0, DRAWN)); let out = actors.filter(a => a.of).length, fine = 0;
    for (const m of list) {
      const f = m.userData.townFolk, d = f.far; let a = f.cast; f.wait = false; if (a && !best.has(m)) a.go = false; else if (a) a.go = true;
      if (!a && best.has(m) && out < DRAWN) {
        const nextTo = id => { let n = 99; for (const q of people) { const g = q.userData.townFolk; if (q !== m && g.cast?.K.id === id) n = Math.min(n, Math.hypot(q.position.x - m.position.x, q.position.z - m.position.z)); } return n; }, may = (ROLE[f.id] || ['slim']), free = id => actors.find(q => !q.of && q.K.id === id) || (actors.filter(q => q.K.id === id).length < KINDS[id].most ? true : null);
        let id = may.find(id => free(id) && nextTo(id) > SIDE) || Object.keys(KINDS).find(id => id !== 'kid' && f.id !== 'kid' && free(id) && nextTo(id) > SIDE) || may.find(id => free(id) && nextTo(id) > SIDE * .55);
        if (id) { f.wait = true; if (!kinds[id]?.level.lo) load(id, 'lo'); else { let q = free(id); if (q === true) q = made === tick ? null : new Actor(kinds[id]); if (q) { made = tick; q.take(m); a = q; out++; } } }
      }
      // nobody close by in the old body: who has no place among the five steps back out of the picture, softly
      const hide = !a && any && !f.wait && d < (f.hush > .5 ? ALONE + 1.2 : ALONE); f.hush = clamp((f.hush || 0) + (hide ? dt : -dt) / .6); if (!a) { f.b.fade.value = f.hush; f.b.mesh.visible = f.hush < .999; continue; }
      a.far = Math.hypot(p.x - m.position.x, p.z - m.position.z); const hi = d < (a.now === 'hi' ? HI_OUT : HI_IN) && fine < FINE; if (hi && a.fade >= 1) if (!a.K.level.hi) load(a.K.id, 'hi'); let level = hi && a.K.level.hi ? 'hi' : 'lo'; if (level === 'hi') fine++; if (a.now && a.now !== level) { const w = a.wear(level); if (w && w.seen < w.meshes.length) { if (made !== tick) { made = tick; a.reveal(w); } level = a.now; } }
      const ready = a.show(level) && a.posed; a.fade = clamp(a.fade + (a.go && ready ? dt : a.go ? 0 : -dt) / (f.out > 1.3 ? .01 : FADE)); /* out of the picture at once */ if (!a.go && a.fade <= 0) { a.give(); f.hush = d < ALONE ? 1 : 0; f.b.fade.value = f.hush; f.b.mesh.visible = !f.hush; continue; }
      const back = Math.hypot(eye.x - p.x, eye.z - p.z), clear = d < 3.7 && d < back - 1.5 && f.out < 1.6 ? 0 : 1; a.lens += clamp(clear - a.lens, -dt / .3, dt / .3); /* nobody's back between the lens and the player: he thins out and comes back */ const u = Math.max(a.fade, f.hush); a.u.spFade.value = a.fade * a.lens; f.b.fade.value = u; f.b.mesh.visible = u < .999; if (u >= .999) f.b.mesh.castShadow = false; for (const x of a.level[a.now || level].meshes) { x.castShadow = a.fade > .5 && a.lens > .5 && d < 13 && x.userData.part !== 'Hair'; if (a.now) x.visible = a.lens > .01 && a.level[a.now].meshes.includes(x); }
    }
    for (const a of actors) if (a.of && !list.includes(a.m)) { a.fade -= dt / FADE; if (a.fade <= 0) a.give(); else { a.u.spFade.value = a.fade; a.of.b.fade.value = a.fade; a.of.b.mesh.visible = true; } } sweep(); let top = list[0]; while (top?.parent) top = top.parent; if (top) contact(top); else if (touch) touch.visible = false; tick++;
  }
  let made = -1, swept = 0;
  const scrap = t => { for (const m of t.meshes) { const M = m.material; for (const x of [M.map, M.normalMap, M.userData.foldMap]) x?.dispose(); m.geometry.dispose(); M.dispose(); } };
  /** What nobody has needed for a while goes back: spare bodies, and the fine files of a kind that is not close by. */
  function sweep() {
    const t = performance.now(); if (t - swept < 1000) return; swept = t; for (const a of actors) { if (a.of) a.used = t; for (const l in a.level) { const o = a.level[l]; if (a.of && a.now === l || a.of && o.seen < o.meshes.length) o.used = t; else if (l === 'hi' && t - (o.used ||= t) > 3000) { a.unwear(l); } } }
    for (const a of actors.filter(a => !a.of && t - a.used > 9000)) { a.dispose(); actors.splice(actors.indexOf(a), 1); }
    for (const id in kinds) { const K = kinds[id]; if (!K.level.hi) continue; if (actors.some(a => a.K === K && (a.level.hi || a.of && a.of.far < HI_IN + 3))) K.fine = t; else if (t - (K.fine ||= t) > 3000 && !queue) { scrap(K.level.hi); delete K.level.hi; delete K.ask.hi; } }
  }
  function drop() { ground = null; if (touch) { touch.parent?.remove(touch); touch.geometry.dispose(); touch.material.dispose(); touch.dispose(); touch = null; } run = {}; queue = null; for (const a of actors.splice(0)) a.dispose(); for (const id in kinds) { const K = kinds[id]; for (const l in K.level) scrap(K.level[l]); K.doll?.dispose(); delete kinds[id]; } }
  const stats = () => { let triangles = 0, calls = 0; const who = actors.filter(a => a.of).map(a => { const o = a.level[a.now]; if (o) for (const m of o.meshes) { triangles += m.geometry.index.count / 3; calls++; } return a.K.id + ' ' + (a.now || '-') + ' ' + a.of.far.toFixed(1) + ' ' + a.move + ' ' + a.body.ms.toFixed(1) + 'ms'; }); return { bodies: actors.length, drawn: who.length, triangles, calls, who }; };
  window.StreetPeople = { near, drop, stats, KINDS, ROLE, get actors() { return actors; }, get kinds() { return kinds; }, limits: { DRAWN, FINE, IN, OUT, ALONE, SIDE } };
})();
