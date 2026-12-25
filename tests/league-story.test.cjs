// Chapter 2, "Junior League": story data, saves, the laugh drill, King Hyena's plan and Nico's parcels (pure rules, no DOM).
const assert = require('node:assert/strict');
global.window = global; const store = new Map(); global.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const A = require('../adventure-progress.js'), F = require('../adventure/story-flow.js'), S = require('../adventure/story.js'), Core = require('../adventure/free-walk/free-walk-core.js');
global.AdventureProgress = A; global.StoryFlow = F; const Form = require('../adventure/league-form.js'), League = require('../adventure/league.js'), { CallDrill } = require('../adventure/story/call-core.js');
const steps = F.chapters[2].steps, main = steps.filter(s => !s.side), langs = ['en', 'he', 'ru'];

// 1. Story data: every step speaks three languages, has a line before and after, and a place in the city.
assert.deepEqual(main.map(s => s.id), ['league_form', 'clean_hands', 'league_kit', 'kids_skateboard', 'rooftop_balloons', 'whistle_chase', 'grandma_groceries', 'crowd_circle', 'fang_form', 'laugh_drill', 'king_hyena']);
for (const s of steps) {
  for (const k of ['title', 'why', 'recap', 'goal', 'unlock']) if (s[k]) for (const l of langs) assert.ok(s[k][l], `${s.id}.${k}.${l}`);
  assert.ok(S.lines[s.id]?.outro?.length, s.id + ' has a line after'); if (!s.side) { assert.ok(Core.storyTarget(s.id), s.id + ' has a place'); assert.ok(Core.text('he', 'goal_' + s.id) !== 'goal_' + s.id, s.id + ' has a street goal'); }
}
assert.deepEqual(main.filter(s => s.stamp != null).map(s => s.stamp), [0, 1, 2], 'three stamps, in order');
for (const [id, w] of Object.entries(Core.STORY_WALKS || {})) if (main.some(s => s.id === id)) { const i = main.findIndex(s => s.id === id); assert.equal(w.after, main[i - 1].id, id + ' walk follows the step before it'); assert.equal(w.to, Core.storyTarget(id)); }

// 2. The form reads the save: a stamp per step, never more.
const g = { adventure: { version: 1, missions: {}, bosses: { brick: { wins: 1, losses: 0 } }, league: { done: ['league_form'] } } };
let st = Form.state(g); assert.equal(st.has, true); assert.equal(st.count, 0);
g.adventure.missions.clean_hands = { stars: 1, value: 3, plays: 1 }; assert.deepEqual(Form.state(g).stamps, [true, false, false]);
g.adventure.missions.whistle_chase = { stars: 2, value: 20, plays: 1 }; g.adventure.missions.crowd_circle = { stars: 3, value: 3, plays: 1 }; st = Form.state(g); assert.equal(st.count, 3); assert.equal(st.signed, false);

// 3. The laugh drill: a big laugh wants Slip then a Straight (jab or cross); a small laugh wants nothing.
const play = f => { const d = new CallDrill('laugh'); while (!d.done) { d.step(1 / 60); if (d.call) f(d, d.t - d.call.start); } return d; };
const good = play((d, t) => { if (d.call.bait) return; if (d.call.at === 0 && t > .8) d.input('slip'); else if (d.call.at === 1 && t > 1.2) d.input(d.calls % 2 ? 'jab' : 'cross'); });
assert.equal(good.misses, 0); const [one, , gold] = A.missions.find(m => m.id === 'laugh_drill').thresholds; assert.ok(good.value >= gold, `a careful player reaches gold (${good.value} >= ${gold})`);
assert.equal(play(() => {}).value, 0, 'standing still all the time pays nothing');
const slow = play((d, t) => { if (d.call.at === 0 && t > .7) d.input('slip'); else if (d.call.at === 1 && t > 1.1) d.input('cross'); }); assert.ok(slow.misses > 0 && slow.value < good.value, 'whoever bites on every laugh scores less'); assert.ok(slow.value >= one);
{ const d = new CallDrill('laugh'); while (!d.call) d.step(1 / 60); assert.equal(d.view().tell, 'big'); assert.equal(d.view().shown, true, 'the first laughs show the moves'); assert.equal(d.input('slip'), 'ignored', 'too early: he is still laughing'); }

