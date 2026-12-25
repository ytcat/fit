// The two 3D mini-games of Chapter 2 (adventure/minigames/host.js): where they stand in the story, the files they need, stars from hits, and what follows trouble.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const S = require('./fake-screen.cjs')(), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  require(root + '/adventure/minigames/host.js'); const A = window.StoryArcade, SS = window.StoryScenes, src = read('adventure/minigames/host.js'), P = window.AdventureProgress;
  assert.deepEqual(A.ids, ['port_chase', 'last_round']); for (const id of A.ids) assert.ok(SS.gameIds.includes(id), id + ' is played by StoryScenes'); assert.equal(SS.playing, null);
  // every file it asks for is there, and the offline pack holds the code with the same mark
  const files = [...src.matchAll(/'(\.\/(?:adventure|assets)\/[^'`$]+\.\w+)(\?v=\w+)?'/g)]; assert.ok(files.length > 15); for (const [, f] of files) assert.ok(fs.existsSync(path.join(root, f)), f);
  for (const k of ['raccoon/hi/street', 'king/hi/league', 'dash/hi/league']) assert.ok(fs.existsSync(path.join(root, 'assets/models/cast', k + '.glb')), k);
  const urls = JSON.parse(read('offline-manifest.json')).urls; for (const [, f, v] of files) if (f.endsWith('.js')) assert.ok(urls.includes(f + v), f + v);
  // stars: the step keeps its old measure, so old saves stay valid; hits decide
  const score = Function('return ' + src.match(/score: (s => \(\{[^}]+\}\))/)[1])(), stars = (hit, downs) => P.starsFor('whistle_chase', score({ hit, downs }).value);
  assert.deepEqual([[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [30, 9]].map(x => stars(...x)), [3, 3, 2, 2, 1, 1], 'he always gets through, and running into things costs stars');
  // the words of the raccoon's step
  const town = read('adventure/oldtown.js'); assert.match(town, /whistle_chase: \{ kind: 'scene', scene: 'port_chase', after: 'ch2_stamp2' \}/);
  // League night: two rounds, the win is saved at the bell, then the last round, then the films; it is asked for again only until it was seen
  assert.match(town, /king_hyena: \{ chapter: 2, rounds: 2,/); const k = town.indexOf('async function kingEnding'), g = town.indexOf("S.play('last_round'", k), f = town.indexOf("playOne('ch2_win')", k); assert.ok(k > 0 && g > k && f > g);
  assert.match(town, /won && res\.ok\) \{ lsSet\(kingLastKey\(\), '0'\); lsSet\(kingEndingKey\(\), '1'\); \}/);
  // no 3D: the chase answers once, and the flat game opens in its place; leaving is only leaving
  let out = null; window.app.engine.renderer = null; SS.play('last_round', { onDone: r => { out = r; } }); await wait(20); assert.equal(out.skipped, true); assert.ok(out.error, 'the film follows');
  assert.match(read('adventure/story/story-scenes.js'), /id !== 'port_chase' \? opts : \{ \.\.\.opts, onDone: r => r\?\.error && !r\.replaced \? void play\('cut_him_off', opts\)/);
  assert.ok(/100STYLE by Ian Mason/.test(src) && /CC BY 4\.0/.test(src) && /mocap\.cs\.cmu\.edu/.test(src) && /creditsLabel/.test(read('main-menu.js')), 'the credit line can be read in the game');
  console.log('PASS the two 3D mini-games of Chapter 2'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
// Only two ways to play (owner, 2026-12-25): the pad of the fights in the last round, the stick of the city in the chase; no game has a gesture of its own.
{ const a = require('node:assert/strict'), f = require('fs'), host = f.readFileSync(require('path').join(__dirname, '../adventure/minigames/host.js'), 'utf8'), pad = f.readFileSync(require('path').join(__dirname, '../fighter-pad.js'), 'utf8');
  a.match(host, /dodge\.js\?v=\w+'\], hold: fightPad/); a.match(host, /chase\.js\?v=\w+'\], hold: cityStick/); a.equal((host.match(/pads: true/g) || []).length, 2); a.match(pad, /window\.fighterPad=\{copy,/); a.match(host, /'fw-pad arcade-stick'/); }
