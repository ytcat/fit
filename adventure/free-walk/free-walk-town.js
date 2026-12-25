/* Free walk (GOTR-0118): the whole Gloryland town at street level. The town is the map itself (gloryland-map.js, the same
 * layout, buildings, signs, trees and coast as the Adventure map), built once in metres (3 m per map unit, the story sets'
 * scale) with a walkable curb and the signs in the player's language. On top of it, at street level:
 *   - where a person can stand: a height field of the town rendered once from above on the GPU (everything solid, not trees
 *     or people), joined to the street network (roofs and water are left out), tree trunks and lamp posts as small discs;
 *   - cars that drive the streets (the map's grid streets and main roads, right-hand traffic, turning at crossings) and
 *     always stop before a person in their path; one instanced mesh;
 *   - people walking the pavements around the blocks near the player (StreetLife walkers, one draw call each), streamed:
 *     only the ones near the player exist;
 *   - a fine grain on the painted ground (asphalt, paving) so it holds up close.
 * Draw calls stay flat (the map is ~30 merged meshes) and nothing is rebuilt while walking.
 * The look (owner 2026-11-25, GOTR-0125): the story places are the films' street (free-walk-sets.js: Bruno's Gym and the bus
 * stop, Market Row round Hazel's stall, Otto's Corner, the Docks), the picture is drawn like the films (free-walk-look.js:
 * full screen resolution, the films' light for the story's time of day, a sun shadow round the player, image-based light,
 * sharper facades with windows that have depth), and the merged meshes are cut into tiles so only what is near is drawn.
 *
 *   FreeWalkTown.prepare(ms, progress?) -> Promise   the films' kit and street models (at most ms; call before build)
 *   FreeWalkTown.build({ renderer, time: 'morning' | 'day' | 'evening' | 'night', quality, lang, defer }) -> town
 *     defer: the GPU warm-up is left to town.ready(progress(f), alive()) -> Promise (in slices, the page never frozen)
 *     town.scene, town.grid (FreeWalkCore.grid), town.places [{ id, x, z, r, spawn }], town.targets { id: { x, z } },
 *     town.update(dt, player {x, z}, camera), town.blocked(x, z) (cars), town.snapshot(), town.dispose()
 *     town.views { gym, busstop, market, otto, docks, basement: { x, z, yaw } } (the films' views of the story places),
 *     town.look() (picture settings), town.quality(level | null) (pin the look's ladder; QA), town.settled() -> Promise
 * World: metres, x east, z south, y up. */
