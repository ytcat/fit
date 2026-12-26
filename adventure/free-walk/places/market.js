/* The market street and Otto's corner as lived-in places of the walk town (street-dressing.js draws and moves them). World: metres, x east, z south, y up.
 * The stalls belong to the town; here come the goods beside them, shade trees, a cafe corner, flags and lamps over the street, flowers, and the people who shop. */
(() => {
  'use strict';
  const S = window.StreetDressing, T = window.THREE; if (!S || !T) return;
  const { WOOD, METAL, PLAIN, CLOTH, LIT } = S.KIND, { piece, LEAVES, IVY, FLOW, shade } = S, V = (x, y, z) => new T.Vector3(x, y, z), TAU = Math.PI * 2;
  // ---- goods of a market
  const FRUIT = [['#c93a2b', '#e0563a'], ['#e59a2e', '#f2b64a'], ['#86a63a', '#a9bf4f'], ['#6d3f7c', '#8a5596'], ['#d8b23a', '#efd06a'], ['#b5502f', '#cf6b3d']];
  function basket(K, r, f) { K.lathe(0, 0, 0, [[0, .02], [r * .78, 0], [r * .92, .12], [r, .25], [r * 1.05, .26], [r * 1.05, .285], [r * .93, .28], [r * .86, .2], [0, .19]], v => (Math.floor(v.y * 46) + Math.floor(Math.atan2(v.z, v.x) * 5)) % 2 ? 0xa67c4b : 0x8c6338, WOOD, 16); heap(K, r * .84, .20, f, 15); }
  function heap(K, r, y, f, n) { const c = FRUIT[f % FRUIT.length]; for (let i = 0; i < n; i++) { const t = i / n, q = Math.sqrt(t) * r * .86, a = i * 2.4, s = .056 + K.R() * .012; K.add(new T.SphereGeometry(s, 8, 6), K.m(Math.cos(a) * q, y + (1 - t) * .13 + s * .7, Math.sin(a) * q), shade(c, K.R, 1)); } }
  function sack(K, col, f) { K.lathe(0, 0, 0, [[0, 0], [.17, 0], [.22, .06], [.235, .22], [.20, .40], [.215, .46], [.235, .47], [.20, .50], [.17, .43], [0, .42]], col, CLOTH, 14); heap(K, .17, .42, f, 9); }
  function barrel(K, f) { K.lathe(0, 0, 0, [[0, 0], [.24, 0], [.285, .18], [.30, .38], [.285, .58], [.25, .76], [.225, .76], [.22, .68], [0, .67]], '#7a5433', WOOD, 16); for (const y of [.12, .62]) K.lathe(0, y, 0, [[.272, 0], [.292, .0], [.294, .05], [.274, .05]], '#46413c', METAL, 16); if (f != null) heap(K, .22, .69, f, 14); }
  function flowerCart(K) { // two wheels, a sloping tray of buckets, a striped roof
    K.box(0, .56, 0, 2.0, .07, .95, '#4e7a68', WOOD); for (const s of [-1, 1]) { K.box(0, .68, s * .46, 2.0, .20, .04, '#5d8b77', WOOD); K.box(s * .98, .68, 0, .04, .20, .95, '#5d8b77', WOOD); for (const z of [-.44, .44]) K.tube(V(s * .94, .56, z), V(s * .94, 2.15, z), .022, '#ece2cc', WOOD);
      K.add(new T.TorusGeometry(.36, .032, 6, 26), K.m(.35, .39, s * .55), '#7d5a36', WOOD); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI; K.tube(V(.35 - Math.cos(a) * .35, .39 - Math.sin(a) * .35, s * .55), V(.35 + Math.cos(a) * .35, .39 + Math.sin(a) * .35, s * .55), .012, '#8f6a42', WOOD, 5); } }
    K.tube(V(-.8, 0, .3), V(-.8, .56, .3), .025, '#6b4a30', WOOD); K.tube(V(-.8, 0, -.3), V(-.8, .56, -.3), .025, '#6b4a30', WOOD); for (const z of [-.3, .3]) K.tube(V(-1, .60, z), V(-1.55, .80, z), .02, '#6b4a30', WOOD); K.tube(V(-1.55, .80, -.3), V(-1.55, .80, .3), .02, '#6b4a30', WOOD);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) K.at(-.80 + i * .32, .60 + r * .10, .22 - r * .44, 0, q => piece.bucket(q, (i + r * 2) % 5, .22 + .10 * r));
    K.at(0, 2.42, -.62, 0, q => piece.awning(q, 2.25, 1.24, .26, '#d8727f', '#f7ecd9')); }
  function bench(K) { for (const x of [-.7, .7]) { K.box(x, .22, .02, .07, .44, .40, '#2f3f38', METAL); K.box(x, .66, -.20, .06, .50, .05, '#2f3f38', METAL, -.16); } for (let i = 0; i < 4; i++) K.box(0, .46, .17 - i * .11, 1.7, .035, .095, '#93683f', WOOD); for (let i = 0; i < 3; i++) K.box(0, .60 + i * .13, -.19 - i * .02, 1.7, .10, .03, '#93683f', WOOD, -.16); }
  function bagStand(K) { // outside Otto's: a heavy bag on a wooden frame, gloves over the bar
    for (const s of [-1, 1]) { K.tube(V(s * .75, 0, -.45), V(s * .55, 2.25, 0), .045, '#7b5535', WOOD); K.tube(V(s * .75, 0, .45), V(s * .55, 2.25, 0), .045, '#7b5535', WOOD); K.box(s * .68, .55, 0, .06, .07, .80, '#6b4a30', WOOD); } K.tube(V(-.75, 2.24, 0), V(.75, 2.24, 0), .05, '#7b5535', WOOD);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; K.tube(V(0, 2.2, 0), V(Math.cos(a) * .15, 1.88, Math.sin(a) * .15), .008, '#8d8a84', METAL, 4); }
    K.lathe(0, .72, 0, [[0, 0], [.17, .01], [.19, .06], [.195, .60], [.19, 1.10], [.17, 1.15], [0, 1.16]], v => v.y > .92 ? 0x3a2a22 : v.y < .2 ? 0x3a2a22 : 0x7e2f22, PLAIN, 20); for (const y of [.94, 1.62]) K.lathe(0, y, 0, [[.193, 0], [.200, .005], [.200, .035], [.193, .04]], '#2b201a', PLAIN, 20);
    for (const x of [-.36, -.27]) glove(K, x, 1.98, .06, '#b23327', x * 3); }
  function glove(K, x, y, z, col, r = 0) { K.tube(V(x, y + .24, 0), V(x, y + .1, z * .6), .006, '#efe6d2', PLAIN, 4); K.add(new T.SphereGeometry(.085, 12, 9), K.m(x, y - .04, z, 0, r, 0, .95, 1.25, 1), col); K.add(new T.SphereGeometry(.042, 9, 7), K.m(x + .075, y - .01, z + .02, 0, 0, .4, .9, 1.5, .9), col); K.add(new T.CylinderGeometry(.062, .068, .10, 12), K.m(x, y + .08, z), '#efe6d2'); }

  // the old stone of the market street: worn, stained, with chips, moss in the seams and puddles; sett patches stay as they are
  const PAVE = `{ cfBump = vec3(0.); cfRough = 0.; vec2 q = vCfP.xz; vec3 c0 = diffuseColor.rgb; float far = distance(vCfP, cameraPosition), up = smoothstep(.90, .985, normalize(vCfN).y), nr = 1. - smoothstep(6., 20., far), big = cfV(q * .17) * .6 + cfV(q * .61 + 9.) * .4, mid = cfV(q * 2.3 + 4.), fine = cfV(q * 19.) * .55 + cfV(q * 47.) * .45;
 c0 = mix(c0, vec3(dot(c0, vec3(.3, .59, .11))) * vec3(1.03, 1., .95), .62);
 vec3 c = c0 * (.62 + .46 * big) * (.84 + .30 * mid) * mix(1., .80 + .40 * fine, nr); c = mix(c, c * vec3(.76, .73, .68), smoothstep(.46, .74, cfV(q * .43 + 31.) * .6 + cfV(q * 3.1) * .4) * .85); c = mix(c, c * vec3(1.08, 1.03, .95), smoothstep(.5, .7, cfV(q * vec2(.09, .5) + 2.)));
 float crack = (1. - smoothstep(.006, .028, abs(cfV(q * 1.35 + 60.) - .5))) * step(.60, cfV(q * .37 + 12.)) * nr; c *= 1. - .45 * crack; float pit = step(.93, cfH(floor(q * 21.))) * smoothstep(.45, .2, length(fract(q * 21.) - .5)) * nr; c *= 1. - .13 * pit;
 float moss = smoothstep(.66, .80, cfV(q * .52 + 71.) * .55 + cfV(q * 5.3) * .45); c = mix(c, vec3(.105, .125, .045) * (.7 + .7 * fine), moss * .55);
 float wet = smoothstep(.60, .645, cfV(q * vec2(.21, .30) + 47.) * .82 + cfV(q * 1.7) * .18); c *= mix(vec3(1.), vec3(.50, .50, .53), wet); cfRough = -.60 * smoothstep(.35, 1., wet) - .08 * smoothstep(.55, .8, big); cfBump = vec3(cfV(q * 13.) - .5, 0., cfV(q * 13. + 40.) - .5) * .30 * nr * (1. - smoothstep(0., .25, wet)) * up; diffuseColor.rgb = mix(c * .42, c, up); }`;

  S.add('market', {
    surfaces: [[/^(Market limestone|Fair continuous)/, PAVE]],
    reach: 125,
    make(K, L, y, F) {
      const P = (x, z) => y(x, z), N = -79.2, flags = ['#d5523e', '#f0c25a', '#4f8f8a', '#f2e8d6', '#5f86b4'];
      // shade trees in the gaps between the stalls
      for (const [x, z, h, r] of [[93.5, -76.2, 7.0, 2.3], [125.6, -76.4, 7.4, 2.4], [145.2, -75.6, 6.8, 2.2], [89.6, -61.2, 6.7, 2.2], [118.6, -60.6, 7.1, 2.3], [146.4, -60.4, 6.6, 2.1], [166.6, -60.0, 7.0, 2.2]]) L.at(x, P(x, z), z, x, k => piece.tree(k, h, r, .72));
      // beside the stalls: baskets, sacks, crates and barrels
      const goods = [[104.0, -73.4, 0], [108.9, -73.6, 1], [113.6, -73.5, 2], [118.7, -73.2, 3], [127.1, -72.6, 4], [132.6, -72.3, 5], [104.6, -63.2, 1], [109.2, -63.5, 3], [122.9, -63.6, 0], [130.2, -62.3, 2], [153.5, -70.4, 1], [162.0, -69.5, 0], [158.6, -60.9, 4], [169.4, -61.2, 2]];
      for (const [x, z, f] of goods) { const h = P(x, z), t = x * 1.7 % TAU; if (f % 3 === 0) { F.at(x, h, z, t, k => basket(k, .27, f)); F.at(x + .10, h, z + .62, t, k => basket(k, .23, f + 2)); K.at(x - .15, h, z - .60, t, k => barrel(k, f + 1)); }
        else if (f % 3 === 1) { K.at(x, h, z, .1, k => sack(k, '#c3a878', f)); K.at(x + .42, h, z + .22, .8, k => sack(k, '#b79a6b', f + 3)); F.at(x - .1, h, z + .62, .2, k => piece.crate(k, .56, .30, .40, FRUIT[(f + 1) % 6])); }
        else { F.at(x, h, z, .08, k => piece.crate(k, .60, .32, .42, FRUIT[f % 6])); F.at(x + .02, h + .33, z + .01, -.1, k => piece.crate(k, .60, .32, .42, FRUIT[(f + 3) % 6])); F.at(x + .05, h, z + .60, .3, k => basket(k, .25, f + 1)); } }
      // flower cart, bench under the trees, bicycles, boards
      F.at(98.3, P(98.3, -69.9), -75.9, .12, flowerCart); K.at(120.9, P(120.9, -60.2), -60.0, Math.PI, bench); K.at(148.8, P(149, -60), -60.0, Math.PI, bench); K.at(91.2, P(91.2, -76), -76.6, .1, bench);
      F.at(123.3, P(123, -77), -77.6, .12, k => piece.bicycle(k, '#2f6f62')); F.at(164.2, P(164, -58), -58.4, .08, k => piece.bicycle(k, '#a8432f'));
      const board = (x, z, t, face, c) => K.at(x, P(x, z), z, t, k => piece.board(k, face, q => { for (let i = 0; i < 4; i++) q.box(-.02 - .03 * (i % 2), .72 - i * .13, -.225 + .028 * i, .30 - .06 * (i % 2), .022, .006, c, PLAIN, .22); }));
      board(114.6, -75.0, .3, '#26302b', '#e9e4d6'); board(147.9, -73.7, -.2, '#7d2f26', '#f3e2b8'); board(127.6, -61.0, 2.9, '#26302b', '#f0c25a');
      // the cafe corner by the north houses
      for (const [x, z, a, b, c] of [[148.6, -76.2, '#3f7a86', '#f3e6cf', '#c8503a'], [151.9, -76.5, '#e0a43a', '#f5ead4', null], [155.0, -76.1, '#3f7a86', '#f3e6cf', '#3f7a86']]) { const h = P(x, z); K.at(x, h, z, .3, k => piece.table(k, c)); K.at(x + .05, h, z + .05, 0, k => piece.parasol(k, 1.25, a, b)); K.at(x - .72, h, z, Math.PI / 2, piece.chair); K.at(x + .72, h, z, -Math.PI / 2, piece.chair); }
      for (const [x, z] of [[146.9, -77.4], [156.9, -77.2], [100.9, -59.9], [112.4, -60.0], [133.6, -77.4], [172.4, -58.0]]) K.at(x, P(x, z), z, x, k => { piece.pot(k, .30, .50, x % 2 > 1 ? '#6d8c86' : '#b0603a'); k.ball(0, .92, 0, .42, 110, .16, x % 3 > 1.5 ? LEAVES : FLOW[Math.floor(x) % 5].concat(IVY, IVY), { sway: .1 }); });
      // flower boxes on the houses, ivy between them
      for (const [x, f] of [[91.5, 0], [97, 2], [103, 4], [134, 1], [140, 0], [152, 3]]) F.at(x, 5.6, N - .15, 0, k => piece.box(k, f, 1.4));
      // over the street
      for (const [x, h, k] of [[96, 7.6, 'flags'], [107, 8.0, 'lamps'], [121.5, 7.8, 'flags'], [137, 8.0, 'lamps'], [149, 7.7, 'flags'], [163, 7.8, 'flags']]) piece.string(F, V(x, h, -80.6), V(x + 2.4, h - .2, -56.6), 1.7, k, flags);
      piece.leaves(F, [[93.5, P(93, -75), -74.8, 2.4], [125.6, P(125, -75), -74.9, 2.6], [145.2, P(145, -74), -74.2, 2.4], [118.6, P(118, -62), -61.6, 2.6], [146.4, P(146, -62), -61.9, 2.2], [104, P(104, -69), -69, 5], [135, P(135, -68), -68, 6], [160, P(160, -67), -67, 5]], 220);
    },
    shops: [[104, 3.0, -72, 8, 0xffbe72], [118, 3.0, -72, 8, 0xffbe72], [130, 3.0, -71, 8, 0xffc98a], [152, 3.2, -75.5, 9, 0xffbe72], [104, 3.0, -65, 7, 0xffbe72], [128, 3.0, -65, 7, 0xffc27a], [162, 3.0, -67, 7, 0xffbe72]],
    people: [[4, 'talk', 110.85, -71.2, 1.75, 0], [9, 'listen', 112.35, -71.5, -1.4, 0], [12, 'stand', 103.0, -71.5, Math.PI, 1], [3, 'sip', 147.88, -76.2, Math.PI / 2, 0], [8, 'sit', 149.32, -76.2, -Math.PI / 2, 0], [0, 'sip', 154.28, -76.1, Math.PI / 2, 0], [7, 'read', 126.9, -71.0, 2.8, 0], [2, 'talk', 129.0, -65.4, .3, 0], [5, 'listen', 129.9, -65.0, -1.2, 0], [13, 'wave', 139.2, -73.6, 1.4, 1], [10, 'stand', 106.4, -65.6, .1, 1], [1, 'talk', 160.6, -67.0, .5, 0]],
    movers: [[[9, 2], 1.05, [[88, -69.6], [112, -69.0], [138, -69.4], [168, -67.4]], 3], [[5, 10], .95, [[172, -65.8], [146, -66.6], [120, -66.6], [96, -67.2]], 4], [[11], 1.3, [[98, -68.0], [126, -68.2], [152, -67.4]], 3], [[7, 0], .9, [[124.8, -78], [123.6, -70.2], [116, -66.2], [94.4, -66.0]], 5], [[13], 1.2, [[163.4, -78.6], [161.6, -68.2], [140, -67.6]], 4]],
  });

  S.add('otto', {
    reach: 95,
    make(K, L, y, F) {
      const P = (x, z) => y(x, z), flags = ['#b23327', '#efe6d2', '#2f3a4a'];
      K.at(177.3, P(177, -56), -55.2, .25, bagStand); K.at(186.4, P(186, -55), -54.7, Math.PI, bench);
      K.at(184.6, P(184, -56), -56.1, -.35, k => piece.board(k, '#26302b', q => { q.add(new T.SphereGeometry(.085, 14, 10), q.m(-.02, .60, -.215, -.22, 0, 0, 1, 1.15, .10), '#c23a2c'); q.add(new T.SphereGeometry(.04, 10, 8), q.m(-.10, .62, -.215, -.22, 0, .4, .9, 1.4, .2), '#c23a2c'); q.box(-.02, .47, -.20, .15, .05, .012, '#efe6d2', PLAIN, .22); q.box(0, .32, -.165, .32, .022, .006, '#e9e4d6', PLAIN, .22); }));
      // the shop window: warm light on the shelves, gloves and a cup in view; lamps over the sign, a round sign to the street
      const shelf = (x, z, w, t) => K.at(x, 2.02, z, Math.PI + t, k => { k.box(0, .80, 0, w, 1.58, .02, v => v.y > .55 ? 0xffd08a : v.y > .1 ? 0xe0a35c : 0x9c6434, LIT); for (const y of [.03, .80]) k.box(0, y, .14, w, .035, .24, '#7a4d2c', WOOD); });
      shelf(183.88, -51.56, 2.62, .06); shelf(179.29, -51.84, 1.42, .06);
      const show = (x, y, z, s, col) => K.at(x, y, z, Math.PI, k => { glove(k, -.09, .17, 0, col, .3); glove(k, .09, .17, 0, col, -.3); }, s);
      for (const [x, y, z, s, c] of [[182.95, 2.08, -51.78, 1.55, '#c2301f'], [183.6, 2.08, -51.80, 1.45, '#1f5c9c'], [184.3, 2.08, -51.80, 1.55, '#d99a22'], [184.9, 2.08, -51.80, 1.4, '#26282c'], [183.25, 2.85, -51.78, 1.3, '#26282c'], [184.6, 2.85, -51.80, 1.35, '#c2301f'], [178.95, 2.08, -52.06, 1.45, '#1f5c9c'], [179.6, 2.08, -52.04, 1.5, '#c2301f']]) show(x, y, z, s, c);
      K.lathe(183.92, 2.84, -51.80, [[0, 0], [.10, 0], [.10, .05], [.03, .09], [.03, .16], [.12, .28], [.15, .44], [.135, .44], [0, .30]], '#e0b040', METAL, 16);
      for (const x of [180.2, 182.0, 183.8]) { K.path([V(x, 5.15, -51.75), V(x, 5.42, -52.05), V(x, 5.32, -52.35)], .016, '#2b2927', METAL, 6); K.lathe(x, 5.10, -52.38, [[.03, .24], [.05, .20], [.17, .06], [.18, .04], [.16, .05], [0, .16]], '#8c2f22', METAL, 14); F.add(new T.SphereGeometry(.07, 10, 8), F.m(x, 5.15, -52.38), '#ffdf9e', LIT); }
      K.tube(V(178.0, 4.35, -51.9), V(178.0, 4.35, -53.35), .025, '#2b2927', METAL); K.at(178.0, 3.72, -53.0, Math.PI / 2, k => { for (const s of [-1, 1]) k.add(new T.CylinderGeometry(.50, .50, .035, 26), k.m(0, 0, s * .03, Math.PI / 2), '#f3dfb4'); k.add(new T.TorusGeometry(.50, .035, 8, 30), k.m(0, 0, 0), '#8c2f22'); for (const s of [-1, 1]) { k.add(new T.SphereGeometry(.21, 14, 10), k.m(.02, .05, s * .06, 0, 0, 0, 1, 1.18, .35), '#c2301f'); k.add(new T.SphereGeometry(.10, 12, 8), k.m(.21, .03, s * .07, 0, 0, .4, .8, 1.5, .5), '#c2301f'); k.box(0, -.25, s * .06, .30, .13, .06, '#efe6d2'); } });
      F.at(178.9, P(179, -54), -54.3, .1, k => { piece.crate(k, .70, .36, .46); for (const [x, z, c] of [[-.18, 0, '#b23327'], [.02, .06, '#2f4f73'], [.20, -.04, '#b23327'], [.06, -.12, '#8c6a2f']]) { k.add(new T.SphereGeometry(.095, 11, 8), k.m(x, .36, z, .5, x * 4, .3, 1.2, .95, 1), c); k.add(new T.CylinderGeometry(.06, .066, .09, 11), k.m(x + .10, .39, z + .06, .7, 0, 1.1), '#efe6d2'); } });
      for (const x of [175.4, 188.6]) K.at(x, P(x, -54.4), -54.4, x, k => { piece.pot(k, .32, .54, '#6d8c86'); k.ball(0, 1.0, 0, .46, 130, .17, LEAVES, { sway: .1 }); });
      for (const [x, z, h, r] of [[173.0, -57.6, 6.9, 2.2], [190.6, -57.4, 6.6, 2.1]]) L.at(x, P(x, z), z, x, k => piece.tree(k, h, r, .75));
      F.at(191.2, P(191, -54), -54.4, .1, k => piece.bicycle(k, '#33415a')); piece.string(F, V(173.6, 6.6, -57.6), V(190.2, 6.4, -57.4), 1.2, 'lamps'); piece.string(F, V(174.4, 6.4, -78.8), V(178.6, 6.6, -54.0), 1.6, 'flags', flags);
      piece.leaves(F, [[173, P(173, -59), -58.8, 2.4], [190.6, P(190, -59), -58.6, 2.4], [182, P(182, -62), -61, 5]], 70);
    },
    shops: [[178.5, 2.9, -55.4, 9, 0xffbe72], [185.5, 2.9, -55.4, 9, 0xffbe72]],
    people: [[1, 'talk', 179.6, -57.6, 1.3, 0], [11, 'listen', 180.7, -57.3, -1.7, 0], [3, 'read', 189.0, -55.6, 2.9, 0], [12, 'lean', 183.4, -53.9, Math.PI, 1]],
    movers: [[[4, 8], 1.0, [[196, -62.5], [184, -60.4], [172, -64.2]], 4], [[10], 1.25, [[174, -72], [186, -68], [197, -66]], 3]],
  });
})();
