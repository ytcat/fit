/* Free walk story places (owner 2026-11-25: "This is definitely not how the city should look like, and it doesn't look like in
 * the video"). Where Chapter 1 happens, the walk town shows the films' street, built from the films' own pieces (StorySets
 * kit: houses, kerbs, paving, Blender props, lamps, trees, signs in the player's language, display windows, glazed doors;
 * CityAssets models: the Old Town houses, the bus shelter and stop, the street lamps, Hazel's fruit stall), fitted to the
 * town plan of the map (gloryland-map.js) so routes, districts and collision stay the town's:
 *   gym      Bruno's Gym on its Old Town block (door, sidelight, BRUNO'S GYM board, glove sign, displays, bench, planters),
 *            the bus stop on the same pavement (shelter, bench, stop sign, ticket machine), an Old Town house each side,
 *            a widened kerb with paving, lamps, a tree, bollards and a hydrant;
 *   market   Market Row round Mrs. Hazel's stall: two rows of the films' fruit stalls, her authored stall, crates, barrels,
 *            baskets, price boards, a hand cart, bunting, narrow street trees and lamps;
 *   otto     Otto's Corner on its Market Row block: the films' shop front (display windows, striped awning, door, OTTO'S
 *            CORNER board, BOXING blade sign);
 *   docks    the Dockside Hangar's quay door and The Basement's stairwell: crates, pallets, drums, rope, work lamps, a sign.
 * The map leaves out what a set replaces (GlorylandMap.build opts.skip: the generated piece goes to a throwaway batch, so the
 * rest of the town is unchanged).
 *
 *   FreeWalkSets.skip(x, z, kind, o, W)       the map's skip option (map units)
 *   FreeWalkSets.MODELS                       the CityAssets models the sets use (FreeWalkSets.prepare waits for them)
 *   FreeWalkSets.prepare(ms) -> Promise       the kit (StorySets.ready) and the models, at most ms
 *   FreeWalkSets.build({ map, scene, renderer, time, lang, tier, city }) -> { sets, views, discs, update(p, camera), stats(), dispose() }
 *     every set mesh a person cannot walk through has userData.fwSolid (the walk reads it into its height field)
 * World: metres, x east, z south, y up. Set frames: x along the street, +z toward the street (out of the building row). */
