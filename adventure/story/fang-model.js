/* Fang's modelled body (GOTR-0173): assets/models/wolf/wolf_game.glb, built in Blender by tools/wolf/, shown in place of the
 * code-built Fang of cast-market.js. The game still poses its own Fang rig (LionCoach joints: films, the street fight, props in
 * the hands); every frame this layer copies that pose onto the model's bones:
 *   trunk, neck, head, hands, feet  the joint's rotation from rest, on the model bone's own rest
 *   arms and legs                   the same, then a two-bone solve so the fist and the ankle sit where the game rig has them
 *   jaw                             rig.castMouth (speech); fingers: open, or a fist in the fight look / round a held handle
 * The old Fang's own meshes stay in the scene but are moved to a layer no camera draws; carried props (Hazel's handbag, the
 * held jacket) stay visible. Until the file has loaded, or if it fails, the old Fang is shown unchanged.
 *   FangModel.load() -> Promise(doc | null) ; FangModel.ready(ms) ; FangModel.attach(rig) ; FangModel.off(rig)
 *   FangModel.state() -> 'idle' | 'loading' | 'ready' | 'failed' ; window.__fangModelOff = true keeps the old Fang (tests) */
(() => {
  'use strict';
  if (typeof window === 'undefined' || !window.THREE) return;
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const URL_ = './assets/models/wolf/wolf_game.glb?v=20261215FANG26', HIDE_LAYER = 31;
  const KEEP = /handbag|held jacket|pouch|medal/i; // props other code hangs on Fang's hands: stay visible
  const file = { state: 'idle', promise: null, doc: null };
  function load() {
    if (file.promise && file.state !== 'failed') return file.promise;
    if (window.__fangModelOff || !T.GLTFLoader) return Promise.resolve(null);
    file.state = 'loading';
    file.promise = new Promise(res => { try { new T.GLTFLoader().load(URL_, res, undefined, () => res(null)); } catch (x) { res(null); } })
      .then(doc => { let ok = false; doc?.scene?.traverse(o => { if (o.isSkinnedMesh) ok = true; }); file.state = ok ? 'ready' : 'failed'; file.doc = ok ? doc : null; if (ok) for (const r of waiting) build(r); waiting.clear(); return file.doc; });
    return file.promise;
  }
  const ready = (ms = 8000) => Promise.race([load(), new Promise(r => setTimeout(r, ms))]).then(() => file.state);
  const waiting = new Set();

  // ---- small maths in the rig root's own space (the root is mirrored in the ring: world quaternions are of no use there)
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _s = V(1, 1, 1);
  /** o's matrix in root space, from the local position / rotation / scale of o and its parents (no matrixWorld needed). */
  function rootM(o, root, out = new T.Matrix4()) { out.identity(); for (let p = o; p && p !== root; p = p.parent) out.premultiply(_m.compose(p.position, p.quaternion, p.scale)); return out; }
  const rootP = (o, root, out = V()) => out.setFromMatrixPosition(rootM(o, root, _m2));
  const _m2 = new T.Matrix4();
  function rootQ(o, root, out = new T.Quaternion()) { out.identity(); for (let p = o; p && p !== root; p = p.parent) out.premultiply(p.quaternion); return out; }
  function setRootQ(o, root, q) { o.quaternion.copy(rootQ(o.parent, root, _q).invert().multiply(q)); }

  // model bone <- game joint. The model's .L is on +x; in the rig's root space +x is side 'R'.
  const TRUNK = [['Hips', 'hips'], ['Spine', 'spine'], ['Chest', 'chest'], ['Neck', 'neck'], ['Head', 'head']];
  const SIDES = [['L', 'R', 1], ['R', 'L', -1]]; // model side, rig side, sign of x
  const FINGERS = ['Fingers1', 'Fingers2', 'Fingers3', 'Thumb1', 'Thumb2'];

  const SH_Y = .5, SH_Z = .25; // the model's shoulders rest higher and 12 cm further back than the game's arm joints: mostly brought onto them, or the guard is out of reach
  const GANG = ['Spine', 'Chest', 'Neck', 'Head', 'ShoulderL', 'ShoulderR'], GANG_FIGHT = .3, GANG_HANDS = .8; // the swagger layer: its share in a bout, and how far free hands follow the rolling shoulders
  const MOVE_FPS = 30, SHOULDER_STILL = .7, MOVE_IN = .32, MOVE_OUT = .45; // the recordings are 30 frames a second whatever rate the file was written at; // seconds a recorded movement takes to come in and to hand back to the game's pose
  const CYCLE = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', ...['L', 'R'].flatMap(m => ['Shoulder', 'UpperArm', 'Forearm', 'Hand', 'UpLeg', 'LowLeg', 'Foot'].map(n => n + m))], GAITS = [{ clip: 'Gang_Walk_Cycle', stride: 1.334, band: [.25, .6, 1.5, 1.9], cad: 1.28 }, { clip: 'Gang_Run_Cycle', stride: 1.474, band: [1.5, 1.9, 98, 99], cad: 2.6 }]; // recorded human walk and run (100STYLE motion capture, retargeted in tools/wolf/d2_rig.py): metres a cycle, pace band in/full/full/out (m/s), pace up to which the step length holds
  const JK_MOVE = 'jacket_throw', JK_FROM = .3, JK_DOWN = 4.2; // the movement in which his jacket comes off, and from when the loose jacket stands in for the worn one (they sit exactly alike until 0.9 s)
  // the street fight from recorded boxing (clips Move_Box_*, orthodox, played mirrored onto the game's stance): the rig keeps the root, the striking fist and the timing
  const BOX_FADE = { loco: .18, punch: .14, block: .15, slip: .14, duck: .14, stag: .25, taunt: .25, kd: .3, up: .45 }; // the clips' facing turned onto the line to the opponent (radians); seconds a change of clip blends over
  const BOX_HIT = { jab: ['box_jab', 'L', 5, 13, 29, .42], cross: ['box_cross', 'R', 0, 6, 21, .42], hook: ['box_hook_l', 'L', 17, 24, 32, .46], rear_hook: ['box_hook_r', 'R', 9, 14, 33, .46], uppercut: ['box_hook_l', 'L', 17, 24, 32, .45], rear_uppercut: ['box_uppercut', 'R', 0, 15, 28, .45] }; // clip, the rig's striking hand, clip frames at start / full reach / end, the rig's phase at contact
  const BOX_STEP = ['box_step_in', 'box_step_back', 'box_circle_l', 'box_circle_r'], BOX_DEF = { slip_l: [17, 36], slip_r: [7, 31], duck: [14, 28] }; // defence clips: frame of the deepest lean, last frame
  const WRIST = .9; // how far the fist is brought onto the forearm's line (0 = the game's own wrist bend)
  const SCALE = 1.14; // the model against the game's Fang skeleton: arms, trunk and legs are all about 14 % shorter (FangModel.probe().sizes)
  // Small look fixes for the game's films (owner 2026-12-12: "still too dark" in the market): a dark-furred wolf in a black jacket goes to a black
  // silhouette in shade, so his own colours glow a little (a fill light only he gets). Fur cards carry the body's normals: the back-face flip of
  // double-sided materials would light every second card from the wrong side (speckled mane).
  const FILL = { wolf_body: .1, wolf_fur: .1, wolf_jacket: .16, wolf_tank: .5, boot_leather: .6, boot_sole: .3, wolf_glove: .6 }, dressed = new WeakSet();
  function dress(m, fur) {
    if (!m || dressed.has(m)) return; dressed.add(m);
    const fill = FILL[m.name]; if (fill && m.emissive) { if (m.map) { m.emissive.setRGB(1, 1, 1); m.emissiveMap = m.map; } else m.emissive.copy(m.color); m.emissiveIntensity = fill; } // plain-coloured cloth and leather glow in their own colour
    if (m.name === 'wolf_jacket') m.envMapIntensity = 1.8; // leather sheen
    if (fur) { const prev = m.onBeforeCompile; m.onBeforeCompile = function (sh) { prev?.apply(this, arguments); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n\tnormal = normal * ( float( gl_FrontFacing ) * 2.0 - 1.0 );\n#endif'); }; m.customProgramCacheKey = () => 'fang-fur'; }
    m.needsUpdate = true;
  }
  function build(rig) {
    if (rig.fangModel || !file.doc || window.__fangModelOff) return;
    const scene = (T.SkeletonUtils?.clone ? T.SkeletonUtils.clone(file.doc.scene) : file.doc.scene); scene.name = 'Fang: modelled body';
    const B = {}; scene.traverse(o => { if (o.isBone) B[o.name] = o; if (o.isMesh) { o.frustumCulled = false; const fur = /fur/i.test(o.material?.name || o.name); o.castShadow = !fur; o.receiveShadow = !fur; dress(o.material, fur); } }); // fur cards neither cast nor take shadows (black blotches in the mane under the ring lights)
    const need = ['Jaw', ...TRUNK.map(t => t[0]), ...SIDES.flatMap(([m]) => ['UpperArm', 'Forearm', 'Hand', 'Fingers1', 'UpLeg', 'LowLeg', 'Foot'].map(n => n + m))  /* three.js drops the dot of 'UpperArm.L' */];
    if (need.some(n => !B[n])) { file.state = 'failed'; return; }
    const root = rig.root, j = rig.joints; root.add(scene); scene.scale.setScalar(SCALE); scene.updateMatrixWorld(true);
    const rest = new Map(); scene.traverse(o => { if (o.isBone) rest.set(o, { q: o.quaternion.clone(), p: o.position.clone() }); });
    const restRQ = n => rootQ(B[n], root), restRP = n => rootP(B[n], root);
    // the rig's rest pose: every joint unrotated (boxing-coach-v2.js), so a joint's rotation in root space is its change from rest
    const jointRest = {}; { const keep = new Map(); for (const b of Object.values(j)) { keep.set(b, b.quaternion.clone()); b.quaternion.identity(); } const hp = j.hips.position.clone(); j.hips.position.set(0, .99, 0); for (const [n, b] of Object.entries(j)) jointRest[n] = rootP(b, root); j.hips.position.copy(hp); for (const [b, q] of keep) b.quaternion.copy(q); }
    const arc = (from, to) => new T.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
    const M = { scene, B, rest, map: [], arms: [], legs: [], look: null, fist: {}, jaw: null, hooked: new WeakSet(), hipsOff: null };
    for (const [bn, jn] of TRUNK) M.map.push({ b: B[bn], jn, base: restRQ(bn) }); // upright in both: no correction
    M.hipsOff = restRP('Hips').sub(jointRest.hips);
    for (const [ms, rs, sx] of SIDES) {
      const n = k => k + ms, P = k => restRP(n(k));
      const up = P('UpperArm'), fo = P('Forearm'), ha = P('Hand'), fi = P('Fingers1'), T_ARM = V(sx, 0, 0);
      const grip = .6; // the game's hand joint is the wrist; the model's Hand bone starts at the glove cuff: the fist centre is 60 % along it
      const sh = B[n('Shoulder')], shP = sh ? P('Shoulder') : null; // the game's scapula lifts the shoulder in a guard: the model's collar bone follows, so the arm starts where the game's arm does
      M.arms.push({ rs, sx, sh, shOff: up.clone().sub(jointRest['arm' + rs]).multiply(V(1, SH_Y, SH_Z)), shLen: sh ? shP.distanceTo(up) : 0, dirSh: sh ? up.clone().sub(shP).normalize().applyQuaternion(restRQ(n('Shoulder')).invert()) : null, up: B[n('UpperArm')], fo: B[n('Forearm')], ha: B[n('Hand')], a: up.distanceTo(fo), b: fo.distanceTo(ha), g: ha.distanceTo(fi) * grip,
        baseUp: arc(fo.clone().sub(up), T_ARM).multiply(restRQ(n('UpperArm'))), baseFo: arc(ha.clone().sub(fo), T_ARM).multiply(restRQ(n('Forearm'))), baseHa: arc(fi.clone().sub(ha), T_ARM).multiply(restRQ(n('Hand'))),
        dirUp: fo.clone().sub(up).normalize().applyQuaternion(restRQ(n('UpperArm')).invert()), dirFo: ha.clone().sub(fo).normalize().applyQuaternion(restRQ(n('Forearm')).invert()), dirHa: fi.clone().sub(ha).normalize().applyQuaternion(restRQ(n('Hand')).invert()),
        fingers: FINGERS.map(f => B[n(f)]).filter(Boolean), last: V(0, 0, -1) });
      const th = P('UpLeg'), kn = P('LowLeg'), ft = P('Foot'), jt = jointRest['thigh' + rs], jk = jointRest['knee' + rs], jf = jointRest['foot' + rs];
      M.legs.push({ rs, up: B[n('UpLeg')], lo: B[n('LowLeg')], ft: B[n('Foot')], a: th.distanceTo(kn), b: kn.distanceTo(ft), lift: ft.y - jf.y,
        baseUp: arc(kn.clone().sub(th), jk.clone().sub(jt)).multiply(restRQ(n('UpLeg'))), baseLo: arc(ft.clone().sub(kn), jf.clone().sub(jk)).multiply(restRQ(n('LowLeg'))), baseFt: restRQ(n('Foot')),
        dirUp: kn.clone().sub(th).normalize().applyQuaternion(restRQ(n('UpLeg')).invert()), dirLo: ft.clone().sub(kn).normalize().applyQuaternion(restRQ(n('LowLeg')).invert()), last: V(0, 0, 1) });
    }
    // fist and open jaw: read from the model's own clips (Hands_Fist, Roar)
    const clip = name => file.doc.animations.find(c => c.name === name);
    const lastQ = (c, bone) => { const t = c?.tracks.find(t => t.name === bone + '.quaternion'), r = rest.get(B[bone])?.q; if (!t || !r) return null; let best = null, ang = -1; for (let i = 0; i < t.values.length; i += 4) { const q = new T.Quaternion(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3]), a = q.angleTo(r); if (a > ang) { ang = a; best = q; } } return best; }; // the most closed key
    // how he carries himself (Gang_Stand: a slow loop; Gang_Walk: first key = right leg in front, last key = left leg in front), as offsets from the rest pose
    M.handKids = { L: new Set(rig.joints.handL.children), R: new Set(rig.joints.handR.children) };
    M.gang = {}; for (const nm of ['Gang_Stand', 'Gang_Walk']) { const c = clip(nm), bones = {}; if (!c) continue; for (const bn of GANG) { const t = c.tracks.find(t => t.name === bn + '.quaternion'), r = rest.get(B[bn])?.q; if (!t || !r) continue; const ri = r.clone().invert(), q = []; for (let i = 0; i < t.values.length; i += 4) q.push(ri.clone().multiply(new T.Quaternion(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3]))); bones[bn] = q; } M.gang[nm] = { bones, dur: c.duration }; }
    // his own walk (Gang_Walk_Cycle, authored in Blender): played on the model when he moves at walking pace, in place of the game's walk
    // one-shot movements from the shared movement library (clips named Move_*): a film key  act: 'move:<name>'  plays one, with its own steps
    M.moves = {}; for (const c of file.doc.animations) { if (!c.name.startsWith('Move_')) continue; const bones = {}; for (const t of c.tracks) { const [bn, prop] = t.name.split('.'); if (prop !== 'quaternion' || !B[bn] || bn === 'Jaw' || bn === 'Bag' || bn.startsWith('Tail')) continue; const q = []; for (let i = 0; i < t.values.length; i += 4) q.push(new T.Quaternion(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3])); bones[bn] = q; }
      const jk = {}; for (const t of c.tracks) { const [bn, prop] = t.name.split('.'); if (!bn.startsWith('Jk') || !B[bn] || (prop !== 'position' && prop !== 'scale')) continue; const a = []; for (let i = 0; i < t.values.length; i += 3) a.push(V(t.values[i], t.values[i + 1], t.values[i + 2])); (jk[bn] ??= {})[prop] = a; } // the loose jacket's own bones also move and flatten (tools/wolf/d3_jacket.py)
      const hp = c.tracks.find(t => t.name === 'Hips.position'), hips = []; if (hp) for (let i = 0; i < hp.values.length; i += 3) hips.push(V(hp.values[i], hp.values[i + 1], hp.values[i + 2])); M.moves[c.name.slice(5).toLowerCase()] = { bones, jk, hips, dur: (Math.max(hips.length, ...Object.values(bones).map(q => q.length)) - 1) / MOVE_FPS }; }
    M.cycles = []; for (const g of GAITS) { const c = clip(g.clip); if (!c) continue; const bones = {}; for (const bn of CYCLE) { const t = c.tracks.find(t => t.name === bn + '.quaternion'); if (!t || !B[bn]) continue; const q = []; for (let i = 0; i < t.values.length; i += 4) q.push(new T.Quaternion(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3])); bones[bn] = q; }
      const hp = c.tracks.find(t => t.name === 'Hips.position'), hips = []; if (hp) for (let i = 0; i < hp.values.length; i += 3) hips.push(V(hp.values[i], hp.values[i + 1], hp.values[i + 2])); M.cycles.push({ g, bones, hips, w: 0, ph: 0 }); }
    { const c = clip('Hands_Fist'); for (const [ms] of SIDES) for (const f of FINGERS) { const q = lastQ(c, f + ms); if (q && B[f + ms]) M.fist[f + ms] = q; } }
    { const t = clip('Roar')?.tracks.find(t => t.name === 'Jaw.quaternion'), r = rest.get(B.Jaw).q; let best = null, ang = 0; if (t) for (let i = 0; i < t.values.length; i += 4) { const q = new T.Quaternion(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3]), a = q.angleTo(r); if (a > ang) { ang = a; best = q; } } M.jaw = best; }
    const bag = scene.getObjectByName('Wolf_Bag'); if (bag) bag.visible = false; // the films carry Hazel's own handbag
    M.parts = { jacket: ['Wolf_Jacket', 'Wolf_JacketMetal'].map(n => scene.getObjectByName(n)).filter(Boolean), under: ['Wolf_Under', 'Wolf_FurUnder', 'Wolf_TankUnder'].map(n => scene.getObjectByName(n)).filter(Boolean), loose: scene.getObjectByName('Wolf_JacketLoose') || null }; if (M.parts.loose) M.parts.loose.visible = false;
    M.parts.loose?.traverse(o => { if (o.material) for (const m of [].concat(o.material)) { m.side = T.DoubleSide; m.transparent = false; m.depthWrite = true; } }); // seen from inside too once it is off him
    M.jk = Object.keys(B).filter(n => n.startsWith('Jk'));
    M.bx = boxPrep(M, root);
    rig.fangModel = M;
    const base = rig.update.bind(rig); rig.update = function () { M.args = [...arguments]; const r = base(...arguments); if (rig.fangModel === M) { hook(rig, M); sync(rig, M); } return r; };
    sync(rig, M);
  }

  /** Two-bone solve in root space: start S, target Tg, lengths a and b, bend toward hint. Returns the middle joint. */
  function middle(S, Tg, a, b, hint, last, stretch = 1.12) {
    const d0 = Tg.clone().sub(S), len = d0.length() || 1e-6, dir = d0.multiplyScalar(1 / len), reach = (a + b), s = clamp(len / (reach * .999), 1, stretch), A = a * s, Bn = b * s;
    const d = clamp(len, Math.abs(A - Bn) + 1e-4, (A + Bn) * .999), x = (A * A - Bn * Bn + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A * A - x * x));
    const n = hint.clone().sub(S); n.addScaledVector(dir, -n.dot(dir)); if (n.lengthSq() < 1e-6) n.copy(last).addScaledVector(dir, -last.dot(dir)); if (n.lengthSq() < 1e-8) n.set(0, 0, 1).addScaledVector(dir, -dir.z); n.normalize(); last.copy(n);
    return { E: S.clone().addScaledVector(dir, x).addScaledVector(n, h), end: S.clone().addScaledVector(dir, d), s };
  }
  const aim = (bone, root, dirLocal, to) => { const q = rootQ(bone, root), cur = dirLocal.clone().applyQuaternion(q); setRootQ(bone, root, new T.Quaternion().setFromUnitVectors(cur, to.clone().normalize()).multiply(q)); };

  /** Is something in that hand? A prop marked on the rig (rig.pawHold), or one a film has hung on the hand joint since the model was built (Hazel's handbag in the market films). */
  function holding(rig, M, r) { const h = rig.pawHold?.[r]; if (h && h.visible && h.parent) return true; const own = M.handKids?.[r]; return !!own && rig.joints['hand' + r].children.some(c => c.visible && !own.has(c)); }
  function sync(rig, M) {
    const root = rig.root, j = rig.joints, B = M.B, R = M.rest; if (!M.scene.parent) return;
    const fm = rig.filmMove, off = !!M.parts.loose && fm?.name === JK_MOVE && fm.t >= JK_FROM && !!M.moves[JK_MOVE]; // the jacket is coming off: the loose copy is shown, on its own bones, with his arms under it
    if (off) { if (rig.castJacketHeld) rig.castJacketHeld.visible = false; if (rig.castJacketGround) rig.castJacketGround.visible = false; }
    const fight = rig.castWear === 'fight', look = off ? 2 : fight ? 1 : 0; if (M.look !== look) { M.look = look; for (const o of M.parts.jacket) o.visible = look === 0; for (const o of M.parts.under) o.visible = look > 0; if (M.parts.loose) M.parts.loose.visible = look === 2; }
    if (off && fm.t > JK_DOWN && B.JkChest) M.jkAt = B.JkChest.getWorldPosition(M.jkAt || new T.Vector3()); // where it came to lie: the film's own jacket heap (cast-market.js) takes that place after the shot
    else if (!off && M.jkAt && rig.castJacketGround?.visible && rig.castJacketGround.parent) { const g = rig.castJacketGround, q = g.parent.worldToLocal(M.jkAt.clone()); g.position.x = q.x; g.position.z = q.z; }
    if (!off) for (const n of M.jk) { const b = B[n], r = R.get(b); b.position.copy(r.p); b.quaternion.copy(r.q); b.scale.set(1, 1, 1); }
    const JQ = n => rootQ(j[n], root), JP = n => rootP(j[n], root);
    const follow = A => { const jh = j['hand' + A.rs], qh = rootQ(A.ha, root), hd = A.dirHa.clone().applyQuaternion(qh), p = rootP(A.ha, root).addScaledVector(hd, A.g * 1.3); if (isNaN(p.x + qh.x)) return; jh.parent.updateWorldMatrix(true, false); jh.position.copy(jh.parent.worldToLocal(root.localToWorld(p))); setRootQ(jh, root, qh.multiply(A.baseHa.clone().invert())); jh.updateMatrixWorld(true); }; // what he holds goes where the model's hand goes
    B.Hips.position.copy(JP('hips').add(M.hipsOff)).multiplyScalar(1 / SCALE); // the armature node sits at the root origin, unrotated
    for (const m of M.map) setRootQ(m.b, root, JQ(m.jn).multiply(m.base));
    const gs = M.gang?.Gang_Stand, gw = M.gang?.Gang_Walk, gd = M.gd = {}; let bout = false;
    if (gs && gw) {
      const eng = window.app?.engine; bout = eng?.arena?.rabbit === rig && !!eng.arena.fightView?.match; const now = window.__fangClock ?? performance.now() / 1000, dt = now - (M.gt ?? now), wp = root.getWorldPosition(new T.Vector3());
      if (M.gt === undefined) { M.gt = M.wt = now; M.gp = wp.clone(); M.wd = 0; M.step = M.dt = 0; }
      else if (dt > 1e-3) { const d = wp.distanceTo(M.gp) > 1.5 ? 0 : wp.distanceTo(M.gp); M.wd += d; M.step = d; M.dt = dt; M.gp.copy(wp); M.gt = now; // speed over a tenth of a second: the pose can be asked for more than once a frame
        if (now - M.wt >= .1) { const sp = M.wd / (now - M.wt), k = clamp((now - M.wt) * 5, 0, 1); M.spd = (M.spd ?? 0) + (sp - (M.spd ?? 0)) * k; M.walk = (M.walk ?? 0) + (clamp((sp - .25) / .6, 0, 1) - (M.walk ?? 0)) * k; M.wt = now; M.wd = 0; } }
      else { M.step = 0; M.dt = 0; }
      const amt = bout ? GANG_FIGHT : 1, step = clamp((JP('footL').z - JP('footR').z) / .45, -1, 1), ID = new T.Quaternion();
      for (const A of M.arms) if (A.sh) A.g0 = rootP(A.sh, root);
      for (const bn of GANG) { const qs = gs.bones[bn], qw = gw.bones[bn]; if (!qs || !qw) continue; const f = (now / gs.dur % 1) * (qs.length - 1), i = Math.floor(f), d = qs[i].clone().slerp(qs[Math.min(i + 1, qs.length - 1)], f - i);
        d.slerp(qw[0].clone().slerp(qw[qw.length - 1], (step + 1) / 2), M.walk ?? 0); gd[bn] = ID.clone().slerp(d, amt); if (!bn.startsWith('Shoulder')) B[bn].quaternion.multiply(gd[bn]); }
      for (const A of M.arms) if (A.sh) A.gsh = rootP(A.sh, root).sub(A.g0);
    }
    for (const A of M.arms) {
      const r = A.rs; A.fo.position.copy(R.get(A.fo).p); A.ha.position.copy(R.get(A.ha).p);
      if (A.sh) { A.sh.quaternion.copy(R.get(A.sh).q); A.up.position.copy(R.get(A.up).p); const s0 = rootP(A.sh, root), to = JP('arm' + r).add(A.shOff).sub(s0), k = clamp(to.length() / A.shLen, .8, 1.25); aim(A.sh, root, A.dirSh, to); const d = gd['Shoulder' + (A.sx > 0 ? 'L' : 'R')]; if (d) A.sh.quaternion.multiply(d); A.up.position.multiplyScalar(k); }
      setRootQ(A.up, root, JQ('arm' + r).multiply(A.baseUp)); setRootQ(A.fo, root, JQ('elbow' + r).multiply(A.baseFo));
      const qh0 = JQ('hand' + r).multiply(A.baseHa), hd0 = A.dirHa.clone().applyQuaternion(qh0), S = rootP(A.up, root), held = holding(rig, M, r), hint = JP('elbow' + r).add(S).sub(JP('arm' + r));
      let fd = JP('hand' + r).sub(JP('elbow' + r)).normalize(), k, qh;
      for (let n = 0; n < 2; n++) { // a closed fist carries on the line of the model's own forearm: the game's wrist bend is mostly taken out (second pass: the forearm as it was just solved)
        const hd = hd0.clone().lerp(fd, WRIST).normalize(), wrist = JP('hand' + r).addScaledVector(hd, -A.g * (held ? 1.3 : 1)); if (A.gsh && !held && !bout) wrist.addScaledVector(A.gsh, GANG_HANDS); // a held handle runs through the grip, a little further along the fist than its middle
        qh = new T.Quaternion().setFromUnitVectors(hd0, hd).multiply(qh0); k = middle(S, wrist, A.a, A.b, hint, A.last); fd = k.end.clone().sub(k.E).normalize();
      }
      A.fo.position.copy(R.get(A.fo).p).multiplyScalar(k.s); A.ha.position.copy(R.get(A.ha).p).multiplyScalar(k.s);
      aim(A.up, root, A.dirUp, k.E.clone().sub(S)); aim(A.fo, root, A.dirFo, k.end.clone().sub(k.E)); setRootQ(A.ha, root, qh);
    }
    for (const L of M.legs) {
      const r = L.rs; setRootQ(L.up, root, JQ('thigh' + r).multiply(L.baseUp)); setRootQ(L.lo, root, JQ('knee' + r).multiply(L.baseLo));
      const S = rootP(L.up, root), ankle = JP('foot' + r); ankle.y += L.lift; const hint = JP('knee' + r).add(S).sub(JP('thigh' + r)), k = middle(S, ankle, L.a, L.b, hint, L.last, 1.1);
      L.lo.position.copy(R.get(L.lo).p).multiplyScalar(k.s); L.ft.position.copy(R.get(L.ft).p).multiplyScalar(k.s);
      aim(L.up, root, L.dirUp, k.E.clone().sub(S)); aim(L.lo, root, L.dirLo, k.end.clone().sub(k.E)); setRootQ(L.ft, root, JQ('foot' + r).multiply(L.baseFt));
    }
    if (M.cycles.length && !bout) { // on the move his recorded walk or run takes over, the stride following the ground he covers; a hand that holds something stays where the game put it at a walk; at a run the arm swings as recorded and what it holds goes with it
      const ov = window.__fangGait, v = ov ? ov.speed : (M.spd ?? 0), skip = new Set(), held = M.arms.filter(A => holding(rig, M, A.rs)); M.hw = (M.hw ?? 1) + ((v < 1.5 ? 1 : 0) - (M.hw ?? 1)) * clamp((M.dt ?? 0) * 5, 0, 1); for (const A of held) for (const n of ['Shoulder', 'UpperArm', 'Forearm', 'Hand']) skip.add(n + (A.sx > 0 ? 'L' : 'R'));
      let tot = 0; for (const cy of M.cycles) { const b = cy.g.band, w = clamp((v - b[0]) / (b[1] - b[0]), 0, 1) * clamp((b[3] - v) / (b[3] - b[2]), 0, 1);
        cy.w = ov ? w : cy.w + (w - cy.w) * clamp((M.dt ?? 0) * 4, 0, 1); cy.ph = (((ov?.phase ?? (cy.ph + (M.step ?? 0) / (cy.g.stride * Math.max(1, v / cy.g.cad)))) % 1) + 1) % 1; tot += cy.w; }
      M.cw = Math.min(1, tot); M.cph = M.cycles[0].ph; let done = 0;
      for (const cy of M.cycles) { if (cy.w < .01) continue; const share = done ? cy.w / (done + cy.w) : cy.w; done += cy.w;
        for (const bn in cy.bones) { const sk = skip.has(bn) ? 1 - M.hw : 1; if (sk < .001) continue; const q = cy.bones[bn], f = cy.ph * (q.length - 1), i = Math.floor(f), b = B[bn], sh = bn.startsWith('Shoulder'); if (sh && cy.g.clip === 'Gang_Run_Cycle') { b.quaternion.slerp(R.get(b).q, share * sk * SHOULDER_STILL); continue; } // his shoulders do not pump when he runs
          b.quaternion.slerp(q[i].clone().slerp(q[Math.min(i + 1, q.length - 1)], f - i), share * sk * (bn === 'Head' || bn === 'Neck' ? .5 : 1));
          if (bn !== 'Hips') b.position.lerp(R.get(b).p, share * sk); }
        if (cy.hips.length) { const f = cy.ph * (cy.hips.length - 1), i = Math.floor(f), hp = cy.hips[i].clone().lerp(cy.hips[Math.min(i + 1, cy.hips.length - 1)], f - i); B.Hips.position.lerp(hp, share); } }
      if (held.length && M.hw < .999 && M.cw > .01) { M.scene.updateMatrixWorld(true); for (const A of held) follow(A); }
    }
    if (bout && M.bx && !window.__fangBoxOff) box(rig, M); else if (M.bx) M.bx.key = null;
    let mv = !bout && rig.filmMove && M.moves[rig.filmMove.name] ? rig.filmMove : null; M.mw = 0; const clockNow = window.__fangClock ?? performance.now() / 1000;
    if (mv) M.mvLast = { name: mv.name, t: mv.t, at: clockNow }; else if (M.mvLast && !bout) { const c = M.moves[M.mvLast.name], gone = clockNow - M.mvLast.at; if (gone >= 0 && gone < MOVE_OUT && c) mv = { name: M.mvLast.name, t: Math.max(M.mvLast.t, c.dur) + gone, tail: true }; else M.mvLast = null; } // the film went back to its own pose: the movement lets go over MOVE_OUT
    if (mv) { // a recorded movement takes the whole body; the film moves him along the same path, so only the difference stays on the hips
      const c = M.moves[mv.name], t = Math.max(0, mv.t), w = M.mw = clamp(t / MOVE_IN) * clamp((c.dur + MOVE_OUT - t) / MOVE_OUT), wp = root.getWorldPosition(new T.Vector3());
      if (!mv.tail && (M.mvName !== mv.name || t < (M.mvT ?? 0) || !M.mvP0)) { M.mvName = mv.name; M.mvP0 = wp.clone(); M.mvFrom = M.out && clockNow - M.out.at >= 0 && clockNow - M.out.at < .25 ? M.out : null; if (t > .05 && c.hips.length) { const k0 = Math.min(1, t / c.dur) * (c.hips.length - 1), g = c.hips[Math.round(k0)].clone().sub(c.hips[0]); g.y = 0; M.mvP0.sub(g.multiplyScalar(SCALE).applyQuaternion(root.getWorldQuaternion(new T.Quaternion()))); } }
      M.mvT = t; const f = Math.min(1, t / c.dur), smooth = w * w * (3 - 2 * w);
      const from = !mv.tail && t < MOVE_IN ? M.mvFrom : null; // a movement comes in from the pose he was actually in (the end of the movement before, a stride), not from the film's standing pose
      for (const bn in c.bones) { const q = c.bones[bn], x = f * (q.length - 1), i = Math.floor(x), b = B[bn]; if (from?.q[bn]) b.quaternion.copy(from.q[bn]); b.quaternion.slerp(q[i].clone().slerp(q[Math.min(i + 1, q.length - 1)], x - i), smooth); if (bn !== 'Hips') b.position.lerp(R.get(b).p, smooth); }
      for (const bn in c.jk) { const b = B[bn]; for (const prop in c.jk[bn]) { const a = c.jk[bn][prop], x = f * (a.length - 1), i = Math.floor(x); b[prop].copy(a[i]).lerp(a[Math.min(i + 1, a.length - 1)], x - i); } }
      if (c.hips.length) { const x = f * (c.hips.length - 1), i = Math.floor(x), hp = c.hips[i].clone().lerp(c.hips[Math.min(i + 1, c.hips.length - 1)], x - i), d = wp.sub(M.mvP0).applyQuaternion(root.getWorldQuaternion(new T.Quaternion()).invert()).multiplyScalar(1 / SCALE); hp.x -= d.x; hp.z -= d.z; if (from) B.Hips.position.y = from.hy; B.Hips.position.lerp(hp, smooth); }
      M.scene.updateMatrixWorld(true);
      if (mv.at) { const A = M.arms.find(A => A.rs === mv.at.hand), k = clamp(1 - Math.abs(t - mv.at.t) / mv.at.span); // contact: around that moment the hand goes to the given place (world), whatever the performer's reach was
        if (A && k > 0) { const e = k * k * (3 - 2 * k), S = rootP(A.up, root), W = rootP(A.ha, root), tg = root.worldToLocal(V(...mv.at.p)), wr = W.clone().lerp(tg, e), kk = middle(S, wr, A.a, A.b, rootP(A.fo, root), A.last); aim(A.up, root, A.dirUp, kk.E.clone().sub(S)); aim(A.fo, root, A.dirFo, kk.end.clone().sub(kk.E)); M.scene.updateMatrixWorld(true); } }
      for (const A of M.arms) if (holding(rig, M, A.rs)) follow(A);
    } else M.mvName = null;
    { const o = M.out && M.out !== M.mvFrom ? M.out : { q: {} }; for (const bn of CYCLE) if (B[bn]) (o.q[bn] ??= new T.Quaternion()).copy(B[bn].quaternion); o.hy = B.Hips.position.y; o.at = clockNow; M.out = o; }
    if (M.jaw) { const cm = rig.castMouth, a = cm?.lower ? clamp(Math.abs(cm.lower.rotation.x) / (cm.angle || .26)) : 0; B.Jaw.quaternion.copy(R.get(B.Jaw).q).slerp(M.jaw, a * .7); }
    conceal(rig, M); M.scene.updateMatrixWorld(true);
  }
  /** The boxing clips, mirrored onto the game's stance and turned to the opponent: per frame the local rotations of the CYCLE bones and the hips position. */
  function boxPrep(M, root) {
    const B = M.B, R = M.rest, names = [...new Set(['box_guard', ...BOX_STEP, ...Object.values(BOX_HIT).map(h => h[0]), 'box_block', 'box_slip_l', 'box_slip_r', 'box_duck', 'box_stagger', 'box_knockdown', 'box_getup', 'box_taunt'])];
    if (names.some(n => !M.moves[n])) return null;
    const bones = CYCLE.filter(n => B[n]), par = n => B[n].parent?.isBone ? B[n].parent.name : null, rw = {}, restW = n => rw[n] ??= (par(n) ? restW(par(n)).clone() : new T.Quaternion()).multiply(R.get(B[n]).q);
    const sw = n => { const m = /^(.*)([LR])$/.exec(n), o = m && m[1] + (m[2] === 'L' ? 'R' : 'L'); return o && B[o] ? o : n; }, mir = q => new T.Quaternion(q.x, -q.y, -q.z, q.w), clips = {};
    for (const nm of names) { const c = M.moves[nm], n = Math.max(c.hips.length, ...bones.map(b => c.bones[b]?.length || 0)), fr = [];
      for (let i = 0; i < n; i++) { // left and right swap: each bone's turn from rest, seen in a mirror, goes onto the other side's rest
        const W = {}, wq = b => W[b] ??= (par(b) ? wq(par(b)).clone() : new T.Quaternion()).multiply(c.bones[b] ? c.bones[b][Math.min(i, c.bones[b].length - 1)] : R.get(B[b]).q), Wm = {};
        for (const b of bones) Wm[sw(b)] = mir(wq(b).clone().multiply(restW(b).clone().invert())).multiply(restW(sw(b)));
        const q = bones.map(b => (par(b) ? (Wm[par(b)] || restW(par(b))).clone().invert() : new T.Quaternion()).multiply(Wm[b])), h = (c.hips.length ? c.hips[Math.min(i, c.hips.length - 1)] : R.get(B.Hips).p).clone();
        h.x = -h.x; fr.push({ q, h }); }
      clips[nm] = { fr, n, dur: (n - 1) / MOVE_FPS, travel: fr[n - 1].h.clone().sub(fr[0].h).setY(0) }; }
    const g = clips.box_guard, gh = g.fr.reduce((s, f) => s.add(f.h), V()).multiplyScalar(1 / g.n), gm = gh.clone().setY(0);
    const G = { q: bones.map((_, n) => { const a = g.fr[0].q[n], m = new T.Vector4(); for (const f of g.fr) { const q = f.q[n], sg = q.dot(a) < 0 ? -1 : 1; m.x += q.x * sg; m.y += q.y * sg; m.z += q.z * sg; m.w += q.w * sg; } return new T.Quaternion(m.x, m.y, m.z, m.w).normalize(); }), h: gh }; // the mean guard: the pose the game's own guard stands for
    return { clips, bones, gm, G, ankle: rootP(B.FootL, root).y, lock: {}, dbg: {} };
  }
  const twist = (q, max) => { if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const p = q.y, a = 2 * Math.atan2(Math.abs(p), q.w); if (a <= max) return q; const t = new T.Quaternion(0, p, 0, q.w).normalize(), c = new T.Quaternion().setFromAxisAngle(YA, Math.sign(p) * max); return q.multiply(t.invert()).multiply(c); }; // the clip turns him only so far from the game's facing
  const ease = x => (x = clamp(x), x * x * (3 - 2 * x)), XA = V(1, 0, 0), YA = V(0, 1, 0), ZA = V(0, 0, 1);
  const BOX_BODY = [['Hips', .12], ['Spine', .13], ['Chest', .15], ['Neck', .1], ['Head', .12], ['HandL', .06], ['HandR', .06], ['ForearmL', .06], ['ForearmR', .06], ['LowLegL', .07], ['LowLegR', .07], ['FootL', .11], ['FootR', .11]]; // body points and their thickness (m): nothing of him under the street
  function boxAt(c, f, ref) { const x = clamp(f, 0, c.n - 1), i = Math.floor(x), k = Math.min(i + 1, c.n - 1), u = x - i, a = c.fr[i], b = c.fr[k], h = a.h.clone().lerp(b.h, u); if (ref) { h.x -= ref.x; h.z -= ref.z; } return { q: a.q.map((q, n) => q.clone().slerp(b.q[n], u)), h }; }
  const boxMix = (a, b, w) => ({ q: a.q.map((q, n) => q.clone().slerp(b.q[n], w)), h: a.h.clone().lerp(b.h, w) });
  /** In a bout he boxes as recorded: the clips move the body from the game's own pose; the rig keeps the root, facing, striking fist, hit reactions and knockdown timing. */
  function box(rig, M) {
    const X = M.bx, C = X.clips, B = M.B, R = M.rest, root = rig.root, j = rig.joints, fv = window.app.engine.arena.fightView, m = fv.match, actor = fv.coaches?.lion === rig ? 'lion' : 'rabbit', f = m.fighters[actor];
    const [t0 = 0, tech = 'guard', , o = {}] = M.args || [], ph = clamp(t0 / 1.22), clk = window.__fangClock ?? performance.now() / 1000, dt = X.clk == null ? 0 : clamp(clk - X.clk, 0, .1), tick = X.clk == null || Math.abs(clk - X.clk) > 1e-4; if (tick) X.clk = clk;
    const rs = f.down ? fv.recoveryState(actor) : null, age = rs?.age ?? 0, live = ['intro', 'round', 'count', 'rest'].includes(m.phase) || (!!rs && !!m.result && m.phase === 'scoring');
    if (tick) X.w = live ? Math.min(1, (X.w ?? 0) + dt / .3) : Math.max(0, (X.w ?? 0) - dt / .4);
    const W = ease(X.w ?? 0); if (W < .001) { X.key = null; X.last = null; return; }
    root.updateWorldMatrix(true, false); const fy = root.parent ? root.parent.localToWorld(V()).y : 0, wp = root.getWorldPosition(V());
    if (tick) { if (X.wp && dt > 0) { const d = root.worldToLocal(X.wp.clone()).negate().setY(0); if (d.length() < .5) { X.v = (X.v || V()).lerp(d.clone().divideScalar(dt), clamp(dt * 10)); X.sd = d.length(); } } X.wp = wp; }
    const hit = BOX_HIT[tech], id = f.action?.id ?? 0; let kind, ct = 0, P, pin = null;
    if (rs && (m.result || age < .9)) kind = 'kd'; else if (rs && age < 3.7) kind = 'up'; else if (m.time < (f.dazedUntil || 0)) kind = 'stag'; else if (m.phase === 'intro') kind = 'taunt';
    else if (hit && m.phase === 'round') kind = 'punch'; else if (tech === 'slip') kind = 'slip'; else if (tech === 'roll') kind = 'duck'; else if (tech === 'guard' && o.guardStyle) kind = 'block'; else kind = 'loco';
    const key = kind + ':' + (kind === 'stag' ? f.dazedUntil : ['kd', 'up', 'taunt'].includes(kind) ? '' : id);
    if (key !== X.key) { X.from = X.key ? X.last : null; X.f0 = clk; X.up = !!X.key?.startsWith('up'); X.fd = X.up ? BOX_FADE.up : BOX_FADE[kind]; X.pin0 = X.pin; X.key = key; X.t0 = m.time; if (kind === 'kd' || kind === 'up') X.lock = {}; }
    if (kind === 'loco') { // the guard bounce runs on the clock; moving, the steps take over, their phase from the ground covered
      const g = C.box_guard; if (tick) X.gph = ((X.gph ?? 0) + dt / g.dur) % 1; ct = X.gph * (g.n - 1); P = boxAt(g, ct, X.gm);
      const v = X.v || V(), sp = Math.hypot(v.x, v.z); if (tick) X.ws = (X.ws ?? 0) + (ease((sp - .15) / .35) - (X.ws ?? 0)) * clamp(dt * 8);
      if (X.ws > .01 && sp > 1e-3) { const ws = BOX_STEP.map(n => { const tv = C[n].travel, l = tv.length(); return l > 1e-3 ? Math.max(0, (tv.x * v.x + tv.z * v.z) / (l * sp)) ** 2 : 0; }), sum = ws.reduce((a, b) => a + b, 0) || 1, top = ws.indexOf(Math.max(...ws));
        if (tick) X.sph = ((X.sph ?? 0) + (X.sd || 0) / Math.max(.2, C[BOX_STEP[top]].travel.length() * SCALE)) % 1;
        let S = null, acc = 0; BOX_STEP.forEach((n, i) => { if (ws[i] < .01) return; const c = C[n], q = boxAt(c, X.sph * (c.n - 1), c.fr[0].h.clone().addScaledVector(c.travel, X.sph)); acc += ws[i]; S = S ? boxMix(S, q, ws[i] / acc) : q; });
        if (S) P = boxMix(P, S, X.ws * Math.min(1, acc / sum + .5)); }
    } else if (kind === 'punch') { const [nm, side, a0, a1, a2, pi] = hit, c = C[nm]; ct = ph < pi ? a0 + (a1 - a0) * ph / pi : a1 + (a2 - a1) * (ph - pi) / (1 - pi); P = boxAt(c, ct, c.fr[a0].h);
      pin = { side, w: Math.min(ease(ph / .12), 1 - ease((ph - pi - .2) / .25)), core: ph < pi ? ease((ph - .06) / (pi - .1)) : 1 - ease((ph - pi - .1) / .3) }; // the fist is the game's fist all through the punch (it can meet a glove early); round contact the body is the game's too
    } else if (kind === 'block') { const c = C.box_block; ct = 20 + 13 * ease((m.time - X.t0) / .2); P = boxAt(c, ct, X.gm);
    } else if (kind === 'slip' || kind === 'duck') { const nm = kind === 'duck' ? 'box_duck' : (o.defenceSide || 1) > 0 ? 'box_slip_r' : 'box_slip_l', c = C[nm], [pk, end] = BOX_DEF[nm.slice(4)], pp = kind === 'duck' ? .48 : .43; ct = ph < pp ? pk * ph / pp : pk + (end - pk) * (ph - pp) / (1 - pp); P = boxAt(c, ct, c.fr[0].h);
    } else if (kind === 'stag' || kind === 'taunt') { const c = C[kind === 'stag' ? 'box_stagger' : 'box_taunt'], s = kind === 'stag' ? 18 : 6; ct = Math.min(c.n - 1, s + (kind === 'stag' ? (m.time - X.t0) * 1.2 : m.phaseTime) * MOVE_FPS); P = boxAt(c, ct, c.fr[0].h.clone().addScaledVector(c.travel, ct / (c.n - 1)));
    } else if (kind === 'kd') { const c = C.box_knockdown; ct = Math.min(c.n - 1, age < .1 ? 17 : age < .7 ? 17 + (age - .1) / .6 * 13 : 30 + (age - .7) * MOVE_FPS); P = boxAt(c, ct, c.fr[0].h); // the fall lands when the game's does (.78 s)
    } else { const c = C.box_getup; ct = Math.min(c.n - 1, age < .9 ? 8 : age < 3.55 ? 8 + (age - .9) / 2.65 * 135 : 143 + (age - 3.55) * MOVE_FPS); P = boxAt(c, ct, c.fr[c.n - 1].h); } // up on his feet when the game's rig is (3.6 s)
    const down = kind === 'kd' || kind === 'up', RP = { q: X.bones.map(bn => B[bn].quaternion.clone()), h: B.Hips.position.clone(), ft: M.legs.map(L => [rootP(L.ft, root), rootQ(L.ft, root)]) }, ID = new T.Quaternion();
    if (down) { const yaw = q => { const v = ZA.clone().applyQuaternion(q); return Math.atan2(v.x, v.z); }, ref = kind === 'kd' ? C.box_knockdown.fr[0].q[0] : C.box_getup.fr[C.box_getup.n - 1].q[0]; // he falls from, and gets up to, the way the game's guard faced
      const cq = new T.Quaternion().setFromAxisAngle(ZA, rs.roll || 0).multiply(new T.Quaternion().setFromAxisAngle(XA, -rs.tilt || 0)).multiply(new T.Quaternion().setFromAxisAngle(YA, yaw(X.rh || X.G.q[0]) - yaw(ref))); P.q[0].premultiply(cq); P.h.applyQuaternion(cq); } // the game tips his whole root over to fall: the clip falls by itself, upright to the world
    else { if (!rs) X.rh = RP.q[0].clone(); // standing, the clip moves him from the game's own pose: its turn from the clip's starting pose goes onto every bone, so guard, facing and hit reactions stay the game's
      const rf = kind === 'loco' || kind === 'block' ? X.G : kind === 'punch' ? C[hit[0]].fr[hit[2]] : kind === 'stag' ? C.box_stagger.fr[18] : kind === 'taunt' ? C.box_taunt.fr[6] : C[kind === 'duck' ? 'box_duck' : (o.defenceSide || 1) > 0 ? 'box_slip_r' : 'box_slip_l'].fr[0];
      const A = pin && M.arms.find(A => A.rs === pin.side), still = A ? [A.sh, A.up, A.fo, A.ha] : [], pw = kind === 'punch' ? 1 - .8 * pin.core : 1, tr = kind === 'punch' ? .5 * pw : kind === 'loco' ? .7 : 1, ka = kind === 'loco' ? .5 : 1, dh = V(P.h.x, clamp(P.h.y - rf.h.y, -.12, .015), P.h.z), l = Math.hypot(dh.x, dh.z); if (l > .15) dh.multiply(V(.15 / l, 1, .15 / l)); dh.multiplyScalar(pw); // the game's punch turns his trunk and throws the fist already, and at contact the body is the game's; between punches his hands keep near the game's guard
      P = { q: X.bones.map((bn, n) => { if (still.includes(B[bn])) return RP.q[n].clone(); if (!n) return twist(P.q[0].clone().multiply(rf.q[0].clone().invert()).slerp(ID, 1 - tr), .3).multiply(RP.q[0]); const d = rf.q[n].clone().invert().multiply(P.q[n]); if (bn === 'Spine' || bn === 'Chest') twist(d.slerp(ID, 1 - tr), .15); else if (/^(Shoulder|UpperArm|Forearm|Hand)/.test(bn)) d.slerp(ID, 1 - ka); return RP.q[n].clone().multiply(d); }), h: RP.h.clone().add(dh) }; }
    const e = X.from ? ease((clk - X.f0) / X.fd) : 1, Pf = e < 1 ? boxMix(X.from, P, e) : P; X.last = Pf; X.pin = pin;
    X.bones.forEach((bn, n) => { const b = B[bn]; b.quaternion.slerp(Pf.q[n], W); if (bn !== 'Hips') b.position.lerp(R.get(b).p, W); }); B.Hips.position.lerp(Pf.h, W);
    const lift = v => { const p0 = B.Hips.getWorldPosition(V()), d = root.worldToLocal(p0.clone().add(v)).sub(root.worldToLocal(p0)).divideScalar(SCALE); B.Hips.position.add(d); return d; };
    if (down) { M.scene.updateMatrixWorld(true); const fm = B.FootL.getWorldPosition(V()).add(B.FootR.getWorldPosition(V())).multiplyScalar(.5); // falling, his feet stay where they stood; getting up, they let go
      if (kind === 'kd') { if (!X.kf || age < .12) { X.kf = fm; X.ka = V(); } else if (ct <= 31) X.ka = X.kf.clone().sub(fm).setY(0); lift(X.ka); X.lh = B.Hips.getWorldPosition(V()); X.uo = null; }
      else { if (!X.uo) X.uo = X.lh ? X.lh.clone().sub(root.localToWorld(P.h.clone().multiplyScalar(SCALE))).setY(0) : V(); const u = X.uo.clone().multiplyScalar(1 - ease((ct - 60) / 70)); lift(e < 1 && X.ka ? X.ka.clone().lerp(u, e) : u); } } // getting up he starts where he lay, and comes to the game's footing as he rises
    if (rs) { M.scene.updateMatrixWorld(true); let low = Infinity; for (const [bn, r] of BOX_BODY) if (B[bn]) low = Math.min(low, B[bn].getWorldPosition(V()).y - r);
      const lie = down ? 1 : 0, d = fy - low, s = (d > 0 ? d : d * lie) * W; // falling and lying, he rests on the ground; never under it
      const gl = Math.abs(s) > 1e-4 ? lift(V(0, s, 0)) : V(); if (W > .999) X.last = { q: Pf.q, h: Pf.h.clone().add(gl) }; } // what the next clip blends from: on the street, as he lay
    const pins = pin ? [{ ...pin }] : [], p0 = X.pin0 && e < 1 ? { side: X.pin0.side, w: X.pin0.w * (1 - e) } : null; if (p0) { const s = pins.find(p => p.side === p0.side); if (s) s.w = Math.max(s.w, p0.w); else pins.push(p0); } // a fist let go early eases back
    for (const p of pins) { const A = M.arms.find(A => A.rs === p.side), w = p.w * W; if (!A || w < .001) continue; const r = A.rs, JH = rootP(j['hand' + r], root); // the striking fist onto the game's fist
      const qc = rootQ(A.ha, root), S0 = rootP(A.up, root), qh0 = rootQ(j['hand' + r], root).multiply(A.baseHa), hd0 = A.dirHa.clone().applyQuaternion(qh0), hd = hd0.clone().lerp(JH.clone().sub(rootP(j['elbow' + r], root)).normalize(), WRIST).normalize(), qh = new T.Quaternion().setFromUnitVectors(hd0, hd).multiply(qh0);
      const k = middle(S0, rootP(A.ha, root).lerp(JH.clone().addScaledVector(hd, -A.g), w), A.a, A.b, rootP(A.fo, root), A.last); A.fo.position.copy(R.get(A.fo).p).multiplyScalar(k.s); A.ha.position.copy(R.get(A.ha).p).multiplyScalar(k.s);
      aim(A.up, root, A.dirUp, k.E.clone().sub(S0)); aim(A.fo, root, A.dirFo, k.end.clone().sub(k.E)); setRootQ(A.ha, root, qc.slerp(qh, w)); }
    const lk = []; if (!down && (!rs || age > 3.6)) for (const L of M.legs) { const s = X.lock[L.rs] ??= { on: false }, [A0, qf] = RP.ft[M.legs.indexOf(L)], Aw = root.localToWorld(A0.clone()), flat = Aw.y - fy < X.ankle + .03; // the feet stay on the game's footing; a planted one stays where it is on the street
      if (tick) { if (s.on && (!flat || Math.hypot(Aw.x - s.p.x, Aw.z - s.p.z) > .14)) { s.on = false; s.rf = s.p; s.rt = clk; } if (flat && !s.on && !(s.rt > clk - .16)) { s.on = true; s.p = Aw.clone(); } }
      let Tw = Aw; if (s.on) Tw = V(s.p.x, Aw.y, s.p.z); else if (s.rf && clk - s.rt < .16) { const u = ease((clk - s.rt) / .16); Tw = s.rf.clone().lerp(Aw, u); Tw.y = Aw.y + .035 * Math.sin(Math.PI * u); }
      lk.push(s.on ? 1 : 0); const Tr = A0.clone().lerp(root.worldToLocal(Tw.clone()), W); if (X.up && e < 1) Tr.lerp(rootP(L.ft, root), 1 - e); // up from the street, his feet find the game's footing as he settles
      const S0 = rootP(L.up, root), k = middle(S0, Tr, L.a, L.b, rootP(L.lo, root), L.last, 1.1); L.lo.position.copy(R.get(L.lo).p).multiplyScalar(k.s); L.ft.position.copy(R.get(L.ft).p).multiplyScalar(k.s);
      aim(L.up, root, L.dirUp, k.E.clone().sub(S0)); aim(L.lo, root, L.dirLo, k.end.clone().sub(k.E)); setRootQ(L.ft, root, qf); }
    X.dbg = { k: kind, f: +ct.toFixed(1), w: +W.toFixed(2), e: +e.toFixed(2), pin: pins.map(p => p.side + (+p.w.toFixed(2))).join(), ws: +(X.ws ?? 0).toFixed(2), lk: lk.join('') };
    M.scene.updateMatrixWorld(true);
  }
  /** The old Fang's own meshes go to a layer no camera draws (whatever their visible flags do); carried props stay. */
  function conceal(rig, M) {
    const walk = o => { if (o === M.scene) return; if (o !== rig.root && KEEP.test(o.name || '')) { show(o); return; } if (o.isMesh || o.isLine || o.isPoints || o.isSprite) o.layers.set(HIDE_LAYER); for (const c of o.children) walk(c); };
    walk(rig.root);
  }
  const show = o => o.traverse(c => { if (c.layers.mask === (1 << HIDE_LAYER)) c.layers.set(0); });
  /** The film or the fight may turn the head or move a hand after rig.update(): the pose is copied again just before each draw. */
  function hook(rig, M) {
    let top = rig.root; while (top.parent) top = top.parent; if (!top.isScene || M.hooked.has(top)) return; M.hooked.add(top);
    const before = top.onBeforeRender;
    top.onBeforeRender = function () { if (rig.fangModel === M) { let t = rig.root; while (t.parent) t = t.parent; if (t === top && rig.root.visible !== false) sync(rig, M); } return before.apply(this, arguments); };
  }
  function attach(rig) { if (!rig || rig.fangModel || window.__fangModelOff) return; if (file.doc) build(rig); else { waiting.add(rig); load(); } }
  function off(rig) { const M = rig?.fangModel; if (!M) return; rig.fangModel = null; M.scene.parent?.remove(M.scene); rig.root.traverse(o => { if (o.layers.mask === (1 << HIDE_LAYER)) o.layers.set(0); }); }

  let shared = window.__castShared === true; try { shared = shared || localStorage.getItem('gotr.cast.shared') === '1'; } catch (x) { }
  if (shared && window.CastModel) { // the same wolf on the shared cast layer (cast-model.js)
    const api = CastModel.register({ id: 'fang', name: 'Fang: modelled body', alias: 'fangModel', headAlias: 'head', url: URL_, scale: SCALE, hideLayer: HIDE_LAYER, keep: KEEP,
      gaits: GAITS.map(g => g.clip === 'Gang_Run_Cycle' ? { ...g, still: true } : g), swagger: { stand: 'Gang_Stand', walk: 'Gang_Walk', bones: GANG, fight: GANG_FIGHT, hands: GANG_HANDS }, fight: true,
      parts: { worn: ['Wolf_Jacket', 'Wolf_JacketMetal'], under: ['Wolf_Under', 'Wolf_FurUnder', 'Wolf_TankUnder'], loose: 'Wolf_JacketLoose' },
      looseMove: { name: JK_MOVE, from: JK_FROM, down: JK_DOWN, bones: 'Jk', anchor: 'JkChest', held: 'castJacketHeld', ground: 'castJacketGround' },
      moveIn: MOVE_IN, moveOut: MOVE_OUT, moveFps: MOVE_FPS, shoulderStill: SHOULDER_STILL, jaw: { clip: 'Roar', open: .7 }, fist: 'Hands_Fist',
      tint: o => { const fur = /fur/i.test(o.material?.name || o.name); o.castShadow = !fur; o.receiveShadow = !fur; dress(o.material, fur); },
      onBuilt: M => { const bag = M.scene.getObjectByName('Wolf_Bag'); if (bag) bag.visible = false; },
      disabled: () => !!window.__fangModelOff, clock: () => window.__fangClock, gait: () => window.__fangGait });
    window.FangModel = api; return;
  }
  // Fang's rig asks for the model when it is first made; the films wait for it with his other files (dream-scenes.js headWait)
  const SC = window.StoryCast;
  if (SC?.rig) { const base = SC.rig; SC.rig = (id, engine) => { const c = base(id, engine); if (id === 'fang' && c) attach(c); return c; }; }
  const H = SC?.market?.heads?.fang;
  if (H) { const l = H.load, r = H.ready; H.load = () => { load(); return l(); }; H.ready = (ms = 5000) => Promise.all([r(ms), ready(Math.max(ms, 8000))]).then(a => a[0]); if (SC.market.head) { SC.market.head.load = H.load; SC.market.head.ready = H.ready; } }
  /** QA: how far the model's fists and ankles sit from the game's joints (root space, metres), and the limb stretch. */
  function probe(rig) {
    const M = rig?.fangModel; if (!M) return null; sync(rig, M); const root = rig.root, j = rig.joints, r3 = v => v.toArray().map(x => +x.toFixed(3)), out = { wear: rig.castWear, hips: r3(rootP(j.hips, root)), arms: {}, legs: {} };
    for (const A of M.arms) { const hd = A.dirHa.clone().applyQuaternion(rootQ(A.ha, root)), fist = rootP(A.ha, root).addScaledVector(hd, A.g); out.arms[A.rs] = { need: +(rootP(A.up, root).distanceTo(rootP(j['hand' + A.rs], root).addScaledVector(hd, -A.g)) / (A.a + A.b)).toFixed(3), shOff: r3(A.shOff), hd: r3(hd), joint: r3(rootP(j['hand' + A.rs], root)), fist: r3(fist), off: +fist.distanceTo(rootP(j['hand' + A.rs], root)).toFixed(3), shoulder: r3(rootP(A.up, root)), jointShoulder: r3(rootP(j['arm' + A.rs], root)), jointElbow: r3(rootP(j['elbow' + A.rs], root)), elbow: r3(rootP(A.fo, root)), stretch: +(A.fo.position.length() / M.rest.get(A.fo).p.length()).toFixed(3), finger: A.fingers[0] ? +A.fingers[0].quaternion.angleTo(M.rest.get(A.fingers[0]).q).toFixed(2) : null }; }
    const D = (a, b) => +rootP(j[a], root).distanceTo(rootP(j[b], root)).toFixed(3), A0 = M.arms[0], L0 = M.legs[0];
    out.sizes = { arm: { game: [D('armR', 'elbowR'), D('elbowR', 'handR')], model: [A0.a, A0.b, A0.g].map(x => +x.toFixed(3)) }, leg: { game: [D('thighR', 'kneeR'), D('kneeR', 'footR')], model: [L0.a, L0.b].map(x => +x.toFixed(3)) },
      trunk: { game: [D('hips', 'chest'), D('chest', 'head'), D('armL', 'armR')], model: [rootP(M.B.Hips, root).distanceTo(rootP(M.B.Chest, root)), rootP(M.B.Chest, root).distanceTo(rootP(M.B.Head, root)), rootP(M.arms[0].up, root).distanceTo(rootP(M.arms[1].up, root))].map(x => +x.toFixed(3)) }, scale: M.scene.scale.x };
    for (const L of M.legs) out.legs[L.rs] = { joint: r3(rootP(j['foot' + L.rs], root)), ankle: r3(rootP(L.ft, root)), jointKnee: r3(rootP(j['knee' + L.rs], root)), knee: r3(rootP(L.lo, root)), stretch: +(L.lo.position.length() / M.rest.get(L.lo).p.length()).toFixed(3) };
    return out;
  }
  window.FangModel = { load, ready, attach, off, probe, state: () => file.state, url: URL_ };
})();
