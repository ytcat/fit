'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const A = require('../adventure-progress.js');
const { CareerStore } = require('../career-progress.js');

(async () => {
  const source = fs.readFileSync(require.resolve('../adventure/oldtown.js'), 'utf8');
  const flow = require('../adventure/story-flow.js');
  const storage = new Map();
  const holder = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key)
  };
  const store = new CareerStore(holder);
  await store.withWrite(() => store.create('Disposable Chapter 1 finale guard'));
  const advance = async data => {
    const result = await store.actionAsync({ type:'adventure', ...data });
    assert.ok(result.ok, JSON.stringify(result));
  };
  for (const step of [...A.dreamSteps.slice(0,3), 'clean_gym', ...A.dreamSteps.slice(3,-1)]) {
    const mission = A.missions.find(m => m.id === step);
    if (step === 'clean_gym') await advance({ adventure:'gym-delivery', pairs:12, play:1 });
    else if (mission) await advance({ adventure:'mission', missionId:step, measured:{[mission.metric]:mission.thresholds[0]} });
    else await advance({ adventure:'story', step, outcome:step === 'first_brick' ? 'lost' : 'won' });
  }
  const key = 'gotr.adv.brick-victory.' + store.current().id;
  const checkpoints = [], launches = [];
  const scenes = { playing:null, sceneIds:['dream_chapter_end'], play:(id, opts) => launches.push({id, opts}) };
  const window = {
    AdventureProgress:A, StoryFlow:flow, FreeWalk:{playing:false}, StoryScenes:scenes,
    ringfighterGame:{store}, gotrBoot:{checkpoint:kind => checkpoints.push(kind)}
  };
  vm.runInNewContext(source, {window, localStorage:holder});
  const resume = () => window.AdventureOldTown.resumeVictoryFilm();
  holder.setItem(key, '1');
  assert.equal(resume(), false, 'a marker without a committed win must not fake a finale');
  assert.equal(holder.getItem(key), null);
  await advance({ adventure:'boss', bossId:'brick', won:true });
  assert.equal(flow.state(store.game(),2).current.id, 'curb_footwork');
  assert.equal(resume(), false, 'old save without a pending finale stays untouched');
  holder.setItem(key, '1');
  scenes.sceneIds = [];
  assert.equal(resume(), false, 'a temporarily missing scene cannot consume the pending finale');
  assert.equal(holder.getItem(key), '1');
  scenes.sceneIds = ['dream_chapter_end'];
  window.FreeWalk.playing = true;
  assert.equal(resume(), false, 'do not interrupt an open city');
  window.FreeWalk.playing = false;
  const persisted = holder.getItem(store.key);
  assert.equal(resume(), true);
  assert.deepEqual(checkpoints, ['brick']);
  assert.deepEqual(launches.map(x => x.id), ['dream_chapter_end']);
  launches[0].opts.onDone({replaced:true});
  assert.equal(holder.getItem(key), '1', 'changing modes mid-film does not consume it');
  assert.equal(holder.getItem(store.key), persisted, 'film replay does not mutate the career record');
  const first = A.missions.find(m => m.id === 'curb_footwork');
  await advance({ adventure:'mission', missionId:first.id, measured:{[first.metric]:first.thresholds[0]} });
  assert.equal(resume(), false, 'a stale marker cannot rewind a player who started Chapter 2');
  assert.equal(holder.getItem(key), null);
  assert.equal(launches.length, 1);
  console.log('PASS Chapter 1 finale guards: no false victory, old profile unaffected, unavailable scene retained, no duplicate award, stale Chapter 2 marker erased');
})().catch(error => { console.error(error); process.exitCode = 1; });
