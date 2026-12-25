/* The clue journal: the pages of the clue book (casebook.js opens it), in the look of the Chapter 1 notebook. Every page holds one or two things stuck
 * to the paper, each with a few words in his handwriting. A tap shows the thing large, with one or two sentences. A solved clue is crossed out, and the
 * thing stays. A red thread ties two clues that have something in common; when the other one is on another page, its small picture hangs at the edge of
 * this page and a tap turns there. A thread is only drawn between clues that are both found, and one that would answer a board waits for that board.
 *   PAGES  which clues share a page        LINES  the handwriting (at most 8 words)        LINKS  [a, b, what they share, what must be known first]
 *   view(dialog, o)   fills the dialog     tile(id, o)   the thing on a scrap of paper (story cards, the note in the city)     drop(tile, button) */
(root => {
  const L = (en, he, ru) => ({ en, he, ru });
  const PAGES = [['father_letter', 'thumb'], ['medal', 'display'], ['wrap', 'angler'], ['trophy', 'ticket'], ['poster', 'gold_stamp'], ['stolen_kit', 'parcels'], ['label', 'number'], ['laugh', 'vixpays'], ['fruit'], ['paidfor', 'slip'], ['asked', 'docks']];
  // [the words, and later words by status]
  const LINES = {
    father_letter: [L('Dad trained here, with Bruno.', 'אבא התאמן כאן, אצל ברונו.', 'Папа тренировался здесь, у Бруно.')],
    thumb: [L('Twice around the thumb, like Dad.', 'פעמיים סביב האגודל, כמו אבא.', 'Дважды вокруг большого пальца, как папа.')],
    medal: [L('Mrs. Hazel’s medal. It has a dent.', 'המדליה של גברת הייזל. יש בה שקע.', 'Медаль миссис Хейзел. С вмятиной.'), { part: L('Fang only wanted this. Why?', 'פאנג רצה רק אותה. למה?', 'Фангу нужна была только она. Почему?') }],
    display: [L('Same medal, but no dent.', 'אותה מדליה, אבל בלי השקע.', 'Такая же медаль, но без вмятины.')],
    wrap: [L('Black, with gold thread. No name.', 'שחור, עם חוט זהוב. בלי שם.', 'Чёрный, с золотой нитью. Без имени.'), { part: L('A stranger wore the same gold seam.', 'לאיש זר היה אותו תפר זהוב.', 'У незнакомца был такой же золотой шов.') }],
    angler: [L('They took his badge. Why?', 'לקחו לו את התג. למה?', 'У него забрали пропуск. За что?')],
    trophy: [L('Trophy No. 184 is gone.', 'גביע מס׳ 184 נעלם.', 'Кубок № 184 пропал.')],
    ticket: [L('19:10? There was no such bus.', '19:10? לא היה אוטובוס כזה.', '19:10? Такого автобуса не было.')],
    poster: [L('Monday. A gold stamp, no name.', 'יום שני. חותמת זהב, בלי שם.', 'Понедельник. Печать без имени.')],
    gold_stamp: [L('The same gold again. Whose is it?', 'שוב אותו זהב. של מי הוא?', 'Опять то же золото. Чьё оно?'), { part: L('He owns the league. Who is he?', 'הליגה שלו. מי הוא?', 'Лига принадлежит ему. Кто он?') }],
    stolen_kit: [L('The board’s still here. My parcel isn’t.', 'הסקייטבורד נשאר. החבילה נעלמה.', 'Доска здесь. Посылки нет.')],
    parcels: [L('Six parcels gone. Was it Nico?', 'שש חבילות נעלמו. זה ניקו?', 'Шесть посылок пропали. Это Нико?')],
    label: [L('214 became 274. In gold.', '214 הפך ל־274. בזהב.', '214 стало 274. Золотом.')],
    number: [L('The raccoon only got a number.', 'הדביבון קיבל רק מספר.', 'Еноту дали только номер.')],
    laugh: [L('He laughed. Then he smashed it.', 'הוא צחק. ואז ריסק את הארגז.', 'Он засмеялся. И разбил ящик.')],
    vixpays: [L('Vix pays the King’s crew. Why?', 'ויקס משלמת לחבורה של המלך. למה?', 'Викс платит банде Короля. За что?')],
    fruit: [L('Mrs. Hazel lost it on a bet.', 'גברת הייזל הפסידה את זה בהתערבות.', 'Миссис Хейзел проиграла их в споре.')],
    paidfor: [L('Somebody paid the King. Because of me.', 'מישהו שילם למלך. בגללי.', 'Королю заплатили. Из-за меня.')],
    slip: [L('Fang got paid. By whom?', 'שילמו לפאנג. מי שילם?', 'Фангу заплатили. Кто?'), { again: L('What did I miss here?', 'מה פספסתי כאן?', 'Что я тут упустил?') }],
    asked: [L('Somebody asked who I am.', 'מישהו שאל מי אני.', 'Спрашивали, кто я такой.')],
    docks: [L('Friday. Somebody was watching me.', 'יום שישי. מישהו הסתכל עליי.', 'Пятница. За мной наблюдали.')]
  };
  /* What two clues have in common, and only what he knows himself. The two right answers of the boards (label + slip, poster + slip) and everything a
   * later step explains stay out until then: the last field is a board that was finished, or a clue that must be solved. */
  const SAME = { gold: L('The same gold stamp', 'אותה חותמת זהב', 'Та же золотая печать'), n274: L('The same number: 274', 'אותו מספר: 274', 'Тот же номер: 274'), docks: L('Both at the Docks', 'שניהם מהנמל', 'Оба из Доков'), friday: L('Both on Friday', 'שניהם ביום שישי', 'Оба в пятницу'), crew: L('The King’s crew again', 'שוב החבורה של המלך', 'Снова банда Короля'), otto: L('Both from Otto’s shop', 'שניהם מהחנות של אוטו', 'Оба из магазина Отто') };
  const LINKS = [
    ['father_letter', 'thumb', L('Dad’s way of wrapping', 'ככה אבא היה קושר', 'Так бинтовал папа')],
    ['father_letter', 'ticket', L('Both from the bus station', 'שניהם מתחנת האוטובוס', 'Оба с автостанции')],
    ['medal', 'display', L('They look the same', 'הן נראות אותו דבר', 'На вид они одинаковые')],
    ['medal', 'fruit', L('Mrs. Hazel again', 'שוב גברת הייזל', 'Снова миссис Хейзел')],
    ['wrap', 'angler', SAME.docks], ['wrap', 'asked', SAME.docks], ['wrap', 'docks', SAME.docks],
    ['trophy', 'label', SAME.otto], ['trophy', 'parcels', SAME.otto],
    ['poster', 'gold_stamp', SAME.gold], ['gold_stamp', 'slip', SAME.gold], ['gold_stamp', 'label', SAME.gold, 'stamp'], ['slip', 'label', L('One man paid for both', 'אותו אדם שילם על שניהם', 'За обоих заплатил один человек'), 'stamp'], ['poster', 'slip', L('Friday came before Monday', 'שישי היה לפני שני', 'Пятница была раньше понедельника'), 'friday'],
    ['label', 'number', SAME.n274], ['label', 'stolen_kit', L('The label from my parcel', 'התווית מהחבילה שלי', 'Этикетка моей посылки')], ['number', 'stolen_kit', L('He was sent for my kit', 'שלחו אותו להביא את הציוד שלי', 'Его послали за моей формой'), 'number'], ['number', 'fruit', L('The same raccoon', 'אותו דביבון', 'Тот же енот')],
    ['stolen_kit', 'parcels', L('Nico carried them all', 'ניקו סחב את כולן', 'Все их вёз Нико')], ['parcels', 'label', L('Marked in gold ink', 'סומנו בדיו זהובה', 'Помечены золотыми чернилами'), 'parcels'],
    ['stolen_kit', 'laugh', SAME.crew], ['laugh', 'vixpays', SAME.crew], ['vixpays', 'paidfor', L('Money for the King’s crew', 'כסף לחבורה של המלך', 'Деньги для банды Короля')], ['vixpays', 'parcels', L('She did it for Nico', 'היא עשתה את זה בשביל ניקו', 'Она сделала это ради Нико'), 'vixpays'], ['laugh', 'paidfor', L('Both about the King', 'שניהם קשורים למלך', 'Оба про Короля')],
    ['paidfor', 'slip', L('Somebody paid them both', 'מישהו שילם לשניהם', 'Кто-то заплатил обоим')],
    ['asked', 'docks', L('The same Friday, at the Docks', 'אותו יום שישי, בנמל', 'Та же пятница в Доках')], ['docks', 'slip', SAME.friday]
  ];
  const UI = { isNew: L('New', 'חדש', 'Новое'), again: L('Look again', 'להסתכל שוב', 'Взгляни ещё раз'), more: L('Something new', 'יש משהו חדש', 'Есть новое'), solved: L('Solved', 'נפתר', 'Раскрыто'), prev: L('Previous page', 'העמוד הקודם', 'Предыдущая страница'), next: L('Next page', 'העמוד הבא', 'Следующая страница'), page: L('Page {a} of {b}', 'עמוד {a} מתוך {b}', 'Страница {a} из {b}'), back: L('Back to the page', 'חזרה לעמוד', 'Назад к странице'), goes: L('Goes with', 'קשור אל', 'Связано с'), chapter: L('Chapter 1', 'פרק 1', 'Глава 1') };
  const LOCAL = ['father_letter', 'poster', 'slip'], V = '20261225J1';
  /** The picture file of a clue; three of them have words on them and come in every language. */
  const src = (id, l) => `./assets/adventure/journal/clues/${id}${LOCAL.includes(id) ? '-' + (['he', 'ru'].includes(l) ? l : 'en') : ''}.webp?v=${V}`;
  const tr = (v, l) => v?.[l] || v?.en || '';
  const line = c => { const v = LINES[c.id] || [c.title]; return v[1]?.[c.status] || (c.status === 'solved' && v[1]?.part && !v[1].again ? v[1].part : v[0]); };
  /** The clues tied to this one, of those that were found: [{ id, why }]. all = CaseBook.clues(), said(k) = a finished board. */
  function links(id, all, said = () => false) {
    const has = k => all.find(c => c.id === k), out = [];
    for (const [a, b, why, when] of LINKS) { const o = a === id ? b : b === id ? a : null; if (!o || !has(o) || !has(id) || when && !said(when) && has(when)?.status !== 'solved') continue; out.push({ id: o, why }); }
    return out;
  }
  /** The pages as they are now: only clues that were found, a page with nothing on it is not there. */
  function pages(all) { const known = PAGES.flat(), rows = PAGES.concat(all.filter(c => !known.includes(c.id)).map(c => [c.id])); return rows.map(p => p.map(id => all.find(c => c.id === id)).filter(Boolean)).filter(p => p.length); }

  /* ---------------------------------------------------------------- the paper */
  const mk = (tag, cls, text) => { const e = root.document.createElement(tag); if (cls) e.className = cls; if (text) { e.textContent = text; e.dir = 'auto'; } return e; };
  const btn = (cls, label, fn) => { const b = mk('button', cls); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = fn; return b; };
  const svg = (cls, box, inner) => { const t = root.document.createElement('template'); t.innerHTML = `<svg class="${cls}" viewBox="${box}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`; return t.content.firstChild; };
  const calm = () => !!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  function picture(c, l, cls = 'cj-pic') { const i = mk('img', cls); i.alt = ''; i.draggable = false; i.decoding = 'async'; i.onerror = () => { i.onerror = null; i.replaceWith(mk('span', 'cj-nopic', tr(c.title, l))); }; i.src = src(c.id, l); return i; }
  // Where things lie on the page, in the page's own measure of 330 x 520: the picture [left, top, size], the words [left, top, width], the edge pictures
  // [left, top].
  const SPOT = {
    one: { pic: [42, 66, 246], text: [10, 326, 200], edge: [[222, 336], [276, 336], [276, 396]], turn: -1.5 },
    a: { pic: [-2, 48, 192], text: [190, 62, 138], edge: [[276, 188], [222, 188]], turn: -2 },
    b: { pic: [142, 256, 192], text: [6, 284, 138], edge: [[4, 400], [58, 400]], turn: 1.5 }
  };
  // how far each thing reaches from the middle of its picture, in twelve directions from the right on, clockwise (percent of the picture): a thread ends on the thing itself
  const RIM = { angler: [26, 28, 41, 43, 46, 29, 22, 23, 30, 41, 25, 34], asked: [38, 43, 53, 43, 47, 47, 38, 41, 51, 46, 46, 48], display: [34, 39, 52, 45, 52, 39, 34, 39, 47, 40, 47, 39], docks: [37, 41, 54, 44, 48, 45, 37, 40, 48, 43, 43, 46], father_letter: [34, 25, 47, 46, 33, 19, 37, 40, 55, 44, 48, 41], fruit: [8, 38, 49, 39, 27, 6, 44, 50, 25, 25, 42, 50], gold_stamp: [42, 45, 45, 37, 39, 53, 42, 45, 47, 37, 40, 54], label: [45, 49, 40, 33, 37, 46, 44, 48, 40, 34, 37, 49], laugh: [41, 49, 34, 23, 33, 47, 41, 35, 34, 25, 34, 41], medal: [14, 28, 41, 46, 41, 28, 15, 8, 48, 16, 49, 8], number: [35, 44, 46, 42, 53, 39, 36, 44, 45, 41, 53, 38], paidfor: [40, 45, 52, 32, 35, 48, 40, 40, 43, 41, 52, 43], parcels: [42, 31, 44, 40, 39, 35, 43, 48, 49, 37, 52, 46], poster: [34, 42, 48, 43, 53, 38, 35, 43, 47, 40, 49, 38], slip: [43, 48, 35, 29, 30, 50, 43, 47, 35, 29, 31, 48], stolen_kit: [1, 52, 43, 44, 3, 51, 44, 25, 25, 43, 43, 3], thumb: [34, 41, 51, 40, 48, 37, 34, 41, 51, 38, 46, 38], ticket: [43, 45, 29, 22, 24, 35, 43, 45, 28, 22, 23, 35], trophy: [0, 0, 24, 38, 41, 29, 8, 8, 48, 45, 46, 45], vixpays: [24, 25, 38, 44, 46, 30, 24, 25, 37, 44, 47, 30], wrap: [44, 29, 22, 24, 35, 47, 14, 6, 5, 28, 43, 43] };
  const reach = (id, [x, y, size], [tx, ty]) => { const cx = x + size / 2, cy = y + size / 2, a = Math.atan2(ty - cy, tx - cx), r = RIM[id], k = (a / Math.PI * 6 + 12) % 12, far = r ? Math.min(r[Math.floor(k) % 12], r[Math.ceil(k) % 12]) : 36, d = Math.max(8, far - 5) / 100 * size; return [cx + d * Math.cos(a), cy + d * Math.sin(a)].map(v => Math.round(v * 10) / 10); };
  const mid2 = ([x, y, size]) => [x + size / 2, y + size / 2], EDGE = 50, pct = (v, of) => (v / of * 100).toFixed(2) + '%';
  const put = (e, x, y, w, h) => { e.style.left = pct(x, 330); e.style.top = pct(y, 520); e.style.width = pct(w, 330); if (h) e.style.height = pct(h, 520); return e; };
  const pin = ([x, y]) => `<circle cx="${x + 1.5}" cy="${y + 2.5}" r="4.6" fill="#0005"/><circle cx="${x}" cy="${y}" r="4.6" fill="#a91f1b"/><circle cx="${x - 1.4}" cy="${y - 1.6}" r="1.5" fill="#ffc9bd"/>`;
  function thread(p, q, slack = 16) { const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2 + slack, d = `M${p[0]} ${p[1]}Q${mx} ${my} ${q[0]} ${q[1]}`; return `<path d="${d}" transform="translate(1.5 3)" stroke="#0003" stroke-width="2.6"/><path d="${d}" stroke="#a3231f" stroke-width="2.2"/><path d="${d}" stroke="#d9665a" stroke-width=".8" stroke-dasharray="2.5 3"/>${pin(p)}${pin(q)}`; }
  // his pen: one quick stroke across the thing, never twice the same
  const cross = i => svg('cj-cross', '0 0 100 100', `<path stroke="#26386b" stroke-width="2.6" d="${i % 2 ? 'M10 72C32 60 60 42 92 27' : 'M8 30C34 40 62 56 91 73'}"/><path stroke="#26386b" stroke-width="2.2" d="${i % 2 ? 'M15 76C40 62 66 47 88 34' : 'M13 28C38 41 64 53 88 69'}" opacity=".5"/>`);
  const ARROW = { prev: 'M52 33C40 31 26 32 13 34M25 22C20 27 16 31 12 34C17 37 22 41 26 46', next: 'M12 33C24 31 38 32 51 34M39 22C44 27 48 31 52 34C47 37 42 41 38 46' };
  // the corner of the leaf, a little lifted, with the arrow he drew on it
  const corner = way => { const r = way === 'next', X = x => r ? x : 72 - x; return svg('cj-corner', '0 0 72 72', `<path class="cj-under" fill="#b7a684" d="M${X(72)} 30L${X(72)} 72L${X(30)} 72Z"/><path class="cj-flap" fill="#fbf6ea" stroke="#8d7550" stroke-width=".8" d="M${X(72)} 30Q${X(52)} 40 ${X(47)} 47Q${X(38)} 56 ${X(30)} 72Q${X(34)} 50 ${X(38)} 40Q${X(54)} 36 ${X(72)} 30Z"/><g transform="translate(${r ? -6 : 14} -6)"><path class="cj-arrow" stroke="#7a2a1c" stroke-width="3.6" d="${ARROW[way]}"/></g>`); };

  /** Fills the dialog with the book. o: { all, lang, said, focus, fresh, onRead(id), wait, onBoard(which), notebook, onClose, words } */
  function view(d, o) {
    const l = o.lang, W = o.words, leaves = pages(o.all), at = id => leaves.findIndex(p => p.some(c => c.id === id)), fresh = o.fresh || {}, near = new Map();
    let i = Math.max(0, o.focus ? at(o.focus) : leaves.findIndex(p => p.some(c => fresh[c.id]))), big = null, busy = null, over = false;
    if (!o.focus && !leaves.some(p => p.some(c => fresh[c.id])) && leaves.length) i = Math.min(leaves.length - 1, Math.max(0, o.page ?? leaves.length - 1));
    const book = mk('div', 'cj-book'), page = mk('div', 'cj-page'), head = mk('header', 'cj-head'), sheet = mk('div', 'cj-sheet'), foot = mk('footer', 'cj-foot'); book.tabIndex = -1;
    const title = mk('p', 'cj-title'), close = btn('cj-close', tr(W.close, l), () => o.onClose()); close.append(svg('', '0 0 24 24', '<path stroke="#3a2a1c" stroke-width="2.6" d="M5 5C10 9 15 15 19 19M19 5C14 10 9 15 5 19"/>'));
    head.append(title); if (o.notebook) { const n = btn('cj-notes', tr(W.notebook, l), () => o.notebook()), im = mk('img'); im.alt = ''; im.src = './assets/adventure/journal/closed-oxblood-notebook.webp?v=22237book2'; n.append(im); head.append(n); } head.append(close);
    const prev = btn('cj-turn cj-prev', tr(UI.prev, l), () => go(i - 1)), next = btn('cj-turn cj-next', tr(UI.next, l), () => go(i + 1)), count = mk('p', 'cj-count'); prev.append(corner('prev')); next.append(corner('next')); count.setAttribute('aria-live', 'polite');
    const mid = mk('div', 'cj-mid'); mid.append(count); if (o.wait) { const b = btn('cj-board', '', () => o.onBoard(o.wait)); b.append(mk('span', '', tr(W.board, l))); mid.prepend(b); } foot.append(prev, mid, next);
    page.append(head, sheet, foot); book.append(page); d.append(book);
    // only the open page and the one on each side of it are held; all of them go with the book
    function keep() { const want = new Set([i - 1, i, i + 1].flatMap(k => (leaves[k] || []).map(c => src(c.id, l)))); for (const k of [...near.keys()]) if (!want.has(k)) near.delete(k); for (const k of want) if (!near.has(k)) { const im = new root.Image(); im.src = k; near.set(k, im); } }
    function thing(c, spot, k) {
      const label = `${tr(c.title, l)}. ${tr(line(c), l)}${c.status === 'solved' ? ' ' + tr(UI.solved, l) : ''}`, b = put(btn('cj-thing cj-is-' + c.status, label, () => enlarge(c)), ...spot.pic, spot.pic[2]); b.dataset.clue = c.id; b.style.setProperty('--turn', spot.turn + 'deg'); b.append(picture(c, l)); if (c.status === 'solved') b.append(cross(i + k));
      const t = put(mk('p', 'cj-line cj-line-' + c.status), ...spot.text); t.style.setProperty('--turn', (spot.turn < 0 ? -2 : 1.5) + 'deg'); if (fresh[c.id] || c.status === 'solved') t.append(mk('small', 'cj-new', tr(c.status === 'solved' ? UI.solved : c.status === 'again' ? UI.again : fresh[c.id] === 2 ? UI.more : UI.isNew, l))); t.append(mk('span', 'cj-ink', tr(line(c), l))); t.onclick = () => enlarge(c); return [b, t];
    }
    function paint() {
      const p = leaves[i], spots = p.length > 1 ? [SPOT.a, SPOT.b] : [SPOT.one], here = new Set(p.map(c => c.id)), parts = []; let wool = '';
      const group = p.some(c => c.group === 'case') ? 'case' : p.some(c => c.group === 'big') ? 'big' : 'small', g = W.groups.find(x => x.id === group); title.textContent = tr(group === 'case' ? g.about : g.name, l); title.dir = 'auto'; title.className = 'cj-title' + (group === 'case' ? ' cj-ask' + (o.caseSolved ? ' cj-done' : '') : '');
      p.forEach((c, k) => {
        const s = spots[k], tied = links(c.id, o.all, o.said), away = tied.filter(x => !here.has(x.id)).slice(0, s.edge.length); parts.push(...thing(c, s, k));
        if (k === 0 && p[1] && tied.some(x => x.id === p[1].id)) wool += thread(reach(c.id, s.pic, mid2(spots[1].pic)), reach(p[1].id, spots[1].pic, mid2(s.pic)), 14);
        away.forEach((x, n) => { const e = s.edge[n], to = o.all.find(q => q.id === x.id), b = put(btn('cj-edge', `${tr(UI.goes, l)}: ${tr(to.title, l)}`, () => go(at(x.id), x.id)), e[0], e[1], EDGE, EDGE); b.dataset.to = x.id; b.append(picture(to, l)); parts.push(b); const q = [e[0] + EDGE / 2, e[1] + 3]; wool += thread(reach(c.id, s.pic, [q[0], q[1] - 12 - n * 22]), q, 9 + n * 5); });
        if (fresh[c.id] !== undefined) o.onRead(c.id);
      });
      sheet.replaceChildren(...parts, svg('cj-wool', '0 0 330 520', wool)); sheet.dataset.page = String(i + 1);
      count.textContent = `${i + 1} / ${leaves.length}`; count.dir = 'ltr'; count.setAttribute('aria-label', tr(UI.page, l).replace('{a}', i + 1).replace('{b}', leaves.length)); prev.disabled = i === 0; next.disabled = i === leaves.length - 1; keep(); o.onPage?.(i);
    }
    function go(k, point) {
      if (over || k < 0 || k >= leaves.length || !leaves.length) return false; const way = k > i ? 'next' : 'prev', moved = k !== i; if (big) shutBig(); i = k; paint();
      if (moved && !calm()) { busy?.remove(); const leaf = busy = mk('div', 'cj-leaf cj-leaf-' + way); leaf.setAttribute('aria-hidden', 'true'); book.append(leaf); root.setTimeout(() => { leaf.remove(); if (busy === leaf) busy = null; }, 560); }
      if (point) sheet.querySelector(`[data-clue="${point}"]`)?.classList.add('cj-here'); return moved;
    }
    const shutBig = () => { const b = big; big = null; b?.remove(); page.inert = false; };
    function enlarge(c) {
      if (big) shutBig(); const v = big = mk('div', 'cj-big'), card = mk('div', 'cj-card'), words = mk('div', 'cj-words'), tied = links(c.id, o.all, o.said), back = btn('cj-back', '', () => { shutBig(); book.focus({ preventScroll: true }); }); v.lang = l; page.inert = true;
      const pic = mk('div', 'cj-bigpic'); pic.append(picture(c, l)); if (c.status === 'solved') pic.append(cross(at(c.id))); pic.onclick = back.onclick;
      words.append(mk('h3', c.status === 'solved' ? 'cj-done' : '', tr(c.title, l))); const say = mk('p'); say.dir = 'auto'; if (c.status === 'solved') say.append(tr(c.proof, l)); else { say.append(tr(c.status === 'part' ? W.first(c.more) : c.fact, l) + ' '); if (c.ask) say.append(mk('strong', '', tr(c.ask, l))); } words.append(say);
      card.append(pic, words); if (tied.length) { const row = mk('div', 'cj-ties'); for (const x of tied.slice(0, 3)) { const to = o.all.find(q => q.id === x.id), b = btn('cj-tie', `${tr(UI.goes, l)}: ${tr(to.title, l)}. ${tr(x.why, l)}`, () => go(at(x.id), x.id)); b.append(picture(to, l), mk('span', '', tr(x.why, l))); row.append(b); } card.append(row); }
      back.append(mk('span', '', tr(UI.back, l))); v.append(card, back); d.append(v); return v;
    }
    // a finger drawn over the page turns it; one that goes up or down, or starts on a corner, does not
    let track = null; book.addEventListener('pointerdown', e => { track = big || e.target.closest?.('.cj-turn,.cj-close,.cj-notes,.cj-board') ? null : { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    let swiped = 0; book.addEventListener('pointerup', e => { const t = track; track = null; if (!t || t.id !== e.pointerId) return; const x = e.clientX - t.x, y = e.clientY - t.y; if (Math.abs(x) < 44 || Math.abs(x) < 1.4 * Math.abs(y)) return; swiped = root.performance.now(); go(i + (x < 0 ? 1 : -1)); }); book.addEventListener('pointercancel', () => { track = null; });
    book.addEventListener('click', e => { if (swiped && root.performance.now() - swiped < 350) { e.preventDefault(); e.stopPropagation(); } swiped = 0; }, true);
    d.addEventListener('keydown', e => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' || big) return; if (go(i + (e.key === 'ArrowRight' ? 1 : -1))) e.preventDefault(); });
    if (leaves.length) paint(); else { title.textContent = tr(W.title, l); prev.disabled = next.disabled = true; sheet.append(mk('p', 'cj-empty', tr(W.empty, l))); }
    if (o.focus && leaves[i]?.some(c => c.id === o.focus)) sheet.querySelector(`[data-clue="${o.focus}"]`)?.classList.add('cj-here');
    return { go, enlarge: id => { const c = o.all.find(x => x.id === id); return c ? enlarge(c) : null; }, back: () => { if (!big) return false; shutBig(); return true; }, focus: () => book.focus({ preventScroll: true }), destroy() { over = true; near.clear(); }, get page() { return i; }, get pages() { return leaves.map(p => p.map(c => c.id)); }, get big() { return !!big; }, get held() { return near.size; } };
  }

  /* ---------------------------------------------------------------- a clue that was just found */
  /** The thing on a scrap of the notebook's paper, with one word. kind: gained | solved | more | many. */
  function tile(c, l, kind, extra) { const t = mk('span', 'cj-tile cj-tile-' + kind); t.append(picture(c, l)); if (kind === 'solved') t.append(cross(0)); t.append(mk('small', 'cj-new', extra || tr(kind === 'solved' ? UI.solved : kind === 'more' ? UI.more : UI.isNew, l))); return t; }
  /** It drops into the book: a copy flies to the Clues button, which nods. The thing on the card stays and can be tapped. */
  function drop(host, tiles, button, after = 900) {
    if (calm() || !button) return; tiles.forEach((t, n) => root.setTimeout(() => {
      if (!t.isConnected || !button.isConnected) return; const a = t.getBoundingClientRect(), b = button.getBoundingClientRect(); if (!a.width || !b.width) return; const c = t.cloneNode(true); c.classList.add('cj-fly'); c.setAttribute('aria-hidden', 'true'); Object.assign(c.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' }); host.append(c);
      const x = b.left + 24 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2, end = () => { if (!c.isConnected) return; c.remove(); button.classList.remove('cb-nod'); void button.offsetWidth; button.classList.add('cb-nod'); root.LeagueForm?.sound?.stamp?.(); };
      c.animate?.([{ transform: 'none', opacity: 1 }, { transform: `translate(${x * .35}px,${y * .35 - 46}px) scale(.8) rotate(-8deg)`, opacity: 1, offset: .4 }, { transform: `translate(${x}px,${y}px) scale(.16) rotate(6deg)`, opacity: .9 }], { duration: 760, easing: 'cubic-bezier(.45,.05,.6,1)', fill: 'forwards' }); root.setTimeout(end, 760);
    }, after + n * 380));
  }
  const api = { PAGES, LINES, LINKS, LOCAL, UI, SPOT, src, line, links, pages, view, tile, drop, picture, thread };
  root.ClueJournal = api; if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
