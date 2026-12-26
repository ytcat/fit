/* Town crew: the realistic town people (business people, a mother, children, teenagers, a skater, a street cleaner, a
 * builder, a police officer, a hyena crook, a shop keeper, a market seller, a grandmother, and in other builds: a fat father, a
 * plump woman, a tall skinny man, a muscular boxer, a short stout worker, an old grey grandfather), drawn from the free
 * bodies of town-folk.js (tools/town-crew/draw_cards.js): each is rendered standing and in an 8-frame walk from 5
 * directions (front, 45, 90, 135 deg, back; the other side's 3 are drawn mirrored) into one picture per person
 * (assets/town-crew/<who>.webp, 8 x 6 cells of 1:2, the feet on the bottom edge of each cell).
 * In the game a person is ONE upright card (2 triangles) that turns to face the camera. It shows the view from the side the
 * camera is on, relative to the way the person faces (the mesh's own rotation.y, as for the modelled walkers), dithering the
 * two nearest views together so it never jumps; the walk frame follows the same stride phase StreetLife.walkPose takes.
 *   TownCrew.person(who, { height, wide }); TownCrew.vary(who, n) -> { height, wide } for the n-th person of a scene
 *   -> Group (card + soft ground shadow); TownCrew.walkPose(group, ph, moving = 1)
 *   TownCrew.crowd([{ who, x, y, z, ry, h, w }], { tint }) -> Group: a standing crowd, one mesh per kind of person
 *   TownCrew.cast (names), .info(who) -> { animal, role, height, build }, .forLook(look, k) -> who (a cast member for a modelled look)
 *   TownCrew.near(dt, player, camera, scene) once a frame in the walk town: everybody made here who stands in it is one of the town folk
 *     (town-folk.js), not a card; { body: true } at person(): no picture is loaded at all; { holds: true }: a string in the hand
 *   TownCrew.hand(group, out) -> the hand with the string, measured from the feet (null outside the walk town) ; TownCrew.clear()
 * Where this file is not loaded, or a person's picture is missing, the callers keep the modelled walkers (street-life.js). */