// 4. King Hyena: big laugh -> blow, never two small ones in a row, more happens as he tires, the raccoon's tip gives time.
for (const tip of [false, true]) for (let seed = 1; seed < 60; seed++) {
  const k = new League.KingPlan({ seed, tip }); let last = null, laughs = 0, small = 0, open = null; for (let t = 0; t < 90; t += 1 / 60) {
    const a = k.ask(t, 1 - t / 95, true); if (!a) continue;
    if (a.type === 'laugh') { laughs++; assert.equal(open, null); open = a; assert.ok(a.until - t >= (tip ? .89 : .64), 'time to react'); if (a.bait) { small++; assert.notEqual(last, 'small'); assert.ok(k.phase > 0, 'no bait in the first phase'); } last = a.bait ? 'small' : 'big'; }
    if (a.type === 'strike') { assert.equal(open.bait, false, 'a blow only ever follows the big laugh'); open = null; assert.equal(a.moves[0], 'cross'); } if (a.type === 'calm') { assert.equal(open.bait, true); open = null; }
  } assert.ok(laughs >= 10 && small >= 1);
}
assert.deepEqual([1, .67, .66, .34, .33, 0].map(League.KingPlan.phaseOf), [0, 0, 1, 1, 2, 2]);

// 5. Nico's parcels: the number without the gold strokes is in the book exactly once, among four different numbers.
for (let seed = 1; seed < 400; seed++) { const p = new League.Parcels({ seed }); assert.equal(p.items.length, 6); for (const it of p.items) {
  assert.equal(new Set(it.book).size, 4); assert.equal(it.book.filter(x => x === it.real).length, 1); assert.notEqual(it.real, it.shown);
  [...it.shown].forEach((d, i) => assert.equal([...League.SEG[d]].filter(q => !it.gold[i].includes(q)).sort().join(''), [...League.SEG[it.real[i]]].sort().join(''), 'without the gold it reads the real digit')); } }
{ const p = new League.Parcels({ seed: 5 }); assert.equal(p.answer(p.item.book.find(x => x !== p.item.real)), false); while (!p.done) p.answer(p.item.real); assert.equal(p.mistakes, 1); assert.equal(A.starsFor('nico_name', p.mistakes), 3); }

