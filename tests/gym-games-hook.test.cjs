// The rebuilt mini-games of Chapter 1 (adventure/gym-games): the hook in oldtown.js, the measures that keep saves and stars as they are, the pad, the files.
const assert = require('node:assert/strict'), fs = require('fs'), vm = require('vm'), read = f => fs.readFileSync(__dirname + '/../' + f, 'utf8');
const P = require('../adventure-progress.js'), town = read('adventure/oldtown.js'), host = read('adventure/gym-games/gym-games.js'), pad = read('adventure/gym-games/pad.js');
const lists = [...host.matchAll(/measured: \[([\d, ]+)\]/g)].map(m => m[1].split(',').map(Number)), ids = ['night_shadow', 'night_bag', 'fight_prep']; assert.equal(lists.length, 4); ids.push('morning_prep');
ids.forEach((id, i) => { assert.match(host, new RegExp(`    ${id}: (game\\(|\\{ poster)`), id); for (const n of [1, 2, 3]) assert.equal(P.starsFor(id, lists[i][n]), n, id + ' ' + n); assert.equal(P.starsFor(id, lists[i][0]), 0); });
const a = town.indexOf('window.GymGames?.has(id) && !o.flat'), b = town.indexOf('if (!begin(ctx, id)) return;'); assert.ok(a > 0 && a < b, 'the new game comes before the old step begins'); assert.match(town, /flat:true/, 'without 3D the old step plays');
// the same words, keys and places as the buttons of a fight
const fight = read('fighter-pad.js'); for (const w of ['Джеб', 'Кросс']) { assert.ok(pad.includes(w), w); assert.ok(fight.includes(w), w); } assert.ok(pad.includes(fight.match(/FIST_PATH='([^']+)'/)[1]), 'the same fist'); for (const [k, c] of [['KeyJ', 'jab'], ['KeyH', 'cross'], ['KeyK', 'hook'], ['KeyL', 'uppercut']]) assert.ok(pad.includes(`${k}: '${c}'`));
const games = ['shadow', 'last-link', 'mitts', 'morning'].map(n => read(`adventure/gym-games/${n}.js`)); assert.ok(!/fp-dpad|fp-arrow|joystick["'`]/.test(pad + host), 'punch buttons and a swipe, no joystick'); assert.ok(!/dir\s*=\s*['"]rtl/.test(pad + host + games.join('')), 'nothing mirrored');
// several games live on one page: every global name belongs to one file
const names = {}; [pad, ...games].forEach((t, i) => { for (const m of t.matchAll(/(?:window|root)\.([A-Z]\w+) = /g)) { assert.ok(names[m[1]] === undefined || names[m[1]] === i, m[1]); names[m[1]] = i; } });
assert.match(host, /morning_prep: \{[^}]*swipe: true/, 'the run is played by swipes'); assert.match(town, /id==='morning_prep'&&before\(gameCtx\(\),'brick'/);
// the pad may not hang on the height of .fighter-pad (it is 0): it writes its own size in pixels
assert.match(pad, /put\(this\.el, 0, 0, W, H\)/); assert.match(pad, /FightPad\.lessons = /); for (const id of ids) assert.match(host, new RegExp(`    ${id}: \\{\\n      en: `), id + ' has its card');
// the bag falls in the game itself: its old film counts as seen, then the morning comes
assert.match(town, /id==='night_bag'\)mark\(DEFS\[id\]\.after\)/); assert.match(town, /night_bag:'dream_apology'\}\[id\]/);
// played from start to end without a screen: the script of the game by itself
const html = read('index.html'), v = html.match(/gym-games\.js(\?v=\w+)"/)[1], urls = JSON.parse(read('offline-manifest.json')).urls.filter(u => u.includes('/gym-games/')); assert.equal(urls.length, 31, String(urls.length)); for (const u of urls) assert.ok(u.endsWith(v), u); assert.ok(html.indexOf('gym-games.js') < html.indexOf('oldtown.js')); new vm.Script(host); new vm.Script(pad);
console.log('PASS gym-games in Chapter 1');
