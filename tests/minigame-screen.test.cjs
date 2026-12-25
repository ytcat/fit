// What a player sees around a trial (story-scenes.js), run in node with a stand-in screen: the card before the first play, the safe
// practice, the lit button, why a try went wrong, the question before leaving, and the pass mark as the goal.
const assert = require('node:assert/strict'), S = require('./fake-screen.cjs')(), G = window.GotrGlossary;
const find = (r, c) => r.ui.d.querySelector('.' + c), txt = (r, c) => find(r, c)?.textContent || '', games = ['rooftop_barrage', 'cut_him_off', 'hustlers_bet'];
async function open(id, opts = {}) { const box = { done: null }; assert.equal(window.StoryScenes.play(id, { reducedMotion: true, onDone: r => { box.done = r; }, ...opts }), true); await S.tick(30); const r = window.StoryScenes.debug; assert.ok(r?.sim, id + ' runs: ' + JSON.stringify(box.done)); return Object.assign(box, { r, frames(sec, each) { for (let t = 0; t < sec && !r.closed; t += 1 / 60) { each?.(r.sim); r.frame(1 / 60); } } }); }
const quitBtn = r => r.ui.d.querySelectorAll('.story-quit').find(b => !b.classList.contains('story-retry'));
const press = (r, k) => { r.ui.keys[k].fire('pointerdown'); r.ui.keys[k].fire('pointerup'); };
(async () => {
  for (const lang of ['en', 'he', 'ru']) for (const id of games) {
    window.app.lang = lang; const g = await open(id), { r } = g; g.frames(4);
    // the card waits: time stands still, stray taps on the pad and keys do nothing
    assert.equal(r.sim.t, 0, id + ' waits for the player'); press(r, 'up'); S.key('ArrowLeft'); S.key('j'); g.frames(1); assert.equal(r.sim.t, 0); assert.equal(find(r, 'story-tutorial').hidden, false);
    const card = txt(r, 'story-tutorial'), T = window.AdventureProgress.missions.find(m => m.id === r.sim.r.missionId).thresholds, pass = id === 'rooftop_barrage' ? 12 - T[0] : id === 'cut_him_off' ? 5 : T[0];
    assert.ok(txt(r, 'story-marks').includes(String(pass)), `${id} ${lang} names what passes: ${txt(r, 'story-marks')}`); assert.ok(txt(r, 'story-marks').includes('★★★'), 'gold is the extra');
    for (const e of [r.ui.d]) for (const n of e.all()) if (lang !== 'en' && n._text) assert.ok(!/[A-Za-z]{2,}/.test(G.strip(n._text).replace(/\b[JKL]\b/g, '')), `${id} ${lang} untranslated: ${n._text}`);
    assert.ok(!/\{\w\}/.test(card), card); if (lang === 'en') assert.match(card, /Let's go/);
    r.ui.goBtn.click(); g.frames(.3); assert.ok(r.sim.t > 0, 'Let\'s go starts it'); assert.equal(find(r, 'story-tutorial').hidden, true);
    // × and Escape ask; "Keep playing" goes on, "Leave" leaves
    const t0 = r.sim.t; quitBtn(r).click(); g.frames(2); assert.equal(r.sim.t, t0, 'the game holds still while it asks'); assert.equal(g.done, null); assert.ok(find(r, 'story-ask')); press(r, 'up');
    find(r, 'story-ask').querySelectorAll('.story-btn')[0].click(); assert.equal(find(r, 'story-ask'), null); g.frames(1.2); assert.ok(r.sim.t > t0);
    S.key('Escape'); assert.ok(find(r, 'story-ask')); S.key('Escape'); assert.equal(find(r, 'story-ask'), null); await S.tick(450); assert.equal(r.ui.d.fire('cancel').defaultPrevented, true); assert.ok(find(r, 'story-ask'), 'the phone\'s Back asks too'); assert.equal(r.closed, false);
    find(r, 'story-ask').querySelectorAll('.story-btn')[1].click(); assert.deepEqual(g.done, { id, skipped: true, quit: true }); assert.equal(S.body.children.length, 0);
  }
  window.app.lang = 'en';
  { // practice: a few balloons that count for nothing, then the card again
    const g = await open('rooftop_barrage'), { r } = g; r.ui.tryBtn.click(); g.frames(1); assert.match(txt(r, 'story-goal'), /Practice/); g.frames(12); assert.equal(r.intro, 1, 'back to the card'); assert.equal(r.result, null ?? r.result); assert.ok(!r.result, 'nothing was recorded'); assert.equal(find(r, 'story-tried').hidden, false);
    r.ui.goBtn.click(); assert.equal(r.sim.t, 0, 'a fresh game'); assert.equal(r.sim.i, 0);
    // the button that is asked for lights up on the pad and stands large in the middle; a miss says why
    let lit = 0, why = new Set(); const want = new Set();
    g.frames(14, sim => { const p = sim.view().prompt, on = Object.entries(r.ui.keys).filter(([, b]) => b.dataset.active === 'true').map(([k]) => k); if (p && on.length) { assert.deepEqual(on, [r.shown = on[0]]); if (on[0] === p) { lit++; want.add(p); } } for (const n of r.ui.d.querySelectorAll('.story-pop')) why.add(n.textContent); });
    assert.ok(lit > 60 && want.size >= 3, 'the right button is lit'); assert.ok([...why].some(x => /Splashed! Too late/.test(x)), [...why].join('|'));
    press(r, 'down'); r.finish({ skipped: true });
  }
  { // a wrong answer names the right one; a played-out game keeps its result when × is pressed
    const g = await open('rooftop_barrage'), { r } = g; r.ui.goBtn.click(); const why = new Set(); let i = -1;
    g.frames(60, sim => { const v = sim.view(); if (v.prompt && v.i !== i) { i = v.i; press(r, i === 0 ? 'down' : v.prompt); } for (const n of r.ui.d.querySelectorAll('.story-pop')) why.add(n.textContent); });
    assert.ok([...why].includes('✕ Splashed! Wrong button. It was ↑ Slip'), [...why].join('|')); assert.ok(r.result && r.result.stars >= 1, 'finished: ' + JSON.stringify(r.result)); await S.tick(20);
    assert.match(txt(r, 'story-result-need'), /★★★ stay completely dry/); quitBtn(r).click(); assert.equal(g.done.skipped, false); assert.equal(g.done.mission.stars, r.result.stars);
  }
  { // pressed while the scene still loads: it starts when it is there
    window.StoryScenes.play('hustlers_bet', { onDone() {} }); const r = window.StoryScenes.debug; assert.equal(r.sim, null); r.ui.goBtn.click(); await S.tick(40); assert.equal(r.intro, 0); r.finish({ skipped: true });
  }
  { // failing says what is needed; "Try again" starts at once with another order
    const g = await open('hustlers_bet'), { r } = g; r.ui.goBtn.click(); const first = r.sim.events.join(); g.frames(30, sim => { if (sim.phase === 'feint') press(r, 'straight'); }); await S.tick(20); assert.equal(r.result.stars, 0); assert.match(txt(r, 'story-result-need'), /To pass: 4 hits/);
    find(r, 'story-result').querySelectorAll('.story-btn')[0].click(); assert.notEqual(r.sim.events.join(), first); g.frames(.5); assert.ok(r.sim.t > 0, 'no card in the way of a retry');
    // the offer says what is at stake, both arrows are lit
    r.sim.hits = 6; r.sim.phase = 'offer'; r.sim.until = r.sim.t + 9; g.frames(.1); assert.match(txt(r, 'story-note'), /8 hits.*4 hits/); assert.equal(r.ui.keys.up.dataset.active + r.ui.keys.down.dataset.active, 'truetrue'); r.finish({ skipped: true });
  }
  { // Nico's parcels: the light falls above a finger, mistakes are counted on the screen, leaving asks once something was found
    const Lg = require('../adventure/league.js'); let out = 'open'; const p = Lg.parcels({ lang: 'en', seed: 7, onDone: r => { out = r; } }), d = document.getElementById('leagueParcels'), cv = d.querySelector('.league-parcels-label'), P = p.rules;
    assert.match(d.querySelector('.league-parcels-miss').textContent, /Wrong taps: 0 · ★★★ up to 2/); const rows = () => d.querySelectorAll('.league-parcels-row'); rows().find(b => b.textContent !== P.item.real).click(); assert.match(d.querySelector('.league-parcels-miss').textContent, /Wrong taps: 1 /);
    let lamp = null; const ctx = cv.getContext(); cv.getContext = () => new Proxy(ctx, { get: (t, k) => k === 'createRadialGradient' ? (x, y) => { lamp = [x, y]; return { addColorStop() {} }; } : t[k], set: () => true }); cv.fire('pointermove', { clientX: 195, clientY: 422, pointerType: 'mouse' }); const mouse = lamp[1]; cv.fire('pointermove', { clientX: 195, clientY: 422, pointerType: 'touch' }); assert.ok(lamp[1] < mouse - 10, 'above the finger');
    const quit = d.querySelector('.league-parcels-quit'); quit.click(); assert.equal(out, 'open'); assert.match(quit.textContent, /start over/); quit.click(); assert.equal(out, 'open', 'a double tap is one question'); await S.tick(420); quit.click(); assert.equal(out, null);
  }
  { // Bruno's delivery: 12 cartons on the floor, none on another's place; Leave asks first
    const core = window.GymDeliveryCore = require('../adventure/story/gym-delivery-core.js'); window.GymDeliveryArt = require('../adventure/story/gym-delivery-art.js'); const art = window.GymDeliveryArt.kit(THREE), at = Array.from({ length: core.COUNT * 2 }, (_, i) => art.pos(i));
    at.forEach((a, i) => { assert.ok([a.x, a.z, a.scale, a.halfWidth].every(Number.isFinite) && a.scale > .8, 'carton ' + i); assert.ok(Math.abs(a.cellX) + a.halfWidth <= 3.1 && a.cellZ >= -2.6 && a.cellZ <= 2.3, 'on the floor, clear of the shelf and of the Fighter'); at.forEach((b, j) => { if (j > i) assert.ok(Math.abs(a.cellX - b.cellX) >= a.halfWidth + b.halfWidth || Math.abs(a.cellZ - b.cellZ) >= 1.53, `cartons ${i} and ${j} have their own place`); }); });
    THREE.WebGLRenderer = class { constructor() { this.domElement = new S.El('canvas'); } setPixelRatio() {} setSize() {} setScissorTest() {} setViewport() {} setScissor() {} render() {} dispose() {} }; window.ResizeObserver = class { observe() {} disconnect() {} }; window.devicePixelRatio = 1; window.cancelAnimationFrame = () => {}; window.matchMedia = () => ({ matches: true });
    require('../adventure/story/gym-delivery.js'); let out = null; assert.equal(window.GymDelivery.open({ lang: 'en', onSave: async () => ({ ok: true }), onDone: r => { out = r; } }), true);
    const d = S.body.querySelector('.gym-delivery'), leave = d.querySelector('.gym-delivery-head').querySelector('.story-btn'); assert.match(d.querySelector('.gym-delivery-count').textContent, /0 \/ 6/); assert.equal(d.querySelectorAll('.gym-delivery-carton').length, 12);
    leave.click(); assert.equal(out, null); assert.match(d.querySelector('.gym-delivery-status').textContent, /Leave\? You will start over/); await S.tick(400); leave.click(); assert.deepEqual(out, { skipped: true });
  }
  console.log('minigame-screen ok'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
