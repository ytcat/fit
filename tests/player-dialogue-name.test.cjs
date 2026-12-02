const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const story = require('../adventure/story.js');

test('fighter speaker uses selected display name unchanged in all locales, including mixed scripts and markup-like names', () => {
  for (const l of ['en', 'he', 'ru']) {
    for (const name of ['Noa <7>', 'יוסי / Sasha', 'Юрий', 'Guest']) {
      assert.equal(story.speakerName('fighter', l, 'fallback', { name, guest: false }), name);
    }
  }
});

test('guests and empty names retain localized surface fallback; NPC speakers keep their own identity', () => {
  for (const [l, fallback, bruno] of [
    ['en','Lion','Coach Bruno'], ['he','האריה','המאמן ברונו'], ['ru','Лев','Тренер Бруно']
  ]) {
    assert.equal(story.speakerName('fighter', l, fallback, {name: 'Guest 2', guest: true}), fallback);
    assert.equal(story.speakerName('fighter', l, fallback, {name: '  '}), fallback);
    assert.equal(story.speakerName('fighter', l, fallback, null), fallback);
    assert.equal(story.speakerName('bruno', l, undefined, {name: 'Sasha'}), bruno);
  }
});

test('active player is read at render time, with canonical game store taking precedence', () => {
  const prev = global.window;
  try {
    let profile = { name: 'Noa' };
    global.window = {
      ringfighterGame: { store: { current: () => profile } },
      app: { engine: { career: { store: { current: () => ({name: 'Alternate'}) } } } },
    };
    assert.equal(story.speakerName('fighter', 'en'), 'Noa');
    profile = { name: 'Саша' };
    assert.equal(story.speakerName('fighter', 'he'), 'Саша');
  } finally { if (prev === undefined) delete global.window; else global.window = prev; }
});

test('market thought and chapter-one film assign resolved names as text', () => {
  const src = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  assert.match(src('adventure/free-walk/free-walk.js'), /thoughtSpeaker\.textContent=window\.AdventureStory\?\.speakerName\?\.\('fighter',lang\(\),t\('championSpeaker'\)\)/);
  assert.match(src('adventure/story/dream-scenes.js'), /name\.textContent = l \? speaker\(l\.who\)/);
});
