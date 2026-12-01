/* A fight on the gym floor (GOTR-0083): the first fight against Brick takes place on the mat of Bruno's Gym. No ring, ropes,
 * posts, crowd or arena signage; Coach Bruno is the referee (he counts a knockdown and raises the winner's arm). The bout
 * itself, its boundary (the mat is exactly the size of the ring canvas), the cameras and the HUD are the game's own:
 * this file only swaps what is seen around the two fighters.
 *
 * fight-arena.js calls StoryGymFight.install(view) when the fight was started with { place: 'gym' } (e.fightOptions.place).
 * Ring mode (install(view, 'ring'), { place: 'gym_ring' }): the Chapter 1 rematch on fight night (docs/adventure/FILMS.md film 12).
 * The game's own ring stays (posts, ropes, canvas: the bout's corners and break work as in any ring); Bruno's Gym is built round
 * it without its practice ring, the room's floor at the foot of the ring platform; Bruno referees from inside the ropes; the
 * neighbourhood stands round the ring (venue-crowd people; Mrs. Hazel, Otto and Mack are seen in the Fight Night film).
 * Everything is undone when the view is disposed: the rhino referee goes back (and is disposed by the view as usual),
 * Bruno's cached rig is detached untouched, the gym set is disposed. */
(() => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const CENTRE = [1.5, 2.0]; // where the mat lies in the gym set (dream-sets.js, 'dream_gym_floor'); the ring stands on the same spot
  const RING_FLOOR = -.31;    // the foot of the game's ring platform (fight-arena.js apron): the gym floor in ring mode
  // the neighbourhood round the ring: two loose rows of the venue-crowd people (arena-sets.js people(), ~1k triangles each), not story
  // rigs (three full characters cost ~1M triangles a frame in the bout, 2026-11-22 measurement); clear of the corner stool in the gym
  const CROWD = { inner: 3.45, rows: 2, step: .56, spacing: .62, thin: .3, seed: 23 };
  function install(view, mode = 'floor') {
    const e = view.engine, arena = view.arena, Cast = window.StoryCast, Pose = window.DreamPose, Sets = window.StorySets, ring = mode === 'ring';
    if (!Cast || !Pose || !Sets || view.gymFight) return false;
    const bruno = Cast.rig('bruno', e); if (!bruno) return false;
    const rhino = view.referee, st = { set: null, gone: false, last: null, hidden: [], ring, crowd: null };
    view.gymFight = st;
    rhino.root.visible = false;
    bruno.root.parent?.remove(bruno.root); bruno.root.scale.set(1, 1, 1); bruno.root.visible = true; view.cast.add(bruno.root); Pose.reset(bruno);
    // his referee spot from the first frame (fight-arena.js pose() puts the referee at 1.13, -.83 once the round is posed); the intro
    // ran before that with Bruno at the centre of the mat, inside both fighters (owner, 2026-11-22)
    bruno.root.position.set(1.13, 0, -.83); bruno.root.rotation.set(0, -.55, 0); bruno.root.updateMatrixWorld(true); Pose.civil(bruno, { t: 0, dt: 0, dist: 0, arms: { L: 'hips', R: 'hips' } }); // scale 1 inside the mirrored cast, like the fighters
    const hide = () => { if (view.ring && !ring) view.ring.visible = false; if (view.audience?.root) view.audience.root.visible = false; if (e.world?.arena) e.world.arena.visible = false; }; // the club arena's stands and seats too
    // The club hall must stay hidden from the first frame (the bout's intro, a 360° fly-around, runs before the referee's first update,
    // and the world re-shows its arena every frame): while the gym fight lasts the hall and the stand crowd report themselves hidden.
    const pinned = [], pin = (o, get) => { if (!o) return; Object.defineProperty(o, 'visible', { configurable: true, get, set() {} }); pinned.push(o); };
    pin(e.world?.arena, () => false); pin(view.audience?.root, () => false);
    if (ring && window.ArenaSets?.people) { st.crowd = window.ArenaSets.people({ ...CROWD, g: RING_FLOOR, lights: [{ x: 0, y: 4.2, z: 0, c: [1, .86, .66], power: 1.5, r: 6, wrap: .4 }], skip: (x, z) => Math.hypot(x + 2.8, z + 3.0) < .7 }); arena.group.add(st.crowd.group);
      // the people between the camera and the ring step out of the picture, like the venue stands (arena-sets.js tick): per sector, from the first frame
      const cam = V(), mid = V(); for (const s of st.crowd.sectors) pin(s.group, () => { if (st.gone || !e.camera) return true; view.cast.getWorldPosition(mid); cam.copy(e.camera.position).sub(mid).setY(0); const d = cam.length() || 1; return (s.x * cam.x + s.z * cam.z) / d < .12; }); }
    hide();
    const p = V();
    view.referee = {
      root: bruno.root, isBruno: true,
      update(time, grip, side, o = {}) {
        hide();
        const dt = st.last != null && time > st.last ? Math.min(.05, time - st.last) : 0; st.last = time;
        st.crowd?.sway(time);
        bruno.root.updateMatrixWorld(true);
        const state = { t: time, dt, dist: 0, arms: { L: 'hips', R: 'hips' }, look: null };
        if (o.lookAt) { p.copy(o.lookAt); bruno.root.worldToLocal(p); state.look = { yaw: Math.atan2(p.x, p.z), pitch: Math.atan2(p.y - 1.9, Math.hypot(p.x, p.z)) }; }
        // a knockdown: Bruno steps in beside the fallen fighter, faces him, leans over and chops the count down once a second
        const m = view.match, down = m?.phase === 'count' ? view.coaches?.[m.downActor] : null, root = bruno.root;
        if (!st.home) st.home = root.position.clone();
        if (down) {
          const d = down.root.position, other = view.coaches[m.downActor === 'lion' ? 'rabbit' : 'lion'].root.position, away = V(d.x - other.x, 0, d.z - other.z); if (away.lengthSq() < 1e-4) away.set(1, 0, 0); away.normalize();
          const cam = view.cast.worldToLocal(e.camera.position.clone()), side = V(-away.z, 0, away.x); if (side.dot(V(cam.x - d.x, 0, cam.z - d.z)) > 0) side.negate(); // beyond the fallen fighter as the camera sees him, so he never hides him
          const goal = V(d.x, 0, d.z).addScaledVector(side, .95).addScaledVector(away, .25);
          if (!st.walk) st.walk = root.position.clone(); st.walk.lerp(goal, 1 - Math.exp(-4 * dt));
          root.position.copy(st.walk); root.rotation.y = Math.atan2(d.x - st.walk.x, d.z - st.walk.z);
          const beat = time % 1; Pose.civil(bruno, { t: time, dt, dist: 0, arms: { L: 'hips', R: 'count' }, reach: { R: [.3, 1.6 - .24 * Math.min(1, beat * 4) * (1 - Math.min(1, Math.max(0, beat - .25) * 3)), .38] }, look: { yaw: 0, pitch: -.45 }, lean: .2 });
          return;
        }
        // GOTR-0088 Sunday Punch: no count. Bruno waves it off, both arms sweeping across each other over the fallen fighter.
        if (o.waveOff) {
          // he walks over (the everyday walk, o.walk: metres walked and how much of the cycle shows), then both arms high,
          // crossing over his head in big sweeps
          const c = Math.sin(o.waveOff.t * Math.PI * 2 * 1.4), w = Math.min(1, Math.max(0, o.waveOff.w ?? 1)), mix = (a, b) => a + (b - a) * w;
          if (o.walk) { state.dist = o.walk.dist; state.walk = o.walk.w; }
          if (w < .01) { state.arms = { L: 'hang', R: 'hang' }; Pose.civil(bruno, state); return; }
          state.arms = { L: 'count', R: 'count' }; state.reach = {};
          // the arc: gym-fight's own (the hands cross over the head), or the rig's (gestureAt.waveOff: Bruno with the authored head
          // waves them beside it, so no paw sweeps through the head)
          const arc = bruno.gestureAt?.waveOff || { x0: .05, amp: .40, z: .22 };
          for (const [side, s] of [['L', -1], ['R', 1]]) state.reach[side] = [mix(s * .30, s * (arc.x0 - arc.amp * c)), mix(1.10, 2.02 + .04 * Math.abs(c)), mix(.20, arc.z)];
          state.lean = .04; state.look = { yaw: 0, pitch: -.3 }; Pose.civil(bruno, state); return;
        }
        if (st.walk) { const k = 1 - Math.exp(-3 * dt); st.walk.lerp(root.position, k); if (st.walk.distanceTo(root.position) < .02) st.walk = null; else root.position.copy(st.walk); } // back to his place
        if (grip && grip.isVector3) {
          p.copy(grip); bruno.root.worldToLocal(p);
          if (m?.phase !== 'ceremony' && Math.hypot(p.x, p.z) < .6 && p.y > 1.5) { /* arm-fixes: never in the ceremony (the winner's wrist coming up beside him read as the count) */ const beat = time % 1; state.arms = { L: 'hips', R: 'count' }; state.reach = { R: [.3, 1.62 - .22 * Math.min(1, beat * 4) * (1 - Math.min(1, Math.max(0, beat - .25) * 3)), .34] }; state.look = { yaw: 0, pitch: -.35 }; state.lean = .12; } // the count: the arm chops down once a second
          else { // the winner's wrist, held high (GOTR-0098): Bruno's arms are shorter than the rhino's, so he steps toward the winner
            const k = Math.min(1, Math.max(0, o.hold ?? 1)), w = k * k * (3 - 2 * k), floorLift = !ring && m?.phase === 'ceremony' && !!m.result?.winner, arm = (floorLift ? side > 0 : p.x >= 0) ? 'R' : 'L', s = arm === 'R' ? 1 : -1;
            // On the mat use the winner's inside hand for the entire ceremony.
            // Keep Bruno a little farther out during the pickup: a wrist directly
            // in front of his chest was pushed away by the normal arm clearance.
            const step = Math.max(0, Math.min(.42, s*p.x - (floorLift ? .52 : .30))) * w; // he steps in as he reaches (it was a jump)
            if (step > 0) { root.position.add(V(s * step, 0, 0).applyQuaternion(root.quaternion)); root.updateMatrixWorld(true); p.copy(grip); root.worldToLocal(p); }
            // arm-fixes: an exact contact on the wrist, reached from his hip over o.hold (the pickup and the release), so it does
            // not trail the lifting wrist (a smoothed target lagged behind it); the elbow out to the side, as in his wave

            state.arms = { L: 'hips', R: 'hips' };
            state.reach = { [arm]: { at: [p.x, p.y, p.z], w, pole: floorLift?[s*.59,-.85,.07]:[s, -.3, -.2], palm: floorLift?[s*.38,.12,.92]:[0, 0, 1], turn: floorLift ? .36 : .5, paw: 'grip', rest:floorLift } }; }
        } else if (grip) state.arms = { L: 'open', R: 'open' }; // a draw: both palms out
        Pose.civil(bruno, state);
      }
    };
    // the room: Bruno's Gym with a sparring mat where the ring canvas would be; its own lights are dropped (the bout keeps the arena's)
    const proxy = { add: g => arena.group.add(g), remove: g => arena.group.remove(g), background: null, fog: null };
    Sets.ready().then(() => {
      if (st.gone) return; window.DreamSets?.register();
      const city = window.CityAssets?.cached?.(ring ? ['gymProps', 'ringProps'] : ['gymProps']) || null; // the Blender gym and ringside props already loaded by the films (never waited for)
      const set = Sets.build(ring ? 'dream_gym_ring' : 'dream_gym_floor', proxy, { renderer: e.renderer, shadows: false, city }); st.set = set;
      set.group.position.set(-CENTRE[0], ring ? RING_FLOOR : 0, -CENTRE[1]);
      const lights = []; set.group.traverse(o => { if (o.isLight) lights.push(o); }); for (const l of lights) l.parent.remove(l);
      set.group.add(new THREE.HemisphereLight(0xfff1dc, 0x9a7a5c, .55));
      // anything else the arena shows round the ring (venue dressing) stays outside the room's walls; hide what is inside them
      for (const o of arena.group.children) if (o !== set.group && o !== view.cast && o !== view.ring && o !== view.audience?.root && o.visible && o.userData.venueSet) { st.hidden.push(o); o.visible = false; }
    }).catch(x => console.warn('gym fight', x));
    const dispose = view.dispose;
    view.dispose = function (...args) {
      st.gone = true; for (const o of pinned) { delete o.visible; o.visible = true; } view.referee = rhino; rhino.root.visible = true; if (e.world?.arena) e.world.arena.visible = e.world.mode === 'fight';
      bruno.root.parent?.remove(bruno.root); bruno.root.scale.set(-1, 1, 1); Pose.reset(bruno);
      try { st.crowd?.dispose(); } catch (x) { console.warn('gym fight', x); } st.crowd = null;
      for (const o of st.hidden) o.visible = true;
      try { st.set?.dispose(); } catch (x) { console.warn('gym fight', x); }
      view.gymFight = null; return dispose.apply(this, args);
    };
    return true;
  }
  window.StoryGymFight = { install, CENTRE, RING_FLOOR, CROWD };
})();
