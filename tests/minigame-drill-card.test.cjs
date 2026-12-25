// The coach drills: after the film comes a card (what to do, what passes) and only "Let's go" starts the clock; the strip shows the pass
// mark first and gold afterwards; a lost call says why; the pad lights the called button.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), S = require('./fake-screen.cjs')();
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
window.CallCore = require('../adventure/story/call-core.js'); window.GameDomain = require('../game-domain.js'); const SF = require('../adventure/story-flow.js'); window.StoryFlow = SF; const ST = require('../adventure/story.js'); window.AdventureStory ||= ST;
window.matchMedia = () => ({ matches: false }); window.getComputedStyle = () => ({ visibility: 'visible', getPropertyValue: () => '' }); const A = window.AdventureProgress;
require('../adventure/oldtown.js'); const OT = window.AdventureOldTown, { CareerStore } = require('../career-progress.js');
(async () => {
  const mem = { v: new Map(), getItem(k) { return this.v.get(k) || null; }, setItem(k, x) { this.v.set(k, x); } }, store = new CareerStore(mem); store.create('Q');
  const e = window.app.engine, started = []; S.body.append(e.stage); e.stage.id = 'stageContainer'; e.onImpact = () => {}; e.player = { enabled: true, press: () => true }; e.career = { store, active: null, onFrame: () => {}, onFight: () => {}, finish() { this.active = null; } }; e.targetMode = 'none';
  const ctx = { store, change: async () => !ctx.broken, startTraining: o => { started.push(o); e.career.active = { id: started.length }; }, startFight() {} }; window.ringfighterGame = { store, close() {}, open() {}, apply() {}, startTraining: ctx.startTraining, startFight: ctx.startFight };
  const g = store.game(); g.adventure = A.fresh(); g.adventure.story = { done: ['dream_arrival', 'dream_gym_talk', 'first_brick'], firstBrick: 'lost' }; g.adventure.missions.clean_gym = { stars: 3, value: 100, plays: 1 }; store.game = () => g;
  // the film, stubbed
  const films = []; window.StoryScenes.play = (id, o) => { films.push(id); setTimeout(() => o.onDone({ id, skipped: true }), 5); return true; }; Object.defineProperty(window.StoryScenes, 'sceneIds', { get: () => ['dream_night_training', 'dream_mitts_intro'], configurable: true });
  assert.equal(OT.before(ctx, 'night_shadow', { walked: true, chapterShown: true }), true); await S.tick(60);
  assert.deepEqual(films, ['dream_night_training']); assert.equal(started.length, 0, 'the clock does not start behind the film');
  const card = document.getElementById('sfBeat'); assert.ok(card, 'the card is up'); assert.match(card.textContent, /its button lights up/); assert.match(card.textContent, /match 10 single punches · ★★★ 26/); assert.equal(card.querySelectorAll('.adv-go').length, 1, 'one way on');
  card.querySelector('.sf-beat-main').click(); await S.tick(900); assert.equal(started.length, 1, '"Let\'s go" starts the drill'); assert.equal(document.getElementById('sfBeat'), null);
  // the strip: the pass mark first, then gold
  const run = OT.run; assert.equal(run.id, 'night_shadow'); assert.match(run.ui.txt.textContent, /match 10 /); assert.match(run.ui.count.textContent, /^0\/10/);
  const step = dt => e.career.onFrame({}, dt); while (!run.caller.call) step(.05);
  const want = run.caller.call.seq[0], other = ['jab', 'cross', 'hook', 'uppercut'].find(x => x !== want); e.player.press(other); const calls = document.getElementById('advCalls'); assert.match(calls.textContent, /Wrong button\. It was \w+/); assert.ok(calls.textContent.toLowerCase().includes(want));
  while (!run.caller.call) step(.05); while (run.caller.call) step(.05); assert.match(document.getElementById('advCalls').textContent, /Too late/);
  for (let i = 0; i < 10; i++) { while (!run.caller.call) step(.05); e.player.press(run.caller.call.seq[0]); } step(.01); assert.match(run.ui.txt.textContent, /Passed! 26 for ★★★/); assert.match(run.ui.count.textContent, /^10\/26/);
  // when the drill cannot start the card comes back, now with a way out; it is never the only thing on the screen
  OT.leave?.(); films.length = 0; window.localStorage.removeItem?.('x'); for (const k of [...S.store.keys()]) S.store.delete(k); ctx.broken = true; OT.before(ctx, 'night_shadow', { walked: true, chapterShown: true }); await S.tick(60); document.getElementById('sfBeat').querySelector('.sf-beat-main').click(); await S.tick(900);
  assert.equal(document.getElementById('sfBeat').querySelectorAll('.adv-go').length, 2, 'Let\'s go and Back');
  // every drill of the coach has its how-to line in three languages, and the marks read as pass first
  const town = read('adventure/oldtown.js'), pad = read('fighter-pad.js'); for (const id of ['night_shadow', 'night_bag', 'fight_prep', 'morning_prep', 'advanced_training']) assert.match(town, new RegExp('\\b' + id + ': (ONE_CALL|MORE_CALLS|L\\()'));
  assert.match(pad, /data-called',String\(called===id\)/); assert.match(pad, /data-called',String\(called===dir\)/); assert.match(pad, /v\.tell!=null/, 'the laugh drill does not give its answer away'); assert.match(read('fighter-pad.css'), /\.fp-btn\[data-called=true\]/); assert.match(read('stage-hud.css'), /\.adv-call-now\{\n\s+font-size:clamp\(21px/);
  console.log('minigame-drill-card ok'); process.exit(0);
})().catch(x => { console.error(x); process.exit(1); });
