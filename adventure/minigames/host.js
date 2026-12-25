/* The two 3D mini-games of Chapter 2, played inside the story.
 *   port_chase   (step whistle_chase): the raccoon runs through the harbour in the player's gloves; run after him and take them back
 *   last_round   (step king_hyena):    the end of the bout, in slow motion, through the player's eyes
 * The games come from their own files (chase.js + port.js, dodge.js); this file only gives them a place: it fetches their code, models and
 * sounds when they are needed, draws them with the game's own renderer (engine.fightIQDemo, no second WebGL context), gives them the pad of the fights or the stick of the city, and gives
 * everything back at the end. They start by themselves and the story goes on by itself; whoever falls goes on from the last mark.
 *   StoryArcade.play(id, { onDone(result) }) -> true ; .has(id) .ids .playing .debug .stop() .stats()
 *   result: { id, skipped, error?, mission?, saved? } as in story-scenes.js, which passes these ids on to here.
 * Movement of the runners: 100STYLE by Ian Mason (CC BY 4.0, changed) and the CMU Graphics Lab Motion Capture Database; see CREDITS.md. */
(() => {
  'use strict';
  const L = (en, he, ru) => ({ en, he, ru }), lang = () => ['en', 'he', 'ru'].includes(window.app?.lang) ? window.app.lang : 'en', say = o => o[lang()];
  const W = { quit: L('Leave for now', 'לצאת בינתיים', 'Выйти пока'), skip: L('Skip', 'דילוג', 'Пропустить'), stay: L('Keep playing', 'ממשיכים לשחק', 'Играть дальше'), ask: L('Leave?', 'לצאת?', 'Выйти?'), again: L('Try again', 'עוד פעם', 'Ещё раз'), simple: L('Go on with the story', 'להמשיך בסיפור', 'Продолжить историю'), fail: L('It did not load.', 'הטעינה לא הצליחה.', 'Не загрузилось.') };
  const CODE = { body: './adventure/minigames/cast-body.js?v=20261225X5', puppet: './adventure/minigames/puppet.js?v=20261225X5' };
  const GAMES = {
    port_chase: {
      title: L('He’s running for the docks!', 'הוא בורח לרציפים!', 'Он бежит в доки!'), leave: W.quit, simple: true, mission: 'whistle_chase', cover: './assets/minigames/chase-cover.webp?v=20261225X5', ahead: ['./assets/models/cast/raccoon/rig.json?v=20261225X5', './assets/models/cast/raccoon/hi/street.glb?v=20261225X5'],
      code: [CODE.body, CODE.puppet, './adventure/minigames/chase-sound.js?v=20261225X5', './adventure/minigames/port.js?v=20261225X5', './adventure/minigames/lionbody.js?v=20261225X5', './adventure/minigames/chase.js?v=20261225X8'], hold: cityStick,
      data: { lion: './assets/minigames/chase-lion.json?v=20261225X5', moves: './assets/minigames/chase-moves.json?v=20261225X5', glove: './assets/minigames/chase-glove.json?v=20261225X5', sounds: './assets/minigames/sounds.json' },
      async open(x) {
        const Thief = x.own(await CastBody.load('raccoon', { dir: './assets/models/cast/', version: '20261225X5', level: x.level, outfit: 'street', renderer: x.renderer })); if (!Thief?.shown) throw Error('the raccoon did not load'); x.tell(.5); await x.breathe();
        const Lion = x.own(new LionBody(x.data.lion)); x.data.lion = null; await x.breathe();
        const parts = ChaseSound.parts(); let made; for (let i = 0; ; i++) { const p = parts.next(); if (p.done) { made = p.value; break; } x.tell(.55 + .3 * Math.min(1, i / 14)); await x.breathe(); }
        const sound = new ChaseSound({ body: x.data.sounds.body, bell: x.data.sounds.bell }, made); await x.breathe();
        const G = new PortChase({ renderer: x.renderer, canvas2d: x.hud, Thief, Lion, moves: new Puppet.Moves(x.data.moves), glove: x.data.glove, sound: x.cue(sound, ['caught'], ['drum', 'crash', 'splash']), lang: lang(), story: true, pads: true, time: 'night', vest: false });
        return { G, sound, tick: () => { sound.scale(G.scale); sound.progress(G.bar || 0, G.state === 'run' && !G.dive); } };
      },
      /** The step keeps its old scale (seconds, fewer is better) so that saves stay valid: the time he gave away by hits and falls. */
      score: s => ({ value: Math.min(60, 15 + 5 * s.hit + 12 * s.downs), hits: s.hit, downs: s.downs })
    },
    last_round: {
      title: L('Last round!', 'הסיבוב האחרון!', 'Последний раунд!'), up: L('He’s getting up. Last round!', 'הוא קם. הסיבוב האחרון!', 'Он встаёт. Последний раунд!'), leave: W.skip, cover: './assets/minigames/dodge-cover.webp?v=20261225X9', ahead: ['./assets/models/cast/king/rig.json?v=20261225X5', './assets/models/cast/king/hi/league.glb?v=20261225X5', './assets/minigames/dodge-crowd.webp?v=20261225X5', './assets/minigames/dodge-medal.webp?v=20261225X9'], after: 5.2,
      code: [CODE.body, CODE.puppet, './adventure/minigames/dodge-sound.js?v=20261225X5', './adventure/minigames/boxarms.js?v=20261225X9', './adventure/minigames/medal.js?v=20261225X9', './adventure/minigames/dodge.js?v=20261225X9'], hold: fightPad,
      data: { moves: './assets/minigames/dodge-moves.json?v=20261225X5', arms: './assets/minigames/dodge-arms.json?v=20261225X9', kingArms: './assets/minigames/dodge-king-arms.json?v=20261225X9', sounds: './assets/minigames/sounds.json' },
      async open(x) {
        const body = id => CastBody.load(id, { dir: './assets/models/cast/', version: '20261225X5', level: x.level, outfit: 'league', renderer: x.renderer });
        const King = x.own(await body('king')); x.tell(.5); await x.breathe(); const Lion = x.own(new BoxArms(x.data.arms, { glove: 'blue' })); x.data.arms = null; const medal = new Image(); medal.src = './assets/minigames/dodge-medal.webp?v=20261225X9'; x.tell(.8); if (!King?.shown) throw Error('a fighter did not load'); await x.breathe();
        const tex = x.own(await new THREE.TextureLoader().loadAsync('./assets/minigames/dodge-crowd.webp?v=20261225X5')); tex.flipY = false;
        const sound = new DodgeSound(x.data.sounds); await x.breathe();
        const G = new SlowDodge({ renderer: x.renderer, canvas2d: x.hud, King, Lion, medal, kingArms: x.data.kingArms, gloves: 'blue', crowd: { tex, cols: 4, rows: 2, down: true }, moves: new Puppet.Moves(x.data.moves), sound: x.cue(sound, ['ko'], ['hit', 'hurt']), lang: lang(), story: true, pads: true });
        return { G, sound, tick: () => sound.level(G.scale) };
      }
    }
  };
  /* Only two ways to play in the whole story: the pad of the fights and the stick of the city (owner, 2026-12-25). No game has a gesture of its own.
   * Each returns { el, lit(hint), fit(w, h), tick(dt), stop() }; hint is what the game asks for now, or null. */
  /** The pad of the bouts. Slip gets away from every blow, also from the big one with the laugh, as in the rounds before; Left, Right and Low work where they fit; any punch lands when he stands open. */
  function fightPad(game, wake) {
    const P = window.fighterPad?.copy?.(c => { wake(); const G = game(); if (!G) return; G.state === 'floor' || G.state === 'won' ? G.tap() : HIT.test(c) ? punch(G) : G.swipe(c === 'up' ? away(G) : c); }), HIT = /^(jab|cross|hook|uppercut)$/; if (!P) return null;
    const away = G => G.act?.kind === 'wide' ? 'down' : G.act && G.act.side !== 'R' ? 'left' : 'right', say = el('div', 'arcade-do'); say.dir = 'ltr'; say.hidden = true; P.el.append(say); let jab = null, was = '';
    /** Slip, then Jab: what the drill taught also does something between his blows, a quick one to the chin. */
    function punch(G) { if (G.state === 'open') return G.swipe('up'); if (G.mePunch || !G.act?.judged || G.act.struck !== undefined || G.act.fake) return; G.mePunch = { t: 0 }; G.snd('effort'); jab = 0; }
    return { ...P, press: { up: 'up', down: 'down', left: 'left', right: 'right' }, key: c => { const G = game(); if (G) HIT.test(c) ? punch(G) : G.swipe(c === 'up' ? away(G) : c); },
      lit(h) { const k = !h ? '' : h.k === 'up' ? 'hit' : 'slip'; if (k === was) return; was = k; P.lit(...(k === 'hit' ? ['jab', 'cross', 'hook', 'uppercut'] : k ? ['up'] : [])); say.hidden = !k; say.textContent = k === 'hit' ? `${P.caps.jab} / ${P.caps.cross}` : '\u2191 ' + P.caps.up; },
      tick(dt) { const G = game(); if (jab === null || !G) return; if (G.state !== 'punch') { jab = null; return; } if ((jab += dt) > .14) { jab = null; G.snd('hit'); G.snap = { ...G.snap, yaw: -.3, pitch: -.12, roll: -.12, w: .5 }; G.shake = Math.max(G.shake, .35); } }, stop() {} };
  }
  /** The stick of the city, at its place and with its look: to a side = the next lane (held: on to the next one), up = jump, down = slide. */
  function cityStick(game, wake) {
    const area = el('div', 'fw-pad arcade-stick'), ring = el('div', 'fw-stick'), glow = el('span', 'fw-glow'), knob = el('i', 'fw-knob'), TURN = { up: 0, right: 90, down: 180, left: -90 }; ring.append(glow, knob); area.append(ring); let m = null, shown = '';
    const go = k => { const G = game(); if (G) G.swipe(k); }, at = (x, y) => { knob.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px),calc(-50% + ${y.toFixed(1)}px))`; };
    const free = ev => { if (!m || ev && ev.pointerId !== m.id) return; if (ev && !m.moved && ev.type === 'pointerup') { const G = game(); if (G && G.state !== 'run') G.tap(); } m = null; knob.style.transform = ''; ring.style.left = ring.style.top = ''; glow.style.opacity = glow.style.transform = ''; area.classList.remove('active'); };
    area.addEventListener('pointerdown', ev => { if (ev.button > 0 || m) return; ev.preventDefault(); wake(); const b = ring.getBoundingClientRect(), z = area.getBoundingClientRect(), h = b.width / 2; m = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, r: b.width > 0 ? Math.min(38, Math.max(30, b.width * .28)) : 34, k: null, held: 0 };
      if (h && Math.hypot(ev.clientX - b.left - h, ev.clientY - b.top - h) > h) { ring.style.left = Math.min(z.width - 2 * h, Math.max(0, ev.clientX - z.left - h)) + 'px'; ring.style.top = Math.min(z.height - 2 * h, Math.max(0, ev.clientY - z.top - h)) + 'px'; } area.classList.add('active'); try { area.setPointerCapture?.(ev.pointerId); } catch { /* the finger is gone already */ } });
    area.addEventListener('pointermove', ev => { if (ev.pointerId !== m?.id) return; ev.preventDefault(); const dx = ev.clientX - m.x, dy = ev.clientY - m.y, d = Math.hypot(dx, dy), q = d / m.r, s = Math.min(1.29, q) / Math.max(.0001, q); at(dx * s, dy * s);
      const k = q < .5 ? null : Math.abs(dx) > Math.abs(dy) * .9 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; if (k === null ? q < .32 : k !== m.k) { m.k = k; m.held = 0; if (k) { m.moved = true; go(k); } } glow.style.opacity = String(Math.min(1, q)); if (k) glow.style.transform = `rotate(${TURN[k]}deg)`; });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(n, free);
    return { el: area, key: go, fit() {}, stop() { free(); },
      lit(h) { const k = h?.k || ''; if (k === shown) return; shown = k; if (k) area.dataset.show = k; else delete area.dataset.show; },
      tick(dt) { if (!m || m.k !== 'left' && m.k !== 'right') return; if ((m.held += dt) > .42) { m.held = 0; go(m.k); } } };
  }
  const AFTER = 3.4; // seconds the last picture stays before the film
  const css = '.arcade{touch-action:none;-webkit-user-select:none;user-select:none;background:#04060c;direction:ltr}.arcade .story-host,.arcade-hud,.arcade-pad{position:absolute;inset:0;margin:auto;max-width:62vh;max-width:62dvh}.arcade-hud{width:100%;height:100%;pointer-events:none}.arcade-pad{touch-action:none}.arcade-hold{position:absolute;inset:0;margin:auto;max-width:62vh;max-width:62dvh;pointer-events:none}.arcade-hold .arcade-stick{pointer-events:auto;width:100%;height:62%}.arcade-hold.wait{visibility:hidden}.arcade-stick[data-show] .fw-stick{opacity:1;border-color:#ffd25a;box-shadow:0 0 0 3px #ffd25a90,0 0 26px #ffb52e90}.arcade-stick[data-show]:not(.active) .fw-glow{opacity:1;filter:sepia(1) saturate(4) hue-rotate(-8deg)}.arcade-stick[data-show=right] .fw-glow{transform:rotate(90deg)}.arcade-stick[data-show=down] .fw-glow{transform:rotate(180deg)}.arcade-stick[data-show=left] .fw-glow{transform:rotate(-90deg)}.arcade-stick[data-show]:not(.active) .fw-knob{transition:none;animation:arcade-up .8s ease-in-out infinite}.arcade-stick[data-show=right]:not(.active) .fw-knob{animation-name:arcade-right}.arcade-stick[data-show=down]:not(.active) .fw-knob{animation-name:arcade-down}.arcade-stick[data-show=left]:not(.active) .fw-knob{animation-name:arcade-left}@keyframes arcade-up{0%,15%{transform:translate(-50%,-50%)}55%,85%{transform:translate(-50%,-112%)}}@keyframes arcade-down{0%,15%{transform:translate(-50%,-50%)}55%,85%{transform:translate(-50%,12%)}}@keyframes arcade-left{0%,15%{transform:translate(-50%,-50%)}55%,85%{transform:translate(-112%,-50%)}}@keyframes arcade-right{0%,15%{transform:translate(-50%,-50%)}55%,85%{transform:translate(12%,-50%)}}.arcade .fighter-pad[data-split=true] .fp-face .fp-arrow[data-called=true]{animation:arcade-lit .4s ease-in-out infinite alternate}.arcade .fighter-pad[data-split=true] .fp-face .fp-arrow[data-called=true]::before{background:linear-gradient(170deg,#ffe08a,#e08a12)}.arcade .fighter-pad[data-split=true] .fp-face .fp-arrow[data-called=true] :is(.fp-cap,svg){color:#221400!important;filter:none}@keyframes arcade-lit{to{filter:brightness(1.35)}}.arcade-do{position:absolute;left:50%;bottom:calc(178px*var(--u) + env(safe-area-inset-bottom,0px));transform:translateX(-50%);padding:.3rem 1rem;border-radius:999px;border:2.5px solid #ffd25a;color:#fff;background:rgb(16 24 40/.86);font:800 1.15rem/1.2 system-ui,Arial,sans-serif;white-space:nowrap}.arcade-cover{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#05070d center/cover;color:#fff;transition:opacity .35s;padding:0 12%}.arcade-cover.going{opacity:0;pointer-events:none}.arcade-cover p{margin:0;font:900 30px/1.15 system-ui,"Segoe UI",Arial,sans-serif;text-align:center;color:#ffd27a}.arcade-bar{width:min(240px,70%);height:8px;border-radius:9px;background:#222a3c;overflow:hidden}.arcade-bar i{display:block;height:100%;width:3%;background:#f2b331;transition:width .2s}.arcade-out{position:absolute;left:10px;top:max(10px,env(safe-area-inset-top));min-height:44px;min-width:44px;padding:0 12px;border:0;border-radius:12px;background:rgba(20,29,52,.72);color:#dfe6f5;font:700 15px/1 system-ui,Arial,sans-serif}.arcade .sf-dev-cinematic{left:10px;top:calc(max(10px,env(safe-area-inset-top)) + 52px)}.arcade-ask{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(4,6,12,.78);color:#fff;font:800 22px/1.2 system-ui,Arial,sans-serif}.arcade-ask p{margin:0 0 6px}.arcade-ask button,.arcade-cover button{min-height:50px;min-width:220px;padding:0 18px;border:0;border-radius:12px;background:#2a2f38;color:#fff;font:700 17px/1.2 system-ui,Arial,sans-serif}.arcade-ask button:first-of-type,.arcade-cover button:first-of-type{background:#f2b331;color:#221400}.arcade-credits{box-sizing:border-box;width:min(92vw,460px);max-height:86vh;overflow:auto;padding:18px;border:1px solid #3a4a6b;border-radius:14px;background:#121a2c;color:#e9eefb;font:500 15px/1.45 system-ui,Arial,sans-serif}.arcade-credits::backdrop{background:#060a12c0}.arcade-credits h2{margin:0 0 10px;font-size:18px}.arcade-credits p{margin:0 0 12px;overflow-wrap:anywhere}.arcade-credits button{min-height:44px;width:100%;border:0;border-radius:12px;background:#f2b331;color:#221400;font:700 16px/1 system-ui,Arial,sans-serif}';
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) { n.textContent = text; n.dir = 'auto'; } return n; };
  let current = null, last = null, styled = false; const GONE = {}, ran = new Map();
  /** Code comes as text and runs once; a failed fetch is tried again the next time. */
  function run(url) {
    if (!ran.has(url)) { const p = fetch(url).then(r => { if (!r.ok) throw Error(url + ' ' + r.status); return r.text(); }).then(t => { const s = document.createElement('script'); s.append(t + '\n//# sourceURL=' + url.split('?')[0]); document.head.append(s); s.remove(); }); ran.set(url, p); p.catch(() => ran.delete(url)); }
    return ran.get(url);
  }

  /** Brings the files of a game while the film before it plays; nothing is kept here, the browser has them then. */
  async function preload(id) {
    const def = GAMES[id]; if (!def) return false;
    try { for (const u of [...def.code, ...Object.values(def.data), ...def.ahead, def.cover]) { const r = await fetch(u); await r.arrayBuffer(); } return true; } catch { return false; }
  }

  /** Writes what the player reached into the save. */
  async function record(id, v) {
    const def = GAMES[id], A = window.AdventureProgress, m = A?.missions.find(x => x.id === def.mission), store = window.ringfighterGame?.store; if (!m) return {}; let saved = null;
    const mission = { missionId: m.id, metric: m.metric, finished: true, stars: A.starsFor(m.id, v.value), ...v };
    try { saved = await (store.actionAsync ?? store.gameAction).call(store, { type: 'adventure', adventure: 'mission', missionId: m.id, measured: { [m.metric]: v.value } }); if (saved?.ok) window.ringfighterGame.apply?.(); } catch (x) { saved = { ok: false, error: x.message }; }
    window.dispatchEvent(new CustomEvent('adventure-mission-result', { detail: { missionId: m.id, value: v.value, result: saved, source: 'story-' + id } })); return { mission, saved };
  }
  /** This phone cannot show the game: the step counts with one star, and the story goes on. */
  const excuse = id => GAMES[id]?.mission ? record(id, { value: window.AdventureProgress.missions.find(m => m.id === GAMES[id].mission).thresholds[0] }) : Promise.resolve({});

  function play(id, opts = {}) {
    const def = GAMES[id], e = window.app?.engine, done = typeof opts.onDone === 'function' ? opts.onDone : () => {};
    const no = error => { setTimeout(() => done({ id, skipped: true, error }), 0); return false; };
    if (!def || !e?.renderer) return no('engine not ready');
    if (current) current.finish({ skipped: true, replaced: true }); if (e.fightIQDemo) return no('busy');
    if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = css; document.head.append(s); }
    const titleOf = () => say(opts.knockout && def.up || def.title), d = el('dialog', 'story-scene arcade'); d.dir = 'ltr'; d.dataset.kind = 'arcade'; d.dataset.scene = id; d.tabIndex = -1;
    const host = el('div', 'story-host'), hud = el('canvas', 'arcade-hud'), pad = el('div', 'arcade-pad'), out = el('button', 'arcade-out', '×'), cover = el('div', 'arcade-cover'), name = el('p', '', titleOf()), bar = el('div', 'arcade-bar'), fill = el('i'); out.type = 'button'; out.setAttribute('aria-label', say(def.leave)); if (def.leave === W.skip) out.textContent = say(W.skip);
    bar.append(fill); cover.append(name, bar); cover.setAttribute('role', 'status'); cover.style.backgroundImage = `linear-gradient(#05070d55,#05070dcc),url("${def.cover}")`; d.append(host, hud, pad, cover, out); document.body.append(d); try { d.showModal(); } catch { d.setAttribute('open', ''); } d.focus({ preventScroll: true });
    const r = e.renderer, me = current = { id, closed: false, t: 0, phase: 'load', finish, get G() { return now?.G; }, get state() { return now?.G.state; } };
    const hold = el('div', 'arcade-hold wait'), playing = () => me.phase === 'play' && !asked && now ? now.G : null, H = def.hold(playing, () => wake()); if (H) hold.append(H.el); d.insertBefore(hold, cover);
    let now = null, held = [], stageMove = null, oldFit = null, look = null, saved = null, mission = null, asked = null, ended = false, step = 0, sum = 0, count = 0, ratio = 1;
    const own = x => { if (x) { if (me.closed) x.dispose?.(); else held.push(x); } if (me.closed) throw GONE; return x; };
    function finish(result = {}) {
      if (me.closed) return; me.closed = true; if (current === me) current = null;
      try { cleanup(); } catch (x) { console.warn('arcade', x); }
      if (!result.devSilent && !result.replaced) window.StoryCurtain?.up(); d.close?.(); d.remove(); window.removeEventListener('keydown', key); window.removeEventListener('resize', size); document.removeEventListener('visibilitychange', away); if (!result.devSilent) done({ id, skipped: false, ...(mission ? { mission, saved } : {}), ...result });
    }
    function cleanup() {
      if (e.fightIQDemo === me) e.fightIQDemo = null;
      if (now) { try { now.sound.dispose(); } catch (x) { console.warn('arcade', x); } try { now.G.dispose(); } catch (x) { console.warn('arcade', x); } now.G.scene?.traverse(o => { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) { o.geometry?.dispose?.(); for (const m of [].concat(o.material || [])) m.dispose?.(); o.skeleton?.dispose?.(); if (o.isInstancedMesh) o.dispose?.(); } }); now = null; }
      for (const h of held.reverse()) { try { h.dispose?.(); } catch (x) { console.warn('arcade', x); } } held = []; hud.width = hud.height = 1;
      if (look) { r.toneMappingExposure = look.exposure; r.shadowMap.autoUpdate = look.auto; r.autoClear = look.clear; r.setRenderTarget(null); r.setPixelRatio(look.ratio); r.renderLists?.dispose?.(); look = null; }
      if (stageMove) { stageMove.placeholder.replaceWith(stageMove.stage); stageMove.stage.classList.remove('game-preview-live', 'story-live'); stageMove.stage.style.pointerEvents = stageMove.pe; stageMove = null; window.dispatchEvent(new Event('resize')); }
      if (oldFit) { e.fitCameraToModel = oldFit; oldFit = null; } e.arena?.repose?.(); e.lastPoseStamp = null; e.lastRenderStamp = null;
    }
    window.AdventureOldTown?.mountDevSceneSkip?.(d, id);
    const tell = v => { fill.style.width = Math.round(3 + 97 * v) + '%'; }, breathe = () => new Promise(k => requestAnimationFrame(() => k())).then(() => { if (me.closed) throw GONE; });
    async function load() {
      me.phase = 'load'; for (const n of [...cover.querySelectorAll('button')]) n.remove(); name.textContent = titleOf(); tell(0);
      try {
        await breathe(); if (e.arena?.fightView?.match?.result) e.arena.setTarget('none'); /* the bout that led here is over: its ring and referee go first */ window.StoryCast?.trim?.(); await breathe(); const data = {}, jobs = [...def.code.map((u, i) => i), ...Object.keys(def.data)]; let got = 0;
        await Promise.all(Object.entries(def.data).map(async ([k, u]) => { const x = await fetch(u); if (!x.ok) throw Error(u + ' ' + x.status); data[k] = await x.json(); tell(.4 * ++got / jobs.length); }));
        for (const u of def.code) { await run(u); tell(.4 * ++got / jobs.length); await breathe(); }
        const made = await def.open({ renderer: r, hud, data, own, breathe, level: 'hi', tell: v => tell(.4 + .5 * v), cue: (sound, hard, soft) => n => { sound.play(n); if (hard.includes(n)) navigator.vibrate?.(90); else if (soft.includes(n)) navigator.vibrate?.(45); } });
        if (me.closed) { made.sound.dispose(); made.G.dispose(); return; } now = made;
        const a = window.app?.audio; if (a?.ctx && a.ctx.state !== 'closed') made.sound.shared = a.ctx; made.sound.mute(!!a?.muted); if (made.sound.shared?.state === 'running') void made.sound.unlock();
        await breathe(); r.compile(made.G.scene, made.G.cam); await breathe();
        look = { exposure: r.toneMappingExposure, auto: r.shadowMap.autoUpdate, clear: r.autoClear, ratio: r.getPixelRatio() }; ratio = look.ratio; r.toneMappingExposure = 1; r.shadowMap.autoUpdate = true; r.autoClear = true;
        const stage = e.stage || document.getElementById('stageContainer'); if (stage) { const placeholder = document.createComment('arcade stage'); stage.before(placeholder); stageMove = { stage, placeholder, pe: stage.style.pointerEvents }; stage.style.pointerEvents = 'none'; host.append(stage); stage.classList.add('game-preview-live', 'story-live'); }
        oldFit = e.fitCameraToModel; e.fitCameraToModel = () => {}; me.frame = frame; e.fightIQDemo = me; window.dispatchEvent(new Event('resize')); size();
        made.G.frame(1 / 60); made.G.draw(); await breathe(); tell(1); made.G.start(); me.phase = 'play'; hold.classList.remove('wait'); cover.classList.add('going'); setTimeout(() => cover.remove(), 400); // it starts by itself
      } catch (x) {
        if (x === GONE || me.closed) return; console.warn('arcade ' + id, x); if (e.fightIQDemo === me || now) return finish({ skipped: true, error: String(x?.message || x) });
        for (const h of held.reverse()) { try { h.dispose?.(); } catch { /* half made */ } } held = []; me.phase = 'failed'; name.textContent = say(W.fail);
        const again = el('button', '', say(W.again)), go = el('button', '', say(def.simple ? W.simple : def.leave)); again.type = go.type = 'button'; again.onclick = () => load(); go.onclick = () => finish({ skipped: true, error: String(x?.message || x) }); cover.append(again, go);
      }
    }
    function size() {
      if (!now) return; const v = r.getSize(new THREE.Vector2()), w = Math.max(1, v.x), h = Math.max(1, v.y), q = Math.min(window.devicePixelRatio || 1, 2, 1000 / w), pr = Math.min(ratio, [1.5, 1.2, 1, .85][step]); if (Math.abs(r.getPixelRatio() - pr) > .01) r.setPixelRatio(pr);
      const W2 = Math.round(w * q), H2 = Math.round(h * q); if (hud.width !== W2 || hud.height !== H2) { hud.width = W2; hud.height = H2; } if (me.w !== w || me.h !== h) { me.w = w; me.h = h; now.G.resize(w, h); H?.fit(hold.clientWidth || w, hold.clientHeight || h); }
    }
    /** A phone that cannot keep up gets a coarser picture and a smaller shadow, never a slower game. */
    function pace(dt) {
      if (dt >= .2) return; sum += dt; if (++count < 90) return; const a = sum / count; sum = count = 0; if (a <= .024 || step >= 3) return; step++;
      const s = now.G.key?.shadow; if (step >= 2 && s && s.mapSize.x > 512) { s.map?.dispose(); s.map = null; s.mapSize.set(512, 512); } size();
    }
    function frame(delta) { try { draw(delta); } catch (x) { console.warn('arcade', x); finish({ skipped: true, error: String(x?.message || x) }); } }
    function draw(delta) {
      if (me.closed || !now) return; const raw = Math.max(0, delta || 0), dt = Math.min(raw, .05); if (asked) return; me.t += dt; size(); now.G.frame(dt); now.G.draw(); now.tick(); H?.lit(now.G.hint); H?.tick(dt); pace(raw);
      last = { id, calls: r.info.render.calls, triangles: r.info.render.triangles, state: now.G.state, step };
      if (now.G.state === 'won') { if (!ended) { ended = true; out.remove(); H?.stop(); hold.remove(); void keep(now.G.stats); } if (now.G.st > (def.after || AFTER)) finish(); }
    }
    /** The result goes into the save at the catch, not after the last picture. */
    const keep = async stats => { if (def.score) ({ mission, saved } = await record(id, def.score(stats))); };
    // ---- the pad or the stick plays; a tap on the picture only gets him up again, or goes on at the end
    const wake = () => { if (!now) return; const s = now.sound, c = window.app?.audio?.ctx; if (!s.shared && !s.c && c && c.state !== 'closed') s.shared = c; void s.unlock(); };
    const tap = () => { if (me.phase !== 'play' || asked) return; if (now.G.state === 'won' && now.G.st > (def.after ? 2.6 : 1.2)) return finish(); if (now.G.state === 'floor') now.G.tap(); };
    pad.addEventListener('pointerdown', ev => { ev.preventDefault(); wake(); }); pad.addEventListener('pointerup', () => { wake(); tap(); });
    function leave() {
      if (ended) return; if (def.leave === W.skip || me.phase !== 'play') return finish({ skipped: true, quit: true }); if (asked) return;
      asked = el('div', 'arcade-ask'); const stay = el('button', '', say(W.stay)), go = el('button', '', say(W.quit)); stay.type = go.type = 'button'; stay.onclick = () => { asked?.remove(); asked = null; }; go.onclick = () => finish({ skipped: true, quit: true }); asked.append(el('p', '', say(W.ask)), stay, go); d.append(asked); now?.sound.progress?.(0, false); stay.focus({ preventScroll: true });
    }
    out.onclick = leave; d.addEventListener('cancel', ev => { ev.preventDefault(); leave(); });
    const KEY = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'up', KeyA: 'left', KeyD: 'right', KeyS: 'down', KeyW: 'up', KeyJ: 'jab', KeyH: 'cross', KeyK: 'hook', KeyL: 'uppercut' }; // the keys of the fights and of the city
    function key(ev) { const k = KEY[ev.code || ev.key] || KEY[ev.key]; if (!k && ev.key !== ' ' && ev.key !== 'Enter' || ev.target?.closest?.('button') && !k) return; ev.preventDefault(); if (ev.repeat) return; wake(); const G = playing(); if (k && G) G.state === 'floor' ? G.tap() : H?.key(k); else tap(); }
    function away() { H?.stop(); now?.sound.mute(document.hidden || !!window.app?.audio?.muted); }
    window.addEventListener('keydown', key); window.addEventListener('resize', size); document.addEventListener('visibilitychange', away); void load(); return true;
  }
  /** Whose work moves the runners. The licence asks for this line in the game itself (Options -> Credits). */
  const CREDITS = { name: L('Credits', 'קרדיטים', 'Авторы'), close: L('Close', 'סגירה', 'Закрыть'), lines: [
    L('Running and jumping in the port chase: made from 100STYLE by Ian Mason, licence CC BY 4.0 (creativecommons.org/licenses/by/4.0), changed for this game.', 'הריצה והקפיצות במרדף בנמל: נוצרו מתוך 100STYLE של Ian Mason, רישיון CC BY 4.0 (creativecommons.org/licenses/by/4.0), עם שינויים למשחק הזה.', 'Бег и прыжки в погоне по порту: сделаны из 100STYLE, автор Ian Mason, лицензия CC BY 4.0 (creativecommons.org/licenses/by/4.0), изменено для этой игры.'),
    { en: 'Other body movement: CMU Graphics Lab Motion Capture Database. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.' },
    L('Bodies of King Hyena and the raccoon: started from MakeHuman (CC0).', 'הגוף של מלך הצבועים ושל הדביבון: התחיל מ־MakeHuman (CC0).', 'Тела Короля гиен и енота: основа MakeHuman (CC0).'),
    L('The referee’s voice: Nabu Casa voice datasets (CC0), changed for this game.', 'קול השופט באנגלית וברוסית: Nabu Casa voice datasets (CC0), עם שינויים למשחק הזה.', 'Голос рефери: Nabu Casa voice datasets (CC0), изменено для этой игры.')
  ] };
  function credits() {
    const d = el('dialog', 'arcade-credits'); d.lang = lang(); d.dir = 'ltr'; if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = css; document.head.append(s); }
    d.append(el('h2', '', say(CREDITS.name)), ...CREDITS.lines.map(t => el('p', '', t[lang()] || t.en))); const b = el('button', '', say(CREDITS.close)); b.type = 'button'; b.onclick = () => d.close(); d.append(b); d.addEventListener('close', () => d.remove(), { once: true }); document.body.append(d); try { d.showModal(); } catch { d.setAttribute('open', ''); } return d;
  }
  window.StoryArcade = Object.freeze({ play, excuse, preload, credits, get creditsLabel() { return say(CREDITS.name); }, has: id => id in GAMES, ids: Object.keys(GAMES), get playing() { return current?.id || null; }, get debug() { return current; }, stop(o = {}) { current?.finish({ skipped: true, ...(o.devSilent && window.GameDomain?.freeMode?.() ? { devSilent: true } : {}) }); }, stats: () => last });
})();
