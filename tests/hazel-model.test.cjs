// node tests/hazel-model.test.cjs — Mrs. Hazel's modelled body (assets/models/hazel/hazel_game.glb) on the shared cast layer
// (cast-model.js + hazel-model.js): the registration, the file's bones and clips, the page and offline pack, the robbery's
// handbag (held by both from the grab to the tear), and the model on a real Hazel rig: the code body and old head off the
// render layers, the model's own bag never shown, the pear shown by the film, the fist round the handles with the bag in it.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
process.chdir(path.join(__dirname, '..'));
global.THREE = require('../assets/vendor/three.min.js'); global.window = global; global.addEventListener = () => {};
const ctx2d = () => new Proxy({}, { get: (_, k) => k === 'createImageData' ? ((w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {} });
global.document = { createElement: () => ({ getContext: ctx2d }), createElementNS: () => { const l = {}; return { addEventListener: (k, f) => { l[k] = f; }, removeEventListener() {}, set src(v) { setTimeout(() => l.load?.(), 0); } }; } };
global.self = global; vm.runInThisContext(fs.readFileSync('assets/vendor/GLTFLoader.js', 'utf8'));
const RealLoader = THREE.GLTFLoader, requests = [];
THREE.GLTFLoader = class { load(url, ok, _p, err) { requests.push(url); const b = fs.readFileSync(url.replace(/^\.\//, '').split('?')[0]); new RealLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', ok, err); } };
for (const f of ['boxing-routines.js', 'avatar-anatomy.js', 'avatar-detail.js', 'boxing-footwear.js', 'boxing-coach-v2.js', 'adventure/story/paws.js', 'adventure/story/story-cast.js', 'adventure/story/cast-market.js', 'adventure/story/dream-pose.js', 'adventure/story/market-sets.js']) vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f });
const FILE = 'assets/models/hazel/hazel_game.glb', URL_ = './' + FILE + '?v=20261214HAZEL2';

// ---- the registration
const cfgOf = f => { let cfg = null; const real = window.CastModel; window.CastModel = { register: c => { cfg ??= c; return { url: c.url, ready: async () => 'ready' }; } };
  vm.runInThisContext(fs.readFileSync(f, 'utf8'), { filename: f }); window.CastModel = real; return cfg; };
global.localStorage = { getItem: () => null }; window.__castShared = true; // Fang's shared-layer registration, only to read it
const cfg = cfgOf('adventure/story/hazel-model.js'), fangCfg = cfgOf('adventure/story/fang-model.js'); delete window.__castShared; delete window.FangModel; delete window.HazelModel;
assert.ok(cfg, 'Hazel registers on the cast layer');
assert.equal(cfg.id, 'hazel'); assert.equal(cfg.alias, 'hazelModel'); assert.equal(cfg.head, 'hazel', 'the films wait for her with her head'); assert.equal(cfg.url, URL_);
assert.ok(cfg.scale > 1.22 && cfg.scale < 1.32, 'a grown woman: her crown at about 2.05 m, a head below Fang'); assert.equal(cfg.fight, false); assert.ok(!cfg.swagger, 'no swagger');
assert.ok(!cfg.hide, 'every code-built part is hidden'); assert.ok(cfg.keep.test('Hazel: handbag') && cfg.keep.test('reward pouch') && !cfg.keep.test('Hazel: headscarf') && !cfg.keep.test('Hazel: authored head'), 'only the carried props stay');
assert.equal(cfg.gaits.length, 1); assert.equal(cfg.gaits[0].clip, 'Walk_Cycle'); { const b = cfg.gaits[0].band; assert.ok(b[0] < b[1] && b[1] <= b[2] && b[2] < b[3] && b[1] <= .3 && b[2] >= .8, 'her walking pace is inside the full band'); }
assert.equal(cfg.jaw.clip, 'Talk'); assert.equal(cfg.blink.clip, 'Blink'); assert.equal(cfg.ears.clip, 'Ear_Flick'); assert.equal(cfg.idle.clip, 'Idle');
assert.deepEqual([cfg.hands.grip, cfg.hands.cup], ['Hands_Grip', 'Hands_Cup']); assert.equal(cfg.props.fruit.mesh, 'Hazel_Fruit'); assert.equal(cfg.props.fruit.hand, 'R');

// ---- the generic keys default to off, and Fang's own registration does not use them
const cm = fs.readFileSync('adventure/story/cast-model.js', 'utf8'); assert.ok(fangCfg && fangCfg.id === 'fang');
for (const k of ['armFit', 'idle', 'blink', 'ears', 'props', 'hands', 'tail', 'travel']) { assert.ok(new RegExp('\\b' + k + ': null').test(cm), k + ' defaults to off'); assert.equal(fangCfg[k], undefined, 'Fang does not set ' + k); }

// ---- the file: bones, clips, props
const glb = fs.readFileSync(FILE), json = JSON.parse(glb.slice(20, 20 + glb.readUInt32LE(12)).toString('utf8')), names = new Set(json.nodes.map(n => n.name.replace('.', '')));
for (const b of ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Jaw', 'LidL', 'LidR', 'EarL', 'EarR', 'Tail1', 'Tail2', 'Bag', 'Fruit', ...['L', 'R'].flatMap(s => ['Shoulder', 'UpperArm', 'Forearm', 'Hand', 'Fingers1', 'Fingers2', 'Fingers3', 'Thumb1', 'Thumb2', 'UpLeg', 'LowLeg', 'Foot'].map(n => n + s))]) assert.ok(names.has(b), 'bone ' + b);
const clips = json.animations.map(a => a.name);
for (const c of ['Idle', 'Walk_Cycle', 'Move_Lady_Talk_A', 'Move_Lady_Talk_B', 'Move_Lady_Call', 'Move_Lady_Handover', 'Move_Lady_Startle', 'Move_Lady_Guarded', 'Move_Lady_Tug', 'Move_Lady_Offer', 'Move_Lady_Reach_After', 'Hands_Grip', 'Hands_Cup', 'Blink', 'Talk', 'Ear_Flick']) assert.ok(clips.includes(c), 'clip ' + c);
for (const m of ['Hazel_Bag', 'Hazel_Fruit']) assert.ok(json.meshes.some(x => x.name === m), 'mesh ' + m);

// ---- the page and the offline pack
const html = fs.readFileSync('index.html', 'utf8'), tags = [...html.matchAll(/<script src="\.\/adventure\/story\/([\w-]+)\.js\?v=([^"]+)"/g)].map(m => m[1]);
const script=html.match(/src="(\.\/adventure\/story\/hazel-model\.js\?v=[^"]+)" defer/);
assert.ok(script, 'versioned script tag');
assert.ok(tags.indexOf('hazel-model') > tags.indexOf('cast-model') && tags.indexOf('cast-model') > tags.indexOf('cast-market'), 'after the cast layer and the market cast');
assert.ok(JSON.parse(fs.readFileSync('offline-manifest.json', 'utf8')).urls.includes(script[1]), 'offline pack has the script');

// ---- the robbery: Hazel -> Fang -> the ground; both hold the bag from the grab to the tear
const MC = require('../adventure/story/market-core.js'), C = require('../adventure/story/dream-core.js'), rob = MC.scenes.dream_market_robbery, hb = rob.carry.handbag;
assert.deepEqual(hb.map(k => k.on), ['hazel', 'fang', 'ground']); assert.ok(hb[1].snatch);
const tug = hb[1].tug; assert.ok(tug && tug.from < hb[1].t, 'the tear comes after the first contact'); assert.ok(hb[1].t - tug.from >= .6 && hb[1].t - tug.from <= .9, 'a tug of 0.6-0.9 s: ' + (hb[1].t - tug.from).toFixed(2));
const fang = rob.actors.fang.keys, grab = fang.find(k => k.act === 'move:snatch'), at = rob.moveAt['move:snatch'];
assert.ok(Math.abs(grab.t + at.t - tug.from) < .08, 'the paw meets the handles as the tug starts'); assert.ok(at.hold[1] + grab.t >= hb[1].t - .01, 'and stays on them to the tear');
const hz = rob.actors.hazel.keys, tugKey = hz.find(k => k.act === 'move:lady_tug'), tear = hz.find(k => k.act === 'move:lady_startle');
assert.ok(tugKey.t < tug.from && tugKey.t + rob.moveAt['move:lady_tug'].hold[1] >= hb[1].t - .01, 'her hand stays on the handles through the tug'); assert.ok(Math.abs(tear.t - hb[1].t) < .02, 'she reels back as it is torn away');
assert.ok(hz.some(k => k.act === 'move:lady_call') && hz.some(k => k.act === 'move:lady_guarded') && hz.some(k => k.act === 'move:lady_reach_after'), 'she calls, glances round, reaches after him');
assert.ok(hz[0].show?.fruit, 'the pear in her hand');
const shout = rob.lines.find(l => l.who === 'hazel' && /My bag/.test(l.text.en)); assert.ok(shout.t > hb[1].t, 'she cries out once it is gone'); for (const g of ['en', 'he', 'ru']) assert.ok(shout.text[g]);
assert.deepEqual(C.validate(rob), []);
assert.deepEqual(C.validate(MC.stockRobbery), []);
assert.ok(MC.stockRobbery.duration < rob.duration && MC.stockRobbery.carry.handbag.every(k => !k.tug));
assert.ok(!JSON.parse(fs.readFileSync('offline-manifest.json', 'utf8')).urls.includes(URL_), 'the full-size model stays on demand');

// ---- the model on a real Hazel rig
(async () => {
  vm.runInThisContext(cm, { filename: 'cast-model.js' }); vm.runInThisContext(fs.readFileSync('adventure/story/hazel-model.js', 'utf8'), { filename: 'hazel-model.js' });
  const engine = { roster: { data: JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')) }, arena: { models: {} } };
  engine.roster.data.shoulderCorrectives = JSON.parse(fs.readFileSync('assets/models/shoulder-correctives-v2.json'));
  global.EQUIPMENT_SURFACES = JSON.parse(fs.readFileSync('assets/models/equipment-surfaces-r76.json'));
  const rig = StoryCast.rig('hazel', engine), scene = new THREE.Scene(); rig.root.scale.set(-1, 1, 1); scene.add(rig.root);
  assert.equal(rig.hazelModel, undefined, 'ordinary stock rig does not auto attach');
  assert.ok(!requests.includes(URL_), 'ordinary stock rig does not fetch Market surface');
  assert.equal(await HazelModel.ready(20000), 'ready'); assert.ok(requests.includes(URL_));
  HazelModel.attach(rig);
  await new Promise(r => setTimeout(r, 50));
  const M = rig.hazelModel; assert.ok(M && CastModel.get(rig) === M, 'the model is on her rig');
  window.__castClock = 1; rig.castProp = { fruit: true };
  DreamPose.civil(rig, { t: 1, dt: 0, dist: 0, walk: 0, arms: {}, look: { yaw: 0, pitch: 0 }, lean: 0 }); scene.updateMatrixWorld(true);
  const bag = StoryCast.market.handbag(rig), drawn = []; rig.root.traverse(o => { if (o.isMesh && o.layers.mask & 1 && !M.scene.getObjectById(o.id)) drawn.push(o.name); });
  assert.ok(drawn.length && drawn.every(n => /handbag/.test(n)), 'only the handbag of the code body is drawn: ' + [...new Set(drawn)]);
  assert.equal(M.scene.getObjectByName('Hazel_Bag').visible, false, 'the model\'s own bag is never shown'); assert.equal(M.scene.getObjectByName('Hazel_Fruit').visible, true, 'the pear while the film shows it');
  const head = M.B.Head.getWorldPosition(new THREE.Vector3()), feet = ['FootL', 'FootR'].map(n => M.B[n].getWorldPosition(new THREE.Vector3()).y);
  assert.ok(head.y > 1.62 && head.y < 1.85 && feet.every(y => y > .05 && y < .16), 'standing on the ground at her own height: head ' + head.y.toFixed(2));
  const A = M.arms.find(a => a.rs === 'L'), fist = A.ha.getWorldPosition(new THREE.Vector3()).lerp(A.fingers[0].getWorldPosition(new THREE.Vector3()), .78), b = bag.getWorldPosition(new THREE.Vector3());
  assert.ok(fist.distanceTo(b) < .06, 'the handles in her fist: ' + fist.distanceTo(b).toFixed(3));
  assert.ok(A.fingers[0].quaternion.angleTo(M.rest.get(A.fingers[0]).q) > .3, 'her fingers closed round the handles');
  rig.castProp = { fruit: false }; window.__castClock = 1.1; DreamPose.civil(rig, { t: 1.1, dt: .1, dist: 0, walk: 0, arms: {}, look: { yaw: 0, pitch: 0 }, lean: 0 }); assert.equal(M.scene.getObjectByName('Hazel_Fruit').visible, false, 'no pear when the film has none');
  // Standing corrector must unbend the resting knees, not translate the hooves.
  const maxLift=M.cfg.standEase;
  const stance=(lift)=>{
    M.cfg.standEase=lift;M.spd=0;DreamPose.reset(rig);
    DreamPose.civil(rig,{t:1.1,dt:0,dist:0,walk:0,arms:{}});
    const p=o=>o.getWorldPosition(new THREE.Vector3());
    const feet=M.legs.map(l=>p(l.ft));
    const flex=M.legs.map(l=>p(l.up).sub(p(l.lo)).angleTo(p(l.lo).sub(p(l.ft))));
    return {feet,flex};
  };
  const original=stance(0),upright=stance(maxLift);
  for(let i=0;i<2;i++){
    assert.ok(upright.feet[i].distanceTo(original.feet[i])<.001,'same planted hoof');
    assert.ok(upright.flex[i]<original.flex[i]&&upright.flex[i]>.10,'less knee flex without locking it');
  }
  CastModel.off(rig); const back = []; rig.root.traverse(o => { if (o.isMesh && o.layers.mask === (1 << 31)) back.push(o.name); }); assert.equal(back.length, 0, 'off: the code body comes back');
  const bind=M.rest.get(M.B.Hips).p.clone();
  M.B.Hips.position.x+=.04;
  HazelModel.attach(rig);
  const again=CastModel.get(rig);
  assert.notEqual(again.scene,M.scene,'reward gets its own mesh instance after the robbery');
  assert.notEqual(again.B.Hips,M.B.Hips,'no posed bones from the prior scene');
  assert.ok(again.rest.get(again.B.Hips).p.distanceTo(bind)<1e-6,'both scenes fit from the same pristine bind');
  let skins=0;
  again.scene.traverse(o=>{if(o.isSkinnedMesh){skins++;assert.ok(o.skeleton.bones.every(b=>again.scene.getObjectById(b.id)===b));}});
  assert.ok(skins>0,'a real skinned asset is checked');
  assert.ok(Math.abs(again.idle.dur-5.875)<1e-5,'use the authored 24 fps clip duration');
  const poseAt=(t,wallClock)=>{
    rig.castFilmClock=t;window.__castClock=wallClock;again.spd=0;
    DreamPose.civil(rig,{t:2,dt:0,dist:0,walk:0,arms:{}});
    return {head:again.B.Head.getWorldQuaternion(new THREE.Quaternion()), hip:again.B.Hips.position.clone()};
  };
  const beforeWrap=poseAt(5.874,200), edge=poseAt(5.876,300), same=poseAt(5.876,400);
  assert.ok(beforeWrap.head.angleTo(edge.head)<.03&&beforeWrap.hip.distanceTo(edge.hip)<.004,'end and start of breathing do not pop');
  assert.ok(same.head.equals(edge.head)&&same.hip.equals(edge.hip),'wall clock cannot advance a paused film frame');
  delete rig.castFilmClock;
  CastModel.off(rig);
  console.log('Hazel model: registration, GLB bones and clips, page + offline pack, robbery tug and the model on her rig PASS');
})().catch(e => { console.error(e); process.exit(1); });
