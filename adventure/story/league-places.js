/* Better light, depth and a few objects for two Chapter 2 places: 'dream_market_dusk' and 'dream_hall' (league-stage.js).
 * Load it right after league-stage.js. It wraps the two registered sets and changes no other file; without it the old places show.
 * Rules it keeps: no new texture, no new material kind, no new lamp, nothing left after the film (everything goes into the set's own
 * batches, or is freed with the set). Original work only, no outside parts. World: metres, y up, the camera side is +z. */
(() => {
  const mix = (a, b, u) => a + (b - a) * u, sat = u => u < 0 ? 0 : u > 1 ? 1 : u, soft = u => (u = sat(u), u * u * (3 - 2 * u));
  const dice = i => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1; // the same on every visit

  /* ---------------------------------------------------------------- Market Row at dusk */
  const STALLS = [-11, -5.5, 0, 5.5, 11];
  function dusk(base) {
    return c => {
      const focus = base(c), { C, P, M, S, glow: G, box, cyl, pool } = c;
      // laid stones in the walking lane: warm by the stalls, cool and darker towards the open street
      const warm = C('#c08a62'), cool = C('#77718c'), lane = (x, z, k) => { let w = 0; for (const s of STALLS) w = Math.max(w, 1 - Math.hypot((x - s) * .55, z + 1.6) / 3.4); return cool.clone().lerp(warm, soft(w)).multiplyScalar(k * mix(.50, 1, soft((z + 2.2) / 1.5))); };
      box(S, .4, -.003, 2.04, 27.8, .009, 8.5, '#5d4c50'); // the joints
      for (let r = 0, z = -2.19; z < 6.0; r++, z += .74) for (let i = -9; i < 9; i++) {
        const x = i * 1.5 + (r % 2) * .75, k = mix(.80, 1.06, dice(i * 7 + r * 31)), x1 = x + 1.455, z1 = z + .70, y = .009;
        S.tri([x, y, z1], [x1, y, z1], [x1, y, z], lane(x, z1, k), lane(x1, z1, k), lane(x1, z, k)); S.tri([x, y, z1], [x1, y, z], [x, y, z], lane(x, z1, k), lane(x1, z, k), lane(x, z, k));
      }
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

  /* ---------------------------------------------------------------- City Sports Hall: fight night */
  function hall(base) {
    return c => {
      const focus = base(c), { C, P, M, S, box, cyl } = c;
      const navy = '#1d3260', red = '#a82a2e', gold = '#d9a93f', white = '#f1ece0';
      for (const s of [-1, 1]) box(S, 7.6, .006, s * .71, 10.1, .008, .05, gold); // the carpet's edge
      // the ring: a skirt with folds, padded corners, a canvas mark
      for (let k = 0; k < 18; k++) { const z = -2.55 + (k + .5) * 5.1 / 18; box(S, 2.86, .06, z, .02, .72, 5.1 / 18 - .012, k % 2 ? '#1b2f5c' : '#26407a', 0, { ao: .5 }); } box(S, 2.875, .78, 0, .03, .07, 5.6, gold);
      // flags on two lines across the hall, over the carpet and over the ring
      const F = [C(red), C(gold), C(navy), C(white)], wire = C('#2a2f38');
      for (const [x, y0, sag] of [[4.2, 5.7, 1.0], [8.9, 5.6, 1.2]]) { const n = 22, pt = u => [x, y0 - Math.sin(u * Math.PI) * sag, mix(-6.4, 6.4, u)]; for (let k = 0; k < n; k++) { const a = pt(k / n), b = pt((k + 1) / n), m = pt((k + .5) / n), col = F[k % 4], lo = col.clone().multiplyScalar(.7); S.quad(a, b, [b[0], b[1] + .02, b[2]], [a[0], a[1] + .02, a[2]], wire); S.quad(b, a, [a[0], a[1] + .02, a[2]], [b[0], b[1] + .02, b[2]], wire); m[1] -= .36; S.tri(a, m, b, col, lo, col); S.tri(b, m, a, col, lo, col); } }
      // the prize table by the wall bars: cloth, three cups, medals in a row
      const tx = 11.75, tz = -3.7; box(S, tx, 0, tz, 2.0, .80, .72, navy, 0, { ao: .5 }); box(S, tx, .80, tz, 2.08, .03, .80, white); box(S, tx, .70, tz + .365, 2.0, .05, .012, gold);
      for (const [dx, h] of [[0, 1], [-.56, .74], [.56, .74]]) { const y = .83, q = h === 1 ? '#e2b040' : '#c3c8cf'; cyl(S, tx + dx, y, tz, .10 * h, .09 * h, '#3a2a22', P.cyl12); cyl(S, tx + dx, y + .09 * h, tz, .025 * h, .13 * h, q, P.cyl8); S.add(P.sph, M(tx + dx, y + .33 * h, tz, .115 * h, .15 * h, .115 * h), C(q)); cyl(S, tx + dx, y + .33 * h, tz, .118 * h, .15 * h, q, P.cyl12); for (const s of [-1, 1]) box(S, tx + dx + s * .15 * h, y + .28 * h, tz, .022 * h, .15 * h, .022 * h, q); }
      for (let k = 0; k < 3; k++) { const x = tx - .5 + k * .5; box(S, x, .831, tz + .26, .05, .006, .16, red); cyl(S, x, .832, tz + .32, .042, .012, gold, P.cyl12); }
      const hallGroup = c.group.children.find(o => o.userData?.arenaSet) || c.group.children.find(o => /^Arena set/.test(o.name));
      hallGroup?.traverse(o => { if (o.isMesh && (o.name === 'Arena set shell' || /^Arena set s\d$/.test(o.name))) light(o.geometry); });
      const was = c.objects.tune;
      c.objects.tune = (scene, set) => {
        was?.(scene, set); scene.fog = new THREE.Fog(0x1a1720, 20, 60); scene.background = new THREE.Color(0x14131a);
        set.group.traverse(o => { if (o.isHemisphereLight) { o.color.setHex(0xffeed8); o.groundColor.setHex(0xa87a58); o.intensity = 1.02; } });
      };
      return focus;
    };
  }
  /** The hall's light is painted into its corners (no lamps): the evening's light falls on the ring and the carpet, the roof and the far
   *  corners go quiet, the grey walls turn a warm cream. */
  function light(g) {
    const p = g.attributes.position, c = g.attributes.color; if (!p || !c) return;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let r = c.getX(i), gr = c.getY(i), b = c.getZ(i);
      const near = Math.max(1 - Math.hypot(x, z) / 11, 1 - Math.hypot((x - 7.5) * .7, z) / 7), up = soft((y - 3.2) / 4);
      const k = mix(mix(.72, y < .02 - .31 ? 1.10 : 1.22, soft(near)), .46, up), grey = 1 - Math.min(1, (Math.max(r, gr, b) - Math.min(r, gr, b)) / (Math.max(r, gr, b) + 1e-4) * 4);
      r *= k * mix(1.04, 1.24, grey); gr *= k * mix(1, 1.04, grey); b *= k * mix(.94, .74, grey); c.setXYZ(i, r, gr, b);
    }
    c.needsUpdate = true;
  }

  function register() {
    const Sets = window.StorySets; if (!Sets?.get) return;
    for (const [id, make] of [['dream_market_dusk', dusk], ['dream_hall', hall]]) { const base = Sets.get(id); if (!base || base.places) continue; const f = make(base); f.places = true; Sets.register(id, f); }
  }
  if (window.StorySets?.get?.('dream_hall')) register(); else window.addEventListener('DOMContentLoaded', register);
})();
