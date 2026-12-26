/* Chapter 1, the first evening in Bruno's gym: the lion sweeps the floor (film 'dream_clean_gym', step clean_gym).
 * Pure part: the script, his footwork and the way of the broom at every time (GymSweep.scene, .lion(t), .foot, .WORDS); used by
 * tests/gym-sweep.test.cjs in node. View part: GymSweep.mount(scene0, set, scene) -> { state(key, a, state), after(key, rig), frame(t, dt),
 * place(key, a), dispose() }, called by dream-scenes.js: the broom in both hands, the stairs up to Bruno's room, the lamps.
 * World: metres, y up, as in dream-core.js. Rig space: +x his right, +z forward. */
(() => {
  const node = typeof module !== 'undefined' && module.exports, Core = node ? require('./dream-core.js') : window.DreamCore;
  const L = (en, he, ru) => ({ en, he, ru }), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (t, a = 0, b = 1) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
  const ID = 'dream_clean_gym';
  // ---- the cuts (scene seconds)
  const T = { sweep: 3, rhythm: 5.6, watch: 9.2, bag: 11, close: 14.2, lamp: 16.2, end: 19.8, pull: 17.0, leave: 17.5 };
  // ---- places
  const TAKE = { lion: [-.57, .8], bruno: [.47, .8] }, BAG = [5.6, -2.5], STEP = { x: -10.26, y: .9, z: 1.09 }, CORD = [3.95, -1.02];
  const LION_BAG = { x: 6.44, z: -2.3, ry: -1.5 }, BRUNO_BAG = { x: 4.5, z: -2.42 };

  /* ---- the sweep: from START along DIR, toward the camera. Bad = short quick strokes from the arms, feet close together.
   * Then a boxer's rhythm, one beat = BEAT s: the left foot steps, the right follows (the stance never closes), and the broom
   * goes out with the hips over planted feet. */
  const START = [-1.05, .1], YAW = .62, DIR = [Math.sin(YAW), Math.cos(YAW)], SIDE = [-DIR[1], DIR[0]] /* his right, seen from above */, BEAT = 1.2, STRIDE = .4;
  const beats = Math.ceil((T.watch - T.rhythm) / BEAT), BAD = 1.25; // metres walked in the bad part
  const along = t => t < T.rhythm ? BAD * clamp((t - T.sweep) / (T.rhythm - T.sweep)) : (() => { const u = (t - T.rhythm) / BEAT, k = Math.floor(u); return BAD + STRIDE * (k + smooth(u - k, .02, .42)); })();
  const world = (s, x) => [START[0] + DIR[0] * s + SIDE[0] * x, START[1] + DIR[1] * s + SIDE[1] * x];
  const FEET = (() => {
    const out = { L: [], R: [] };
    out.L.push({ t0: 0, t1: 0, s: .10, x: -.10, yaw: -.1, h: 0 }); out.R.push({ t0: 0, t1: 0, s: -.06, x: .12, yaw: .25, h: 0 });
    // bad: a step every .33 s, narrow, no stance at all
    const xs = [-.06, .06, -.05, .10, -.10, .05, -.06, .07]; let n = 0;
    for (let t = T.sweep + .12; t < T.rhythm - .3; t += .33, n++) out[n % 2 ? 'R' : 'L'].push({ t0: t, t1: t + .27, s: along(t + .27) + .17, x: xs[n % 8], yaw: [.3, -.12, .1, .5][n % 4], h: .075 });
    for (let k = 0; k < beats; k++) { // the boxer's step: lead foot first, then the back foot, always apart
      const t = T.rhythm + k * BEAT, s = BAD + STRIDE * (k + 1);
      out.L.push({ t0: t, t1: t + .26, s: s + .21, x: -.155, yaw: -.12, h: .045 }); out.R.push({ t0: t + .26, t1: t + .52, s: s - .19, x: .165, yaw: .55, h: .035 });
    }
    return out;
  })();
  /** A foot on the boards at time t: { p: [x, z], y, yaw, down }. */
  function foot(side, t) {
    const list = FEET[side]; let i = 0; while (i + 1 < list.length && list[i + 1].t0 <= t) i++;
    const b = list[i], a = list[Math.max(0, i - 1)], u = b.t1 > b.t0 ? clamp((t - b.t0) / (b.t1 - b.t0)) : 1, k = smooth(u);
    const s = lerp(a.s, b.s, k), x = lerp(a.x, b.x, k); return { p: world(s, x), y: b.h * Math.sin(Math.PI * u), yaw: lerp(a.yaw, b.yaw, k), down: u >= 1 };
  }
  /** The lion while he sweeps (T.sweep..T.watch): root, body and the point of the broom on the floor in rig space. */
  function lion(t) {
    const s = along(t), [x, z] = world(s, 0);
    if (t < T.rhythm) {
      const u = t - T.sweep, w = u * 2 * Math.PI * 2.05, side = Math.sin(w), out = smooth(u, 0, .25) * (1 - smooth(t, T.rhythm - .28, T.rhythm));
      return { x, z, ry: YAW, good: 0, side, broom: [.13 + .21 * side * out, .045 * Math.pow(Math.abs(side), 6) * out, .84 + .05 * Math.cos(w * 2) * out],
        lean: .46 + .05 * Math.sin(w * 2 + 1), drop: .05 + .02 * Math.sin(w * 2), twist: -.18 - .08 * side * out, hipYaw: 0, shift: .03 * Math.sin(w + 1.2), look: { yaw: 0, pitch: -.42 } };
    }
    const u = (t - T.rhythm) / BEAT, k = u - Math.floor(u);
    // out on the beat (.42 - .74), back light while he steps again
    const go = smooth(k, .40, .74), back = smooth(k, .82, 1), push = go * (1 - back), lift = .05 * Math.sin(Math.PI * clamp((k - .80) / .2));
    return { x, z, ry: YAW, good: 1, side: push, broom: [lerp(.22, .02, push), Math.max(0, lift), lerp(.72, 1.06, push)],
      lean: lerp(.30, .40, push), drop: .05 + .03 * push, twist: lerp(-.30, -.12, push), hipYaw: lerp(-.12, .1, push), shift: lerp(.035, -.035, push), look: { yaw: .1, pitch: -.3 } };
  }

  const WORDS = {
    floor: L('Bed’s free. The floor isn’t.', 'המיטה בחינם. הרצפה לא.', 'Койка даром. Пол — нет.'),
    not: L('Not there.', 'לא שם.', 'Там не надо.'),
    dust: L('There’s dust behind it.', 'יש שם אבק מאחורה.', 'Там пыль за ним.'),
    leave: L('It’s been there for years. Leave it.', 'הוא תלוי שם שנים. עזוב אותו.', 'Он висит тут годами. Оставь.')
  };
  const end = world(along(T.watch), 0), cam0 = world(0, 0);
  const scene = {
    set: 'dream_gym', place: 'gym', chapter: 1, tap: true, playDialogueGaps: true, playTailAfterDialogue: true, evening: true, naturalBruno: true, plant: true, ramp: .3,
    sweep: true, gymBag: 'hanging', duration: T.end, outfit: { fighter: 'street' },
    camera: [
      { t: 0, pos: [.05, 1.5, 4.6], look: [0, 1.22, .8] }, { t: T.sweep, pos: [-.05, 1.5, 4.25], look: [0, 1.22, .8], ease: 'linear' },
      { t: T.sweep, cut: true, pos: [cam0[0] + 1.8, 1.25, cam0[1] + 3.2], look: [cam0[0] + .1, .95, cam0[1] + .1] },          // before him, he comes on
      { t: T.watch, pos: [end[0] + 1.6, 1.05, end[1] + 2.9], look: [end[0] + .1, .95, end[1] + .1], ease: 'linear' },
      { t: T.watch, cut: true, pos: [-7.75, 2.15, 3.1], look: [-10.2, 2.12, .95], fov: 33 }, { t: T.bag, pos: [-7.9, 2.15, 2.95], look: [-10.2, 2.12, .95], fov: 31, ease: 'linear' }, // Bruno on the stairs
      { t: T.bag, cut: true, pos: [5.5, 1.62, 2.75], look: [5.5, 1.24, -2.3], fov: 36 }, { t: T.close, pos: [5.5, 1.6, 2.4], look: [5.5, 1.26, -2.3], fov: 36, ease: 'linear' },
      { t: T.close, cut: true, pos: [6.0, 1.7, -.75], look: [4.6, 1.62, -2.42], fov: 32 }, { t: T.lamp, pos: [5.92, 1.7, -.85], look: [4.6, 1.62, -2.42], fov: 30, ease: 'linear' },
      { t: T.lamp, cut: true, pos: [4.75, 1.7, 3.9], look: [4.95, 1.5, -2.2], fov: 37 }, { t: T.end, pos: [4.85, 1.7, 3.35], look: [5.1, 1.5, -2.2], fov: 37, ease: 'smooth' }
    ],
    actors: {
      fighter: { rig: 'fighter', keys: [
        { t: 0, x: TAKE.lion[0], z: TAKE.lion[1], face: 'bruno', look: 'bruno', arms: {} }, { t: .45, look: [0, 1.1, .84] }, { t: 1.2, look: 'bruno' }, { t: 2.3, look: { yaw: 0, pitch: -.4 } },
        { t: T.sweep, jump: true, x: START[0], z: START[1], face: YAW, look: { yaw: 0, pitch: -.4 } }, { t: T.watch - .01, x: end[0], z: end[1] },
        { t: T.bag, jump: true, x: LION_BAG.x, z: LION_BAG.z, face: LION_BAG.ry, look: { yaw: 0, pitch: -.1 } },
        { t: 12.45, look: 'bruno' }, { t: T.lamp, look: [4.2, 1.7, -2.1] }, { t: 17.2, look: [BAG[0], 1.5, BAG[1]] }, { t: 18.4, face: -1.25, look: [-10, 2.6, .5] }
      ] },
      bruno: { rig: 'bruno', keys: [
        { t: 0, x: TAKE.bruno[0], z: TAKE.bruno[1], face: 'fighter', look: 'fighter', arms: {} },
        { t: T.sweep, act: 'off' }, { t: T.watch, jump: true, act: 'idle', x: STEP.x, y: STEP.y, z: STEP.z, face: 1.3, look: [0, 1.5, 2.6] },
        { t: T.bag, jump: true, x: 3.3, y: 0, z: -1.5, look: [BAG[0], 1.5, BAG[1]], arms: {} }, { t: 12.3, x: BRUNO_BAG.x, z: BRUNO_BAG.z, face: 'fighter', look: 'fighter', arms: { L: 'coachGuide' } },
        { t: 13.3, arms: {} }, { t: T.close, face: 'fighter' }, { t: 14.6, arms: { L: 'coachAsk' }, look: 'fighter' }, { t: 15.5, arms: {}, look: [BAG[0], 1.45, BAG[1]] },
        { t: T.lamp, jump: true, x: 4.45, z: -1.0, face: 'fighter', look: 'fighter' }, { t: T.lamp + .12, face: [CORD[0], CORD[1] + .1], look: [CORD[0], 1.7, CORD[1]] }, { t: T.leave, x: 4.45, z: -1.0 }, { t: T.end - .2, x: 1.0, z: .1, look: { yaw: 0, pitch: 0 } }
      ] }
    },
    props: {},
    lines: [
      { t: 1.2, who: 'bruno', hold: true, text: WORDS.floor }, { t: 12.2, who: 'bruno', hold: true, text: WORDS.not },
      { t: 13.2, who: 'fighter', hold: true, text: WORDS.dust }, { t: 14.4, who: 'bruno', hold: true, text: WORDS.leave }
    ]
  };
  for (const l of scene.lines) l.dur = 1.6; // read by tapping; it does not stay over the silent shots
  /** Share of the hall lamp at time t (1 = on). */
  const hall = t => t < T.pull ? 1 : 1 - smooth(t, T.pull, T.pull + .12);
  /** The cord goes down in his hand and springs back. */
  const cord = t => .09 * smooth(t, T.pull - .22, T.pull) * (1 - smooth(t, T.pull + .1, T.pull + .28));

  Core?.register({ [ID]: scene });
  const api = { ID, T, scene, lion, foot, along, hall, cord, WORDS, BEAT, STRIDE, YAW, STEP, BAG };
  if (node) { module.exports = api; return; }

  /* ================================================================ view */
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), LEN = 1.36, NECK = .145;
  function tools() {
    const geos = [], mats = [], keep = g => { geos.push(g); return g; };
    const mat = (c, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: .8, ...o }); mats.push(m); return m; };
    const part = (parent, g, m, name, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(keep(g), m); o.position.set(x, y, z); o.name = name; o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
    return { mat, part, dispose() { for (const g of geos) g.dispose(); for (const m of mats) { m.map?.dispose(); m.dispose(); } } };
  }
  /** Many boxes in one mesh: [x, y, z, w, h, d, tilt about x]. */
  function boxes(list) {
    const pos = [], nor = [], q = new THREE.Matrix4(), b = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    for (const [x, y, z, w, h, d, rx = 0] of list) { const g = b.clone(); g.applyMatrix4(q.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), V(w, h, d))); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); g.dispose(); }
    b.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
  }
  /** The broom: a worn wooden handle, a steel neck, a wooden head, bristles in tufts that bend with the stroke. Its origin is
   *  the middle of the bristles on the floor; the head stays level, the handle turns in the neck. */
  function broom(K, parent) {
    const root = new THREE.Group(); root.name = 'broom'; parent.add(root);
    const wood = K.mat('#b98a52', { roughness: .6 }), dark = K.mat('#6d4526', { roughness: .7 }), steel = K.mat('#9aa3ad', { roughness: .35, metalness: .6 }), straw = K.mat('#e2bd6c', { roughness: .95, emissive: new THREE.Color('#5a4620').convertSRGBToLinear() }), red = K.mat('#a8382c', { roughness: .6 });
    const head = new THREE.Group(); root.add(head);
    K.part(head, new THREE.BoxGeometry(.37, .042, .078), dark, 'broom head', 0, .118, 0); K.part(head, new THREE.CylinderGeometry(.021, .021, .078, 10).rotateZ(Math.PI / 2), dark, 'broom head end', .185, .118, 0).scale.set(.5, 1, 1.9);
    K.part(head, new THREE.CylinderGeometry(.021, .021, .078, 10).rotateZ(Math.PI / 2), dark, 'broom head end', -.185, .118, 0).scale.set(.5, 1, 1.9);
    // tufts: 13 across, 4 deep, thicker at the floor
    const pos = [], idx = []; const N = 5;
    for (let i = 0; i < 13; i++) for (let j = 0; j < 4; j++) {
      const x = (i - 6) * .0275, z = (j - 1.5) * .0185, b0 = pos.length / 3, out = 1.12, jig = ((i * 7 + j * 5) % 5 - 2) * .0016;
      for (const [y, r, f] of [[.104, .0125, 1], [.045, .0135, 1.04], [0, .0155, out]]) for (let a = 0; a < N; a++) { const w = a / N * Math.PI * 2 + i; pos.push(x * f + Math.cos(w) * r + (y ? 0 : jig), y, z * f * (y ? 1 : 1.12) + Math.sin(w) * r); }
      for (let r = 0; r < 2; r++) for (let a = 0; a < N; a++) { const p = b0 + r * N + a, q = b0 + r * N + (a + 1) % N; idx.push(p, q, p + N, q, q + N, p + N); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const tuft = K.part(head, g, straw, 'broom bristles'), rest = g.attributes.position.array.slice(); straw.side = THREE.DoubleSide; tuft.receiveShadow = false;
    const pole = new THREE.Group(); pole.position.y = NECK; root.add(pole);
    K.part(pole, new THREE.CylinderGeometry(.019, .024, .1, 12), steel, 'broom neck', 0, .03, 0);
    K.part(pole, new THREE.CylinderGeometry(.0142, .0155, LEN, 12), wood, 'broom handle', 0, LEN / 2, 0); K.part(pole, new THREE.CylinderGeometry(.0158, .0158, .11, 12), red, 'broom handle tip', 0, LEN - .06, 0);
    K.part(pole, new THREE.SphereGeometry(.0158, 12, 8), red, 'broom handle end', 0, LEN - .005, 0);
    let bent = [0, 0];
    /** at: bristles on the floor (world); axis: the handle's direction; yaw: where the head looks; drag: the stroke in the head's axes. */
    function set(at, axis, yaw, drag = [0, 0]) {
      root.position.copy(at); head.rotation.y = yaw; pole.quaternion.setFromUnitVectors(UP, axis);
      const bx = clamp(-drag[0] * .02, -.03, .03), bz = clamp(-drag[1] * .02, -.03, .03);
      if (Math.abs(bx - bent[0]) + Math.abs(bz - bent[1]) > .0008) { bent = [bx, bz]; const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const k = Math.max(0, 1 - rest[i + 1] / .1) ** 1.6; a[i] = rest[i] + bx * k; a[i + 2] = rest[i + 2] + bz * k; } g.attributes.position.needsUpdate = true; }
    }
    return { root, set };
  }
  /** The stairs up the left wall to Bruno's room: treads, stringers, rail and his door. */
  function stairs(K, parent) {
    const g = new THREE.Group(); g.name = 'stairs to Bruno’s room'; parent.add(g);
    const tread = K.mat('#8a623c'), side = K.mat('#5b3a2a'), rail = K.mat('#3b2a20', { roughness: .55 }), door = K.mat('#6b4630'), plate = K.mat('#d8b45a', { roughness: .4, metalness: .5 });
    const n = 16, d = .27, h = .18, z0 = 2.3, x = -10.4, w = 1.12, tr = [], sd = [], rl = [];
    for (let k = 0; k < n; k++) { const z = z0 - d * (k + .5), y = h * (k + 1); tr.push([x, y - .02, z + .015, w, .04, d + .03]); sd.push([x, y - .13, z - d / 2 + .01, w - .04, .18, .02]); if (k % 3 === 0) rl.push([-9.83, y + .44, z, .035, .88, .035]); }
    const run = d * n, rise = h * n, len = Math.hypot(run, rise), tilt = Math.atan2(rise, run), mz = z0 - run / 2;
    for (const sx of [-9.83, -10.95]) sd.push([sx, rise / 2 + .02, mz, .05, .26, len, tilt]); rl.push([-9.83, rise / 2 + .98, mz - .02, .06, .05, len, tilt]);
    const lz = z0 - run - .75; tr.push([x, rise - .03, lz, w, .06, 1.5]); sd.push([-9.83, rise - .1, lz, .05, .2, 1.5]); rl.push([-9.83, rise + .9, lz, .06, .05, 1.5], [-9.83, rise + .45, lz - .7, .035, .9, .035], [-9.83, rise + .45, lz + .7, .035, .9, .035]);
    sd.push([-9.86, rise / 2, lz - .7, .09, rise, .09], [-9.86, rise / 2, lz + .7, .09, rise, .09]);
    K.part(g, boxes(tr), tread, 'stair treads'); K.part(g, boxes(sd), side, 'stair sides'); K.part(g, boxes(rl), rail, 'stair rail');
    K.part(g, boxes([[-10.96, rise + 1.02, lz, .06, 2.04, .92]]), door, 'Bruno’s door'); K.part(g, new THREE.SphereGeometry(.035, 10, 8), plate, 'door knob', -10.9, rise + 1, lz + .36);
    return g;
  }
  const grip = (c, side) => c.joints['hand' + side].localToWorld(V(0, -.07, .02));

  function mount(scene0, set) {
    if (!scene0.sweep) return null;
    const O = new THREE.Group(); O.name = 'the first evening: sweeping'; set.group.add(O); const K = tools();
    const B = broom(K, O); stairs(K, O);
    // the lamp that stays on over the old bag, where the night film has it too, and the hall lamp with its cord
    const shadeM = K.mat('#2f5d4a', { side: THREE.DoubleSide }), wire = K.mat('#20242b');
    const lampAt = V(BAG[0] + .42, 3.02, BAG[1] - .42); K.part(O, new THREE.CylinderGeometry(.008, .008, 2.3, 6), wire, 'lamp cord', lampAt.x, lampAt.y + 1.22, lampAt.z);
    K.part(O, new THREE.CylinderGeometry(.05, .27, .2, 24, 1, true), shadeM, 'lamp shade over the old bag', lampAt.x, lampAt.y + .06, lampAt.z);
    const bulbM = new THREE.MeshBasicMaterial({ color: 0xffe2ab }), bulbG = new THREE.SphereGeometry(.062, 14, 10), bulb = new THREE.Mesh(bulbG, bulbM); bulb.position.copy(lampAt); O.add(bulb);
    const spot = new THREE.SpotLight(0xffc583, 0, 9, .74, .6, 1.4); spot.position.copy(lampAt); spot.target.position.set(BAG[0], 0, BAG[1] + .25); O.add(spot, spot.target);
    const back = new THREE.PointLight(0xffb870, 0, 6.5, 1.6); back.position.set(BAG[0] + .1, 1.9, BAG[1] + 1.5); O.add(back); // what the lamp throws back on the two of them
    const cordG = new THREE.CylinderGeometry(.0065, .0065, 2.1, 6), cordM = new THREE.Mesh(cordG, wire); cordM.position.set(CORD[0], 2.6, CORD[1]); O.add(cordM);
    const knob = K.part(O, new THREE.CylinderGeometry(.014, .021, .055, 10), K.mat('#d8b45a'), 'cord knob', CORD[0], 1.53, CORD[1]);
    // dust: puffs over the bad strokes, a small heap before the broom
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const q = cv.getContext('2d'), gr = q.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(226,208,178,.6)'); gr.addColorStop(1, 'rgba(226,208,178,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
    const puffT = new THREE.CanvasTexture(cv), puffs = []; for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: 0xa08a70, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; O.add(s); puffs.push({ s, t: -9, p: V(), v: V() }); }
    const heap = K.part(O, boxes(Array.from({ length: 26 }, (_, i) => [((i * 37) % 19 - 9) * .016, .006 + (i % 4) * .004, ((i * 23) % 11 - 5) * .008, .012 + (i % 3) * .006, .006, .01 + (i % 2) * .008, i])), K.mat('#8b7a68', { roughness: 1 }), 'dust'); heap.castShadow = false;

    // ---- light: remember what the hall has, then take it down together when the cord is pulled
    const lights = []; let lastHall = -1; const glow = set.group.getObjectByName('glow'), pools = set.group.getObjectByName('light pools'), gc = glow?.geometry?.attributes?.color, gc0 = gc?.array.slice(), poolO = pools?.material?.opacity ?? 1, poolT = pools?.material?.transparent;
    function remember() { set.group.traverse(o => { if (o.isLight && !O.getObjectById(o.id)) lights.push([o, o.intensity]); }); }
    function light(k) {
      if (!lights.length) remember(); if (k === lastHall) return; lastHall = k;
      for (const [o, i] of lights) o.intensity = i * (o.isHemisphereLight || o.isAmbientLight ? lerp(.13, 1, k) : o.isDirectionalLight ? lerp(.3, 1, k) : k);
      if (gc) { for (let i = 0; i < gc.array.length; i++) gc.array[i] = gc0[i] * (i % 3 === 2 ? lerp(.3, 1, k) : lerp(.12, 1, k)); gc.needsUpdate = true; }
      if (pools) { pools.visible = k > .02; pools.material.transparent = poolT; pools.material.opacity = poolO * k; }
      spot.intensity = lerp(2.2, 13, 1 - k); back.intensity = lerp(0, 1.1, 1 - k);
    }

    const mem = { off: {}, last: null, want: {} }; mem.err = (c, s) => mem.want[s] ? grip(c, s).distanceTo(mem.want[s]) : 0;
    const inRig = (c, v) => c.root.worldToLocal(v.clone());
    /** Upright broom (world): the point on the floor and the lean of the handle. */
    function upright(t, c) {
      if (t < T.sweep) { const k = smooth(t, .1, .75), pull = smooth(t, 1.4, 2.0), x = lerp(lerp(.05, -.08, k), -.15, pull); return { at: V(x, 0, lerp(.72, .56, pull)), axis: V(0, 1, .18 * pull).normalize(), yaw: .25 }; }
      if (t < T.lamp) return { at: V(6.18, 0, -2.86), axis: V(.10, 1, .10).normalize(), yaw: 1.2 };
      const f = c.root, at = f.localToWorld(V(-.21, 0, .43)), up = f.localToWorld(V(-.03, 1, .43)); return { at, axis: up.sub(at).normalize(), yaw: 1.3 };
    }
    const onPole = (u, h) => u.at.clone().add(V(0, NECK, 0)).addScaledVector(u.axis, (h - NECK) / u.axis.y);
    const reachTo = (c, side, p, w = 1, o = {}) => ({ w, turn: .5, ...o, at: rig => { const q2 = p(rig); return q2 ? inRig(rig, q2).sub(mem.off[side + rig.root.id] || V()).toArray() : null; } });
    const seen = (c, side) => { mem.off[side + c.root.id] = inRig(c, grip(c, side)).sub(c.point(c.joints['hand' + side])); };

    /** Actor data before the root is placed: on the sweep he moves with his steps, not in a line. */
    function place(key, a, t) { if (key === 'fighter' && t >= T.sweep && t < T.watch) { const q2 = lion(t); a.x = q2.x; a.z = q2.z; a.ry = q2.ry; a.walking = false; } }
    /** Adds the hands, feet and body of this moment to the pose state. */
    function state(key, c, st, t) {
      if (key === 'fighter') {
        if (t >= T.sweep && t < T.watch) {
          const q2 = lion(t), S = V(...q2.broom).add(V(0, NECK, 0));
          const top = V(-.11 + q2.broom[0] * .1, 1.2 - .2 * (q2.lean - .3), .42 + (q2.good ? .03 * q2.side : 0)), dir = S.clone().sub(top).normalize(), low = top.clone().addScaledVector(dir, q2.good ? .28 : .25);
          const w = p => c.root.localToWorld(p.clone()); mem.sweep = { S: w(S), top: w(top) };
          st.walk = 0; st.plant = false; st.feet = {}; for (const s of ['L', 'R']) { const f = foot(s, t), p = c.root.worldToLocal(V(f.p[0], 0, f.p[1])); st.feet[s] = [p.x, f.y, p.z, f.yaw]; }
          Object.assign(st, { lean: q2.lean, drop: q2.drop, twist: q2.twist, hipYaw: q2.hipYaw, shift: q2.shift, look: q2.look, arms: { L: 'pole', R: 'pole' } });
          const aT = w(top), aL = w(low); mem.want = { L: aT, R: aL }; st.reach = { L: reachTo(c, 'L', () => aT), R: reachTo(c, 'R', () => aL) };
        } else if (t < T.sweep) {
          const u = upright(t, c), k = smooth(t, .5, .95), k2 = smooth(t, 1.5, 2.05); st.reach = { ...(k > 0 ? { L: reachTo(c, 'L', () => onPole(u, 1.13), k) } : {}), ...(k2 > 0 ? { R: reachTo(c, 'R', () => onPole(u, 1.36), k2) } : {}) }; st.arms = { L: k > .3 ? 'pole' : 'hang', R: k2 > .3 ? 'pole' : 'hang' };
        } else if (t >= T.bag) {
          const u = upright(t, c); st.arms = { L: 'hang', R: 'pole' }; st.reach = { R: reachTo(c, 'R', () => onPole(u, t < T.lamp ? 1.12 : 1.36)) };
          if (t < T.lamp) { // the open left hand goes to the bag; at Bruno's word it comes away
            const k = smooth(t, 11.35, 12.0) * (1 - smooth(t, 12.55, 13.05)); if (k > 0) st.reach.L = { w: k, paw: 'open', palm: [.25, 0, 1], pole: [-.8, -.55, -.1], turn: .8, rest: true, at: rig => inRig(rig, V(BAG[0] + .27, 1.36, BAG[1] + .13)).toArray() };
            if (t > 13.0 && t < T.close + 1) st.arms.L = 'open';
          } else { st.arms.L = 'pole'; st.reach.L = reachTo(c, 'L', () => onPole(u, 1.13)); }
        }
      } else if (key === 'bruno') {
        if (t < T.sweep) { const u = upright(t, c), k = 1 - smooth(t, 1.1, 1.45); if (k > 0) st.reach = { R: reachTo(c, 'R', () => onPole(u, 1.38), k) }; if (k > .5) st.arms = { ...st.arms, R: 'pole' }; }
        else if (t >= T.watch && t < T.bag) { // a hand on the rail
          const rail = z => V(-9.83, 1.02 + (2.3 - z) / .27 * .18, z); const p = rail(STEP.z - .2); st.reach = { L: { ...reachTo(c, 'L', () => p), palm: [0, -1, .1], pole: [-.7, -.6, -.4], turn: .3, rest: true } };
          st.lean = .16; st.walk = 0;
          st.plant = false; st.feet = { L: [-.12, 0, .06, -.05], R: [.12, 0, .02, .1] };
        } else if (t >= T.lamp && t < T.pull + .5) { const k = smooth(t, T.lamp + .2, T.pull - .25) * (1 - smooth(t, T.pull + .12, T.pull + .48)); if (k > 0) st.reach = { R: reachTo(c, 'R', () => V(CORD[0], 1.55 - cord(t), CORD[1]), k) }; }
      }
      return st;
    }
    /** After a body is posed: the broom goes through his real hands. */
    function after(key, c, t, dt = 0) {
      if (key === 'fighter' || key === 'bruno') { seen(c, 'L'); seen(c, 'R'); }
      if (key !== 'fighter') return;
      B.root.visible = t < T.watch || t >= T.bag; heap.visible = t >= T.sweep && t < T.watch;
      if (t >= T.sweep && t < T.watch) {
        const { S } = mem.sweep, gL = grip(c, 'L'), gR = grip(c, 'R'), q2 = lion(t);
        const axis = gL.clone().sub(S).normalize(), off = (p, a) => { const o = p.clone().sub(S); return o.addScaledVector(a, -o.dot(a)).length(); };
        axis.lerp(gR.clone().sub(S).normalize(), .4).normalize(); // between the two hands: both hold it
        const floor = V(S.x, S.y - NECK, S.z), v = mem.last && dt > 0 ? floor.clone().sub(mem.last).divideScalar(dt) : V(), yaw = Math.atan2(axis.x, axis.z) + Math.PI, cs = Math.cos(yaw), sn = Math.sin(yaw);
        B.set(floor, axis, yaw, [v.x * cs - v.z * sn, v.x * sn + v.z * cs]);
        api.qa = { t, L: off(gL, axis), R: off(gR, axis), apart: gL.distanceTo(gR), jL: mem.err(c, 'L'), jR: mem.err(c, 'R'), floor: floor.y, top: S.clone().addScaledVector(axis, LEN).toArray() };
        if (dt > 0) {
          const fast = v.length(); if (!q2.good && fast > 1.1 && Math.floor(t * 9) !== mem.puff) { mem.puff = Math.floor(t * 9); const p = puffs[mem.puff % puffs.length]; p.t = t; p.p.copy(floor); p.v.copy(v).multiplyScalar(.22).setY(.28); }
          const k = q2.good ? smooth(t, T.rhythm, T.rhythm + 1) : 0, ahead = V(Math.sin(q2.ry), 0, Math.cos(q2.ry)); heap.scale.setScalar(.35 + .65 * k); if (floor.y < .012) { const want = floor.clone().addScaledVector(ahead, .09).setY(.004); if (!mem.heap || want.clone().sub(mem.heap).dot(ahead) > 0 || mem.heap.distanceTo(want) > .6) (mem.heap = mem.heap || want.clone()).copy(want); } if (mem.heap) heap.position.copy(mem.heap); heap.rotation.y = q2.ry;
        }
        mem.last = floor;
      } else {
        mem.last = null; const u = upright(t, c); B.set(u.at, u.axis, u.yaw); const S = onPole(u, NECK), a = u.axis, off = p => { const o = p.clone().sub(S); return o.addScaledVector(a, -o.dot(a)).length(); };
        api.qa = { t, L: off(grip(c, 'L')), R: off(grip(c, 'R')), floor: u.at.y };
      }
    }
    function frame(t) {
      light(hall(t)); const y = cord(t); cordM.position.y = 2.6 - y; knob.position.y = 1.53 - y;
      for (const p of puffs) { const u = (t - p.t) / .75; p.s.visible = u >= 0 && u < 1; if (p.s.visible) { p.s.position.copy(p.p).addScaledVector(p.v, (t - p.t) * (1 - .4 * u)); p.s.position.y += .05; p.s.scale.setScalar(.16 + .4 * u); p.s.material.opacity = .38 * (1 - u); } }
    }
    return { place, state, after, frame, dispose() { O.parent?.remove(O); K.dispose(); bulbM.dispose(); bulbG.dispose(); cordG.dispose(); puffT.dispose(); for (const p of puffs) p.s.material.dispose(); } };
  }
  api.mount = mount; window.GymSweep = api;
})();
