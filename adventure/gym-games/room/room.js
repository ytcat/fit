/* Bruno's gym: the set of six small games seen through the player's eyes.
 * The room was built and lit once in advance (folder build/). Here it is a few pictures laid on simple walls, a floor of planks with its own light, and near things as real shapes;
 * all of them take the shadow of whoever stands in the middle. Bags, lamp, light beams and dust move.
 *   await GymRoom.load({ dir: 'room/', time: 'evening' });                                  pictures and shapes; without it the room fills itself in when they arrive (room.ready)
 *   const room = new GymRoom(renderer, { dir, time }); stage.add(room.root); const light = GymRoom.lights(stage, time);
 *   each frame: room.update(eyeInStageSpace, seconds);   at the end: room.dispose(); light.dispose(); GymRoom.props.dispose()
 * Metres, y up. The player stands at x 0, z 2.6 with eyes at y 1.6 and looks to -z; a character stands round 0,0. Keep x -1.2..1.2, z -.8..1.2 free. */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k;
  const EYE = V(0, 1.6, 2.6), H = 4.4, ZW = -7.3, XR = 1.6, XE = -.22, ZS = -1, ZD = -2.4, XL = -2.9, XN = 3.9, DX0 = 2, DX1 = 3.4, LAMP = V(.18, 2.86, -.62), PARTS = ['shell', 'hall', 'layers', 'alley', 'floor', 'shelf', 'door'];
  /* beams: how strong; the light that falls in: from (along the opening), its colour; tint of the reflected doorway */
  const TIMES = {
    evening: { sun: [.73, .40, -.69], beam: [1, .60, .26], door: .075, back: 0, side: .014, dust: 1, glow: [3.4, 2.3, 1.2], lamp: 1 },
    night: { sun: [-.42, .66, -.74], beam: [.42, .60, 1], door: 0, back: .012, side: 0, dust: .45, glow: [.12, .16, .30], lamp: 1 },
    morning: { sun: [-.40, .74, -.74], beam: [1, .93, .80], door: .0, back: .020, side: 0, dust: .8, glow: [1.9, 2.1, 2.3], lamp: 0 },
    day: { sun: [.30, 1.15, -.62], beam: [1, .95, .84], door: .03, back: 0, side: .012, dust: .8, glow: [2.6, 2.6, 2.4], lamp: 0 }
  };

  // ------------------------------------------------------------------------------------------------ files
  const D = { json: null, img: {}, wait: {} }, bytes = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const src = (dir, n) => (GymRoom.files && GymRoom.files[n]) || dir + n;
  const picture = (dir, n) => D.wait[n] || (D.wait[n] = new Promise((ok, no) => { const i = new Image(); i.onload = () => { D.img[n] = i; ok(i); }; i.onerror = () => { delete D.wait[n]; no(new Error('GymRoom: no picture ' + n)); }; i.src = src(dir, 'img/' + n + '.webp'); }));
  const shapes = dir => D.wait.json || (D.wait.json = fetch(src(dir, 'room.json')).then(r => r.json()).then(j => D.json = j).catch(e => { delete D.wait.json; throw e; }));
  const geometry = g => { const b = new T.BufferGeometry(), q = new Uint16Array(bytes(g.p)), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = q[i] * g.s + g.o[i % 3]; b.setAttribute('position', new T.BufferAttribute(p, 3)); b.setAttribute('normal', new T.BufferAttribute(new Int8Array(bytes(g.n)), 3, true)); b.setAttribute('uv', new T.BufferAttribute(new Uint16Array(bytes(g.u)), 2, true)); b.setIndex(new T.BufferAttribute(g.c > 65535 ? new Uint32Array(bytes(g.i)) : new Uint16Array(bytes(g.i)), 1)); return b; };

  // ------------------------------------------------------------------------------------------------ paint
  const HASH = `float h1(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }`;
  const OUT = `#include <tonemapping_fragment>
    #include <encodings_fragment>
    gl_FragColor.rgb += (h1(gl_FragCoord.xy)-.5)/220.;`;
  /** a point of the room, seen from the place the pictures were taken from -> place on the picture */
  const PROJ = `vec2 onPic(vec3 p, vec4 w){ float d = max(${EYE.z.toFixed(3)}-p.z, .05); return vec2(((p.x-(${EYE.x.toFixed(3)}))/d-w.x)/(w.y-w.x), ((p.y-${EYE.y.toFixed(3)})/d-w.z)/(w.w-w.z)); }`;
  const VERT = `varying vec3 wp; void main(){ wp = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
  const SHV = `#include <common>
    #include <shadowmap_pars_vertex>
    varying vec3 wp; varying vec2 u; void main(){ u = uv; wp = position;
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <project_vertex>
    #include <worldpos_vertex>
    #include <shadowmap_vertex>
    }`, SHF = `#include <common>
    #include <packing>
    #include <bsdfs>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>`;

  /** quads [a,b,c,d] (against the clock) joined into one shape */
  const quads = list => { const g = new T.BufferGeometry(), p = [], ix = []; for (const q of list) { const b = p.length / 3; for (const v of q) p.push(...v); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
  const wz = (x0, x1, y0, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], wx = (z0, z1, y0, y1, x) => [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], wy = (x0, x1, z0, z1, y) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];

  class GymRoom {
    constructor(renderer, o = {}) {
      this.r = renderer; this.o = Object.assign({ dir: GymRoom.dir, time: 'evening', gain: 1, shadow: 1 }, o); if (!TIMES[this.o.time]) this.o.time = 'evening'; this.K = TIMES[this.o.time]; this.root = new T.Group(); this.root.name = 'gym'; this.trash = []; this.dead = false;
      this.U = { gain: { value: this.o.gain }, shade: { value: this.o.shadow }, eye: { value: EYE.clone() }, time: { value: 0 }, px: { value: 900 } }; this.still(); const n = this.names(); if (D.json && n.every(k => D.img[k])) { this.fill(); this.ready = Promise.resolve(this); } else this.ready = GymRoom.load(this.o).then(() => { if (!this.dead) this.fill(); return this; });
    }
    names() { return [...PARTS.map(p => this.o.time + '_' + p), 'floor']; }
    keep(x) { this.trash.push(x); return x; }
    add(geo, mat, name, order = 0, parent = this.root) { const m = new T.Mesh(this.keep(geo), this.keep(mat)); m.name = name; m.renderOrder = order; m.frustumCulled = false; parent.add(m); return m; }
    tex(name, o = {}) { const t = this.keep(new T.Texture(D.img[name])); t.minFilter = o.mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = !!o.mip; t.wrapS = t.wrapT = o.wrap || T.ClampToEdgeWrapping; if (o.mip) t.anisotropy = Math.min(o.aniso || 1, this.r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; }
    /** what needs no files: lamp, beams, dust */
    still() {
      const U = this.U, K = this.K;
      { // the lamp over the middle; it swings on its cord
        const g = this.lamp = new T.Group(); g.position.set(LAMP.x, H, LAMP.z); this.root.add(g); const P = (pts, col, seg = 44) => { const b = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg), c = new T.Color(col).convertSRGBToLinear(), a = new Float32Array(b.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } b.setAttribute('color', new T.BufferAttribute(a, 3)); return b; }, y = LAMP.y - H;
        const shade = P([[.236, 0], [.242, .002], [.241, .010], [.226, .021], [.200, .046], [.165, .075], [.120, .102], [.085, .120], [.056, .134], [.050, .142], [.048, .185], [.042, .194], [.030, .200], [.012, .206], [.007, .215], [.007, -y]], 0x1d5a43), m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .24, metalness: 0, side: T.DoubleSide }); shade.translate(0, y, 0); const s = this.add(shade, m, 'lamp', 0, g); s.castShadow = false;
        const ins = P([[0, .134], [.046, .132], [.082, .112], [.118, .095], [.162, .069], [.198, .040], [.222, .016], [.236, .001]], 0xffffff); ins.translate(0, y, 0); this.add(ins, new T.ShaderMaterial({ uniforms: { on: { value: K.lamp }, cy: { value: y } }, side: T.DoubleSide, vertexShader: `uniform float cy; varying float r; varying float h; void main(){ r = length(position.xz); h = position.y-cy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform float on; varying float r, h; void main(){ vec3 lit = mix(vec3(5.,3.7,2.), vec3(1.35,.93,.50), smoothstep(.04,.22,r)); gl_FragColor = vec4(mix(vec3(.42,.41,.37)*(1.-1.6*h), lit, on),1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
          }` }), 'lamp inside', 0, g);
        const bulb = new T.SphereGeometry(.036, 14, 10); bulb.scale(1, 1.25, 1); bulb.translate(0, y + .042, 0); this.add(bulb, new T.MeshBasicMaterial({ color: K.lamp ? new T.Color(14, 11, 7) : new T.Color(.55, .54, .5) }), 'bulb', 0, g);
        if (K.lamp) { // its light in the air: a soft ring round the mouth and a cone under it
          const b = new T.BufferGeometry(), p = [], a = [], ix = [], N = 40; for (let j = 0; j < 2; j++) for (let i = 0; i <= N; i++) { const t = i / N * TAU, R = j ? 1.12 : .225; p.push(Math.sin(t) * R, y - j * 1.75, Math.cos(t) * R); a.push(j); } for (let i = 0; i < N; i++) ix.push(i, i + 1, i + N + 1, i + 1, i + N + 2, i + N + 1); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('k', new T.Float32BufferAttribute(a, 1)); b.setIndex(ix);
          this.add(b, new T.ShaderMaterial({ uniforms: { s: { value: this.o.time === 'night' ? .085 : .035 } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: `attribute float k; varying float d; varying vec3 n, v; void main(){ d = k; vec4 q = modelViewMatrix*vec4(position,1.); n = normalMatrix*normalize(vec3(position.x,.35*length(position.xz),position.z)); v = -q.xyz; gl_Position = projectionMatrix*q; }`, fragmentShader: `uniform float s; varying float d; varying vec3 n, v; void main(){ float e = abs(dot(normalize(n),normalize(v))); float a = s*pow(e,1.7)*pow(1.-d,1.6); gl_FragColor = vec4(vec3(1.,.80,.50)*a,1.); }` }), 'lamp light', 12, g);
          const h = new T.PlaneGeometry(1, 1); this.halo = this.add(h, new T.ShaderMaterial({ uniforms: { s: { value: this.o.time === 'night' ? .42 : .26 }, c: { value: V(0, y + .01, 0) } }, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, vertexShader: `uniform vec3 c; varying vec2 q; void main(){ q = uv*2.-1.; vec4 m = modelViewMatrix*vec4(c,1.); m.xy += q*vec2(.74,.52); gl_Position = projectionMatrix*m; }`, fragmentShader: `uniform float s; varying vec2 q; void main(){ float r = length(q), a = max(0.,1.-r); a = a*a*a*s; gl_FragColor = vec4(vec3(1.,.74,.42)*a,1.); }` }), 'halo', 13, g); }
      }
      // light falling in, seen on the dust: thin sheets that follow it from the opening down
      const open = [], sun = V(...K.sun).normalize().negate(), p = [], uv = [], w = [], ix = []; if (K.door) open.push([[DX0 + .05, ZD - .1], [DX1 - .05, ZD - .1], .05, 2.9, K.door, 5.2]); if (K.back) for (const x of [-.42, 1]) open.push([[x - .56, ZW + .05], [x + .56, ZW + .05], 1.9, 4, K.back, 5.6]); if (K.side) for (const z of [-3.55, -5.55]) open.push([[XR - .05, z + .56], [XR - .05, z - .56], 1.9, 4, K.side, 5.2]);
      for (const [a, b, y0, y1, k, L] of open) { const N = 16; for (let i = 0; i <= N; i++) { const t = i / N, x = mix(a[0], b[0], t), z = mix(a[1], b[1], t), q = p.length / 3; for (const [yy, l] of [[y0, 0], [y1, 0], [y1, 1], [y0, 1]]) { p.push(x + sun.x * l * L, yy + sun.y * l * L, z + sun.z * l * L); uv.push(yy === y1 ? 1 : 0, l); w.push(k * (.35 + .65 * Math.sin(Math.PI * t)), i * 1.7 + a[0]); } ix.push(q, q + 1, q + 2, q, q + 2, q + 3); } }
      if (open.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('w', new T.Float32BufferAttribute(w, 2)); g.setIndex(ix);
        this.beams = this.add(g, new T.ShaderMaterial({ uniforms: { time: U.time, eye: U.eye, gain: U.gain, c: { value: V(...K.beam) } }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: `attribute vec2 w; varying vec2 u, k; varying vec3 wp; void main(){ u = uv; k = w; wp = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
          fragmentShader: `uniform float time, gain; uniform vec3 c, eye; varying vec2 u, k; varying vec3 wp; ${HASH} float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
          void main(){ float e = smoothstep(0.,.16,u.x)*smoothstep(1.,.80,u.x), l = pow(1.-u.y,1.5)*smoothstep(0.,.03,u.y+.02); float n = .55+.9*ns(vec2(u.x*2.6+k.y,u.y*3.-time*.035+k.y)); float near = smoothstep(.5,1.6,distance(eye,wp)); gl_FragColor = vec4(c*k.x*e*l*n*near*gain,1.); }` }), 'beams', 10); }
      // dust, brighter where the light falls
      { let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, n = 110, P = [], S = []; for (let i = 0; i < n; i++) { const o = open.length && i % 4 ? open[i % open.length] : null; if (o) { const t = r(), l = r() * o[5] * .8, y = mix(o[2], o[3], r()); P.push(mix(o[0][0], o[1][0], t) + sun.x * l, Math.max(.1, y + sun.y * l), mix(o[0][1], o[1][1], t) + sun.z * l); S.push(r(), 1); } else { P.push(mix(-1.2, 1.4, r()), mix(.4, 2.9, r()), mix(-3, 1, r())); S.push(r(), .30); } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('sd', new T.Float32BufferAttribute(S, 2)); const m = new T.Points(this.keep(g), this.keep(new T.ShaderMaterial({ uniforms: { time: U.time, px: U.px, eye: U.eye, c: { value: V(...K.beam).multiplyScalar(K.dust * .55) } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
          vertexShader: `attribute vec2 sd; uniform float time, px; uniform vec3 eye; varying float a; void main(){ vec3 p = position; float t = time*(.05+.05*sd.x)+sd.x*40.; p += vec3(.22*sin(t*3.1)+.1*sin(t*7.), .20*sin(t*2.3+sd.x*9.), .18*cos(t*2.7+sd.x*5.)); a = .5+.5*sin(time*(.5+sd.x)+sd.x*60.); a *= a*(.35+.65*sd.x)*sd.y*smoothstep(.7,1.5,distance(eye,p)); vec4 q = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*q; gl_PointSize = max(1.5,px*(.0035+.005*sd.x)/-q.z*2.); }`, fragmentShader: `uniform vec3 c; varying float a; void main(){ float d = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(c*smoothstep(1.,.2,d)*a,1.); }` }))); m.frustumCulled = false; m.renderOrder = 11; m.name = 'dust'; this.root.add(m); }
    }
    /** the pictures are here: walls, hall, alley, floor, near things */
    fill() {
      const M = D.json.times[this.o.time], U = this.U, v4 = w => new T.Vector4(...w), n = p => this.o.time + '_' + p, hallT = this.tex(n('hall'), { mip: 1 }), shellT = this.tex(n('shell'), { mip: 1 }), layT = this.tex(n('layers'));
      const seen = (t, m, o = {}) => new T.ShaderMaterial(Object.assign({ uniforms: { t: { value: t }, w: { value: v4(m.win) }, r: { value: m.r }, gain: U.gain }, vertexShader: VERT, fragmentShader: `uniform sampler2D t; uniform vec4 w; uniform float r, gain; varying vec3 wp; ${HASH}${PROJ} void main(){ vec3 c = texture2D(t,clamp(onPic(wp,w),.001,.999)).rgb; gl_FragColor = vec4(c*c*r*gain,1.);
        ${OUT} }`, side: T.DoubleSide }, o));
      this.add(quads([wz(XL, XE, 0, H, ZS), wx(ZS - .2, ZS, 0, H, XE), wx(ZS, 2.2, 0, H, XL), wz(XR, DX0 - .04, 0, H, ZD), wz(DX1 + .04, XN, 0, H, ZD), wz(DX0 - .04, DX1 + .04, 2.95, H, ZD), wx(ZD - .26, ZD, 0, H, XR), wx(ZD, 2.2, 0, H, XN), wy(XL, XN, ZD, 2.2, H)]), seen(shellT, M.shell), 'near walls', 2);
      this.add(quads([wz(-5, XR, 0, H, ZW), wx(ZW, ZD - .1, 0, H, XR), wy(-5, XR, ZW, ZD, H), [[-5, H - .36, ZD], [XR, H - .36, ZD], [XR, H, ZD], [-5, H, ZD]]]), seen(hallT, M.hall), 'hall', 3);
      this.add(quads([wz(1.7, 9, -2, 6, -7)]), seen(this.tex(n('alley')), M.alley), 'alley', 4);
      // ring, bags and lamps of the hall: cards with a soft edge
      const A = M.layers.at, S = M.layers.size, Zs = { ring1: -3.5, ring2: -6.6, bagA: -2.86, bagB: -3.02, lamp0: -4.2, lamp1: -5.9 }, cards = list => { const p = [], u = [], a = [], ix = []; for (const k of list) { const w = A[k].win, z = Zs[k], d = EYE.z - z, b = p.length / 3, R = (q, x, y) => [(q[0] + .5 + x * (q[2] - 1)) / S[0], 1 - (q[1] + .5 + (1 - y) * (q[3] - 1)) / S[1]]; for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(EYE.x + mix(w[0], w[1], x) * d, EYE.y + mix(w[2], w[3], y) * d, z); u.push(...R(A[k].c, x, y)); a.push(...R(A[k].a, x, y)); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('ua', new T.Float32BufferAttribute(a, 2)); g.setIndex(ix); return g; };
      const card = () => new T.ShaderMaterial({ uniforms: { t: { value: layT }, r: { value: M.layers.r }, gain: U.gain }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, vertexShader: `attribute vec2 ua; varying vec2 u, a; void main(){ u = uv; a = ua; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform sampler2D t; uniform float r, gain; varying vec2 u, a; ${HASH} void main(){ float k = smoothstep(.015,.985,texture2D(t,a).r); if(k<.004) discard; vec3 c = texture2D(t,u).rgb; gl_FragColor = vec4(c*c*r*gain,1.);
        ${OUT} gl_FragColor = vec4(gl_FragColor.rgb*k,k); }` });
      this.add(cards(['ring2', 'lamp1', 'lamp0', 'ring1', 'bagB']), card(), 'ring', 5); { const g = this.bag = new T.Group(), c = cards(['bagA']); g.position.set(1.13, H - .1, Zs.bagA); c.translate(-1.13, .1 - H, -Zs.bagA); this.root.add(g); this.add(c, card(), 'bag', 6, g); }
      // planks: the wood once, its light as a map; the part that comes from the key light goes where someone's shadow falls
      { const f = M.floor, B = f.box, g = quads([wy(-5, XN, ZW, 3.4, 0)]); g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(8), 2)); const wood = this.tex('floor', { mip: 1, wrap: T.RepeatWrapping, aniso: 8 }), rg = A.ring1;
        const rect = q => new T.Vector4(q[0] / S[0], 1 - (q[1] + q[3]) / S[1], q[2] / S[0], q[3] / S[1]);
        const m = new T.ShaderMaterial({ lights: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.lights), { wood: { value: wood }, lm: { value: this.tex(n('floor')) }, lr: { value: f.r }, box: { value: new T.Vector4(B[0], B[1], B[2], B[3]) }, hall: { value: hallT }, hw: { value: v4(M.hall.win) }, hr: { value: M.hall.r }, shell: { value: shellT }, sw: { value: v4(M.shell.win) }, sr: { value: M.shell.r }, lay: { value: layT }, layr: { value: M.layers.r }, rw: { value: v4(rg.win) }, rc: { value: rect(rg.c) }, ra: { value: rect(rg.a) }, glow: { value: V(...this.K.glow) }, eyeP: U.eye, gain: U.gain, shade: U.shade }), side: T.DoubleSide, vertexShader: SHV, fragmentShader: `${SHF}
          uniform sampler2D wood, lm, hall, shell, lay; uniform vec4 box, hw, sw, rw, rc, ra; uniform float lr, hr, sr, layr, gain, shade; uniform vec3 glow, eyeP; varying vec3 wp; varying vec2 u; ${HASH}${PROJ}
          vec3 sq(vec3 c, float r){ return c*c*r; }
          vec3 mirror(vec3 p, vec3 R, float blur){ // what the varnish shows: walls, windows, the ring, the doorway
            float iz = 1./min(R.z,-1e-3); vec3 h = p+R*((${ZS.toFixed(2)}-p.z)*iz); if(p.z>${ZS.toFixed(2)}&&h.x<${XE.toFixed(2)}) return sq(texture2D(shell,clamp(onPic(h,sw),.002,.998),blur).rgb,sr);
            h = p+R*((${ZD.toFixed(2)}-p.z)*iz); if(p.z>${ZD.toFixed(2)}&&h.x>${XR.toFixed(2)}){ float d = smoothstep(${(DX0 - .1).toFixed(2)},${(DX0 + .15).toFixed(2)},h.x)*smoothstep(${(DX1 + .1).toFixed(2)},${(DX1 - .15).toFixed(2)},h.x)*smoothstep(2.6,1.9,h.y); return mix(sq(texture2D(shell,clamp(onPic(h,sw),.002,.998),blur).rgb,sr), glow, d); }
            float tz = (${ZW.toFixed(2)}-p.z)*iz, tx = R.x>1e-3 ? (${XR.toFixed(2)}-p.x)/R.x : 1e3; vec3 c = sq(texture2D(hall,clamp(onPic(p+R*max(min(tz,tx),0.),hw),.002,.998),blur).rgb,hr);
            if(p.z>-3.5){ vec2 q = onPic(p+R*((-3.5-p.z)*iz),rw); if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) c = mix(c, sq(texture2D(lay,rc.xy+q*rc.zw).rgb,layr), texture2D(lay,ra.xy+q*ra.zw).r); } return c; }
          void main(){ float dist = distance(eyeP,wp); vec2 q = vec2(wp.x,-wp.z)/2.4; vec3 w = texture2D(wood,q,smoothstep(3.4,9.,dist)*2.6).rgb; float wl = dot(w,vec3(.33)); w = pow(w,vec3(2.2)); vec2 l = vec2((wp.x-box.x)/(box.y-box.x), 1.-(wp.z-box.z)/(box.w-box.z)); l = clamp(l,vec2(.003),vec2(.997)); vec3 L = sq(texture2D(lm,vec2(l.x*.5,l.y)).rgb,lr); float key = texture2D(lm,vec2(.5+max(l.x,.006)*.5,l.y)).r, sh = getShadowMask(), d = (1.-sh)*shade; L *= 1.-d*(key*.90+(1.-key)*.30);
            vec3 v = normalize(wp-eyeP), n = normalize(vec3((wl-.5)*.05,1.,0.)), R = reflect(v,n); float fr = .035+.60*pow(1.-max(-v.y,0.),4.); fr *= smoothstep(.12,.55,wl)*.85; vec3 c = w*L; c = mix(c, mirror(wp,R,3.4)*(1.-.35*d), clamp(fr,0.,.6)); gl_FragColor = vec4(c*gain,1.);
            ${OUT} }` }); const o = this.add(g, m, 'floor', 1); o.receiveShadow = true; }
      // shelf and what stands by the door: real shapes, their light in the picture
      for (const k of ['shelf', 'door']) if (D.json.geo[k] && M[k]) { const m = new T.ShaderMaterial({ lights: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.lights), { t: { value: this.tex(n(k), { mip: 1, aniso: 4 }) }, r: { value: M[k].r }, gain: U.gain, shade: U.shade }), vertexShader: SHV, fragmentShader: `${SHF}
          uniform sampler2D t; uniform float r, gain, shade; varying vec3 wp; varying vec2 u; ${HASH} void main(){ vec3 c = texture2D(t,u,-.4).rgb; gl_FragColor = vec4(c*c*r*gain*(1.-.42*shade*(1.-getShadowMask())),1.);
          ${OUT} }` }), o = this.add(geometry(D.json.geo[k]), m, k, 0); o.receiveShadow = true; }
    }
    /** eye: the camera in the stage's space. time: seconds */
    update(eye, time) {
      const U = this.U; U.eye.value.copy(eye); U.time.value = time; U.px.value = this.r.getDrawingBufferSize(this.sz || (this.sz = new T.Vector2())).y; this.lamp.rotation.set(.012 * Math.sin(time * 1.31 + 1) * (1 + .5 * Math.sin(time * .13)), 0, .026 * Math.sin(time * 1.38) * (.7 + .3 * Math.sin(time * .11))); if (this.bag) this.bag.rotation.z = .0055 * Math.sin(time * 1.17) * (.7 + .3 * Math.sin(time * .19 + 2));
    }
    dispose() { this.dead = true; for (const x of this.trash) x.dispose(); this.trash.length = 0; if (this.root.parent) this.root.parent.remove(this.root); }

    /** Everything one time of the day needs: { dir, time, props: true for the loose things too }. GymRoom.files = { 'room.json': url, 'img/...webp': url } if they live elsewhere. */
    static load(o = {}) { const dir = o.dir !== undefined ? (GymRoom.dir = o.dir) : GymRoom.dir, t = TIMES[o.time] ? o.time : 'evening'; return Promise.all([shapes(dir), picture(dir, 'floor'), ...PARTS.map(p => picture(dir, t + '_' + p)), ...(o.props === false ? [] : [picture(dir, 'props')])]).then(() => GymRoom); }
    /** Light for whoever stands in the middle. key throws the one shadow, framed on x -1.3..1.3, z -1.1..1.7, y 0..2.2 */
    static lights(stage, time = 'evening') {
      const C = LIGHTS[time] || LIGHTS.evening, key = new T.DirectionalLight(C.key[0], C.key[1]); key.position.set(...C.key[2]); key.target.position.set(0, .85, .15); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.75, right: 1.75, top: 1.75, bottom: -1.75, near: .3, far: 9 }); key.shadow.bias = -.0007; key.shadow.normalBias = .012; key.shadow.radius = C.soft;
      const dir = (c, e, p, y = 1.2) => { const l = new T.DirectionalLight(c, e); l.position.set(...p); l.target.position.set(0, y, 0); return l; }, fill = dir(...C.fill), rim = dir(...C.rim), hemi = new T.HemisphereLight(...C.hemi), all = [key, key.target, fill, fill.target, rim, rim.target, hemi]; stage.add(...all);
      return { key, fill, rim, hemi, all, dispose() { if (key.shadow.map) key.shadow.map.dispose(); for (const l of all) if (l.parent) l.parent.remove(l); } };
    }
  }
  const LIGHTS = {
    evening: { key: [0xffb05c, 7.0, [3.0, 2.75, -2.7]], soft: 3, fill: [0xffe2c4, .85, [-1.0, 3.2, 3.6]], rim: [0xffc27a, .9, [.6, 4.2, -.9]], hemi: [0xd8c6c4, 0x8a5a38, .55] },
    night: { key: [0xffd79c, 3.6, [.5, 4.8, .75]], soft: 4, fill: [0x7f9ad8, .42, [-1.5, 2.2, 3.4]], rim: [0x6f94e6, 1.5, [-2.6, 2.6, -3.0]], hemi: [0x5a6ea6, 0x6a4a30, .34] },
    morning: { key: [0xeef4ff, 2.7, [2.7, 3.6, -1.7]], soft: 6, fill: [0xf2f3f2, 1.35, [-.8, 3.0, 3.8]], rim: [0xfff0d4, 1.3, [-2.4, 3.4, -3.2]], hemi: [0xdfe9f4, 0x9a7a5a, .75] },
    day: { key: [0xfff3df, 3.0, [2.6, 4.0, -1.5]], soft: 5, fill: [0xfff4e6, 1.5, [-.8, 3.0, 3.8]], rim: [0xffffff, .8, [-2.0, 3.6, -3.0]], hemi: [0xf0eee8, 0x9a7a58, .85] }
  };
  GymRoom.LIGHTS = LIGHTS; GymRoom.TIMES = Object.keys(TIMES); GymRoom.dir = 'room/'; GymRoom.files = null; GymRoom.EYE = EYE;

  // ------------------------------------------------------------------------------------------------ loose things
  const cache = { geo: {}, mat: {}, tex: null };
  /** GymRoom.props.carton('m'), .gloves(), .rope(), .headguard(), .medball(), .shoebox() -> { box, lid, gloves }, .key(), .trolley(): new meshes that share shape and paint. Load first. userData.size: { box: [w, h, d] } or { ball: r } */
  const thing = (name, mat = 'dull') => { const P = D.json && D.json.props; if (!P || !P[name]) throw new Error('GymRoom.props: load first (' + name + ')'); if (!cache.tex) { const t = cache.tex = new T.Texture(D.img.props); t.encoding = T.sRGBEncoding; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; } const m = cache.mat[mat] || (cache.mat[mat] = new T.MeshStandardMaterial(Object.assign({ map: cache.tex }, { dull: { roughness: .82, metalness: 0 }, leather: { roughness: .42, metalness: 0 }, metal: { roughness: .34, metalness: .35 } }[mat]))), o = new T.Mesh(cache.geo[name] || (cache.geo[name] = geometry(P[name])), m); o.name = name; o.castShadow = o.receiveShadow = true; o.userData.size = JSON.parse(JSON.stringify(P[name].size)); return o; };
  GymRoom.props = { carton: (s = 'm') => thing('carton_' + s), gloves: () => thing('gloves', 'leather'), rope: () => thing('rope'), headguard: () => thing('headguard', 'leather'), medball: () => thing('medball', 'leather'), shoebox: () => ({ box: thing('shoebox'), lid: thing('shoelid'), gloves: thing('childgloves', 'leather') }), key: () => thing('key', 'metal'), trolley: () => thing('trolley'), names: () => Object.keys((D.json && D.json.props) || {}), dispose() { for (const k in cache.geo) cache.geo[k].dispose(); for (const k in cache.mat) cache.mat[k].dispose(); if (cache.tex) cache.tex.dispose(); cache.geo = {}; cache.mat = {}; cache.tex = null; } };
  /** places. shelfTop: the free place on the top board; put the middle of the shoe box there */
  GymRoom.SPOT = { shelfTop: V(-.99, 2.205 + .065 + .002, -.72), shelfBoards: [.14, .60, 1.07, 1.54, 2.205], shelf: { x: [-1.6, -.3], z: [-.94, -.56] }, door: V(2.7, 1.1, -2.4), alley: V(3.0, 0, -4.2), lamp: LAMP.clone(), pile: V(1.72, .85, -1.98), trolley: V(.95, 0, .75) };
  window.GymRoom = GymRoom;
})();
