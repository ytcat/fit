const assert = require('node:assert/strict');
const { CareerStore } = require('../career-progress.js');
const Flow = require('../adventure/story-flow.js');
const disk = { data: new Map(), fail: false, getItem(k) { return this.data.get(k) || null; },
  setItem(k, v) { if (this.fail) throw Error('disk write failure'); this.data.set(k, v); } };
const store = new CareerStore(disk);
store.create('Gym Delivery');
const submit = (pairs, play = 1) => store.gameAction({type:'adventure', adventure:'gym-delivery', pairs, play});
assert.equal(submit(12).ok, false);
for (const [step, outcome] of [['dream_arrival'], ['dream_gym_talk'], ['first_brick', 'lost']]) {
  assert.ok(store.gameAction({type:'adventure', adventure:'story', step, outcome}).ok);
}
assert.equal(Flow.state(store.game(), 1).current.id, 'clean_gym');
assert.equal(submit(11).ok, false);
assert.equal(submit(12, 2).ok, false);
disk.fail = true;
assert.equal(submit(12).ok, false, 'failed storage does not advance the mission or credit money');
assert.equal(store.wallet().coins, 0);
assert.equal(Flow.state(store.game(), 1).current.id, 'clean_gym');
disk.fail = false;
const paid = submit(12);
assert.ok(paid.ok);
assert.equal(paid.pay, 15);
assert.equal(store.wallet().coins, 15);
assert.equal(Flow.state(store.game(), 1).current.id, 'night_shadow');
assert.equal(submit(12).ok, false, 'the same run cannot pay twice');
const reloaded = new CareerStore(disk);
assert.equal(reloaded.wallet().coins, 15);
assert.equal(reloaded.game().ledger.filter(x => x.rule === 'job-pay-v1').length, 1);
assert.equal(reloaded.game().adventure.missions.clean_gym.plays, 1);
assert.equal(submit(12, 2).pay, 15, 'a separate successful run can receive its own wage');
console.log('Gym delivery: atomic mission and one wage per successful shift pass');
