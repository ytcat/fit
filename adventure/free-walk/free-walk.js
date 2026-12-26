/* Free walk (GOTR-0118): walk anywhere in Gloryland, inside the game, with the player's own Fighter (rig, species, street
 * outfit), in the player's language. The town is free-walk-town.js; this file is the mode: the full-screen view on the
 * game's renderer (the engine's demo hook, like the story films), the stick, keys and zoom, the district name, the story's
 * destination with an arrow and the distance, and the way back to the map.
 *
 * GOTR-0122 (owner 2026-11-25): the walk is part of the story, not a separate toy.
 *   - The destination is always set by the game from the current story step (no selector), with a short objective line;
 *     the light follows the story (no Day/Night buttons): FreeWalkCore.storyTime(step, chapter).
 *   - Story walks: when the next Chapter 1 step happens at another place than where the last film ended
 *     (FreeWalkCore.STORY_WALKS), the story opens the walk at the place the film ended; walking into the destination ring
 *     starts that step once (the one-time story ticket, re-checked live). The walk record (FreeWalkCore.walkKey(profile))
 *     keeps the step, the position and whether the walk was open, so a player who quits mid-walk resumes in it.
 *   - The Fighter carries what the story gives him: the duffel off the bus, the new heavy bag out of Otto's (market-sets.js).
 *   - A persistent "Walk" entry in the top bar (never during a film, a fight or a timed round).
 * Walking never writes the game save itself (only the quest action it opens does). Left-to-right in every language; text
 * elements use dir="auto".
 *
 *   FreeWalk.open({ start?: placeId | 'resume', walk?: stepId }) -> Promise<boolean>   (false: could not start; nothing left open)
 *   FreeWalk.close(how?)   'map' (default) | 'story' | 'quiet'
 *   FreeWalk.storyWalk() -> { step, after, from, to, carry, record } | null   the walk the story waits for now
 *   FreeWalk.arrive(step)  marks a story walk as walked (the device fallback); FreeWalk.available()
 *   FreeWalk.storyDestination() / storyNow() / tickets() ; FreeWalk.playing ; FreeWalk.snapshot() (QA)
 * World: metres, x east, z south, y up. */