// 6. No text of the new parts is missing a language or uses a dash as punctuation.
const walk = (o, at) => { if (!o || typeof o !== 'object') return; if ('en' in o && 'he' in o) { for (const l of langs) { assert.ok(o[l], at + ' ' + l); assert.ok(l === 'ru' || !/[—–]/.test(o[l]), at + ' ' + l + ' dash: ' + o[l]); } return; } for (const k of Object.keys(o)) walk(o[k], at + '.' + k); };
walk({ c: League.CHOICE, s: League.SUMMARY, l: League.LAUGH, p: League.PHASES, f: Form.TEXT, n: Form.NOTE }, 'league');
// 6. Every played step says what to press and what counts, names the buttons exactly as the pads show them, and a failed try explains itself.
{ const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), P = League.PLAY, pad = read('fighter-pad.js'), town = read('adventure/oldtown.js'), scenes = read('adventure/story/story-scenes.js');
  global.AdventureProgress = globalThis.AdventureProgress = A; const played = ['clean_hands', 'kids_skateboard', 'rooftop_callout', 'rooftop_balloons', 'whistle_chase', 'nico_name', 'influencer_challenge', 'grandma_groceries', 'crowd_circle', 'fang_form', 'laugh_drill', 'king_hyena'];
  assert.deepEqual(Object.keys(P).sort(), [...played].sort());
  const x = { value: 1, landed: 1, took: 12, body: 1, mine: 20, his: 60, hits: 9, bites: 3, catches: 2, slips: 0 };
  const own = ['rooftop_balloons', 'whistle_chase', 'nico_name', 'grandma_groceries']; // these explain themselves on their own screen, once
  for (const id of played) for (const l of ['en', 'he', 'ru']) { const h = League.how(id, l); if (own.includes(id)) assert.equal(h, null, id + ' has one how-to card, its own'); else assert.equal(h.length, id === 'clean_hands' ? 4 : 2); for (const t of h || []) assert.ok(t && t.length <= 125 && !/undefined|NaN/.test(t), `${id} ${l}: ${t}`);
    { const b = P[id].bad(x); assert.equal(b.length, 2, id + ': what happened and one thing to try'); for (const t of b) assert.ok(t[l] && !/undefined|NaN/.test(t[l]), id + ' ' + l); } }
  for (const [id, words] of Object.entries({ clean_hands: ['שמאלה', 'ימינה', 'ראש', 'Влево', 'Вправо', 'Голова'] })) { const all = Object.values(P[id].how).join(' '); for (const t of words) { assert.ok(all.includes(t), id + ' names ' + t); assert.ok(pad.includes("'" + t + "'"), t + ' is on the pad'); } }
  for (const t of ['Slip', 'At him', 'אליו', 'К нему', 'צעד', 'Шаг', 'Нырок']) assert.ok(scenes.includes("'" + t + "'"), t + ' is on the pad of a skill game');
  // The King needs Slip and the body step needs body hits: both must exist on the phone's own pad.
  assert.equal(P.king_hyena.slip, true); assert.match(town, /slipUp: !!window\.League\?\.PLAY\?\.\[bossId\]\?\.slip/); assert.match(pad, /upGuard=\(\)=>!!fight\(\)&&!upSlips\(\)/);
  assert.ok(['jab', 'cross', 'rear_hook', 'uppercut'].every(m => P.kids_skateboard.aim.test(m)) && !P.kids_skateboard.aim.test('guard')); assert.match(town, /target: 'body'/);
  // two failed tries bring the easier one, which is worth one star at most; a pass clears the count
  assert.equal(League.tries.fail('clean_hands', 'p'), 1); assert.equal(League.tries.level('clean_hands', 'p'), 0); League.tries.fail('clean_hands', 'p'); assert.equal(League.tries.level('clean_hands', 'p'), 1); assert.equal(League.tries.level('clean_hands', 'q'), 0); League.tries.clear('clean_hands', 'p'); assert.equal(League.tries.count('clean_hands', 'p'), 0);
  for (const id of played.filter(i => A.missions.some(m => m.id === i))) { const t = A.missions.find(m => m.id === id).thresholds; assert.equal(A.starsFor(id, League.cap(id, t[2])), 1, id); }
  assert.match(town, /redo = easy => \(\) => launch\(ctx, id, \{ walked: true, chapterShown: true, easy \}\)/, 'Try again starts the same step in place, not through the city');
}
// 7. Told before a walk: the clue, its answer and the open question of a step whose next step is a walk; and the city always says where to go.
{ const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), town = read('adventure/oldtown.js'), walk = read('adventure/free-walk/free-walk.js'), C = require('../adventure/casebook.js');
  for (const id of ['league_form', 'clean_hands', 'league_kit', 'fang_form', 'laugh_drill']) assert.ok(C.HOOK[id] || C.GAINS[id] || C.SOLVES[id], id + ' leaves something to tell');
  assert.match(town, /if \(id === 'fang_form'\) \{ await lookAt\('lookSlip', 'slip'\); if \(!same\(\)\) return; await caseBoard\(\); \}/, 'the slip is shown alone before the board asks about it'); assert.match(town, /await lookAt\('lookPoster', 'poster'\); if \(!same\(\)\) return; await stampCard\(null\)/, 'the poster is looked at before the form');
  assert.match(town, /onward: \(\) => \{ owed\.delete\(id\); if \(same\(\)\) tellCard\(id\); \}/, 'the clue has a card of its own after the result');
  for (const s of main) for (const l of langs) { const t = Core.text(l, 'goal_' + s.id); assert.ok(t !== 'goal_' + s.id && t.length > 8, 'goal ' + s.id); }
  assert.match(walk, /Core\(\)\.COPY\['goal_' \+ plan\.step\] \? plan\.step/, 'the sentence stays after a failed try');
  assert.equal([...town.matchAll(/bossWin: '([^']*)'/g)].filter(m => m[1].includes('{b}')).length, 3, 'the boss who was beaten is named');
  assert.match(walk, /chapter === 2\) && ticket\)/, 'an arrival starts the step in place, with no old map under it');
}
// 8. Vix's test is one step with one round. A save that holds the old footwork step, before, in or past it, goes on.
{ const save = (missions, done = ['league_form']) => ({ adventure: { version: 1, story: { done: [] }, missions, bosses: { brick: { wins: 1, losses: 0, free: true } }, league: { done } } }), M = (id, stars, value) => ({ [id]: { stars, value, plays: 1 } });
  const curb = M('curb_footwork', 3, 12), cur = g => F.state(g, 2).current.id;
  assert.equal(cur(save({})), 'clean_hands'); assert.equal(cur(save(curb)), 'clean_hands', 'past the footwork, before the round'); assert.equal(cur(save({ ...curb, ...M('clean_hands', 1, 9) })), 'league_kit'); assert.equal(cur(save(curb, [])), 'clean_hands', 'the form counts as taken');
  A.validate(save(curb).adventure); assert.equal(A.stars(save(curb)), 3, 'its stars still count'); assert.equal(A.level(save(curb)), 2);
  assert.ok(A.missions.some(m => m.id === 'curb_footwork')); assert.equal(F.find('curb_footwork'), null);
  // the walk to her, half walked or arrived, is the walk of the new step; whoever did the footwork stands at her stall already
  assert.deepEqual(Core.parseWalk('{"step":"curb_footwork","phase":"walk","x":1,"z":2}'), { step: 'clean_hands', phase: 'walk', open: false, t: 0, x: 1, z: 2, ry: 0 });
  assert.equal(Core.walkTried(save(curb), 'clean_hands'), true); assert.equal(Core.walkTried(save({}), 'clean_hands'), false); assert.equal(Core.walkDue('clean_hands', null, true), null); assert.ok(Core.walkDue('clean_hands', null, false));
  // the counter names what it counts, the bell brings the stamp, and the thresholds on the card are the ones that pay
  const P = League.PLAY.clean_hands; assert.equal(P.live({ phase: 'round', left: 18, took: 3 }).en, '0:18 · Hits you took: 3'); assert.equal(P.live({ phase: 'round', left: 8, took: 0 }).he, '0:08 · חטפתם: 0'); assert.equal(P.done({ took: 3, full: true }).ru, 'Ты простоял 30 секунд. Пропущено ударов: 3.'); assert.match(P.stars().en, /5 or fewer.★★, 2 or fewer.★★★/);
}
// 9. One star in every step is enough for King Hyena's level, also without the footwork step.
{ const g = { adventure: { version: 1, missions: {}, bosses: {} } }; for (const n of [1, 2]) for (const s of F.chapters[n].steps) if (!s.side && !s.boss && !s.event) g.adventure.missions[s.id] = { stars: 1, value: 1, plays: 1 }; g.adventure.bosses.brick = { wins: 1, losses: 0 };
  assert.equal(A.canChallenge(g, 'king_hyena', false), true, 'one star everywhere'); assert.equal(F.gate(g, 2), null); const l = g.adventure.missions.laugh_drill; delete g.adventure.missions.laugh_drill; assert.equal(A.canChallenge(g, 'king_hyena', false), false, 'not before the last lesson'); g.adventure.missions.laugh_drill = l; assert.equal(A.recordBoss(g, 'king_hyena', true, false).wins, 1); }
// 10. The two papers: both places are far bigger than a finger, the help comes at 10, 20 and 30 seconds, and the clue is told in its sentence.
{ const css = require('fs').readFileSync(require('path').join(__dirname, '../adventure/league.css'), 'utf8'), C = require('../adventure/casebook.js'); assert.deepEqual(Form.LOOK_AT, { hint: 10000, glow: 20000, on: 30000 }); walk(Form.LOOK, 'look'); walk(League.PLAY.clean_hands.goal, 'goal');
  const w = 238, h = w / .8; for (const [z, W, H] of [[0, .96, .2], [1, .36, .19]]) { assert.ok(w * W >= 48 && h * H >= 48, 'zone ' + z + ' on the smallest phone'); assert.match(css, new RegExp(`league-poster-zone-${z}\\{`)); } assert.match(css, /league-poster-zone\{[^}]*min-width:48px;min-height:48px/);
  for (const c of C.CLUES) if (c.chapter === 2) for (const l of langs) if (c.say) assert.match(c.say[l], /[.?!]$/, c.id + ' is told in a sentence'); }
console.log('league-story ok');
