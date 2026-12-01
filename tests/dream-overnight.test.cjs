'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../adventure/story/dream-core.js');
const { scenes } = require('../adventure/story/overnight-core.js');
test('the localized Chapter 1 overnight films have valid, staged timelines', () => {
  assert.deepEqual(Object.keys(scenes), ['dream_fair_invite', 'dream_fair_departure', 'dream_morning_rematch']);
  for (const s of Object.values(scenes)) {
    assert.deepEqual(C.validate(s), []);
    assert.equal(s.chapter, 1);
    assert.ok(s.tap && s.playTailAfterDialogue && s.plant);
    assert.ok(s.lines.every(l => l.hold && C.sample(s, l.t + C.SETTLE).line === l));
    assert.ok(C.sample(s, s.duration).done);
  }
  assert.equal(scenes.dream_fair_invite.lines.map(l=>l.text.he).join(' '), 'מספיק להיום. קח ערב חופשי. יש יריד פתוח לא רחוק, לך תיהנה קצת. ואל תסתבך, מחר יש לך קרב חשוב.');
  assert.equal(scenes.dream_fair_departure.lines[0].text.he, 'טוב, הגיע הזמן לישון. מחר יום חשוב.');
  assert.equal(scenes.dream_morning_rematch.lines[0].text.he, 'בוקר טוב. יש לנו עד הערב. בוא נתחיל בחימום.');
});
test('the night/dawn cut progresses only after the Lion passes the sleeping alcove', () => {
  const s = scenes.dream_morning_rematch;
  const frames = [1, 4.1, 5.23, 6.29, 7.9, 9.4].map(t => C.sample(s,t));
  assert.deepEqual(frames.map(f=>f.actors.fighter.act), ['idle','off','off','off','idle','guard']);
  assert.equal(frames[0].props.lighting[0], 0);
  assert.equal(frames[1].props.lighting[0], 0);
  assert.ok(Math.abs(frames[2].props.lighting[0] - .5) < .002);
  assert.equal(frames[3].props.lighting[0], 1);
  assert.equal(frames[4].line.who,'bruno');
  assert.ok(frames[1].camera.shot < frames[2].camera.shot && frames[3].camera.shot < frames[4].camera.shot);
});
