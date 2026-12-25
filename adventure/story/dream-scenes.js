/* Player for the Chapter 1 "The Dream" scenes (GOTR-0078 slice 1): the opening film (map dive, bus station, the walk to
 * Bruno's Gym), the gym conversation and Bruno's job offer. Scripts: dream-core.js; sets: dream-sets.js; cast, clothes and
 * bag: story-cast.js; body language and the walk: dream-pose.js. Same technique as story-scenes.js: the engine's own
 * renderer through its demo hook, the stage moved into a full-screen dialog, borrowed rigs handed back exactly as found.
 *
 * DreamScenes.play(id, { onDone(result), outcome?: 'loss' | 'win', reducedMotion?, timeScale?, noMap? }) -> true when it starts
 *   result { id, skipped, outcome?, error? } ; StoryScenes.play forwards these ids here (docs/adventure/DREAM_HOOKS.md)
 * DreamScenes.ids / has(id) / playing / stop() / stats() / debug / seek(t)
 * Beats 5-7 (GOTR-0096, market-core.js): opts.onBuy() -> true when the purchase went through (the scene waits at its buy point
 *   with a Buy button; result.bought), opts.owned (no buy point), opts.price (the {price} in lines; default the heavy bag's price).
 *   Props carried between actors (handbag, reward pouch, the new heavy bag), Fang's jacket-off beat, the old bag on the gym floor.
 * Picture rules (owner): the spoken line is plain text in the bottom bar, nothing covers a character; tap = next line in a
 * conversation; "Skip" always works (the film jumps to the gym door, a conversation ends). */
(() => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Core = () => window.DreamCore, Cast = () => window.StoryCast, Pose = () => window.DreamPose;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const GRAPHICS_PAUSED = {
    en: ['Graphics paused. Wait for the picture to return, or reload the game from your last save.', 'Reload game', 'Saving your purchase…'],
    he: ['התצוגה נעצרה. אפשר לחכות שהתמונה תחזור, או לטעון מחדש מהשמירה האחרונה.', 'לטעון מחדש', 'הרכישה נשמרת…'],
    ru: ['Изображение приостановлено. Подождите или перезагрузите игру с последнего сохранения.', 'Перезагрузить игру', 'Сохраняем покупку…']
  };
  const FILM_LOAD_RETRY = {
    en: ['The scene didn’t load. Try again, or use Skip.', 'Retry scene'],
    he: ['הסצנה לא נטענה. אפשר לנסות שוב או לדלג.', 'לנסות שוב'],
    ru: ['Сцена не загрузилась. Попробуйте ещё раз или пропустите её.', 'Повторить загрузку']
  };
  const OPENING_RECOVERY = {
    en: ['Graphics paused. Wait for the picture, or skip the opening and reload at the bus stop.', 'Skip and reload'],
    he: ['התצוגה נעצרה. אפשר לחכות שהתמונה תחזור, או לדלג על הפתיחה ולהיטען בתחנת האוטובוס.', 'דילוג וטעינה מחדש'],
    ru: ['Изображение приостановлено. Подождите или пропустите вступление и загрузитесь у остановки.', 'Пропустить и загрузить']
  };
  const W = { en: { skip: 'Skip', next: 'Tap to continue', you: 'Fighter', buy: 'Buy · {p} ◈' }, he: { skip: 'דילוג', next: 'הקישו להמשך', you: 'הלוחם', buy: 'לקנות · {p} ◈' }, ru: { skip: 'Пропустить', next: 'Нажмите, чтобы продолжить', you: 'Боец', buy: 'Купить · {p} ◈' } };
  const lang = () => W[window.app?.lang] ? window.app.lang : 'en';
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  let current = null, lastStats = null;
  /* Picture quality of the street film (GOTR-0097): 'high' = real sun shadows (PCF soft, fitted to the shot) and the street life
   * (people, a dog, pigeons); 'low' = contact shadows only, clouds and litter; 'auto' (default) starts high and drops to low
   * when the first second of the film runs below ~30 fps (a phone that cannot keep up). Kept per device. */
  const QKEY = 'gotr.film.quality', QUALITIES = ['auto', 'high', 'low'];
  // The light of each place (render-look.js). The Docks keep their own tuned night (docks-sets.js).
  const LOOK_OF = { dream_street: 'day', dream_market: 'market', dream_shop: 'shop', dream_gym: 'gym', dream_gym_floor: 'gym', dream_gym_ring: 'gym', dream_hall: 'shop' };
  let quality = 'auto'; try { const q = localStorage.getItem(QKEY); if (QUALITIES.includes(q)) quality = q; } catch { /* private mode */ }
  // 'auto' found this device too slow in an earlier film of this visit: the next films of the same kind (street with sun shadows,
  // or indoor image lighting) start low instead of switching (and recompiling every material) one second into each film. Not kept
  // across visits: a busy moment does not stick for good.
  const lite = !!window.StoryCast?.light, autoLow = { street: lite, look: lite }; // phones start with the light picture (GOTR-0140)
  // the sharpness this device could hold in an earlier film (pixel ratio); Infinity: no need to give any up yet
  let filmRatio = Infinity;
  const BOX = [['jab', .5], ['cross', .58], ['guard', .4], ['jab', .46], ['hook', .6], ['guard', .8]], BOX_T = BOX.reduce((n, x) => n + x[1], 0);

  function speaker(id) {
    if (id !== 'fighter') return Cast().names[id]?.[lang()] || window.AdventureStory?.who?.[id]?.name?.[lang()] || id;
    return window.AdventureStory?.speakerName?.('fighter', lang(), W[lang()].you) ?? W[lang()].you;
  }
  const borrow = c => ({ c, parent: c.root.parent, pos: c.root.position.clone(), q: c.root.quaternion.clone(), scale: c.root.scale.clone(), visible: c.root.visible });
  function giveBack(b) { const r = b.c.root; r.parent?.remove(r); if (b.parent) b.parent.add(r); r.position.copy(b.pos); r.quaternion.copy(b.q); r.scale.copy(b.scale); b.c.sizeTo?.(1); r.visible = b.visible; b.c.maneInitialized = false; }

  // Paws (GOTR-0100 follow-up, phones): the bare-handed characters of a film are asked from the paw workers before its set is
  // built, so the shapes are ready (or nearly) when the cast appears. Kit (gloves) needs no paws; Brick and Mack wear gloves.
  const BARE = ['bruno', 'fang', 'hazel', 'otto', 'rourke'];
  function pawsFor(scene0, e, prio = 1) {
    const P = window.Paws; if (!P?.prefetch || !scene0?.actors) return;
    const who = [];
    for (const [k, a] of Object.entries(scene0.actors)) {
      const fit = scene0.outfit?.[k];
      if (a.rig === 'fighter') { if (fit && fit !== 'kit') who.push({ who: e?.coach?.species === 'rabbit' ? 'rabbit' : 'lion', wraps: fit === 'track_wraps' }); }
      else if (BARE.includes(a.rig)) who.push(a.rig); else if (Cast()?.league?.ids.includes(a.rig) && !who.includes('wolf')) who.push('wolf'); // the Chapter 2 stand-ins share the wolf's paws
    }
    if (scene0.finaleStage === 'outro') who.push('bulldog', 'rabbit', { who: e?.coach?.species === 'rabbit' ? 'rabbit' : 'lion', wraps: true });
    try {
      if (scene0.gymHanging && e?.coach?.species === 'lion') P.prefetch('lion', { shapes: ['open'], prio: 0 });
      P.prefetch(who, { prio });
    } catch (x) { /* paws are optional */ }
  }
  const MARKET_MODELS = ['hazelStall', 'tree', 'props', 'marketProps'], FILM_PIXELS = 1920 * 1080 * 1.2;
  /** Story characters in a film that have an authored head model (cast-market.js: Fang, Mrs. Hazel, Coach Bruno); the apology film
   *  leads straight into the market, so it asks for the market's heads too, and the opening (arrival) for Bruno's, who meets the
   *  Fighter at the gym next. */
  const headIds = (s, id) => { const H = window.StoryCast?.market?.heads || {}, out = new Set(Object.values(s?.actors || {}).map(a => a?.rig).filter(r => H[r])); if (id === 'dream_apology') for (const r of ['fang', 'hazel']) if (H[r]) out.add(r); if (id === 'dream_opening' && H.bruno) out.add('bruno'); return [...out]; };
  /** The authored models a film's set waits for (CityAssets names). */
  const modelsFor = s => s.set === 'dream_street' ? null /* the opening list (CityAssets default) */ : /^dream_market/.test(s.set || '') ? MARKET_MODELS : s.set === 'dream_shop' ? ['props', 'marketProps'] : /^dream_gym/.test(s.set || '') ? ['gymProps'] : s.set === 'dream_docks' ? ['dockProps'] : [];
  /** Asks for what a coming film needs (the story panel calls this for the current step; prio 2 by default): the paws, and the
   *  models and Fang's head, downloaded and parsed while the panel is read instead of while the film waits or plays. */
  function prefetch(id, prio = 2) {
    const s = Core()?.variant?.(id); if (!s) return false;
    pawsFor(s, window.app?.engine, prio);
    try { const m = modelsFor(s); if (m === null || m.length) window.CityAssets?.preload(m || undefined); for (const r of headIds(s, id)) window.StoryCast.market.heads[r].load(); } catch (x) { /* optional */ }
    return true;
  }

  /** Median frame time above 1/30 s: the device cannot keep up (see the 'auto' picture quality). */
  const slow = dts => { const a = dts.slice().sort((x, y) => x - y); return a.length > 0 && a[a.length >> 1] > 1 / 30; };
  /* Warm-up (owner 2026-11-25, "on pc the video stuck all the time"): every material, shadow pass and texture of a film was
   * compiled and uploaded the first time it came into a shot, in the middle of the film: 0.5-1.3 s freezes at the cut to the
   * street and in later shots (shader compilation is slow on Windows/ANGLE). Before the first frame, while the film still shows
   * its loading dots, the whole set is compiled and drawn once into a tiny off-screen target with everything shown and nothing
   * culled (lights keep their own state, so the programs are the film's own). Returns the milliseconds spent. */
  function warmUp(r, scene, camera) {
    if (!r?.compile || !scene || !camera || !THREE.WebGLRenderTarget) return 0;
    const t0 = performance.now(), shown = [], culled = [], prev = r.getRenderTarget(), sm = r.shadowMap;
    let rt = null;
    try {
      scene.traverse(o => { if (o.isLight) return; if (!o.visible) { shown.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
      r.compile(scene, camera);
      rt = new THREE.WebGLRenderTarget(16, 16); rt.texture.encoding = r.outputEncoding; // same output encoding: same programs as the canvas
      if (sm) sm.needsUpdate = true;
      r.setRenderTarget(rt); r.render(scene, camera);
    } catch (x) { console.warn('film warm-up', x); }
    finally { r.setRenderTarget(prev); rt?.dispose(); for (const o of shown) o.visible = false; for (const o of culled) o.frustumCulled = true; }
    return performance.now() - t0;
  }

  function play(id, opts = {}) {
    window.RinglessVenues?.release(window.app?.engine, true); // a film takes over from any street/Docks bout (gloves and outfit back first)
    const C = Core(), e = window.app?.engine, done = typeof opts.onDone === 'function' ? opts.onDone : () => {};
    let scene0 = C?.variant(id, opts.outcome); // re-staged once the set is built when the city models are in it (GOTR-0089)
    const fail = error => { setTimeout(() => done({ id, skipped: true, error }), 0); return false; };
    if (!scene0) return fail('unknown scene');
    // GOTR-0122 story walks: opts.until ends the film early (the arrival film ends once the Fighter has stepped off the bus and
    // sets off; the player walks on to the gym in the town). Replaces the ?walkPrototype=1 in-film walk (street-walk.js).
    const cut = opts.until > 0 && opts.until < scene0.duration; if (cut) scene0 = { ...scene0, duration: opts.until };
    const bagItem=window.GameDomain?.gear?.find(x=>x.id==='heavy_bag'),price=opts.price??bagItem?.price??90;
    if(window.MarketCore)scene0=window.MarketCore.fill(scene0,price,bagItem?.listPrice);
    if (!e?.renderer || !e.coach?.update || !window.StorySets || !Cast() || !Pose()) return fail('engine not ready');
    if (current) current.finish({ skipped: true, replaced: true });
    if (window.StoryScenes?.playing && window.StoryScenes.playing !== id) window.StoryScenes.stop();
    if (e.fightIQDemo) return fail('busy');
    window.DreamSets?.register(); window.MarketSets?.register(); window.OvernightSets?.register();
    pawsFor(scene0, e, 1); // GOTR-0100 follow-up: the film's paws first in the worker queue, while its set and city models load
    const reduced = opts.reducedMotion ?? !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, w = W[lang()];
    // ---- overlay: bars, subtitle in the bottom bar, Skip
    const d = el('dialog', 'story-scene dream-scene'); d.dir = 'ltr'; d.lang=lang(); d.dataset.kind = 'dream'; if(cut)d.dataset.streetCut='true'; d.dataset.tap = String(!!scene0.tap);
    const host = el('div', 'story-host'), busy = el('div', 'story-busy', '…'), fade = el('div', 'dream-fade'), sub = el('div', 'dream-sub'), name = el('strong', 'dream-name'), text = el('p', 'dream-text'), more = el('span', 'dream-more', '▸'), skip = el('button', 'dream-skip gr-skip', w.skip);
    name.dir=text.dir='auto';
    sub.setAttribute('role', 'status'); sub.setAttribute('aria-live', 'polite'); skip.type = 'button'; more.setAttribute('aria-label', w.next); sub.append(name, text, more);
    // GOTR-0096: the purchase in Otto's Corner is confirmed in the scene: a gold button in the bottom bar, under the line
    const buyBtn = el('button', 'dream-buy', w.buy.replace('{p}', price)); buyBtn.type = 'button'; buyBtn.hidden = true;
    Object.assign(buyBtn.style, { position: 'absolute', insetInlineStart: '50%', transform: 'translateX(-50%)', bottom: 'max(10px, env(safe-area-inset-bottom))', minHeight: '44px', padding: '0 22px', border: '0', borderRadius: '22px', background: 'var(--gr-gold,#f4c152)', color: '#16120a', font: 'inherit', fontSize: '16px', fontWeight: '800', letterSpacing: '.02em', cursor: 'pointer', zIndex: '2', touchAction: 'manipulation' });
    d.append(host, el('div', 'story-vignette'), el('div', 'dream-bar dream-bar-top'), el('div', 'dream-bar dream-bar-bottom'), fade, busy, sub, skip, buyBtn); document.body.append(d);
    const recovery = id === 'dream_opening' && opts.recoverOpeningGraphics === true ? OPENING_RECOVERY[lang()] : null;
    const pausedWords = GRAPHICS_PAUSED[lang()];
    const graphicsNote = el('p', 'dream-context-status', recovery?.[0] || pausedWords[0]);
    const reload = el('button', 'dream-reload', pausedWords[1]);
    reload.type = 'button'; reload.dir = 'auto'; reload.hidden = true;
    graphicsNote.hidden = true; graphicsNote.dir = 'auto'; graphicsNote.setAttribute('role','status'); d.append(graphicsNote, reload);
    const loadWords = FILM_LOAD_RETRY[lang()];
    const loadRecovery = el('div', 'dream-load-recovery'),
      loadNote = el('p', 'dream-load-note', loadWords[0]),
      retryLoad = el('button', 'dream-load-retry', loadWords[1]);
    loadRecovery.hidden = true; loadNote.dir = retryLoad.dir = 'auto'; retryLoad.type = 'button';
    loadNote.setAttribute('role','status'); loadRecovery.append(loadNote, retryLoad); d.append(loadRecovery);
    const paintChapter=window.AdventureOldTown?.mountChapterHeading(d,opts.chapterHeading);
d.tabIndex = -1; try { d.showModal(); } catch { d.setAttribute('open', ''); } d.focus({ preventScroll: true });
    const run = { id, closed: false, t: 0, clock: 0, ack: -1, waiting: false, shot: 0, lineIndex: -1, phase: 'load', mapT: 0, bought: !!opts.owned, buying: false };
    current = run;
    let life = null, proxies = [], castWas = [], shadowWas = null, hi = false, perf = { n: 0, dts: [] }, rlook = null, lookPerf = { n: 0, dts: [] }, sharp = [], sunDir = null;
    let overnightStage = null;
    let finale = null, scenic = null, set = null, scene = null, camera = null, borrowed = [], rigs = {}, stageMove = null, oldFit = null, blobs = [], floorBag = null, map = null, mapScene = null, mapCam = null, lineKey = '', lineAt = 0, ended = false, props = null, gymBagBase = null;
    let ottoVisual = null, ottoWasDrawn = false, ratioWas = null;
    let rourkeVisual = null;
    const canvas = e.renderer.domElement, lostContext = () => e.renderer.getContext?.()?.isContextLost?.() === true;
    let waitOnGraphics = null, endTimer = null, firstFrameAfterRestore = false;
    let reloadRequested = false;
    function syncGraphicsControls() {
      const paused = !!run.graphicsLost, general = paused && !recovery, focused = document.activeElement;
      skip.disabled = general;
      skip.hidden = general;
      reload.hidden = !general;
      reload.disabled = !general || run.buying || reloadRequested;
      loadRecovery.hidden = paused || !run.loadFailed;
      d.toggleAttribute('data-load-failed', !!run.loadFailed);
      buyBtn.disabled = paused || run.buying;
      const note = recovery?.[0] || pausedWords[run.buying ? 2 : 0];
      if (graphicsNote.textContent !== note) graphicsNote.textContent = note;
      if (recovery) skip.textContent = paused ? recovery[1] : w.skip;
      if (general && focused === skip && !reload.disabled) reload.focus({preventScroll:true});
      if (!paused && focused === reload) skip.focus({preventScroll:true});
    }
    function setGraphicsPaused(paused) {
      run.graphicsLost = paused;
      graphicsNote.hidden = !paused;
      d.toggleAttribute('data-graphics-lost', paused);
      syncGraphicsControls();
      if (paused && endTimer !== null) { clearTimeout(endTimer); endTimer = null; ended = false; }
    }
    reload.addEventListener('pointerdown', ev => ev.stopPropagation());
    reload.addEventListener('click', ev => {
      ev.stopPropagation();
      if (run.closed || recovery || run.buying || reloadRequested || !run.graphicsLost) return;
      // Do not call onDone/Skip here. The reload uses only transactions that
      // already reached the save, never an inferred purchase or story result.
      reloadRequested = true; syncGraphicsControls();
      window.location.reload();
    });
    function onGraphicsLost(ev) { ev.preventDefault(); if (!run.closed) setGraphicsPaused(true); }
    function onGraphicsRestored() {
      if (run.closed || !run.graphicsLost || lostContext()) return;
      firstFrameAfterRestore = true;
      // The GPU environment target isn't an uploaded image; rebuild at the
      // same quality that was active before the context went away.
      if (rlook?.isHigh) {
        try { rlook.high(false); rlook.high(true); } catch (error) { console.warn('restore film lighting', error); }
      }
      if (lostContext()) return;
      setGraphicsPaused(false);
      waitOnGraphics?.(); waitOnGraphics = null;
    }
    canvas.addEventListener('webglcontextlost', onGraphicsLost);
    canvas.addEventListener('webglcontextrestored', onGraphicsRestored);
    if (lostContext()) setGraphicsPaused(true);

    function releaseOtto() {
      try { ottoVisual?.detach(); } catch (x) { console.warn('otto art cleanup', x); }
      ottoVisual = null; ottoWasDrawn = false;
    }
    function resetOtto() {
      try { ottoVisual?.reset(); } catch (x) { console.warn('otto art reset', x); releaseOtto(); }
      ottoWasDrawn = false;
    }
    const look = V(), turn = new Map(), jacketAt = {}, cullFr = new THREE.Frustum(), cullVP = new THREE.Matrix4(), cullS = new THREE.Sphere(); // the time of each actor's jacket-off key (Fang, GOTR-0096)
    for (const [k, a] of Object.entries(scene0.actors || {})) { const j = a.keys.find(q => q.act === 'jacketoff'); if (j) jacketAt[k] = j.t; }
    const finish = (result = {}) => {
      if (run.closed) return; run.closed = true; if (current === run) current = null;
      // Arm a fresh bus handoff before retiring the film's GPU resources.
      // This is a recovery token, not a completed story-save transaction.
      if(recovery&&!result.replaced&&!result.devSilent&&!result.error)window.gotrBoot?.checkpoint?.('arrival');
      try { cleanup(); } catch (x) { console.warn('dream', x); } window.StoryCast?.trim?.();
      d.close?.(); d.remove(); window.removeEventListener('keydown', onKey);
      if(!result.devSilent)done({ id, skipped: false, ...(scene0.outcome ? { outcome: scene0.outcome } : {}), ...(scene0.buy ? { bought: run.bought } : {}), ...result });
    };
    run.finish = finish; window.AdventureOldTown?.mountDevSceneSkip(d,id,()=>!run.buying&&!run.graphicsLost&&!lostContext()&&!run.loadFailed);
    const filmSurfaceActors = new Map();
    function cleanup() {
      if (e.fightIQDemo === run || (run.hold && e.fightIQDemo === run.hold)) e.fightIQDemo = null;
      canvas.removeEventListener('webglcontextlost', onGraphicsLost);
      canvas.removeEventListener('webglcontextrestored', onGraphicsRestored);
      if(endTimer !== null){clearTimeout(endTimer);endTimer=null;}
      waitOnGraphics?.(); waitOnGraphics = null;

      releaseOtto();
      rourkeVisual?.dispose(); rourkeVisual = null;
      finale?.dispose?.(); finale = null;
      scenic?.dispose(); scenic = null;
      props?.dispose(); props = null;
      try { life?.dispose(); } catch { /* gone */ } life = null; for (const p of proxies) p.userData.dispose(); proxies = []; for (const [o, v, r] of castWas) { o.castShadow = v; o.receiveShadow = r; } castWas = [];
      if (shadowWas) { Object.assign(e.renderer.shadowMap, shadowWas); shadowWas = null; }
      for (const c of Object.values(rigs)) { Cast().bag(c, 'off'); Cast().outfit(c, 'kit'); if (c.castFight) Cast().market?.wear(c, 'jacket'); Cast().talk(c, 0); Pose().reset(c); c.root.position.y = 0; }
      for (const [c, saved] of filmSurfaceActors) {
        saved.api.off(c); c.update = saved.update;
        for (const [key, had, value] of saved.props) { if (had) c[key] = value; else delete c[key]; }
      }
      filmSurfaceActors.clear();
      for (const b of borrowed) giveBack(b); borrowed = [];
      for (const b of blobs) scene?.remove(b.mesh); if (blobs.length) { blobs[0].mesh.geometry.dispose(); blobs[0].mesh.material.map.dispose(); blobs[0].mesh.material.dispose(); } blobs = [];
      if (floorBag) { scene?.remove(floorBag); floorBag.geometry.dispose(); floorBag = null; }
      try { map?.dispose(); } catch { /* already gone */ } map = null; mapScene = null;
      try { rlook?.dispose(); } catch (x) { console.warn('render look', x); } rlook = null;
      overnightStage?.dispose(); overnightStage = null;
      set?.dispose(); set = null;
      if (ratioWas) { e.renderer.setPixelRatio(ratioWas); ratioWas = null; }
      if (stageMove) { stageMove.placeholder.replaceWith(stageMove.stage); stageMove.stage.classList.remove('game-preview-live', 'story-live'); stageMove.stage.style.pointerEvents = stageMove.pe; stageMove = null; window.dispatchEvent(new Event('resize')); }
      if (oldFit) { e.fitCameraToModel = oldFit; oldFit = null; }
      e.lastPoseStamp = null; e.lastRenderStamp = null;
    }
    // ---- input: Skip always; tap / Space / Enter = next line in a conversation
    const skipNow = () => {
      if (run.closed) return;
      if (id === 'dream_opening' && run.phase !== 'load' && run.t < scene0.duration - 1.3 && !run.skipping) { run.skipping = true; run.phase = 'play'; fade.style.opacity = '0'; run.t = scene0.duration - 1.2; for (const c of Object.values(rigs)) Pose().reset(c); } else finish({ skipped: true }); };
    const advance = () => {
      if (run.graphicsLost || lostContext() || !scene0.tap || run.phase !== 'play') return; const i = run.lineIndex; if (i < 0 || i <= run.ack || !scene0.lines[i].hold) return;
      run.ack = i; run.waiting = false;
      const next = scene0.lines[i + 1];
      // Gym films stage action after the closing subtitle. Other conversation films retain their existing tap-to-close behavior.
      if (!scene0.playDialogueGaps && (next || !scene0.playTailAfterDialogue)) run.t = Math.max(run.t, next ? next.t : scene0.duration);
    };
    const onKey = ev => { if (ev.key === 'Escape') { ev.preventDefault(); if(!run.buying&&!run.graphicsLost&&!lostContext())finish({ skipped: true }); } else if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); advance(); } };
    window.addEventListener('keydown', onKey);
    d.addEventListener('cancel', ev => { ev.preventDefault(); if(!run.buying&&!run.graphicsLost&&!lostContext())finish({ skipped: true }); });
    skip.addEventListener('click', ev => {
      ev.stopPropagation();
      if(run.closed||run.buying)return;
      if(run.graphicsLost||lostContext()){
        if(recovery&&run.graphicsLost)finish({skipped:true,reloadArrival:true});
        return;
      }
      skipNow();
    }); skip.addEventListener('pointerdown', ev => ev.stopPropagation());
    d.addEventListener('pointerdown', advance);
    buyBtn.addEventListener('pointerdown', ev => ev.stopPropagation());
    buyBtn.addEventListener('click', async ev => {
      ev.stopPropagation(); if (run.closed || run.graphicsLost || lostContext() || run.bought || run.buying) return; run.buying = true; syncGraphicsControls();
      let ok = false; try { ok = typeof opts.onBuy === 'function' ? !!(await opts.onBuy()) : true; } catch (x) { console.warn('dream buy', x); }
      run.buying = false; if(run.closed)return; buyBtn.hidden = true; syncGraphicsControls();
      if (ok) { run.bought = true; run.ack = Math.max(run.ack, scene0.lines.reduce((n, q, i) => q.t <= scene0.buy.t ? i : n, -1)); } else finish({ skipped: true, bought: false });
    });

    let loadingAssets = false;
    retryLoad.addEventListener('pointerdown', ev => ev.stopPropagation());
    retryLoad.addEventListener('click', ev => {
      ev.stopPropagation();
      if(!run.graphicsLost && run.loadFailed){d.focus({preventScroll:true});prepareScene();}
    });
    function prepareScene(){
      if(run.closed || loadingAssets) return;
      loadingAssets = true; if (!e.fightIQDemo) e.fightIQDemo = run.hold = { frame() { } }; // the gym behind the loading cover is not drawn
      run.loadFailed = false; busy.hidden = false; syncGraphicsControls();
      // Street and market films keep generated scenery for assets that fail or miss the load deadline.
      const city = window.CityAssets;
      let cityWait = null;
      if (city && scene0.set === 'dream_street') cityWait = city.ready();
      if (city && scene0.set === 'dream_market') cityWait = city.ready(undefined, ['hazelStall', 'tree', 'props', 'marketProps']);
      if (city && scene0.set === 'dream_shop') cityWait = city.ready(undefined, ['props', 'marketProps']); // Blender street props (lamps, bins, planters), Otto's shop (market-props.py)
      if (city && /^dream_gym/.test(scene0.set)) cityWait = city.ready(undefined, ['gymProps']); // Blender gym props (gym-props.py)
      if (city && scene0.set === 'dream_docks') cityWait = city.ready(undefined, ['dockProps']); // the hangar's crates, drums, ropes (dock-props.py; arena-sets.js reads the cache)
      if (cityWait) cityWait = cityWait.catch(() => null);
      // What the NEXT film needs is fetched and parsed now, while this one loads (at most the same 5 s, in parallel): a model or
      // Fang's head arriving in the middle of a film froze it while the file was parsed (owner 2026-11-25, PC). The morning in the
      // gym leads straight into the market (street props, Hazel's stall, Fang's authored head); a gym film into fight night (ringside props).
      const nextWait = !city ? null : id === 'dream_apology' ? city.ready(undefined, MARKET_MODELS) : /^dream_gym/.test(scene0.set) ? city.ready(undefined, ['ringProps']) : null;
      // the authored heads (cast-market.js: Fang, Mrs. Hazel): waited for (at most 5 s) when they are in the film or in the next one
      const heads = headIds(scene0, id), headWait = heads.length ? Promise.all(heads.map(r => window.StoryCast.market.heads[r].ready(5000))).catch(() => null) : null;
      const rourkeArt = id === "dream_docks" || /^ch2_/.test(id) && Object.values(scene0.actors || {}).some(a => a.rig === 'rourke') ? window.RourkeDocksVisual?.ready() : null;
      // Use only characters in the current Market film, never the next-film head preload.
      const actualRigs = new Set(Object.values(scene0.actors || {}).map(a => a.rig));
      const surfaces = scene0.set !== 'dream_market' && !/^ch2_/.test(id) ? [] : [['hazel', window.HazelModel], ['fang', window.FangModel]].filter(([rig, api]) => api && actualRigs.has(rig));
      const surfaceWait = Promise.all(surfaces.map(async ([, api]) => {
        try { await api.ready(8000); } catch (_) { /* stock cut remains available */ }
      })).then(async () => {
        // The network deadline stays the same. If both files have arrived but
        // a parser is still finishing, give that work one short bounded grace period.
        const bytesArrived = api => {
          try {
            if (!api.url) return false;
            return performance.getEntriesByName(new URL(api.url, document.baseURI).href, 'resource')
              .some(e => e.responseEnd > 0 && (!e.responseStatus || (e.responseStatus >= 200 && e.responseStatus < 400)));
          } catch (_) { return false; }
        };
        if (!run.closed && id === 'dream_market_robbery' && surfaces.length === 2 &&
            surfaces.every(([, api]) => api.state() === 'ready' || (api.state() === 'loading' && bytesArrived(api)))) {
          await Promise.all(surfaces.filter(([, api]) => api.state() === 'loading').map(async ([, api]) => {
            try { await api.ready(4000); } catch (_) { /* use the stock cut below */ }
          }));
        }
        return new Map(surfaces.filter(([, api]) => api.state() === 'ready'));
      });
      const mapWait = window.StorySets.ready();
      Promise.all([mapWait, cityWait, headWait, nextWait && nextWait.catch(() => null), rourkeArt, surfaceWait]).then(([, city, , , art, readySurfaces]) => new Promise(r => requestAnimationFrame(() => r([city, art, readySurfaces, surfaces])))).then(mountScene).catch(x => {
        if(x?.code === 'STORY_MAP_LOAD'){
          Promise.resolve(rourkeArt).then(art=>{
            // A retry or a replacement of the same film may already own the shared pending art.
            if(!(current?.id===id&&!current.loadFailed))window.RourkeDocksVisual?.releaseUnused(art);
          },()=>{});
          if(run.closed)return;
          loadingAssets = false;
          run.loadFailed = true; busy.hidden = true; syncGraphicsControls();
          if (!run.graphicsLost && document.activeElement === d) retryLoad.focus({preventScroll:true});
          return;
        }
        console.warn('dream', x); finish({ skipped: true, error: String(x?.message || x) });
      });
    }
    const mountScene = async ([city, art, readySurfaces, surfaces]) => {
      // The cast (and the Fighter's street clothes) are built before the scene, a slice at a time: the loading dots keep moving.
      if (!run.closed) try { await Cast().prepare?.(Object.values(scene0.actors || {}).map(a => a.rig), e, { alive: () => !run.closed, street: scene0.outfit?.fighter === 'street' ? e.coach : null }); } catch (x) { console.warn('cast ahead', x); }
      if (!run.closed && (run.graphicsLost || lostContext())) {
        setGraphicsPaused(true);
        await new Promise(resolve => { waitOnGraphics = resolve; });
      }
      if (run.closed) { window.RourkeDocksVisual?.releaseUnused(art); return; }
      // The film also waits for the set and graphics. Choose the cast using its state
      // at mount, not an earlier soft load deadline; never swap the cut during playback.
      for (const [rig, api] of surfaces) {
        if (api.state() === 'ready') readySurfaces.set(rig, api);
        else readySurfaces.delete(rig);
      }
      // A timed-out cast request must not change the cast or choreography halfway through playback.
      if (id === 'dream_market_robbery' && (!readySurfaces.has('fang') || !readySurfaces.has('hazel')) && window.MarketCore?.stockRobbery) {
        readySurfaces.clear();
        scene0 = window.MarketCore.stockRobbery;
        if (cut && opts.until < scene0.duration) scene0 = { ...scene0, duration: opts.until };
        for (const k of Object.keys(jacketAt)) delete jacketAt[k];
        for (const [k, actor] of Object.entries(scene0.actors)) { const j = actor.keys.find(q => q.act === 'jacketoff'); if (j) jacketAt[k] = j.t; }
      }
      if (id === 'dream_market_reward' && !readySurfaces.has('hazel') && window.MarketCore?.stockRewardCamera) scene0 = { ...scene0, camera: window.MarketCore.stockRewardCamera };
      // Reuse street clothing only at real film entry, as in live .43.
      if (scene0.outfit?.fighter === 'street') Cast().streetWear?.prewarm(e.coach);
      scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(36, 1, .1, 260);
      const street = scene0.set === 'dream_street' && !!e.renderer.shadowMap; const kind = run.kind = street ? 'street' : 'look', wasLow = quality === 'auto' && autoLow[kind]; hi = street && quality !== 'low' && !wasLow; if (wasLow) run.quality = 'low (auto)';
      if (street) { const sm = e.renderer.shadowMap; shadowWas = { enabled: sm.enabled, type: sm.type, autoUpdate: sm.autoUpdate }; sm.enabled = hi; if (hi) sm.type = THREE.PCFSoftShadowMap; }
      const BB = window.BagBreak, force0 = BB?.force; if (scene0.gymBag && BB) BB.force = scene0.gymBag; // beat 5: the old bag lies on the floor
      const S = window.Slices, breathe = async () => { await S?.rest(); return run.closed; }; // the dots move between the pieces of the scene
      try {
        const Sets = window.StorySets, setup = { renderer: e.renderer, shadows: !!e.renderer.shadowMap?.enabled, city, openingBus:id==='dream_opening', docksWrap:id==='dream_docks_after'&&scene0.outcome==='win', lang:lang() };
        const made = S && Sets.steps ? await S.run(Sets.steps(scene0.set, scene, setup), { alive: () => !run.closed }) : Sets.build(scene0.set, scene, setup);
        if (run.closed) { made?.dispose(); return; } set = made;
      } finally { if (scene0.gymBag && BB) BB.force = force0; }
      if (street && hi && set.sun) { set.sun.shadow.mapSize.set(2048, 2048); set.sun.shadow.radius = 3; set.sun.shadow.camera.layers.enable(window.StreetLife?.SHADOW_LAYER ?? 1); }
      if (set.objects.city?.bus && C.withCity) scene0 = C.withCity(scene0);
      if (scene0.gymStrikes && set.objects.oldBag?.state === 'new') gymBagBase = set.objects.oldBag.sample;
      if (scene0.set === 'dream_gym') tuneInterior(scene0.evening); else if (set.objects.tune) set.objects.tune(scene, set); else if (scene.fog) { scene.fog.near = 34; scene.fog.far = 210; } // the towers
      set.objects.crowdCheer?.(scene0.outcome === 'win' ? 1.3 : scene0.outcome === 'loss' ? .12 : .45); // the Docks crew: a win roars, a loss goes quiet down the street stay readable through the haze
      overnightStage = window.OvernightSets?.mount(scene0, set);
      if (await breathe()) return;
      for (const [key, a] of Object.entries(scene0.actors)) {
        if (a.rig === 'docks_stranger') { scenic = window.DocksSets?.stranger?.(scene, key); continue; }
        const c = a.rig === 'fighter' ? e.coach : Cast().rig(a.rig, e); if (!c) throw Error('rig ' + a.rig);
        borrowed.push(borrow(c)); scene.add(c.root); c.root.visible = true; c.root.rotation.set(0, 0, 0); { const k = c.castScale || 1; c.root.scale.set(-k, k, k); c.sizeTo?.(k); } c.maneInitialized = false; rigs[key] = c; // always the mirrored root (GOTR-0074): a rig taken out of a bout has scale 1 inside the mirrored ring cast and would tear (GOTR-0085) Pose().reset(c);
        const surface = readySurfaces.get(a.rig);
        if (surface && surface.state() === 'ready') {
          const update = c.update, props = ['castReach', 'castProp', 'filmMove'].map(key => [key, Object.hasOwn(c, key), c[key]]);
          surface.attach(c);
          if (c.hazelModel || c.fangModel) filmSurfaceActors.set(c, { api: surface, update, props });
        }
        if (scene0.outfit?.[key]) Cast().outfit(c, scene0.outfit[key]);
        if (c.castFight) Cast().market?.wear(c, 'jacket'); // Fang starts in his jacket
      }
      if (art) {
        try { rourkeVisual = window.RourkeDocksVisual.attach(art, rigs.hook || rigs.rourke, scene); }
        catch (x) { console.warn('Rourke art unavailable; keeping stock rig', x); }
        if (!rourkeVisual) window.RourkeDocksVisual.releaseUnused(art);
      }
      // Otto's alternate artwork is default only where the owner reviewed it.
      if (rigs.otto && (id === 'dream_otto_shop' || id === 'dream_market_reward' || /^ch2_/.test(id))) {
        try { ottoVisual = window.OttoCivilian?.attach(id, 'otto', rigs.otto); }
        catch (x) { console.warn('otto art unavailable; keeping stock rig', x); }
      }
      if (scene0.finaleStage) finale = window.ChapterFinaleStage?.create({scene, rigs, set, def:scene0, kind:scene0.finaleStage});
      if (scene0.carry && window.MarketProps) props = window.MarketProps.create({ scene, set, rigs, carry: scene0.carry });
      if (await breathe()) return;
      if (street && window.StreetLife) { // GOTR-0097: a living street; the characters cast their sun shadow through a light stand-in
        // (fuller than the body, so the body does not receive shadows while it is used: it would shade itself)
        const track = []; for (let tt = 0; tt <= scene0.duration; tt += .1) { const f = C.sample(scene0, tt).actors.fighter; if (f && f.act !== 'off') track.push([tt, f.x, f.z]); }
        try { life = window.StreetLife.build(scene, { level: hi ? 2 : 1, track }); } catch (x) { console.warn('street life', x); life = null; }
        if (hi) for (const c of Object.values(rigs)) { c.root.traverse(o => { if (o.isMesh) { castWas.push([o, o.castShadow, o.receiveShadow]); o.castShadow = false; o.receiveShadow = false; } }); try { proxies.push(window.StreetLife.shadowProxy(c)); } catch (x) { console.warn('shadow stand-in', x); } }
      }
      if (scene0.bag) { floorBag = Cast().duffel(); floorBag.visible = false; floorBag.castShadow = true; scene.add(floorBag); }
      // soft contact shadow under every character (and the bag): long toward the side away from the sun
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d'), gr = g2.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(18,13,9,.95)'); gr.addColorStop(.45, 'rgba(18,13,9,.6)'); gr.addColorStop(1, 'rgba(18,13,9,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
      const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: e.renderer.shadowMap?.enabled ? .34 : .6, toneMapped: false });
      for (const c of [...Object.values(rigs), ...(scenic ? [scenic] : []), ...(floorBag ? [{ root: floorBag, small: true }] : [])]) { const mesh = new THREE.Mesh(blobGeo, blobMat); mesh.renderOrder = 1; scene.add(mesh); blobs.push({ mesh, c }); }
      if (await breathe()) return;
      const stage = e.stage || document.getElementById('stageContainer');
      if (stage) { const placeholder = document.createComment('dream stage'); stage.before(placeholder); stageMove = { stage, placeholder, pe: stage.style.pointerEvents }; stage.style.pointerEvents = 'none'; host.append(stage); stage.classList.add('game-preview-live', 'story-live'); }
      oldFit = e.fitCameraToModel; e.fitCameraToModel = () => {};
      // Big high-density screens (owner 2026-11-25, PC): a full-screen film draws at most FILM_PIXELS device pixels (1080p at 120 %);
      // 1080p and smaller screens at 100 % keep their full resolution. Restored when the film ends.
      { const r0 = e.renderer.getPixelRatio(), cap = Math.min(quality === 'auto' ? filmRatio : Infinity, Math.max(1, Math.sqrt(FILM_PIXELS / Math.max(1, innerWidth * innerHeight)))); if (r0 > cap + .01) { ratioWas = r0; e.renderer.setPixelRatio(cap); } }
      // Render realism (2026-11-22): image-based light for the place (render-look.js); 'low' keeps the plain lights
      const lookId = LOOK_OF[scene0.set] === 'gym' && scene0.evening ? 'gym_evening' : LOOK_OF[scene0.set];
      let fx = 0, fz = 0, fn = 0; try { for (const a of Object.values(C.sample(scene0, Math.min(2, scene0.duration)).actors || {})) if (a && a.act !== 'off' && Number.isFinite(a.x)) { fx += a.x; fz += a.z; fn++; } } catch { /* no actors */ }
      const ld = lookId && window.RenderLook?.LOOKS?.[lookId]?.sunDir; // indoors the sun comes through the windows (every tier: no cost)
      if (ld && set.sun) { sunDir = V(...ld).normalize(); set.sun.position.copy(set.sun.target.position).addScaledVector(sunDir, 40); }
      if (lookId && window.RenderLook) try { rlook = window.RenderLook.attach(scene, e.renderer, { look: lookId, high: quality !== 'low' && !wasLow, sun: set.sun, focus: fn ? [fx / fn, fz / fn] : null }); } catch (x) { console.warn('render look', x); rlook = null; }
      run.look = rlook; // QA: run.look.high(bool)
      // warm-up from the first shot (see warmUp): the shoulder bag is built now too, not in the first frame that shows it
      if (scene0.bag && rigs.fighter) { Cast().bag(rigs.fighter, 'shoulder'); Cast().bag(rigs.fighter, 'off'); }
      try { const s0 = C.sample(scene0, 0); camera.position.fromArray(s0.camera.pos); camera.lookAt(look.fromArray(s0.camera.look)); camera.updateMatrixWorld(); set.focus?.(look.x, look.z); } catch { /* the default camera */ }
      // the film's programs and pictures one at a time while the dots move, then everything drawn once
      if (S && !run.closed) try { const on = { alive: () => !run.closed && !run.graphicsLost }; await S.rest(); await S.run(S.shaders(e.renderer, scene, camera), on); await S.run(S.textures(e.renderer, scene), on); } catch (x) { console.warn('film warm-up', x); }
      if (run.closed) return;
      run.warm = Math.round(warmUp(e.renderer, scene, camera));
      run.frame = frame; e.fightIQDemo = run; busy.remove(); window.dispatchEvent(new Event('resize'));
      if (scene0.intro === 'map' && !opts.noMap && !reduced) startMap(); else run.phase = 'play';
    };
    prepareScene();

    /** Indoors: softer sun through the windows, more bounce, no sky fog. */
    function tuneInterior(evening) {
      scene.fog = null; scene.background = new THREE.Color('#2a2420').convertSRGBToLinear();
      set.group.traverse(o => { if (o.isHemisphereLight) { o.intensity = evening ? .5 : .78; o.color.set(evening ? 0xffd9b0 : 0xfff1dc); o.groundColor.set(evening ? 0x5a4434 : 0x9a7a5c); } else if (o.isAmbientLight) o.intensity = evening ? .12 : .2; });
      if (set.sun) { set.sun.intensity = evening ? .55 : 1.25; set.sun.color.set(evening ? 0x8fa6ff : 0xffe6c2); }
      if (evening) { // fight night (docks-core.js beat 12): dusk blue at the windows, warm light over the ring and the people
        set.group.traverse(o => { if (o.name === 'glow' && o.geometry?.attributes?.color) { const c = o.geometry.attributes.color; for (let i = 0; i < c.count; i++) { const r = c.getX(i), g = c.getY(i), b = c.getZ(i); if (b > .85 && r > .8 && g > .85 && b >= r) c.setXYZ(i, r * .28, g * .34, b * .55); } c.needsUpdate = true; } });
        const ring = new THREE.SpotLight(0xffd9a6, 2.6, 12, .62, .5, 1.3); ring.position.set(-4.6, 4.9, -2.6); ring.target.position.set(-4.6, .9, -3.3); ring.name = 'fight night: ring light';
        const hall = new THREE.PointLight(0xffc98a, .9, 14, 1.6); hall.position.set(-1, 3.4, 1.8); hall.name = 'fight night: hall light';
        set.group.add(ring, ring.target, hall);
      }
    }
    /** The dive: the city map from high above, falling toward Old Town; a bright haze hides the change to the street. */
    function startMap() {
      try {
        const GM = window.GlorylandMap; mapScene = new THREE.Scene(); mapCam = new THREE.PerspectiveCamera(30, 1, 2, 1600);
        map = GM.build(mapScene, { time: 'morning', renderer: e.renderer, quality: 'low' });
        const p = map.places.find(q => q.id === 'oldtown') || map.places[0]; run.mapTo = { x: p.focus.x, z: p.focus.z }; run.mapT = 0;
        mapCam.position.set(34 + Math.sin(.24) * Math.cos(.9) * 250, Math.sin(.9) * 250, -14 + Math.cos(.24) * Math.cos(.9) * 250); mapCam.lookAt(34, 0, -14); mapCam.updateMatrixWorld();
        run.warmMap = Math.round(warmUp(e.renderer, mapScene, mapCam)); // the dive has no first-use freezes either
        run.phase = 'map';
      } catch (x) { console.warn('dream map', x); try { map?.dispose(); } catch { /* ignore */ } map = null; run.phase = 'play'; }
    }
    const MAP_T = 3.4;
    function mapFrame(dt) {
      run.mapT += dt; const k = smooth(run.mapT / MAP_T), kk = k * k, to = run.mapTo, x = 34 + (to.x - 34) * k, z = -14 + (to.z + 14) * k, dist = 250 * Math.pow(12 / 250, kk), pitch = .9 + .38 * kk, yaw = .24 - .5 * k; // GOTR-0089: steepens as it falls, so it ends above the street, never inside a roof
      const size = e.renderer.getSize(size2); mapCam.aspect = size.x / Math.max(1, size.y); mapCam.fov = mapCam.aspect < .9 ? 44 : 30; mapCam.updateProjectionMatrix();
      mapCam.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist); mapCam.lookAt(x, 0, z);
      if (mapScene.fog) { mapScene.fog.near = dist * .85; mapScene.fog.far = dist * 2.6 + 120; }
      try { map.focusShadows?.(x, z, Math.max(26, dist * .62)); map.update(dt, mapCam, e.renderer); } catch { /* cosmetic */ }
      if (e.renderer.shadowMap?.enabled) e.renderer.shadowMap.needsUpdate = true;
      e.renderer.render(mapScene, mapCam);
      fade.style.opacity = String(smooth((run.mapT - (MAP_T - .5)) / .45));
      if (run.mapT >= MAP_T) { run.phase = 'play'; run.fadeIn = .7; try { map.dispose(); } catch { /* ignore */ } map = null; mapScene = null; }
      const info = e.renderer.info.render; lastStats = { phase: 'map', calls: info.calls, triangles: info.triangles };
    }
    function lens(fovKey) {
      const size = e.renderer.getSize(size2), aspect = Math.max(.2, size.x / Math.max(1, size.y));
      let v = Math.min(66, Math.max(36, 2 * Math.atan(.345 / aspect) * 180 / Math.PI)); if (fovKey) v *= fovKey / 36;
      if (camera.aspect !== aspect || Math.abs(camera.fov - v) > .01) { camera.aspect = aspect; camera.fov = v; camera.updateProjectionMatrix(); }
    }
    const size2 = new THREE.Vector2(), headA = V(), headB = V(), headC = V(); // reused every frame (no garbage per frame and actor)
    const headAt = (a, key, out = headA) => out.set(a.x, (a.y || 0) + (key === scenic?.key ? scenic.headHeight : rigs[key]?.character === 'brick' ? 1.86 : 1.9) - (a.drop || 0), a.z);
    function lookFor(a, key, s) {
      const L = a.look; if (!L) return { yaw: 0, pitch: 0 };
      if (!Array.isArray(L) && typeof L === 'object') return L;
      const from = headAt(a, key), to = typeof L === 'string' ? (s.actors[L] ? headAt(s.actors[L], L, headB) : null) : headC.set(L[0], L[1], L[2]); if (!to) return { yaw: 0, pitch: 0 };
      const dx = to.x - from.x, dz = to.z - from.z; let yaw = Math.atan2(dx, dz) - a.ry; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      if (rigs[key]?.root.scale.x < 0) yaw = -yaw; // a mirrored rig turns its head the other way in its own space
      return { yaw, pitch: Math.atan2(to.y - from.y, Math.hypot(dx, dz)) };
    }
    /** A contact of a recorded movement: p may name a carried prop (the hand follows its grip), hold: [from, to] keeps the hand on it. */
    const moveAt = (m, t, k) => { if (!m || (!m.hold && typeof m.p !== 'string')) return m; const p = typeof m.p === 'string' ? props?.point?.(m.p, run.t, k) : m.p; return p ? { ...m, p, t: m.hold ? clamp(t, m.hold[0], m.hold[1]) : m.t } : null; };
    const shown = (keys, t) => { let o = null; for (const q of keys || []) { if (q.t > t) break; if (q.show) o = { ...o, ...q.show }; } return o; }; // props a modelled body shows (key show: { fruit: true })
    function frame(delta) {
      if (run.closed || run.graphicsLost || lostContext()) return;
      if (firstFrameAfterRestore) { firstFrameAfterRestore = false; delta = 0; }
      const elapsed = Math.max(delta || 0, 0), rate = opts.timeScale || 1;
      // The non-interactive bus arrival and Market robbery use elapsed playback
      // time. The old 50 ms cap stretched one second to several seconds on
      // slow devices. Keep pose integrators bounded, and still cap stalls so
      // a backgrounded tab or one expensive frame cannot skip a whole shot.
      const dt = Math.min(elapsed, .05) * rate;
      const wallTimed = (id === 'dream_opening' && cut) || id === 'dream_market_robbery';
      const step = wallTimed ? Math.min(elapsed, .25) * rate : dt;
      run.clock += step;
      paintChapter?.(run.skipping||run.t>2?-1:run.clock);
      if (run.phase === 'map') return mapFrame(step);
      if (run.fadeIn > 0) { run.fadeIn -= step; fade.style.opacity = String(clamp(run.fadeIn / .7)); }
      // the timeline: runs on, except that a conversation waits at each line for a tap
      let limit = scene0.duration; run.waiting = false;
      if (scene0.tap) for (let i = run.ack + 1; i < scene0.lines.length; i++) if (scene0.lines[i].hold) { limit = Math.min(limit, scene0.lines[i].t + C.SETTLE); break; }
      const atBuy = !!scene0.buy && !run.bought && scene0.buy.t <= limit; if (atBuy) limit = scene0.buy.t; // the shop waits for the purchase
      run.t = Math.min(id === 'dream_opening' ? C.advanceOpening(scene0,run.t,step) : run.t+step, limit);
      if (cut && run.t > scene0.duration - .6) fade.style.opacity = String(clamp((run.t - (scene0.duration - .6)) / .6)); // GOTR-0122: the film hands over to the town walk
      if (scene0.tap && run.t >= limit && limit < scene0.duration && !atBuy) run.waiting = true;
      // Chapter 2: a line that was there long enough to be read goes on by itself; a tap only makes it faster (owner, Dec 25: nothing to press between film and game)
      if (!run.waiting || !/^ch2_/.test(id)) run.waited = 0; else { run.waited = (run.waited || 0) + dt; const words = (scene0.lines[run.lineIndex]?.text[lang()] || scene0.lines[run.lineIndex]?.text.en || '').length; if (run.waited > .9 + words * .032) { run.waited = 0; advance(); } }
      buyBtn.hidden = !(atBuy && run.t >= limit && !run.closed); sub.style.paddingBottom = buyBtn.hidden ? '' : '52px'; // the line sits above the Buy button
      const s = C.sample(scene0, run.t);
      overnightStage?.frame(s.props.lighting?.[0] ?? 0, s.t);
      if (overnightStage && rigs.fighter) {
        const fit = s.t >= scene0.overnightKitAt ? 'kit' : 'street';
        if (overnightStage.fighterFit !== fit) { Cast().outfit(rigs.fighter, fit); overnightStage.fighterFit = fit; }
      }
      run.shot = s.camera.shot; run.lineIndex = s.lineIndex;
      // lines
      const l = s.line, key = l ? s.lineIndex + '|' + lang() : '';
      if (key !== lineKey) { d.lang=lang(); lineKey = key; lineAt = run.clock; sub.dataset.who = l ? l.who : ''; name.dir = 'auto'; name.textContent = l ? speaker(l.who) : ''; text.textContent = l ? l.text[lang()] || l.text.en : ''; sub.classList.remove('in'); if (l) { void sub.offsetWidth; sub.classList.add('in'); } }
      sub.dataset.wait = String(run.waiting);
      const talking = l && run.clock - lineAt < Math.min(3, .6 + (l.text[lang()] || l.text.en).length * .055) ? l.who : null;
      scenic?.frame(s.actors[scenic.key], s.actors, talking === scenic.key, dt, run.clock);
      // actors
      let ottoState = null;
      finale?.before?.(run.t);
      for (const [k, a] of Object.entries(s.actors)) {
        const c = rigs[k]; if (!c) continue; c.root.visible = a.act !== 'off'; if (!c.root.visible) continue;
        if (filmSurfaceActors.has(c)) {
          c.castReach = null; c.castProp = shown(scene0.actors[k]?.keys, run.t);
          c.filmMove = typeof a.act === 'string' && a.act.startsWith('move:') ? { name: a.act.slice(5), t: a.actT, at: moveAt(scene0.moveAt?.[a.act], a.actT, k) } : a.act === 'jacketoff' && k === 'fang' ? window.MarketCore?.jacketMove?.(a.actT) || null : null; // recorded movements (fang-model.js)
        }
        // turn in place: the body comes round over a few steps of time instead of snapping to the new direction
        let ry = a.ry; const prev = turn.get(c); if (prev != null && dt > 0) { let d = a.ry - prev; d = Math.atan2(Math.sin(d), Math.cos(d)); ry = prev + d * (1 - Math.exp(-dt * (a.walking ? 9 : 5))); } turn.set(c, ry);
        c.root.position.set(a.x, a.y || 0, a.z); c.root.rotation.set(0, ry, 0); c.root.updateMatrixWorld(true);
        const gym = scene0.gymHanging && window.GymReturnCore;
        const lionBag = gym && rigs.fighter?.species === 'lion';
        const fitHands = gym && (lionBag ? gym.handTargets : gym.legacyHandTargets)(run.t, k, s.actors);
        const fitReach = fitHands?.length ? Object.fromEntries(fitHands.map(h => {
          const side = h.side;
          if (!lionBag) return [side, { at: rig => rig.root.worldToLocal(V(...h.at)).toArray(), w:h.w,
            pole: [side === 'L' ? -.82 : .82,-.47,-.12], palm: [side === 'L' ? 1 : -1,.12,0], turn: .62, paw:'grip' }];
          const target = {w:h.w,pole:h.pole,turn:.85,paw:'open',rest:true};
          target.at = rig => {
            const shoulder = h.dynamic ? rig.joints['arm'+side].getWorldPosition(V()).toArray() : null;
            const {point,normal} = window.GymReturnCore.support(h,shoulder);
            target.palm = new THREE.Vector3(...normal).applyAxisAngle(new THREE.Vector3(0,1,0),-ry).multiply(rig.root.scale).toArray();
            const grip = rig.root.worldToLocal(new THREE.Vector3(...point));
            if (h.approach < 1) {
              const v = h.approach, arc = Math.sin(Math.PI*v);
              grip.lerp(V(-.36,1.10,-.24),1-v).add(V(-.10*arc,-.045*arc,-.10*arc));
            }
            return grip.toArray();
          };
          return [side,target];
        })) : null;
        const gymPunch = scene0.gymStrikes && window.GymReturnCore?.punch(k, run.t);
        if (gymPunch) {
          c.update(gymPunch.phase * 1.22, gymPunch.move, 'one_two', { simulationTime: run.clock, keepFaceClear: true, guardCover: 1, power: 1.15, recoil: 0, advance: 0, contactDrive: 0 });
          Pose().reset(c);
        } else if (a.act === 'box' || a.act === 'guard') {
          let u = (run.clock % BOX_T), move = 'guard', ph = 0; if (a.act === 'box') for (const [m, dur] of BOX) { if (u < dur) { move = m; ph = u / dur; break; } u -= dur; }
          if (move === 'guard') c.update(run.clock, 'guard', 'one_two', { simulationTime: run.clock, keepFaceClear: true, guardCover: 1 }); else c.update(ph * 1.22, move, 'one_two', { simulationTime: run.clock, keepFaceClear: true, guardCover: 1, power: 1.15, recoil: 0, advance: 0, contactDrive: 0 });
          Pose().reset(c);
        } else if (a.act !== 'jacketoff' && c.castFight && jacketAt[k] != null && Cast().market) { // before / after Fang's jacket beat, whatever the playback jumped over
          const J = filmSurfaceActors.has(c) ? window.MarketCore?.JACKET_T || 2.2 : 2.2; if (run.t >= jacketAt[k] + J) { if (c.castWear !== 'fight' || !c.castJacketGround?.visible) Cast().market.jacketOff(c, 1); } else if (run.t < jacketAt[k] && c.castWear !== 'jacket') Cast().market.wear(c, 'jacket');
          Pose().civil(c, { t: run.clock, dt, plant: !!scene0.plant, dist: a.dist, walk: a.walking ? 1 : 0, arms: a.arms || {}, reach: finale?.reach?.(k,run.t) ?? props?.reach(k, run.t), look: lookFor(a, k, s), lean: a.lean || 0, drop: a.drop || 0, talk: talking === k ? 1 : 0, listen: talking && talking !== k ? 1 : 0, nod: 0 });
        } else if (a.act === 'jacketoff' && Cast().market?.jacketOff) {
          const u = clamp(a.actT / (filmSurfaceActors.has(c) ? window.MarketCore?.JACKET_T || 2.2 : 2.2)), p = Cast().market.jacketOff(c, u) || {}; // Fang, before the street fight
          Pose().civil(c, { t: run.clock, dt, plant: !!scene0.plant, dist: a.dist, walk: 0, arms: p.arms || {}, look: p.look || lookFor(a, k, s), lean: p.lean || 0, talk: talking === k ? 1 : 0, listen: talking && talking !== k ? 1 : 0, nod: 0 });
        } else {
          const tired = a.act === 'tired';
          const state = { t: run.clock, dt, plant: !!scene0.plant, dist: a.dist, ground: scene0.ground ? (gx, gz) => C.groundAt(scene0, gx, gz, run.t) : null, walk: a.walking ? 1 : 0, arms: a.arms || {}, reach: finale?.reach?.(k,run.t) ?? props?.reach(k, run.t), look: lookFor(a, k, s), lean: (a.lean || 0) + (tired ? .03 * Math.sin(run.clock * 3.4) : 0), drop: a.drop || 0, talk: talking === k ? 1 : 0, listen: talking && talking !== k ? 1 : 0, nod: 0 };
          if (id === 'dream_opening' && k === 'fighter' && a.cabin) {
            // x/z already follow the coach's deck. The ordinary ground lookup
            // would otherwise plant his feet on the road before the door well.
            state.ground = null; state.plant = false; state.speed = a.speed;
          }
          if (id === 'dream_opening' && k === 'fighter' && a.ride > 0) {
            const w = a.ride, floor = a.footOffset || 0;
            state.feet = {L:[-.13,floor,.37*w],R:[.13,floor,.43*w]};
            const contact = C.EASE.smooth((w-.09)/.42);
            if (contact > 0) state.reach = Object.fromEntries(['L','R'].map((side,i) => {
              const sign=i?1:-1;
              return [side, { w:contact,paw:'relaxed',palm:[0,-1,.05],pole:[sign*.86,-.45,-.22],turn:0,
                at(rig) {
                  const lap = rig.point(rig.joints['thigh'+side]).clone().lerp(rig.point(rig.joints['knee'+side]),side==='L'?.76:.82);
                  return [lap.x+sign*.025,lap.y+.13,lap.z-.025];
                }
              }];
            }));
          }
          if (fitReach) state.reach = fitReach;
          if (filmSurfaceActors.has(c)) c.castReach = state.reach || null;
          if (id === 'dream_gym_talk' && k === 'brick' && !a.walking && run.t >= 39.4)
            Object.assign(state, C.brickTalkPose(run.clock, l?.who === 'brick' ? run.clock - lineAt : -1));
          if (k === 'bruno' && scene0.naturalBruno && !a.walking) {
            // On the floor marks, shift a little weight under his ribs, not a rigid mirrored pose.
            // A held line is still alive (clock), without restarting the speech gesture or moving the feet.
            const w = .022 * Math.sin(run.clock * .87) + .010 * Math.cos(run.clock * 1.37);
            state.shift = w; state.hipYaw = -w * .62; state.twist = w * .85;
          }
          if (scene0.alive && !a.walking && state.shift == null) { // people who stand and talk keep shifting their weight a little, each in their own time
            const u = run.clock * .8 + k.length * 1.9 + k.charCodeAt(0), w = .014 * Math.sin(u) + .006 * Math.cos(u * 1.6); state.shift = w; state.hipYaw = -w * .6; state.twist = w * .9;
          }
          Pose().civil(c, state);
          if (k === 'otto' && ottoVisual) ottoState = state;
        }
      }
      // props, bag
      props?.frame(run.t, dt);
      finale?.frame?.(run.t,dt);
      const o = set.objects;
      if (gymBagBase) {
        const staged = scene0.gymHanging && run.t < 8.7;
        if (staged) {
          const p = window.GymReturnCore.hanging(run.t, s.actors.fighter), base = gymBagBase.bag;
          const g = o.oldBag.bag.group;
          o.oldBag.pose({ ...gymBagBase, bag: { ...base, y:p.y, th:0, s:0, w:0 } });
          g.position.set(p.x,p.y,p.z);
          g.rotateX(Math.PI*.5*p.lay);
        } else {
          o.oldBag.pose(window.GymReturnCore.bagPose(gymBagBase, run.t));
        }
      }
      if (o.bus && s.props.bus) o.bus.position.x = s.props.bus[0];
      if (o.doors && s.props.doors) for (const m of o.doors) m.position.x = m.userData.shut + (m.userData.open - m.userData.shut) * smooth(s.props.doors[0]);
      if (s.bag && rigs.fighter) { Cast().bag(rigs.fighter, s.bag.on === 'shoulder' && rigs.fighter.root.visible ? 'shoulder' : 'off'); if (floorBag) { floorBag.visible = s.bag.on === 'floor'; if (floorBag.visible) { floorBag.position.set(s.bag.at[0], .135, s.bag.at[1]); floorBag.rotation.y = s.bag.at[2] || 0; } } }
      // camera
      camera.position.fromArray(s.camera.pos); look.fromArray(s.camera.look);
      if (scene0.alive && !reduced) { // the picture never stands still while a line waits for the tap: a slow push toward the speaker
        if (run.driftShot !== s.camera.shot) { run.driftShot = s.camera.shot; run.drift = 0; }
        run.drift = clamp((run.drift || 0) + (run.waiting ? dt / 9 : -dt / 1.5)); const u = smooth(run.drift) * .07; camera.position.x += (look.x - camera.position.x) * u; camera.position.z += (look.z - camera.position.z) * u;
      }
      const inset = finale?.lens?.(run.t, camera.position, look); // a close look at a prop in somebody's hand (league-stage.js)
      lens(inset || (props?.clueCamera?.(camera.position,look)?41:s.camera.fov));
      camera.lookAt(look);
      if (set.sun && (hi || rlook?.isHigh && set.sun.castShadow && e.renderer.shadowMap.enabled)) { // the sun's shadow box covers what this shot sees near the camera: between the lens and the subject (indoors too on a high look: same map, a box fitted to the shot instead of the whole set)
        const d = Math.hypot(look.x - camera.position.x, look.z - camera.position.z), k = Math.min(1, 9 / Math.max(1e-3, d)) * .55, r = Math.max(7, Math.min(18, d * .55 + 4)), sc = set.sun.shadow.camera;
        set.focus(camera.position.x + (look.x - camera.position.x) * k, camera.position.z + (look.z - camera.position.z) * k, r);
        if (Math.abs(sc.right - r) > r * .15) { sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.updateProjectionMatrix(); }
      } else set.focus(look.x, look.z);
      if (sunDir && set.sun) { set.sun.position.copy(set.sun.target.position).addScaledVector(sunDir, 40); } // indoors: the light comes through the windows
      if (life) { const f = rigs.fighter?.root; life.update(dt, run.t, f && f.visible ? f.position : null); }
      // 'auto' drops to low only when the device is steadily slow: the median of 48 frame times, so a few long frames (a model
      // arriving, a first-use texture) cannot switch a capable PC to low and recompile every material in the middle of a shot.
      if (quality === 'auto' && !hi && rlook?.isHigh && run.phase === 'play' && lookPerf.n < 60) { lookPerf.n++; if (lookPerf.n > 12) lookPerf.dts.push(Math.max(0, delta || 0)); if (lookPerf.n === 60 && slow(lookPerf.dts)) { rlook.high(false); run.quality = 'low (auto)'; autoLow[run.kind] = true; rewarm(); } }
      if (quality === 'auto' && hi && run.phase === 'play' && perf.n < 60) { perf.n++; if (perf.n > 12) perf.dts.push(Math.max(0, delta || 0)); if (perf.n === 60 && slow(perf.dts)) lowQuality(); }
      // Still under ~38 fps: give up sharpness, a quarter step per second of play, never below 1.25; the next films start there.
      if (quality === 'auto' && run.phase === 'play') {
        sharp.push(Math.max(0, delta || 0));
        if (sharp.length >= 60) {
          const m = sharp.sort((x, y) => x - y)[30], r = e.renderer.getPixelRatio(); sharp.length = 0;
          if (m > 1 / 38 && m < .5 && r > 1.26) { ratioWas = ratioWas || r; filmRatio = Math.max(1.25, r - .25); e.renderer.setPixelRatio(filmRatio); }
        }
      }
      o.city?.frame(s, camera); // GOTR-0089: model bus wheels and doors, distance detail
      o.openingBus?.update(run.t,camera); // same localized livery and cast on the fallback
      // Characters outside the shot are not drawn (2026-11-22: each story rig is 0.25-0.5 M triangles and every film drew all of them,
      // e.g. Fight Night 2.4 M a frame). A generous sphere round each body; larger when the sun casts shadows into the shot.
      camera.updateMatrixWorld(); cullVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); cullFr.setFromProjectionMatrix(cullVP);
      for (const c of Object.values(rigs)) if (c.root.visible) { cullS.center.set(c.root.position.x, c.root.position.y + 1.0, c.root.position.z); cullS.radius = hi ? 3.2 : 1.7; if (!cullFr.intersectsSphere(cullS)) c.root.visible = false; }
      if (ottoVisual) {
        const drawn = !!(ottoState && rigs.otto.root.visible);
        try {
          if (drawn) ottoVisual.update(ottoState, l, run.clock - lineAt);
          else if (ottoWasDrawn) ottoVisual.reset();
          ottoWasDrawn = drawn;
        } catch (x) { console.warn('otto art failed; returning to stock rig', x); releaseOtto(); }
      }
      // (v1.84 also swapped distant bodies to a lighter triangle index; removed in v1.86: after a film the Fighter's body vanished on an
      // iPhone — swapping a skinned mesh's index after it was drawn is not reliable on every GPU. Bodies are never re-indexed now.)
      for (const b of blobs) { const r = b.c.root, small = b.c.small; b.mesh.visible = r.visible; b.mesh.position.set(r.position.x - .16, (small ? 0 : r.position.y) + .014, r.position.z - .2); b.mesh.rotation.y = .7; b.mesh.scale.set(small ? .95 : 1.75, 1, small ? .6 : 1.05); } // shadows lie on the ground the actor stands on (bus floor, road)
      if (e.renderer.shadowMap?.enabled) e.renderer.shadowMap.needsUpdate = true;
      const hook = (rigs.hook || rigs.rourke)?.root;
      const useSculpt = !!(rourkeVisual && hook?.visible);
      if (rourkeVisual) {
        const speech = l?.who === 'hook' || l?.who === 'rourke' ? Math.min(3, .6 + (l.text[lang()] || l.text.en).length * .055) : 0;
        try {
          rourkeVisual.update(useSculpt, speech > 0 ? Math.max(run.clock - lineAt, run.t - l.t) : -1, run.clock, speech);
          run.rourke = { mode: 'sculpted', time: rourkeVisual.poseTime, angle: rourkeVisual.mouth };
        } catch (x) { console.warn('Rourke art unavailable; keeping stock rig', x); rourkeVisual?.dispose(); rourkeVisual = null; run.rourke = null; }
      }
      const hideHook = useSculpt && rourkeVisual;
      if (hideHook) hook.visible = false;
      try { e.renderer.render(scene, camera); }
      finally { if (hideHook) hook.visible = true; }
      const info = e.renderer.info.render;
      if (opts.onFirstFrame && !run.firstPlaybackFrame && info.calls > 0 && !lostContext()) {
        run.firstPlaybackFrame = true;
        opts.onFirstFrame();
      }
      lastStats = { phase: 'play', calls: info.calls, triangles: info.triangles, set: set.stats(), shot: run.shot, quality: run.quality || quality, shadows: !!(hi && set.sun?.castShadow), ...(life ? { life: life.stats() } : {}), ...(o.city ? { city: o.city.stats() } : {}) };
      if (s.done && !ended) {
        ended = true;
        endTimer = setTimeout(() => {
          endTimer = null;
          if (run.graphicsLost || lostContext()) { ended = false; return; }
          finish({ skipped: !!run.skipping });
        }, 250);
      }
    }
    /** This device cannot keep up: contact shadows only, no street people and birds (clouds and litter stay). */
    function lowQuality() { hi = false; rlook?.high(false); if (set?.sun) set.sun.castShadow = false; e.renderer.shadowMap.enabled = false; life?.level(1); for (const b of blobs) b.mesh.material.opacity = .6; run.quality = 'low (auto)'; autoLow.street = true; rewarm(); }
    /** After a switch to low: every material of the set rebuilt at once (one pause), not each one when it first comes into a later shot. */
    function rewarm() { run.warm2 = Math.round(warmUp(e.renderer, scene, camera)); }
    Object.defineProperty(run, 'rigs', { get: () => rigs }); Object.defineProperty(run, 'set', { get: () => set }); Object.defineProperty(run, 'scene', { get: () => scene }); Object.defineProperty(run, 'camera', { get: () => camera }); Object.defineProperty(run, 'life', { get: () => life }); Object.defineProperty(run, 'scene0', { get: () => scene0 }); // read-only, for QA probes
    run.seek = t => { turn.clear(); scenic?.reset(); if (ottoVisual) { resetOtto(); lineKey = ''; } run.t = clamp(t, 0, scene0.duration); run.ack = scene0.lines.reduce((n, q, i) => q.t + C.SETTLE < run.t ? i : n, -1); if (run.phase === 'map') { run.phase = 'play'; fade.style.opacity = '0'; try { map?.dispose(); } catch { /* ignore */ } map = null; } for (const c of Object.values(rigs)) Pose().reset(c); };
    return true;
  }

  window.DreamScenes = {
    play, prefetch, warm: warmUp, has: id => !!Core()?.scenes[id],
    get ids() { return Core()?.ids || []; },
    get playing() { return current ? current.id : null; },
    stop(options={}) { current?.finish({ skipped: true,...(options.devSilent&&window.GameDomain?.freeMode?.()?{devSilent:true}:{}) }); },
    stats: () => lastStats,
    /** Street film picture quality: 'auto' | 'high' | 'low' (kept per device); no argument = the current setting. */
    quality(q) { if (QUALITIES.includes(q)) { quality = q; try { localStorage.setItem(QKEY, q); } catch { /* private mode */ } } return quality; },
    seek(t) { current?.seek?.(t); },
    get debug() { return current; }
  };
})();
