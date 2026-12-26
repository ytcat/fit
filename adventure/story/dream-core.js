/* Chapter 1 "The Dream" (GOTR-0078), pure part: the scene scripts of beats 0 to 2 and their sampler. No DOM, no three.js:
 * used by adventure/story/dream-scenes.js in the browser (window.DreamCore) and by tests/dream-scenes.test.cjs in node.
 * World: metres, y up, sets face the camera at +z, rigs face +z when ry = 0. Script: docs/adventure/CHAPTER1_SCRIPT_V2.md.
 *
 * A scene is one timeline:
 *   { set, duration, intro?: 'map' (dive from the city map first), outfit: { actorId: 'street' | 'kit' },
 *     bag?: [{ t, on: 'shoulder' | 'floor' | 'off', at?: [x, z, ry] }],
 *     camera: [{ t, pos, look, ease?, cut?: true }],          cut = the picture jumps to this key at t (a new shot)
 *     actors: { id: { rig: 'fighter' | 'bruno' | 'brick', keys: [{ t, x, z, y?, face?, arms?, look?, act?, lean?, drop? }] } },
 *         moving between two keys = walking (the step phase comes from the distance, so feet do not slide);
 *         face / look: radians, [x, z] / [x, y, z] point, or another actor's id; arms: { L, R } gesture names (DreamPose);
 *         act: 'off' hidden, 'box' shadow boxing, 'guard', 'down', 'tired'; the latest value of each field holds
 *     props: { name: [{ t, v: [..], ease? }] },
 *     lines: [{ t, who, text: { en, he, ru }, hold?: true }] }  hold = the timeline waits here for a tap (conversations)
 * DreamCore.sample(scene, t) -> { camera: { pos, look, shot }, actors: { id: { x, y, z, ry, walking, dist, arms, look, act, lean, drop } },
 *                                 props, bag, line, lineIndex, done } ; DreamCore.validate(scene) -> [errors]
 * DreamCore.variant(id, outcome) -> the scene for an outcome ('dream_after_brick': 'loss' | 'win').
 * DreamCore.withCity(scene) -> the scene re-staged for the city models when it has a city part (GOTR-0089), else the same.
 * DreamCore.register({ id: scene }) adds scenes from another file (market-core.js); DreamCore.ids lists them all. */