(() => {
  'use strict';
  const S = 3, DOCK_LITTER_BIN = [6.4, .85];
  const PUBLIC_ART = ['harborGull', 'ferrisWheel', 'bus', 'movingBusFar', 'movingHatchback', 'oldParkFountain', 'oldParkBroad', 'oldParkUpright'];
  const MODELS = ['oldtown', 'station', 'hazelStall', 'props', 'marketProps', 'dockProps', 'stopProps'];
  const LOW_MODELS = MODELS.filter(name => name !== 'oldtown' && name !== 'station');
  const modelNames = tier => tier === 'low' ? LOW_MODELS : MODELS;
  // the films' sign words (dream-sets.js, market-sets.js, the map's SIGN_TEXT) in the player's language
  const WORDS = {
    "BRUNO'S GYM": { he: 'האולם של ברונו', ru: 'ЗАЛ БРУНО' }, "HAZEL'S FRUIT": { he: 'הפירות של הייזל', ru: 'ФРУКТЫ ХЕЙЗЕЛ' },
    "OTTO'S CORNER": { he: 'הפינה של אוטו', ru: 'УГОЛОК ОТТО' }, BOXING: { he: 'אגרוף', ru: 'БОКС' }, 'OTTO BOXING SHOP': { he: 'חנות האיגרוף של אוטו', ru: 'БОКСЁРСКИЙ МАГАЗИН ОТТО' },
    'DOCKSIDE HANGAR': { he: 'ההאנגר בנמל', ru: 'АНГАР В ДОКАХ' }, 'THE BASEMENT': { he: 'המרתף', ru: 'ПОДВАЛ' },
    'CORNER COFFEE': { he: 'קפה פינתי', ru: 'КОФЕ НА УГЛУ' }, BAKERY: { he: 'מאפייה', ru: 'ПЕКАРНЯ' },
    'FISH MARKET': { he: 'דגים טריים', ru: 'СВЕЖАЯ РЫБА' }, 'SPICES & GRAINS': { he: 'תבלינים ודגנים', ru: 'СПЕЦИИ И КРУПЫ' },
    'OLIVES & PICKLES': { he: 'זיתים וחמוצים', ru: 'ОЛИВКИ И СОЛЕНЬЯ' }, TEXTILES: { he: 'בדים וטקסטיל', ru: 'ТКАНИ И ТЕКСТИЛЬ' }, CLOSED: { he: 'סגור', ru: 'ЗАКРЫТО' }
  };
  // modelled English lettering of the Old Town and stop models (merged into their own meshes): in Hebrew and Russian the
  // letters are hidden and the shop names are painted on a board in their place (the owner's rule: every text in every language)
  const LETTERING = /^(enamel lettering|shop lettering and brass)$/, SHOP_NAME = { OldTown_plaster_parapet: 'CORNER COFFEE', OldTown_brick_hiproof: 'BAKERY' };
  function relabel(c, root, lang, name) {
    if (lang === 'en') return;
    const hide = []; root.traverse(o => { if (o.isMesh && LETTERING.test(o.material?.name || '')) hide.push(o); });
    const text = SHOP_NAME[name]; let box = null;
    root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), v = new THREE.Vector3();
    for (const o of hide) {
      o.visible = false; if (!text) continue;
      const P = o.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); if (v.y < 2.1) continue; (box ||= new THREE.Box3()).expandByPoint(v); }
    }
    if (!text || !box) return;
    const w = Math.max(1.2, box.max.x - box.min.x + .2), h = Math.max(.32, box.max.y - box.min.y + .1);
    const tex = signTexture(word(text, lang), 1024, Math.max(96, Math.round(1024 * h / w)), '#2f4436', '#f1e6c8'), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .7 });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); plane.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, box.max.z + .012); plane.name = 'shop name ' + text;
    root.add(plane); c.disposables.push(tex, mat, plane.geometry);
  }
  const word = (text, lang) => WORDS[text]?.[lang] || text;
  function signTexture(text, w, h, bg, fg) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = Math.max(4, h * .05); g.strokeRect(h * .06, h * .06, w - h * .12, h - h * .12);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = /[֐-׿]/.test(text) ? 'rtl' : 'ltr';
    g.font = `900 ${Math.round(h * .48)}px "Inter Display","Inter","Arial Black",Impact,system-ui,sans-serif`; g.fillText(text, w / 2, h / 2 + 3, w - h * .5);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  }
  /** A painted board (the films' board()), in the player's language. */
  function board(c, lang, text, x, y, z, w, h, ry = 0, bg = '#141a26', fg = '#f4c152') {
    const tex = signTexture(word(text, lang), 1024, Math.max(96, Math.round(1024 * h / w)), bg, fg), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .6 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; m.name = 'sign ' + text;
    c.add(m, false, true); c.disposables.push(tex); m.userData.fwSolid = true; return m;
  }

  /* ------------------------------------------------------------ where the places are (from the map's own plan) */
  const gymBlock = W => (W.oldtown || W.blocks || []).find(b => b.kind === 'homegym');
  const local = (b, x, z) => { const dx = (x - b.x) * S, dz = (z - b.z) * S, c = Math.cos(b.ang), s = Math.sin(b.ang); return [dx * c - dz * s, dx * s + dz * c]; }; // map units -> block frame (metres)
  const marketUW = (mf, x, z) => { const dx = x - mf.o[0], dz = z - mf.o[1]; return [dx * mf.U[0] + dz * mf.U[1], dx * mf.Wv[0] + dz * mf.Wv[1]]; };
  const OTTO_U = 44;
  /** GlorylandMap.build opts.skip: what the walk's sets replace (map units). */
  function skip(x, z, kind, o, W) {
    if (kind === 'homegym') return true;
    if (kind === 'building') {
      const b = gymBlock(W); if (b) { const [lx, lz] = local(b, x, z); if (Math.abs(lx) < 14.6 && lz > 0 && lz < 15) return true; } // the gym's pavement side
      const mf = W.marketFrame; if (mf) { const [u, w] = marketUW(mf, x, z); if (Math.abs(u - OTTO_U) < 1.4 && w > 5 && w < 10.5) return true; } // Otto's building
      return false;
    }
    if (kind === 'stall' || kind === 'umbrella' || kind === 'crate') {
      const mf = W.marketFrame; if (!mf) return false; const [u0, w0] = marketUW(mf, x, z), u = o?.u ?? u0, w = o?.w ?? w0;
      return u >= -1.6 && u <= 50.6 && Math.abs(w) <= 3.65; // one Market Row plan, not old stalls under the newer set
    }
    return false;
  }

  /** The sets' frames in the walk (metres): origin, turn (three.js rotation about y) and the ground height. */
  function frames(L) {
    const b = L.blocks.find(k => k.kind === 'homegym'), mf = L.marketFrame, out = {};
    const at = (u, w) => [(mf.o[0] + mf.U[0] * u + mf.Wv[0] * w) * S, (mf.o[1] + mf.U[1] * u + mf.Wv[1] * w) * S], mry = -Math.atan2(mf.U[1], mf.U[0]);
    if (b) out.gym = { x: b.x * S, z: b.z * S, ry: b.ang, y: L.blockY * S };
    out.market = { ...xz(at(22, 0)), ry: mry, y: L.blockY * S };
    out.otto = { ...xz(at(OTTO_U, 4.2)), ry: mry + Math.PI, y: L.blockY * S };
    const h = L.landmarks.hangar; if (h) out.docks = { x: h.x * S, z: (h.z + 5.6) * S, ry: 0, y: L.landY * S };
    out.basement = { x: 19.6 * S, z: (28.4 + 2.65) * S, ry: 0, y: L.landY * S };
    return out;
  }
  const xz = ([x, z]) => ({ x, z });
  const toWorld = (f, lx, lz) => { const c = Math.cos(f.ry), s = Math.sin(f.ry); return { x: f.x + lx * c + lz * s, z: f.z - lx * s + lz * c }; };

  /* ------------------------------------------------------------ models */
  function clone(gltf, name) {
    const src = gltf?.scene?.getObjectByName(name); if (!src) return null;
    const o = src.clone(true); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); return o;
  }
  const HOUSE_CAST = /brick|plaster|pan tiles|membrane/;
  function prepModel(gltf, renderer) {
    if (!gltf || gltf.userData.fwPrepped) return; gltf.userData.fwPrepped = true;
    const aniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
    gltf.scene.traverse(o => { if (!o.isMesh) return; const m = o.material; m.envMap = null; for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = aniso; if (m.transparent) o.renderOrder = 2; m.needsUpdate = true; });
  }
  function disposeGPU(g) {
    if (!g) return; g.userData.fwPrepped = false; const seen = new Set();
    g.scene.traverse(o => {
      if (!o.isMesh) return; if (!seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
      const m = o.material; if (seen.has(m)) return; seen.add(m);
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) if (m[k] && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); }
      m.dispose();
    });
  }

  /* ------------------------------------------------------------ the sets (StorySets kit, set-local metres) */
  let registered = false;
  function register() {
    const Sets = window.StorySets; if (!Sets || registered) return !!registered;
    registered = true;
    // a set's common pieces: an overhead batch (awnings, bunting, wires: left out of the walking surface), house LOD, models
    const extras = c => {
      const K = c.K, OV = new K.Batch(), lod = [], models = c.opts.fw || {};
      const overhead = () => { if (!OV.tris) return; const m = c.add(new THREE.Mesh(OV.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide })), true, true); m.name = 'overhead'; };
      /** An Old Town house model (front-centre at x, z; front toward +z), with its interior and trim shown near only. */
      const glbHouse = (name, x, z, ry = 0) => {
        const h = clone(models.city?.oldtown, name); if (!h) return false;
        h.traverse(o => { if (o.isMesh) { o.castShadow = HOUSE_CAST.test(o.material.name) && !o.material.transparent; o.receiveShadow = true; o.userData.fwSolid = !o.material.transparent; } });
        h.position.set(x, 0, z); h.rotation.y = ry; h.name = 'Old Town house ' + name; c.group.add(h); relabel(c, h, models.lang || 'en', name);
        const detail = [], trim = []; h.traverse(o => { if (!o.isMesh) return; const n = o.material.name; if (/interior|curtain|herbs|flowerpot|room plaster|lamp glow/.test(n)) detail.push(o); else if (/ivory timber|ironwork|zinc|shop timber/.test(n)) trim.push(o); });
        lod.push({ root: h, detail, trim, at: new THREE.Vector3(x, 3, z + 3) });
        return true;
      };
      const station = (name, x, z, ry = 0, cast = false) => {
        const o = clone(models.city?.station, name); if (!o) return null;
        o.traverse(m => { if (m.isMesh) { m.castShadow = typeof cast === 'function' ? cast(m) : cast; m.receiveShadow = true; m.userData.fwSolid = !m.material.transparent; } });
        o.position.set(x, 0, z); o.rotation.y = ry; o.name = 'stop ' + name; c.group.add(o); relabel(c, o, models.lang || 'en', name); return o;
      };
      c.objects.fwLod = lod; c.objects.fwStyles = () => Object.keys(K.FACADE).filter(s => c.W.facade[s].tris);
      return { OV, overhead, glbHouse, station, lang: models.lang || 'en', time: models.time };
    };
    const night = t => t === 'evening' || t === 'night';
    // kit pieces that turn: a rotation of the stall's own frame about y (0 or half a turn), never a mirror
    const rot = (ox, oz, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (lx, lz) => [ox + lx * c + lz * s, oz - lx * s + lz * c]; };

    /* ---------------- Old Town: Bruno's Gym block (frame: the gym's block, +z = the gym street; front line z 9.5) */
    Sets.register('walk_gym', c => {
      const { PAL, C, P, M, S: B, box, cyl, house, sign, lamp, bin, planter, bollard, tree, shade, joints } = c, X = extras(c), FZ = 9.5;
      // pavement: the block's pavement widened by 0.85 m over the road (to 13.6) with a kerb, slabs with joints up to the houses
      box(B, 0, -.152, 13.175, 28.5, .162, .85, '#c3bfb6'); box(B, 0, -.18, 13.48, 28.5, .19, .24, '#b9b4aa'); box(B, 0, -.151, 13.75, 28.5, .006, .3, '#4c5463');
      for (const s of [-1, 1]) box(B, s * 14.13, -.18, 13.18, .24, .19, .85, '#b9b4aa');
      box(B, 0, 0, 11.6, 28.5, .01, 4.0, '#c3bfb6'); box(B, -9.5, 0, 7.75, 6.5, .01, 3.5, '#c3bfb6');
      joints(-14, 14, FZ + .1, 13.5); joints(-12.6, -6.4, 6.1, FZ);
      // Bruno's Gym (the films' house and front, dream-sets.js), 11.8 m wide
      const gx = -.35, gz = FZ - .04, width = 11.8;
      // The rendered brick exterior is closed; gameplay enters via the
      // street objective ring, which is outside at z=11.4. Keep contact on
      // this actual fascia segment, not on the neighboring storefronts.
      c.group.userData.brunoFrontWall = {a:gx-width/2,b:gx+width/2,z:FZ};
      house({ style: 'brick', x: gx, z: FZ - 5.25, w: width, d: 10.5, floors: 2, tint: '#c9653d', roof: 'flat', shop: true, shopTint: C('#f4e4c4') });
      box(B, gx, 0, gz, 1.66, 2.56, .14, '#3a2b24'); box(B, gx, .02, gz + .12, 1.3, 2.3, .07, '#6b4630'); c.doorInterior(gx, 1.25, gz + .156, .86, .8); c.reflectivePane('Bruno door glass', gx, 1.65, gz + .183, .86, .8, 1, .08);
      { const sx = gx - 1.25, sw = .8; box(B, sx, .28, gz + .06, sw + .1, 2.14, .04, '#3a2b24'); c.doorInterior(sx, .4, gz + .082, sw - .06, 1.92); c.reflectivePane('Bruno sidelight glass', sx, .4 + .96, gz + .1, sw - .06, 1.92, 1, .08); }
      box(B, gx, .25, gz + .17, .9, .7, .03, '#5a3a28'); box(B, gx + .48, 1.02, gz + .2, .06, .22, .07, '#e0b84d'); box(B, gx, 0, gz + .34, 2.1, .1, .62, '#cfc6b6'); box(B, gx, .1, gz + .54, 1.3, .02, .5, '#7a3b34');
      for (const s of [-1, 1]) { box(B, gx + s * 1.25, 2.25, gz + .14, .06, .06, .3, '#2f3640'); cyl(B, gx + s * 1.25, 1.92, gz + .34, .12, .3, '#fff0c4', P.cyl6); B.add(P.cone6, M(gx + s * 1.25, 2.22, gz + .34, .18, .14, .18), C('#2f3640')); }
      box(B, gx, 2.86, gz + .08, 4.6, 1.02, .1, '#0d1118'); X.OV.add(P.box, M(gx, 2.78, gz + .34, 4.9, .08, .5), C('#8f2f22')); box(B, gx, 3.9, gz + .1, 4.9, .08, .3, '#8f2f22');
      board(c, X.lang, "BRUNO'S GYM", gx + .55, 3.38, gz + .2, 3.3, .82); sign('gym', gx - 1.7, 3.38, gz + .2, 1.1, .82);
      window.KaiCampaign?.mount(c,'training',gx+3.76,2.90,FZ+.098,1.38,1.035,0,X.lang);
      box(B, gx - 3.4, 3.0, gz + .64, .05, .05, .9, '#2f3640'); box(B, gx - 3.4, 2.3, gz + .96, .06, .62, .7, '#0d1118'); sign('gym', gx - 3.365, 2.6, gz + .96, .66, .46, Math.PI / 2); sign('gym', gx - 3.435, 2.6, gz + .96, .66, .46, -Math.PI / 2);
      for (const side of [-1, 1]) c.displayBay(gx + side * 2.9, .32, gz + .16, 1.7, 1.7, 'gym', .30);
      for (const side of [-1, 1]) c.displayBay(gx + side * 4.75, .32, gz + .16, 1.5, 1.7, 'gym', .30);
      shade(gx + 3.3, gz + .9, 1.9, .8); if (!c.prop('Bench', gx + 3.3, 0, gz + .86)) { box(B, gx + 3.3, .4, gz + .8, 1.6, .06, .4, '#9a7350'); for (const d of [-.7, .7]) box(B, gx + 3.3 + d, 0, gz + .8, .06, .4, .36, '#3d4654'); }
      planter(gx - 2.2, gz + .9); planter(gx + 2.0, gz + .9);
      // east: an Old Town brick house (the opening film's model), a garden wall behind it; west: the bus stop before a plaster house
      if (!X.glbHouse('OldTown_brick_hiproof', 9.15, FZ)) house({ style: 'brick', x: 9.15, z: FZ - 3.2, w: 7.0, d: 6.4, floors: 3, tint: PAL.oldTown[3], roof: 'hip', roofColor: C(PAL.terracotta[2]), shop: true, awning: PAL.awning[4] });
      box(B, 12.62, 0, 1.1, .26, 2.3, 4.2, '#9a5a44'); box(B, 12.62, 2.3, 1.1, .34, .1, 4.3, '#b9ad98');
      if (!X.glbHouse('OldTown_plaster_parapet', -9.5, 6.0)) house({ style: 'plaster', x: -9.5, z: 2.8, w: 6.6, d: 6.4, floors: 2, tint: PAL.oldTown[0], roof: 'flat', shop: true, awning: PAL.awning[0] });
      const sx = -9.5, sz = 11.25;
      if (X.station('Shelter', sx, sz, 0, o => !o.material.transparent && /iron|steel/.test(o.material.name))) {
        X.station('Bench', sx - .05, sz - .35); X.station('Bus_stop_sign', sx + 3.12, sz + 1.57); X.station('Streetlamp', -13.0, 12.9); X.station('Litter_bin', -12.4, sz - .7);
      } else { // the films' generated stop (dream-sets.js)
        const z = sz + .45; c.shade(sx, z - .3, 4.6, 2.2);
        for (const x of [sx - 2.05, sx, sx + 2.05]) box(B, x, 0, z - .55, .09, 2.55, .09, '#3d4654');
        for (const x of [sx - 2.05, sx + 2.05]) box(B, x, 0, z + .75, .07, 2.5, .07, '#3d4654');
        X.OV.add(P.box, M(sx, 2.5, z + .1, 4.5, .09, 1.75), C('#2f5d8a'));
        // Real openings: a shared, transparent batch inside the steel bars.
        // No solid pale panel sits behind the old fallback glass position.
        const panes=new c.K.Batch(), back=z-.57, side=z+.30;
        const bottom=.35,top=2.32,tint=C('#bfd9dd'),metal='#3d4654';
        for(const y of [bottom-.033,top]){
          box(B,sx,y,back,4.02,.044,.055,metal);
          for(const sign of [-1,1])box(B,sx+sign*2.05,y,(back+side)/2,.055,.044,side-back,metal);
        }
        for(const sign of [-1,1]){
          const edge=sx+sign*2.05;
          box(B,edge,bottom-.022,side,.055,top-bottom+.06,.055,metal);
          panes.quadF([edge,bottom,back+.026],[edge,bottom,side-.026],
            [edge,top,side-.026],[edge,top,back+.026],tint,tint,[sign,0,0]);
          const a=sx+sign*.029,b=sx+sign*2.01;
          panes.quadF([a,bottom,back],[b,bottom,back],
            [b,top,back],[a,top,back],tint,tint,[0,0,1]);
        }
        const glass=c.add(new THREE.Mesh(panes.geometry(),new THREE.MeshStandardMaterial({
          vertexColors:true,transparent:true,opacity:.19,roughness:.18,metalness:.03,depthWrite:false,side:THREE.DoubleSide
        })),false,false);
        glass.name='Low shelter toughened glass';glass.renderOrder=2;glass.userData.fwSolid=false;
        // The pane is visually see-through but physical. Grid contacts are
        // projected only from the visible side/back segments, never the mouth.
        c.objects.fwShelterEdges=[[sx-2.05,back,sx+2.05,back],
          [sx-2.05,back,sx-2.05,side],[sx+2.05,back,sx+2.05,side]];
        for(const zz of [z-.1,z-.24,z-.38])box(B,sx-.2,.45,zz,2.9,.05,.11,'#9a7350');
        for(const x of [sx-1.41,sx+1.02])box(B,x,0,z-.25,.067,.46,.27,metal);
        cyl(B, sx + 3.1, 0, z + 1.2, .05, 2.9, '#8f98a4', P.cyl6); B.add(P.cyl12, M(sx + 3.1, 2.62, z + 1.24, .36, .06, .36, 0, Math.PI / 2), C('#2f6fc0'));
        lamp(-13.0, 12.9); bin(-12.4, sz - .7);
      }
      c.shade(-6.9, 10.9, .9, .8); if (!c.prop('Ticket_machine', -6.9, 0, 10.9, 0)) { box(B, -6.9, 0, 10.9, .62, 1.55, .42, '#2f6fc0'); box(B, -6.9, 1.0, 11.12, .44, .3, .02, '#12151b'); }
      // street furniture along the kerb
      lamp(-4.6, 13.05); lamp(6.2, 13.05); tree(11.4, 12.35, 4.6, 'broad'); bin(5.1, 12.8); planter(-4.6, 10.0, 1.3);
      for (const x of [13.4, 13.9]) bollard(x, 12.9); bollard(-13.9, 13.2); c.prop('Hydrant', 4.2, 0, 13.05, 0);
      X.overhead();
      return { x: gx, z: 11, r: 14, time: night(X.time) ? 'evening' : undefined };
    });

    /* ---------------- Market Row: organised merchant bays outside the continuous limestone walk */
    Sets.register('walk_market', c => {
      const { C, P, M, S: B, box, cyl, lamp, bin, planter, tree, shade, glow:G, pool } = c, X = extras(c);
      const market=window.FreeWalkMarketStalls, ZC=market?.profile?.row??4.8, lit=night(X.time), closed=X.time==='night',
        attendants=[], closedSigns=[], closures=new c.K.Batch(), labelCache=new Map(), kioskCache=new Map(), roofProxy=new c.K.Batch(), awningBatch=new c.K.Batch();
      function service(id,theme,x,z,ry){
        const r=rot(x,z,ry);
        if(!closed){
          const [ax,az]=r(((x*17)%7)*.034,-1.02);
          attendants.push({id,theme,x:ax,z:az,yaw:ry});
          return;
        }
        // Rolled-down wood shutter behind the counter: stock is out of view,
        // the sign reads in the chosen language, and street collision stays unchanged.
        const at=(u,h,v,w,t,d,col)=>{
          const [ax,az]=r(u,v); closures.add(P.box,M(ax,h,az,w,t,d,ry),C(col));
        };
        const frame=schemes[theme][0];
        at(0,.98,.68,2.52,1.31,.045,'#594a40');
        for(let j=0;j<12;j++)at(0,1+j*.104,.71,2.53,.095,.035,j%3===1?'#7d6651':'#705b48');
        for(const k of [-1,1]){
          at(k*1.18,.99,.745,.063,1.31,.035,frame);
          at(k*1.30,2.275,.74,.36,.075,.36,frame);
        }
        const [bx,bz]=r(0,.777);
        closedSigns.push(new THREE.Matrix4().makeRotationY(ry).setPosition(bx,1.59,bz));
      }
      const schemes={
        baker:['#82493a','#ceb192','#b78a62',['#b87841','#e0ad72','#774b30']],
        fish:['#385866','#bbc6c7','#9aa7a6',['#bad3d9','#81929a','#d8bbab']],
        spice:['#76613d','#d3b67d','#9a6e48',['#cf6e31','#9d3929','#d9a73e']],
        olive:['#526347','#cbbf92','#997850',['#99a653','#46413f','#ad673e']],
        textile:['#7a4947','#d6beb0','#997353',['#ba6c57','#698480','#7b5270']],
        fruit:['#446b51','#ded5b9','#a27c50',['#d5633d','#bac858','#e4a746']]
      };
      const mats=()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,side:THREE.DoubleSide});
      // Independent single draw fallback while GLB is arriving or failing: the same counter
      // dimensions, proper posts and recognisable merchandise. Awning is shared with loaded art.
      // Nothing is parked in front of the counter or added to the public walk.
      function kiosk(id) {
        if(kioskCache.has(id))return kioskCache.get(id).clone(true);
        const [frame,cloth,wood,goods]=schemes[id], group=new THREE.Group(), batch=new c.K.Batch();
        const add=(x,y,z,w,h,d,col)=>box(batch,x,y,z,w,h,d,col);
        for(const x of [-1.37,1.37])for(const z of [-.77,.74])add(x,0,z,.095,z<0?2.67:2.42,.095,frame);
        add(0,.10,0,2.51,.87,1.17,wood);add(0,.96,0,2.65,.075,1.25,frame);
        for(let i=0;i<12;i++)add((i-5.5)*.196,.17,.596,.039,.74,.033,frame);
        add(0,.13,.615,2.52,.062,.047,frame);
        add(0,2.12,.74,2.84,.068,.074,frame);
        add(0,1.99,.843,1.15,.28,.075,frame);
        for(let j=0;j<3;j++) {
          const x=(j-1)*.72,color=C(goods[j]);
          add(x,1.035,.08,.62,.10,.56,'#99744d');
          if(id==='textile')for(let k=0;k<4;k++) add(x,1.135+k*.046,.08,.54-k*.031,.040,.44-k*.010,goods[(j+k)%3]);
          else if(id==='fish')for(let k=0;k<3;k++){
            const zz=-.09+k*.153;batch.add(P.ico1,M(x-.02,1.17,zz,.24,.063,.055,.12*(k-1)),color);
            batch.add(P.ico1,M(x+.22,1.166,zz,.048,.051,.092,-.16),color.clone().multiplyScalar(.76));
          }else for(let k=0;k<8;k++){
            const lx=x-.22+(k%4)*.145,lz=-.075+Math.floor(k/4)*.245;
            batch.add(P.ico1,M(lx,1.151,lz,id==='baker'?.087:.067,id==='spice'?.103:.078,id==='baker'?.118:.071,k*.26),color.clone().multiplyScalar(.87+.03*k));
          }
        }
        const piece=new THREE.Mesh(batch.geometry(),mats());
        piece.userData.fwSolid=false;piece.receiveShadow=true;piece.name='Coherent fallback '+id;group.add(piece);
        c.disposables.push(piece.geometry,piece.material);group.name='Market loading fallback '+id;kioskCache.set(id,group);return group.clone(true);
      }
      function label(id,x,z,ry,h=1.95) {
        const name=id==='fruit'?"HAZEL'S FRUIT":market.titles[id], p=rot(x,z,ry)(0,.91);
        const color=schemes[id][0];let sign=labelCache.get(name);
        if(!sign){sign=board(c,X.lang,name,p[0],h,p[1],1.29,.225,ry,color,'#fff0d0');labelCache.set(name,sign);}
        else{sign=sign.clone();sign.position.set(p[0],h,p[1]);sign.rotation.y=ry;c.group.add(sign);}
        sign.userData.fwSolid=false;
      }
      function roofFor(x,z,ry,w=1.31){
        const r=rot(x,z,ry),p=(u,v,h)=>{const [a,b]=r(u,v);return[a,h,b];};
        roofProxy.quad(p(-w,-.83,2.30),p(w,-.83,2.30),p(w,.85,1.99),p(-w,.85,1.99),C('#857b66'));
      }
      function canopy(id,x,z,ry,sx,sy,sz) {
        // Shop-style stretched canvas, not an umbrella: no middle pole,
        // and a narrow matching valance stays over the counter footprint.
        const [frame,,wood]=schemes[id], tint={baker:'#c7a176',fish:'#7f9b99',spice:'#c29160',olive:'#a8a587',textile:'#b59580',fruit:'#a7a07c'}[id];
        const r=rot(x,z,ry), p=(u,h,v)=>{const [a,b]=r(u*sx,v*sz);return[a,h*sy,b];};
        const panel=(a,b,c,d,col)=>awningBatch.quad(a,b,c,d,col);
        const stock=C(tint), hem=C(wood), seam=stock.clone().multiplyScalar(.83);
        const rise=t=>2.86-.155*t-.042*Math.sin(Math.PI*t);
        const cloth=(u,t)=>p(u,rise(t),-.88+1.81*t);
        for(let i=0;i<4;i++){
          const a=i/4,b=(i+1)/4;
          panel(cloth(-1.55,a),cloth(1.55,a),cloth(1.55,b),cloth(-1.55,b),stock.clone().multiplyScalar(.99+i*.012));
        }
        const rim=(u,h,v,w,t,d,col)=>{
          const [a,b]=r(u*sx,v*sz);awningBatch.add(P.box,M(a,h*sy,b,w*sx,t*sy,d*sz,ry),C(col));
        };
        for(const u of [-1.37,1.37])for(const [v,h0,h1] of [[-.77,2.24,2.86],[.74,2.08,2.71]]) {
          rim(u,h0,v,.132,h1-h0,.132,frame);
          const lower=new THREE.Vector3(...p(u,h1-.27,v)), upper=new THREE.Vector3(...p(u,h1-.035,v-Math.sign(v)*.29));
          const axis=upper.clone().sub(lower);
          const joint=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.clone().normalize());
          awningBatch.add(P.box,new THREE.Matrix4().compose(lower,joint,new THREE.Vector3(.076,axis.length(),.078)),C(frame));
        }
        rim(0,2.665,.91,3.11,.06,.08,frame);rim(0,2.815,-.87,3.13,.061,.075,frame);
        panel(p(-1.55,2.72,.94),p(1.55,2.72,.94),p(1.55,2.565,.94),p(-1.55,2.565,.94),stock);
        panel(p(-1.55,2.58,.947),p(1.55,2.58,.947),p(1.55,2.565,.947),p(-1.55,2.565,.947),hem);
        for(const u of [-1.525,-.52,.52,1.525])for(let i=0;i<4;i++){
          const a=i/4,b=(i+1)/4;
          panel(p(u,rise(a)+.003,-.88+1.81*a),p(u+.012,rise(a)+.003,-.88+1.81*a),
            p(u+.012,rise(b)+.003,-.88+1.81*b),p(u,rise(b)+.003,-.88+1.81*b),seam);
        }
      }
      const scale=market?.profile||{x:1.06,y:.92,z:1.02};
      for(const bank of market?.banks||[])for(const [i,x] of bank.x.entries()){
        const id=bank.kinds[i],z=bank.side*ZC,ry=bank.side<0?0:Math.PI;
        const stall=market.create(c,id,x,z,ry,{placeholder:()=>kiosk(id)});
        if(stall){(c.objects.marketStalls ||= []).push(stall);shade(x,z,2.77*scale.x,1.75*scale.z);}
        label(id,x,z,ry);canopy(id,x,z,ry,scale.x,scale.y,scale.z);service('market:'+bank.side+':'+x,id,x,z,ry);
      }
      // Hazel keeps her own authored stall and story position. Attachment and position are not used to
      // bake its colliders: failed loading has the exact same counter boundary as the detailed mode.
      const zHazel=-ZC-.30, city=c.opts.fw?.city, art=window.CityAssets;
      if (city?.hazelStall&&art) {
        c.objects.city=art.dress(c,{hazelStall:city.hazelStall},[]);
        const st=c.group.getObjectByName("Hazel's fruit stall");
        if(st){st.position.set(0,0,zHazel);st.scale.multiplyScalar(.96);st.updateMatrix();st.traverse(o=>{if(o.isMesh){o.userData.fwSolid=false;o.castShadow=false;}});}
      }
      if(!c.group.getObjectByName("Hazel's fruit stall")){
        const st=kiosk('fruit');st.position.set(0,0,zHazel);st.scale.set(1.02,.92,1.02);c.group.add(st);label('fruit',0,zHazel,0);canopy('fruit',0,zHazel,0,1.02,.92,1.02);
      }
      service('market:hazel','fruit',0,zHazel,0);
      if(closures.tris){
        const shutters=c.add(new THREE.Mesh(closures.geometry(),mats()),false,true);
        shutters.name='Market night shutters';shutters.userData.fwSolid=false;
        const tex=signTexture(word('CLOSED',X.lang),512,184,'#44312b','#fff0d0');
        const notices=new THREE.InstancedMesh(new THREE.PlaneGeometry(.64,.23),new THREE.MeshStandardMaterial({map:tex,roughness:.6}),closedSigns.length);
        closedSigns.forEach((m,i)=>notices.setMatrixAt(i,m));notices.instanceMatrix.needsUpdate=true;
        // The Three version's per-geometry frustum test does not include instance extents.
        notices.frustumCulled=false;notices.name='Market closed notices';notices.userData.fwSolid=false;
        c.add(notices,false,true);c.disposables.push(tex,notices);
      }
      c.objects.marketService={closed,attendants,closedNotices:closedSigns.length};
      if(awningBatch.tris){
        const shadeMesh=c.add(new THREE.Mesh(awningBatch.geometry(),mats()),false,true);
        // Excluded from the foot raster; the camera still knows it is overhead.
        shadeMesh.name='overhead';shadeMesh.userData.marketCanopy=true;shadeMesh.userData.fwSolid=false;
      }
      const blocker=c.add(new THREE.Mesh(new THREE.BoxGeometry(2.55,.945,1.17),new THREE.MeshBasicMaterial({visible:false,colorWrite:false,depthWrite:false})),false,false);
      blocker.position.set(0,.4725,zHazel);blocker.name='Hazel counter collision';blocker.userData.fwSolid=true;
      shade(0,zHazel,2.88,1.85);roofFor(0,zHazel,0,1.40);
      if(roofProxy.tris){
        // Read by the street camera's overhead height map only. The actual fabric
        // still comes from the GLB, and this mesh never renders or blocks footsteps.
        const proxy=c.add(new THREE.Mesh(roofProxy.geometry(),new THREE.MeshBasicMaterial()),false,false);
        proxy.name='overhead';proxy.visible=false;proxy.userData.fwSolid=false;
      }

      // Unloading and merchandising occupy the rear of the stalls, not the pedestrian line.
      for(const [x,z] of [[-49,-6.9],[-38,6.7],[-11,-7.3],[6,7.05],[39,-7.1],[48,6.9],[64,-7.4]]) {
        if(!c.prop('Barrel',x,0,z,.4,.78))cyl(B,x,0,z,.26,.66,'#815e42',P.cyl12);
        c.prop('Sack',x+.58,0,z-.09,.17,.74);
      }
      for(const [x,z] of [[-49,8.4],[-34,-8.6],[-15,8.8],[15,-8.8],[38,8.7],[56,-8.7]])bin(x,z);
      const treeXs=[[-52,-9.1,4.2],[-36,9.0,4.1],[-9,-8.9,4.4],[12,8.8,4.3],[33,-9.0,4.4],[52,8.9,4.2]];
      for(const [x,z,h] of treeXs)tree(x,z,h,'upright');
      c.objects.marketTrunks=treeXs.map(([x,z])=>[x,z,.34]);
      for(const [x,z] of [[-55,9.3],[-25,-9.4],[19,9.2],[56,9.4]])planter(x,z,1.35);

      // Three owner-requested parasols over curb-side display pockets only.
      // They live behind the narrow shop awnings and leave the cross-passages
      // and center spine untouched; each mast is bolted to real ballast.
      const parasols=[[-47,-7.65,'#995e50','#c68a73'],[26,7.65,'#657970','#91a397'],[38,-7.7,'#97734d','#c0a070']];
      const parasolCloth=new c.K.Batch(), parasolRig=new c.K.Batch(), parasolMasts=new c.K.Batch();
      for(const [x,z,dark,light] of parasols){
        const rad=1.30, cap=3.08, rim=2.53, ribs=8, turn=Math.PI/8;
        const cloth=(r,a,h)=>[x+Math.cos(a)*r,h,z+Math.sin(a)*r];
        const span=r=>rim+(cap-rim)*Math.pow(1-r/rad,.65);
        const timber='#675346', metal='#684f3f', copper='#a27b57';
        const rib=(a,b,width,color)=>{
          const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), p=new THREE.Vector3(...a);
          const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
          parasolRig.add(P.cyl6,new THREE.Matrix4().compose(p,q,new THREE.Vector3(width,d.length(),width)),C(color));
        };
        cyl(parasolMasts,x,0,z,.25,.10,'#a19786',P.cyl8);
        cyl(parasolMasts,x,.095,z,.105,.17,metal,P.cyl8);
        cyl(parasolMasts,x,.15,z,.053,cap-.15,timber,P.cyl12);
        for(const h of [.28,2.28,2.86])cyl(parasolRig,x,h,z,.079,.065,copper,P.cyl8);
        cyl(parasolRig,x,cap-.025,z,.07,.09,copper,P.cyl8);
        parasolRig.add(P.ico1,M(x,cap+.074,z,.043,.047,.043),C(copper));
        for(let i=0;i<ribs;i++){
          const a=turn+i*Math.PI*2/ribs,b=turn+(i+1)*Math.PI*2/ribs;
          const color=C(i%2?dark:light), hem=C(dark).multiplyScalar(.81);
          const edge=(r,t,h)=>[x+r*((1-t)*Math.cos(a)+t*Math.cos(b)),h,z+r*((1-t)*Math.sin(a)+t*Math.sin(b))];
          for(let j=0;j<5;j++) {
            const r=rad*j/5,s=rad*(j+1)/5;
            for(const [t,u] of [[0,.5],[.5,1]]){
              const y=(r,k)=>span(r)-Math.sin(k*Math.PI)*.046*Math.sin(r*Math.PI/rad);
              const A=edge(r,t,y(r,t)),B=edge(s,t,y(s,t)),D=edge(s,u,y(s,u));
              if (j===0) parasolCloth.tri(A,D,B,color);
              else parasolCloth.quad(A,edge(r,u,y(r,u)),D,B,color);
            }
            const ra=cloth(r,a,span(r)-.027),rb=cloth(s,a,span(s)-.027);
            rib(ra,rb,.016,timber);
            const seam=color.clone().multiplyScalar(.79);
            const start=edge(r,0,span(r)+.003), next=edge(s,0,span(s)+.003), wide=edge(s,.019,span(s)+.003);
            if (j===0) parasolCloth.tri(start,wide,next,seam);
            else parasolCloth.quad(start,edge(r,.019,span(r)+.003),wide,next,seam);
          }
          rib([x,2.305,z],cloth(rad*.63,a,span(rad*.63)-.023),.018,metal);
          for(let j=0;j<4;j++) {
            const t=j/4,u=(j+1)/4, drop=k=>.078+.047*Math.sin(k*Math.PI);
            parasolCloth.quad(edge(rad,t,rim),edge(rad,u,rim),edge(rad,u,rim-drop(u)),edge(rad,t,rim-drop(t)),color);
            parasolCloth.quad(edge(rad+.003,t,rim-drop(t)+.014),edge(rad+.003,u,rim-drop(u)+.014),
              edge(rad+.003,u,rim-drop(u)),edge(rad+.003,t,rim-drop(t)),hem);
          }
        }
      }
      const parasolSkin=c.add(new THREE.Mesh(parasolCloth.geometry(),mats()),false,true);
      parasolSkin.name='overhead';parasolSkin.userData.fwSolid=false;parasolSkin.userData.marketParasolCloth=true;
      const parasolHardware=c.add(new THREE.Mesh(parasolRig.geometry(),mats()),false,true);
      parasolHardware.name='Market parasol ribs, braces and fittings';parasolHardware.userData.fwSolid=false;
      const parasolMast=c.add(new THREE.Mesh(parasolMasts.geometry(),mats()),false,true);
      parasolMast.name='Market anchored parasol masts';parasolMast.userData.fwSolid=true;
      c.objects.marketParasols=parasols.map(([x,z])=>({x,z,radius:1.30,clearance:2.405}));

      // Cast-iron uprights are planted in curb-side stone bases, with visible clevises,
      // continuous overhead wire and an actual drop from each wire to each lantern.
      const cables=[-53,-37,-13,2,16,33,48,63], WIRE=8.05, POST=4.38, metal='#383940', ear='#916d54';
      const strand=(a,b,r,color) => {
        const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),start=new THREE.Vector3(...a);
        const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
        X.OV.add(P.cyl6,new THREE.Matrix4().compose(start,q,new THREE.Vector3(r,d.length(),r)),C(color));
      };
      const anchored=[];
      cables.forEach((x,i)=>{
        const skew=i%2?.6:-.6,y=POST+(i%3)*.05,at=u=>[x+skew*(2*u-1),y-.57*Math.sin(Math.PI*u),WIRE*(2*u-1)];
        for(const u of [0,1]){
          const [px,py,pz]=at(u);anchored.push([px,pz,.23]);
          box(B,px,0,pz,.39,.15,.39,'#9a8c80');
          cyl(B,px,.12,pz,.077,py-.11,metal,P.cyl8);cyl(B,px,.1,pz,.124,.48,metal,P.cyl8);
          cyl(B,px,py-.095,pz,.114,.15,ear,P.cyl8);
          box(X.OV,px,py-.032,pz,.11,.072,.19,metal);
        }
        for(let k=0;k<16;k++)strand(at(k/16),at((k+1)/16),.023,metal);
        for(const u of [.17,.33,.50,.67,.83]){
          const [px,py,pz]=at(u), bottom=py-.21;
          // A weathered bronze crimp physically clamps to the wire; the short
          // drop catches enough market light to read as attached after dark.
          cyl(X.OV,px,py-.034,pz,.059,.074,ear,P.cyl8);
          strand([px,py-.014,pz],[px,bottom,pz],.034,'#94775e');
          cyl(X.OV,px,bottom-.015,pz,.063,.09,metal,P.cyl8);
          X.OV.add(P.cone6,M(px,bottom-.11,pz,.146,.08,.146),C(metal));
          (lit?G:X.OV).add(P.ico1,M(px,bottom-.19,pz,.081,.081,.081),C(lit?'#ffd48d':'#e7d9bb'));
        }
        if(lit){pool(x,-1.9,2.40,'#f0b47f',.066);pool(x,1.9,2.40,'#f0b47f',.066);}
      });
      c.objects.marketAnchors=anchored;
      c.objects.marketWalkPlan={walkHalf:2.95,counterOffset:ZC,placements:market?.banks.reduce((n,b)=>n+b.x.length,0)||0, stallScale:scale, canopyMesh:awningBatch.tris>0,
        spans:cables.length,spanSupport:anchored.length,minLampHeight:POST-.57-.21-.272};
      c.group.userData.marketPlan=c.objects.marketWalkPlan;c.group.userData.marketAnchors=anchored;
      X.overhead();
      return { x:0,z:0,r:16,time:lit?'evening':undefined };
    });

    /* ---------------- Otto's Corner (frame: the shop's front line on its Market Row block, +z toward the row) */
    Sets.register('walk_otto', c => {
      const { PAL, C, P, M, S: B, box, cyl, house, bin, planter, lamp, glow: G } = c, X = extras(c), fz = 0;
      house({ style: 'brick', x: 0, z: -9.8, w: 9.0, d: 19.6, floors: 2, tint: '#7c5a48', roof: 'flat', shop: true, shopTint: C('#efe3cc') });
      box(B, 0, 0, fz + .9, 10, .01, 1.8, '#c3bfb6'); c.joints(-4.5, 4.5, .1, 1.8);
      box(B, 0, 0, fz + .02, 7.4, 3.25, .1, '#1f3a4a');
      box(B, .9, 0, fz + .06, 1.18, 2.35, .08, '#2b2420'); box(B, .9, .04, fz + .1, .98, 2.22, .05, '#7a2f26'); box(B, 1.27, 1.0, fz + .16, .05, .16, .05, '#e0b84d');
      box(B, .9, 0, fz + .2, 1.4, .1, .5, '#b3a892'); c.reflectivePane('Otto door glass', .9, 1.60, fz + .153, .72, .90);
      const glassMat = new THREE.MeshStandardMaterial({ color: '#d6ecf5', roughness: .08, metalness: .25, transparent: true, opacity: .16, depthWrite: false });
      const GZ = fz + .44;
      for (const [wx, ww] of [[-1.85, 2.9], [2.75, 1.7]]) {
        box(B, wx, .55, fz + .08, ww, 1.85, .06, '#4a3a2e');
        box(B, wx, 2.08, fz + .12, ww - .14, .03, .14, '#8a6446'); if (ww > 2) box(B, wx, 1.12, fz + .12, ww - .14, .03, .14, '#8a6446');
        for (let k = 0; k < Math.floor(ww / .42); k++) box(B, wx - ww / 2 + .2 + k * .42, 2.11, fz + .12, .24, .16 + (k % 3) * .04, .12, ['#c9a46a', '#d9473b', '#e9e2cc', '#2f6fc0'][k % 4]);
        G.add(P.box, M(wx, 2.3, fz + .14, ww - .2, .025, .05), C('#ffe9b8'));
        for (const s of [-1, 1]) box(B, wx + s * (ww / 2 - .035), .55, (fz + .05 + GZ) / 2, .07, 1.85, GZ - fz - .05, '#3a2b24');
        box(B, wx, 2.32, (fz + .05 + GZ) / 2, ww, .08, GZ - fz - .05, '#3a2b24'); box(B, wx, .55, (fz + .05 + GZ + .04) / 2, ww + .1, .08, GZ + .04 - fz - .05, '#3a2b24');
        const glass = c.add(new THREE.Mesh(new THREE.PlaneGeometry(ww - .14, 1.69), glassMat), false, false); glass.position.set(wx, .63 + 1.69 / 2, GZ); glass.renderOrder = 2; glass.name = 'shop window glass';
      }
      for (let k = 0; k < 4; k++) { const gx = -3 + k * .72, col = ['#d9473b', '#2f6fc0', '#1d1f24', '#f4c152'][k]; for (const s of [-1, 1]) B.add(P.sph, M(gx + s * .12, 1.55 + (k % 2) * .18, fz + .16, .11, .14, .1), C(col)); cyl(B, gx, 1.72 + (k % 2) * .18, fz + .16, .006, .3, '#e9e2cc', P.cyl6); }
      cyl(B, 2.75, .7, fz + .2, .17, .95, '#2f6fc0', P.cyl12); cyl(B, 2.75, 1.65, fz + .2, .01, .55, '#aab2bc', P.cyl6);
      { const x0 = -3.6, x1 = 3.6, n = 14, zf2 = fz + 1.25, y0 = 2.85, y1 = 2.4; for (let k = 0; k < n; k++) { const a = x0 + (x1 - x0) * k / n, b2 = x0 + (x1 - x0) * (k + 1) / n, col = C(k % 2 ? '#fff4e0' : '#7a2f26'), lo = col.clone().multiplyScalar(.8); X.OV.quad([a, y1, zf2], [b2, y1, zf2], [b2, y0, fz + .1], [a, y0, fz + .1], col, lo); X.OV.add(P.box, M((a + b2) / 2, y1 - .2, zf2, b2 - a, .2, .02), C(k % 2 ? '#fff4e0' : '#7a2f26')); } }
      board(c, X.lang, 'OTTO BOXING SHOP', 0, 3.45, fz + .1, 5.2, .62, 0, '#14202b', '#f4c152');
      window.KaiCampaign?.mount(c,'gloves',-3.98,1.76,fz+.11,.86,.645,0,X.lang);
      box(B, 3.9, 2.95, fz + .1, .05, .05, .7, '#2f3640'); board(c, X.lang, 'BOXING', 3.9, 2.62, fz + .78, .7, .32, Math.PI / 2, '#7a2f26', '#fff4e0'); board(c, X.lang, 'BOXING', 3.9, 2.62, fz + .78, .7, .32, -Math.PI / 2, '#7a2f26', '#fff4e0');
      bin(4.4, .5); planter(-4.0, .5, 1.3); lamp(-4.9, 1.6);
      X.overhead();
      return { x: 0, z: 2, r: 12, time: night(X.time) ? 'evening' : undefined };
    });

    /* ---------------- The Docks: the hangar's quay door (frame: the door, +z toward the quay) */
    Sets.register('walk_docks', c => {
      const { C, P, M, S: B, box, cyl, bin, shade, glow: G, pool } = c, X = extras(c), lit = night(X.time);
      // the hangar's front (the map's barrel vault is open at its ends: seen from the quay it showed the dark inside of the
      // vault): a corrugated gable with the big quay door, the hall behind it (floor, walls, roof, crates, the sodium lamps)
      { const R = 14.4, H0 = 4.2, H1 = 11.8, DW = 7.8, DH = 9.6, sh = new THREE.Shape();
        sh.moveTo(-R, 0); sh.lineTo(-DW, 0); sh.lineTo(-DW, DH); sh.lineTo(DW, DH); sh.lineTo(DW, 0); sh.lineTo(R, 0); sh.lineTo(R, H0);
        for (let k = 1; k <= 24; k++) { const a = k / 24 * Math.PI; sh.lineTo(R * Math.cos(a), H0 + H1 * Math.sin(a)); }
        sh.lineTo(-R, 0);
        const cv = document.createElement('canvas'); cv.width = 64; cv.height = 4; const g = cv.getContext('2d'); for (let x = 0; x < 64; x++) { const v = 150 + 50 * Math.cos(x / 64 * Math.PI * 4); g.fillStyle = `rgb(${v | 0},${v + 12 | 0},${v + 22 | 0})`; g.fillRect(x, 0, 1, 4); }
        const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8; c.disposables.push(tex);
        const wall = c.add(new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ map: tex, color: '#9fb0bc', roughness: .55, metalness: .35, side: THREE.DoubleSide })));
        wall.position.set(0, 0, -.12); wall.name = 'hangar gable'; wall.userData.fwSolid = true;
        box(B, 0, DH, -.05, DW * 2 + .5, .35, .3, '#5f6b74'); for (const s2 of [-1, 1]) box(B, s2 * (DW + .1), 0, -.05, .3, DH, .3, '#5f6b74'); // door frame
        for (const s2 of [-1, 1]) { box(B, s2 * (DW + 3.4), 0, .12, 6.4, DH + .3, .16, '#c8452f'); for (let k = 0; k < 7; k++) box(B, s2 * (DW + .5 + k * .95), .2, .22, .06, DH - .2, .04, '#a8392a'); box(B, s2 * (DW + 3.4), DH + .3, .1, 6.6, .12, .3, '#3b4350'); } // the slid-open door leaves on their rail
        // the hall is in the vault's shade: light walls and floor (corrugated sheet, concrete) so it reads as a hall, not a hole
        const D = 9; box(B, 0, -.02, -D / 2 - .1, DW * 2, .03, D, '#9a958a'); box(B, 0, 0, -D - .2, DW * 2, DH, .2, lit ? '#6a5e52' : '#a9b3bb'); box(X.OV, 0, DH, -D / 2 - .1, DW * 2, .2, D, '#7d858c');
        c.objects.fwHangarEdges=[[-DW,-D-.2,DW,-D-.2],
          [-DW,-D-.2,-DW,.0],[DW,-D-.2,DW,.0],
          [-R,-.10,-DW,-.10],[DW,-.10,R,-.10]];
        for (const s2 of [-1, 1]) {
          box(B, s2 * DW, 0, -D / 2 - .1, .2, DH, D, '#9aa5ae');
          // Faded safety stripes follow the open mouth, not across it.
          for(let k=0;k<9;k++)box(B,s2*(DW-.85),.011,-4.4+k*.78,.105,.008,.41,'#c6a255');
        }
        for (let k = -3; k <= 3; k++) box(B, k * 2.2, 0, -D - .05, .12, DH, .12, '#6f7a83'); // the back wall's frame
        for (const x of [-6.6, 6.6]) for (let k = 0; k < 3; k++) box(B, x, 2.2 + k * 2.4, -D - .02, 1.2, .9, .05, lit ? '#f0c070' : '#dfe9ef'); // high windows
        for (const [x, z, n] of [[-5.6, -6.5, 2], [-4.6, -7.4, 1], [5.2, -6.8, 2], [6.2, -5.2, 1]]) for (let k = 0; k < n; k++) c.prop('Dock_crate', x + k * .2, k * .72, z, k * .3) || box(B, x, k * .72, z, .9, .7, .9, '#8a6a48');
        for (const x of [-4.5, 0, 4.5]) { cyl(B, x, DH - 1.6, -4.5, .02, 1.4, '#2a2d33', P.cyl6); G.add(P.box, M(x, DH - 1.75, -4.5, .5, .12, .5), C(lit ? '#ffb45a' : '#c9b48a')); if (lit) pool(x, -4.5, 3.2, '#eee3d2'); }
        for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; box(B, 2.4 * Math.cos(a), -.005, -5.6 + 2.4 * Math.sin(a), .55, .012, .12, '#e0b84d', -a); } // the painted circle on the hall floor (the films' fight venue)
      }
      const put = (name, x, z, ry = 0, y = 0, s = 1) => c.prop(name, x, y, z, ry, 1, s) || (box(B, x, y, z, .9 * s, .7 * s, .9 * s, '#8a6a48', ry), false);
      for (const [x, z, ry] of [[-11.5, 2.2, .1], [-10.4, 2.4, -.2], [-11.1, 3.4, .3]]) put('Pallet', x, z, ry);
      for (const [x, z, ry, y] of [[-11.5, 2.2, .1, .14], [-10.6, 2.3, -.15, .14], [-11.1, 2.25, .05, .86], [-12.6, 3.6, .4, 0], [-9.3, 4.1, -.3, 0]]) put('Dock_crate', x, z, ry, y);
      put('Cargo', -11.1, 3.4, .3, .14);
      for (const [x, z, k] of [[9.2, 2.0, 'rust'], [9.9, 2.4, 'blue'], [9.4, 2.9, 'red'], [10.6, 1.9, 'rust'], [10.4, 3.1, 'green']]) put('Oil_drum_' + k, x, z, x);
      put('Rope_coil', 7.4, 4.0, .6); put('Rope_coil', -7.8, 4.4, -.2);
      // work lamps on posts each side of the door (the hangar's sodium light)
      for (const s of [-1, 1]) {
        const x = s * 8.7; cyl(B, x, 0, .9, .07, 3.1, '#3b4350', P.cyl8); box(B, x, 3.05, .9, .5, .06, .1, '#3b4350');
        if (!c.prop('Work_lamp', x, 3.1, 1.0, s * .4)) box(B, x, 2.9, 1.0, .3, .2, .3, '#2a2d33');
        G.add(P.box, M(x, 2.92, 1.08, .26, .06, .2), C('#ffcf8a')); if (night(X.time)) pool(x * .8, 2.6, 3.4, '#f3e8d5');
      }
      // Against the door leaf, outside the open mouth and the quay walking line.
      bin(...DOCK_LITTER_BIN, false);
      board(c, X.lang, 'DOCKSIDE HANGAR', 0, 10.55, .14, 6.2, .95, 0, '#1d2430', '#f4c152');
      // The shared slab paint continues up to the door; no box-shaped shade patch.
      X.overhead();
      return { x: 0, z: 3, r: 12, time: night(X.time) ? 'evening' : undefined };
    });
    Sets.register('walk_basement', c => {
      const { C, P, M, S: B, box, cyl, glow: G } = c, X = extras(c);
      for (const [x, z, k] of [[-4.6, 2.6, 'rust'], [-5.2, 3.2, 'red'], [-4.2, 3.4, 'blue']]) c.prop('Oil_drum_' + k, x, 0, z, x);
      for (const [x, z, ry, y] of [[4.8, 2.4, .2, 0], [5.6, 2.9, -.3, 0], [5.1, 2.6, .1, .72]]) if (!c.prop('Dock_crate', x, y, z, ry)) box(B, x, y, z, .9, .7, .9, '#8a6a48', ry);
      cyl(B, -3.2, 0, .5, .06, 2.8, '#3b4350', P.cyl8); if (!c.prop('Work_lamp', -3.2, 2.8, .6, .3)) box(B, -3.2, 2.7, .6, .3, .2, .3, '#2a2d33'); G.add(P.box, M(-3.2, 2.62, .68, .24, .06, .2), C('#ff6a5a'));
      board(c, X.lang, 'THE BASEMENT', 0, 2.25, .16, 2.4, .42, 0, '#1a0d10', '#ff4b5c');
      X.overhead();
      return { x: 0, z: 3, r: 10, time: night(X.time) ? 'evening' : undefined };
    });
    return true;
  }

  /** The kit and the models the sets use: never longer than ms (what is not ready is built from the films' generated pieces,
   * and a later walk uses the models once they are cached). */
  function prepare(ms = 6000, tier = 'high') {
    const kit = window.StorySets?.ready ? window.StorySets.ready().catch(() => null) : Promise.resolve(null);
    const models = window.CityAssets?.ready ? window.CityAssets.ready(ms, [...modelNames(tier), ...PUBLIC_ART]).catch(() => null) : Promise.resolve(null);
    return Promise.race([Promise.all([kit, models, window.FreeWalkContainerDetail?.prepare(), window.FreeWalkHarborDetail?.prepare(ms), window.FreeWalkMarketStalls?.prepare()]), new Promise(r => setTimeout(r, ms + 500))]).then(() => true, () => false);
  }

  /** Builds the story places into the walk scene. */
  const drain = steps => { for (;;) { const r = steps.next(); if (r.done) return r.value; } };
  const build = o => drain(steps(o));
  function* steps({ map, scene, renderer, time = 'morning', lang = 'en', tier = 'high' } = {}) { // the same with pauses (slices.js)
    const Sets = window.StorySets; if (!Sets || !window.GlorylandMap?.kit || !register()) return null;
    const city = window.CityAssets?.cached ? window.CityAssets.cached(modelNames(tier)) : {};
    if (tier === 'low') { city.oldtown = null; city.station = null; } // the light path: generated houses and stop (the films' fallback pieces)
    for (const g of Object.values(city)) if (g?.scene) prepModel(g, renderer);
    const F = frames(map.layout), sets = [], views = {}, discs = [], used = new Set(Object.values(city).filter(Boolean));
    const fw = { city, lang, time };
    const tmp = new THREE.Scene();
    for (const [id, f] of Object.entries(F)) {
      let set;
      yield;
      try { const o = { renderer, shadows: true, city, fw }; set = Sets.steps ? yield* Sets.steps('walk_' + id, tmp, o) : Sets.build('walk_' + id, tmp, o); yield; } catch (x) { console.warn('walk set', id, x); continue; }
      // the walk has its own light: the set's sun, sky light and ambient go
      for (const o of [...set.group.children]) if (o.isLight || o === set.sun?.target) set.group.remove(o);
      const g = set.group; g.position.set(f.x, f.y, f.z); g.rotation.set(0, f.ry, 0); g.updateMatrix(); g.matrixAutoUpdate = false; g.name = 'walk set ' + id;
      // walkable surfaces and walls (not leaves, glass, light, wires or awnings)
      g.traverse(o => { if (!o.isMesh) return; const n = o.name || ''; if (o.userData.fwSolid === undefined) o.userData.fwSolid = !/leaves|glass|glow|light pools|overhead|panes|sheen|contact shade|leaf/.test(n) && !o.material?.transparent && !o.material?.blending; });
      // window depth on the set's facades (the same as the town's)
      const styles = set.objects.fwStyles?.() || [], houses = g.children.find(o => o.name === 'houses (map pieces)');
      if (houses && renderer?.capabilities?.isWebGL2 !== false && tier !== 'low') houses.children.slice(1).forEach((m, i) => { if (styles[i] && m.material) window.FreeWalkLook?.relief(m.material, styles[i], S); });
      yield;
      const fronts = (id === 'gym' || id === 'market') ? window.CityStorefronts?.build({ lang, tier, section: id }) : null;
      if (fronts) g.add(fronts.group);
      const service=set.objects.marketService, attendance=service&&!service.closed
        ? window.FreeWalkVenueAttendants?.mount(g,service.attendants,{tier}) : null;
      if(service)g.userData.marketService={closed:service.closed,closedNotices:service.closedNotices,
        stats:()=>attendance?.stats() || null};
      scene.add(g);
      sets.push({ id, set, fronts, attendance, frame: f, centre: new THREE.Vector3(f.x, f.y, f.z), stalls: set.objects.marketStalls || [], lod: set.objects.fwLod || [] });
    }
    // QA / story views: where to stand and which way the camera looks (yaw: the camera's side of the player)
    const v = (name, id, lx, lz, turn = 0) => { const f = F[id]; if (!f) return; const p = toWorld(f, lx, lz); views[name] = { x: p.x, z: p.z, yaw: f.ry + turn }; };
    v('gym', 'gym', -.35, 12.2); v('busstop', 'gym', -9.0, 13.1, .25); v('market', 'market', 0, 1.0); v('otto', 'otto', .9, 2.6); v('docks', 'docks', 2.5, 4.2, .45); v('basement', 'basement', 0, 4.0);
    // trunks and posts are thin: they block the walk as discs
    const disc = (id, lx, lz, r) => { const f = F[id]; if (!f) return; const p = toWorld(f, lx, lz); discs.push([p.x, p.z, r]); };
    disc('docks', ...DOCK_LITTER_BIN, .32);
    for (const [x, z] of [[-4.6, 13.05], [6.2, 13.05], [-13.0, 12.9]]) disc('gym', x, z, .25); disc('gym', 11.4, 12.35, .45);
    for(const s of sets) for(const [x,z,u,v] of [...(s.set.objects.fwShelterEdges||[]),...(s.set.objects.fwHangarEdges||[])]){
      const n=Math.ceil(Math.hypot(u-x,v-z)/.19);
      for(let j=0;j<=n;j++)disc(s.id,x+(u-x)*j/n,z+(v-z)*j/n,.065);
    }
    for (const s of sets) for (const [x,z,r] of [...(s.set.objects.marketAnchors||[]),...(s.set.objects.marketTrunks||[]),...(s.set.objects.marketParasols||[]).map(({x,z})=>[x,z,.25])]) disc(s.id,x,z,r);
    disc('otto', -4.9, 1.6, .25); for (const s of [-1, 1]) disc('docks', s * 8.7, .9, .25); disc('basement', -3.2, .5, .2);
    yield;
    const bookshop = window.FreeWalkBookshopDetail?.mount(map, scene, lang);
    const V = new THREE.Vector3();
    function update(p, camera) {
      bookshop?.update(p, camera);
      for (const s of sets) {
        const d = Math.hypot(p.x - s.frame.x, p.z - s.frame.z); s.set.group.visible = d < 260;
        if (!s.set.group.visible || !camera) continue;
        s.attendance?.update(p,camera);
        s.fronts?.update(p, camera);
        if (s.stalls.length) window.FreeWalkMarketStalls?.update(s.stalls,p,tier==='low'?0:2);
        for (const h of s.lod) { V.copy(h.at).applyMatrix4(s.set.group.matrixWorld); const dd = camera.position.distanceTo(V); for (const m of h.detail) m.visible = dd < 16; for (const m of h.trim) m.visible = dd < 26; }
      }
    }
    function stats() { const out = {}; for (const s of sets) out[s.id] = s.set.stats(); return out; }
    function marketStats() {
      const market = sets.find(s => s.id === 'market');
      return market ? { stock: market.set.objects.marketStockSlots || 0, authored: market.stalls.filter(s => s.ready).map(s => s.id), fallback: market.stalls.filter(s => !s.ready).map(s => s.id) } : null;
    }
    function dispose() { bookshop?.dispose(); for (const s of sets) { scene.remove(s.set.group); try { s.stalls.forEach(o => o.dispose?.()); s.fronts?.dispose(); s.attendance?.dispose(); s.set.dispose(); } catch (x) { console.warn('walk set dispose', x); } } sets.length = 0; for (const g of used) disposeGPU(g); }
    // road paint the sets cover (a crossing painted across Market Row's aisle): { x, z, ry, hw, hd } metres
    const marks = F.market ? [{ ...toWorld(F.market,7.5,0), ry:F.market.ry, hw:70.5, hd:9.8 }] : [];
    // map pieces the sets stand in for, cut out above the ground: the hangar's end (its closing face was dark from the quay: it
    // faced into the hall), its door quad, side doors and sign at the quay end (the docks set has the gable, door and sign)
    const cuts = F.docks ? [{ x: F.docks.x, z: F.docks.z, ry: 0, hw: 15, hd: .45, yMin: F.docks.y + .3 }] : [];
    return { sets, views, discs, marks, cuts, update, stats, marketStats, dispose, frames: F, models: Object.fromEntries(Object.entries(city).map(([k, g]) => [k, !!g])) };
  }

  /** The town's own street trees and lamps near the player, in the films' detail (city-trees.js trees, the Blender street
   * lamp): the nearest ones (within `reach` m, at most MAX of each) are drawn as instances of the detailed pieces and their
   * low map copies are hidden; the rest of the town keeps the map's. Refreshed when the player has moved a few metres.
   * Positions, trunks and collision are the map's (nothing moves). */
  function dressing({ map, scene, city, time = 'morning', tier = 'high', reach = 64 } = {}) {
    if (tier === 'low' || !window.CityTrees) return null;
    const L = map.layout, inst = L.inst || {}, made = [], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), SC = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
    const kinds = [];
    const hash = (x, z) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    const mf = L.marketFrame, inMarket = (x, z) => { const [u, w] = marketUW(mf, x / S, z / S); return u > -6 && u < 56 && Math.abs(w) < 16; };
    /** One kind: the map's instanced mesh `src` and its list, drawn near by `parts` [{ geometry, material }] instanced. */
    function kind(src, parts, place, MAX, label=src?.mesh?.name) {
      if (!src?.mesh || !src.list?.length || !parts.length) return;
      const orig = src.list.map((o, i) => { const m = new THREE.Matrix4(); src.mesh.getMatrixAt(i, m); return m; });
      // positions and the detailed piece's turn and size, worked out once (the refresh only measures distances)
      const xs = new Float32Array(src.list.length), zs = new Float32Array(src.list.length), q = src.list.map((o, i) => { xs[i] = o.x * S; zs[i] = o.z * S; return orig[i].elements[0] !== 0 ? place(o, xs[i], zs[i]) : null; });
      const meshes = parts.map(({ geometry, material, cast = true, before }) => { const im = new THREE.InstancedMesh(geometry, material, MAX); im.count = 0; im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = true; im.name = 'street detail'; im.userData.dressingForm = label; if (before) im.onBeforeRender = before; scene.add(im); made.push(im); return im; });
      kinds.push({ src, orig, meshes, xs, zs, q, MAX, label, shown: new Set() });
    }
    // Mixed shade and narrow street trees, softer long-leaf park groups, and coastal
    // palms. Only swap art at existing trunks: routes, tree footprints and overhead
    // art remain authoritative. Retain the original total of 36 high-tier slots.
    const hasPalm = window.CityTrees.FORMS.includes('palm') && !!inst.palms?.list?.length;
    const forms = window.CityTrees.FORMS.includes('willow') ?
      [['broad',hasPalm?14:18],['upright',12],['willow',6],...(hasPalm?[['palm',4]]:[])] : [['broad',22],['upright',14]];
    const parks = (L.blocks || []).filter(b => b.kind === 'park');
    const inPark = (o) => o.parkTone || parks.some(b =>
      (o.x-b.x)**2+(o.z-b.z)**2 < (Math.min(b.w,b.d)*.52)**2);
    const treeForm = (o,x,z) => {
      const h = hash(x+19,z-31);
      if (window.CityTrees.FORMS.includes('willow') && inPark(o)) return h < .50 ? 'willow' : h < .68 ? 'upright' : 'broad';
      if (inMarket(x,z)) return 'upright';
      return h < .29 ? 'upright' : 'broad';
    };
    for (const [form,MAX] of forms) {
      const src = form === 'palm' ? inst.palms : inst.trees;
      if (!src?.list?.length) continue;
      const T = window.CityTrees.template(form), wood = window.CityTrees.mesh(T.wood, 'tree wood', 'wood'), leaf = window.CityTrees.mesh(T.leaf, 'tree leaves', 'leaf');
      const factor = { upright:1.7, willow:1.53, broad:1.6, palm:1.92 }[form];
      kind(src, [{ geometry: wood.geometry, material: wood.material }, { geometry: leaf.geometry, material: leaf.material, before: leaf.onBeforeRender }],
        (o, x, z) => form === 'palm' || treeForm(o,x,z) === form ?
          { s: (o.s || 1) * factor * (.94 + .12 * hash(x, z)), ry: hash(z, x) * 6.283,
            sx: .86 + .26 * hash(x+4,z), sy: .94 + .14 * hash(x,z+7) } : null, MAX, form);
    }
    // street lamps: the Blender lamp (street-props.py); lantern glass lit at dusk and at night
    const kit = window.CityAssets?.propKit?.(city), lampParts = kit?.get('Lamp');
    if (lampParts) {
      const lit = time === 'evening' || time === 'night', parts = [];
      const mats = { matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42 }), glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
        lantern: lit ? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) : new THREE.MeshStandardMaterial({ color: '#c9d4d6', roughness: .2 }) };
      for (const [cls, q] of Object.entries(lampParts)) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.n, 3)); g.setAttribute('color', new THREE.BufferAttribute(q.c, 3)); g.computeBoundingSphere();
        parts.push({ geometry: g, material: mats[cls] || mats.matte, cast: cls === 'matte' });
      }
      made.push(...Object.values(mats).map(m => ({ dispose: () => m.dispose() })));
      kind(inst.lamps, parts, o => ({ s: 1, ry: (o.ry || 0) + Math.PI / 2 }), 32);
    }
    let at = null, turn = 0;
    function update(p) {
      // one kind a frame (trees, then the other trees, then lamps), after every 6 m walked: no frame does it all
      if (turn === 0) { if (at && Math.hypot(p.x - at.x, p.z - at.z) < 6) return; at = { x: p.x, z: p.z }; }
      const k = kinds[turn]; turn = (turn + 1) % Math.max(1, kinds.length); if (!k) return;
      {
        const near = [], r2 = reach * reach, list = k.src.list;
        for (let i = 0; i < list.length; i++) { if (!k.q[i]) continue; const dx = k.xs[i] - at.x, dz = k.zs[i] - at.z, d2 = dx * dx + dz * dz; if (d2 < r2) near.push({ i, d: d2, x: k.xs[i], y: (list[i].y || 0) * S, z: k.zs[i], q: k.q[i] }); }
        near.sort((a, b) => a.d - b.d); near.length = Math.min(near.length, k.MAX);
        const now = new Set(near.map(n => n.i));
        for (const i of k.shown) if (!now.has(i)) k.src.mesh.setMatrixAt(i, k.orig[i]);
        near.forEach((n, j) => { k.src.mesh.setMatrixAt(n.i, ZERO); M4.compose(P.set(n.x, n.y, n.z), Q.setFromEuler(E.set(0, n.q.ry, 0)), SC.set(n.q.s * (n.q.sx || 1), n.q.s * (n.q.sy || 1), n.q.s / (n.q.sx || 1) ** .35)); for (const m of k.meshes) m.setMatrixAt(j, M4); });
        for (const m of k.meshes) { m.count = near.length; m.instanceMatrix.needsUpdate = true; }
        k.src.mesh.instanceMatrix.needsUpdate = true; k.shown = now;
      }
    }
    function dispose() { for (const k of kinds) { for (const i of k.shown) k.src.mesh.setMatrixAt(i, k.orig[i]); k.src.mesh.instanceMatrix.needsUpdate = true; } for (const m of made) { if (m.isObject3D) { scene.remove(m); m.geometry?.dispose(); m.material?.dispose?.(); } else m.dispose(); } }
    const stats = () => kinds.map(k => ({ kind: k.src.mesh.name, form:k.label, shown: k.shown.size }));
    return { update, dispose, stats };
  }

  window.FreeWalkSets = { skip, frames, prepare, build, steps, dressing, register, MODELS, modelNames, PUBLIC_ART, WORDS };
})();
