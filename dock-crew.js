/* Dock crew: the realistic dock workers round the bare-knuckle fight in the Dockside Hangar (arena-sets.js 'docks').
 * Owner 2026-12-08: "create them in blender ... cook until all figures look as much realistic as possible (but fit game concept
 * and colors)". Each worker is a sculpted, textured Blender model (fur on the head, glossy eyes, modelled hard hat), rendered
 * from 8 directions into one picture atlas (assets/dock-crew/crew.webp: one row per worker, one column per direction, the
 * worker's feet on the bottom edge of the cell). In the set every worker is one upright card (2 triangles) that turns about its
 * own vertical axis to face the camera and shows the cell drawn from the side the camera is on, so the crowd reads as the
 * modelled people from every view; the set's lights tint each card at bake time, as they shade the rest of the set.
 * Each worker is drawn in four poses (idle, two clapping frames, fists pumped); the shader plays them per card from the material's
 * time and cheer uniforms (arena-sets.js tick), so the crowd claps and cheers, each worker in their own rhythm.
 * API (arena-sets.js, crowd styles with workers:true): DockCrew.plan(sp) -> plan, DockCrew.material() -> the cards' material,
 * DockCrew.rows / .frames / .names. dock-workers.js (the procedural crew) stays the fallback where this file is not loaded. */
(() => {
  const THREE = typeof window !== 'undefined' && window.THREE || (typeof global !== 'undefined' && global.THREE);
  const NAMES = ['bear', 'bull', 'boar', 'walrus', 'hippo', 'rhino', 'bulldog', 'wolf'];
  const FRAMES = 8, ASPECT = .5, HEIGHT = 1.9; // cell width / height; card height in metres at scale 1 (the cell spans 2.1 model units)
  const POSES = ['idle', 'clapA', 'clapB', 'cheer'], GRID = 16; // atlas: 16 x 16 cells; worker n, pose p, direction k at column k + 8(n % 2), row p + 4 floor(n / 2)
  const BASE = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, '') : './';
  const URL = BASE + 'assets/dock-crew/crew.webp?v=20261209MOVE'; // beside this file (pages in sub-folders load it too)
  const random = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  // One worker for one spot: who, mirrored or not, size; seeded by the spot so a venue always looks the same.
  const plan = sp => {
    const rnd = random(sp.seed || 1);
    const row = Math.floor(rnd() * NAMES.length) % NAMES.length, mirror = rnd() < .5 ? -1 : 1, sc = .93 + rnd() * .14;
    return { crew: true, row, name: NAMES[row], mirror, h: HEIGHT * sc, w: HEIGHT * sc * ASPECT };
  };

  const vertex = `
    #include <common>
    #include <fog_pars_vertex>
    attribute vec2 corner; attribute vec4 info; attribute vec3 color;
    uniform float frames, time, cheer;
    varying vec2 vUv; varying vec3 vColor;
    void main() {
      vec4 foot = modelMatrix * vec4(position, 1.0);
      vec2 d = cameraPosition.xz - foot.xz; d = length(d) > 1e-4 ? normalize(d) : vec2(0.0, 1.0);
      vec3 right = vec3(d.y, 0.0, -d.x);
      float h = info.w, w = h * ${ASPECT.toFixed(3)};
      vec4 wp = vec4(foot.xyz + right * (corner.x * w) + vec3(0.0, corner.y * h, 0.0), 1.0);
      float a = (atan(d.x, d.y) - info.x) * info.z;            // camera bearing in the worker's own frame (0 = in front); a mirrored
      float f = mod(floor(a / (6.2831853 / frames) + 0.5), frames); // worker (info.z = -1) shows the view from the other side, flipped
      float u = corner.x * info.z + 0.5;
      // What this worker is doing: everyone has their own rhythm (seeded by where they stand). Part of each few seconds they
      // clap or pump their fists; the louder the crowd (cheer, set by the fight's end), the more of the time and the more pumping.
      float h1 = fract(sin(dot(foot.xz, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 7.13 + .37), h3 = fract(h1 * 13.7 + .71);
      float ph = fract(time / (5.0 + 4.0 * h2) + h3), act = clamp(.32 + .55 * cheer, 0.0, .95), pose = 0.0;
      if (ph < act) {
        if (h2 < .62 - .3 * min(cheer, 1.0)) pose = fract(time * (3.0 + 1.2 * h3) + h1) < .5 ? 1.0 : 2.0;   // clapping
        else pose = fract(time * (1.3 + .5 * h3) + h1) < .55 ? 3.0 : 1.0;                                // fist pumps
      }
      float col = f + 8.0 * mod(info.y, 2.0), row = pose + 4.0 * floor(info.y / 2.0);
      vUv = vec2((col + u) / ${GRID}.0, 1.0 - (row + 1.0 - corner.y) / ${GRID}.0);
      vColor = color;
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  const fragment = `
    #include <common>
    #include <fog_pars_fragment>
    uniform sampler2D map;
    varying vec2 vUv; varying vec3 vColor;
    void main() {
      vec4 t = texture2D(map, vUv);
      if (t.a < 0.5) discard;
      gl_FragColor = vec4(sRGBToLinear(t).rgb * vColor, 1.0);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      #include <fog_fragment>
    }`;

  let texture = null;
  const loadTexture = () => {
    if (texture) return texture;
    if (typeof document !== 'undefined' && typeof Image !== 'undefined' && THREE.TextureLoader) texture = new THREE.TextureLoader().load(URL);
    else texture = new THREE.Texture(); // Node (tests): no picture
    texture.anisotropy = 4; // sRGB picture, decoded in the shader
    return texture;
  };
  const material = () => new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, frames: { value: FRAMES }, time: { value: 0 }, cheer: { value: 0 } }]),
    vertexShader: vertex, fragmentShader: fragment, fog: true, side: THREE.DoubleSide,
  });
  const make = () => { const m = material(); m.uniforms.map.value = loadTexture(); m.userData.dockCrew = true; return m; };

  const api = Object.freeze({ plan, material: make, names: NAMES, rows: NAMES.length, frames: FRAMES, poses: POSES, grid: GRID, aspect: ASPECT, height: HEIGHT, url: URL });
  if (typeof window !== 'undefined') window.DockCrew = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
