/* The rebuilt mini-games of Chapter 1, played with the punch buttons and a swipe to get away; where he runs, with swipes alone. No joystick. Nothing loads before play() or preload(); after the end nothing stays but the downloaded files.
 *   const result = await GymGames.play('night_shadow', { lang, renderer, engine, sound: true });
 * id        the id of the story step whose game is replaced (GymGames.has(id)); GymGames.off = true turns all of them off and the old steps play as before
 * options   renderer  the game's own renderer: borrowed and given back exactly as it was. engine: rests meanwhile (engine.fightIQDemo). parent, lang, sound, volume, onProgress(0..1), onState(name)
 * result    { id, won, quit, error, stars 0..3, falls, hits, punches, seconds, measured }   exactly one of won, quit, error is set; it never rejects
 *           measured: the number in the step's own old measure that gives these stars (AdventureProgress), so that saves stay as they are
 *           stars: 3 = never fell and at most one hit, 2 = fell at most once, 1 = got there. */
(() => {
  'use strict';
  const D = document, SRC = D.currentScript?.src || '', HERE = SRC.replace(/[^/]*$/, ''), V = SRC.match(/\?.*$/)?.[0] || '';
  const CLOSE = { en: 'Leave', he: 'יציאה', ru: 'Выйти' }, FAIL = { en: 'It did not load. Tap to try again.', he: 'הטעינה לא הצליחה. הקישו כדי לנסות שוב.', ru: 'Не загрузилось. Нажмите, чтобы попробовать снова.' }, NEXT = { en: 'Tap to continue', he: 'הקישו כדי להמשיך', ru: 'Нажмите, чтобы продолжить' };
  /** Before each game: its name, where we are in the story, what to do. */
  const WORDS = {
    night_shadow: {
      en: ["The giant", "Chapter 1, your first night in Bruno's gym. You lost to Brick today. Now you dream about him, and he has grown.", "Swipe away from the shoulder that lights up. When he is dizzy, tap to hit."],
      he: ["הענק", "פרק 1, הלילה הראשון במכון של ברונו. היום הפסדתם לבריק. עכשיו הוא מגיע בחלום, והוא גדל.", "החליקו באצבע הרחק מהכתף שנדלקת. כשהוא מסוחרר, הקישו כדי להכות."],
      ru: ["Великан", "Глава 1, первая ночь в зале Бруно. Днём Брик победил. Теперь он приходит во сне, и он вырос.", "Проведите пальцем в сторону от плеча, которое загорелось. Когда у него кружится голова, нажмите, чтобы ударить."],
    },
    night_bag: {
      en: ["The last link", "Chapter 1, the same night. The dream has woken you, so you go to Bruno's old heavy bag. Its chain won't hold much longer.", "Hit the glowing spot with the button of the same colour. When the bag swings at you, swipe to get away."],
      he: ["החוליה האחרונה", "פרק 1, אותו לילה. החלום העיר אתכם, אז הולכים לשק הישן של ברונו. השרשרת שלו לא תחזיק עוד הרבה.", "פגעו בנקודה הזוהרת עם הכפתור באותו צבע. כשהשק עף אליכם, החליקו באצבע כדי להתחמק."],
      ru: ["Последнее звено", "Глава 1, та же ночь. Сон вас разбудил, и вы идёте к старой груше Бруно. Её цепь долго не выдержит.", "Бейте в светящееся место кнопкой того же цвета. Когда груша летит на вас, проведите пальцем, чтобы уйти."],
    },
    fight_prep: {
      en: ["Bruno's mitts", "Chapter 1, the evening before your first fight at the Docks. Bruno holds the mitts for you.", "Hit the mitt with the ring: press the button that lights up. When a mitt comes at you, swipe to get away."],
      he: ["הכפות של ברונו", "פרק 1, הערב שלפני הקרב הראשון בנמל. ברונו מחזיק לכם את הכפות.", "פגעו בכפה שמסומנת בטבעת: לחצו על הכפתור שנדלק. כשכפה עפה אליכם, החליקו באצבע כדי להתחמק."],
      ru: ["Лапы Бруно", "Глава 1, вечер перед первым боем в Доках. Бруно держит для вас лапы.", "Бейте в лапу с кольцом: нажимайте кнопку, которая загорелась. Когда лапа летит на вас, проведите пальцем, чтобы уйти."],
    },
    morning_prep: {
      en: ["The morning run", "Chapter 1, the morning before the rematch with Brick. Bruno takes the bicycle, you run behind him through the market.", "Swipe left or right to change sides, up to jump, down to duck. Run past the open hands to touch them."],
      he: ["הריצה של הבוקר", "פרק 1, הבוקר שלפני הקרב החוזר מול בריק. ברונו על האופניים, ואתם רצים אחריו דרך השוק.", "החליקו ימינה או שמאלה כדי לעבור צד, למעלה כדי לקפוץ, למטה כדי להתכופף. רוצו ליד הידיים הפתוחות כדי לגעת בהן."],
      ru: ["Утренняя пробежка", "Глава 1, утро перед реваншем с Бриком. Бруно на велосипеде, вы бежите за ним через рынок.", "Проведите влево или вправо, чтобы сменить сторону, вверх, чтобы прыгнуть, вниз, чтобы пригнуться. Бегите мимо открытых ладоней, чтобы хлопнуть по ним."],
    },
  };
  const START = { en: 'Start', he: 'מתחילים', ru: 'Начать' };
  const files = {}, scripts = {}, known = {}; let now = null; const breathe = () => new Promise(k => requestAnimationFrame(k));
  const json = n => files[n] ||= fetch(HERE + n + V).then(r => { if (!r.ok) throw Error(n + ' ' + r.status); return r.json(); }).catch(e => { delete files[n]; throw e; });
  const script = n => scripts[n] ||= new Promise((ok, no) => { const s = D.createElement('script'); s.src = HERE + n + V; s.onload = ok; s.onerror = () => { s.remove(); delete scripts[n]; no(Error(n)); }; D.head.append(s); });
  /** The worked-out sounds of a game, made once and in small pieces. */
  const sounds = async (S, tell, gone) => { if (!S.made) { const g = S.parts(); let i = 0; for (;;) { const x = g.next(); if (x.done) { S.made = x.value; break; } tell(Math.min(1, ++i / 42)); await breathe(); if (gone()) return null; } } return S.made; };
  const build = async (G, tell, gone) => { let i = 0; for (const s of G.steps()) { void s; tell(Math.min(1, ++i / 20)); await breathe(); if (gone()) return false; } return true; };
  const PARTS = ['shell', 'hall', 'layers', 'alley', 'floor', 'shelf', 'door'], pics = t => ['room/room.json', 'room/floor.webp', ...PARTS.map(p => `room/${t}_${p}.webp`)];
  const room = time => { const f = {}; for (const p of pics(time)) f[p.endsWith('.json') ? 'room.json' : 'img/' + p.slice(5)] = HERE + p + V; window.GymRoom.files = { ...window.GymRoom.files, ...f }; return window.GymRoom.load({ dir: HERE, time, props: false }); };
  /** One game: its files, what it needs beside them (need), its class and its sounds. */
  const game = (d, need, Game, Sound) => ({ ...d, async open(o, tell, own, gone) {
    const p = await json('sounds.json'), S = Sound(), made = await sounds(S, v => tell(.4 * v), gone); if (!made || gone()) return null;
    const more = await need(o, await json('arms.json')); if (gone()) { for (const k in more) more[k]?.dispose?.(); return null; } tell(.7);
    const sound = own(new S(p, made)), G = own(new (Game())({ ...o, ...more, later: true, sound: (n, x) => sound.play(n, x) })); return await build(G, v => tell(.7 + .3 * v), gone) ? { G, sound } : null;
  } });
  const BOXING = ['arms.json', 'sounds.json'];
  // measured: these three steps count combinations (stars at 10 / 18 / 26)
  const GAMES = {
    // Chapter 1, first night: he dreams that Brick is a giant. One finger: swipe, tap, hold. Stars by falls: none or one, up to four, more.
    night_shadow: { poster: 'giant.webp', data: ['sounds.json', 'morning.json'], code: ['cast/cast.js', 'giant.js'], files: ['sounds.json', 'morning.json', 'crowd.png', 'cast/brick.glb'], shadows: true, finger: true, measured: [0, 12, 20, 28], state: G => G.stage === 'done' ? 'won' : 'run', stars: s => s.downs > 4 ? 1 : s.downs > 1 ? 2 : 3, async open(o, tell, own, gone) {
      const p = await json('sounds.json'), S = window.GiantSound, made = await sounds(S, v => tell(.4 * v), gone); if (!made || gone()) return null;
      const { lion, moves } = await json('morning.json'), pack = await window.GiantGame.load({ renderer: o.renderer, cast: HERE + 'cast/', here: HERE, v: V, lion, steps: moves }); if (gone()) { for (const k in pack) pack[k]?.dispose?.(); return null; } tell(.7);
      const sound = own(new S(p, made)), G = own(new window.GiantGame({ ...o, ...pack, hints: false, later: true, sound: (n, x) => sound.play(n, x) })); return await build(G, v => tell(.7 + .3 * v), gone) ? { G, sound } : null;
    } },
    // The same night: an old heavy bag that fights back, on a chain that won't last.
    night_bag: game({ poster: 'last-link.webp', code: ['signs.js', 'room/room.js', 'last-link.js'], files: pics('night'), measured: [0, 12, 20, 28] }, async (o, arm) => { await room('night'); return { Lion: new window.LinkArms(arm) }; }, () => window.LinkGame, () => window.LinkSound),
    // The evening before the first fight: Bruno holds the mitts, then Brick takes them.
    fight_prep: game({ poster: 'mitts.webp', code: ['signs.js', 'room/room.js', 'cast/cast.js', 'mitts.js'], files: [...pics('evening'), 'cast/bruno.glb', 'cast/brick.glb'], shadows: true, measured: [0, 12, 20, 28] }, async (o, arm) => {
      const v = V.replace('?v=', ''), body = id => window.GymCast.load(id, { dir: HERE + 'cast/', renderer: o.renderer, version: v }), [Bruno, Brick] = await Promise.all([body('bruno'), body('brick'), room('evening')]); return { Bruno, Brick, Lion: new window.MittsArms(arm) };
    }, () => window.MittsGame, () => window.MittsSound),
    // Chapter 1, the morning after the fair: he runs behind Bruno's bicycle through the waking market. The step counted combinations (6 / 11 / 17).
    morning_prep: { poster: 'morning.webp', data: ['morning.json'], code: ['signs.js', 'cast/cast.js', 'morning.js'], files: ['morning.json', 'cast/bruno.glb'], swipe: true, asks: G => G.final && !G.up && G.finalT > .3 ? 'up' : G.hold && G.hold.t > .12 && G.hintFor, tell: { en: { up: 'Swipe up to jump', down: 'Swipe down to duck', left: 'Swipe left', right: 'Swipe right' }, he: { up: 'החליקו למעלה כדי לקפוץ', down: 'החליקו למטה כדי להתכופף', left: 'החליקו שמאלה', right: 'החליקו ימינה' }, ru: { up: 'Проведите вверх, чтобы прыгнуть', down: 'Проведите вниз, чтобы пригнуться', left: 'Проведите влево', right: 'Проведите вправо' } }, wait: 5.8, measured: [0, 8, 13, 19], async open(o, tell, own, gone) {
      const p = await json('morning.json'), body = own(await window.GymCast.load('bruno', { dir: HERE + 'cast/', renderer: o.renderer, version: V.replace(/^\?v=/, '') })); if (gone()) return; tell(.25); await breathe(); window.BrunoBike.lighten(body, p.bruno); const Bruno = new window.BrunoBike({ body, side: 1 }); await breathe();
      const folk = own(await window.Folk.load({ renderer: o.renderer, json: p.folk })); if (gone()) return; tell(.4); await breathe(); const Lion = own(new window.LionBody(p.lion)); tell(.5); await breathe();
      const made = await sounds(window.RunSound, v => tell(.5 + .4 * v), gone); if (!made || gone()) return;
      const sound = own(new window.RunSound(p.sounds, made)), G = own(new window.MorningRun({ ...o, Lion, Folk: folk, Bruno, moves: new window.Puppet.Moves(p.moves), sound: n => { sound.play(n); if (['crash', 'melon', 'thud'].includes(n)) navigator.vibrate?.(90); else if (n === 'slap') navigator.vibrate?.(45); } }));
      sound.tick = () => { sound.scale(G.scale); sound.progress(.35 * (G.bar || 0) + .65 * G.stats.runners / 7, G.state === 'run'); }; return { G, sound };
    } },
  };
  /** What the borrowed renderer looked like, and how to put it back. */
  function borrow(r, box, e) {
    const demo = e?.fightIQDemo ?? null, rest = { frame() {}, close() {}, closed: false }; if (e) e.fightIQDemo = rest;
    const c = r.domElement, at = c.parentNode, next = c.nextSibling, style = c.getAttribute('style'), size = r.getSize(new THREE.Vector2()), pr = r.getPixelRatio(), keep = {}, sm = { ...r.shadowMap }, clear = r.getClearColor(new THREE.Color()).clone(), alpha = r.getClearAlpha(), target = r.getRenderTarget(), auto = r.info.autoReset, vp = r.getViewport(new THREE.Vector4()), sc = r.getScissor(new THREE.Vector4()), st = r.getScissorTest();
    for (const k of ['outputEncoding', 'toneMapping', 'toneMappingExposure', 'autoClear', 'autoClearColor', 'autoClearDepth', 'autoClearStencil', 'sortObjects', 'localClippingEnabled', 'physicallyCorrectLights']) keep[k] = r[k]; box.prepend(c); c.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%;display:block'); r.setRenderTarget(null); r.setScissorTest(false);
    return () => { if (e) { if (e.fightIQDemo === rest) e.fightIQDemo = demo; e.lastPoseStamp = e.lastRenderStamp = null; } Object.assign(r, keep); r.shadowMap.enabled = sm.enabled; r.shadowMap.type = sm.type; r.shadowMap.autoUpdate = sm.autoUpdate; r.shadowMap.needsUpdate = true; r.info.autoReset = auto; r.setClearColor(clear, alpha); r.setPixelRatio(pr); r.setSize(size.x, size.y, false); r.setViewport(vp.x, vp.y, vp.z, vp.w); r.setScissor(sc.x, sc.y, sc.z, sc.w); r.setScissorTest(st); r.setRenderTarget(target); style === null ? c.removeAttribute('style') : c.setAttribute('style', style); if (at) at.insertBefore(c, next && next.parentNode === at ? next : null); else c.remove(); };
  }
  function play(id, o = {}) {
    const def = GAMES[id]; if (!def) return Promise.resolve({ id, won: false, quit: false, error: 'unknown game', stars: 0 }); now?.end({ quit: true });
    return new Promise(resolve => {
      const lang = CLOSE[o.lang] ? o.lang : 'en', el = (t, css, p) => { const e = D.createElement(t); e.style.cssText = css; p.append(e); return e; }, parent = o.parent || D.body;
      const back = el('div', `position:${parent === D.body ? 'fixed' : 'absolute'};inset:0;z-index:${o.zIndex ?? 2147480000};background:#0a0605;direction:ltr;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent`, parent), box = el('div', 'position:absolute;inset:0;margin:auto;max-width:62vh;touch-action:none;overflow:hidden;background:#0a0605', back); back.className = 'gym-game'; back.setAttribute('role', 'application');
      const hud = el('canvas', 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none', box), load = el('div', 'position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:12px;box-sizing:border-box;padding:0 22px max(40px,env(safe-area-inset-bottom));background:#0a0605 center/cover;color:#fff;font:700 16px system-ui,Arial,sans-serif;text-align:center', box); load.style.backgroundImage = `url("${HERE}${def.poster}${V}")`;
      const say3 = (WORDS[id][lang] || WORDS[id].en).map((t, i) => { const p = el(i ? 'p' : 'h1', `position:relative;margin:0;unicode-bidi:plaintext;text-wrap:balance;text-shadow:0 1px 6px #000,0 0 2px #000;${['font:900 38px/1.05 system-ui,Arial,sans-serif;margin-bottom:4px', 'font:600 16px/1.38 system-ui,Arial,sans-serif;color:#f3dcc0', 'font:800 16px/1.38 system-ui,Arial,sans-serif;color:#fff;margin-bottom:8px'][i]}`, load); p.dir = 'auto'; p.textContent = t; return p; }); el('div', 'position:absolute;inset:22% 0 0;background:linear-gradient(180deg,rgba(10,6,5,0),rgba(10,6,5,.86) 45%,rgba(10,6,5,.96))', load); load.prepend(load.lastChild); void say3;
      const rail = el('div', 'position:relative;width:100%;height:8px;border-radius:9px;background:rgba(10,6,5,.6);box-shadow:0 0 0 1.5px rgba(255,255,255,.35);overflow:hidden', load), bar = el('i', 'display:block;height:100%;width:3%;background:#ffc46b;transition:width .2s', rail), go = el('button', 'position:relative;width:100%;box-sizing:border-box;min-height:56px;border:0;border-radius:16px;font:800 19px system-ui,Arial,sans-serif;background:#ffc46b;color:#2a1000;cursor:pointer', load), note = el('p', 'position:relative;min-height:1.4em;margin:0', load), x = el('button', 'position:absolute;z-index:30;left:10px;top:max(9px,env(safe-area-inset-top));width:44px;height:44px;border:0;border-radius:12px;background:rgba(32,20,16,.72);color:#fbe9d2;font:700 24px system-ui,Arial;cursor:pointer', box); go.type = x.type = 'button'; go.hidden = true; go.textContent = START[lang]; x.textContent = '×'; x.setAttribute('aria-label', CLOSE[lang]);
      const held = [], ac = new AbortController(), on = (t, e, f) => t.addEventListener(e, f, { signal: ac.signal }); let ended = false, begun = false, g = null, pad = null, r = null, giveBack = null, mine = false, last = 0, sum = 0, n = 0, end = 0, step = 0, state = '', falls = 0; const own = v => { if (ended) { v?.dispose?.(); return v; } held.push(v); return v; }, tell = v => { if (!ended) { bar.style.width = 3 + 97 * v + '%'; o.onProgress?.(v); } }, say = s => { if (s !== state) { state = s; if (s === 'floor') falls++; o.onState?.(s); } };
      const run = { id, end(res) {
        if (ended) return; ended = true; if (now === run) now = null; ac.abort(); const s = g?.G.stats || {}, hits = (def.stars ? s.downs : s.hit) | 0, won = !!res.won, stars = !won ? 0 : def.stars ? def.stars(s) : falls > 1 ? 1 : falls || hits > 1 ? 2 : 3, free = f => { try { f(); } catch (e) { console.warn('gym-games', e); } };
        free(() => pad?.dispose()); for (const h of held.reverse()) free(() => h?.dispose?.()); if (r) { free(() => r.renderLists.dispose()); if (mine) { free(() => r.dispose()); free(() => r.getContext().getExtension('WEBGL_lose_context')?.loseContext()); } else free(giveBack); } back.remove(); resolve({ id, won, quit: !!res.quit, error: res.error || null, stars, falls, hits, punches: s.punches | 0, seconds: Math.round((g?.G.real || 0) * 10) / 10, measured: def.measured[stars] });
      } }; now = run;
      const any = () => { if (!g || def.finger) return; const G = g.G; if (G.state === 'won') { if (G.st > (def.wait || 1.3)) run.end({ won: true }); } else if (G.state !== 'run') G.tap(); };
      on(x, 'click', () => run.end({ quit: true })); on(box, 'pointerdown', e => { if (!g || e.target.closest?.('button')) return; e.preventDefault(); g.sound.unlock(); any(); });
      on(window, 'keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return run.end({ quit: true }); } if (g && (e.key === ' ' || e.key === 'Enter') && !e.target?.closest?.('button')) { e.preventDefault(); e.stopImmediatePropagation(); g.sound.unlock(); any(); } });
      const size = () => { if (!g) return; const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight, d = window.devicePixelRatio || 1, q = Math.min(d, 2, 1000 / w); r.setPixelRatio(Math.min(d, [1.5, 1.2, 1, .85][step])); r.setSize(w, h, false); hud.width = Math.round(w * q); hud.height = Math.round(h * q); g.G.resize(w, h); }; on(window, 'resize', size); on(D, 'visibilitychange', () => { const c = g?.sound.c; if (c) D.hidden ? c.suspend() : c.resume(); });
      const frame = t => { if (ended) return; requestAnimationFrame(frame); if (D.hidden || !g) { last = 0; return; } try { const dt = last ? Math.min(.05, (t - last) / 1000) : 1 / 60, G = g.G; last = t; G.frame(dt); if (!begun && G.real > .9) { begun = true; if (G.state === 'intro') G.tap(); } G.draw(); g.sound.tick(G); if (o.volume !== undefined && o.sound !== false && g.sound.out) g.sound.out.gain.value = .92 * Math.max(0, Math.min(1, o.volume)); pad.show(def.swipe ? G.state === 'run' : G.padOn); pad.light(G.lit); const now_ = def.state ? def.state(G) : G.state; say(now_); if (def.finger && now_ === 'won' && (end += dt) > 2.4) return run.end({ won: true }); if (dt < .05) { sum += dt; n++; } if (n === 90) { const a = sum / n; sum = n = 0; if (a > .023 && step < 3) { step++; size(); } } } catch (e) { console.warn('gym-games', e); run.end({ error: String(e?.message || e) }); } };
      // the buttons' places in the measure of the drawing (390 across)
      const spots = () => { const k = 390 / (box.clientWidth || 390), s = pad.spots(); for (const c in s) { s[c].x *= k; s[c].y *= k; s[c].r *= k; } return s; };
      const start = async () => {
        load.onclick = null; note.textContent = ''; load.style.display = 'flex'; rail.style.display = ''; go.hidden = true; begun = false; say('loading');
        try {
          await Promise.all(['pad.js', ...def.code].map(script)); await Promise.all((def.data || BOXING).map(json)); if (ended) return; tell(.2);
          if (!r) { if (o.renderer) { r = o.renderer; giveBack = borrow(r, box, o.engine); } else { mine = true; const c = el('canvas', 'position:absolute;inset:0;width:100%;height:100%;display:block', box); box.prepend(c); r = new THREE.WebGLRenderer({ canvas: c, antialias: true, powerPreference: 'high-performance', stencil: false }); } on(r.domElement, 'webglcontextlost', () => run.end({ error: 'context lost' })); }
          r.shadowMap.enabled = !!def.shadows; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = true; r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.autoClear = r.autoClearColor = r.autoClearDepth = true; r.info.autoReset = true; r.localClippingEnabled = false; r.physicallyCorrectLights = false;
          const made = await def.open({ renderer: r, canvas2d: hud, lang, spots, top: 0 }, v => tell(.2 + .78 * v), own, () => ended); if (ended || !made) return; made.G.tx = { ...made.G.tx, again: NEXT[lang] }; made.sound.mute(o.sound === false);
          pad = new window.FightPad(box, { lang, swipes: def.swipe || def.finger, ...(def.finger ? { asks: () => g?.G.asks, tell: window.GiantGame.TELL[lang], at: () => { const a = made.G.at || {}, k = box.clientWidth / 390, q = {}; for (const c in a) q[c] = a[c] * k; return q; } } : { tell: def.tell?.[lang] }), press: c => { if (!g) return; g.sound.unlock(); def.finger ? g.G.press(c) : g.G.state === 'run' ? g.G[def.swipe ? 'swipe' : 'press'](c) : any(); }, release: c => g?.G.release?.(c) }); pad.show(false); window.FightPad.lessons(made.G, pad, known[id] ||= {}, def.finger ? { live: () => true, id: w => w.teach || w.dir, wait: .12 } : def.swipe ? { name: 'swipe', asks: def.asks } : {}); g = made; size(); g.G.frame(1 / 60); g.G.draw(); await breathe(); if (ended) return; tell(1); rail.style.display = 'none'; go.hidden = false; go.focus({ preventScroll: true }); await new Promise(k => { go.onclick = () => { made.sound.unlock(); k(); }; }); if (ended) return; load.style.display = 'none'; requestAnimationFrame(frame);
        } catch (e) { if (ended) return; console.warn('gym-games', e); for (const h of held.splice(0).reverse()) h?.dispose?.(); g = null; pad?.dispose(); pad = null; if (!r || /WebGL|context/i.test(String(e?.message))) { if (r || typeof THREE === 'undefined') return run.end({ error: String(e?.message || e) }); } note.textContent = FAIL[lang]; load.onclick = start; }
      }; void start();
    });
  }
  /** Fetches what a game needs while the film before it plays. */
  async function preload(id) { const d = GAMES[id]; if (!d || api.off) return false; try { await Promise.all([...(d.data || BOXING).map(json), ...[d.poster, 'pad.js', ...d.code, ...d.files].map(f => fetch(HERE + f + V))]); return true; } catch { return false; } }
  const api = window.GymGames = { off: false, has: id => !api.off && !!GAMES[id], play, preload, stop: () => now?.end({ quit: true }), get playing() { return now?.id || null; } };
})();
