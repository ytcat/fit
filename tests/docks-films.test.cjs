// Chapter 1 films 11-12 (docs/adventure/FILMS.md): the Docks before and after the bare-knuckle fight, fight night before the
// rematch with Brick and the chapter ending. Scene data, story wiring, the Docks set (lane through the crowd, cash on the drum).
const assert = require('assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const C = require('../adventure/story/dream-core.js'), D = require('../adventure/story/docks-core.js');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

// every scene and variant validates; every line has EN, HE and RU; durations cover the last line
const all = { ...D.scenes, docks_loss: D.variants.dream_docks_after.loss, night_won: D.variants.dream_fight_night.won };
for (const [id, s] of Object.entries(all)) {
  assert.deepStrictEqual(C.validate(s), [], id + ' invalid');
  for (const l of s.lines) for (const k of ['en', 'he', 'ru']) assert.ok(String(l.text[k] || '').trim(), `${id} line at ${l.t} lacks ${k}`);
  assert.ok(s.lines[s.lines.length - 1].t < s.duration, id + ' ends before its last line');
  for (const a of Object.values(s.actors)) assert.ok(C.RIGS.includes(a.rig), `${id}: rig ${a.rig} not in DreamCore.RIGS`);
}
assert.ok(C.RIGS.includes('rourke'));
// outfits follow the place (owner's rule): track pants and wraps at the Docks, the kit in the gym
for (const id of ['dream_docks', 'dream_docks_after']) assert.strictEqual(D.scenes[id].outfit.fighter, 'track_wraps');
for (const id of ['dream_fight_night', 'dream_chapter_end']) assert.strictEqual(D.scenes[id].outfit.fighter, 'kit');
// Rourke is the speaker 'hook' (adventure/story.js who.hook) played by the rig 'rourke'
assert.strictEqual(D.scenes.dream_docks.actors.hook.rig, 'rourke');
// the purse names the real prize (game-domain.js storyRewards.docks_fight)
const prize = +read('game-domain.js').match(/docks_fight:(\d+)/)[1];
assert.ok(D.scenes.dream_docks_after.lines[0].text.en.includes(String(prize)), 'purse line must name ' + prize);

// Keep the mystery: only a generic label and a partial face are shown after
// a win; fighter looks before the stranger retreats, and the loss is unchanged.
const docksWin=D.variants.dream_docks_after.win, docksLoss=D.variants.dream_docks_after.loss;
const warning=docksWin.lines.find(l=>l.who==='offscreen');
assert.equal(warning.text.he, 'היית אמור לסיים את זה מהר.');
assert.equal(warning.text.en, 'You were supposed to end it fast.');
assert.equal(warning.text.ru, 'Ты должен был быстро с этим покончить.');
assert.equal(warning.who, 'offscreen');
assert.deepEqual(require('../adventure/story.js').who.offscreen.name,{en:'A voice',he:'קול מהקהל',ru:'Голос из толпы'});
assert.equal(docksWin.actors.offscreen.rig,'docks_stranger');
assert.equal(C.sample(docksWin,8.59).actors.offscreen.act, 'off');
assert.equal(C.sample(docksWin,8.61).actors.offscreen.act, 'idle');
const whisper=C.sample(docksWin,warning.t+.1);
assert.equal(whisper.actors.offscreen.act,'idle');
assert.equal(whisper.actors.offscreen.walking,false);
assert.equal(whisper.actors.offscreen.look,'hook');
assert.ok(Math.hypot(whisper.actors.offscreen.x-whisper.actors.hook.x,whisper.actors.offscreen.z-whisper.actors.hook.z)<1.4);
assert.equal(C.sample(docksWin,10.4).actors.fighter.look,'offscreen');
assert.equal(C.sample(docksWin,10.4).actors.offscreen.look,'fighter');
assert.equal(C.sample(docksWin,10.4).actors.offscreen.walking,false);
const aisle=C.sample(docksWin,13.05).actors.offscreen;
assert.equal(aisle.walking,true);
assert.ok(Math.abs(aisle.x-.15)<.3 && aisle.z< -3);
assert.equal(C.sample(docksWin,16.1).actors.offscreen.act,'off');
assert.equal(docksWin.playTailAfterDialogue,true);
assert.equal(docksWin.intro,undefined,'no automatic map in the victory film');
assert.equal(docksWin.lines.at(-1).text.en,'A black wrap. Gold stitch.');
assert.equal(docksWin.camera.find(k=>k.t===15.72).cut,true,'win has a separate insert of the hand wrap');
assert.ok(!docksLoss.lines.some(l=>l.text.en==='A black wrap. Gold stitch.'),'loss does not reveal wrap');
assert.ok(!docksLoss.actors.offscreen && !docksLoss.lines.some(l=>l.who==='offscreen'));
assert.ok(docksWin.lines.every(l=>l.who!=='fighter'));
assert.deepEqual(D.scenes.dream_advanced_training.lines.map(l=>l.text.he),[
  'יפה. עכשיו תעשה את זה שוב לאט.', 'את החלק שניצחתי בו?', 'את החלק שכמעט הפסדת בו.'
]);
for(const rematch of Object.values(D.variants.dream_fight_night)){
  assert.deepEqual(rematch.lines.map(l=>l.text.he),['אתה מוכן?','נולדתי מוכן.']);
  assert.ok(rematch.actors.hazel && rematch.actors.pip && rematch.actors.bruno);
  assert.equal(C.sample(rematch,11).actors.fighter.act,'guard');
}
assert.deepEqual(D.scenes.dream_chapter_end.lines.map(l=>l.text.he),[
  'זה בשבילך. ויקס מחכה לך בשוק.', 'עדיין מסתכל עליו?',
  'כן. אם יהיה לי קרב מולו יום אחד, אתה בפינה שלי?', 'תשאל אותי כשיהיה לך קרב. עכשיו תעזור לי לסגור.'
]);
assert.equal(D.scenes.dream_chapter_end.finaleStage,'outro');

// Docks cameras stay inside the crowd ring (arena-sets.js docks crowd: inner radius 3.1, jitter 0.16), except the entrance shots
for (const s of [D.scenes.dream_docks, D.variants.dream_docks_after.win, D.variants.dream_docks_after.loss])
  for (const k of s.camera) assert.ok(Math.hypot(k.pos[0], k.pos[2]) < 2.75, `camera at ${k.t}s stands in the crowd (${k.pos})`);
// they end inside the circle, Rourke waits in it
const end = C.sample(D.scenes.dream_docks, D.scenes.dream_docks.duration - .01).actors;
for (const k of ['fighter', 'bruno', 'hook']) assert.ok(Math.hypot(end[k].x, end[k].z) < 2.6, k + ' must end inside the circle');

// the Docks set: the hangar of the fight, a lane through the crowd from the quay door, banded notes on the drum
const arena = read('arena-sets.js');
assert.match(arena, /\(z<0&&Math\.abs\(x-\.15\)<\.62\)/, 'lane through the crowd');
assert.match(arena, /cash on a barrel/);
const sets = read('adventure/story/docks-sets.js');
assert.match(sets, /ArenaSets\.build\('docks'/); assert.match(sets, /objects\.tune/);
assert.match(read('adventure/story/dream-scenes.js'), /set\.objects\.tune\(scene, set\)/);

// story wiring: the step films and the after films
const flow = read('adventure/story-flow.js'), town = read('adventure/oldtown.js');
assert.match(flow, /beat: 10, scene: 'dream_docks'/); assert.match(flow, /beat: 12, scene: 'dream_fight_night'/);
assert.match(town, /docks_fight: \{ kind: 'story_fight', venue: 'docks', cast: 'rourke', after: 'dream_docks_after'/);
assert.match(town, /BOSS_SCENE = \{ brick: \[null, 'dream_chapter_end'\]/);
assert.match(town, /\(S\.sceneIds \|\| \[\]\)\.includes\(s\.scene\)/, 'an unregistered film must fall back to the lines');
assert.match(town, /outcome: SF\(\)\.firstBrick\(g\) \|\| undefined/, 'fight night picks the variant for a won first fight');
// both files load, after the modules they need
const html = read('index.html'), at = f => html.indexOf(f);
assert.ok(at('docks-core.js') > at('dream-core.js') && at('docks-core.js') > 0);
assert.ok(at('docks-sets.js') > at('story-sets.js') && at('docks-sets.js') > at('arena-sets.js'));
const manifest = JSON.parse(read('offline-manifest.json')).urls.join(' ');
for (const f of ['docks-core.js', 'docks-sets.js']) assert.ok(manifest.includes(f), 'offline manifest lacks ' + f);
console.log('docks-films: ok', Object.keys(all).length, 'scenes');