(() => {
  const THREE = typeof window !== 'undefined' && window.THREE || (typeof global !== 'undefined' && global.THREE);
  // who -> [animal, role, height in metres, build (default 'average')]
  const CAST = {
    suit: ['raccoon', 'business', 1.78], officecat: ['jackal', 'business', 1.7], mom: ['fox', 'parent', 1.72],
    kid: ['fox', 'child', 1.2, 'small'], girl: ['fox', 'child', 1.15, 'small'], teen: ['fox', 'teen', 1.74], skater: ['raccoon', 'teen', 1.72],
    cleaner: ['raccoon', 'worker', 1.86], builder: ['raccoon', 'worker', 1.8], cop: ['hyena', 'police', 1.84],
    hyena: ['raccoon', 'crook', 1.8], shopkeep: ['hyena', 'shop', 1.72], seller: ['hyena', 'market', 1.84], granny: ['fox', 'elder', 1.62, 'old'],
    // builds (owner 2026-12-09: "different sizes, smaller, taller, fat, skinny, muscular, old and gray")
    dad: ['raccoon', 'parent', 1.76, 'fat'], lanky: ['hyena', 'business', 1.94, 'skinny'], boxer: ['jackal', 'athlete', 1.84, 'muscular'],
    grandpa: ['hyena', 'elder', 1.68, 'old'], badger: ['raccoon', 'worker', 1.52, 'stout'], ewe: ['fox', 'parent', 1.66, 'fat'],
  };
  const NAMES = Object.keys(CAST), POSES = 9, DIRS = 5, COLS = 8, ROWS = 6, ASPECT = .5, SPAN = 1.16; // cell height / model height
  const BASE = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, '') : './';
  const VER = '20261225CITY', url = who => BASE + 'assets/town-crew/' + who + '.webp?v=' + VER;

  const vertex = `
    #include <common>
    #include <fog_pars_vertex>
    attribute vec2 corner; attribute vec4 spot; attribute float tall, wide; // spot: foot (person's own frame) + heading; tall/wide: build
    uniform float phase, moving, height, width;
    varying vec2 vUv0, vUv1; varying float vBlend;
    vec2 cell(float f, float p, vec2 corner) {        // direction f (0..7; 5..7 are 3..1 mirrored), pose p (0 idle, 1..8 walk)
      float k = f > 4.5 ? 8.0 - f : f, flip = f > 4.5 ? -1.0 : 1.0, i = p * ${DIRS}.0 + k;
      float col = mod(i, ${COLS}.0), row = floor(i / ${COLS}.0);
      return vec2((col + corner.x * flip + 0.5) / ${COLS}.0, 1.0 - (row + 1.0 - corner.y) / ${ROWS}.0);
    }
    void main() {
      vec4 foot = modelMatrix * vec4(spot.xyz, 1.0);
      vec2 d = cameraPosition.xz - foot.xz; d = length(d) > 1e-4 ? normalize(d) : vec2(0.0, 1.0);
      vec2 fw = (modelMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xz; fw = length(fw) > 1e-4 ? normalize(fw) : vec2(0.0, 1.0);
      float sc = length((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), h = height * tall * ${SPAN.toFixed(3)} * sc, w = h * ${ASPECT.toFixed(3)} * wide * width;
      vec3 right = vec3(d.y, 0.0, -d.x);
      vec4 wp = vec4(foot.xyz + right * (corner.x * w) + vec3(0.0, corner.y * h, 0.0), 1.0);
      float a = atan(d.x, d.y) - atan(fw.x, fw.y) - spot.w; // camera bearing in the person's own frame (0 = in front)
      float s = a / (6.2831853 / 8.0), f0 = floor(s);
      vBlend = smoothstep(.3, .7, s - f0); f0 = mod(f0, 8.0);
      float pose = moving > .5 ? 1.0 + mod(floor(fract(phase) * 8.0), 8.0) : 0.0;
      vUv0 = cell(f0, pose, corner); vUv1 = cell(mod(f0 + 1.0, 8.0), pose, corner);
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  const fragment = `
    #include <common>
    #include <fog_pars_fragment>
    uniform sampler2D map; uniform vec3 tint;
    varying vec2 vUv0, vUv1; varying float vBlend;
    void main() {
      float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      vec4 t0 = texture2D(map, vUv0), t1 = texture2D(map, vUv1), t = n < vBlend ? t1 : t0;
      if (t.a < 0.5) discard;
      vec3 c = sRGBToLinear(t).rgb; c *= mix(1., .60, smoothstep(.30, .90, dot(c, vec3(.3, .6, .1)))); // white cloth keeps its folds, a card takes no shade
      gl_FragColor = vec4(c * tint * .82, 1.0);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      #include <fog_fragment>
    }`;

  const textures = new Map();
  const bindTexture = (mat, who, mesh, fallback) => {
    const browser = typeof document !== 'undefined' && typeof Image !== 'undefined' && THREE.TextureLoader;
    let e = textures.get(who);
    if (!e) {
      e = { refs: 0, ready: !browser, listeners: new Set(), texture: null };
      textures.set(who, e);
      const entry = e;
      e.texture = browser ? new THREE.TextureLoader().load(url(who), t => {
        if (textures.get(who) !== entry) { t.dispose(); t.image = null; return; }
        entry.ready = true;
        for (const fn of entry.listeners) fn();
        entry.listeners.clear();
      }, undefined, () => entry.listeners.clear()) : new THREE.Texture();
      e.texture.generateMipmaps = false;
      e.texture.minFilter = THREE.LinearFilter;
    }
    e.refs++;
    mat.uniforms.map.value = e.texture;
    const reveal = () => { mesh.visible = true; fallback.visible = false; };
    if (e.ready) reveal(); else { mesh.visible = false; e.listeners.add(reveal); }
    let released = false;
    const release = () => {
      if (released) return; released = true;
      e.listeners.delete(reveal);
      mat.uniforms.map.value = null;
      if (--e.refs === 0) { textures.delete(who); e.texture.dispose(); e.texture.image = null; }
    };
    mat.addEventListener('dispose', release);
    return () => { mat.removeEventListener('dispose', release); release(); mesh.visible=false; fallback.visible=true; };
  };
  let proxy;
  function fallbackFor(entries) {
    if (!proxy) proxy = [
      [new THREE.CylinderGeometry(.16,.14,1,7), new THREE.MeshStandardMaterial({color:new THREE.Color(0x34363b).convertSRGBToLinear()})],
      [new THREE.SphereGeometry(.30, 8,6), new THREE.MeshStandardMaterial({color:new THREE.Color(0x63616b).convertSRGBToLinear()})],
      [new THREE.SphereGeometry(.155, 8,6), new THREE.MeshStandardMaterial({color:new THREE.Color(0x887b71).convertSRGBToLinear()})],
    ];
    const group = new THREE.Group(), o = new THREE.Object3D();
    group.name = 'Town resident loading fallback';
    for (let k=0;k<proxy.length;k++) {
      const [g,m] = proxy[k], mesh = new THREE.InstancedMesh(g,m,entries.length);
      mesh.frustumCulled = false;
      entries.forEach((p,i) => {
        const h=p.h, w=p.w||1, y=p.y||0, z=p.z, x=p.x;
        o.rotation.y=p.ry||0;
        o.position.set(x,y+h*[.23,.61,.88][k],z);
        o.scale.set(h*w*[1,.85,.9][k],h*[.48,1.34,1.08][k],h*[.7,.57,1.12][k]);
        o.updateMatrix(); mesh.setMatrixAt(i,o.matrix);
      });
      group.add(mesh);
    }
    const kept = {}, none = new THREE.Matrix4().makeScale(0,0,0), m4 = new THREE.Matrix4();
    group.userData.hide = (i, on) => { // one person of the group away and back
      if (on === !!kept[i]) return;
      if (on) kept[i] = group.children.map(m => { m.getMatrixAt(i, m4); m.setMatrixAt(i, none); return m4.clone(); });
      else { group.children.forEach((m, k) => m.setMatrixAt(i, kept[i][k])); delete kept[i]; }
      for (const m of group.children) m.instanceMatrix.needsUpdate = true;
    };
    group.userData.dispose = () => group.children.forEach(m => m.dispose?.());
    return group;
  }
  /* ---- in the walk town nobody is a card of this file: who is made with { body: true }, and every other card person who stands in that
   * scene, is one of the town folk (town-folk.js) from the first picture on, near and far; the picture is not even loaded. */
  const ROLE = { suit: 'paper', officecat: 'runner', mom: 'flower', kid: 'kid', girl: 'kid', teen: 'runner', skater: 'runner', cleaner: 'porter', builder: 'porter', cop: 'paper', hyena: 'porter', shopkeep: 'baker', seller: 'baker', granny: 'old', dad: 'porter', lanky: 'paper', boxer: 'runner', grandpa: 'old', badger: 'porter', ewe: 'flower' };
  const live = new Set(); let stage = null;
  const join = rec => { rec.m = null; rec.t = live.size * 2.7 % 7; live.add(rec); return rec; };
  const giveBack = rec => { const m = rec.m; if (!m) return; rec.m = null; m.parent?.remove(m); m.userData.dispose(); rec.hide(false); };
  const leave = rec => { giveBack(rec); live.delete(rec); };
  const clear = () => { for (const rec of live) giveBack(rec); stage = null; };
  // where a person stands in the world, or null if not to be seen now
  const place = (rec, scene) => {
    let a = rec.root; while (a && a !== scene) { if (!a.visible) return null; a = a.parent; } if (!a) return null;
    rec.root.updateWorldMatrix(true, false); const e = rec.root.matrixWorld.elements, s = Math.sin(rec.ry), c = Math.cos(rec.ry);
    rec.wx = e[0] * rec.x + e[4] * rec.y + e[8] * rec.z + e[12]; rec.wy = e[1] * rec.x + e[5] * rec.y + e[9] * rec.z + e[13]; rec.wz = e[2] * rec.x + e[6] * rec.y + e[10] * rec.z + e[14];
    rec.yaw = Math.atan2(e[0] * s + e[8] * c, e[2] * s + e[10] * c); return rec;
  };
  const near = (dt, p, camera, scene) => {
    const TF = window.TownFolk; if (!TF?.ready || !p || !scene) { if (stage && !TF?.ready) clear(); return; } if (stage !== scene) { clear(); stage = scene; }
    for (const rec of live) {
      if (!place(rec, scene)) { if (rec.m) rec.m.visible = false; rec.px = undefined; continue; } const d = Math.hypot(p.x - rec.wx, p.z - rec.wz), m = rec.m ||= (() => { const m = TF.person(0, { role: ROLE[rec.who] }); if (m) { m.userData.stands = 'town crew'; TF.hold(m, rec.holds); scene.add(m); rec.hide(true); } return m; })(); if (!m) continue;
      m.position.set(rec.wx, rec.wy, rec.wz); m.rotation.y = rec.yaw; m.visible = d < 64; const step = rec.px === undefined ? 9 : Math.hypot(rec.wx - rec.px, rec.wz - rec.pz); rec.px = rec.wx; rec.pz = rec.wz; rec.t += dt; if (!m.visible) continue;
      if (step < 2) { rec.gait = (rec.gait || 0) + step / TF.stride(m); if (dt > 0) rec.v = (rec.v || 0) + (step / dt - (rec.v || 0)) * Math.min(1, dt * 8); } rec.walks = rec.v > (rec.walks ? .1 : .2);
      TF.look(m, d < 6 ? p.x : null, p.z); TF.pose(m, rec.walks ? 'walk' : 'stand', rec.walks ? rec.gait : rec.t, dt);
    }
  };
  const hand = (g, out) => { for (const rec of live) if (rec.m && rec.root === g && g.userData.townCrew) return window.TownFolk.hand(rec.m, out); return null; };
  let quad = null, blob = null, blobMat = null;
  const geometry = () => {
    if (quad) return quad;
    quad = new THREE.BufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    quad.setAttribute('corner', new THREE.Float32BufferAttribute([-.5, 0, .5, 0, .5, 1, -.5, 1], 2)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    quad.setAttribute('spot', new THREE.Float32BufferAttribute(new Array(16).fill(0), 4)); quad.setAttribute('tall', new THREE.Float32BufferAttribute([1, 1, 1, 1], 1)); quad.setAttribute('wide', new THREE.Float32BufferAttribute([1, 1, 1, 1], 1));
    quad.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.4); return quad;
  };
  const shadow = () => {
    if (!blob) {
      blob = new THREE.CircleGeometry(.34, 14); blob.rotateX(-Math.PI / 2);
      const c = typeof document !== 'undefined' && document.createElement ? document.createElement('canvas') : null; let map = null;
      if (c && c.getContext) { c.width = c.height = 64; const g = c.getContext('2d'); if (g && g.createRadialGradient) { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.42)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); map = new THREE.CanvasTexture(c); } }
      blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, map, transparent: true, opacity: map ? 1 : .25, depthWrite: false });
    }
    const m = new THREE.Mesh(blob, blobMat); m.position.y = .02; m.name = 'town crew shadow'; m.renderOrder = 1; return m;
  };
  const material = (who, height) => new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, phase: { value: 0 }, moving: { value: 0 }, height: { value: height }, width: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) } }]),
    vertexShader: vertex, fragmentShader: fragment, fog: true, side: THREE.DoubleSide,
  });
  const person = (who, o = {}) => {
    if (!CAST[who]) throw Error('TownCrew: no ' + who);
    const h = o.height || CAST[who][2], mat = material(who, h); mat.uniforms.width.value = o.wide || 1;
    const g = new THREE.Group(), card = new THREE.Mesh(geometry(), mat); card.name = 'town crew ' + who; card.frustumCulled = false;
    card.userData.townCrew = who; g.add(card); g.add(shadow());
    const fallback = o.body ? null : fallbackFor([{x:0,z:0,h,w:o.wide||1}]); if (fallback) g.add(fallback);
    card.visible=false;
    let release=null, disposed=false;
    g.userData.townVisible = on => {
      if(disposed||o.body)return;
      if(on&&!release)release=bindTexture(mat,who,card,fallback);
      else if(!on&&release){release();release=null;}
    };
    if(!o.lazy)g.userData.townVisible(true);
    const rec = join({ who, root: g, x: 0, y: 0, z: 0, ry: 0, h, w: o.wide || 1, uniforms: mat.uniforms, holds: o.holds,
      hide(on) { card.layers.mask = on ? 0 : 1; fallback?.userData.hide(0, on); } }); // layers: who is drawn stays with the picture's own loading
    g.userData.dispose = () => { if(!disposed){leave(rec);g.userData.townVisible(false);disposed=true;mat.dispose();fallback?.userData.dispose();} }; g.name = 'town crew ' + who;
    g.userData.townCrew = { who, card, height: h, wide: o.wide || 1 }; return g;
  };
  // A standing crowd in one go: [{ who, x, y, z, ry, h? }] (set coordinates; ry as a mesh's rotation.y) -> Group with ONE card mesh
  // per kind of person (all their cards in it) and ONE mesh of soft ground shadows. Static (idle pose); far cheaper than meshes.
  const crowd = (list, o = {}) => {
    const g = new THREE.Group(); g.name = o.name || 'town crew crowd'; const by = {};
    for (const p of list) if (CAST[p.who]) (by[p.who] ||= []).push(p);
    if (o.body) { // walk town: only the places, the town folk stand there
      const recs = list.filter(p => CAST[p.who]).map(p => join({ who: p.who, root: g, x: p.x, y: p.y || 0, z: p.z, ry: p.ry || 0, h: p.h || CAST[p.who][2], w: p.w || 1, hide() {} }));
      g.userData.townCrewCrowd = { cards: recs.length, kinds: Object.keys(by).length }; g.userData.dispose = () => recs.forEach(leave); return g;
    }
    let cards = 0; const recs = [];
    for (const [who, ps] of Object.entries(by)) {
      const pos = [], cor = [], spot = [], tall = [], wide = [], idx = [];
      ps.forEach((p, i) => { for (const [cx, cy] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { pos.push(p.x, p.y || 0, p.z); cor.push(cx, cy); spot.push(p.x, p.y || 0, p.z, p.ry || 0); tall.push((p.h || CAST[who][2]) / CAST[who][2]); wide.push(p.w || 1); } idx.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('corner', new THREE.Float32BufferAttribute(cor, 2));
      geo.setAttribute('spot', new THREE.Float32BufferAttribute(spot, 4)); geo.setAttribute('tall', new THREE.Float32BufferAttribute(tall, 1)); geo.setAttribute('wide', new THREE.Float32BufferAttribute(wide, 1)); geo.setIndex(idx); geo.computeBoundingSphere(); geo.boundingSphere.radius += 2.5;
      const mat = material(who, CAST[who][2]); if (o.tint) mat.uniforms.tint.value.set(o.tint);
      const m = new THREE.Mesh(geo, mat); m.name = 'town crew crowd ' + who; m.userData.townCrewCrowd = { who, count: ps.length }; g.add(m); cards += ps.length;
      const fallback = fallbackFor(ps.map(p => ({...p,h:p.h||CAST[who][2]})));
      g.add(fallback); bindTexture(mat, who, m, fallback);
      const at = geo.attributes.tall; ps.forEach((p, i) => { const t = at.getX(4 * i); recs.push(join({ who, root: g, x: p.x, y: p.y || 0, z: p.z, ry: p.ry || 0, h: p.h || CAST[who][2], w: p.w || 1,
        hide(on) { for (let k = 0; k < 4; k++) at.setX(4 * i + k, on ? 0 : t); at.needsUpdate = true; fallback.userData.hide(i, on); } })); });
    }
    shadow(); const sp = [], si = []; list.forEach((p, i) => { const b = blob.attributes.position, n = b.count, base = sp.length / 3; for (let k = 0; k < n; k++) sp.push(p.x + b.getX(k), (p.y || 0) + .02, p.z + b.getZ(k)); const ix = blob.index.array; for (const v of ix) si.push(base + v); });
    const uv = []; list.forEach(() => { const b = blob.attributes.uv; for (let k = 0; k < b.count; k++) uv.push(b.getX(k), b.getY(k)); });
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sg.setIndex(si); sg.computeBoundingSphere();
    const sm = new THREE.Mesh(sg, blobMat); sm.name = 'town crew crowd shadows'; sm.renderOrder = 1; g.add(sm);
    g.userData.townCrewCrowd = { cards, kinds: Object.keys(by).length };
    g.userData.dispose = () => { recs.forEach(leave); g.children.forEach(m => { if (m.userData.dispose) m.userData.dispose(); else if (m.isMesh) { if(m.material !== blobMat) m.material.dispose(); m.geometry.dispose(); } }); };
    return g;
  };
  // Same contract as StreetLife.walkPose(mesh, ph, bob): ph counts strides (one stride = both steps)
  const walkPose = (g, ph, moving = 1) => { const u = g.userData.townCrew.card.material.uniforms; u.phase.value = ph; u.moving.value = moving ? 1 : 0; };
  const idle = g => walkPose(g, 0, 0);
  // a cast member standing in for one of StreetLife's modelled looks (by role first, then by animal), varied by k
  const forLook = (look = {}, k = 0) => {
    const sp = look.species, byAnimal = { hare: ['mom', 'granny'], fox: ['teen', 'girl'], bear: ['cleaner', 'seller'], cat: ['officecat', 'shopkeep'], terrier: ['suit', 'cop'], raccoon: ['kid', 'skater'] }[sp];
    return byAnimal ? byAnimal[k % byAnimal.length] : NAMES[k % NAMES.length];
  };
  // Everyday variety for the n-th person of a scene, so two of the same kind never match: a little taller or shorter, broader or
  // narrower (the cast's own builds - fat, skinny, muscular, stout, old - are modelled; this only spreads each one a little).
  const vary = (who, n = 0) => { const r = k => { const x = Math.sin((n + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
    const kid = CAST[who] && CAST[who][1] === 'child'; return { height: (CAST[who] ? CAST[who][2] : 1.75) * (1 + (r(1) - .5) * (kid ? .2 : .12)), wide: 1 + (r(2) - .5) * .16 }; };
  const ok = who => textures.get(who)?.ready ?? true;
  // The callers switch to the town people only when every person's picture ships (assets/town-crew/<who>.webp for the whole cast);
  // until then the game keeps its modelled walkers and silhouettes. Set by the build once the last picture is in.
  const COMPLETE = true;
  const api = Object.freeze({ complete: COMPLETE, activeAtlases: () => textures.size, person, crowd, near, hand, clear, walkPose, idle, forLook, ok, vary, cast: NAMES, info: who => CAST[who] && { animal: CAST[who][0], role: CAST[who][1], height: CAST[who][2], build: CAST[who][3] || 'average' }, poses: POSES, dirs: DIRS, cols: COLS, rows: ROWS, url });
  if (typeof window !== 'undefined') window.TownCrew = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