(() => {
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const EASE = { linear: t => clamp(t), smooth: t => { t = clamp(t); return t * t * (3 - 2 * t); }, smoother: t => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); }, in: t => { t = clamp(t); return t * t; }, out: t => { t = clamp(t); return 1 - (1 - t) * (1 - t); } };
  const L = (en, he, ru) => ({ en, he, ru }), mix = (p, q, k) => p.map((v, i) => lerp(v, q[i], k));
  /** Index of the last key at or before t (the later of two keys with the same time wins: that is how a cut is written). */
  function at(keys, t) { let i = 0; for (let k = 1; k < keys.length; k++) if (keys[k].t <= t) i = k; else break; return i; }
  function camera(keys, t) {
    if (!keys?.length) return null; const i = at(keys, t), a = keys[i], b = keys[i + 1]; let shot = 0; for (let k = 1; k <= i; k++) if (keys[k].cut) shot++;
    if (!b || b.cut || t <= a.t) return { pos: a.pos.slice(), look: a.look.slice(), shot, fov: a.fov || 0 };
    const k = (EASE[b.ease] || EASE.smoother)((t - a.t) / Math.max(1e-6, b.t - a.t));
    return { pos: mix(a.pos, b.pos, k), look: mix(a.look, b.look, k), shot, fov: a.fov || b.fov ? lerp(a.fov || 36, b.fov || a.fov || 36, k) : 0 }; // a key without fov is the normal lens (36), not 0 (GOTR-0097: the face shot opened on an extreme zoom)
  }
  function prop(keys, t) { const i = at(keys, t), a = keys[i], b = keys[i + 1]; if (!b || t <= a.t) return a.v.slice(); return mix(a.v, b.v, (EASE[b.ease] || EASE.smooth)((t - a.t) / Math.max(1e-6, b.t - a.t))); }
  /** Integral of smoothstep (0 at 0, 1/2 at 1): distance covered while the speed eases in over a unit time. */
  const rampArea = x => { x = clamp(x); return x * x * x - x * x * x * x / 2; };
  /** One actor at time t. A key without x / z stays where the previous key was. ramp (seconds, optional, ch1-motion): a walk
   *  that starts from standing speeds up over `ramp` s and one that ends standing slows down over `ramp` s (smoothstep speed),
   *  over the whole run of consecutive walking segments; the run still starts and ends at its key times (a little faster in
   *  between). A walk that starts or ends at a jump (a cut) keeps its full speed there. Without ramp: constant speed per segment. */
  function actor(keys, t, ramp = 0) {
    let x = keys[0].x || 0, z = keys[0].z || 0, y = keys[0].y || 0, dist = 0; const held = { face: 0, arms: null, look: null, act: 'idle', lean: 0, drop: 0 }, pts = [];
    for (const k of keys) { if (k.x != null) x = k.x; if (k.z != null) z = k.z; if (k.y != null) y = k.y; pts.push({ t: k.t, x, z, y, jump: !!k.jump }); }
    const i0 = at(keys, t); for (let k = 0; k <= i0; k++) for (const f of Object.keys(held)) if (keys[k][f] != null) held[f] = keys[k][f];
    const moves = k => k >= 0 && k + 1 < pts.length && !pts[k + 1].jump && pts[k + 1].t > pts[k].t && Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].z - pts[k].z) > 1e-3;
    let tw = t, rate = 1, i = i0, easing = false;
    const iw = moves(i0) ? i0 : moves(i0 - 1) && t <= pts[i0].t + 1e-9 ? i0 - 1 : -1; // the walking segment at t (a key inside a walk belongs to it too)
    if (ramp > 0 && iw >= 0) { // time warp over the run of walking segments round this one
      let r0 = iw, r1 = iw; while (moves(r0 - 1)) r0--; while (moves(r1 + 1)) r1++;
      const t0 = pts[r0].t, T = pts[r1 + 1].t - t0, rin = r0 > 0 && !pts[r0].jump, rout = !(r1 + 2 < pts.length && pts[r1 + 2].jump);
      const ta = Math.min(ramp, T / ((rin && rout) ? 4 : 3)), lost = ta / 2 * ((rin ? 1 : 0) + (rout ? 1 : 0)), k = T / Math.max(1e-6, T - lost), tau = t - t0;
      let g = tau; if (rin && tau < ta) g = ta * rampArea(tau / ta); else if (rin) g = tau - ta / 2;
      if (rout && tau > T - ta) g = (T - lost) - ta * rampArea((T - tau) / ta);
      tw = t0 + clamp(g * k, 0, T); easing = (rin && tau < ta) || (rout && tau > T - ta); rate = k * (rin && tau < ta ? EASE.smooth(tau / ta) : rout && tau > T - ta ? EASE.smooth((T - tau) / ta) : 1);
      i = r0; while (i < r1 && pts[i + 1].t <= tw) i++;
    }
    for (let k = 0; k < i; k++) if (!pts[k + 1].jump) dist += Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].z - pts[k].z);
    const a = pts[i], b = pts[i + 1]; let px = a.x, pz = a.z, py = a.y, walking = false, dir = null, speed = 0;
    if (b && !b.jump && tw > a.t) { const u = clamp((tw - a.t) / Math.max(1e-6, b.t - a.t)), d = Math.hypot(b.x - a.x, b.z - a.z); px = lerp(a.x, b.x, u); pz = lerp(a.z, b.z, u); py = lerp(a.y, b.y, EASE.smooth(u)); if (d > 1e-3) { walking = true; dist += d * u; dir = Math.atan2(b.x - a.x, b.z - a.z); speed = d / Math.max(1e-6, b.t - a.t) * rate; } }
    return { x: px, y: py, z: pz, walking, dist, dir, speed, easing, ...held, actT: t - keys[i0].t }; // easing: speeding up or slowing down (ramp)
  }
  const visible = (lines, t) => { let n = -1; for (let i = 0; i < (lines || []).length; i++) if (lines[i].t <= t && t < (lines[i].t + Math.max(lines[i].dur ?? 1e9, lines[i].hold ? SETTLE+.035 : 0)) && (i + 1 >= lines.length || t < lines[i + 1].t)) n = i; return n; };
  // The opening uses the same player rig from the moving seat to the street.
  // Everything before the ground-path join is authored in the coach's frame.
  const BUS_WALK_START = 5.86, BUS_WALK_END = 7.30, BUS_WALK_PACE = 1.22; // metres per second on the deck
  const DOOR_STRIDE = 1.30; // keep the vetted tread/curb contact phase at the end of the aisle
  const busRide = new WeakMap();
  function busRideFor(scene) {
    let ride = busRide.get(scene);
    if (ride) return ride;
    const city = !!scene.cityCut, stop = city ? BUS_STOP : -1, dir = city ? -1 : 1;
    const src = scene.actors.fighter, end = actor(src.keys, BUS_WALK_END, src.ramp);
    const seat = { x: stop+(city?2.40:2.35), z:city?2.43:2.52, y:city?.57:.93 };
    const points = [seat,
      { x:seat.x+dir*.32, z:city?2.08:2.05, y:seat.y },
      { x:2.75, z:city?1.84:2.06, y:city?.57:.48 },
      { x:end.x, z:end.z, y:end.y }];
    const distances = [0];
    for (let i=1;i<points.length;i++) distances.push(distances[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z));
    const total = distances.at(-1), span = BUS_WALK_END - BUS_WALK_START;
    const duration = total/BUS_WALK_PACE + .30; // ease in from the seat and into the doorway
    const keys = [{ t:0, ...seat }, ...points.map((p,i)=>({ t:BUS_WALK_START+span*distances[i]/total, ...p }))];
    // Choose an origin for the real walked distance, not a multiplier. Its
    // derivative remains the deck pace, and at the doorway the original
    // floor/tread/curb sequence receives exactly its authored gait phase.
    const offset = Math.ceil((total-end.dist)/DOOR_STRIDE)*DOOR_STRIDE;
    ride = { city, stop, dir, keys, seat, offset, phaseOrigin:end.dist+offset-total, stretch:duration/span, ramp:.30*span/duration };
    busRide.set(scene, ride);
    return ride;
  }
  // Give the cabin crossing real walking time without moving any of the door,
  // curb, music or game-handoff cues relative to the rest of the film.
  function advanceOpening(scene, t, elapsed) {
    if (!scene.busEntrance || t >= BUS_WALK_END) return t + elapsed;
    const lead = Math.max(0, BUS_WALK_START-t);
    if (elapsed <= lead) return t+elapsed;
    t+=lead; elapsed-=lead;
    const stretch=busRideFor(scene).stretch, remain=(BUS_WALK_END-t)*stretch;
    return elapsed < remain ? t+elapsed/stretch : BUS_WALK_END+elapsed-remain;
  }
  function openingRider(scene, t, a, bx, cam) {
    const ride=busRideFor(scene), { city, stop, dir, seat }=ride;
    if (t < BUS_WALK_END) {
      const q = actor(ride.keys,t,ride.ramp), w = 1-EASE.smooth((t-5.22)/.64);
      const seatYaw=dir*1.39, yawMix=(from,to,x)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*EASE.smooth(x);
      const {keys}=ride;
      const toAisle = Math.atan2(keys[2].x-keys[1].x,keys[2].z-keys[1].z);
      const along = Math.atan2(keys[3].x-keys[2].x,keys[3].z-keys[2].z);
      const intoAisle=yawMix(seatYaw,toAisle,(t-BUS_WALK_START)/.080);
      const faceAlong=yawMix(intoAisle,along,(t-keys[2].t+.035)/.10);
      const turnToDoor=Math.min(keys[3].t-.06,7.01);
      const yaw=yawMix(faceAlong,0,(t-turnToDoor)/Math.min(.18,7.19-turnToDoor));
      Object.assign(a,{x:q.x+bx-stop,y:q.y,z:q.z,walking:q.walking,dir:yaw,dist:q.dist+ride.phaseOrigin,speed:q.speed/ride.stretch,
        face:yaw,act:'idle',look:{yaw:0,pitch:-.04},arms:w>.01?{}:{R:'strap'},
        lean:.06+.04*w+.11*Math.sin(Math.PI*w),
        drop:lerp(city?.16:.23,city?.50:.41,w)*(1-EASE.smooth((t-6.80)/.50)),
        ride:w, cabin:true, footOffset:0});
    } else a.dist+=ride.offset;
    // Hold the map-to-street dive. Then cut into the cabin and back out
    // through the window; the final curb shot remains the original one.
    const ox = bx - stop, px = seat.x + ox;
    if (t >= 2.18 && t < 3.26) {
      cam.pos=[px-1.33,1.48,1.18]; cam.look=[px-.10,1.51,2.38]; cam.fov=55; cam.shot+=10;
    } else if (t >= 3.26 && t < 4.36) {
      cam.pos=[px-1.53,1.98,5.0]; cam.look=[px-.16,1.45,2.25];cam.fov=43;cam.shot+=20;
    } else if (t >= 5.05 && t < 6.26) {
      // Stay in the cabin as he rises. The street sign is directly between
      // the exterior camera and this window while the stopped bus is here.
      const lift=EASE.smooth((t-5.22)/.66), follow=EASE.smooth((t-5.87)/.39);
      const x=lerp(px,a.x,follow), z=lerp(seat.z,a.z,follow);
      cam.pos=[x-1.29-(city?.14*lift:0),1.49+.24*lift,city?1.46:z-1.18];
      cam.look=[x-.10,1.51+.245*lift,z-.05]; cam.fov=lerp(55,city?64:58,lift); cam.shot+=30;
    } else if (t >= 6.26 && t < 7.18) {
      // Follow the walk from the aisle. The older pavement sweep let the stop
      // sign cover the rider for much of the now longer interior beat.
      // Cut back to the wide exterior once he turns to the entrance.
      const inside=t<7.06, lead=city?-1:1;
      cam.pos=inside?[a.x+lead*1.44,1.71,city?Math.max(1.54,a.z-.34):a.z-.40]:[city?8.60:8.2,1.69,city?8.94:9.4];
      cam.look=inside?[a.x+lead*.14,1.52,a.z-.03]:[3.50,1.45,3.22];
      cam.fov=inside?64:36;
      cam.shot+=inside?31:32;
    } else if(city && t>=4.36 && t<5.05) {
      const old = prop(scene.props.bus,t)[0], delta=bx-old;
      cam.pos[0]+=delta;
      cam.look[0]+=delta;
    }
    return cam;
  }
  function sample(scene, t) {
    t = clamp(t, 0, scene.duration); const actors = {}, props = {};
    for (const [id, a] of Object.entries(scene.actors || {})) actors[id] = actor(a.keys, t, a.ramp ?? scene.ramp ?? 0);
    for (const [id, keys] of Object.entries(scene.props || {})) props[id] = prop(keys, t);
    let view = camera(scene.camera,t);
    if (scene.busEntrance && actors.fighter && props.bus && view) {
      // The coach is completely stopped before the rider rises; the door
      // animation and street handoff keep their original timing.
      const time=t>2.2 && t<6.7 ? Math.min(6.7,2.2+(t-2.2)*(6.7-2.2)/(5.12-2.2)) : t;
      props.bus=prop(scene.props.bus,time);
      openingRider(scene,t,actors.fighter,props.bus[0],view);
    }
    // Only the opening bus door: an anticipatory duck, then ease up outside it.
    // Keep root scale and the path fixed; the planted rig simulates the bend.
    const boarded=actors.fighter;
    if(scene.busEntrance&&boarded&&boarded.act!=='off'&&t>=7.3&&t<=9.25){
      const z=boarded.z;
      const f=EASE.smooth(clamp((z-(scene.cityCut?2.06:2.45))/.38))*(1-EASE.smooth(clamp((z-(scene.cityCut?3.24:3.31))/.57)));
      boarded.drop+=(scene.cityCut?.172:.273)*f;boarded.lean+=.123*f;
    }
    // facing: walking direction, else an angle, a point or another actor
    for (const a of Object.values(actors)) { const f = a.face, p = typeof f === 'string' ? actors[f] && [actors[f].x, actors[f].z] : Array.isArray(f) ? f : null; a.ry = a.walking && !(typeof a.act === 'string' && a.act.startsWith('move:')) ? a.dir : p ? Math.atan2(p[0] - a.x, p[1] - a.z) : +f || 0; }
    const bag = scene.bag ? scene.bag[at(scene.bag, t)] : null, li = visible(scene.lines, t);
    return { t, done: t >= scene.duration, camera: view, actors, props, bag, lineIndex: li, line: li >= 0 ? scene.lines[li] : null };
  }
  /** Next time the timeline must stop and wait for a tap after time t (a line with hold), or Infinity. */
  const SETTLE = .9;
  function holdAfter(scene, t) { for (const l of scene.lines || []) if (l.hold && l.t + SETTLE > t - 1e-6) return l.t + SETTLE; return Infinity; }
  const RIGS = ['fighter', 'bruno', 'brick', 'fang', 'hazel', 'otto', 'pip', 'rourke', 'docks_stranger']; // story-cast.js + cast-market.js (GOTR-0092)
  function validate(scene) {
    const e = [], sorted = (k, n) => { if (!k?.length) e.push(n + ' empty'); for (let i = 1; i < (k || []).length; i++) if (k[i].t < k[i - 1].t) e.push(n + ' keys not sorted'); };
    if (!(scene.duration > 0)) e.push('duration'); if (!scene.set) e.push('set'); sorted(scene.camera, 'camera');
    for (const c of scene.camera || []) if (c.pos?.length !== 3 || c.look?.length !== 3) e.push('camera key');
    for (const [id, a] of Object.entries(scene.actors || {})) { sorted(a.keys, id); if (!RIGS.includes(a.rig)) e.push(id + ' rig'); if (a.keys?.[0]?.x == null || a.keys?.[0]?.z == null) e.push(id + ' start'); }
    for (const [id, k] of Object.entries(scene.props || {})) sorted(k, id);
    let last = -1; for (const l of scene.lines || []) { for (const g of ['en', 'he', 'ru']) if (!l.text?.[g]) e.push('line ' + g); if (l.t <= last) e.push('lines not sorted'); last = l.t; if (l.t >= scene.duration) e.push('line past the end'); if (!scene.actors[l.who]) e.push('line speaker ' + l.who); if (/\bnobody\b/i.test(l.text?.en || '')) e.push('the Fighter is never called nobody'); }
    return e;
  }

  /* ---------------------------------------------------------------- places (set coordinates, see dream-sets.js) */
  const DOOR = [2.75, 4.5], GYM = [27, -6.7];      // where the Fighter stands after the bus; in front of Bruno's Gym door
  const F = [-.78, .8], B = [.78, .8], K = [2.35, .15]; // gym hall: Fighter, Bruno, Brick's mark
  const HALF = Math.PI / 2;

  /* GOTR-0089: the same film when Codex's bus model is in the street (adventure/story/city-assets.js). The model is turned
   * half a turn (its doors are on its left), so it drives in toward -x and stops with the front door at the same spot (x 2.75):
   * wrapper x = 2.75 + 4.49. The real door clip (open 0-1.3 s, hold to 3.0 s, shut by 4.33 s) runs on the film clock and is
   * fully open before the Fighter moves; he steps from the entry floor (y 0.57) over the tread to the kerb marker (z 3.85). */
  const BUS_STOP = 2.75 + 4.49;
  const CITY_OPENING = {
    props: {
      bus: [{ t: 0, v: [BUS_STOP + 56.6] }, { t: 2.2, v: [BUS_STOP + 28.6], ease: 'linear' }, { t: 6.7, v: [BUS_STOP], ease: 'out' }, { t: 10.7, v: [BUS_STOP] }, { t: 15.4, v: [BUS_STOP - 71], ease: 'in' }],
      doorClip: [{ t: 0, v: [0] }, { t: 6.7, v: [0] }, { t: 7.6, v: [1.3], ease: 'linear' }, { t: 9.3, v: [3.0], ease: 'linear' }, { t: 10.63, v: [4.33], ease: 'linear' }] // opens once stopped, fully open before his first step (GOTR-0097)
    },
    // GOTR-0097: one even walk from the floor marker over the kerb marker to the door spot, a careful step down; the feet
    // find the floor, the tread and the pavement through `ground`.
    // ch1-motion: no stop in the doorway. He walks down the aisle to the door as the bus stops (unseen until 7.3; the doors
    // are fully open at 7.6, before he is at the floor marker), speeds up from standing and slows into the stop (actor ramp), watches the step down,
    // then on the kerb his eyes go to the town first, his shoulders follow and his last steps and two pivot steps
    // (dream-pose plant) bring his feet round: no slide, no hop, no pause in the air
    fighter: [
      // keys inside a walk carry their place on the line (a key without x / z would stop him there); made with
      // qa/ch1-motion/stepoff-keys.cjs 6.6 9.47: the step phase puts the left foot mid-tread and the right one on the pavement
      { t: 0, x: 2.75, z: 1.43, y: .57, act: 'off', face: 0, arms: { R: 'strap' }, look: { yaw: 0, pitch: -.05 } },
      { t: 6.6, x: 2.75, z: 1.43 },                                                       // sets off down the aisle as the bus stops
      { t: 7.3, x: 2.75, z: 2.179, act: 'idle', face: 0 },
      { t: 7.6, x: 2.75, z: 2.5, y: .57 },                                                // the floor marker (doors fully open)
      { t: 8.021, x: 2.75, z: 2.95, y: .422, look: { yaw: 0, pitch: -.4 } },              // eyes on the step
      { t: 8.629, x: 2.75, z: 3.6, y: .051, look: { yaw: .15, pitch: -.15 } },
      { t: 8.862, x: 2.75, z: 3.85, y: 0 },                                               // the kerb marker
      { t: 9.003, x: 2.75, z: 4, look: [30, 5.4, -6] },                                    // up the street to the town
      { t: 9.47, x: 2.75, z: 4.5, y: 0 }
    ],
    // what the feet stand on (world boxes, the highest wins; elsewhere the pavement, y 0): the bus floor and its entry tread
    // (bus model markers: floor y 0.57 to z ~2.85, tread y 0.26 to the body side at z 3.15), the road (y -0.15) between the kerbs
    ground: [{ x: [-70, 110], z: [-3.56, 3.45], y: -.15 }, { x: [1.6, 3.9], z: [.7, 2.85], y: .57, until: 10.7 }, { x: [2.15, 3.35], z: [2.85, 3.15], y: .26, until: 10.7 }],
    // the arrival shot sits further along the kerb (the model bus is longer, its door near its front) and stays clear of
    // the Old Town façades and awnings at z 9.4 (the old camera stood in the house fronts at z 10.4)
    camera: { 1: { pos: [2.35, 2.26, 4.64], look: [9.83, 1.65, 2.11], fov: 44 }, 2: { pos: [8.85, 1.76, 9.16], look: [3.7, 1.4, 3.3], fov: 36 }, 3: { pos: [8.5, 1.6, 8.9], look: [3.3, 1.3, 4.0] } },
    frontGlances: [
      // Hold the front-quarter view alongside the moving bus, then ease up the pavement
      // only after the lens passes the shelter, rather than sweeping through its back wall.
      { t:5.24, pos:[-.87,2.24,4.64], look:[6.61,1.65,2.11], fov:44, ease:'linear' },
      { t:5.83, pos:[2.9,2.06,4.69], look:[5.22,1.57,2.71], fov:44 }
    ]
  };
  /** The film with the city models: the bus props and the Fighter's step-off replaced, everything after 9.5 s unchanged. */
  function withCity(scene) {
    const c = scene?.city; if (!c) return scene;
    const fighter = scene.actors.fighter, rest = fighter.keys.filter(k => k.t >= 9.5);
    const camera=c.camera?scene.camera.map((k,i)=>c.camera[i]?{...k,...c.camera[i]}:k):scene.camera;
    const filmed=c.frontGlances?[...camera,...c.frontGlances].sort((a,b)=>a.t-b.t):camera;
    return { ...scene, cityCut: true, ground: c.ground || scene.ground, props: { ...scene.props, ...c.props }, actors: { ...scene.actors, fighter: { ...fighter, keys: [...c.fighter, ...rest] } }, camera:filmed };
  }

  /** Height of the ground at world (x, z) at scene time t: the highest `ground` box there, else the pavement (0). */
  function groundAt(scene, x, z, t = 0) { let y = null; for (const g of scene?.ground || []) if (x >= g.x[0] && x <= g.x[1] && z >= g.z[0] && z <= g.z[1] && !(t > g.until)) y = y == null ? g.y : Math.max(y, g.y); return y ?? 0; }

  const scenes = {
    /* Beat 0. Map dive, the bus pulls in, the Fighter steps off with his bag, looks up at the city, walks to Bruno's Gym. */
    dream_opening: {
      set: 'dream_street', place: 'street', intro: 'map', duration: 31.5, chapter: 1, busEntrance:true, outfit: { fighter: 'street' }, bag: [{ t: 0, on: 'shoulder' }],
      plant: true,                                                                         // ch1-motion: feet stay where they stand (dream-pose plant)
      camera: [
        { t: 0, pos: [-24, 40, 5], look: [-2, 0, 3] },                                        // down from the sky
        { t: 4.6, pos: [9.6, 2.7, 10.4], look: [.4, 1.5, 3.4] },
        { t: 7.2, pos: [8.2, 1.6, 9.4], look: [1.9, 1.35, 3.2], ease: 'smooth' },            // the bus has stopped, doors open
        { t: 9.6, pos: [7.0, 1.5, 8.4], look: [2.6, 1.3, 4.0], ease: 'smooth' },
        { t: 9.6, cut: true, pos: [5.9, 1.2, 6.9], look: [2.85, 1.68, 4.45], fov: 17 }, // low on his face: he looks up at the city (slow pull-out to 33)
        { t: 12.4, pos: [5.6, 1.2, 6.6], look: [2.85, 1.72, 4.45], fov: 33, ease: 'linear' },
        { t: 12.4, cut: true, pos: [.3, 2.05, 5.5], look: [24, 6.5, -7] },                   // over his shoulder: the street, the towers
        { t: 15.6, pos: [1.0, 2.3, 5.3], look: [26, 8, -8], ease: 'linear' },
        { t: 15.6, cut: true, pos: [6.6, 1.25, .8], look: [3.9, 1.15, 5.4] },                 // walk 1: from the road, he passes
        { t: 19.2, pos: [9.8, 1.25, .8], look: [8.1, 1.15, 7.0], ease: 'linear' },
        { t: 19.2, cut: true, pos: [20.4, 1.5, 8.0], look: [15.8, 1.25, 7.1] },               // walk 2: ahead of him, walking backwards
        { t: 22.6, pos: [24.4, 1.5, 8.0], look: [20.0, 1.25, 7.1], ease: 'linear' },
        { t: 22.6, cut: true, pos: [17.2, 2.5, 6.0], look: [22.6, 1.0, -2.5] },                // the crossing
        { t: 26.2, pos: [18.4, 2.2, 4.4], look: [24.2, 1.1, -5], ease: 'linear' },
        { t: 26.2, cut: true, pos: [24.2, 1.2, -1.6], look: [26.6, 2.3, -8] },                // the gym: door and sign over his shoulder
        { t: 31.5, pos: [25.0, 1.45, -2.6], look: [26.9, 2.5, -8], ease: 'smooth' }
      ],
      actors: {
        fighter: { rig: 'fighter', ramp: .45, keys: [                                       // ramp: starts and stops ease in and out (ch1-motion)
          { t: 0, x: 2.75, z: 2.5, y: .26, act: 'off', face: 0, arms: { R: 'strap' } },
          { t: 7.3, act: 'idle', face: 0 },
          { t: 7.9, x: 2.75, z: 2.5, y: .26 },
          { t: 8.75, x: 2.75, z: 3.55, y: .0 },                                               // one step down to the kerb
          { t: 9.5, x: DOOR[0], z: DOOR[1], face: [30, -6], look: [30, 5.4, -6] },            // the gaze stays on the town while the body comes round
          { t: 10.2, look: { yaw: -.25, pitch: .34 } },                                        // up at the towers
          { t: 11.6, look: { yaw: .3, pitch: .3 } },
          { t: 13.2, look: { yaw: 0, pitch: .3 } },
          { t: 14.3, look: [9, 1.75, 7.6], arms: { R: 'strap' } },                              // eyes first along the pavement he is about to take
          { t: 14.8 },                                                                           // then he sets off (speeding up: ramp)
          { t: 15.6, x: 3.5, z: 5.0 },
          { t: 19.2, x: 7.6, z: 6.9 },
          { t: 19.2, x: 15.4, z: 7.1, jump: true, look: { yaw: 0, pitch: .05 } },
          { t: 22.6, x: 19.65, z: 7.1 },
          { t: 22.6, x: 21.5, z: 2.9, y: -.15, jump: true },                                // on the road (GOTR-0089: not 15 cm above it)
          { t: 26.2, x: 23.4, z: -1.2, look: { yaw: .2, pitch: .1 } },
          { t: 26.2, x: 24.9, z: -3.3, jump: true },
          { t: 26.52, x: 25.08, z: -3.62, y: .0 },                                            // up the far kerb
          { t: 29.4, x: GYM[0] - .25, z: GYM[1] + .15, face: [27, -9], look: { yaw: 0, pitch: .05 } },
          { t: 29.9, look: { yaw: 0, pitch: .4 } }                                              // up at the sign
        ] }
      },
      props: {
        bus: [{ t: 0, v: [-62] }, { t: 2.2, v: [-40] }, { t: 6.7, v: [-1], ease: 'out' }, { t: 10.6, v: [-1] }, { t: 15.4, v: [70], ease: 'in' }],
        doors: [{ t: 0, v: [0] }, { t: 6.8, v: [0] }, { t: 7.4, v: [1] }, { t: 9.9, v: [1] }, { t: 10.5, v: [0] }]
      },
      lines: [{ t: 9.65, dur: 4.3, who: 'fighter', text: L(
        'Gloryland. Finally. Okay, where’s Bruno’s gym?',
        'סוף סוף גלורילנד. טוב, איפה המכון של ברונו?',
        'Наконец-то Глориленд. Так, где тут зал Бруно?') }],
      ground: [{ x: [-70, 110], z: [-3.56, 3.45], y: -.15 }, { x: [-6.4, 4.4], z: [.65, 3.2], y: .26, until: 10.7 }], // road; the generated bus floor (GOTR-0097)
      city: CITY_OPENING
    },

    // Leaves the busy delivery shift behind; the same gym is now empty and lit for night. A few tired punches, he closes his eyes, and the giant's dream begins.
    dream_night_training: {
      set:'dream_gym', place:'gym', duration:7.8, chapter:1, evening:true, plant:true,
      outfit:{fighter:'kit'},
      camera:[
        {t:0,pos:[-2.5,2.05,6.2],look:[-.65,1.25,.95],fov:46},
        {t:2.8,pos:[-1.9,1.85,5.25],look:[-.65,1.3,.85],fov:43},
        {t:3.05,cut:true,pos:[.88,1.65,2.85],look:[-.65,1.44,.62],fov:37},
        {t:7.8,pos:[.47,1.58,2.99],look:[-.62,1.31,.61],fov:40}
      ],
      actors:{fighter:{rig:'fighter',ramp:.33,keys:[
        {t:0,x:-1.68,z:1.85,face:2.48,act:'idle',look:[-.45,1.48,-1.8]},
        {t:.6,x:-1.68,z:1.85},{t:2.55,x:-.72,z:.63,face:.8},
        {t:3.0,face:.8,act:'guard',look:[.88,1.45,2.85]},
        {t:3.3,act:'box'},{t:4.7,act:'tired',look:[-.45,1.0,1.4]}
      ]}},
      lines:[{t:4.7,dur:2.5,who:'fighter',text:L('Long day. I will close my eyes for a minute.','יום ארוך. אני עוצם עיניים לדקה.','Долгий день. Закрою глаза на минутку.')}]
    },

    /* Beat 1. The gym hall. He has no money, one bag and a dream. "Words are cheap. Show me." Brick steps forward. */
    dream_gym_talk: {
      set: 'dream_gym', place: 'gym', duration: 44, chapter: 1, tap: true, naturalBruno: true, outfit: { fighter: 'street' },
      bag: [{ t: 0, on: 'shoulder' }, { t: 4.2, on: 'floor', at: [-1.5, .55, .5] }],
      camera: [
        { t: 0, pos: [-1.2, 2.3, 8.6], look: [.6, 1.25, -1.5] },                               // the hall: ring, bags, Bruno
        { t: 4.2, pos: [.2, 1.75, 6.4], look: [.2, 1.3, .6], ease: 'smooth' },
        { t: 4.2, cut: true, pos: [0, 1.5, 4.9], look: [0, 1.3, .8] },                         // two-shot
        { t: 8, pos: [0, 1.5, 4.7], look: [0, 1.3, .8], ease: 'linear' },
        { t: 8, cut: true, pos: [1.75, 1.72, 2.25], look: [-.9, 1.62, .7], fov: 30 },          // over Bruno's shoulder, on the Fighter
        { t: 12, pos: [1.7, 1.72, 2.3], look: [-.9, 1.62, .7], fov: 30, ease: 'linear' },
        { t: 12, cut: true, pos: [-1.8, 1.7, 2.2], look: [.9, 1.66, .7], fov: 30 },            // over the Fighter's shoulder, on Bruno
        { t: 16, pos: [-1.75, 1.7, 2.25], look: [.9, 1.66, .7], fov: 30, ease: 'linear' },
        { t: 16, cut: true, pos: [1.75, 1.72, 2.25], look: [-.9, 1.62, .7], fov: 30 },
        { t: 20, pos: [1.6, 1.72, 2.1], look: [-.9, 1.66, .7], fov: 27, ease: 'linear' },
        { t: 20, cut: true, pos: [-1.8, 1.7, 2.2], look: [.9, 1.66, .7], fov: 30 },
        { t: 24, pos: [-1.8, 1.7, 2.2], look: [.9, 1.66, .7], fov: 30, ease: 'linear' },
        { t: 24, cut: true, pos: [.2, 1.3, 2.9], look: [-.8, 1.7, .8], fov: 28 },              // low and close: "world champion"
        { t: 32, pos: [.1, 1.3, 2.7], look: [-.8, 1.72, .8], fov: 26, ease: 'linear' },
        { t: 32, cut: true, pos: [-1.5, 1.68, 2.5], look: [.9, 1.68, .7], fov: 28 },           // "Words are cheap. Show me."
        { t: 36, pos: [-1.45, 1.68, 2.4], look: [.9, 1.68, .7], fov: 27, ease: 'linear' },
        { t: 36, cut: true, pos: [-.2, 1.5, 6.6], look: [.9, 1.25, .2] },                     // wide: Brick comes over
        { t: 40, pos: [0, 1.5, 6.2], look: [.8, 1.25, .3], ease: 'smooth' },
        { t: 40, cut: true, pos: [.55, 1.3, 3.0], look: [2.2, 1.6, .2], fov: 32 },           // Brick, from below
        { t: 44, pos: [.6, 1.3, 2.85], look: [2.2, 1.62, .2], fov: 30, ease: 'linear' }
      ],
      actors: {
        fighter: { rig: 'fighter', keys: [
          { t: 0, x: -5.6, z: 3.4, arms: { R: 'strap' }, look: { yaw: .5, pitch: .1 } },
          { t: 3.9, x: F[0], z: F[1], face: 'bruno', look: 'bruno' },
          { t: 4.2, arms: {} },
          { t: 8, arms: { R: 'open' } },                                                       // "To train."
          { t: 12, arms: {} },
          { t: 16, arms: { L: 'open', R: 'open' } },                                           // "No money. One bag. A dream."
          { t: 20, arms: {} },
          { t: 24, arms: {}, look: { yaw: 0, pitch: .12 } },                                   // "World champion."
          { t: 28, arms: { R: 'fist' }, look: 'bruno' },                                       // "I'll do whatever is needed."
          { t: 32, arms: {} },
          { t: 37.5, look: 'brick' }, { t: 40, face: 'brick', arms: {} }
        ] },
        bruno: { rig: 'bruno', keys: [
          { t: 0, x: B[0], z: B[1], face: [3.6, -2.2], arms: {}, look: { yaw: 0, pitch: 0 } },
          { t: 2.6, look: { yaw: -1, pitch: 0 } },
          { t: 3.4, face: 'fighter', look: 'fighter' },                                          // notices the new arrival
          { t: 4.06, arms: { R: 'coachAsk' } }, { t: 4.94, arms: {} },                           // one quiet palm, then listen
          { t: 12.05, arms: { L: 'coachAsk' } }, { t: 13.05, arms: {} },                         // remembers Kai
          { t: 20.05, arms: { R: 'coachAsk' } }, { t: 21.2, arms: {} },                          // temper expectations
          { t: 32.05, arms: { R: 'coachGuide' } }, { t: 33.12, arms: {} },                       // invite him to prove it
          { t: 36, arms: { R: 'thumb' }, look: { yaw: .9, pitch: 0 } },                         // brief cue to Brick
          { t: 36.84, arms: {} }, { t: 38.5, look: 'fighter' }
        ] },
        brick: { rig: 'brick', keys: [
          { t: 0, x: 4.3, z: -2.1, face: [5.6, -2.5], act: 'box' },
          { t: 36.4, act: 'idle', face: 'fighter', look: 'fighter' },
          { t: 37, x: 4.3, z: -2.1 },
          { t: 39.4, x: K[0], z: K[1], face: 'fighter', arms: {} }
        ] }
      },
      props: {},
      lines: [
        { t: 4.4, who: 'bruno', hold: true, text: L('We’re closed. Can I help you?', 'סגור. אתה צריך משהו?', 'Закрыто. Тебе чего?') },
        { t: 8.2, who: 'fighter', hold: true, text: L('I’m looking for a coach. I saw an old Kai Roo fight. You were in his corner.', 'אני מחפש מאמן. ראיתי קרב ישן של קאי רוּ. היית בפינה שלו.', 'Я ищу тренера. Видел старый бой Кая Ру. Вы были в его углу.') },
        { t: 12.2, who: 'bruno', hold: true, text: L('I wrapped his hands for his first fight.', 'אני חבשתי לו את הידיים לפני הקרב הראשון.', 'Я бинтовал ему руки перед первым боем.') },
        { t: 14.0, who: 'bruno', hold: true, text: L('The cameras came. He changed coaches. Then he stopped taking my calls.', 'ואז באו המצלמות. הוא החליף מאמן, ואחר כך הפסיק לענות לי.', 'Появились камеры. Он сменил тренера. А потом перестал брать трубку.') },
        { t: 16.2, who: 'fighter', hold: true, text: L('I didn’t know that.', 'לא ידעתי.', 'Я не знал.') },
        { t: 18.0, who: 'fighter', hold: true, text: L('I came all this way because of Kai. I want to be like him.', 'באתי עד לפה במיוחד בגללו. אני רוצה להיות כמוהו.', 'Я ради Кая сюда приехал. Хочу быть таким, как он.') },
        { t: 20.2, who: 'bruno', hold: true, text: L('Don’t get your hopes up. I haven’t even seen you box yet.', 'אל תפתח ציפיות. עוד לא ראיתי אותך מתאגרף.', 'Не надейся раньше времени. Я ещё не видел, как ты боксируешь.') },
        { t: 24.2, who: 'fighter', hold: true, text: L('Ever since I started training, I’ve dreamed of getting in the ring with Kai.', 'מאז שהתחלתי להתאמן, אני חולם לעלות לזירה מול קאי.', 'С тех пор как начал тренироваться, мечтаю выйти в ринг против Кая.') },
        { t: 28.2, who: 'fighter', hold: true, text: L('I’ll do whatever it takes. Just give me one round.', 'אני מוכן לעשות הכול בשביל זה. רק תן לי סיבוב אחד.', 'Я готов на всё ради этого. Дайте мне всего один раунд.') },
        { t: 32.2, who: 'bruno', hold: true, text: L('All right. Let’s see what you can do.', 'בסדר. בוא נראה מה אתה יודע לעשות.', 'Ладно. Посмотрим, на что ты способен.') },
        { t: 36.2, who: 'bruno', hold: true, text: L('Brick. Gloves on. One round.', 'בריק. כפפות. סיבוב אחד.', 'Брик. Перчатки. Один раунд.') },
        { t: 40.2, who: 'brick', hold: true, text: L('One round? Tell him where to put his bag. He won’t have time to unpack.', 'סיבוב שלם? תגיד לו איפה להניח את התיק. הוא לא יספיק לפרוק.', 'Целый раунд? Покажи, куда сумку поставить. Распаковаться он всё равно не успеет.') }
      ]
    }
  };

  /* Beat 2, after the fight. Bruno's job offer; the loss is the expected story, a win is remembered. */
  function afterBrick(win) {
    return {
      set: 'dream_gym', place: 'gym', duration: win ? 24 : 26.2, chapter: 1, tap: true, naturalBruno: true, outcome: win ? 'win' : 'loss', outfit: { fighter: 'kit' },
      camera: [
        { t: 0, pos: [-1.0, 1.25, 4.3], look: [-.55, 1.2, .8] },
        { t: 4, pos: [0, 1.5, 4.5], look: [0, 1.3, .8], ease: 'smooth' },
        { t: 4, cut: true, pos: [-1.8, 1.7, 2.2], look: [.9, 1.66, .7], fov: 30 },
        { t: 8, pos: [-1.75, 1.7, 2.2], look: [.9, 1.66, .7], fov: 29, ease: 'linear' },
        { t: 8, cut: true, pos: [1.75, 1.72, 2.25], look: [-.9, 1.6, .7], fov: 30 },
        { t: 12, pos: [1.7, 1.72, 2.2], look: [-.9, 1.62, .7], fov: 29, ease: 'linear' },
        { t: 12, cut: true, pos: [-1.6, 1.68, 2.4], look: [.9, 1.66, .7], fov: 29 },
        ...(!win ? [
          { t: 16, cut: true, pos: [1.7, 1.72, 2.2], look: [-.9, 1.62, .7], fov: 30 },
          { t: 20, pos: [1.65, 1.72, 2.25], look: [-.9, 1.62, .7], fov: 29, ease: 'linear' }
        ] : [
          { t: 20, pos: [-1.5, 1.68, 2.3], look: [.9, 1.66, .7], fov: 28, ease: 'linear' }
        ]),
        ...(!win ? [
          // Show the real three-fighter photograph, not the nearby solo portrait.
          { t: 20, cut: true, pos: [-1.92, 2.79, -5.82], look: [-2.05, 2.74, -7.38], fov: 43 },
          { t: 21.12, cut: true, pos: [0, 1.5, 4.6], look: [0, 1.3, .8] }
        ] : [{ t: 20, cut: true, pos: [0, 1.5, 4.6], look: [0, 1.3, .8] }]),
        { t: 24, pos: [0, 1.5, 4.9], look: [0, 1.3, .8], ease: 'linear' }
      ],
      actors: {
        fighter: { rig: 'fighter', keys: win ? [
          { t: 0, x: F[0], z: F[1], face: 'bruno', look: 'bruno', act: 'idle', lean: .04 },
          { t: 8, arms: { R: 'fist' } }, { t: 12, arms: {} }, { t: 20, arms: { R: 'fist' } }
        ] : [
          { t: 0, x: F[0], z: F[1], face: 'bruno', act: 'tired', lean: .34, drop: .1, look: { yaw: 0, pitch: -.3 } },
          { t: 2.2, lean: .12, drop: 0, look: 'bruno' },                                       // he straightens up
          { t: 8, arms: { R: 'fist' }, lean: .05 }, { t: 12, arms: {}, lean: .03 }, { t: 20, arms: { R: 'fist' } }
        ] },
        bruno: { rig: 'bruno', keys: [
          { t: 0, x: 3.0, z: 1.6, look: 'fighter', arms: {} },
          { t: 2.8, x: B[0], z: B[1], face: 'fighter' },                                        // keep the loose arm swing through the stop
          { t: 4, arms: { R: 'coachAsk' } }, { t: 4.83, arms: {} },
          { t: 12, arms: { L: 'coachAsk' } }, { t: 12.86, arms: {} },                            // spell out the deal, one hand at a time
          // He breaks eye contact for a fraction, then looks back before offering
          // shelter. Keep the line/hold and the scripted First Brick result.
          { t: win ? 15.84 : 19.89, look: { yaw: -.12, pitch: -.11 } },
          { t: win ? 16.09 : 20.10, look: { yaw: -.11, pitch: -.10 } },
          { t: win ? 16.25 : 20.28, arms: { R: 'thumb' }, look: 'fighter' },
          { t: win ? 16.80 : 20.80, arms: {} }
        ] },
        brick: { rig: 'brick', keys: [{ t: 0, x: 3.9, z: -1.2, face: 'fighter', look: 'fighter', arms: win ? {} : { L: 'pound', R: 'pound' }, lean: win ? .1 : 0 }] }
      },
      props: {},
      // GOTR-0084: the job offer as a deal (clean, errands, a bed in the back; Bruno trains him). Win: Brick wants a rematch.
      lines: win ? [
        { t: 1.0, who: 'brick', hold: true, text: L('That was luck! I want a rematch. Now!', 'זה היה מזל! אני רוצה קרב חוזר. עכשיו!', 'Это случайность! Требую реванш. Сейчас же!') },
        { t: 4.2, who: 'bruno', hold: true, text: L('You beat Brick. On day one. Huh.', 'ניצחת את בריק. ביום הראשון. מעניין.', 'Побил Брика. В первый же день. Ну надо же.') },
        { t: 8.2, who: 'fighter', hold: true, text: L('I told you. Whatever it takes!', 'אמרתי לך. כל מה שצריך!', 'Я же говорил. Всё что угодно!') },
        { t: 12.2, who: 'bruno', hold: true, text: L("Then here's the deal. No pay.", 'אז הנה העסקה. בלי משכורת.', 'Тогда уговор такой. Без зарплаты.') },
        { t: 16.2, who: 'bruno', hold: true, text: L('There’s a bed in the back. I need a hand at the gym. If you stay, I’ll train you.', 'יש מיטה מאחורה. אני צריך יד במכון. אם אתה נשאר, אני מאמן אותך.', 'В подсобке есть койка. Нужна помощь по залу. Останешься — буду тебя тренировать.') },
        { t: 20.2, who: 'fighter', hold: true, text: L('Deal! When do we start?', 'סגרנו! מתי מתחילים?', 'Договорились! Когда начинаем?') },
        { t: 22.4, who: 'bruno', hold: true, text: L("You just did. First job: the delivery boxes.", 'כבר התחלת. דבר ראשון, הקרטונים של המשלוח.', 'Уже начали. Первое дело — коробки с поставкой.') }
      ] : [
        { t: 4.2, who: 'bruno', hold: true, text: L('You lost, but I saw a spark in there.', 'הפסדת, אבל ראיתי בך ניצוץ.', 'Ты проиграл, но я увидел в тебе искру.') },
        { t: 8.2, who: 'fighter', hold: true, text: L('Does that mean you’ll train me?', 'אז תסכים לאמן אותי?', 'Значит, будете меня тренировать?') },
        { t: 12.2, who: 'bruno', hold: true, text: L('Let’s give it a few days and see.', 'ניתן לזה כמה ימים ונראה.', 'Давай попробуем несколько дней, а там посмотрим.') },
        { t: 16.2, who: 'fighter', hold: true, text: L('I only got here today. I still need to find a place to stay.', 'רק הגעתי היום. אני עוד צריך למצוא איפה לישון.', 'Я только сегодня приехал. Мне ещё надо найти, где остановиться.') },
        { t: 20.2, who: 'bruno', hold: true, text: L('You look like someone in that old photo. Never mind. There’s a bed. Help me here and you can stay here.', 'אתה מזכיר לי מישהו מהתצלום הישן. לא משנה. יש מיטה מאחורה. תעזור במכון ותוכל להישאר.', 'Ты напоминаешь мне кого-то со старого фото. Неважно. Есть койка. Помогай по залу и оставайся.') },
        { t: 22.4, who: 'fighter', hold: true, text: L('Deal. What do you need me to do first?', 'סגור. במה מתחילים?', 'Договорились. С чего начнём?') },
        { t: 24.6, who: 'bruno', hold: true, text: L('Start with the delivery boxes.', 'תתחיל מהקרטונים של המשלוח.', 'Начни с коробок с поставкой.') }
      ]
    };
  }
  scenes.dream_after_brick = afterBrick(false);
  const variants = { dream_after_brick: { loss: scenes.dream_after_brick, win: afterBrick(true) } };
  const variant = (id, outcome) => variants[id]?.[outcome] || scenes[id] || null;

  /** More scenes from another file (market-core.js, beats 5-7, GOTR-0096): they play through the same player. */
  const register = (more, vars) => { Object.assign(scenes, more); if (vars) Object.assign(variants, vars); return Object.keys(scenes); }; // vars: { id: { outcome: scene } } (docks-core.js)
  // Civilian performance for the last line in the first gym talk only.
  // Visual time keeps running during a subtitle hold; scene time does not.
  function brickTalkPose(clock, age = -1) {
    const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
    const beat = ease((age - .09) / .37) * (1 - ease((age - .64) / .54));
    const breath = Math.sin(clock * 1.62), shift = .020 * Math.sin(clock * .88 + .5);
    return {
      arms: { L: 'hang', R: 'hang' },
      reach: { L: [-.322, 1.06 + .011 * breath, .12],
               R: [ .331 - .041 * beat, 1.11 + .183 * beat + .012 * breath, .16 + .184 * beat] },
      shift: shift + .019 * beat, hipYaw: -.44 * shift, twist: .65 * shift - .045 * beat,
      lean: .026 + .027 * beat, nod: .18 * beat
    };
  }
  const api = { scenes, variant, withCity, groundAt, BUS_STOP, advanceOpening, sample, validate, holdAfter, camera, actor, prop, brickTalkPose, EASE, SETTLE, RIGS, register, get ids() { return Object.keys(scenes); }, places: { DOOR, GYM, F, B, K } };
  if (typeof module !== 'undefined') module.exports = api; else window.DreamCore = api;
})();
