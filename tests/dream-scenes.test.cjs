// node tests/dream-scenes.test.cjs — Chapter 1 "The Dream" slice 1 (GOTR-0078): scene scripts, hooks, cast, outfits, walk.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
process.chdir(path.join(__dirname, '..'));
global.THREE = require('../assets/vendor/three.min.js'); global.window = global;
global.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (_, key) => key === 'createImageData' ? ((w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })) : () => {} }) }) };
const G = require('../glossary.js'), C = require('../adventure/story/dream-core.js');
for (const f of ['boxing-routines.js', 'boxing-footwear.js', 'boxing-coach-v2.js', 'adventure/story/paws.js', 'adventure/story/story-cast.js', 'adventure/story/street-wear.js', 'adventure/story/dream-pose.js']) vm.runInThisContext(fs.readFileSync(f, 'utf8'));
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} != ${b}`);

// ---- scene scripts
assert.deepEqual(C.ids, ['dream_opening', 'dream_night_training', 'dream_gym_talk', 'dream_after_brick'], 'opening, training, and first bout film ids');
const all = [...C.ids.map(id => [id, C.scenes[id]]), ['dream_after_brick win', C.variant('dream_after_brick', 'win')]];
for (const [id, s] of all) {
  assert.deepEqual(C.validate(s), [], id + ' script is valid');
  assert.equal(C.sample(s, 0).done, false); assert.equal(C.sample(s, s.duration + 5).done, true, id + ' ends');
  for (const l of s.lines) { assert.ok(Object.values(l.text).every(t=>t.length<=122), id + ' line fits a short subtitle: ' + l.text.en); for (const lang of ['he', 'ru']) assert.ok(!/[A-Za-z]/.test(G.strip(l.text[lang])), id + ' ' + lang + ' untranslated: ' + l.text[lang]); }
  for (let t = 0; t <= s.duration; t += .25) { const f = C.sample(s, t); assert.ok(f.camera.pos.every(Number.isFinite) && f.camera.look.every(Number.isFinite), id + ' camera at ' + t); for (const a of Object.values(f.actors)) assert.ok([a.x, a.y, a.z, a.ry, a.dist].every(Number.isFinite), id + ' actor at ' + t); }
}
assert.equal(C.variant('dream_after_brick').outcome, 'loss', 'the loss is the default story'); assert.equal(C.variant('dream_after_brick', 'win').outcome, 'win');
{
  const loss=C.variant('dream_after_brick','loss').lines, win=C.variant('dream_after_brick','win').lines;
  const expected=[
    ['bruno',/lost.*spark/i], ['fighter',/train me/i], ['bruno',/give it a few days/i],
    ['fighter',/got here today.*place to stay/i], ['bruno',/bed.*help me.*stay here/i],
    ['fighter',/deal/i], ['bruno',/delivery boxes/i]
  ];
  assert.equal(loss.length,expected.length);
  loss.forEach((l,i)=>{
    assert.equal(l.who,expected[i][0]);assert.match(l.text.en,expected[i][1]);
    assert.ok(l.hold && l.t+C.SETTLE<C.variant('dream_after_brick','loss').duration);
  });
  assert.ok(win[0].who==='brick'&&/rematch/.test(win[0].text.en),'legacy win keeps its recap');
}
const talk = C.scenes.dream_gym_talk, said = talk.lines.map(l => l.text.en).join(' ');
for (const w of [/looking for a coach/, /old Kai Roo fight/, /first fight/, /changed coaches/, /taking my calls/, /want to be like him/, /Don’t get your hopes up/, /Ever since I started training/, /getting in the ring with Kai/, /whatever it takes/, /see what you can do/, /one round/i]) assert.ok(w.test(said), 'beat 1 says ' + w);
assert.doesNotMatch(said,/money|coin|pay for/i,'Bruno tests commitment instead of asking for money');
assert.equal(talk.tap, true); assert.ok(talk.lines.filter(l => l.hold).length >= 8, 'tap to advance');
assert.equal(C.sample(talk, 43).actors.brick.walking, false); assert.ok(Math.hypot(C.sample(talk, 43).actors.brick.x - C.sample(talk, 43).actors.fighter.x, 0) < 3.5, 'Brick has stepped forward');
// opening film: the bus arrives and stops, the doors open, he steps down, walks, ends at the gym door; cuts are counted
const film = C.scenes.dream_opening; assert.equal(film.set, 'dream_street'); assert.equal(film.intro, 'map'); assert.equal(film.outfit.fighter, 'street'); assert.equal(film.lines.length, 1, 'one curbside thought');
for(const scene of [film,C.withCity(film)]){
 const l=scene.lines[0];
 assert.ok(l.t>9.5&&l.t+l.dur<15.6,'complete line before the normal open-world handoff');
 assert.equal(C.sample(scene,l.t+.2).line.who,'fighter');
 assert.equal(C.sample(scene,l.t+.2).actors.fighter.y,0,'speaks after stepping onto the curb');
}
assert.ok(C.sample(film, 0).props.bus[0] < -50 && Math.abs(C.sample(film, 8).props.bus[0] + 1) < 1e-6 && C.sample(film, 16).props.bus[0] > 60, 'the bus pulls in, stops, leaves');
assert.equal(C.sample(film, 6).props.doors[0], 0); assert.equal(C.sample(film, 8).props.doors[0], 1);
for(const s of [film,C.withCity(film)]){
 const a=C.sample(s,2.5), b=C.sample(s,3), c=C.sample(s,5.12), d=C.sample(s,5.75), e=C.sample(s,6.35);
 assert.notEqual(a.props.bus[0],b.props.bus[0],'the bus moves while Lion is seated');
 near(a.actors.fighter.x-a.props.bus[0],b.actors.fighter.x-b.props.bus[0],1e-9,'the player rides the actual bus');
 assert.equal(a.actors.fighter.ride,1);assert.equal(c.actors.fighter.ride,1);
 assert.notEqual(a.actors.fighter.act,'off');assert.equal(e.actors.fighter.ride,0);
 near(c.props.bus[0],d.props.bus[0],1e-9,'bus stops before Lion rises');assert.ok(d.actors.fighter.ride<.5);
 assert.ok(e.actors.fighter.walking,'Lion walks down the aisle after stopping');
}
 near(C.sample(film, 7.5).actors.fighter.y, .26, 1e-9, 'on the bus floor'); near(C.sample(film, 9).actors.fighter.y, 0, 1e-9, 'on the pavement');
const end = C.sample(film, film.duration).actors.fighter; near(end.x, C.places.GYM[0], .6, 'at the gym door'); near(end.z, C.places.GYM[1], .6, 'at the gym door');
assert.equal(C.sample(film, film.duration).camera.shot, 6, 'seven shots'); assert.equal(C.sample(film, 9.59).camera.shot, 0); assert.equal(C.sample(film, 9.6).camera.shot, 1, 'a cut jumps');
for (let t = 15.7; t < 29.3; t += .3) { const a = C.sample(film, t).actors.fighter; if (a.walking) assert.ok((a.speed > .9 || a.easing) && a.speed < 1.6, 'walking pace at ' + t.toFixed(1) + ': ' + a.speed.toFixed(2)); } // ch1-motion: he slows into a stop over the actor ramp
let d0 = -1; for (let t = 0; t <= film.duration; t += .05) { const d = C.sample(film, t).actors.fighter.dist; assert.ok(d >= d0 - 1e-9, 'distance never runs back'); d0 = d; }

// ---- hooks wired into the page and the scene player
const html = fs.readFileSync('index.html', 'utf8'), manifest = fs.readFileSync('offline-manifest.json', 'utf8');
for (const f of ['dream-core.js', 'story-cast.js', 'dream-pose.js', 'dream-sets.js', 'dream-scenes.js', 'dream.css']) { assert.ok(html.includes('./adventure/story/' + f + '?v='), f + ' is loaded with a version tag'); assert.ok(manifest.includes('adventure/story/' + f), f + ' is cached offline'); }
assert.ok(html.indexOf('story-scenes.js') < html.indexOf('dream-core.js') && html.indexOf('story-cast.js') < html.indexOf('dream-scenes.js'), 'load order');
const player = fs.readFileSync('adventure/story/story-scenes.js', 'utf8'); assert.ok(/DreamScenes\?\.has\(id\)\) return window\.DreamScenes\.play\(id, opts\)/.test(player), 'StoryScenes.play forwards the dream ids');
const hooks = fs.readFileSync('docs/adventure/DREAM_HOOKS.md', 'utf8'); for (const w of ['dream_opening', 'dream_gym_talk', 'dream_after_brick', 'StoryCast.outfit', 'StoryCast.asOpponent', "'bruno'", "'brick'"]) assert.ok(hooks.includes(w), 'hooks doc names ' + w);

// ---- cast: both new characters build on the rig and animate (boxing moves for Brick)
const data = JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')), engine = { roster: { data }, arena: { models: {} } };
assert.deepEqual(StoryCast.ids, ['bruno', 'brick']);
const tris = c => { let n = 0, m = 0; c.root.traverse(o => { let v = o.visible, q = o; while (v && q.parent && q !== c.root) { q = q.parent; v = q.visible; } if (o.isMesh && v) { m++; n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } }); return { meshes: m, triangles: Math.round(n) }; };
const finite = c => { const p = c.skin.geometry.attributes.position.array, n = c.skin.geometry.attributes.normal.array; for (let i = 0; i < p.length; i += 97) assert.ok(Number.isFinite(p[i]) && Number.isFinite(n[i]), 'finite skin'); };
for (const id of StoryCast.ids) {
  const c = StoryCast.rig(id, engine); assert.ok(c && c.character === id && c.species === 'lion', id + ' builds'); assert.equal(StoryCast.rig(id, engine), c, 'cached'); finite(c);
  for (const lang of ['en', 'he', 'ru']) assert.ok(StoryCast.names[id][lang]);
  const m = DreamPose.civil(c, { t: 1, dist: 0 }); assert.ok(m.handErrors.every(x => x < .02), id + ' stands with relaxed arms');
  console.log(id, JSON.stringify(tris(c)));
}
const brick = StoryCast.rig('brick', engine), bruno = StoryCast.rig('bruno', engine);
for (const move of ['jab', 'cross', 'hook', 'uppercut', 'slip', 'roll']) for (let i = 0; i <= 12; i++) { const m = brick.update(i * .1, move, 'one_two'); assert.ok(m.handErrors.every(x => x < .001) && m.hands.every(p => p.every(Number.isFinite)), 'Brick boxes: ' + move); }
assert.ok(brick.gloveMeshes.L.visible && brick.shorts.visible, 'Brick wears gloves and trunks'); assert.ok(!bruno.gloveMeshes.L.visible && !bruno.shorts.visible, 'Bruno wears no kit');
const width = (c, y0, y1) => { const P = c.skin.geometry.attributes.position; let w = 0; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > y0 && y < y1 && Math.abs(P.getX(i)) < .3) w = Math.max(w, Math.abs(P.getX(i))); } return w; };
const lion = new LionCoach(data, { species: 'lion' });
assert.ok(width(brick, 1.18, 1.22) > width(lion, 1.18, 1.22) * 1.1, 'Brick is stockier than the lion'); assert.ok(width(brick, 2.0, 2.1) > width(lion, 2.0, 2.1) * 1.15, 'bulldog skull is wider');
// Brick as the fight Opponent: takes the partner slot, restore() frees it
const restore = StoryCast.asOpponent(engine, 'brick'); assert.equal(engine.arena.castOpponent, brick); restore(); assert.equal(engine.arena.castOpponent, null);
assert.ok(/this\.castOpponent/.test(fs.readFileSync('training-arena.js', 'utf8')), 'the arena honours the cast Opponent');

// ---- outfits: street clothes on both species, and the kit comes back exactly
for (const species of ['lion', 'rabbit']) {
  const c = species === 'lion' ? lion : new LionCoach(data, { species }), g = c.skin.geometry, kit = StoryCast.kitParts(c);
  const snap = () => ({ attrs: ['position', 'normal', 'color', 'avatarMass'].map(k => g.attributes[k]), vis: Object.values(kit).flat().map(o => o.visible), sum: g.attributes.position.array.reduce((n, v, i) => i % 53 ? n : n + v, 0) });
  const before = snap(), t0 = tris(c);
  assert.equal(StoryCast.outfitOf(c), 'kit'); assert.equal(StoryCast.outfit(c, 'nonsense'), false);
  assert.equal(StoryCast.outfit(c, 'street'), true); assert.equal(StoryCast.outfitOf(c), 'street'); finite(c);
  assert.ok(!c.gloveMeshes.L.visible && !c.gloveMeshes.R.visible && !c.shorts.visible, species + ': no gloves or trunks in street clothes');
  assert.ok(g.attributes.position !== before.attrs[0], 'street streams are in use'); const cloth = c.root.children.find(o => o.userData.streetCloth); assert.ok(cloth?.isSkinnedMesh && cloth.visible, species + ': the clothes are their own skinned mesh (GOTR-0093)');
  assert.ok(width({ skin: cloth }, 1.18, 1.22) > width({ skin: { geometry: { attributes: { position: before.attrs[0] } } } }, 1.18, 1.22) + .03, species + ': the hoodie hangs loose over the waist');
  StoryCast.bag(c, 'shoulder'); assert.ok(c.storyCast.bag.visible, 'bag on the shoulder'); const t1 = tris(c);
  DreamPose.civil(c, { t: 0, dist: 0, arms: { R: 'strap' } });
  assert.equal(StoryCast.outfit(c, 'kit'), true); const after = snap();
  assert.ok(after.attrs.every((a, i) => a === before.attrs[i]), species + ': the kit streams are back'); assert.deepEqual(after.vis, before.vis, species + ': every kit part is visible again'); assert.equal(after.sum, before.sum, species + ': the body is untouched');
  assert.ok(!c.storyCast.bag.visible, 'bag off with the kit'); assert.deepEqual(tris(c), t0, species + ': same draw list as before');
  StoryCast.outfit(c, 'street'); StoryCast.outfit(c, 'kit'); assert.deepEqual(snap().vis, before.vis, 'twice');
  console.log(species, 'kit', JSON.stringify(t0), 'street+bag', JSON.stringify(t1));
  if (species === 'lion') {
    // ---- walk cycle: a planted foot stays on its spot while the body travels (no sliding), and each foot lifts in its swing
    StoryCast.outfit(c, 'street'); let worst = 0, lift = 0; const hold = {};
    for (let i = 0; i <= 400; i++) {
      const dist = i * .01; c.root.position.set(0, 0, dist); c.root.rotation.set(0, 0, 0); DreamPose.civil(c, { t: i * .008, dist, walk: 1 });
      const balls = DreamPose.feet(c);
      ['L', 'R'].forEach((s, k) => { const p = (dist / DreamPose.STRIDE + (k ? .5 : 0)) % 1, planted = p > .2 * DreamPose.DUTY && p < .6 * DreamPose.DUTY; if (planted) { if (hold[s]) worst = Math.max(worst, Math.hypot(balls[k][0] - hold[s][0], balls[k][2] - hold[s][2])); else hold[s] = balls[k]; } else hold[s] = null; lift = Math.max(lift, balls[k][1]); });
    }
    console.log('walk: worst slide of a planted foot (m)', worst.toFixed(4), 'highest foot lift (m)', lift.toFixed(3));
    assert.ok(worst < .02, 'planted foot slides ' + worst); assert.ok(lift > .05, 'feet lift in the swing');
    StoryCast.outfit(c, 'kit');
  }
}
console.log('dream scenes ok');

// ---- owner's clothes rule: kit and gloves only in the gym and the ring; outside a fight people stand like people
{
  const S = require('../adventure/story/story-core.js'), src = fs.readFileSync('adventure/story/story-scenes.js', 'utf8');
  const games = [...src.matchAll(/\n    (\w+): \{\n      set: '(\w+)', roles:/g)].map(m => [m[1], { set: m[2] }]);
  assert.ok(games.length >= 5, 'trials found'); assert.ok(/StoryCast\.outfit\(c, wear/.test(src) && /C\.outfitFor\(placeKind\)/.test(src), 'the player dresses every rig for the place');
  const everything = [...Object.entries(S.scenes), ...games, ...all];
  const fighter = new LionCoach(data, { species: 'lion' }), other = new LionCoach(data, { species: 'rabbit' });
  for (const [id, sc] of everything) {
    const place = sc.place || S.placeOf(sc), wear = S.outfitFor(place); assert.ok(S.PLACES.includes(place), id + ' has a place: ' + place);
    if (['gym', 'ring'].includes(place)) { assert.equal(wear, 'kit'); continue; }
    assert.notEqual(wear, 'kit', id + ' (' + place + '): no boxing kit');
    for (const c of [fighter, other]) {
      assert.equal(StoryCast.outfit(c, wear, { tint: '#8f2f22' }), true); assert.notEqual(StoryCast.outfitOf(c), 'kit', id + ': dressed for the ' + place);
      assert.ok(!c.gloveMeshes.L.visible && !c.gloveMeshes.R.visible && !c.shorts.visible, id + ': no gloves or trunks on the ' + place);
    }
    // nobody stands in the guard or punches in a scene that has no fight (scene.fight marks the three that do)
    for (const [who, a] of Object.entries(sc.actors || {})) a.keys.forEach(k => { if (S.FIGHT_ACTS.includes(k.act)) assert.ok(sc.fight === true, id + ': ' + who + ' is in a fight act (' + k.act + ') in a scene without a fight'); });
  }
  for (const c of [fighter, other]) for (const wear of ['street', 'track_wraps']) {
    StoryCast.outfit(c, wear); const m = DreamPose.civil(c, { t: 2, dist: 0 });
    assert.ok(m.hands.every(h => h[1] < 1.2), wear + ': relaxed hands hang below the chest (not the guard): ' + m.hands.map(h => h[1].toFixed(2)));
    const g = c.update(2, 'guard', 'one_two', { guardCover: 1 }); assert.ok(g.hands.every(h => h[1] > 1.4), 'the guard is at the chin, for contrast');
    StoryCast.outfit(c, 'kit'); assert.ok(c.gloveMeshes.L.visible && c.shorts.visible, 'kit back');
  }
  assert.ok(/everyday\(c, a, t, o\)/.test(src) && /FIGHT_ACTS/.test(src), 'the player poses non-fight acts with everyday body language');
  for (const f of fs.readdirSync('adventure/story').filter(f => f.endsWith('.js'))) new vm.Script(fs.readFileSync('adventure/story/' + f, 'utf8'), { filename: f }); // every story script parses
  console.log('clothes rule ok:', everything.length, 'scenes and trials');
}

// ---- motion outside a fight: no guard leaking into walks, trial intros or idles; the arms swing against the legs
{
  const src = fs.readFileSync('adventure/story/story-scenes.js', 'utf8');
  assert.ok(/if \(everyday\(c, a, t, o\)\) return/.test(src), 'every non-fight act goes through the everyday pose first');
  assert.ok(/act: hot \? 'guard' : 'idle'/.test(src) && !/pose\(f, \{ act: 'guard', walking/.test(src), 'trials: the guard comes up only in the fight moment; the chase is a walk');
  const c = new LionCoach(data, { species: 'lion' }); StoryCast.outfit(c, 'street');
  let opposite = 0, n = 0, maxHand = 0;
  for (let i = 0; i < 116; i++) { const dist = i * .01, m = DreamPose.civil(c, { t: i * .008, dist, walk: 1 }), footL = c.point(c.joints.footL).z, handL = m.hands[0][2] - .055; maxHand = Math.max(maxHand, m.hands[0][1], m.hands[1][1]); if (Math.abs(footL) > .12) { n++; if (Math.sign(footL) !== Math.sign(handL)) opposite++; } }
  assert.ok(opposite / n > .85, 'the arm swings against its leg: ' + opposite + '/' + n); assert.ok(maxHand < 1.15, 'hands stay low while walking: ' + maxHand.toFixed(2));
  DreamPose.reset(c); const a = DreamPose.civil(c, { t: 1, dist: 0 }), b = DreamPose.civil(c, { t: 5, dist: 0 }); assert.ok(a.hands.every(h => h[1] < 1.1) && b.hands.every(h => h[1] < 1.1), 'idle: arms down');
  const y1 = c.joints.head.rotation.y; DreamPose.civil(c, { t: 9, dist: 0 }); assert.notEqual(c.joints.head.rotation.y, y1, 'idle: the head glances around');
  console.log('motion ok');
}

// ---- GOTR-0082: no part of Bruno or Brick may stick out of the body (bars through the neck, floating brows), in the talk pose,
// the guard, a punch and a knockdown, with the root mirrored (v1.51) and again inside a mirrored parent (the fight's cast)
{
  const box = new THREE.Box3(), size = new THREE.Vector3(), q = new THREE.Vector3(), headQ = new THREE.Vector3();
  const check = (c, label) => {
    c.root.updateMatrixWorld(true); const inv = c.root.matrixWorld.clone().invert(); let n = 0;
    c.joints.head.getWorldPosition(headQ).applyMatrix4(inv);
    c.root.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || !o.geometry.attributes.position?.count) return; let v = true, k = o; while (k && k !== c.root) { v = v && k.visible; k = k.parent; } if (!v) return; n++;
      o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox).applyMatrix4(inv.clone().multiply(o.matrixWorld)); box.getSize(size);
      const name = label + ': ' + (o.name || o.parent?.name || o.geometry.type);
      assert.ok(Math.max(size.x, size.y, size.z) < 1.05, name + ' is ' + Math.max(size.x, size.y, size.z).toFixed(2) + ' m long'); // the neck bars were about 2 m
      assert.ok(box.min.x > -1.3 && box.max.x < 1.3 && box.min.z > -1.3 && box.max.z < 1.6 && box.min.y > -.35 && box.max.y < 2.7, name + ' leaves the body: ' + JSON.stringify(box));
      let h = o.parent; while (h && h !== c.joints.head) h = h.parent;
      if (h) { box.getCenter(q); assert.ok(q.distanceTo(headQ) < .5 && Math.max(size.x, size.y, size.z) < .95, name + ' floats off the head: ' + q.distanceTo(headQ).toFixed(2)); }
    });
    assert.ok(n > 5, label + ' has parts');
  };
  for (const id of StoryCast.ids) {
    const c = StoryCast.rig(id, engine); assert.equal(c.root.scale.x, -1, id + ': the root is mirrored');
    const poses = { talk: () => DreamPose.civil(c, { t: 3, dist: 0, arms: { L: 'pound', R: 'point' }, look: { yaw: .6, pitch: .1 }, talk: 1 }), guard: () => c.update(1, 'guard', 'one_two', { guardCover: 1 }), punch: () => c.update(.5 * 1.22, 'jab', 'one_two', { power: 1.2 }), hook: () => c.update(.5 * 1.22, 'hook', 'one_two', {}), down: () => c.update(1, 'guard', 'one_two', { presentation: { mode: 'loser', raise: 0 }, down: 1 }) };
    for (const [name, f] of Object.entries(poses)) {
      f(); check(c, id + ' ' + name);
      const home = c.root.parent, cast = new THREE.Group(); cast.scale.x = -1; cast.position.set(.4, 0, -.3); cast.rotation.y = 1.1; cast.add(c.root); f(); check(c, id + ' ' + name + ' (mirrored cast)');
      c.root.scale.set(1, 1, 1); f(); check(c, id + ' ' + name + ' (root scale 1 inside the mirrored ring cast, as in a bout)'); c.root.scale.set(-1, 1, 1); cast.remove(c.root); if (home) home.add(c.root);
    }
  }
  assert.ok(!/neck (rolls|folds)|fold under the jaw/.test(fs.readFileSync('adventure/story/story-cast.js', 'utf8')), 'no neck plate geometry is left on Brick');
  console.log('cast parts stay on the body');
}
// ---- GOTR-0083: the first fight vs Brick on the gym floor; Bruno referees (counts beside the fallen fighter), no ring, ropes or crowd
{
  const html = fs.readFileSync('index.html', 'utf8'), manifest = fs.readFileSync('offline-manifest.json', 'utf8');
  assert.ok(html.includes('./adventure/story/gym-fight.js?v=') && manifest.includes('adventure/story/gym-fight.js'), 'gym-fight.js is loaded and cached offline');
  assert.ok(/first_brick: \{ kind: 'story_fight', place: 'gym'/.test(fs.readFileSync('adventure/oldtown.js', 'utf8')), 'the first Brick fight asks for the gym floor');
  assert.ok(/gymPlace=this\.engine\.fightOptions\?\.place;if\(\(gymPlace==='gym'\|\|gymPlace==='gym_ring'\)&&window\.StoryGymFight\)/.test(fs.readFileSync('fight-arena.js', 'utf8')), 'the fight view installs the gym floor (and the gym ring for the rematch)');
  assert.ok(/Sets\.register\('dream_gym_floor', gym\(true\)\)/.test(fs.readFileSync('adventure/story/dream-sets.js', 'utf8')), 'the gym set has a floor-fight variant with the mat');
  window.StorySets = { ready: () => new Promise(() => {}) }; vm.runInThisContext(fs.readFileSync('adventure/story/gym-fight.js', 'utf8'));
  const G = () => new THREE.Group(), rhino = { root: G(), update() { throw Error('the rhino must not referee'); } }, lion = { root: G() }, rabbit = { root: G() };
  lion.root.position.set(.4, 0, -.4); rabbit.root.position.set(-1, 0, .5);
  const world = { arena: { visible: true }, mode: 'fight' }, camera = new THREE.PerspectiveCamera(); camera.position.set(0, 2, -5);
  const cast = G(); cast.scale.x = -1; const group = G(); group.add(cast); cast.add(lion.root, rabbit.root);
  let disposed = 0; const view = { engine: { ...engine, world, camera }, arena: { group }, referee: rhino, ring: G(), audience: { root: G() }, cast, coaches: { lion, rabbit }, match: { phase: 'round' }, dispose() { disposed++; } };
  assert.ok(StoryGymFight.install(view), 'installs');
  const bruno = StoryCast.rig('bruno', engine); assert.ok(view.referee.isBruno && bruno.root.parent === cast && !rhino.root.visible, 'Bruno referees');
  view.referee.root.position.set(1.13, 0, -.83); view.referee.update(1, null, 1, {}); assert.ok(!view.ring.visible && !view.audience.root.visible && !world.arena.visible, 'no ring, ropes, crowd or stands');
  view.match = { phase: 'count', downActor: 'lion' }; for (let i = 0; i < 90; i++) { view.referee.root.position.set(1.13, 0, -.83); view.referee.update(1 + i / 30, null, 1, {}); }
  const p = bruno.root.position, d = Math.hypot(p.x - lion.root.position.x, p.z - lion.root.position.z); assert.ok(d > .7 && d < 1.3, 'Bruno counts beside the fallen fighter: ' + d.toFixed(2));
  group.updateMatrixWorld(true); const toCam = cast.worldToLocal(camera.position.clone()).sub(lion.root.position), toBruno = p.clone().sub(lion.root.position); assert.ok(toCam.x * toBruno.x + toCam.z * toBruno.z < 0, 'Bruno stands beyond the fallen fighter, not between him and the camera');
  view.dispose(); assert.ok(disposed === 1 && view.referee === rhino && rhino.root.visible && world.arena.visible && !bruno.root.parent, 'everything comes back after the fight');
  console.log('gym floor fight with Bruno as referee');
}
