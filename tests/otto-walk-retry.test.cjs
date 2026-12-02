// Drive the actual shop callbacks with a failing street boundary. The browser
// route covers natural timing and touch. This test isolates progress writes.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function main() {
  const events = [];
  let film, retry, opens = 0;
  const store = {
    current: () => ({ id: 'disposable' }), game: () => ({}),
    actionAsync: async action => { events.push(action.step); return { ok: true }; }
  };
  const window = {
    ringfighterGame: { store, adventureRecovery: attempt => { retry = attempt; } },
    StoryFlow: { copy: { en: {} }, find: () => ({}), doneOf: () => false, playable: () => false },
    AdventureProgress: { level: () => 1, blockedByGymShift: () => false },
    GameDomain: { freeMode: () => true },
    StoryScenes: { sceneIds: ['dream_otto_shop'], play: (id, options) => { film = options; } },
    FreeWalk: {
      available: () => true, storyWalk: () => ({ step: 'bag_drill' }),
      open: async opts => { assert.equal(opts.walk, 'bag_drill'); return ++opens > 1; },
      arrive: step => events.push('arrived:' + step)
    }
  };
  const document = { body: { classList: { remove() {} } }, getElementById: () => null, querySelector: () => null };
  vm.runInNewContext(fs.readFileSync('adventure/oldtown.js', 'utf8'), { window, document, console });
  window.AdventureOldTown.shop({ store }, 'buy_heavy_bag');
  assert.equal(await film.onBuy(), true);
  film.onDone({});
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(events, ['buy_heavy_bag'], 'a renderer failure cannot record arrival at Bruno');
  assert.equal(opens, 1);
  assert.equal(typeof retry, 'function', 'offer an explicit street retry');
  assert.equal(await retry(), true);
  assert.equal(opens, 2);
  assert.deepEqual(events, ['buy_heavy_bag'], 'retry does not buy or arrive');
}
main().then(() => console.log('PASS Otto failure and retry preserve purchase and destination'))
  .catch(error => { console.error(error); process.exitCode = 1; });
