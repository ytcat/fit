/* City finish: the surfaces, light and sky of the walk town, drawn from world position. No pictures are loaded, so nothing is added to memory.
 *   - roads become laid stone setts with worn tops and dark joints, paving gets slabs, lawns get blades and clover;
 *   - walls get plaster, brick and stone relief, dirt at the foot and under the eaves; roofs get rows of pan tiles;
 *   - shadows are filled by the sky (blue from above, warm from the street) instead of falling to black;
 *   - a sky with soft clouds and a glow round the sun takes the place of the plain gradient and the flat cloud shapes.
 *   CityFinish.apply(town, { renderer, time }) -> { update(dt, camera), dispose() }   everything goes back as it was found
 * World: metres, x east, z south, y up. */
(() => {
  'use strict';
  const T = window.THREE; if (!T) return;
  const TIMES = { // fill: light of the sky and of the street; sun; sky: top, middle, horizon, glow; clouds: light side, shaded side; shade: how much of the sun still reaches the ground in a shadow; body: sky light and warm rim on the walkers (bodyLight)
    morning: { fill: [0xb4c8f0, 0xf0b47e, 2.15], shade: .42, body: [0xb9ccf0, .80, 0xffc48a, 1.0], sun: [0xffc27e, 3.5], sky: ['#3a78bd', '#9cc4e4', '#ffdcab', '#ffae58'], cloud: ['#fff1dc', '#b9b9d0'], fog: [0xf0cfa6, 58, 285], glow: 1, shop: .62 },
    day: { fill: [0xc8daf6, 0xf4cf9e, 2.6], shade: .50, body: [0xc4d8f8, 1.05, 0xffdca8, 1.6], sun: [0xfff0d2, 3.0], sky: ['#2f74c4', '#93c1ea', '#e8eee9', '#fff0cf'], cloud: ['#ffffff', '#b5c2d6'], fog: [0xdbe6ea, 50, 270], glow: .6, shop: .55 },
    evening: { fill: [0x7f8cf0, 0xc07a58, 1.08], shade: .26, body: [0x8f98f0, .42, 0xffa468, .85], sun: [0xff9a55, 1.9], sky: ['#1f2a66', '#8a5692', '#ff9c5c', '#ffb35e'], cloud: ['#ffb27a', '#5b4a86'], fog: [0xc98264, 44, 235], glow: 1, lamps: .62, shop: 1.2 },
    night: { fill: [0x6f8fe0, 0x4a3348, 1.05], shade: .16, body: [0x7f98e0, .40, 0xffc98a, .35], sun: [0x9db6ff, 1.0], sky: ['#040717', '#142350', '#6a5674', '#8fa8e8'], cloud: ['#3a4a7c', '#111a3a'], fog: [0x1a2650, 48, 240], glow: .35, stars: 1, lamps: .6, shop: 1.15 } };
  const NOISE = `
varying vec3 vCfP; varying vec3 vCfN;
float cfH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float cfV(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cfH(i), cfH(i + vec2(1., 0.)), f.x), mix(cfH(i + vec2(0., 1.)), cfH(i + vec2(1., 1.)), f.x), f.y); }
vec3 cfBump; float cfRough;`;
  // shadows on the ground: never black, with wide soft edges (10 looks at the shadow picture, turned from pixel to pixel; `cfSlope` keeps the flat ground from shading itself)
  const SU = { cfShade: { value: .5 }, cfSlope: { value: new T.Vector2() } };
  const SOFT = `#include <shadowmap_pars_fragment>
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform float cfShade; uniform vec2 cfSlope;
float cfShadow(sampler2D m, vec2 size, float bias, float radius, vec4 c) { if (normalize(vCfN).y < .9) return getShadow(m, size, bias, radius, c);
 vec3 p = c.xyz / c.w; if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. || p.z > 1.) return 1.; p.z += bias; float a = 6.2832 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))), s = 0.; vec2 d = vec2(cos(a), sin(a)) * .0033;
 for (int i = 0; i < 10; i++) { vec2 o = d * sqrt((float(i) + .5) / 10.); s += step(p.z + dot(o, cfSlope), unpackRGBAToDepth(texture2D(m, p.xy + o))); d = mat2(-.73737, .67549, -.67549, -.73737) * d; }
 return mix(cfShade, 1., s / 10.); }
#endif`, LIT = T.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap', 'cfShadow( directionalShadowMap');
  const VERT = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vCfP; varying vec3 vCfN;')
    .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 cw = vec4(transformed, 1.); vec3 cn = normal;
#ifdef USE_INSTANCING
 cw = instanceMatrix * cw; cn = mat3(instanceMatrix) * cn;
#endif
 vCfP = (modelMatrix * cw).xyz; vCfN = mat3(modelMatrix) * cn; }`);
  const TAIL = s => s.replace('#include <shadowmap_pars_fragment>', SOFT).replace('#include <lights_fragment_begin>', LIT).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + cfRough, .05, 1.);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(cfBump, 0.)).xyz);');
  // ---- what each surface does to colour, relief and gloss
  const GROUND = `{ cfBump = vec3(0.); cfRough = 0.; vec2 q = vCfP.xz; vec3 c0 = diffuseColor.rgb; float lum = dot(c0, vec3(.3, .55, .15)), far = distance(vCfP, cameraPosition), up = step(.6, normalize(vCfN).y);
 float green = smoothstep(.012, .05, c0.g - max(c0.r, c0.b) * 1.02) * up, road = (1. - smoothstep(.15, .24, lum)) * (1. - green) * up;
 if (road > .01) {
  vec2 s = vec2((q.y + .035 * sin(q.x * .9) + .02 * sin(q.x * 2.3)) / .176, q.x / .182); float row = floor(s.x); s.y = s.y * (.86 + .28 * cfH(vec2(row, 5.))) + .5 * mod(row, 2.) + .30 * sin(row * 1.7); vec2 id = vec2(row, floor(s.y)), f = fract(s) - .5; float hh = cfH(id + 3.), h2 = cfH(id + 9.);
  float d = length(max(abs(f) - vec2(.25, .24), 0.)) + (cfV(q * 19.) - .5) * .07 * (1. - smoothstep(4., 12., far)), fade = smoothstep(7., 24., far), near = 1. - smoothstep(3., 9., far), st = mix(smoothstep(mix(.27, .235, near), mix(.10, .165, near), d), .80, fade);
  vec3 c = mix(vec3(.198, .190, .178), vec3(.425, .404, .372), hh) * mix(vec3(1.), h2 > .84 ? vec3(1.11, 1.01, .85) : h2 < .16 ? vec3(.90, .96, 1.05) : vec3(1.03, 1., .95), 1.); c = mix(c, vec3(.305, .292, .270), fade * .8); // light grey stone, here and there a sandy or a blue-grey one
  c *= mix(vec3(.52, .50, .48), vec3(1.), st); c *= mix(1., (.78 + .30 * cfV(q * 46.) + .16 * cfV(q * 120.)) * (1. - .28 * smoothstep(.07, .0, abs(cfV(q * 7.3 + hh * 40.) - .5)) * step(.55, h2)), near); float big = cfV(q * .16) * .6 + cfV(q * .55 + 9.) * .4; c *= .66 + .66 * big; { float lane = cfV(vec2(q.x * .05, q.y * 1.1) + 13.) * .6 + cfV(vec2(q.x * .9, q.y * .07) + 31.) * .4; c *= mix(1., .80 + .38 * lane, .45 + .55 * fade); c = mix(c, c * mix(vec3(.82, .84, .88), vec3(1.12, 1.06, .97), hh), fade * .55); } c = mix(c, c * vec3(.80, .87, .72), smoothstep(.62, .82, cfV(q * .31 + 21.)) * (1. - st * .7) * (1. - fade));
  { vec2 pc = floor(q / vec2(6.3, 4.7)), pf = fract(q / vec2(6.3, 4.7)); float ph = cfH(pc + 17.); vec2 pm = vec2(.18 + .3 * cfH(pc + 3.), .2 + .3 * cfH(pc + 5.)), pe = min(pf - pm, pm + vec2(.34, .38) - pf) * vec2(6.3, 4.7) + (cfV(q * 3.) - .5) * .12; float in1 = min(pe.x, pe.y), pt = step(.66, ph); // relaid by other hands: darker basalt or a paler granite, with a tarred edge
   c = mix(c, c * (ph > .83 ? vec3(.64, .66, .70) : vec3(1.16, 1.14, 1.09)), smoothstep(-.02, .05, in1) * pt); c *= 1. - .55 * pt * (1. - smoothstep(.03, .09, abs(in1)));
   c *= mix(vec3(1.), mix(vec3(1.10, 1.00, .89), vec3(.92, .97, 1.04), cfH(id + 31.)), .55 * step(.62, cfH(id + 57.))); float dirt = smoothstep(.50, .78, cfV(q * .37 + 60.) * .65 + cfV(q * 2.3) * .35); c = mix(c, c * vec3(.74, .715, .68), dirt * .8);
   float tar = abs(q.y + 111.2 + .9 * sin(q.x * .11) + .16 * cfV(q * .8)) ; c *= 1. - .62 * (1. - smoothstep(.02, .06, tar)) * step(.32, cfV(q * .13 + 8.)); }
  { float turn = q.x + 3.1 * sin(q.x * .06 + 1.), lane1 = q.y + 109.6 + .55 * sin(q.x * .09), lane2 = q.y + 115.3 + .45 * sin(q.x * .11 + 2.), g1 = min(abs(abs(lane1) - .78), abs(abs(lane2) - .78)); // where tyres pass the stone is polished and dark with rubber; now and then somebody braked
   float rubber = (1. - smoothstep(.10, .26, g1 + (cfV(q * 4.) - .5) * .08)), brake = smoothstep(.70, .76, cfV(vec2(q.x * .085, floor(q.y * .2) * 9.))); c *= 1. - rubber * (.16 + .42 * brake); }
  { float mk = step(70., q.x) * step(q.x, 200.) * step(-80.5, q.y) * step(q.y, -57.); c = mix(c, vec3(.330, .316, .290) * (.72 + .5 * cfV(q * 9.)), mk * .85); }
  float wet = smoothstep(.665, .735, cfV(q * vec2(.13, .21) + 4.) * .8 + cfV(q * .9) * .2); c *= mix(1., .46, wet);
  diffuseColor.rgb = mix(c0, c, road); cfRough = mix(-.10, -.62, wet * st) * road; cfBump += vec3(-f.y * .42, 0., -f.x * .42) * smoothstep(.12, .30, d + .10) * (1. - fade) * (1. - wet * .8) * road + vec3(cfV(q * 11.) - .5, 0., cfV(q * 11. + 40.) - .5) * .16 * (1. - fade) * road * (1. - wet);
 }
 float pave = (1. - road) * (1. - green) * up * (1. - smoothstep(.10, .16, max(c0.b - c0.r, 0.)));
 { float sand = smoothstep(.13, .24, c0.r - c0.b) * pave * step(210., q.x); if (sand > .01) { float n1 = cfV(q * .23), n2 = cfV(q * 1.1 + 5.), way = 1. - smoothstep(.05, .16, abs(cfV(q * .085 + 3.) - .5)); vec3 s1 = c0 * mix(.74, 1.12, n1 * .6 + n2 * .4) * mix(vec3(1.), vec3(.80, .74, .66), way * (.6 + .4 * n2));
  vec2 pb = floor(q * 6.); float ph = cfH(pb), pd = length(fract(q * 6.) - .5 - (vec2(cfH(pb + 3.), cfH(pb + 7.)) - .5) * .6); s1 = mix(s1, mix(vec3(.30, .26, .21), vec3(.80, .74, .62), cfH(pb + 11.)), step(.86, ph) * smoothstep(.20, .13, pd) * (1. - smoothstep(9., 22., far)) * .8);
  float tg = smoothstep(.665, .72, cfV(q * .42 + 17.) * .62 + cfV(q * 2.9) * .26 + cfV(q * 9.) * .12); s1 = mix(s1, vec3(.13, .17, .05) * (.7 + .8 * cfV(q * 31.)), tg * .75); c0 = mix(c0, s1, sand); cfBump += vec3(cfV(q * 6.) - .5, 0., cfV(q * 6. + 9.) - .5) * .5 * sand * (1. - smoothstep(6., 20., far)); } }
 if (pave > .01) { c0 = mix(c0, vec3(dot(c0, vec3(.3, .59, .11))) * vec3(1.03, 1., .95), .62 * (1. - step(210., q.x))); float g = cfV(q * 1.3) * .5 + cfV(q * 5.7) * .3 + cfV(q * 23.) * .2; diffuseColor.rgb = mix(diffuseColor.rgb, c0 * (.74 + .50 * g) * mix(vec3(1.), vec3(1.03, 1., .95), cfV(q * .4)), pave); cfBump += vec3(cfV(q * 17.) - .5, 0., cfV(q * 17. + 5.) - .5) * .14 * pave * (1. - smoothstep(8., 24., far)); }
 if (green > .01) { float fade = smoothstep(10., 34., far); float b = cfV(q * vec2(34., 9.)) * .5 + cfV(q * vec2(11., 41.) + 7.) * .5, m = cfV(q * .7) * .6 + cfV(q * .19 + 3.) * .4; vec3 c = mix(vec3(.052, .098, .022), vec3(.19, .235, .062), mix(b, .5, fade * .8)) * (.62 + .8 * m); c = mix(c, vec3(.24, .21, .075), smoothstep(.62, .86, cfV(q * .33 + 40.)) * .45);
  float dz = cfH(floor(q * 5.)); vec2 df = fract(q * 5.) - .5; c = mix(c, vec3(.86, .82, .70), step(.965, dz) * smoothstep(.16, .08, length(df)) * (1. - fade)); diffuseColor.rgb = mix(diffuseColor.rgb, c, green); cfBump += vec3(b - .5, 0., cfV(q * vec2(29., 13.) + 3.) - .5) * .55 * green * (1. - fade); }
}`;
  const WALL = `{ cfBump = vec3(0.); cfRough = 0.; vec3 n = normalize(vCfN); float far = distance(vCfP, cameraPosition), side = 1. - smoothstep(.25, .5, abs(n.y)); vec3 tx = normalize(vec3(n.z, 0., -n.x) + vec3(1e-4, 0., 0.)); vec2 w = vec2(dot(vCfP, tx), vCfP.y); vec3 c0 = diffuseColor.rgb;
 float fade = smoothstep(14., 60., far), a = cfV(w * vec2(.55, .42)), b = cfV(w * vec2(5.2, 7.7) + a * 3.) * .5 + cfV(vec2(w.x * 8.1 - w.y * 6.3, w.x * 5.7 + w.y * 9.1)) * .5, run = cfV(vec2(w.x * 3.3, w.y * .22 + 11.));
 float hy = vCfP.y - 1.3; diffuseColor.rgb *= mix(vec3(1.), vec3(.80 + .34 * a) * mix(vec3(1.), vec3(.93, .95, 1.), run * .5) * (.92 + .16 * b), side);
 diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.60, .54, .47), side * smoothstep(1.1, -.1, hy - .7 * b) * .8);
 diffuseColor.rgb *= mix(1., .80 + .20 * smoothstep(.30, .62, run), side * .8);
 { float kerb = side * (1. - smoothstep(1.36, 1.44, vCfP.y)) * step(1.0, vCfP.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.385, .372, .348) * (.7 + .5 * b), kerb * .85); }
 { float fl = smoothstep(.85, .96, n.y) * step(1., vCfP.y) * (1. - smoothstep(1.5, 1.7, vCfP.y)) * smoothstep(.10, .22, dot(c0, vec3(.333))) * (1. - smoothstep(.10, .20, max(c0.r, max(c0.g, c0.b)) - min(c0.r, min(c0.g, c0.b)))); // pavement: slabs
  if (fl > .01) { vec2 k = vCfP.xz / vec2(.92, .61); float r = floor(k.y); k.x += .5 * mod(r, 2.); vec2 f = fract(k), id = vec2(floor(k.x), r); float m = smoothstep(0., .022, f.x) * smoothstep(1., .978, f.x) * smoothstep(0., .034, f.y) * smoothstep(1., .966, f.y), h = cfH(id + 2.), g = cfV(vCfP.xz * 6.) * .5 + cfV(vCfP.xz * 21.) * .5, big = cfV(vCfP.xz * .45);
   vec3 c = mix(vec3(.365, .355, .335), vec3(.515, .498, .465), h) * (.80 + .28 * g) * (.76 + .42 * big); c *= mix(.52, 1., mix(m, .9, smoothstep(12., 36., far))); diffuseColor.rgb = mix(diffuseColor.rgb, c, fl); cfBump += vec3(cfV(vCfP.xz * 15.) - .5, 0., cfV(vCfP.xz * 15. + 7.) - .5) * .10 * fl * (1. - smoothstep(6., 20., far)); } }
 { float lu = dot(diffuseColor.rgb, vec3(.3, .59, .11)); vec3 faded = mix(diffuseColor.rgb, vec3(lu) * vec3(1.16, 1., .80), .12 + .26 * smoothstep(.40, .75, a)); float sill = smoothstep(.60, .85, cfV(vec2(w.x * 2.1, w.y * .16 + 40.))) * (.5 + .5 * cfV(w * vec2(9., .8))); diffuseColor.rgb = mix(diffuseColor.rgb, faded * (1. - .30 * sill) * (.90 + .14 * cfV(w * 1.7)), side * step(1.8, vCfP.y)); }
 cfBump += tx * (b - .5) * .22 * side * (1. - fade) + tx * (cfV(w * 27.) - .5) * .14 * side * (1. - smoothstep(4., 14., far));
 float tile = smoothstep(.28, .42, n.y) * (1. - smoothstep(.93, .97, n.y)) * smoothstep(.02, .10, c0.r - c0.b) * smoothstep(5., 6., vCfP.y);
 if (tile > .01) { vec3 dn = normalize(vec3(n.x, 0., n.z)), al = vec3(dn.z, 0., -dn.x); float u = dot(vCfP, al) / .30, v = vCfP.y / .20; float r = floor(v), fv = fract(v), fu = fract(u) - .5; float t = cfH(vec2(floor(u), r)); vec3 c = c0 * mix(vec3(.68, .62, .60), vec3(1.42, 1.28, 1.05), t) * (.62 + .55 * smoothstep(0., .22, fv)) * (.70 + .42 * cos(fu * 5.2)); c = mix(c, c0 * vec3(.78, .86, .62), smoothstep(.66, .86, cfV(vec2(u, v) * .16)) * .5); diffuseColor.rgb = mix(diffuseColor.rgb, mix(c, c0 * .92, smoothstep(40., 110., far) * .7), tile); cfBump += (al * sin(fu * 5.2) * .55 + vec3(0., -.35, 0.) * smoothstep(.2, 0., fv)) * tile * (1. - smoothstep(25., 70., far)); }
}`;
  const BRICK = WALL.replace(/\}$/, ` float red = side * smoothstep(.012, .05, c0.r - c0.b * 1.15) * smoothstep(5.2, 5.6, vCfP.y) * (1. - smoothstep(30., 80., far) * .8);
 if (red > .01) { vec2 k = vec2(w.x / .26, w.y / .085); float r = floor(k.y); k.x += .5 * mod(r, 2.); vec2 id = vec2(floor(k.x), r), f = fract(k); float m = smoothstep(0., .07, f.x) * smoothstep(1., .93, f.x) * smoothstep(0., .18, f.y) * smoothstep(1., .82, f.y), h = cfH(id); vec3 tone = c0 / max(max(c0.r, c0.g), .02); vec3 c = mix(vec3(.30, .085, .045), vec3(.50, .19, .095), h); c = mix(c, vec3(mix(.40, .58, h)) * tone, smoothstep(.45, .62, tone.g)) * mix(vec3(.72, .66, .70), vec3(1.05), step(.13, cfH(id + 5.))) * (.78 + .36 * a) * (.9 + .2 * b); c = mix(vec3(.36, .29, .23) * (.8 + .3 * a), c, mix(m, .82, fade)); diffuseColor.rgb = mix(diffuseColor.rgb, c, red); cfBump += vec3(0., (f.y - .5) * .5, 0.) * (1. - m) * red * (1. - fade); }
}`);
  const TINTED = 'diffuseColor.rgb = mix(diffuseColor.rgb, vTint * vec3(.60, .54, .48), tintM);\n';
  const FBRICK = TINTED + BRICK.replace('float red = side * smoothstep(.012, .05, c0.r - c0.b * 1.15) * smoothstep(5.2, 5.6, vCfP.y)', 'float red = side * tintM');
  // the pointed end walls under the roofs: old brick under worn limewash
  const GABLE = WALL.replace(/\}$/, ` float blank = side * smoothstep(5.5, 6.5, vCfP.y) * (1. - step(212., vCfP.x) * step(-100., vCfP.z) * step(vCfP.z, 16.)) * (1. - smoothstep(.03, .09, max(c0.r, max(c0.g, c0.b)) - min(c0.r, min(c0.g, c0.b)))) * step(.12, c0.g);
 if (blank > .01) { vec2 k = vec2(w.x / .26, w.y / .085); float r = floor(k.y); k.x += .5 * mod(r, 2.); vec2 id = vec2(floor(k.x), r), f = fract(k); float m = smoothstep(0., .07, f.x) * smoothstep(1., .93, f.x) * smoothstep(0., .18, f.y) * smoothstep(1., .82, f.y), h = cfH(id), worn = smoothstep(.44, .60, cfV(w * vec2(.42, .30) + 7.) * .7 + cfV(w * 2.1) * .3), far2 = smoothstep(45., 110., far);
  vec3 br = mix(vec3(.26, .10, .06), vec3(.46, .20, .11), h) * mix(.55, 1., mix(m, .85, far2)), lime = vec3(.50, .45, .37) * (.74 + .4 * a) * mix(.86, 1., mix(m, 1., far2)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(lime, br, worn) * (.82 + .3 * run), blank); }
}`);
  const MARKS = `{ cfBump = vec3(0.); cfRough = 0.; vec2 q = vCfP.xz; float far = distance(vCfP, cameraPosition), fade = smoothstep(9., 30., far); vec2 s = vec2((q.y + .035 * sin(q.x * .9) + .02 * sin(q.x * 2.3)) / .176, q.x / .182); float row = floor(s.x); s.y = s.y * (.86 + .28 * cfH(vec2(row, 5.))) + .5 * mod(row, 2.) + .30 * sin(row * 1.7); vec2 id = vec2(row, floor(s.y)), f = fract(s) - .5;
 float d = length(max(abs(f) - vec2(.25, .24), 0.)), st = mix(smoothstep(.27, .10, d), .85, fade), rub = cfV(q * 1.1) * .5 + cfV(q * 6.) * .3 + cfH(id) * .2; float tact = smoothstep(.04, .12, diffuseColor.r - diffuseColor.b); if (rub > .70 && tact < .5 && far < 70.) discard; st = mix(st, 1., tact * .7); diffuseColor.rgb *= vec3(.72, .70, .665) * (.72 + .3 * cfH(id + 5.)) * mix(.34, 1., st) * (1. - .42 * smoothstep(.45, .70, rub)); cfBump = vec3(-f.y * .4, 0., -f.x * .4) * smoothstep(.12, .3, d + .1) * (1. - fade); }`;
  // the shop floor of a front: plaster and wood get the wall's dirt, the glass shows the room behind it
  const SHOP = `diffuseColor.rgb = mix(diffuseColor.rgb, vTint * texelColor.rgb * vec3(.80, .75, .68), tintM); vec3 swC = diffuseColor.rgb;\n${WALL}\n if (tintM < .5) { diffuseColor.rgb = mix(swC * (.8 + .3 * cfV(vCfP.xz * 3. + vCfP.y * 5.)), swC, swGlass); cfBump = vec3(0.); cfRough = mix(-.32, -.52, swGlass); }`;
  // leaves of the town's own trees, pines, palms and shrubs: broken outline, light and dark clumps, light through the edge
  const FOLIAGE = `{ cfBump = vec3(0.); cfRough = 0.; vec3 n = normalize(vCfN); vec3 c0 = diffuseColor.rgb; float g = smoothstep(.0, .03, c0.g - c0.r * .92), far = distance(vCfP, cameraPosition), fade = smoothstep(30., 110., far);
 vec3 p = vCfP; float a = cfV(p.xy * 5.1 + p.z * 3.7) * .5 + cfV(p.zy * 5.7 + p.x * 4.1 + 9.) * .5, b = cfV(p.xz * 13. + p.y * 9.) * .5 + cfV(p.zy * 15. + p.x * 11. + 5.) * .5, l = a * .55 + b * .45; l = mix(l, .5 + (a - .5) * .7, fade);
 vec3 c = mix(vec3(.030, .062, .016), vec3(.215, .285, .070), smoothstep(.24, .80, l)) * (.72 + .5 * smoothstep(-.7, .8, n.y)); c *= mix(vec3(1.), c0 / max(dot(c0, vec3(.333)), .02) * .8, .35); diffuseColor.rgb = mix(c0 * (.8 + .4 * b), c, g);
 cfBump = (vec3(cfV(p.zy * 9.) , cfV(p.xz * 9. + 4.), cfV(p.xy * 9. + 8.)) - .5) * 1.5 * g * (1. - fade * .6); if (g > .5 && far < 60.) { float rim = abs(dot(n, normalize(cameraPosition - vCfP))); if (rim < .42 && b * .75 + a * .25 > .30 + rim * 1.1) discard; } }`;
  const kinds = o => window.StreetDressing?.surface?.(o) || (o.name === 'overhead' ? GABLE : /^(road marks|Verified sidewalk crossing paint)$/.test(o.name) ? MARKS : o.name === 'facade shop' ? SHOP : /^(trees|pines|palms|bushes|street tree leaves|Midnight Fair living hedges|Folded_leaf_canopy.*|Foliage.*)$/.test(o.name) ? FOLIAGE : o.parent?.name === 'houses (map pieces)' ? BRICK : /^ground$/.test(o.name) ? GROUND : /^(Sidewalk|Market limestone|Fair continuous|Park paving)/.test(o.name) ? GROUND : /^(facade brick|street$|OldTown_.*fired_brick)/.test(o.name) ? BRICK : /^(solid|facade )/.test(o.name) ? WALL : /^OldTown_.*(plaster|brick|limestone|terracotta)/i.test(o.name) ? WALL : null);

  function sky(L, dir) {
    const lin = c => new T.Color(c).convertSRGBToLinear(), u = { sun: { value: dir.clone() }, time: { value: 0 }, glow: { value: L.glow }, stars: { value: L.stars || 0 } }; ['a', 'b', 'c', 'g'].forEach((k, i) => u[k] = { value: lin(L.sky[i]) }); u.c1 = { value: lin(L.cloud[0]) }; u.c2 = { value: lin(L.cloud[1]) };
    const m = new T.ShaderMaterial({ uniforms: u, side: T.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: true, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 sun, a, b, c, g, c1, c2; uniform float time, glow, stars; ${NOISE.replace(/varying[^;]+;\s*varying[^;]+;/, '').replace(/vec3 cfBump[^\n]*/, '')}
 float fb(vec2 p){ return cfV(p) * .5 + cfV(p * 2.1 + 7.) * .27 + cfV(p * 4.3 + 3.) * .15 + cfV(p * 9.1) * .08; }
 void main(){ vec3 q = normalize(d); float h = max(q.y, 0.), s = max(dot(q, sun), 0.); vec3 k = mix(c, b, smoothstep(0., .26, h)); k = mix(k, a, smoothstep(.12, .8, h)); k += g * (pow(s, 5.) * .30 + pow(s, 40.) * .55) * glow;
  vec2 w = q.xz / (q.y + .22) * 1.5 + vec2(time * .006, 0.); float n = fb(w), m = fb(w + sun.xz * .16); float cl = smoothstep(.50, .68, n) * smoothstep(.02, .16, q.y); vec3 cc = mix(c2, c1, clamp(.55 + (n - m) * 5. + s * .35, 0., 1.)); k = mix(k, cc * (1. + pow(s, 6.) * .5), cl * .88);
  k += g * smoothstep(.9993, .9998, s) * 6. * glow; if (stars > 0.) { vec2 g = q.xz / (q.y + .35) * 90., i = floor(g); float r = cfH(i); k += vec3(.75, .82, 1.) * step(.975, r) * smoothstep(.16, .02, length(fract(g) - .5 - (vec2(cfH(i + 3.), cfH(i + 8.)) - .5) * .6)) * smoothstep(.08, .4, q.y) * (.5 + .5 * sin(time * 2. + r * 900.)) * 1.6; }
  gl_FragColor = vec4(k, 1.);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
 }` });
    const o = new T.Mesh(new T.SphereGeometry(10, 24, 16), m); o.name = 'city sky'; o.frustumCulled = false; o.renderOrder = -1000; o.matrixAutoUpdate = false; return o;
  }

  // the sun of the story's hours stands more along the streets than across them, so that light reaches the ground between the houses
  if (window.FreeWalkLook?.LIGHTS) { Object.assign(window.FreeWalkLook.LIGHTS.morning, { dir: [.86, .46, .30] }); Object.assign(window.FreeWalkLook.LIGHTS.evening, { dir: [-.88, .32, .30] }); }
  // ---- lamplight: the eight lamps nearest to the picture, worked out in the shader of the surfaces (no light objects, no new shadow passes)
  const LAMPS = 8, LU = { cfL: { value: Array.from({ length: LAMPS }, () => new T.Vector4(0, -99, 0, 0)) }, cfC: { value: Array.from({ length: LAMPS }, () => new T.Vector3(1, .62, .28)) }, cfN: { value: 0 } };
  /** Lets a standard material take the light of the lamps. */
  function lamplight(m) {
    if (!m?.isMeshStandardMaterial || m.userData.cfLamps) return () => {}; m.userData.cfLamps = true; const f = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey'), k = m.customProgramCacheKey, key = k.call(m);
    m.onBeforeCompile = (sh, r) => { f?.call(m, sh, r); Object.assign(sh.uniforms, LU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLampP;').replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 lw = vec4(transformed, 1.);
#ifdef USE_INSTANCING
 lw = instanceMatrix * lw;
#endif
 vLampP = (modelMatrix * lw).xyz; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vLampP; uniform vec4 cfL[${LAMPS}]; uniform vec3 cfC[${LAMPS}]; uniform float cfN;
vec3 cfLamps(vec3 p, vec3 n) { vec3 s = vec3(0.); if (cfN < .01) return s; for (int i = 0; i < ${LAMPS}; i++) { vec3 d = cfL[i].xyz - p; float q = dot(d, d); s += cfC[i] * max(dot(n, d) / sqrt(q + .01) * .8 + .2, 0.) * cfL[i].w * 1.7 / (1. + q * .22 + q * q * .016) * (1. - smoothstep(90., 420., q)); } s *= cfN; return s / (1. + .8 * dot(s, vec3(.333))); }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * cfLamps(vLampP, normalize((vec4(normal, 0.) * viewMatrix).xyz));'); };
    m.customProgramCacheKey = () => key + '|lamps'; m.needsUpdate = true;
    return () => { delete m.userData.cfLamps; m.onBeforeCompile = f; if (own) m.customProgramCacheKey = k; else delete m.customProgramCacheKey; m.needsUpdate = true; };
  }
  // ---- light on the walkers: a little more sky from above and a soft warm rim, so that cloth and mane stay readable from behind and in shade (no light object, no shadow)
  const BU = { blSky: { value: new T.Vector3() }, blRim: { value: new T.Vector3() } };
  /** For every new body of the town: const undo = CityFinish.bodyLight(body.root); thin: { value: 1 }, less lets him go as fine grain (the lens is too near) */
  const GRAIN = 'fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))';
  function bodyLight(root, thin = { value: 1 }) {
    const undo = []; root.traverse(o => { if (o.isMesh && !/eye/i.test(o.name)) for (const m of [].concat(o.material)) { if (!m?.isMeshStandardMaterial || m.userData.cfBody) continue; m.userData.cfBody = true;
      const f = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey'), k = m.customProgramCacheKey, key = k.call(m);
      m.onBeforeCompile = (sh, r) => { f?.call(m, sh, r); Object.assign(sh.uniforms, BU, { blThin: thin }); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 blSky, blRim; uniform float blThin;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n if (blThin < .999 && ${GRAIN} >= blThin) discard;`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ float bUp = normalize((vec4(normal, 0.) * viewMatrix).xyz).y, bEdge = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
 reflectedLight.indirectDiffuse += diffuseColor.rgb * blSky * (.55 + .45 * bUp) + (diffuseColor.rgb * .85 + .012) * blRim * bEdge * bEdge * smoothstep(-.35, .65, bUp); }`); };
      m.customProgramCacheKey = () => key + '|body'; m.needsUpdate = true;
      undo.push(() => { delete m.userData.cfBody; m.onBeforeCompile = f; if (own) m.customProgramCacheKey = k; else delete m.customProgramCacheKey; m.needsUpdate = true; }); } });
    return () => { for (const f of undo.splice(0)) f(); };
  }
  function bodyTone(b) { const c = new T.Color(); for (const [u, i] of [[BU.blSky, 0], [BU.blRim, 2]]) { c.setHex(b ? b[i] : 0).convertSRGBToLinear().multiplyScalar(b ? b[i + 1] : 0); u.value.set(c.r, c.g, c.b); } }
  // ---- cutaway: what stands between the camera and the player (a stall roof, a parasol, a lamp post) is thinned out, his shadow and its own stay
  const CU = { cfEye: { value: new T.Vector3(0, -99, 0) } }, CUT = [[/^(overhead|scalloped_|Stall_structure|Authored mid stall|Market stall|Sphere|Crimson Big Top)/, 2.3], [/^(street|street detail|lamps|props|solid)/, .75]];
  function cutaway(m, wide = 2.3) {
    if (!m?.isMeshStandardMaterial || m.userData.cfCut) return () => {}; m.userData.cfCut = true; const f = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey'), k = m.customProgramCacheKey, key = k.call(m);
    m.onBeforeCompile = (sh, r) => { f?.call(m, sh, r); sh.uniforms.cfEye = CU.cfEye;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCutP;').replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 xw = vec4(transformed, 1.);
#ifdef USE_INSTANCING
 xw = instanceMatrix * xw;
#endif
 vCutP = (modelMatrix * xw).xyz; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCutP; uniform vec3 cfEye;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
 if (cfEye.y > -50. && vCutP.y > cfEye.y - 1.06) { vec3 ca = cfEye - cameraPosition; float cl = length(ca); ca /= cl; vec3 cp = vCutP - cameraPosition; float ct = dot(cp, ca), cr = length(cp - ca * ct), cut = smoothstep(.7, 1.6, cl - ct + min(0., (vCutP.y - cfEye.y + .75) * 6.)) * (1. - smoothstep(${(wide * .8).toFixed(2)}, ${(wide * 1.25).toFixed(2)}, cr));
  if (cl < 14. && cut * 1.02 > fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))) discard; }`); };
    m.customProgramCacheKey = () => key + '|cut' + wide; m.needsUpdate = true;
    return () => { delete m.userData.cfCut; m.onBeforeCompile = f; if (own) m.customProgramCacheKey = k; else delete m.customProgramCacheKey; m.needsUpdate = true; };
  }
  function lampKeeper(scene, strength) { // scene.userData.cityLamps: [x, y, z, power, colour] of things that shine
    const list = [], m4 = new T.Matrix4(), v = new T.Vector3(), c = new T.Color(); scene.updateMatrixWorld(true);
    scene.traverse(o => { if (o.isInstancedMesh && o.name === 'lamps') for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); v.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); list.push([v.x, v.y + 3.9, v.z, 9, 0xffb45e]); } });
    let next = 0; LU.cfN.value = strength;
    return { update(p) { if (!p || --next > 0) return; next = 8; const all = list.concat(scene.userData.cityLamps || []).map(a => ({ a, d: Math.hypot(a[0] - p.x, a[2] - p.z) })).sort((x, y) => x.d - y.d), edge = all[LAMPS]?.d ?? 60; for (let i = 0; i < LAMPS; i++) { const q = all[i]; if (!q) { LU.cfL.value[i].set(0, -99, 0, 0); continue; } LU.cfL.value[i].set(q.a[0], q.a[1], q.a[2], q.a[3] * Math.min(1, Math.max(0, (edge - q.d) / 5))); c.setHex(q.a[4]).convertSRGBToLinear(); LU.cfC.value[i].set(c.r, c.g, c.b); } }, dispose() { LU.cfN.value = 0; } };
  }

  // ---- less to draw: a mesh that spans the whole town is cut into squares (its points are shared, only the lists are new), and fine detail far away is left out
  const FINE = [[/^(Fair continuous|Park paving|Market limestone|Sidewalk joints|Storefront bar|Authored mid stall|Verified sidewalk)/, 80], [/^Upper room interiors/, 95], [/^(Cabin cushions|Black rubber|Ivory powder|Midnight Fair living)/, 120], [/^(props \(gloss\)|street|street detail|street tree leaves|lamps|street things|street leaves)$/, 130]];
  function thrift(scene) {
    const undo = [], fine = [], b = new T.Box3(), v = new T.Vector3(); scene.updateMatrixWorld(true); const all = []; scene.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh) all.push(o); });
    for (const o of all) { const g = o.geometry, P = g.attributes.position; if (o.name !== 'overhead' || !P || P.count < 9000 || o.children.length || g.groups.length > 1) continue; if (!g.boundingBox) g.computeBoundingBox(); b.copy(g.boundingBox).applyMatrix4(o.matrixWorld); const size = b.getSize(v); if (Math.max(size.x, size.z) < 150) continue;
      const cells = new Map(), I = g.index, n = I ? I.count : P.count, p = new T.Vector3(), q = 64; for (let i = 0; i < n; i += 3) { const a = I ? I.getX(i) : i, c = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; p.fromBufferAttribute(P, a).applyMatrix4(o.matrixWorld); const k = Math.floor(p.x / q) + '|' + Math.floor(p.z / q); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(a, c, d); }
      const parts = []; for (const l of cells.values()) { const h = new T.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(P.count > 65535 ? new T.BufferAttribute(new Uint32Array(l), 1) : new T.BufferAttribute(new Uint16Array(l), 1)); const s = new T.Box3(); for (const i of l) s.expandByPoint(p.fromBufferAttribute(P, i)); h.boundingBox = s; h.boundingSphere = s.getBoundingSphere(new T.Sphere()); const m = new T.Mesh(h, o.material); m.name = 'overhead part'; m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.userData.fwSolid = false; o.parent.add(m); parts.push(m); }
      const was = o.layers.mask, cast = o.castShadow; o.layers.set(30); o.castShadow = false; undo.push(() => { o.layers.mask = was; o.castShadow = cast; for (const m of parts) { m.parent?.remove(m); m.geometry.dispose(); } }); }
    for (const o of all) { const f = FINE.find(x => x[0].test(o.name)); if (!f || !o.geometry.attributes.position) continue; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); fine.push({ o, d: f[1], box: g.boundingBox.clone().applyMatrix4(o.matrixWorld), off: false, mask: o.layers.mask }); }
    undo.push(() => { for (const f of fine) if (f.off) f.o.layers.mask = f.mask; }); let next = 0;
    return { update(p) { if (!p || --next > 0) return; next = 12; for (const f of fine) { const off = f.box.distanceToPoint(p) > f.d + (f.off ? -4 : 4); if (off === f.off) continue; f.off = off; f.o.layers.mask = off ? 0 : f.mask; } }, dispose() { undo.forEach(f => f()); } };
  }

  function apply(town, { time } = {}) {
    const scene = town.scene; scene.userData.cityFinish?.dispose(); const back = [], mats = new Set(), L = TIMES[time || 'day'], keep = (o, k, v) => { const was = o[k]; back.push(() => { o[k] = was; }); o[k] = v; };
    let dome = null, fill = null, sun = null; SU.cfShade.value = L?.shade ?? 0; bodyTone(L?.body); const shopLit = { value: L?.shop ?? .55 };
    const panes = new Set(); scene.traverse(o => { if (o.isMesh && /thin_window_glass$/.test(o.name)) for (const m of [].concat(o.material)) if (!panes.has(m) && m.color) { panes.add(m); const c = m.color.getHex(); back.push(() => m.color.setHex(c)); m.color.setHex(0x1a2530); keep(m, 'opacity', Math.max(m.opacity, .84)); keep(m, 'roughness', .08); } }); // panes that hide the bare brick behind them
    scene.traverse(o => { if (!o.isMesh || o.userData.cfSkip) return; let src = kinds(o); if (!src) { if (o.name === 'clouds' && L) keep(o, 'visible', false); return; }
      for (const m of [].concat(o.material)) { if (!m || mats.has(m) || !m.isMeshStandardMaterial) continue; mats.add(m); const f = m.onBeforeCompile, hadKey = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey'), k = m.customProgramCacheKey, key = k.call(m), front = /gl-facade/.test(key), room = front && window.ShopWindows && (src === SHOP || /fw-relief\|shop\|/.test(key)); if (room) src = SHOP; else if (src === SHOP) src = WALL; else if (front && src === BRICK) src = FBRICK;
        if (room) { keep(m, 'map', window.ShopWindows.texture()); keep(m, 'extensions', { ...(m.extensions || {}), derivatives: true, shaderTextureLOD: true }); if (m.emissive) { const c = m.emissive.getHex(); back.push(() => m.emissive.setHex(c)); m.emissive.setHex(0); } }
        const own = window.StreetDressing?.surfaceId?.(src) || '';
        m.onBeforeCompile = (sh, r) => { f?.call(m, sh, r); if (own) sh.uniforms.sdT = window.StreetDressing.U.time; Object.assign(sh.uniforms, SU); sh.vertexShader = VERT(sh.vertexShader); sh.fragmentShader = TAIL(sh.fragmentShader.replace('#include <common>', '#include <common>' + (own ? '\nuniform float sdT;' : '') + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\n' + src));
          if (front && !room) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ncfPane = 1. - smoothstep(.10, .24, dot(texelColor.rgb, vec3(.333)));').replace('vec3 cfBump;', 'float cfPane; vec3 cfBump;').replace('#include <lights_physical_fragment>', 'if (dot(totalEmissiveRadiance, vec3(1.)) > .05) { vec2 cw = vec2(dot(vCfP, normalize(vec3(vCfN.z, 0., -vCfN.x) + vec3(1e-4, 0., 0.))), vCfP.y); float fold = .5 + .5 * sin(cw.x * 26. + 2. * sin(cw.y * 1.3)), cur = smoothstep(.35, .75, cfV(vec2(cw.x * 1.15, floor(cw.y / 2.9) * 7.))); totalEmissiveRadiance *= vec3(1., .80, .50) * mix(.10, 1., cfPane) * mix(.55 + .45 * fract(cw.y / 2.85 + .1), .42 + .34 * fold, cur) * 1.35; }\n#include <lights_physical_fragment>');
          if (room) { sh.uniforms.swLit = shopLit; sh.fragmentShader = sh.fragmentShader.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + window.ShopWindows.GLSL).replace(/vec4 texelColor = mapTexelToLinear\( texture2D\( map, (\w+) \) \);/, (_, uv) => (uv === 'fwUv' ? 'fwGlass = 0.; fwReveal = 0.; fwShade = 1.; ' : '') + 'vec4 texelColor = swCell();').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += swGlow * swGlass;'); } };
        m.customProgramCacheKey = () => (window.__cfSalt || 'cf2') + '|' + (src === GROUND ? 'g' : src === BRICK ? 'b' : src === FOLIAGE ? 'f' : src === FBRICK ? 'fb' : src === GABLE ? 'g2' : src === MARKS ? 'm' : room ? 's' : own || 'w') + '|' + key; m.needsUpdate = true;
        back.push(() => { m.onBeforeCompile = f; if (hadKey) m.customProgramCacheKey = k; else delete m.customProgramCacheKey; m.needsUpdate = true; }); } });
    if (L) {
      fill = new T.HemisphereLight(L.fill[0], L.fill[1], L.fill[2]); fill.name = 'city fill'; scene.add(fill);
      scene.traverse(o => { if (o.isDirectionalLight && (!sun || o.castShadow)) sun = o; });
      const dir = new T.Vector3(.58, .44, .68).normalize();
      if (sun) { const c = sun.color.getHex(); back.push(() => sun.color.setHex(c)); sun.color.setHex(L.sun[0]); keep(sun, 'intensity', L.sun[1]); scene.updateMatrixWorld(true); dir.copy(sun.getWorldPosition(new T.Vector3())).sub(sun.target.getWorldPosition(new T.Vector3())).normalize(); }
      if (scene.fog) keep(scene, 'fog', new T.Fog(...L.fog));
      dome = sky(L, dir); scene.add(dome); scene.traverse(o => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; });
    }
    let lamps = null; if (L?.lamps) { for (const m of mats) back.push(lamplight(m)); scene.traverse(o => { if (o.name === 'detailed moving traffic') o.traverse(x => { if (x.material) back.push(lamplight(x.material)); }); }); lamps = lampKeeper(scene, L.lamps); back.push(() => lamps.dispose()); }
    scene.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || o.userData.cfSkip) return; const c = CUT.find(a => a[0].test(o.name)); if (c) for (const m of [].concat(o.material)) back.push(cutaway(m, c[1])); }); back.push(() => CU.cfEye.value.set(0, -99, 0));
    let less = null; try { less = thrift(scene); back.push(() => less.dispose()); } catch (x) { console.warn('city thrift', x); }
    // the depth of flat ground in the shadow picture, per step sideways in it
    const slope = () => { const e = sun?.shadow?.matrix.elements; if (!e) return; const q = e[0] * e[9] - e[8] * e[1]; if (Math.abs(q) > 1e-12) SU.cfSlope.value.set((e[2] * e[9] - e[10] * e[1]) / q, (e[10] * e[0] - e[2] * e[8]) / q); };
    let t = 0;
    return scene.userData.cityFinish = { fill, dome, materials: mats, update(dt, camera, p) { if (p) CU.cfEye.value.set(p.x, (p.y ?? 1.35) + 1.15, p.z); slope(); less?.update(camera?.position); lamps?.update(camera?.position); t += dt; if (dome) dome.material.uniforms.time.value = t; }, dispose() { if (scene.userData.cityFinish === this) scene.userData.cityFinish = null; for (const f of back.splice(0).reverse()) f(); if (fill) scene.remove(fill); if (dome?.parent) { scene.remove(dome); dome.geometry.dispose(); dome.material.dispose(); } } };
  }
  /** Normals in one byte and colours in two in place of four each: the same picture, a third of the memory. Before the first drawing. */
  function pack(g) {
    const A = g?.attributes, n = A?.normal, c = A?.color, F = a => a && !a.isInterleavedBufferAttribute && a.array instanceof Float32Array && a.itemSize === 3; if (!F(n)) return g;
    const N = new Int8Array(n.array.length); for (let i = 0; i < N.length; i++) N[i] = Math.round(Math.max(-1, Math.min(1, n.array[i])) * 127); g.setAttribute('normal', new T.BufferAttribute(N, 3, true));
    if (F(c) && c.array.every(v => v >= 0 && v <= 1)) { const C = new Uint16Array(c.array.length); for (let i = 0; i < C.length; i++) C[i] = Math.round(c.array[i] * 65535); g.setAttribute('color', new T.BufferAttribute(C, 3, true)); } return g;
  }
  window.CityFinish = { apply, pack, bodyLight, lamplight, cutaway, LU, TIMES };
})();