(() => {
  'use strict';
  const Core = () => window.FreeWalkCore;
  const S = 3, CELL = .5;
  const BOUNDS = { x0: -114, x1: 118, z0: -88, z1: 68 }; // map units: the land and its coast
  const REACH = { oldtown: 30, market: 28, docks: 34, downtown: 44, neon: 40, dome: 18, hill: 30, tech: 22, fair: 24, cove: 22, fort: 24 }; // map units
  const STREET_LIFE = new Set(['people', 'people moving', 'cars', 'cars moving', 'trams moving', 'carlights moving']); // replaced at street level
  const SOLID = name => name === 'solid' || name === 'ground' || name === 'lit' || name === 'containers' || name.startsWith('facade ');
  const solidMesh = o => o.isMesh && (SOLID(o.name) || o.userData.fwSolid === true); // the map's solid batches and the story sets' walls and floors
  const TRUNK = { trees: .45, pines: .42, palms: .32, lamps: .2, bushes: .6, umbrellas: .22 }; // metres per unit instance scale
  const MAX_CARS = 12, MAX_WALKERS = 10, NEAR_CARS = 5;
  const rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // Partition only the walking renderer's large static vegetation batches.
  // The street's collision/navigation bake and its overview map keep their
  // existing logical positions and geometry. Each batch gets real local-space
  // bounds so Three's view and shadow frusta can reject it independently.
  function tileVegetation(map, size = 96) {
    const T = THREE, group = map.group, cell = size / (map.layout.scale || 1);
    const records = [], matrix = new T.Matrix4(), color = new T.Color();
    const center = new T.Vector3(), sphere = new T.Sphere(), reach = new T.Vector3();
    const preserve = ['trees', 'pines', 'bushes', 'palms'];
    for (const name of preserve) {
      const item = map.layout.inst[name], source = item?.mesh;
      if (!source || source.parent !== group || source.count < 24 || item.list.length !== source.count) continue;
      const geometry = source.geometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const bounds = geometry.boundingSphere, cells = new Map(), slots = [];
      for (let i = 0; i < item.list.length; i++) {
        const {x,z} = item.list[i], key = Math.floor(x / cell) + ':' + Math.floor(z / cell);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(i);
      }
      if (cells.size < 2) continue;
      const parts = [];
      for (const list of cells.values()) {
        // Reuse vertex/index attributes, not whole geometry: r128 culls against
        // geometry.boundingSphere, which must be unique per InstancedMesh.
        const geo = new T.BufferGeometry();
        geo.setIndex(geometry.index);
        for (const [key, attr] of Object.entries(geometry.attributes)) geo.setAttribute(key, attr);
        for (const g of geometry.groups) geo.addGroup(g.start, g.count, g.materialIndex);
        geo.setDrawRange(geometry.drawRange.start, geometry.drawRange.count);
        geo.boundingSphere = new T.Sphere();
        const mesh = new T.InstancedMesh(geo, source.material, list.length);
        mesh.name = source.name; mesh.matrixAutoUpdate = false; mesh.matrix.copy(source.matrix);
        mesh.frustumCulled = true; mesh.castShadow = source.castShadow; mesh.receiveShadow = source.receiveShadow;
        mesh.renderOrder = source.renderOrder; mesh.layers.mask = source.layers.mask;
        const part = { mesh, geo, box: new T.Box3() };
        const grow = m => {
          sphere.copy(bounds).applyMatrix4(m);
          if (!(sphere.radius > 0)) return; // retired and high-detail replacements use a zero scale
          reach.setScalar(sphere.radius + .5); // conservative gutter for edge builds / shadow casters
          center.copy(sphere.center).sub(reach); if (part.box.containsPoint(center)) {
            center.copy(sphere.center).add(reach); if (part.box.containsPoint(center)) return;
          }
          part.box.expandByPoint(center.copy(sphere.center).sub(reach));
          part.box.expandByPoint(center.copy(sphere.center).add(reach));
          part.box.getBoundingSphere(geo.boundingSphere);
        };
        part.grow = grow;
        list.forEach((i, slot) => {
          source.getMatrixAt(i, matrix);
          mesh.setMatrixAt(slot, matrix); grow(matrix);
          if (source.instanceColor) { source.getColorAt(i, color); mesh.setColorAt(slot, color); }
          slots[i] = [part, slot];
        });
        group.add(mesh); parts.push(part);
      }
      const setMatrix = source.setMatrixAt, setColor = source.setColorAt;
      // Keep the map's original slot API for the pre-existing near tree
      // dressing; a zero/higher-detail swap updates just its owning batch.
      source.setMatrixAt = function(i, m) {
        setMatrix.call(this, i, m);
        if (!slots[i]) return;
        const [part, slot] = slots[i];
        part.mesh.setMatrixAt(slot, m); part.mesh.instanceMatrix.needsUpdate = true;
        part.grow(m);
      };
      source.setColorAt = function(i, rgb) {
        setColor.call(this, i, rgb);
        if (!slots[i]) return;
        const [{mesh}, slot] = slots[i]; mesh.setColorAt(slot, rgb); mesh.instanceColor.needsUpdate = true;
      };
      group.remove(source); // no whole-map upload or draw in the street warm-up
      records.push({ source, parts, setMatrix, setColor });
    }
    return {
      batches: records.reduce((a,r)=>a+r.parts.length,0),
      dispose() {
        for (const {source,parts,setMatrix,setColor} of records.splice(0)) {
          source.setMatrixAt = setMatrix; source.setColorAt = setColor;
          for (const {mesh,geo} of parts) { group.remove(mesh); mesh.dispose?.(); geo.dispose(); }
          group.add(source);
        }
      }
    };
  }

  /** Bake the actual fixed collision meshes, independent of renderer visibility,
   * shadow/depth state and mobile render-target limits. No per-frame raster work. */
  function heightField(scene, options) {
    const T=THREE,nx=Math.round((BOUNDS.x1-BOUNDS.x0)*S/CELL),nz=Math.round((BOUNDS.z1-BOUNDS.z0)*S/CELL);
    const field=Core().heightRaster(options?.grid || {x0:BOUNDS.x0*S,z0:BOUNDS.z0*S,cell:CELL,nx,nz});
    const includes=options?.includes || solidMesh;
    const local=new T.Matrix4(),instance=new T.Matrix4(),p=new T.Vector3();
    scene.updateMatrixWorld(true);
    scene.traverseVisible(o=>{
      if(!includes(o)||!o.geometry?.attributes.position)return;
      const {geometry:g}=o,P=g.attributes.position,I=g.index;
      const total=I?.count||P.count,first=Math.max(0,g.drawRange.start),end=Math.min(total,first+g.drawRange.count);
      const c=o.isInstancedMesh?o.count:1,buf=new Float64Array(P.count*3);
      for(let k=0;k<c;k++){
        let m=o.matrixWorld;
        if(o.isInstancedMesh){o.getMatrixAt(k,instance);m=local.multiplyMatrices(o.matrixWorld,instance);}
        for(let v=0,a=0;v<P.count;v++,a+=3){
          p.fromBufferAttribute(P,v).applyMatrix4(m);
          buf[a]=p.x;buf[a+1]=p.y;buf[a+2]=p.z;
        }
        for(let v=first;v+2<end;v+=3){
          const a=3*(I?I.getX(v):v),b=3*(I?I.getX(v+1):v+1),c=3*(I?I.getX(v+2):v+2);
          field.triangle(buf[a],buf[a+1],buf[a+2],buf[b],buf[b+1],buf[b+2],buf[c],buf[c+1],buf[c+2]);
        }
      }
    });
    const {triangle,...data}=field;
    return data;
  }

  // The procedural Old Town houses are opaque rendered shells, but are not
  // part of the pedestrian bake. Give sight rays that visit the gym frontage
  // their own authored roof/facade footprint. Nothing in this layer can alter
  // walking, traffic, paths, placement, lights or the original city map.
  function gymCameraHeight(scene) {
    const house=scene.getObjectByName('walk set gym')?.getObjectByName('houses (map pieces)');
    if(!house) return undefined;
    const bounds=new THREE.Box3().setFromObject(house);
    if(bounds.isEmpty())return undefined;
    const cell=.25,x0=Math.floor(bounds.min.x/cell)*cell,z0=Math.floor(bounds.min.z/cell)*cell;
    const nx=Math.ceil((bounds.max.x-x0)/cell),nz=Math.ceil((bounds.max.z-z0)/cell);
    if(!nx||!nz)return undefined;
    const {heights}=heightField(house,{grid:{x0,z0,cell,nx,nz},
      includes:o=>o.isMesh && !o.material?.transparent});
    return {
      near:(x,z,d)=>x>=x0-d&&x<=x0+nx*cell+d&&z>=z0-d&&z<=z0+nz*cell+d,
      top(x,z){
        const i=Math.floor((x-x0)/cell),j=Math.floor((z-z0)/cell);
        return i>=0&&i<nx&&j>=0&&j<nz?heights[j*nx+i]:-Infinity;
      }
    };
  }

  function brunoWallContact(gym) {
    const wall=gym?.userData.brunoFrontWall;
    if(!wall)return undefined;
    const a=gym.localToWorld(new THREE.Vector3(wall.a,0,wall.z)), b=gym.localToWorld(new THREE.Vector3(wall.b,0,wall.z));
    const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz;
    const len=Math.sqrt(len2),radius=.31,r2=radius*radius;
    return (x,z)=>{
      // The right-hand return of the rendered frontage is thicker than
      // the front plane. Keep the actor's shoulder off this short corner;
      // the pavement and the neighbouring outer alley remain open.
      const px=x-a.x,pz=z-a.z;
      const along=(px*dx+pz*dz)/len, outward=(pz*dx-px*dz)/len;
      if(along>=len-.79&&along<=len+.19&&Math.abs(outward)<.64)return true;
      if(x<Math.min(a.x,b.x)-radius||x>Math.max(a.x,b.x)+radius||z<Math.min(a.z,b.z)-radius||z>Math.max(a.z,b.z)+radius)return false;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/len2));
      return (x-a.x-dx*t)**2+(z-a.z-dz*t)**2<r2;
    };
  }

  /** Fixed ground decals, clipped against the same measured solid surfaces used by navigation.
   * Conservative ray limits keep light from spilling through a wall to the surface beyond it. */
  function streetLampPools(T, lamps, top, own) {
    const pos = [], uv = [], edge = [], N = 32, reach = 5.6, step = CELL / 2;
    for (const lamp of lamps) {
      const a = lamp.ry || 0, x = (lamp.x + Math.sin(a) * .42) * S, z = (lamp.z + Math.cos(a) * .42) * S;
      const base = top(x, z);
      if (base < .12 || Math.abs(base - lamp.y * S) > .7) continue;
      const rays = Array.from({ length: N }, (_, i) => {
        const t = i * Math.PI * 2 / N, dx = Math.cos(t), dz = Math.sin(t);
        let r = reach;
        for (let d = step; d <= reach; d += step) {
          const y = top(x + dx * d, z + dz * d);
          if (y < .12 || Math.abs(y - base) > .38) { r = Math.max(0, d - step); break; }
        }
        return { dx, dz, r };
      });
      const v = (i, r) => {
        const { dx, dz } = rays[i], X = x + dx * r, Z = z + dz * r;
        pos.push(X, top(X, Z) + .018, Z); uv.push(dx * r / reach, dz * r / reach); edge.push(r > 0 ? 1 : 0);
      };
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, r = Math.min(rays[i].r, rays[j].r);
        if (r <= step) continue;
        v(i, 0); v(j, r); v(i, r);
      }
    }
    if (!pos.length) return null;
    const geometry = own(new T.BufferGeometry());
    geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('poolEdge', new T.Float32BufferAttribute(edge, 1));
    const material = own(new T.ShaderMaterial({
      transparent: true, depthTest: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'attribute float poolEdge; varying float vEdge; varying vec2 vPool; void main() { vPool = uv; vEdge = poolEdge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float vEdge; varying vec2 vPool; void main() { float a = 1.0 - smoothstep(0.0, 1.0, length(vPool)); gl_FragColor = vec4(1.0, 0.82, 0.61, 0.24 * a * a * (1.0 - smoothstep(0.78, 1.0, vEdge))); }'
    }));
    const mesh = new T.Mesh(geometry, material); mesh.name = 'street lamp ground decals'; mesh.renderOrder = 3;
    return mesh;
  }

  /** Fine grain on the painted ground: two octaves of cell noise in world space (asphalt and paving read up close). */
  function groundGrain(mat) {
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.onBeforeCompile = (sh, r) => {
      if (prev) prev.call(mat, sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFwG;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFwG = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFwG;\nfloat fwH(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nfloat fwN(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(fwH(i), fwH(i + vec2(1.0, 0.0)), u.x), mix(fwH(i + vec2(0.0, 1.0)), fwH(i + vec2(1.0, 1.0)), u.x), u.y); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\n{ float g = fwN(vFwG * 3.1) * .5 + fwN(vFwG * .8 + 7.0) * .5; diffuseColor.rgb *= .9 + .17 * g; }');
    };
    mat.customProgramCacheKey = () => 'fw-grain|' + key; mat.needsUpdate = true;
  }

  function signTexture(text) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#7a2e22'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#f4c152'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
    g.font = '900 64px "Inter","Arial Black",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff3d6';
    g.fillText(text, 256, 66, 470);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }

  function buildTown(opts = {}, keep = {}) {
    const C = Core(), T = THREE, renderer = opts.renderer, lang = C.langOf(opts.lang);
    const scene = new T.Scene(), owned = [], own = x => { owned.push(x); return x; };
    const hour = ['morning', 'day', 'evening', 'night'].includes(opts.time) ? opts.time : 'day', tier = opts.quality === 'low' ? 'low' : 'high';
    const Sets = window.FreeWalkSets, Look = window.FreeWalkLook, ms = { start: performance.now() }, mark = k => { ms[k] = Math.round(performance.now() - ms.start); };
    const art = window.CityAssets?.cached?.(Sets?.PUBLIC_ART || [], false);
    const map = GlorylandMap.build(scene, { time: hour, renderer, quality: tier, curb: .05, lang, scale: S, walk: true, art, harbor: window.FreeWalkHarborDetail?.mount, shadowSize: 1024, skip: Sets?.skip, facadeScale: tier === 'low' ? 0 : 2, litWindows: hour === 'evening' });
    keep.map = map; keep.scene = scene;
    const lay = map.layout, landY = lay.landY * S;
    map.sun.castShadow = false;
    const night = map.night;
    scene.fog = new T.Fog(map.fogColor, night ? 70 : 110, night ? 300 : 420);
    // the films' look: facades painted sharper with windows that have depth (lit at dusk and at night), the story places
    if (Look) try { Look.facades(map, { renderer, sharp: tier === 'low' ? 1 : 2 }); } catch (x) { console.warn('walk facades', x); }
    let places3d = null;
    mark('map');
    if (Sets) try { places3d = Sets.build({ map, scene, renderer, time: hour, lang, tier }); keep.sets = places3d; } catch (x) { console.warn('walk sets', x); places3d = null; }
    mark('sets');
    // Keep a steady cool fill for character readability, never a warm light attached to the player.
    if (night) scene.add(new T.HemisphereLight(0x8fa3d8, 0x2a2438, .7));
    for (const [name, m] of Object.entries(map.meshes)) if (STREET_LIFE.has(name)) m.visible = false;
    if (map.meshes.ground) groundGrain(map.meshes.ground.material);

    // Apply the same real replacement-set cuts before the collision bake;
    // after that point, visual tiling does not change the geometry.
    if(Look&&places3d?.cuts?.length)try{
      for(const c of places3d.cuts)Look.clip(map.group,[c],c.yMin,/^(ground|sea|road marks|clouds)$/);
    }catch(x){console.warn('walk cuts',x);}
    if(Look&&places3d?.marks?.length)try{
      Look.clip(map.group,places3d.marks,-Infinity,/^$/,/^road marks$/);
    }catch(x){console.warn('walk marks',x);}
    /* ---- where a person can stand */
    const t0 = performance.now();
    const field = heightField(scene);
    const gymCameraShell = gymCameraHeight(scene);
    const gymWallContact = brunoWallContact(scene.getObjectByName('walk set gym'));
    const msHeight = performance.now() - t0;
    const cellOf = (x, z) => { const i = Math.floor((x - field.x0) / CELL), j = Math.floor((z - field.z0) / CELL); return i < 0 || j < 0 || i >= field.nx || j >= field.nz ? -1 : j * field.nx + i; };
    const segs = [];
    for (const s of lay.streets) segs.push({ a: [s.a[0] * S, s.a[1] * S], b: [s.b[0] * S, s.b[1] * S], w: s.w * S, ext: s.w * S / 2 });
    for (const r of lay.roads) {
      // Only authored symmetric pairs are driving centres. A single [0] lane is
      // a paint/road descriptor and must not turn existing roads into centre traffic.
      const lanes=r.lanes, laneOffset=lanes?.length===2 && lanes[0]<0 && lanes[1]>0 && Math.abs(lanes[0]+lanes[1])<1e-6 ? lanes[1]*S : undefined;
      for (let i = 0; i < r.pts.length - 1; i++) segs.push({ a: [r.pts[i][0] * S, r.pts[i][1] * S], b: [r.pts[i + 1][0] * S, r.pts[i + 1][1] * S], w: r.w * S, ext: 0, laneOffset });
    }
    const seeds = [];
    for (const s of segs) for (const t of [.25, .5, .75]) seeds.push(cellOf(s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t));
    const walk = C.walkGrid(field.heights, field.nx, field.nz, { step: .32, sea: .15, seeds, erode: 1 });
    const discs = [];
    for (const [name, r] of Object.entries(TRUNK)) for (const o of lay.inst[name]?.list || []) discs.push([o.x * S, o.z * S, r * (o.s || 1)]);
    if (places3d) discs.push(...places3d.discs);
    if (map.harbor) discs.push(...map.harbor.colliders);
    discs.push(...(lay.fairTentWallSamples || [])); // static fabric walls; the exhibition doorway stays connected
    C.blockDiscs(walk, field, discs);
    const pockets = C.keepConnected(walk, field.nx, field.nz, seeds); // pockets closed by trunks and posts are not walkable
    // tree crowns, market umbrellas and the sets' awnings and stall roofs (not in the height field: a person walks under them):
    // use vertical bands for camera visibility; a canopy does not occupy the open air beneath it
    const CC = 2, cnx = Math.ceil(field.nx * CELL / CC), cnz = Math.ceil(field.nz * CELL / CC), crowns = new Float32Array(cnx * cnz).fill(-1e9), crownBases = new Float32Array(cnx * cnz).fill(1e9);
    // roofs a person walks under (awnings, stall roofs, umbrellas): their own fine map (0.5 m cells); the ones within ROOF_NEAR
    // of the player do not count (he stands under or at his own stall's roof: the camera goes over it, not down onto his head)
    const roofs = new Map(), ROOF_NEAR = 3, near0 = { x: NaN, z: NaN };
    const crown = (x, z, top) => { const i = Math.floor((x - field.x0) / CELL), j = Math.floor((z - field.z0) / CELL); if (i < 0 || j < 0 || i >= field.nx || j >= field.nz) return; const k = j * field.nx + i; if (!(roofs.get(k) >= top)) roofs.set(k, top); };
    if (places3d) { // the sets' overhead batches: awnings, stall roofs (the near-level faces of them; not the bunting or the wires, which hang)
      const A = new T.Vector3(), B = new T.Vector3(), Cv = new T.Vector3(), E1 = new T.Vector3(), E2 = new T.Vector3(), N = new T.Vector3(), Q3 = new T.Vector3();
      for (const st of places3d.sets) { st.set.group.updateMatrixWorld(true); st.set.group.traverse(o => {
        if (!o.isMesh || o.name !== 'overhead' || !o.geometry?.attributes?.position) return;
        const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count;
        for (let t = 0; t + 2 < n; t += 3) {
          const ia = I ? I.getX(t) : t, ib = I ? I.getX(t + 1) : t + 1, ic = I ? I.getX(t + 2) : t + 2;
          A.fromBufferAttribute(P, ia).applyMatrix4(o.matrixWorld); B.fromBufferAttribute(P, ib).applyMatrix4(o.matrixWorld); Cv.fromBufferAttribute(P, ic).applyMatrix4(o.matrixWorld);
          N.crossVectors(E1.subVectors(B, A), E2.subVectors(Cv, A)); const area = N.length() / 2; if (area < .04 || Math.abs(N.y) < .5 * N.length()) continue;
          const top = Math.max(A.y, B.y, Cv.y), steps = Math.min(40, Math.ceil(Math.max(E1.length(), E2.length()) / .5));
          for (let u = 0; u <= steps; u++) for (let v = 0; u + v <= steps; v++) { Q3.copy(A).addScaledVector(E1, u / steps).addScaledVector(E2, v / steps); crown(Q3.x, Q3.z, top); }
        }
      }); }
    }
    for (const o of lay.inst.umbrellas?.list || []) { const sc = o.s || 1, r = .5 * sc * S, top = ((o.y || 0) + 1.1 * sc) * S; for (let dz = -r; dz <= r; dz += CELL) for (let dx = -r; dx <= r; dx += CELL) if (dx * dx + dz * dz <= r * r) crown(o.x * S + dx, o.z * S + dz, top); }
    for (const [name, [r0, h0]] of Object.entries({ trees: [1.0, 2.9], pines: [.9, 2.7], palms: [1.5, 3.4] })) for (const o of lay.inst[name]?.list || []) {
      const sc = o.s || 1, r = r0 * sc * S, top = ((o.y || 0) + h0 * sc) * S, x = o.x * S, z = o.z * S;
      const base = ((o.y || 0) + h0 * sc * (name === 'trees' ? .48 : name === 'palms' ? .73 : .27)) * S;
      for (let cj = Math.max(0, Math.floor((z - r - field.z0) / CC)); cj <= Math.min(cnz - 1, Math.floor((z + r - field.z0) / CC)); cj++)
        for (let ci = Math.max(0, Math.floor((x - r - field.x0) / CC)); ci <= Math.min(cnx - 1, Math.floor((x + r - field.x0) / CC)); ci++) {
          const dx = field.x0 + (ci + .5) * CC - x, dz = field.z0 + (cj + .5) * CC - z;
          if (dx * dx + dz * dz > (r + .2) ** 2) continue; // no square exclusion volume at each tree
          const k = cj * cnx + ci;
          crowns[k] = Math.max(crowns[k], top); crownBases[k] = Math.min(crownBases[k], base);
        }
    }
    const cameraCover = (x, y, z) => {
      const i = Math.floor((x - field.x0) / CC), j = Math.floor((z - field.z0) / CC), k = i < 0 || j < 0 || i >= cnx || j >= cnz ? -1 : j * cnx + i;
      if (k >= 0 && y >= crownBases[k] - .25 && y <= crowns[k] + .25) return true;
      if (!roofs.size || !(Math.hypot(x - near0.x, z - near0.z) >= ROOF_NEAR)) return false; // before the first step: no roofs
      const fi = Math.floor((x - field.x0) / CELL), fj = Math.floor((z - field.z0) / CELL), r = fi < 0 || fj < 0 || fi >= field.nx || fj >= field.nz ? undefined : roofs.get(fj * field.nx + fi);
      return r !== undefined && Math.abs(y - r) < .32;
    };
    const grid = C.grid({ ...field, walk });
    const mountFairStaff=()=>window.FreeWalkVenueAttendants?.mountFair(scene,lay,grid,{tier,time:hour,scale:S})||null;
    let fairStaff=keep.fairStaff=mountFairStaff();
    const mountFairFamilies=()=>{
      try { return window.FreeWalkFairFamilies?.mount(scene,lay,grid,{tier,scale:S})||null; }
      catch(x) { console.warn('walk fair families',x); return null; }
    };
    let fairFamilies=keep.fairFamilies=mountFairFamilies();
    // Give the camera a little more clearance around the wheel's fixed
    // boarding platform. Use the deck footprint rather than the narrow
    // support beams, so the lift remains smooth across the full solid edge.
    const wheelSupport = scene.getObjectByName('Ferris wheel platform footprint') || scene.getObjectByName('Ferris wheel collision support');
    const wheelBounds = wheelSupport && new T.Box3().setFromObject(wheelSupport);
    const wheelCenter = wheelBounds?.getCenter(new T.Vector3()), wheelSize = wheelBounds?.getSize(new T.Vector3());
    function wheelDolly(x,z) {
      if (!wheelCenter) return 0;
      const u = Math.max(Math.abs(x-wheelCenter.x)/(wheelSize.x*.5+8), Math.abs(z-wheelCenter.z)/(wheelSize.z*.5+8));
      const q = Math.min(1,Math.max(0,(1-u)*3.1));
      return 1.20*q*q*(3-2*q);
    }

    const containerDetail = window.FreeWalkContainerDetail?.mount(map, S);
    if (night) { const pools = streetLampPools(T, lay.inst.lamps?.list || [], grid.top, own); if (pools) scene.add(pools); }
    // a device that cannot read the height field back (or renders it wrong) gets a clean failure, never a walk inside walls
    let open = 0; for (let k = 0; k < walk.length; k += 7) open += walk[k]; if (open * 7 < 100000) throw Error('free walk: the town could not be measured on this device');

    /* ---- districts, landmarks and story waypoints (metres) */
    const near = (x, z) => grid.nearest(x, z, 400) || { x, z };
    // a district starts on its nearest street crossing (open view), the landmark itself is the place to walk to
    const vehicleSegments = segs.map(s => { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], l = Math.hypot(dx, dz) || 1, e = s.ext; return { a: [s.a[0] - dx / l * e, s.a[1] - dz / l * e], b: [s.b[0] + dx / l * e, s.b[1] + dz / l * e], w: s.w, laneOffset: s.laneOffset }; });
    const roads = C.roadGraph(vehicleSegments.map(({a,b,w})=>({a,b,w})), 2.2);
    // Keep pedestrian connectivity and waypoints on the existing graph. For
    // movers use only links whose full lane and car footprint miss the plaza.
    // Allow 2.2 m for endpoint snapping; no post-build edge/index remapping.
    const trafficRoads = C.roadGraph(vehicleSegments.filter(s => GlorylandMap.marketRoadClear(lay.marketFrame, s.a, s.b, (C.laneOffset(s) + 2.5 + 2.2) / S, S)), 2.2);
    // Longer models need their own market/pavement clearance at the snapped
    // endpoints too; eligibility is retained on the edge and never widened by LOD.
    for (const edge of trafficRoads.edges) {
      const a=trafficRoads.nodes[edge.a],b=trafficRoads.nodes[edge.b],offset=C.laneOffset(edge);
      edge.fleet=Object.keys(C.FLEET).filter(kind=>{
        if(kind==='compact')return true;
        const model={kind},body=C.trafficSize(model);
        const radius=Math.hypot(body.halfLen,body.halfWidth)+.18;
        return C.roadFits(edge,model)&&GlorylandMap.marketRoadClear(lay.marketFrame,
          [a.x,a.z],[b.x,b.z],(offset+radius)/S,S);
      });
    }
    const crossing = (x, z) => { let best = null, bd = 75; for (const n of roads.nodes) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd && grid.allowed(n.x, n.z)) { bd = d; best = n; } } return best ? { x: best.x, z: best.z } : null; };
    const places = map.places.map(p => { const x = p.anchor.x * S, z = p.anchor.z * S; const door = near(x, z), cross = crossing(x, z); return { id: p.id, kind: p.kind, x, z, r: (REACH[p.id] || 24) * S, spawn: cross && Math.hypot(cross.x - x, cross.z - z) < 45 ? cross : door, door }; });
    const L = lay.landmarks, mf = lay.marketFrame, mat2 = (u, w) => [(mf.o[0] + mf.U[0] * u + mf.Wv[0] * w) * S, (mf.o[1] + mf.U[1] * u + mf.Wv[1] * w) * S];
    const mc = mat2(22, 0), otto = mat2(44, 4.4), gym = L.homeGym ? [L.homeGym.x * S, L.homeGym.z * S] : [places[0].x, places[0].z], quay = L.hangar ? [L.hangar.x * S, (L.hangar.z + 4) * S] : [places[2].x, places[2].z];
    const targets = { bruno: near(gym[0], gym[1]), market_stall: near(mc[0], mc[1]), otto: near(otto[0], otto[1]), docks_quay: near(quay[0], quay[1]) };
    for (const p of places) targets[p.id] = p.door; // walking to a district leads to its landmark; opening there starts on a street nearby (spawn)
    // The overview pin still identifies the Ferris wheel landmark. Its
    // street destination is the walkable clear landing just outside the main gate,
    // not the raised ride platform beneath the marker.
    const exhibit=lay.fairTentEntrance;
    if(exhibit)targets.kai_tent=near(exhibit.x*S,exhibit.frontZ*S+1.12);
    const fairEntry=lay.fairCirculation?.gates?.find(g=>g.id==='main')?.path[1];
    if(fairEntry){
      const [x,z]=fairEntry.map(n=>n*S);
      if(grid.allowed(x,z))targets.fair={x,z};
    }
    { // the story places of the films' street: in front of Bruno's door, at Hazel's counter, at Otto's door
      const F = places3d?.frames, at = (f, lx, lz) => { const c = Math.cos(f.ry), s = Math.sin(f.ry), x = f.x + lx * c + lz * s, z = f.z - lx * s + lz * c; return grid.allowed(x, z) ? { x, z } : near(x, z); };
      if (F?.gym) targets.bruno = at(F.gym, -.35, 11.4);
      if (F?.market) targets.market_stall = at(F.market, 0, -2.3);
      if (F?.otto) targets.otto = at(F.otto, .9, 1.5);
    }
    if (!places3d?.frames?.otto) { // Otto's shop: a localized board on two posts at the market's east end (the shop of Chapter 1)
      const fr = Math.atan2(mf.U[0], mf.U[1]), at = mat2(44, 3.8), y = grid.height(targets.otto.x, targets.otto.z);
      const tex = own(signTexture(C.text(lang, 'ottoSign'))), board = new T.Mesh(own(new T.PlaneGeometry(2.6, .65)), own(new T.MeshStandardMaterial({ map: tex, roughness: .7, side: T.DoubleSide })));
      board.position.set(at[0], y + 2.35, at[1]); board.rotation.y = fr + Math.PI / 2; board.name = 'Otto sign';
      const postG = own(new T.CylinderGeometry(.05, .05, 2.4, 6)), postM = own(new T.MeshStandardMaterial({ color: 0x3a3f48, roughness: .6 }));
      for (const s of [-1.15, 1.15]) { const p = new T.Mesh(postG, postM); p.position.set(at[0] + Math.sin(fr + Math.PI / 2) * s, y + 1.2, at[1] + Math.cos(fr + Math.PI / 2) * s); scene.add(p); }
      scene.add(board); C.blockDiscs(walk, field, [[at[0], at[1], .25]]);
    }

    map.resolveSidewalkCrossings?.(grid,places3d?.marks);

    /* ---- the picture: tiles of the merged meshes (view and shadow culling), the films' light and the quality ladder */
    mark('walkable');
    let tiles = 0; if (Look) try { tiles = Look.tile(map.group, 96).length; } catch (x) { console.warn('walk tiles', x); }
    const vegetation = /[?&]walkSpatial=off(?:&|$)/.test(window.location?.search || '') ? null : tileVegetation(map);
    keep.vegetation = vegetation;
    let look = null; if (Look) try { look = Look.attach({ renderer, scene, map, time: hour, tier }); keep.look = look; } catch (x) { console.warn('walk look', x); look = null; }
    // the town's own trees and lamps near the player in the films' detail (the map's low copies far away)
    let dress = null; if (Sets?.dressing) try { dress = Sets.dressing({ map, scene, city: window.CityAssets?.cached?.(['props'], false), time: hour, tier }); keep.dress = dress; } catch (x) { console.warn('walk dressing', x); dress = null; }

    // Per-model and direction memoization; visible geometry follows this same
    // sweep, not a separately animated or averaged heading.
    const curveRoutes=opts.continuousTraffic===false ? null : new Map();
    const cleanTurn=(e,next,pose,c)=>{
      if(!C.junctionInsideRoad(trafficRoads,pose,e,next,c))return false;
      // Market acceptance tests the whole swept rig via its oriented rectangle
      // (a rectangle-vs-rectangle SAT, with small sampling padding).
      const f=lay.marketFrame;if(!f)return true;
      const half=C.trafficSize(c),ux=f.U[0],uz=f.U[1],rx=f.Wv[0],rz=f.Wv[1];
      const dx=pose.x-(f.o[0]+ux*24.5)*S,dz=pose.z-(f.o[1]+uz*24.5)*S;
      return [[ux,uz],[rx,rz],[pose.ux,pose.uz],[pose.rx,pose.rz]].some(([x,z])=>
        Math.abs(dx*x+dz*z)>
          (half.halfLen+.18)*Math.abs(x*pose.ux+z*pose.uz)+(half.halfWidth+.18)*Math.abs(x*pose.rx+z*pose.rz)+
          26*S*Math.abs(x*ux+z*uz)+3.5*S*Math.abs(x*rx+z*rz));
    };
    const trafficQA=opts.trafficProbe;
    /* ---- traffic */
    let cityBus=null;
    if(art?.bus?.scene&&art?.movingBusFar?.scene&&curveRoutes)
      try{cityBus=window.FreeWalkBus?.skin?.(art.bus,art.movingBusFar)||null;cityBus?.attach(scene);}catch(e){console.warn('free walk bus',e);}
    const MAX_PARKED = 6;
    const carSrc = map.meshes.cars, cars = [], R = rng(1234);
    let manualCars=false;
    let farCar = null; art?.movingHatchbackFar?.scene?.traverse(o => { if (o.isMesh) farCar = o; }); // the real car's own light copy; the map's plain car only where it is missing
    const farMat = farCar && own(new T.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: .12, envMapIntensity: 1.2 })), farGeo = farCar && own(farCar.geometry.clone().applyMatrix4(new T.Matrix4().makeRotationY(-Math.PI / 2)));
    const carMesh = carSrc ? new T.InstancedMesh(farGeo || carSrc.geometry, farMat || carSrc.material, MAX_CARS + MAX_PARKED) : null; // the map's own car, shared geometry
    if (carMesh) { carMesh.name = 'street cars'; carMesh.frustumCulled = false; for (let i = 0; i < MAX_CARS + MAX_PARKED; i++) carMesh.setColorAt(i, new T.Color(1, 1, 1)); carMesh.count = 0; scene.add(carMesh); } // colours first: the colour buffer is sized by the count
    const palette = ['#e9dfc8', '#a8402f', '#2f6470', '#d7a441', '#6f8a6a', '#2b3a55', '#c9d3d2', '#8b5a3c'].map(h => new T.Color(h).convertSRGBToLinear()), M4 = new T.Matrix4(), Q = new T.Quaternion(), E3 = new T.Euler(), P3 = new T.Vector3(), SC = new T.Vector3(S, S, S), SHADE1 = new T.Vector3(1, 1, 1);
    const detail = [], parkedCars = () => scene.userData.parkedCars || []; // cars left at the kerb by a dressed street: solid, never driven
    let carShade = null;
    // dust on the sills and wheel arches, a deeper shine on the paint above it
    const SHINE = `
 { vec3 cr = (vec4(reflect(normalize(-vViewPosition), normal), 0.) * viewMatrix).xyz; float up = cr.y, fr = .05 + .95 * pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 4.); float hz = up + .05 * sin(cr.x * 9.) + .03 * sin(cr.z * 21. + cr.x * 5.);
 vec3 sky = mix(vec3(1., .86, .68), vec3(.42, .60, .86), smoothstep(.12, .75, up)), town = vec3(.20, .15, .11) * (.7 + .5 * step(.0, sin(cr.x * 14. + cr.z * 11.))), world = mix(vec3(.13, .105, .085), mix(town, sky, smoothstep(.16, .24, hz)), smoothstep(-.03, .02, up)); totalEmissiveRadiance += world * carLight * fr * SHINE_K; }`; // what the paint and the glass mirror: road, a row of houses, sky
    const carLight = { value: 1 }, shine = (sh, k) => { sh.uniforms.carLight = carLight; sh.fragmentShader = 'uniform float carLight;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + SHINE.replace('SHINE_K', k)); };
    const carGlass = m => { m.onBeforeCompile = sh => shine(sh, '(.9) + world * carLight * .16'); m.customProgramCacheKey = () => 'car-glass'; return m; };
    const roadDust = m => { m.roughness = .34; m.clearcoat = .75; m.clearcoatRoughness = .08; m.envMapIntensity = 1.3; m.onBeforeCompile = sh => { shine(sh, '.8 * (1. - carDust)'); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCarP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCarP = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCarP; float carN(vec3 p){ return .5 + .25 * sin(p.x * 7.1 + sin(p.y * 9.) * 1.3 + p.z * 5.) + .25 * sin(p.x * 17.3 + p.z * 13.1 + sin(p.x * 5.) * 2.); } float carDust;').replace('#include <color_fragment>', '#include <color_fragment>\nif (abs(vCarP.z) > .93 && vCarP.y > .94 && vCarP.x > .35 && vCarP.x < .85) diffuseColor.rgb = vec3(.022); carDust = (1. - smoothstep(.22, .62, vCarP.y + .16 * carN(vCarP))) * .55; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .165, .13), carDust);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .85, carDust);'); }; m.customProgramCacheKey = () => 'car-dust'; return m; };
    const hatchback = art?.movingHatchback;
    if (hatchback?.scene && carMesh) {
      const group = new T.Group(); group.name = 'detailed moving traffic'; scene.add(group); carLight.value = hour === 'night' ? .10 : hour === 'evening' ? .38 : 1;
      for (const part of window.CityAssets.staticCar(hatchback)) {
        const paint = part.material.name === 'Deep vermilion pearl';
        const glass = /glazing/i.test(part.material.name), material = paint || glass ? own(part.material.clone()) : part.material; if (glass) carGlass(material);
        if (paint) roadDust(material).color.setRGB(1, 1, 1);
        const mesh = new T.InstancedMesh(part.geometry, material, NEAR_CARS); mesh.castShadow = tier !== 'low' && /pearl|polymer|glazing|rubber/i.test(part.material.name);
        if (paint) for (let i = 0; i < NEAR_CARS; i++) mesh.setColorAt(i, new T.Color(1, 1, 1));
        mesh.count = 0; mesh.frustumCulled = false;
        group.add(mesh); detail.push({ mesh, paint });
      }
      // the dark that gathers under a car, which the sun's shadow alone does not give
      carShade = new T.InstancedMesh(own(new T.PlaneGeometry(2.5, 4.9).rotateX(-Math.PI / 2)), own(new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; void main(){ vec2 a = smoothstep(vec2(1.), vec2(.52, .66), abs(q)); gl_FragColor = vec4(.02, .016, .014, a.x * a.y * .80); }' })), NEAR_CARS); carShade.name = 'car shade'; carShade.count = 0; carShade.frustumCulled = false; carShade.renderOrder = 1; group.add(carShade);
    }
    // The authored bonnet points along +X. Match the lane's +Z heading; the body fits the existing 4.2 × 2 m footprint.
    const detailPose = new T.Matrix4().makeRotationY(-Math.PI / 2), metres = new T.Vector3(1, 1, 1);
    const routeFits = (edge, vehicle) => !vehicle.kind || vehicle.kind === 'compact' ||
      (C.roadFits(edge, vehicle) && (!edge.fleet || edge.fleet.includes(vehicle.kind)));
    function curve(c,next) {
      const key=[c.kind||'compact',c.e,c.dir,next.e,next.dir].join(':');
      if(!curveRoutes.has(key))curveRoutes.set(key,
        C.junctionPath(trafficRoads,c.e,c.dir,next,c,(p,v)=>cleanTurn(c.e,next,p,v)));
      return curveRoutes.get(key);
    }
    function viableExit(c){
      const e=trafficRoads.edges[c.e],node=c.dir>0?e.b:e.a;
      return trafficRoads.nodes[node].edges.some(i=>{
        const edge=trafficRoads.edges[i],dir=edge.a===node?1:-1;
        return i!==c.e && routeFits(edge,c) && !!curve(c,{e:i,dir});
      });
    }
    // A long bus only picks a complete circuit validated by the same swept
    // clearance used by the traffic solver. No stranded dead-end bus or U-turn.
    const busCircuit=new Map();
    const laneKey=c=>c.e*2+(c.dir<0?1:0);
    function chooseBusCircuit(initial) {
      const key=laneKey(initial);if(busCircuit.has(key))return busCircuit.get(key);
      const queue=[{path:[initial],edges:new Set([initial.e]),last:0}],seen=new Set();
      let found=null,checked=0;
      for(let head=0;head<queue.length&&checked++<140&&!found;head++){
        const state=queue[head],path=state.path,c=path[path.length-1];
        if(path.length>19)continue;
        const e=trafficRoads.edges[c.e],node=c.dir>0?e.b:e.a;
        for(const id of trafficRoads.nodes[node].edges){
          const f=trafficRoads.edges[id],next={kind:'bus',e:id,dir:f.a===node?1:-1};
          if(id===c.e||!f.fleet?.includes('bus'))continue;
          const A=curve(c,next);
          if(!A||A.start<state.last+3||f.len-A.end<8)continue;
          if(laneKey(next)===key&&path.length>=4){
            const first=curve(initial,path[1]);
            if(first&&first.start>=A.end+3){found=path;break;}
          }
          const n=laneKey(next);
          if(state.edges.has(id)||seen.has(n))continue;
          seen.add(n);queue.push({path:[...path,next],edges:new Set([...state.edges,id]),last:A.end});
        }
      }
      busCircuit.set(key,found);return found;
    }
    function spawnBus(px,pz){
      const eligible=[];
      for(const e of trafficRoads.edges){
        if(!e.fleet?.includes('bus')||e.len<22)continue;
        for(const dir of [1,-1]){
          const center=C.lanePose(trafficRoads,e.id,dir,e.len*.5),dist=Math.hypot(center.x-px,center.z-pz);
          if(dist>=31&&dist<=145)eligible.push({e:e.id,dir,kind:'bus',dist});
        }
      }
      eligible.sort((a,b)=>Math.abs(a.dist-63)-Math.abs(b.dist-63));
      for(const c of eligible.slice(0,30)){
        const loop=chooseBusCircuit(c);if(!loop)continue;
        const A=curve(c,loop[1]),s=Math.min(trafficRoads.edges[c.e].len*.43,A.start-4);
        if(s<3||cars.some(o=>{const a=carPose(o),b=C.lanePose(trafficRoads,c.e,c.dir,s);
          return Math.hypot(a.x-b.x,a.z-b.z)<C.bumperSpacing(c,o)+1.2;})) continue;
        const q=C.lanePose(trafficRoads,c.e,c.dir,s);
        if(Math.hypot(q.x-px,q.z-pz)<25)continue;
        return {e:c.e,dir:c.dir,s,kind:'bus',busLoop:loop,speed:4,cruise:5.8,color:palette[0]};
      }
      return null;
    }
    function outgoing(c) {
      if(c.busLoop){
        const i=c.busLoop.findIndex(x=>x.e===c.e&&x.dir===c.dir);
        if(i>=0)return c.busLoop[(i+1)%c.busLoop.length];
      }
      const e=trafficRoads.edges[c.e],node=c.dir>0?e.b:e.a;
      return C.nextEdge(trafficRoads,c.e,c.dir,R,edge=>routeFits(edge,c)&&
        (!curveRoutes || !!curve(c,{e:edge.id,dir:edge.a===node?1:-1})));
    }
    const carPose=c=>c.arc?C.junctionPose(c.arc,c.travel):C.lanePose(trafficRoads,c.e,c.dir,c.s);
    const reserveGap=(c,other)=>C.bumperSpacing(c,other);
    // Advance movement in arc metres, and look through the outside front and
    // inner tail rather than checking only the next lane centre.
    function advanceArc(c,dt,p){
      const A=c.arc;
      let limit=C.junctionRoom(A,c.travel,c,p);
      const exit=C.junctionPose(A,A.len),dx=p.x-exit.x,dz=p.z-exit.z;
      if(dx*exit.ux+dz*exit.uz>0 && C.overlapsPoint(exit,c,p,.72))
        limit=Math.min(limit,Math.max(0,A.len-c.travel-.19));
      for(const o of cars)if(o!==c && o.e===A.next.e && o.dir===A.next.dir && o.s>=A.end){
        const gap=o.s-A.end-reserveGap(c,o);
        limit=Math.min(limit,Math.max(0,A.len-c.travel+gap));
      }
      const step={kind:c.kind,s:c.travel,speed:c.speed,cruise:Math.min(c.cruise,A.speed)};
      C.carStep(step,dt,null,limit+reserveGap(c,null));
      c.speed=step.speed;c.waiting=step.waiting;c.travel=step.s;
      if(c.travel>=A.len){
        c.s=A.end+(c.travel-A.len);
        c.e=A.next.e;c.dir=A.next.dir;c.arc=null;c.turn=null;c.travel=0;
      }
    }
    function spawnCar(px, pz, minD, maxD) {
      for (let k = 0; k < 30; k++) {
        const e = Math.floor(R() * trafficRoads.edges.length), E = trafficRoads.edges[e]; if (!E) return null;
        const A = trafficRoads.nodes[E.a], B = trafficRoads.nodes[E.b], mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, d = Math.hypot(mx - px, mz - pz);
        if (d < minD || d > maxD) continue;
        const dir = R() < .5 ? 1 : -1, at=R(), s=at*(curveRoutes ? Math.max(0,E.len-9) : E.len);
        if(curveRoutes&&!viableExit({e,dir}))continue;
        if (cars.some(c => c.e === e && c.dir === dir && Math.abs(c.s - s) < Math.max(12, C.bumperSpacing(null,c)))) continue;
        return { e, dir, s, speed: 4, cruise: 6 + R() * 2.5, color: palette[Math.floor(R() * palette.length)] };
      }
      return null;
    }
    let busRetry=0;
    function updateCars(dt, p) {
      if(!manualCars){
      for (let i = cars.length - 1; i >= 0; i--) { const q = carPose(cars[i]); if (Math.hypot(q.x - p.x, q.z - p.z) > 190) cars.splice(i, 1); }
      busRetry-=dt;
      if(cityBus&&busRetry<=0&&cars.length<MAX_CARS&&!cars.some(c=>c.kind==='bus')){
        const b=spawnBus(p.x,p.z);if(b)cars.push(b);busRetry=3;
      }
      while (cars.length < MAX_CARS) { const c = spawnCar(p.x, p.z, cars.length < 7 ? 25 : 60, cars.length < 7 ? 110 : 170); if (!c) break; cars.push(c); }
      }
      for (const c of cars) {
        if(c.arc){advanceArc(c,dt,p);continue;}
        const E = trafficRoads.edges[c.e], q = carPose(c);
        const size = C.trafficSize(c);
        let ahead = Infinity, leader = null;
        for (const o of cars) if (o !== c && o.e === c.e && o.dir === c.dir && o.s > c.s) {
          const centreDistance = o.s-c.s;
          if(centreDistance-C.bumperSpacing(c,o)<ahead-C.bumperSpacing(c,leader)){
            ahead=centreDistance;leader=o;
          }
        }
        for (const o of scene.userData?.crossers || []) { const ox = o.x - q.x, oz = o.z - q.z, u = ox * q.ux + oz * q.uz; if (u > 0 && u < 30 && Math.abs(ox * q.rx + oz * q.rz) < size.halfWidth + 1.7 && u - 1.2 < ahead) { ahead = u - 1.2; leader = null; } } // people crossing a dressed street
        // the person in lane coordinates of this street; near a crossing also anyone just in front of the bonnet
        const dx = p.x - q.sx, dz = p.z - q.sz, local = { u: dx * q.ux + dz * q.uz, v: dx * q.rx + dz * q.rz - q.off };
        const fx = p.x - q.x, fz = p.z - q.z, front = fx * q.ux + fz * q.uz, side = Math.abs(fx * q.rx + fz * q.rz);
        const person = front > 0 && front < 4.9+size.halfLen && side < size.halfWidth+1.2 ? { u: c.s + front, v: 0 } : local;
        if(curveRoutes){
          if(E.len-c.s>16){C.carStep(c,dt,person,ahead,leader);continue;}
          c.turn ||= outgoing(c);
          const A=curve(c,c.turn);
          const entry=A?.start??E.len-Math.min(3.3,E.len*.25);
          const node=c.dir>0?E.b:E.a;
          const locked=A && cars.some(o=>o!==c&&(
            (o.arc&&(o.dir>0?trafficRoads.edges[o.e].b:trafficRoads.edges[o.e].a)===node) ||
            (o.e===A.next.e && o.dir===A.next.dir && o.s<A.end+reserveGap(c,o))));
          const occupied=!A || locked || C.junctionRoom(A,0,c,p)<Infinity;
          const before=c.s;
          const room=entry-before;
          if(occupied) ahead=Math.min(ahead,Math.max(0,room)+reserveGap(c,leader));
          const normal=c.cruise;
          if(A) c.cruise=Math.min(normal,Math.sqrt(A.speed*A.speed+2*size.brake*Math.max(0,room)));
          C.carStep(c,dt,person,ahead,leader);
          c.cruise=normal;
          if(c.s>=entry){
            if(occupied){c.s=Math.max(before,entry);c.speed=0;c.waiting=true;}
            else{
              // Manual fixture seeds are allowed in the approach but routine
              // spawning is before the cutback, so entry never snaps backwards.
              c.arc=A;c.travel=Math.max(0,c.s-entry);c.s=entry;
            }
          }
          continue;
        }
        // Reserve one outgoing lane for the approach, so a waiting car does not
        // re-roll the turn every frame. Brake before the edge changes heading.
        let stopAt = Infinity;
        if (E.len - c.s < 9.9+size.halfLen) {
          c.turn ||= outgoing(c);
          const exit = C.lanePose(trafficRoads, c.turn.e, c.turn.dir, 0);
          const ex = p.x - exit.x, ez = p.z - exit.z;
          const along = ex * exit.ux + ez * exit.uz, across = Math.abs(ex * exit.rx + ez * exit.rz);
          const length = size.halfLen + size.body;
          if (across < size.halfWidth + size.body && along > -length &&
              along < length + 6) {
            stopAt = E.len - .1;
            // Use carStep's ordinary leader braking, but with a virtual stop line.
            ahead = Math.min(ahead, Math.max(0, stopAt - c.s) + C.bumperSpacing(c,leader));
          }
        }
        const previous = c.s;
        C.carStep(c, dt, person, ahead, leader);
        if (Number.isFinite(stopAt) && c.s >= Math.max(previous, stopAt)) {
          c.s = Math.max(previous, stopAt);
          c.speed = 0;
          c.waiting = true;
        }
        if (c.s >= E.len) {
          const n = c.turn || outgoing(c);
          c.s -= E.len; c.e = n.e; c.dir = n.dir; c.turn = null;
        }
      }
      if (!carMesh) return;
      for (const c of cars) {
        const q = carPose(c);
        c.x = q.x; c.z = q.z; c.ry = q.ry; c.ux = q.ux; c.uz = q.uz;
        c.distance = Math.hypot(c.x - p.x, c.z - p.z);
      }
      const parked = parkedCars(); for (const c of parked) c.distance = Math.hypot(c.x - p.x, c.z - p.z);
      const shown = parked.length ? cars.concat(parked.slice(0, MAX_PARKED)) : cars;
      const near = detail.length ? shown.filter(c => !(cityBus&&c.kind==='bus') && c.distance <= (c.detailed ? 74 : 62))
        .sort((a, b) => a.distance - b.distance).slice(0, NEAR_CARS) : [];
      let stockCount = 0, detailCount = 0;
      cityBus?.begin();
      for (const c of shown) {
        c.detailed = near.includes(c);
        const y = grid.allowed(c.x, c.z) ? grid.height(c.x, c.z) : landY;
        if(cityBus&&c.kind==='bus'){cityBus.place(c,carPose(c),y,dt);continue;}
        M4.compose(P3.set(c.x, y, c.z), Q.setFromEuler(E3.set(0, c.ry, 0)), c.detailed || farGeo ? SHADE1 : SC);
        if (c.detailed) {
          carShade?.setMatrixAt(detailCount, M4.compose(P3.set(c.x, y + .025, c.z), Q, SHADE1)); M4.compose(P3.set(c.x, y, c.z), Q, metres);
          M4.multiply(detailPose);
          for (const { mesh, paint } of detail) {
            mesh.setMatrixAt(detailCount, M4);
            if (paint) mesh.setColorAt(detailCount, c.color);
          }
          detailCount++;
        } else {
          carMesh.setMatrixAt(stockCount, M4); carMesh.setColorAt(stockCount++, c.color);
        }
      }
      carMesh.count = stockCount; carMesh.instanceMatrix.needsUpdate = true; carMesh.instanceColor.needsUpdate = true;
      if (carShade) { carShade.count = detailCount; carShade.instanceMatrix.needsUpdate = true; }
      for (const { mesh } of detail) {
        mesh.count = detailCount; mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
    // a stopped (or moving) car is solid for the person
    function blocked(x, z) {
      for (const c of scene.userData.parkedCars ? cars.concat(scene.userData.parkedCars) : cars) { if (c.x === undefined) continue; const dx = x - c.x, dz = z - c.z, u = dx * c.ux + dz * c.uz, v = dx * -c.uz + dz * c.ux; if (C.carHits({ kind: c.kind, s: 0 }, u, v, .3)) return true; }
      return false;
    }

    trafficQA?.({
      seed(records){
        manualCars=true;
        cars.splice(0,cars.length,...records.map(c=>({...c,color:palette[0]})));
      },
      step: updateCars,
      cars:()=>cars.map(c=>({...c,arc:!!c.arc,pose:carPose(c)})),
      curve, bus:()=>cityBus?.read?.()||null
    });

    /* ---- people on the pavements: a loop around a block near the player */
    const loops = [];
    for (const b of lay.blocks) {
      if (b.kind === 'park' || b.kind === 'field') continue;
      const c = Math.cos(b.ang), s = Math.sin(b.ang), at = (lx, lz) => [(b.x + lx * c + lz * s) * S, (b.z - lx * s + lz * c) * S];
      for (const inset of [.25, 0, -.35, -.7]) { // just inside the curb, else along it on the street side
        const hw = b.w / 2 - inset, hd = b.d / 2 - inset; if (hw < 1 || hd < 1) break;
        const pts = [at(-hw, -hd), at(hw, -hd), at(hw, hd), at(-hw, hd)];
        let good = 0, n = 0; for (let k = 0; k < 4; k++) { const A = pts[k], B = pts[(k + 1) % 4]; for (let t = 0; t < 1; t += .05) { n++; if (grid.allowed(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t)) good++; } }
        if (good / n > .93) { let len = 0; for (let k = 0; k < 4; k++) len += Math.hypot(pts[(k + 1) % 4][0] - pts[k][0], pts[(k + 1) % 4][1] - pts[k][1]); loops.push({ pts, len, x: b.x * S, z: b.z * S }); break; }
      }
    }
    // The height field stays the pavement. Match each small opaque body
    // with a foot-sized disc, after protecting every existing doorway.
    const binsAPI=window.FreeWalkStreetBins;
    const streetBins=binsAPI?.plan(lay,grid,places,targets,S,loops)||[];
    if(streetBins.length)C.blockDiscs(walk,field,streetBins.map(o=>[o.x,o.z,o.radius]));
    keep.streetBins=binsAPI?.mount(scene,streetBins);
    const anglerAPI=window.FreeWalkShoreAngler;
    const anglerSite=anglerAPI?.plan(grid,S,loops);
    if(anglerSite)C.blockDiscs(walk,field,[[anglerSite.x,anglerSite.z,anglerSite.radius]]);
    const mountAngler=()=>anglerAPI?.mount(scene,anglerSite,{tier})||null;
    let shoreAngler=keep.shoreAngler=mountAngler();

    // Candidate block loops are deliberately generous for prop placement. For people,
    // split them on the FINAL grid (bins and angler have just reserved their cells).
    // Visit the interior of every grid cell crossed by an edge, even at a diagonal.
    function edgeCells(A, B) {
      const cuts = [0, 1];
      for (const [axis, origin] of [[0,grid.x0],[1,grid.z0]]) {
        const a=A[axis], b=B[axis], n=b-a;
        if (Math.abs(n)<1e-9) continue;
        for (let i=Math.floor((Math.min(a,b)-origin)/CELL)+1;i*CELL+origin<Math.max(a,b);i++){
          const t=(origin+i*CELL-a)/n;
          if (t>0&&t<1) cuts.push(t);
        }
      }
      cuts.sort((a,b)=>a-b);
      const at=t=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t];
      return {cuts,at};
    }
    function clearEdge(A,B) {
      if (!grid.allowed(...A)||!grid.allowed(...B)) return false;
      const {cuts,at}=edgeCells(A,B);
      return cuts.slice(1).every((t,i)=>t-cuts[i]<1e-9||grid.allowed(...at((t+cuts[i])*.5)));
    }
    const walks = [];
    for (const loop of loops) {
      if(loop.pts.every((A,i)=>clearEdge(A,loop.pts[(i+1)%4]))) { walks.push(loop); continue; }
      // Keep the continuous parts of a blocked loop instead of dropping that whole
      // neighborhood. At a safe end, the pedestrian walks back the way they came.
      for (const [i,A] of loop.pts.entries()) {
        const B=loop.pts[(i+1)%4], length=Math.hypot(B[0]-A[0],B[1]-A[1]);
        const {cuts,at}=edgeCells(A,B);
        let start=null;
        for(let j=1;j<=cuts.length;j++){
          const a=cuts[j-1],b=cuts[j];
          if(j<cuts.length&&b-a<1e-9)continue;
          if(j<cuts.length&&grid.allowed(...at((a+b)*.5))){ start??=a; continue; }
          if(start!==null&&(a-start)*length>5.3){
            const u=at(start+.15/length),v=at(a-.15/length);
            if(clearEdge(u,v))walks.push({pts:[u,v],len:2*Math.hypot(v[0]-u[0],v[1]-u[1]),x:(u[0]+v[0])*.5,z:(u[1]+v[1])*.5});
          }
          start=null;
        }
      }
    }

    const SL = window.StreetLife, looks = SL?.civilianLooks || SL?.walkers || [], walkers = [], pool = [];
    // the realistic town people (town-crew.js: one camera-facing card each) where loaded, else the modelled walkers
    // (every kind of passer-by but the stall keepers; the pool holds MAX_WALKERS of them - one picture each in GPU memory - taken
    // from a different place in the list each visit, each a little taller or shorter, broader or narrower: TownCrew.vary)
    const TF = tier !== 'low' && window.TownFolk?.ready ? window.TownFolk : null;
    const TC = !TF && tier !== 'low' && window.TownCrew?.complete ? window.TownCrew : null, TOWN = TC ? TC.cast.filter(w => w !== 'shopkeep' && w !== 'seller') : [];
    if (TF) { const o = Math.floor(Math.random() * 14); for (let k = 0; k < 11; k++) { const m = TF.person((o + k * 3) % 14); if (!m) break; if (hour === 'evening' || hour === 'night') window.CityFinish?.lamplight(m.userData.townFolk.b.material); m.visible = false; scene.add(m); pool.push(m); } } // real bodies (town-folk.js)
    else if (TC) { const o = Math.floor(Math.random() * TOWN.length); for (let k = 0; k < Math.min(MAX_WALKERS, TOWN.length); k++) { const who = TOWN[(o + k) % TOWN.length], m = TC.person(who, {...TC.vary(who,k),lazy:true}); m.visible = false; scene.add(m); pool.push(m); } }
    else if (SL?.walker) for (let k = 0; k < MAX_WALKERS; k++) {
      const look = looks[k % Math.max(1, looks.length)] || {};
      const m = SL.civilianWalker ? SL.civilianWalker(look) : SL.walker({ ...look, bag: k % 3 === 0 ? look.bag : null });
      m.frustumCulled = true; m.visible = false; scene.add(m); pool.push(m);
    }
    function loopAt(L0, d) {
      d = ((d % L0.len) + L0.len) % L0.len;
      for (let k = 0; k < L0.pts.length; k++) { const A = L0.pts[k], B = L0.pts[(k + 1) % L0.pts.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (d <= l) { const t = d / l; return { x: A[0] + (B[0] - A[0]) * t, z: A[1] + (B[1] - A[1]) * t, ry: Math.atan2(B[0] - A[0], B[1] - A[1]) }; } d -= l; }
      return { x: L0.pts[0][0], z: L0.pts[0][1], ry: 0 };
    }
    function spawnWalker(p, minD, maxD) {
      if (!pool.length || !walks.length) return null;
      const near = walks.filter(l => { const d = Math.hypot(l.x - p.x, l.z - p.z); return d > minD && d < maxD; }); if (!near.length) return null;
      let loop,d;
      for(let k=0;k<8;k++){
        const path=near[Math.floor(R()*near.length)], at=R()*path.len,q=loopAt(path,at);
        const distance=Math.hypot(q.x-p.x,q.z-p.z);
        if(grid.allowed(q.x,q.z)&&distance>minD&&distance<maxD){loop=path;d=at;break;}
      }
      if(!loop)return null;
      // a person from the pool made behind the loading cover (making one while walking - its body, skeleton and bone texture -
      // was a visible hitch): the pool is shuffled so the street does not repeat the same order
      if (!pool.length) return null; const m = pool.splice(Math.floor(R() * pool.length), 1)[0]; m.visible = true; m.userData.townVisible?.(true);
      return { m, loop, d, v: (.95 + R() * .45) * (R() < .5 ? 1 : -1), ph: R(), wait: 0 };
    }
    // people of town-folk.js: now and then one stops, looks round or at a window, and greets the lion when he comes close
    function folkPace(w, near, dt) {
      w.next = (w.next ?? 5 + R() * 12) - dt; if (w.next < 0 && !w.rest) { w.rest = 2.5 + R() * 4; w.next = 9 + R() * 16; w.act = 'stand'; }
      if (near && !w.met) { w.met = true; if (R() < .6) { w.rest = 2.4; w.act = 'wave'; w.hi = 0; } }
      if (w.rest) { w.rest = Math.max(0, w.rest - dt); if (!w.rest) w.act = null; }
      w.pace = (w.pace ?? 1) + ((w.rest ? 0 : 1) - (w.pace ?? 1)) * Math.min(1, dt * 5); return w.pace < .02 ? 0 : w.pace;
    }
    function folkStep(w, moved, near, p, dt) {
      const d = Math.hypot(p.x - w.x, p.z - w.z); if (d > 14) w.met = false; w.hi = (w.hi || 0) + dt; w.gait = (w.gait || 0) + moved / TF.stride(w.m);
      const e = scene.userData.eye, c = e ? Math.hypot(e.x - w.x, e.z - w.z) : 99; w.m.visible = !(c < 3.6 && c < Math.hypot(e.x - p.x, e.z - p.z) - 2); // nobody's head in front of the lens
      TF.light(w.m, d > 11); TF.look(w.m, d < 6 ? p.x : null, p.z); TF.pose(w.m, w.pace > .25 ? 'walk' : w.act || 'stand', w.pace > .25 ? w.gait : w.hi, dt);
    }
    function updateWalkers(dt, p) {
      for (let i = walkers.length - 1; i >= 0; i--) { const w = walkers[i]; if (Math.hypot(w.x - p.x, w.z - p.z) > 95) { w.m.visible = false; w.m.userData.townVisible?.(false); pool.push(w.m); walkers.splice(i, 1); } }
      if (walkers.length < (opts.quality === 'low' ? 6 : MAX_WALKERS) && pool.length) { const w = spawnWalker(p, walkers.length < 6 ? 8 : 26, 70); if (w) walkers.push(w); }
      for (const w of walkers) {
        // a walker meeting the player steps aside (to the side away from the player) and slows; nobody blocks anybody
        const at0 = loopAt(w.loop, w.d), dir = Math.sign(w.v), fx = Math.sin(at0.ry) * dir, fz = Math.cos(at0.ry) * dir;
        const px = p.x - at0.x, pz = p.z - at0.z, along = px * fx + pz * fz, across = px * fz - pz * fx, near = Math.hypot(px, pz) < 2.4 && along > -.6;
        const want = near ? (across > 0 ? -.85 : .85) : 0;
        const prior=w.side||0,side=prior+(want-prior)*Math.min(1,dt*4);
        const v=w.v*(near?.55:1)*(TF?folkPace(w,near,dt):1), d=w.d+v*dt;
        const q=loopAt(w.loop,d), qf=[Math.sin(q.ry)*dir,Math.cos(q.ry)*dir];
        const from=[w.x??at0.x,w.z??at0.z];
        let next=null,offset=0,advance=true;
        for(const f of [side,side*.5,0]){
          const a=[q.x+qf[1]*f,q.z-qf[0]*f];
          if(clearEdge(from,a)){next=a;offset=f;break;}
        }
        if(!next){
          // Recover toward the current safe centre before advancing past a corner.
          const a=[at0.x,at0.z];
          next=clearEdge(from,a)?a:from;advance=false;
        }
        let moved=Math.hypot(next[0]-from[0],next[1]-from[1]);
        const maxStep=(Math.abs(v)+3.4)*dt;
        if(moved>maxStep){ // no sudden lateral snap when a corner asks for an inward step
          const a=maxStep/moved;
          next=[from[0]+(next[0]-from[0])*a,from[1]+(next[1]-from[1])*a];
          moved=maxStep;advance=false;
        }
        if(advance)w.d=d;
        else offset=(next[0]-at0.x)*fz-(next[1]-at0.z)*fx;
        w.ph+=moved/(SL?.WALK_STRIDE||1.42);w.side=offset;
        w.x=next[0];w.z=next[1];
        w.m.position.set(w.x,grid.height(w.x,w.z),w.z);
        const ry=(advance?q:at0).ry+(w.v<0?Math.PI:0)+offset*.25*dir;
        const turn=Math.atan2(Math.sin(ry-(w.ry??ry)),Math.cos(ry-(w.ry??ry)));
        w.ry=(w.ry??ry)+turn*Math.min(1,dt*9);
        w.m.rotation.y=w.ry;
        if(w.m.userData.townFolk)folkStep(w,moved,near,p,dt);
        else if(w.m.userData.townCrew)TC.walkPose(w.m,w.ph,moved>1e-6);else SL.walkPose(w.m,w.ph,moved>1e-6?1:0);
      }
    }
    /* ---- pigeons: small flocks pecking on open pavement near the player; they burst up and away when the player comes close
     * (StreetLife's pigeon shapes and flight; three instanced meshes in all) */
    const FLOCKS = 3, PER = 6, NB = FLOCKS * PER, flocks = [], birds = [];
    let bodyM = null, wingM = [];
    if (SL?.birdGeometry && SL?.wingGeometry) {
      bodyM = new T.InstancedMesh(own(SL.birdGeometry()), own(new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 })), NB);
      const wm = own(new T.MeshStandardMaterial({ color: 0x7d8290, roughness: .85, side: T.DoubleSide }));
      wingM = [-1, 1].map(s => new T.InstancedMesh(own(SL.wingGeometry(s)), wm, NB));
      for (const m of [bodyM, ...wingM]) { m.frustumCulled = false; m.name = 'pigeons'; scene.add(m); }
      for (let i = 0; i < NB; i++) birds.push({ f: Math.floor(i / PER), dx: (R() - .5) * 1.8, dz: (R() - .5) * 1.2, ry: R() * 6.28, ph: R() * 10, a: (R() - .5) * 1.6, up: 1.4 + R(), out: 1.6 + R(), delay: R() * .25 });
    }
    function openSpot(p) { // a walkable, open spot (2 m around) 12-40 m from the player
      for (let k = 0; k < 40; k++) {
        const a = R() * 6.283, d = 12 + R() * 28, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
        if ([[0, 0], [1.6, 0], [-1.6, 0], [0, 1.2], [0, -1.2]].every(([u, v]) => grid.allowed(x + u, z + v))) return { x, z, y: grid.height(x, z), flushed: -1, t: 0 };
      }
      return null;
    }
    const Mb = new T.Matrix4(), Wb = new T.Matrix4(), Wt = new T.Matrix4(), Pb = new T.Vector3(), Eb = new T.Euler(), Qb = new T.Quaternion(), ONE = new T.Vector3(1, 1, 1), ZERO = new T.Matrix4().makeScale(0, 0, 0);
    function updateBirds(dt, p) {
      if (!bodyM) return;
      for (let f = 0; f < FLOCKS; f++) {
        let F = flocks[f];
        if (F) { F.t += dt; if (F.flushed < 0 && Math.hypot(F.x - p.x, F.z - p.z) < (SL.FLUSH || 2.6) + .6) { F.flushed = F.t; F.from = { x: p.x, z: p.z }; } }
        if (!F || Math.hypot(F.x - p.x, F.z - p.z) > 70 || (F.flushed >= 0 && F.t - F.flushed > 6)) { F = flocks[f] = openSpot(p); }
      }
      birds.forEach((b, i) => {
        const F = flocks[b.f]; let flap = 0;
        if (!F) { bodyM.setMatrixAt(i, ZERO); wingM[0].setMatrixAt(i, ZERO); wingM[1].setMatrixAt(i, ZERO); return; }
        const x0 = F.x + b.dx, z0 = F.z + b.dz, t = F.t, u = F.flushed < 0 ? -1 : t - F.flushed - b.delay;
        if (u < 0) { const pk = Math.max(0, Math.sin(t * 3.1 + b.ph)) ** 6; Pb.set(x0 + .08 * Math.sin(t * .4 + b.ph), F.y + .06, z0 + .06 * Math.cos(t * .33 + b.ph)); Eb.set(.5 * pk, b.ry + .4 * Math.sin(t * .25 + b.ph), 0); }
        else { const away = Math.atan2(x0 - F.from.x, z0 - F.from.z) + b.a, k = Math.min(u, 4.5); Pb.set(x0 + Math.sin(away) * (b.out * k + .4 * k * k), F.y + .06 + b.up * k + .25 * k * k, z0 + Math.cos(away) * (b.out * k + .4 * k * k)); Eb.set(-.5 * Math.min(1, u * 3), away, 0); flap = 1; }
        Qb.setFromEuler(Eb); Mb.compose(Pb, Qb, ONE); const gone = u > 4.5; bodyM.setMatrixAt(i, gone ? ZERO : Mb);
        const beat = flap ? Math.sin(time * 42 + b.ph) * 1.1 : 0;
        [-1, 1].forEach((s, w) => { Wb.makeRotationZ(s * -beat).premultiply(Wt.makeTranslation(s * .035, .045, 0)); const m = Mb.clone().multiply(Wb); wingM[w].setMatrixAt(i, gone || !flap ? ZERO : m); });
      });
      bodyM.instanceMatrix.needsUpdate = true; for (const w of wingM) w.instanceMatrix.needsUpdate = true;
    }

    let time = 0;
    /* ---- nothing is compiled, uploaded or allocated for the first time while walking: every program (the town's, the
     * Fighter's in every outfit piece, a walker's), every texture and every vertex buffer is made behind the walk's loading
     * cover, by drawing everything once into a one-pixel viewport (the walk's lights, the shadow pass included).
     * The first open measured 27-31 s to the first frame in SwiftShader, 17 s of it GPU work queued by that single draw (the
     * GPU building a pipeline for each of ~80 programs) that then froze the page with the cover up. ready() does the same work
     * in slices: one object per program (a handful of programs a slice), waiting for the GPU after each slice without
     * blocking (a fence), then everything once (vertex buffers, textures), reporting progress for the cover. warm() is the
     * same in one go (no WebGL2 fences, or a caller without ready()). */
    const RIG = () => window.app?.engine?.coach?.root || null, WARM_LAYER = 31;
    const gl = renderer.getContext?.(), fences = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    const drawable = o => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material;
    function compileAll() { // every program at once (the renderer's own compile: cheaper than compiling them draw by draw)
      const rig = RIG(), home = rig?.parent || null, saved = [];
      if (rig && home !== scene) scene.add(rig);
      scene.traverse(o => { if (o.isLight || o === scene) return; saved.push([o, o.visible]); o.visible = true; });
      const cam = new T.PerspectiveCamera(60, 1, .1, 3000); cam.position.set(0, 400, 1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      try { renderer.compile(scene, cam); } catch (x) { console.warn('walk warm-up', x); }
      finally { for (const [o, v] of saved) o.visible = v; if (rig && home !== scene) { if (home) home.add(rig); else scene.remove(rig); } }
    }
    function slice(list, shadow) { // draws list (or everything) once into a one-pixel viewport, then puts every object back
      const rig = RIG(), home = rig?.parent || null, saved = [];
      if (rig && home !== scene) scene.add(rig);
      const cam = new T.PerspectiveCamera(60, 1, .1, 3000); cam.position.set(0, 400, 1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.layers.set(WARM_LAYER);
      const pick = list ? new Set(list) : null;
      // every instanced mesh draws at least one instance (a car or a pigeon not yet in the street still gets its pipeline)
      scene.traverse(o => { if (o === scene) return; saved.push([o, o.visible, o.frustumCulled, o.layers.mask, o.isInstancedMesh ? o.count : -1]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh && o.count === 0) o.count = 1; if (o.isLight || !pick || pick.has(o) || !drawable(o)) o.layers.enable(WARM_LAYER); });
      const vp = renderer.getViewport(new T.Vector4());
      try { renderer.setViewport(0, 0, 1, 1); if (shadow) renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); }
      catch (x) { console.warn('walk warm-up', x); }
      finally {
        renderer.setViewport(vp);
        for (const [o, v, f, m, n] of saved) { o.visible = v; o.frustumCulled = f; o.layers.mask = m; if (n >= 0) o.count = n; }
        if (rig && home !== scene) { if (home) home.add(rig); else scene.remove(rig); }
      }
    }
    function textures() { if (renderer.initTexture) scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap', 'envMap']) if (m[k]?.isTexture && !m[k].isRenderTargetTexture) renderer.initTexture(m[k]); }); }
    function warm() { const t0 = performance.now(); try { textures(); } catch (x) { console.warn('walk warm-up', x); } slice(null, true); return Math.round(performance.now() - t0); }
    // one object for each program it can need (material, instanced, coloured instances, skinned, morphed)
    function representatives() {
      const seen = new Map(), rig = RIG();
      const visit = o => { if (!drawable(o)) return; for (const m of [].concat(o.material)) { const k = m.uuid + (o.isInstancedMesh ? 'i' : '') + (o.instanceColor ? 'c' : '') + (o.isSkinnedMesh ? 's' : '') + (o.geometry?.morphAttributes?.position ? 'm' : '') + (o.isPoints ? 'p' : o.isLine ? 'l' : o.isSprite ? 'r' : ''); if (!seen.has(k)) seen.set(k, o); } };
      scene.traverse(visit); if (rig && rig.parent !== scene) rig.traverse(visit);
      return [...new Set(seen.values())];
    }
    // the browser updates a fence's state once a frame: poll on the frame clock (a hidden page falls back to a timer)
    const next = f => { if (document.hidden) setTimeout(f, 30); else requestAnimationFrame(() => f()); };
    const settle = (alive, max = 30000) => new Promise(done => { // the GPU has finished what was sent (never blocks the page)
      if (!fences) { done(); return; }
      let f = null; try { f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); } catch { done(); return; }
      const t0 = performance.now(), poll = () => {
        let s = gl.WAIT_FAILED; try { s = gl.clientWaitSync(f, 0, 0); } catch { /* context lost */ }
        if (s === gl.TIMEOUT_EXPIRED && alive() && performance.now() - t0 < max) { next(poll); return; }
        try { gl.deleteSync(f); } catch { /* gone */ } done();
      };
      next(poll);
    });
    let warming = null;
    function ready(progress = () => {}, alive = () => true) {
      if (warming) return warming;
      const t0 = performance.now(), say = f => { try { progress(Math.max(0, Math.min(1, f))); } catch { /* the cover is gone */ } };
      warming = (async () => {
        if (!fences) { ms.warm = warm(); say(1); return true; }
        // every program compiled and every texture uploaded at once, then the GPU's first draw of each program a few at a time
        // without the shadow pass (each slice has a fixed cost: few, large slices), then everything once with the shadow
        // pass (its depth programs, every vertex buffer)
        const reps = representatives(), PER = Math.max(8, Math.ceil(reps.length / 2)), n = Math.ceil(reps.length / PER) + 2, log = ms.warmLog = []; let k = 0, a = performance.now(), c = a;
        say(0); await settle(alive); log.push(['build', Math.round(performance.now() - a)]);
        a = performance.now(); compileAll(); try { textures(); } catch (x) { console.warn('walk warm-up', x); } c = performance.now(); await settle(alive); log.push(['compile', Math.round(c - a), Math.round(performance.now() - c), renderer.info.programs?.length || 0]); say(++k / n);
        if (!alive()) return false;
        for (let i = 0; i < reps.length; i += PER) {
          if (!alive()) return false;
          a = performance.now(); slice(reps.slice(i, i + PER), false); c = performance.now(); await settle(alive);
          log.push([Math.round(c - a), Math.round(performance.now() - c), renderer.info.programs?.length || 0]); say(++k / n);
        }
        if (!alive()) return false;
        a = performance.now(); slice(null, true); c = performance.now(); await settle(alive); log.push(['all', Math.round(c - a), Math.round(performance.now() - c), renderer.info.programs?.length || 0]); say(1);
        ms.warm = Math.round(performance.now() - t0); ms.warmSlices = k + 1; ms.programs = renderer.info.programs?.length || 0;
        return true;
      })().finally(() => { const w = warming; setTimeout(() => { if (warming === w) warming = null; }, 0); });
      return warming;
    }
    // surfaces, sky and light of the whole town, and the lived-in things of the finished streets (city-finish.js, street-dressing.js)
    let finish = null, street = null;
    if (tier !== 'low') { try { finish = window.CityFinish?.apply({ scene, grid }, { time: hour }) || null; street = TF ? window.StreetDressing?.all({ scene, grid, targets }, { time: hour }) || null : null; } catch (x) { console.warn('city finish', x); } }
    if (!opts.defer) ms.warm = warm();
    mark('total');
    function update(dt, p, camera) {
      time += dt;
      if(!manualCars)updateCars(dt,p); updateWalkers(dt, p); updateBirds(dt, p);
      shoreAngler?.update(p,time);
      near0.x = p.x; near0.z = p.z; finish?.update(dt, camera, p); street?.update(dt, p, camera);
      containerDetail?.update(p);
      map.harbor?.update(p);
      map.prepareGalleryArt?.(p, renderer);
      map.update(dt, camera, renderer);
      look?.update(dt, p, camera); places3d?.update(p, camera); dress?.update(p); fairStaff?.update(p,camera,time); fairFamilies?.update(dt,p);
    }
    function snapshot() {
      return { cars: cars.map(c => ({ x: +(c.x ?? 0).toFixed(2), z: +(c.z ?? 0).toFixed(2), speed: +c.speed.toFixed(2), ry:+(c.ry ?? 0).toFixed(4), edge:c.e, dir:c.dir, arc:!!c.arc, waiting: !!c.waiting })), walkers: walkers.length, containerDetail: containerDetail?.snapshot() || [], harbor: map.harbor?.snapshot() || [],
        grid: { nx: grid.nx, nz: grid.nz, cell: CELL, walkable: walk.reduce((n, v) => n + v, 0), pockets }, roads: { nodes: roads.nodes.length, edges: roads.edges.length, trafficEdges: trafficRoads.edges.length }, loops: loops.length, look: look?.stats() || null, dressing: dress?.stats() || null, fairAttendants:fairStaff?.stats()||null, fairFamilies:fairFamilies?.stats()||null, shoreAngler:shoreAngler?.stats()||null, sets: places3d ? { built: places3d.sets.map(s => s.id), models: places3d.models } : null, tiles, vegetationBatches: vegetation?.batches || 0, flocks: flocks.filter(Boolean).map(F => ({ x: +F.x.toFixed(1), z: +F.z.toFixed(1), flushed: F.flushed >= 0 })), msHeight: Math.round(msHeight), build: { ...ms, start: undefined }, parked: !!parkedAt, map: map.stats() };
    }
    /* ---- the same town again in this session (owner: the walk is opened often): closing parks it (its GPU copies freed, the
     * built town kept in memory for a few minutes); opening with the same time of day, language and tier resumes it. */
    let parkedAt = 0;
    function park() {
      parkedAt = performance.now();
      for(const {m} of walkers)m.userData.townVisible?.(false);
      keep.streetBins?.park();
      shoreAngler?.dispose();shoreAngler=keep.shoreAngler=null;
      fairStaff?.dispose();fairStaff=keep.fairStaff=null;
      fairFamilies?.dispose();fairFamilies=keep.fairFamilies=null;
      try { look?.dispose(); } catch (x) { console.warn('walk look dispose', x); } look = null;
      try { dress?.dispose(); } catch (x) { console.warn('walk dressing dispose', x); } dress = null;
      const seen = new Set(); // GPU copies only: geometry, textures (the arrays and images stay; three uploads them again)
      scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap']) if (m[k]?.isTexture && !seen.has(m[k])) { seen.add(m[k]); m[k].dispose(); } });
    }
    function resume(defer) { // defer: the caller warms up with ready()
      const t0 = performance.now(); parkedAt = 0;
      for(const {m} of walkers)m.userData.townVisible?.(true);
      fairStaff=keep.fairStaff=mountFairStaff();
      fairFamilies=keep.fairFamilies=mountFairFamilies();
      shoreAngler=keep.shoreAngler=mountAngler();
      try { look = Look?.attach({ renderer, scene, map, time: hour, tier }) || null; } catch (x) { console.warn('walk look', x); look = null; }
      try { dress = Sets?.dressing?.({ map, scene, city: window.CityAssets?.cached?.(['props'], false), time: hour, tier }) || null; } catch (x) { console.warn('walk dressing', x); dress = null; }
      ms.resumed = Math.round(performance.now() - t0); if (!defer) ms.warm = warm(); ms.resumeTotal = Math.round(performance.now() - t0);
    }
    function dispose() {
      for (const m of [...pool, ...walkers.map(w => w.m)]) { scene.remove(m); if (m.userData.townCrew || m.userData.townFolk) { m.userData.dispose(); continue; } m.geometry.dispose(); m.material.dispose(); m.skeleton?.dispose?.(); } walkers.length = 0; pool.length = 0;
      cityBus?.remove(scene);
      if (carMesh) { scene.remove(carMesh); carMesh.dispose?.(); }
      scene.remove(scene.getObjectByName('detailed moving traffic'));
      for (const { mesh } of detail) { mesh.dispose?.(); mesh.geometry.dispose(); }
      for (const m of [bodyM, ...wingM]) if (m) { scene.remove(m); m.dispose?.(); }
      try { street?.dispose(); finish?.dispose(); } catch (x) { console.warn('city finish dispose', x); }
      try { look?.dispose(); } catch (x) { console.warn('walk look dispose', x); }
      try { dress?.dispose(); } catch (x) { console.warn('walk dressing dispose', x); }
      try { places3d?.dispose(); } catch (x) { console.warn('walk sets dispose', x); }
      for (const x of owned) x.dispose?.();
      for (const m of tileMeshes()) m.geometry.dispose();
      containerDetail?.dispose();
      fairStaff?.dispose();fairStaff=keep.fairStaff=null;
      fairFamilies?.dispose();fairFamilies=keep.fairFamilies=null;
      keep.streetBins?.dispose();keep.streetBins=null;
      shoreAngler?.dispose();shoreAngler=keep.shoreAngler=null;
      vegetation?.dispose(); keep.vegetation = null;
      map.dispose();
    }
    const tileMeshes = () => map.group.children.filter(o => o.userData.tileOf);
    return { scene, map, grid, cameraCover, gymCameraShell, gymWallContact, wheelDolly, hasFairAttendant:id=>fairStaff?.group.userData.anchors.some(a=>a.id===id)??false, places, targets, roads, trafficRoads, night, update, blocked: (x,z)=>gymWallContact?.(x,z)||blocked(x,z), snapshot, dispose, park, resume, ready, S, tier,
      turnProbe:curveRoutes?{curve,pose:carPose,busLoops:()=>trafficRoads.edges.flatMap(e=>(e.fleet?.includes('bus')?[1,-1]:[]).flatMap(dir=>{
        const base={kind:'bus',e:e.id,dir},loop=chooseBusCircuit(base);
        return loop?[{...base,loop,anchor:C.lanePose(trafficRoads,e.id,dir,e.len*.5)}]:[];
      })),bus:()=>{const b=cars.find(c=>c.kind==='bus');return b?{e:b.e,dir:b.dir,s:b.s,arc:!!b.arc,speed:b.speed,waiting:!!b.waiting,loop:b.busLoop?.map(({e,dir})=>({e,dir})),pose:carPose(b),skin:cityBus?.read?.(),population:cars.length}:null;}}:null, views: places3d?.views || {}, look: () => look?.stats() || null, quality: level => look?.lock(level), settled: () => Promise.resolve(true) };
  }
  /** Builds the town; on any failure everything made so far is released and the error is passed on (the mode shows a notice). */
  let parked = null; // { key, town, timer }: the last town, kept for PARK_MS after the walk closed
  const PARK_MS = 180000;
  // Safari does not report memory and holding a high-quality parked town
  // alongside a film/arena can retain its CPU geometry and decoded textures.
  // Don't change the chosen quality while playing; release the closed town.
  const smallDevice = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform || '') ||
    (navigator.deviceMemory && navigator.deviceMemory < 4) || /[?&]gfx=low/.test(location.search);
  function drop() { if (!parked) return; clearTimeout(parked.timer); const t = parked.town; parked = null; try { t.destroy(); } catch (x) { console.warn('free walk town', x); } }
  function build(opts = {}) {
    const key = [opts.time, Core().langOf(opts.lang), opts.quality === 'low' ? 'low' : 'high'].join('|');
    if (parked && parked.key === key && parked.renderer === opts.renderer) { const t = parked.town; clearTimeout(parked.timer); parked = null; t.resume(opts.defer); return t; }
    drop();
    const keep = {};
    let town;
    try { town = buildTown(opts, keep); } catch (x) { try { keep.dress?.dispose(); keep.look?.dispose(); keep.sets?.dispose(); keep.fairStaff?.dispose(); keep.fairFamilies?.dispose(); keep.streetBins?.dispose(); keep.shoreAngler?.dispose(); keep.vegetation?.dispose(); keep.map?.dispose(); } catch { /* already gone */ } throw x; }
    // the mode calls dispose() when the walk closes: the town is parked instead (released for good later, or on a small device now)
    const destroy = town.dispose; town.destroy = destroy;
    town.dispose = () => {
      if (smallDevice() || town.tier === 'low') { destroy(); return; }
      drop(); town.park(); parked = { key, town, renderer: opts.renderer, timer: setTimeout(drop, PARK_MS) };
    };
    return town;
  }
  window.addEventListener?.('pagehide', drop);
  /** The films' kit and street models before a build (never longer than ms; a build without them uses the generated pieces). */
  // one wait shared by every caller of the same open: the mode starts it as the walk opens (with the map script's download)
  // and waits for it before the build, so the models load while the map script loads
  // A settled wait is kept for a while (a second call in the same open must not wait the whole budget again); progress(f) is
  // told the share of the models (and the kit) that is ready while it waits.
  const preparation = new Map();
  function prepare(ms = 6000, progress, tier = 'high') {
    if (!window.FreeWalkSets) return Promise.resolve(false);
    const key = tier === 'low' ? 'low' : 'high';
    let entry = preparation.get(key);
    if (!entry || (entry.settledAt && performance.now() - entry.settledAt > 20000)) {
      entry = { ready: Promise.all([window.FreeWalkSets.prepare(ms, key), key === 'low' ? null : Promise.race([window.TownFolk?.load({ renderer: window.app?.engine?.renderer }), new Promise(r => setTimeout(r, ms))])]).then(a => a[0]), settledAt: 0 };
      preparation.set(key, entry);
      const status = entry;
      status.ready.finally(() => { status.settledAt = performance.now(); });
    }
    if (typeof progress === 'function' && !entry.settledAt) {
      const list = window.FreeWalkSets.modelNames?.(key) || window.FreeWalkSets.MODELS || [], tell = () => { const st = window.CityAssets?.status?.() || {}; const n = list.filter(k => st[k] === 'ready' || st[k] === 'failed').length + (window.GlorylandMap?.kit ? 1 : 0); try { progress(n / (list.length + 1)); } catch { /* gone */ } };
      tell(); const id = setInterval(tell, 150); entry.ready.finally(() => { clearInterval(id); tell(); });
    }
    return entry.ready;
  }
  window.FreeWalkTown = { build, prepare, drop, tileVegetation, S, CELL, BOUNDS, REACH, get parked() { return parked ? parked.key : null; } };
})();
