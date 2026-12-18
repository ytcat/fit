/* Modelled cast bodies on the game's own skeleton: a character's GLB (Blender-built, same bone names for everyone) is put on
 * the LionCoach rig of that character and follows it every frame, like Fang's model in fang-model.js. One config per character:
 *   CastModel.register(cfg) -> api ; CastModel.ready(id, ms) ; CastModel.get(rig) ; CastModel.probe(rig) ; CastModel.off(rig)
 * The per-rig state is rig.castModel (and rig[cfg.alias] when given). window.__castModelOff = true keeps the code-built bodies. */
(() => {
  'use strict';
  if (typeof window === 'undefined' || !window.THREE) return;
  const T = THREE;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;

  // model bone <- game joint. The model's .L is on +x; in the rig's root space +x is side 'R'.
  const TRUNK = [['Hips', 'hips'], ['Spine', 'spine'], ['Chest', 'chest'], ['Neck', 'neck'], ['Head', 'head']];
  const SIDES = [['L', 'R', 1], ['R', 'L', -1]]; // model side, rig side, sign of x
  const FINGERS = ['Fingers1', 'Fingers2', 'Fingers3', 'Thumb1', 'Thumb2'];
  const LIMB_BONES = ['UpperArm', 'Forearm', 'Hand', 'Fingers1', 'UpLeg', 'LowLeg', 'Foot'];
  const CYCLE = ['Hips', 'Spine', 'Chest', 'Neck', 'Head',
    ...['L', 'R'].flatMap(m => ['Shoulder', 'UpperArm', 'Forearm', 'Hand', 'UpLeg', 'LowLeg', 'Foot'].map(n => n + m))];
  const SH_Y = .5, SH_Z = .25; // model shoulders rest higher and further back than the game's arm joints: mostly brought onto them
  const WRIST = .9; // how far the fist is brought onto the forearm's line (0 = the game's own wrist bend)
  const GRIP = .6; // the fist centre along the model's Hand bone (the game's hand joint is the wrist)
  const HOLD_RUN = 1.5; // below this pace a hand that holds something stays where the game put it
  const IDLE = ['Hips', 'Spine', 'Chest', 'Neck', 'Head'];
  const swap = n => /[LR]$/.test(n) ? n.slice(0, -1) + (n.endsWith('L') ? 'R' : 'L') : n;

  const DEFAULTS = {
    scale: 1, hideLayer: 31, gaits: [], swagger: null, fight: false, parts: null, looseMove: null,
    keep: null, hide: null, moveIn: .32, moveOut: .45, moveFps: 30, shoulderStill: .7,
    jaw: null, fist: 'Hands_Fist', tint: null, onBuilt: null, alias: null, head: null, headAlias: null,
    disabled: null, clock: null, gait: null, name: null,
    armFit: null, standEase: 0, idle: null, blink: null, ears: null, props: null, hands: null, tail: null, travel: null,
  };
  const cast = new Map();

  const isOff = C => !!window.__castModelOff || !!C.cfg.disabled?.();
  const clockOf = (cfg, rig) => rig.castFilmClock ?? (cfg.clock ? cfg.clock() : window.__castClock) ?? performance.now() / 1000;
  const gaitOf = cfg => cfg.gait ? cfg.gait() : window.__castGait;

  // ---- loading, one file per character
  function load(id) {
    const C = cast.get(id);
    if (!C) return Promise.resolve(null);
    if (C.promise && C.state !== 'failed') return C.promise;
    if (isOff(C) || !T.GLTFLoader) return Promise.resolve(null);
    C.state = 'loading';
    C.promise = new Promise(res => {
      try { new T.GLTFLoader().load(C.cfg.url, res, undefined, () => res(null)); } catch (x) { res(null); }
    }).then(doc => loaded(C, doc));
    return C.promise;
  }
  function loaded(C, doc) {
    let ok = false;
    doc?.scene?.traverse(o => { if (o.isSkinnedMesh) ok = true; });
    C.state = ok ? 'ready' : 'failed';
    C.doc = ok ? doc : null;
    if (ok) for (const r of C.waiting) build(C, r);
    C.waiting.clear();
    return C.doc;
  }
  const ready = (id, ms = 8000) => Promise.race([load(id), new Promise(r => setTimeout(r, ms))]).then(() => cast.get(id)?.state ?? 'idle');

  // ---- small maths in the rig root's own space (the root is mirrored in the ring: world quaternions are of no use there)
  const _m = new T.Matrix4(), _m2 = new T.Matrix4(), _q = new T.Quaternion();
  function rootM(o, root, out = new T.Matrix4()) {
    out.identity();
    for (let p = o; p && p !== root; p = p.parent) out.premultiply(_m.compose(p.position, p.quaternion, p.scale));
    return out;
  }
  const rootP = (o, root, out = V()) => out.setFromMatrixPosition(rootM(o, root, _m2));
  function rootQ(o, root, out = new T.Quaternion()) {
    out.identity();
    for (let p = o; p && p !== root; p = p.parent) out.premultiply(p.quaternion);
    return out;
  }
  function setRootQ(o, root, q) { o.quaternion.copy(rootQ(o.parent, root, _q).invert().multiply(q)); }
  const arc = (from, to) => new T.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
  const aim = (bone, root, dirLocal, to) => {
    const q = rootQ(bone, root), cur = dirLocal.clone().applyQuaternion(q);
    setRootQ(bone, root, new T.Quaternion().setFromUnitVectors(cur, to.clone().normalize()).multiply(q));
  };

  /** Two-bone solve in root space: start S, target Tg, lengths a and b, bend toward hint. Returns the middle joint. */
  function middle(S, Tg, a, b, hint, last, stretch = 1.12) {
    const d0 = Tg.clone().sub(S), len = d0.length() || 1e-6, dir = d0.multiplyScalar(1 / len), reach = (a + b);
    const s = clamp(len / (reach * .999), 1, stretch), A = a * s, Bn = b * s;
    const d = clamp(len, Math.abs(A - Bn) + 1e-4, (A + Bn) * .999), x = (A * A - Bn * Bn + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A * A - x * x));
    const n = hint.clone().sub(S);
    n.addScaledVector(dir, -n.dot(dir));
    if (n.lengthSq() < 1e-6) n.copy(last).addScaledVector(dir, -last.dot(dir));
    if (n.lengthSq() < 1e-8) n.set(0, 0, 1).addScaledVector(dir, -dir.z);
    n.normalize();
    last.copy(n);
    return { E: S.clone().addScaledVector(dir, x).addScaledVector(n, h), end: S.clone().addScaledVector(dir, d), s };
  }

  // ---- clip tracks
  const track = (c, name) => c?.tracks.find(t => t.name === name);
  function quats(t) {
    const q = [];
    for (let i = 0; i < t.values.length; i += 4) q.push(new T.Quaternion(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3]));
    return q;
  }
  function vecs(t) {
    const a = [];
    if (t) for (let i = 0; i < t.values.length; i += 3) a.push(V(t.values[i], t.values[i + 1], t.values[i + 2]));
    return a;
  }
  /** The key furthest from rest (the most closed fist, the widest jaw); null unless one turns more than floor. */
  function furthest(t, r, floor) {
    if (!t || !r) return null;
    let best = null, ang = floor;
    for (const q of quats(t)) { const a = q.angleTo(r); if (a > ang) { ang = a; best = q; } }
    return best;
  }
  const sample = (q, f) => { const x = f * (q.length - 1), i = Math.floor(x); return q[i].clone().slerp(q[Math.min(i + 1, q.length - 1)], x - i); };
  const sampleV = (a, f) => { const x = f * (a.length - 1), i = Math.floor(x); return a[i].clone().lerp(a[Math.min(i + 1, a.length - 1)], x - i); };

  /** The film may reuse the asset, but never a previously animated armature.
   * Clone bones and relink skins locally when SkeletonUtils isn't loaded. */
  function cloneSkinned(source) {
    if (T.SkeletonUtils?.clone) return T.SkeletonUtils.clone(source);
    const copy=source.clone(true), pairs=new Map();
    function walk(a,b) {
      pairs.set(a,b);
      a.children.forEach((child,i)=>walk(child,b.children[i]));
    }
    walk(source,copy);
    for(const [a,b] of pairs) if(a.isSkinnedMesh) {
      const bones=a.skeleton.bones.map(bone=>pairs.get(bone));
      if(bones.some(bone=>!bone)) throw new Error('Skin bone outside its asset');
      b.bind(new T.Skeleton(bones,a.skeleton.boneInverses),a.bindMatrix);
    }
    return copy;
  }

  // ---- building a body for one rig
  function build(C, rig, options) {
    const cfg = C.cfg;
    if (rig.castModel || !C.doc || isOff(C)) return;
    const scene = cfg.cloneSurface ? cfg.cloneSurface(C.doc.scene) : T.SkeletonUtils?.clone ? T.SkeletonUtils.clone(C.doc.scene) : C.doc.scene;
    scene.name = cfg.name || cfg.id + ': modelled body';
    const B = {};
    scene.traverse(o => {
      if (o.isBone) B[o.name] = o;
      if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; cfg.tint?.(o); }
    });
    const need = [...(cfg.jaw ? ['Jaw'] : []), ...TRUNK.map(t => t[0]), ...SIDES.flatMap(([m]) => LIMB_BONES.map(n => n + m))];
    if (need.some(n => !B[n])) { C.state = 'failed'; return; }
    const root = rig.root, j = rig.joints;
    root.add(scene);
    scene.scale.setScalar(cfg.scale);
    scene.updateMatrixWorld(true);
    const rest = new Map();
    scene.traverse(o => { if (o.isBone) rest.set(o, { q: o.quaternion.clone(), p: o.position.clone() }); });
    const M = {
      id: cfg.id, cfg, scene, ownsSkeletons: scene !== C.doc.scene, B, rest, map: [], arms: [], legs: [], look: null, fist: {}, jaw: null,
      hooked: new WeakSet(), hipsOff: null, gang: {}, moves: {}, cycles: [], jk: [], fol: {}, hand: {}, fw: {},
    };
    const jointRest = restJoints(rig);
    const restRQ = n => rootQ(B[n], root), restRP = n => rootP(B[n], root);
    for (const [bn, jn] of TRUNK) M.map.push({ b: B[bn], jn, base: restRQ(bn) }); // upright in both: no correction
    M.hipsOff = restRP('Hips').sub(jointRest.hips);
    for (const side of SIDES) {
      M.arms.push(armOf(side, B, restRQ, restRP, jointRest));
      M.legs.push(legOf(side, B, restRQ, restRP, jointRest));
    }
    M.handKids = { L: new Set(j.handL.children), R: new Set(j.handR.children) };
    readClips(C, M);
    readLife(C, M);
    readParts(cfg, M);
    cfg.onBuilt?.(M, rig);
    M.fightBind = options?.legacyFight && cfg.fightBind ? cfg.fightBind(rig, M) : null;
    rig.castModel = M;
    if (cfg.alias) rig[cfg.alias] = M;
    const base = rig.update.bind(rig);
    rig.update = function () {
      unfollow(rig, M);
      const r = base(...arguments);
      if (rig.castModel === M) { hook(rig, M); sync(rig, M); }
      return r;
    };
    sync(rig, M);
  }

  /** The rig's rest pose: every joint unrotated (boxing-coach-v2.js), so a joint's rotation in root space is its change from rest. */
  function restJoints(rig) {
    const root = rig.root, j = rig.joints, out = {}, keep = new Map();
    for (const b of Object.values(j)) { keep.set(b, b.quaternion.clone()); b.quaternion.identity(); }
    const hp = j.hips.position.clone();
    j.hips.position.set(0, .99, 0);
    for (const [n, b] of Object.entries(j)) out[n] = rootP(b, root);
    j.hips.position.copy(hp);
    for (const [b, q] of keep) b.quaternion.copy(q);
    return out;
  }

  function armOf([ms, rs, sx], B, restRQ, restRP, jointRest) {
    const n = k => k + ms, P = k => restRP(n(k));
    const up = P('UpperArm'), fo = P('Forearm'), ha = P('Hand'), fi = P('Fingers1'), T_ARM = V(sx, 0, 0);
    const sh = B[n('Shoulder')], shP = sh ? P('Shoulder') : null; // the collar bone follows the game's scapula
    const local = (from, to, bone) => to.clone().sub(from).normalize().applyQuaternion(restRQ(n(bone)).invert());
    return {
      rs, sx, sh,
      shOff: up.clone().sub(jointRest['arm' + rs]).multiply(V(1, SH_Y, SH_Z)),
      shLen: sh ? shP.distanceTo(up) : 0,
      dirSh: sh ? local(shP, up, 'Shoulder') : null,
      up: B[n('UpperArm')], fo: B[n('Forearm')], ha: B[n('Hand')],
      a: up.distanceTo(fo), b: fo.distanceTo(ha), g: ha.distanceTo(fi) * GRIP,
      baseUp: arc(fo.clone().sub(up), T_ARM).multiply(restRQ(n('UpperArm'))),
      baseFo: arc(ha.clone().sub(fo), T_ARM).multiply(restRQ(n('Forearm'))),
      baseHa: arc(fi.clone().sub(ha), T_ARM).multiply(restRQ(n('Hand'))),
      dirUp: local(up, fo, 'UpperArm'), dirFo: local(fo, ha, 'Forearm'), dirHa: local(ha, fi, 'Hand'),
      fingers: FINGERS.map(f => B[n(f)]).filter(Boolean), last: V(0, 0, -1),
    };
  }

  function legOf([ms, rs], B, restRQ, restRP, jointRest) {
    const n = k => k + ms, P = k => restRP(n(k));
    const th = P('UpLeg'), kn = P('LowLeg'), ft = P('Foot');
    const jt = jointRest['thigh' + rs], jk = jointRest['knee' + rs], jf = jointRest['foot' + rs];
    const local = (from, to, bone) => to.clone().sub(from).normalize().applyQuaternion(restRQ(n(bone)).invert());
    return {
      rs, up: B[n('UpLeg')], lo: B[n('LowLeg')], ft: B[n('Foot')], a: th.distanceTo(kn), b: kn.distanceTo(ft), lift: ft.y - jf.y,
      baseUp: arc(kn.clone().sub(th), jk.clone().sub(jt)).multiply(restRQ(n('UpLeg'))),
      baseLo: arc(ft.clone().sub(kn), jf.clone().sub(jk)).multiply(restRQ(n('LowLeg'))),
      baseFt: restRQ(n('Foot')),
      dirUp: local(th, kn, 'UpLeg'), dirLo: local(kn, ft, 'LowLeg'), last: V(0, 0, 1),
    };
  }

  function readClips(C, M) {
    const cfg = C.cfg, B = M.B, rest = M.rest, anims = C.doc.animations;
    const clip = name => anims.find(c => c.name === name);
    const sw = cfg.swagger;
    // how he or she carries themself, as offsets from the rest pose (walk: first key = right leg in front, last = left)
    if (sw) for (const [role, nm] of [['stand', sw.stand], ['walk', sw.walk]]) {
      const c = clip(nm), bones = {};
      if (!c) continue;
      for (const bn of sw.bones) {
        const t = track(c, bn + '.quaternion'), r = rest.get(B[bn])?.q;
        if (!t || !r) continue;
        const ri = r.clone().invert();
        bones[bn] = quats(t).map(q => ri.clone().multiply(q));
      }
      M.gang[role] = { bones, dur: c.duration };
    }
    // one-shot movements (clips named Move_*): a film key  act: 'move:<name>'  plays one, with its own steps
    const pre = cfg.looseMove?.bones;
    for (const c of anims) {
      if (!c.name.startsWith('Move_')) continue;
      const bones = {}, jk = {};
      for (const t of c.tracks) {
        const [bn, prop] = t.name.split('.');
        if (prop !== 'quaternion' || !B[bn] || bn === 'Jaw' || bn === 'Bag' || bn.startsWith('Tail')) continue;
        bones[bn] = quats(t);
      }
      if (pre) for (const t of c.tracks) {
        const [bn, prop] = t.name.split('.');
        if (!bn.startsWith(pre) || !B[bn] || (prop !== 'position' && prop !== 'scale')) continue;
        (jk[bn] ??= {})[prop] = vecs(t);
      }
      const hips = vecs(track(c, 'Hips.position'));
      const frames = Math.max(hips.length, ...Object.values(bones).map(q => q.length));
      M.moves[c.name.slice(5).toLowerCase()] = { bones, jk, hips, dur: (frames - 1) / cfg.moveFps };
    }
    // recorded gait cycles, played on the model at their pace band in place of the game's own walk
    for (const g of cfg.gaits) {
      const c = clip(g.clip), bones = {};
      if (!c) continue;
      for (const bn of CYCLE) { const t = track(c, bn + '.quaternion'); if (t && B[bn]) bones[bn] = quats(t); }
      M.cycles.push({ g, bones, hips: vecs(track(c, 'Hips.position')), w: 0, ph: 0 });
    }
    if (cfg.fist) {
      const c = clip(cfg.fist);
      for (const [ms] of SIDES) for (const f of FINGERS) {
        const q = furthest(track(c, f + ms + '.quaternion'), rest.get(B[f + ms])?.q, -1);
        if (q && B[f + ms]) M.fist[f + ms] = q;
      }
    }
    if (cfg.jaw) M.jaw = furthest(track(clip(cfg.jaw.clip), 'Jaw.quaternion'), rest.get(B.Jaw).q, 0);
    if (pre) M.jk = Object.keys(B).filter(n => n.startsWith(pre));
  }

  /** Layers over whatever the body does: breathing at rest, blinks, ear flicks, finger poses (the most closed key of a clip). */
  function readLife(C, M) {
    const cfg = C.cfg, B = M.B, rest = M.rest, clip = name => C.doc.animations.find(c => c.name === name);
    const take = (c, bones) => {
      const o = {};
      for (const bn of bones) { const t = track(c, bn + '.quaternion'); if (t && B[bn]) o[bn] = quats(t); }
      return o;
    };
    const dur = c => (Math.max(...c.tracks.map(t => t.times.length)) - 1) / cfg.moveFps;
    const idle = cfg.idle && clip(cfg.idle.clip);
    if (idle) {
      const bones = take(idle, cfg.idle.bones || IDLE);
      for (const bn in bones) { const q0 = bones[bn][0].clone().invert(); bones[bn] = bones[bn].map(q => q0.clone().multiply(q)); }
      M.idle = { bones, hips: vecs(track(idle, 'Hips.position')), dur: cfg.idle.closeCycle ? idle.duration : dur(idle) };
    }
    for (const [key, bones] of [['blink', ['LidL', 'LidR']], ['ears', ['EarL', 'EarR']]]) {
      const e = cfg[key], c = e && clip(e.clip);
      if (c) M[key] = { bones: take(c, bones), dur: dur(c), every: e.every, times: [], seed: key.length * 7919 };
    }
    if (cfg.hands) {
      M.hands = {};
      for (const [pose, nm] of Object.entries(cfg.hands)) {
        if (typeof nm !== 'string') continue;
        const c = clip(nm), q = M.hands[pose] = {};
        for (const [ms] of SIDES) for (const f of FINGERS) {
          const k = furthest(track(c, f + ms + '.quaternion'), rest.get(B[f + ms])?.q, -1);
          if (k) q[f + ms] = k;
        }
      }
    }
  }

  /** A movement played on the other side: bones swap sides and turn as in a mirror (the model's x). */
  function flip(M, name) {
    const key = name + '|m';
    if (M.moves[key]) return key;
    const c = M.moves[name], bones = {}, jk = {};
    for (const bn in c.bones) bones[swap(bn)] = c.bones[bn].map(q => new T.Quaternion(q.x, -q.y, -q.z, q.w));
    for (const bn in c.jk) for (const prop in c.jk[bn]) (jk[swap(bn)] ??= {})[prop] = c.jk[bn][prop].map(v => V(-v.x, v.y, v.z));
    M.moves[key] = { bones, jk, hips: c.hips.map(v => V(-v.x, v.y, v.z)), dur: c.dur };
    return key;
  }

  function readParts(cfg, M) {
    const get = n => M.scene.getObjectByName(n), p = cfg.parts;
    M.parts = {
      worn: (p?.worn || []).map(get).filter(Boolean),
      under: (p?.under || []).map(get).filter(Boolean),
      loose: (p?.loose && get(p.loose)) || null,
    };
    M.props = Object.entries(cfg.props || {}).map(([name, p]) => ({ name, o: get(p.mesh), hand: p.hand, pose: p.pose }))
      .filter(p => p.o);
    const loose = M.parts.loose;
    if (!loose) return;
    loose.visible = false;
    loose.traverse(o => { // seen from inside too once it is off the body
      if (o.material) for (const m of [].concat(o.material)) { m.side = T.DoubleSide; m.transparent = false; m.depthWrite = true; }
    });
  }

  /** Is something in that hand? A prop marked on the rig (rig.pawHold), or one hung on the hand joint since the model was built. */
  function holding(rig, M, r) {
    const h = rig.pawHold?.[r];
    if (h && h.visible && h.parent) return true;
    const own = M.handKids?.[r];
    return !!own && rig.joints['hand' + r].children.some(c => c.visible && !own.has(c));
  }

  /** What the hand holds goes where the model's hand goes. */
  function follow(rig, M, A) {
    const root = rig.root, jh = rig.joints['hand' + A.rs], qh = rootQ(A.ha, root), hd = A.dirHa.clone().applyQuaternion(qh);
    const p = rootP(A.ha, root).addScaledVector(hd, A.g * 1.3);
    if (isNaN(p.x + qh.x)) return;
    const f = M.cfg.armFit ? (M.fol[A.rs] ??= {}) : null;
    if (f && !f.on) { f.p0 = jh.position.clone(); f.q0 = jh.quaternion.clone(); }
    jh.parent.updateWorldMatrix(true, false);
    jh.position.copy(jh.parent.worldToLocal(root.localToWorld(p)));
    setRootQ(jh, root, qh.multiply(A.baseHa.clone().invert()));
    jh.updateMatrixWorld(true);
    if (f) { f.on = true; f.p1 = jh.position.clone(); f.q1 = jh.quaternion.clone(); }
  }
  /** A hand joint this layer moved goes back to the game's own place, unless the game has posed it since. */
  function unfollow(rig, M) {
    for (const r in M.fol) {
      const f = M.fol[r], jh = rig.joints['hand' + r];
      if (!f.on) continue;
      f.on = false;
      if (jh.position.equals(f.p1) && jh.quaternion.equals(f.q1)) { jh.position.copy(f.p0); jh.quaternion.copy(f.q0); }
    }
  }

  /** The game's hand target brought into the model's own reach: a gesture keeps its shape round the model's shoulder, while
   *  a hand the film sends to an exact place (rig.castReach, the reach targets of this frame) keeps that place. */
  function fit(rig, M, A, hand) {
    const k = M.cfg.armFit;
    if (!k) return hand;
    const root = rig.root, x = rig.castReach?.[A.rs], w = !x ? 0 : Array.isArray(x) ? 1 : clamp(x.w ?? 1);
    const mapped = hand.clone().sub(rootP(rig.joints['arm' + A.rs], root)).multiplyScalar(k).add(rootP(A.up, root));
    return mapped.lerp(hand, w);
  }

  // ---- every frame
  function sync(rig, M) {
    if (!M.scene.parent) return;
    const cfg = M.cfg, root = rig.root, j = rig.joints, B = M.B;
    unfollow(rig, M);
    wear(rig, M);
    if (M.fightBind) { cfg.fightPose(rig, M, M.fightBind); conceal(rig, M); M.scene.updateMatrixWorld(true); return; }
    B.Hips.position.copy(rootP(j.hips, root).add(M.hipsOff)).multiplyScalar(1 / cfg.scale); // the armature node sits at the root origin, unrotated
    for (const m of M.map) setRootQ(m.b, root, rootQ(j[m.jn], root).multiply(m.base));
    M.gd = {};
    const swag = !!(M.gang.stand && M.gang.walk);
    const now = clockOf(cfg, rig), bout = swag || M.cycles.length ? measure(rig, M, now) : false;
    if (swag) swagger(rig, M, bout, now);
    if (M.idle) idle(M, now);
    easeStandingKnees(rig, M);
    for (const A of M.arms) arm(rig, M, A, bout);
    for (const L of M.legs) leg(rig, M, L);
    if (M.cycles.length && !bout) gaits(rig, M);
    move(rig, M, bout);
    if (cfg.armFit) for (const A of M.arms) if (!M.fol[A.rs]?.on && holding(rig, M, A.rs)) follow(rig, M, A);
    keepOut(M);
    life(rig, M, now);
    if (M.jaw) {
      const cm = rig.castMouth, a = cm?.lower ? clamp(Math.abs(cm.lower.rotation.x) / (cm.angle || .26)) : clamp(Math.max(rig.anatomy?.value?.[12] || 0, cm?.said || 0)); // no hinged jaw: the speech channel itself
      B.Jaw.quaternion.copy(M.rest.get(B.Jaw).q).slerp(M.jaw, a * cfg.jaw.open);
    }
    conceal(rig, M);
    M.scene.updateMatrixWorld(true);
  }

  /** Worn, fight and loose looks: the loose copy stands in for the worn part during its movement, on its own bones. */
  function wear(rig, M) {
    const cfg = M.cfg, lm = cfg.looseMove, B = M.B, fm = M.fightBind ? null : rig.filmMove;
    const off = !!lm && !!M.parts.loose && fm?.name === lm.name && fm.t >= lm.from && !!M.moves[lm.name];
    const held = lm?.held && rig[lm.held], ground = lm?.ground && rig[lm.ground];
    if (off) { if (held) held.visible = false; if (ground) ground.visible = false; }
    const fight = cfg.fight && rig.castWear === 'fight', look = off ? 2 : fight ? 1 : 0;
    if (M.look !== look) {
      M.look = look;
      for (const o of M.parts.worn) o.visible = look === 0;
      for (const o of M.parts.under) o.visible = look > 0;
      if (M.parts.loose) M.parts.loose.visible = look === 2;
    }
    const anchor = lm?.anchor && B[lm.anchor];
    if (off && fm.t > lm.down && anchor) M.jkAt = anchor.getWorldPosition(M.jkAt || new T.Vector3()); // where it came to lie: the film's own prop takes that place after the shot
    else if (!off && M.jkAt && ground?.visible && ground.parent) { const q = ground.parent.worldToLocal(M.jkAt.clone()); ground.position.x = q.x; ground.position.z = q.z; }
    if (!off) for (const n of M.jk) { const b = B[n], r = M.rest.get(b); b.position.copy(r.p); b.quaternion.copy(r.q); b.scale.set(1, 1, 1); }
  }

  /** Ground speed over a tenth of a second (the pose can be asked for more than once a frame); returns whether a bout is on. */
  function measure(rig, M, now) {
    const eng = window.app?.engine, bout = !!M.cfg.fight && eng?.arena?.rabbit === rig && !!eng.arena.fightView?.match;
    const dt = now - (M.gt ?? now), wp = rig.root.getWorldPosition(new T.Vector3());
    if (M.gt === undefined) { M.gt = M.wt = now; M.gp = wp.clone(); M.wd = 0; M.step = M.dt = 0; }
    else if (dt > 1e-3) {
      const d = wp.distanceTo(M.gp) > 1.5 ? 0 : wp.distanceTo(M.gp);
      M.wd += d; M.step = d; M.dt = dt; M.gp.copy(wp); M.gt = now;
      if (now - M.wt >= .1) {
        const sp = M.wd / (now - M.wt), k = clamp((now - M.wt) * 5, 0, 1);
        M.spd = (M.spd ?? 0) + (sp - (M.spd ?? 0)) * k;
        M.walk = (M.walk ?? 0) + (clamp((sp - .25) / .6, 0, 1) - (M.walk ?? 0)) * k;
        M.wt = now; M.wd = 0;
      }
    } else { M.step = 0; M.dt = 0; }
    return bout;
  }

  /** The swagger layer on the trunk and collar bones; free hands follow the rolling shoulders (A.gsh). */
  function swagger(rig, M, bout, now) {
    const sw = M.cfg.swagger, root = rig.root, j = rig.joints, B = M.B, gs = M.gang.stand, gw = M.gang.walk, gd = M.gd;
    const amt = bout ? sw.fight : 1, ID = new T.Quaternion();
    const step = clamp((rootP(j.footL, root).z - rootP(j.footR, root).z) / .45, -1, 1);
    for (const A of M.arms) if (A.sh) A.g0 = rootP(A.sh, root);
    for (const bn of sw.bones) {
      const qs = gs.bones[bn], qw = gw.bones[bn];
      if (!qs || !qw) continue;
      const f = (now / gs.dur % 1) * (qs.length - 1), i = Math.floor(f), d = qs[i].clone().slerp(qs[Math.min(i + 1, qs.length - 1)], f - i);
      d.slerp(qw[0].clone().slerp(qw[qw.length - 1], (step + 1) / 2), M.walk ?? 0);
      gd[bn] = ID.clone().slerp(d, amt);
      if (!bn.startsWith('Shoulder')) B[bn].quaternion.multiply(gd[bn]);
    }
    for (const A of M.arms) if (A.sh) A.gsh = rootP(A.sh, root).sub(A.g0);
  }

  function arm(rig, M, A, bout) {
    const root = rig.root, j = rig.joints, R = M.rest, r = A.rs, sw = M.cfg.swagger;
    const JQ = n => rootQ(j[n], root), JP = n => rootP(j[n], root);
    A.fo.position.copy(R.get(A.fo).p);
    A.ha.position.copy(R.get(A.ha).p);
    if (A.sh) {
      A.sh.quaternion.copy(R.get(A.sh).q);
      A.up.position.copy(R.get(A.up).p);
      const s0 = rootP(A.sh, root), to = JP('arm' + r).add(A.shOff).sub(s0), k = clamp(to.length() / A.shLen, .8, 1.25);
      aim(A.sh, root, A.dirSh, to);
      const d = M.gd['Shoulder' + (A.sx > 0 ? 'L' : 'R')];
      if (d) A.sh.quaternion.multiply(d);
      A.up.position.multiplyScalar(k);
    }
    setRootQ(A.up, root, JQ('arm' + r).multiply(A.baseUp));
    setRootQ(A.fo, root, JQ('elbow' + r).multiply(A.baseFo));
    const qh0 = JQ('hand' + r).multiply(A.baseHa), hd0 = A.dirHa.clone().applyQuaternion(qh0), S = rootP(A.up, root);
    const held = holding(rig, M, r), hint = JP('elbow' + r).add(S).sub(JP('arm' + r)), H = fit(rig, M, A, JP('hand' + r));
    let fd = H.clone().sub(JP('elbow' + r)).normalize(), k, qh;
    for (let n = 0; n < 2; n++) { // a closed fist carries on the line of the model's own forearm (second pass: the forearm as just solved)
      const hd = hd0.clone().lerp(fd, WRIST).normalize(), wrist = H.clone().addScaledVector(hd, -A.g * (held ? 1.3 : 1));
      if (A.gsh && !held && !bout) wrist.addScaledVector(A.gsh, sw ? sw.hands : 0);
      qh = new T.Quaternion().setFromUnitVectors(hd0, hd).multiply(qh0);
      k = middle(S, wrist, A.a, A.b, hint, A.last);
      fd = k.end.clone().sub(k.E).normalize();
    }
    A.fo.position.copy(R.get(A.fo).p).multiplyScalar(k.s);
    A.ha.position.copy(R.get(A.ha).p).multiplyScalar(k.s);
    aim(A.up, root, A.dirUp, k.E.clone().sub(S));
    aim(A.fo, root, A.dirFo, k.end.clone().sub(k.E));
    setRootQ(A.ha, root, qh);
  }

  /** A civilian mesh need not share the rig's leg length. Lift its pelvis
   * at rest only as far as both current hoof targets can support it without
   * locking the knees. Solve to the same grounded targets below. */
  function easeStandingKnees(rig, M) {
    const max = M.cfg.standEase;
    if (!max || rig.filmMove) return;
    const speed = M.spd ?? 0, root = rig.root;
    const w = clamp(1 - speed / .24);
    if (!w) return;
    let lift = max;
    for (const L of M.legs) {
      const S = rootP(L.up, root), F = rootP(rig.joints['foot' + L.rs], root);
      F.y += L.lift;
      const reach = (L.a + L.b) * .995;
      lift = Math.min(lift, Math.sqrt(Math.max(0, reach * reach - (S.x - F.x) ** 2 - (S.z - F.z) ** 2)) - (S.y - F.y));
    }
    const d = Math.max(0, lift) * w * w * (3 - 2 * w);
    M.B.Hips.position.y += d / M.cfg.scale;
  }

  function leg(rig, M, L) {
    const root = rig.root, j = rig.joints, R = M.rest, r = L.rs;
    const JQ = n => rootQ(j[n], root), JP = n => rootP(j[n], root);
    setRootQ(L.up, root, JQ('thigh' + r).multiply(L.baseUp));
    setRootQ(L.lo, root, JQ('knee' + r).multiply(L.baseLo));
    const S = rootP(L.up, root), ankle = JP('foot' + r);
    ankle.y += L.lift;
    const hint = JP('knee' + r).add(S).sub(JP('thigh' + r)), k = middle(S, ankle, L.a, L.b, hint, L.last, 1.1);
    L.lo.position.copy(R.get(L.lo).p).multiplyScalar(k.s);
    L.ft.position.copy(R.get(L.ft).p).multiplyScalar(k.s);
    aim(L.up, root, L.dirUp, k.E.clone().sub(S));
    aim(L.lo, root, L.dirLo, k.end.clone().sub(k.E));
    setRootQ(L.ft, root, JQ('foot' + r).multiply(L.baseFt));
  }

  /** On the move the recorded cycles take over, the stride following the ground covered; a held hand stays put at a walk. */
  function gaits(rig, M) {
    const cfg = M.cfg, B = M.B, R = M.rest, ov = gaitOf(cfg), v = ov ? ov.speed : (M.spd ?? 0), skip = new Set();
    const held = M.arms.filter(A => holding(rig, M, A.rs));
    M.hw = (M.hw ?? 1) + ((v < HOLD_RUN ? 1 : 0) - (M.hw ?? 1)) * clamp((M.dt ?? 0) * 5, 0, 1);
    for (const A of held) for (const n of ['Shoulder', 'UpperArm', 'Forearm', 'Hand']) skip.add(n + (A.sx > 0 ? 'L' : 'R'));
    let tot = 0;
    for (const cy of M.cycles) {
      const b = cy.g.band, w = clamp((v - b[0]) / (b[1] - b[0]), 0, 1) * clamp((b[3] - v) / (b[3] - b[2]), 0, 1);
      cy.w = ov ? w : cy.w + (w - cy.w) * clamp((M.dt ?? 0) * 4, 0, 1);
      cy.ph = (((ov?.phase ?? (cy.ph + (M.step ?? 0) / (cy.g.stride * Math.max(1, v / cy.g.cad)))) % 1) + 1) % 1;
      tot += cy.w;
    }
    M.cw = Math.min(1, tot);
    M.cph = M.cycles[0].ph;
    let done = 0;
    for (const cy of M.cycles) {
      if (cy.w < .01) continue;
      const share = done ? cy.w / (done + cy.w) : cy.w;
      done += cy.w;
      for (const bn in cy.bones) {
        const sk = skip.has(bn) ? 1 - M.hw : 1;
        if (sk < .001) continue;
        const b = B[bn];
        if (bn.startsWith('Shoulder') && cy.g.still) { b.quaternion.slerp(R.get(b).q, share * sk * cfg.shoulderStill); continue; }
        b.quaternion.slerp(sample(cy.bones[bn], cy.ph), share * sk * (bn === 'Head' || bn === 'Neck' ? .5 : 1));
        if (bn !== 'Hips') b.position.lerp(R.get(b).p, share * sk);
      }
      if (cy.hips.length) B.Hips.position.lerp(sampleV(cy.hips, cy.ph), share);
    }
    if (held.length && M.hw < .999 && M.cw > .01) { M.scene.updateMatrixWorld(true); for (const A of held) follow(rig, M, A); }
  }

  /** A recorded movement takes the whole body; the film moves the rig along the same path, so only the difference stays on the hips. */
  function move(rig, M, bout) {
    const cfg = M.cfg, root = rig.root, B = M.B, R = M.rest, now = clockOf(cfg, rig), fm = rig.filmMove;
    let mv = !bout && fm && M.moves[fm.name] ? fm.at?.mirror ? { ...fm, name: flip(M, fm.name) } : fm : null;
    M.mw = 0;
    M.clockNow = now;
    if (mv) M.mvLast = { name: mv.name, t: mv.t, at: now };
    else if (M.mvLast && !bout) { // the film went back to its own pose: the movement lets go over moveOut
      const c = M.moves[M.mvLast.name], gone = now - M.mvLast.at;
      if (gone >= 0 && gone < cfg.moveOut && c) mv = { name: M.mvLast.name, t: Math.max(M.mvLast.t, c.dur) + gone, tail: true };
      else M.mvLast = null;
    }
    if (!mv) { M.mvName = null; return; }
    const c = M.moves[mv.name], t = Math.max(0, mv.t), wp = root.getWorldPosition(new T.Vector3());
    const w = M.mw = clamp(t / cfg.moveIn) * clamp((c.dur + cfg.moveOut - t) / cfg.moveOut);
    if (!mv.tail && (M.mvName !== mv.name || t < (M.mvT ?? 0) || !M.mvP0)) {
      M.mvName = mv.name;
      M.mvP0 = wp.clone();
      M.mvFrom = M.out && now - M.out.at >= 0 && now - M.out.at < .25 ? M.out : null;
      if (t > .05 && c.hips.length) {
        const k0 = Math.min(1, t / c.dur) * (c.hips.length - 1), g = c.hips[Math.round(k0)].clone().sub(c.hips[0]);
        g.y = 0;
        M.mvP0.sub(toWorld(root, cfg, g.multiplyScalar(cfg.scale)));
      }
    }
    M.mvT = t;
    const f = Math.min(1, t / c.dur), smooth = w * w * (3 - 2 * w);
    const from = !mv.tail && t < cfg.moveIn ? M.mvFrom : null; // comes in from the pose actually held (the movement before, a stride)
    for (const bn in c.bones) {
      const b = B[bn];
      if (from?.q[bn]) b.quaternion.copy(from.q[bn]);
      b.quaternion.slerp(sample(c.bones[bn], f), smooth);
      if (bn !== 'Hips') b.position.lerp(R.get(b).p, smooth);
    }
    for (const bn in c.jk) {
      const b = B[bn];
      for (const prop in c.jk[bn]) b[prop].copy(sampleV(c.jk[bn][prop], f));
    }
    if (c.hips.length) {
      const hp = sampleV(c.hips, f), d = toWorld(root, cfg, wp.sub(M.mvP0), true).multiplyScalar(1 / cfg.scale);
      hp.x -= d.x; hp.z -= d.z;
      if (from) B.Hips.position.set(cfg.travel ? from.hx : B.Hips.position.x, from.hy, cfg.travel ? from.hz : B.Hips.position.z); // travel: from where the body stood
      B.Hips.position.lerp(hp, smooth);
    }
    M.scene.updateMatrixWorld(true);
    if (mv.at) contact(rig, M, mv.at, t);
    for (const A of M.arms) if (holding(rig, M, A.rs)) follow(rig, M, A);
  }

  /** A step of a movement from the model's space to the world (back with inv); cfg.travel: through the root's mirror as well. */
  const _n = new T.Matrix3();
  function toWorld(root, cfg, v, inv) {
    if (!cfg.travel) return v.applyQuaternion(inv ? root.getWorldQuaternion(new T.Quaternion()).invert() : root.getWorldQuaternion(new T.Quaternion()));
    _n.setFromMatrix4(root.matrixWorld);
    return v.applyMatrix3(inv ? _n.invert() : _n);
  }

  /** Around the contact moment the hand goes to the given place (world), whatever the performer's reach was. */
  function contact(rig, M, at, t) {
    const root = rig.root, A = M.arms.find(A => A.rs === at.hand), k = clamp(1 - Math.abs(t - at.t) / at.span);
    if (!A || k <= 0) return;
    const e = k * k * (3 - 2 * k), tg = root.worldToLocal(V(...at.p));
    if (at.lean) lean(M, root, tg, at.lean * e);
    const S = rootP(A.up, root), W = rootP(A.ha, root);
    if (at.grip && A.fingers[0]) tg.sub(rootP(A.fingers[0], root).sub(W).multiplyScalar(.78)); // at.grip: the place is for the closed fist, not the wrist
    const wr = W.clone().lerp(tg, e);
    const kk = middle(S, wr, A.a, A.b, rootP(A.fo, root), A.last);
    aim(A.up, root, A.dirUp, kk.E.clone().sub(S));
    aim(A.fo, root, A.dirFo, kk.end.clone().sub(kk.E));
    M.scene.updateMatrixWorld(true);
  }

  /** The whole body hangs back from a pull toward tg: turned by a (radians) about the ground under the hips. */
  function lean(M, root, tg, a) {
    const H = M.B.Hips, hp = rootP(H, root), d = tg.clone().sub(hp).setY(0);
    if (d.lengthSq() < 1e-6) return;
    const r = new T.Quaternion().setFromAxisAngle(V(0, 1, 0).cross(d).normalize(), -a), g = V(hp.x, 0, hp.z);
    setRootQ(H, root, r.clone().multiply(rootQ(H, root)));
    H.position.copy(hp.sub(g).applyQuaternion(r).add(g).applyMatrix4(rootM(H.parent, root).invert()));
  }

  /** The pose this frame ended in: the next movement comes in from it. */
  function keepOut(M) {
    const B = M.B, o = M.out && M.out !== M.mvFrom ? M.out : { q: {} };
    for (const bn of CYCLE) if (B[bn]) (o.q[bn] ??= new T.Quaternion()).copy(B[bn].quaternion);
    o.hy = B.Hips.position.y;
    o.hx = B.Hips.position.x;
    o.hz = B.Hips.position.z;
    o.at = M.clockNow;
    M.out = o;
  }

  /** At rest she breathes and shifts her weight: the idle clip's own motion (from its first key) over the trunk; the legs follow. */
  function idle(M, now) {
    const I = M.idle, w = M.cfg.idle.weight * (1 - clamp((M.spd ?? 0) / .15)) * (1 - (M.mw ?? 0));
    if (w < .001) return;
    if (!(I.dur>0)) return;
    const f = (now / I.dur % 1 + 1) % 1, ID = new T.Quaternion();
    const blend = M.cfg.idle.closeCycle ? clamp((f - .80) / .20) : 0;
    const seam = blend * blend * (3 - 2 * blend);
    for (const bn in I.bones) {
      const keys = I.bones[bn], q = sample(keys, f);
      if (seam) q.multiply(ID.clone().slerp(keys.at(-1).clone().invert(), seam));
      M.B[bn].quaternion.multiply(ID.clone().slerp(q, w * (bn === 'Neck' || bn === 'Head' ? .5 : 1)));
    }
    if (I.hips.length) {
      const hips = sampleV(I.hips, f).sub(I.hips[0]);
      if (seam) hips.addScaledVector(I.hips.at(-1).clone().sub(I.hips[0]), -seam);
      M.B.Hips.position.addScaledVector(hips.setY(0), w);
    }
  }

  /** The start of the latest event at or before now (-1: none yet); events come every [min, max] s, the same for every replay. */
  function due(E, now) {
    const T_ = E.times;
    while (!T_.length || T_[T_.length - 1] <= now) {
      E.seed = E.seed * 16807 % 2147483647;
      T_.push((T_.at(-1) ?? 0) + E.every[0] + (E.every[1] - E.every[0]) * E.seed / 2147483647);
    }
    let i = T_.length - 1;
    while (i >= 0 && T_[i] > now) i--;
    return i < 0 ? -1 : T_[i];
  }

  /** Blinks, ear flicks, the fingers (round a held handle, cupped round a shown prop, else loose), props shown by the film, the tail. */
  function life(rig, M, now) {
    const cfg = M.cfg, B = M.B, R = M.rest, dt = now - (M.lt ?? now), k = dt > 0 && dt < .3 ? clamp(dt * 14) : 1;
    M.lt = now;
    const wide = !!rig.castProp?.wide;
    if (!wide) M.wideAt = null;
    else if (M.wideAt == null || now < M.wideAt) M.wideAt = now;
    for (const E of [M.blink, M.ears]) {
      if (!E) continue;
      const e = E === M.blink ? cfg.blink : cfg.ears, held = wide && (E === M.blink ? e.wide : e.alarm) != null;
      const t0 = due(E, now), f = t0 >= 0 && now - t0 < E.dur && !(held && (E === M.ears || now - M.wideAt < .6)) ? (now - t0) / E.dur : -1;
      for (const bn in E.bones) {
        const q = B[bn].quaternion, r = R.get(B[bn]).q;
        if (f >= 0) q.copy(sample(E.bones[bn], f));
        else if (!held) q.copy(r);
        else if (E === M.ears) q.copy(sample(E.bones[bn], e.alarm));
        else q.copy(r).slerp(E.bones[bn].reduce((a, b) => b.angleTo(r) > a.angleTo(r) ? b : a), -e.wide); // frightened: the lids drawn back past their rest
      }
    }
    for (const p of M.props) p.o.visible = !!rig.castProp?.[p.name];
    if (M.hands) for (const A of M.arms) {
      const r = A.rs, p = M.props.find(p => p.hand === r && p.o.visible), want = holding(rig, M, r) ? 'grip' : p ? p.pose : null;
      const w = M.fw[r] ??= {};
      for (const pose in M.hands) {
        const to = pose === want ? 1 : !want && pose === 'grip' ? cfg.hands.loose ?? 0 : 0;
        w[pose] = (w[pose] ?? to) + (to - (w[pose] ?? to)) * k;
      }
      for (const b of A.fingers) {
        b.quaternion.copy(R.get(b).q);
        for (const pose in M.hands) if (M.hands[pose][b.name] && w[pose] > .001) b.quaternion.slerp(M.hands[pose][b.name], w[pose]);
      }
    }
    if (cfg.tail) tail(rig, M, dt);
  }

  /** The tail swings a little after the hips: a damped spring on their sideways speed. */
  function tail(rig, M, dt) {
    const tc = M.cfg.tail, root = rig.root, hp = rootP(M.B.Hips, root);
    if (!(dt > 0 && dt < .3) || !M.thp) { M.ta = M.tv = 0; }
    else {
      const to = clamp(-(hp.x - M.thp.x) / dt * tc.gain, -tc.max, tc.max);
      M.tv += ((to - M.ta) * tc.k - M.tv * tc.damp) * dt;
      M.ta += M.tv * dt;
    }
    M.thp = hp;
    tc.bones.forEach((bn, i) => {
      const b = M.B[bn];
      if (!b) return;
      b.quaternion.copy(M.rest.get(b).q);
      setRootQ(b, root, new T.Quaternion().setFromAxisAngle(V(0, 0, 1), M.ta * (i ? .6 : 1)).multiply(rootQ(b, root)));
    });
  }

  /** The code-built body's meshes go to a layer no camera draws (whatever their visible flags do); carried props stay. */
  function conceal(rig, M) {
    const cfg = M.cfg, L = cfg.hideLayer, hide = cfg.hide;
    const walk = (o, on) => {
      if (o === M.scene) return;
      if (o !== rig.root && cfg.keep?.test(o.name || '')) { show(o, L); return; }
      if (Array.isArray(hide)) on = on || hide.includes(o.name);
      else if (typeof hide === 'function') on = on || !!hide(o);
      if (on && (o.isMesh || o.isLine || o.isPoints || o.isSprite)) o.layers.set(L);
      for (const c of o.children) walk(c, on);
    };
    walk(rig.root, !hide);
  }
  const show = (o, L) => o.traverse(c => { if (c.layers.mask === (1 << L)) c.layers.set(0); });

  /** The film or the fight may turn the head or move a hand after rig.update(): the pose is copied again just before each draw. */
  function hook(rig, M) {
    let top = rig.root;
    while (top.parent) top = top.parent;
    if (!top.isScene || M.hooked.has(top)) return;
    M.hooked.add(top);
    const before = top.onBeforeRender;
    top.onBeforeRender = function () {
      if (rig.castModel === M) {
        let t = rig.root;
        while (t.parent) t = t.parent;
        if (t === top && rig.root.visible !== false) sync(rig, M);
      }
      return before.apply(this, arguments);
    };
  }

  function attach(rig, id, options) {
    const C = cast.get(id);
    if (!C || !rig || rig.castModel || isOff(C)) return;
    if (C.doc) build(C, rig, options);
    else if (!options?.legacyFight) { C.waiting.add(rig); load(id); }
  }
  function off(rig) {
    const M = rig?.castModel;
    if (!M) return;
    rig.castModel = null;
    if (M.cfg.alias) rig[M.cfg.alias] = null;
    M.scene.parent?.remove(M.scene);
    if(M.ownsSkeletons) {
      const skeletons=new Set();
      M.scene.traverse(o=>{if(o.isSkinnedMesh)skeletons.add(o.skeleton);});
      for(const sk of skeletons)sk.dispose?.();
    }
    const L = M.cfg.hideLayer;
    rig.root.traverse(o => { if (o.layers.mask === (1 << L)) o.layers.set(0); });
  }

  /** QA: how far the model's fists and ankles sit from the game's joints (root space, metres), and the limb stretch. */
  function probe(rig) {
    const M = rig?.castModel;
    if (!M) return null;
    sync(rig, M);
    const root = rig.root, j = rig.joints, r3 = v => v.toArray().map(x => +x.toFixed(3)), P = o => rootP(o, root);
    const out = { wear: rig.castWear, hips: r3(P(j.hips)), arms: {}, legs: {} };
    for (const A of M.arms) {
      const hd = A.dirHa.clone().applyQuaternion(rootQ(A.ha, root)), fist = P(A.ha).addScaledVector(hd, A.g), jh = P(j['hand' + A.rs]);
      out.arms[A.rs] = {
        need: +(P(A.up).distanceTo(jh.clone().addScaledVector(hd, -A.g)) / (A.a + A.b)).toFixed(3), shOff: r3(A.shOff), hd: r3(hd),
        joint: r3(jh), fist: r3(fist), off: +fist.distanceTo(jh).toFixed(3), shoulder: r3(P(A.up)), jointShoulder: r3(P(j['arm' + A.rs])),
        jointElbow: r3(P(j['elbow' + A.rs])), elbow: r3(P(A.fo)), stretch: +(A.fo.position.length() / M.rest.get(A.fo).p.length()).toFixed(3),
        finger: A.fingers[0] ? +A.fingers[0].quaternion.angleTo(M.rest.get(A.fingers[0]).q).toFixed(2) : null,
      };
    }
    const D = (a, b) => +P(j[a]).distanceTo(P(j[b])).toFixed(3), A0 = M.arms[0], L0 = M.legs[0], fx = x => +x.toFixed(3);
    out.sizes = {
      arm: { game: [D('armR', 'elbowR'), D('elbowR', 'handR')], model: [A0.a, A0.b, A0.g].map(fx) },
      leg: { game: [D('thighR', 'kneeR'), D('kneeR', 'footR')], model: [L0.a, L0.b].map(fx) },
      trunk: { game: [D('hips', 'chest'), D('chest', 'head'), D('armL', 'armR')],
        model: [P(M.B.Hips).distanceTo(P(M.B.Chest)), P(M.B.Chest).distanceTo(P(M.B.Head)), P(M.arms[0].up).distanceTo(P(M.arms[1].up))].map(fx) },
      scale: M.scene.scale.x,
    };
    for (const L of M.legs) {
      out.legs[L.rs] = {
        joint: r3(P(j['foot' + L.rs])), ankle: r3(P(L.ft)), jointKnee: r3(P(j['knee' + L.rs])), knee: r3(P(L.lo)),
        stretch: +(L.lo.position.length() / M.rest.get(L.lo).p.length()).toFixed(3),
      };
    }
    return out;
  }

  // ---- registration: the rig asks for its model when it is first made; the films wait for it with the character's head
  let rigWrapped = false;
  function wrapRig() {
    const SC = window.StoryCast;
    if (rigWrapped || !SC?.rig) return;
    rigWrapped = true;
    const base = SC.rig;
    SC.rig = (id, engine) => { const c = base(id, engine); if (c && cast.has(id)) attach(c, id); return c; };
  }
  function wrapHead(cfg) {
    const mk = window.StoryCast?.market, H = mk?.heads?.[cfg.head || cfg.id];
    if (!H) return;
    const l = H.load, r = H.ready;
    H.load = () => { load(cfg.id); return l(); };
    H.ready = (ms = 5000) => Promise.all([r(ms), ready(cfg.id, Math.max(ms, 8000))]).then(a => a[0]);
    const alias = cfg.headAlias && mk[cfg.headAlias];
    if (alias) { alias.load = H.load; alias.ready = H.ready; }
  }
  function register(input) {
    if (!input?.id || !input.url) return null;
    if (cast.has(input.id)) return cast.get(input.id).api;
    const cfg = { ...DEFAULTS, ...input }, id = cfg.id;
    const C = { cfg, state: 'idle', promise: null, doc: null, waiting: new Set() };
    C.api = {
      load: () => load(id), ready: (ms = 8000) => ready(id, ms), attach: (rig, options) => attach(rig, id, options), off, probe,
      state: () => C.state, url: cfg.url,
    };
    cast.set(id, C);
    // The selected Market film explicitly prepares and attaches its models.
    return C.api;
  }

  window.CastModel = {
    register, ready, off, probe, load, attach, cloneSkinned,
    get: rig => rig?.castModel || null,
    state: id => cast.get(id)?.state ?? 'idle',
  };
})();
