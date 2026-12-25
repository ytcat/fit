/* Sets and props of the Chapter 2 films (league-core.js): the City Sports Hall seen from the walk-in carpet ('dream_hall'), Market Row at dusk
 * ('dream_market_dusk') and everything the characters hold or break: the league form, the poster, the new kit, Nico's skateboard, the stolen
 * gloves, Fang's pay slip, King Hyena's crate. A film asks for them with finaleStage: 'league' and league: { ... }:
 *   poster: true                         the league poster on the gym wall            kit: true     the open kit box on Otto's counter
 *   label: like slip, one of Nico's parcel labels; reveal: [from, to] the gold stroke lights up under the lamp
 *   form | slip | board | gloves: [{ t, at: 'none' | 'wall' | 'pinned' | 'hand' | 'worn' | 'ground', who?, xz? }]
 *   inset: [[from, to, 'form' | 'slip', up?, distance?]] a close look at the paper in the hand        crowd: true   people round the street circle
 *   crate: t                             it stands beside the King and breaks at t    laugh: [[from, to]], laughs: actor id
 * The same hooks as the Chapter 1 finale (before, frame, reach, lens, dispose). World: metres, y up. */
(() => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); }, ease = (a, b, t) => smooth((t - a) / (b - a)), Form = () => window.LeagueForm;
  const HALL_Y = .31, KEY = { dream_market: [.75, 0xfff0dc], dream_market_dusk: [1.0, 0xffdcb4], dream_gym: [.45, 0xffeedd], dream_gym_evening: [1.0, 0xffd9ae], dream_shop: [.8, 0xffe2bd], dream_hall: [.4, 0xffffff] }; // [strength, colour]

  function register() {
    const Sets = window.StorySets; if (!Sets || Sets.ids().includes('dream_hall')) return;
    const market = Sets.get?.('dream_market');
    if (market) Sets.register('dream_market_dusk', c => { const f = market(c); c.objects.tune = (scene, set) => { scene.fog = new THREE.Fog(0x3a3350, 26, 130); scene.background = new THREE.Color('#4a3f63'); lanterns(set, c); }; return { ...f, time: 'evening' }; });
    if (window.ArenaSets?.has?.('regional')) Sets.register('dream_hall', c => {
      const lang = ['en', 'he', 'ru'].includes(window.app?.lang) ? window.app.lang : 'en', made = window.ArenaSets.build('regional', lang, { en: 'City Sports Hall', he: 'אולם הספורט העירוני', ru: 'Городской спортзал' }, {});
      made.group.position.y = HALL_Y; c.group.add(made.group); c.disposables.push({ dispose: () => made.dispose() });
      const { box, cyl, S, P } = c, R = 2.55, top = .95; // the ring at the end of the carpet
      box(S, 0, 0, 0, R * 2 + .5, top - .06, R * 2 + .5, '#e3e0d8'); box(S, 0, top - .06, 0, R * 2 + .56, .06, R * 2 + .56, '#3a6a9a'); box(S, R + .27, .3, 0, .02, .3, R * 2, '#a3262a');
      for (const [a, b, col] of [[-1, -1, '#b8322e'], [1, 1, '#2b57b0'], [-1, 1, '#f0f0f0'], [1, -1, '#f0f0f0']]) { cyl(S, a * R, top, b * R, .07, 1.45, '#c8ccd2', P.cyl8); box(S, a * (R - .1), top + .3, b * (R - .1), .2, 1.05, .2, col); }
      for (const [k, y] of [.5, .85, 1.2].entries()) for (const s of [-1, 1]) { const col = k === 1 ? '#f0f0f0' : '#d92b2b'; box(S, 0, top + y, s * (R - .1), R * 2 - .2, .035, .035, col); box(S, s * (R - .1), top + y, 0, .035, .035, R * 2 - .2, col); }
      for (let k = 0; k < 3; k++) box(S, R + .42 + (2 - k) * .28, 0, -.9, .28, (k + 1) * .3, .9, '#5b4a3a');
      const people = made.sectors.flatMap(s => s.crowd), mats = [...new Set(made.group.children.flatMap(g => g.children).concat(made.group.children).filter(m => m.userData?.dockCrew).map(m => m.material))]; let cheer = .4; const t0 = performance.now();
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(.01, .01), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); tick.frustumCulled = false; tick.onBeforeRender = () => { const t = (performance.now() - t0) / 1000; people.forEach((m, j) => { m.position.y = (.008 + .02 * cheer) * Math.sin(t * (2 + 2 * cheer) + j * 2.4); }); for (const m of mats) { m.uniforms.time.value = t; m.uniforms.cheer.value = cheer; } }; c.add(tick, false, false);
      c.objects.crowdCheer = v => { cheer = v; };
      c.objects.tune = (scene, set) => { const Lt = made.mood.lights; scene.fog = new THREE.Fog(made.mood.background, 26, 70); scene.background = new THREE.Color(made.mood.background); set.group.traverse(o => { if (o.isHemisphereLight) { o.color.setHex(Lt.hemi[0]); o.intensity = .72; o.groundColor.setHex(Lt.hemi[2]); } else if (o.isAmbientLight) o.intensity = .16; }); if (set.sun) { set.sun.color.setHex(0xfff2df); set.sun.intensity = .8; }
        const key = new THREE.SpotLight(0xffffff, 1.5, 16, .62, .5, 1.2); key.position.set(1.5, 6.6, 0); key.target.position.set(0, 1, 0); const walk = new THREE.SpotLight(0xffe7c4, 1.5, 12, .7, .6, 1.3); walk.position.set(10.8, 5.6, 1.6); walk.target.position.set(7.8, 1, 0); set.group.add(key, key.target, walk, walk.target); };
      return { x: 7.8, z: 0, r: 9 };
    });
  }
  /** Strings of warm bulbs over the row and pools of light under the awnings. */
  function lanterns(set, c) {
    const bulbs = [], cable = new THREE.LineBasicMaterial({ color: 0x1c1a20 }), glow = new THREE.MeshBasicMaterial({ color: 0xffd58a }), geo = new THREE.SphereGeometry(.055, 8, 6), M = new THREE.Matrix4(); c.disposables.push(cable, glow, geo);
    for (const [x0, z0, x1, z1] of [[-9, -3.4, -3, 5.2], [-3, 5.2, 3.4, -3.4], [3.4, -3.4, 9.5, 5.2]]) { const pts = []; for (let k = 0; k <= 14; k++) { const u = k / 14, y = 3.75 - 1.7 * u * (1 - u); pts.push(V(x0 + (x1 - x0) * u, y, z0 + (z1 - z0) * u)); if (k % 2) bulbs.push(pts[k]); } const g = new THREE.BufferGeometry().setFromPoints(pts); set.group.add(new THREE.Line(g, cable)); c.disposables.push(g); }
    const im = new THREE.InstancedMesh(geo, glow, bulbs.length); bulbs.forEach((p, i) => im.setMatrixAt(i, M.makeTranslation(p.x, p.y - .07, p.z))); im.frustumCulled = false; set.group.add(im);
    for (const [x, z, p] of [[-.6, 1.6, 1.75], [3.4, .6, 1.1], [-4.4, .8, .9]]) { const l = new THREE.PointLight(0xffc58a, p, 10, 1.4); l.position.set(x, 3.1, z); set.group.add(l); }
  }

  function create({ scene, rigs, set, def }) {
    const o = def.league || {}, group = new THREE.Group(), trash = []; group.name = 'League props'; scene.add(group);
    const keep = x => { trash.push(x); return x; }, mat = (color, roughness = .7, metalness = 0) => keep(new THREE.MeshStandardMaterial({ color, roughness, metalness })), mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(keep(g), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; parent.add(q); return q; };
    const canvasPlane = (w, h, px, draw, side) => { const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.round(px * h / w); draw(cv); const tex = keep(new THREE.CanvasTexture(cv)); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4; const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), keep(new THREE.MeshStandardMaterial({ map: tex, roughness: .9, side: side || THREE.FrontSide }))); m.castShadow = true; return m; };
    const at = (keys, t) => { let k = null; for (const q of keys || []) if (q.t <= t + 1e-6) k = q; return k; }, joint = (id, s = 'R') => rigs[id]?.joints['hand' + s];
    const who = window.ringfighterGame?.store?.current?.()?.name || '', state = Form()?.state(window.ringfighterGame?.store?.game?.()) || { stamps: [false, false, false], signed: false };
    /* paper: a front with the drawing, a plain back, a slight curl */
    function paper(w, h, px, draw) { const g = new THREE.Group(), front = canvasPlane(w, h, px, draw), back = new THREE.Mesh(front.geometry, mat('#e9dfc6', .95)); back.rotation.y = Math.PI; back.position.z = -.0015; const P = front.geometry.attributes.position; g.add(front, back); g.visible = false; group.add(g); return g; }
    const items = {};
    if (o.poster) { const p = canvasPlane(.86, 1.075, 512, cv => Form()?.poster(cv)); p.position.set(-1.9, 1.86, -7.415); group.add(p); const f = mesh(new THREE.BoxGeometry(.93, 1.145, .035), mat('#2a2f38', .5), group, -1.9, 1.86, -7.44); f.castShadow = false; }
    // signed: true, or the moment it gets signed; until then the sheet in the film has an empty corner line (thumb: somebody's thumb lies on the line above it)
    const late = typeof o.signed === 'number', drawForm = (cv, signed) => Form()?.paint(cv, { stamps: o.stamps ? [0, 1, 2].map(i => i < o.stamps) : state.stamps, signed }, { name: who, thumb: late && !signed }); let formSigned = !late && !!(o.signed || state.signed);
    if (o.form) items.form = paper(.30, .422, 540, cv => drawForm(cv, formSigned));
    if (o.slip) items.slip = paper(.15, .10, 420, cv => Form()?.slip(cv));
    const LABEL = { shown: '357', gold: ['', '', 'a'] }, drawLabel = (cv, k) => window.League?.paintLabel(cv, LABEL, { x: 90 + 370 * k, y: 120 + 20 * k, reveal: Math.max(0, k * 1.6 - .6), n: 4, count: 6 }); let shine = -1;
    if (o.label) { items.label = paper(.17, .0935, 600, cv => drawLabel(cv, 0)); const m = items.label.children[0].material; m.emissive.set('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = .42; } // it is held under a lamp
    if (o.board) { const g = items.board = new THREE.Group(), deck = mat('#d2543a', .55), grip = mat('#23262c', .95), w = mat('#f2e7cf', .5); mesh(new THREE.BoxGeometry(.19, .018, .52), deck, g); mesh(new THREE.BoxGeometry(.185, .004, .52), grip, g, 0, .011, 0); for (const s of [-1, 1]) { const e = mesh(new THREE.CylinderGeometry(.095, .095, .018, 18), deck, g, 0, .012, s * .27); e.rotation.x = -s * .28; for (const q of [-1, 1]) mesh(new THREE.CylinderGeometry(.027, .027, .03, 14), w, g, q * .07, -.04, s * .17).rotation.z = Math.PI / 2; mesh(new THREE.BoxGeometry(.11, .02, .05), mat('#8a9099', .35, .6), g, 0, -.022, s * .17); } for (const up of [0, 1]) { const n = canvasPlane(.18, .1, 360, cv => { const x = cv.getContext('2d'); x.fillStyle = '#fff3d6'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#23262c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 150px system-ui, sans-serif'; x.fillText(({ en: 'NICO', he: 'ניקו', ru: 'НИКО' })[window.app?.lang] || 'NICO', cv.width / 2, cv.height / 2 + 6, cv.width * .92); }); /* his name in big letters, on both sides, above the hand that carries it */ n.castShadow = false; n.rotation.set(up ? -Math.PI / 2 : Math.PI / 2, 0, Math.PI); n.position.set(0, up ? .0145 : -.0105, .16); g.add(n); } group.add(g); }
    const glove = (parent, color) => { const g = new THREE.Group(), m = mat(color, .42), c = mat('#d3a62c', .4), T = mat('#f3ead8', .8); mesh(new THREE.SphereGeometry(1, 18, 12), m, g, 0, -.095, .012).scale.set(.082, .1, .074); mesh(new THREE.SphereGeometry(1, 14, 10), m, g, 0, -.05, .05).scale.set(.07, .055, .05); mesh(new THREE.SphereGeometry(1, 12, 8), m, g, .066, -.07, .028).scale.set(.03, .058, .034); mesh(new THREE.CylinderGeometry(.056, .062, .085, 18), m, g, 0, .025, 0); mesh(new THREE.CylinderGeometry(.0645, .0645, .022, 18), c, g, 0, .03, 0); mesh(new THREE.CylinderGeometry(.05, .05, .087, 14), T, g, 0, .027, 0); parent.add(g); return g; };
    if (o.parcel) { // brown paper, string and Otto's label: 214
      const g = items.parcel = new THREE.Group(), wrap = mat('#b98a55', .92), cord = mat('#f0e4c8', .9); mesh(new THREE.BoxGeometry(.34, .2, .24), wrap, g); mesh(new THREE.BoxGeometry(.346, .206, .014), cord, g); mesh(new THREE.BoxGeometry(.014, .206, .246), cord, g, .07); const label = canvasPlane(.13, .08, 260, cv => { const c = cv.getContext('2d'); c.fillStyle = '#f5eeda'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#24303f'; c.font = `800 ${Math.round(cv.height * .6)}px ui-monospace, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('214', cv.width / 2, cv.height * .54); }); label.position.set(-.065, 0, .1215); g.add(label); g.visible = false; group.add(g);
    }
    if (o.medal) { // Mrs. Hazel's bronze medal, with the dent on its edge
      const g = items.medal = new THREE.Group(), bronze = mat('#d8924a', .42, .12), rim = new THREE.Shape(); bronze.emissive = new THREE.Color('#5a3410'); for (let i = 0; i <= 36; i++) { const a = i / 36 * Math.PI * 2, d = .034 - .008 * Math.exp(-Math.pow((a - 1.95) / .2, 2)); rim[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); }
      mesh(new THREE.ExtrudeGeometry(rim, { depth: .006, bevelEnabled: false }), bronze, g, 0, -.075, 0); mesh(new THREE.TorusGeometry(.021, .0022, 6, 24), mat('#9a5c26', .5, .1), g, 0, -.075, .006); for (const k of [-1, 1]) mesh(new THREE.BoxGeometry(.012, .05, .003), mat('#8e2f2a', .8), g, k * .008, -.022, 0).rotation.z = k * .3; g.visible = false; group.add(g);
    }
    const handsBack = [];
    if (o.gloves) { // on somebody's hands: that boxer's own fitted gloves in the league's navy; carried: two loose ones
      const worn = o.gloves.find(k => k.at === 'worn'), rg = worn && rigs[worn.who], own = rg?.castRingParts;
      if (own && o.gloves.every(k => k.at === 'worn')) { for (const s of 'LR') for (const m of rg.joints['hand' + s].children) { const show = own.includes(m); handsBack.push([m, m.visible]); m.visible = show; } for (const s of 'LR') { const c = rg.gloveMeshes?.[s]?.material?.color; if (c) { const was = c.clone(); handsBack.push([{ set visible(v) { c.copy(was); } }, 0]); } } for (const s of 'LR') rg.gloveMeshes?.[s]?.material?.color?.set('#1a2c58'); }
      else items.gloves = [glove(group, '#1a2c58'), glove(group, '#1a2c58')];
    }
    if (o.kit) { // the open box on Otto's counter
      const g = items.kit = new THREE.Group(), card = mat('#8c5a33', .9), tissue = mat('#f3ead8', .95), navy = mat('#1a2c58', .6), gold = mat('#d3a62c', .4); mesh(new THREE.BoxGeometry(.62, .02, .42), card, g, 0, .01, 0); for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(.62, .11, .015), card, g, 0, .06, s * .2); mesh(new THREE.BoxGeometry(.015, .11, .42), card, g, s * .3, .06, 0); } mesh(new THREE.BoxGeometry(.57, .05, .37), tissue, g, 0, .045, 0);
      const a = glove(g, '#1a2c58'), b = glove(g, '#1a2c58'); a.position.set(-.2, .16, .1); a.rotation.set(1.35, 0, .3); b.position.set(-.07, .16, .09); b.rotation.set(1.35, 0, -.2); a.scale.setScalar(1.15); b.scale.setScalar(1.15); mesh(new THREE.BoxGeometry(.24, .05, .17), navy, g, .15, .1, .08); mesh(new THREE.BoxGeometry(.245, .02, .035), gold, g, .15, .12, .15); { const buckle = mesh(new THREE.TorusGeometry(.055, .013, 8, 24), gold, g, .15, .135, .07); buckle.rotation.x = Math.PI / 2; buckle.scale.x = 1.35; } for (const k of [0, 1]) { const y = .11, z = -.05 - k * .085; mesh(new THREE.SphereGeometry(1, 16, 10), navy, g, .2, y, z).scale.set(.095, .036, .038); mesh(new THREE.CylinderGeometry(.036, .04, .16, 14), navy, g, .06, y + .004, z).rotation.z = Math.PI / 2; mesh(new THREE.BoxGeometry(.2, .012, .074), tissue, g, .18, y - .034, z); mesh(new THREE.CylinderGeometry(.038, .038, .02, 14), gold, g, -.01, y + .004, z).rotation.z = Math.PI / 2; } const p = o.kitAt || [41.35, 1.02, -1.42]; g.position.set(...p); g.rotation.y = .12; group.add(g);
    }
    let bits = null, broke = false, laughed = -1;
    if (o.crate != null) { const g = items.crate = new THREE.Group(), wood = mat('#a4743f', .85), dark = mat('#7a5128', .9); bits = []; for (let k = 0; k < 14; k++) { const top = k >= 10, side = k % 4, i = (k >> 2) % 3, b = mesh(top ? new THREE.BoxGeometry(.5, .025, .11) : new THREE.BoxGeometry(side % 2 ? .025 : .5, .14, side % 2 ? .5 : .025), k % 3 ? wood : dark, g); if (top) b.position.set(0, .5, -.19 + (k - 10) * .125); else b.position.set([0, .25, 0, -.25][side], .09 + i * .165, [.25, 0, -.25, 0][side]); bits.push({ b, p: b.position.clone(), v: V((Math.sin(k * 7.3)) * 1.6, 1.4 + 1.5 * Math.abs(Math.sin(k * 3.1)), Math.cos(k * 5.7) * 1.6 + .4), r: V(Math.sin(k * 2.1), Math.cos(k * 4.3), Math.sin(k * 9.2)).multiplyScalar(7) }); } g.position.set(1.42, .45, -.32); const barrel = items.crateBase = mesh(new THREE.CylinderGeometry(.27, .25, .45, 18), mat('#5f4326', .85), group, 1.42, .225, -.32); barrel.castShadow = true; g.scale.setScalar(.92); group.add(g); }
    let people = null; if (o.crowd && window.ArenaSets?.people) { try { people = window.ArenaSets.people({ round: true, inner: 3.0, rows: 2, step: .6, spacing: .66, thin: .18, seed: 31, g: 0, skip: (x, z) => z > .9 || z < -2.05 || (x > 1.4 && z > -1.1), lights: [{ x: 0, y: 4, z: .5, c: [1, .8, .52], power: .62, r: 8, wrap: .4 }] }); people.group.position.set(.2, 0, -.35); group.add(people.group); } catch (x) { console.warn('street circle', x); people = null; } }

    /* A soft lamp beside the lens, as on a film set: whoever the shot looks at has a readable face, also in the shade of a market street. */
    const [power, tint] = o.key || KEY[def.set + (def.evening ? '_evening' : '')] || [.5, 0xffeedd], key = new THREE.SpotLight(tint, power, 9, .5, 1, .6); key.name = 'League key light'; group.add(key, key.target);
    const q = new THREE.Quaternion(), wp = V(), n = V(), Y = V(0, 1, 0), basis = new THREE.Matrix4(), ax = V(), ay = V();
    /** Lays a sheet in somebody's hand: it leans back, faces halfway between its reader and the open side of the set, thumb on the lower edge. */
    function inHand(p, id, w, h, side = 'R') {
      const j = joint(id, side), rig = rigs[id]; if (!j) return; j.getWorldPosition(wp); const yaw = rig.root.rotation.y, face = V(Math.sin(yaw), 0, Math.cos(yaw)); n.copy(face).multiplyScalar(-1).addScaledVector(Y, 1.05).normalize();
      ay.copy(face).addScaledVector(n, -face.dot(n)).normalize(); ax.crossVectors(ay, n).normalize(); basis.makeBasis(ax, ay, n); p.quaternion.setFromRotationMatrix(basis); p.position.copy(wp).addScaledVector(ay, h * .42 + .05).addScaledVector(n, .02).addScaledVector(ax, side === 'R' ? w * .2 : -w * .2); p.visible = rig.root.visible;
    }
    function place(name, t) {
      const it = items[name], k = at(o[name], t); if (!it) return; const list = Array.isArray(it) ? it : [it]; if (!k || k.at === 'none') { for (const m of list) m.visible = false; return; }
      if (name === 'form' || name === 'slip' || name === 'label') { const sz = name === 'form' ? [.30, .422] : name === 'slip' ? [.15, .10] : [.17, .0935]; if (k.at === 'hand') inHand(it, k.who, ...sz); else { it.visible = true; if (k.at === 'wall') { it.position.set(-1.28, 1.52, -7.415); it.rotation.set(0, 0, -.03); } else if (k.at === 'pinned') { it.position.set(-1.24, 2.62, -7.36); it.rotation.set(0, 0, .035); } else { const u = ease(k.t, k.t + .7, t); it.position.set(k.xz[0] + .25 * (1 - u), .02 + 1.1 * (1 - u), k.xz[1]); it.rotation.set(-Math.PI / 2 + (1 - u) * 1.2, 0, .5 + (1 - u) * 2); } } }
      else if (name === 'parcel') { const j = joint(k.who, 'R'), rg = rigs[k.who]; it.visible = !!j && rg.root.visible; if (j) { j.getWorldPosition(wp); const a = rg.root.rotation.y; it.position.copy(wp).add(V(Math.sin(a) * .1 + Math.cos(a) * .1, .09, Math.cos(a) * .1 - Math.sin(a) * .1)); it.rotation.set(0, a, 0); } }
      else if (name === 'medal') { const j = joint(k.who, 'R'), rg = rigs[k.who]; it.visible = !!j && rg.root.visible; if (j) { j.getWorldPosition(wp); const a = rg.root.rotation.y; it.position.copy(wp).add(V(Math.sin(a) * .055, -.05, Math.cos(a) * .055)); it.rotation.set(0, a, .06 * Math.sin(t * 2.4)); } }
      else if (name === 'board') { const j = joint(k.who, 'R'), r = rigs[k.who]; it.visible = !!j && r.root.visible; if (j) { j.getWorldPosition(wp); /* carried upright at the side, wheels out */ const a = r.root.rotation.y, side = (wp.x - r.root.position.x) * Math.cos(a) - (wp.z - r.root.position.z) * Math.sin(a) >= 0 ? 1 : -1; it.position.copy(wp).add(V(Math.cos(a) * side * .09 + Math.sin(a) * .03, -.1, -Math.sin(a) * side * .09 + Math.cos(a) * .03)); it.rotation.set(-Math.PI / 2 + .16, a, side * Math.PI / 2, 'YXZ'); } }
      else if (name === 'gloves') it.forEach((g, i) => { const s = k.at === 'worn' ? 'LR'[i] : 'R', j = joint(k.who, s), r = rigs[k.who]; g.visible = !!j && r.root.visible; if (!j) return; j.getWorldPosition(wp); j.getWorldQuaternion(q); if (k.at === 'worn') { g.position.copy(wp); g.quaternion.copy(q); g.scale.setScalar(1.12); } else { g.position.copy(wp).add(V(i ? .07 : -.05, -.17 - i * .03, i * .05)); g.rotation.set(.1, r.root.rotation.y + i, i ? .25 : -.2); } });
    }
    const laughing = t => { for (const [a, b] of o.laugh || []) if (t >= a && t < b) return ease(a, a + .12, t) * (1 - ease(b - .2, b, t)); return 0; };
    function frame(t, dt) {
      if (late && items.form && t >= o.signed !== formSigned) { formSigned = t >= o.signed; const map = items.form.children[0].material.map; drawForm(map.image, formSigned); map.needsUpdate = true; }
      if (o.reveal && items.label) { const k = Math.round(ease(o.reveal[0], o.reveal[1], t) * 24) / 24; if (k !== shine) { shine = k; const map = items.label.children[0].material.map; drawLabel(map.image, k); map.needsUpdate = true; } }
      for (const k of ['form', 'slip', 'label', 'board', 'gloves', 'medal', 'parcel']) place(k, t);
      const id = o.laughs || 'king', l = laughing(t), rig = rigs[id];
      if (l > 0 && rig) { const beat = Math.abs(Math.sin((t - o.laugh[0][0]) * 9.2)); window.StoryCast?.talk?.(rig, l * (.35 + .65 * beat)); rig.root.position.y = .012 * l * beat; const i = (o.laugh || []).findIndex(([a, b]) => t >= a && t < b); if (i !== laughed) { laughed = i; Form()?.sound.laugh({ dry: id !== 'king' }); } }
      if (bits) { const u = t - o.crate; if (u < 0) broke = false; else if (!broke) { broke = true; if (u < .4) Form()?.sound.crate(); } for (const { b, p, v, r } of bits) { if (u <= 0) { b.position.copy(p); b.rotation.set(0, 0, 0); continue; } const fall = Math.min(u, 1.05), y = p.y + v.y * fall - 4.9 * fall * fall; b.position.set(p.x + v.x * fall, Math.max(-.46, y), p.z + v.z * fall); const w = y <= -.46 ? Math.min(fall, .7) : fall; b.rotation.set(r.x * w, r.y * w, r.z * w); } }
      people?.sway?.(performance.now() / 1000);
      if (o.cheer) set?.objects?.crowdCheer?.(1.2);
    }
    /** King's fist comes down on the crate; the reader's hand comes up with the paper. */
    function reach(id, t) {
      if (o.crate != null && id === 'king' && t > o.crate - .5 && t < o.crate + .55) { const r = rigs.king, up = ease(o.crate - .5, o.crate - .16, t), hit = ease(o.crate - .12, o.crate, t), w = up * (1 - ease(o.crate + .2, o.crate + .55, t)); const p = V(1.42, 1.0, -.32).lerp(V(1.42, 1.95, -.45), 1 - hit); return { R: { at: r.root.worldToLocal(p).toArray(), w, paw: 'fist', pole: [.8, .3, -.3], rest: true } }; }
      const f = at(o.form, t); if (f?.at === 'hand' && f.who === id) return { R: { at: [.13, 1.27, .40], w: ease(f.t, f.t + .35, t), paw: 'grip', pole: [.7, -.8, -.2], palm: [-1, .3, 0], turn: .5, rest: true } };
      const pc = at(o.parcel, t); if (pc?.at === 'hand' && pc.who === id) return { R: { at: [.1, 1.12, .3], w: ease(pc.t, pc.t + .3, t), paw: 'open', pole: [.7, -.8, -.2], palm: [0, 1, 0], turn: .4, rest: true } };
      const m = at(o.medal, t); if (m?.at === 'hand' && m.who === id) return { R: { at: [.13, 1.5, .36], w: ease(m.t, m.t + .4, t), paw: 'grip', pole: [.7, -.8, -.2], palm: [0, -1, .2], turn: .5, rest: true } };
      const s = at(o.slip || o.label, t); if (s?.at === 'hand' && s.who === id) return { R: { at: [.1, 1.33, .36], w: ease(s.t, s.t + .35, t), paw: 'grip', pole: [.7, -.8, -.2], palm: [-1, .3, 0], turn: .5, rest: true } };
      return null;
    }
    /** The key light follows the lens. A close look at a paper: the lens goes in front of it, along its normal. Returns the field of view, or 0 when the film's own camera holds. */
    function lens(t, pos, look) {
      const fov = inset(t, pos, look); ax.subVectors(look, pos).setY(0).normalize(); ay.set(-ax.z, 0, ax.x); key.intensity = power * (1 + .6 * Math.max(0, ax.z)); key.position.copy(pos).addScaledVector(ay, .9 * (ay.z >= 0 ? 1 : -1)).addScaledVector(Y, .75); key.target.position.copy(look).addScaledVector(Y, fov ? 0 : .25); return fov;
    }
    function inset(t, pos, look) {
      const w = (o.inset || []).find(([a, b]) => t >= a && t < b); if (!w) return 0; const p = items[w[2]], holder = at(o[w[2]], t)?.who; if (!p?.visible) return 0; if (rigs[holder]) rigs[holder].root.visible = false; /* the lens stands where the reader's head is */ n.set(0, 0, 1).applyQuaternion(p.quaternion); ay.set(0, 1, 0).applyQuaternion(p.quaternion); const d = w[4] || (w[2] === 'form' ? .68 : .3); look.copy(p.position).addScaledVector(ay, w[2] === 'form' ? (w[3] || 0) : 0); pos.copy(look).addScaledVector(n, d).addScaledVector(Y, .02); return 36;
    }
    function dispose() { for (const [m, v] of handsBack) m.visible = v; group.parent?.remove(group); people?.dispose?.(); for (const x of new Set(trash)) x.dispose?.(); }
    return { before() {}, frame, reach, lens, dispose };
  }
  const base = window.ChapterFinaleStage?.create;
  window.ChapterFinaleStage = { create: a => a.kind === 'league' ? create(a) : base?.(a) };
  window.LeagueStage = { create, register, HALL_Y };
  if (window.StorySets) register(); window.addEventListener('DOMContentLoaded', register);
})();
