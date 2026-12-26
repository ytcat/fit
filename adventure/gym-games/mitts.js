/* Puppet: moves a modelled body of the cast (CastBody) from recorded human movement and from key poses laid over it.
 * One pose = hips, chest, head, two hands, two elbows, two feet, in the fighter's own space (metres of this body, y up, he faces +z, his left is +x).
 * Hands and elbows are kept relative to the chest, so a turn of the body carries the arms; a hand may also be sent to a point in the world (aim). */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), D = Math.PI / 180;
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const basis = (x, y, z) => Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
  /** Frame whose y runs along `y` and whose x is as near `x` as it can be. */
  const frame = (x, y) => { const b = y.clone().normalize(), c = V().crossVectors(x, b).normalize(), a = V().crossVectors(b, c); return basis(a, b, c); };
  const SIDES = ['L', 'R'];

  class Moves {
    constructor(j) { this.j = j; const b = atob(j.data), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); this.d = new Int16Array(u.buffer); this.ix = Object.fromEntries(j.joints.map((n, i) => [n, i])); }
    length(n) { return (this.j.clips[n][1] - 1) / this.j.fps; }
    /** Joint positions and head turn at a time (seconds, kept inside the clip). */
    raw(n, t) {
      const [o, c] = this.j.clips[n], S = this.j.stride, f = clamp(t * this.j.fps, 0, c - 1), a = Math.floor(f), b = Math.min(c - 1, a + 1), k = f - a, d = this.d, at = i => (d[(o + a) * S + i] * (1 - k) + d[(o + b) * S + i] * k), P = {};
      for (const j in this.ix) { const i = this.ix[j] * 3; P[j] = V(at(i) / 8000, at(i + 1) / 8000, at(i + 2) / 8000); }
      const hx = V(at(66), at(67), at(68)).normalize(), hy = V(at(69), at(70), at(71)).normalize(); P.H = frame(hx, hy); return P;
    }
  }

  const blank = () => ({ hip: V(), hq: Q(), cq: Q(), nq: Q(), L: { h: V(), e: V(), roll: 0 }, R: { h: V(), e: V(), roll: 0 }, FL: { p: V(), q: Q() }, FR: { p: V(), q: Q() } });
  const copy = (p, o = blank()) => { o.hip.copy(p.hip); o.hq.copy(p.hq); o.cq.copy(p.cq); o.nq.copy(p.nq); for (const s of SIDES) { o[s].h.copy(p[s].h); o[s].e.copy(p[s].e); o[s].roll = p[s].roll; o['F' + s].p.copy(p['F' + s].p); o['F' + s].q.copy(p['F' + s].q); } return o; };
  const mix = (a, b, k) => { a.hip.lerp(b.hip, k); a.hq.slerp(b.hq, k); a.cq.slerp(b.cq, k); a.nq.slerp(b.nq, k); for (const s of SIDES) { a[s].h.lerp(b[s].h, k); a[s].e.lerp(b[s].e, k); a[s].roll += (b[s].roll - a[s].roll) * k; a['F' + s].p.lerp(b['F' + s].p, k); a['F' + s].q.slerp(b['F' + s].q, k); } return a; };

  class Puppet {
    constructor(body, moves, o = {}) {
      this.B = body; this.M = moves; this.twist = body.rest['Forearm.L'].p.x > body.rest['Forearm.L'].p.y ? 0 : .5; // bones that lie along x (arms held out, no turn of their own) are not twisted about y
      const b = this.b = body.bone, I = body.inv, m = new T.Matrix4(), s = V();
      this.root = new T.Group(); this.root.add(body.group); this.rq = {}; this.rp = {};
      for (const n in I) { const p = V(), q = Q(); m.copy(I[n]).invert().decompose(p, q, s); this.rq[n] = q; this.rp[n] = p; }
      const P = this.rp, len = (a, c) => P[a].distanceTo(P[c]); this.leg = [len('UpLeg.L', 'LowLeg.L'), len('LowLeg.L', 'Foot.L')]; this.arm = [len('UpperArm.L', 'Forearm.L'), len('Forearm.L', 'Hand.L')];
      if (moves) { const r = Object.fromEntries(moves.j.joints.map((n, i) => [n, V(...moves.j.rest[i])])); this.r0 = r; this.kLeg = (this.leg[0] + this.leg[1]) / moves.j.leg; this.kArm = (this.arm[0] + this.arm[1]) / (r.shL.distanceTo(r.elbowL) + r.elbowL.distanceTo(r.wristL));
      const f = p => ({ h: frame(p.hipL.clone().sub(p.hipR), p.waist.clone().sub(p.hips)), c: frame(p.shL.clone().sub(p.shR), p.neck.clone().sub(p.spine)) }); this.fr = f; const r0 = f(r); this.i0 = { h: r0.h.invert(), c: r0.c.invert() }; }
      this.stand = o.stand || 1; this.mid = P['UpperArm.L'].clone().add(P['UpperArm.R']).multiplyScalar(.5);
      // each limb bone: its long direction and the axis its joint bends about, at rest
      this.limb = {}; const L = (n, to, hinge) => { const d = P[to].clone().sub(P[n]).normalize(), h = hinge.clone().addScaledVector(d, -hinge.dot(d)).normalize(); this.limb[n] = { i: frame(h, d).invert().multiply(this.rq[n]) }; };
      for (const S of SIDES) { for (const [a, c] of [['UpperArm.', 'Forearm.'], ['Forearm.', 'Hand.']]) { const d = P[c + S].clone().sub(P[a + S]).normalize(); L(a + S, c + S, Math.abs(d.x) > .92 ? V().crossVectors(d, Z) : V(-1, 0, 0)); } L('UpLeg.' + S, 'LowLeg.' + S, V(1, 0, 0)); L('LowLeg.' + S, 'Foot.' + S, V(1, 0, 0));
        const fd = P['Fingers1.' + S].clone().sub(P['Hand.' + S]).normalize(), ac = P['Index1.' + S].clone().sub(P['Little1.' + S]).normalize(); this.limb['Hand.' + S] = { i: frame(ac, fd).invert().multiply(this.rq['Hand.' + S]) }; } // hand frame: y along the fingers, x from the little finger to the index finger
      this.pose = blank(); this.aim = { L: null, R: null }; this.wq = {}; this.wp = {}; this.last = {};
    }
    /** A recorded movement as a pose of this body. yaw: turns the whole take; the feet stay where the take has them. */
    clip(n, t, o = blank(), yaw = 0) {
      const p = this.M.raw(n, t), F = this.fr(p), k = this.kLeg, y = Q().setFromAxisAngle(Y, yaw), P = this.rp;
      o.hq.copy(y).multiply(F.h).multiply(this.i0.h); o.cq.copy(y).multiply(F.c).multiply(this.i0.c); o.nq.copy(y).multiply(p.H);
      o.hip.set(p.hips.x * k, 0, p.hips.z * k).applyQuaternion(y); o.hip.y = P.Hips.y + (p.hips.y - this.r0.hips.y) * k;
      const mid = p.shL.clone().add(p.shR).multiplyScalar(.5), ci = Q().copy(y.clone().invert().multiply(o.cq)).invert();
      for (const S of SIDES) {
        const u = p['elbow' + S].clone().sub(p['sh' + S]), v = p['wrist' + S].clone().sub(p['sh' + S]); // measured from his own shoulder
        o[S].h.copy(v).multiplyScalar(this.kArm).applyQuaternion(ci); o[S].e.copy(u).multiplyScalar(this.kArm).applyQuaternion(ci); o[S].roll = 0;
        const a = p['ankle' + S], q = p['toe' + S].clone().sub(a), q0 = this.r0['toe' + S].clone().sub(this.r0['ankle' + S]); const f = o['F' + S]; f.p.set(a.x * k, 0, a.z * k).applyQuaternion(y); f.p.y = P['Foot.' + S].y + Math.max(0, a.y - this.M.j.ankle) * k;
        f.q.copy(y).multiply(frame(X, q)).multiply(frame(X, q0).invert());
      }
      return o;
    }
    _set(n, q) { this.wq[n] = q; const b = this.b[n], p = (this.par ||= Object.fromEntries(this.B.rig.bones.map(b => [b.name, b.parent])))[n]; b.quaternion.copy(p ? this.wq[p].clone().invert().multiply(q) : q); }
    _pos(n) { const x = this.par ||= Object.fromEntries(this.B.rig.bones.map(b => [b.name, b.parent])), p = x[n]; return p ? this.wp[p].clone().add(this.b[n].position.clone().applyQuaternion(this.wq[p])) : this.b[n].position.clone(); }
    _put(n, q) { if (!q) { const p = (this._pos(n), this.par[n]); q = this.wq[p].clone().multiply(this.B.rest[n].q); } this._set(n, q); this.wp[n] = this._pos(n); return this.wp[n]; }
    _two(A, H, a, b, hint, last) { // middle joint of a two bone limb
      const d = H.clone().sub(A), L = clamp(d.length(), Math.abs(a - b) + .02, (a + b) * .9985), u = d.normalize(), p = hint.clone().addScaledVector(u, -hint.dot(u)); if (p.lengthSq() < 1e-4) p.copy(last || Y).addScaledVector(u, -(last || Y).dot(u)); p.normalize();
      const c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1); return { M: A.clone().addScaledVector(u, a * c).addScaledVector(p, a * Math.sqrt(1 - c * c)), E: A.clone().addScaledVector(u, L), p };
    }
    /** Writes the pose on the bones. aim[S] = { p: point in the fighter's space, w, roll? } sends a glove there. */
    write(P = this.pose) {
      const R = this.rq, b = this.b, B = this.B; this.wq = {}; this.wp = {};
      b.Hips.position.copy(P.hip); this._put('Hips', P.hq.clone().multiply(R.Hips));
      this._put('Spine', P.hq.clone().slerp(P.cq, .45).multiply(R.Spine)); this._put('Chest', P.cq.clone().multiply(R.Chest));
      this._put('Neck', P.cq.clone().slerp(P.nq, .5).multiply(R.Neck)); this._put('Head', P.nq.clone().multiply(R.Head));
      for (const S of SIDES) {
        const sx = S === 'L' ? 1 : -1, A = P[S], aim = this.aim[S]; b['Shoulder.' + S].position.copy(this.B.rest['Shoulder.' + S].p); const sh0 = P.cq.clone().multiply(R['Shoulder.' + S]); let u = this._put('Shoulder.' + S, sh0), a = this._pos('UpperArm.' + S), H = a.clone().add(A.h.clone().applyQuaternion(P.cq)); if (aim?.w) H.lerp(aim.p, aim.w);
        // the collar bone goes a little with the arm: forward on a punch, up on a raised hand
        const d0 = a.clone().sub(u).normalize(), d1 = H.clone().sub(u).normalize(), rest = V(sx * .55, -.75, .35).applyQuaternion(P.cq).normalize(), t = Q().setFromUnitVectors(rest, d1), ang = 2 * Math.acos(clamp(Math.abs(t.w))); const kq = Q().slerp(t, clamp(.17 + .2 * (aim?.sh || 0), 0, (24 + 10 * (aim?.sh || 0)) * D / Math.max(ang, 1e-3))); this._set('Shoulder.' + S, kq.multiply(sh0)); a = this._pos('UpperArm.' + S);
        if (aim?.w) { const h2 = a.clone().add(A.h.clone().applyQuaternion(P.cq)).lerp(aim.p, aim.w); H = h2; }
        const hint = A.e.clone().applyQuaternion(P.cq); if (aim?.wpole) hint.normalize().lerp(aim.wpole.clone().normalize(), aim.w); else if (aim?.pole) hint.lerp(aim.pole.clone().applyQuaternion(P.cq), aim.w);
        const K = this._two(a, H, this.arm[0], this.arm[1], hint, this.last[S]); this.last[S] = K.p; let du = K.M.clone().sub(a).normalize(), df = K.E.clone().sub(K.M).normalize(), hinge = V().crossVectors(df, du);
        if (aim?.bend !== undefined && aim.dir) { // a hard wrist: the forearm stands behind the glove, bent at most by aim.bend; elbow and shoulder go where they must (aim.full: and the glove gets all the way there)
          const h0 = hinge.clone().normalize(), want = aim.dir.clone().normalize(), an = df.angleTo(want); K.E.lerp(H, aim.full || 0); if (an > aim.bend) { const q = Q().setFromUnitVectors(df, want); df.applyQuaternion(Q().slerp(q, 1 - aim.bend / an)); }
          K.M.copy(K.E).addScaledVector(df, -this.arm[1]); du = K.M.clone().sub(a).normalize(); if (aim.line) du.lerp(df, aim.line).normalize(); const a2 = K.M.clone().addScaledVector(du, -this.arm[0]), sh = a2.clone().sub(a); a = a2; b['Shoulder.' + S].position.add(sh.clone().applyQuaternion(this.wq.Chest.clone().invert())); this.wp['Shoulder.' + S] = this._pos('Shoulder.' + S); (this.moved ||= {})[S] = sh; hinge.crossVectors(df, du).addScaledVector(h0, .3); } if (hinge.lengthSq() < 1e-3) hinge.crossVectors(du, K.p).negate(); hinge.normalize();
        this._put('UpperArm.' + S, frame(hinge, du).multiply(this.limb['UpperArm.' + S].i));
        const ext = clamp((K.E.distanceTo(a) / (this.arm[0] + this.arm[1]) - .62) / .33), roll = (aim?.roll ?? 1) * ext; // a punch turns the palm down at the end
        // palm: in the guard it looks inward and a little back at him; thumb up
        const thumb = V(-sx * .25, 1, -.35).applyQuaternion(P.cq).lerp(V(-sx * 1, .25, 0).applyQuaternion(P.cq), clamp(Math.max(roll, aim?.turn || 0))).normalize(); // the way from the little finger to the index finger
        const hd = df.clone(); if (aim?.dir) hd.lerp(aim.dir.clone().normalize(), aim.dw * aim.w).normalize(); const hf = frame(thumb, hd), hw = aim?.q ? aim.q.clone() : hf.clone().multiply(this.limb['Hand.' + S].i); if (this.kn && !aim?.q) hw.premultiply(Q().setFromUnitVectors(this.kn[S].clone().normalize().applyQuaternion(hw), hd)); /* wrist to knuckles is the line that counts */ const fw = frame(hinge, df).multiply(this.limb['Forearm.' + S].i);
        // half of the turn of the hand happens in the forearm
        const rel = fw.clone().invert().multiply(hw).multiply(B.rest['Hand.' + S].q.clone().invert()), tw = Q(); { const q = rel; const l = Math.hypot(q.w, q.y) || 1; tw.set(0, q.y / l, 0, q.w / l); if (tw.w < 0) tw.set(0, -tw.y, 0, -tw.w); }
        this._put('Forearm.' + S, fw.multiply(Q().slerp(tw, this.twist ?? .5))); this._put('Hand.' + S, hw);
        const F = P['F' + S], h = this._pos('UpLeg.' + S), kd = V(sx * .25, 0, 1).applyQuaternion(P.hq).lerp(V(0, 0, 1).applyQuaternion(F.q), .5), G = this._two(h, F.p, this.leg[0], this.leg[1], kd), lu = G.M.clone().sub(h).normalize(), ll = G.E.clone().sub(G.M).normalize(), hg = V().crossVectors(ll, lu); if (hg.lengthSq() < 1e-3) hg.crossVectors(G.p, lu).negate(); hg.normalize().negate();
        this._put('UpLeg.' + S, frame(hg, lu).multiply(this.limb['UpLeg.' + S].i)); this._put('LowLeg.' + S, frame(hg, ll).multiply(this.limb['LowLeg.' + S].i)); this._put('Foot.' + S, F.q.clone().multiply(R['Foot.' + S]));
      }
    }
    /** Where the middle of a glove is, in the fighter's space, after write(). */
    glove(S, out = V()) { return out.copy(this.wp['Hand.' + S]).add(V(0, .13, 0).applyQuaternion(this.wq['Hand.' + S])); }
  }
  window.MittsPuppet = Object.assign(Puppet, { Moves, blank, copy, mix, frame });
})();

