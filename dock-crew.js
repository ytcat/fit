/* Dock crew: the realistic dock workers round the bare-knuckle fight in the Dockside Hangar (arena-sets.js 'docks').
 * Owner 2026-12-08: "create them in blender ... cook until all figures look as much realistic as possible (but fit game concept
 * and colors)". Each worker is a sculpted, textured Blender model (fur on the head, glossy eyes, modelled hard hat), rendered
 * from 5 directions (front, 45, 90, 135 deg, back; the other side's three are drawn mirrored) in each of six poses into one
 * picture atlas (assets/dock-crew/crew.webp, the worker's feet on the bottom edge of each cell). In the set every worker is one upright card (2 triangles) that turns about its
 * own vertical axis to face the camera and shows the cells drawn from the two directions nearest the camera, dithered into
 * each other as the camera moves round (no jump every 45 deg), so the crowd reads as the modelled people from every view; the
 * set's lights tint each card at bake time, as they shade the rest of the set.
 * Six poses (idle; arms coming up; two clapping frames; fists halfway and fully up): the shader plays them per card from the
 * material's time and cheer uniforms (arena-sets.js tick) as sequences, arms rising before clapping or pumping and lowering
 * after, fists going up through the halfway pose and back, so the crowd claps and cheers, each worker in their own rhythm.
 * API (arena-sets.js, crowd styles with workers:true): DockCrew.plan(sp) -> plan, DockCrew.material() -> the cards' material,
 * DockCrew.rows / .frames / .names. dock-workers.js (the procedural crew) stays the fallback where this file is not loaded. */