(() => {
  'use strict';
  const MAP_SRC = './adventure/gloryland-map.js?v=20261226CITY6';
  const Core = () => window.FreeWalkCore;
  const STORY_IDS = ['bruno', 'market_stall', 'otto', 'docks_quay', 'kai_tent'];
  const PLACE_IDS = ['oldtown', 'market', 'docks', 'downtown', 'neon', 'dome', 'hill', 'tech', 'fair', 'cove', 'fort'];
  // GOTR-0122 (owner: "It has to be zoom out"): a wide chase view, behind and above the Fighter, showing the street round him
  const PITCH = .6, DIST = 11.5, FOV = 50, YAW0 = .24, ZOOM_MIN = .55, ZOOM_MAX = 1.45, ZOOM0 = .58; // a walk opens close behind him: he fills about a third of a portrait picture; the buttons keep their range
  const STREET_LIFT = .02, STREET_PITCH = .205; // a walk opens at eye level: the street's depth, the houses and the sky are in the picture (the look stick still moves it)
  // the follow bearing: how hard it is drawn to his way (1/s), how fast it may turn (rad/s), how softly it starts and ends (1/s); the old lion goes 2.5 times as fast and needs a quicker one
  const FOLLOW = Object.freeze({ pull: 2.0, most: 1.2, ease: 5 }), FOLLOW_OLD = Object.freeze({ pull: 2.9, most: 1.55, ease: 9 }), BACK = .12; // BACK: how much farther the camera falls back when he runs
  const follow = R => R.gait ? FOLLOW : FOLLOW_OLD, clampTo = (v, m) => Math.max(-m, Math.min(m, v));
  /** What the bearing turns in dt; f: follow(R), or null for the player's own look. */
  const sweep = (delta, dt, f) => clampTo(delta * (1 - Math.exp(-dt * (f ? f.pull : 9))), (f ? f.most : 3.4) * dt);
  const PITCH_UP = -.22, PITCH_DOWN = 1.02, PITCH_ORBIT_MIN = .018;
  // Enterable venues share one oblique, non-orbiting camera. Per-venue
  // zoom limits frame the room or nearby corridors, never an entire maze.
  const VENUE_VIEW = Object.freeze({yaw:-Math.PI/2,pitch:1.12});
  const MAZE_VIEW = {...VENUE_VIEW,distance:9.7,min:7.4,max:11.5,step:1.05};
  const PAVILION_VIEW = {...VENUE_VIEW,distance:8.8,min:6.4,max:11.2,step:.8};
  const lockedView = R => (R.maze?.active && R.mazeView) ? R.mazeView : R.pavilionView;
  const fairStory = R => R.plan?.step==='fair_kai'&&!R.opts?.arrivalReplay;
  function inExhibit(R,x,z,margin=0){
    const T=R.town,a=T?.map?.layout?.fairTentEntrance;if(!a)return false;
    const S=T.S;
    return z<a.frontZ*S+margin && Math.hypot(x-a.x*S,z-a.z*S)<a.radius*S+margin;
  }
  let run = null;

  const app = () => window.app, engine = () => window.app?.engine, game = () => window.ringfighterGame;
  const lang = () => Core().langOf(app()?.lang);
  const t = (key, vars) => Core().text(lang(), key, vars);
  const placeName = id => { const p = window.AdventureUI?.places?.[id]; return p ? (p.name[lang()] || p.name.en) : t('outskirts'); };
  const targetName = id => STORY_IDS.includes(id) ? t(id) : placeName(id);
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) { n.textContent = text; n.dir = 'auto'; } return n; }
  async function loadMap() {
    // Shared with StorySets and the background model preparation. A failed
    // script can't poison the city with its own unbounded duplicate request.
    if (!window.GlorylandMap?.kit || typeof window.GlorylandMap.build !== 'function') await window.StorySets?.ready?.();
    if (!window.GlorylandMap?.kit || typeof window.GlorylandMap.build !== 'function') throw Error('city map unavailable');
  }
  const profileId = () => { try { return game()?.store?.current?.()?.id || window.app?.engine?.career?.store?.current?.()?.id || null; } catch { return null; } };
  const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

  /** The Chapter 1 waypoint of the current step (the same rules as the v1.92 roam): a place, only when that step may be played now. */
  function storyNow() {
    try {
      const g = game()?.store?.game?.(), flow = window.StoryFlow, step = flow?.state(g, 1)?.current, id = step?.id, target = Core().storyTarget(id), profile = profileId();
      if (!profile || !target || !flow.playable(g, id) || window.AdventureProgress?.blockedByGymShift?.(g, id) || (step.boss && flow.gate(g, 1))) return null;
      return { profile, step: id, target, boss: !!step.boss };
    } catch { return null; }
  }
  const storyDestination = () => storyPlan().target;
  // ---- the story walk record (one per profile)
  const walkRead = () => { const id = profileId(); return id ? Core().parseWalk(read(Core().walkKey(id))) : null; };
  const walkWrite = rec => { const id = profileId(); if (id && rec) write(Core().walkKey(id), JSON.stringify({ ...rec, t: Date.now() })); };
  /** The story walk the game waits for now: the current Chapter 1 step needs a walk that has not been walked. */
  function storyWalk() {
    try {
      const now = storyNow(); if (!now) return null;
      const g = game()?.store?.game?.(), record = walkRead(), attempted = !!g?.adventure?.missions?.[now.step];
      const w = Core().walkDue(now.step, record, attempted);
      return w ? { step: now.step, ...w, record: record && record.step === now.step ? record : null } : null;
    } catch { return null; }
  }
  // Older versions already persisted venue arrival before the cinematic.
  function storyArrived(step) {
    if(storyNow()?.step!==step)return false;
    const record=walkRead();
    return record?.step===step && record.phase==='arrived';
  }
  const marketArrived=()=>storyArrived('market_robber');
  /** Will finishing the step before `step` lead into its walk? (the arrival film is cut short when it does) */
  function willWalk(step) {
    try { const g = game()?.store?.game?.(); return available() && !!Core().walkDue(step, walkRead(), !!g?.adventure?.missions?.[step]); } catch { return false; }
  }
  /** The walk to `step` is done (walked into the ring, or the device could not show the walk): never asked again for it. */
  function arrive(step, position) {
    if (Core().walkFor(step)) walkWrite({step,phase:'arrived',open:false,
      ...(position?{x:position.x,z:position.z,ry:position.ry}:{})});
  }
  // A completed objective is not a permanent order to leave the city. If
  // the player later roams elsewhere, Continue should honor that saved spot.
  function lateVenueAtSavedPosition(step) {
    if (!storyArrived(step)) return false;
    const record=walkRead(),raw=read(Core().saveKey(profileId()));
    let pos;try{pos=JSON.parse(raw);}catch{return false;}
    if(!Number.isFinite(pos?.x)||!Number.isFinite(pos?.z))return true;
    return Number.isFinite(record.x)&&Number.isFinite(record.z)&&Math.hypot(record.x-pos.x,record.z-pos.z)<=12;
  }
  /** What the story says now: the chapter, the step, where it happens (a story place or, after Chapter 1, the chapter's
   *  district), the light, and the walk (if one is due). */
  function storyPlan() {
    const plan = { chapter: 1, step: null, target: null, time: 'day', walk: null, done: false };
    try {
      const g = game()?.store?.game?.(), flow = window.StoryFlow, A = window.AdventureProgress;
      Object.assign(plan,Core().storyMission(g,A,flow));
      plan.time = Core().storyTime(plan.step, plan.chapter);
      plan.walk = storyWalk();
    } catch { /* no story data: a plain walk */ }
    return plan;
  }
  let ticketBox = null;
  const tickets = () => ticketBox || (ticketBox = Core().storyWalk(() => window.sessionStorage, () => Date.now(), () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join(''), storyNow));
  const lowTier = () => (navigator.deviceMemory && navigator.deviceMemory < 4) || /[?&]gfx=low/.test(location.search);
  const touchDevice = () => { try { return navigator.maxTouchPoints > 0 || !!window.matchMedia?.('(any-pointer: coarse)').matches; } catch { return true; } };
  /** Something else holds the screen: a film, a fight, a timed round or a mission run. The walk never opens over it. */
  function busy() {
    const e = engine(); if (!e) return true;
    if (window.StoryScenes?.playing || e.fightIQDemo) return true;
    const fv = e.arena?.fightView; if (fv?.match && !fv.match.result) return true;
    if (e.career?.active) return true;
    const r = window.AdventureOldTown?.run; if (r && !r.ended) return true;
    return false;
  }
  const available = () => { const e = engine(); return !!(e?.renderer && e.coach?.root && window.FreeWalkTown && Core() && profileId()); };

  // Small cardinal correction removes thumb jitter without quantizing intended diagonals.
  function touchInput(dx, dy, radius, walking = false) {
    const len = Math.hypot(dx, dy), dead = radius * .18;
    if (len <= dead) return [0, 0];
    const a = Math.atan2(dx, -dy), axis = Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
    // Give forward/back drags more protection against accidental horizontal
    // roll. Deliberate diagonals and the right camera stick keep their angle.
    const forward = walking && Math.abs(Math.sin(axis)) < 1e-8;
    const off = a - axis, u = Math.min(1, Math.max(0, (Math.abs(off) - (forward ? .32 : .22)) / (forward ? .18 : .22)));
    const b = axis + off * u * u * (3 - 2 * u), gain = Math.min(1, (len - dead) / (radius - dead));
    return [Math.abs(Math.sin(b)) < 1e-8 ? 0 : gain * Math.sin(b), Math.abs(Math.cos(b)) < 1e-8 ? 0 : gain * Math.cos(b)];
  }
  function walkingStickGain(h, v, precisionSide = false, rawThrow = 1.29) {
    const g = Math.hypot(h, v);
    if (!g) return [0, 0];
    // Keep the steering angle; only ease the amount of drive. Short forward and
    // backward drags gain precision too; diagonals and side drags get extra easing.
    const side = (h / g) ** 2;
    const soft = g ** 1.24, k = (soft / g) * (1 - .84 * (1 - g) * side);
    // The city movement pad gets extra lateral precision. Preserve the old
    // vertical component and normal 45-degree diagonal response.
    const bias = Math.min(1, Math.max(0, (side - .55) / .35));
    // A normal full-width horizontal stroke is still a precision walk. Restore
    // the former full steering power only when the thumb deliberately travels
    // beyond the rim, before the existing sprint threshold.
    const outer = Math.min(1, Math.max(0, (rawThrow - 1) / .29));
    // Keep a tiny deliberate lateral nudge usable just beyond the dead zone;
    // the relief fades smoothly before the normal half-width stroke.
    const innerRelief = .26 * Math.max(0, 1 - (g / .45) ** 2) ** 2;
    const lateral = precisionSide ? 1 - (.42 * (1 - Math.min(1, g) ** 2) + .26 * (1 - outer * outer * (3 - 2 * outer)) - innerRelief) * bias * bias * (3 - 2 * bias) : 1;
    return [h * k * lateral, v * k];
  }
  // Remember the wall offset for deliberate two-thumb orbit. Walking uses a
  // separate world basis so the default following camera cannot steer itself.
  function aimTouch(R, analog) {
    R.analog = analog;
    if (!Math.hypot(...analog)) { R.touchAim = null; if (!R.moveContact || R.maze?.active) { if (!R.moveBasis?.keys) R.moveBasis = null; } }
    else if (!R.touchAim) R.touchAim = { offset: angleDelta(R.camYaw ?? R.yaw, R.yaw) };
  }
  // The camera stick controls angular *speed*. Use a straight directional
  // vector (no cardinal snapping) and a progressive response near neutral.
  function cameraStick(dx, dy, radius){
    const len=Math.hypot(dx,dy),dead=.19*radius;
    if(len<=dead)return [0,0];
    const g=Math.min(1,(len-dead)/(radius-dead)), rate=g**1.86;
    return [dx*rate/len,-dy*rate/len];
  }
  function stepLookStick(R,dt){
    const target=R.lookStick;
    if(!target||!Math.hypot(...target)){R.lookRate=null;return;}
    const rate=R.lookRate??=[0,0];
    const k=1-Math.exp(-dt*13);
    rate[0]+=(target[0]-rate[0])*k;rate[1]+=(target[1]-rate[1])*k;
    R.yaw-=rate[0]*1.88*dt;
    tiltLook(R,-rate[1]*1.24*dt);
  }
  function tiltLook(R, amount) {
    if(Math.abs(amount)>.0007)R.manualPitch=true;
    R.pitchTarget = Math.max(PITCH_UP, Math.min(PITCH_DOWN, (R.pitchTarget ?? PITCH) + amount));
  }
  function bindMovement(R, host, pad, stick, thumb, glow, lookPad, lookThumb) {
    let move = null, orbit = null, look = null;
    const capture = (surface, id) => { try { surface.setPointerCapture?.(id); } catch { /* contact already ended */ } };
    const uncapture = (surface, id) => { try { if (surface.hasPointerCapture?.(id)) surface.releasePointerCapture(id); } catch { /* already released */ } };
    function releaseLook(ev) {
      if (orbit && (!ev || ev.pointerId === orbit.id)) { const o = orbit; orbit = null; R.manualOrbit = false; uncapture(host, o.id); }
      if (look && (!ev || ev.pointerId === look.id)) {
        const o = look; look = null; R.lookStick = R.lookRate = null; uncapture(lookPad, o.id);
        lookThumb.style.transform = ''; lookPad.classList.remove('active');
      }
    }
    R.releaseLook = () => releaseLook(null);
    function release(ev, stop = false) {
      releaseLook(ev);
      if (ev && (!move || ev.pointerId !== move.id)) return;
      if (move) { const m = move; move = null; uncapture(m.surface, m.id); }
      R.moveContact = false; R.moveThrow=0; R.moveRadius=0; R.sprintHeld=0; R.autoRun=false;
      aimTouch(R, [0, 0]); R.blockedTouch = 0;
      if (stop) { R.pace = null; R.touchPace = null; R.moveBasis = null; }
      thumb.style.transform = 'translate(-50%,-50%)'; glow.style.opacity = '0';
      stick.style.left = stick.style.top = ''; pad.classList.remove('active'); pad.classList.remove('blocked'); pad.classList.remove('running');
    }
    function point(ev) {
      if (look?.id === ev.pointerId) {
        ev.preventDefault();
        const dx = ev.clientX - look.x, dy = ev.clientY - look.y, l = Math.max(1, Math.hypot(dx, dy) / look.r);
        R.lookStick = cameraStick(dx, dy, look.r);
        lookThumb.style.transform = `translate(calc(-50% + ${dx / l}px),calc(-50% + ${dy / l}px))`;
        return;
      }
      if (orbit?.id === ev.pointerId) {
        R.yaw -= (ev.clientX - orbit.x) * .008;
        if (orbit.finger) tiltLook(R, (ev.clientY - orbit.y) * .007);
        orbit.x = ev.clientX; orbit.y = ev.clientY; return;
      }
      if (move?.id !== ev.pointerId) return;
      ev.preventDefault();
      const dx = ev.clientX - move.x, dy = ev.clientY - move.y;
      R.moveThrow=Math.hypot(dx,dy)/move.r;
      // The thumb's visible throw grows with intent, not with the softened
      // speed curve. The tinted ring then confirms when the sprint engages.
      const [h, v] = touchInput(dx, dy, move.r, true);
      aimTouch(R, walkingStickGain(h, v, move.surface === pad && !R.maze?.active, R.moveThrow));
      if (move.surface !== pad) return;
      const display=Math.min(1.29,R.moveThrow)/Math.max(.0001,R.moveThrow);
      thumb.style.transform = `translate(calc(-50% + ${dx * display}px),calc(-50% + ${dy * display}px))`;
      glow.style.opacity = String(Math.hypot(...R.analog)); glow.style.transform = `rotate(${Math.atan2(h, v)}rad)`;
    }
    function down(ev, surface) {
      // The gameplay regions are siblings of HUD buttons, but also guard future embedded controls.
      if (!R.town || R.busy || R.closed || (R.maze?.pending&&!R.maze?.active) || (ev.button !== undefined && ev.button !== 0)
          || ev.target?.closest?.('button,a,input,select,textarea,[role="button"],[data-fw-no-drag]')) return;
      if (surface === lookPad) {
        if (lockedView(R) || look || orbit) return;
        ev.preventDefault();
        const b = lookPad.getBoundingClientRect();
        look = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, r: Math.max(28, b.width * .34) };
        R.lookStick = [0, 0];
        lookPad.classList.add('active'); capture(lookPad, ev.pointerId); return;
      }
      const finger = ev.pointerType === 'touch' || ev.pointerType === 'pen';
      const view = surface === host ? host.getBoundingClientRect() : null;
      if (view && (!finger || ev.clientX >= view.left + view.width * .67)) {
        if (lockedView(R) || orbit || look) return;
        if (finger) ev.preventDefault();
        orbit = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, finger }; R.manualOrbit = true;
        capture(host, ev.pointerId); return;
      }
      if (move) return;
      ev.preventDefault();
      const b = stick.getBoundingClientRect();
      R.moveContact = true;
      move = { id: ev.pointerId, surface, x: ev.clientX, y: ev.clientY, r: b.width > 0 ? Math.min(38, Math.max(30, b.width * .28)) : 34 };
      R.moveRadius=move.r;
      if (surface === pad) {
        const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        if (Math.hypot(ev.clientX - cx, ev.clientY - cy) > b.width / 2) {
          const z = pad.getBoundingClientRect(), h = b.width / 2;
          const x = Math.min(z.right - h, Math.max(z.left + h, ev.clientX)), y = Math.min(z.bottom - h, Math.max(z.top + h, ev.clientY));
          stick.style.left = (x - z.left - h) + 'px'; stick.style.top = (y - z.top - h) + 'px';
        }
        pad.classList.add('active');
      }
      capture(surface, ev.pointerId);
    }
    const surfaces = [pad, host, lookPad].filter(Boolean);
    const outsideMove = ev => {
      if (!surfaces.some(surface => ev.composedPath().includes(surface))) point(ev);
    };
    window.addEventListener?.('pointermove', outsideMove, { passive: false });
    R.unbindMovement = () => window.removeEventListener?.('pointermove', outsideMove);
    for (const surface of surfaces) {
      surface.addEventListener('pointerdown', ev => down(ev, surface));
      surface.addEventListener('pointermove', point);
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(k, ev => release(ev, k !== 'pointerup'));
    }
    return release;
  }
  function stepTouchSprint(R,dt,locked){
    // Full normal walk is available before the outer band. Extra throw plus
    // dwell distinguishes sprint from a quick turn or tap; hysteresis avoids
    // rapid toggling around the edge.
    // Keep a normal fully extended diagonal in the walking band even on
    // narrow phones; sprint needs a little extra physical thumb travel.
    const minThrow=Math.max(R.autoRun?1.16:1.40,R.moveRadius?(R.autoRun?38.5:53.2)/R.moveRadius:0);
    if(locked||!R.moveContact||!(R.moveThrow>=minThrow)){
      R.sprintHeld=0;R.autoRun=false;
    }else if(!R.autoRun){
      R.sprintHeld=(R.sprintHeld||0)+dt;
      R.autoRun=R.sprintHeld>=.18;
    }
    R.pad?.classList.toggle('running',!!R.autoRun);
  }
  function movementIntent(R) {
    const K = R.keys, lr = (K.has('ArrowRight') || K.has('KeyD') ? 1 : 0) - (K.has('ArrowLeft') || K.has('KeyA') ? 1 : 0), ud = (K.has('ArrowUp') || K.has('KeyW') ? 1 : 0) - (K.has('ArrowDown') || K.has('KeyS') ? 1 : 0);
    const keys = !!(lr || ud), h = keys ? lr : R.analog[0], v = keys ? ud : R.analog[1];
    const brisk = (!keys&&R.autoRun) || R.runOn || K.has('ShiftLeft') || K.has('ShiftRight');
    if (R.gait) return { h, v, keys, speed: brisk ? window.LionGait.SPEED.run : window.LionGait.SPEED.walk }; // the new lion: speeds of his own clips
    return { h, v, keys, speed: Core().SPEED * (brisk ? 3.2 : 1.53) };
  }

  // Keep a light street drag's axes stable even as its camera follows.
  // Only a decisive, almost full turn re-aims from the current picture.
  function movementBasis(R, I, manual) {
    const view = R.camYaw ?? R.yaw;
    const fixedAxes = R.moveContact && !I.keys && !R.maze?.active, previous = R.moveBasis;
    const drive = Math.hypot(I.h, I.v);
    if (drive < .0001) { if (!fixedAxes || previous?.keys) R.moveBasis = null; return view; }
    const bearing = Math.atan2(I.h, I.v);
    const shift = previous ? Math.abs(angleDelta(bearing, previous.bearing)) : 0;
    const deliberate = fixedAxes ? drive >= .86 && shift >= 1.05 : shift >= .45;
    if (manual || !previous || previous.keys !== I.keys || deliberate) {
      R.moveBasis = { bearing, yaw: view, keys: I.keys };
    }
    return R.moveBasis.yaw;
  }

  // A light thumb drag must turn physical travel gradually as well as the
  // visual body. Full deliberate strokes retain a much faster steering rate.
  function fingerPace(R, vx, vz, active, dt, drive, smooth) {
    const s = R.touchPace || (R.touchPace = { v: 0, x: 0, z: 0, steer: '' });
    const want = active ? Math.hypot(vx, vz) : 0;
    if (want > 1e-4) {
      const desired = Math.atan2(vx, vz);
      const prior = s.v > .0001 && smooth ? Math.atan2(s.x, s.z) : desired;
      const bend = angleDelta(desired, prior);
      const rate = .76 + 8.24 * drive ** 1.31;
      const amount = Math.min(rate * dt, Math.abs(bend) * (1 - Math.exp(-(11+9*drive) * dt)));
      const heading = prior + Math.sign(bend) * amount;
      s.x = Math.sin(heading); s.z = Math.cos(heading);
    }
    s.v += Math.max(-(active?26:54) * dt, Math.min(14 * dt, want - s.v));
    if (s.v <= 1e-4) { if (!active) R.touchPace = null; return [0, 0]; }
    return [s.x * s.v, s.z * s.v];
  }

  // The new lion turns and changes speed like a body with weight. The held stick
  // decides whether a wall may be skimmed, exactly as fingerPace does it.
  function gaitPace(R, I, vx, vz, touchHeld, dt) {
    const v = R.gait.pace(dt, { x: vx, z: vz }), touch = !I.keys && (touchHeld || R.touchPace);
    R.pace = null;
    if (!touch || (!touchHeld && !v.x && !v.z)) R.touchPace = null;
    else {
      const s = R.touchPace || (R.touchPace = { v: 0, x: 0, z: 0, steer: '' }); s.v = Math.hypot(v.x, v.z);
      s.x = Math.sin(R.gait.heading); s.z = Math.cos(R.gait.heading);
      if (touchHeld) s.steer = I.h === 0 ? 'straight' : I.v === 0 ? 'lateral' : 'edge';
    }
    return [v.x, v.z];
  }
  /** The new lion (LionBody) walks in place of the old one until the walk closes, or until wearLion(null). */
  async function wearLion(body) {
    const R = run; if (!R?.town || !R.rig) return false;
    if (!body) { dropLion(R); return true; }
    if (!window.LionGait) return false;
    const gait = await window.LionGait.create({ lion: body, T: THREE, ground: (x, z) => R.town.grid.height(x, z), free: (x, z) => R.town.grid.allowed(x, z) && !R.town.blocked(x, z), onStep: side => R.footstep?.(side) });
    if (run !== R || R.closed) { gait.dispose(); return false; }
    dropLion(R); restOldLion(R); R.gait = gait; R.touchPace = R.pace = null; gait.reset(R.s.x, R.s.z, R.turn, R.groundY); R.town.scene.add(body.root);
    R.lionThin = { value: 1 }; R.lionEyes = []; body.root.traverse(o => { if (o.isMesh && /eye/i.test(o.name)) R.lionEyes.push(o); }); R.bodyLight = window.CityFinish?.bodyLight?.(body.root, R.lionThin); return true;
  }
  /** The old lion leaves for as long as the new one walks: his street clothes and moves are thrown away, his pictures leave the graphics chip, his points the page's memory. */
  function restOldLion(R) {
    const c = R.rig, seen = new Set(), lists = new Set(); if (!R.carry) try { window.StoryCast?.shed?.(c, 'street'); } catch (x) { console.warn('old lion', x); }
    R.motion = null; if (R.borrow) R.borrow.clothReceivers = null; R.lionHidden = []; c.root.traverse(o => { if (!o.isMesh) return; if (o.visible) { o.visible = false; R.lionHidden.push(o); } const g = o.geometry; if (!seen.has(g)) { seen.add(g); g.dispose(); for (const k in g.attributes) lists.add(g.attributes[k]); if (g.index) lists.add(g.index); for (const k in g.morphAttributes) for (const a of g.morphAttributes[k]) lists.add(a); }
      for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) m[k]?.dispose(); }); // the pictures go up again when he comes back
    for (const a of Object.values(c.storyCast?.base || {})) lists.add(a); if (!R.carry) R.stowed = window.LionGait.stow(lists);
  }
  /** Before anybody needs him again: all at once, exactly as he was. */
  function wakeOldLion(R) {
    const c = R.rig; if (R.stowed) { const s = R.stowed; R.stowed = null; try { s.give(); } catch (x) { console.warn('old lion', x); try { save(); } catch { /* kept earlier */ } location.reload(); return; } c.root.traverse(o => o.isMesh && o.geometry.dispose()); }
    for (const o of R.lionHidden || []) o.visible = true; R.lionHidden = null;
  }
  function dropLion(R, closing = false) {
    if (!R.gait) return; const g = R.gait; R.gait = null; R.bodyLight?.(); R.bodyLight = null; for (const o of R.lionEyes || []) o.visible = true; R.lionEyes = null; g.dispose(); g.lion.root.parent?.remove(g.lion.root); wakeOldLion(R);
    if (!closing) { try { window.StoryCast?.outfit?.(R.rig, 'street'); } catch (x) { console.warn('free walk outfit', x); } loadLionMotion(R); }
  }

  const contextLost = renderer => renderer?.getContext?.()?.isContextLost?.() === true;
  function waitForGraphics(renderer, patience = 1600) {
    if (!contextLost(renderer)) return Promise.resolve(true);
    const canvas = renderer.domElement;
    return new Promise(resolve => {
      const finish = () => { clearTimeout(timer); canvas.removeEventListener('webglcontextrestored', finish); resolve(!contextLost(renderer)); };
      const timer = setTimeout(finish, patience);
      canvas.addEventListener('webglcontextrestored', finish, { once: true });
      if (!contextLost(renderer)) finish();
    });
  }
  // The staged town can abandon its GPU warm-up when a context is lost.
  // Keep the same route, overlay and profile while one replacement warms.
  // Normal load failures still belong to the caller's existing fallback.
  async function warmStreet(R, renderer, tryTown, current, restore = waitForGraphics) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!current()) return false;
      const epoch = R.graphicsEpoch;
      const wasLost = R.lost || contextLost(renderer);
      const ready = !wasLost && await tryTown(attempt > 0);
      if (!current()) return false;
      const interrupted = wasLost || R.graphicsEpoch !== epoch || R.lost || contextLost(renderer);
      if (ready && !interrupted) return true;
      if (!interrupted || attempt || !await restore(renderer, 3500) || !current() || contextLost(renderer)) return false;
      R.lost = false;
    }
    return false;
  }
  const RETRY_STARTUP = Symbol('retryCityStartup');
  async function open(opts = {}) {
    const id = profileId();
    // An explicit Retry replaces a partially built view without growing a
    // pending chain of calls or restarting for a different signed-in player.
    for (;;) {
      const result = await openCity(opts);
      if (result !== RETRY_STARTUP) return result;
      if (profileId() !== id) return false;
    }
  }
  async function openCity(opts) {
    if (run) return true;
    const e = engine(), C = Core(), id = profileId();
    if (!e?.renderer || !e.coach?.root || !window.FreeWalkTown || !C || e.fightIQDemo || window.StoryScenes?.playing) return false;
    if (!id) { game()?.home?.(); return false; }
    if ((opts.walk === 'fair_kai' || opts.walk === 'fair_back_gym' || opts.arrivalStart || opts.arrivalReplay || opts.fromGymFight || opts.resumePaidBag || opts.marketReturn || opts.storyReturn) && contextLost(e.renderer)) {
      if (!await waitForGraphics(e.renderer) || run || profileId() !== id || e.fightIQDemo || window.StoryScenes?.playing) return false;
    }
    const plan = opts.arrivalReplay ? { time: 'morning', target: null, walk: null, done: false } : storyPlan();
    const walk = !opts.fromGymFight && plan.walk && (!opts.walk || opts.walk === plan.walk.step) ? plan.walk : null;
    if (opts.walk && !walk) return false; // the story moved on: the caller goes on without a walk
    game()?.close?.();
    const cityQuality = opts.quality === 'low' || lowTier() ? 'low' : 'high';
    window.FreeWalkTown?.prepare?.(4000, null, cityQuality); // warm only the models this city tier can draw
    const R = run = { closed: false, opts, e, plan, walk, profile: id, time: plan.time, zoom: ZOOM0, zoomTarget: ZOOM0, yaw: YAW0, pitchTarget: STREET_PITCH, keys: new Set(), analog: [0, 0], poseT: 0, last: { save: 0, hud: -1, guide: -1 }, perf: { n: 0, sum: 0, max: 0, calls: 0, tris: 0 }, destination: walk ? walk.to : plan.target, story: walk ? walk.to : plan.target, arrived: false };
    R.wasPlaying = e.isPlaying; e.isPlaying = false;
    R.footstep = side => {
      if (run!==R || R.closed || R.lost || R.busy || R.opts.arrivalReplay || R.pavilionView || R.maze?.active) return;
      // Sound follows actual ground contact, not joystick intent.
      const velocity=Math.hypot(R.camVX||0,R.camVZ||0);
      if (velocity>.32) window.CityAmbience?.mixer.footfall?.(side,velocity);
    };
    // ---- overlay (left-to-right in every language; each text line dir="auto")
    const d = el('dialog', 'story-scene free-walk'); d.lang = lang(); d.dataset.kind = 'walk'; if(fairStory(R))d.dataset.fairStory='on'; d.dataset.story = walk ? 'walk' : plan.target ? 'target' : 'none';
    const host = el('div', 'story-host');
    const mazeLocator=R.mazeLocator=el('span','fw-maze-locator');mazeLocator.hidden=true;
    mazeLocator.setAttribute('aria-hidden','true');host.append(mazeLocator);
    const icon = paths => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+paths+'</svg>';
    const exit = el('button', 'fw-exit'), mapWord=el('span','fw-tool-word',t('exit'));
    exit.innerHTML=icon('<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5m6-11V20"/>');exit.append(mapWord);
    exit.type = 'button'; exit.setAttribute('aria-label', t('exitLabel')); exit.onclick = () => { if (!R.town || R.busy || R.lost) return; if (window.FreeWalkNav) openCityMap(); else close('map'); };
    // the objective: set by the game from the story (owner 2026-11-25: "The game should select for me")
    const goalOf = () => (opts.fromGymFight && window.StoryFlow?.find(plan.step)?.title?.[lang()]) || (fairStory(R) ? t('goal_fair_kai') : walk ? t('goal_' + walk.step) : plan.target ? t('goalPlace', { place: targetName(plan.target) }) : plan.done ? t('goalDone') : ''), goalText = goalOf();
    const nav = el('section', 'fw-nav'), goal = el('strong', 'fw-goal', goalText), status = el('div', 'fw-nav-status'), arrow = el('span', 'fw-arrow'), dist = el('strong', 'fw-dist', ''), help = el('span', 'fw-help', t(plan.target ? 'walkHelp' : 'help'));
    arrow.innerHTML='<svg viewBox="0 0 26 26" focusable="false" aria-hidden="true"><path d="M2 10h12V4l10 9-10 9v-6H2z"/></svg>';
    arrow.setAttribute('aria-hidden', 'true'); arrow.hidden = true; status.append(arrow, dist); nav.append(goal, status, help); nav.hidden = !goalText;
    goal.dir = 'auto'; dist.dir = 'auto';
    // the stick (GOTR-0122 redesign): a floating stick in the lower-left area, resting at a fixed spot; keys on a computer
    const pad = el('div', 'fw-pad'), stick = el('div', 'fw-stick'), glow = el('span', 'fw-glow'), thumb = el('i', 'fw-knob');
    stick.append(glow, thumb); pad.append(stick); stick.setAttribute('role', 'group'); stick.setAttribute('aria-label', t('stick'));
    const keysHint = el('p', 'fw-keys', t('keysHint')); const touch = touchDevice(); pad.hidden = !touch; keysHint.hidden = touch; d.dataset.input = touch ? 'touch' : 'keys';
    const lookPad = el('div', 'fw-look-pad'); lookPad.hidden = !touch;
    const lookStick = el('div', 'fw-stick'), lookThumb = el('i', 'fw-knob');
    lookStick.append(lookThumb); lookPad.append(lookStick);
    lookPad.setAttribute('role','group'); lookPad.setAttribute('aria-label', t('lookStick'));
    const zoomBox = el('aside', 'fw-zoom'), plus = el('button', '', '+'), minus = el('button', '', '−'); plus.type = minus.type = 'button'; plus.setAttribute('aria-label', t('zoomIn')); minus.setAttribute('aria-label', t('zoomOut')); zoomBox.append(plus, minus);
    const runButton = el('button', 'fw-run'), runWord=el('span','fw-tool-word',t('runButton'));
    runButton.innerHTML=icon('<path d="m4 7 5 5-5 5m7-10 5 5-5 5"/>');runButton.append(runWord);
    runButton.type = 'button'; runButton.hidden=touch; runButton.setAttribute('aria-pressed', 'false');
    const setRun = on => { R.runOn = on; runButton.setAttribute('aria-pressed', String(on)); };
    const toggleRun = () => { if (!R.busy && !R.closed && !R.lost) setRun(!R.runOn); };
    runButton.onclick=toggleRun;
    const options = el('button','fw-options');options.innerHTML=icon('<path d="M5 6h14M5 12h14M5 18h14"/>'); options.type='button';options.setAttribute('aria-haspopup','dialog');
    options.setAttribute('aria-label',window.GameMainMenu?.optionLabel() || 'Options');
    options.onclick=()=>{
      if(R.arcade?.active||R.arcade?.busy)return;
      R.keys.clear();release(null,true);
      const openDevMissions=!R.busy&&!R.lost&&!R.maze?.active&&!R.maze?.pending&&!R.opts.arrivalReplay&&window.AdventureOldTown?.devMode?.()?()=>{
        if(run!==R||R.busy||R.lost||R.maze?.active||R.maze?.pending||R.opts.arrivalReplay||!window.AdventureOldTown?.devMode?.())return;
        close('quiet');
        if(run!==R)game()?.home?.({story:true,devMissions:true});
      }:null;
      window.GameMainMenu?.options({walk:true,openDevMissions});
    };
    const topTools = el('div', 'fw-view-top'); topTools.append(zoomBox, exit, options);
    const actionTools = el('div', 'fw-view-actions'); actionTools.append(runButton);
    const streetSkipAllowed=id=>!!(id&&run===R&&!R.closed&&!R.busy&&!R.lost&&!R.launched
      &&!R.cityMap&&!R.shopOpen&&!R.arcade?.active&&!R.arcade?.busy&&!R.maze?.active&&!R.maze?.pending
      &&!R.fairChoiceOpen&&!R.opts.arrivalReplay&&!R.manualFinished&&(!R.userNav||R.userNav.story)
      &&(R.walk?.step===id||R.ticket?.step===id)&&storyNow()?.step===id);
    let streetSkip=null,streetSkipKey='';
    R.updateStreetSkip=()=>{
      const step=R.ticket?.step||R.walk?.step;
      const key=streetSkipAllowed(step)?step+'/'+lang():'';
      if(key===streetSkipKey)return;
      streetSkipKey=key;streetSkip?.remove();streetSkip=null;
      if(key){
        streetSkip=window.AdventureOldTown?.mountStreetMissionControl?.(step,{inStreet:true,allowed:()=>streetSkipAllowed(step)});
        if(streetSkip){streetSkip.classList.add('fw-dev-skip');actionTools.prepend(streetSkip);}
      }
    };
    const viewTools = el('div', 'fw-view-tools'); viewTools.append(topTools, actionTools);
    const shop = el('button', 'fw-otto-door', t('ottoEnter'));shop.type='button';shop.hidden=true;
    function atOtto() {
      if(R.busy||R.closed||R.lost||R.cityMap||R.shopOpen||R.arcade?.active||R.arcade?.busy||R.opts.arrivalReplay||!R.s)return false;
      const door=R.town?.targets?.otto;
      return !!door&&Math.hypot(R.s.x-door.x,R.s.z-door.z)<1.9&&typeof game()?.openOttoShop==='function';
    }
    function enterOtto(){
      if(!atOtto())return;
      R.keys.clear();release(null,true);setRun(false);R.s.walking=false;R.camVX=R.camVZ=0;
      save();R.shopOpen=true;shop.hidden=true;
      const leave=()=>{
        if(R.closed)return;
        R.shopOpen=false;R.keys.clear();R.last.guide=-1;place(true);shop.hidden=!atOtto();
        if(!shop.hidden)shop.focus({preventScroll:true});
      };
      try{
        if(game().openOttoShop(leave))R.mystery?.markOttoVisited?.();
        else leave();
      }catch(error){console.warn('Otto Boxing Shop',error);game()?.close?.();leave();}
    }
    shop.onclick=enterOtto;R.updateOtto=()=>{shop.hidden=!atOtto();};
    const storyActionLabel = () => opts.summary?.label() || (opts.fromGymFight ? window.StoryFlow?.copy?.[lang()]?.cont : '') || t('storyReturn');
    const back = el('button', 'fw-story', storyActionLabel()); back.type = 'button'; back.hidden = true;
    back.onclick = () => {
      if (R.busy || R.lost || fairStory(R)) return;
      if (opts.summary) { close('quiet'); if (run !== R) opts.summary.open(); return; }
      if (opts.fromGymFight && R.arrived && R.ticket && launchTicket(R, 'at-gym')) return;
      close('story');
    };
    const notice = el('div', 'fw-notice');
    const noticeTitle = el('p', 'fw-notice-title gotr-loading-title'); noticeTitle.setAttribute('role', 'status');
    const meter = el('div', 'fw-town-meter gotr-loading-meter');
    const progress = el('progress', 'fw-town-progress gotr-loading-progress'); progress.max = 100;
    const percent = el('span', 'fw-town-percent gotr-loading-percent'); percent.setAttribute('aria-hidden', 'true');
    meter.append(progress, percent);
    R.waitArt=window.GOTRLoadingGloves?.mount(notice);
    const mapActions = el('div', 'fw-map-recovery'), mapRetry = el('button', 'fw-map-retry', t('mapRetry')), mapBack = el('button', 'fw-map-back', t('mapBack'));
    mapActions.hidden = true; mapRetry.type = mapBack.type = 'button';
    mapRetry.onclick = () => { if (!R.lost) R.resolveMapRecovery?.(true); };
    function backToMainMenu() {
      if (run !== R || R.closed) return;
      close('quiet');
      window.gotrBoot?.adventure?.(null);
      window.GameMainMenu?.show();
    }
    mapBack.onclick = backToMainMenu;
    mapActions.append(mapRetry, mapBack); notice.append(noticeTitle, meter, mapActions);
    function waitMapRecovery(kind = 'mapUnavailable') {
      return new Promise(resolve => {
        R.recoveryKind = kind;
        R.resolveMapRecovery = retry => {
          R.resolveMapRecovery = null; R.recoveryKind = null; mapActions.hidden = true; resolve(retry);
        };
        if (R.lost) { paintNotice('lost'); mapBack.focus({ preventScroll: true }); }
        else { paintNotice(kind); mapRetry.focus({ preventScroll: true }); }
      });
    }

    const loadingTitle=()=>window.GOTRLoadingGloves?.title()||t('loading');
    const noticeText=kind=>kind==='loading'?loadingTitle():t(kind);
    function hideNotice(){notice.hidden=true;mapActions.hidden=true;R.waitArt?.setActive(false);}
    let noticeKind, noticePct = null;
    function paintNotice(kind, value = null) {
      if (noticeKind !== kind || notice.hidden) {
        noticeKind = kind; noticePct = null;
        notice.dataset.phase = kind; notice.hidden = false;
        noticeTitle.textContent = noticeText(kind);
        notice.classList.toggle('gotr-loading-card',kind==='loading');
        if(kind!=='loading')R.waitArt?.setActive(false);
      }
      // If the graphics context goes away over these actions, keep a
      // touch-visible exit even on phones with no Escape key.
      const canChooseRetry = kind === 'mapUnavailable' || kind === 'cityUnavailable';
      mapActions.hidden = !canChooseRetry && !(kind === 'lost' && R.resolveMapRecovery);
      mapRetry.hidden = !canChooseRetry;
      if (kind !== 'loading') return;
      R.waitArt?.setActive(true);
      progress.setAttribute('aria-label', loadingTitle());
      const pct = value === null ? 0 : Math.min(100, Math.max(0, Math.round(value * 100)));
      if (pct === noticePct) return;
      noticePct = pct;
      progress.value = pct;
      percent.textContent = pct + '%';
    }
    paintNotice('loading');
    const fade = el('div', 'fw-fade active');
    const routeHelp=el('p','fw-route-help','');routeHelp.hidden=true;routeHelp.setAttribute('role','status');
    function paintRouteHelp(){
      if(!R.userNav){routeHelp.hidden=true;return;}
      routeHelp.textContent=window.FreeWalkNav.text(lang(),R.userNav.story?'missionIntro':'walkIntro');
    }
    function showRouteHelp(){
      paintRouteHelp();routeHelp.hidden=false;clearTimeout(R.routeHelpTimer);
      R.routeHelpTimer=setTimeout(()=>{routeHelp.hidden=true;},5700);
    }
    R.routeHelp=routeHelp;
    const thought=R.thought=el('section','fw-exhibit');
    const thoughtTitle=el('strong','fw-exhibit-title','');
    const thoughtCopy=el('div','fw-exhibit-copy');
    const thoughtSpeech=el('p','','');
    const thoughtSpeaker=el('span','fw-exhibit-speaker','');
    const thoughtClose=el('button','fw-exhibit-close','×');thoughtClose.type='button';
    thoughtCopy.setAttribute('aria-live','polite');
    thoughtCopy.append(thoughtSpeaker,thoughtSpeech);thought.append(thoughtTitle,thoughtClose,thoughtCopy);thought.hidden=true;
    function labelThought(){
      if(!R.thoughtBeat)return;
      const {id,copy}=R.thoughtBeat;
      const label=id.startsWith('fair_')?t(id):targetName(id);
      thoughtTitle.textContent=label;thought.setAttribute('aria-label',label);
      const fallback=t('championSpeaker');
      thoughtSpeaker.textContent=window.AdventureStory?.speakerName?.('fighter',lang(),fallback) ?? fallback;thoughtSpeech.textContent=t(copy);
      thoughtClose.setAttribute('aria-label',t('championClose'));
    }
    R.showThought=(id,copy)=>{
      R.thoughtBeat={id,copy};labelThought();thought.hidden=false;
      d.dataset.thought=id;
      if(id.startsWith('fair_'))thought.dataset.caption='gallery';else delete thought.dataset.caption;
    };
    R.hideThought=()=>{thought.hidden=true;R.thoughtBeat=null;delete d.dataset.thought;delete thought.dataset.caption;};
    thoughtClose.onclick=R.hideThought;
    const fairGate=el('section','fw-fair-choice');fairGate.hidden=true;fairGate.setAttribute('role','dialog');fairGate.setAttribute('aria-modal','true');
    const gateTitle=el('p','',''),gateContinue=el('button','',''),gateStay=el('button','','');
    gateContinue.type=gateStay.type='button';fairGate.append(gateTitle,gateContinue,gateStay);
    function gateLabels(){
      gateTitle.textContent=t('fairGateQuestion');fairGate.setAttribute('aria-label',gateTitle.textContent);
      gateContinue.textContent=t('fairGateContinue');gateStay.textContent=t('fairGateStay');
    }
    const gateParts=[host,viewTools,nav,routeHelp,pad,keysHint,lookPad,shop,back,thought];
    R.offerFairChoice=()=>{
      if(R.fairChoiceOpen||R.fairAccepted||R.busy||R.lost||R.cityMap||R.shopOpen||R.arcade?.active||R.arcade?.busy||R.maze?.active||R.maze?.pending)return;
      clear();release(null,true);setRun(false);R.s.walking=false;R.camVX=R.camVZ=0;
      R.hideThought();R.fairChoiceOpen=true;fairGate.hidden=false;gateLabels();for(const part of gateParts)part.inert=true;
      gateContinue.focus({preventScroll:true});
    };
    function answerFairChoice(accept){
      if(!R.fairChoiceOpen)return;
      R.fairChoiceOpen=false;R.fairAccepted=accept;R.fairChoiceSeen=true;fairGate.hidden=true;
      for(const part of gateParts)part.inert=false;
      d.focus({preventScroll:true});
    }
    gateContinue.onclick=()=>answerFairChoice(true);gateStay.onclick=()=>answerFairChoice(false);
    fairGate.addEventListener('keydown',ev=>{
      if(ev.key==='Escape'){ev.preventDefault();answerFairChoice(false);}
      if(ev.key==='Tab'){ev.preventDefault();(document.activeElement===gateContinue?gateStay:gateContinue).focus();}
    });
    gateLabels();
    R.heard=new Set();
    d.append(host, viewTools, nav, routeHelp, pad, keysHint, lookPad, shop, back, thought, fairGate, fade, notice); document.body.append(d);
    d.tabIndex = -1; try { d.showModal(); } catch { d.setAttribute('open', ''); } d.focus({ preventScroll: true });
    d.addEventListener('cancel', ev => { ev.preventDefault(); if(R.mysteryOpen)R.mystery?.close();else if(R.fairChoiceOpen)answerFairChoice(false);else if(R.cityMap)hideCityMap(true);else if(R.resolveMapRecovery)backToMainMenu();else close('map'); });
    Object.assign(R, { d, host, goal, nav, arrow, dist, back, notice, fade, stick, thumb, glow, pad });
    // the player's language can change while walking (or be applied after a resumed walk opened at boot): every line follows it
    R.relabel = () => {
      d.lang = lang(); options.setAttribute('aria-label',window.GameMainMenu?.optionLabel()||'Options'); runWord.textContent = t('runButton'); mapWord.textContent = t('exit'); exit.setAttribute('aria-label', t('exitLabel'));
      goal.textContent = goalOf(); help.textContent = t(plan.target ? 'walkHelp' : 'help'); keysHint.textContent = t('keysHint'); lookPad.setAttribute('aria-label', t('lookStick')); back.textContent = storyActionLabel(); shop.textContent=t('ottoEnter');
      stick.setAttribute('aria-label', t('stick')); plus.setAttribute('aria-label', t('zoomIn')); minus.setAttribute('aria-label', t('zoomOut'));
      updateGoal();paintRouteHelp();labelThought();gateLabels();R.updateStreetSkip();R.cityMap?.paint();
      if (!notice.hidden) {
        noticeTitle.textContent = noticeText(noticeKind);
        mapRetry.textContent = t('mapRetry'); mapBack.textContent = t('mapBack');
        progress.setAttribute('aria-label', loadingTitle());
      } R.zone = ''; R.last.hud = -1; R.last.guide = -1;
    };
    function updateGoal() {
      const navLang=lang(), nav=window.FreeWalkNav;
      goal.textContent=fairStory(R)?goalOf():R.manualFinished?'':R.userNav&&nav?nav.text(navLang,'walk')+' '+nav.title(R.userNav.id,navLang,targetName):goalOf();
      R.nav.hidden=!goal.textContent;
    }
    function resetRoute() {
      R.last.guide=-1;R.route=null;R.userRouteAt=null;
      updateGoal();ring();
      if(R.town&&!R.busy)guide(performance.now());
    }
    R.resumeMysteryRoute=()=>{R.manualFinished=false;R.prevD=null;resetRoute();save();};
    function hideCityMap(focus) {
      if(!R.cityMap)return;
      R.cityMap.close();R.cityMap=null;delete d.dataset.map;window.gotrBoot?.checkpoint?.(null);
      if(focus)exit.focus({preventScroll:true});
    }
    const cityPlanner=()=>R.cityPlan||=(window.FreeWalkNav.planner(
      R.maze ? R.maze.routeGrid(R.town.grid,Core().grid) : R.town.grid,R.town.roads));
    function restoreWaypoint(){
      // Only a committed non-story destination is saved. A preview or a
      // story step never replaces it by accident, and a new profile starts clean.
      if(opts.arrivalStart||opts.arrivalReplay||opts.fromGymFight||!window.FreeWalkNav)return;
      const saved=C.savedWaypoint(read(C.saveKey(id)));
      if(!saved)return;
      const target=saved.id==='fair' ? R.town.targets.fair || saved.target : saved.target;
      if(Math.hypot(R.s.x-target.x,R.s.z-target.z)<=1.65&&window.FreeWalkNav.visible(R.town.grid,R.s,target))return;
      const restored=cityPlanner().find(R.s,target,{snap:0});
      if(restored)R.userNav={...restored,id:saved.id,story:false,requested:target,mystery:!!R.mystery?.isWaypoint(saved.id,target)};
    }
    function openCityMap(preset=null) {
      if(R.fairChoiceOpen||R.fairAccepted&&R.pavilionView||R.maze?.active||R.maze?.pending||R.arcade?.active||R.arcade?.busy||R.cityMap||!R.s||!R.town)return;
      const T=R.town;
      // Persist the exact street position before the heavier 3D overview starts.
      save();window.gotrBoot?.checkpoint?.('map');
      cityPlanner();
      if(R.userNav){
        const fresh=R.cityPlan.find(R.s,R.userNav.target,{snap:0});
        if(fresh)R.userNav={...R.userNav,points:fresh.points,distance:fresh.distance};
      }
      R.keys.clear();release(null,true);setRun(false);R.s.walking=false;R.camVX=R.camVZ=0;
      // A route's destination comes from the live story save, never the player's district or a prior pin.
      // Route origin remains R.s. The live step token also prevents Go on an obsolete preview.
      const nextMission=()=>{
        const plan=storyPlan(), id=plan.target, point=id&&T.targets[id];
        return point&&plan.step?{...point,id,step:plan.step}:null;
      };
      const goDirect=selected=>{
        if(run!==R||R.closed||R.busy||R.lost||R.launched||!R.cityMap||profileId()!==R.profile)return;
        const next=nextMission(), grid=T.grid;
        if(!next||['fair_kai','fair_back_gym'].includes(next.step)||selected?.id!==next.id||selected?.step!==next.step
          ||!grid.allowed(next.x,next.z)||T.blocked(next.x,next.z))return;
        const current=storyNow(); // honor current playable ticket, never mark a mission done
        if(R.ticket&&!R.ticket.mem)tickets().cancel(R.ticket.nonce);
        R.ticket=null;R.destination=R.story=next.id;
        if(current&&!current.boss&&current.step===next.step&&current.target===next.id)
          R.ticket=tickets().arm(next.id)||{...current,nonce:null,mem:true};
        const from={x:R.s.x,z:R.s.z},target={x:next.x,z:next.z};
        const heading=Math.atan2(target.x-from.x,target.z-from.z);
        Object.assign(R.s,{...target,ry:heading,walking:false});
        R.turn=heading;R.camVX=R.camVZ=0;R.groundY=grid.height(target.x,target.z);
        R.yaw=R.camYaw=openYaw(T,R.s,heading+Math.PI);
        R.userNav={...selected,target,requested:target,points:[target],distance:0,story:true,direct:true};
        R.manualFinished=false;R.prevD=null;
        if(R.routeHelp)R.routeHelp.hidden=true;
        hideCityMap(false);place(true);resetRoute();save();
      };
      const mapTarget=id=>(id==='docks'?T.targets.docks_quay:T.targets[id])||T.places.find(p=>p.id===id)?.spawn;
      const mayJump=()=>window.APP_VERSION?.channel==='dev'&&run===R&&!R.closed&&!R.busy&&!R.lost&&!R.launched
        &&!R.opts.arrivalReplay&&profileId()===R.profile;
      const findLanding=route=>window.FreeWalkNav.jumpLanding(T.grid,route,Object.values(T.targets),T.blocked,Core().ARRIVE+1);
      const jumpNearby=route=>{
        if(!mayJump()||!R.cityMap)return;
        // Reject an obsolete Next Mission preview; ordinary pins do not change the story ticket.
        const next=nextMission();
        if(route.story&&(route.id!==next?.id||route.step!==next?.step))return;
        const at=findLanding(route);
        if(!at)return;
        const isArrival=route.id===R.destination
          || (route.id==='docks'&&R.destination==='docks_quay');
        const continueStory=isArrival&&!!(R.ticket||R.walk);
        const nearby=continueStory?null:R.cityPlan.find(at,route.target,{snap:0});
        if(!continueStory&&!nearby)return;
        const heading=Math.atan2(route.target.x-at.x,route.target.z-at.z);
        Object.assign(R.s,{...at,ry:heading,walking:false});
        R.turn=heading;R.camVX=R.camVZ=0;R.groundY=T.grid.height(at.x,at.z);
        R.yaw=R.camYaw=openYaw(T,R.s,heading+Math.PI);
        R.userNav=nearby?{...route,...nearby,story:false,step:null,mystery:!!R.mystery?.isWaypoint(route.id,route.target)}:null;
        R.manualFinished=false;R.prevD=null;
        if(R.routeHelp)R.routeHelp.hidden=true;
        hideCityMap(true);place(true);resetRoute();save();
      };
      const city=window.AdventureUI?.mountNavigation?.({store:game()?.store,app:app(),navigation:{
        player:R.s,scale:T.S,active:R.userNav,
        target:mapTarget,
        preview:point=>R.cityPlan.find(R.s,point),
        height:(x,z)=>T.grid.top(x,z),
        jump:mayJump()?jumpNearby:null, canJump:route=>mayJump()&&!!findLanding(route),
        metres:n=>t('metres',{n}),label:targetName,nextMission,direct:['fair_kai','fair_back_gym'].includes(plan.step)?null:goDirect,
        go:route=>{
          if(route.story){const next=nextMission();if(!next||route.id!==next.id||route.step!==next.step)return;}
          R.userNav={...route,mystery:!route.story&&!!R.mystery?.isWaypoint(route.id,route.target)};R.manualFinished=false;R.prevD=null;
          hideCityMap(true);resetRoute();save();if(!R.arrived)showRouteHelp();
        },
        close:()=>hideCityMap(true),
        story:()=>{close('quiet');game()?.home?.({story:true});}
      }});
      if(!city){window.gotrBoot?.checkpoint?.(null);return;}
      R.cityMap=city;d.dataset.map='on';d.append(city.box);city.paint();city.focus();
      const at=preset?.story?nextMission():Number.isFinite(preset?.x)?preset:preset?.id?mapTarget(preset.id):preset;
      if(at&&Number.isFinite(at.x)&&Number.isFinite(at.z))city.select(at,preset.id||at.id||null,preset.story?at.step:null);
    }
    // the story ticket: entering the ring of the current step's place opens that step once (re-checked live). A story walk
    // without session storage keeps its ticket in memory (still re-checked live), so the story never blocks.
    const live = storyNow();
    if (!opts.arrivalReplay) tickets().clear();
    if (!opts.arrivalReplay && live && !live.boss && live.target === R.destination) { R.ticket = tickets().arm(live.target) || (walk || opts.fromGymFight ? { ...live, nonce: null, mem: true } : null); R.prevD = null; }
    // input
    const down = ev => {
      // The nested Options modal owns keyboard input while it is open.
      if(R.mysteryOpen||R.cityMap||R.shopOpen||R.arcade?.active||R.fairChoiceOpen||(R.maze?.pending&&!R.maze?.active)||R.d?.querySelector?.('dialog.game-player-options[open]'))return;
      if (R.closed) return;
      const k = ev.code;
      if(k==='KeyF'&&atOtto()){ev.preventDefault();if(!ev.repeat)enterOtto();return;}
      if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'KeyD', 'KeyA', 'KeyW', 'KeyS', 'ShiftLeft', 'ShiftRight'].includes(k)) { ev.preventDefault(); R.keys.add(k); }
      else if (k === 'KeyQ' || k === 'KeyE') { ev.preventDefault(); if(!lockedView(R)) R.keys.add(k); }
      else if (k === 'Equal' || k === 'Minus' || k === 'NumpadAdd' || k === 'NumpadSubtract') { ev.preventDefault(); if (!ev.repeat) zoomBy(k === 'Equal' || k === 'NumpadAdd' ? -.15 : .15,!!R.pavilionView); }
    };
    const up = ev => R.keys.delete(ev.code);
    const release = bindMovement(R, host, pad, stick, thumb, glow, lookPad, lookThumb);
    const blur = () => { R.keys.clear(); release(null, true); setRun(false); };
    R.mystery=window.CityMystery?.mount({R,tools:actionTools,lang,pause:blur,profile:R.profile,Three:THREE,
      complete:id=>{const f=window.StoryFlow, g=game()?.store?.game?.(), step=f?.find?.(id);return !!(g&&step&&f.doneOf(g,step));}});
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    const pause = () => { blur(); save(); };
    const pagehide=()=>{pause();R.maze?.pagehide();R.arcade?.pagehide();};
    const pageshow=ev=>{if(ev.persisted){R.maze?.pageshow();R.arcade?.pageshow();}};
    const hide = () => { if (document.hidden) pause(); };
    // Safari may finish a gesture over its own toolbar without a final event on the capture surface.
    const touchFinished = ev => { if (ev.touches.length === 0) release(null, ev.type === 'touchcancel'); };
    const pointerFinished = ev => release(ev, ev.type === 'pointercancel');
    for (const type of ['touchend', 'touchcancel']) window.addEventListener(type, touchFinished, { passive: true });
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, pointerFinished, true);
    document.addEventListener('visibilitychange', hide); window.addEventListener('pagehide', pagehide);window.addEventListener('pageshow',pageshow);
    R.unlisten = () => { blur(); R.unbindMovement?.(); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', pagehide);window.removeEventListener('pageshow',pageshow);
      for (const type of ['touchend', 'touchcancel']) window.removeEventListener(type, touchFinished);
      for (const type of ['pointerup', 'pointercancel']) window.removeEventListener(type, pointerFinished, true); };
    host.addEventListener('wheel', ev => { ev.preventDefault(); zoomBy(ev.deltaY > 0 ? .1 : -.1); }, { passive: false });
    function zoomButtons() {
      const view=lockedView(R), spec=view?.spec||MAZE_VIEW;
      const at=view?.target ?? R.zoomTarget;
      plus.disabled=at<=(view?spec.min:ZOOM_MIN);
      minus.disabled=at>=(view?spec.max:ZOOM_MAX);
    }
    R.onPavilionView = active => {
      lookPad.style.visibility=active?'hidden':'';
      if(active){lookPad.setAttribute('aria-disabled','true');d.dataset.pavilion='inside';}
      else {lookPad.removeAttribute('aria-disabled');delete d.dataset.pavilion;}
      zoomButtons();
    };
    function zoomBy(a,button=false) {
      const view=lockedView(R), spec=view?.spec||MAZE_VIEW;
      if (view) {
        if(!button)return;
        view.target=Math.max(spec.min,Math.min(spec.max,view.target+Math.sign(a)*spec.step));
      } else R.zoomTarget=Math.max(ZOOM_MIN,Math.min(ZOOM_MAX,Math.round((R.zoomTarget+a)*100)/100));
      zoomButtons();
    }
    plus.onclick = () => zoomBy(-.15,true); minus.onclick = () => zoomBy(.15,true);

    // ---- the stage: the game's canvas moves into the overlay (as in the films)
    const stage = e.stage || document.getElementById('stageContainer');
    if (stage) { const ph = document.createComment('free walk stage'); stage.before(ph); R.stageMove = { stage, ph, pe: stage.style.pointerEvents }; stage.style.pointerEvents = 'none'; host.append(stage); stage.classList.add('game-preview-live', 'story-live'); }
    R.oldFit = e.fitCameraToModel; e.fitCameraToModel = () => {};
    if (!e.fightIQDemo) e.fightIQDemo = R.hold = { frame() {} }; // walk-town-look: the arena is not drawn behind the loading cover
    R.camera = new THREE.PerspectiveCamera(FOV, 1, .1, 520);
    R.graphicsEpoch = 0;
    R.onLost = ev => { ev.preventDefault?.(); R.graphicsEpoch++; window.CityAmbience?.mixer.sync(null); blur(); save(); paintNotice('lost'); R.lost = true; };
    R.onRestored = () => { if (R.closed || !R.lost) return; R.lost = false; if (R.resolveMapRecovery) { paintNotice(R.recoveryKind); mapRetry.focus({ preventScroll: true }); } else if (R.busy || R.mapLoading) paintNotice('loading'); else hideNotice(); e.lastPoseStamp = null; e.lastRenderStamp = null; window.dispatchEvent(new Event('resize')); };
    e.renderer.domElement.addEventListener('webglcontextlost', R.onLost);
    e.renderer.domElement.addEventListener('webglcontextrestored', R.onRestored);
    window.dispatchEvent(new Event('resize'));
    // the Fighter: the player's own rig in the street outfit, mirrored root as in every film (GOTR-0074)
    const c = e.coach; R.rig = c; R.borrow = { parent: c.root.parent, pos: c.root.position.clone(), q: c.root.quaternion.clone(), scale: c.root.scale.clone(), visible: c.root.visible, outfit: window.StoryCast?.outfitOf?.(c) };
    // contact shadow under the Fighter
    { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d'), gr = g2.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(18,13,9,.85)'); gr.addColorStop(.5, 'rgba(18,13,9,.45)'); gr.addColorStop(1, 'rgba(18,13,9,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
      R.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, toneMapped: false })); R.blob.renderOrder = 1; }
    // Normal City entry can stay in the same open view while the player
    // chooses Retry. Story-driven callers keep their existing fallback and
    // continuation; a failed network request never acts like a mission Skip.
    const manualMapRecovery = !opts.walk && !opts.arrivalStart && !opts.arrivalReplay && !opts.fromGymFight && !opts.marketReturn && !opts.storyReturn && !opts.summary;
    for (;;) {
      if (R.closed || run !== R) return false;
      if (profileId() !== R.profile) { close('quiet'); return false; }
      R.mapLoading = true;
      if (!R.lost) paintNotice('loading');
      try { await loadMap(); break; }
      catch {
        R.mapLoading = false;
        if (R.closed || run !== R) return false;
        if (profileId() !== R.profile) { close('quiet'); return false; }
        if (!manualMapRecovery) return fail();
        if (!await waitMapRecovery()) return false;
      } finally { R.mapLoading = false; }
    }
    if (R.closed || run !== R) return false;
    if (profileId() !== R.profile) { close('quiet'); return false; }

    const ok = await buildTown();
    if (!ok || R.lost || contextLost(e.renderer)) {
      if (R.closed || run !== R) return false;
      if (profileId() !== id) { close('quiet'); return false; }
      if (!manualMapRecovery) return fail();
      // Keep input and autosave paused. A failed first frame can already own
      // the rig, scene, canvas, and venue objects. A retry must tear those
      // down, not rebuild over them or save their provisional spawn.
      R.busy = true; viewTools.inert = true;
      fade.classList.add('active');
      if (!await waitMapRecovery('cityUnavailable') || R.closed || run !== R) return false;
      if (profileId() !== id) { close('quiet'); return false; }
      close('quiet');
      return run !== R ? RETRY_STARTUP : false;
    }
    R.frame = frame; e.fightIQDemo = R;
    if(opts.navigation)openCityMap(opts.navigation);else window.gotrBoot?.checkpoint?.(null);
    if (walk) walkWrite({ step: walk.step, phase: 'walk', open: true, x: R.s.x, z: R.s.z, ry: R.s.ry });
    return true;

    // An automatic return must release a failed City before its caller
    // retries or shows the original result. Manual City entry keeps its notice.
    function fail() {
      if (R.closed) return false;
      if (opts.walk || walk || opts.arrivalStart || opts.arrivalReplay || opts.fromGymFight || opts.marketReturn || opts.storyReturn) {
        close('quiet'); return false;
      }
      paintNotice('failed'); fade.classList.remove('active'); return false;
    }
    async function buildTown() {
      R.busy = true; fade.classList.add('active'); notice.hidden = false; paintNotice('loading'); clear();
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
      if (R.closed) return false;
      const prev = R.town; R.mystery?.unbind(); leavePavilion(R); R.arcade?.dispose();R.arcade=null;R.town = null;
      let pending = null;
      const discard = () => { const town = pending; pending = null; if (town) try { (town.destroy || town.dispose).call(town); } catch (error) { console.warn('walk startup cleanup', error); } };
      try {
        if (prev) { dropCarry(); prev.scene.remove(c.root, R.blob); if (R.ringMesh) prev.scene.remove(R.ringMesh); prev.dispose(); }
        const current = () => run === R && !R.closed && profileId() === R.profile;
        const ok = await warmStreet(R, e.renderer, async recovering => {
          discard();
          const t0 = performance.now(), epoch = R.graphicsEpoch;
          const say = f => { if (current() && !R.lost) paintNotice('loading', f); };
          const quality = recovering ? 'low' : cityQuality;
          await window.FreeWalkTown.prepare?.(4000, f => say(f * .3), quality);
          if (!current()) return false;
          say(.3); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
          if (!current() || R.lost || contextLost(e.renderer)) return false;
          try {
            pending = window.FreeWalkTown.build({ renderer: e.renderer, time: R.opts.look || R.time, quality, lang: lang(), defer: true });
            R.buildMs = Math.round(performance.now() - t0);
            say(.4);
            return await pending.ready?.(f => say(.4 + f * .54), () => current() && !R.lost && !contextLost(e.renderer)) !== false;
          } catch (error) {
            if (R.graphicsEpoch === epoch && !R.lost && !contextLost(e.renderer)) throw error;
            return false;
          } finally {
            if (!current() || R.lost || contextLost(e.renderer)) discard();
          }
        }, current);
        if (!ok) { discard(); return false; }
        R.town = pending; pending = null;
      } catch (x) { discard(); console.warn('free walk', x); R.town = null; R.busy = false; return false; } // the map button still leaves cleanly
      const town = R.town;
      if (!town.targets.bus_stop) { const gym = town.targets.bruno, b = gym && town.roads && Core().busStop(town.roads, town.grid, gym); if (b) town.targets.bus_stop = b; }
      const firstBuild=!R.s;
      if (firstBuild) R.s = startState(town);
      if (!town.grid.allowed(R.s.x, R.s.z)) { const n = town.grid.nearest(R.s.x, R.s.z); if (n) { R.s.x = n.x; R.s.z = n.z; } }
      R.maze = window.FairMaze?.mount({
        host:d, store:game()?.store, layout:town.map.layout?.fairMaze, S:town.S, lang, position:()=>R.s,
        entryRing:town.scene.getObjectByName('Fair maze ticket ground ring'),
        // Once the player confirms payment, keep the entry in place until
        // the lock and save settle; do not accept gestures behind the receipt.
        freezeEntry(on) {
          for(const part of [host,viewTools,nav,routeHelp,pad,keysHint,lookPad,shop,back])part.inert=on;
          if(on){R.keys.clear();release(null,true);setRun(false);R.s.walking=false;R.camVX=R.camVZ=0;}
          R.mystery?.tick();
        },
        accessible:p=>!R.busy&&!R.lost&&!R.cityMap&&!R.fairChoiceOpen&&!R.pavilionView&&(!R.walk||fairStory(R))&&!opts.arrivalReplay&&town.hasFairAttendant('fair-maze')&&town.grid.allowed(p.x,p.z),
        relocate(p, ry) {
          if (!town.grid.allowed(p.x,p.z)) return false;
          R.keys.clear(); release(null,true); R.manualLook=false;
          R.s.x=p.x; R.s.z=p.z; R.s.ry=R.turn=ry; R.s.walking=false;
          R.groundY=town.grid.height(p.x,p.z); R.pace=R.touchPace=null; R.camVX=R.camVZ=0;
          let resumeYaw;
          if (R.maze?.active && !R.mazeView) {
            const prior={yaw:R.yaw,visibleYaw:R.camYaw??R.yaw,pitchTarget:R.pitchTarget,zoom:R.zoom,zoomTarget:R.zoomTarget};
            // A short-range, shadowless night fill reveals the paths underneath
            // the local view, not the whole maze or the surrounding Fair.
            const light=town.night ? new THREE.PointLight(0xffe4bc,.85,8,1) : null;
            if(light){light.name='Maze local path fill';town.scene.add(light);}
            R.mazeView={prior,light,distance:MAZE_VIEW.distance,target:MAZE_VIEW.distance};
            R.yaw=R.camYaw=MAZE_VIEW.yaw;
            lookPad.setAttribute('aria-disabled','true');lookPad.style.visibility='hidden';
          } else if (!R.maze?.active && R.mazeView) {
            if (R.mazeView.light) town.scene.remove(R.mazeView.light);
            const {visibleYaw,...prior}=R.mazeView.prior;
            resumeYaw=visibleYaw;Object.assign(R,prior);R.mazeView=null;
            R.camYaw=R.yaw;R.camOffset=0;R.camCandidateTime=0;R.highCamera=0;
            lookPad.removeAttribute('aria-disabled');lookPad.style.visibility='';
          }
          zoomButtons(); if (R.center) place(true,1/60,resumeYaw); return true;
        }
      });
      R.mystery?.bind(town);
      if(firstBuild){restoreWaypoint();updateGoal();}
      R.arcade = window.FairArcadeEntry?.mount({
        host:d,town,store:game()?.store,lang,position:()=>R.s,
        available:()=>!R.busy&&!R.closed&&!R.lost&&!R.cityMap&&!R.shopOpen&&!R.maze?.active&&!R.maze?.pending&&!R.fairChoiceOpen&&!R.pavilionView&&!opts.arrivalReplay,
        onStoryRoute:()=>!!R.walk&&!fairStory(R),
        freeze(on) {
          for(const part of [host,viewTools,nav,routeHelp,pad,keysHint,lookPad,shop,back])part.inert=on;
          if(on){clear();setRun(false);R.s.walking=false;R.camVX=R.camVZ=0;save();}
          else if(!R.closed&&R.center){R.last.guide=-1;place(true);}
        }
      });
      if(fairStory(R)&&!R.fairAccepted&&inExhibit(R,R.s.x,R.s.z)&&town.targets.kai_tent)Object.assign(R.s,town.targets.kai_tent);
      if (R.maze?.contains(R.s)) Object.assign(R.s,R.maze.lobby);
      town.scene.add(c.root, R.blob);
      c.root.visible = true; c.root.rotation.set(0, R.s.ry, 0); c.root.scale.set(-1, 1, 1); c.maneInitialized = false;
      if (!opts.lion) try { window.StoryCast?.outfit?.(c, 'street'); } catch (x) { console.warn('free walk outfit', x); }
      // The street sun's map is deliberately refreshed at a lower cadence on
      // mobile. A moving shirt comparing against its previous skinned silhouette
      // flashes between light and its stale self-shadow. Retain the cast shadow
      // and ordinary lighting; only this borrowed walking garment stops sampling
      // the cached street shadow. Restore its original flag before films/arena.
      c.root.traverse(o => {
        if (!o.userData.streetCloth || !o.visible) return;
        (R.borrow.clothReceivers ||= []).push([o, o.receiveShadow]);
        o.receiveShadow = false;
      });
      window.DreamPose?.reset?.(c); R.groundY = town.grid.height(R.s.x, R.s.z); R.turn = R.s.ry;
      if (R.faceRoute) { R.yaw = R.camYaw = openYaw(town, R.s, R.s.ry + Math.PI); R.faceRoute = false; } // behind him, looking where he goes (turned to the open side by a wall)
      c.root.position.set(R.s.x, R.groundY, R.s.z);
      takeCarry(town);
      if (!opts.lion) loadLionMotion(R);
      R.center = new THREE.Vector3(R.s.x, R.groundY + .9, R.s.z); place(true);
      ring();
      if (opts.lion) { // open({ lion: body or its promise }): the old one is never dressed for the street
        let worn = false; try { worn = await wearLion(await opts.lion); } catch (x) { console.warn('new lion', x); }
        if (run !== R || R.closed) return false;
        if (!worn) { try { window.StoryCast?.outfit?.(c, 'street'); } catch (x) { console.warn('free walk outfit', x); } loadLionMotion(R); }
      }
      {
        // Warm-up uses a one-pixel viewport and can leave the rest of the
        // canvas blank. On every entry, submit a full street frame under the
        // opaque cover and let it present before uncovering the controls.
        // Keep movement, saves and arrival checks paused during this draw.
        const paint = () => new Promise(resolve => requestAnimationFrame(resolve));
        const current = () => run === R && !R.closed && profileId() === R.profile;
        const interrupted = epoch => !current() || R.graphicsEpoch !== epoch || R.lost || contextLost(e.renderer);
        // GPU warm-up can finish just before mobile graphics is suspended.
        // If that happens during the first visible draw, repaint this same
        // street under the cover after restoration, not a stale/blank buffer.
        const presented = await warmStreet(R, e.renderer, async () => {
          const epoch = R.graphicsEpoch;
          await paint();
          if (interrupted(epoch)) return false;
          try {
            if (!R.gait) paintWalkerPose(R, 0);
            R.blob.position.set(R.s.x, R.groundY + .03, R.s.z);
            frame(0);
            if (!interrupted(epoch)) paintNotice('loading', 1);
          } catch (error) {
            if (!interrupted(epoch)) console.warn('first street frame', error);
            return false;
          }
          await paint();
          return !interrupted(epoch);
        }, current);
        if (!presented) return false;
      }
      hideNotice(); fade.classList.remove('active'); R.busy = false; R.last.hud = -1; R.last.guide = -1; R.route = null;
      R.mystery?.openArrivalLetter?.();
      return true;
    }
    function clear() { R.keys.clear(); release(); }
  }
  /** What the Fighter carries on this walk: his duffel (off the bus), or the new heavy bag on his right shoulder (the carry of
   *  Otto's film, market-sets.js, settled on the shoulder). Optional: without the props he walks empty-handed. */
  function takeCarry(town) {
    const R = run, c = R.rig, kind = R.opts.arrivalStart || R.opts.arrivalReplay ? 'duffel' : R.walk?.carry; R.carry = null;
    try {
      if (kind === 'duffel' && window.StoryCast?.bag) { window.StoryCast.bag(c, 'shoulder'); R.carry = 'duffel'; }
      else if (kind === 'heavybag' && window.MarketProps?.create && window.BagBreak?.bag) {
        R.props = window.MarketProps.create({ scene: town.scene, set: { objects: { display: { x: 0, y: 0, z: 0 } } }, rigs: { fighter: c }, carry: { heavybag: [{ t: 0, on: 'shoulder' }] } });
        if (R.props?.heavy) R.carry = 'heavybag'; else { R.props?.dispose(); R.props = null; }
      }
    } catch (x) { console.warn('free walk carry', x); dropCarry(); }
  }
  function dropCarry(R = run) {
    if (!R) return; const c = R.rig;
    try { if (c) window.StoryCast?.bag?.(c, 'off'); } catch { /* none */ }
    try { R.props?.dispose(); } catch (x) { console.warn('free walk carry', x); }
    R.props = null; R.carry = null;
  }
  function startState(town) {
    const C = Core(), R = run, o = R.opts, id = profileId(), raw = read(C.saveKey(id));
    if((o.navigation||o.resumePosition)&&raw) {
      // Route preview or explicit Main Menu Continue uses this profile's
      // last street location, not the selected landmark's spawn.
      try {const saved=JSON.parse(raw);
        if(town.grid.allowed(saved.x,saved.z))return C.restore(raw,town.grid,saved);
      } catch { /* invalid or unavailable: follow the existing entry flow */ }
    }
    if (R.walk) { // a story walk: where the player left it, else where the film before it ended (facing the way to go)
      const rec = R.walk.record;
      if (rec && rec.phase === 'walk' && Number.isFinite(rec.x) && town.grid.allowed(rec.x, rec.z)) { R.faceRoute = true; return { x: rec.x, z: rec.z, ry: rec.ry || 0, dist: 0, walking: false, restored: true }; }
      const at = town.targets[R.walk.from];
      if (at) { // out of the doorway he came from: a few steps on toward where he goes
        const ry = routeHeading(town, at, town.targets[R.walk.to]), step = ['bus_stop','kai_tent'].includes(R.walk.from) ? 0 : 4, x = at.x + Math.sin(ry) * step, z = at.z + Math.cos(ry) * step, ok = town.grid.allowed(x, z);
        R.faceRoute = true; return { x: ok ? x : at.x, z: ok ? z : at.z, ry, dist: 0, walking: false };
      }
    }
    if ((o.arrivalStart || o.arrivalReplay) && town.targets.bus_stop) {
      const at = town.targets.bus_stop, ry = routeHeading(town, at, town.targets.bruno);
      R.faceRoute = true;
      return { x: at.x, z: at.z, ry, dist: 0, walking: false };
    }
    const at = o.start && o.start !== 'resume' ? (town.places.find(p => p.id === o.start)?.spawn || town.targets[o.start] || null) : null;
    if (at) return { x: at.x, z: at.z, ry: Math.PI, dist: 0, walking: false };
    const legacy = !raw && !window.ringfighterGame?.store.current()?.scopedStory ? C.legacyPlace(read(C.LEGACY_KEY)) : null; // the v1.92 Chapter 1 roam: start in the same district
    const fallback = town.targets[legacy || R.destination || 'oldtown'] || town.places[0].spawn;
    return C.restore(raw, town.grid, { x: fallback.x, z: fallback.z, ry: Math.PI });
  }
  const CAMERA_BODY = [[0, 0], [.54, 0], [-.54, 0], [0, .54], [0, -.54]];
  const SIDE_VIEWS = [0, .32, -.32, .64, -.64, .96, -.96, 1.28, -1.28, 1.6, -1.6];
  const angleDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  // Use the navigable height field for solid obstructions. An approximate tree crown may steer the
  // camera sideways, but must not physically shorten the boom or drive its pitch over the Fighter.
  function cameraRay(town, x0, y0, z0, yaw, pitch, distance, foliage = true, overhead = false, sightLine = false) {
    const g = town.grid, dx = Math.sin(yaw) * Math.cos(pitch), dz = Math.cos(yaw) * Math.cos(pitch), dy = Math.sin(pitch);
    const spacing=.34,n = Math.ceil(distance / (sightLine?spacing:.38)), gym = town.gymCameraShell;
    const extraTop = gym?.near(x0,z0,distance+.54) ? gym.top : null;
    const wheel = Math.min(1, (town.wheelDolly?.(x0,z0) || 0) / .42);
    function obstruction(f) {
      const x = x0 + dx * f, y = y0 + dy * f, z = z0 + dz * f;
      let kind = 0;
      // At the platform, taper the camera-body envelope near the actor.
      // The center ray is always checked, and the full eye margin returns
      // beyond 2.4 m; do not turn a low edge beside the actor into a wall.
      const scale = 1 - wheel * Math.max(0, 1 - f / 2.4), margin = .09 + .23 * scale;
      // In a steep overhead shot the aircraft-like side cushion would clip
      // adjacent roof cells even when they are well outside the near plane.
      // Keep the centre and a conservative .19 m physical eye footprint.
      // The near plane is at the camera, not around the lion. Give the
      // near-target view corridor a light cross-section that widens toward
      // the full eye envelope. Test its centre against every opaque cell.
      const nearTarget = sightLine ? Math.min(1, .24 + f * .31) : 1;
      const radius = scale * (overhead ? Math.min(.35,nearTarget) : nearTarget);
      for (const [a, b] of CAMERA_BODY) {
        const sx=x+a*radius,sz=z+b*radius;
        if (extraTop && extraTop(sx,sz)>y-margin) return 1;
        if (g.top(sx,sz)>y-margin) {
          if (!g.allowed(sx,sz)) return 1;
          kind = 2;
        }
      }
      return kind;
    }
    let leaves = 0;
    for (let k = 1; k <= n; k++) {
      const f = sightLine ? Math.min(distance,k*spacing) : distance*k/n, kind = obstruction(f);
      if (kind) {
        let lo = (k-1) * (sightLine?spacing:distance/n), hi = f;
        for (let j = 0; j < 4; j++) {
          const middle = (lo + hi) * .5;
          if (obstruction(middle)) hi = middle; else lo = middle;
        }
        return { free: Math.max(.08, lo - .10), kind, cover: leaves / n, eyeCover: 0 };
      }
      if (foliage && f >= 1 && town.cameraCover?.(x0 + dx * f, y0 + dy * f, z0 + dz * f)) leaves++;
    }
    const eyeCover = foliage && town.cameraCover?.(x0 + dx * distance, y0 + dy * distance, z0 + dz * distance) ? 1 : 0;
    return { free: distance, kind: 0, cover: leaves / n, eyeCover };
  }

  function cameraView(town, x, y, z, base, d, previous = 0, basePitch = PITCH, allowRise = true) {
    let best = null; const rises = [];
    const consider = (off, pitch, hit) => {
      const score = hit.free / d - Math.abs(off) * .13 - (pitch - basePitch) * .65
        - hit.cover * .30 - hit.eyeCover * .24 + (off === previous && off !== 0 ? .045 : 0);
      if (!best || score > best.score) best = { yaw: base + off, pitch, off, score, ...hit };
    };
    for (const off of SIDE_VIEWS) {
      const hit = cameraRay(town, x, y, z, base + off, basePitch, d);
      consider(off, basePitch, hit);
      if (!off && !hit.kind && !hit.cover && !hit.eyeCover) return best;
      if (hit.kind === 2) rises.push(off);
    }
    // In a tight solid corner there may be no open direction in the rear half of the orbit.
    if (best.free < d * .45) for (const off of [2.08, -2.08, 2.56, -2.56, Math.PI])
      consider(off, basePitch, cameraRay(town, x, y, z, base + off, basePitch, d));
    // Only a real walkable incline can lift the camera. Try level side routes first; trees and
    // walls never request elevation. Keep the added pitch modest to preserve a readable horizon.
    if (allowRise && best.free < d * .88) for (const off of rises) for (const lift of [.12, .24, .36]) {
      const raised = Math.min(1.18, basePitch + lift);
      const hit = cameraRay(town, x, y, z, base + off, raised, d);
      consider(off, raised, hit);
      if (!hit.kind || hit.kind === 1) break;
    }
    return best;
  }

  /** Give a door-starting walk the same open-side policy as ordinary walking. */
  function openYaw(town, s, base) {
    return cameraView(town, s.x, town.grid.height(s.x, s.z) + 1.25, s.z, base, DIST).yaw;
  }
  /** The heading from a to the street route toward b (about 8 m on), the Fighter's facing at the start of a story walk. */
  function routeHeading(town, a, b) {
    if (!b) return Math.PI; const S = town.S; let to = [b.x, b.z];
    try { const path = town.map.route?.({ x: a.x / S, z: a.z / S }, { x: b.x / S, z: b.z / S }); if (path && path.length > 1) { for (const [x, z] of path) { if (Math.hypot(x * S - a.x, z * S - a.z) > 8) { to = [x * S, z * S]; break; } } } } catch { /* straight on */ }
    return Math.atan2(to[0] - a.x, to[1] - a.z);
  }
  function save() {
    const R = run; if (!R?.s || !R.town || R.busy || R.opts.arrivalReplay || R.maze?.active) return;
    if(profileId()!==R.profile)return;
    write(Core().saveKey(R.profile), Core().serialize(R.s, R.arrived?null:R.userNav));
    if (R.walk && !R.walkDone) walkWrite({ step: R.walk.step, phase: 'walk', open: !R.closed, x: Math.round(R.s.x * 100) / 100, z: Math.round(R.s.z * 100) / 100, ry: Math.round(R.s.ry * 1000) / 1000 });
  }
  // the destination ring on the ground
  function ring() {
    const R = run; if (!R?.town) return;
    if (R.ringMesh) { R.town.scene.remove(R.ringMesh); R.ringMesh.geometry.dispose(); R.ringMesh.material.dispose(); R.ringMesh = null; }
    const at = R.userNav?.target || (!R.manualFinished && R.destination && R.town.targets[R.destination]); if (!at) return;
    const grid=R.town.grid, ground=grid.height(at.x,at.z);
    // Conform the band to the actual curb/ramp elevations and clear the
    // separate stone/paver skin (about 6 cm above the physical street).
    const geo=new THREE.RingGeometry(1.30,1.85,48).rotateX(-Math.PI/2), v=geo.attributes.position;
    for(let i=0;i<v.count;i++)v.setY(i,grid.height(at.x+v.getX(i),at.z+v.getZ(i))-ground);
    v.needsUpdate=true;geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: R.userNav?0x76d5ff:0x5ce6d8, transparent: true, opacity: .94, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    m.position.set(at.x,ground+.103,at.z); m.name='Free Walk destination ring'; m.userData.destination=R.userNav?R.userNav.id:R.destination; m.renderOrder = 3; R.ringMesh = m; R.town.scene.add(m);
  }
  function roofVisible(R,roof,visible) {
    if(roof.visible===visible)return;
    roof.visible=visible;
    if(R.e?.renderer?.shadowMap)R.e.renderer.shadowMap.needsUpdate=true;
  }
  function leavePavilion(R) {
    const inside=R.pavilionView;
    if(!inside)return;
    roofVisible(R,inside.roof,true);R.pavilionView=null;
    if(R.thoughtBeat?.id.startsWith('fair_'))R.hideThought?.();
    Object.assign(R,inside.prior);R.highCamera=0;R.camCandidateTime=0;
    if(!R.maze?.active)R.onPavilionView?.(false);
  }
  function updatePavilion(R) {
    const T=R.town,a=T?.map?.layout?.fairTentEntrance;
    if (R.maze?.active || !a || !R.s) { leavePavilion(R); return; }
    const S=T.S, existing=R.pavilionView, delta=existing ? .10 : -.10;
    const d=Math.hypot(R.s.x-a.x*S,R.s.z-a.z*S);
    const inside=d<a.radius*S+delta && R.s.z<a.frontZ*S+delta;
    if(fairStory(R)&&!R.fairAccepted){
      const atDoor=Math.abs(R.s.x-a.x*S)<a.clearW*S*.52 && R.s.z>=a.frontZ*S-.22 && R.s.z<a.frontZ*S+2.4;
      if(!atDoor){R.fairChoiceSeen=false;return;}
      if(!R.fairChoiceSeen)R.offerFairChoice?.();
      return;
    }
    if(!inside){
      leavePavilion(R);
      if(fairStory(R)&&existing&&R.fairVisited&&R.s.z>=a.frontZ*S){
        const current=storyNow();
        if(current?.step==='fair_kai'){
          if(!R.ticket||!tickets().still(R.ticket))R.ticket=tickets().arm('kai_tent')||{...current,nonce:null,mem:true};
          R.destination='kai_tent';R.userNav=null;R.fairExit=true;
          launchTicket(R);
        }
      }
      return;
    }
    if(R.s.z<(a.z+.70)*S)R.fairVisited=true;
    if(existing){
      const next=R.fairVisited&&!R.opts.arrivalReplay&&!R.fairChoiceOpen&&!R.shopOpen&&!R.cityMap
        ? Core().galleryExhibit(R.s.x/S-a.x,R.s.z/S-a.z,existing.activeCaption,existing.anchors) : null;
      const id=next?.id??null;
      if(id!==existing.activeCaption){
        existing.activeCaption=id;
        if(next)R.showThought?.('fair_'+id,id==='trophiesA'&&R.mystery?.has('medal')?'fair_medalCompareLine':next.copy);
        else if(R.thoughtBeat?.id.startsWith('fair_'))R.hideThought?.();
      }
      return;
    }
    const roof=T.map.group.getObjectByName('Crimson Big Top cutaway roof');
    if(!roof)return;
    const prior={yaw:R.yaw,camYaw:R.camYaw,camD:R.camD,camP:R.camP,camOffset:R.camOffset};
    const anchors=Core().galleryAnchors((x,z)=>{
      const px=(a.x+x)*S,pz=(a.z+z)*S;
      return inExhibit(R,px,pz,-.10)&&T.grid.allowed(px,pz);
    });
    R.hideThought?.();
    R.pavilionView={spec:PAVILION_VIEW,roof,prior,anchors,activeCaption:null,distance:PAVILION_VIEW.distance,target:PAVILION_VIEW.distance};
    R.releaseLook?.();R.keys.delete('KeyQ');R.keys.delete('KeyE');
    roofVisible(R,roof,false);R.onPavilionView?.(true);
  }
  // Do not lower or make hedges transparent: if one covers the avatar,
  // show only a small marker at his projected position, not the hidden path.
  function mazeHidesActor(hedge,ray,eye,x,y,z,delta=new THREE.Vector3()) {
    if(!hedge)return false;
    delta.set(x,y,z).sub(eye);
    const span=delta.length();if(span<.30)return false;
    ray.set(eye,delta.multiplyScalar(1/span));
    ray.near=.10;ray.far=span-.12;
    return ray.intersectObject(hedge,false).length>0;
  }
  function syncMazeLocator(R) {
    const mark=R.mazeLocator;
    if(!mark)return;
    if(!R.maze?.active){mark.hidden=true;R.mazeSight=null;return;}
    const c=R.camera,{x,z}=R.s,y=R.groundY+1.60;
    if(!R.mazeSight){
      const hedge=R.town.scene.getObjectByName('Midnight Fair living hedges');
      hedge?.updateWorldMatrix(true,false);
      R.mazeSight={at:-Infinity,hedge,ray:new THREE.Raycaster(),delta:new THREE.Vector3()};
    }
    const scan=R.mazeSight;
    // Sample the actual foliage at 8 Hz. This avoids false signals beside
    // the coarse walk raster and adds no render pass during the maze.
    if(R.poseT-scan.at>=.125){
      scan.at=R.poseT;scan.hit=mazeHidesActor(scan.hedge,scan.ray,c.position,x,y,z,scan.delta);
    }
    if(!scan.hit){mark.hidden=true;return;}
    c.updateMatrixWorld();
    const p=(R.mazeMarkPoint??=new THREE.Vector3()).set(x,y,z).project(c);
    if(p.z>1||Math.abs(p.x)>.99||Math.abs(p.y)>.99){mark.hidden=true;return;}
    mark.style.left=(50+50*p.x).toFixed(2)+'%';
    mark.style.top=(50-50*p.y).toFixed(2)+'%';mark.hidden=false;
  }
  function place(snap, dt = 1 / 60, resumeYaw) {
    const R = run; updatePavilion(R);
    const view=lockedView(R),spec=view?.spec||MAZE_VIEW,d=DIST*R.zoom*(1+BACK*(R.runBack||0));
    const dolly = view ? 0 : R.town.wheelDolly?.(R.s.x, R.s.z) || 0;
    const goal = new THREE.Vector3(R.s.x, R.groundY + 1.25 + dolly, R.s.z);
    if (snap) R.center.copy(goal); else R.center.lerp(goal, 1 - Math.exp(-dt * 12));
    const x = R.center.x, y = R.center.y, z = R.center.z;
    if (view) {
      const yaw=R.yaw=R.camYaw=spec.yaw,pitch=R.camP=spec.pitch;
      view.distance=snap?view.target:view.distance+(view.target-view.distance)*(1-Math.exp(-10*dt));
      const D=R.camD=view.distance, cp=Math.cos(pitch);
      R.camera.position.set(x+Math.sin(yaw)*cp*D,y+Math.sin(pitch)*D,z+Math.cos(yaw)*cp*D);
      R.camera.lookAt(x,y,z);
      view.light?.position.set(x,y+3.5,z);
      syncMazeLocator(R);
      return; // Fixed overhead modes bypass the street occlusion solver.
    }
    if(R.mazeLocator){R.mazeLocator.hidden=true;R.mazeSight=null;}
    const target = Math.min(R.pitchTarget ?? PITCH, PITCH_DOWN);
    // Once the orbit reaches eye level, tilt the lens toward the sky instead of lowering the
    // camera through the street. Leave some foreground and the Fighter visible for orientation.
    const orbitPitch = Math.max(PITCH_ORBIT_MIN, target);
    const lock = !snap && R.manualLook ? R.touchAim?.offset : undefined;
    const resume = Number.isFinite(resumeYaw) ? cameraRay(R.town,x,y,z,resumeYaw,orbitPitch,d) : null;
    // Resume the prior visible bearing if it remains safe at the exit position.
    const selected = resume?.free >= Math.min(d,9)
      ? {...resume,yaw:resumeYaw,off:angleDelta(resumeYaw,R.yaw),pitch:orbitPitch}
      : lock === undefined
      ? cameraView(R.town, x, y, z, R.yaw, d, snap ? 0 : R.camOffset, orbitPitch, !R.manualPitch)
      : { ...cameraRay(R.town, x, y, z, R.yaw + lock, orbitPitch, d), yaw: R.yaw + lock, off: lock, pitch: orbitPitch };
    let best = selected;
    if (!snap && lock === undefined && R.camOffset && selected.off !== R.camOffset) {
      const held = cameraRay(R.town, x, y, z, R.yaw + R.camOffset, orbitPitch, d);
      const decisive = selected.free > held.free + 1.2 || (held.eyeCover && !selected.eyeCover);
      const sameChoice = R.camCandidate === selected.off;
      R.camCandidateTime = sameChoice ? (R.camCandidateTime || 0) + dt : 0;
      R.camCandidate = selected.off;
      if (!decisive && R.camCandidateTime < .17) best = { ...held, yaw: R.yaw + R.camOffset, off: R.camOffset, pitch: orbitPitch };
    } else {
      R.camCandidate = undefined; R.camCandidateTime = 0;
    }
    R.camOffset = best.off;
    const easy = snap || R.camYaw === undefined;
    // The player's own look stays quick; following his way starts and ends softly and never whips round.
    const byHand = !!(R.manualLook || lock !== undefined);
    R.following = !easy && !byHand && (!!R.moveBasis || (R.following && Math.abs(angleDelta(best.yaw, R.camYaw)) > .02)); // a turn he began ends as softly when the thumb is lifted
    const F = R.following ? follow(R) : null, most = follow(R).most;
    let yaw = best.yaw;
    if (easy) R.camSpin = 0;
    else if (!F) { const by = sweep(angleDelta(best.yaw, R.camYaw), dt, null); yaw = R.camYaw + by; R.camSpin = dt > 0 ? clampTo(by / dt, most) : 0; }
    else { const spin = R.camSpin || 0; R.camSpin = spin + (clampTo(angleDelta(best.yaw, R.camYaw) * F.pull, most) - spin) * (1 - Math.exp(-dt * F.ease)); yaw = R.camYaw + R.camSpin * dt; }
    const vx = R.camVX || 0, vz = R.camVZ || 0, moving = Math.hypot(vx, vz) > .8;
    const g = R.town.grid, reference = best.pitch;
    const streetWalk=!!(R.moveBasis && (moving || R.s.walking));
    const sightLine=!R.maze?.active && (streetWalk || !!R.highCamera);
    const atAngle=(x,y,z,yaw,p,d)=>cameraRay(R.town,x,y,z,yaw,p,d,false,p>=1.18,sightLine);
    let pitch = easy || R.camP === undefined ? reference : R.camP + (reference - R.camP) * (1 - Math.exp(-dt * 10));
    const overhead = 1.565, useHigh = !R.manualPitch && !easy && !R.maze?.active && dolly < .2 && (reference >= .30 || streetWalk);
    let occluded = false, threatX=x, threatZ=z, threatYaw=yaw;
    // Preflight the actual sweep as the follow bearing moves, not just its
    // final good heading. A building, booth or gatepost along that arc can
    // pull the camera much closer even though both endpoint shots are clear.
    const liveTurn=useHigh && !R.manualLook && streetWalk && Math.abs(angleDelta(best.yaw,yaw))>.10;
    const danger=streetWalk?Math.min(d*.64,Math.max(3.5,(R.camD||d)-1.45)):3;
    if (useHigh && (moving || liveTurn || best.free < 3 || R.highCamera)) {
      const forward = moving ? [.32, .65, .99, 1.33] : [];
      const neutral = atAngle(x,y,z,yaw,reference,d);
      occluded = neutral.free < danger;
      for (const t of forward) {
        if (occluded) break;
        // When heading into a wall, preview the nearest reachable point
        // before contact instead of dropping the probe inside the obstacle.
        let reach=t;
        if (!g.allowed(x+vx*t,z+vz*t)) {
          let lo=0,hi=t;
          for(let j=0;j<6;j++){
            const m=(lo+hi)*.5;
            if(g.allowed(x+vx*m,z+vz*m))lo=m;else hi=m;
          }
          reach=lo;
        }
        if(reach<.04) continue;
        const hit=atAngle(x+vx*reach,y,z+vz*reach,yaw,reference,d);
        occluded=hit.free<danger;
        if(occluded){threatX=x+vx*reach;threatZ=z+vz*reach;}
      }
      if (liveTurn) {
        const delta=angleDelta(best.yaw,yaw);
        for(const t of [.10,.22]){
          const heading=yaw+sweep(delta,t,F);
          const px=x+vx*t,pz=z+vz*t;
          if(!g.allowed(px,pz))continue;
          if(atAngle(px,y,pz,heading,reference,d).free<Math.min(d*.68,7.6)){
            occluded=true;threatX=px;threatZ=pz;threatYaw=heading;
          }
        }
      }
      if (occluded) {
        const open=Math.min(d,Math.max(7.6,Math.min(10.1,(R.camD||d)-.38)));
        // Prefer an oblique view. Go close to vertical only when the
        // same-bearing oblique rail is blocked as we approach the obstacle.
        const candidate=[.92,1.06,1.18,1.30,1.41,1.50,overhead].find(p=>
          p>reference+.06 && atAngle(x,y,z,yaw,p,d).free>=open
            && atAngle(threatX,y,threatZ,threatYaw,p,d).free>=open);
        if(candidate!==undefined){R.highCamera=.58; R.highTarget=candidate;}
        else if(atAngle(x,y,z,yaw,overhead,d).free>=Math.min(d,4.8)){R.highCamera=.58;R.highTarget=overhead;}
      } else R.highCamera = Math.max(0,(R.highCamera||0)-dt);
      if (R.highCamera>.001) {
        const prior=R.camP||reference, aim=R.highTarget||overhead;
        pitch=prior+Math.max(-.75*dt,Math.min((streetWalk?2.35:2.1)*dt,aim-prior));
        // Use the shallower safe pitch if possible; no horizontal orbit is
        // added by this fallback, so held steering never changes.
        const preferred=Math.min(d,Math.max(4.8,(R.camD||d)-.30));
        let trial=atAngle(x,y,z,yaw,pitch,d);
        if(liveTurn&&trial.free<preferred&&(R.streetYawWait||0)<.18){
          const waiting=atAngle(x,y,z,R.camYaw,pitch,d);
          // Briefly stay on the visible side while lifting. An explicit
          // camera drag always bypasses this hold.
          if(waiting.free>=preferred){yaw=R.camYaw;trial=waiting;R.streetYawWait=(R.streetYawWait||0)+dt;}
        } else if(!liveTurn || trial.free>=preferred) R.streetYawWait=0;
        if(trial.free<preferred) {
          const escape=atAngle(x,y,z,yaw,overhead,d);
          const required=Math.min(preferred,escape.free);
          if(required>=Math.min(d,4.8)&&required>trial.free+.25) {
            let lo=pitch,hi=overhead;
            for(let j=0;j<5;j++){const mid=(lo+hi)*.5;if(atAngle(x,y,z,yaw,mid,d).free>=required)hi=mid;else lo=mid;}
            pitch=hi;
          }
        }
      }
    } else if(easy || !useHigh) {R.highCamera=0;R.streetYawWait=0;}
    // Returning down the same side can run through an awning even when
    // both the final ordinary shot and the overhead shot are open. Never
    // trade a readable shot for a sudden short intermediary angle.
    if(useHigh && R.camP>reference+.09 && pitch<R.camP){
      const required=Math.min(d,Math.max(4.8,(R.camD||d)-.30));
      if(atAngle(x,y,z,yaw,pitch,d).free<required && atAngle(x,y,z,yaw,R.camP,d).free>=required)
        pitch=R.camP;
    }
    let safe = easy ? best : atAngle(x,y,z,yaw,pitch,d);
    if (useHigh && streetWalk) {
      const keep = Math.min(d,Math.max(4.8,(R.camD||d)-.55));
      if (safe.free < keep) {
        // The safe pitches are not monotone: a ceiling or the side of a
        // cornice can block straight up but leave a lower oblique rail open.
        // Try the nearest physically clear tilt in both directions. Never
        // rotate the heading to solve a collision or track a fake wall.
        const options=[-.06,.06,-.12,.12,-.20,.20,-.29,.29];
        let relief;
        for(const off of options){
          const test=Math.max(PITCH_ORBIT_MIN,Math.min(overhead,pitch+off));
          if(test===pitch)continue;
          const candidate=atAngle(x,y,z,yaw,test,d);
          if(candidate.free>=keep){relief=test;safe=candidate;break;}
        }
        if(relief!==undefined){pitch=relief;R.highTarget=relief;R.highCamera=Math.max(R.highCamera||0,.22);}
      }
    }
    R.camYaw = yaw; R.camP = pitch;
    const limit = Math.min(d, safe.free);
    let want = limit;
    const remainingYaw = angleDelta(best.yaw, yaw);
    if (!easy && (moving || Math.abs(remainingYaw) > .12)) {
      for (const ahead of (dolly > .35 ? [.14, .28, .42, .56] : [.14, .28])) {
        const predictedYaw = yaw + sweep(remainingYaw, ahead, F);
        const px=x+vx*ahead,pz=z+vz*ahead;
        // Predict only walkable travel. An impossible point inside the
        // wall reports a tiny boom even though the lion stops at its edge.
        if(streetWalk && dolly<.2 && (!g.allowed(px,pz) || R.town.gymWallContact?.(px,pz)))continue;
        const probe = atAngle(px,y,pz,predictedYaw,pitch,limit);
        if(!R.highCamera || probe.free>=Math.max(4.8,limit-.30))want = Math.min(want, probe.free + ahead * (dolly > .35 ? .45 : 2));
      }
    }
    const eased = R.camD + (want - R.camD) * (1 - Math.exp(-dt * (want < R.camD ? 13 : 7)));
    R.camD = easy || R.camD === undefined ? limit : Math.min(limit, eased);
    const D = R.camD;
    if (streetWalk && !easy && !R.manualLook && !R.manualOrbit && !R.manualPitch &&
        (R.gait ? R.gait.moving : R.motion?.weight) > .01 && R.town.gymCameraShell?.near(x,z,D+1)) {
      // The original height probe tracks the camera body, not the current
      // walking pose. Near Bruno, check the opaque shop geometry against
      // the posed upper body before accepting the automatic follow angle.
      let q=R.posedStreetClearance;
      if (!q) {
        const gym=R.town.scene.getObjectByName('walk set gym'), meshes=[];
        gym?.traverseVisible(o=>{if(o.isMesh&&o.geometry?.attributes.position&&!o.material.transparent&&!o.isInstancedMesh)meshes.push(o);});
        q=R.posedStreetClearance={meshes,head:new THREE.Vector3(),chest:new THREE.Vector3(),dir:new THREE.Vector3(),eye:new THREE.Vector3(),ray:new THREE.Raycaster(),hits:[]};
      }
      const head=R.gait?R.gait.lion.bone.Head:R.rig.joints.head, chest=R.gait?R.gait.lion.bone.Chest:R.rig.joints.chest;
      if (q.meshes.length && head && chest) {
        head.getWorldPosition(q.head);chest.getWorldPosition(q.chest);
        const screenBlocked=p=>{
          const cp=Math.cos(p);
          q.eye.set(x + Math.sin(yaw)*cp*D,y+Math.sin(p)*D,z+Math.cos(yaw)*cp*D);
          const blocked=point=>{
            q.dir.subVectors(point,q.eye);
            const length=q.dir.length();
            if(length<=.06)return false;
            q.ray.set(q.eye,q.dir.multiplyScalar(1/length));q.ray.far=length-.06;
            q.hits.length=0;q.ray.intersectObjects(q.meshes,false,q.hits);
            return q.hits.length!==0;
          };
          return blocked(q.head)&&blocked(q.chest);
        };
        if (screenBlocked(pitch)) for (const lift of [.03,.055,.085,.115]) {
          const trial=pitch+lift;
          if(trial>overhead||atAngle(x,y,z,yaw,trial,D).free<D-.02)continue;
          if(!screenBlocked(trial)){pitch=R.camP=trial;break;}
        }
      }
    }
    const cp = Math.cos(pitch);
    R.camera.position.set(x + Math.sin(yaw) * cp * D, y + Math.sin(pitch) * D, z + Math.cos(yaw) * cp * D);
    if (R.gait) { const u = Math.max(0, Math.min(1, (D - .85) / .6)), v = R.lionThin.value = u * u * (3 - 2 * u); for (const o of R.lionEyes) o.visible = v > .6; } // no room behind him: he thins out before the lens is in his head
    const sky = orbitPitch - target, lens = R.skyTilt ?? 0;
    R.skyTilt = snap ? sky : lens + (sky - lens) * (1 - Math.exp(-dt * 10));
    const street = Math.max(0, Math.min(1, (PITCH - pitch) / (PITCH - STREET_PITCH))) * STREET_LIFT; // where the lens looks over him at eye level
    R.camera.lookAt(x, y + .2 + street + Math.tan(R.skyTilt) * D, z);
  }
  // Only a real arrival or the explicit gym-door story action can consume this ticket.
  function launchTicket(R, how = 'quest') {
    const offer = R.ticket;
    if ((offer?.step==='fair_kai'&&!R.fairExit) || (R.userNav&&!R.userNav.story) || !offer || R.launched || offer.target !== R.destination || !tickets().still(offer)) return false;
    const tk = offer.mem ? offer : tickets().consume(R.ticket.nonce);
    if (!tk) return false;
    R.ticket = null;
    if (R.walk?.step === tk.step) { R.walkDone = true; arrive(tk.step, R.s); }
    R.launched = tk.step;
    if(tk.step==='market_robber')window.gotrBoot?.checkpoint?.('market-entry');
    if(tk.step==='buy_heavy_bag')window.gotrBoot?.checkpoint?.('otto-entry');
    if(tk.step==='docks_fight'||tk.step==='advanced_training')window.gotrBoot?.checkpoint?.(tk.step==='docks_fight'?'docks-entry':'advanced-entry');
    setTimeout(() => { if (run === R) close(how, tk); }, 0);
    return true;
  }
  function manualGuide(R,ms) {
    R.back.hidden=true;
    const nav=window.FreeWalkNav,T=R.town, P=R.userNav;
    let g=nav.guide(T.grid,P,R.s);
    if(!g?.arrived&&(!g?.next||g.off>3)&&ms-(R.userRouteAt??-10000)>1000){
      R.userRouteAt=ms;
      const fresh=R.cityPlan.find(R.s,P.target,{snap:0});
      if(fresh){P.points=fresh.points;P.distance=fresh.distance;g=nav.guide(T.grid,P,R.s);}
      else {R.arrow.hidden=true;R.dist.textContent=t('noRoute');return;}
    }
    R.arrived=!!g?.arrived;
    if(R.arrived){
      if(R.routeHelp)R.routeHelp.hidden=true;
      arrowTo(R,null);R.dist.textContent=t('arrived');
      if(!P.story){
        if(P.mystery){R.userNav=null;R.resumeMysteryRoute?.();return;}
        // A completed personal waypoint stays complete if the player walks
        // away again. Don't silently bring back the previous mission arrow.
        if(fairStory(R)){R.userNav=null;resetRoute();save();return;}
        R.userNav=null;R.manualFinished=true;R.dist.textContent='';R.goal.textContent='';R.nav.hidden=true;
        R.back.hidden=!R.opts.summary;ring();save();return;
      }
      // A next-mission route may complete the original live story ticket by
      // walking there; a pin/arbitrary destination must never play a story.
      if(P.story&&P.id===R.destination){
        if(R.ticket&&R.ticket.target===P.id&&launchTicket(R, P.direct&&R.opts.fromGymFight&&P.id==='bruno'?'at-gym':'quest'))return;
        R.back.hidden=fairStory(R)||!!R.ticket||!!R.launched;
      }
      return;
    }
    if(!g?.next){R.arrow.hidden=true;R.dist.textContent=t('noRoute');return;}
    R.dist.textContent=t('metres',{n:Math.max(1,Math.round(g.remaining))});
    arrowTo(R,g.next);
  }
  function arrowTo(R,next) {
    R.arrowPoint=next;
    R.arrow.hidden=!next;
    if(next)paintArrow(R);
  }
  function paintArrow(R) {
    const next=R.arrowPoint, dx=next.x-R.s.x,dz=next.z-R.s.z,l=Math.hypot(dx,dz);
    if(l<.05){R.arrow.hidden=true;return;}
    // Update after moving the camera; WebGL's next render is too late for
    // the HUD and a camera turn does not need to solve the route again.
    R.camera.updateMatrixWorld();
    const y=R.groundY,A=(R.arrowA||=new THREE.Vector3()).set(R.s.x,y,R.s.z).project(R.camera),B=(R.arrowB||=new THREE.Vector3()).set(R.s.x+dx/l,y,R.s.z+dz/l).project(R.camera);
    R.arrow.style.transform='rotate('+Math.atan2(A.y-B.y,(B.x-A.x)*R.camera.aspect)+'rad)';
    R.arrow.hidden=false;
  }
  function updateStreetThought(R,ms){
    if(!R.showThought||R.pavilionView||R.opts.arrivalReplay||R.busy||R.cityMap||R.shopOpen||R.maze?.pending||R.arcade?.active)return;
    if(R.thoughtBeat){
      if(R.thoughtBeat.id!=='exhibit'&&ms>R.thoughtUntil)R.hideThought();
      return;
    }
    const next=Core().voicePoint(R.s,R.town.targets,R.heard,R.plan.step);
    if(!next)return;
    const p=R.town.targets[next.id];
    // Don't announce the venue from a different floor or at the
    // story ring where the main conversation is about to start.
    if((R.ticket?.target===next.id&&Math.hypot(R.s.x-p.x,R.s.z-p.z)<=Core().ARRIVE+.2)
        ||Math.abs(R.town.grid.height(p.x,p.z)-R.town.grid.height(R.s.x,R.s.z))>.50)return;
    R.heard.add(next.id);R.thoughtUntil=ms+6600;
    R.showThought(next.id,next.copy);
  }
  // Prepare the approved film skins during the actual story approach, not
  // on Home, arbitrary city pins, or the first frame of the robbery.
  function marketApproachReady(R, ticket) {
    if (ticket?.step !== 'market_robber' || ticket.target !== 'market_stall' ||
        R.ticket !== ticket || R.destination !== ticket.target ||
        run !== R || R.closed || R.lost || R.busy || R.launched || R.opts.arrivalReplay ||
        R.cityMap || R.shopOpen || R.arcade?.active || R.arcade?.busy ||
        R.maze?.active || R.maze?.pending || R.pavilionView || R.fairChoiceOpen ||
        R.mysteryOpen || R.manualFinished || window.DreamScenes?.playing ||
        navigator.onLine === false || navigator.connection?.saveData || document.hidden ||
        (R.userNav && (!R.userNav.story || R.userNav.id !== ticket.target || R.userNav.step !== ticket.step))) return false;
    const at = R.town?.targets?.market_stall;
    if (!at) return false;
    const d = Math.hypot(at.x - R.s.x, at.z - R.s.z);
    return d > Core().ARRIVE && d <= 64;
  }

  function warmMarketApproach(R) {
    if (R.marketWarmQueued || R.marketWarmStarted || !(Math.hypot(R.camVX, R.camVZ) >= .25)) return;
    const ticket = R.ticket;
    if (!marketApproachReady(R, ticket)) return;
    R.marketWarmQueued = true;
    // Never start parsing/fetch work in the street draw callback.
    setTimeout(() => {
      R.marketWarmQueued = false;
      if (!marketApproachReady(R, ticket) || !tickets().still(ticket)) return;
      R.marketWarmStarted = true;
      for (const skin of [window.FangModel, window.HazelModel]) {
        if (skin?.state() === 'idle') skin.load().catch(() => {});
      }
    }, 0);
  }

  function guide(ms) {
    run?.updateOtto?.();run?.updateStreetSkip?.();run?.mystery?.tick();
    const R = run, town = R.town, at = R.destination && town.targets[R.destination], C = Core();
    warmMarketApproach(R);
    if(R.userNav){manualGuide(R,ms);return;}
    if(R.manualFinished)return;
    if (!at) { R.dist.textContent = ''; R.arrow.hidden = true; R.back.hidden = !R.opts.summary; R.arrived = false; return; }
    const straight = Math.hypot(at.x - R.s.x, at.z - R.s.z);
    R.arrived = straight <= (fairStory(R) ? 1.22 : C.ARRIVE);
    if (!fairStory(R) && R.ticket && R.ticket.target === R.destination) {
      // a story walk that starts (or resumes) inside the ring has arrived; an ordinary walk needs a real entry
      const entered = R.walk && R.prevD == null ? straight <= C.ARRIVE : tickets().entered(R.prevD, straight); R.prevD = straight;
      if (entered) {
        if (launchTicket(R)) return;
        if (R.ticket && !R.ticket.mem) tickets().cancel(R.ticket.nonce);
        R.ticket = null;
      }
    }
    R.back.hidden = fairStory(R) || !R.opts.summary && !(R.arrived && (!R.ticket || R.opts.fromGymFight) && !R.launched && R.story && R.destination === R.story);
    if (R.arrived) { R.dist.textContent = t('arrived'); R.arrow.hidden = true; return; }
    // The fair exhibition has a collidable fabric wall and only one entrance.
    // Near the tent, the old straight-line arrow can point straight through that wall.
    const fairNav=window.FreeWalkNav;
    if(fairStory(R)&&!R.fairAccepted&&straight<14&&fairNav&&!fairNav.visible(town.grid,R.s,at)){
      let g=R.fairDoorRoute&&fairNav.guide(town.grid,R.fairDoorRoute,R.s);
      if((!g?.next||g.off>3)&&ms-(R.fairDoorRouteAt??-10000)>1000){
        R.fairDoorRouteAt=ms;
        const planner=R.cityPlan||=(fairNav.planner(R.maze?R.maze.routeGrid(town.grid,C.grid):town.grid,town.roads));
        R.fairDoorRoute=planner.find(R.s,at,{snap:0});
        g=R.fairDoorRoute&&fairNav.guide(town.grid,R.fairDoorRoute,R.s);
      }
      if(g?.next&&fairNav.visible(town.grid,R.s,g.next)){
        R.dist.textContent=t('metres',{n:Math.max(1,Math.round(g.remaining))});
        arrowTo(R,g.next);
      }else{arrowTo(R,null);R.dist.textContent=t('noRoute');}
      return;
    }
    // the streets' route (the map's own street router, the same one that draws the Adventure route dots)
    const S = town.S;
    if (!R.route || ms - R.routeAt > 1500 || Math.hypot(R.routeFrom.x - R.s.x, R.routeFrom.z - R.s.z) > 6) {
      R.routeAt = ms; R.routeFrom = { x: R.s.x, z: R.s.z };
      const path = town.map.route?.({ x: R.s.x / S, z: R.s.z / S }, { x: at.x / S, z: at.z / S });
      R.route = path && path.length > 1 ? path.map(([x, z]) => [x * S, z * S]).concat([[at.x, at.z]]) : [[at.x, at.z]];
    }
    // the point about 9 m on along the route from the nearest point of it
    let best = 0, bd = Infinity; R.route.forEach((p, i) => { const q = Math.hypot(p[0] - R.s.x, p[1] - R.s.z); if (q < bd) { bd = q; best = i; } });
    let len = bd, next = R.route[best], acc = 0;
    for (let i = best; i < R.route.length - 1; i++) { const a = R.route[i], b = R.route[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); len += l; if (acc < 9) { acc += l; next = b; } }
    if (straight < 14) next = [at.x, at.z];
    R.dist.textContent = t('metres', { n: Math.max(1, Math.round(straight < 14 ? straight : Math.max(straight, Math.min(len, straight * 3)))) }); // close by: straight there
    arrowTo(R,{x:next[0],z:next[1]});
  }
  function frame(delta) {
    const R = run, audio=window.CityAmbience;
    if (audio) {
      const audible = R?.town && !R.closed && !R.lost && !R.busy && !R.cityMap && !R.shopOpen
        && !R.arcade?.active && !R.arcade?.busy && !R.fairChoiceOpen && !R.maze?.active && !R.maze?.pending
        && !R.pavilionView && !R.opts.arrivalReplay && !window.StoryScenes?.playing;
      audio.mixer.sync(audible ? audio.bedFor(R.district, R.town.night) : null);
    }
    if (!R || R.closed || !R.town || R.lost) return;
    const e = R.e, town = R.town, dt = Math.min(Math.max(delta || 0, 0), .05), ms = performance.now();
    const cv = e.renderer.domElement, w = cv.clientWidth || cv.width, h = cv.clientHeight || cv.height;
    if (w && h && Math.abs(R.camera.aspect - w / h) > .002) { R.camera.aspect = w / h; R.camera.updateProjectionMatrix(); }
    if(R.cityMap||R.shopOpen||R.arcade?.active)return; // overlay open: freeze street inputs, traffic and the player's saved position
    if (!R.busy && dt > 0) step(dt, ms, true);
    const t0 = performance.now();
    e.renderer.render(town.scene, R.camera);
    const info = e.renderer.info.render, P = R.perf; P.calls = info.calls; P.tris = info.triangles;
    const raw = Math.max(0, delta || 0); if (raw > 0 && raw < 1) { P.n++; P.sum += raw; P.max = Math.max(P.max, raw); P.cpu = performance.now() - t0; }
  }
  /** One step of the walk (input, movement, traffic, people, the Fighter's pose, the camera, the HUD). QA calls it without a render. */
  function step(dt, ms, pose) {
    const R = run, C = Core(), town = R.town;
    // Freeze walking and quest arrivals behind the real Options dialog.
    if(R.mysteryOpen||R.cityMap||R.shopOpen||R.arcade?.active||R.fairChoiceOpen||(R.maze?.pending&&!R.maze?.active)||R.d?.querySelector?.('dialog.game-player-options[open]'))return;
    {
      const K = R.keys, fixedAtFrameStart=!!lockedView(R);
      if (!fixedAtFrameStart) stepLookStick(R,dt);
      if (!fixedAtFrameStart) { if (K.has('KeyQ')) R.yaw += dt * 1.6; if (K.has('KeyE')) R.yaw -= dt * 1.6; }
      const manual = R.manualLook = !!(R.lookStick || R.manualOrbit || K.has('KeyQ') || K.has('KeyE'));
      stepTouchSprint(R,dt,fixedAtFrameStart);
      const I = movementIntent(R), touchHeld = !!R.touchAim && !I.keys;
      let [vx, vz] = C.velocity(I.h, I.v, movementBasis(R, I, manual), I.speed);
      // A cardinal drag must not slide in a visibly different direction when a solid rejects one world component.
      // Diagonal gestures and desktop input can still follow an edge.
      let steer = '';
      if (R.gait) {
        [vx, vz] = gaitPace(R, I, vx, vz, touchHeld, dt); if (R.touchPace) steer = R.touchPace.steer;
      } else if (!I.keys && (touchHeld || R.touchPace)) {
        R.pace = null;
        [vx, vz] = fingerPace(R, vx, vz, touchHeld, dt, Math.min(1, Math.hypot(I.h, I.v)), !manual);
        if (touchHeld && R.touchPace) R.touchPace.steer = I.h === 0 ? 'straight' : I.v === 0 ? 'lateral' : 'edge';
        if (R.touchPace) steer = R.touchPace.steer;
      } else {
        R.touchPace = null;
        if (window.DreamPose?.pace) [vx, vz] = window.DreamPose.pace(R.pace || (R.pace = {}), vx, vz, R.turn, dt);
      }
      const oldX = R.s.x, oldZ = R.s.z;
      const gateBlocked=fairStory(R)&&!R.fairAccepted;
      town.grid.move(R.s, vx, vz, dt, gateBlocked?(x,z)=>town.blocked(x,z)||inExhibit(R,x,z):town.blocked, steer, R.maze?.allowed);
      R.maze?.tick();R.arcade?.tick();
      if (R.motion) advanceMotion(R.motion, Math.hypot(R.s.x-oldX,R.s.z-oldZ), dt);
      R.camVX = (R.s.x - oldX) / dt; R.camVZ = (R.s.z - oldZ) / dt;
      // Track real travel, not the avatar's intended yaw against a wall.
      // When stationary keep the last framing and the manual pitch setting.
      if (!fixedAtFrameStart && !R.maze?.active && R.moveBasis && !manual && Math.hypot(R.camVX,R.camVZ) > .30) {
        const heading=Math.atan2(-R.camVX,-R.camVZ);
        const bend=angleDelta(heading,R.yaw), drive=Math.hypot(I.h,I.v);
        const blend=!I.keys&&R.moveContact?Math.min(1,Math.max(0,(drive-.19)/.68)):1;
        // If a full-input walk is sliding against a solid edge, follow the
        // actual direction immediately as a target. The displayed camera
        // still uses the bounded orbit sweep, and the held stick's axes
        // stay latched independently of both.
        const constrained=drive>.85&&Math.hypot(R.camVX,R.camVZ)<.9*Math.hypot(vx,vz);
        R.yaw += constrained ? bend : bend*(1-Math.exp(-(1.6+37.4*blend**1.3)*dt));
        if(Math.abs(angleDelta(heading,R.yaw))<.001)R.yaw=heading;
      }
      const speed = Math.hypot(vx, vz);
      const obstructed = touchHeld && speed > .4 && Math.hypot(R.camVX, R.camVZ) < .12 * speed;
      R.blockedTouch = obstructed ? (R.blockedTouch || 0) + dt : 0;
      const blocked = R.blockedTouch > .18;
      if (R.pad && blocked !== R.pad.classList.contains('blocked')) R.pad.classList.toggle('blocked', blocked);
      town.update(dt, R.s, R.camera);
      R.poseT += dt; R.zoom += (R.zoomTarget - R.zoom) * (1 - Math.exp(-dt * 10));
      { const pace = R.gait ? window.LionGait.SPEED : { walk: C.SPEED * 1.53, run: C.SPEED * 3.2 }, u = Math.max(0, Math.min(1, (Math.hypot(R.camVX, R.camVZ) / pace.walk - 1.15) / (pace.run / pace.walk - 1.4))); R.runBack = (R.runBack || 0) + (u * u * (3 - 2 * u) - (R.runBack || 0)) * (1 - Math.exp(-dt * 1.8)); }
      const floor = town.grid.height(R.s.x, R.s.z), u = 1 - Math.exp(-dt * 12);
      R.groundY += (floor - R.groundY) * u;
      R.turn += Math.atan2(Math.sin(R.s.ry - R.turn), Math.cos(R.s.ry - R.turn)) * (1 - Math.exp(-dt * 10));
      if (R.gait) { R.gait.place(dt, { x: R.s.x, y: R.groundY, z: R.s.z, jump: R.s.ry }); R.s.ry = R.turn = R.gait.heading; }
      const c = R.rig; c.root.position.set(R.s.x, R.groundY, R.s.z); c.root.rotation.set(0, R.turn, 0);
      // The camera and controls keep their existing turn response. At a
      // sprint the body must follow the curved travel path before touchdown.
      if (R.motion && !R.gait) {
        const m = R.motion;
        const speed = Math.hypot(R.camVX,R.camVZ);
        const follow = Math.min(1,Math.max(0,(speed-2)/2));
        const aim = R.turn + follow*angleDelta(Math.atan2(R.camVX,R.camVZ),R.turn);
        const prev = m.facing ?? R.turn;
        const delta = angleDelta(aim,prev)*(1-Math.exp(-45*dt));
        m.facing = follow ? prev + Math.max(-10*dt,Math.min(10*dt,delta)) : R.turn;
        c.root.rotation.y = m.facing;
      }
      R.walkAmt = (R.walkAmt || 0) + ((R.s.walking ? 1 : 0) - (R.walkAmt || 0)) * (1 - Math.exp(-dt * 8));
      // The street duffel is supported by its skinned crossbody strap; both arms use the normal gait.
      // Otto's heavy bag still uses its explicit grip target and cinematics retain authored hand poses.
      if (pose && R.gait) { R.gait.lion.update(dt); R.props?.frame(100, dt); }
      else if (pose) paintWalkerPose(R, dt);
      R.blob.position.set(R.s.x, R.groundY + .03, R.s.z);
      if (R.ringMesh) { const k = .5 + .5 * Math.sin(R.poseT * 4); R.ringMesh.material.opacity = .55 + .4 * k; R.ringMesh.scale.setScalar(1 + .08 * k); }
      place(false, dt);
      if (ms - R.last.hud > 400) { R.last.hud = ms; const p = C.district(R.s.x, R.s.z, town.places); const name = p ? placeName(p.id) : t('outskirts'); R.zone = name; R.district = p?.id || null; }
      if (!R.maze?.active && ms - R.last.guide > 200) { R.last.guide = ms; updateStreetThought(R,ms);guide(ms); }
      else if (!R.maze?.active && R.arrowPoint && R.arrow && !R.arrow.hidden) paintArrow(R);
      if (ms - R.last.save > 1000) { R.last.save = ms; save(); }
    }
  }
  // Non-blocking city-only enhancement. ?lionCityMotion=0 uses the classic gait.
  function loadLionMotion(R) {
    if (R.rig.species !== 'lion' || window.lionCityMotion === false ||
        new URLSearchParams(location.search).get('lionCityMotion') === '0') return;
    fetch('./adventure/free-walk/lion-motion.json?v=20261214PATCH22243').then(response => {
      if (!response.ok) throw Error(response.status);
      return response.json();
    }).then(data => {
      if (R.closed || R !== run || R.gait) return;
      const tracks = data.bones.map((name,i) => ({
        joint:R.rig.joints[name], offset:3+4*i,
        side:/^(arm|elbow|hand|scapula)/.test(name) ? name.slice(-1) : null
      }));
      if (tracks.some(t=>!t.joint)) return;
      R.motion = { data, tracks, phase:0, weight:0, mix:0,
        a:new THREE.Quaternion(), b:new THREE.Quaternion(), tmp:new THREE.Quaternion(),
        pos:new THREE.Vector3(), other:new THREE.Vector3() };
    }).catch(error => console.warn('City motion unavailable', error));
  }

  function advanceMotion(m, distance, dt) {
    if (!(dt > 0)) return;
    const speed = distance/dt;
    const approach = (x,y) => x + Math.max(-dt/.3,Math.min(dt/.3,y-x));
    const moving = speed > .02;
    if (moving && !m.moving && !m.anchor && m.phase === 0 && m.idleFoot) {
      // Frame zero leads with the left heel. Push from the resting right
      // shoe while the left travels to its first contact.
      m.anchor = m.idleFoot;
      m.launch = true;
    }
    if (!moving && m.moving) {
      m.anchor = m.support || m.anchor;
      m.walkStop = m.anchor && m.weight === 1 && !m.mix && m.restFeet;
      m.launch = false;
    }
    m.moving = moving;
    m.weight = approach(m.weight, moving ? 1 : 0);
    if (moving && m.anchor && !m.restarting) {
      m.restarting = true;
      m.restartDistance = 0;
    }
    if (!moving) { m.trailL=m.trailR=m.releaseL=m.releaseR=null; m.restarting = false; m.contactL = m.contactR = null; }
    if (m.restarting && m.anchor) {
      m.restartDistance += distance;
      if (m.launch ? m.weight >= 1 : m.restartDistance > .55) {
        m.anchor = null;
        m.launch = false;
      }
    }
    // At a full ordinary stick (3.40 m/s) the lion is already at the
    // recorded run speed. Begin transitioning above a brisk walk.
    m.previousMix = m.mix;
    m.mix = approach(m.mix, Math.min(1,Math.max(0,(speed-1.75)/1.55)));
    // The torso settles behind the legs. Keep the measured phase and
    // leg targets independent of this short upper-body follow-through.
    m.torsoMix = m.mix + ((m.torsoMix || 0)-m.mix)*Math.exp(-dt*16);
    if (Math.abs(m.torsoMix-m.mix)<.001) m.torsoMix=m.mix;
    const {walk,run,sprint} = m.data;
    const nativeSpeed = run.stride*m.data.fps/run.frames.length;
    m.sprint = approach(m.sprint || 0,Math.min(1,Math.max(0,(speed-nativeSpeed)/(7.104-nativeSpeed))));
    const stride = run.stride+(sprint.stride-run.stride)*m.sprint;
    const cycles = distance/(walk.stride+(stride-walk.stride)*m.mix);
    m.phase = (m.phase + cycles) % 1;
    // Catch the next heel strike on each side after returning to walk.
    m.settle = !moving || m.mix ? 0 : m.previousMix ? 1 : Math.max(0,(m.settle || 0)-cycles);
  }

  function applyMotion(m, rig, reach) {
    const {walk,run,scale} = m.data;
    const sample = clip => {
      const t = m.phase*clip.frames.length, i = Math.floor(t);
      const a = clip.frames[i], b = clip.frames[(i+1)%clip.frames.length];
      return {
        ankle: (offset) => {
          const x = clip.ankles[i], y = clip.ankles[(i+1)%clip.ankles.length];
          return new THREE.Vector3().fromArray(x,offset)
            .lerp(new THREE.Vector3().fromArray(y,offset),t-i).multiplyScalar(1/scale);
        },
        position: p => p.set(...[0,1,2].map(k=>(a[k]+(b[k]-a[k])*(t-i))/scale)),
        rotation: (q,k) => q.fromArray(a,k).normalize().slerp(m.tmp.fromArray(b,k).normalize(),t-i)
      };
    };
    const w = sample(walk), r = sample(run);
    const fast = m.sprint && sample(m.data.sprint);
    r.position(m.other);
    if (fast) m.other.lerp(fast.position(new THREE.Vector3()),m.sprint);
    w.position(m.pos).lerp(m.other,m.mix);
    m.pos.y += .99;
    rig.joints.hips.position.lerp(m.pos,m.weight);
    let pelvisCorrection;
    for (const {joint,offset,side} of m.tracks) {
      if (side && reach?.[side]) continue;
      r.rotation(m.b,offset);
      if (fast) m.b.slerp(fast.rotation(m.a,offset),m.sprint);
      const upper = side || joint === rig.joints.spine || joint === rig.joints.chest ||
        joint === rig.joints.neck || joint === rig.joints.head;
      const q = w.rotation(m.a,offset).slerp(m.b,upper ? m.torsoMix : m.mix);
      if (joint === rig.joints.hips && m.mix !== m.torsoMix) {
        // Compare the two recorded pelvis blends before mixing with idle.
        // The hips track precedes the spine in the exported skeleton.
        pelvisCorrection = q.clone().invert().multiply(w.rotation(q.clone(),offset).slerp(m.b,m.torsoMix));
      }
      joint.quaternion.slerp(q,m.weight);
      if (joint === rig.joints.armL || joint === rig.joints.armR) {
        joint.position.y += (.26-joint.position.y)*m.weight;
        joint.position.z *= 1-m.weight;
      }
    }
    // The recorded pelvis leans forward while the spine counter-rotates.
    // Compensate at the spine so their combined tilt follows the same
    // eased blend without displacing either leg. The lower 14 cm of the
    // torso is already rotated by the pelvis, so account for its lever.
    if (pelvisCorrection) {
      rig.joints.spine.quaternion.premultiply(m.tmp.identity().slerp(pelvisCorrection,m.weight*.73/.59));
    }
    // Keep ankle travel linear through the speed blend. Interpolating
    // only the joint rotations cuts through the ground between strides.
    if (m.mix > 0) {
      rig.root.updateMatrixWorld(true);
      const j = rig.joints;
      for (const side of ['L','R']) {
        const offset = side === 'L' ? 0 : 3;
        const a = j['thigh'+side], b = j['knee'+side], end = j['foot'+side];
        const target = r.ankle(offset);
        if (fast) target.lerp(fast.ankle(offset),m.sprint);
        const at = rig.point(end).lerp(target,m.mix*m.weight);
        const rot = rig.parentRotation(end).multiply(end.quaternion);
        const bottom = Math.min(...[-.065,.13].map(z =>
          new THREE.Vector3(0,-.12,z).applyQuaternion(rot).y));
        at.y = Math.max(at.y,-bottom);
        rig.solve(a,b,end,at,rig.point(b).sub(rig.point(a)));
        rig.orient(end,rot);
      }
    }
  }

  // The procedural idle can settle at a different stance. Keep the last
  // grounded shoe in world space while the other leg completes its step.
  function supportFoot(m, rig, grid, dt) {
    // Refresh the recorded pose before querying contact on this THREE build.
    rig.root.updateMatrixWorld(true);
    const j = rig.joints;
    if (m.anchor) {
      const {side,position,rotation,yaw} = m.anchor;
      const foot = j['foot'+side], thigh = j['thigh'+side], knee = j['knee'+side];
      const target = rig.root.worldToLocal(position.clone());
      // Retain support until push-off, then follow the rising toe.
      const release = m.launch ? Math.max(0,(m.weight-.50)*2)
        : m.moving ? Math.max(0,Math.min(1,(m.restartDistance-.34)/.21)) : 0;
      target.lerp(rig.point(foot),release);
      if (m.launch) target.y += .065*Math.sin(Math.PI*release);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),rig.root.rotation.y-yaw)
        .multiply(rotation).slerp(rig.parentRotation(foot).multiply(foot.quaternion),release);
      const pole = rig.point(knee).sub(rig.point(thigh));
      // Let the pelvis settle just enough to reach the planted ankle.
      const excess = rig.point(thigh).distanceTo(target)-knee.position.length()-foot.position.length()+.002;
      if (excess > 0) j.hips.position.y -= Math.min(.025,excess)*(1-release);
      rig.solve(thigh,knee,foot,target,pole);
      rig.orient(foot,q);
      // The returning toe must clear the floor until it reaches idle.
      {
        const other = side === 'L' ? 'R' : 'L';
        const a = j['thigh'+other], b = j['knee'+other], end = j['foot'+other];
        const at = rig.point(end);
        const rot = rig.parentRotation(end).multiply(end.quaternion);
        const low = Math.min(...[-.065,.13].map(z => {
          const p = end.localToWorld(new THREE.Vector3(0,-.12,z));
          return p.y-grid.height(p.x,p.z);
        }));
        // Land directly at rest. The underlying city pose can take a
        // second recovery step after the recorded walk has faded out.
        if (!m.moving && m.walkStop) {
          const rest = m.walkStop[other];
          const u = 1-m.weight*m.weight*(3-2*m.weight);
          at.lerp(rest.at,u);
          rot.slerp(rest.rot,u);
          const pivot = new THREE.Vector3();
          const bottom = Math.min(...[-.065,.13].map(z=>{
            pivot.set(0,-.12,z).applyQuaternion(rot).add(at);
            rig.root.localToWorld(pivot);
            return pivot.y-grid.height(pivot.x,pivot.z);
          }));
          at.y += .072*Math.sin(Math.PI*m.weight)-bottom;
          rig.solve(a,b,end,at,rig.point(b).sub(rig.point(a)));
          rig.orient(end,rot);
          return;
        }
        const arc = m.launch ? Math.min(1,m.weight*2) : m.weight;
        const lift = (m.launch ? .045 : .072)*Math.sin(Math.PI*arc)-low;
        if (lift > 0 || m.launch) {
          // Reach the first footprint before transferring weight. At full
          // blend the recorded ankle path takes over at that same point.
          if (m.launch) at.z += .095*Math.sin(Math.PI*m.weight)**2;
          at.y += Math.max(0,lift);
          rig.solve(a,b,end,at,rig.point(b).sub(rig.point(a)));
          rig.orient(end,rot);
        }
      }
    }
    if (!m.moving) return;
    m.support = null;
    let best = Infinity;
    for (const side of ['L','R']) {
      const foot = j['foot'+side];
      // A trailing toe may skim the ground. Prefer a loaded flat sole.
      const gaps = [-.065,.13].map(z => {
        const p = foot.localToWorld(new THREE.Vector3(0,-.12,z));
        return p.y-grid.height(p.x,p.z);
      });
      // Between the recorded run and its longer sprint variant the heel
      // contacts at different times. Hold the loaded pivot until toe-off.
      const gap = Math.min(...gaps);
      const key = 'contact'+side;
      // Carry the last walking pivot into the first blended step, even
      // when the speed threshold falls halfway through stance.
      const trail = 'trail'+side, release = 'release'+side;
      const blending = m.previousMix !== m.mix && !m.anchor && !m.sprint;
      if (blending && !m[key]) m[key] = m[trail];
      if (((m.launch && side==='L') || (!m.anchor && (m.mix > 0 || m.settle || m[key]))) && gap < .015) {
        const pivot = new THREE.Vector3(0,-.12,gaps[0]<gaps[1]?-.065:.13);
        const point = foot.localToWorld(pivot);
        const lock = m[key];
        if (lock) {
          const delta = rig.root.worldToLocal(lock[gaps[0]<gaps[1]?0:1]).sub(rig.root.worldToLocal(point));
          const a = j['thigh'+side], b = j['knee'+side];
          const rot = rig.parentRotation(foot).multiply(foot.quaternion);
          delta.y = 0;
          const limit = blending || m[release] ? .18 : .065+.095*(m.launch ? 1 : m.sprint);
          const at = rig.point(foot).add(delta.clampLength(0,limit));
          if (blending || m[release]) m[release] = delta;
          rig.solve(a,b,foot,at,rig.point(b).sub(rig.point(a)));
          rig.orient(foot,rot);
        }
        // Transfer support at the corrected position when rolling onto the toe.
        m[key] = [-.065,.13].map(z => foot.localToWorld(new THREE.Vector3(0,-.12,z)));
      } else {
        m[key] = null;
        // Let the swing recover over several ticks instead of dropping
        // the accumulated plant correction in one frame at toe-off.
        if (m[release] && gap >= .015 && !m.anchor) {
          const offset = m[release].multiplyScalar(Math.exp(-dt*18));
          const rot = rig.parentRotation(foot).multiply(foot.quaternion);
          const a = j['thigh'+side], b = j['knee'+side];
          rig.solve(a,b,foot,rig.point(foot).add(offset),rig.point(b).sub(rig.point(a)));
          rig.orient(foot,rot);
          if (offset.lengthSq()<1e-6) m[release]=null;
        } else m[release]=null;
      }
      m[trail] = !m.anchor && !m.mix && gap < .015
        ? [-.065,.13].map(z=>foot.localToWorld(new THREE.Vector3(0,-.12,z))) : null;
      const score = Math.max(...gaps);
      if (Math.min(...gaps) > .015 || score > .06 || score >= best) continue;
      best = score;
      m.support = {side,position:foot.getWorldPosition(new THREE.Vector3()),
        rotation:rig.parentRotation(foot).multiply(foot.quaternion),yaw:rig.root.rotation.y};
    }
  }

  // A planted runner should bend the knee over the toes. Use the shoe's
  // heading in the hip-to-ankle plane, fading back to mocap in flight.
  function alignRunningKnees(m, rig, grid) {
    if (!m.mix) return;
    const j = rig.joints;
    for (const side of ['L','R']) {
      const thigh=j['thigh'+side], knee=j['knee'+side], foot=j['foot'+side];
      const ankle=rig.point(foot), hip=rig.point(thigh);
      const axis=ankle.clone().sub(hip).normalize();
      const rot=rig.parentRotation(foot).multiply(foot.quaternion);
      const pole=rig.point(knee).sub(hip).projectOnPlane(axis);
      const forward=new THREE.Vector3(0,0,1).applyQuaternion(rot).projectOnPlane(axis);
      const groundGap=Math.min(...[-.065,.13].map(z=>{
        const p=foot.localToWorld(new THREE.Vector3(0,-.12,z));
        return p.y-grid.height(p.x,p.z);
      }));
      const contact=Math.min(1,Math.max(0,(.14-groundGap)/.12));
      if (contact && forward.lengthSq()>.1) {
        pole.normalize().lerp(forward.normalize(),.82*m.mix*contact);
        rig.solve(thigh,knee,foot,ankle,pole);
        rig.orient(foot,rot);
      }
      const collar=foot.userData.bootAnkle;
      if (collar) collar.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),
        rig.point(knee).sub(ankle).normalize().applyQuaternion(rot.invert()));
    }
  }

  function paintWalkerPose(R, dt) {
    const c = R.rig, K = R.keys;
    c.root.updateMatrixWorld(true);
    const reach = R.props?.reach?.('fighter', 100) || undefined;
    const active = R.motion?.weight > 0 || R.motion?.anchor;
    if (active) c.beforeCitySkin = () => {
      if (R.motion.weight > 0) applyMotion(R.motion,c,reach);
      supportFoot(R.motion,c,R.town.grid,dt);
      alignRunningKnees(R.motion,c,R.town.grid);
    };
    try {
      window.DreamPose?.civil?.(c, { t: R.poseT, dt, plant: true, dist: R.s.dist, walk: R.s.walking ? 1 : 0,
        streetRunning: R.autoRun || R.runOn || K.has('ShiftLeft') || K.has('ShiftRight'),
        onGroundContact: R.footstep,
        streetTravelYaw: Math.hypot(R.camVX || 0, R.camVZ || 0) > .3 ? Math.atan2(R.camVX, R.camVZ) : undefined,
        ground: (x, z) => R.town.grid.height(x, z), reach,
        look: { yaw: 0, pitch: 0 } });
    } finally {
      if (active) delete c.beforeCitySkin;
    }
    if (R.motion && !active && R.motion.phase === 0) {
      const foot = c.joints.footR;
      if (!R.motion.restFeet) {
        R.motion.restFeet = {};
        for (const side of ['L','R']) {
          const end = c.joints['foot'+side];
          R.motion.restFeet[side] = {at:c.point(end),rot:c.parentRotation(end).multiply(end.quaternion)};
        }
      }
      R.motion.idleFoot = {side:'R',position:foot.getWorldPosition(new THREE.Vector3()),
        rotation:c.parentRotation(foot).multiply(foot.quaternion),yaw:c.root.rotation.y};
    }
    R.props?.frame(100, dt);
  }
  /** QA: walk with the stick held at (h, v) for the given seconds of game time, in 1/30 s steps, without drawing. */
  function qaWalk(h, v, seconds) {
    const R = run; if (!R?.town || R.busy) return null;
    const keep = R.analog; R.analog = [h, v]; let ms = performance.now();
    for (let k = 0; k < Math.round(seconds * 30) && run === R && !R.closed; k++) { ms += 1000 / 30; step(1 / 30, ms, false); }
    R.analog = keep; if (run === R && !R.closed) step(1 / 30, ms + 34, true); return snapshot() || { closed: true, launched: R.launched || null };
  }
  function close(how = 'map', ticket = null) {
    const R = run; if (!R || R.closed) return;
    if(R.arcade&&!R.arcade.leave())return;
    if(R.maze&&!R.maze.leave())return;
    if(R.shopOpen){game()?.close?.();R.shopOpen=false;}
    window.CityAmbience?.mixer.sync(null);
    R.mystery?.destroy();leavePavilion(R); R.waitArt?.dispose(); R.closed = true; R.resolveMapRecovery?.(false); save(); run = null;
    const e = R.e, c = R.rig;
    try {
      if (e.fightIQDemo === R || (R.hold && e.fightIQDemo === R.hold)) e.fightIQDemo = null;
      clearTimeout(R.routeHelpTimer);R.cityMap?.close();R.cityMap=null;
      R.unlisten?.(); e.renderer.domElement.removeEventListener('webglcontextlost', R.onLost);
      e.renderer.domElement.removeEventListener('webglcontextrestored', R.onRestored);
      if (R.gait) dropLion(R, true);
      dropCarry(R);
      if (c) {
        for (const [cloth, receive] of R.borrow?.clothReceivers || []) cloth.receiveShadow = receive;
        c.root.parent?.remove(c.root);
        try { window.StoryCast?.outfit?.(c, R.borrow.outfit && R.borrow.outfit !== 'street' ? R.borrow.outfit : 'kit'); } catch { /* keep */ }
        window.DreamPose?.reset?.(c);
        if (R.borrow.parent) R.borrow.parent.add(c.root);
        c.root.position.copy(R.borrow.pos); c.root.quaternion.copy(R.borrow.q); c.root.scale.copy(R.borrow.scale); c.root.visible = R.borrow.visible; c.maneInitialized = false;
      }
      // The high-tier town can keep its scene for a later walk. Remove the
      // run-owned marker and contact shadow before parking that scene, not
      // just their GPU resources (which Three could upload again on resume).
      if (R.ringMesh) { R.ringMesh.parent?.remove(R.ringMesh); R.ringMesh.geometry.dispose(); R.ringMesh.material.dispose(); R.ringMesh = null; }
      if (R.blob) { R.blob.parent?.remove(R.blob); R.blob.geometry.dispose(); R.blob.material.map.dispose(); R.blob.material.dispose(); R.blob = null; }
      R.arcade?.dispose();R.town?.dispose();
      if (R.stageMove) { const m = R.stageMove; m.ph.replaceWith(m.stage); m.stage.classList.remove('game-preview-live', 'story-live'); m.stage.style.pointerEvents = m.pe; }
      if (R.oldFit) e.fitCameraToModel = R.oldFit;
      e.lastPoseStamp = null; e.lastRenderStamp = null;
    } catch (x) { console.warn('free walk close', x); }
    R.d.close?.(); R.d.remove(); window.dispatchEvent(new Event('resize'));
    if (R.ticket && !R.ticket.mem) tickets().cancel(R.ticket.nonce);
    paintEntry();
    if (how === 'quiet') return;
    if ((how === 'at-gym' || (how === 'quest' && ['dream_gym_talk','market_robber','buy_heavy_bag','bag_drill','docks_fight','advanced_training','fair_kai','fair_back_gym'].includes(ticket?.step))) && ticket) {
      // Already at the physical venue; do not allocate a second map or let
      // its automatic story callbacks bypass the arriving player's prelude.
      if(window.AdventureOldTown?.startFromStreet?.(ticket))return;
      game()?.home?.({resumePosition:true});return;
    }
    if (how==='quest'&&ticket){
      game()?.open?.('adventure',{onReady:h=>{h.select?.('oldtown');setTimeout(()=>h.story?.(ticket),350);}});
      return;
    }
    // The in-game route returns to the player's current earned chapter card.
    // A legacy #chapter1-story link still deliberately selects Old Town in GameShell.
    if (how === 'story') { game()?.home?.({story:true}); return; }
    game()?.home?.();
  }
  function snapshot() {
    const R = run; if (!R) return null;
    const P = R.perf;
    return { s: R.s && { x: +R.s.x.toFixed(2), z: +R.s.z.toFixed(2), ry: +R.s.ry.toFixed(3), walking: !!R.s.walking }, busy: !!R.busy, district: R.district || null, zone: R.zone || '',
      time: R.time, destination: R.destination, mapOpen:!!R.cityMap, shopOpen:!!R.shopOpen, arcadeOpen:!!R.arcade?.active, fairSkillEntries:R.arcade?.snapshot()??[], manual:R.userNav?{id:R.userNav.id,story:!!R.userNav.story,step:R.userNav.step||null,target:R.userNav.target,points:R.userNav.points.length}:null, story: R.story, walk: R.walk ? R.walk.step : null, goal: R.goal.textContent, carry: R.carry || null, ticket: R.ticket ? R.ticket.step : null, launched: R.launched || null, arrived: R.arrived, storyReturn: !R.back.hidden, distance: R.dist.textContent, yaw: R.camYaw ?? R.yaw, headingTarget:R.yaw, cameraPitchTarget:R.pitchTarget??PITCH, zoom: R.zoom, camDist: R.camD, camPitch: R.camP,
      perf: { frames: P.n, meanMs: P.n ? +(P.sum / P.n * 1000).toFixed(1) : null, maxMs: +(P.max * 1000).toFixed(1), calls: P.calls, triangles: P.tris, cpuMs: P.cpu && +P.cpu.toFixed(1), buildMs: R.buildMs },
      town: R.town?.snapshot() || null };
  }

  /* ---- GOTR-0122: the persistent entry in the top bar (phone and computer): an icon and a short word, in the player's
   * language. Disabled (with the reason) while a film, a fight, a timed round or a mission run holds the screen. */
  const ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13" cy="4" r="2"/><path d="M10.5 21l2-6 2.5 2.5V22M8 11l3.5-3 3 2.5 2.5 1.5M11.5 8l-1.8 6.5-2.7 1"/></svg>';
  let entry = null, entryKey = '';
  function paintEntry() {
    if (!entry) return;
    const on = !run && available() && !busy(), key = [lang(), on, !!run].join('|');
    entry.hidden = !!run || !profileId(); entry.disabled = !on;
    if (key === entryKey) return; entryKey = key;
    entry.querySelector('.fw-entry-word').textContent = t('entry');
    const label = on ? t('entryLabel') : t('entryBusy'); entry.setAttribute('aria-label', label); entry.title = label;
  }
  function mountEntry() {
    if (entry) { // the top bar is rebuilt by the game shell (club-interface.js): keep the button in its tools row
      const tools = document.querySelector('header .club-head-tools'); if (tools && entry.parentElement !== tools) tools.prepend(entry); return;
    }
    // the game's top bar: its tools row (Fighter level, Shop, profile), once the club shell has built it (never the header's
    // first child: club-interface.js takes that one as the brand)
    const group = document.querySelector('header .club-head-tools'); if (!group) { setTimeout(mountEntry, 400); return; }
    entry = document.createElement('button'); entry.type = 'button'; entry.id = 'freeWalkBtn'; entry.className = 'fw-entry';
    entry.innerHTML = ICON; const word = el('span', 'fw-entry-word', ''); entry.append(word);
    entry.addEventListener('click', () => { if (!entry.disabled) open({ start: 'resume' }); });
    group.prepend(entry); paintEntry();
    setInterval(() => { mountEntry(); paintEntry(); }, 600);
    const hook = () => { const a = app(); if (!a?.setLanguage) { setTimeout(hook, 500); return; } if (a.setLanguage.fwEntry) return; const prev = a.setLanguage.bind(a); a.setLanguage = function (l) { const r = prev(l); entryKey = ''; paintEntry(); try { run?.relabel?.(); } catch (x) { console.warn('free walk language', x); } return r; }; a.setLanguage.fwEntry = true; };
    hook();
  }
  // a link from outside the game (the old chapter1-roam.html page): index.html#free-walk[=destination] (the story sets the destination)
  function fromHash() {
    const m = /^#free-walk(?:=([a-z_]+))?$/.exec(location.hash); if (!m) return;
    let tries = 0; const go = () => {
      if (++tries > 120) return;
      if (!game()?.home || !engine()?.coach?.root || !profileId()) { setTimeout(go, 500); return; }
      try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* history unavailable */ }
      open({ start: 'resume' });
    };
    setTimeout(go, 800);
  }
  const boot = () => { mountEntry(); fromHash(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
  window.FreeWalk = { open, close, wearLion, get gait() { return run?.gait || null; }, storyDestination, storyNow, storyWalk, storyArrived, lateVenueAtSavedPosition, marketArrived, storyPlan, willWalk, arrive, available, busy, tickets, snapshot, qa: { walk: qaWalk, set yaw(v) { if (run) { run.yaw = v; run.camYaw = v; } }, view() { if (!run?.town) return null; const g = run.town.grid, s = run.s, y = g.height(s.x, s.z); let best = 0, bd = -1; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; let d = 0; while (d < 80 && g.top(s.x - Math.sin(a) * (d + 1), s.z - Math.cos(a) * (d + 1)) < y + 2.5) d++; if (d > bd) { bd = d; best = a; } } run.yaw = run.camYaw = best; return { yaw: best, open: bd }; }, teleport(x, z) { if (run?.town?.grid.allowed(x, z)) { run.s.x = x; run.s.z = z; return true; } return false; }, get town() { return run?.town || null; }, get mysteryAnchors() { return run?.mystery?.anchors || {}; }, get camera() { return run?.camera || null; } }, get playing() { return !!run; }, STORY_IDS, PLACE_IDS, MAP_SRC };
})();
