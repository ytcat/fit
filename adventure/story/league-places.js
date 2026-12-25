/* Better light, depth and a few objects for four Chapter 2 places: 'dream_market_dusk', 'dream_hall' (league-stage.js), 'dream_market' by day
 * (only while a ch2_ film plays) and the City Sports Hall of King Hyena's bout (only in that bout). Load it right after league-stage.js.
 * It wraps what the other files registered and changes none of them; without it the old places show.
 * Rules it keeps: no new texture, no new material kind, no new lamp, nothing left after the film (everything goes into the set's own
 * batches, or is freed with the set). Original work only, no outside parts. World: metres, y up, the camera side is +z. */
(() => {
  const mix = (a, b, u) => a + (b - a) * u, sat = u => u < 0 ? 0 : u > 1 ? 1 : u, soft = u => (u = sat(u), u * u * (3 - 2 * u));
  const dice = i => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1; // the same on every visit

  /* ---- the light beams' switch. BEAMS: 'auto' | 'on' | 'off' for everybody; on one device LeaguePlaces.beams('off') is kept.
   * 'auto': no beams in the lighter form (a page the phone closed before, low picture quality), and they go out by themselves, until
   * the page is opened again, once half of 90 frames took longer than 1/28 s. All other light in the hall stays. */
  const BEAMS = 'auto', BKEY = 'gotr.beams'; let struggles = false;
  const beamMode = () => { try { const q = localStorage.getItem(BKEY); if (q === 'on' || q === 'off') return q; } catch { /* private mode */ } return BEAMS; };
  const beamsOn = () => { const m = beamMode(); return m === 'on' || m !== 'off' && !struggles && !window.GameLife?.low && window.DreamScenes?.quality?.() !== 'low'; };
  /** Called once a frame while beams show; true once they have to go out. Pauses and the first frames of a place are not counted. */
  function watcher() {
    let was = 0, seen = 0; const dts = [];
    return () => {
      const now = performance.now(), dt = now - was; was = now; if (!beamsOn()) return true; if (beamMode() === 'on' || ++seen < 40 || dt > 400) return false;
      dts.push(dt); if (dts.length < 90) return false; dts.sort((a, b) => a - b); const mid = dts[45]; dts.length = 0; return struggles = mid > 1000 / 28;
    };
  }
  window.LeaguePlaces = Object.freeze({ get on() { return beamsOn(); }, get struggles() { return struggles; }, beams(q) { try { if (q === 'auto') localStorage.removeItem(BKEY); else if (q === 'on' || q === 'off') localStorage.setItem(BKEY, q); } catch { /* private mode */ } return beamMode(); } });

  const STALLS = [-11, -5.5, 0, 5.5, 11];
  /** Laid stones over the walking lane, each a little lighter or darker; colour(x, z, k) is asked at the corners. */
  function stones(S, colour) {
    for (let r = 0, z = -2.19; z < 6.0; r++, z += .74) for (let i = -9; i < 9; i++) {
      const x = i * 1.5 + (r % 2) * .75, k = mix(.80, 1.06, dice(i * 7 + r * 31)), x1 = x + 1.455, z1 = z + .70, y = .0105;
      S.tri([x, y, z1], [x1, y, z1], [x1, y, z], colour(x, z1, k), colour(x1, z1, k), colour(x1, z, k)); S.tri([x, y, z1], [x1, y, z], [x, y, z], colour(x, z1, k), colour(x1, z, k), colour(x, z, k));
    }
  }
  /** Keeps the set's one sun, from another direction (its shadow box still follows the shot). */
  function sunFrom(set, x, y, z) {
    if (!set.sun || !set.focus) return; const dir = new THREE.Vector3(x, y, z).normalize(), aim = set.focus;
    const put = () => { set.sun.position.copy(set.sun.target.position).addScaledVector(dir, 40); set.sun.updateMatrixWorld(); }; set.focus = (...a) => { aim(...a); put(); }; put();
  }

  /* ---------------------------------------------------------------- Market Row by day: the late-morning sun reaches the lane */
  function day(base) {
    return c => {
      const focus = base(c); if (!/^ch2_/.test(window.DreamScenes?.playing || '')) return focus; // Chapter 1 keeps its own market
      const { C, P, M, S, box, cyl } = c, sand = C('#d8c09a'), grey = C('#b9b2a6'), blush = C('#cfa98a');
      box(S, .4, -.003, 2.04, 27.8, .0105, 8.5, '#857664'); // the joints
      stones(S, (x, z, k) => { const u = dice(Math.round(x * 2) * 3 + Math.round(z * 4)); return sand.clone().lerp(u > .5 ? grey : blush, .45).multiplyScalar(k * mix(.52, 1, soft((z + 2.2) / 1.3))); });
      // flower buckets between the stalls
      for (const [x, z, a, b] of [[2.25, -2.2, '#e8604f', '#f4c04a'], [-7.95, -2.25, '#f0ead8', '#d95f8a'], [9.55, -2.25, '#7d6fd0', '#f4c04a']]) for (const [dx, dz, h] of [[0, 0, .34], [.36, .08, .26]]) {
        cyl(S, x + dx, 0, z + dz, .13, h, '#8794a0', P.cyl8, 0, 0); S.add(P.ico, M(x + dx, h + .10, z + dz, .19, .15, .19), C('#4f7d43'), { ao: .3 });
        for (let k = 0; k < 7; k++) { const t = k * 2.4, q = .15 * Math.sqrt((k + .4) / 7); S.add(P.ico, M(x + dx + Math.cos(t) * q, h + .22 - q * .35, z + dz + Math.sin(t) * q, .052, .045, .052), C(k % 3 ? a : b)); }
      }
      c.objects.tune = (scene, set) => {
        if (scene.fog) { scene.fog.near = 34; scene.fog.far = 210; }
        sunFrom(set, .44, .78, .50); if (set.sun) { set.sun.color.setHex(0xffe9c6); set.sun.intensity = 1.95; }
        set.group.traverse(o => { if (o.isHemisphereLight) { o.color.setHex(0xcfe2ff); o.groundColor.setHex(0xe0bd90); o.intensity = .70; } });
      };
      return focus;
    };
  }

  /* ---------------------------------------------------------------- Market Row at dusk */
  function dusk(base) {
    return c => {
      const focus = base(c), { C, P, M, S, glow: G, box, cyl, pool } = c;
      // laid stones in the walking lane: warm by the stalls, cool and darker towards the open street
      const warm = C('#c08a62'), cool = C('#77718c'), lane = (x, z, k) => { let w = 0; for (const s of STALLS) w = Math.max(w, 1 - Math.hypot((x - s) * .55, z + 1.6) / 3.4); return cool.clone().lerp(warm, soft(w)).multiplyScalar(k * mix(.50, 1, soft((z + 2.2) / 1.5))); };
      box(S, .4, -.003, 2.04, 27.8, .0105, 8.5, '#5d4c50'); // the joints
      stones(S, lane);
      // a paper lantern over each stall, its light on the counter and on the stones
      const lamp = C('#ffcf86'), core = C('#fff0c8'), iron = '#2b2630';
      for (const x of STALLS) for (const dx of [-.95, .95]) {
        const y = 1.93, z = -2.62; box(S, x + dx, y + .27, z, .012, .16, .012, iron); box(S, x + dx, y + .235, z, .13, .035, .13, iron); box(S, x + dx, y - .035, z, .13, .035, .13, iron);
        G.add(P.cyl8, M(x + dx, y, z, .085, .235, .085), lamp); G.add(P.cyl6, M(x + dx, y + .05, z, .089, .11, .089), core);
      }
      for (const x of STALLS) { pool(x, -1.25, 2.5, '#a85f28', .016); pool(x, -3.0, 1.35, '#8a5226', .945); }
      // festoon bulbs on the cables between the houses (drawn with the lanterns, in one go)
      const wire = C('#1c1a20');
      for (const [x0, z0, x1, z1] of [[-9, -3.4, -3, 5.2], [-3, 5.2, 3.4, -3.4], [3.4, -3.4, 9.5, 5.2]]) { let was = null; for (let k = 0; k <= 12; k++) { const u = k / 12, p = [mix(x0, x1, u), 3.75 - 1.7 * u * (1 - u), mix(z0, z1, u)]; if (was) { S.quad(was, p, [p[0], p[1] + .014, p[2]], [was[0], was[1] + .014, was[2]], wire); S.quad(p, was, [was[0], was[1] + .014, was[2]], [p[0], p[1] + .014, p[2]], wire); } if (k % 2) { G.add(P.cyl6, M(p[0], p[1] - .125, p[2], .042, .10, .042), k % 4 === 1 ? lamp : core); box(S, p[0], p[1] - .03, p[2], .03, .035, .03, iron); } was = p; } }
      c.objects.tune = (scene, set) => {
        // the evening sky the set already painted, made deeper; the haze takes the colour of its horizon
        const cv = scene.background?.image; if (cv?.getContext) { const g = cv.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, cv.height); for (const [k, q] of [[0, '#1d2350'], [.26, '#3d3872'], [.44, '#7d4f86'], [.57, '#c8697a'], [.68, '#f0945f'], [.8, '#d98762'], [1, '#8d5f66']]) sky.addColorStop(k, q); g.fillStyle = sky; g.fillRect(0, 0, cv.width, cv.height); scene.background.needsUpdate = true; }
        scene.fog = new THREE.Fog(0x8a5868, 20, 100);
        set.group.traverse(o => { if (o.isHemisphereLight) { o.color.setHex(0x8f8ee0); o.groundColor.setHex(0x8a5a48); o.intensity = .60; } else if (o.isAmbientLight) { o.color.setHex(0xffc9a0); o.intensity = .10; } });
        if (set.sun) { set.sun.color.setHex(0xff7d4e); set.sun.intensity = 1.05; }
        for (const [x, z, p] of [[-.4, .4, 1.9], [4.6, -.4, 1.5], [-5.2, -.4, 1.4]]) { const l = new THREE.PointLight(0xffb066, p, 9, 1.5); l.position.set(x, 2.5, z); set.group.add(l); } // three lamps, as before
      };
      return focus;
    };
  }

  /* ---------------------------------------------------------------- City Sports Hall: the house lights are down */
  function hall(base) {
    return c => {
      const focus = base(c), { C, P, M, S, box, cyl } = c, PL = lightBatch(c), shafts = [], shaft = f => { if (!beamsOn()) return; const from = PL.p.length; f(); shafts.push([from, PL.p.length]); };
      const navy = '#1d3260', red = '#a82a2e', gold = '#d9a93f', white = '#f1ece0', iron = '#23262e';
      // the far barrier dressed in club cloth, gold edge; its normals look up, so both sides take the same light
      const n0 = S.n.length;
      for (let i = 0; i < 4; i++) { const x = 5.4 + i * 2.1; box(S, x, .30, -1.1, 1.72, .60, .022, i % 2 ? '#5f88de' : '#ea5a52'); box(S, x, .80, -1.1, 1.74, .035, .03, gold); box(S, x, .34, -1.1, 1.74, .035, .03, gold); S.add(P.box, M(x, .49, -1.1, .2, .2, .034, 0, 0, Math.PI / 4), C(gold)); }
      for (let i = n0; i < S.n.length; i += 3) { S.n[i] = 0; S.n[i + 1] = 1; S.n[i + 2] = 0; }
      for (const s of [-1, 1]) box(S, 7.6, .006, s * .71, 10.1, .008, .05, gold); // the carpet's edge
      // the ring's skirt with folds and a gold band
      for (let k = 0; k < 18; k++) box(S, 2.86, .06, -2.55 + (k + .5) * 5.1 / 18, .02, .72, 5.1 / 18 - .012, k % 2 ? '#1b2f5c' : '#26407a', 0, { ao: .5 }); box(S, 2.875, .78, 0, .03, .07, 5.6, gold);
      // the walls get depth: piers, a ledge on the timber, block courses in the paint
      const pier = '#4c5a86', joint = C('#1a2030');
      for (const s of [-1, 1]) {
        for (const a of [-12.6, -9.0, -1.9, 2.4, 7.7, 12.6]) { const x = s < 0 ? a : -a; box(S, x, 2.3, s * 9.9, .44, 5.0, .2, pier, 0, { ao: .1 }); box(S, x, 2.2, s * 9.86, .58, .14, .28, '#6b4d30'); }
        for (const z of [-9.7, -7.9, -3.6, 3.6, 7.9, 9.7]) { box(S, s * 12.9, 2.3, z, .2, 5.0, .44, pier, 0, { ao: .1 }); box(S, s * 12.9, 0, z, .16, 2.3, .34, '#6b4d30', 0, { ao: .4 }); }
        box(S, 0, 2.26, s * 9.93, 26, .07, .14, '#7d5a38'); box(S, s * 12.93, 2.26, 0, .14, .07, 20, '#7d5a38');
        for (const y of [2.85, 3.35, 3.85, 4.35, 4.85]) { const z = s * 9.985, x = s * 12.985; if (s < 0) { S.quad([-13, y, z], [13, y, z], [13, y + .025, z], [-13, y + .025, z], joint); S.quad([x, y, 10], [x, y, -10], [x, y + .025, -10], [x, y + .025, 10], joint); } else { S.quad([x, y, -10], [x, y, 10], [x, y + .025, 10], [x, y + .025, -10], joint); } }
      }
      // flags on two lines across the hall
      const F = [C(red), C(gold), C(navy), C(white)], wire = C('#2a2f38');
      for (const [x, y0, sag] of [[4.2, 5.7, 1.0], [8.9, 5.6, 1.2]]) { const n = 22, pt = u => [x, y0 - Math.sin(u * Math.PI) * sag, mix(-6.4, 6.4, u)]; for (let k = 0; k < n; k++) { const a = pt(k / n), b = pt((k + 1) / n), m = pt((k + .5) / n), col = F[k % 4], lo = col.clone().multiplyScalar(.7); S.quad(a, b, [b[0], b[1] + .02, b[2]], [a[0], a[1] + .02, a[2]], wire); S.quad(b, a, [a[0], a[1] + .02, a[2]], [b[0], b[1] + .02, b[2]], wire); m[1] -= .36; S.tri(a, m, b, col, lo, col); S.tri(b, m, a, col, lo, col); } }
      // the prize table by the wall bars: cloth, three cups, medals in a row
      const tx = 11.75, tz = -3.7; box(S, tx, 0, tz, 2.0, .80, .72, navy, 0, { ao: .5 }); box(S, tx, .80, tz, 2.08, .03, .80, white); box(S, tx, .70, tz + .365, 2.0, .05, .012, gold);
      for (const [dx, h] of [[0, 1], [-.56, .74], [.56, .74]]) { const y = .83, q = h === 1 ? '#e2b040' : '#c3c8cf'; cyl(S, tx + dx, y, tz, .10 * h, .09 * h, '#3a2a22', P.cyl12); cyl(S, tx + dx, y + .09 * h, tz, .025 * h, .13 * h, q, P.cyl8); S.add(P.sph, M(tx + dx, y + .33 * h, tz, .115 * h, .15 * h, .115 * h), C(q)); cyl(S, tx + dx, y + .33 * h, tz, .118 * h, .15 * h, q, P.cyl12); for (const s of [-1, 1]) box(S, tx + dx + s * .15 * h, y + .28 * h, tz, .022 * h, .15 * h, .022 * h, q); }
      for (let k = 0; k < 3; k++) { const x = tx - .5 + k * .5; box(S, x, .831, tz + .26, .05, .006, .16, red); cyl(S, x, .832, tz + .32, .042, .012, gold, P.cyl12); }
      // the light rig: a square truss over the ring, a bar over the carpet, lamps with soft shafts down to the canvas and the walk
      const Y = 5.35; for (const s of [-1, 1]) for (const y of [Y, Y + .3]) { box(S, 0, y, s * 2.3, 4.9, .06, .06, iron); box(S, s * 2.3, y, 0, .06, .06, 4.9, iron); }
      for (const s of [-1, 1]) for (let k = 0; k < 8; k++) { S.add(P.box, M(-2.1 + k * .6, Y + .02, s * 2.3, .035, .42, .035, 0, 0, k % 2 ? .8 : -.8), C(iron)); S.add(P.box, M(s * 2.3, Y + .02, -2.1 + k * .6, .035, .42, .035, 0, k % 2 ? .8 : -.8), C(iron)); }
      box(S, 8.4, Y, 0, 8.4, .06, .06, iron);
      const beam = (x, z, tx, tz, y1, w0, w1, hex) => { const a = C(hex), k = C('#000000'); for (const [ux, uz] of [[1, 0], [0, 1]]) for (const s of [-1, 1]) PL.quad([tx - s * ux * w1, y1, tz - s * uz * w1], [tx + s * ux * w1, y1, tz + s * uz * w1], [x + s * ux * w0, Y - .1, z + s * uz * w0], [x - s * ux * w0, Y - .1, z - s * uz * w0], a, k, [0, .5, 1, .5, 1, .5, 0, .5]); };
      const lampAt = (x, z) => { cyl(S, x, Y - .24, z, .13, .26, iron, P.cyl8); const a = C('#fff0d0'); for (const s of [-1, 1]) PL.quad([x - .3, Y - .24 + s * .3, z], [x + .3, Y - .24 + s * .3, z], [x + .3, Y - .24 - s * .3, z], [x - .3, Y - .24 - s * .3, z], a, a, [0, 0, 1, 0, 1, 1, 0, 1]); for (const s of [-1, 1]) PL.quad([x, Y - .54, z - s * .3], [x, Y - .54, z + s * .3], [x, Y + .06, z + s * .3], [x, Y + .06, z - s * .3], a, a, [0, 0, 1, 0, 1, 1, 0, 1]); };
      for (const [x, z] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) { lampAt(x, z); shaft(() => beam(x, z, x * .15, z * .15, .98, .12, 1.7, '#d8c49a')); }
      for (const x of [5.6, 8.2, 10.8]) { lampAt(x, 0); shaft(() => beam(x, 0, x, 0, 2.2, .14, .95, '#d2b684')); c.pool(x, 0, 1.7, '#7a5a34', .022); }
      c.pool(0, 0, 3.1, '#c9b083', .966);
      // coloured beams from the corners of the roof cross behind the ring; haze hangs in the light; light lines edge the walk and the stands
      const soft4 = [0, .5, 1, .5, 1, .5, 0, .5], both = (a, b, c1, d, top, low, uv) => { PL.quad(a, b, c1, d, top, low, uv); PL.quad(b, a, d, c1, top, low, uv); };
      for (const [x0, z0, x1, z1, hex] of [[-9, -8.6, -1.5, -3.2, '#3f6bff'], [-9, 8.6, -1.5, 3.2, '#ff4a3c'], [6.5, -9, 1.2, -3.4, '#3f6bff'], [11.5, -9, 7.8, -3.0, '#ff4a3c'], [-11.5, -3, -4.2, -.8, '#ff4a3c'], [-11.5, 3, -4.2, .8, '#3f6bff']]) { const a = C(hex).multiplyScalar(1.3), k = C('#000000'), l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l; shaft(() => both([x1 - nx * 1.1, 1.1, z1 - nz * 1.1], [x1 + nx * 1.1, 1.1, z1 + nz * 1.1], [x0 + nx * .16, 6.7, z0 + nz * .16], [x0 - nx * .16, 6.7, z0 - nz * .16], a, k, soft4)); }
      const haze = C('#5a4f48'); shaft(() => both([0, .4, -5.2], [0, .4, 5.2], [0, 5.6, 5.2], [0, 5.6, -5.2], haze, haze, [0, 0, 1, 0, 1, 1, 0, 1]));
      const led = C('#ffb84a').multiplyScalar(1.6), flat = [.5, .5, .5, .5, .5, .5, .5, .5]; for (const s of [-1, 1]) { PL.quad([2.9, .02, s * .77 + .03], [12.6, .02, s * .77 + .03], [12.6, .02, s * .77 - .03], [2.9, .02, s * .77 - .03], led, led, flat); PL.quad([2.9, .024, s * .77 + .22], [12.6, .024, s * .77 + .22], [12.6, .024, s * .77 - .22], [2.9, .024, s * .77 - .22], C('#6a4416'), C('#6a4416'), [0, .0, 1, .0, 1, 1, 0, 1]); }
      const blue = C('#2f62ff').multiplyScalar(1.5); for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const z = s * (6.56 + k * .62), y = .42 + k * .42; if (s < 0) PL.quad([-12, y - .05, z + .02], [12, y - .05, z + .02], [12, y, z + .02], [-12, y, z + .02], blue, blue, flat); else PL.quad([12, y - .05, z - .02], [-12, y - .05, z - .02], [-12, y, z - .02], [12, y, z - .02], blue, blue, flat); }
      for (let k = 0; k < 34; k++) { const s = k % 2 ? 1 : -1, row = Math.floor(dice(k) * 5), x = mix(-11, 11, dice(k + 50)), y = 1.0 + row * .42 + dice(k + 90) * .2, z = s * (6.5 + row * .62), q = .05 + .07 * dice(k + 7), a = C('#dfe9ff'); both([x - q, y - q, z], [x + q, y - q, z], [x + q, y + q, z], [x - q, y + q, z], a, a, [0, 0, 1, 0, 1, 1, 0, 1]); } // phones held up in the stands
      const root = c.group.children.find(o => o.userData?.arenaSet);
      root?.traverse(o => { if (o.isMesh && o.geometry.attributes.color) (o.name === 'Arena set glow' ? out : light)(o.geometry); });
      const was = c.objects.tune;
      c.objects.tune = (scene, set) => {
        was?.(scene, set); scene.fog = new THREE.Fog(0x0b0d18, 14, 46); scene.background = new THREE.Color(0x07080f);
        set.group.traverse(o => { if (o.isHemisphereLight) { o.color.setHex(0xb9c4ec); o.groundColor.setHex(0x9a6a4c); o.intensity = .50; } else if (o.isAmbientLight) { o.color.setHex(0xffe6c8); o.intensity = .12; } else if (o.isSpotLight) { o.color.setHex(0xffe3b8); o.intensity = o.target.position.x > 4 ? 4.2 : 5.0; } });
        if (set.sun) { set.sun.color.setHex(0xffdfb8); set.sun.intensity = .80; }
        const pools = shafts.length && set.group.getObjectByName('light pools'); if (!pools) return;
        // the beams share the pools' mesh: an index without their corners leaves them out (the corners themselves may be on the graphics side only)
        const slow = watcher(); let gone = false;
        pools.onBeforeRender = () => { if (gone || !slow()) return; gone = true; setTimeout(() => { const g = pools.geometry, keep = []; for (let i = 0; i < g.attributes.position.count; i++) if (!shafts.some(([a, b]) => i * 3 >= a && i * 3 < b)) keep.push(i); g.setIndex(keep); }, 0); };
      };
      return focus;
    };
  }
  const lightBatch = c => { let got; const quad = c.K.Batch.prototype.quad; c.K.Batch.prototype.quad = function (...a) { got = this; return quad.apply(this, a); }; try { c.pool(0, -40, .01, '#000000'); } finally { c.K.Batch.prototype.quad = quad; } return got; }; // the set's own light-pool batch
  /** The ceiling's lamps go out; the scoreboard stays on. */
  function out(g) { const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) if (p.getY(i) > 6.4) c.setXYZ(i, .055, .06, .085); }
  /** The hall's light is painted into its corners (no lamps): warm on the ring and the walk, blue and quiet over the stands, a little lift
   *  along the walls above the timber. */
  function light(g, spill = 2.6) {
    const p = g.attributes.position, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), bare = Math.abs(x) > 12.995 || Math.abs(z) > 9.995, wall = Math.abs(x) > 12.7 || Math.abs(z) > 9.7;
      const ring = 1 - soft((Math.hypot(x, z) - spill) / 2.0), walk = (1 - soft((Math.abs(z) - .74) / .9)) * soft((x - 1.5) / 1.5), lit = Math.max(ring, walk);
      let k, cold;
      if (y > 6.6) { k = .07; cold = 1; } // the roof disappears
      else if (bare) { const up = soft((y - 2) / 3.2); k = mix(.30, .05, up); cold = 1; } // a low blue wash that dies on the way up
      else if (wall) { k = Math.abs(x) > 12.7 && y < 3 ? .30 : .55; cold = .2; } // signs, pennants, wall bars
      else if (y < -.25) { k = mix(.10, 1.0, lit); cold = 1 - lit; } // the floor
      else { k = mix(.15, .62, lit) * (1 - .35 * soft((Math.hypot(x, z) - 6) / 5)); cold = 1 - lit * .8; } // people and seats: shapes in the dark, warm where the light spills
      c.setXYZ(i, c.getX(i) * k * mix(1.10, .60, cold), c.getY(i) * k * mix(.98, .78, cold), c.getZ(i) * k * mix(.84, 1.42, cold));
    }
  }

  /* ---------------------------------------------------------------- City Sports Hall in King Hyena's bout: the same evening as the films */
  function bout() {
    const api = window.ArenaSets; if (!api?.build || api.places) return;
    window.ArenaSets = Object.freeze({ ...api, places: true, build(id, ...rest) {
      const made = api.build(id, ...rest); if (id !== 'regional' || window.AdventureOldTown?.run?.id !== 'king_hyena') return made;
      try { evening(made); } catch (x) { console.warn('hall evening', x); } return made;
    } });
  }
  function evening(made) {
    let shell = null; made.group.traverse(o => { if (!o.isMesh || !o.geometry.attributes.color) return; if (o.name === 'Arena set glow') out(o.geometry); else light(o.geometry, 1.5); if (o.name === 'Arena set shell') shell = o; });
    const L = made.mood.lights; made.mood.background = 0x07080f; made.mood.fog = [16, 52];
    Object.assign(L, { hemi: [0xb9c4ec, .24, 0x6a4a38], key: [0xffeccc, 3.2], fill: [0x8fa8ff, .5], rimA: [0xffe0b0, 2.6], rimB: [0xa9bcff, 2.4], a: [0xffd9a0, 1.5], b: [0x8fa8ff, 1.2] });
    if (!shell) return;
    // piers, ledge, block courses and the light rig go into the hall's own mesh: no draw call more
    const g = shell.geometry, G0 = -.31, pos = [], col = [], uv = [], idx = [], A = g.attributes, n0 = A.position.count; let w = 0; for (let i = 0; i < n0; i++) if (A.position.getY(i) > 7.3) { w = i; break; }
    const U = [A.uv.getX(w), A.uv.getY(w)], C = h => new THREE.Color(h).convertSRGBToLinear();
    const quad = (a, b, c, d, lo, hi) => { const n = n0 + pos.length / 3; for (const [q, k] of [[a, lo], [b, lo], [c, hi], [d, hi]]) { pos.push(...q); col.push(k.r, k.g, k.b); uv.push(...U); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    const box = (x, y, z, sx, sy, sz, hex, dim = .35) => { const c = C(hex), lo = c, hi = c.clone().multiplyScalar(dim), X = sx / 2, Z = sz / 2, y1 = y + sy, side = c.clone().multiplyScalar(.62), sideHi = hi.clone().multiplyScalar(.62);
      quad([x - X, y, z + Z], [x + X, y, z + Z], [x + X, y1, z + Z], [x - X, y1, z + Z], lo, hi); quad([x + X, y, z - Z], [x - X, y, z - Z], [x - X, y1, z - Z], [x + X, y1, z - Z], lo, hi);
      quad([x + X, y, z + Z], [x + X, y, z - Z], [x + X, y1, z - Z], [x + X, y1, z + Z], side, sideHi); quad([x - X, y, z - Z], [x - X, y, z + Z], [x - X, y1, z + Z], [x - X, y1, z - Z], side, sideHi);
      quad([x - X, y1, z + Z], [x + X, y1, z + Z], [x + X, y1, z - Z], [x - X, y1, z - Z], lo, lo); quad([x - X, y, z - Z], [x + X, y, z - Z], [x + X, y, z + Z], [x - X, y, z + Z], hi, hi); };
    const pier = '#232c48', wood = '#3f2f22', dark = '#141826', iron = '#20242c';
    for (const s of [-1, 1]) {
      for (const a of [-12.6, -9.0, -1.9, 2.4, 7.7, 12.6]) box(s < 0 ? a : -a, 2.3 + G0, s * 9.9, .44, 5.0, .2, pier);
      for (const z of [-9.7, -7.9, -3.6, 3.6, 7.9, 9.7]) { box(s * 12.9, 2.3 + G0, z, .2, 5.0, .44, pier); box(s * 12.9, G0, z, .16, 2.3, .34, wood, .8); }
      box(0, 2.26 + G0, s * 9.93, 26, .07, .14, wood, .8); box(s * 12.93, 2.26 + G0, 0, .14, .07, 20, wood, .8);
      for (const y of [2.54, 3.04, 3.54, 4.04, 4.54]) { box(0, y, s * 9.99, 26, .025, .008, dark, 1); box(s * 12.99, y, 0, .008, .025, 20, dark, 1); }
      const Y = 5.05; for (const y of [Y, Y + .3]) { box(0, y, s * 2.9, 6.1, .06, .06, iron, 1); box(s * 2.9, y, 0, .06, .06, 6.1, iron, 1); }
      for (const t of [-1, 1]) { box(s * 2.7, Y - .26, t * 2.7, .26, .26, .26, '#30353f', 1); quad([s * 2.7 - .1, Y - .27, t * 2.7 - .1], [s * 2.7 + .1, Y - .27, t * 2.7 - .1], [s * 2.7 + .1, Y - .27, t * 2.7 + .1], [s * 2.7 - .1, Y - .27, t * 2.7 + .1], new THREE.Color(2.2, 2, 1.6), new THREE.Color(2.2, 2, 1.6)); }
    }
    const bp = [], bc = [], rays = [], ray = (x0, y0, z0, x1, y1, z1, w0, w1, hex) => { const from = bp.length / 3, c = C(hex).multiplyScalar(.55), l = Math.hypot(x1 - x0, z1 - z0) || 1, dirs = l > 1 ? [[-(z1 - z0) / l, (x1 - x0) / l]] : [[1, 0], [0, 1]]; for (const [nx, nz] of dirs) for (const s of [-1, 1]) { const A0 = [x0, y0, z0], B0 = [x1, y1, z1], A1 = [x0 + s * nx * w0, y0, z0 + s * nz * w0], B1 = [x1 + s * nx * w1, y1, z1 + s * nz * w1]; for (const q of [A0, B0, B1, A0, B1, A1]) bp.push(...q); bc.push(c.r, c.g, c.b, 0, 0, 0, 0, 0, 0, c.r, c.g, c.b, 0, 0, 0, 0, 0, 0); } rays.push([x0, z0, from, bp.length / 3]); };
    for (const [x, z] of [[-2.7, -2.7], [2.7, -2.7], [-2.7, 2.7], [2.7, 2.7]]) ray(x, 4.8, z, x * .8, 2.3, z * .8, .16, .8, '#8f7c58');
    for (const [x0, z0, x1, z1, h] of [[-9, -8.6, -4.2, -4.6, '#3f6bff'], [-9, 8.6, -4.2, 4.6, '#ff4a3c'], [9, -8.6, 4.2, -4.6, '#ff4a3c'], [9, 8.6, 4.2, 4.6, '#3f6bff'], [-11.5, 0, -5, 0, '#ff4a3c'], [0, -9.2, 0, -4.8, '#3f6bff'], [0, 9.2, 0, 4.8, '#ff4a3c']]) ray(x0, 6.7, z0, x1, .8, z1, .2, 1.2, h);
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
    const bm = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }), beams = new THREE.Mesh(bg, bm); beams.name = 'Arena set beams'; beams.userData.arenaSet = true; beams.renderOrder = 3; made.group.add(beams);
    // one mesh, but only the beams behind the ring are drawn: none may stand between the camera and the boxers
    const order = new THREE.BufferAttribute(new Uint16Array(bp.length / 3), 1); bg.setIndex(order); bg.setDrawRange(0, 0); let shown = -1; const tick = made.tick, slow = watcher();
    made.tick = function (cx, cz, t) { if (beams.visible && slow()) beams.visible = false; let mask = 0; rays.forEach((q, i) => { if ((q[0] * cx + q[1] * cz) / Math.hypot(q[0], q[1]) < -.3) mask |= 1 << i; }); if (mask !== shown) { shown = mask; let n = 0; rays.forEach((q, i) => { if (mask & 1 << i) for (let k = q[2]; k < q[3]; k++) order.array[n++] = k; }); order.needsUpdate = true; bg.setDrawRange(0, n); } return tick.call(this, cx, cz, t); };
    const gone = made.dispose; made.dispose = function () { bg.dispose(); bm.dispose(); return gone.call(this); };
    const join = (name, add, size) => { const q = new Float32Array(A[name].array.length + add.length); q.set(A[name].array); q.set(add, A[name].array.length); g.setAttribute(name, new THREE.BufferAttribute(q, size)); }, old = Array.from(g.index.array);
    join('position', pos, 3); join('color', col, 3); join('uv', uv, 2); const all = old.concat(idx); g.setIndex(new THREE.BufferAttribute(n0 + pos.length / 3 > 65535 ? new Uint32Array(all) : new Uint16Array(all), 1)); g.computeBoundingSphere();
  }

  function register() {
    bout();
    const Sets = window.StorySets; if (!Sets?.get) return;
    for (const [id, make] of [['dream_market', day], ['dream_market_dusk', dusk], ['dream_hall', hall]]) { const base = Sets.get(id); if (!base || base.places) continue; const f = make(base); f.places = true; Sets.register(id, f); }
  }
  if (window.StorySets?.get?.('dream_hall')) register(); else window.addEventListener('DOMContentLoaded', register);
})();