/* The player's own two arms for games seen through the lion's eyes: shoulder, arm, forearm and league glove, muscles that tighten (boxarm.json, made by bake.py; own work on a MakeHuman CC0 body).
 * It answers to what Puppet asks of a body (bone, inv, rest, rig, group, after), so the finished new lion can take its place: give the game that body instead of this one.
 *   const A = new MittsArms(json); new Puppet(A) ; A.tight.R = 0..1 ; every frame after puppet.write(): A.after(null, null, seconds) */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const { LionHelpers } = (() => {
const I4=[1,0,0,0], D=180/Math.PI;
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
const inv=a=>[a[0],-a[1],-a[2],-a[3]];
const pow=(q,t)=>{ if(q[0]<0) q=q.map(x=>-x); const s=Math.hypot(q[1],q[2],q[3]); if(s<1e-9) return I4.slice(); const a=Math.atan2(s,q[0])*t,k=Math.sin(a)/s; return [Math.cos(a),q[1]*k,q[2]*k,q[3]*k]; };
const axis=(v,deg)=>{ const l=Math.hypot(...v),a=deg/D/2,k=Math.sin(a)/l; return [Math.cos(a),v[0]*k,v[1]*k,v[2]*k]; };
const rot=(q,v)=>mul(mul(q,[0,...v]),inv(q)).slice(1);
const split=q=>{ if(q[0]<0) q=q.map(x=>-x); const n=Math.hypot(q[0],q[2]),t=n>1e-6?[q[0]/n,0,q[2]/n,0]:I4.slice(); return [mul(q,inv(t)),t]; };
const deg=q=>2*D*Math.atan2(Math.hypot(q[1],q[2],q[3]),Math.abs(q[0]));
const mod=(a,b)=>((a%b)+b)%b, twist=t=>mod(2*D*Math.atan2(t[2],t[0])+180,360)-180;
const ramp=(x,a,b)=>{ const u=Math.min(1,Math.max(0,(x-a)/(b-a))); return u*u*(3-2*u); };
const q2m=q=>{ const [w,x,y,z]=q; return [[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]; };
const m2q=m=>{ const t=[1+m[0][0]+m[1][1]+m[2][2],1+m[0][0]-m[1][1]-m[2][2],1-m[0][0]+m[1][1]-m[2][2],1-m[0][0]-m[1][1]+m[2][2]],k=t.indexOf(Math.max(...t)),s=Math.sqrt(t[k])*2; const q=[[s/4,(m[2][1]-m[1][2])/s,(m[0][2]-m[2][0])/s,(m[1][0]-m[0][1])/s],[(m[2][1]-m[1][2])/s,s/4,(m[0][1]+m[1][0])/s,(m[0][2]+m[2][0])/s],[(m[0][2]-m[2][0])/s,(m[0][1]+m[1][0])/s,s/4,(m[1][2]+m[2][1])/s],[(m[1][0]-m[0][1])/s,(m[0][2]+m[2][0])/s,(m[1][2]+m[2][1])/s,s/4]][k],l=Math.hypot(...q); return q.map(x=>x/l); };
const mm=(a,b)=>a.map(r=>[0,1,2].map(j=>r[0]*b[0][j]+r[1]*b[1][j]+r[2]*b[2][j])), mv=(a,v)=>a.map(r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2]), tr=a=>[0,1,2].map(i=>[a[0][i],a[1][i],a[2][i]]);
const m3=r=>r.map(x=>x.slice(0,3)), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], Yv=[0,1,0];
class LionHelpers{
  constructor(json,root){
    this.J=json; this.R={}; this.b={}; const by={}; root&&root.traverse(o=>{ if(o.name&&!(o.name in by)) by[o.name]=o; });
    for(const b of json.bones){ const m=m3(b.rest); this.R[b.name]={m,p:b.rest.map(r=>r[3]),q:m2q(m),isNew:b.new}; const o=by[b.name]||by[b.name.replace('.','')]; if(o) this.b[b.name]=o; }   // GLTFLoader takes the dots out of names
    this.need=new Set(); for(const r of json.rules) for(const k of ['of','next','clav','arm']) if(r[k]) [].concat(r[k]).forEach(n=>this.need.add(n)); for(const r of json.shapes||[]) (r.kind==='arm'?[r.clav,r.arm]:r.of).forEach(n=>this.need.add(n));
    this.old={};
  }
  read(){ for(const n of this.need){ const o=this.b[n]; if(o){ const q=o.quaternion; this.old[n]=mul(inv(this.R[n].q),[q.w,q.x,q.y,q.z]); } } return this.old; }
  solve(old,breath=0){          // old: {name:[w,x,y,z] measured from rest}; gives {name:[quaternion,location]} measured from rest
    const q=n=>old[n]||I4, out={};
    for(const r of this.J.rules){ const n=r.bone;
      if(r.kind==='share'){ const [sw,tw]=split(q(r.of)),Q=mul(pow(sw,r.swing),pow(tw,r.twist)),a=deg(sw); let L=[0,0,0]; for(const p of r.push||[]){ const b=p.axis==='a'?a:2*D*Math.atan2(sw['wxyz'.indexOf(p.axis)],sw[0]); L=add(L,p.by,ramp(b*p.sign,p.from,p.to)); } out[n]=[Q,r.turned?rot(Q,L):L]; }
      else if(r.kind==='untwist'){ const T=twist(split(q(r.of))[1]),U=r.next?twist(split(q(r.next))[1]):0; out[n]=[axis(Yv,r.share*(T+U)-T),[0,0,0]]; }
      else if(r.kind==='scapula'){ const Rc=this.R[r.clav].m,S=this.R[n],M=mm(Rc,q2m(q(r.clav))),d0=mv(Rc,mv(r.arm0,Yv)),d=mv(M,mv(r.arm0,mv(q2m(q(r.arm)),Yv))),c=mv(M,Yv),c0=mv(Rc,Yv),F=r.fwd,U=r.up,dd=add(d,d0,-1),dc=add(c,c0,-1),up=dot(dd,U),fw=dot(dd,F),lift=dot(dc,U),prot=dot(dc,F);
        const yaw=r.yaw_arm*fw+r.yaw_clav*prot,tip=r.tip_arm*Math.max(-.3,up)+r.tip_clav*lift,rise=r.rise_arm*Math.max(0,up)+r.rise_clav*lift,Y=q2m(axis(U,r.side*yaw)),p=add(add(r.centre,mv(Y,add(S.p,r.centre,-1))),U,rise),R=mm(mm(Y,q2m(axis(r.normal,r.side*tip))),S.m),Si=tr(S.m);
        out[n]=[m2q(mm(Si,R)),mv(Si,add(p,S.p,-1))]; }
      else if(r.kind==='breath') out[n]=[axis([1,0,0],r.turn*breath),r.by.map(x=>x*breath)];
      else if(r.kind==='palm'){ let f=0; for(const b of r.of) f+=2*D*Math.atan2(q(b)[1],q(b)[0]); out[n]=[axis(r.axis,r.turn*ramp(f/r.of.length,20,85)),[0,0,0]]; }
    } return out; }
  update(breath=0){ const out=this.solve(this.read(),breath);
    for(const n in out){ const o=this.b[n]; if(!o) continue; const R=this.R[n],[q,l]=out[n],Q=mul(R.q,q),t=add(R.p,mv(R.m,l)); o.quaternion.set(Q[1],Q[2],Q[3],Q[0]); o.position.set(t[0],t[1],t[2]); } }
  shapes(old=this.read()){ const o={}; for(const r of this.J.shapes||[]){ if(r.kind==='arm'){ const d=mv(this.R[r.clav].m,mv(q2m(old[r.clav]||I4),mv(r.arm0,mv(q2m(old[r.arm]||I4),Yv)))); o[r.name]=ramp(dot(d,r.way),r.from,r.to); continue; } let f=0; for(const b of r.of){ const q=old[b]||I4; f+=2*D*Math.atan2(q[1],q[0]); } o[r.name]=ramp(f/r.of.length,r.from,r.to); } return o; }
  updateShapes(mesh){ const s=this.shapes(); for(const n in s){ const i=mesh.morphTargetDictionary?.[n]; if(i!==undefined) mesh.morphTargetInfluences[i]=s[n]; } }
}

return { LionHelpers }; })();
  const POST = [.16, .17];
  /** A trained forearm without lumps: round every slice of the arm to a calm line from shoulder to glove (AIM: metres from the elbow, thickness) and keep only a part (KEEP) of its hollows; then new normals, equal on both sides of a seam. */
  const AIM_U = [[0, .094], [.50, .091], [.64, .089], [.784, .088]], AIM_F = [[0, .088], [.07, .085], [.13, .081], [.20, .074], [.26, .065], [.31, .060]], KEEP = .34, at = (A, x) => { if (x <= A[0][0]) return A[0][1]; for (let i = 1; i < A.length; i++) if (x < A[i][0]) { let u = (x - A[i - 1][0]) / (A[i][0] - A[i - 1][0]); u = u * u * (3 - 2 * u); return A[i - 1][1] + (A[i][1] - A[i - 1][1]) * u; } return A[A.length - 1][1]; };
  function smoothArm(b, q, nb, ix, k, M, s) {
    const P = n => V().setFromMatrixPosition(M[n + '.' + s]), a = P('UpperArm'), e = P('Forearm'), h = P('Hand'), U = e.clone().sub(a), F = h.clone().sub(e), LU = U.length(), LF = F.length(); U.normalize(); F.normalize(); const mid = U.clone().add(F).normalize(), v = V(), o = V(), N = 60, mean = [new Float32Array(N), new Float32Array(N)], cnt = [new Float32Array(N), new Float32Array(N)], bin = (t, L) => Math.max(0, Math.min(N - 1, Math.round((t / L * .8 + .1) * (N - 1)))), sst = (x, y, z) => { z = Math.max(0, Math.min(1, (z - x) / (y - x))); return z * z * (3 - 2 * z); }, R = i => { v.set(b[i * 3], b[i * 3 + 1], b[i * 3 + 2]); };
    const seg = (z, g) => { const t = o.copy(v).sub(z).dot(g); o.addScaledVector(g, -t); return [t, o.length()]; };
    for (let i = 0; i < nb; i++) { R(i); const w = sst(-.05, .05, o.copy(v).sub(e).dot(mid)); [[a, U, LU, 1 - w], [e, F, LF, w]].forEach(([z, g, L, c], j) => { if (c < .02) return; const [t, r] = seg(z, g); if (r > .15) return; mean[j][bin(t, L)] += r * c; cnt[j][bin(t, L)] += c; }); }
    const smooth = j => { let m = mean[j].map((x, i) => cnt[j][i] ? x / cnt[j][i] : 0); for (let n = 0; n < 4; n++) m = m.map((x, i) => { let y = 0, c = 0; for (let d = -2; d <= 2; d++) { const z = m[i + d]; if (z) { y += z; c++; } } return c ? y / c : 0; }); return m; }, rm = [smooth(0), smooth(1)], out = new Float32Array(nb * 3);
    for (let i = 0; i < nb; i++) { R(i); const p0 = v.clone(), w = sst(-.05, .05, o.copy(v).sub(e).dot(mid)), d = V(); [[a, U, LU, 1 - w, AIM_U], [e, F, LF, w, AIM_F]].forEach(([z, g, L, c, A], j) => { if (c < .001) return; v.copy(p0); const [t, r] = seg(z, g); if (r > .15 || r < .01 || !rm[j][bin(t, L)]) return; const on = c * (j ? 1 - sst(.27, .32, t) : sst(.02, .15, t)), T_ = at(A, t) * (1 + KEEP * (r / rm[j][bin(t, L)] - 1)); d.addScaledVector(o.normalize(), (T_ - r) * on); }); p0.add(d); out[i * 3] = p0.x; out[i * 3 + 1] = p0.y; out[i * 3 + 2] = p0.z; }
    // normals: one for all points that stand in the same place
    const id = new Map(), of = new Int32Array(nb), S = []; for (let i = 0; i < nb; i++) { const c = Math.round(b[i * 3] * 2e4) + '_' + Math.round(b[i * 3 + 1] * 2e4) + '_' + Math.round(b[i * 3 + 2] * 2e4); if (!id.has(c)) { id.set(c, S.length); S.push(V()); } of[i] = id.get(c); }
    const A = V(), B = V(), C = V(); b.set(out); for (let i = 0; i < ix.length; i += 3) { const x = ix[i], y = ix[i + 1], z = ix[i + 2]; if (x >= nb || y >= nb || z >= nb) continue; A.fromArray(b, x * 3); B.fromArray(b, y * 3).sub(A); C.fromArray(b, z * 3).sub(A); B.cross(C).multiplyScalar(k); for (const c of [x, y, z]) S[of[c]].add(B); }
    for (let i = 0; i < nb; i++) { const n = S[of[i]]; if (n.lengthSq() < 1e-16) continue; A.copy(n).normalize(); B.set(q[i * 3], q[i * 3 + 1], q[i * 3 + 2]); if (A.dot(B) < 0) A.negate(); q[i * 3] = A.x; q[i * 3 + 1] = A.y; q[i * 3 + 2] = A.z; }
  }
  class BoxArms {
    constructor(j) {
      this.json = j; this.group = new T.Group(); this.group.name = 'own arms'; this.bone = {}; this.inv = {}; this.rest = {}; this.meshes = []; this.hand = {}; this.fill = { value: 0 }; this.lit = { value: .5 }; // lit: how much light the arms take; a hard lamp close by needs less
      this.tight = { L: .25, R: .25 }; this.heat = { value: 0 }; this.trash = []; const M = {}, list = j.bones.map(([n, p, m]) => [n, p, new T.Matrix4().fromArray(m)]);
      for (const s of 'LR') { const h = V().setFromMatrixPosition(list.find(b => b[0] === 'Hand.' + s)[2]), f = V().setFromMatrixPosition(list.find(b => b[0] === 'Fingers1.' + s)[2]), t = V().setFromMatrixPosition(list.find(b => b[0] === 'Thumb1.' + s)[2]), d = f.clone().sub(h).normalize(), w = t.sub(h); w.addScaledVector(d, -w.dot(d)).normalize(); for (const [n, k] of [['Index1.', .035], ['Little1.', -.04]]) list.push([n + s, 'Hand.' + s, new T.Matrix4().setPosition(f.clone().addScaledVector(w, k))]); }
      const has = new Set(list.map(b => b[0])); this.rig = { bones: [] }; for (const [n, p0, m] of list) { const p = has.has(p0) ? p0 : /^(Neck|Shoulder)/.test(n) ? 'Chest' : /^UpLeg/.test(n) ? 'Hips' : null; M[n] = m; const b = this.bone[n] = new T.Bone(); b.name = n.replace('.', ''); const l = p ? M[p].clone().invert().multiply(m) : m; l.decompose(b.position, b.quaternion, b.scale); b.scale.set(1, 1, 1); (p ? this.bone[p] : this.group).add(b); this.inv[n] = m.clone().invert(); this.rest[n] = { q: b.quaternion.clone(), p: b.position.clone() }; this.rig.bones.push({ name: n, parent: p || '' }); }
      for (const [n, q] of [['Fingers1', [.6428, 0, 0, .766]], ['Fingers2', [.766, 0, 0, .6428]], ['Thumb1', [.1626, .6294, .2635, .7127]], ['Thumb2', [.1493, .012, -.0764, .9858]]]) for (const s of 'LR') this.bone[n + '.' + s].quaternion.set(q[0], s === 'L' ? q[1] : -q[1], s === 'L' ? q[2] : -q[2], q[3]); // the closed hand inside the glove
      this.help = new LionHelpers(j.helpers, null); for (const b of j.helpers.bones) if (this.bone[b.name]) this.help.b[b.name] = this.bone[b.name];
      const n = this.n = raw(j.pos).byteLength / 6, S = j.scale / 32767, P = new Int16Array(raw(j.pos)), N = new Int8Array(raw(j.nor)), dT = new Int8Array(raw(j.tight)), dN = new Int8Array(raw(j.tightN)), dF = new Int8Array(raw(j.fwd)), nb = this.nb = j.n, C = j.centre, col = new T.BufferAttribute(new Uint8Array(raw(j.col)), 3, true), uv = new T.BufferAttribute(new Uint16Array(raw(j.uv)), 2, true), ji = new T.BufferAttribute(new Uint8Array(raw(j.ji)), 4), jw = new T.BufferAttribute(new Uint8Array(raw(j.jw)), 4, true), ix = new Uint16Array(raw(j.ix)); this.dT = dT; this.dN = dN; this.dF = dF;
      const pic = (s, srgb) => { const t = new T.Texture(); t.flipY = false; if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = 4; const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = 'data:image/webp;base64,' + s; this.trash.push(t); return t; }, map = pic(j.map, true), rel = pic(j.rel, false); this.arm = {};
      for (const s of 'RL') {
        const k = s === 'R' ? 1 : -1, g = new T.BufferGeometry(), b = new Float32Array(n * 3), q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { b[i * 3] = k * (P[i * 3] * S + C[0]); b[i * 3 + 1] = P[i * 3 + 1] * S + C[1]; b[i * 3 + 2] = P[i * 3 + 2] * S + C[2]; q[i * 3] = k * N[i * 3] / 127; q[i * 3 + 1] = N[i * 3 + 1] / 127; q[i * 3 + 2] = N[i * 3 + 2] / 127; }
        { // the forearm runs like a post into the glove: fuller above the wrist, slimmer below the elbow (seen from behind, the old waist looked like a bent wrist)
          const F = M['Forearm.' + s], I = this.inv['Forearm.' + s], v = V(), up = (a, c, x) => { x = Math.min(1, Math.max(0, (x - a) / (c - a))); return x * x * (3 - 2 * x); }; for (let i = 0; i < nb; i++) { v.set(b[i * 3], b[i * 3 + 1], b[i * 3 + 2]).applyMatrix4(I); if (v.y < -.12 || v.y > .5 || Math.hypot(v.x, v.z) > .16) continue; const f = 1 + POST[0] * up(.16, .27, v.y) * (1 - .9 * up(.27, .34, v.y)) - POST[1] * up(-.12, .03, v.y) * (1 - up(.12, .22, v.y)); v.x *= f; v.z *= f; v.applyMatrix4(F); b[i * 3] = v.x; b[i * 3 + 1] = v.y; b[i * 3 + 2] = v.z; } }
        smoothArm(b, q, nb, ix, k, M, s);
        const pos = new T.BufferAttribute(b.slice(), 3).setUsage(T.DynamicDrawUsage), nor = new T.BufferAttribute(q.slice(), 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('rest', new T.BufferAttribute(b, 3)); g.setAttribute('uv', uv); g.setAttribute('info', col); g.setAttribute('skinIndex', ji); g.setAttribute('skinWeight', jw); let I = ix; if (k < 0) { I = ix.slice(); for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } } g.setIndex(new T.BufferAttribute(I, 1));
        const ax = j.axis.map(a => V(a[0] * k, a[1], a[2])), E = V().setFromMatrixPosition(M['Forearm.' + s]); const m = new T.MeshStandardMaterial({ map, normalMap: rel, roughness: 1, skinning: true }); const heat = s === 'R' ? this.heat : { value: 0 };
        m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { heat, own: this.fill, lit: this.lit, axU: { value: ax[0] }, axF: { value: ax[1] }, elb: { value: E }, hinv: { value: new T.Matrix4().makeScale(k, 1, 1).multiply(this.inv['Hand.' + s]) } });
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest,info; varying vec3 vRest,vInfo;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest=rest; vInfo=info;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
            varying vec3 vRest,vInfo; uniform vec3 axU,axF,elb; uniform mat4 hinv; uniform float heat,own,lit; float furH; float isGl;
            float h3(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
            float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
            // old leather: seams with thread (x), how deep the leather lies there (y), how much it is rubbed (z). h: metres in the hand, thumb at +x, knuckles at +y, palm at +z
            float gH; vec3 gS; float hL;
            vec2 seam(float d, float run){ float gr=length(vec2(dFdx(d),dFdy(d)))/hL; if(gr<.22) return vec2(0.); d/=min(1.,gr*1.2); float a=abs(d); float th=step(.34,fract(run*215.))*(1.-smoothstep(.00045,.0010,abs(d-.0036))); return vec2(th, -(1.-smoothstep(.0002,.0016,a))-.35*(1.-smoothstep(.002,.010,a))*(.6+.4*sin(run*900.))); }
            void leather(vec3 h){ hL=max(1e-6,length(vec2(length(dFdx(h)),length(dFdy(h))))); float w=n3(h*26.), w2=n3(h*70.+4.), body=1.-smoothstep(.070,.082,h.x-.18*max(0.,h.y-.14)); vec2 s=vec2(0.);
              float up=smoothstep(.0,.012,h.y); vec2 a=seam(h.z+.012-.05*(h.y-.10)*step(h.x,0.), atan(h.x,h.y-.09)*.10); s=mix(s,a,body*up); // round the fist, over the knuckles
              vec2 b=seam(h.z-.034-.10*(h.y-.09), h.y); float on=smoothstep(.088,.094,h.x)*step(h.y,.205)*up; s=mix(s,b,on); // along the thumb
              vec2 e=seam(h.z-.074-.022*sin(clamp((h.y-.05)/.2,0.,1.)*3.1416), h.y); e*=body*smoothstep(.02,.05,h.y); if(abs(e.y)>abs(s.y)) s=e; vec2 f=seam(h.y-.128-.35*h.x*h.x-.10*h.x, h.x)*body*smoothstep(.074,.080,h.z); if(abs(f.y)>abs(s.y)) s=f; vec2 q=seam(h.z-.072-.05*(h.y-.09), h.y)*on; if(abs(q.y)>abs(s.y)) s=q; // the panel of the palm, its fold, the inside of the thumb
              vec2 c=seam(h.y-.006, atan(h.x,h.z)*.065); if(abs(c.y)>abs(s.y)) s=c;
              float cr=n3(vec3(h.x*48.,h.y*120.,h.z*48.)+w*3.); float bend=smoothstep(.10,.02,h.y)*smoothstep(-.02,.02,h.y);
              gH=s.y*.0016+.00016*(n3(h*420.)-.5)+.0016*(w2-.5)*.6-.0005*bend*smoothstep(.40,.90,cr); 
              float rub=smoothstep(.56,.86,w*.62+w2*.38+.22*smoothstep(.17,.27,h.y)+.14*smoothstep(.115,.135,h.x)); gS=vec3(s.x,smoothstep(0.,-1.,s.y),rub); }
            float coat(vec3 p){ vec3 d=p-elb; vec3 a=normalize(mix(axU,axF,smoothstep(-.03,.05,dot(d,axF)))); float s=dot(d,a); vec3 o=d-a*s; o+=.006*sin(s*31.+o.yzx*40.); return n3(o*330.+a*s*26.)*.6+n3(o*760.+a*s*60.+7.)*.4; }`)
            .replace('#include <map_fragment>', `#include <map_fragment>
              isGl=step(.5,vInfo.g); vec3 hnd=(hinv*vec4(vRest,1.)).xyz; if(isGl<.5&&(hnd.y>-.085||vViewPosition.z<.24)) discard; // not drawn: the paw inside the glove, and his own shoulder right in front of his eye (a sliver of it hung in the picture at every cross and hook)
              float sh=mix(1.,vInfo.r*2.,mix(.45,1.,isGl)); furH=coat(vRest); vec3 fu=diffuseColor.rgb; float lum=dot(fu,vec3(.35,.5,.15)); fu=mix(fu,vec3(.60,.245,.055)*(.46+1.0*lum),.80); fu*=mix(vec3(.26,.16,.12),vec3(1.),smoothstep(.25,1.,sh))*(1.+.5*max(0.,sh-1.)); { float m1=n3(vRest*17.),m2=n3(vRest*46.+3.); fu*=.62+.62*furH; fu=mix(fu,fu*vec3(.60,.48,.38),smoothstep(.35,.8,m1)*.6); fu*=.84+.32*m2; } vec3 gl=diffuseColor.rgb; float rd=clamp((gl.r-max(gl.g,gl.b))*2.2,0.,1.); leather(hnd); vec3 rL=vec3(.165,.0050,.0062)*(.55+.9*gl.r); rL=mix(rL,vec3(.225,.036,.026),gS.z*.6); rL*=(1.-.62*gS.y)*mix(.72,1.,smoothstep(-.02,.02,hnd.y)); rL=mix(rL,vec3(.42,.25,.13),gS.x*.8); gl=mix(gl*.72,rL,rd); diffuseColor.rgb=mix(fu*lit,gl*.8,isGl);`)
            .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', '{ float L=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)), top=mix(.50,1.05,isGl); outgoingLight*=top*(1.-exp(-L/top))/max(L,1e-4); } gl_FragColor = vec4( outgoingLight, diffuseColor.a );') // close to the lamp the fur keeps its gold and does not go white
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.62+.25*furH, clamp(.52+.24*gS.z+.12*gS.y,.45,.9), isGl);')
            .replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace(/vec3 mapN = texture2D\(\s*normalMap,\s*vUv\s*\)\.xyz \* 2\.0 - 1\.0;/, 'vec2 bn = texture2D(normalMap,vUv).xy*2.-1.; vec3 mapN = vec3(bn*mix(.22,1.,isGl), sqrt(max(.02,1.-dot(bn,bn))));') + `
              { vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); float hx=isGl<.5?dFdx(furH):dFdx(gH)*1600.,hy=isGl<.5?dFdy(furH):dFdy(gH)*1600.; vec3 r1=cross(dy,normal),r2=cross(normal,dx); float dt=dot(dx,r1); vec3 gr=sign(dt)*(hx*r1+hy*r2); normal=normalize(abs(dt)*normal-gr*mix(.0012,.0006,isGl)); }`)
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular*=mix(1.,.55,isGl);')
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
              { float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.); totalEmissiveRadiance+=diffuseColor.rgb*(own+(1.-isGl)*(.10+fr*.16))+heat*isGl*(vec3(1.,.36,.06)*fr*.55+vec3(.35,.03,.0)*.16); }`); };
        m.customProgramCacheKey = () => 'own arms, old leather 4'; m.extensions = { derivatives: true }; const o = new T.SkinnedMesh(g, m); o.name = 'own arm ' + s; o.bind(new T.Skeleton(j.keep.map(a => this.bone[a.replace('.R', '.' + s)]), j.keep.map(a => this.inv[a.replace('.R', '.' + s)].clone())), new T.Matrix4()); o.frustumCulled = false; o.receiveShadow = false; o.userData.part = 'Body'; this.group.add(o); this.meshes.push(o); this.trash.push(g, m); this.arm[s] = { o, pos, nor, b, q, k, t: -1, f: -1 };
      }
    }
    dress(s, t, f) { const a = this.arm[s]; if (Math.abs(a.t - t) < .008 && Math.abs(a.f - f) < .008) return; a.t = t; a.f = f; const { b, q, k } = a, P = a.pos.array, N = a.nor.array, A = this.dT, B = this.dN, F = this.dF, u = .03 / 127 * .35, m = this.nb * 3; for (let i = 0; i < m; i += 3) { P[i] = b[i] + k * u * (A[i] * t + F[i] * f); P[i + 1] = b[i + 1] + u * (A[i + 1] * t + F[i + 1] * f); P[i + 2] = b[i + 2] + u * (A[i + 2] * t + F[i + 2] * f); N[i] = q[i] + k * B[i] * t / 180; N[i + 1] = q[i + 1] + B[i + 1] * t / 180; N[i + 2] = q[i + 2] + B[i + 2] * t / 180; } for (const x of [a.pos, a.nor]) { x.updateRange.offset = 0; x.updateRange.count = m; x.needsUpdate = true; } }
    after() { this.help.update(0); const S = this.help.shapes(); for (const s of 'LR') this.dress(s, this.tight[s], S['Fix_ArmFwd.' + s] || 0); }
    dispose() { for (const x of this.trash) x.dispose(); for (const m of this.meshes) m.skeleton.dispose?.(); }
  }
  window.MittsArms = BoxArms;
})();

/* A pair of old focus mitts: thick curved leather pads with a light spot to hit, a pocket for the hand behind, a wrist strap. Own model and paint, everything calculated.
 *   const kit = new MittKit(renderer); const m = kit.mitt();   stage.add(m.root)
 *   m.root      its middle is the middle of the striking face; +z looks out of the face at the one who hits, +y runs along the fingers
 *   m.dent      0..1.5 how deep the leather gives way right now (also at m.spot) ; m.split(true) torn open ; m.fit(kind) 'hand' | 'glove': how wide pocket and strap are ; m.shadow(true)
 * Metres. One paint for all of them; kit.dispose() gives everything back. */
