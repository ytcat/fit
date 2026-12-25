// The clue book: what is found, what is crossed out, the two boards and the save field behind them.
const assert = require('node:assert/strict');
global.window = global; const A = require('../adventure-progress.js'), F = require('../adventure/story-flow.js'); global.AdventureProgress = A; global.StoryFlow = F; const C = require('../adventure/casebook.js');
const langs = ['en', 'he', 'ru'], every = (o, at) => { if (o && typeof o === 'object') { if ('en' in o) for (const l of langs) assert.ok(typeof o[l] === 'string' && o[l].trim(), `${at} speaks ${l}`); else for (const [k, v] of Object.entries(o)) every(v, at + '.' + k); } };
every(C.CLUES, 'clue'); every(C.BOARDS, 'board'); every(C.HOOK, 'hook'); every(C.UI, 'ui'); every(C.STATUS, 'status');
for (const c of C.CLUES) for (const l of langs) assert.doesNotMatch([c.title, c.fact, c.note, c.proof, c.ask, c.first].map(x => x?.[l] || '').join(' '), /victor|ויקטור|виктор|roo\b/i, c.id + ' keeps the secret');

const save = (missions = [], done = [], extra = {}) => ({ adventure: { version: 1, missions: Object.fromEntries(missions.map(id => [id, { stars: 1, value: 1, plays: 1 }])), bosses: { brick: { wins: 1, losses: 0 }, ...(extra.king ? { king_hyena: { wins: extra.king === 'won' ? 1 : 0, losses: 1 } } : {}) }, league: { done, ...(extra.case ? { case: extra.case } : {}) } } });
const at = (g, f) => Object.fromEntries(C.clues(g, f).map(c => [c.id, c.status]));
const CITY = ['father_letter', 'medal', 'wrap', 'trophy', 'trophy_tag'], mid = ['curb_footwork', 'clean_hands', 'kids_skateboard', 'rooftop_balloons', 'whistle_chase', 'grandma_groceries', 'crowd_circle'], ev = ['league_form', 'league_kit', 'fang_form'];

