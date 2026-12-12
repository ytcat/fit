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
  const URL_ = './assets/models/wolf/wolf_game.glb?v=20261212FANG4', HIDE_LAYER = 31;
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

  function build(rig) {
    if (rig.fangModel || !file.doc || window.__fangModelOff) return;
    const scene = (T.SkeletonUtils?.clone ? T.SkeletonUtils.clone(file.doc.scene) : file.doc.scene); scene.name = 'Fang: modelled body';
    const B = {}; scene.traverse(o => { if (o.isBone) B[o.name] = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; } });
    const need = ['Jaw', ...TRUNK.map(t => t[0]), ...SIDES.flatMap(([m]) => ['UpperArm', 'Forearm', 'Hand', 'Fingers1', 'UpLeg', 'LowLeg', 'Foot'].map(n => n + m))  /* three.js drops the dot of 'UpperArm.L' */];
    if (need.some(n => !B[n])) { file.state = 'failed'; return; }
    const root = rig.root, j = rig.joints; root.add(scene);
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
      M.arms.push({ rs, sx, up: B[n('UpperArm')], fo: B[n('Forearm')], ha: B[n('Hand')], a: up.distanceTo(fo), b: fo.distanceTo(ha), g: ha.distanceTo(fi) * grip,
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
    const lastQ = (c, bone) => { const t = c?.tracks.find(t => t.name === bone + '.quaternion'); if (!t) return null; const v = t.values, i = v.length - 4; return new T.Quaternion(v[i], v[i + 1], v[i + 2], v[i + 3]); };
    { const c = clip('Hands_Fist'); for (const [ms] of SIDES) for (const f of FINGERS) { const q = lastQ(c, f + ms); if (q && B[f + ms]) M.fist[f + ms] = q; } }
    { const t = clip('Roar')?.tracks.find(t => t.name === 'Jaw.quaternion'), r = rest.get(B.Jaw).q; let best = null, ang = 0; if (t) for (let i = 0; i < t.values.length; i += 4) { const q = new T.Quaternion(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3]), a = q.angleTo(r); if (a > ang) { ang = a; best = q; } } M.jaw = best; }
    const bag = scene.getObjectByName('Wolf_Bag'); if (bag) bag.visible = false; // the films carry Hazel's own handbag
    M.parts = { jacket: ['Wolf_Jacket', 'Wolf_JacketMetal'].map(n => scene.getObjectByName(n)).filter(Boolean), under: ['Wolf_Under', 'Wolf_FurUnder'].map(n => scene.getObjectByName(n)).filter(Boolean) };
    rig.fangModel = M;
    const base = rig.update.bind(rig); rig.update = function () { const r = base(...arguments); if (rig.fangModel === M) { hook(rig, M); sync(rig, M); } return r; };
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

  function sync(rig, M) {
    const root = rig.root, j = rig.joints, B = M.B, R = M.rest; if (!M.scene.parent) return;
    const fight = rig.castWear === 'fight'; if (M.look !== fight) { M.look = fight; for (const o of M.parts.jacket) o.visible = !fight; for (const o of M.parts.under) o.visible = fight; }
    const JQ = n => rootQ(j[n], root), JP = n => rootP(j[n], root);
    B.Hips.position.copy(JP('hips').add(M.hipsOff)); // the armature node sits at the root origin, unrotated
    for (const m of M.map) setRootQ(m.b, root, JQ(m.jn).multiply(m.base));
    for (const A of M.arms) {
      const r = A.rs; A.fo.position.copy(R.get(A.fo).p); A.ha.position.copy(R.get(A.ha).p);
      setRootQ(A.up, root, JQ('arm' + r).multiply(A.baseUp)); setRootQ(A.fo, root, JQ('elbow' + r).multiply(A.baseFo));
      const qh = JQ('hand' + r).multiply(A.baseHa), hd = A.dirHa.clone().applyQuaternion(qh), S = rootP(A.up, root), wrist = JP('hand' + r).addScaledVector(hd, -A.g);
      const hint = JP('elbow' + r).add(S).sub(JP('arm' + r)), k = middle(S, wrist, A.a, A.b, hint, A.last);
      A.fo.position.copy(R.get(A.fo).p).multiplyScalar(k.s); A.ha.position.copy(R.get(A.ha).p).multiplyScalar(k.s);
      aim(A.up, root, A.dirUp, k.E.clone().sub(S)); aim(A.fo, root, A.dirFo, k.end.clone().sub(k.E)); setRootQ(A.ha, root, qh);
      const hold = rig.pawHold?.[r], f = fight ? 1 : hold && hold.visible && hold.parent ? .85 : .12;
      for (const b of A.fingers) { const q = M.fist[b.name]; if (q) b.quaternion.copy(R.get(b).q).slerp(q, f); }
    }
    for (const L of M.legs) {
      const r = L.rs; setRootQ(L.up, root, JQ('thigh' + r).multiply(L.baseUp)); setRootQ(L.lo, root, JQ('knee' + r).multiply(L.baseLo));
      const S = rootP(L.up, root), ankle = JP('foot' + r); ankle.y += L.lift; const hint = JP('knee' + r).add(S).sub(JP('thigh' + r)), k = middle(S, ankle, L.a, L.b, hint, L.last, 1.1);
      L.lo.position.copy(R.get(L.lo).p).multiplyScalar(k.s); L.ft.position.copy(R.get(L.ft).p).multiplyScalar(k.s);
      aim(L.up, root, L.dirUp, k.E.clone().sub(S)); aim(L.lo, root, L.dirLo, k.end.clone().sub(k.E)); setRootQ(L.ft, root, JQ('foot' + r).multiply(L.baseFt));
    }
    if (M.jaw) { const cm = rig.castMouth, a = cm?.lower ? clamp(Math.abs(cm.lower.rotation.x) / (cm.angle || .26)) : 0; B.Jaw.quaternion.copy(R.get(B.Jaw).q).slerp(M.jaw, a * .7); }
    conceal(rig, M); M.scene.updateMatrixWorld(true);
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

  // Fang's rig asks for the model when it is first made; the films wait for it with his other files (dream-scenes.js headWait)
  const SC = window.StoryCast;
  if (SC?.rig) { const base = SC.rig; SC.rig = (id, engine) => { const c = base(id, engine); if (id === 'fang' && c) attach(c); return c; }; }
  const H = SC?.market?.heads?.fang;
  if (H) { const l = H.load, r = H.ready; H.load = () => { load(); return l(); }; H.ready = (ms = 5000) => Promise.all([r(ms), ready(Math.max(ms, 8000))]).then(a => a[0]); if (SC.market.head) { SC.market.head.load = H.load; SC.market.head.ready = H.ready; } }
  window.FangModel = { load, ready, attach, off, state: () => file.state, url: URL_ };
})();