(() => {
  const THREE = typeof window !== 'undefined' && window.THREE || (typeof global !== 'undefined' && global.THREE);
  const FRAMES = 8, ASPECT = .5, HEIGHT = 1.9; // cell width / height; card height in metres at scale 1 (the cell spans 2.1 model units)
  const POSES = ['idle', 'raise', 'clapA', 'clapB', 'pumpMid', 'cheer'], DIRS = 5, GRID = 16;
  // atlas: 16 x 16 cells; worker n, pose p, stored direction k (0..4) in cell i = (n * 6 + p) * 5 + k at column i % 16, row floor(i / 16)
  const BASE = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, '') : './';
  const random = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  function makeCrew(NAMES, URL, heights) {
  // One worker for one spot: who, mirrored or not, size; seeded by the spot so a venue always looks the same.
  const plan = sp => {
    const rnd = random(sp.seed || 1);
    const row = Math.floor(rnd() * NAMES.length) % NAMES.length, mirror = rnd() < .5 ? -1 : 1, sc = .93 + rnd() * .14;
    const h = heights ? heights[row] * 1.05 * sc : HEIGHT * sc;
    return { crew: true, row, name: NAMES[row], mirror, h, w: h * ASPECT };
  };

  const vertex = `
    #include <common>
    #include <fog_pars_vertex>
    attribute vec2 corner; attribute vec4 info; attribute vec3 color;
    uniform float frames, time, cheer;
    varying vec2 vUv0, vUv1; varying float vBlend; varying vec3 vColor;
    // the atlas spot of direction f (0..7; 5..7 are 3..1 drawn mirrored) in pose p, for this card corner
    vec2 cell(float f, float p, float side, vec2 corner, float worker) {
      float k = f > 4.5 ? frames - f : f, flip = f > 4.5 ? -side : side;
      float i = (worker * ${POSES.length}.0 + p) * ${DIRS}.0 + k, col = mod(i, ${GRID}.0), row = floor(i / ${GRID}.0);
      return vec2((col + corner.x * flip + 0.5) / ${GRID}.0, 1.0 - (row + 1.0 - corner.y) / ${GRID}.0);
    }
    void main() {
      vec4 foot = modelMatrix * vec4(position, 1.0);
      vec2 d = cameraPosition.xz - foot.xz; d = length(d) > 1e-4 ? normalize(d) : vec2(0.0, 1.0);
      vec3 right = vec3(d.y, 0.0, -d.x);
      float h = info.w, w = h * ${ASPECT.toFixed(3)};
      vec4 wp = vec4(foot.xyz + right * (corner.x * w) + vec3(0.0, corner.y * h, 0.0), 1.0);
      float a = (atan(d.x, d.y) - info.x) * info.z;   // camera bearing in the worker's own frame (0 = in front); a mirrored worker
      float s = a / (6.2831853 / frames), f0 = floor(s);  // (info.z = -1) shows the view from the other side, flipped
      vBlend = smoothstep(.3, .7, s - f0);                 // share of the next direction, dithered in the fragment shader
      f0 = mod(f0, frames);
      // What this worker is doing: everyone has their own rhythm (seeded by where they stand). Part of each few seconds they
      // clap or pump their fists; the louder the crowd (cheer, set by the fight's end), the more of the time and the more pumping.
      float h1 = fract(sin(dot(foot.xz, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 7.13 + .37), h3 = fract(h1 * 13.7 + .71);
      float T = 5.0 + 4.0 * h2, ph = fract(time / T + h3), act = clamp(.32 + .55 * cheer, 0.0, .95), pose = 0.0;
      if (ph < act) {
        if (min(ph, act - ph) * T < .18) pose = 1.0;                                                    // arms coming up / going down
        else if (h2 < .62 - .3 * min(cheer, 1.0)) pose = fract(time * (3.0 + 1.2 * h3) + h1) < .5 ? 2.0 : 3.0; // clapping
        else { float q = fract(time * (1.3 + .5 * h3) + h1); pose = q < .2 ? 4.0 : q < .6 ? 5.0 : q < .8 ? 4.0 : 1.0; } // fist pumps
      }
      vUv0 = cell(f0, pose, info.z, corner, info.y); vUv1 = cell(mod(f0 + 1.0, frames), pose, info.z, corner, info.y);
      vColor = color;
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  const fragment = `
    #include <common>
    #include <fog_pars_fragment>
    uniform sampler2D map;
    varying vec2 vUv0, vUv1; varying float vBlend; varying vec3 vColor;
    void main() {
      // the two nearest directions, mixed by a fixed screen-space dither (both sampled: switching the coordinate per pixel would
      // break the mipmap choice)
      float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      vec4 t0 = texture2D(map, vUv0), t1 = texture2D(map, vUv1), t = n < vBlend ? t1 : t0;
      if (t.a < 0.5) discard;
      gl_FragColor = vec4(sRGBToLinear(t).rgb * vColor, 1.0);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      #include <fog_fragment>
    }`;

  const browser = typeof document !== 'undefined' && typeof Image !== 'undefined' && !!THREE.TextureLoader;
  let active = null;
  const acquire = () => {
    if (active) { active.refs++; return active; }
    const entry = active = { refs: 1, ready: !browser, texture: null, listeners: new Set() };
    if (browser) {
      entry.texture = new THREE.TextureLoader().load(URL, t => {
        if (active !== entry) { t.dispose(); t.image = null; return; }
        entry.ready = true;
        if (window.GpuOnly?.small()) window.GpuOnly.file(t, URL); // 32 MB decoded; the uploaded copy is enough
        for (const listener of entry.listeners) listener();
        entry.listeners.clear();
      }, undefined, () => { entry.listeners.clear(); });
    } else entry.texture = new THREE.Texture();
    // Only one 32 MiB RGBA level, without atlas mip bleed or a persistent GPU allocation.
    entry.texture.generateMipmaps = false;
    entry.texture.minFilter = THREE.LinearFilter;
    return entry;
  };
  const material = () => new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, frames: { value: FRAMES }, time: { value: 0 }, cheer: { value: 0 } }]),
    vertexShader: vertex, fragmentShader: fragment, fog: true, side: THREE.DoubleSide,
  });
  const make = () => {
    const m = material(), entry = acquire(), listeners = new Set();
    m.uniforms.map.value = entry.texture; m.userData.dockCrew = true;
    m.userData.ready = entry.ready;
    m.userData.onReady = listener => {
      if (entry.ready) { listener(); return; }
      const notify = () => { m.userData.ready = true; listener(); };
      listeners.add(notify); entry.listeners.add(notify);
    };
    m.addEventListener('dispose', () => {
      if (m.userData.released) return;
      m.userData.released = true; m.uniforms.map.value = null;
      for (const listener of listeners) entry.listeners.delete(listener);
      listeners.clear();
      if (--entry.refs === 0) {
        if (active === entry) active = null;
        entry.texture.dispose(); entry.texture.image = null;
      }
    });
    return m;
  };

  return Object.freeze({ plan, material: make, needsFallback: () => browser && !active?.ready, names: NAMES, rows: NAMES.length, frames: FRAMES, dirs: DIRS, poses: POSES, grid: GRID, aspect: ASPECT, height: HEIGHT, url: URL });
}
  const api = makeCrew(['bear', 'bull', 'boar', 'walrus', 'hippo', 'rhino', 'bulldog', 'wolf'], BASE + 'assets/dock-crew/crew.webp?v=20261209FLOW');
  // The town crowd (owner 2026-12-09: the town people "to the arena crowds ... too"): the grown-up town people of town-crew.js in
  // the same six poses, in two atlases of 8 (assets/town-crew/crowd-a.webp, crowd-b.webp); each spot gets one person from either
  // half (seeded; or sp.half 0 / 1 when the caller pins one, as arena-sets.js does per sector). Off (null) until both pictures ship, like TownCrew.complete; arena-sets.js keeps its modelled crowd meanwhile.
  const TOWN = [['suit', 'officecat', 'mom', 'teen', 'skater', 'cleaner', 'builder', 'hyena'], ['shopkeep', 'seller', 'dad', 'lanky', 'boxer', 'grandpa', 'badger', 'ewe']];
  const TOWN_H = { suit: 1.78, officecat: 1.7, mom: 1.72, teen: 1.74, skater: 1.72, cleaner: 1.86, builder: 1.8, hyena: 1.8, shopkeep: 1.72, seller: 1.84, dad: 1.76, lanky: 1.94, boxer: 1.84, grandpa: 1.68, badger: 1.52, ewe: 1.66 };
  const TOWN_READY = true; // assets/town-crew/crowd-a.webp and crowd-b.webp (tools/town-crew/pack_crowd.sh)
  const halves = TOWN.map((names, i) => makeCrew(names, BASE + 'assets/town-crew/crowd-' + 'ab'[i] + '.webp?v=20261209TOWN', names.map(n => TOWN_H[n])));
  let town; town = Object.freeze({
    halves, names: TOWN.flat(), heights: TOWN_H,
    plan: sp => { const half = sp.half === 0 || sp.half === 1 ? sp.half : (sp.seed || 1) % 2, pl = halves[half].plan({ seed: Math.floor((sp.seed || 1) / 2) || 1 }); return { ...pl, half }; },
    // One standalone card (fight-referee.js FightAudience): a Mesh at the origin (place it with .position) facing yaw (sin, cos),
    // drawn with mats[half] (one material per half, from halves[i].material(); the caller sets their time / cheer uniforms).
    card: (sp, mats, light = .9) => {
      const pl = town.plan(sp), g = new THREE.BufferGeometry(), c = [], i = [];
      for (let k = 0; k < 4; k++) { c.push(light, light, light); i.push(sp.yaw || 0, pl.row, pl.mirror, pl.h * (sp.scale || 1)); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute([-.5, 0, .5, 0, .5, 1, -.5, 1], 2));
      g.setAttribute('info', new THREE.Float32BufferAttribute(i, 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, pl.h / 2, 0), pl.h);
      const m = new THREE.Mesh(g, mats[pl.half]); m.name = 'town crowd card ' + pl.name; m.userData.townCrowd = pl.name; return m;
    },
  });
  if (typeof window !== 'undefined') { window.DockCrew = api; window.TownCrowd = TOWN_READY ? town : null; }
  if (typeof module !== 'undefined') module.exports = Object.assign({}, api, { town, townReady: TOWN_READY });
})();
