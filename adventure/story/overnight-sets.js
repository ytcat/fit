/* Small stage at the actual Crimson Big Top geometry, plus the gym's overnight lighting cue. */
(() => {
  const UNIT = 3;
  const LABEL = { en: 'KAI ROO EXHIBITION TENT', he: 'אוהל תצוגה של קאי רו', ru: 'ВЫСТАВОЧНЫЙ ШАТЁР КАЯ РУ' };
  function marquee(c, w, h, y, z) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 210;
    const g = cv.getContext('2d'), text = LABEL[c.opts.lang] || LABEL.en;
    g.fillStyle = '#421c28'; g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = '#be9453'; g.lineWidth = 9; g.strokeRect(14, 15, cv.width - 28, cv.height - 30);
    g.strokeStyle = '#785236'; g.lineWidth = 3; g.strokeRect(30, 29, cv.width - 60, cv.height - 58);
    g.fillStyle = '#ffe9bb'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = c.opts.lang === 'he' ? 'rtl' : 'ltr';
    g.font = '800 70px system-ui,sans-serif'; g.fillText(text, cv.width / 2, cv.height / 2, cv.width - 130);
    const texture = new THREE.CanvasTexture(cv); texture.encoding = THREE.sRGBEncoding;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
    plate.position.set(0, y, z); plate.name = 'Kai Roo entrance marquee (cinema)'; c.add(plate, false, false); c.disposables.push(texture);
  }
  function register() {
    const Sets = window.StorySets; if (!Sets || Sets.ids().includes('dream_fair_departure')) return;
    Sets.register('dream_fair_departure', c => {
      const { K, S, C, P, M, box, cyl, glow, pool, objects } = c;
      const tent = { walk: true, overhead: new K.Batch(), solid: new K.Batch(), parkTrim: new K.Batch() };
      // Exact walking tent pattern, dimensions, seams and rolled entrance, at film-local coordinates.
      K.fairCanvas(tent, 0, 0, 1.85, 1.27, 1.02, 0, '#a93246', '#f6dfc1', 14, true);
      K.fairChampionGallery(tent, {x:0,z:0}, 0);
      const canvas = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
      for (const [name, batch] of [['canvas lower walls', tent.solid], ['canvas door trim', tent.overhead], ['canvas roof', tent.fairTentRoof], ['gallery floor runner', tent.parkTrim]]) {
        if (!batch?.tris) continue;
        const m = new THREE.Mesh(batch.geometry(), canvas); m.name = name; m.scale.setScalar(UNIT); c.add(m, true, true);
      }
      if (tent.championArt?.tris) {
        const artMat = new THREE.MeshBasicMaterial({ color: 0x281d23, side: THREE.DoubleSide, toneMapped: false });
        const art = new THREE.Mesh(tent.championArt.geometry(), artMat);
        art.name = 'Kai exhibition originals (cinema)'; art.scale.setScalar(UNIT); c.add(art, false, false);
        let alive = true;
        const tex = new THREE.TextureLoader().load('./assets/adventure/champion-gallery.webp?v=20261201ChampionGallery1', texture => {
          if (alive) { artMat.color.set(0xffffff); artMat.map = texture; artMat.needsUpdate = true; }
        });
        tex.encoding = THREE.sRGBEncoding; c.disposables.push(tex, {dispose() { alive = false; }});
      }
      const front = tent.fairTentEntrance.frontZ * UNIT;
      marquee(c, 4.04, .69, 3.63, 5.88);
      box(S, 0, -.17, 3, 46, .17, 30, '#6c5453');
      box(S, 0, -.018, 10.05, 19.2, .018, 12.3, '#a58371');
      box(S, 0, .002, (front + 7.2)/2, 2.3, .023, 7.2-front, '#713a3d');
      for (const x of [-1.1, 1.1]) box(S, x, .024, (front + 7.2)/2, .032, .003, 7.2-front, '#c29b61');
      for (let i = 0; i < 12; i++) {
        const x = (i - 5.5) * 1.52;
        box(S, x, -.002, 8.15, .022, .003, 7.2, '#927568');
        box(S, x + .58, -.002, 11.78, 1.5, .003, .022, '#927568');
      }
      for (const x of [-2.16, 2.16]) {
        cyl(S, x, .02, front + .69, .07, 1.11, '#b68b50', P.cyl12);
        glow.add(P.sph, M(x, 1.28, front + .69, .14, .16, .14), C('#ffbe6d'));
        cyl(S, x, 1.33, front + .69, .16, .08, '#513935', P.cyl12);
        pool(x, front + .69, 2.45, '#ffb96a');
      }
      // Warm bulbs near the entrance; colorful festoon lines across the path behind the Lion.
      const colors = ['#ffce73', '#fa9b8f', '#9ed9e9', '#ffe3ad'];
      for (const [row, z] of [[0, 5.93], [1, 10.8], [2, 13.85]]) {
        const n = row ? 18 : 15, half = row ? 9.0 : 2.17;
        const y = row ? 4.25 : 3.14;
        if (row) for (const x of [-half, half]) cyl(S, x, 0, z, .07, y + .33, '#352239', P.cyl12);
        const point = u => [half * (u * 2 - 1), y - (row ? .72 : .22) * 4 * u * (1-u), z];
        for (let j = 0; j <= n; j++) {
          const [x, yy, zz] = point(j / n);
          glow.add(P.sph, M(x, yy, zz, .065, .092, .065), C(colors[(j + row) % colors.length]));
          if (j < n) {
            const q = point((j+1)/n), dx = q[0] - x, dy = q[1] - yy;
            S.add(P.box, M((x+q[0])/2, (yy+q[1])/2, zz, Math.hypot(dx,dy), .024, .022, 0, 0, Math.atan2(dy,dx)), C('#342438'));
          }
        }
      }
      for (const [x,z] of [[-6.2,6.1],[6.7,7.8],[-7.1,12.7],[7.6,12.7]]) {
        c.lamp(x,z);
      }
      for (const [x,z,col] of [[-11.6,3.4,'#6e466c'],[11.8,3.4,'#466472'],[-9.9,15.8,'#705361'],[10.5,17.6,'#436a65']]) {
        box(S,x,0,z,4.0,2.1,2.4,col); box(S,x,2.1,z,4.35,.21,2.58,'#322037');
        for(let j=0;j<9;j++) glow.add(P.sph,M(x+(j-4)*.39,2.20,z+1.32,.07,.07,.07),C(colors[j%4]));
      }
      c.bin(-4.8,7.16); c.planter(5.0,6.55,1.5);
      window.KaiCampaign?.mount(c, 'exhibit', 3.52, 2.08, 4.86, 1.83, 1.37, .53, c.opts.lang);
      objects.tune = (scene,set) => {
        scene.background = new THREE.Color('#171a38');
        scene.fog = new THREE.Fog('#211a38', 17, 56);
        set.sun.color.set('#92a3ec'); set.sun.intensity = .51;
        set.group.traverse(o => {
          if (o.isHemisphereLight) { o.color.set('#b6c7ff'); o.groundColor.set('#79505b'); o.intensity = .55; }
          if (o.isAmbientLight) o.intensity = .19;
        });
        const light = new THREE.PointLight('#ffbc80', 2.5, 11, 1.35),
          bounce = new THREE.PointLight('#dc90ce', 1.55, 11, 1.4);
        light.position.set(-1.9, 3.45, front + 2.35);
        bounce.position.set(3.55, 2.63, front + .6);
        const exhibit = new THREE.PointLight('#ffdbab', 2.0, 8, 1.45);
        exhibit.position.set(-.3, 3.1, 0.65);
        set.group.add(light,bounce,exhibit);
      };
      return { x: 0, z: 5, r: 13, time: 'evening' };
    });
  }

  function mount(spec, set) {
    if (!spec.overnight) return null;
    const O = new THREE.Group(); O.name = 'gym sleeping alcove'; set.group.add(O);
    // Owned meshes: dispose with the film without ever touching borrowed cast or set materials.
    const materials = new Map();
    const material = (color, basic = false) => {
      const k = color + basic;
      if (!materials.has(k)) materials.set(k, basic ? new THREE.MeshBasicMaterial({color}) :
        new THREE.MeshStandardMaterial({color, roughness:.88}));
      return materials.get(k);
    };
    function cube(name, pos, size, col, basic) {
      const o = new THREE.Mesh(new THREE.BoxGeometry(...size), material(col,basic));
      o.name = name; o.position.fromArray(pos); o.receiveShadow = !basic; O.add(o); return o;
    }
    const bedX = 9.80, bedZ = 10.2;
    for (const x of [bedX - .41, bedX + .41]) for (const z of [bedZ - 1.0, bedZ + 1.0])
      cube('cot steel leg',[x,.21,z],[.055,.41,.055],'#374052');
    cube('cot frame',[bedX,.41,bedZ],[.94,.11,2.18],'#374052');
    cube('cot mattress',[bedX,.525,bedZ],[.92,.14,2.10],'#cbc3ad');
    cube('folded quilt',[bedX,.613,bedZ+.30],[.91,.09,1.46],'#3f576e');
    cube('cot pillow',[bedX,.637,bedZ-.72],[.68,.13,.35],'#dfd4b8');
    for(let i=0;i<7;i++) cube('quilt channel',[bedX,.660,bedZ-.37+i*.21],[.88,.009,.012],'#516d80');
    cube('wooden bedside shelf',[10.38,.76,8.44],[.58,.092,.61],'#8c684b');
    cube('alcove wood post',[8.98,1.26,8.30],[.10,2.52,.14],'#664a36');
    cube('alcove half-wall',[9.99,.59,8.34],[2.11,1.18,.18],'#a17a60');
    cube('wall trim',[9.99,1.19,8.34],[2.17,.07,.24],'#7d5943');
    cube('switch plate',[8.898,1.54,8.30],[.034,.19,.13],'#dfceac');
    cube('switch toggle',[8.877,1.55,8.3],[.019,.053,.032],'#58453d');
    cube('small lamp stem',[10.37,1.04,8.41],[.062,.46,.066],'#504745');
    const shade = cube('warm bedside lamp shade',[10.37,1.30,8.41],[.28,.22,.28],'#ffe1a6',true);
    const lamp = new THREE.PointLight('#ffc27d',2.2,9.2,1.25);
    lamp.position.set(10.37,1.39,8.45); O.add(lamp);
    const daylight = new THREE.PointLight('#ffd7a0',0,14,1.35);
    daylight.position.set(6.4,3.25,-5.65); O.add(daylight);

    const hemi = set.group.children.find(o => o.isHemisphereLight), ambient = set.group.children.find(o => o.isAmbientLight),
      glow = set.group.getObjectByName('glow'), pools = set.group.getObjectByName('light pools');
    const sunNight = new THREE.Color('#7591da'), sunDay = new THREE.Color('#ffdbab'),
      floorNight = new THREE.Color('#3d4059'), floorDay = new THREE.Color('#a48464'),
      skyNight = new THREE.Color('#afb6ed'), skyDay = new THREE.Color('#fff1dc');
    const gl = glow?.geometry.attributes.color, original = gl?.array.slice();
    const litShade = new THREE.Color('#ffe1a6'), unlitShade = new THREE.Color('#673b2d');
    let lastSun = NaN, lastLamp = NaN;
    const smooth = p => {const a=Math.min(1,Math.max(0,p));return a*a*(3-2*a)};
    function frame(sun, elapsed) {
      const lit = 1 - smooth((elapsed-1.71)/.36);
      if (lit !== lastLamp) {
        lamp.intensity = 2.75 * lit;
        shade.material.color.copy(unlitShade).lerp(litShade,lit);
        lastLamp = lit;
      }
      if (sun === lastSun) return;
      lastSun = sun;
      if (set.sun) {set.sun.intensity = .11 + 1.22 * sun; set.sun.color.copy(sunNight).lerp(sunDay,sun);}
      if (hemi) {hemi.intensity = .18 + .60 * sun;hemi.color.copy(skyNight).lerp(skyDay,sun);hemi.groundColor.copy(floorNight).lerp(floorDay,sun);}
      if (ambient) ambient.intensity = .045 + sun*.135;
      if (pools) { pools.visible = sun > 0; pools.material.opacity = sun * sun; }
      daylight.intensity = .84*sun;
      if (gl) {
        for(let i=0; i<gl.count; i++) {
          const j=i*3,r=original[j],g=original[j+1],b=original[j+2];
          gl.setXYZ(i,r*(.055+.945*sun),g*(.10+.90*sun),b*(.23+.77*sun));
        }
        gl.needsUpdate = true;
      }
    }
    frame(0,0);
    return { frame, dispose() {
      O.removeFromParent();
      O.traverse(o => o.geometry?.dispose());
      for(const m of materials.values()) m.dispose();
    } };
  }

  register();
  window.OvernightSets = { register, mount };
})();