(() => {
  'use strict';
  const T = THREE, TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const A = .122, B = .142, D = .054, EX = 2.5; // half width, half height, thickness, how square
  const rim = t => { const c = Math.cos(t), s = Math.sin(t), k = Math.pow(Math.pow(Math.abs(c), EX) + Math.pow(Math.abs(s), EX), -1 / EX), w = 1 - .10 * ss(.1, -1, s); return [A * k * c * w, B * k * s]; };
  const bow = (x, y) => .021 * (y / B) * (y / B) + .011 * (x / A) * (x / A); // the edges come forward: a shallow dish
  const DENT = .013;
  /** How far the skin of the face stands out of the middle of the pad at x, y. */
  const face = (x, y) => bow(x, y) + .0035 * (1 - ss(.058, .070, Math.hypot(x, y)));

  function shell(N, rows, open) { // rows: functions t -> [x, y, z, u, v]
    const p = [], uv = [], ix = [], M = rows.length; for (const f of rows) for (let i = 0; i <= N; i++) { const q = f(i / N * (open || TAU)); p.push(q[0], q[1], q[2]); uv.push(q[3], q[4]); }
    for (let j = 0; j < M - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } return { p, uv, ix };
  }
  function geo(parts) {
    const p = [], uv = [], ix = []; for (const s of parts) { const o = p.length / 3; for (const x of s.p) p.push(x); for (const x of s.uv) uv.push(x); for (const i of s.ix) ix.push(i + o); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const n = g.attributes.normal, key = new Map(); for (let i = 0; i < p.length / 3; i++) { const k = p.slice(i * 3, i * 3 + 3).map(v => Math.round(v * 2e4)).join(); (key.get(k) || key.set(k, []).get(k)).push(i); } for (const l of key.values()) if (l.length > 1) { let x = 0, y = 0, z = 0; for (const i of l) { x += n.getX(i); y += n.getY(i); z += n.getZ(i); } const q = 1 / (Math.hypot(x, y, z) || 1); for (const i of l) n.setXYZ(i, x * q, y * q, z * q); } return g;
  }
  // paint: the left half of the picture is the face, the right half leather for all the rest (a strip of cream piping at its foot)
  const fu = (x, y) => [.25 + x / (A * 2.3) * .5, .5 + y / (B * 2.3)], side = (u, v) => [.52 + .46 * u, .10 + .88 * v], PIPE = (u) => [.52 + .46 * u, .04];

  function padGeo() {
    const N = 56, rows = []; for (const r of [.0001, .13, .27, .40, .47, .53, .62, .72, .81, .88, .92]) rows.push(t => { const [x, y] = rim(t); return [x * r, y * r, face(x * r, y * r), ...fu(x * r, y * r)]; });
    // a welt runs round the edge, then the thick side, then the back
    const ed = [[.945, .0035], [.965, .0060], [.985, .0050], [.998, .0010]], pipe = [[1.000, .0005], [1.016, .0022], [1.026, -.0020], [1.018, -.0062], [1.004, -.0072]], sd = [[1.006, -.0072], [1.022, -.018], [1.020, -.034], [1.000, -.046], [.965, -.0525], [.80, -D], [.45, -D], [.0001, -D]];
    const at = (r, z, uvf) => t => { const [x, y] = rim(t); return [x * r, y * r, bow(x * Math.min(1, r), y * Math.min(1, r)) + z, ...uvf(t, x * r, y * r)]; }; const f = shell(N, [...rows, ...ed.map(([r, z]) => at(r, z, (t, x, y) => fu(x, y)))]);
    const p = shell(N, pipe.map(([r, z]) => at(r, z, t => PIPE(t / TAU * 6 % 1)))), s = shell(N, sd.map(([r, z], i) => at(r, z, t => side(Math.abs(t / TAU * 2 - 1), .02 + i * .05)))); return geo([f, p, s]);
  }
  /** The pocket at the back: the hand goes in from below. k: [half width, depth] */
  function cupGeo() {
    const N = 26, rows = [], n = 13, W = .096, H = .104, d = .070; for (let j = 0; j <= n; j++) { const v = Math.sin(j / n * Math.PI / 2) ** 1.0, y = -.052 + v * (H + .062), q = v < .25 ? 1 - .06 * (1 - v / .25) : Math.sqrt(Math.max(0, 1 - Math.pow((v - .25) / .75, 2.4))); rows.push(t => [Math.cos(t) * W * q, y, -D + .012 + bow(Math.cos(t) * W * q, y) * .9 - Math.pow(Math.sin(t), .8) * d * q * (1 - .15 * v) - .012 * Math.min(1, Math.sin(t) * 3), ...side(t / Math.PI, .45 + .5 * v)]); }
    const mouth = [0, 1, 2, 3, 4, 5].map(j => { const a = j / 5 * TAU; return t => { const [x, y, z] = rows[0](t), k = .0042; return [x + Math.cos(t) * k * Math.cos(a), y + k * Math.sin(a), z - Math.sin(t) * k * Math.cos(a), ...PIPE(t / Math.PI)]; }; });
    return geo([shell(N, rows, Math.PI), shell(N, mouth, Math.PI)]);
  }
  /** The strap round the wrist, a flat band with a buckle flap. */
  function strapGeo() {
    const N = 34, cy = -.128, rx = .052, rz = .044, w = .019, th = .0035, sec = [[-w, 0], [-w * .8, th], [w * .8, th], [w, 0], [w * .8, -th * .4], [-w * .8, -th * .4], [-w, 0]], rows = sec.map(([y, o], i) => t => [Math.cos(t) * (rx + o), cy + y, -Math.sin(t) * (rz + o), ...side(t / TAU, .30 + .02 * i)]), flap = [[-.013, 0], [-.012, .005], [.012, .005], [.013, 0]].map(([y, o], i) => t => { const a = .9 + t / Math.PI * 1.35; return [Math.cos(a) * (rx + th + o), cy + y, -Math.sin(a) * (rz + th + o), ...PIPE(t / Math.PI)]; });
    const tongue = [[-.030, -.050], [-.030, -.044], [.030, -.044], [.030, -.050]]; const tg = shell(3, tongue.map(([x]) => t => { const v = t / 1, y = -.096 - .036 * v; return [x * (1 - .1 * v), y, -D + .006 + bow(0, -.1) * (1 - v) + .012 * v, ...side(.4 + x * 3, .3 + .1 * v)]; }), 1); return geo([shell(N, rows), shell(10, flap, Math.PI), tg]);
  }
  /** Two leather bands that hold the mitt on a boxing glove, laid close round it. pts: points of the glove in the space of the mitt. */
  function beltGeo(pts) {
    const C = -.045, band = (way, at, w, a0, a1, n) => { // way 0: round the back from side to side at height `at` ; 1: over the back from the wrist to the top at x = at
      const R = [], prof = new Float32Array(n + 1); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; let m = way ? .088 : .104; for (let k = 0; k < pts.length; k += 3) { const x = pts[k], y = pts[k + 1], z = pts[k + 2] - C, s = way ? x : y; if (z > .02 || Math.abs(s - at) > w + .006) continue; const u = way ? y : x, r = Math.hypot(u, z); if (r > .05 && Math.abs(Math.atan2(-z, u) - a) < .10) m = Math.max(m, r * Math.cos(Math.atan2(-z, u) - a)); } prof[i] = m; }
      for (let q = 0; q < 2; q++) { const p = prof.slice(); for (let i = 1; i < n; i++) prof[i] = Math.max(p[i], (p[i - 1] + p[i + 1]) / 2 * .5 + p[i] * .5); } const sec = [[-w, -.002], [-w, .003], [-w * .82, .0052], [w * .82, .0052], [w, .003], [w, -.002]];
      for (const [d, o] of sec) R.push(t => { const i = clamp(t * n, 0, n), j = Math.min(n - 1, Math.floor(i)), m = prof[j] + (prof[j + 1] - prof[j]) * (i - j) + .003 + o, a = a0 + (a1 - a0) * t, c = Math.cos(a) * m, z = C - Math.sin(a) * m, v = .44 + d / w * .075; return way ? [at + d, c, z, ...side(t, v)] : [c, at + d, z, ...side(t, v)]; }); if (!way) R.reverse(); return shell(n, R, 1); };
    return geo([band(0, .034, .017, .06, Math.PI - .06, 30), band(1, 0, .017, .10, Math.PI - .55, 30)]);
  }
  const RND = (s => () => (s = (s * 16807) % 2147483647) / 2147483647);

  function* paint(aniso) {
    const W = 1024, H = 512, C = document.createElement('canvas'), G = document.createElement('canvas'); C.width = G.width = W; C.height = G.height = H; const c = C.getContext('2d'), g = G.getContext('2d'), rnd = RND(4711);
    // grain: small cells with creases between them, one tile laid again and again
    const n = 128, tile = document.createElement('canvas'), warm = document.createElement('canvas'); tile.width = tile.height = warm.width = warm.height = n; const tc = tile.getContext('2d'), I = tc.createImageData(n, n), J = tc.createImageData(n, n), cells = 26, P = []; for (let i = 0; i < cells * cells; i++) P.push([(i % cells + rnd()) / cells * n, (Math.floor(i / cells) + rnd()) / cells * n, rnd()]);
    for (let y = 0; y < n; y++) { if (y === 64) yield 1; for (let x = 0; x < n; x++) { const cx = Math.floor(x / n * cells), cy = Math.floor(y / n * cells); let a = 1e9, b = 1e9, v = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = P[(cy + j + cells) % cells * cells + (cx + i + cells) % cells]; let dx = Math.abs(q[0] - x), dy = Math.abs(q[1] - y); if (dx > n / 2) dx = n - dx; if (dy > n / 2) dy = n - dy; const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; v = q[2]; } else if (d < b) b = d; } const e = clamp((Math.sqrt(b) - Math.sqrt(a)) / 1.6), h = 105 + 70 * e + 25 * v, o = (y * n + x) * 4; I.data[o] = I.data[o + 1] = I.data[o + 2] = h; I.data[o + 3] = 255; const k = 255 * (1 - e) * .5; J.data[o] = J.data[o + 1] = J.data[o + 2] = 0; J.data[o + 3] = k; } }
    tc.putImageData(I, 0, 0); warm.getContext('2d').putImageData(J, 0, 0); g.fillStyle = g.createPattern(tile, 'repeat'); g.fillRect(0, 0, W, H); yield 1;
    const px = (x, y) => { const [u, v] = fu(x, y); return [u * W, (1 - v) * H]; }, [mx, my] = px(0, 0), sx = px(1, 0)[0] - mx, sy = my - px(0, 1)[1], ell = (k, r) => { k.beginPath(); k.ellipse(mx, my, sx * r, sy * r, 0, 0, TAU); }, edge = (k, r) => { k.beginPath(); for (let i = 0; i <= 90; i++) { const [x, y] = rim(i / 90 * TAU), q = px(x * r, y * r); k[i ? 'lineTo' : 'moveTo'](...q); } k.closePath(); };
    c.fillStyle = '#2b1712'; c.fillRect(0, 0, W, H); { const q = c.createRadialGradient(mx, my, 30, mx, my, 250); q.addColorStop(0, '#4a261b'); q.addColorStop(.7, '#38190f'); q.addColorStop(1, '#5c3322'); c.fillStyle = q; c.fillRect(0, 0, 512, H); }
    // blotches of wear and sweat
    for (let i = 0; i < 170; i++) { const x = rnd() * W, y = rnd() * H, r = 12 + rnd() * 60, q = c.createRadialGradient(x, y, 0, x, y, r), d = rnd() < .5; q.addColorStop(0, d ? 'rgba(12,5,3,.20)' : 'rgba(150,88,54,.13)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); }
    // the light spot
    ell(c, .0705); c.fillStyle = '#7c2a1b'; c.fill(); ell(c, .064); { const q = c.createRadialGradient(mx - 12, my - 16, 6, mx, my, sx * .07); q.addColorStop(0, '#cfae7c'); q.addColorStop(.45, '#e6cf9f'); q.addColorStop(1, '#f0ddb2'); c.fillStyle = q; } c.fill(); c.save(); ell(c, .064); c.clip();
    for (let i = 0; i < 46; i++) { const a = rnd() * TAU, r = Math.pow(rnd(), .8) * sx * .055, x = mx + Math.cos(a) * r, y = my + Math.sin(a) * r, R = 5 + rnd() * 22, q = c.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, rnd() < .55 ? 'rgba(120,52,34,.16)' : 'rgba(70,44,24,.15)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x - R, y - R, R * 2, R * 2); }
    c.restore();
    // the leather has cracked where it bends: fine lines, light on the dark, dark on the light
    const line = (x, y, a, l, w, c1, c2, h) => { c.lineCap = g.lineCap = 'round'; for (const [k, s] of [[c, c1], [g, c2]]) { k.beginPath(); k.moveTo(x, y); let X = x, Y = y, b = a; const m = 5; for (let i = 0; i < m; i++) { b += (((x * 13 + y * 7 + i * 31) % 10) / 10 - .5) * .7; X += Math.cos(b) * l / m; Y += Math.sin(b) * l / m; k.lineTo(X, Y); } k.lineWidth = w; k.strokeStyle = s; k.stroke(); } };
    for (let i = 0; i < 120; i++) { const a = rnd() * TAU, r = .02 + rnd() * .10, [x, y] = px(Math.cos(a) * r, Math.sin(a) * r * 1.15), li = Math.hypot((x - mx) / sx, (y - my) / sy) < .062; line(x, y, a + 1.57 + (rnd() - .5), 8 + rnd() * 26, .7 + rnd(), li ? 'rgba(96,60,34,.34)' : 'rgba(196,132,88,.26)', 'rgba(20,20,20,.55)'); }
    for (let i = 0; i < 90; i++) line(520 + rnd() * 500, rnd() * 430, rnd() * TAU, 10 + rnd() * 34, .8 + rnd(), 'rgba(170,108,70,.22)', 'rgba(20,20,20,.5)');
    yield 1; // rubbed edge, seams with thread
    c.lineWidth = 9; c.strokeStyle = 'rgba(176,112,72,.42)'; edge(c, .965); c.stroke(); g.lineWidth = 12; g.strokeStyle = 'rgba(215,215,215,.8)'; edge(g, .968); g.stroke();
    const seam = (f, col) => { c.setLineDash([]); g.setLineDash([]); g.lineWidth = 6; g.strokeStyle = 'rgba(30,30,30,.9)'; f(g); g.stroke(); c.lineWidth = 6; c.strokeStyle = 'rgba(8,3,2,.6)'; f(c); c.stroke(); for (const [k, s] of [[c, col], [g, 'rgba(235,235,235,1)']]) { k.lineCap = 'butt'; k.setLineDash([8, 4.5]); k.lineWidth = 3; k.strokeStyle = s; f(k); k.stroke(); k.setLineDash([]); } };
    seam(k => edge(k, .895), '#d8b483'); seam(k => ell(k, .0675), '#e9d3a2'); seam(k => { k.beginPath(); k.moveTo(520, 262); k.lineTo(1020, 262); }, '#c49b68'); seam(k => { k.beginPath(); k.moveTo(520, 60); k.lineTo(1020, 60); }, '#c49b68');
    c.fillStyle = c.createPattern(warm, 'repeat'); c.globalAlpha = .55; c.fillRect(0, 0, W, H); c.globalAlpha = 1; // dirt in the creases
    c.fillStyle = '#c99a4e'; c.fillRect(512, H - 38, 512, 38); for (let i = 0; i < 90; i++) { c.fillStyle = rnd() < .5 ? 'rgba(80,44,16,.3)' : 'rgba(255,226,160,.22)'; c.fillRect(512 + rnd() * 512, H - 38 + rnd() * 34, 3 + rnd() * 26, 2 + rnd() * 5); } g.fillStyle = '#909090'; g.fillRect(512, H - 38, 512, 38);
    const tx = (k, s) => { const t = new T.CanvasTexture(k); if (s) t.encoding = T.sRGBEncoding; t.anisotropy = aniso; return t; }; return { map: tx(C, 1), bump: tx(G) };
  }
  /** The tear: dark slit, frayed edges, grey stuffing that swells out. */
  function rip(aniso) {
    const n = 256, C = document.createElement('canvas'); C.width = C.height = n; const c = C.getContext('2d'), rnd = RND(99), L = [], R = [], m = 15; for (let i = 0; i <= m; i++) { const t = i / m, y = 14 + t * (n - 28), w = (4 + 40 * Math.pow(Math.sin(Math.PI * t), 1.2)), x = n / 2 + Math.sin(t * 5 + .5) * 13; L.push([x - w * (.55 + rnd() * .5), y]); R.push([x + w * (.55 + rnd() * .5), y]); } const path = k => { c.beginPath(); L.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0] - k, p[1])); [...R].reverse().forEach(p => c.lineTo(p[0] + k, p[1])); c.closePath(); };
    c.lineJoin = 'round'; path(5); c.fillStyle = '#8b5a38'; c.fill(); path(0); c.fillStyle = '#120806'; c.fill(); c.save(); path(-2); c.clip(); for (let i = 0; i < 150; i++) { const t = .12 + .76 * rnd(), y = 14 + t * (n - 28), w = 34 * Math.sin(Math.PI * t), x = n / 2 + Math.sin(t * 5 + .5) * 13 + (rnd() - .5) * w * 1.15, r = 4 + rnd() * 9, v = 150 + rnd() * 90 | 0, q = c.createRadialGradient(x - r * .3, y - r * .3, 0, x, y, r); q.addColorStop(0, `rgba(${v + 14},${v + 4},${v - 18},.95)`); q.addColorStop(.7, `rgba(${v - 50},${v - 62},${v - 84},.8)`); q.addColorStop(1, 'rgba(60,46,34,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); } c.restore();
    c.strokeStyle = '#e6c894'; c.lineWidth = 1.6; for (let i = 2; i < m - 1; i += 1) for (const [S, d] of [[L, 1], [R, -1]]) if (rnd() < .75) { c.beginPath(); c.moveTo(S[i][0] - d * 3, S[i][1]); c.quadraticCurveTo(S[i][0] + d * 5, S[i][1] + 5 * (rnd() - .5), S[i][0] + d * (7 + rnd() * 10), S[i][1] + 12 * (rnd() - .3)); c.stroke(); }
    const t = new T.CanvasTexture(C); t.encoding = T.sRGBEncoding; t.anisotropy = aniso; const g = new T.PlaneGeometry(.12, .20, 8, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, face(p.getX(i), p.getY(i)) + .0016); g.computeVertexNormals(); return { t, g };
  }

  class MittKit {
    constructor(r, later) { this.r = r; if (!later) for (const _ of this.steps()) void _; }
    /** The work in pieces. */
    *steps() {
      const r = this.r; this.trash = []; const a = Math.min(4, r?.capabilities?.getMaxAnisotropy?.() || 1), k = x => { this.trash.push(x); return x; }; const P = yield* paint(a); yield 1; this.map = k(P.map); this.bump = k(P.bump); this.pad = k(padGeo()); yield 1; this.cup = k(cupGeo()); this.strap = k(strapGeo()); yield 1; const R = rip(a); this.ripT = k(R.t); this.ripG = k(R.g); this.ripM = k(new T.MeshStandardMaterial({ map: this.ripT, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }));
      this.back = k(new T.MeshStandardMaterial({ map: this.map, bumpMap: this.bump, bumpScale: .0011, roughness: .56, side: T.DoubleSide }));
    }
    mitt() {
      const kit = this, dent = { value: 0 }, spot = { value: new T.Vector2() }, mat = new T.MeshStandardMaterial({ map: this.map, bumpMap: this.bump, bumpScale: .0011, roughness: .60 }); this.trash.push(mat); const glow = { value: new T.Color(0, 0, 0) };
      mat.onBeforeCompile = s => { s.uniforms.dent = dent; s.uniforms.spot = spot; s.uniforms.glow = glow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float dent; uniform vec2 spot; varying vec2 vXY; varying float vF;').replace('#include <begin_vertex>', `#include <begin_vertex>
          vXY = position.xy; vF = step(-.004, position.z); { vec2 q = position.xy-spot; float r2 = dot(q,q); float g = exp(-r2*230.); float f = smoothstep(-.05,-.006,position.z); transformed.z += f*(-${DENT}*dent*g + .010*dent*(1.-exp(-r2*60.))*smoothstep(0.,.02,r2)); }`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 glow; varying vec2 vXY; varying float vF;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float r = length(vXY); float a = smoothstep(.0775,.0715,r)*smoothstep(.058,.066,r); totalEmissiveRadiance += glow*(a+.10*smoothstep(.066,.05,r))*vF; }').replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', '{ float L=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); outgoingLight*=.95*(1.-exp(-L/.95))/max(L,1e-4); } gl_FragColor = vec4( outgoingLight, diffuseColor.a );'); }; // close under the lamp the leather keeps its colour
      mat.customProgramCacheKey = () => 'mitt face 2'; const root = new T.Group(), pad = new T.Mesh(this.pad, mat), cup = new T.Mesh(this.cup, this.back), strap = new T.Mesh(this.strap, this.back), rp = new T.Mesh(this.ripG, this.ripM); rp.visible = false; root.add(pad, cup, strap, rp); for (const m of [pad, cup, strap]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; } rp.receiveShadow = true; cup.userData.back = strap.userData.back = true;
      const o = { root, pad, cup, strap, belt: null, holds(pts) { const b = o.belt = new T.Mesh(kit.trash[kit.trash.push(beltGeo(pts)) - 1], kit.back); b.castShadow = b.receiveShadow = true; b.frustumCulled = false; b.visible = false; root.add(b); }, spot: spot.value, glow: glow.value, get dent() { return dent.value; }, set dent(v) { dent.value = v; }, split(v) { rp.visible = !!v; }, fit(k) { const f = FIT[k]; if (o.belt) o.belt.visible = k === 'glove'; cup.scale.set(f.cup[0], f.cup[1], 1); cup.scale.z = f.cup[2]; cup.position.z = -D * (1 - f.cup[2]) * .8; strap.scale.set(f.strap[0], 1, f.strap[1]); strap.position.set(0, f.strap[2], f.strap[3]); } }; o.fit('hand'); return o;
    }
    dispose() { for (const x of this.trash) x.dispose(); this.trash.length = 0; }
  }
  const FIT = { off: { cup: [1, 1, .9], strap: [1, 1, 0, -.082] }, hand: { cup: [1, 1, 1], strap: [1.42, 1.5, -.030, -.104] }, glove: { cup: [1.08, 1.02, 1.5], strap: [1.5, 1.5, .012, -.135] } };
  window.MittKit = Object.assign(MittKit, { A, B, D, DENT, face, rim, FIT });
})();

/* Things of this game: the heavy red bag that swings, the hook on the shelf, dust that flies. All calculated here.
 *   const b = new MittsGear.Bag(); stage.add(b.root); b.push(vx, vz) ; b.update(seconds) ; b.at(y) -> middle of the bag at that height
 *   const d = new MittsGear.Dust(n); d.puff(point, count, speed, direction, colour) ; d.update(seconds, pixels) */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const RND = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const weld = list => { const g = new T.BufferGeometry(), P = [], N = [], U = [], I = []; for (const a of list) { const o = P.length / 3; P.push(...a.attributes.position.array); N.push(...a.attributes.normal.array); U.push(...a.attributes.uv.array); if (a.index) for (const i of a.index.array) I.push(i + o); else for (let i = 0; i < a.attributes.position.count; i++) I.push(i + o); a.dispose(); } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
  class Bag {
    constructor(x = .80, z = -2.05) {
      this.root = new T.Group(); this.root.position.set(x, 4.3, z); this.trash = []; const k = o => { this.trash.push(o); return o; }, R = .205, H = 1.12, top = -2.30, c = document.createElement('canvas'), g = document.createElement('canvas'); this.R = R; this.mid = 4.3 + top - H / 2; c.width = g.width = 512; c.height = g.height = 512; const C = c.getContext('2d'), G = g.getContext('2d'), r = RND(31); // v 0 foot .. 1 top
      const bands = [[0, .10, '#17110f'], [.10, .52, '#8c1410'], [.52, .62, '#d9c9a6'], [.62, .90, '#961711'], [.90, 1, '#17110f']]; for (const [a, b, q] of bands) { C.fillStyle = q; C.fillRect(0, (1 - b) * 512, 512, (b - a) * 512); } G.fillStyle = '#808080'; G.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 150; i++) { const X = r() * 512, W = r() * 512, q = 14 + r() * 60, m = C.createRadialGradient(X, W, 0, X, W, q); m.addColorStop(0, r() < .6 ? 'rgba(20,4,2,.22)' : 'rgba(255,150,110,.09)'); m.addColorStop(1, 'rgba(0,0,0,0)'); C.fillStyle = m; C.fillRect(X - q, W - q, q * 2, q * 2); }
      for (let i = 0; i < 34; i++) { const a = r() * 512, b = 90 + r() * 330, l = 20 + r() * 70; for (const [K, s, w] of [[G, 'rgba(40,40,40,.35)', 5], [C, 'rgba(30,4,2,.22)', 3]]) { K.strokeStyle = s; K.lineWidth = w; K.beginPath(); K.moveTo(a, b); K.quadraticCurveTo(a + l * .5, b + 10 * (r() - .5) * 2, a + l, b + 8 * (r() - .5)); K.stroke(); } } // folds
      for (const a of [.10, .52, .62, .90]) { const y = (1 - a) * 512; G.fillStyle = '#202020'; G.fillRect(0, y - 2, 512, 4); C.fillStyle = 'rgba(10,2,1,.6)'; C.fillRect(0, y - 1.5, 512, 3); C.setLineDash([7, 5]); C.strokeStyle = 'rgba(232,206,160,.75)'; C.lineWidth = 1.6; for (const d of [-6, 6]) { C.beginPath(); C.moveTo(0, y + d); C.lineTo(512, y + d); C.stroke(); } C.setLineDash([]); } C.fillStyle = 'rgba(10,2,1,.55)'; C.fillRect(126, 0, 3, 512); G.fillStyle = '#303030'; G.fillRect(124, 0, 6, 512);
      const tx = (q, s) => { const t = k(new T.CanvasTexture(q)); if (s) t.encoding = T.sRGBEncoding; t.anisotropy = 4; t.wrapS = T.RepeatWrapping; return t; }, prof = [[0, 0], [.10, .002], [.17, .010], [.196, .030], [.204, .07], [.207, .3], [.204, .55], [.207, .8], [.204, 1.05], [.196, 1.09], [.17, 1.11], [.06, 1.115], [0, 1.115]].map(p => new T.Vector2(p[0], p[1])), body = new T.LatheGeometry(prof, 40), u = body.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, body.attributes.position.getY(i) / H); body.translate(0, top - H, 0);
      const m = this.skin = new T.Mesh(k(body), k(new T.MeshStandardMaterial({ map: tx(c, 1), bumpMap: tx(g), bumpScale: .004, roughness: .44 }))); m.castShadow = m.receiveShadow = true; const iron = []; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5, p = V(Math.cos(a) * .185, top, Math.sin(a) * .185), q = V(0, top + .46, 0), n = 9; for (let j = 0; j < n; j++) { const t = new T.TorusBufferGeometry(.019, .0042, 5, 9); t.scale(.62, 1.55, 1); t.rotateY(j % 2 * 1.57 + a); const d = q.clone().sub(p); t.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()))); const e = p.clone().addScaledVector(d, (j + .5) / n); t.translate(e.x, e.y, e.z); iron.push(t); } }
      for (let j = 0; j < 36; j++) { const t = new T.TorusGeometry(.021, .0048, 5, 9); t.scale(.62, 1.55, 1); t.rotateY(j % 2 * 1.57); t.translate(0, top + .47 + .0515 * (j + .5), 0); iron.push(t); } this.chain = new T.Mesh(k(weld(iron)), k(new T.MeshStandardMaterial({ color: 0x4a4038, roughness: .42, metalness: .45 }))); this.root.add(m, this.chain); this.a = { x: 0, z: 0 }; this.w = { x: 0, z: 0 }; this.t = 0; this.len = 2.9;
    }
    /** a blow in metres per second at the middle */
    push(vx, vz) { this.w.x += vz / this.len; this.w.z += -vx / this.len; }
    at(y = this.mid, out = V()) { const l = this.root.position.y - y; return out.set(0, -l, 0).applyEuler(this.root.rotation).add(this.root.position); }
    update(g) { this.t += g; const n = Math.max(1, Math.ceil(g * 120)), h = g / n; for (let i = 0; i < n; i++) for (const q of ['x', 'z']) { this.w[q] += h * (-9.81 / this.len * 1.7 * Math.sin(this.a[q]) - .42 * this.w[q]); this.a[q] += h * this.w[q]; } this.root.rotation.set(this.a.x * -1, 0, this.a.z * -1 + .004 * Math.sin(this.t * 1.2)); }
    dispose() { this.root.parent?.remove(this.root); for (const x of this.trash) x.dispose(); }
  }
  /** An iron hook, screwed to the post of the shelf; its tip is at the origin. */
  class Hook { constructor() { const c = new T.CatmullRomCurve3([[0, .075, -.055], [0, .03, -.052], [0, .012, -.040], [0, .004, -.020], [0, .002, .0], [0, .012, .016], [0, .032, .021]].map(p => V(...p))); this.trash = []; const pl = new T.BoxGeometry(.030, .062, .006); pl.translate(0, .062, -.058); const g = weld([new T.TubeGeometry(c, 20, .0048, 7), pl]), m = new T.MeshStandardMaterial({ color: 0x3a332c, roughness: .4, metalness: .5 }); this.trash.push(g, m); this.root = new T.Mesh(g, m); this.root.castShadow = this.root.receiveShadow = true; } dispose() { this.root.parent?.remove(this.root); for (const x of this.trash) x.dispose(); } }
  class Dust {
    constructor(n = 220) {
      this.n = n; this.i = 0; this.P = new Float32Array(n * 3); this.S = new Float32Array(n * 4); this.p = Array.from({ length: n }, () => ({ l: 0, m: 1, v: V(), g: 0, s: 1, k: 0 })); this.r = RND(77); const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.P, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('s', new T.BufferAttribute(this.S, 4).setUsage(T.DynamicDrawUsage)); // size, alpha, kind, turn
      this.u = { px: { value: 900 }, c: { value: V(1, .80, .52) } }; this.m = new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 s; uniform float px; varying vec4 q; void main(){ q = s; vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; gl_PointSize = s.y < .002 ? 0. : s.x*px*projectionMatrix[1][1]*.5/max(.08,-p.z); }', fragmentShader: 'uniform vec3 c; varying vec4 q; void main(){ vec2 d = gl_PointCoord*2.-1.; float a; vec3 k = c; if(q.z<.5){ float r = length(d+.22*vec2(sin(d.y*4.+q.w*9.),cos(d.x*5.+q.w*7.))); a = smoothstep(1.,.0,r); a *= a*q.y; gl_FragColor = vec4(k*a, a*.45); } else { float z = q.w*6.3; d = mat2(cos(z),-sin(z),sin(z),cos(z))*d; a = step(abs(d.x),.62)*step(abs(d.y),.34)*q.y; k = mix(vec3(.24,.11,.06),vec3(.92,.80,.58),step(1.5,q.z)); gl_FragColor = vec4(k*a,a); } }' }); this.o = new T.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 20;
    }
    /** kind 0 dust, 1 crumbs of dark leather, 2 white stuffing */
    puff(at, n, speed = 1, dir = null, kind = 0, size = 1) { const r = this.r; for (let i = 0; i < n; i++) { const o = this.p[this.i], j = this.i; this.i = (this.i + 1) % this.n; o.m = o.l = (kind ? .5 : .45) + r() * (kind ? .7 : .75); o.v.set(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(speed * (.25 + r())); if (dir) o.v.addScaledVector(dir, speed * (.2 + .8 * r())); o.g = kind ? 5.5 : .25; o.k = kind; o.s = kind ? .008 + .012 * r() : (.05 + .09 * r()) * size; o.a = kind ? 1 : .13 + .15 * r(); this.P.set([at.x + (r() - .5) * .05, at.y + (r() - .5) * .05, at.z + (r() - .5) * .03], j * 3); this.S[j * 4 + 3] = r(); } }
    update(g, px) { this.u.px.value = px; const f = Math.exp(-g * 3.2); for (let i = 0; i < this.n; i++) { const o = this.p[i]; if (o.l > 0) { o.l -= g; if (!o.k) o.v.multiplyScalar(f); else o.v.multiplyScalar(Math.exp(-g * .8)); o.v.y -= o.g * g; this.P[i * 3] += o.v.x * g; this.P[i * 3 + 1] = Math.max(.01, this.P[i * 3 + 1] + o.v.y * g); this.P[i * 3 + 2] += o.v.z * g; } const k = clamp(o.l / o.m); this.S[i * 4] = o.s * (o.k ? 1 : 1.9 - 1.1 * k); this.S[i * 4 + 1] = o.l > 0 ? (o.k ? Math.min(1, k * 3) : o.a * k * Math.min(1, (1 - k) * 9 + .4)) : 0; this.S[i * 4 + 2] = o.k; } this.g.attributes.position.needsUpdate = this.g.attributes.s.needsUpdate = true; }
    clear() { for (const o of this.p) o.l = 0; }
    dispose() { this.o.parent?.remove(this.o); this.g.dispose(); this.m.dispose(); }
  }
  window.MittsGear = { Bag, Hook, Dust };
})();

/* One who holds the mitts: Bruno or Brick on his own two feet. He stands on a spot, steps when he has to, holds each hand where the script wants it and gives way when he is hit.
 *   const m = new MittsMan(body, { glove: true }); stage.add(m.root); each frame: m.update(gameSeconds, realSeconds)
 *   m.at (x, 0, z) and m.face (turn) are where he wants to be; feet follow in steps and never slide.
 *   m.hand[S].go(pose, speed)   pose: { c, n, u, e } middle of the mitt's face, the way it looks, the way the fingers point, the way the elbow points; metres in his own space (his left is +x, he looks to +z)
 *   m.hand[S].path = t => pose in the space of the room, or null ; m.hand[S].kick(v) a blow on the mitt
 *   m.wear(S, mitt | null, seconds)   puts a mitt on that hand, from wherever it is now */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, D = Math.PI / 180, Y = V(0, 1, 0), ONE = V(1, 1, 1);
  const E = (x, y, z) => Q().setFromEuler(new T.Euler(x, y, z, 'YXZ'));
  /** Turn whose z is n and whose y is as near u as it can be. */
  const turn = (n, u) => { const z = n.clone().normalize(), y = u.clone().addScaledVector(z, -u.dot(z)).normalize(), x = V().crossVectors(y, z); return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); };
  // s: +1 his left hand, -1 his right hand
  const POSE = {
    ready: s => ({ c: V(s * .168, 1.245, .36), n: V(-s * .42, .10, 1), u: V(-s * .25, 1, .15), e: V(s * .8, -1, -.35) }),
    flat: s => ({ c: V(s * .095, 1.445, .50), n: V(-s * .27, -.27, 1), u: V(-s * .08, 1, 0), e: V(s * .9, -.85, -.1) }),
    hook: s => ({ c: V(s * .105, 1.47, .46), n: V(-s * .87, -.02, .50), u: V(-s * .02, 1, .10), e: V(s * 1, -.75, -.1) }),
    upper: s => ({ c: V(s * .055, 1.275, .54), n: V(0, -.80, .60), u: V(-s * .72, .42, .56), e: V(s * 1, .05, -.25) }),
    hang: s => ({ c: V(s * .345, .82, .05), n: V(-s * .92, 0, -.38), u: V(-s * .05, -1, .10), e: V(s * .5, 0, -1) }),
    aside: s => ({ c: V(s * .33, 1.16, .20), n: V(-s * .75, .1, .6), u: V(s * .12, 1, .35), e: V(s * .7, -1, -.6) }),
    wide: s => ({ c: V(s * .52, 1.18, .24), n: V(-s * .35, .25, 1), u: V(s * .75, .55, .2), e: V(s * .6, -1, -.4) }),
    hips: s => ({ c: V(s * .25, .985, .13), n: V(-s * .8, .1, -.5), u: V(-s * .55, -.65, .55), e: V(s * 1, .1, -.6) }),
  };
  const REST = .20; // seconds a struck hand stays where the punch met it, before it goes to its next place
  class Hand {
    constructor(m, s) { this.m = m; this.s = s; this.sx = s === 'L' ? 1 : -1; this.c = V(); this.v = V(); this.q = Q(); this.e = V(this.sx, -1, 0); this.to = null; this.k = V(); this.kv = V(); this.w = 15; this.path = null; this.mitt = null; this.pw = 0; this.hits = []; this.go('hang'); this.snap(); }
    go(p, w = 15) { const b = this.hits?.length && this.hits[this.hits.length - 1]; this.next = null; if (b && b.t < REST) { this.next = [p, w]; return this; } /* first the blow has its way */ if (typeof p === 'string') p = POSE[p](this.sx); this.to = { c: p.c, q: p.q || turn(p.n, p.u), e: p.e }; this.w = w; return this; }
    snap() { this.c.copy(this.to.c); this.v.set(0, 0, 0); this.q.copy(this.to.q); this.e.copy(this.to.e); this.k.set(0, 0, 0); this.kv.set(0, 0, 0); this.hits = []; this.next = null; this.pw = 0; }
    kick(v) { this.kv.add(v); }
    /** A punch lands: the mitt flies out along d (room) by amp metres in out seconds, starting this very moment, comes back slowly and a little too far, and tips over by ang round axis. */
    hit(d, amp, axis, ang, out = .075, back = .42, elbow = 0) { this.hits.push({ d, amp, axis, ang, out, back, elbow, t: 0 }); if (this.hits.length > 4) this.hits.shift(); }
    /** Where the blows have it now: metres on p, turn on q. */
    give(g, p, q, el) { if (this.next && !(this.hits.length && this.hits[this.hits.length - 1].t < REST)) this.go(...this.next); for (const h of this.hits) { h.t += g; const u = (h.t - h.out) / h.back, e = u < 0 ? Math.sin(Math.PI / 2 * h.t / h.out) : Math.exp(-3 * u) * Math.cos(2.8 * u) * (1 - ss(.8, 1, u)); h.e = e; p.addScaledVector(h.d, h.amp * e); q.premultiply(Q().setFromAxisAngle(h.axis, h.ang * e)); el.x += this.sx * h.elbow * Math.max(0, e); } this.hits = this.hits.filter(h => h.t < h.out + h.back); }
  }

  /** The trunk of a body as measured rings: how deep a point of the room lies inside chest and belly, whatever way he bends. Made once from the skin. */
  class Trunk {
    constructor(body) {
      this.B = body; this.k = body.scale; const TB = /^(Hips|Spine|Chest|Ribcage|Scapula|Shoulder|Glute)/, I = body.inv, y = n => V().setFromMatrixPosition(I[n].clone().invert()).y; this.yH = y('Hips'); this.yC = y('Chest'); this.y0 = this.yH - .10; this.y1 = y('UpperArm.L') + .02; const NY = this.NY = 24, NA = this.NA = 48, R = this.R = new Float32Array(NY * NA), P = [];
      for (const m of body.meshes) { const g = m.geometry.attributes, J = g.skinIndex, W = g.skinWeight, is = m.skeleton.bones.map(b => TB.test(b.name)); for (let i = 0; i < g.position.count; i++) { let w = 0; if (is[J.getX(i)]) w += W.getX(i); if (is[J.getY(i)]) w += W.getY(i); if (is[J.getZ(i)]) w += W.getZ(i); if (is[J.getW(i)]) w += W.getW(i); const py = g.position.getY(i); if (w > (W.array instanceof Float32Array || W.getX(i) <= 1 && w <= 1.01 ? .62 : 158) && py > this.y0 - .03 && py < this.y1 + .03) P.push(g.position.getX(i), py, g.position.getZ(i)); } }
      const lo = new Float32Array(NY).fill(9), hi = new Float32Array(NY).fill(-9), row = v => clamp(Math.round((v - this.y0) / (this.y1 - this.y0) * (NY - 1)), 0, NY - 1); for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < .08) { const r = row(P[i + 1]); lo[r] = Math.min(lo[r], P[i + 2]); hi[r] = Math.max(hi[r], P[i + 2]); }
      let a = 0, n = 0; for (let r = 0; r < NY; r++) if (hi[r] > lo[r]) { a += (hi[r] + lo[r]) / 2; n++; } this.cz = n ? a / n : 0; for (let i = 0; i < P.length; i += 3) { const x = P[i], z = P[i + 2] - this.cz, c = row(P[i + 1]) * NA + (Math.round((Math.atan2(x, z) / Math.PI / 2 + 1) * NA) % NA); R[c] = Math.max(R[c], Math.hypot(x, z)); }
      for (let q = 0; q < 6; q++) { const S = R.slice(); for (let r = 0; r < NY; r++) for (let j = 0; j < NA; j++) if (!S[r * NA + j]) { let s = 0, c = 0; for (const [dr, dj] of [[0, 1], [0, NA - 1], [1, 0], [-1, 0]]) { const rr = r + dr; if (rr < 0 || rr >= NY) continue; const v = S[rr * NA + (j + dj) % NA]; if (v) { s += v; c++; } } if (c) R[r * NA + j] = s / c; } }
      this.M = { H: new T.Matrix4(), C: new T.Matrix4() }; this.a = V(); this.b = V();
    }
    /** Take the bones as they stand now. */
    read() { const B = this.B; for (const [q, n] of [['H', 'Hips'], ['C', 'Chest']]) this.M[q].multiplyMatrices(B.bone[n].matrixWorld, B.inv[n]).invert(); return this; }
    /** Metres inside (+) or outside (-) ; out: the way out, in the room. */
    depth(p, out) {
      const a = this.a.copy(p).applyMatrix4(this.M.H), b = this.b.copy(p).applyMatrix4(this.M.C), t = ss(this.yH, this.yC, (a.y + b.y) / 2); a.lerp(b, t); const f = (a.y - this.y0) / (this.y1 - this.y0) * (this.NY - 1); if (f < 0 || f > this.NY - 1) return -9; const x = a.x, z = a.z - this.cz, r = Math.hypot(x, z), g = (Math.atan2(x, z) / Math.PI / 2 + 1) * this.NA, NA = this.NA, r0 = Math.floor(f), r1 = Math.min(this.NY - 1, r0 + 1), g0 = Math.floor(g), at = (i, j) => this.R[i * NA + (j % NA)], u = f - r0, v = g - g0, R = (at(r0, g0) * (1 - v) + at(r0, g0 + 1) * v) * (1 - u) + (at(r1, g0) * (1 - v) + at(r1, g0 + 1) * v) * u;
      if (out) { out.set(x / (r || 1), 0, z / (r || 1)); const e = this.B.bone[t > .5 ? 'Chest' : 'Hips'].matrixWorld.elements, i = this.B.inv[t > .5 ? 'Chest' : 'Hips']; out.transformDirection(i).transformDirection(this.B.bone[t > .5 ? 'Chest' : 'Hips'].matrixWorld); void e; } return (R - r) * this.k;
    }
  }
  /** Points round the pad of a mitt, in its own space: front edge, side, back edge. */
  const RIM = (() => { const l = []; for (let i = 0; i < 18; i++) { const [x, y] = MittKit.rim(i / 18 * Math.PI * 2); for (const [k, z] of [[1.02, .002], [1.02, -.03], [.93, -.052]]) l.push(V(x * k, y * k, MittKit.A ? z + .021 * (y / MittKit.B) ** 2 + .011 * (x / MittKit.A) ** 2 : z)); } return l; })();

  // ---------------------------------------------------------------- what this game changes on the two bodies of the cast (their files stay as they are)
  const NOISE = `float mh3( vec3 p ) { p = fract( p * vec3( .1031, .11369, .13787 ) ); p += dot( p, p.yzx + 19.19 ); return fract( ( p.x + p.y ) * p.z ); }
float mn3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( mh3( i ), mh3( i + vec3( 1, 0, 0 ) ), f.x ), mix( mh3( i + vec3( 0, 1, 0 ) ), mh3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( mh3( i + vec3( 0, 0, 1 ) ), mh3( i + vec3( 1, 0, 1 ) ), f.x ), mix( mh3( i + vec3( 0, 1, 1 ) ), mh3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
`, BUMP = k => `{ vec3 dx = dFdx( -vViewPosition ), dy = dFdy( -vViewPosition ), r1 = cross( dy, normal ), r2 = cross( normal, dx ); float dt = dot( dx, r1 ); vec3 gr = sign( dt ) * ( dFdx( coatH ) * r1 + dFdy( coatH ) * r2 ); normal = normalize( abs( dt ) * normal - gr * ${k} ); }`;
  /** Adds to a material of the cast. v: at the end of the vertex work, c: after the colour, r: after the roughness, n: after the relief, s: after the light. */
  const add = (m, key, p) => { const f = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { f?.(sh, r); const on = (w, a, b) => { sh[w] = sh[w].replace(a, () => a + '\n' + b); }; on('vertexShader', '#include <common>', 'varying vec3 vRest; varying vec3 vCoat;\n' + NOISE); on('vertexShader', '#include <begin_vertex>', 'vRest = position; vCoat = vec3( 0. );' + (p.v || '')); on('fragmentShader', '#include <common>', 'varying vec3 vRest; varying vec3 vCoat; float coatH = 0.; bool isCloth = false;\n' + NOISE); on('fragmentShader', '#include <map_fragment>', '//colour'); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', (p.r || '') + '\n#include <lights_physical_fragment>').replace('#include <emissivemap_fragment>', (p.n || '') + '\n#include <emissivemap_fragment>').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (p.c || '')).replace('#include <aomap_fragment>', (p.s || '') + '\n#include <aomap_fragment>'); }; m.customProgramCacheKey = () => 'mitts ' + key; m.extensions = { ...(m.extensions || {}), derivatives: true }; m.needsUpdate = true; };
  /** Bruno: lids in the colour of the fur round his eyes. Brick: lids that close, a mouth pressed shut when he is angry, dark inside when he shouts; short fur with a pale chest and brown patches; shorts of cloth with a trimmed hem. */
  function dress(B) {
    if (B.dressed) return B; B.dressed = true; const by = n => B.meshes.find(m => m.userData.part === n), E = by('Eyes'), C = E.geometry.attributes.color, P = E.geometry.attributes.position, J = E.geometry.attributes.skinIndex, names = E.skeleton.bones.map(b => b.name), put = (i, r, g, b, a = 235) => { C.setXYZW(i, clamp(r, 0, 255) / (C.normalized && T.REVISION > 144 ? 255 : 1), clamp(g, 0, 255) / (C.normalized && T.REVISION > 144 ? 255 : 1), clamp(b, 0, 255) / (C.normalized && T.REVISION > 144 ? 255 : 1), a / (C.normalized && T.REVISION > 144 ? 255 : 1)); };
    add(E.material, 'eyes', { s: '{ float dull = step( .5, castRough ); reflectedLight.directSpecular *= 1. - .95 * dull; reflectedLight.indirectSpecular *= 1. - .95 * dull; }' });
    if (B.id === 'bruno') { B.info.lids = { close: .80, low: .62 }; const I = E.geometry.index.array, K = i => Math.round(P.getX(i) * 2e4) + '_' + Math.round(P.getY(i) * 2e4) + '_' + Math.round(P.getZ(i) * 2e4), side = new Map(), rimOf = new Set(); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = K(I[t + e]), b = K(I[t + (e + 1) % 3]), k = a < b ? a + '|' + b : b + '|' + a; side.set(k, (side.get(k) || 0) + 1); } for (const [k, n] of side) if (n === 1) for (const q of k.split('|')) rimOf.add(q); // the open edges of the lids
      for (let i = 0; i < C.count; i++) { const n = names[J.getX(i)]; if (!/^Lid/.test(n)) continue; const low = /^LidLow/.test(n), edge = low ? P.getY(i) > 2.0425 && rimOf.has(K(i)) : C.getX(i) < 30, y = P.getY(i), k = low ? (y - 2.028) / .028 : (2.092 - y) / .028, cx = Math.abs(Math.abs(P.getX(i)) - .064) / .031, rim = clamp(1.12 - .85 * cx * cx - .85 * Math.pow(1 - k, 2)), f = rim * (1 - .20 * Math.pow(Math.abs(Math.sin(k * 6.6 + .4)), 8)), q = low ? .86 : 1; { const m = clamp((k - .80) / .16), a = f * q, mix = (u, v) => u + (v - u) * m; edge ? put(i, 26, 19, 16) : put(i, mix(46 + 62 * a, 30), mix(37 + 52 * a, 22), mix(31 + 40 * a, 18), 250); }}
    } else {
      B.info.blink = 2.9; const M = B.face.moods; Object.assign(M.anger, { open: 0, pout: 1, smile_L: .05, smile_R: 1.15, droop_L: .5, droop_R: 0 }); Object.assign(M.smile, { open: 0, pout: .45 }); Object.assign(M.surprise, { open: .72, jaw: .62 }); M.startle = { ...M.surprise, open: 0, jaw: 0, pout: .5, open_L: 1, open_R: 1 }; for (const m of Object.values(M)) for (const c in m) { B.face.v[c] ??= 0; B.face.w[c] ??= 0; B.face.to[c] ??= 0; }
      add(by('Body').material, 'fur', {
        v: `{ vec3 p = position; float arm = smoothstep( .30, .44, abs( p.x ) ) * step( .95, p.y ), w = mn3( p * vec3( 13., 9., 13. ) + 3. ); vCoat.x = arm;
 float w2 = mn3( p * vec3( 7., 5., 7. ) + 11. ), wide = .035 + .085 * smoothstep( 1.30, 1.52, p.y ) * smoothstep( 1.74, 1.60, p.y ) + .07 * ( w2 - .45 ); vCoat.y = smoothstep( wide + .06, wide - .03, abs( p.x + .02 + .05 * ( w - .5 ) ) ) * smoothstep( .02, .12, p.z ) * smoothstep( 1.20, 1.38, p.y + .10 * ( w - .5 ) ) * smoothstep( 1.75, 1.66, p.y );
 float b = mn3( p * vec3( 4.2, 4.6, 4.2 ) + vec3( 7.3, 1.2, 4.4 ) ) * .75 + w * .25; vCoat.z = b + .10 * smoothstep( .05, -.12, p.z ) - .5 * vCoat.y - .2 * smoothstep( 1.60, 1.74, p.y ); }`,
        c: `{ vec3 p = mix( vRest, vRest.yxz, step( .5, vCoat.x ) ), q = p * vec3( 300., 46., 300. ); float near = clamp( 2.2 - length( fwidth( p ) ) * 300., 0., 1. ), h1 = mn3( q ), h2 = mn3( p * vec3( 70., 16., 70. ) + 9. ); coatH = ( h1 * .7 * near + h2 * .5 ); float t = ( h1 - .5 ) * .5 * near + ( h2 - .5 ) * .6;
 float pale = smoothstep( .30, .75, vCoat.y + t * .55 ), dark = smoothstep( .54, .64, vCoat.z + t * .20 ); vec3 c = diffuseColor.rgb; float L = dot( c, vec3( .3, .55, .15 ) ); c = mix( c, c * vec3( .56, .44, .38 ), dark * .85 ); c = mix( c, vec3( .62, .50, .40 ) * ( .35 + 2.4 * L ), pale * .62 ); float join = smoothstep( 1.752, 1.62, vRest.y ); coatH *= .25 + .75 * join; if ( vRest.y > .714 && vRest.y < .90 ) discard; diffuseColor.rgb = mix( diffuseColor.rgb * ( 1. + .3 * t ), c * ( 1. + .62 * t ) * 1.06, join ); }`,
        r: 'roughnessFactor = clamp( .74 + .2 * coatH, .6, .98 );', n: BUMP('.0011'), s: '{ float fr = pow( 1. - abs( dot( normalize( vViewPosition ), normal ) ), 3. ); reflectedLight.directDiffuse += reflectedLight.directDiffuse * fr * .35; reflectedLight.directSpecular *= .45; }' });
      add(by('Head').material, 'fur of the head', { c: `{ float far = smoothstep( 1.98, 1.80, vRest.y ) * smoothstep( .16, .04, vRest.z ); if ( far > .01 ) { vec3 p = vRest; float near = clamp( 2.2 - length( fwidth( p ) ) * 300., 0., 1. ), h1 = mn3( p * vec3( 300., 60., 300. ) ), h2 = mn3( p * vec3( 70., 20., 70. ) + 9. ); coatH = ( h1 * .7 * near + h2 * .5 ) * far; diffuseColor.rgb *= 1. + .5 * far * ( ( h1 - .5 ) * .5 * near + ( h2 - .5 ) * .6 ); } }`, n: BUMP('.0006') });
      add(by('Gear').material, 'cloth', {
        v: 'vCoat.x = step( abs( position.x ), .40 ) * step( .60, position.y ) * step( position.y, 1.099 );',
        c: `isCloth = vCoat.x > .5 && ( vRest.y < 1.058 || diffuseColor.r > 2.6 * diffuseColor.g ); if ( isCloth ) { vec3 p = vRest; float near = clamp( 1.5 - length( fwidth( p ) ) * 700., 0., 1. ), w = .5 + .25 * ( sin( ( p.x + p.z ) * 1500. ) + sin( p.y * 1500. ) ), f = mn3( p * vec3( 34., 7., 34. ) ); coatH = w * .25 * near + f * .8; vec3 c = vec3( .150, .012, .026 ) * ( .74 + .5 * f ) * ( 1. - .16 * near * ( 1. - w ) );
 float y = p.y, a = fwidth( y ); float band = smoothstep( .7455 + a, .7455 - a, y ); c = mix( c, vec3( .032, .029, .030 ), band ); float line = smoothstep( .0035 + a, .0035 - a, abs( y - .7300 ) ); c = mix( c, vec3( .50, .33, .12 ), line ); float st = smoothstep( .0011 + a, .0011, abs( y - .7520 ) ) * step( .4, fract( ( atan( abs( p.x ) - .17, p.z ) * .15 ) * 95. ) ); c = mix( c, vec3( .48, .34, .16 ), st * .8 ); c *= mix( .35, 1., smoothstep( .698, .706, y ) ); coatH += band * .8; diffuseColor.rgb = c * ( gl_FrontFacing ? 1. : .22 ); }
 else if ( vRest.y > 1.04 && abs( vRest.x ) > .6 || vRest.y < .34 ) { float g = mn3( vRest * 190. ), l = mn3( vRest * 34. ); coatH = g * .5 + l * .4; diffuseColor.rgb *= .70 + .45 * l; }`,
        r: 'roughnessFactor = isCloth ? .97 : clamp( roughnessFactor * 1.35 + .12 * coatH, .42, .95 );', n: BUMP('.0007'), s: 'reflectedLight.directSpecular *= isCloth ? .10 : .6; reflectedLight.indirectSpecular *= isCloth ? .10 : .7;' });
    }
    C.needsUpdate = true; return B;
  }

  class Man {
    constructor(body, o = {}) {
      this.B = dress(body); this.trunk = new Trunk(body); this.P = new MittsPuppet(body); this.k = body.scale; this.root = this.P.root; this.root.scale.setScalar(this.k); this.at = V(); this.p = V(); this.pv = V(); this.face = 0; this.yaw = 0; this.o = o; this.t = 0; this.name = body.id;
      this.off = o.glove ? { y: .098, z: .148 } : { y: .150, z: .104 }; // from the wrist to the middle of the face: along the fingers, out of the palm
      this.lim = {}; for (const S of 'LR') { const s = S === 'L' ? 1 : -1, l = this.P.limb['Hand.' + S].i; this.lim[S] = [new T.Quaternion().setFromAxisAngle(Y, s > 0 ? Math.PI : 0).multiply(l), s]; }
      this.width = o.width || .17; this.foot = {}; for (const S of 'LR') this.foot[S] = { p: V(), a: 0, from: V(), to: V(), fa: 0, ta: 0, t: 1, d: .3 }; this.hand = { L: new Hand(this, 'L'), R: new Hand(this, 'R') };
      this.body = { yaw: 0, pitch: 0, roll: 0, hip: 0, drop: .02, fwd: 0, side: 0 }; this.sp = {}; for (const k in this.body) this.sp[k] = { x: this.body[k], v: 0, w: 11 }; // wishes and the springs that follow them
      this.fingers = body.fingers; this.inMitt = body.fingers.map(x => x.k === 'Thumb' ? { ...x, f: Q().slerp(x.f, .9) } : { ...x, f: Q().slerp(x.f, .10) }); this.lead = .10; this.stepT = .26; this.breath = 1; this.shake = null; this.give = null; this.nod = 0; this.nodV = 0; this.stand();
    }
    /** Puts him down at once. */
    set(x, z, face = 0) { this.at.set(x, 0, z); this.p.copy(this.at); this.pv.set(0, 0, 0); this.face = this.yaw = face; for (const k in this.body) { this.sp[k].x = this.body[k]; this.sp[k].v = 0; } for (const S of 'LR') { this.hand[S].snap(); this.hand[S].path = null; } this.nod = this.nodV = 0; this.stand(); return this; }
    home(S, out = V()) { const s = S === 'L' ? 1 : -1; return out.set(s * this.width, 0, s * this.lead).applyAxisAngle(Y, this.yaw).add(this.p); }
    stand() { for (const S of 'LR') { const f = this.foot[S]; this.home(S, f.p); f.a = this.yaw + (S === 'L' ? .16 : -.30); f.t = 1; } }
    push(k, v) { this.sp[k].v += v; }
    /** Points of his glove as the mitt on it sees them (for MittKit's bands). */
    glovePoints(S) { const B = this.B, h = B.bone['Hand.' + S], l = this.lim[S][0], f = this.off, o = [], v = V(); this.root.updateMatrixWorld(true); B.refresh(); const I = h.matrixWorld.clone().invert(); for (const m of B.meshes) { const g = m.geometry.attributes, W = g.skinWeight, is = m.skeleton.bones.map(b => /^(Hand|Fingers|Index|Little|Thumb)/.test(b.name) && b.name.endsWith(S)); if (!is.some(x => x)) continue; m.skeleton.update(); for (let i = 0; i < g.position.count; i++) if (is[g.skinIndex.getX(i)]) { v.fromBufferAttribute(g.position, i); m.boneTransform(i, v); v.applyMatrix4(m.matrixWorld).multiplyScalar(1 / (W.getX(i) + W.getY(i) + W.getZ(i) + W.getW(i))).applyMatrix4(I).applyQuaternion(l).multiplyScalar(this.k); o.push(v.x, v.y - f.y, v.z - f.z); } } return o; }
    /** A body point in the room. */
    point(x, y, z, out = V()) { return out.set(x, y, z).applyAxisAngle(Y, this.yaw).add(this.p); }
    eyes(out = V()) { const e = this.B.info.eye; return out.set(e[0], e[1], e[2]).applyMatrix4(new T.Matrix4().multiplyMatrices(this.B.bone.Head.matrixWorld, this.B.inv.Head)); }
    wear(S, mitt, d = 0) { const h = this.hand[S]; h.mitt = mitt; if (!this.o.glove) { this.B.fingers = [...'LR'].flatMap(q => (this.hand[q].mitt ? this.inMitt : this.fingers).filter(x => x.s === q)); this.B.hand[S] = mitt ? 'fist' : 'open'; this.loose = mitt ? null : { S, t: .35 }; } if (mitt) { mitt.fit(this.o.glove ? 'glove' : 'hand'); mitt.on = { h, t: 0, d, p: mitt.root.position.clone(), q: mitt.root.quaternion.clone() }; } }
    steps(g) {
      const F = this.foot, up = F.L.t < 1 || F.R.t < 1, v = this.pv; for (const S of 'LR') { const f = F[S]; if (f.t >= 1) continue; f.t = Math.min(1, f.t + g / f.d); const k = ss(0, 1, f.t); f.p.lerpVectors(f.from, f.to, k); f.p.y = Math.sin(Math.PI * Math.pow(f.t, .85)) * f.h; f.a = f.fa + (f.ta - f.fa) * k; if (f.t >= 1) { f.p.y = 0; this.onstep?.(S, f.h); } }
      if (up) return; let far = 0, S0 = null; const sp = Math.hypot(v.x, v.z); for (const S of 'LR') { const f = F[S], h = this.home(S), d = Math.hypot(h.x + v.x * .10 - f.p.x, h.z + v.z * .10 - f.p.z) + .22 * Math.abs(this.yaw + (S === 'L' ? .16 : -.30) - f.a); if (d > far + (S === this.lastS ? .06 : 0)) { far = d; S0 = S; } }
      if (far > (sp > .4 ? .07 : .105)) { const f = F[S0]; this.lastS = S0; f.from.copy(f.p); this.home(S0, f.to); const d = clamp(this.stepT - sp * .04, .16, .4); f.to.x += v.x * d * 1.25; f.to.z += v.z * d * 1.25; f.fa = f.a; f.ta = this.yaw + (S0 === 'L' ? .16 : -.30) * (sp > .6 ? .5 : 1); f.t = 0; f.d = d; f.h = .035 + .05 * clamp(sp); }
    }
    update(g, dt) {
      this.t += g; if (this.loose && (this.loose.t -= g) < 0) { if (this.B.hand[this.loose.S] === 'open') this.B.hand[this.loose.S] = 'relaxed'; this.loose = null; } const P = this.P, X = P.pose, k = this.k, n = Math.max(1, Math.ceil(g * 200)), h = g / n;
      { const w = this.quick || 7, a = 1 - Math.exp(-g * w); const px = this.p.x, pz = this.p.z; if (this.vmax) { const dx = this.at.x - this.p.x, dz = this.at.z - this.p.z, d = Math.hypot(dx, dz), want = Math.min(this.vmax, d * 5); this.sv = (this.sv || 0) + (want - (this.sv || 0)) * (1 - Math.exp(-g * 7)); if (d > 1e-3) { const m = Math.min(d, this.sv * g); this.p.x += dx / d * m; this.p.z += dz / d * m; } } else { const G = this.give; if (G) { this.p.x += (this.at.x + G.x - this.p.x) * (1 - Math.exp(-g * 13)); this.p.z += (this.at.z + G.z - this.p.z) * (1 - Math.exp(-g * 13)); } else this.p.lerp(this.at, a); this.sv = 0; } if (g > 1e-5) this.pv.set((this.p.x - px) / g, 0, (this.p.z - pz) / g); let d = this.face - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * (1 - Math.exp(-g * (this.turnW || 6))); }
      this.steps(g); for (const q in this.sp) { const s = this.sp[q], w = s.w; for (let i = 0; i < n; i++) { s.v += h * (w * w * (this.body[q] - s.x) - 2 * .62 * w * s.v); s.x += h * s.v; } } for (let i = 0; i < n; i++) { this.nodV += h * (-190 * this.nod - 13 * this.nodV); this.nod += h * this.nodV; }
      const S_ = this.sp, F = this.foot, br = this.breath, b = Math.sin(this.t * 1.85), sway = Math.sin(this.t * 1.3) * .012 * br, inv = (x, y, z) => V(x, y, z).applyAxisAngle(Y, -this.yaw).divideScalar(k); this.root.position.copy(this.p); this.root.rotation.y = this.yaw; this.root.updateMatrixWorld(true); this.B.refresh();
      const loc = p => inv(p.x - this.p.x, p.y - this.p.y, p.z - this.p.z), mid = loc(F.L.p).add(loc(F.R.p)).multiplyScalar(.5), spread = Math.hypot(F.L.p.x - F.R.p.x, F.L.p.z - F.R.p.z), walk = clamp(Math.hypot(this.pv.x, this.pv.z)), swing = F.L.t < 1 ? 1 : F.R.t < 1 ? -1 : 0, up = F.L.t < 1 ? Math.sin(Math.PI * F.L.t) : F.R.t < 1 ? Math.sin(Math.PI * F.R.t) : 0;
      this.bob = (this.bob || 0) + ((up * .018 * walk) - (this.bob || 0)) * (1 - Math.exp(-g * 18)); this.shift = (this.shift || 0) + (-swing * .03 * (.4 + walk) - (this.shift || 0)) * (1 - Math.exp(-g * 12));
      X.hip.set(mid.x * .35 + (S_.side.x + sway + this.shift) / k, P.rp.Hips.y - (S_.drop.x + Math.max(0, spread - .36) * .14 - this.bob) / k - .004 * b * br, mid.z * .35 + S_.fwd.x / k);
      X.hq.copy(E(S_.pitch.x * .25, S_.hip.x + S_.yaw.x * .35, S_.roll.x * .3)); X.cq.copy(E(S_.pitch.x + .012 * b * br, S_.yaw.x, S_.roll.x)); X.nq.copy(E(S_.pitch.x * .35 + this.nod, S_.yaw.x * .25, S_.roll.x * .4));
      for (const S of 'LR') { const f = F[S], q = X['F' + S]; q.p.copy(loc(f.p)); q.p.y += P.rp['Foot.' + S].y; const a = clamp(f.t); q.q.copy(E(f.t < 1 ? .5 * Math.sin(Math.PI * a) * walk * (a < .5 ? 1 : -.7) : 0, f.a - this.yaw, 0)); }
      for (const S of 'LR') {
        const H = this.hand[S], w = H.w; for (let i = 0; i < n; i++) { H.v.x += h * (w * w * (H.to.c.x - H.c.x) - 2 * .82 * w * H.v.x); H.v.y += h * (w * w * (H.to.c.y - H.c.y) - 2 * .82 * w * H.v.y); H.v.z += h * (w * w * (H.to.c.z - H.c.z) - 2 * .82 * w * H.v.z); H.c.addScaledVector(H.v, h); H.kv.addScaledVector(H.k, -620 * h).multiplyScalar(1 - 20 * h); H.k.addScaledVector(H.kv, h); } H.q.slerp(H.to.q, 1 - Math.exp(-g * w * .95)); H.e.lerp(H.to.e, 1 - Math.exp(-g * w));
        const c = H.c.clone(), q = H.q.clone(), e = H.e.clone(); if (this.walkArms) { const a = clamp(this.pv.length() * 1.2) * (this.swingK = (this.swingK || 0) + ((swing || 0) - (this.swingK || 0)) * (1 - Math.exp(-g * 7))) * -H.sx; c.z += a * .17; c.y += Math.abs(a) * .03; } if (this.shake && this.shake.s === S) this.shake.f(c, q, this.t); c.y += .004 * b; c.x += sway * .6;
        // his space -> the room
        c.applyAxisAngle(Y, this.yaw).add(this.p); q.premultiply(Q().setFromAxisAngle(Y, this.yaw)); if (H.path) { const p = H.path(), a = p.w ?? 1; c.lerp(p.c, a); q.slerp(p.q || turn(p.n, p.u), a); if (p.e) e.lerp(p.e.clone().applyAxisAngle(Y, -this.yaw), a); } c.add(H.k); H.give(g, c, q, e); H.wc = c; H.wq = q;
        const off = this.off, wr = c.clone().add(V(0, -off.y, -off.z).applyQuaternion(q)), li = Q().setFromAxisAngle(Y, -this.yaw), p = loc(wr); P.aim[S] = { p, w: 1, pole: e.applyQuaternion(X.cq.clone().invert()), sh: .5, q: li.multiply(q).multiply(this.lim[S][0]) };
      }
      P.write(X); this.keepOut(X); this.B.after(null, null, this.clock = (this.clock || 0) + dt); this.mitts(g);
    }
    /** No mitt goes into his own body: a hand that would press its mitt into chest or belly is led round it. */
    keepOut(X) {
      const P = this.P, B = this.B, K = this.trunk, li = Q().setFromAxisAngle(Y, -this.yaw), yq = Q().setFromAxisAngle(Y, this.yaw), p = V(), o = V(), way = V(), c = V(), q = Q(); let read = false; for (const S of 'LR') {
        const H = this.hand[S]; if (!H.mitt || H.mitt.on?.h !== H || H.free) continue; for (let i = 0; i < 4; i++) {
          if (!read) { B.bone.Hips.updateWorldMatrix(true, false); B.bone.Chest.updateWorldMatrix(true, false); K.read(); read = true; } q.copy(yq).multiply(P.wq['Hand.' + S]).multiply(this.lim[S][0].clone().invert()); c.set(0, this.off.y, this.off.z).applyQuaternion(q).add(p.copy(P.wp['Hand.' + S]).multiplyScalar(this.k).applyQuaternion(yq).add(this.p)); let d = -9;
          for (const r of RIM) { const e = K.depth(p.copy(r).applyQuaternion(q).add(c), o); if (e > d) { d = e; way.copy(o); } } if (d < -.012) break; const a = d + .012; P.aim[S].p.add(way.applyQuaternion(li).multiplyScalar(a * 1.05 / this.k)); P.write(X);
        }
      }
    }
    /** The mitts sit on the hands as they really are now. */
    mitts(g) {
      for (const S of 'LR') { const H = this.hand[S], m = H.mitt, b = this.B.bone['Hand.' + S], p = V(), q = Q(), s = V(); b.matrixWorld.decompose(p, q, s); q.multiply(this.lim[S][0].clone().invert()); H.rq = q; H.rp = p; const c = V(0, this.off.y, this.off.z).applyQuaternion(q).add(p); H.rc = c; if (!m || m.on?.h !== H) continue; const o = m.on; o.t += g; const a = o.d ? ss(0, o.d, o.t) : 1; m.root.position.copy(o.p).lerp(c, a); m.root.quaternion.copy(o.q).slerp(q, a); m.root.updateMatrixWorld(true); }
    }
    dispose() { this.root.parent?.remove(this.root); this.B.dispose(); }
  }
  window.MittsMan = Object.assign(Man, { POSE, turn, E, Trunk, RIM, dress });
})();

/* The mitts (Chapter 1, step fight_prep). The evening before the first fight at the Docks. Coach Bruno holds the focus mitts; then Brick comes in, takes them and wants to scare. The last combination tears a mitt off his hand.
 *   const g = new MittsGame({ renderer, canvas2d, Bruno, Brick, Lion, time, sound, lang, onEnd });   each frame: g.frame(realSeconds); g.draw();   g.press('jab'); g.release('jab'); g.tap(); g.resize(w, h); g.dispose()
 *   Bruno, Brick  bodies from GymCast.load ; Lion: the player's own arms (a BoxArms, or any body that answers to the same names) ; GymRoom.load({ time: 'evening' }) must be done ; sound(name, x): see sound.js
 *   MittsGame.load({ renderer, cast, room, arms }) loads all of that ; MittsGame.make(o, breathe) builds in pieces
 * Played with the fight buttons (pad.js) only: g.press(control), g.release(control). How a mitt is held says which punch it wants: flat and high Jab (the holder's left mitt, on the right of the picture) or Cross (his right mitt, on the left): same side to same side, the straight ones go across the middle, turned in Hook, face down Uppercut. Left and Right get away from a swing on the other side, Duck goes under the wide one, High is the guard against the shove (it holds twice).
 * state: 'intro' | 'run' | 'floor' | 'won' ; stats { hit, clean, close, downs, blocked, punches } */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mixf = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, TAU = Math.PI * 2, Y = V(0, 1, 0);
  const TEXT = { en: { go: 'Tap to play', won: 'Save some for the fight', again: 'Play again' }, he: { go: 'הקישו כדי לשחק', won: 'תשאירו קצת לקרב', again: 'עוד פעם' }, ru: { go: 'Нажми, чтобы играть', won: 'Оставь силы на бой', again: 'Ещё раз' } };
  const PUNCH = { jab: 'L', cross: 'R', hook: 'L', uppercut: 'R' }, isP = c => c in PUNCH;
  /** Which of his hands holds the mitt for a punch, and how. */
  const HOLD = { jab: ['L', 'flat'], cross: ['R', 'flat'], hook: ['L', 'hook'], uppercut: ['R', 'upper'] };
  /** seconds from the button to the mitt; the way the elbow goes, how the shoulders turn */
  const SQ = .11; // how much shorter the glove is while it is pressed into the leather
  const RECOIL = { jab: { m: .108, out: .16, up: .04, tilt: .34, elbow: .9, yaw: 3.0, pitch: -.9, roll: 0, fwd: .45, drop: 0, nod: -1.3 }, cross: { m: .215, out: .20, up: .05, tilt: .42, elbow: 1.3, yaw: 5.6, pitch: -1.5, roll: -.4, fwd: .75, drop: .1, nod: -2.0 }, hook: { m: .105, out: 0, up: 0, tilt: .42, yaw: -1.9, pitch: -.3, roll: 1.5, fwd: .3, drop: .1, nod: -1.0 }, uppercut: { m: .130, out: .05, up: .35, tilt: .36, yaw: 1.6, pitch: -2.4, roll: 0, fwd: .5, drop: -.55, nod: -2.4 } };
  const BLOW = { jab: { oy: .034, ox: -.016, tc: .105, pole: [.75, -1, -.1], turn: -.42, near: 1.07, low: .07, line: .95 }, cross: { oy: .034, ox: .010, tc: .125, pole: [.7, -1, -.1], turn: .62, near: 1.07, low: .07, line: .95 }, hook: { tc: .150, pole: [1, .15, -.35], turn: -.62, near: .80, look: .13 }, uppercut: { tc: .150, pole: [.75, -1, -.3], turn: .45, near: .78 } };
  const EYE = V(0, 1.63, 1.74), LOOK = V(0, 1.41, .2), FOV = 60, /** his gloves at rest, seen from his eye: across, down (as shares of the depth), depth for an arm of size 1; how large the arms are at rest, in the guard, at the blow */ ARM = { x: .194, y: .402, z: 1.42, rest: .46, guard: .60, blow: .80, sh: [-.60, -.15] }, HUT = V(-.31, 1.80, -.505);
  /** how far his wrist may bend when he does not hit (radians); in a punch it is dead straight */ const STIFF = .21;
  /** the other arm is still out there: this punch waits until it is most of the way home, so that no arm goes through the other */ const inWay = (o, c) => o.t + BLOW[c].tc < BLOW[o.k].tc + (o.big ? .16 : .065) + (o.big ? .5 : .30) * .85;
  const bez = (p, t) => { const q = 1 - t; return V().addScaledVector(p[0], q * q * q).addScaledVector(p[1], 3 * q * q * t).addScaledVector(p[2], 3 * q * t * t).addScaledVector(p[3], t * t * t); };

  class MittsGame {
    constructor(o) {
      this.o = o; this.r = o.renderer; this.lang = TEXT[o.lang] ? o.lang : 'en'; this.tx = TEXT[this.lang]; this.snd = o.sound || (() => { }); this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(FOV, 390 / 844, .05, 40); this.real = this.t = this.st = 0; this.state = 'intro'; if (!o.later) for (const _ of this.steps()) void _;
    }
    /** Everything that takes time, in pieces. */
    *steps() {
      const o = this.o, S = this.scene; this.room = new GymRoom(this.r, { time: 'evening' }); yield 1; S.add(this.room.root); this.light = GymRoom.lights(S, 'evening'); this.key0 = this.light.key.intensity; this.fill0 = this.light.fill.intensity; this.hemi0 = this.light.hemi.intensity; if (this.room.bag) this.room.bag.visible = false; yield 1;
      this.kit = new MittKit(this.r, true); yield* this.kit.steps(); yield 1; this.mitt = { L: this.kit.mitt(), R: this.kit.mitt() }; for (const s of 'LR') S.add(this.mitt[s].root); yield 1; this.bag = new MittsGear.Bag(); S.add(this.bag.root); yield 1; this.hook = new MittsGear.Hook(); this.hook.root.position.copy(HUT); S.add(this.hook.root); this.dust = new MittsGear.Dust(); S.add(this.dust.o); yield 1;
      this.bruno = new MittsMan(o.Bruno); S.add(this.bruno.root); yield 1; this.brick = new MittsMan(o.Brick, { glove: true, width: .185 }); S.add(this.brick.root); yield 1; for (const m of [this.bruno, this.brick]) m.onstep = (s, h) => this.snd('step', m === this.brick ? 1 : .5);
      this.rig = new T.Group(); this.rig.add(this.cam); S.add(this.rig); this.arms(); yield 1; this.brick.update(0, 1); yield 1; for (const s of 'LR') { const p = this.brick.glovePoints(s); yield 1; this.mitt[s].holds(p); yield 1; } this.reset();
    }
    arms() {
      const L = this.o.Lion, me = this.me_ = new MittsPuppet(L), R = me.root; R.rotation.y = Math.PI; R.position.set(0, 0, 0); R.visible = !window.__noarms; this.cam.add(R); const l = this.myL = new T.PointLight(0xffd9ae, .32, 1.7, 2); l.position.set(0, .35, .1); this.cam.add(l); if (L.lit) L.lit.value = .46; if (L.fill) L.fill.value = .04;
      // where his knuckles are, seen from the wrist (measured once on the closed glove)
      this.kn = {}; me.aim.L = me.aim.R = null; me.pose.hip.copy(me.rp.Hips); for (const s of 'LR') me.pose['F' + s].p.copy(me.rp['Foot.' + s]); me.write(); L.after(null, null, 0); L.group.updateMatrixWorld(true); for (const s of 'LR') { const a = L.arm?.[s]; if (!a) { this.kn[s] = V(0, .26, 0); continue; } const m = a.o, n = m.geometry.attributes.position.count, v = V(), pts = []; m.skeleton.update(); const inv = L.bone['Hand.' + s].matrixWorld.clone().invert(); for (let i = L.nb; i < n; i += 3) { v.fromBufferAttribute(m.geometry.attributes.position, i); m.boneTransform(i, v); v.applyMatrix4(m.matrixWorld).multiplyScalar(1 / 255); pts.push(v.clone().applyMatrix4(inv)); } let top = -9; for (const p of pts) top = Math.max(top, p.y); const c = V(); let k = 0; for (const p of pts) if (p.y > top - .012) { c.add(p); k++; } c.multiplyScalar(1 / Math.max(1, k)); c.y = top; this.kn[s] = c; } me.kn = this.kn;
    }

    reset() {
      Object.assign(this, { lives: 3, scale: 1, scaleTo: 1, stats: { hit: 0, clean: 0, close: 0, downs: 0, blocked: 0, punches: 0 }, stage: 0, me: { x: 0, y: 0, vx: 0, vy: 0, to: null, at: -9, hold: 0 }, fist: { L: null, R: null }, next: null, guard: 0, guardAt: -9, guards: 0, gd: 0, bump: 0, lit: null, combo: null, rest: null, daze: null, gone: null, dk: 0, want: null, story: false, flying: null, gazeOn: true, taunts: false, again: false, got: 0, hint: null, ring: null, seen: {}, help: 0, down: 0, black: 0, shake: 0, stop: 0, kick: { p: 0, y: 0, r: 0, x: 0, vp: 0, vy: 0, vr: 0, vx: 0 }, forks: [], co: null, ended: false, near_: 0, side: 0, dark: 0, darkTo: 0, armsDown: 1, armsTo: 1, lostT: 9, fade: 0, view: { to: null, k: 0, e: EYE.clone(), l: LOOK.clone(), f: FOV, w: 4 }, zoom: 0, zoomTo: 0, thrown: null, pushed: 0, white: 0, tornOn: false });
      this.dust.clear(); this.bag.a.x = this.bag.a.z = this.bag.w.x = this.bag.w.z = 0; for (const s of 'LR') { this.mitt[s].split(false); this.mitt[s].dent = 0; this.mitt[s].glow.setRGB(0, 0, 0); } this.place(0); this.foe.B.mood('soft', .5);
    }
    /** Everybody where a stage finds them. */
    place(i) {
      const A = this.bruno, B = this.brick, m = this.mitt, late = i >= 4; for (const M of [A, B]) { Object.assign(M.body, { yaw: 0, pitch: 0, roll: 0, hip: 0, drop: .02, fwd: 0, side: 0 }); M.vmax = 0; M.quick = 7; M.turnW = 6; M.walkArms = false; M.shake = null; M.breath = 1; for (const s of 'LR') M.hand[s].path = null; } this.foe = late ? B : A;
      A.root.visible = true; B.root.visible = late; if (late) { for (const s of 'LR') { A.wear(s, null); A.hand[s].go('hips'); B.wear(s, m[s]); B.hand[s].go('ready'); } A.set(-.70, -.20, .42); B.set(0, .10, 0); A.B.mood('stern', .6); this.temper(); } else { for (const s of 'LR') { A.wear(s, m[s]); A.hand[s].go('ready'); } A.set(0, 0, 0); B.set(2.75, -2.7, -.6); A.B.mood('neutral'); }
      this.gazeAt = V().copy(EYE); A.B.look(this.gazeAt, .5); B.B.look(this.gazeAt, .5); this.darkTo = late ? .35 : 0;
    }
    temper(name = 'anger', k = .55) { this.brick.B.mood(name, k, 1.4); }
    go(s) { this.state = s; this.st = 0; }

    // ---------------------------------------------------------------- what the player does
    tap() {
      if (this.state === 'intro') this.start(); else if (this.state === 'won' && this.st > 1.3) { this.reset(); this.start(); }
      else if (this.state === 'floor' && this.st > .7) { this.lives = 3; this.go('run'); this.hint = null; this.call(null); this.snd('up'); this.help = 2; this.co = this.play(this.stage); }
    }
    start() { this.go('run'); this.snd('start'); this.co = this.play(0); }
    press(c) {
      if (c === 'up') this.guard = 1; if (this.state !== 'run') return this.tap(); if (this.ended) return; const m = this.me, w = this.want;
      if (c === 'up') { this.guardAt = this.real; m.to = null; this.snd('slip', 0); } else if (isP(c)) { m.to = null; this.throws(c); } else { m.to = c; m.at = this.real; m.hold = w && w.fight ? .9 : .42; this.guard = 0; this.snd(c === 'down' ? 'duck' : 'slip', c === 'left' ? -1 : 1); }
      if (w) { if (w.on) { w.reply = c; w.at = this.real; } else w.early = c; } this.last = c;
    }
    release(c) { if (c === 'up') this.guard = 0; }
    /** One hand after the other; a press that comes too early waits for its turn. */
    throws(c) { const s = PUNCH[c], f = this.fist[s], o = this.fist[s === 'L' ? 'R' : 'L']; if (f && f.t < .34 || o && inWay(o, c)) { this.next = c; return; } this.next = null; const w = this.want, on = w && w.punch && w.dir === c && !w.done; this.fist[s] = { t: 0, k: c, s, real: this.real, on: on ? this.foe.hand[HOLD[c][0]].mitt : null, hand: on ? this.foe.hand[HOLD[c][0]] : null, w, from: null, big: on && w.final ? 1.5 : 0 }; if (on) w.done = true; this.stats.punches++; this.snd('throwMe', s === 'L' ? -1 : 1); }

    // ---------------------------------------------------------------- helpers for the script
    *wait(s, real) { let t = 0; while (t < s) { t += real ? this.dt : this.g; yield; } }
    *till(f, max = 1e9) { let t = 0; while (!f() && t < max) { t += this.dt; yield; } return f(); }
    fork(g) { this.forks.push(g); return g; }
    call(k) { this.lit = k; }
    *over(d, f, real) { let t = 0; while (t < d) { t += real ? this.dt : this.g; f(clamp(t / d)); yield; } }
    slowly(v) { this.scaleTo = v; }
    /** The camera of the story: from e to l, fov f; null: back into his head. */
    see(e, l, f = 50, w = 3.2) { this.view.to = e ? { e, l, f } : null; this.view.w = w; }
    ready(foe = this.foe, w = 12) { for (const s of 'LR') foe.hand[s].go('ready', w); }

    // ---------------------------------------------------------------- the story
    *play(from) {
      this.want = null; this.hint = null; this.lit = null; this.combo = null; this.rest = this.daze = this.gone = null; this.ring = null; this.guards = 0; this.scaleTo = 1; this.near_ = 0; this.lookTo = 0; this.see(null); this.armsTo = 0; if (from || this.stats.downs) this.place(from);
      const S = [() => this.singles(), () => this.rows(), () => this.swings(), () => this.enters(), () => this.fight(0), () => this.fight(1), () => this.taunt(), () => this.five(), () => this.after()]; for (let i = from; i < S.length; i++) { this.stage = i; yield* S[i](); if (this.state !== 'run') return; }
    }
    /** The thread of light from the ring to its button: until he has done it twice, and again after a mistake. */
    glows(c, always) { return always || this.help > 0 || (this.seen[c] || 0) < 2; }
    /** One punch into the mitt. o: win seconds to answer, load seconds until the mitt stands, soft: a mistake costs only time */
    *ask(c, o = {}) {
      const foe = this.foe, [S, how] = HOLD[c], H = foe.hand[S], O = foe.hand[S === 'L' ? 'R' : 'L'], load = o.load ?? .26, brick = foe === this.brick; for (let go = 0; ; go++) {
        const win = (o.win ?? 2.2) * this.ease * (go ? 1.15 : 1), w = this.want = { dir: c, on: false, punch: true, final: o.final }; H.go(how, brick ? 24 : 19); if (O.to.how !== 'ready') O.go('ready', 13); foe.body.yaw = (S === 'L' ? -1 : 1) * (how === 'flat' ? .20 : how === 'hook' ? .10 : .26); foe.body.pitch = how === 'upper' ? .16 : .03; foe.body.drop = how === 'upper' ? .07 : .02; this.snd('raise', S === 'L' ? 1 : -1); yield* this.wait(load); w.on = true; this.ring = { S, c, t0: this.real, win, k: 0, m: H.mitt }; if (w.early === c) w.reply = c; this.call(c); this.stops = 0;
        let t = 0; while (t < win) { t += this.dt; this.ring && (this.ring.k = t / win); if (this.combo) this.combo.left = 1 - t / win; if (w.reply === c) break; if (w.reply) { this.air(foe, w.reply); w.reply = null; this.help = Math.max(this.help, 2); this.call(c); } if (o.final && t > .12) this.slowly(.5); yield; }
        if (w.reply === c) { w.q = clamp(1.12 - t / win * 1.5, .12, 1); if (this.next === c) { /* waits for its hand */ } if (o.then) this.lookAhead = o.then; const f0 = this.real; yield* this.till(() => w.landed || this.real - f0 > .8); this.ring = null; if (!w.landed) { if (this.real - f0 > .8 && go > 3) w.landed = true; else continue; } this.call(null); this.seen[c] = (this.seen[c] || 0) + 1; this.help = Math.max(0, this.help - 1); if (!o.keep) this.want = null; this.scaleTo = 1; return true; }
        this.ring = null; this.want = null; this.call(null); this.help = 3; this.scaleTo = 1; if (o.fails) return false; yield* this.waits(foe);
      }
    }
    /** Nothing came: he lowers the mitt, looks, and offers it again. */
    *waits(foe) { this.ready(foe); if (foe === this.bruno) { foe.B.mood('surprise', .5); yield* this.wait(.30); foe.B.mood('neutral'); } else { this.temper('smile', .9); this.snd('laugh', .6); yield* this.wait(.40); this.temper(); } }
    /** The wrong one: a shake of the head. */
    air(foe) { this.stats.close += 0; foe.no = this.real; this.snd('no'); }
    *row(list, o = {}) { const a = o.from || 0; this.combo = o.icons === false ? null : { list, at: a, t0: this.real, end: 0, left: 1 }; const C = this.combo; for (let i = a; i < list.length; i++) { this.rest = list.slice(i + 1); const last = o.last && i === list.length - 1, ok = yield* this.ask(list[i], { load: i > a ? .13 : .26, ...o, final: last }); if (!ok) { if (C) { C.lost = true; C.end = this.real; } return false; } this.got = i + 1; if (C) C.at = i + 1; if (!last) yield* this.wait(.05); } this.rest = null; if (C) C.end = this.real; return true; }
    *nod(foe = this.foe, big = 1) { foe.nodV += 4.2 * big; foe.B.mood('smile', .8 * big); this.snd('good'); yield* this.wait(.36); }

    /** Bruno, one punch at a time. */
    *singles() { const b = this.bruno; yield* this.wait(.35); b.B.look(this.gazeAt, .5); for (const c of ['jab', 'cross', 'hook', 'uppercut']) { yield* this.ask(c, { win: 2.4, lit: true }); this.ready(b, 11); yield* this.wait(.26); } yield* this.nod(b); }
    *rows() { const b = this.bruno; b.B.mood('neutral'); yield* this.row(['jab', 'cross'], { win: 2.2 }); this.ready(b); yield* this.wait(.35); yield* this.row(['jab', 'hook', 'uppercut'], { win: 2.1 }); this.ready(b); yield* this.nod(b, .7); }
    /** Now they come back: from the side, and the wide one. */
    *swings() { const b = this.bruno; b.B.mood('stern', .55); yield* this.wait(.15); yield* this.swing({ k: 'l', load: .62, win: 1.5 }); if (this.state !== 'run') return; yield* this.swing({ k: 'over', load: .70, win: 1.5 }); if (this.state !== 'run') return; yield* this.wait(.1); yield* this.row(['jab', 'cross', 'hook'], { win: 1.9 }); this.ready(b); yield* this.nod(b); yield* this.wait(.15); }

    /** One swing at the head. k: 'l' | 'r' the side of the picture it comes from, 'over' the wide one, 'shove' straight at the face */
    *swing(o) {
      const foe = this.foe, brick = foe === this.brick, k = o.k, S = k === 'l' ? 'R' : k === 'r' ? 'L' : k === 'over' ? (o.s === 'l' ? 'R' : 'L') : 'R', H = foe.hand[S], s = H.sx, dir = { l: 'right', r: 'left', over: 'down', shove: 'up' }[k], more = o.win * this.ease, w = this.want = { dir, on: false, fight: true, S }, key = 'a' + k, first = !this.seen[key]; this.side = k === 'l' ? -1 : k === 'r' ? 1 : 0; this.ring = null; this.ready(foe, 13); const z0 = foe.at.z, b = foe.body, o_ = foe.hand[S === 'L' ? 'R' : 'L'], q_ = MittsMan.POSE.ready(o_.sx); q_.c.add(V(o_.sx * .03, -.085, .045)); o_.go(q_, 13); /* the other hand goes low, clear of his jowls */ this.snd('wind', o.load);
      const COCK = { l: { c: V(s * .345, 1.48, .02), n: V(-s * .45, .05, 1), u: V(s * .15, 1, -.15), e: V(s * 1, -.35, -.8) }, over: { c: V(s * .37, 1.55, .24), n: V(-s * .42, -.05, .9), u: V(s * .22, 1, .05), e: V(s * .25, -1, .05) }, shove: { c: V(s * .09, 1.31, .24), n: V(0, .02, 1), u: V(0, 1, 0), e: V(s * 1, -.7, -.7) } }; COCK.r = COCK.l;
      if (brick && !o.show) { const c = COCK[k], q = MittsMan.POSE.ready(s); H.go({ c: q.c.clone().lerp(c.c, k === 'over' ? .55 : .42), n: q.n.clone().lerp(c.n, .5), u: q.u.clone().lerp(c.u, .5), e: c.e }, 12); } else H.go(COCK[k], 12); b.yaw = s * (k === 'shove' ? .30 : .58); b.roll = -s * (k === 'over' ? .05 : .13); b.drop = .06; b.pitch = k === 'shove' ? -.05 : .06; b.fwd = -.05;
      yield* this.over(o.load, t => { if (t > .3) { w.on = true; if (w.early && !w.reply) { if (w.early === dir) w.reply = dir; w.early = null; } } if (t > .55) this.slowly(.55); this.near_ = .1 * t; });
      // it comes
      this.lookTo = k === 'shove' ? 0 : s * (k === 'over' ? .05 : .125); this.snd('throw', brick ? 1 : .7); this.scaleTo = this.scale = 1; const P0 = H.wc.clone(), n0 = V(0, 0, 1).applyQuaternion(H.wq), u0 = V(0, 1, 0).applyQuaternion(H.wq), HE = V(EYE.x, EYE.y - .05, EYE.z), P = k === 'over' ? [P0, V(s * .37, 1.56, .76), V(s * .29, 1.76, 1.02), V(-s * .06, 1.92, 1.00)] : k === 'shove' ? [P0, V(s * .12, 1.27, .98), V(s * .04, 1.40, 1.22), HE.clone().add(V(0, -.02, -.17))] : [P0, V(s * .33, 1.52, .56), V(s * .17, 1.58, 1.10), HE.clone().add(V(s * .05, 0, -.19))]; const p = { u: 0, back: 0 }, f0 = foe.p.clone(); P[0] = P0.clone();
      const n1 = k === 'over' ? V(-s * .62, -.30, .72) : k === 'shove' ? V(0, 0, 1) : V(-s * .75, 0, .75), u1 = k === 'over' ? V(-s * .30, .55, .78) : k === 'shove' ? V(0, 1, .05) : V(0, .8, .55); H.path = () => { const q = ss(.05, .6, p.u); P[0].copy(P0).add(foe.p).sub(f0); P[0].z = Math.min(P[0].z, P0.z + .34); const c = bez(P, p.u); if (p.off) c.add(p.off); return { c, n: n0.clone().lerp(n1, q), u: u0.clone().lerp(u1, q), e: k === 'shove' ? V(s * 1, -.8, 0) : k === 'over' ? V(s * .10, -1, .30) : V(s * 1, -.1, -.3), w: 1 - p.back }; };
      foe.quick = 12; foe.at.z = z0 + (k === 'over' ? .13 : brick ? .44 : .36); b.yaw = -s * (k === 'shove' ? .45 : .55); b.fwd = .10; b.roll = s * (k === 'over' ? .13 : .08); if (k === 'over') { b.drop = .02; b.fwd = .02; b.yaw = -s * .40; } b.pitch = k === 'shove' ? -.02 : k === 'over' ? .04 : .16;
      yield* this.over(.12, t => { p.u = .40 * t * t; this.near_ = .1 + .2 * t; }); let t = 0; const good = c => c === dir || k === 'shove' && (c === 'left' || c === 'right'); let ok = good(w.reply), held = !ok && this.guard > 0 && w.reply === 'up' && this.real - this.guardAt > .28;
      if (held) yield* this.wait(.04); else if (!ok) { this.snd('slow'); this.slowly(.12); while (t < more) { t += this.dt; const q = t / more; p.u = .40 + .22 * q; this.near_ = .3 + .3 * q; w.left = 1 - q; if (w.reply && !good(w.reply)) { if (w.reply === 'up' && this.real - w.at > .10) { held = true; break; } if (w.reply !== 'up') w.reply = null; } if (good(w.reply)) { ok = true; break; } yield; } }
      this.hint = null; this.want = null; this.call(null); if (ok) { this.seen[key] = (this.seen[key] || 0) + 1; this.again = false; this.guards = 0; this.gone = { dir: w.reply, t0: this.real }; }
      this.lookTo = 0; const back = d => { const q0 = p.back; this.fork(this.over(d, q => { p.back = q0 + (1 - q0) * ss(0, 1, q); if (q >= 1 && H.path) { H.path = null; } })); H.go('ready', 10); o_.go('ready', 9); foe.at.z = z0; foe.quick = 6; Object.assign(b, { yaw: 0, roll: 0, fwd: 0, pitch: .03, drop: .02 }); };
      if (ok && k === 'shove' && w.reply === 'up' || held && ++this.guards <= 2) { // it lands on his gloves and pushes him back
        const u0 = p.u; this.scaleTo = this.scale = 1; const c1 = bez(P, 1), G = V(0, 1.47, EYE.z - .70), at = q => { this.gloveFront(G); p.off.copy(G).sub(c1).multiplyScalar(q); }; p.off = V(); yield* this.till(() => this.gd > .8, .12); yield* this.over(.06, q => { p.u = mixf(u0, 1, q); at(q); }, true); this.met = { G: G.clone(), H, at: this.real }; H.mitt && (H.mitt.dent = .8); this.bump = 1; this.pv = 2.6; this.stop = .05; this.shake = .8; this.kick.vp -= 2.2; this.kick.vr += (this.side || 1) * 1.1; this.snd('block'); this.dust.puff(G.clone().add(V(0, 0, .02)), 16, .9, V(0, .4, 0)); navigator.vibrate?.(35);
        if (ok) { this.stats.clean++; } else this.stats.blocked++; H.kick(V(0, .1, -1.6)); foe.push('fwd', -.5); if (brick) this.temper('anger', .8); yield* this.over(.12, () => at(1), true); back(.32); yield* this.wait(.42);
      } else if (ok) {
        const close = t > more * .68; this.stats.clean++; if (close) { this.stats.close++; this.snd('close'); } this.me.hold = .5; this.me.at = this.real; const u0 = p.u; this.snd('past', this.side); this.slowly(close ? .32 : .45); p.off = V(); yield* this.over(.18, q => { p.u = mixf(u0, 1, q); if (this.side) p.off.x = this.me.x * .42 * ss(0, .7, q); this.near_ = .6 * Math.sin(q * 2.6); }, true); this.scaleTo = 1; this.near_ = 0; foe.push('yaw', -s * 2.4); foe.push('roll', s * 1.2); this.kick.vr += -(this.side || 0) * .7; if (brick) this.temper('startle', .7); yield* this.wait(.10); back(.36); yield* this.counter(S); yield* this.wait(.06); if (brick) this.temper();
      } else { const u0 = p.u; this.scaleTo = this.scale = 1; const end = k === 'over' ? .74 : .97, low = k === 'over' ? HE.clone().add(V(s * .06, .03, -.19)).sub(bez(P, end)) : null; if (low) p.off = V(); yield* this.over(.07, q => { p.u = mixf(u0, end, q); if (low) p.off.copy(low).multiplyScalar(q); this.near_ = .6 + .6 * q; }, true); this.near_ = 0; this.struck(this.side || (k === 'over' ? s : 0)); yield* this.wait(.16); back(.4); yield* this.wait(.55); }
    }
    struck(side) {
      this.again = true; this.guards = 0; this.stats.hit++; const brick = this.foe === this.brick; if (brick || this.lives > 1) this.lives--; this.black = 1; this.shake = 1.1; this.lostT = 0; this.help = Math.max(this.help, 1); const K = this.kick; K.vr += -side * 5; K.vp -= side ? 2.5 : 5.5; K.vx += -side * 3.4; this.pv = 3.4; this.me.to = null; this.snd('struck'); this.stop = .07; navigator.vibrate?.([50, 30, 50]); this.dust.puff(this.cam.localToWorld(V(-side * .06, 0, -.35)), 8, .7);
      if (brick) { this.temper('smile', 1); this.snd('laugh', 1); this.fork(function* () { yield* this.wait(1.3); if (this.foe === brick) this.temper(); }.call(this)); } else { this.foe.B.mood('surprise', .8); this.fork(function* () { yield* this.wait(.9); this.foe.B.mood('soft', .7); }.call(this)); }
      if (this.lives <= 0) { this.stats.downs++; this.go('floor'); this.snd('fall'); this.want = null; this.ring = null; this.co = this.stands(); }
    }
    /** The foremost point of the two raised gloves, for a mitt that comes straight on (its middle a little in front of the leather it presses). */
    gloveFront(out) { const L = this.o.Lion; let z = 9; for (const s of 'LR') { const a = L.arm?.[s]; if (!a) { z = Math.min(z, L.bone['Hand.' + s].getWorldPosition(V()).z - .09); continue; } const m = a.o, n = m.geometry.attributes.position.count, v = V(); m.skeleton.update(); for (let i = L.nb; i < n; i += 9) { v.fromBufferAttribute(m.geometry.attributes.position, i); m.boneTransform(i, v); v.applyMatrix4(m.matrixWorld).multiplyScalar(1 / 255); if (Math.abs(v.y - out.y) < .13 && Math.abs(v.x) < .13) z = Math.min(z, v.z); } } out.z = z < 9 ? z + .006 : out.z; return out; }
    /** He is on one knee; the other stands over him and waits. */
    *stands() {
      const f = this.foe, brick = f === this.brick; this.call(null); this.combo = null; this.scaleTo = 1; this.near_ = 0; yield* this.wait(.55); for (const s of 'LR') { f.hand[s].path = null; f.hand[s].go(brick ? 'wide' : 'aside', 7); } f.at.z = .10; f.quick = 5; Object.assign(f.body, { yaw: 0, roll: 0, fwd: .05, pitch: .20, drop: .02 }); if (!brick) f.B.mood('soft', 1); for (; ;) { if (brick) { this.temper('smile', 1); this.snd('laugh', .7); } yield* this.wait(1.2); f.body.roll = .08; yield* this.wait(1.2); f.body.roll = -.06; }
    }

    // ---------------------------------------------------------------- Brick
    /** The light in the door goes out: somebody fills it. */
    *enters() {
      const A = this.bruno, B = this.brick, m = this.mitt, D = V(2.72, 0, -2.62); this.story = true; this.call(null); this.armsTo = 1; A.wear('L', m.R); A.wear('R', m.L); /* alike to the eye; each has its bands made for one of Brick's gloves, and he takes them crosswise */ this.ready(A, 6); this.snd('shadow'); this.darkTo = 1; B.root.visible = true; B.walkArms = true; for (const s of 'LR') { B.wear(s, null); B.hand[s].go('hang'); } B.set(D.x, D.z, -.62); this.temper('anger', .5); A.B.mood('surprise', .55); A.B.look(V(2.5, 1.6, -2.4), .8); yield* this.wait(.45); A.face = .45;
      this.see(V(-.05, 1.60, 1.62), V(2.35, 1.42, -2.4), 46, 4.2); yield* this.wait(.75); this.snd('growl'); const F = () => { if (!this.view.to || this.view.to.fix) return; const p = B.p; this.view.to.l = V(p.x * .92, 1.40, p.z); }, stop = { on: true }; this.fork(function* () { while (stop.on) { F(); yield; } }());
      B.vmax = 1.75; B.at.set(1.75, 0, -.95); B.face = -.75; yield* this.till(() => B.p.distanceTo(B.at) < .35, 3); B.at.set(.40, 0, .02); B.face = -1.05; B.B.look(this.gazeAt, .8); yield* this.till(() => B.p.x < 1.0, 2); A.B.look(this.gazeAt, .35); this.see(V(.16, 1.55, 1.95), V(.16, 1.36, 0), 60, 4.5); stop.on = false; B.body.roll = .16; B.body.yaw = .5; yield* this.till(() => B.p.x < .66, 2);
      // the shoulder
      this.snd('bump'); this.shake = .6; A.quick = 7; A.at.set(-.50, 0, -.10); this.see(V(-.06, 1.56, 2.36), V(-.07, 1.37, 0), 60, 4); A.push('roll', 2.2); A.push('yaw', -2.5); A.nodV -= 2; A.B.mood('surprise', .8); this.dust.puff(V(.2, 1.3, .1), 14, .8); B.push('fwd', .6); yield* this.wait(.26); A.B.look(B.eyes(), .7);
      // side by side, both faces to us: Bruno still holds the mitts in front of him, two jerks and Brick has them
      B.walkArms = false; B.quick = 6; B.vmax = 0; B.at.set(.34, 0, .02); B.body.roll = .04; B.body.yaw = -.12; B.face = -.72; B.turnW = 9; A.face = .62; B.B.look(A.eyes(), .55); this.temper('anger', 1);
      const give = { L: V(.10, 1.20, .37), R: V(-.13, 1.13, .35) }; for (const s of 'LR') { const q = s === 'L' ? 1 : -1; A.hand[s].go({ c: give[s], n: V(-q * .15, .1, 1), u: V(-q * .2, 1, .15), e: V(q * .7, -1, -.3) }, 12); B.hand[s].go({ c: V(q * .20, 1.20, .30), n: V(-q * .4, .1, 1), u: V(0, 1, .1), e: V(q * .8, -1, -.3) }, 12); } yield* this.wait(.30);
      for (const [s, t] of [['R', 'L'], ['L', 'R']]) { // his near hand first, each out of the paw that is nearer to it
        const h = B.hand[s], q = h.sx, from = A.hand[t], M = m[s], w = { k: 0 }; h.path = () => { const c = from.wc.clone().add(V(.10, .02, .07)); return { c, n: V(.35, .05, 1), u: V(-.1, 1, .1), e: V(q * .6, -1, -.2), w: w.k }; }; yield* this.over(.15, k => { w.k = .86 * ss(0, 1, k); });
        A.wear(t, null); B.wear(s, M, .13); this.snd('strap'); this.shake = .22; A.nodV += 2; A.push('yaw', 1.6); A.push('fwd', .35); from.kv.add(V(.5, -.1, .3)); this.dust.puff(from.wc, 6, .6); B.push('yaw', 3.2); B.push('roll', -1.1); h.go({ c: V(q * .20, 1.25, .34), n: V(-q * .3, .1, 1), u: V(0, 1, .1), e: V(q * .8, -1, -.2) }, 16); this.fork(this.over(.16, k => { w.k = .86 * (1 - ss(0, 1, k)); if (k >= 1) h.path = null; })); yield* this.wait(.17); from.go('aside', 8); yield* this.wait(.05); }
      B.turnW = 6; B.B.look(this.gazeAt, .5); A.B.mood('stern', .8); yield* this.wait(.12);
      B.body.roll = B.body.yaw = 0; B.face = 0; B.quick = 5; B.at.set(0, 0, .10); A.face = .42; A.at.set(-.70, 0, -.20); for (const s of 'LR') A.hand[s].go('hips', 5); this.foe = B; this.see(null); A.B.look(this.gazeAt, .5); this.darkTo = .35; yield* this.till(() => Math.abs(B.yaw) < .22 && B.p.x < .09, .9);
      for (const x of [.13, .062]) { for (const s of 'LR') { const q = B.hand[s].sx; B.hand[s].go({ c: V(q * (x === .13 ? .24 : x), 1.30, .42), n: V(-q, 0, .12), u: V(0, 1, .25), e: V(q, -.7, -.1) }, x === .13 ? 14 : 30); } yield* this.wait(x === .13 ? .22 : .085); } this.snd('pop', { q: 1, c: 'clap', big: .4, brick: true }); m.L.dent = m.R.dent = .8; this.dust.puff(V(0, 1.32, .55), 22, 1.1); this.shake = .5; this.temper('anger', 1); B.nodV += 2; this.armsTo = 0; yield* this.wait(.34); this.story = false; this.ready(B, 11); A.nodV += 3; A.B.mood('soft', .5); yield* this.wait(.25); this.temper(); this.lives = 3;
    }
    /** He shows a mitt, but not quite: half way up, no ring, his eye on the glove. Then it is gone, and comes up in earnest. */
    *fake(c, o = {}) {
      const foe = this.foe, [S, how] = HOLD[c], H = foe.hand[S], s = H.sx, q = MittsMan.POSE[how](s), w = this.want = { dir: null, on: true, fake: true }; q.c.add(V(s * .02, -.055, -.13)); q.n.add(V(-s * .35, .25, 0)); H.go(q, 17); foe.body.yaw = s * .22; foe.body.pitch = -.05; this.temper('smile', .6); this.snd('raise', -s * .5); yield* this.wait(.34); const wait = .20 + .16 * this.ease; let t = 0; while (t < wait && !w.fooled && !w.reply) { t += this.g; H.to.c.y = q.c.y + .008 * Math.sin(this.t * 30); yield; }
      H.go({ c: V(s * .40, 1.20, .02), n: V(-s * .6, .3, 1), u: V(s * .2, 1, .1), e: V(s, -.8, -.7) }, 26); this.snd('yank'); if (isP(w.reply)) { this.temper('smile', 1); this.snd('laugh', .9); foe.nodV -= 3; this.pv = -1.6; this.help = Math.max(this.help, 1); yield* this.wait(.75); } else { this.stats.close++; yield* this.wait(.22); } this.want = null; this.temper(); yield* this.ask(c, { win: 1.7, load: .20, ...o });
    }
    *fight(i) {
      const X = [
        [['ask', 'cross', { win: 1.7, load: .40 }], ['fake', 'jab'], ['swing', { k: 'l', load: .42, win: 1.15 }], ['swing', { k: 'shove', load: .42, win: 1.2 }], ['row', ['jab', 'cross']]],
        [['swing', { k: 'over', load: .46, win: 1.1, s: 'l' }], ['fake', 'hook'], ['swing', { k: 'shove', load: .36, win: 1.0 }], ['swing', { k: 'r', load: .36, win: .95 }], ['row', ['cross', 'hook', 'uppercut']]]][i];
      for (const [f, a, o] of X) { if (f === 'row') yield* this.tries(a, { win: 1.55, icons: false }); else yield* this[f](a, o); if (this.state !== 'run') return; if (f !== 'swing') { this.ready(this.brick, 12); this.temper('anger', .9); yield* this.wait(f === 'row' ? .3 : .22); this.temper(); } }
    }
    /** A combination that broke off costs one more swing, then it goes on where it stopped. */
    *tries(list, o) { this.got = 0; while (this.got < list.length) { const ok = yield* this.row(list, { ...o, fails: true, from: this.got }); if (ok) return; this.temper('smile', 1); this.snd('laugh', .9); this.ready(); yield* this.wait(.32); this.temper(); yield* this.swing({ k: this.got % 2 ? 'r' : 'l', load: .5, win: 1.4 }); if (this.state !== 'run') return; } }

    /** He lowers the mitts and offers his chin. Nothing glows there. */
    *taunt() {
      const B = this.brick, b = B.body; this.taunts = true; for (const s of 'LR') B.hand[s].go('wide', 7); yield* this.wait(.35); B.at.z = .42; B.quick = 4; Object.assign(b, { pitch: .34, fwd: .10, drop: .08, yaw: .18 }); this.temper('smile', 1); this.snd('taunt'); B.B.say('come on, hit me', 1.1, .9); let n = this.stats.punches; const t0 = this.t; while (this.t - t0 < 1.55) { b.roll = .12 * Math.sin((this.t - t0) * 4.2); if (this.stats.punches > n) { n = this.stats.punches; B.push('fwd', -3.2); B.push('pitch', -3.4); this.snd('laugh', .8); } yield; } b.roll = 0; this.taunts = false; this.temper('anger', 1); B.at.z = .10; Object.assign(b, { pitch: .02, fwd: 0, drop: .03, yaw: 0 }); this.ready(B, 15); this.snd('growl'); yield* this.wait(.40);
    }
    *five() { yield* this.tries(['jab', 'cross', 'hook', 'cross', 'uppercut'], { win: 1.75, lit: true, last: true }); }

    // ---------------------------------------------------------------- the end
    /** The last uppercut: the leather splits, the mitt goes up past the lamp. */
    tear(f) {
      this.combo = null;
      const M = f.on, B = this.brick, R = M.root, p0 = R.position.clone(), g = 9.8, pA = V(-.12, 2.90, -.26), pB = V(-.33, .062, .47), tA = .62, tB = .80, v0 = V().subVectors(pA, p0).divideScalar(tA), v1 = V().subVectors(pB, pA).divideScalar(tB), q0 = R.quaternion.clone(); v0.y += g * tA / 2; v1.y += g * tB / 2; B.wear('R', null); M.on = null; M.fit('off'); M.split(true); let t = 0, clang = false, down = false; const qf = MittsMan.turn(V(.10, 1, .12), V(.5, 0, -.8)), ax = V(1, .25, .3).normalize(), spin = Q(); this.fly = { p: R.position, t: 0, down: false };
      this.flying = g_ => { t += g_; this.fly.t = t; if (t < tA) { R.position.copy(p0).addScaledVector(v0, t); R.position.y -= g * t * t / 2; R.quaternion.copy(spin.setFromAxisAngle(ax, -t * 11)).multiply(q0); } else { if (!clang) { clang = true; this.snd('lamp'); this.lampW.v += 3.4; this.dust.puff(pA.clone().add(V(.06, .02, -.1)), 26, .6, V(0, -.3, 0)); } const u = Math.min(t - tA, tB); R.position.copy(pA).addScaledVector(v1, u); R.position.y -= g * u * u / 2; const q = spin.setFromAxisAngle(ax, -tA * 11 + u * 7).multiply(q0); R.quaternion.copy(q).slerp(qf, ss(tB - .22, tB, u)); if (u >= tB) { const w = t - tA - tB; if (!down) { down = true; this.snd('thud'); this.dust.puff(pB, 14, .6); this.fly.down = true; } R.position.y = pB.y + Math.max(0, .055 * Math.sin(Math.min(1, w / .22) * Math.PI)); R.quaternion.copy(qf).multiply(Q().setFromAxisAngle(V(1, 0, 0), .16 * Math.sin(Math.min(1, w / .22) * Math.PI))); if (w > .3) this.flying = null; } } };
      const top = V(0, 0, .02).applyQuaternion(q0).add(p0); this.dust.puff(top, 34, 2.1, V(0, .7, .2), 2); this.dust.puff(top, 26, 2.0, V(0, .5, 0), 1); this.dust.puff(top, 26, 1.3, V(0, .4, 0), 0, 1.5); this.snd('rip');
    }
    *after() {
      const A = this.bruno, B = this.brick, R = this.mitt.R.root, b = B.body, bag = this.bag; this.ended = true; this.story = true; this.call(null); this.gazeOn = true; this.temper('surprise', 1); this.slowly(.16); Object.assign(b, { pitch: -.38, fwd: -.10, drop: .05 }); B.hand.R.go({ c: V(-.27, 1.50, .30), n: V(.2, -.1, 1), u: V(-.2, 1, -.1), e: V(-.6, -1, -.2) }, 14); B.hand.L.go({ c: V(.27, 1.22, .32), n: V(-.3, .1, 1), u: V(.1, 1, .1), e: V(.6, -1, -.3) }, 9); A.B.mood('surprise', 1); A.B.look(R.position, .7); yield* this.wait(.42, true);
      const L = V().copy(LOOK), eye = V(0, 1.55, 1.66); this.see(eye, L, 60, 5.5); const cam = { m: 0 }; this.fork(function* () { while (cam.m === 0) { L.set(R.position.x * .5, clamp(R.position.y, 1.4, 2.75), 0).add(V(0, 0, -.1)); yield; } }()); this.slowly(.62); this.armsTo = 1; yield* this.till(() => this.fly.t > .18, 2);
      // back he goes, one foot after the other, until the bag stops him
      B.vmax = 1.7; B.stepT = .22; B.at.set(.54, 0, -1.50); B.walkArms = false; const flail = (function* () { let t = 0; while (cam.m < 2) { t += this.g; b.roll = .16 * Math.sin(t * 9); b.yaw = .2 * Math.sin(t * 7); B.hand.L.go({ c: V(.29, 1.16 + .10 * Math.sin(t * 10), .36 + .06 * Math.cos(t * 10)), n: V(-.3, .2, 1), u: V(.25, 1, .1), e: V(.55, -1, -.35) }, 12); B.hand.R.go({ c: V(-.29, 1.20 + .10 * Math.cos(t * 9), .36 + .06 * Math.sin(t * 9)), n: V(.3, .2, 1), u: V(-.25, 1, .1), e: V(-.55, -1, -.35) }, 12); yield; } }).call(this); this.fork(flail); yield* this.till(() => this.fly.t > .74, 2); this.scaleTo = 1; cam.m = 1; this.see(V(.12, 1.55, 1.35), V(.42, 1.28, -1.3), 47, 4.4); yield* this.till(() => B.p.distanceTo(B.at) < .14, 3);
      this.snd('bag', 1); this.shake = .35; bag.push(.35, -3.0); this.dust.puff(V(.62, 1.4, -1.7), 16, .7); cam.m = 2; Object.assign(b, { pitch: -.10, roll: 0, yaw: 0, fwd: 0, drop: .10 }); B.nodV -= 4; B.hand.L.go('aside', 8); B.hand.R.go({ c: V(-.33, 1.06, .32), n: V(.95, .1, .2), u: V(.1, .30, 1), e: V(-.7, -1, -.6) }, 8); B.vmax = 0; yield* this.wait(.5); this.temper('sulk', .8); b.pitch = .05; b.drop = .04; yield* this.till(() => bag.w.x > .15 && bag.at(1.4).z > -2.13, 2.6);
      this.snd('bag', .7); this.shake = .25; this.temper('surprise', 1); B.quick = 6; B.at.z = -1.02; B.push('pitch', 2.6); B.nodV += 4.5; bag.w.x *= -.25; this.dust.puff(V(.62, 1.5, -1.5), 14, .7); yield* this.wait(.70); b.pitch = .10;
      // silence. The hand hurts
      this.snd('silence'); this.temper('sulk', 1); this.gazeOn = false; const HR = V(); B.B.look(HR, .8); this.fork(function* () { while (cam.m < 4) { HR.copy(B.hand.R.rc || B.hand.R.wc); yield; } }()); this.see(V(.36, 1.50, .52), V(.56, 1.31, -1.0), 43, 3); B.hand.R.go({ c: V(.00, 1.325, .37), n: V(.4, .8, -.5), u: V(.85, .1, .45), e: V(-1, -.4, -.2) }, 9); B.hand.L.go('hang', 6); yield* this.wait(.45); this.snd('shakes'); let sh = 0; B.shake = { s: 'R', f: (c, q, t) => { const a = Math.sin(t * 34) * sh; c.y += a * .050; c.x += a * .020; q.multiply(Q().setFromAxisAngle(V(1, 0, 0), a * .42)); } }; yield* this.over(1.0, k => { sh = ss(0, .15, k) * (1 - ss(.75, 1, k)); }); yield* this.wait(.22);
      // somebody is looking
      cam.m = 4; this.gazeOn = true; B.B.look(this.gazeAt, .25); this.temper('startle', .95); B.B.blink(.8); yield* this.wait(.55); this.snd('hide'); B.shake = null; B.hand.R.go({ c: V(-.45, 1.02, .02), n: V(.6, 0, -.8), u: V(-.2, -1, .1), e: V(-1, 0, -.4) }, 17); yield* this.wait(.16); B.hand.R.go({ c: V(-.12, 1.00, -.30), n: V(0, 0, -1), u: V(1, -.25, 0), e: V(-1, -.15, -.45) }, 14); yield* this.wait(.15); Object.assign(b, { pitch: -.10, yaw: -.12 }); this.temper('anger', .6); B.B.look(this.gazeAt, .7); B.nodV -= 2; this.snd('growl', .5); yield* this.wait(.85);
      yield* this.picks();
    }
    /** Bruno and what is left of the mitt. */
    *picks() {
      const A = this.bruno, M = this.mitt.R, R = M.root, H = A.hand.L, turn = MittsMan.turn, hold = { k: 0, n: V(0, 0, 1), u: V(0, -1, 0), a: 0, v: 0 }, p0 = R.position.clone(), q0 = R.quaternion.clone(); A.B.look(R.position, .8); A.B.mood('neutral'); this.see(V(.05, 1.42, 2.10), V(-.38, .80, 0), 57, 3.2); B_: { const B = this.brick; B.quick = 2.5; B.at.set(.37, 0, -.95); }; A.face = .15; A.at.set(-.58, 0, -.04); yield* this.wait(.35);
      // down to the floor with the back and the knees
      Object.assign(A.body, { pitch: .62, drop: .27, fwd: -.02 }); A.hand.R.go('aside', 6); const strap = () => V(0, -.128, -.09).applyQuaternion(R.quaternion).add(R.position); H.path = () => ({ c: strap().add(V(0, .03, .02)), n: V(0, -1, .15), u: V(.1, -.15, 1), e: V(1, -.2, -.3), w: hold.w || 0 }); yield* this.over(.55, k => { hold.w = ss(0, 1, k); }); this.snd('pick');
      const grip = () => V(0, A.off.y * .62, A.off.z * .45).applyQuaternion(H.rq).add(H.rp); this.flying = g => { hold.k = Math.min(1, hold.k + g * 3.4); hold.v += g * (-60 * hold.a - 4 * hold.v); hold.a += g * hold.v; const q = turn(hold.n, hold.u).multiply(Q().setFromAxisAngle(V(0, 0, 1), hold.a)), p = grip().sub(V(0, -.176, -.080).applyQuaternion(q)), k = ss(0, 1, hold.k); R.position.copy(p0).lerp(p, k); R.quaternion.copy(q0).slerp(q, k); R.updateMatrixWorld(true); }; A.B.hand.L = 'fist';
      { const up = { c: V(-.01, 1.18, .425), n: V(-.05, -.38, -.92), u: V(-.93, -.12, .30), e: V(1, -.55, 0) }; H.go({ ...up, c: V(.14, .92, .56) }, 11); this.fork(function* () { yield* this.wait(.30); H.go(up, 7); }.call(this)); } this.fork(this.over(.5, k => { hold.w = 1 - ss(0, 1, k); if (k >= 1) H.path = null; })); hold.v = 2; Object.assign(A.body, { pitch: .04, drop: .02, fwd: 0 }); this.see(V(-.14, 1.46, 1.66), V(-.52, 1.33, 0), 48, 3); yield* this.wait(.62); A.B.mood('surprise', .7); this.fork(this.over(.8, k => { hold.n.set(.32 * Math.sin(k * 3.1), 0, 1); })); yield* this.wait(1.05);
      A.B.look(this.gazeAt, .8); A.B.mood('smile', .9); yield* this.wait(.40); this.snd('hm'); A.nodV += 3; yield* this.wait(.55);
      // on the hook with it
      A.face = 1.55; A.turnW = 5; A.at.set(-.74, 0, -.12); this.see(V(.02, 1.62, 1.62), V(-.30, 1.46, -.35), 54, 2.4); const T1 = HUT.clone().add(V(0, .02, .06)), w = { k: 0 }; H.path = () => ({ c: T1.clone().add(V(.02, .04, .03)), n: V(.15, -.45, -.9), u: V(.97, .1, .1), e: V(.1, -1, .5), w: w.k }); A.B.look(HUT, .7); yield* this.over(.75, k => { w.k = ss(0, 1, k); }); this.snd('hook'); const hp = R.position.clone(), hq = R.quaternion.clone(), sw = { a: .30, v: 1.2, t: 0 }; this.flying = g => { sw.t += g; sw.v += g * (-46 * sw.a - 1.1 * sw.v); sw.a += g * sw.v; const q = turn(V(.22 + .15 * sw.a, .03, 1), V(0, -1, .02)).multiply(Q().setFromAxisAngle(V(0, 0, 1), sw.a)), p = HUT.clone().add(V(0, .004, .0)).sub(V(0, -.160, -.10).applyQuaternion(q)), k = ss(0, .16, sw.t); R.position.copy(hp).lerp(p, k); R.quaternion.copy(hq).slerp(q, k); R.updateMatrixWorld(true); }; A.B.hand.L = 'relaxed';
      yield* this.wait(.18); this.fork(this.over(.5, k => { w.k = 1 - ss(0, 1, k); if (k >= 1) H.path = null; })); H.go('hips', 6); A.hand.R.go('hips', 6); A.face = .42; A.at.set(-.56, 0, -.02); this.see(V(.05, 1.60, 2.12), V(-.17, 1.40, -.5), 60, 2.2); A.B.look(this.gazeAt, .7); A.B.mood('soft', .8); this.go('won'); this.snd('won'); this.o.onEnd?.({ ...this.stats }); yield* this.wait(.7); A.nodV += 3; A.B.mood('smile', .7); for (; ;) yield;
    }

    // ---------------------------------------------------------------- each frame, dt = real seconds
    frame(dt) {
      dt = Math.min(dt, .05); this.real += dt; this.dt = dt; let g = dt; if (this.stop > 0) { this.stop -= dt; g *= .05; } this.scale += (this.scaleTo - this.scale) * (1 - Math.exp(-dt * (this.scaleTo < this.scale ? 16 : 9))); g *= this.scale; this.g = g; this.t += g; this.st += dt; if (this.hint) this.hint.t += dt;
      if (this.state !== 'intro') { if (this.co) this.co.next(); this.forks = this.forks.filter(f => !f.next().done); }
      this.people(dt, g); this.self(dt, g); this.air_(dt, g);
    }
    people(dt, g) {
      const e = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)); for (const m of [this.bruno, this.brick]) { if (!m.root.visible) continue; const n = this.real - (m.no ?? -9); m.B.face.add.turn = n < .55 ? 15 * Math.sin(n * 17) * (1 - n / .55) : 0; if (this.gazeOn !== false) this.gazeAt.copy(this.cam.getWorldPosition(this._c ||= V())); m.update(g, dt * .4 + g * .6); }
      const f = this.flying; if (f) f(g); for (const s of 'LR') { const m = this.mitt[s]; m.dent = Math.max(0, m.dent * Math.exp(-g * 15) - g * .2); const R = this.ring, on = R && R.m === m, c = on ? (this._k ||= new T.Color()).set(FightPad.COLOUR[R.c][0]).convertSRGBToLinear().multiplyScalar(.55 + .25 * Math.sin(this.real * 9)) : (this._b ||= new T.Color(0, 0, 0)); m.glow.lerp(c, 1 - Math.exp(-dt * 14)); }
      this.bag.update(g);
    }
    /** The eye, the head that slips and ducks, and his own two arms. */
    self(dt, g) {
      const m = this.me, to = m.to, tx = to === 'left' ? -.36 : to === 'right' ? .36 : 0, ty = to === 'down' ? -.50 : to ? -.06 : 0, w = to ? 17 : 8.5, z = to ? .8 : .95, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, K = this.kick; for (let i = 0; i < n; i++) { m.vx += h * (w * w * (tx - m.x) - 2 * z * w * m.vx); m.vy += h * (w * w * (ty - m.y) - 2 * z * w * m.vy); m.x += h * m.vx; m.y += h * m.vy; for (const q of ['p', 'y', 'r', 'x']) { K['v' + q] += h * (-170 * K[q] - 11 * K['v' + q]); K[q] += h * K['v' + q]; } }
      if (to && this.real - m.at > m.hold) m.to = null; const e = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)), R = this.real; this.down = e(this.down, this.state === 'floor' ? 1 : 0, 4.6); this.shake *= Math.exp(-dt * 7); this.gd = e(this.gd, this.guard && this.state === 'run' ? 1 : 0, 20); this.bump = Math.max(0, this.bump - dt * 4); this.armsDown = e(this.armsDown, this.armsTo, 6); this.zoom = e(this.zoom, this.zoomTo, 5); for (let i = 0; i < n; i++) { this.pv = (this.pv || 0) + h * (-60 * this.pushed - 13 * (this.pv || 0)); this.pushed += h * this.pv; }
      if (this.next && this.state === 'run') { const c = this.next, s = PUNCH[c], f = this.fist[s], o = this.fist[s === 'L' ? 'R' : 'L']; if (!(f && f.t < .34 || o && inWay(o, c))) { this.next = null; this.throws(c); } }
      const me = this.me_, B = this.o.Lion, D = this.down, sh = this.shake * .016, br = Math.sin(R * 1.9) * .005, W = this.view; const root = me.root;
      // the fists: how far on their way, where they are going
      const fg = dt * (.30 + .70 * this.scale) * (this.stop > 0 ? .06 : 1), lunge = V(), go = { L: 0, R: 0 }, T_ = {}; for (const s of 'LR') {
        const f = this.fist[s]; if (!f) continue; f.t += fg; const b = BLOW[f.k], hold = f.big ? .16 : .085, back = f.big ? .5 : .30; if (f.t > b.tc + hold + back) { this.fist[s] = null; continue; } go[s] = f.t < b.tc ? Math.pow(f.t / b.tc, 1.75) : 1 - ss(b.tc + hold, b.tc + hold + back, f.t); f.go = go[s];
        if (f.on && !(f.on.on == null && f.did)) { const M = f.on.root; M.updateMatrixWorld(true); f.q = M.quaternion.clone(); f.nrm = V(0, 0, 1).applyQuaternion(f.q); const oy = b.oy || 0, ox = b.ox || 0; f.p = V(ox, oy, MittKit.face(ox, oy) - MittKit.DENT * Math.min(1, f.on.dent)).applyQuaternion(f.q).add(M.position); } // the leather gives, the glove goes along
        else if (!f.on && !f.p) { const u = { jab: [-.12, -.12, -.98], cross: [.12, -.12, -.98], hook: [.10, -.10, -.86], uppercut: [.03, -.02, -.80] }[f.k], q = this.cam.getWorldQuaternion(Q()); f.p = V(...u).applyQuaternion(q).add(this.cam.getWorldPosition(V())); f.nrm = ({ hook: V(-.9, 0, .4), uppercut: V(0, -.9, .4) }[f.k] || V(0, 0, 1)).applyQuaternion(q); }
        if (f.did && f.on) { f.n0 ||= f.nrm.clone(); f.pc ||= f.p.clone(); f.nrm.lerp(f.n0, .85).normalize(); f.sq = Math.max(0, (f.sq ?? 1) - (this.stop > 0 ? 0 : g * 9)); } const d = f.nrm.clone().negate(), wr = f.p.clone().addScaledVector(d, -this.kn[s].length() * ARM.blow * (1 - SQ * (f.sq || 0))); f.d = d; f.wr = wr; { /* his head comes along just so far that the whole forearm stays in front of it */ const e0 = this.eye0 || EYE, a = V((f.p.x - e0.x) * .35 + (s === 'L' ? 1 : -1) * (b.side || 0), -(b.low || 0), -clamp(e0.z - (f.did && f.pc ? mixf(f.pc.z, f.p.z, .15) : f.p.z) - b.near, 0, .62)).multiplyScalar(go[s]); if (a.length() > lunge.length()) lunge.copy(a); }
      }
      const E0 = this.eye0 = V(EYE.x + m.x, EYE.y + m.y, EYE.z), eye = E0.clone().add(lunge); eye.x += K.x * .05 + Math.sin(R * .8) * .008 + Math.sin(R * 71) * sh; eye.y += br + Math.sin(R * 83) * sh - D * .92; eye.z += D * .12 + this.pushed - this.zoom + Math.max(0, -m.y - .08) * .42; const look = LOOK.clone().add(V((this.fist.L?.k === 'hook' ? go.L * (BLOW.hook.look || 0) : 0) + m.x * -.12 + (this.lookX || 0), m.y * .10 + D * .42 + lunge.length() * .10 - .26 * ((this.fist.R && this.fist.R.k === 'uppercut') ? go.R : 0), 0));
      if (W.to) { W.k = e(W.k, 1, W.w); W.e.lerp(W.to.e, W.on ? 1 - Math.exp(-dt * W.w) : 1); W.l.lerp(W.to.l, W.on ? 1 - Math.exp(-dt * W.w) : 1); W.f = W.on ? e(W.f, W.to.f, W.w) : W.to.f; W.on = true; } else { W.k = e(W.k, 0, W.w); if (W.k < .02) { W.on = false; W.k = 0; } } if (W.k > 0) { const k = ss(0, 1, W.k); eye.lerp(W.e, k); look.lerp(W.l, k); }
      this.rig.position.copy(eye); const M4 = new T.Matrix4().lookAt(eye, look, Y); this.rig.quaternion.setFromRotationMatrix(M4); this.cam.rotation.set(K.p * .09 + (this.nodMe || 0), K.y * .08, K.r * .06 - m.x * .34 + D * .22, 'YXZ'); const fov = mixf(FOV, W.f, ss(0, 1, W.k)) - 3 * clamp((1 - this.scale) * 1.1) * (1 - W.k); if (Math.abs(this.cam.fov - fov) > .01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); } this.rig.updateMatrixWorld(true);
      // his arms
      const P = me.pose, tw = go.L * (this.fist.L ? BLOW[this.fist.L.k].turn : 0) + go.R * (this.fist.R ? BLOW[this.fist.R.k].turn : 0); P.hip.copy(me.rp.Hips); P.cq.setFromAxisAngle(Y, tw); P.hq.identity(); P.nq.identity(); const gd = this.gd, AD = this.armsDown, kk = Math.max(go.L, go.R), A = mixf(mixf(ARM.rest, ARM.guard, gd), ARM.blow, ss(0, 1, kk));
      // the arms are worked out as if his shoulders stood 1.72 under the eye, then set to their size A: the resting glove keeps its place in the picture while the other one flies, because its depth goes with the size
      root.scale.setScalar(A); { const M = me.rp['UpperArm.L']; root.position.set(0, (ARM.sh[0] - M.y) * A, ARM.sh[1] * A + M.z * A); } root.updateMatrixWorld(true); const iq = root.getWorldQuaternion(Q()).invert(), inv = this.cam.matrixWorld.clone().multiply(new T.Matrix4().makeRotationY(Math.PI).setPosition(0, -1.72, .1)).invert(), put = v => v.set(v.x / A, (v.y - 1.72 - root.position.y) / A, (v.z - .1 + root.position.z) / A);
      for (const s of 'LR') {
        const x = s === 'L' ? 1 : -1, f = this.fist[s], sw = Math.sin(this.t * 2.6 + (s === 'L' ? 0 : 1.1)), zz = ARM.z * A, p = V(x * ARM.x * zz, 1.72 - ARM.y * zz, .1 + zz).add(V(-m.vx * .006, sw * .006 - Math.abs(m.x) * .04, .006 * sw)); const o = go[s === 'L' ? 'R' : 'L']; p.y -= .02 * o; p.x += x * .03 * o; const dir = V(-x * .22, .84, .54).normalize(), pole = V(x * .8, -1, -.25), G = V(x * .098, 1.72 - .185, .1 + .60 - .05 * this.bump); p.lerp(G, gd); dir.lerp(V(x * .04, .97, .24), gd).normalize(); pole.lerp(V(x * .55, -1, .15), gd); p.y -= .50 * AD; p.z -= .08 * AD; let roll = 0, tn = 1 - .55 * gd;
        if (f) { const b = BLOW[f.k], k = go[s], wr = f.wr.clone().applyMatrix4(inv), d = f.d.clone().applyQuaternion(iq), a = p.clone(); let q; if (f.k === 'hook') q = bez([a, a.clone().add(V(.20, .06, -.03)), wr.clone().addScaledVector(d, -.20).add(V(.05, 0, -.10)), wr], k); else if (f.k === 'uppercut') q = bez([a, a.clone().add(V(-.03, -.22, -.04)), wr.clone().addScaledVector(d, -.20).add(V(0, -.02, -.05)), wr], k); else q = bez([a, a.clone().lerp(wr, .25).add(V(x * .03, -.02, 0)), wr.clone().addScaledVector(d, -.16), wr], k); p.copy(q); dir.lerp(d, ss(0, .75, k)).normalize(); pole.lerp(V(b.pole[0] * x, b.pole[1], b.pole[2]), ss(0, .8, k)); roll = f.k === 'uppercut' ? 0 : k; tn = f.k === 'uppercut' ? tn * (1 - ss(0, .6, k)) : tn; }
        // the knuckles are a little beside the line of the hand
        me.aim[s] = { p: put(p), turn: tn, w: 1, pole: pole.applyQuaternion(P.cq.clone().invert()), roll, dir, dw: 1, sh: .5 * go[s], bend: STIFF * (1 - ss(0, .18, go[s])), full: ss(.1, .6, go[s]), line: f ? (BLOW[f.k].line || 0) * ss(0, .7, go[s]) : 0 }; const tg = B.tight; if (tg) tg[s] += (clamp(.24 + .35 * go[s] + .5 * gd) - tg[s]) * (1 - Math.exp(-dt * 26));
      }
      me.write(P); for (const s of 'LR') { const k = SQ * (this.fist[s]?.sq || 0); B.bone['Hand.' + s].scale.set(1 + k * .55, 1 - k, 1 + k * .55); } B.after(null, null, this.real); root.updateMatrixWorld(true);
      for (const s of 'LR') { const f = this.fist[s]; if (f && !f.did && f.t >= BLOW[f.k].tc) { f.did = true; if (f.on) this.lands(f); else this.whiffs(f); } }
      this.lookX = e(this.lookX || 0, this.lookTo || 0, 9);
    }
    /** What a punch does to the one who holds: metres out, tilt of the mitt, trunk (yaw, pitch, roll, fwd, drop as speeds). The heavy one gives less. */
    recoil(f, q, big, brick) {
      const R = RECOIL[f.k], H = f.hand, foe = this.foe, s = H.sx, w = brick ? .72 : 1, a = (.72 + .4 * q) * w * (big ? 2.7 : 1), d = f.nrm.clone().negate(), up = V(0, 1, 0), side = V(1, 0, 0).applyAxisAngle(up, foe.yaw).multiplyScalar(s); d.addScaledVector(side, R.out).addScaledVector(up, R.up).normalize();
      const ax = V().crossVectors(up, d).normalize(); if (ax.lengthSq() < .5) ax.set(1, 0, 0); if (f.k === 'hook') ax.copy(up).multiplyScalar(-Math.sign(d.x || 1) * .8).addScaledVector(side, .3).normalize(); H.hit(d, R.m * a, ax, R.tilt * Math.min(1.35, .8 * a + .25), big ? .13 : .075, big ? .70 : .46, R.elbow || 0);
      const b = (.8 + .5 * q) * (brick ? .8 : 1) * (big ? 1.6 : 1); foe.push('yaw', s * R.yaw * b); foe.push('pitch', R.pitch * b); foe.push('roll', s * R.roll * b); foe.push('fwd', -R.fwd * b); foe.push('drop', R.drop * b); foe.nodV += R.nod * b;
      // the last one of a row, or a heavy one, moves his feet: half a step back, the rear foot catches him, and he comes in again
      const C = this.combo; if (big || C && C.list.length > 1 && C.at >= C.list.length - 1) this.fork(function* () { const z = (big ? .20 : .11) * (brick ? .7 : 1), v = V(-d.x * .15, 0, -1).setY(0); foe.give = { x: d.x * z * .5, z: d.z < 0 ? -z : z * -.6 }; void v; yield* this.wait(big ? .7 : .38); foe.give = null; }.call(this)); if (brick) this.snd('growl', .35 + .3 * q);
    }
    /** The glove meets the leather. */
    lands(f) {
      const w = f.w, q = w.q ?? .6, big = f.big || 0, H = f.hand, M = f.on, foe = this.foe, s = H.sx, n = f.nrm, pw = .7 + .6 * q + big * .9, brick = foe === this.brick; w.landed = true; w.hitAt = this.real; this.stats.clean++; M.dent = 1; M.spot.set(BLOW[f.k].ox || 0, BLOW[f.k].oy || 0); this.recoil(f, q, big, brick); foe.B.face.blink(.7);
      const p = V(0, 0, .02).applyQuaternion(M.root.quaternion).add(M.root.position); this.dust.puff(p, 7 + Math.round(16 * q) + big * 22, .8 + .8 * q + big, n.clone().multiplyScalar(.35), 0, 1 + big * .5); if (q > .6) this.dust.puff(p, 3 + big * 10, 1.4, n, 1); this.stop = .042 + .016 * q + big * .05; this.shake = Math.max(this.shake, .25 + .35 * q + big * .5); const K = this.kick, sd = PUNCH[f.k] === 'L' ? 1 : -1; K.vr += sd * (.9 + q); K.vp += f.k === 'uppercut' ? 1.8 : -.7; this.flash = .5 + .5 * q; this.flashAt = p; this.snd('pop', { q, c: f.k, big, brick, n: this.combo ? this.combo.at : 0 }); navigator.vibrate?.(big ? 45 : 14 + 14 * q); if (w.final) this.tear(f);
    }
    whiffs(f) { this.snd('air'); const w = f.w; if (w && w.fake) w.fooled = true; }

    air_(dt, g) {
      const e = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)), R = this.room, L = this.light; this.dark = e(this.dark, this.darkTo, 2.6); const d = this.dark; L.key.intensity = this.key0 * (1 - .80 * d); L.fill.intensity = this.fill0 * (1 - .16 * d); L.hemi.intensity = this.hemi0 * (1 - .18 * d); R.U.gain.value = 1 - .30 * d; R.update(this.cam.getWorldPosition(this._c ||= V()), this.t * .8 + this.real * .2);
      this.lampW = this.lampW || { a: 0, v: 0 }; const q = this.lampW, n = Math.max(1, Math.ceil(g * 120)); for (let i = 0; i < n; i++) { q.v += g / n * (-14 * q.a - .9 * q.v); q.a += g / n * q.v; } R.lamp.rotation.z += q.a; R.lamp.rotation.x += q.a * .4;
      this.flash = Math.max(0, (this.flash || 0) - dt * 7); this.black = Math.max(0, this.black - dt * 2.2); this.lostT += dt; this.fade = e(this.fade, this.state === 'won' ? .34 : 0, 2); this.dust.update(g * .9 + dt * .1, this.r.getDrawingBufferSize(this._s ||= new T.Vector2()).y);
    }
    draw() { this.r.render(this.scene, this.cam); this.hud(); }

    // ---------------------------------------------------------------- over the picture: marks, not words
    /** A place of the room on the picture, and how many pixels a metre has there. */
    onPic(p, W, H) { const q = p.clone().applyMatrix4(this.cam.matrixWorldInverse), z = -q.z; if (z < .1) return null; const f = this.cam.projectionMatrix.elements[5] * H / 2; return { x: W / 2 + q.x / z * f, y: H / 2 - q.y / z * f, k: f / z }; }
    hud() {
      const C = this.o.canvas2d; if (!C) return; const c = C.getContext('2d'), W = C.width, H = C.height, u = W / 390; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); const slow = clamp((1 - this.scale) * 1.2);
      const vg = c.createRadialGradient(W / 2, H * .44, W * .5, W / 2, H * .46, H * .66); vg.addColorStop(0, 'rgba(10,4,1,0)'); vg.addColorStop(1, `rgba(10,4,1,${.42 + .30 * slow + .15 * this.dark})`); c.fillStyle = vg; c.fillRect(0, 0, W, H);
      this.drawDark(c, W, H, u);
      if (this.flash > .02 && this.flashAt) { const p = this.onPic(this.flashAt, W, H); if (p) { const R = p.k * .26 * (1.25 - .4 * this.flash), g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, R); g.addColorStop(0, `rgba(255,240,205,${.62 * this.flash})`); g.addColorStop(.4, `rgba(255,214,140,${.26 * this.flash})`); g.addColorStop(1, 'rgba(255,190,100,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(p.x - R, p.y - R, R * 2, R * 2); c.restore(); } }
      if (this.black > 0) { c.fillStyle = `rgba(20,2,1,${clamp(this.black * 1.5 - .35) * .85})`; c.fillRect(0, 0, W, H); } if (this.down > .02) { c.fillStyle = `rgba(12,3,1,${this.down * .16})`; c.fillRect(0, 0, W, H); } if (this.fade > .01 && this.state === 'won') { c.fillStyle = `rgba(14,6,2,${this.fade})`; c.fillRect(0, 0, W, H); }
      { const on = (this.state === 'run' && !this.ended && (this.stage >= 2 || this.stats.hit > 0) && !this.story) || this.state === 'floor' ? 1 : 0; this.gl_ = (this.gl_ || 0) + (on - (this.gl_ || 0)) * (1 - Math.exp(-Math.min(.2, this.real - (this.gt_ || 0)) * 5)); this.gt_ = this.real; if (this.gl_ > .02) for (let i = 0; i < 3; i++) this.drawGlove(c, W / 2 + (i - 1) * 50 * u, (this.o.top || 0) * u + 40 * u, 19 * u, i < this.lives, i === this.lives ? this.lostT : 9, this.gl_); }
      if (this.combo) this.drawCombo(c, W, H, u); if (this.lit && this.padOn) this.drawCall(c, W, H, u); this.drawSign(c, W, H, u); const line = (s, y, z, o = 1, col = '#fff') => { c.save(); c.globalAlpha = o; c.font = `800 ${z * u}px system-ui, "Segoe UI", Arial, sans-serif`; c.textAlign = 'center'; const wd = c.measureText(s).width; if (wd > W * .88) c.font = `800 ${z * u * W * .88 / wd}px system-ui, "Segoe UI", Arial, sans-serif`; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 14 * u; c.fillStyle = col; c.fillText(s, W / 2, y); c.restore(); }, pulse = .72 + .28 * Math.sin(this.real * 4.2);
      if (this.state === 'intro') line(this.tx.go, H * .885, 22, pulse); else if (this.state === 'won') { line(this.tx.won, H * .80, 27, ss(.35, 1.1, this.st), '#ffd9a0'); if (this.st > 1.6) line(this.tx.again, H * .885, 21, pulse * ss(1.6, 2.1, this.st)); }
    }
    /** What is asked of him now, in the one language of the games (signs.js): dark and an arrow, or bright and a ring. */
    get dodges() { const w = this.want; return this.state === 'run' && !!(w && w.fight); }
    get dims() { return this.dodges || this.state === 'floor' && this.st > .7; }
    /** Under everything else: the dark of a dodge, open round what comes. */
    drawDark(c, W, H, u) {
      const G = GameSigns, d = this.real - (this.hudAt ?? this.real), k = 1 - Math.exp(-(d > 0 ? d : 1 / 60) * 16); this.hudAt = this.real; this.dk = (this.dk || 0) + ((this.dodges ? 1 : 0) - (this.dk || 0)) * k; G.dim(this.dims); if (this.dk < .02) return;
      if (this.dodges) this.hole = this.comesAt(W, H); G.veil(c, W, H, u, this.dk, this.hole ? [this.hole] : []);
    }
    /** Over everything else: his one sign. */
    drawSign(c, W, H, u) {
      const G = GameSigns, t = this.real, w = this.want, y = H * .45, D = G.DIR, g = this.gone; if (g && t - g.t0 < .32) G.fly(c, W / 2, y, g.dir, (t - g.t0) / .32, u);
      if (this.dodges) { if (w.on || t > (w.show ?? 1e9)) G.arrow(c, W / 2 + D[w.dir][0] * 14 * u, y, w.dir, t - (w.at0 ??= t), u); return; } if (this.dims) { G.arrow(c, W / 2, y, 'up', this.st, u); return; }
      const R = this.ring, p = R && this.ringAt(R.c, W, H); if (!p) return; const col = FightPad.COLOUR[R.c][0], big = !!(w && w.final || R.big), r = Math.max(35 * u, Math.min(58 * u, p.k * .080)) * (1 + .3 * (1 - (R.near ?? 1)));
      const S = (this.o.spots?.() || FightPad.spots(W / u, H / u))[R.c]; if (S && this.glows(R.c)) G.line(c, { x: p.x, y: p.y, r: r * (big ? 1.4 : 1.1) }, { x: S.x * u, y: S.y * u, r: S.r * u }, u, col, t);
      const seen = [R.c]; for (const n of this.rest || []) { const q = !seen.includes(n) && this.ringAt(n, W, H); seen.push(n); if (q && Math.hypot(q.x - p.x, q.y - p.y) > r + 16 * u) G.ring(c, q.x, q.y, t, u, FightPad.COLOUR[n][0], { pale: true }); } G.ring(c, p.x, p.y, t - (R.t0 ?? t), u, col, { r, big });
    }
    ringAt(c, W, H) { const m = this.foe.hand[HOLD[c][0]].mitt; return m ? this.onPic(m.root.position, W, H) : null; }
    comesAt(W, H) { const S = this.want.S, m = this.foe.hand[S].mitt, p = m && this.onPic(m.root.position, W, H); return p ? { x: p.x, y: p.y, r: Math.min(W * .40, Math.max(W * .24, p.k * .27)) } : this.hole; }
    dazedAt(W, H) { const p = this.onPic(this.foe.eyes().add(V(0, .19, 0)), W, H); return p && { x: p.x, y: p.y, r: p.k * .16 }; }
    /** He swung past and hangs there: slow, stars, one free blow at the mitt that is left. Nothing is lost without it. */
    *counter(S) {
      const foe = this.foe, c = S === 'R' ? 'jab' : 'cross', H = foe.hand[HOLD[c][0]], w = this.want = { dir: c, on: false, punch: true, free: true }; H.go('flat', 26); this.me.to = null; this.daze = this.real; yield* this.wait(.10); w.on = true; if (w.early === c) w.reply = c; this.ring = { c, t0: this.real, k: 0, m: H.mitt }; this.call(c); let t = 0; while (t < .58 && w.reply !== c) { t += this.dt; w.reply = null; this.slowly(.5); yield; }
      if (w.reply === c) yield* this.till(() => w.landed, .6); this.ring = this.want = this.daze = null; this.call(null); this.scaleTo = 1; H.go('ready', 10);
    }
    drawGlove(c, x, y, s, on, lost, al = 1) {
      c.save(); c.translate(x, y); if (lost < .7) { const t = lost; c.save(); c.globalAlpha = al * (1 - t / .7); c.translate(t * 26 * s / 19, -t * 60 * s / 19 + t * t * 190 * s / 19); c.rotate(t * 2.6); this.glove(c, s, true); c.restore(); } c.globalAlpha = al * (on ? 1 : .34); if (on && lost > 8) c.scale(1 + .02 * Math.sin(this.real * 3 + x), 1 + .02 * Math.sin(this.real * 3 + x)); this.glove(c, s, on); c.restore();
    }
    glove(c, s, on) {
      const g = c.createLinearGradient(-s, -s, s * .8, s); if (on) { g.addColorStop(0, '#ff6a4d'); g.addColorStop(.4, '#d3202a'); g.addColorStop(1, '#7d0c14'); } else { g.addColorStop(0, '#39415a'); g.addColorStop(1, '#1c2233'); } c.shadowColor = 'rgba(0,0,0,.65)'; c.shadowBlur = s * .4; c.lineJoin = 'round'; c.lineWidth = s * .13; c.strokeStyle = on ? 'rgba(30,2,4,.85)' : 'rgba(150,165,200,.55)'; c.fillStyle = g;
      c.beginPath(); c.moveTo(-s * .5, s * .62); c.lineTo(-s * .56, s * .22); c.bezierCurveTo(-s * 1.06, -s * .08, -s * .92, -s * 1.12, -s * .02, -s * 1.12); c.bezierCurveTo(s * .98, -s * 1.12, s * .98, -s * .1, s * .5, s * .26); c.lineTo(s * .46, s * .62); c.closePath(); c.fill(); c.shadowBlur = 0; c.stroke(); c.beginPath(); c.moveTo(-s * .60, -s * .30); c.bezierCurveTo(-s * .1, -s * .34, s * .14, -s * .02, -s * .12, s * .16); c.bezierCurveTo(-s * .3, s * .28, -s * .5, s * .2, -s * .60, s * .10); c.stroke();
      if (on) { c.fillStyle = 'rgba(255,255,255,.34)'; c.beginPath(); c.ellipse(s * .12, -s * .78, s * .42, s * .15, .15, 0, 7); c.fill(); } c.fillStyle = on ? '#f3eee4' : '#4a536c'; c.beginPath(); c.rect(-s * .54, s * .60, s * 1.06, s * .40); c.fill(); c.lineWidth = s * .1; c.stroke();
    }
    /** Rings of light run out from the button that is called for. */
    drawCall(c, W, H, u) { const S = (this.o.spots?.() || FightPad.spots(W / u, H / u)), p = S[this.lit]; if (!p || !FightPad.COLOUR[this.lit]) return; const col = FightPad.COLOUR[this.lit][0]; c.save(); for (let i = 0; i < 2; i++) { const q = (this.real * 1.15 + i * .5) % 1; c.globalAlpha = (1 - q) * .85; c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 10 * u; c.lineWidth = (4.5 - 3 * q) * u; c.beginPath(); c.arc(p.x * u, p.y * u, (p.r + 3 + 24 * q) * u, 0, 7); c.stroke(); } c.restore(); }
    /** The combination, one small fist after the other, in the colours of the buttons. */
    drawCombo(c, W, H, u) {
      const B = this.combo, n = B.list.length, out = B.end ? (this.real - B.end) / (B.lost ? .45 : .7) : 0; B.t = this.real - B.t0; if (out >= 1) { this.combo = null; return; } const y = H - 196 * u, gap = 41 * u, x0 = W / 2 - (n - 1) * gap / 2;
      for (let i = 0; i < n; i++) { const id = B.list[i], [a, b] = FightPad.COLOUR[id], done = i < B.at, now = i === B.at && !B.end, inn = ss(0, .16, B.t - i * .04), r = (now ? 16 : 11.5) * u * (.6 + .4 * inn) * (B.end && !B.lost ? 1 + .35 * out : 1); c.save(); c.globalAlpha = inn * (1 - out) * (done || now ? .9 : .42); c.translate(x0 + i * gap, y + (B.lost && !done ? 30 * u * out * out : 0)); c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = done ? a : 'rgba(10,14,22,.86)'; c.shadowColor = done || now ? a : 'rgba(0,0,0,.8)'; c.shadowBlur = (done || now ? 14 : 6) * u; c.fill(); c.shadowBlur = 0; c.lineWidth = (now ? 2.6 : 1.8) * u; c.strokeStyle = a; c.stroke(); FightPad.glyph(c, id, 0, 0, r * 1.62, done ? '#0c1018' : a, u); c.restore(); }
    }
    /** Everybody gets there: after each fall there is more time. */
    get ease() { return Math.min(1.75, 1 + .25 * this.stats.downs); }
    get padOn() { return this.state === 'run' && !this.ended && !this.story || this.state === 'floor'; }
    get key() { return this.light.key; }
    resize(w, h) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    dispose() { this.bruno.dispose(); this.brick.dispose(); this.o.Lion.dispose?.(); this.kit.dispose(); this.bag.dispose(); this.hook.dispose(); this.dust.dispose(); this.light.dispose(); this.room.dispose(); this.scene.clear?.(); }
  }
  const make = async (o, breathe = () => new Promise(k => requestAnimationFrame(k))) => { const g = new MittsGame({ ...o, later: true }); for (const _ of g.steps()) { void _; await breathe(); } return g; };
  /** Everything the game needs from the disk. { renderer, cast: 'cast/', room: 'room/', arms: 'boxarm.json' } -> { Bruno, Brick, Lion } for the constructor. */
  const load = async o => { const [Bruno, Brick, arm] = await Promise.all([GymCast.load('bruno', { dir: o.cast, renderer: o.renderer }), GymCast.load('brick', { dir: o.cast, renderer: o.renderer }), o.Lion ? null : fetch(o.arms).then(r => r.json()), GymRoom.load({ dir: o.room, time: 'evening', props: false })]); return { Bruno, Brick, Lion: o.Lion || new MittsArms(arm) }; };
  window.MittsGame = Object.assign(MittsGame, { TEXT, HOLD, make, load });
})();

/* Sounds of the mitts: leather on leather, feet on planks, breath, a bulldog who laughs, a lamp that is hit, a heavy bag on its chain; a small drum under the fight; and a silence.
 * All worked out here, sample by sample (the tools are those of the shadow's sound.js); body, head, bell and clap are the game's own CC0 files.
 * MittsSound.make(rate) -> { name: Float32Array } ; await MittsSound.prepare() works them out in small pieces ; new MittsSound(files, made) : unlock() on the first touch, play(cue, x), tick(game) every frame, mute(on), dispose().
 * MittsSound.Score is what sounds by itself (drum, breath, room): the page and mix.js use the same one. */
(() => {
  'use strict';
  const TAU = Math.PI * 2, ex = (t, d) => Math.exp(-t / d), cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, RATE = 24000;
  /** Works them out one after another, so that a page can breathe in between. */
  function* parts(R = RATE) {
    let s = 177; const rnd = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1, buf = (d, f) => { const a = new Float32Array(Math.ceil(d * R)), n = a.length; for (let i = 0; i < n; i++) a[i] = f(i / R, i / n, i); return a; }, noise = d => buf(d, rnd), env = (a, f) => { const n = a.length; for (let i = 0; i < n; i++) a[i] *= f(i / R, i / n); return a; };
    const sum = (...L) => { const o = new Float32Array(Math.max(...L.map(a => a.length))); for (const a of L) for (let i = 0; i < a.length; i++) o[i] += a[i]; return o; }, gain = (a, g) => { for (let i = 0; i < a.length; i++) a[i] *= g; return a; }, late = (a, d) => { const k = Math.round(d * R), o = new Float32Array(a.length + k); o.set(a, k); return o; }, norm = (a, p = 1) => { let m = 1e-9; for (const x of a) m = Math.max(m, Math.abs(x)); return gain(a, p / m); }, tidy = (a, t = .015) => { const n = Math.min(a.length, Math.round(t * R)); for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; return a; };
    const band = (a, f, q = 1) => { let u = 0, w = 0, A = 0, B = 0, C = 0; const n = a.length, o = new Float32Array(n), z = 1 / q, F = typeof f === 'function' ? f : () => f; for (let i = 0; i < n; i++) { if (i % 24 === 0) { const g = Math.tan(Math.PI * Math.min(.46, F(i / R, i / n) / R)); A = 1 / (1 + g * (g + z)); B = g * A; C = g * B; } const x = a[i] - w, y = A * u + B * x, v = w + B * u + C * x; u = 2 * y - u; w = 2 * v - w; o[i] = y * z; } return o; };
    const low = (a, f) => { const k = 1 - Math.exp(-TAU * f / R), o = new Float32Array(a.length); let y = 0; for (let i = 0; i < a.length; i++) o[i] = y += k * (a[i] - y); return o; }, high = (a, f) => { const y = low(a, f); for (let i = 0; i < a.length; i++) y[i] = a[i] - y[i]; return y; };
    const sub = (d, f0, f1, k, sw = .05, at = 400) => { let p = 0; return buf(d, t => { p += TAU * (f1 + (f0 - f1) * ex(t, sw)) / R; return Math.sin(p) * ex(t, k) * Math.min(1, t * at) * Math.min(1, (d - t) * 60); }); }, tone = (d, f, k, at = 500) => buf(d, t => Math.sin(TAU * f * t) * ex(t, k) * Math.min(1, t * at) * Math.min(1, (d - t) * 40)), strike = (d, L) => buf(d, t => L.reduce((q, [f, g, k]) => q + g * Math.sin(TAU * f * t) * ex(t, k), 0) * Math.min(1, t * 3000));
    /** Air pushed aside by something large (low) or quick (high). */
    const whoosh = (d, f0, f1, p = .55, q = 1.1) => { const a = noise(d), f = (t, u) => f0 + (f1 - f0) * Math.sin(Math.PI * Math.pow(u, p)); return env(sum(band(a, f, q), gain(band(a, (t, u) => f(t, u) * 2.2, .9), .35)), (t, u) => Math.sin(Math.PI * Math.pow(u, p)) ** 2); };
    const cloth = (d, n, f = 1000) => { const h = Array.from({ length: n }, (x, i) => (i + .3 + .3 * rnd()) / n * d), w = h.map(() => .75 + .25 * rnd()); return env(band(noise(d), f, .8), t => { let a = 0; for (let i = 0; i < n; i++) if (t > h[i]) a += w[i] * ex(t - h[i], .016) * Math.min(1, (t - h[i]) * 600); return a; }); };
    // a bare room with brick walls: a few hard early returns, a short dark tail
    const room = (a, wet = .35, tail = .7, dark = 2200) => { const L = [.0113, .0187, .0271, .0353, .0437, .0529].map(x => Math.round(x * R)), n = a.length + Math.round(tail * 1.4 * R), o = new Float32Array(n), D = L.map(m => new Float32Array(m)), G = L.map(m => Math.pow(10, -3 * m / R / tail)), z = new Float32Array(6), kd = 1 - Math.exp(-TAU * dark / R); for (let i = 0; i < n; i++) { const x = i < a.length ? a[i] : 0; let y = 0; for (let j = 0; j < 6; j++) y += D[j][i % L[j]]; y /= 3; let w = 0; for (let j = 0; j < 6; j++) { const v = D[j][i % L[j]]; z[j] += kd * (v - z[j]); w += v; D[j][i % L[j]] = x * .5 + (z[j] - y * .5) * G[j]; } o[i] = x + w * wet * .5; } return tidy(o, .08); };
    const grit = (d, n, f = 2600) => { const o = new Float32Array(Math.ceil(d * R)); for (let k = 0; k < n; k++) { const at = Math.floor(Math.pow((rnd() + 1) / 2, 1.7) * d * .92 * R), g = (.25 + .75 * Math.abs(rnd())) * (1 - at / o.length), q = f * (.6 + .8 * Math.abs(rnd())), m = Math.round(.018 * R); for (let i = 0; i < m && at + i < o.length; i++) o[at + i] += g * Math.sin(TAU * q * i / R) * ex(i / R, .0022) + g * .4 * rnd() * ex(i / R, .0015); } return o; };
    const loop = (a, x = .5) => { const n = Math.floor(R * x), m = a.length - n, o = a.slice(0, m); for (let i = 0; i < n; i++) { const k = i / n; o[i] = a[i] * Math.sqrt(k) + a[m + i] * Math.sqrt(1 - k); } return o; };
    const people = (d, bright = 1) => { const a = noise(d), b = noise(d), x = band(a, 560, .9), y = band(b, 1150, 1.1), z = band(a, 300, 1), w = high(b, 2600), m = low(noise(d), 5), m2 = low(noise(d), 9); return buf(d, (t, u, i) => (x[i] * .8 * (1 + 9 * m[i]) + y[i] * .55 * bright * (1 + 12 * m2[i]) + z[i] * .7 + w[i] * .10 * bright)); };
    const oneBreath = (o, i, g, f) => { const k = f || 1; return sum(gain(env(band(noise(o + i + .3), 1500 * k, .8), t => t < i ? Math.sin(Math.PI * t / i) ** 1.4 * .75 : 0), g), gain(env(band(noise(o + i + .3), (t) => (900 - 260 * cl((t - i) / o)) * k, .7), t => t > i + .1 ? Math.sin(Math.PI * Math.min(1, Math.pow((t - i - .1) / o, .6))) ** 1.3 : 0), g)); };
    const clack = (f = 1) => strike(.09, [[2150 * f, .5, .006], [3320 * f, .4, .004], [1240 * f, .6, .009], [410 * f, .5, .018]]), M = {};
    const huff = (d, f0, f1, open = 1, rough = .5) => { let p = 0, j = 0; const n = noise(d), src = buf(d, (t, u, i) => { if (i % 40 === 0) j = rnd(); p += (f0 + (f1 - f0) * u) * (1 + .05 * rough * j) / R; const s = (p % 1) * 2 - 1; return s * .8 + n[i] * .35 * (1 + rough); }); const y = sum(band(src, 360 * open, 3), gain(band(src, 820 * open, 4), .7), gain(band(src, 2100, 3), .12), gain(low(src, 180), .5)); return env(y, (t, u) => Math.min(1, t * 45) * Math.pow(1 - u, .9) * (1 - .35 * rough * (.5 + .5 * Math.sin(TAU * 27 * t)))); };
    const iron = (f, d, g) => strike(d, g.map(([m, a, k]) => [f * m, a, k]));
    // ---- the room
    yield M; M.hall = loop(norm(sum(low(low(noise(5), 240), 300), gain(band(noise(5), 520, .7), .05))), 1); yield M; M.fan = loop(buf(3.2, t => (.5 * Math.sin(TAU * 50 * t) + .3 * Math.sin(TAU * 100 * t + 1) + .1 * Math.sin(TAU * 300 * t)) * (1 + .15 * Math.sin(TAU * 1.25 * t))), .4);
    yield M; M.breath = norm(tidy(oneBreath(.8, .5, 1, 1.05), .05)); yield M; M.pant = norm(tidy(oneBreath(.5, .34, 1, 1.15), .04)); yield M; M.step = norm(room(sum(sub(.2, 92, 54, .05, .02), gain(env(band(noise(.09), 480, .8), t => ex(t, .016)), .8), late(gain(env(band(noise(.05), 1000, .8), t => ex(t, .008)), .35), .06)), .35, .4, 1600));
    // ---- leather. A flat hard crack, the air that goes out of the pad, the weight behind it
    yield M; M.crack = norm(room(sum(env(high(noise(.05), 900), t => ex(t, .0045)), gain(env(band(noise(.09), 1650, 1.2), t => ex(t, .014)), 1.3), gain(env(band(noise(.12), 620, 1), t => ex(t, .024)), .9)), .45, .45, 4200)); yield M; M.smack = norm(room(sum(env(band(noise(.10), 980, .9), t => ex(t, .017)), gain(env(high(noise(.03), 2500), t => ex(t, .003)), .5)), .35, .35, 2600)); yield M; M.weight = norm(room(sum(sub(.42, 168, 58, .085, .03), gain(env(band(noise(.08), 300, .8), t => ex(t, .018)), .7)), .3, .4, 1200)); yield M; M.air = norm(env(band(noise(.16), 2600, .7), (t, u) => Math.min(1, t * 90) * (1 - u) ** 3));
    yield M; M.pat = norm(sum(env(band(noise(.07), 760, .9), t => ex(t, .012)), gain(sub(.12, 150, 90, .03, .02), .6))); yield M; M.creak = norm(env(buf(.32, (t, u) => { const f = 240 + 120 * Math.sin(u * 4); return Math.sign(Math.sin(TAU * f * t)) * .25 + Math.sin(TAU * f * 2.01 * t) * .4 + rnd() * .1; }), (t, u) => Math.sin(Math.PI * u) * (.4 + .6 * Math.abs(Math.sin(t * 90))))); yield M; M.strap = norm(sum(env(high(band(noise(.30), 3200, .7), 1200), (t, u) => (.4 + .6 * Math.abs(Math.sin(t * 210 + 14 * u))) * Math.sin(Math.PI * Math.pow(u, .6))), late(gain(env(band(noise(.05), 800, .9), t => ex(t, .01)), .8), .24)));
    yield M; M.rip = norm(room(sum(env(high(grit(.55, 240, 1900), 500), (t, u) => 1 - u * .6), gain(env(band(noise(.55), (t, u) => 700 + 1900 * u, 1.2), (t, u) => (.5 + .5 * Math.abs(Math.sin(t * 160))) * (1 - u)), .8)), .35, .5, 3500));
    // ---- mine
    yield M; M.jab = norm(sum(whoosh(.18, 480, 1800, .75), gain(cloth(.16, 3), .25))); yield M; M.slip = norm(sum(gain(norm(cloth(.24, 5, 850)), .8), gain(whoosh(.24, 260, 700, .6), .8))); yield M; M.duck = norm(sum(gain(norm(cloth(.32, 6, 620)), .9), gain(whoosh(.34, 170, 460, .6), .9))); yield M; M.ring = norm(env(sum(tone(1.5, 2960, .55), gain(tone(1.5, 2977, .5), .6)), t => Math.min(1, t * 8)));
    // ---- what comes at him
    yield M; M.throw = norm(sum(whoosh(.34, 130, 760, .8, 1.0), gain(cloth(.3, 5, 700), .35))); yield M; M.wind = norm(sum(gain(norm(cloth(.42, 6, 560)), .8), gain(norm(env(band(noise(.5), 260, 1.2), (t, u) => u * u * (1 - u) * 6)), .7))); yield M; M.slow = norm(sum(sub(1.2, 132, 33, .4, .28, 60), gain(whoosh(.8, 1500, 170, .4), .5))); yield M; M.past = norm(sum(whoosh(.46, 140, 1250, .62, .8), gain(whoosh(.55, 60, 220, .5), 1.0))); yield M; M.close = norm(sum(whoosh(.24, 2600, 5200, .5), gain(tone(.5, 1244.5, .09), .25), gain(tone(.5, 1866, .07), .15))); yield M; M.struckLow = norm(room(sum(sub(.9, 120, 32, .26, .05), gain(env(band(noise(.1), 260, .8), t => ex(t, .02)), 1.1)), .4, .6, 800)); yield M; M.yank = norm(sum(whoosh(.2, 300, 1500, .4), gain(cloth(.2, 4, 900), .5)));
    // ---- voices: throat and nose, no words
    yield M; M.laugh = norm(room(sum(...[[0, .16, 104, 86, 1], [.19, .15, 100, 82, .9], [.37, .15, 96, 78, .8], [.56, .22, 90, 66, .62]].map(([d, l, a, b, g]) => late(gain(norm(huff(l, a, b, 1.15, .5)), g), d))), .22, .35, 2600)); yield M; M.growl = norm(room(huff(.85, 64, 78, .85, 1), .25, .4, 1800)); yield M; M.taunt = norm(room(sum(...[[0, .17, 92, 112, 1.1, .8], [.2, .14, 104, 96, 1.4, .7], [.42, .2, 110, 128, 1.25, 1], [.66, .3, 118, 74, 1, .9]].map(([d, l, a, b, o, g]) => late(gain(norm(huff(l, a, b, o, .25)), g), d))), .2, .3, 2800)); yield M; M.yelp = norm(room(sum(norm(huff(.26, 150, 92, 1.5, .2)), late(gain(norm(huff(.2, 96, 70, 1.1, .5)), .4), .24)), .25, .35, 3000)); yield M; M.hm = norm(env(sum(tone(.55, 98, .5, 20), gain(tone(.55, 196, .3, 20), .5), gain(tone(.55, 294, .2, 20), .2), gain(low(noise(.55), 200), .3)), (t, u) => Math.sin(Math.PI * Math.min(1, u * 1.15)) ** .6 * (1 + .25 * Math.sin(TAU * 4 * t))));
    // ---- iron and wood
    yield M; M.lamp = norm(room(iron(412, 2.4, [[1, .7, .75], [2.32, .55, .5], [3.61, .5, .34], [5.2, .35, .2], [7.4, .25, .1], [.51, .3, .4]]), .4, .9, 5000)); yield M; M.chain = norm(room(sum(...Array.from({ length: 16 }, (x, i) => late(gain(iron(1700 + 1500 * Math.abs(rnd()), .07, [[1, .6, .012], [2.7, .3, .006]]), (1 - i / 18) * (.4 + .6 * Math.abs(rnd()))), i * .055 + .03 * Math.abs(rnd())))), .3, .5, 5000)); yield M; M.bag = norm(room(sum(sub(.6, 104, 40, .16, .05), gain(env(band(noise(.14), 420, .8), t => ex(t, .03)), 1), gain(env(band(noise(.3), 1400, .8), (t, u) => (1 - u) ** 3), .12)), .35, .5, 1100)); yield M; M.thud = norm(room(sum(sub(.3, 130, 70, .06, .03), gain(env(band(noise(.09), 700, .8), t => ex(t, .014)), .9), late(gain(env(band(noise(.06), 900, .8), t => ex(t, .01)), .35), .20)), .35, .45, 2200)); yield M; M.hook = norm(room(sum(iron(2150, .3, [[1, .5, .05], [1.63, .35, .03], [2.9, .2, .015]]), late(gain(iron(1900, .25, [[1, .5, .04], [1.63, .3, .02]]), .5), .11), late(gain(norm(cloth(.3, 4, 700)), .35), .05)), .35, .5, 5000));
    yield M; M.dark = norm(room(sum(sub(1.7, 58, 41, .8, .5, 5), gain(env(low(noise(1.7), 160), (t, u) => Math.sin(Math.PI * u)), 1.2)), .4, .8, 700)); yield M; M.final = norm(room(sum(sub(2.0, 190, 27, .65, .07), gain(env(band(noise(.16), 700, .7), t => ex(t, .028)), 1.2), gain(tone(1.6, 55, .8, 60), .3)), .5, 1.2, 1700));
    // ---- the drum, and four notes at the end
    yield M; M.tom = norm(sum(sub(.42, 142, 78, .13, .03), gain(env(band(noise(.05), 700, .8), t => ex(t, .009)), .5))); yield M; M.brush = norm(env(high(band(noise(.11), 3300, .7), 1200), (t, u) => Math.min(1, t * 160) * ex(t, .026))); yield M; M.kick = norm(sum(sub(.34, 118, 46, .10, .03), gain(env(band(noise(.02), 1500, .8), t => ex(t, .004)), .3))); yield M; M.good = norm(sum(...[[392, 0], [493.9, .07]].map(([f, d]) => late(gain(strike(.5, [[f, .7, .12], [f * 2, .25, .06], [f * 3, .1, .03]]), .8), d))));
    yield M; M.last = norm(room(sum(...[[196, 0, .9], [293.7, .16, .7], [392, .34, .7], [493.9, .54, .6], [587.3, .80, .4]].map(([f, d, g]) => late(gain(env(sum(tone(2.8, f, .9, 60), gain(tone(2.8, f * 2, .4, 60), .2)), (t, u) => 1 - u), g), d))), .45, 1.2, 2200));
    return M;
  }
  const make = R => { let m; const g = parts(R); for (let x = g.next(); ; x = g.next()) { m = x.value; if (x.done) return m; } }, prepare = async (breathe = () => new Promise(k => setTimeout(k, 0))) => { const g = parts(RATE); let t = Date.now(); for (let x = g.next(); ; x = g.next()) { if (x.done) return x.value; if (Date.now() - t > 24) { await breathe(); t = Date.now(); } } };
  const TUNE = [1, 1.122, 1.26, 1.335, 1.498];
  /** [name, loudness, seconds later, speed] */
  const CUES = {
    start: () => [['smack', .4], ['slip', .3, .1]], slip: () => [['slip', .40]], duck: () => [['duck', .5]], throwMe: () => [['jab', .42]], air: () => [['jab', .5, 0, .8]], raise: x => [['pat', .34, 0, 1.1], ['creak', .07, .04]], no: () => [['hm', .30, 0, .82]], good: () => [['good', .16], ['hm', .24, .05]],
    // the better the moment, the harder the crack
    pop: x => { const q = x.q, b = x.big || 0, r = { jab: 1.10, cross: .98, hook: .90, uppercut: .84, clap: 1.05 }[x.c] || 1; return [['crack', .22 + .85 * q * q + .3 * b, 0, r], ['smack', .62 + .25 * q, 0, r], ['weight', .35 + .45 * q + .4 * b, .002, r * (x.brick ? .92 : 1)], ['air', .10 + .20 * q, .012], ...(x.c === 'clap' ? [] : [['tom', .20 + .24 * q, 0, (TUNE[x.n || 0] || 1)]]), ...(b > 1 ? [['final', 1.1], ['body', .8, .01]] : [])]; },
    wind: x => [['wind', .5, 0, 1.0 / Math.max(.5, (x || 1) * 1.6)]], throw: x => [['throw', .75]], slow: () => [['slow', .5]], past: () => [['past', .8]], close: () => [['close', .32]], block: () => [['smack', .9, 0, .9], ['weight', .9], ['crack', .3, 0, .8], ['breath', .22, .12, 1.3]], struck: () => [['body', .9], ['struckLow', .9], ['smack', .7], ['ring', .15, .05]], yank: () => [['yank', .55]], laugh: x => [['laugh', .55 * (x || 1), .08]], growl: x => [['growl', .5 * (x || 1)]], taunt: () => [['taunt', .5, .12]],
    fall: () => [['struckLow', .7, .1], ['thud', .8, .32, .8], ['duck', .5, .2]], up: () => [['slip', .4], ['breath', .3, 0, 1.3], ['smack', .3, .12]], step: x => [['step', .16 + .26 * (x || 0)]], shadow: () => [['dark', .45]], bump: () => [['weight', 1], ['pat', .8], ['hm', .4, .06, 1.25]], strap: () => [['strap', .5], ['yank', .3]],
    rip: () => [['rip', .85], ['yelp', .35, .22]], lamp: () => [['lamp', .55], ['chain', .10, .1]], thud: () => [['thud', .5]], bag: x => [['bag', .9 * x], ['chain', .30 * x, .04], ['yelp', .34, .06, x < 1 ? 1.15 : .95]], silence: () => [], shakes: () => [['yelp', .16, .05, 1.35], ...[0, .19, .38, .57, .76].map(d => ['air', .16, d, .8])], hide: () => [['slip', .34]], pick: () => [['pat', .45], ['creak', .10, .1]], hm: () => [['hm', .5]], hook: () => [['hook', .5]], won: () => [['last', .30, .35]],
  };
  /** What sounds by itself. frame(t, g) -> { one: [[name, gain, delay, rate]], bed: { name: gain }, dull } ; g: { stage, state, scale, ended, story, dark } */
  const BPM = [84, 88, 92, 70, 98, 104, 70, 112, 60];
  class Score {
    constructor() { this.next = .3; this.k = 0; this.br = 1.2; }
    frame(t, g) {
      const one = [], st = g.stage, play = g.state === 'run' && !g.ended, floor = g.state === 'floor'; while (t >= this.br) { if (!g.story || g.ended) one.push([floor ? 'pant' : 'breath', floor ? .30 : g.ended ? .10 : .11, 0, 1]); this.br = t + (floor ? 1.0 : 2.6); }
      while (t >= this.next) {
        const beat = this.k % 8, slow = g.scale < .7, half = 30 / (floor ? 56 : BPM[st] || 80) * (slow ? 1.9 : 1), brick = st >= 4, on = play && !g.story && st !== 6; if (on && !slow) { if (beat === 0 || beat === 4 || brick && beat === 5) one.push(['kick', (brick ? .34 : .20) * (beat === 5 ? .6 : 1), 0, 1]); if (beat % 2 === 1) one.push(['brush', brick ? .12 : .08, 0, 1]); if (brick && (beat === 2 || beat === 6)) one.push(['tom', .20, 0, .75]); if (st >= 5 && beat === 7) { one.push(['tom', .16, 0, .9]); one.push(['tom', .16, half * .5, 1.05]); } if (st === 7 && beat === 3) one.push(['tom', .20, half * .5, .62]); } else if (floor && beat % 4 === 0 || play && slow && beat % 4 === 0) one.push(['kick', .42, 0, .7]);
        this.k++; this.next = Math.max(this.next + half, t - .05);
      }
      const dull = g.scale < .6; return { one, bed: { hall: g.ended ? .05 : .11, fan: .012 }, dull: dull ? 500 + 900 * cl(g.scale) : 11500 };
    }
  }
  const state = G => ({ stage: G.stage, state: G.state, scale: G.scale, ended: G.ended, story: G.story, dark: G.dark });
  class MittsSound {
    constructor(files, made) { this.files = files || {}; this.made = made; this.on = true; this.score = new Score(); this.t = 0; }
    async unlock() {
      if (this.c) { if (this.c.state !== 'running') this.c.resume?.(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      try { const c = this.c = new A(), out = this.out = c.createGain(), lp = this.lp = c.createBiquadFilter(), k = c.createDynamicsCompressor(); lp.type = 'lowpass'; lp.frequency.value = 11500; k.threshold.value = -12; k.ratio.value = 5; out.gain.value = this.on ? .92 : 0; out.connect(k); k.connect(c.destination); lp.connect(out); c.resume?.(); this.b = {}; const m = this.made || make(RATE); this.made = null; for (const n in m) { const b = c.createBuffer(1, m[n].length, RATE); b.getChannelData(0).set(m[n]); this.b[n] = b; }
        this.bed = {}; for (const n of ['hall', 'fan']) { const s = c.createBufferSource(), g = this.bed[n] = c.createGain(); s.buffer = this.b[n]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(lp); s.start(); }
        for (const n in this.files) { const r = atob(this.files[n]), u = new Uint8Array(r.length); for (let i = 0; i < u.length; i++) u[i] = r.charCodeAt(i); c.decodeAudioData(u.buffer, b => { this.b[n] = b; }, () => { }); } } catch (x) { console.warn('sound', x); }
    }
    one(n, g, d = 0, r = 1, bus) { const c = this.c, b = this.b?.[n]; if (!c || !b || !this.on) return; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = r; a.gain.value = g; s.connect(a); a.connect(bus || this.out); s.start(c.currentTime + d); }
    play(cue, x) { for (const [n, g, d, r] of CUES[cue]?.(x) || []) this.one(n, g, d, r); }
    tick(G) { const c = this.c; if (!c) return; if (this.last && G.real < this.last) this.score = new Score(); this.last = G.real; const o = this.score.frame(G.real, state(G)); for (const [n, g, d, r] of o.one) this.one(n, g, d, r, n === 'tom' || n === 'brush' || n === 'kick' ? this.lp : this.out); for (const n in o.bed) this.bed?.[n]?.gain.setTargetAtTime(o.bed[n], c.currentTime, o.bed[n] ? .12 : .012); this.lp.frequency.setTargetAtTime(o.dull, c.currentTime, .06); }
    mute(v) { this.on = !v; if (this.out) this.out.gain.value = v ? 0 : .92; }
    dispose() { this.c?.close?.(); this.c = null; }
  }
  const root = typeof window !== 'undefined' ? window : globalThis; root.MittsSound = Object.assign(MittsSound, { make, parts, prepare, CUES, Score, RATE, state }); if (typeof module !== 'undefined') module.exports = root.MittsSound;
})();
