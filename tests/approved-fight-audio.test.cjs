// Referee "Fight!" recordings (English, Russian; Hebrew has no voice on purpose): language choice, Opus -> AAC fallback, unchanged sounds when nothing loaded.
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'approved-fight-audio.js'), 'utf8');

function load({ opusFails = false } = {}) {
  const fetched = [];
  const win = {};
  const ctx = {
    decodeAudioData(buf, ok, bad) {
      const name = buf.__url;
      if (opusFails && name.endsWith('.opus')) { const e = Error('no opus'); bad?.(e); return Promise.reject(e); }
      const out = { name }; ok?.(out); return Promise.resolve(out);
    }
  };
  const sandbox = {
    window: win,
    fetch: async url => { fetched.push(url); const exists = fs.existsSync(path.join(root, url)); return { ok: exists, arrayBuffer: async () => ({ __url: url }) }; }
  };
  vm.runInNewContext(src, sandbox);
  const played = [];
  const audio = { ctx, muted: false, samples: new Map(), playSample(k, v) { played.push(k); return true; } };
  return { api: win.ApprovedFightAudio, audio, fetched, played };
}

(async () => {
  // every listed file exists in the repository
  const { api } = load();
  for (const urls of Object.values(api.paths)) for (const u of [].concat(urls)) assert(fs.existsSync(path.join(root, u)), 'missing ' + u);

  // no audio context yet: nothing is fetched (the app creates the context on the player's gesture)
  { const t = load(); t.audio.ctx = null; assert.strictEqual(await t.api.preload(t.audio), false); assert.strictEqual(t.fetched.length, 0); }

  // Opus decodes: the Opus copy is used; language picks the right recording; once per start bell
  for (const lang of ['en', 'ru']) {
    const t = load(); await t.api.preload(t.audio);
    assert.ok(t.audio.samples.get('approved:referee-fight-' + lang).name.endsWith('.opus'));
    assert.strictEqual(t.api.handle({ type: 'bell', kind: 'start' }, { audio: t.audio, lang }), true);
    assert.deepStrictEqual(t.played, ['approved:referee-fight-' + lang]);
    // bell, final bell and KO announcement have no approved file yet: the caller keeps its existing sound
    assert.strictEqual(t.api.handle({ type: 'bell', kind: 'end' }, { audio: t.audio, lang }), false);
    assert.strictEqual(t.api.handle({ type: 'final-bell' }, { audio: t.audio, lang }), false);
    assert.strictEqual(t.api.handle({ type: 'announcement', result: { stoppage: 'KO' } }, { audio: t.audio, lang }), false);
  }

  // Hebrew: no voice on purpose. No recording is asked for, nothing plays in its place, and the caller's bell and the written word stay.
  {
    const t = load(); assert.strictEqual(await t.api.preload(t.audio), true);
    assert.ok(!('referee-fight-he' in t.api.paths) && !t.fetched.some(u => /referee[-_](?:fight-)?he/.test(u)));
    assert.strictEqual(t.api.handle({ type: 'bell', kind: 'start' }, { audio: t.audio, lang: 'he' }), false);
    assert.deepStrictEqual(t.played, []);
    const { state } = require('../fight-presentation.js'), match = { roundTime: .2, snapshot: () => ({ phase: 'round', round: 2, remaining: 60 }) };
    assert.deepStrictEqual(state(match, 'he'), { kind: 'fight', text: 'קרב!', sub: 'סיבוב 2' });
  }
  // the three replaced recordings (no clear licence) are gone from the repository
  for (const name of ['referee_en', 'referee_he', 'referee-fight-ru']) for (const ext of ['opus', 'm4a']) assert.ok(!fs.existsSync(path.join(root, 'assets/audio/approved', name + '.' + ext)));

  // Opus cannot be decoded (older iOS Safari): the AAC copy of the same recording loads
  { const t = load({ opusFails: true }); await t.api.preload(t.audio); for (const lang of ['en', 'ru']) assert.ok(t.audio.samples.get('approved:referee-fight-' + lang).name.endsWith('.m4a')); }

  // muted: nothing plays
  { const t = load(); await t.api.preload(t.audio); t.audio.muted = true; assert.strictEqual(t.api.handle({ type: 'bell', kind: 'start' }, { audio: t.audio, lang: 'en' }), false); }

  // Fang street victory: one exact crowd sample, no ring bell or old clap
  // fallback, and no use on loss, wrong view, or other fighters.
  {
    const t=load({opusFails:true});await t.api.preload(t.audio);
    assert.ok(t.audio.samples.get('approved:fang-victory-crowd').name.endsWith('.m4a'));
    const app={audio:t.audio,lang:'he'},view={careerEntry:{species:'lion'}},run={id:'market_robber',view};
    const event={type:'announcement',result:{winner:'lion',stoppage:'KO'}};
    assert.equal(t.api.handleFang({...event,type:'final-bell'},app,view,run),true);
    assert.equal(t.api.handleFang(event,app,view,run),true);
    assert.equal(t.api.handleFang(event,app,view,run),true);
    assert.equal(t.api.handleFang({...event,result:{winner:'rabbit'}},app,view,run),false);
    assert.equal(t.api.handleFang(event,app,view,{...run,id:'docks_fight'}),false);
    assert.equal(t.api.handleFang(event,app,{},run),false);
    const offline={careerEntry:view.careerEntry};t.audio.samples.clear();
    assert.equal(t.api.handleFang(event,app,offline,{...run,view:offline}),true);
    assert.deepEqual(t.played,['approved:fang-victory-crowd']);
  }

  // wired: fight-ui plays the start bell and then the referee command; index and offline manifest list the files
  const ui = fs.readFileSync(path.join(root, 'fight-ui.js'), 'utf8');
  assert.match(ui, /kind==='start'\)\{app\.audio\.bell\('start'\);approvedAudio\?\.handle\(event,app\);\}/);
  // the start bell in each language, through the real fight-ui handler: one ring, then the voice where there is one; the device voice is never used
  for (const lang of ['en', 'he', 'ru']) {
    const t = load(); await t.api.preload(t.audio);
    const from = ui.indexOf('  e.onFightEvent=(event,view)=>{'), code = ui.slice(from, ui.indexOf('\n  };', from) + 5), e = {}, bells = [];
    t.audio.bell = k => bells.push(k); t.audio.speak = () => assert.fail('device voice');
    vm.runInNewContext(code, { e, app: { audio: t.audio, lang }, approvedAudio: t.api, window: {} });
    for (let round = 0; round < 3; round++) e.onFightEvent({ type: 'bell', kind: 'start' }, {});
    assert.deepStrictEqual(bells, ['start', 'start', 'start']);
    assert.deepStrictEqual(t.played, lang === 'he' ? [] : Array(3).fill('approved:referee-fight-' + lang));
  }
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.indexOf('approved-fight-audio.js') > 0 && html.indexOf('approved-fight-audio.js') < html.indexOf('fight-ui.js'));
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'offline-manifest.json'), 'utf8')).urls;
  for (const urls of Object.values(api.paths)) for (const u of [].concat(urls)) assert.ok(manifest.includes(u), 'offline manifest lacks ' + u);
  console.log('approved-fight-audio: ok');
})().catch(e => { console.error(e); process.exit(1); });
