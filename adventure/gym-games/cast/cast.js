/* Two characters for close play: Coach Bruno (old bear) and Brick (bulldog heavyweight).
 *   GymCast.load('bruno' | 'brick', { dir, renderer }) -> Promise<body>      one file each: dir + 'bruno.glb', dir + 'brick.glb'
 * Outside as CastBody's (bones by the same names, rest, inv, rig, meshes, hand, curl, fingers, values, own, fill, after, refresh, dispose), so Puppet and HandKin move them.
 *   body.after(null, null, seconds)  or  body.update(dt)   every frame, after the pose is on the bones
 *   body.mood(name, k, speed)   Bruno: neutral smile stern surprise soft sad ; Brick: neutral smile anger surprise sulk
 *   body.say(text, speed) ; body.blink() ; body.look(point | null, share) : eyes and head follow a point of the world (a Vector3 that may move)
 *   body.hand = { L, R } : relaxed open point grip fist hold (Bruno) ; body.face.set(channel, value) for more
 *   body.scale : factor from this body's own metres to his real size ; body.pads : measures of his hands for HandKin ({ pad: body.pads })
 * Own metres, y up, he faces +z, his left is +x. */
(() => {
  'use strict';
  if (typeof window === 'undefined' || !window.THREE) return;
  const T = THREE, D = Math.PI / 180, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  // helper bones of the cast (own work, from cast-body.js)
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

return { LionHelpers };
})();
  // ---------------------------------------------------------------- the one file
  const TYPE = { pos: Uint16Array, nor: Int8Array, uv: Uint16Array, ji: Uint8Array, jw: Uint8Array, col: Uint8Array };
  function unpack(buf) { const d = new DataView(buf); if (d.getUint32(0, true) !== 0x46546C67) throw Error('GymCast: not a character file'); const n = d.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))); return { J, at: 28 + n, buf }; }
  const view = (F, C, [o, n]) => new C(F.buf, F.at + o, n);
  function picture(F, name, srgb, aniso) {
    const [o, n] = F.J.pics[name], url = URL.createObjectURL(new Blob([new Uint8Array(F.buf, F.at + o, n)], { type: 'image/webp' }));
    return new Promise((ok, no) => new T.TextureLoader().load(url, t => { URL.revokeObjectURL(url); if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = aniso; ok(t); }, undefined, () => no(Error('GymCast: picture ' + name))));
  }
  // ---------------------------------------------------------------- shapes, added up on the CPU where and when something moved
  class Shapes {
    constructor(mesh, list) {
      this.mesh = mesh; const g = mesh.geometry, n = g.attributes.position.count, P = this.P = g.attributes.position.array, ix = g.index.array; this.base = P.slice(); g.attributes.position.usage = g.attributes.normal.usage = T.DynamicDrawUsage;
      const hit = new Uint8Array(n); this.L = list.map(([name, v, d, q]) => { for (const i of v) hit[i] = 1; const f = new Float32Array(d.length); for (let i = 0; i < d.length; i++) f[i] = d[i] * q; return { name, v, d: f, w: 0 }; });
      const key = new Map(), id = new Int32Array(n).fill(-1), at = []; let keys = 0; const k = i => { const s = Math.round(P[i * 3] * 2e4) + '_' + Math.round(P[i * 3 + 1] * 2e4) + '_' + Math.round(P[i * 3 + 2] * 2e4); let a = key.get(s); if (a === undefined) key.set(s, a = keys++); return a; };
      const near = new Uint8Array(n); for (let i = 0; i < ix.length; i += 3) if (hit[ix[i]] || hit[ix[i + 1]] || hit[ix[i + 2]]) near[ix[i]] = near[ix[i + 1]] = near[ix[i + 2]] = 1; const tri = []; for (let i = 0; i < ix.length; i += 3) if (near[ix[i]] || near[ix[i + 1]] || near[ix[i + 2]]) tri.push(ix[i], ix[i + 1], ix[i + 2]);
      for (const i of tri) if (id[i] < 0) id[i] = k(i); for (let i = 0; i < n; i++) if (near[i]) at.push(i); this.tri = Uint32Array.from(tri); this.id = id; this.at = Uint32Array.from(at); this.lo = at.length ? at[0] : 0; this.hi = at.length ? at[at.length - 1] : -1; this.acc = new Float32Array(keys * 3);
      this.N = g.attributes.normal; this.n0 = this.N.array.slice(); this._acc(); this.c0 = new Float32Array(this.acc); // what the same sum gives at rest: only the change goes on the stored normals
    }
    _acc() { const { acc, tri, id, P } = this; acc.fill(0); for (let i = 0; i < tri.length; i += 3) { const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [id[tri[i]], id[tri[i + 1]], id[tri[i + 2]]]) { acc[q * 3] += x; acc[q * 3 + 1] += y; acc[q * 3 + 2] += z; } } for (let i = 0; i < acc.length; i += 3) { const l = 1 / (Math.hypot(acc[i], acc[i + 1], acc[i + 2]) || 1); acc[i] *= l; acc[i + 1] *= l; acc[i + 2] *= l; } }
    mix(val) {
      let diff = false; for (const s of this.L) { const w = val[s.name] || 0, x = Math.abs(w) < .003 ? 0 : w; if (Math.abs(x - s.w) > .003 || (x === 0) !== (s.w === 0)) { s.w = x; diff = true; } } if (!diff || !this.at.length) return false;
      const { P, base, at, id, acc, c0, n0 } = this, A = this.N.array; for (const i of at) { const k = i * 3; P[k] = base[k]; P[k + 1] = base[k + 1]; P[k + 2] = base[k + 2]; }
      for (const s of this.L) { const w = s.w; if (!w) continue; const { v, d } = s; for (let i = 0, j = 0; i < v.length; i++, j += 3) { const k = v[i] * 3; P[k] += d[j] * w; P[k + 1] += d[j + 1] * w; P[k + 2] += d[j + 2] * w; } }
      this._acc(); for (const i of at) { const q = id[i] * 3, e = i * 4; let x = n0[e] / 127 + acc[q] - c0[q], y = n0[e + 1] / 127 + acc[q + 1] - c0[q + 1], z = n0[e + 2] / 127 + acc[q + 2] - c0[q + 2]; const l = 127 / (Math.hypot(x, y, z) || 1); A[e] = x * l; A[e + 1] = y * l; A[e + 2] = z * l; }
      const g = this.mesh.geometry; for (const [a, w] of [[g.attributes.position, 3], [this.N, 4]]) { a.updateRange.offset = this.lo * w; a.updateRange.count = (this.hi - this.lo + 1) * w; a.needsUpdate = true; } return true;
    }
  }
  // ---------------------------------------------------------------- surfaces: same light as the rest of the cast (true hues under the game's exposure)
  const TONE = `#if defined( TONE_MAPPING )
 { vec3 c = max( gl_FragColor.rgb, 0. ) * toneMappingExposure; float m = max( c.r, max( c.g, c.b ) ), a = .62, n = m <= a ? m : a + ( 1. - a ) * ( 1. - exp( -( m - a ) / ( 1. - a ) ) ); c *= n / max( m, 1e-4 ); c = mix( c, vec3( n ), .30 * smoothstep( .8, 3., m ) ); gl_FragColor.rgb = c; }
#endif`;
  /** kind: skin | cloth | eyes | hair. A point's colour is a tint (stored as its root), its alpha a share of the roughness; the relief picture carries roughness in blue. */
  function surface(kind, o, body) {
    const hair = kind === 'hair', eyes = kind === 'eyes', m = new T.MeshStandardMaterial({ map: o.map || null, normalMap: o.relief || null, roughness: 1, metalness: 0, skinning: true, vertexColors: true, side: o.two || hair ? T.DoubleSide : T.FrontSide }); m.vertexAlphas = true; m.name = kind; if (o.depth) m.normalScale.set(o.depth, o.depth); if (hair) { m.alphaTest = .4; m.alphaToCoverage = !!o.aa; }
    const spec = o.spec ?? .7; m.onBeforeCompile = sh => { let f = sh.fragmentShader; sh.uniforms.castFill = body.fill; sh.uniforms.wet = body.wet;
      f = f.replace('#include <common>', '#include <common>\nuniform float castFill; uniform float wet;').replace('#include <color_fragment>', 'float castRough = vColor.a * vColor.a; diffuseColor.rgb *= vColor.rgb * vColor.rgb;' + (hair ? '' : ' diffuseColor.a = 1.;'))
        .replace('#include <roughnessmap_fragment>', o.relief ? 'float roughnessFactor = clamp( texture2D( normalMap, vUv ).b * castRough, .06, 1. );' : 'float roughnessFactor = max( .05, castRough );')
        .replace('#include <normal_fragment_maps>', o.relief ? T.ShaderChunk.normal_fragment_maps.replace(/vec3 mapN = texture2D\(\s*normalMap,\s*vUv\s*\)\.xyz \* 2\.0 - 1\.0;/, 'vec3 mapN; { vec2 bn = texture2D( normalMap, vUv ).xy * 2. - 1.; mapN = vec3( bn, sqrt( max( .02, 1. - dot( bn, bn ) ) ) ); }') : '#include <normal_fragment_maps>')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n reflectedLight.directSpecular *= ${eyes ? '1.2' : spec.toFixed(2)}; reflectedLight.indirectSpecular *= ${spec.toFixed(2)};`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * castFill;' + (eyes ? ' { float bl = step( castRough, .3 ); totalEmissiveRadiance += diffuseColor.rgb * bl * .16; vec3 en = normalize( normal ); totalEmissiveRadiance += vec3( .75, .82, .9 ) * bl * wet * ( .07 * smoothstep( -.30, -.60, en.y ) + .75 * smoothstep( .986, .992, dot( en, normalize( vec3( -.16, -.20, .95 ) ) ) ) ); }' : '')).replace('#include <tonemapping_fragment>', TONE);
      if (hair) f = f.replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1. - smoothstep( .16, .50, abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ) );\n#include <alphatest_fragment>').replace('#include <normal_fragment_begin>', '#undef DOUBLE_SIDED\n#include <normal_fragment_begin>\n { vec3 vd = normalize( vViewPosition ); normal = normalize( normal + vd * max( 0., .30 - dot( normal, vd ) ) ); }').replace('#include <alphatest_fragment>', o.aa ? 'if ( diffuseColor.a < .05 ) discard;' : 'if ( diffuseColor.a < .42 ) discard; diffuseColor.a = 1.;');
      sh.fragmentShader = f; };
    const key = ['gymcast', kind, !!o.relief, !!o.map, spec, !!o.aa].join('|'); m.customProgramCacheKey = () => key; return m;
  }
  // ---------------------------------------------------------------- the face: channels on springs, blinks, words, gaze
  // speed of each part of a face: lids first, brows next, mouth and head after
  const RATE = { lid: 15, lidL: 11, tilt: 9, brow: 8, mouth: 9, jaw: 17, head: 5.5 }, KIND = c => /^lidL/.test(c) ? 'lidL' : /^lidT/.test(c) ? 'tilt' : /^lid/.test(c) ? 'lid' : /^brow|^nose/.test(c) ? 'brow' : c === 'jaw' ? 'jaw' : /^(nod|turn|roll|fwd)$/.test(c) ? 'head' : 'mouth';
  const VOW = { a: [.85, 0], e: [.55, 0], i: [.35, -.1], o: [.7, .8], u: [.35, 1], y: [.35, 0], 'а': [.85, 0], 'е': [.5, 0], 'ё': [.65, .7], 'и': [.35, 0], 'о': [.7, .8], 'у': [.35, 1], 'ы': [.4, 0], 'э': [.6, 0], 'ю': [.35, .9], 'я': [.8, 0] }, SHUT = /[mbpмбпמבפ]/, HEB = /[\u05d0-\u05ea]/;
  class Face {
    constructor(moods, seed) { this.moods = moods; this.v = {}; this.w = {}; this.to = {}; this.name = 'neutral'; this.t = 0; this.tr = []; this.next = 1.2; this.bl = []; this.seed = seed; this.auto = true; this.life = 1; this.add = {}; for (const m of Object.values(moods)) for (const c in m) { this.v[c] ??= 0; this.w[c] = 0; this.to[c] ??= 0; } this.put('neutral', 1); }
    rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
    /** At once, without a way there. */
    put(name, k = 1) { this.set(name, k); for (const c in this.to) { this.v[c] = this.to[c]; this.w[c] = 0; } }
    set(name, k = 1, speed = 1) { const m = this.moods[name], z = this.moods.neutral; if (!m) return; this.name = name; this.speed = speed; for (const c in this.to) { const a = z[c] || 0; this.to[c] = a + ((m[c] || 0) - a) * k; } }
    blink(slow = 1) { this.bl.push([this.t, slow]); }
    say(text, speed = 1, energy = 1) { let t = .12; const K = [[0, 0, 0]], s = text.toLowerCase(); let beat = 0; for (let i = 0; i < s.length; i++) { const c = s[i], v = VOW[c]; if (v) { const st = beat++ % 2 ? .75 : 1; K.push([t += .055 / speed, v[0] * st * energy, v[1]]); t += .06 / speed; } else if (SHUT.test(c)) { K.push([t += .045 / speed, 0, 0]); if (HEB.test(c)) K.push([t += .08 / speed, .6 * energy, 0]); } else if (HEB.test(c)) { K.push([t += .06 / speed, .12 * energy, 0]); if (beat++ % 2 === 0) K.push([t += .07 / speed, (c === 'ו' ? .5 : .75) * energy, c === 'ו' ? .8 : 0]); } else if (/[a-zа-я]/.test(c)) { K.push([t += .05 / speed, .14 * energy, 0]); } else if (/[.!?;:]/.test(c)) { K.push([t + .05, 0, 0]); t += .34 / speed; } else if (c === ',') { K.push([t + .05, 0, 0]); t += .2 / speed; } else t += .03 / speed; } K.push([t += .1, 0, 0]); this.tr = [[this.t, K]]; return t; }
    step(dt) {
      this.t += dt; const t = this.t, o = {}; const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let k = 0; k < n; k++) for (const c in this.to) { const w = RATE[KIND(c)] * (this.speed || 1); this.w[c] += h * (w * w * (this.to[c] - this.v[c]) - 1.7 * w * this.w[c]); this.v[c] += h * this.w[c]; }
      for (const c in this.v) o[c] = this.v[c] + (this.add[c] || 0); const L = this.life, S = Math.sin; o.nod = (o.nod || 0) + L * (.7 * S(t * .83 + 1) + .4 * S(t * 1.71)); o.turn = (o.turn || 0) + L * (.8 * S(t * .61) + .4 * S(t * 1.37 + 2)); o.roll = (o.roll || 0) + L * .6 * S(t * .47 + .7); for (const c in o) if (/^brow/.test(c)) o[c] += L * .035 * S(t * (1.1 + c.length * .07) + c.length);
      if (this.auto && t > this.next) { this.blink(); if (this.rnd() < .18) this.bl.push([t + .34, 1]); this.next = t + 2 + this.rnd() * 3.4; } this.bl = this.bl.filter(b => t - b[0] < .5 * b[1]); let b = 0; for (const [a, s] of this.bl) { const u = (t - a) / s; if (u > 0) b = Math.max(b, u < .075 ? sm(u / .075) : u < .11 ? 1 : 1 - sm((u - .11) / .2)); }
      o.blink = b; o.browDown_L = (o.browDown_L || 0) + .1 * b; o.browDown_R = (o.browDown_R || 0) + .1 * b;
      this.tr = this.tr.filter(q => t - q[0] < q[1][q[1].length - 1][0]); this.talking = this.tr.length > 0; for (const [a, K] of this.tr) { const u = t - a; let i = 1; while (i < K.length - 1 && K[i][0] < u) i++; const p = K[i - 1], q = K[i], k = sm((u - p[0]) / Math.max(1e-3, q[0] - p[0])), j = p[1] + (q[1] - p[1]) * k, w = p[2] + (q[2] - p[2]) * k; o.jaw = Math.max(o.jaw || 0, 0) * .5 + j; o.pucker = (o.pucker || 0) + w * .7; o.nod += j * 1.6; const e = .18 * j; o.browUp_L = (o.browUp_L || 0) + e; o.browUp_R = (o.browUp_R || 0) + e; }
      return o;
    }
  }
  // ---------------------------------------------------------------- one body
  const CURL = { relaxed: { all: .34, Thumb: .2 }, open: { all: .05, Thumb: 0 }, point: { all: .92, Index: 0, Thumb: .75 }, grip: { all: .66, Thumb: .6 }, hold: { all: .28, Thumb: .05 }, fist: { all: 1, Thumb: 1 } };
  const _a = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _q3 = new T.Quaternion(), _p = V(), _s = V(), X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
  class Body {
    constructor(id, o) { this.id = id; this.o = o; this.group = new T.Group(); this.group.name = id + ': close body'; this.open_ = false; this.group.updateMatrixWorld = f => { if (this.open_) T.Object3D.prototype.updateMatrixWorld.call(this.group, f); }; this.meshes = []; this.mix = []; this.values = {}; this.hand = { L: null, R: null }; this.curl = { L: {}, R: {} }; this.own = {}; this.fill = { value: .03 }; this.wet = { value: 0 }; this.trash = []; this.bend = []; this.last = null; this.time = 0; this.ms = 0; this.gaze = { on: null, share: .55, x: 0, z: 0, hx: 0, hz: 0 }; }
    /** Bones take part in the walk through the scene only when asked. */
    refresh() { this.open_ = true; try { this.group.updateMatrixWorld(true); } finally { this.open_ = false; } }
    async open() {
      const u = this.o.dir + this.id + '.glb' + (this.o.version ? '?v=' + this.o.version : ''), r = await fetch(u); if (!r.ok) throw Error('GymCast: ' + u + ' ' + r.status); const F = unpack(await r.arrayBuffer()), J = F.J; this.rig = { id: this.id, bones: J.bones, helpers: J.helpers, fist: J.fist, height: J.height, skull: J.skull }; this.pads = J.pads; this.info = J.info; this.scale = J.height / J.skull;
      const aniso = Math.min(4, this.o.renderer?.capabilities?.getMaxAnisotropy?.() || 1), aa = !!this.o.renderer?.getContext?.().getContextAttributes?.()?.antialias, names = Object.keys(J.pics), pics = Object.fromEntries((await Promise.all(names.map(n => picture(F, n, /colour/.test(n), aniso)))).map((t, i) => [names[i], t])); this.trash.push(...Object.values(pics));
      const top = this.topNode = new T.Group(); top.name = 'Rig'; this.group.add(top); this.bone = {}; this.inv = {}; this.rest = {}; this.wrest = {};
      for (const b of J.bones) { const x = new T.Bone(); x.name = b.name.replace(/[.\s]/g, ''); x.position.fromArray(b.t); x.quaternion.fromArray(b.q); (this.bone[b.parent] || top).add(x); this.bone[b.name] = x; this.inv[b.name] = new T.Matrix4().fromArray(b.ibm); this.rest[b.name] = { q: x.quaternion.clone(), p: x.position.clone() }; const q = new T.Quaternion(); _a.copy(this.inv[b.name]).invert().decompose(_p, q, _s); this.wrest[b.name] = q.invert(); }
      const S = this.skeleton = new T.Skeleton(J.bones.map(b => this.bone[b.name]), J.bones.map(b => this.inv[b.name].clone())), mats = {};
      for (const [n, m] of Object.entries(J.mats)) { mats[n] = surface(m.kind, { ...m, map: pics[m.map], relief: pics[m.relief], aa }, this); this.trash.push(mats[n]); }
      for (const e of J.meshes) {
        const g = new T.BufferGeometry(), A = k => view(F, TYPE[k], e[k]), p = A('pos'), P = new Float32Array(p.length); for (let i = 0; i < p.length; i++) P[i] = p[i] * e.sc + e.lo[i % 3];
        g.setAttribute('position', new T.BufferAttribute(P, 3)); const N = new T.BufferAttribute(A('nor').slice(), 4, true); g.setAttribute('normal', N); g.setAttribute('uv', new T.BufferAttribute(A('uv').slice(), 2, true)); g.setAttribute('skinIndex', new T.BufferAttribute(A('ji').slice(), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(A('jw').slice(), 4, true)); g.setAttribute('color', new T.BufferAttribute(A('col').slice(), 4, true)); g.setIndex(new T.BufferAttribute(view(F, e.n < 65536 ? Uint16Array : Uint32Array, e.ix).slice(), 1));
        const m = new T.SkinnedMesh(g, mats[e.mat]); m.name = this.id + ': ' + e.name; m.bind(S, new T.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = e.shadow; m.userData.part = e.name; m.userData.bones = J.bones.map(b => b.name); this.group.add(m); this.meshes.push(m); this.trash.push(g);
        if (e.shapes.length) this.mix.push(new Shapes(m, e.shapes.map(([n, v, d, q]) => [n, view(F, Uint16Array, v).slice(), view(F, Int8Array, d).slice(), q])));
      }
      if (J.helpers) { this.helpers = new LionHelpers(J.helpers, null); for (const b of J.helpers.bones) if (this.bone[b.name]) this.helpers.b[b.name] = this.bone[b.name]; }
      this.fingers = Object.keys(J.fist || {}).filter(n => this.bone[n]).map(n => ({ n, b: this.bone[n], r: this.rest[n].q, f: new T.Quaternion(...J.fist[n]), s: n.slice(-1), k: n.replace(/\d.*/, '') }));
      this.face = new Face(J.moods, this.id.length * 977 + 13); this._bends(); this.refresh(); return this;
    }
    mood(name, k = 1, speed = 1) { const key = name + '|' + k.toFixed(2) + speed; if (this.moodKey === key) return; this.moodKey = key; this.face.set(name, k, speed); }
    /** Moves the lips to these words; gives back how long that takes (seconds). */
    say(text, speed = 1, energy = 1) { if (!text) { this.face.tr = []; return 0; } return this.face.say(text, speed, energy); }
    blink(slow) { this.face.blink(slow); }
    /** Eyes and head follow a point of the world; null: straight ahead. share: how much of the way the head takes. */
    look(p, share = .55) { this.gaze.on = p || null; this.gaze.share = share; }
    _bends() {
      const P = n => V().setFromMatrixPosition(_a.copy(this.inv[n]).invert()), names = new Set(this.mix.flatMap(m => m.L.map(s => s.name))), a = V(), b = V(), c = V(), at = (n, v) => v.setFromMatrixPosition(this.bone[n].matrixWorld), ang = () => a.sub(b).negate().angleTo(c.sub(b)) / D;
      for (const s of ['L', 'R']) for (const [k, p, m, e, full] of [['Fold_Knee.', 'UpLeg.', 'LowLeg.', 'Foot.', 105], ['Fold_Elbow.', 'UpperArm.', 'Forearm.', 'Hand.', 95]]) if (names.has(k + s)) { a.copy(P(p + s)); b.copy(P(m + s)); c.copy(P(e + s)); const r = ang(); this.bend.push(() => { at(p + s, a); at(m + s, b); at(e + s, c); this.values[k + s] = clamp((ang() - r) / full); }); }
    }
    /** Turns a bone about the axes of the resting body, on top of what the pose has just written. */
    _turn(n, x, y, z) { const o = this.bone[n], r = this.rest[n]; if (!o) return; if (r.last && o.quaternion.equals(r.last)) o.quaternion.copy(r.base); (r.base ||= new T.Quaternion()).copy(o.quaternion); for (const [ax, v] of [[Y, y], [X, x], [Z, z]]) if (v) o.quaternion.multiply(_q.setFromAxisAngle(_p.copy(ax).applyQuaternion(this.wrest[n]), v * D)); (r.last ||= new T.Quaternion()).copy(o.quaternion); }
    /** Puppet hands over upper arm and forearm turned half round about their own length (its elbow axis points the other way than at rest; nearly straight arms do not have it).
     *  On a body whose sleeves and muscles have a front and a back that wrings the shoulder, so the half turn is taken out here; the hand keeps its place and turn. */
    _arms() {
      this.unw ||= { L: { on: false, last: {}, base: {} }, R: { on: false, last: {}, base: {} } }; const N = ['UpperArm.', 'Forearm.', 'Hand.'], H = _q2.set(0, 1, 0, 0);
      for (const S of ['L', 'R']) {
        const u = this.unw[S], B = N.map(n => this.bone[n + S]); if (!B[2]) return; B.forEach((b, i) => { if (u.last[i] && b.quaternion.equals(u.last[i])) b.quaternion.copy(u.base[i]); (u.base[i] ||= new T.Quaternion()).copy(b.quaternion); });
        // turn of the upper arm about its own length, against rest, both seen from the chest
        const q = _q.copy(this.bone['Shoulder.' + S].quaternion).multiply(B[0].quaternion), r = (this.r2 ||= {})[S] ||= this.rest['Shoulder.' + S].q.clone().multiply(this.rest['UpperArm.' + S].q).invert(); q.premultiply(r); const t = Math.abs(2 * Math.atan2(q.y, q.w)) / D, tw = t > 180 ? 360 - t : t; if (tw > 112) u.on = true; else if (tw < 68) u.on = false;
        if (u.on) { B[0].quaternion.multiply(H); B[1].quaternion.premultiply(H).multiply(H); B[2].quaternion.premultiply(H); } // a half turn is its own way back (the sign of a quaternion does not matter)
        // a nearly straight arm needs no turn of the upper arm: the forearm, which has its own helpers for that, takes it over
        q.copy(this.bone['Shoulder.' + S].quaternion).multiply(B[0].quaternion).premultiply(r); let v = 2 * Math.atan2(q.y, q.w); if (v > Math.PI) v -= 2 * Math.PI; else if (v < -Math.PI) v += 2 * Math.PI; const f = B[1].quaternion, bend = 2 * Math.acos(clamp(Math.hypot(f.w, f.y))) / D, a = v * (1 - .6 * sm((bend - 30) / 90)); u.twist = [v / D, bend, a / D];
        _q3.setFromAxisAngle(Y, -a); B[0].quaternion.multiply(_q3); _q3.setFromAxisAngle(Y, a); B[1].quaternion.premultiply(_q3);
        B.forEach((b, i) => (u.last[i] ||= new T.Quaternion()).copy(b.quaternion));
      }
    }
    _set(n, x, y, z) { const o = this.bone[n]; if (!o) return; o.quaternion.copy(this.rest[n].q); for (const [ax, v] of [[Z, z], [Y, y], [X, x]]) if (v) o.quaternion.multiply(_q.setFromAxisAngle(_p.copy(ax).applyQuaternion(this.wrest[n]), v)); }
    _look(dt, f) {
      const g = this.gaze; let x = this.own.lookx || 0, z = this.own.lookz || 0, hx = 0, hz = 0; if (g.on) { const e = this.info.eye; this.refresh(); _a.multiplyMatrices(this.bone.Head.matrixWorld, this.inv.Head).invert(); _p.copy(g.on).applyMatrix4(_a); _p.x -= e[0]; _p.y -= e[1]; _p.z -= e[2]; const base = this.rest.Head.last && this.bone.Head.quaternion.equals(this.rest.Head.last); let yaw = Math.atan2(_p.x, Math.max(_p.z, .02)) / D, pit = -Math.atan2(_p.y, Math.hypot(_p.x, _p.z)) / D; if (base) { yaw += g.hx; pit += g.hz; } hx = clamp(yaw * g.share, -48, 48); hz = clamp(pit * g.share, -26, 34); const over = v => Math.sign(v) * Math.max(0, Math.abs(v)); x += clamp(over(yaw - hx), -26, 26); z += clamp(over(pit - hz), -16, 18); }
      const k = dt > 0 ? 1 - Math.exp(-dt * 6) : 1, e = dt > 0 ? 1 - Math.exp(-dt * 26) : 1; g.hx += (hx - g.hx) * k; g.hz += (hz - g.hz) * k; g.x += (x - g.x) * e; g.z += (z - g.z) * e; if (Math.abs(x - g.x) > 14 && this.face.t - (this.lastb || -9) > 1.2) { this.lastb = this.face.t; this.face.blink(.8); }
    }
    after(rig, M, now) {
      this._arms(); const t0 = performance.now(), raw = this.last == null ? 0 : now - this.last, jump = raw < 0 || raw > .5, dt = jump ? 0 : Math.min(raw, .1); this.last = now; this.time += dt; const f = this.f = this.face.step(dt || 1e-4), J = this.rig, V_ = this.values, g = this.gaze, h = this.headShare ?? 1, I = this.info; this._look(dt, f);
      const nod = (f.nod || 0), turn = (f.turn || 0); this._turn('Neck', (.3 * (nod + g.hz) + (f.fwd || 0)) * h, .35 * (turn + g.hx) * h, .25 * (f.roll || 0) * h); this._turn('Head', (.7 * (nod + g.hz) - (f.fwd || 0)) * h, .65 * (turn + g.hx) * h, .75 * (f.roll || 0) * h);
      for (const c in f) V_[c] = f[c]; this.wet.value = clamp(f.wet || 0); V_.jaw = clamp(f.jaw || 0, 0, 1.25); const gx = clamp(g.x, -26, 26), gz = clamp(g.z, -16, 18);
      if (I.lids) for (const s of ['L', 'R']) { const o = f['lid_' + s] || 0, c = o + (1 - o) * f.blink, low = clamp((f['lidL_' + s] || 0) + .25 * f.blink); this._set('Eye.' + s, gz * D, gx * D, 0); this._set('Lid.' + s, clamp(c * I.lids.close + clamp(gz, -10, 14) * D * .55 * (1 - c), -.45, I.lids.close), 0, (s === 'L' ? -1 : 1) * (f['lidT_' + s] || 0) * (1 - f.blink)); this._set('LidLow.' + s, -low * I.lids.low, 0, 0); V_['under_' + s] = low; }
      else { V_.blink = clamp((f.lid_L || 0) + (1 - (f.lid_L || 0)) * f.blink, -.4, 1.05) * (I.blink || 1); for (const s of ['L', 'R']) { V_['eye_' + s] = Math.max(0, f['open_' + s] || 0) * (1 - f.blink); this._set('Eye.' + s, gz * D, gx * D, 0); } V_.gazeLeft = clamp(-gx / 22) * .5; V_.gazeRight = clamp(gx / 22) * .5; V_.jaw = clamp(f.jaw || 0, 0, 1.2); V_.open = clamp((f.open || 0) + (f.jaw || 0) * .9, 0, 1.2); V_.jowls = clamp((f.jaw || 0) * .45); }
      const k = jump || !dt ? 1 : 1 - Math.exp(-dt * 16); for (const x of this.fingers) { const P = CURL[this.hand[x.s] || 'relaxed'] || CURL.relaxed, to = P[x.k] ?? P.all, c = this.curl[x.s], v = c[x.k] = (c[x.k] ?? to) + (to - (c[x.k] ?? to)) * (x.n.includes('1.') ? k : 0); x.b.quaternion.copy(_q.identity().slerp(x.f, v)).premultiply(x.r); }
      this.helpers?.update(.5 - .5 * Math.cos(this.time * 1.85)); this.refresh(); for (const j of this.bend) j(); for (const m of this.mix) m.mix(V_); this.ms += (performance.now() - t0 - this.ms) * .05;
    }
    update(dt) { this.after(null, null, (this.last ?? 0) + dt); }
    stats() { let t = 0, v = 0; for (const o of this.meshes) { t += o.geometry.index.count / 3; v += o.geometry.attributes.position.count; } return { triangles: t, calls: this.meshes.length, points: v, bones: this.skeleton.bones.length, ms: +this.ms.toFixed(3) }; }
    dispose() { this.group.parent?.remove(this.group); for (const m of this.meshes) this.group.remove(m); for (const x of this.trash) { x.dispose?.(); if (x.isTexture) x.image = undefined; } this.skeleton?.dispose(); this.trash = []; this.meshes = []; this.mix = []; }
  }
  window.GymCast = { Body, Face, load: (id, o) => new Body(id, o).open() };
})();
