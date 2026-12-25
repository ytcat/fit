const assert = require('node:assert/strict');
const { Delivery, ITEMS, COUNT } = require('../adventure/story/gym-delivery-core.js');
assert.equal(COUNT, 6);
assert.equal(new Set(ITEMS.map(x => x.id)).size, 24);
assert.equal(new Set(ITEMS.map(x => x.family)).size, 6);

function discover(seed) {
  const g = new Delivery(seed);
  const found = new Map();
  // Read each item through the same public reveal method used by the renderer.
  for (let i = 0; i < 12; i += 2) {
    g.tap(i);
    const result = g.tap(i + 1);
    for (const box of g.view().boxes.filter(b => b.state === 'open')) {
      if (!found.has(box.item.id)) found.set(box.item.id, []);
      found.get(box.item.id).push(box.id);
    }
    const pair = g.resolve(result.token);
    assert.equal(g.resolve(result.token), null, 'duplicate animation completion has no side effect');
    assert.equal(pair.kind, result.kind);
  }
  return found;
}
for (const seed of [1, 10, 42, 8128]) {
  const groups = discover(seed);
  assert.equal(groups.size, 6);
  assert.equal(new Set([...groups.keys()].map(id => id.split('-')[0])).size, 6, 'one of each kind: never two alike in another colour');
  assert.ok([...groups.values()].every(ids => ids.length === 2 && ids[0] !== ids[1]));
  const g = new Delivery(seed);
  assert.equal(g.view().boxes.length, 12);
  assert.ok(g.view().boxes.every(b => b.item === null && b.state === 'closed'));
  assert.equal(g.tap(-1), null); assert.equal(g.tap(12), null);
  const pairs = [...groups.values()];
  const [a, sibling] = pairs[0], [b] = pairs[1];
  assert.equal(g.tap(a).kind, 'open');
  assert.equal(g.tap(a), null);
  const miss = g.tap(b);
  assert.equal(miss.kind, 'miss');
  assert.equal(g.tap(sibling), null, 'no third reveal during the animation');
  assert.equal(g.resolve(miss.token + 1), null);
  g.resolve(miss.token);
  assert.equal(g.view().boxes[a].state, 'closed');
  assert.equal(g.view().boxes[b].state, 'closed');
  assert.equal(g.view().matched, 0);
  pairs.forEach(([x, y], index) => {
    assert.equal(g.tap(x).kind, 'open');
    const outcome = g.tap(y);
    assert.equal(outcome.kind, 'match');
    const result = g.resolve(outcome.token);
    assert.equal(result.shelf, index);
    assert.equal(result.completed, index === 5);
    assert.equal(g.tap(x), null);
  });
  assert.equal(g.view().pairs.length, 6);
  assert.ok(g.view().boxes.every(b => b.state === 'shelved'));
  assert.ok(g.completed);
}
assert.notDeepEqual([...discover(1)], [...discover(2)]);
console.log('Gym delivery: 12 cartons, 6 distinct pairs, mismatches, lock, shelf and completion pass');