// 1. An old save brings its Chapter 1 clues, and nothing from Chapter 2.
let s = at(save(), CITY); assert.deepEqual([s.father_letter, s.medal, s.wrap, s.trophy], ['open', 'open', 'open', 'open']); assert.equal(s.slip, undefined); assert.equal(C.waiting(save(), CITY), null);
assert.equal(at(save(), [...CITY, 'trophy_end']).trophy, 'solved', 'a closed Chapter 1 trail is crossed out');
// 2. Small stories are crossed out in the chapter; the big story is only ever partly answered.
s = at(save(mid, ev), CITY); assert.equal(s.stolen_kit, 'solved'); assert.equal(s.fruit, 'solved'); assert.equal(s.laugh, 'open'); assert.equal(s.medal, 'part'); assert.equal(s.gold_stamp, 'open'); assert.equal(s.slip, 'open'); assert.equal(s.vixpays, undefined, 'a side clue needs its side step');
// 3. The case closes, and after League night one crossed-out clue opens again.
assert.equal(C.waiting(save(mid, ev)), 'stamp'); s = at(save(mid, ev, { case: ['stamp'] })); assert.equal(s.slip, 'solved'); assert.equal(s.label, 'solved'); assert.equal(s.poster, 'open', 'the poster still has something to say'); assert.equal(C.waiting(save(mid, ev, { case: ['stamp'] })), null);
const won = save(mid, ev, { king: 'won', case: ['stamp'] }); s = at(won, CITY); assert.equal(s.slip, 'again'); assert.equal(s.gold_stamp, 'part'); assert.equal(s.wrap, 'part'); assert.equal(C.waiting(won), 'friday'); assert.equal(C.clues(won)[0].id, 'slip', 'the reopened clue is on top');
const end = save(mid, ev, { king: 'won', case: ['stamp', 'friday'] }); s = at(end, CITY); assert.equal(s.slip, 'solved'); assert.equal(s.docks, 'open', 'and a new question is open'); assert.equal(C.waiting(end), null);
for (const id of ['father_letter', 'medal', 'wrap', 'gold_stamp', 'thumb', 'docks']) assert.notEqual(s[id], 'solved', id + ' belongs to the big story');
// 4. Solved clues stay readable, always say what they proved, and always come after the open ones.
for (const c of C.clues(end, CITY)) if (c.status === 'solved') { assert.ok(c.proof && c.note, c.id); assert.equal(c.ask, null); } else assert.ok(c.ask && c.fact, c.id + ' says what was seen and what is still asked');
{ const l = C.clues(end, CITY), i = l.findIndex(c => c.status === 'solved'); assert.ok(l.slice(i).every(c => c.status === 'solved')); }
// 5. The boards: the same gold on the slip and on the label closes the case, Friday and Monday open it; every wrong pair gets an answer.
for (const [a, b] of [['slip', 'label'], ['label', 'slip']]) assert.equal(C.judge('stamp', a, b).ok, true);
const ids = ['poster', 'label', 'number', 'vixpays', 'paidfor', 'asked', 'slip']; let right = { stamp: 0, friday: 0 };
for (const w of ['stamp', 'friday']) for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) { const r = C.judge(w, ids[i], ids[j]); if (r.ok) right[w]++; else for (const l of langs) assert.ok(r.text[l], `${w} ${ids[i]}+${ids[j]} ${l}`); }
assert.deepEqual(right, { stamp: 1, friday: 1 });
// 6. The save: in order, once each, checked.
const g = save(mid, ev); g.adventure.story = { done: [] }; g.adventure.stats ??= undefined; delete g.adventure.stats;
const tell = o => A.action(g, { adventure: 'story', step: 'league_case', outcome: o }, true); assert.equal(tell('stamp').first, true); assert.equal(tell('stamp').first, false); assert.deepEqual(tell('friday').case, ['stamp', 'friday']); assert.throws(() => tell('kai'));
// 7. What the player is told: each change once, the step's own clue first, a long list counts the rest; nothing is lost when a step has no result card.
{ const told = {}, tell2 = g => { const n = C.news(C.clues(g), told); for (const x of n) told[x.id] = x.status; return n.map(x => x.kind + ' ' + x.id); }, M = n => mid.slice(0, n);
  tell2(save()); assert.deepEqual(tell2(save([], ['league_form'])), ['gained poster'], 'the first step of the chapter brings the first clue');
  assert.deepEqual(tell2(save(M(2), ev.slice(0, 2))), []); assert.deepEqual(tell2(save(M(3), ev.slice(0, 2))), ['gained stolen_kit']);
  assert.deepEqual(tell2(save(M(5), ev.slice(0, 2))).sort(), ['gained label', 'gained parcels', 'solved stolen_kit']); }
{ const n = C.news(C.clues(end, CITY), {}); for (const l of langs) { const r = C.lines(n, l, 3); assert.equal(r.length, 3); assert.ok(r.every(x => x.text && !/[{}]/.test(x.text))); assert.match(r[2].text, new RegExp(String(n.length - 2))); } assert.equal(C.lines(n.slice(0, 2), 'en', 2).length, 2); }
// 8. On a phone: a story card lets taps through to the scene behind it, so the clue line and the Clues button must take theirs back. The button is on
// every card, on the walk, on the map and in the options menu.
{ const fs = require('fs'), src = f => fs.readFileSync(require('path').join(__dirname, '..', f), 'utf8'), css = src('adventure/casebook.css');
  assert.match(css, /\.sf-beat \.sf-beat-clue\{pointer-events:auto/); assert.match(css, /button\.cb-btn\{[^}]*pointer-events:auto[^}]*height:48px/); assert.match(css, /button\.cb-note\{[^}]*pointer-events:auto/);
  assert.match(src('adventure/oldtown.js'), /CaseBook\?\.card\?\.\(el, o\)/); assert.match(src('adventure/free-walk/city-mystery.js'), /CaseBook\?\.dock\?\.\(R\.d/); assert.match(src('adventure/adventure-ui.js'), /CaseBook\?\.dock\?\.\(stage/); assert.match(src('main-menu.js'), /CaseBook\?\.label/); }
// 9. The journal (clue-journal.js): every clue has its picture file, a few words and a place on a page; every clue is tied to another one; a thread
// never shows a clue that was not found, and never answers a board before it was finished.
{ const fs = require('fs'), path = require('path'), J = require('../adventure/clue-journal.js'), root = path.join(__dirname, '..'), ids = C.CLUES.map(c => c.id), manifest = fs.readFileSync(path.join(root, 'offline-manifest.json'), 'utf8'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  every(J.LINES, 'line'); every(J.UI, 'journal ui'); every(J.LINKS.map(x => x[2]), 'link'); assert.deepEqual(Object.keys(J.LINES).sort(), [...ids].sort()); assert.deepEqual(J.PAGES.flat().sort(), [...ids].sort(), 'each clue lies on one page'); let bytes = 0; const files = new Set();
  for (const id of ids) { for (const l of langs) { const u = J.src(id, l), f = u.slice(2).replace(/\?.*/, ''); files.add(f); assert.ok(fs.existsSync(path.join(root, f)), f); assert.ok(manifest.includes(`"${u}"`), u + ' is kept for offline play'); for (const v of [J.LINES[id][0], ...Object.values(J.LINES[id][1] || {})]) assert.ok(v[l].split(/\s+/).length <= 8, `${id} ${l}: at most 8 words`); } assert.ok(J.LINKS.some(([a, b]) => a === id || b === id), id + ' goes with another clue'); assert.match(J.src(id, 'xx'), /clues\/[a-z_]+(-en)?\.webp/); }
  for (const f of files) bytes += fs.statSync(path.join(root, f)).size; assert.ok(bytes < 560 * 1024, 'the pictures stay small: ' + bytes); for (const [a, b] of J.LINKS) assert.ok(ids.includes(a) && ids.includes(b) && a !== b, a + ' ' + b); for (const p of J.PAGES) assert.ok(p.length < 3);
  const tied = (id, g, f) => J.links(id, C.clues(g, f), k => (g.adventure.league.case || []).includes(k)).map(x => x.id), open = save(mid, ev), shut = save(mid, ev, { case: ['stamp'] });
  assert.deepEqual(tied('poster', save([], ['league_form'])), [], 'nothing about a clue that was not found'); assert.ok(!tied('slip', open).includes('label') && !tied('label', open).includes('gold_stamp') && !tied('slip', open).includes('poster'), 'the board is not answered'); assert.ok(tied('slip', shut).includes('label') && !tied('slip', shut).includes('poster')); assert.ok(tied('slip', end).includes('poster')); assert.ok(!tied('parcels', open).includes('label'), 'the gold ink on the parcels is seen later');
  const all = C.clues(end, CITY); for (const c of all) assert.ok(tied(c.id, end, CITY).length, c.id + ' has a thread at the end of the chapter'); assert.ok(J.pages(all).every(p => p.length)); assert.equal(J.pages(all).flat().length, all.length);
  assert.ok(html.indexOf('adventure/clue-journal.js') > 0 && html.includes('adventure/clue-journal.css')); const css = fs.readFileSync(path.join(root, 'adventure/clue-journal.css'), 'utf8'); assert.match(css, /button\.cj-turn\{[^}]*width:72px;height:72px/); assert.match(css, /dialog\.case-book\.cj\{[^}]*background:#10151f/); assert.match(css, /\.cj-big\{[^}]*background:#10151f/); }
// 10. The book in a page: the arrows stop at both ends, a thread jumps, three pages at most are held, a solved clue is crossed out and keeps its thing.
{ let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch { /* without jsdom the checks above stand */ }
  if (JSDOM) { const w = new JSDOM('<dialog id="d"></dialog>').window, J = require('../adventure/clue-journal.js'), keepD = global.document, keepI = global.Image; global.document = w.document; global.Image = w.Image; const all = C.clues(end, CITY);
    for (const l of langs) { const d = w.document.getElementById('d'); d.replaceChildren(); const read = [], v = J.view(d, { all, lang: l, said: () => true, fresh: { slip: 1 }, onRead: id => read.push(id), onClose() {}, words: { ...C.UI, groups: C.GROUPS, first: x => x } }), q = s => d.querySelector(s), n = v.pages.length;
      assert.deepEqual(read, ['slip'], 'opens at the new one'); v.go(0); assert.equal(q('.cj-prev').disabled, true); assert.equal(q('.cj-next').disabled, false); assert.equal(v.go(-1), false); for (let i = 1; i < n; i++) q('.cj-next').onclick(); assert.equal(v.page, n - 1); assert.equal(q('.cj-next').disabled, true); assert.equal(q('.cj-prev').disabled, false); assert.equal(v.go(n), false); assert.equal(q('.cj-count').textContent, `${n} / ${n}`);
      v.go(v.pages.findIndex(p => p.includes('label'))); assert.ok(v.held <= 6); assert.ok(q('[data-clue=label] .cj-cross') && q('[data-clue=label] img')); const e = q('.cj-edge'); e.onclick(); assert.ok(v.pages[v.page].includes(e.dataset.to), 'the small picture turns to its page');
      q('.cj-thing').onclick(); assert.ok(v.big && q('.cj-words p').textContent.length > 5); assert.equal(v.back(), true); assert.equal(v.back(), false); v.destroy(); }
    global.document = keepD; global.Image = keepI; } }
console.log('casebook: ok');
