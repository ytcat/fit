// Owner 2026-11-22 (iPhone, two-sided drill after the market street fight): "Where are lion hands?" The street bout's bare-hand
// dressing (ringless-venues.js) stayed installed while the story moved on (after-film, Otto's shop, the drill): the outfit went
// back to the kit but the gloves stayed hidden, so the Fighter had no hands. A finished story bout now gives everything back
// and is never dressed again; every story film/scene releases it first.
const assert = require('assert'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const R = read('ringless-venues.js');
assert.match(R, /view\.gymFight \|\| view\.ringlessDone\) return false/, 'a released bout is never dressed again');
assert.match(read('adventure/oldtown.js'), /RinglessVenues\?\.release\(window\.app\?\.engine, true\);[^\n]*\n\s*const S = window\.StoryScenes;\n\s*if \(d\.after && res\?\.ok/, 'story fight end releases the bout');
for (const f of ['adventure/story/story-scenes.js', 'adventure/story/dream-scenes.js'])
  assert.match(read(f), /function play\(id, opts = \{\}\) \{\n\s*window\.RinglessVenues\?\.release\(window\.app\?\.engine, true\);/, f + ' releases the bout before a scene');
// a new bout is a new view (fight-arena.js), so the flag never blocks the next street fight
assert.match(read('fight-arena.js'), /this\.fightView=new FightArena\(/);

// behaviour: a fake view dressed by install() gets its gloves back on release(engine, true) and is not dressed again
const worn = [];
global.window = { StoryCast: { outfit: (c, w) => { worn.push(w); return true; }, outfitOf: () => 'kit' } };
const RV = require('../ringless-venues.js');
{
  const glove = { visible: true, userData: {} }, rig = { skin: {}, root: {}, joints: { handL: { children: [glove] }, handR: { children: [] } } };
  const view = { ring: { visible: true }, referee: { root: { visible: true } }, coaches: { lion: rig }, dispose() { } }, engine = { arena: { fightView: view } };
  assert.strictEqual(RV.install(view, 'street'), true); assert.strictEqual(glove.visible, false, 'bare hands in the street bout');
  RV.release(engine, true); assert.strictEqual(glove.visible, true, 'gloves back when the story moves on'); assert.strictEqual(view.ringless, null); assert.deepStrictEqual(worn, ['street', 'kit']);
  assert.strictEqual(RV.install(view, 'street'), false); assert.strictEqual(glove.visible, true, 'not dressed again behind the story');
  const next = { ring: { visible: true }, referee: { root: { visible: true } }, coaches: { lion: rig }, dispose() { } };
  assert.strictEqual(RV.install(next, 'street'), true, 'the next street bout is dressed as usual');
}
// The Docks film reuses the fight's Rourke rig. Detach the fight-only
// donor while its disposal wrapper is still mounted, before the film poses it.
{
  const baseDispose = () => {};
  const view = { ring: { visible: true }, referee: { root: { visible: true } }, coaches: {}, dispose: baseDispose };
  const engine = { arena: { fightView: view } };
  assert.equal(RV.install(view, 'docks'), true);
  const ringlessDispose = view.dispose;
  let detached = 0;
  const graftDispose = view.dispose = () => view.rourkeCombatVisual?.detach();
  view.rourkeCombatVisual = { detach() {
    detached++;
    assert.equal(view.ringless.id, 'docks');
    assert.equal(view.dispose, graftDispose);
    view.dispose = ringlessDispose;
    view.rourkeCombatVisual = null;
  } };
  RV.release(engine, true);
  assert.equal(detached, 1);
  assert.equal(view.rourkeCombatVisual, null);
  assert.equal(view.dispose, baseDispose);
  assert.equal(view.ringless, null);
  assert.equal(view.ringlessDone, true);
  RV.release(engine, true);
  assert.equal(detached, 1);
}
console.log('ringless-release: ok');
