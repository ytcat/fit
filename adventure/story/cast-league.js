/* Market Row crew of Chapter 2 "Junior League": Vix the fox, her nephew Nico, King Hyena and one of his crew, the raccoon and Dash the
 * jackal. STAND-IN LOOKS: built from the same tools as Fang (cast-market.js: the rig's own skin is sculpted, coloured and dressed), so the
 * story reads (a fox looks like a fox) until each character gets its own approved model. One recipe, six sets of numbers (LOOKS below).
 * Registered into StoryCast (ids vix, nico, king, hyena, raccoon, dash). Two looks per character, like Fang: 'street' (clothes, bare
 * paws) and 'ring' (bare chest, trunks, boots and gloves) while StoryCast.asOpponent holds it. World: metres, y up, rest pose faces +z. */
(() => {
  const SC = window.StoryCast, K = SC?.market?.kit; if (!SC || !K || !window.THREE) return;
  const { Parts, seat, dress, bulk, tufts } = SC, { mats, vmat, meshOf, paint, jaw, shell, locksAt, ear, eye, shoes, install, sHead, hideKit, reshapeLocal, use, tube, sleeve, trouser, hc, rnd, HS, HEAD0, CHEST0 } = K;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); }, bell = (v, c, r) => Math.exp(-(((v - c) / r) ** 2)), band = (v, a, b, e = .02) => smooth((v - a) / e) * (1 - smooth((v - b) / e));
  const LIN = new Map(), lin = hex => { let c = LIN.get(hex); if (!c) LIN.set(hex, c = new THREE.Color(hex).convertSRGBToLinear()); return c.clone(); };

  /* snout: how far the muzzle comes forward (1.25 = Fang), slim: how much it narrows, cheek: width of the cheekbones, skull: how much the
   * crown is lowered. spots / mask / bib pick the coat pattern. ears: earGeometry numbers. */
  const LOOKS = {
    vix: {
      fur: '#d4682a', dark: '#7c3413', light: '#f6ece0', build: { torso: -.23, depth: -.17, chest: -.004, arm: -.30, leg: -.12, neck: -.6, hips: .05, traps: -.022 },
      snout: 1.12, slim: .60, cheek: -.03, nose: .8, bib: true, socks: '#2a1a16',
      ears: { x: .115, y: .295, len: .215, width: .074, cup: .026, roll: -.2, outer: '#33201a', inner: '#f3c9ab', deep: '#b5745c', rim: '#2a1a16' },
      eyes: { iris: '#7fc455', size: .034, tilt: -.22, lid: 0x9c4a1e }, ruff: { len: .075, colour: null }, tail: { len: 1.2, fat: 1.7, tip: '#f6ece0', base: '#c55f27' },
      top: { kind: 'track', c: '#1f4a73', trim: '#f3f6fb', collar: true }, pants: '#2f3643', stripe: '#f3f6fb', shoe: { upper: '#f3f6fb', toe: '#dfe4ea', sole: '#e2702a', welt: '#f3f6fb', lace: '#17324d' }, whistle: '#e8c14a', trunks: '#e2702a', gloves: '#f3f6fb'
    },
    nico: {
      scale: .80, fur: '#e07b36', dark: '#8a4019', light: '#fbf1e4', build: { torso: -.22, depth: -.16, arm: -.32, leg: -.16, neck: -.6, traps: -.022 },
      snout: .62, slim: .5, cheek: .05, nose: .72, bib: true, mouth: .088, socks: '#38221a',
      ears: { x: .12, y: .295, len: .235, width: .086, cup: .03, roll: -.24, outer: '#3a241c', inner: '#f7cdb0', deep: '#bd7c62', rim: '#2f1e18' },
      eyes: { iris: '#7ab04a', size: .042, tilt: .04, lid: 0xb05b28 }, ruff: { len: .06 }, tail: { len: 1.05, fat: 1.55, tip: '#fbf1e4', base: '#d5702f' },
      top: { kind: 'hood', c: '#e3b23c', trim: '#fff4d6', print: '#2b3a55' }, pants: '#3c5a86', shoe: { upper: '#c23b32', toe: '#f1ece2', sole: '#f1ece2', welt: '#f1ece2', lace: '#f1ece2' }, satchel: '#7a4b28', trunks: '#e3b23c', gloves: '#c23b32'
    },
    king: {
      fur: '#c09f68', dark: '#3a2c20', light: '#e0c998', build: { torso: .10, depth: .10, chest: .02, arm: .14, leg: .02, neck: .62, back: .05, traps: .075 }, stoop: .09,
      snout: .92, slim: .16, cheek: .10, skull: .03, nose: 1.25, smile: -.012, spots: true, muzzle: '#2f241c', crest: '#2c211a',
      ears: { x: .15, y: .275, len: .15, width: .092, cup: .034, roll: -.42, round: true, outer: '#8d7550', inner: '#deb08e', deep: '#7c5240', rim: '#2c211a' },
      eyes: { iris: '#f0a21c', size: .032, tilt: -.34, lid: 0x5c4a34 }, ruff: { len: .07, colour: '#5a4630' }, tail: { len: .72, fat: .8, tip: '#1f1712', base: '#7d6745' },
      top: { kind: 'robe', c: '#6a2d7c', trim: '#d3a62c' }, pants: '#2f2938', stripe: '#d3a62c', shoe: { upper: '#1c1a20', toe: '#141218', sole: '#d3a62c', welt: '#d3a62c', shaft: true }, chain: true, earring: true, tooth: true, trunks: '#8a3aa0', gloves: '#d3a62c'
    },
    hyena: {
      fur: '#b3a07e', dark: '#40342a', light: '#d9c8a2', build: { torso: .02, depth: .02, arm: .03, leg: 0, neck: .55, back: .03, traps: .045 }, stoop: .07,
      snout: .88, slim: .24, cheek: .05, skull: .025, nose: 1.1, smile: -.01, spots: true, muzzle: '#3a2e25', crest: '#3a2d23',
      ears: { x: .14, y: .28, len: .145, width: .086, cup: .032, roll: -.4, round: true, outer: '#857559', inner: '#d6ab8c', deep: '#7a5442', rim: '#362a20' },
      eyes: { iris: '#dfa02c', size: .031, tilt: -.24, lid: 0x5e503f }, ruff: { len: .055, colour: '#64533f' }, tail: { len: .7, fat: .75, tip: '#241b15', base: '#7a6a52' },
      top: { kind: 'hood', c: '#8a3a30', trim: '#e2d3b4', print: '#1c1719' }, pants: '#3a3f4a', shoe: { upper: '#2b2b30', toe: '#e7e2d6', sole: '#e7e2d6', welt: '#e7e2d6', lace: '#e7e2d6' }, trunks: '#6b2f2a', gloves: '#2b2b30'
    },
    raccoon: {
      scale: .86, fur: '#83868d', dark: '#3d4048', light: '#eef0ee', build: { torso: .0, depth: .05, belly: .03, arm: -.12, leg: -.06, neck: -.1, traps: 0 },
      snout: .78, slim: .5, cheek: .07, nose: .85, mask: '#1d1f25', socks: '#26282e',
      ears: { x: .145, y: .275, len: .115, width: .07, cup: .026, roll: -.42, round: true, outer: '#4b4e56', inner: '#e8e9e6', deep: '#6d6a6c', rim: '#f0f1ee' },
      eyes: { iris: '#b5712c', size: .035, tilt: -.05, lid: 0x24262c }, ruff: { len: .075 }, tail: { len: 1.0, fat: 1.45, tip: '#1d1f25', base: '#8b8e95', rings: '#26282e' },
      top: { kind: 'vest', c: '#56663b', trim: '#2f3a22', shirt: '#d8cfb8' }, pants: '#5b4a3a', shoe: { upper: '#7b5a35', toe: '#4a3520', sole: '#2b221a', welt: '#2b221a', lace: '#d8cfb8' }, cap: '#3b4a2a', trunks: '#56663b', gloves: '#2b2f3a'
    },
    dash: {
      fur: '#cf9d45', dark: '#5f4323', light: '#f1e2c0', build: { torso: -.03, depth: -.03, arm: -.04, leg: -.02, neck: .1, traps: .01 },
      snout: 1.16, slim: .46, cheek: 0, nose: .9, saddle: '#4a3a2a', bib: true,
      ears: { x: .12, y: .29, len: .2, width: .064, cup: .022, roll: -.26, outer: '#b07f33', inner: '#f0cfa0', deep: '#a87848', rim: '#6b4a22' },
      eyes: { iris: '#46b3b8', size: .032, tilt: -.26, lid: 0x9a6f2c }, ruff: { len: .065 }, tail: { len: .95, fat: 1.15, tip: '#2b2019', base: '#b98a3b' },
      top: { kind: 'track', c: '#12a59c', trim: '#ffe08a', open: true, shirt: '#22262e' }, pants: '#22262e', stripe: '#12a59c', shoe: { upper: '#f2c230', toe: '#ffffff', sole: '#ffffff', welt: '#12a59c', lace: '#12a59c' }, band: '#f2c230', trunks: '#12a59c', gloves: '#f2c230'
    }
  };

  /* ---------------------------------------------------------------- shape, coat */
  const headForm = o => (x, y, z, out) => {
    const s = x < 0 ? -1 : 1, ax = Math.abs(x), fade = smooth((y + .09) / .05), front = smooth((z - .1) / .08); let dx = 0, dy = 0, dz = 0;
    const mz = smooth((y + .085) / .06) * (1 - smooth((y - .155) / .075)), fz = (z - .15) * smooth((z - .11) / .09), fw = smooth((z - .16) / .1) * mz;
    dz += o.snout * fz * mz; dx -= x * o.slim * fw;
    dy -= .045 * smooth((z - .2) / .1) * smooth((y - .08) / .08) * mz; dy += .035 * smooth((z - .2) / .1) * smooth((.02 - y) / .07) * mz; dz -= .025 * smooth((z - .2) / .1) * smooth(-y / .06) * mz;
    dx += x * (.1 + o.cheek) * smooth((y + .02) / .1) * (1 - smooth((z - .18) / .08));
    dy -= (.02 + (o.skull || 0)) * smooth((y - .25) / .08) * bell(x, 0, .18); dz -= .028 * bell(y, .3, .07) * smooth((z + .02) / .1);
    dz += .016 * bell(y, .228, .022) * bell(ax, .085, .055) * front; dz -= .014 * bell(y, .185, .022) * bell(ax, .09, .035) * front; dz -= .02 * bell(y, .2, .03) * bell(x, 0, .035) * front * (1 - mz * .5);
    // the round ears of the body underneath go back into the skull: only the character's own ears stay
    if (y > .15 && z < .07) { const u = clamp((y - .1) / .26), lim = .212 * Math.sqrt(1 - u * u) * (1 - .3 * clamp((-.03 - z) / .13) ** 2), k = smooth((y - .15) / .05) * (1 - smooth((z - .045) / .025)); if (ax > lim) { dx -= s * (ax - lim) * k; } if (y > .3) dy -= (y - .3) * .8 * k * smooth((ax - .09) / .05); }
    return out.set(dx * fade, dy * fade, dz * fade);
  };
  // the hyenas' spots: one soft blotch per cell of a jittered 3D grid, so they are even over the whole skin and always the same
  const CELL = .078, jit = (i, j, k, n) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + n * 53.3) * 43758.5453; return v - Math.floor(v); };
  const spotAt = p => {
    const ci = Math.floor(p.x / CELL), cj = Math.floor(p.y / CELL), ck = Math.floor(p.z / CELL); let m = 0;
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (let k = ck - 1; k <= ck + 1; k++) {
      if (jit(i, j, k, 4) < .22) continue; const d = Math.hypot(p.x - (i + .2 + .6 * jit(i, j, k, 1)) * CELL, (p.y - (j + .2 + .6 * jit(i, j, k, 2)) * CELL) * .85, p.z - (k + .2 + .6 * jit(i, j, k, 3)) * CELL), r = .015 + .014 * jit(i, j, k, 5);
      m = Math.max(m, 1 - smooth((d - r) / .009));
    }
    return m;
  };
  const coat = o => {
    const fur = lin(o.fur), dark = lin(o.dark), light = lin(o.light), mask = o.mask && lin(o.mask), muz = o.muzzle && lin(o.muzzle), socks = o.socks && lin(o.socks), saddle = o.saddle && lin(o.saddle);
    return (p, h, c) => {
      const [hx, hy, hz] = h, ax = Math.abs(p.x), ahx = Math.abs(hx), head = p.y > 1.72 && (p.y > 1.8 || ax < .2);
      c.copy(fur).lerp(dark, .34 * smooth((-p.z + .02) / .14) + .14 * smooth((p.y - 1.9) / .2));
      if (saddle && !head) c.lerp(saddle, .75 * smooth((-p.z - .01) / .06) * (1 - smooth((ax - .3) / .1)));
      if (!head && p.y > .95 && ax < .3) c.lerp(light, (o.spots ? .55 : .9) * bell(p.x, 0, .1) * smooth((p.z - .03) / .07) * band(p.y, 1.0, 1.72, .08));
      if (o.spots && (!head || hz < .06)) c.lerp(dark, .8 * spotAt(p) * (1 - .8 * bell(p.x, 0, .06) * smooth(p.z / .05)));
      if (socks) c.lerp(socks, smooth((ax - .66) / .1) * smooth((p.y - 1.3) / .1));
      if (!head) return;
      const front = smooth((hz - .1) / .05), under = smooth((.075 - hy) / .05) * smooth((hz - .05) / .1) + smooth((.15 - hy) / .08) * smooth((ahx - .1) / .05) * smooth((hz + .02) / .1) * .9;
      if (muz) { c.lerp(muz, .8 * smooth((hz - .23) / .1) * smooth((.18 - hy) / .06)); c.lerp(light, .5 * smooth((-.02 - hy) / .05) * smooth((hz + .05) / .1) * (1 - smooth((hz - .16) / .08))); c.lerp(muz, .35 * bell(hx, 0, .05) * smooth((hy - .18) / .05) * front); }
      else c.lerp(light, clamp(under * (o.bib || mask ? 1 : .8)));
      if (o.bib) c.lerp(light, .5 * bell(hy, .25, .016) * bell(ahx, .06, .02) * front);
      if (mask) {
        c.lerp(light, .95 * clamp(bell(hy, .245, .03) * smooth((ahx - .03) / .04) * front + smooth((hz - .22) / .05) * smooth((.15 - hy) / .04) * (1 - bell(hx, 0, .022) * smooth((hy - .1) / .03))));
        c.lerp(mask, clamp(1.15 * bell(hy, .178 - .10 * smooth((ahx - .08) / .12) * .5, .043) * smooth((ahx - .03) / .025) * (1 - smooth((ahx - .215) / .03)) * smooth((hz - .02) / .06)));
        c.lerp(mask, .8 * bell(hx, 0, .018) * smooth((hy - .13) / .04) * front);
      }
      c.multiplyScalar(1 - .34 * bell(hy, .186, .02) * bell(ahx, .09, .04) * front); c.multiplyScalar(1 - .24 * smooth(-hy / .07) * smooth((hz - .1) / .1) * (1 - smooth((hz - .25) / .1)));
    };
  };

  /* ---------------------------------------------------------------- clothes on the skin */
  function clothes(o) {
    const t = o.top, base = lin(t.c), trim = lin(t.trim), seam = base.clone().multiplyScalar(.45), shirt = lin(t.shirt || t.trim), pants = lin(o.pants), pSeam = pants.clone().multiplyScalar(.5), stripe = o.stripe && lin(o.stripe), print = t.print && lin(t.print), tmp = new THREE.Color();
    return v => {
      const ax = Math.abs(v.x), s = v.x < 0 ? -1 : 1, front = smooth((v.z - .01) / .05);
      if (v.y < .112 || ax > .905) return null;
      if (v.y < 1.03 && v.arm < .5) { // trousers: a side stripe or a seam, folds behind the knee, a hem
        const cx = .15 + (1 - v.y) * .07, ang = Math.atan2(v.z, ax - cx), side = Math.abs(ang), hem = 1 - smooth((v.y - .135) / .02), c = tmp.copy(pants).lerp(pSeam, .5 * bell(side, 0, .05) * smooth((ax - .2) / .03) + .5 * hem);
        if (stripe) c.lerp(stripe, (1 - smooth((side - .2) / .05)) * smooth((ax - .17) / .03) * (1 - hem));
        const crease = .003 * Math.sin(v.y * 105 + ang * 3) * bell(v.y, .3, .16);
        return { d: .012 + .007 * hem + crease, c: c.multiplyScalar(1 - .04 * Math.sin(v.y * 700)).clone(), move: v.y < .93 ? trouser(v, lerp(.112, .126, smooth((v.y - .5) / .4)) * (1 + (o.build.leg || 0) * .5), smooth((.93 - v.y) / .1)) : null };
      }
      const sleeveless = t.kind === 'vest' || t.kind === 'robe', neckTop = t.collar ? 1.80 : 1.77; if (v.y > neckTop) return null;
      if (t.kind === 'robe') { // King: an open sleeveless fight robe over the bare spotted chest
        if (v.arm > .45 || ax > .31) return null; const open = .035 + .085 * smooth((v.y - 1.05) / .6); if (front > .5 && ax < open) return null;
        const edge = front * (1 - smooth((ax - open - .022) / .006)), arm = bell(ax, .295, .014) * smooth((v.y - 1.42) / .04), hem = band(v.y, 1.0, 1.045, .005);
        return { d: .02 + .006 * edge + .004 * hem, c: tmp.copy(base).lerp(trim, clamp(edge + arm + hem)).lerp(seam, .3 * bell(ax, .17, .004) * front).multiplyScalar(1 + .1 * Math.sin(v.y * 60 + ax * 30)).clone(), move: v.y < 1.6 ? tube(v, .335, .27, .25, .7, -.005) : null };
      }
      if (sleeveless && v.arm > .5) { // shirt sleeves to the elbow under the vest
        if (ax > .63) return null; return { d: .008 + .006 * smooth((ax - .6) / .02), c: tmp.copy(shirt).multiplyScalar(1 - .05 * Math.sin(ax * 260)).clone(), move: sleeve(v, .1, smooth((v.arm - .5) / .35) * .8) };
      }
      const hem = band(v.y, 1.0, 1.05, .006), cuff = smooth((ax - .845) / .012), opening = (t.open || t.kind === 'vest') ? front * (1 - smooth((ax - .03 - .07 * smooth((v.y - 1.15) / .5)) / .01)) * (v.arm < .3 ? 1 : 0) : 0;
      if (opening > .5) return { d: .005, c: tmp.copy(shirt).multiplyScalar(1 - .05 * Math.sin(v.y * 600)).clone(), move: v.y < 1.6 ? tube(v, .32, .24, .23, .8, -.005) : null };
      const elbow = v.arm > .5 ? bell(ax, .66, .05) : 0, waistC = (1 - v.arm) * bell(v.y, 1.2, .08) * smooth((ax - .1) / .1), wrinkle = Math.sin(ax * 150) * elbow + Math.sin(v.y * 130 + ax * 20) * waistC * .7;
      const c = tmp.copy(base).lerp(seam, clamp(.35 * bell(v.z, -.01, .004) * smooth((ax - .2) / .04) * (1 - v.arm) + .2 * Math.max(0, -wrinkle)));
      if (t.kind === 'track') { // two stripes down the sleeves, a zip, a coloured collar and cuffs
        const up = v.y - 1.62; if (v.arm > .3) c.lerp(trim, band(v.z, -.028, -.006, .003) * smooth(up / .02) + band(v.z, .008, .03, .003) * smooth(up / .02));
        c.lerp(trim, clamp(hem * .0 + cuff + (t.open ? bell(ax, .034 + .07 * smooth((v.y - 1.15) / .5), .006) * front : 0) + band(v.y, 1.735, 1.752, .004)));
      } else if (t.kind === 'hood') { // a pocket seam, cords, a round print on the chest
        c.lerp(seam, .6 * front * (bell(ax, .17 - .05 * smooth((v.y - 1.12) / .1), .005) * band(v.y, 1.08, 1.24, .01) + bell(v.y, 1.24, .004) * (1 - smooth((ax - .12) / .01))));
        if (print) c.lerp(print, front * (1 - smooth((Math.hypot(v.x, (v.y - 1.45)) - .055) / .004)) * (1 - .9 * (1 - smooth((Math.hypot(v.x, v.y - 1.45) - .036) / .004)) * (Math.abs(v.x) < .012 || Math.abs(v.y - 1.45) < .012 ? 1 : 0)));
        c.lerp(seam, .35 * (hem + cuff));
      } else c.lerp(trim, clamp(hem * .6 + bell(ax, .034 + .07 * smooth((v.y - 1.15) / .5), .007) * front));
      return { d: .016 + .006 * hem + .006 * cuff + .0035 * wrinkle, c: c.multiplyScalar(1 - .03 * Math.sin(v.y * 500) * Math.sin(ax * 210)).clone(), move: v.arm > .5 ? sleeve(v, lerp(.106, .076, smooth((ax - .40) / .45)) * (1 + (o.build.arm || 0)), smooth((v.arm - .5) / .35)) : v.y < 1.72 ? tube(v, .325 * (1 + (o.build.torso || 0)), lerp(.26, .225, smooth((v.y - 1.4) / .3)) * (1 + (o.build.depth || 0)), lerp(.24, .2, smooth((v.y - 1.55) / .17)), (1 - v.arm * 2) * smooth((1.74 - v.y) / .05), -.005) : null };
    };
  }

  /* ---------------------------------------------------------------- one character from one row of LOOKS */
  function make(id, o) {
    const def = {
      id, fur: o.fur, light: o.light, stoop: o.stoop || 0, talkGain: .8, headForm: headForm(o),
      *sculptSteps(rig) {
        const g = rig.skin.geometry; reshapeLocal(g, p => bulk(p, o.build)); yield; paint(rig, coat(o)); yield;
        jaw(rig, { lip: hz => .052 - .02 * smooth((hz - .36) / .08) + .006 * bell(hz, .26, .05), from: .17, to: .5, back: .06, hinge: [.07, .04], angle: .17, depth: .012, depthZ: .008, band: .012, throat: .1, lips: new THREE.Color(o.light).lerp(new THREE.Color(o.muzzle || o.dark), o.muzzle ? .75 : .3).getStyle(), inner: new THREE.Color(o.light).lerp(new THREE.Color('#5a2a2a'), .55).getStyle() });
        const grab = {}; for (const k of ['position', 'normal', 'color', 'avatarMuscle', 'avatarMuscleNormal', 'avatarDefinition', 'avatarDefinitionNormal', 'avatarMass']) if (g.attributes[k]) grab[k] = g.attributes[k];
        rig.castRing = grab; rig.castBase = yield* SC.dressSteps(g, clothes(o), { relax: 22 }); use(g, rig.castBase); rig.castWear = 'street';
      },
      face(rig) {
        const head = rig.joints.head, Z = (x, y) => seat(rig, x, y), m = mats(rig), e = o.eyes;
        for (const s of [-1, 1]) eye(rig, s, .092, .192, Z(.092, .192) - .015, { size: e.size, iris: e.iris, yaw: .22, roll: e.tilt * .6, irisSize: .78, pupilW: .4, pupilH: .66, lid: { color: e.lid, open: -.06, low: .06, tilt: e.tilt, edge: '#151214' } });
        const nz = Z(0, .112), N = new Parts(), k = o.nose;
        N.sph(V(0, .112, nz - .017), V(.041 * k, .027 * k, .03), '#16131a'); N.sph(V(0, .125, nz - .012), V(.032 * k, .013, .022), '#221e24');
        for (const sd of [-1, 1]) N.sph(V(sd * .019 * k, .104, nz + .012), V(.01, .007, .008), '#050405', [0, 0, sd * .5]);
        N.sph(V(-.011, .13, nz + .011), V(.011, .006, .005), '#8a8490'); N.ribbon([V(0, .088, nz + .006), V(0, .066, Z(0, .066) + .001)], .006, .006, '#0e0c0e', V(1, 0, 0), 6, 6); // the mouth: one clean dark line from corner to corner, with a small upturn
        { const mouth = [], lipAt = hz => .052 - .02 * smooth((hz - .36) / .08) + .006 * bell(hz, .26, .05); for (let q = -10; q <= 10; q++) { const x = q / 10 * (o.mouth || .098); let y = .05, z = .3; for (let it = 0; it < 4; it++) { z = Z(x, y); y = lipAt(z); } mouth.push(V(x * 1.02, y + (o.smile ?? .012) * smooth((Math.abs(q) - 7) / 3), z + .002)); } N.ribbon(mouth, .0075, .0075, '#1d1214', V(0, 1, 0), 40, 5); }
        head.add(meshOf(N, id + ': nose', m.glossy));
      },
      *finishSteps(rig) {
        const j = rig.joints, m = mats(rig), head = j.head, street = rig.castStreetParts = [], ringOnly = rig.castRingParts = [], q = o.ears;
        rig.castScale = o.scale || 1; rig.bodyFurOff = true; rig.tail.clear();
        const round = u => Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.6))) * (1 + .12 * Math.sin(u * Math.PI));
        for (const s of [-1, 1]) ear(rig, sHead(rig, s * q.x, q.y, -.02), [-.12, s * .32, s * q.roll], { len: q.len, width: q.width, cup: q.cup, thick: .012, outer: q.outer, inner: q.inner, deep: q.deep, rim: q.rim, bend: -.04, spring: 1, notch: id === 'king' && s > 0 ? [.6, .5] : null, ...(q.round ? { shape: round } : {}) }, { colour: new THREE.Color(q.inner).lerp(new THREE.Color(o.light), .5).getStyle(), len: .05, width: .012, every: 2 });
        const shoulder = p => p.y < 1.82 && Math.hypot(p.x, p.z + .02) > .14, col = o.ruff.colour && lin(o.ruff.colour), opt = (n, x) => ({ origin: HEAD0, name: id + ': ' + n, ...x });
        yield; const cheek = tufts(rig, p => { const [hx, hy, hz] = hc(p), ax = Math.abs(hx); return p.y < 1.76 || shoulder(p) ? 0 : smooth((ax - .13) / .05) * band(hy, -.09, .15, .045) * smooth((hz + .1) / .1) * (1 - smooth((hz - .18) / .06)); }, opt('cheek ruff', { count: 1000, len: o.ruff.len, width: .022, lift: .3, droop: .2, seed: 41, flow: p => V(p.x * 1.7, -.6, -.7).normalize() }));
        yield; const neck = tufts(rig, p => { if (p.y > 1.87 || p.y < 1.775 || Math.hypot(p.x, p.z + .02) > .17) return 0; const [hx, , hz] = hc(p); return band(p.y, 1.79, 1.86, .015) * (1 - .6 * smooth((hz - .1) / .08) * bell(hx, 0, .12)); }, opt('neck ruff', { count: 800, len: .075, width: .024, lift: .32, droop: .3, seed: 43, flow: p => V(p.x * .6, -1, p.z * .3 - .2).normalize() }));
        yield; const crown = tufts(rig, p => { const [hx, hy, hz] = hc(p); return p.y > 1.8 && !shoulder(p) ? Math.max(smooth((hy - .2) / .05) * smooth((-hz + .14) / .08), smooth((-hz - .02) / .05) * smooth((hy + .02) / .05)) * (o.crest ? .35 + .65 * bell(hx, 0, .05) : 1) : 0; }, opt('crown fur', { count: o.crest ? 1500 : 900, len: o.crest ? .085 : .036, width: .017, lift: o.crest ? .75 : .2, droop: .1, seed: 47, flow: p => V(p.x * .5, p.z < -.05 ? -.8 : .1, -1).normalize() }));
        if (o.crest) { const a = crown.geometry.attributes.color, c = lin(o.crest); for (let i = 0; i < a.count; i++) a.setXYZ(i, lerp(a.getX(i), c.r, .8), lerp(a.getY(i), c.g, .8), lerp(a.getZ(i), c.b, .8)); }
        if (col) { const a = cheek.geometry.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, lerp(a.getX(i), col.r, .45), lerp(a.getY(i), col.g, .45), lerp(a.getZ(i), col.b, .45)); }
        for (const t of [cheek, neck, crown]) { t.material = m.fur; head.add(t); } for (const t of [cheek, neck]) rig.castSprings.push({ o: t, rest: t.position.clone(), k: t === neck ? .6 : 1, kind: 'ruff' });
        // teeth on the jaw; King keeps one gold one
        const lip = .052 * HS, tipZ = seat(rig, 0, .05) * HS, up = new Parts(), lo = new Parts(); for (const s of [-1, 1]) { up.sph(V(s * .025, lip - .012, tipZ - .03), V(.006, .017, .007), o.tooth && s > 0 ? '#e2b13a' : '#f1ebdc', [.15, 0, s * .1]); lo.sph(V(s * .021, -.004, .006), V(.0055, .015, .0065), '#efe8d8', [-.2, 0, 0]); }
        for (let k = -2; k <= 2; k++) up.sph(V(k * .0078, lip - .008, tipZ - .016 - Math.abs(k) * .003), V(.004, .007, .004), '#f4efe2');
        const ut = meshOf(up, id + ': upper teeth', m.glossy); ut.userData.from = .1; head.add(ut); const hinge = new THREE.Group(); hinge.position.set(0, .07 * HS, .04 * HS); hinge.userData.storyPart = true; head.add(hinge);
        const lw = new THREE.Group(); lw.position.set(0, lip - hinge.position.y - .01, tipZ - .03 - hinge.position.z); hinge.add(lw); const lt = meshOf(lo, id + ': lower teeth', m.glossy), tg = new Parts(); lt.userData.from = .12; lw.add(lt); tg.sph(V(0, .004, -.05), V(.028, .009, .065), '#a8404c'); const tongue = meshOf(tg, id + ': tongue', m.glossy); tongue.userData.from = .2; lw.add(tongue);
        rig.castMouth = { lower: hinge, angle: .17, show: [ut, lt, tongue], talk: .75 };
        // tail: a core in long locks, ringed or with a pale tip
        const T = o.tail, tl = new THREE.Group(); tl.name = id + ': tail'; tl.position.set(0, -.04, -.2); rig.tail.add(tl); const path = [V(0, 0, 0), V(0, -.12 * T.len, -.12), V(.04, -.32 * T.len, -.2), V(.08, -.52 * T.len, -.16)], curve = new THREE.CatmullRomCurve3(path), core = new Parts(), base = lin(T.base), tip = lin(T.tip), ring = T.rings && lin(T.rings);
        core.ribbon(path, .055 * T.fat, .055 * T.fat, T.base, V(1, 0, 0), 20, 10); tl.add(meshOf(core, id + ': tail core', m.parts));
        yield; const roots = [], rr = rnd(9); for (let k = 0; k < 560; k++) { const u = rr(), p = curve.getPoint(u), t = curve.getTangent(u), side = V(1, 0, 0).addScaledVector(t, -t.x).normalize(), n = side.applyAxisAngle(t, rr() * Math.PI * 2); roots.push({ p: p.addScaledVector(n, .026 * T.fat * (.6 + .8 * Math.sin(Math.PI * Math.min(1, u * .8 + .15)))), n, colour: (u > .78 ? tip : ring && Math.floor(u * 9) % 2 ? ring : base).clone(), len: 1 - .25 * u, flow: t.clone() }); }
        tl.add(locksAt(roots, { len: .1 * Math.sqrt(T.fat), width: .03, lift: .28, droop: .05, material: m.fur, flow: () => V(0, -1, 0), name: id + ': tail fur' })); rig.castSprings.push({ o: tl, rest: tl.quaternion.clone(), k: 1, kind: 'tail' });
        // the ring look first (own kit parts recoloured), then the street clothes over it
        const kit = SC.kitParts(rig), gc = new THREE.Color(o.gloves); for (const mesh of [rig.gloveMeshes?.L, rig.gloveMeshes?.R]) if (mesh?.material?.color) mesh.material.color.copy(gc);
        yield; if (rig.shorts?.geometry) { reshapeLocal(rig.shorts.geometry, p => bulk(p, o.build)); rig.shorts.material.color.copy(lin(o.trunks)); }
        for (const list of [kit.gloves, kit.shorts, kit.boots, kit.trim]) for (const x of list) if (x && !ringOnly.includes(x)) ringOnly.push(x); for (const x of kit.fur) x.visible = false;
        const before = new Set(); rig.root.traverse(x => before.add(x)); yield; details(rig, o, m); yield; SC.bareHands(rig, o.socks || o.fur, '#2a1a12', { species: 'wolf', fur: o.socks || o.fur, k: 1, cuff: o.socks || o.fur }); shoes(rig, { ...o.shoe, scale: 1.02 });
        rig.root.traverse(x => { if (!before.has(x) && x.isMesh && x.parent && before.has(x.parent) || !before.has(x) && x.isGroup && before.has(x.parent)) street.push(x); }); before.clear(); // sizeTo below would keep the whole list
        // A smaller character is the same rig drawn smaller. The skin shader blends bones by rotation and position only, so the size has to
        // reach the skin through its bind matrix; the bones carry it through the root's scale (dream-scenes.js).
        // the bone matrices stay rigid too (inverse bind taken at the small size): the shader blends dual quaternions with plain skinning at the armpit
        let sized = 1; rig.sizeTo = k => { const by = k / sized; if (by === 1) return; sized = k; const S = new THREE.Matrix4().makeScale(by, by, by), I = new THREE.Matrix4().makeScale(1 / by, 1 / by, 1 / by), seen = new Set(); rig.root.traverse(s => { if (!s.isSkinnedMesh) return; s.bindMatrix.premultiply(S); if (!seen.has(s.skeleton)) { seen.add(s.skeleton); s.skeleton.boneInverses.forEach(m => m.multiply(I)); } }); };
        install(rig); look(rig, 'street');
      }
    };
    return def;
  }
  /** What each one wears on top of the painted cloth: hood, collar, whistle, chain, cap, headband, satchel. */
  function details(rig, o, m) {
    const j = rig.joints, L = p => p.clone().sub(CHEST0), B = (x, y, back) => seat(rig, x, y, false, .02, back), t = o.top, base = lin(t.c), trim = lin(t.trim);
    if (t.kind === 'hood') shell(rig, p => { const ax = Math.abs(p.x), r = Math.hypot(p.x, p.z + .02); if (p.y < 1.62 || p.y > 1.79 || ax > .2 || (p.z > .03 && p.y < 1.73 - ax * .3)) return null; const back = smooth((-p.z + .03) / .08); return { d: .014 + .05 * back * band(p.y, 1.66, 1.76, .04) + .012 * smooth((p.y - 1.74) / .03), c: base.clone().multiplyScalar(.82 + .18 * smooth((r - .1) / .06)) }; }, { name: 'Hood down', roughness: .95 });
    if (t.kind === 'track') shell(rig, p => { const ax = Math.abs(p.x); if (p.y < 1.735 || p.y > 1.80 || ax > .17 || (t.open && p.z > .03 && ax < .055)) return null; return { d: .014 + .016 * smooth((p.y - 1.75) / .03), c: base.clone().lerp(trim, band(p.y, 1.785, 1.81, .004)) }; }, { name: 'Track collar', roughness: .8 });
    if (t.kind === 'hood' || t.kind === 'track' && !t.open) { // hood cords or the zip
      const C = new Parts(), at = (x, y) => L(V(x, y, B(x, y) + .021)), row = (x, a, b, w, flat) => C.ribbon([0, 1, 2, 3, 4, 5].map(k => at(x, lerp(a, b, k / 5))), w, flat, t.trim, V(1, 0, 0), 16, 6);
      if (t.kind === 'hood') for (const s of [-1, 1]) { row(s * .042, 1.715, 1.5, .009, .009); C.sph(at(s * .042, 1.495), V(.0075, .014, .0075), t.trim); } else { row(0, 1.735, 1.04, .013, .006); C.box(at(0, 1.725).add(V(0, 0, .006)), V(.014, .03, .008), o.whistle || t.trim); }
      const cord = meshOf(C, 'Cords and zip', m.parts); j.chest.add(cord);
    }
    if (o.whistle) { const W = new Parts(), z = y => B(0, y) + .022; W.ribbon([V(-.1, 1.76, B(.1, 1.75) + .014), V(-.055, 1.62, B(.055, 1.62) + .018), V(0, 1.5, z(1.5)), V(.055, 1.62, B(.055, 1.62) + .018), V(.1, 1.76, B(.1, 1.75) + .014)].map(L), .006, .003, '#d8dde4', V(0, 0, 1), 30, 6); W.sph(L(V(0, 1.475, z(1.475) + .008)), V(.017, .015, .013), o.whistle); W.box(L(V(.02, 1.483, z(1.48) + .008)), V(.024, .01, .012), o.whistle); j.chest.add(meshOf(W, 'Whistle on a cord', m.glossy)); }
    if (o.chain) { const C = new Parts(), pts = [V(-.115, 1.76, -.05), V(-.12, 1.72, B(.12, 1.72) + .012), V(-.075, 1.58, B(.075, 1.58) + .014), V(0, 1.5, B(0, 1.5) + .016), V(.075, 1.58, B(.075, 1.58) + .014), V(.12, 1.72, B(.12, 1.72) + .012), V(.115, 1.76, -.05)].map(L), cv = new THREE.CatmullRomCurve3(pts); C.ribbon(cv.getPoints(40), .013, .010, '#e0b23a', V(0, 0, 1), 60, 6); for (let k = 1; k < 12; k++) C.sph(cv.getPoint(k / 12), V(.0095, .0095, .007), '#eec456'); const med = L(V(0, 1.465, B(0, 1.465) + .02)); C.cyl(med, V(.036, .01, .036), '#e8bf4c', [Math.PI / 2, 0, 0]); for (const s of [-1, 0, 1]) C.sph(med.clone().add(V(s * .014, .012 - Math.abs(s) * .004, .008)), V(.0045, .011, .003), '#8d6413'); j.chest.add(meshOf(C, 'Gold chain and crown', m.glossy)); }
    if (o.earring) { const E = new Parts(), p = sHead(rig, -.2, .3, -.03); E.tor(p.add(V(-.03, .03, .01)), V(.017, .017, .017), '#e8bf4c', [0, .5, 0]); j.head.add(meshOf(E, 'Gold earring', m.glossy)); }
    if (o.cap) { const C = new Parts(); C.sph(V(0, .285, -.005), V(.165, .085, .172), o.cap); C.sph(V(0, .262, -.0), V(.172, .03, .18), o.cap); C.sph(V(0, .262, .165), V(.115, .012, .085), o.cap, [.18, 0, 0]); j.head.add(meshOf(C, 'Flat cap', m.parts)); }
    if (o.band) shell(rig, (p, n, h) => h[1] > .232 && h[1] < .282 && p.y > 1.9 ? { d: .012, c: lin(o.band) } : null, { name: 'Headband', roughness: .9 });
    if (o.satchel) { const S = new Parts(), z = (x, y) => B(x, y) + .02; S.ribbon([V(.13, 1.7, B(.13, 1.7) + .02), V(.04, 1.5, z(.04, 1.5)), V(-.08, 1.3, z(-.08, 1.3)), V(-.2, 1.1, B(-.2, 1.1) + .01)].map(L), .022, .004, o.satchel, V(0, 0, 1), 20, 6); S.box(L(V(-.27, 1.0, .02)), V(.05, .16, .2), o.satchel); S.box(L(V(-.298, 1.03, .02)), V(.012, .09, .2), '#8f5b33'); S.sph(L(V(-.306, .99, .02)), V(.006, .012, .012), '#d9b04a'); j.chest.add(meshOf(S, 'Delivery satchel', m.parts)); }
  }
  /** 'street': clothes, bare paws, shoes. 'ring': bare chest, trunks, boots and gloves. */
  function look(rig, mode) {
    if (!rig?.castRing) return false; const g = rig.skin.geometry, ring = mode === 'ring'; use(g, ring ? rig.castRing : rig.castBase);
    rig.root.traverse(o => { if (o.name === 'Hood down' || o.name === 'Track collar') o.visible = !ring; });
    for (const o of rig.castStreetParts) o.visible = !ring; for (const o of rig.castRingParts) o.visible = ring; rig.castWear = mode; SC.shelve(ring ? rig.castBase : rig.castRing, ring ? rig.castRing : rig.castBase); return true;
  }

  const NAMES = { vix: { en: 'Vix', he: 'ויקס', ru: 'Викс' }, nico: { en: 'Nico', he: 'ניקו', ru: 'Нико' }, king: { en: 'King Hyena', he: 'מלך הצבועים', ru: 'Король гиен' }, hyena: { en: 'Hyena', he: 'צבוע', ru: 'Гиена' }, raccoon: { en: 'Raccoon', he: 'דביבון', ru: 'Енот' }, dash: { en: 'Dash', he: 'דאש', ru: 'Дэш' } };
  const ids = Object.keys(LOOKS);
  for (const id of ids) { SC.defs[id] = make(id, LOOKS[id]); if (!SC.ids.includes(id)) SC.ids.push(id); SC.names[id] = NAMES[id]; }
  /** His own gloves and trunks in the bout. The fight dresses every opponent in the colours noted as his own (game-presentation.js), so note them. */
  function kitColours(c, o) {
    const d = window.GamePresentation?.materials?.(c); if (!d) return; const put = (list, hex) => { for (const m of list || []) { const v = lin(hex); m.color.copy(v); d.base.set(m, v); } };
    put(d.slots.gloves, o.gloves); put(d.slots.shorts, o.trunks);
  }
  const base = SC.asOpponent;
  SC.asOpponent = (engine, id, options) => { const restore = base(engine, id, options); if (!LOOKS[id]) return restore; const c = SC.rig(id, engine); look(c, options?.street ? 'street' : 'ring'); kitColours(c, LOOKS[id]); return () => { restore(); look(c, 'street'); }; };
  SC.league = { ids, look, looks: LOOKS, standIns: true };
})();
