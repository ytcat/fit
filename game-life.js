/* Game life: puts the player back where he was when the page ended, and gives every wait a way out.
 *
 * iOS ends a web page without telling it (memory, a sleeping app, a lost graphics context). So a small record of where the
 * player is (localStorage, one line) is written when he enters a place and every few seconds after. The next start reads it:
 *   - the page died in play        -> straight back to that place, by itself
 *   - twice at the same place      -> the same, in the lighter picture quality
 *   - three times                  -> the main menu, with one Continue button (lighter quality)
 *   - it ended while the phone was locked or showed another app -> straight back, and it does not count against the place
 *   - the page was closed politely -> the main menu, with one Continue button; a reload of the same tab goes straight back
 * It never writes a result, a coin or a story step: those belong to the career save. It only opens screens that exist.
 * Also here: an error inside one frame does not end an animation loop, a loading cover that does not move gets a way out,
 * lost graphics restart the place, and a refused save stays in memory and is tried again.
 * Loaded first (index.html head). Pure rules: GameLife.rules (tests/game-life.test.cjs). */
(() => {
  'use strict';
  const KEY = 'gotr.life.v1', TAB = 'gotr.life.tab', BEAT_MS = 5000, FALL_MS = 600000, FRESH_MS = 12 * 3600000, KINDS = ['city', 'scene', 'run', 'step', 'after', 'map'];
  const TEXT = {
    en: { back: 'Going back to where you were…', cont: 'Continue where you stopped', slow: 'This is taking too long. Your progress is saved.', gfx: 'The phone stopped the 3D picture. Your progress is saved.', risk: 'The phone stopped the 3D picture and is not saving. Loading again loses what was not saved.', again: 'Load this place again', wait: 'Keep waiting', menu: 'Main menu', save: 'This phone is not saving your progress right now. Keep the game open, it keeps trying.' },
    he: { back: 'חוזרים למקום האחרון…', cont: 'להמשיך מאותו מקום', slow: 'הטעינה נמשכת יותר מדי זמן. ההתקדמות שמורה.', gfx: 'הטלפון עצר את תמונת התלת־ממד. ההתקדמות שמורה.', risk: 'הטלפון עצר את תמונת התלת־ממד ולא שומר. טעינה מחדש תמחק את מה שלא נשמר.', again: 'לטעון שוב את המקום הזה', wait: 'להמשיך לחכות', menu: 'תפריט ראשי', save: 'הטלפון לא שומר כרגע את ההתקדמות. כדאי להשאיר את המשחק פתוח, הוא ממשיך לנסות.' },
    ru: { back: 'Возвращаемся на то же место…', cont: 'Продолжить с того же места', slow: 'Загрузка идёт слишком долго. Прогресс сохранён.', gfx: 'Телефон остановил 3D-картинку. Прогресс сохранён.', risk: 'Телефон остановил 3D-картинку и не сохраняет игру. После новой загрузки несохранённое пропадёт.', again: 'Загрузить это место снова', wait: 'Подождать ещё', menu: 'Главное меню', save: 'Телефон сейчас не сохраняет прогресс. Не закрывайте игру, она продолжает попытки.' }
  };

  // ---- rules (no browser) ----
  const playing = p => !!p && KINDS.includes(p.k);
  const keyOf = p => p.k + ':' + (p.step || p.id || '');
  const text = (v, max) => typeof v === 'string' && v.length <= max && /^[\w.:-]*$/.test(v);
  /** One saved place, checked field by field; anything odd is no place. */
  function place(p) {
    if (!p || typeof p !== 'object' || !KINDS.includes(p.k)) return null; const out = { k: p.k };
    for (const f of ['id', 'step']) if (p[f] != null) { if (!text(p[f], 60)) return null; out[f] = p[f]; }
    for (const f of ['was', 'film']) if (typeof p[f] === 'boolean') out[f] = p[f];
    return out;
  }
  function parse(raw) {
    try {
      const r = typeof raw === 'string' && raw.length < 4000 ? JSON.parse(raw) : null; if (!r || r.v !== 1 || !text(r.sid, 40)) return null;
      const f = r.falls; return { v: 1, sid: r.sid, pid: typeof r.pid === 'string' ? r.pid.slice(0, 90) : '', at: Number.isFinite(r.at) ? r.at : 0, out: ['page', 'restart', 'sleep'].includes(r.out) ? r.out : null, place: place(r.place), back: place(r.back), falls: f && text(f.key, 130) && f.n > 0 && Number.isFinite(f.at) ? { key: f.key, n: Math.min(99, f.n | 0), at: f.at } : null, log: Array.isArray(r.log) ? r.log.slice(-6) : [] };
    } catch { return null; }
  }
  /** What the next start does with the last record: null (nothing to go back to) or { place, auto, low, cause, falls }. */
  function decide(rec, { pid, now, sameTab }) {
    if (!rec || !pid || rec.pid !== pid) return null;
    const recent = rec.falls && Math.abs(now - rec.falls.at) < FALL_MS ? rec.falls : null; // a clock that was set back does not keep an old count alive
    const p = playing(rec.place) ? rec.place : null; if (!p) return rec.back ? { place: rec.back, auto: false, low: !!recent && recent.key === keyOf(rec.back) && recent.n >= 2, cause: 'menu', falls: recent } : null;
    const cause = rec.out === 'restart' ? 'restart' : rec.out === 'page' ? (sameTab ? 'reload' : 'closed') : rec.out === 'sleep' ? 'sleep' : 'died', key = keyOf(p), age = Math.max(0, now - rec.at);
    let falls = recent;
    if (cause === 'died' || cause === 'restart') falls = { key, n: falls && falls.key === key ? falls.n + 1 : 1, at: now };
    const n = falls && falls.key === key ? falls.n : 0;
    return { place: p, auto: cause !== 'closed' && n < 3 && age < FRESH_MS, low: n >= 2, cause, falls };
  }
  const rules = { parse, decide, place, playing, keyOf, FALL_MS, FRESH_MS };
  if (typeof module !== 'undefined') { module.exports = { rules, TEXT }; return; }

  // ---- the record ----
  const doc = document, read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* no storage: the preview page keeps its own copy */ } };
  const last = parse(read(KEY)), sid = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  let sameTab = false; try { sameTab = !!last && sessionStorage.getItem(TAB) === last.sid; } catch { /* none */ } if (window.gotrRestarted) sameTab = true;
  const rec = { v: 1, sid, pid: '', at: 0, out: null, place: null, back: null, falls: last?.falls || null, log: last?.log || [] };
  let armed = false, wroteAt = 0, low = false, busy = false; // armed: the last record has been used, this page may write its own
  const T = () => TEXT[window.app?.lang || doc.documentElement.lang] || TEXT.en, rg = () => window.ringfighterGame, e = () => window.app?.engine, pid = () => { try { return rg()?.store?.current?.()?.id || ''; } catch { return ''; } };
  let named = false; const nameTab = () => { if (named) return; named = true; try { sessionStorage.setItem(TAB, sid); } catch { /* none */ } }; // with this page's first record, not before: a page reloaded while it was still starting has written none, and the tab still belongs to the last one
  function save(now = Date.now()) { if (!armed) return; rec.at = wroteAt = now; const id = pid(); if (id && id !== rec.pid) { if (rec.pid) { rec.back = null; rec.falls = null; if (!playing(rec.place)) rec.place = { k: 'menu' }; } rec.pid = id; } nameTab(); store(); }
  /** A full phone may refuse the new record. The old one must not stay then: it would lead back to a place he has left, and never count a fall. */
  function store() {
    const line = p => JSON.stringify(p), bare = line({ ...rec, log: [] }); for (const text of [line(rec).padEnd(480), bare.padEnd(480) /* always this long, so the next one fits where this one was */, bare]) { for (let n = 0; n < 2; n++) try { localStorage.setItem(KEY, text); return; } catch { try { localStorage.removeItem(KEY); } catch { return; /* no storage at all */ } } }
  }
  const SF = () => window.StoryFlow, O = () => window.AdventureOldTown, F = () => window.FreeWalk, S = () => window.StoryScenes;
  const chapter = g => { try { return SF().chapterOpen(g, 2) ? 2 : 1; } catch { return 1; } }, now2 = () => { const g = rg()?.store?.game?.(); return g ? SF()?.state(g, chapter(g))?.current?.id || null : null; };
  const done = id => { try { const s = SF().find(id); return !!s && !!SF().doneOf(rg().store.game(), s); } catch { return false; } };
  /** The story step a film or skill game belongs to: [step, 'after'] for the film that ends a step. */
  function stepOf(scene) {
    const defs = O()?.defs || {}, all = Object.values(SF()?.chapters || {}).flatMap(c => c.steps || []);
    for (const s of all) if (defs[s.id]?.after === scene && SF().find(s.id)?.chapter === 2 && done(s.id)) return [s.id, 'after'];
    const hit = all.filter(s => s.scene === scene || defs[s.id]?.scene === scene || defs[s.id]?.film === scene), cur = now2(); return [(hit.find(s => s.id === cur) || hit[0])?.id || null, 'scene'];
  }
  /** The player enters a place: written at once, before its loading starts, because loading is when a page dies. */
  function enter(p) {
    if (!armed || !p) return; const old = rec.place;
    if (!playing(p)) { if (old?.k === p.k) return; if (playing(old)) rec.back = old; rec.place = p; save(); return; }
    if (old && old.k === p.k && old.id === p.id && old.step === p.step) return;
    rec.place = p; rec.back = null; save();
  }
  const enterScene = id => { const [step, kind] = stepOf(id); if (kind === 'after') enter({ k: 'after', id, step, film: false }); else if (!/^ch2_/.test(id) || step) enter({ k: 'scene', id, step, was: done(step) }); };
  const enterRun = () => { const r = O()?.run; if (r && !r.ended) enter({ k: 'run', step: r.id, was: done(r.id) }); };
  const shown = q => { const n = doc.querySelector(q); return n && !n.hidden ? n : null; };
  /** What is on the screen now, or null while one screen changes to the next (the last place then stays). */
  function observe() {
    if (shown('dialog.first-menu[open]')) return { k: 'menu' };
    if (F()?.playing) return { k: 'city' }; const scene = S()?.playing; if (scene) { enterScene(scene); return null; }
    if (rec.place?.k === 'after' && !rec.place.film) { rec.place.film = true; save(); } // its film has ended: only the cards after it are left
    const r = O()?.run; if (r && !r.ended) return { k: 'run', step: r.id, was: rec.place?.k === 'run' && rec.place.step === r.id ? rec.place.was : done(r.id) };
    if (shown('#leagueParcels')) return { k: 'step', step: 'nico_name' };
    const map = shown('dialog.adv-dialog[open]') || rg()?.modalTab === 'adventure', beat = shown('#sfBeat'); if (map) return { k: 'map' };
    if (beat && !beat.classList.contains('league-choice')) return { k: 'step', step: now2() };
    if (rg()?.activity && !O()?.run && window.gotrBoot?.mode?.() === 'train') return { k: 'free' };
    return null;
  }

  // ---- going back ----
  let plan = null, planned = false;
  /** Called once by the game shell at start: what to do with the last session. Keeps a Continue for the menu when it is not automatic. */
  function start() {
    if (planned) return plan; planned = true; doors(); const id = pid(); plan = decide(last, { pid: id, now: Date.now(), sameTab }); if (plan && window.gotrOwnReturn) plan.auto = false; // the page around the game asks for the way back itself (GameLife.resume)
    if (last?.pid && last.pid !== id) rec.falls = null;
    if (plan) { rec.falls = plan.falls; rec.back = plan.place; rec.log = [...rec.log, { t: last.at, k: keyOf(plan.place), c: plan.cause, n: plan.falls?.n || 0 }].slice(-6); low = plan.low; if (low) lighter(); if (plan.auto) { rec.place = plan.place; } }
    armed = true; if (plan) save(); return plan;
  }
  /** Films and the town in their lighter form for this page only; the player's own setting is put back in the store. */
  function lighter() { low = true; try { const k = 'gotr.film.quality', old = read(k); window.DreamScenes?.quality?.('low'); if (old === null) localStorage.removeItem(k); else write(k, old); } catch { /* optional */ } }
  function unsee(scene) { try { const p = rg().store.current(); localStorage.removeItem(p?.scopedStory ? 'gotr-scene-' + p.id + ':' + scene : 'gotr-scene-' + scene); } catch { /* it then shows the card instead */ } }
  const uncover = () => window.gotrBoot?.done?.();
  async function toCity() {
    const f = F(); if (!f || f.playing) return !!f?.playing;
    for (let n = 0; n < 2 && f.available?.() !== false; n++) {
      let ok = false; try { const p = f.open({ start: 'resume', resumePosition: true, ...(low || n ? { quality: 'low' } : {}) }); uncover(); ok = !!await p; } catch (x) { console.warn('back to the city', x); }
      if (ok) return true; if (shown('dialog.first-menu[open]') || S()?.playing) return true; f.close?.('quiet');
    }
    uncover(); rg()?.home?.({ story: true }); return true;
  }
  async function go(p) {
    const o = O(), g = rg()?.store?.game?.(); if (!o || !g) return false; window.gotrBoot?.mode?.('adventure'); window.gotrBoot?.adventure?.(pid());
    if (chapter(g) === 1 || !SF()) { uncover(); rg().home({ resumePosition: true }); return true; } // Chapter 1 has its own way back to every place
    if (o.resumeVictoryFilm?.()) return true;
    const ctx = o.caseContext?.(), id = p.step && SF().find(p.step)?.id;
    // the step was finished, but the page ended before its last film, stamp or choice was over: those come now
    if (id && ctx && o.leagueAfter && done(id) && (p.k === 'after' || p.was === false)) {
      const stars = g.adventure?.missions?.[id]?.stars || 0; void Promise.resolve(o.leagueAfter(id, { ok: true, won: true, stars }, true, { filmDone: p.k === 'after' && p.film === true })).catch(x => { console.warn('after the step', x); void toCity(); }); return true;
    }
    if (p.k === 'map') { rg().home({ story: true }); return true; }
    if (ctx && p.k !== 'city') {
      const cur = id && (!done(id) || p.was) ? id : now2(), s = cur && SF().find(cur); if (cur === id && (p.k === 'run' || p.k === 'scene') && F()?.storyNow?.()?.step === id) F().arrive?.(id); // he was already inside the step: no second walk to it
      const walk = F()?.storyWalk?.();
      if (s && !(walk && walk.step === cur) && SF().playable(g, cur)) {
        if (p.k === 'scene' && p.id === s.scene && !done(cur)) unsee(p.id); // cut off in the middle: the film starts again
        try { if (o.before(ctx, cur, { walked: true }) !== false) return true; } catch (x) { console.warn('back to the step', x); }
      }
    }
    return toCity();
  }
  /** Back to the last place (at start, or from Continue in the menu). False: the caller shows the menu. */
  async function resume(p = plan?.place || rec.back) {
    if (busy || !p) return false; busy = true; if (armed && !playing(rec.place)) { rec.place = p; save(); } // written before the fighters load: a page that dies in that loading died on the way to this place
    try {
      const id = pid(), en = e(); if (en?.ensureTrainingBoxer) { let t; const ok = await Promise.race([en.ensureTrainingBoxer(), new Promise(r => { t = setTimeout(() => r(false), 60000); })]); clearTimeout(t); if (!ok) return false; }
      if (!id || pid() !== id) return false; return !!await go(p);
    } catch (x) { console.warn('resume', x); return false; } finally { busy = false; }
  }
  /** Ends this page on purpose and starts it again at the same place (counted, so it cannot go round for ever). */
  let leaving = false;
  function restart(why) {
    if (leaving) return; leaving = true; flush(); if (!playing(rec.place) && rec.back) rec.place = rec.back; rec.out = 'restart'; rec.log = [...rec.log, { t: Date.now(), k: rec.place ? keyOf(rec.place) : '', c: String(why).slice(0, 40), n: 0 }].slice(-6); armed = true; save(); armed = false;
    try { e()?.renderer?.forceContextLoss?.(); } catch { /* already gone */ }
    if (window.gotrReload) window.gotrReload(); else window.location.reload();
  }

  // ---- the watch: one look a second ----
  const css = '.gotr-life{box-sizing:border-box;width:min(340px,86vw);padding:18px;border:1px solid #5b5144;border-radius:12px;background:#14161b;color:#f8f5ef;font:600 16px/1.4 system-ui,sans-serif;text-align:center}.gotr-life::backdrop{background:#0008}.gotr-life p{margin:0 0 14px}.gotr-life button,.gotr-life-continue{display:block;box-sizing:border-box;width:100%;min-height:46px;margin:8px 0 0;padding:0 14px;border:0;border-radius:10px;background:#2a2f38;color:#fff;font:700 16px/1.2 system-ui,sans-serif}.gotr-life button:first-of-type,.gotr-life-continue{background:#ffc24a;color:#241500}.first-menu-scene>.gotr-life-continue{position:absolute;z-index:4;left:50%;bottom:44px;width:min(78%,300px);margin:0;transform:translateX(-50%)}.gotr-life-note{position:fixed;z-index:2147483000;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);width:min(340px,88vw);box-sizing:border-box;padding:10px 14px;border-radius:10px;background:#7a2733;color:#fff;font:600 14px/1.4 system-ui,sans-serif;text-align:center}';
  const make = (tag, cls, t) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (t) n.textContent = t; n.dir = 'auto'; return n; };
  let styled = false; const style = () => { if (styled) return; styled = true; const s = doc.createElement('style'); s.textContent = css; doc.head.append(s); };
  let panel = null; const shut = () => { const p = panel; panel = null; try { p?.box.close(); } catch { /* not open */ } p?.box.remove(); };
  function ask(kind) {
    if (panel?.kind === kind) return; shut(); style(); const w = T(), box = make('dialog', 'gotr-life'); box.lang = window.app?.lang || 'en'; const p = make('p', '', w[kind]); p.setAttribute('role', 'alert');
    const b1 = make('button', '', w.again); b1.type = 'button'; b1.onclick = () => restart(kind); box.append(p, b1);
    if (kind === 'slow' && unsaved()) p.textContent = w.slow.split('. ')[0] + '.';
    if (kind === 'slow') { const b2 = make('button', '', w.wait); b2.type = 'button'; b2.onclick = () => { shut(); still = -40; }; box.append(b2); }
    box.addEventListener('cancel', ev => ev.preventDefault()); doc.body.append(box); panel = { kind, box }; try { box.showModal(); } catch { box.setAttribute('open', ''); }
  }
  /** Progress that only this page holds (the browser refused to store it): starting again would lose it, so only the player may choose that. */
  const keepers = [], unsaved = () => window.gotrNoKeep === true || keepers.some(k => k.held > 0), flush = () => { for (const k of keepers) k.flush(); };
  const lost = () => { try { return e()?.renderer?.getContext?.()?.isContextLost?.() === true; } catch { return false; } };
  /** What the player is waiting for, as text that changes when the wait moves; '' when nothing covers the game. */
  function waiting() {
    const walk = F()?.playing ? shown('dialog.free-walk[open]') : null, film = window.DreamScenes?.debug, game = S()?.debug;
    if (walk) { const rec2 = walk.querySelector('.fw-map-recovery'); return F().snapshot?.()?.busy && (!rec2 || rec2.hidden) ? 'city ' + (walk.querySelector('.fw-town-progress')?.value ?? '') : ''; }
    if (film) return film.phase === 'load' && !film.loadFailed ? 'film ' + film.id : ''; if (game) return e()?.fightIQDemo !== game ? 'game ' + game.id : '';
    // a card that waits for the player's tap may lie over the cover: that is not a wait
    return shown('dialog.sf-gym-transition[open]') && ![...doc.querySelectorAll('dialog[open]')].some(n => !n.matches('.sf-gym-transition,.gotr-life,.adv-dialog')) ? 'cover' : '';
  }
  let sig = '', still = 0, dark = 0, idle = 0, held = false;
  function look() {
    if (doc.hidden || leaving) return; const now = Date.now(), seen = observe();
    if (seen && !(busy && seen.k === 'menu')) enter(seen); if (playing(rec.place) && now - wroteAt >= BEAT_MS) save(now);
    if (lost() && playing(rec.place)) { if (++dark === 1 && e().isPlaying) { held = true; e().isPlaying = false; } /* nobody boxes a round he cannot see */ if (dark === 3) ask(unsaved() ? 'risk' : 'gfx'); if (dark >= 8 && !unsaved() && !window.DreamScenes?.debug?.buying) return restart('graphics'); } else if (dark) { dark = 0; if (held) { held = false; e().isPlaying = true; e().lastRenderStamp = null; } if (panel?.kind === 'gfx' || panel?.kind === 'risk') shut(); }
    const w = waiting(); if (w && w === sig) { if (++still === 25) ask('slow'); } else { sig = w; still = 0; if (panel?.kind === 'slow') shut(); }
    // Nothing on the screen after a story step (no card, city, film, bout or menu): never leave the player in an empty gym.
    const en = e(), empty = !seen && !w && !busy && !S()?.playing && playing(rec.place) && !rg()?.activity && !en?.fightIQDemo && !en?.career?.active && !doc.querySelector('dialog[open]') && window.gotrBoot?.mode?.() !== 'train' && !(O()?.run && !O().run.ended);
    idle = empty ? idle + 1 : 0; if (idle >= 8) { idle = -60; void toCity(); }
  }

  // ---- one bad frame does not end an animation loop ----
  const raf = window.requestAnimationFrame?.bind(window), caf = window.cancelAnimationFrame?.bind(window), runs = new WeakMap(), moved = new Map(), told = new Set();
  function report(x) { const m = String(x?.message || x); if (told.has(m) || told.size > 40) return; told.add(m); setTimeout(() => { throw x; }, 0); } // still an uncaught error for whoever listens, once
  function broken(why) { // the same loop fails again and again: leave the film, or load the place again
    if (S()?.playing) { try { S().stop(); return; } catch { /* then start again */ } } if (!playing(rec.place)) return; flush(); if (unsaved()) ask('risk'); else restart(why);
  }
  if (raf) {
    window.requestAnimationFrame = f => {
      if (typeof f !== 'function') return raf(f); let st = runs.get(f); if (!st) runs.set(f, st = { n: 0, bad: 0, next: 0 });
      const id = raf(ms => {
        moved.delete(id); st.next = 0; let ok = false;
        try { f(ms); ok = true; } catch (x) { report(x); }
        if (ok) { st.n++; st.bad = 0; return; } st.bad++;
        // A callback seen before is a loop: ask for its next frame if the error came before it did so itself.
        if (st.bad >= 120) { st.bad = 0; broken('frame'); } if (st.n >= 2 && !st.next) moved.set(id, window.requestAnimationFrame(f));
      }); st.next = id; return id;
    };
    window.cancelAnimationFrame = id => { let n = 0; while (moved.has(id) && n++ < 200) { const to = moved.get(id); moved.delete(id); id = to; } caf(id); };
  }

  // ---- a refused save stays in memory and is tried again ----
  /** The browser's store with a memory layer: a write that is refused (full, private, blocked) is kept and repeated until it is taken. */
  function keep(real) {
    const held = new Map(); let timer = 0; const put = (k, v) => { if (!real) throw Error('no storage'); real.setItem(k, v); };
    const push = () => { for (const [k, v] of held) try { put(k, v); held.delete(k); } catch { /* next time */ } }, retry = () => { timer = 0; push(); if (held.size) timer = setTimeout(retry, 8000); else note(''); };
    const kept = {
      flush: push,
      getItem: k => held.has(k) ? held.get(k) : real?.getItem(k) ?? null, removeItem: k => { held.delete(k); try { real?.removeItem(k); } catch { /* blocked */ } },
      setItem(k, v) {
        try { put(k, v); held.delete(k); return; } catch { /* below */ }
        if (/career-v1$/.test(k)) try { real.removeItem(k + '-backup'); put(k, v); held.delete(k); return; } catch { /* the older copy did not free enough room */ }
        held.set(k, String(v)); if (!/-backup$/.test(k)) note(T().save); if (!timer) timer = setTimeout(retry, 8000);
      },
      get held() { return held.size; }
    };
    keepers.push(kept); return kept;
  }
  let noteEl = null, noted = false;
  function note(t) { if (!t) { noteEl?.remove(); noteEl = null; return; } if (noted || !doc.body) return; noted = true; style(); noteEl = make('p', 'gotr-life-note', t); noteEl.setAttribute('role', 'status'); const open = [...doc.querySelectorAll('dialog[open]')].pop(); (open || doc.body).append(noteEl); setTimeout(() => { noteEl?.remove(); noteEl = null; }, 9000); }

  /** The menu's Continue: one tap back to the last place. `load` is the menu's own loading of the fighters. */
  function menuButton(scene, load) {
    const p = rec.back; if (!p || rec.pid && rec.pid !== pid()) return null; style(); const b = make('button', 'gotr-life-continue'); b.type = 'button'; b.append(make('span', '', T().cont));
    b.onclick = async () => { if (b.disabled) return; b.disabled = true; let ok = false; try { ok = await load(b); } catch { /* shown by the menu */ } if (ok) { if (!await resume(p)) window.GameMainMenu?.show(); } else b.disabled = false; }; scene.append(b); return b;
  }

  doc.addEventListener('visibilitychange', () => { if (doc.hidden) { flush(); if (rec.out !== 'restart' && playing(rec.place)) { rec.out = 'sleep'; save(); } } else { if (rec.out === 'sleep') { rec.out = null; save(); } dark = Math.min(dark, 1); still = idle = 0; } });
  window.addEventListener('pagehide', () => { flush(); if (rec.out !== 'restart') { rec.out = 'page'; save(); } });
  window.addEventListener('pageshow', ev => { if (ev.persisted && rec.out === 'page') { rec.out = null; save(); } });
  // The screens are opened through these doors by everybody; the record is written before their loading starts.
  function doors() {
    const f = F(); if (f?.open && !f.open.life) { const open = f.open; f.open = o => { if (!f.playing) enter({ k: 'city' }); return open(o); }; f.open.life = true; }
    const s = S(); if (s?.play && !s.play.life) { const play = s.play; s.play = (id, o) => { enterScene(id); return play(id, o); }; s.play.life = true; }
    const g = rg(); for (const k of ['startFight', 'startTraining']) if (g?.[k] && !g[k].life) { const fn = g[k]; g[k] = o => { enterRun(); return fn(o); }; g[k].life = true; }
  }
  const from = last && playing(last.place) && !(last.out === 'page' && !sameTab); if (from) { doc.documentElement.setAttribute('data-boot-text', T().back); }
  setInterval(() => { try { doors(); if (planned) look(); } catch (x) { report(x); } }, 1000);
  window.GameLife = { start, resume, restart, enter, menuButton, keep, doors, lighter, rules, returned: !!from, get low() { return low; }, get place() { return rec.place; }, get back() { return rec.back; }, get log() { return rec.log; }, get waiting() { return waiting(); } };
})();
