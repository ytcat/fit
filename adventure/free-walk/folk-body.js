/* Townsfolk of the morning run: seven light bodies (one draw call each) that Puppet moves like the lion.
 *   const folk = await Folk.load({ renderer, url: 'folk.json' })   or   { renderer, json: <object or text> }
 *   const b = folk.make('baker')      ids: kid baker porter flower paper old runner (Folk.ids). Same person twice: make() again, the picture and the mesh are shared.
 *   const p = new Puppet(b, moves)    p.write(pose), then b.update(dt)  (or b.after(null, null, seconds) as with a CastBody)
 *   b.hand = { L, R } : relaxed open point fist ; b.smile 0..1 ; b.mouth 0..1 (open) ; b.blink() ; b.say(seconds) lips move ; b.wag 0..1 the tail
 *   b.height : metres from sole to skull (the lion is about 2.05) ; b.fill.value : share of own colour in the dark ; b.dispose() ; folk.dispose()
 * Outside as LionBody: group, bone, inv, rest, rig, meshes, material, geometry. Metres, y up, faces +z, his left is +x. */
(() => {
  'use strict';
  const T = THREE, D = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  // ---- what a body is made of, drawn from the place on the resting body (no pictures): fur in strands away from the nose, weave, knit, seams, hems, laces, nails
  // folkM: x material (1 head 2 eye 3 fur 4 hand 5 jersey 6 knit 7 twill 8 canvas 9 leather 10 rubber 11 metal 12 paper 13 mouth 14 sneaker 15 sole 16 smooth), y way to the hem in mm (hand: to a fingertip, shoe: height over the sole), z side seam (shoe: heel to toe, hand: back +), w front seam or armhole (shoe: across)
  const VERT = `
attribute vec4 folkM; uniform vec3 folkN, folkS, folkT; varying vec3 vR; varying vec3 vRn; varying vec4 vF; varying float vJ;
`, VMAIN = `
 vF = folkM; vR = position; vRn = normal; vJ = 0.;
 if (folkM.x < 1.5) vR -= folkN; else if (folkM.x > 2.5 && folkM.x < 4.5) vR -= position.y > folkN.y - .22 ? folkN : abs(position.x) > .2 ? vec3(sign(position.x) * folkS.x, folkS.yz) : folkT;
 #ifdef USE_SKINNING
  vJ = clamp(4. * skinWeight.x * skinWeight.y, 0., 1.);
 #endif
`, HEAD = `
uniform float folkFill; uniform vec3 folkP, folkC; varying vec3 vR; varying vec3 vRn; varying vec4 vF; varying float vJ;
float fH, fRo; vec3 fSx, fSy;
float fkH(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float fkN(vec3 x) { vec3 i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(mix(mix(fkH(i), fkH(i + vec3(1, 0, 0)), f.x), mix(fkH(i + vec3(0, 1, 0)), fkH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(fkH(i + vec3(0, 0, 1)), fkH(i + vec3(1, 0, 1)), f.x), mix(fkH(i + vec3(0, 1, 1)), fkH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fkL(float d, float w, float px) { float v = max(w, px); return (1. - smoothstep(v * .5 - px * .5, v * .5 + px * .5, abs(d))) * min(1., w / v); }
`, MAIN = `
 fH = 0.; fRo = .86; float fZ = vViewPosition.z, fPx = max(length(dFdx(vR)), length(dFdy(vR))), fMm = fPx * 1000.; float fM = floor(vF.x + .5), fRim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.);
 if (fM == 2.) fRo = .10; else if (fM == 9.) fRo = .42; else if (fM == 10.) fRo = .34; else if (fM == 11.) fRo = .30; else if (fM == 13.) fRo = .35;
 float fOn = 1. - smoothstep(9., 13., fZ);
 if (fOn > 0. && fM != 2. && fM < 16.5) {
  float a = 1., E = vF.y, s = vF.z - 128., t = vF.w - 128.; vec3 C = diffuseColor.rgb;
  if (fM < 4.5) {
   float r = length(vR) + 1e-4, l = log2(r / .0023), k = exp2(floor(l)), f = 1. - smoothstep(.0014, .0036, fPx); vec3 d = vR / r;
   float n = mix(fkN(d * k + r * 26.), fkN(d * k * 2. + r * 26.), fract(l)), c = fkN(vR * 24.), wet = 0.;
   #ifdef USE_MAP
    if (fM == 1.) wet = 1. - smoothstep(.018, .045, dot(texelColor.rgb, vec3(.33)));
   #endif
   float palm = fM == 4. ? smoothstep(10., -45., s) : 0., q = (1. - wet) * (1. - palm * .8);
   a = 1. + q * ((n - .5) * .46 * f + (c - .5) * .20) + q * fRim * .35; fH = q * ((n - .5) * .0010 * f + (c - .5) * .0010); fRo = mix(.90, .30, wet);
   if (fM == 4.) { C = mix(C, C * .55 + vec3(.10, .055, .045), palm * .7); float nail = 1. - smoothstep(13. - fMm * .5, 14. + fMm * .5, E); C = mix(C, vec3(.030, .022, .018), nail * .9); a = mix(a, 1., nail); fRo = mix(fRo, .34, nail); fH += .0015 * nail; a *= 1. - .16 * (smoothstep(16., 30., E) - smoothstep(40., 70., E)) * (1. - palm); }
  } else if (fM < 8.5) {
   vec3 an = abs(vRn); vec2 q = an.z > max(an.x, an.y) ? vR.xy : an.x > an.y ? vR.zy : vR.xz;
   float w = fkN(vR * 5.), n = fkN(vec3(vR.x * 5., vR.y * 13., vR.z * 5.) + w * 3.2), rd = smoothstep(.30, .85, n) * smoothstep(.25, .6, fkN(vR * 6. + 7.)); // creases, more of them where a joint bends
   float fo = .40 + 1.1 * vJ; if (fM == 8.) fo = .25; fH = rd * .017 * fo + w * .008; a = 1. + (rd - .45) * .22 * fo + (w - .5) * .12 + fRim * (fM == 6. ? .35 : .18);
   float thread = 1.;
   if (fM == 5.) { float f = 1. - smoothstep(.0012, .0026, fPx); a *= 1. + .07 * f * sin(q.x * 1500.) * sin(q.y * 1250. ); }
   else if (fM == 6.) { float f = 1. - smoothstep(.0022, .0060, fPx), u = q.x / .0115, v = q.y / .0095 + abs(fract(u) - .5) * 1.5, st = (.5 + .5 * cos(6.2832 * (fract(u) * 2. - 1.) * 1.)) * .5 + .5 * abs(sin(v * 3.1416)); a *= 1. + (st - .62) * .85 * f; fH += st * .0028 * f; fRo = .95; }
   else if (fM == 7.) { float f = 1. - smoothstep(.0013, .0030, fPx); a *= 1. + .15 * f * sin((q.x + q.y) * 1050.) + .10 * (fkN(vR * vec3(260., 40., 260.)) - .5); thread = 1.55; fRo = .82; }
   else { float f = 1. - smoothstep(.0013, .0030, fPx); a *= 1. + .13 * f * sin(q.x * 1150.) * sin(q.y * 1150.); thread = 1.35; }
   float dash = smoothstep(.28, .40, abs(fract(dot(vR, vec3(1.)) * 88.) - .5) * 2.) , he = fM == 8. ? 6. : fM == 6. ? 26. : 19.;
   a *= mix(.60, 1., smoothstep(0., 3.5, E)); float gr = fkL(E - he, 2.4, fMm); a *= 1. - .34 * gr; fH -= .0016 * gr; if (fM == 6.) a *= 1. - .20 * step(E, he) * (.5 + .5 * sin(dot(q, vec2(1., .15)) * 900.)) * (1. - smoothstep(.002, .004, fPx));
   float sew = fkL(E - he + 4., 1.5, fMm) * dash, seam = 0.;
   if (fM != 8.) { seam = max(fkL(s, 2.4, fMm), fkL(t, 2.6, fMm)); if (fM == 7.) sew = max(sew, max(fkL(abs(s) - 6., 1.4, fMm), fkL(t - 6., 1.4, fMm)) * dash); }
   if (fM == 7. && vRn.z > .15) { vec2 g = vec2(abs(vR.x), vR.y);
    if (vR.y < folkP.y + .10) { vec2 e = g - vec2(folkP.x + .035, folkP.y - .01); float v = dot(e, normalize(vec2(.55, .35))), y = dot(e, normalize(vec2(-.35, .55))); float on = step(abs(y), .085); seam = max(seam, on * fkL(v * 1000., 3.4, fMm)); sew = max(sew, on * fkL(v * 1000. + 7., 1.4, fMm) * dash); fH += on * .003 * smoothstep(.004, -.004, v); }
    else { vec2 e = abs(g - folkC.xy) - vec2(.048, .055); float v = max(e.x, e.y) * 1000.; seam = max(seam, fkL(v, 2.6, fMm)); sew = max(sew, fkL(v + 5., 1.3, fMm) * dash); fH += .003 * smoothstep(3., -3., v); float fl = (g.y - folkC.y - .022) * 1000.; if (v < 0.) { seam = max(seam, fkL(fl, 3., fMm)); a *= 1. - .22 * smoothstep(-14., 0., fl) * step(fl, 0.); }
     float by = (fract(vR.y / .088) - .5) * 88., b = length(vec2(E - 11., by)); if (vR.x > 0. && vR.x < .17) { float o = 1. - smoothstep(6.5 - fMm * .5, 6.5 + fMm * .5, b); C = mix(C, vec3(.10, .062, .035) * (1. + .6 * step(b, 4.5)), o); a = mix(a, 1., o); fH += .002 * o; fRo = mix(fRo, .35, o); } } }
   a *= 1. - .40 * seam; fH -= .0022 * seam; a *= 1. + (thread - 1.) * sew; if (thread == 1.) a *= 1. - .16 * sew;
  } else if (fM == 9. || fM == 14.) {
   float L = vF.z / 250., x = abs(t), in1 = step(.50, L) * step(L, .765), row = (L - .50) / .053, lace = 0.; a = .90 + .2 * fkN(vR * 60.); a *= mix(.55, 1., smoothstep(0., 5., E)); fH = .0010 * fkN(vR * 45.);
   float edge = in1 * fkL(x - 21., 2.6, fMm) + fkL(L * 250. - 191., 2.4, fMm) * step(x, 21.); float bar = abs(fract(row + (t > 0. ? .16 : -.16) * x / 20.) - .5) * 2.;
   if (in1 > 0. && x < 19.) { lace = smoothstep(.42, .56, bar); a *= .72; }
   float cap = L * 250. - 205. + t * t * .012, back = L * 250. - 52.; float ln = max(fkL(cap, 2.4, fMm), fkL(back + E * .18, 2.2, fMm)); float eye = in1 * (1. - smoothstep(2.4, 3.4 + fMm * .5, length(vec2(x - 24.5, (fract(row) - .5) * 13.))));
   a *= 1. - .45 * max(ln, edge); fH -= .0018 * max(ln, edge);
   if (fM == 9.) { C = mix(C, C * .35, lace); a *= 1. + .5 * fkL(cap + 5., 1.2, fMm) * step(.4, fract(t * .22)); C = mix(C, C * 1.35, smoothstep(0., 60., cap)); fRo = mix(.36, .7, lace); }
   else { float st = step(18., x) * step(E, 52.) * step(.2, L) * step(L, .6) * (1. - smoothstep(5., 6. + fMm, abs(mod(L * 250. - 70. - E * .7, 26.) - 13.))) * step(68., L * 250. - E * .7) * step(L * 250. - E * .7, 124.); C = mix(C, folkP.z > .5 ? vec3(.80, .20, .12) : vec3(.05, .42, .40), st * .85); C = mix(C, vec3(.92, .90, .86), max(lace, smoothstep(0., 1., cap) * .7)); C *= mix(vec3(1.), vec3(.86, .87, .90), 1. - lace); fRo = .72; }
   C = mix(C, vec3(.10, .09, .08), eye * .8); fH += .0045 * lace;
  } else if (fM == 15.) { a = mix(.62, 1., smoothstep(.0, .012, vR.y)) * (1. - .35 * fkL((vR.y - .020) * 1000., 2.2, fMm)) * (1. - .25 * step(vR.y, .012) * step(.5, fract((vR.z + vR.x * .3) * 70.))); fRo = .7; }
  else if (fM == 10.) { a = .92 + .16 * fkN(vR * 14.); a *= 1. - .30 * fkL(E - 9., 2.6, fMm) - .22 * fkL((vR.y - .385) * 1000., 3., fMm); float fo = fkN(vec3(vR.x * 9., vR.y * 30., vR.z * 9.)); fH = fo * .006 * smoothstep(.30, .14, vR.y) * smoothstep(20., 60., E); fRo = .30 + .15 * fkN(vR * 30.); }
  diffuseColor.rgb = mix(diffuseColor.rgb, C * clamp(a, .25, 1.7), fOn); fH *= fOn;
 }
`, BUMP = `
 { fSx = dFdx(-vViewPosition); fSy = dFdy(-vViewPosition); vec3 fR1 = cross(fSy, normal); vec3 fR2 = cross(normal, fSx); float fDe = dot(fSx, fR1); float fLi = length(fSx) * 0.9; vec3 fG = sign(fDe) * (clamp(dFdx(fH), -fLi, fLi) * fR1 + clamp(dFdy(fH), -fLi, fLi) * fR2); normal = normalize(abs(fDe) * normal - fG); }
`;
  const IDS = ['kid', 'baker', 'porter', 'flower', 'paper', 'old', 'runner'], CURL = { relaxed: .30, open: -.10, point: .30, fist: 1 };
  function geometry(j) {
    const n = j.n, g = new T.BufferGeometry(), p = new Int16Array(D(j.pos)), P = new Float32Array(n * 3), c = new Uint8Array(D(j.col)), C = new Float32Array(n * 3), u = new Uint16Array(D(j.uv)), U = new Float32Array(n * 2), a = new Uint8Array(D(j.ji)), w = new Uint8Array(D(j.jw)), A = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
    for (let i = 0; i < n * 3; i++) { P[i] = p[i] / 12000; C[i] = (c[i] / 255) ** 2; }
    for (let i = 0; i < n; i++) { if (i < j.nuv) { U[i * 2] = u[i * 2] / 65535; U[i * 2 + 1] = u[i * 2 + 1] / 65535; } else { U[i * 2] = j.white[0]; U[i * 2 + 1] = j.white[1]; } for (let k = 0; k < 3; k++) A[i * 4 + k] = a[i * 3 + k]; W[i * 4] = w[i * 2]; W[i * 4 + 1] = w[i * 2 + 1]; W[i * 4 + 2] = 255 - w[i * 2] - w[i * 2 + 1]; }
    const nor = new Int8Array(D(j.nor)), N = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N[i * 4 + k] = nor[i * 3 + k];
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(N, 4), 3, 0, true)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('skinIndex', new T.BufferAttribute(A, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); g.setAttribute('folkM', new T.BufferAttribute(j.m ? new Uint8Array(D(j.m)) : new Uint8Array(n * 4), 4)); g.setIndex(new T.BufferAttribute(new Uint16Array(D(j.ix)), 1));
    g.morphAttributes.position = [j.blink, j.smile].map(m => { const v = new Uint16Array(D(m.v)), d = new Int8Array(D(m.d)), o = new Float32Array(n * 3); v.forEach((q, i) => { for (let k = 0; k < 3; k++) o[q * 3 + k] = d[i * 3 + k] * m.k; }); return new T.BufferAttribute(o, 3); }); g.morphTargetsRelative = true;
    g.boundingSphere = new T.Sphere(V(0, j.height * .5, 0), j.height); return g;
  }
  class FolkBody {
    constructor(id, j, geo, map, home) {
      this.id = id; this.home = home; this.height = j.height; this.group = new T.Group(); this.group.name = 'folk: ' + id; this.bone = {}; this.inv = {}; this.rest = {}; this.rig = { id, bones: [], height: j.height, skull: j.height }; this.fill = { value: .02 }; this.scale = 1; const at = {}, inv = [];
      for (const [n, p, x] of j.rest) { const b = new T.Bone(); at[n] = V(...x); b.name = n; b.position.copy(at[n]); if (p) b.position.sub(at[p]); (p ? this.bone[p] : this.group).add(b); this.bone[n] = b; this.inv[n] = new T.Matrix4().makeTranslation(-x[0], -x[1], -x[2]); inv.push(this.inv[n].clone()); this.rest[n] = { q: new T.Quaternion(), p: b.position.clone() }; this.rig.bones.push({ name: n, parent: p }); }
      // Puppet takes the elbow of a body whose arms rest at its sides the other way round (half a turn of the arm about itself): told here, so that sleeves do not wring
      for (const s of 'LR') for (const [n, m] of [['UpperArm.' + s, 'Forearm.' + s], ['Forearm.' + s, 'Hand.' + s]]) { const d = at[m].clone().sub(at[n]).normalize(); this.inv[n] = new T.Matrix4().compose(at[n], new T.Quaternion().setFromAxisAngle(d, Math.PI), V(1, 1, 1)).invert(); }
      const at3 = n => at[n] || V(), sh0 = at3('UpperArm.L'), hip = at3('UpLeg.L'), ch = at3('Chest'), hd = at3('Head'); // nose, shoulder, root of the tail, hip, breast pocket
      const U = this.place = { folkN: { value: j.nose ? V(0, j.nose[1], j.nose[2] - .035) : V(0, hd.y + .02, hd.z + .28) }, folkS: { value: sh0.clone() }, folkT: { value: at3('Tail1').clone() }, folkP: { value: V(hip.x, hip.y, id === 'kid' ? 1 : 0) }, folkC: { value: V(sh0.x * .62 + .012, ch.y * .45 + sh0.y * .55, 0) } };
      const m = this.material = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: .84, metalness: 0, side: T.DoubleSide, skinning: true, morphTargets: true }); m.name = 'folk'; m.onBeforeCompile = sh => { sh.uniforms.folkFill = this.fill; Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VERT).replace('#include <begin_vertex>', '#include <begin_vertex>' + VMAIN); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + HEAD).replace('#include <color_fragment>', '#include <color_fragment>' + MAIN).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = fRo;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + BUMP).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*folkFill;'); }; m.customProgramCacheKey = () => 'folk b2d9';
      this.geometry = geo; const o = this.mesh = new T.SkinnedMesh(geo, m); o.name = id; o.bind(new T.Skeleton(j.rest.map(r => this.bone[r[0]]), inv), new T.Matrix4()); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.morphTargetInfluences = [0, 0]; this.group.add(o); this.meshes = [o];
      this.hand = { L: 'relaxed', R: 'relaxed' }; this.curl = { L: .3, R: .3 }; this.smile = 0; this.mouth = 0; this.wag = .4; this.t = (id.length * 7.31 + home.made * 1.7) % 9; this.next = this.t + 1 + this.t % 2; this.bl = -9; this.sm = 0; this.mo = 0; this.talk = 0; this.axis = {}; for (const s of 'LR') this.axis[s] = at['Index1.' + s].clone().sub(at['Little1.' + s]).normalize().multiplyScalar(s === 'L' ? -1 : 1); home.made++; this._last = null;
    }
    blink() { this.bl = this.t; }
    /** Lips move for so many seconds. */
    say(sec) { this.talk = sec; return sec; }
    update(dt) {
      dt = Math.min(dt, .1); this.t += dt; const t = this.t, I = this.mesh.morphTargetInfluences, k = 1 - Math.exp(-dt * 9); if (t > this.next) { this.bl = t; this.next = t + 1.8 + ((t * 7.77) % 1) * 3; } const u = t - this.bl; I[0] = u < .07 ? sm(u / .07) : u < .1 ? 1 : 1 - sm((u - .1) / .16);
      this.sm += (this.smile - this.sm) * k; I[1] = this.sm; if (this.talk > 0) this.talk -= dt; const want = Math.max(this.mouth, this.talk > 0 ? .28 + .28 * Math.sin(t * 21) + .2 * Math.sin(t * 13) : 0); this.mo += (want - this.mo) * (1 - Math.exp(-dt * 22)); this.bone.Jaw.rotation.x = .36 * clamp(this.mo);
      const q = Math.PI / 180; for (const s of 'LR') { const g = CURL[this.hand[s]] ?? this.hand[s] ?? .3; this.curl[s] += ((+g) - this.curl[s]) * (1 - Math.exp(-dt * 16)); const c = this.curl[s]; this.bone['Fingers1.' + s].quaternion.setFromAxisAngle(this.axis[s], c * 78 * q); this.bone['Fingers2.' + s].quaternion.setFromAxisAngle(this.axis[s], c * 88 * q); }
      const w = this.wag; this.bone.Tail1.rotation.set(.18 + .10 * Math.sin(t * 6.1) * w, .32 * Math.sin(t * 7.3) * w, .22 * Math.sin(t * 7.3 - .4) * w); this.bone.Tail3.rotation.set(.12 * Math.sin(t * 6.1 - 1) * w, .3 * Math.sin(t * 7.3 - 1.1) * w, .35 * Math.sin(t * 7.3 - 1.3) * w);
    }
    after(rig, M, now) { this.update(now === undefined ? 1 / 60 : this._last === null ? 0 : Math.max(0, now - this._last)); if (now !== undefined) this._last = now; }
    refresh() { this.group.updateMatrixWorld(true); }
    stats() { return { triangles: this.geometry.index.count / 3, calls: 1, points: this.geometry.attributes.position.count, bones: this.mesh.skeleton.bones.length }; }
    /** The material and bones go; mesh data and picture stay with the folk set until folk.dispose(). */
    dispose() { this.group.parent?.remove(this.group); this.material.dispose(); this.mesh.skeleton.dispose(); }
  }
  class Set_ {
    constructor(j, map) { this.j = j; this.map = map; this.geo = {}; this.made = 0; this.ids = Object.keys(j.folk); }
    make(id) { const j = this.j.folk[id]; if (!j) throw Error('Folk: nobody called ' + id); j.white = this.j.white; return new FolkBody(id, j, this.geo[id] ||= geometry(j), this.map, this); }
    dispose() { for (const g of Object.values(this.geo)) g.dispose(); this.map.dispose(); this.geo = {}; }
  }
  window.Folk = { ids: IDS, Body: FolkBody, async load(o = {}) {
    let j = o.json; if (!j) { const r = await fetch(o.url || 'folk.json'); if (!r.ok) throw Error('Folk: ' + r.status); j = await r.json(); } else if (typeof j === 'string') j = JSON.parse(j);
    const url = URL.createObjectURL(new Blob([D(j.picture)], { type: 'image/webp' })), map = await new Promise((ok, no) => new T.TextureLoader().load(url, ok, undefined, () => no(Error('Folk: picture')))); URL.revokeObjectURL(url); map.encoding = T.sRGBEncoding; map.flipY = false; map.anisotropy = Math.min(4, o.renderer?.capabilities?.getMaxAnisotropy?.() || 1); return new Set_(j, map);
  } };
})();
