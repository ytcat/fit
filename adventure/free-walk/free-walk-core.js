/* Free walk across the whole of Gloryland (GOTR-0118): the pure rules, shared by the game (free-walk.js, free-walk-town.js)
 * and the node tests (tests/free-walk.test.cjs). No THREE, no DOM.
 *
 *   FreeWalkCore.COPY / text(lang, key, vars)      every visible word in EN / HE / RU (the player's language setting;
 *                                                  the layout stays left-to-right in every language, owner 2026-11-23)
 *   FreeWalkCore.walkGrid(heights, nx, nz, opts)   which cells of the town height field a person can stand on
 *   FreeWalkCore.grid(spec)                        { allowed(x, z), height(x, z), nearest(x, z), move(state, x, z, dt, blocked) }
 *   FreeWalkCore.saveKey(profileId) / serialize(state) / restore(raw, grid, fallback)   the walk's own save (never the game save)
 *   FreeWalkCore.district(x, z, places)            the district a point is in (nearest landmark within its reach)
 *   FreeWalkCore.carStep(car, dt, player, ahead)   one car on one lane: cruise, brake for a person or a car in its path
 *   FreeWalkCore.STORY_TARGETS / storyTarget(step) where a Chapter 1 step happens (a waypoint only: walking never plays a step)
 * World: metres, x east, z south, y up (the map's own axes, 3 m per map unit, the scale of the story sets). */
(function (root) {
  'use strict';
  const L = (en, he, ru) => ({ en, he, ru });
  const COPY = {
    mapUnavailable: L('Couldn’t load the city map.', 'לא הצלחנו לטעון את מפת העיר.', 'Не удалось загрузить карту города.'),
    cityUnavailable: L('The city couldn’t finish loading.', 'טעינת העיר לא הושלמה.', 'Не удалось завершить загрузку города.'),
    mapRetry: L('Retry city', 'לטעון שוב', 'Загрузить снова'),
    mapBack: L('Back to menu', 'חזרה לתפריט', 'Назад в меню'),
    loading: L('Building the town…', 'בונים את העיר…', 'Строим город…'),
    failed: L('The city could not load on this device.', 'לא ניתן לטעון את העיר במכשיר הזה.', 'Не удалось загрузить город на этом устройстве.'),
    lost: L('The view stopped. Close and open the walk again.', 'התצוגה נעצרה. סגרו ופתחו שוב את ההליכה.', 'Изображение остановилось. Закройте и снова откройте прогулку.'),
    help: L('Walk anywhere in town. Missions do not start or change here.', 'אפשר ללכת לכל מקום בעיר. משימות לא מתחילות ולא משתנות כאן.', 'Гуляйте по всему городу. Задания здесь не начинаются и не меняются.'),
    exit: L('Map', 'מפה', 'Карта'),
    championGallery: L('Kai Roo Exhibition Tent', 'אוהל תצוגה של קאי רו', 'Выставочный шатёр Кая Ру'),
    kai_tent: L('Kai Roo Exhibition Tent', 'אוהל תצוגה של קאי רו', 'Выставочный шатёр Кая Ру'),
    championSpeaker: L('You', 'אתם', 'Ты'),
    championLine: L('Kai’s first championship belt. I must’ve watched that fight twenty times.',
      'החגורה הראשונה של קאי. ראיתי את הקרב הזה איזה עשרים פעם.', 'Первый чемпионский пояс Кая. Я этот бой раз двадцать смотрел.'),
    fairGateQuestion: L('Continue the story or stay at the fair?', 'להמשיך בסיפור או להישאר ביריד?', 'Продолжить историю или остаться на ярмарке?'),
    fairGateContinue: L('Continue the story', 'להמשיך בסיפור', 'Продолжить историю'),
    fairGateStay: L('Stay at the fair', 'להישאר ביריד', 'Остаться на ярмарке'),
    fairInspect: L('Inspect', 'להסתכל על', 'Осмотреть'),
    fair_belt: L('First championship belt', 'חגורת האליפות הראשונה', 'Первый чемпионский пояс'),
    fair_photo: L('First fight photo', 'תמונה מהקרב הראשון', 'Фото с первого боя'),
    fair_poster: L('Fight poster', 'פוסטר הקרב', 'Афиша боя'),
    fair_portrait: L('Championship painting', 'ציור האליפות', 'Картина с чемпионским поясом'),
    fair_gouache: L('Gouache painting', 'ציור גואש', 'Рисунок гуашью'),
    fair_trophiesA: L('Title trophies', 'גביעי האליפות', 'Чемпионские кубки'),
    fair_trophiesB: L('Early trophies', 'הגביעים הראשונים', 'Первые кубки'),
    fair_statueA: L('Victory statue', 'פסל הניצחון', 'Статуэтка победителя'),
    fair_statueB: L('Boxing statue', 'פסל המתאגרף', 'Статуэтка боксёра'),
    fair_photoLine: L('This one’s from way back. Before the whole city knew his name.',
      'זה עוד מההתחלה שלו. לפני שכל העיר הכירה אותו.', 'Это ещё с начала его карьеры. Тогда его ещё не знал весь город.'),
    fair_posterLine: L('I had this poster in my room, right above my bed.',
      'היה לי את הפוסטר הזה בחדר. תליתי אותו מעל המיטה.', 'У меня в комнате висел этот плакат. Прямо над кроватью.'),
    fair_portraitLine: L('That’s him right after he got the belt. Think he’s smiling enough?',
      'זה ישר אחרי שנתנו לו את החגורה. נראה לכם שהוא חייך מספיק?', 'Это сразу после того, как ему вручили пояс. Улыбку-то видно?'),
    fair_gouacheLine: L('Wait, I know that move. I tried it in front of the mirror at the gym.',
      'רגע, אני מכיר את התנועה הזאת. ניסיתי לעשות אותה מול המראה במכון.', 'Стоп, я знаю это движение. Пробовал его перед зеркалом в зале.'),
    fair_trophiesALine: L('He holds it in one hand in the picture. Doesn’t look that light to me.',
      'בתמונה הוא מחזיק אותו ביד אחת. לא נראה לי שהגביע הזה כזה קל.', 'На фото он держит его одной рукой. Не похоже, что этот кубок такой уж лёгкий.'),
    fair_medalCompareLine: L('That looks like Hazel’s medal. But the rim on this one is smooth.',
      'זה דומה למדליה של הייזל. אבל השוליים של זו חלקים.', 'Похоже на медаль Хейзел. Но край этой медали гладкий.'),
    fair_trophiesBLine: L('Those must be from when he was just starting out.',
      'אלה בטח מהתקופה שהוא רק התחיל.', 'Наверное, эти кубки ещё с тех времён, когда он только начинал.'),
    fair_statueALine: L('Even the statue keeps its gloves on.',
      'אפילו בפסל הוא לא מוריד את הכפפות.', 'Даже у статуэтки перчатки на руках.'),
    fair_statueBLine: L('That’s how he stood right before the bell. Every time.',
      'ככה הוא היה עומד רגע לפני הפעמון. כל פעם.', 'Вот так он стоял перед гонгом. Каждый раз.'),
    championClose: L('Close', 'סגירה', 'Закрыть'),
    streetBruno: L('That’s the door from the old photo of Kai. It hasn’t changed.',
      'זאת הדלת מהתמונה הישנה של קאי. לא שינו פה כלום.', 'Это та дверь со старого фото Кая. Ничего не изменилось.'),
    streetBrunoReturn: L('I came here because of Kai. I’m coming back because Bruno tells me the truth.',
      'באתי לכאן בגלל קאי. אני חוזר כי ברונו אומר לי את האמת.', 'Я пришёл сюда из-за Кая. А возвращаюсь потому, что Бруно говорит мне правду.'),
    streetMarket: L('Everyone here knows each other. I wonder how long it takes before somebody knows me.',
      'כולם פה מכירים את כולם. מעניין כמה זמן ייקח עד שמישהו יכיר גם אותי.', 'Здесь все друг друга знают. Интересно, когда кто-нибудь узнает и меня.'),
    streetOtto: L('They’ve put Kai’s face on everything. At least the gloves look like they’ve been used.',
      'שמו את הפרצוף של קאי על כל דבר. לפחות הכפפות נראות כאילו מישהו התאמן איתן.', 'Лицо Кая тут на всём. Хорошо хоть перчатки выглядят так, будто в них тренировались.'),
    streetDocks: L('Up on the billboards he’s all smiles. Down here nobody smiles for free.',
      'מהשלטים למעלה הוא מחייך לכולם. פה למטה אף אחד לא מחייך בחינם.', 'С плакатов наверху он улыбается всем. Здесь внизу даром никто не улыбается.'),
    exitLabel: L('Back to the town map', 'חזרה למפת העיר', 'Назад к карте города'),
    walkTo: L('Walk to', 'ללכת אל', 'Идти к'),
    none: L('No destination', 'ללא יעד', 'Без цели'),
    arrived: L('You are here', 'הגעת', 'Вы на месте'),
    metres: L('{n} m', '{n} מ׳', '{n} м'),
    noRoute: L('No path from here', 'אין דרך מכאן', 'Отсюда не пройти'),
    storyReturn: L('Continue the story', 'להמשיך בסיפור', 'Продолжить историю'),
    stick: L('Movement stick (arrow keys or WASD)', 'ג׳ויסטיק תנועה (חצים או WASD)', 'Стик движения (стрелки или WASD)'),
    runButton: L('Run', 'ריצה', 'Бег'),
    zoomIn: L('Zoom in', 'התקרבות', 'Приблизить'),
    zoomOut: L('Zoom out', 'התרחקות', 'Отдалить'),
    day: L('Day', 'יום', 'День'),
    night: L('Night', 'לילה', 'Ночь'),
    outskirts: L('Gloryland', 'גלורילנד', 'Глориленд'),
    walkHere: L('Walk here', 'ללכת כאן', 'Пройтись здесь'),
    freeWalkHint: L('Walk anywhere in town. No missions start.', 'הליכה בכל העיר. משימות לא מתחילות.', 'Прогулка по городу. Задания не начинаются.'),
    // story waypoints (Chapter 1): places, not steps
    bruno: L('Bruno’s gym', 'חדר הכושר של ברונו', 'Зал Бруно'),
    market_stall: L('Market fruit stall', 'דוכן הפירות בשוק', 'Фруктовый прилавок'),
    otto: L('Otto Boxing Shop', 'חנות האיגרוף של אוטו', 'Боксёрский магазин Отто'),
    ottoEnter: L('Enter Otto Boxing Shop', 'כניסה לחנות האיגרוף של אוטו', 'Войти в магазин Отто'),
    docks_quay: L('Docks quay', 'רציף הנמל', 'Причал'),
    ottoSign: L('OTTO’S', 'אוטו', 'У ОТТО'),
    // GOTR-0122 story walks: the objective line of each walk (keyed by the step the walk leads to) and the story HUD
    goal_dream_gym_talk: L('Walk to Bruno’s gym', 'לכו לחדר הכושר של ברונו', 'Иди в зал Бруно'),
    goal_market_robber: L('Walk to the market', 'לכו לשוק', 'Иди на рынок'),
    goal_buy_heavy_bag: L('Walk to Otto’s shop for a new bag', 'לכו לחנות של אוטו לקנות שק חדש', 'Иди в лавку Отто за новым мешком'),
    goal_bag_drill: L('Carry the new bag back to Bruno’s gym', 'סחבו את השק החדש בחזרה לחדר הכושר של ברונו', 'Отнеси новый мешок в зал Бруно'),
    goal_docks_fight: L('Walk to the Docks for the underground fight', 'לכו לנמל לקרב המחתרת', 'Иди в доки на подпольный бой'),
    goal_fair_kai: L('To continue the story, go to Kai Roo’s exhibition tent at the fair.', 'כדי להמשיך בסיפור, לך לאוהל התצוגה של קאי רו ביריד.', 'Чтобы продолжить историю, иди в выставочный шатёр Кая Ру на ярмарке.'),
    goal_fair_back_gym: L('Walk back to Bruno’s gym for the night.', 'חזור למכון של ברונו לישון.', 'Возвращайся в зал Бруно на ночлег.'),
    goal_advanced_training: L('Walk back to Bruno’s gym', 'חזרו לחדר הכושר של ברונו', 'Возвращайся в зал Бруно'),
    goal_league_form: L('A new poster is up in Bruno’s gym. Go and see it', 'במכון של ברונו תלוי פוסטר חדש. לכו לראות אותו', 'В зале Бруно висит новая афиша. Сходи посмотри'),
    goal_clean_hands: L('Take the form to Vix at the market', 'קחו את הטופס לוויקס בשוק', 'Отнеси бланк Викс на рынок'),
    goal_league_kit: L('Walk to Otto’s for your own kit', 'לכו לחנות של אוטו לקנות ציוד משלכם', 'Иди в магазин Отто за своей формой'),
    goal_kids_skateboard: L('Nico is late with your kit. Look for him at the market', 'ניקו מאחר עם הציוד שלכם. חפשו אותו בשוק', 'Нико опаздывает с твоей формой. Поищи его на рынке'),
    goal_rooftop_balloons: L('Follow the parcel through the market', 'בעקבות החבילה דרך השוק', 'За посылкой через рынок'),
    goal_whistle_chase: L('Find your gloves at the market', 'מצאו את הכפפות שלכם בשוק', 'Найди свои перчатки на рынке'),
    goal_grandma_groceries: L('Mrs. Hazel needs you at her stall', 'גברת הייזל צריכה אתכם ליד הדוכן', 'Миссис Хейзел ждёт у прилавка'),
    goal_crowd_circle: L('The crowd is gathering at the market', 'הקהל מתאסף בשוק', 'На рынке собирается толпа'),
    goal_fang_form: L('Go home past Mrs. Hazel’s stall', 'לכו הביתה דרך הדוכן של גברת הייזל', 'Иди домой мимо прилавка миссис Хейзел'),
    goal_laugh_drill: L('Walk back to Bruno’s gym. Vix has a plan', 'חזרו למכון של ברונו. לוויקס יש תוכנית', 'Возвращайся в зал Бруно. У Викс есть план'),
    goal_king_hyena: L('Saturday. Walk to the City Sports Hall', 'שבת. לכו לאולם הספורט העירוני', 'Суббота. Иди в городской спортзал'),
    goalPlace: L('The story goes on here: {place}', 'הסיפור ממשיך כאן: {place}', 'История продолжается здесь: {place}'),
    goalClues: L('Two clues still belong together: open Clues', 'שני רמזים עדיין קשורים זה לזה: פתחו את הרמזים', 'Две улики ещё связаны: открой «Улики»'),
    goalDone: L('Chapter complete: walk anywhere', 'הפרק הושלם: אפשר ללכת לכל מקום', 'Глава пройдена: гуляйте где угодно'),
    lookStick: L('Camera stick: look left, right, up and down', 'ג׳ויסטיק מצלמה: מבט שמאלה, ימינה, למעלה ולמטה', 'Стик камеры: обзор влево, вправо, вверх и вниз'),
    lookDrag: L('↔ ↕ Drag to look', '↔ ↕ גררו להזזת המצלמה', '↔ ↕ Сдвиг для обзора'),
    walkHelp: L('Walk into the glowing ring to go on with the story.', 'היכנסו לטבעת הזוהרת כדי להמשיך בסיפור.', 'Войдите в светящийся круг, чтобы продолжить историю.'),
    keysHint: L('Arrow keys or WASD to walk · Shift to hurry · Q/E to turn', 'חצים או WASD להליכה · Shift למהר · Q/E לסובב', 'Стрелки или WASD — идти · Shift — быстрее · Q/E — поворот'),
    entry: L('Walk', 'הליכה', 'Прогулка'),
    entryLabel: L('Walk in the city', 'ללכת בעיר', 'Прогулка по городу'),
    entryBusy: L('You can walk in the city after the scene or fight', 'אפשר ללכת בעיר אחרי הסצנה או הקרב', 'В город можно выйти после сцены или боя')
  };
  const LANGS = ['en', 'he', 'ru'];
  const langOf = lang => LANGS.includes(lang) ? lang : 'en';
  function text(lang, key, vars) {
    const v = COPY[key]; if (!v) return key;
    let s = v[langOf(lang)] || v.en;
    if (vars) for (const [k, x] of Object.entries(vars)) s = s.split('{' + k + '}').join(String(x));
    return s;
  }
  const finite = x => typeof x === 'number' && Number.isFinite(x);
  // Only points the player's actually near. A story threshold inside the
  // destination ring has priority over an optional street observation.
  const SPEECH = Object.freeze([
    ['bruno',8.8,'streetBruno'],['market_stall',8.2,'streetMarket'],
    ['otto',7.8,'streetOtto'],['docks_quay',9.8,'streetDocks']
  ]);
  function voicePoint(s,targets,seen,step){
    if(!s||!targets)return null;
    let chosen=null,nearest=Infinity;
    for(const [id,r,copy] of SPEECH){
      const p=targets[id];if(!p||seen?.has(id))continue;
      const d=Math.hypot(s.x-p.x,s.z-p.z);if(d>r||d>=nearest)continue;
      nearest=d;chosen={id,copy:id==='bruno'&&step&&step!=='dream_arrival'&&step!=='dream_gym_talk'?'streetBrunoReturn':copy};
    }
    return chosen;
  }

  /* ---------------------------------------------------------------- the walkable town
   * heights: top surface of everything solid seen from above (buildings, plates, hills, quays; not trees or people),
   * Float32Array nx * nz, row-major by z (index = j * nx + i), metres. A cell can be stood on when it is above the sea and
   * every step to a neighbour is no taller than opts.step; only the part connected to the seeds counts (roofs are not). */
  function walkGrid(heights, nx, nz, opts = {}) {
    const n = nx * nz, step = opts.step ?? .3, sea = opts.sea ?? .15, walk = new Uint8Array(n);
    const ok = new Uint8Array(n);
    for (let k = 0; k < n; k++) ok[k] = heights[k] > sea && heights[k] < (opts.ceiling ?? 1e9) ? 1 : 0;
    const queue = new Int32Array(n); let qh = 0, qt = 0;
    for (const k of opts.seeds || []) if (k >= 0 && k < n && ok[k] && !walk[k]) { walk[k] = 1; queue[qt++] = k; }
    const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (qh < qt) {
      const k = queue[qh++], i = k % nx, j = (k - i) / nx, h = heights[k];
      for (const [di, dj] of D) {
        const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
        const q = b * nx + a; if (walk[q] || !ok[q] || Math.abs(heights[q] - h) > step) continue;
        walk[q] = 1; queue[qt++] = q;
      }
    }
    // Keep the body out of walls and water: a cell next to a cell that is not walkable is not walkable (one cell = the radius).
    const erode = opts.erode ?? 1;
    for (let r = 0; r < erode; r++) {
      const edge = [];
      for (let k = 0; k < n; k++) if (walk[k]) {
        const i = k % nx, j = (k - i) / nx;
        if (i === 0 || j === 0 || i === nx - 1 || j === nz - 1 || !walk[k - 1] || !walk[k + 1] || !walk[k - nx] || !walk[k + nx]) edge.push(k);
      }
      for (const k of edge) walk[k] = 0;
    }
    return walk;
  }
  /** Marks discs (tree trunks, lamp posts) as not walkable. discs: [[x, z, r], ...] in metres. */
  function blockDiscs(walk, spec, discs) {
    const { x0, z0, cell, nx, nz } = spec;
    for (const [x, z, r] of discs) {
      const i0 = Math.max(0, Math.floor((x - r - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((x + r - x0) / cell));
      const j0 = Math.max(0, Math.floor((z - r - z0) / cell)), j1 = Math.min(nz - 1, Math.floor((z + r - z0) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(x0 + (i + .5) * cell - x, z0 + (j + .5) * cell - z) <= r + cell * .5) walk[j * nx + i] = 0;
    }
  }
  /** Drops walkable cells that the seeds cannot reach any more (pockets closed by tree trunks or posts). 8-neighbour,
   * the same moves the body can make (a diagonal only between two open sides). */
  function keepConnected(walk, nx, nz, seeds) {
    const n = nx * nz, seen = new Uint8Array(n), queue = new Int32Array(n); let h = 0, t = 0;
    for (const k of seeds) if (k >= 0 && k < n && walk[k] && !seen[k]) { seen[k] = 1; queue[t++] = k; }
    while (h < t) {
      const k = queue[h++], i = k % nx, j = (k - i) / nx;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
        const q = b * nx + a; if (seen[q] || !walk[q]) continue;
        if (di && dj && (!walk[j * nx + a] || !walk[b * nx + i])) continue;
        seen[q] = 1; queue[t++] = q;
      }
    }
    let dropped = 0; for (let k = 0; k < n; k++) if (walk[k] && !seen[k]) { walk[k] = 0; dropped++; }
    return dropped;
  }
  /** spec: { x0, z0, cell, nx, nz, heights, walk } -> lookups and movement on the grid. */
  function grid(spec) {
    const { x0, z0, cell, nx, nz, heights, walk } = spec;
    const idx = (x, z) => { const i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
    const allowed = (x, z) => { if (!finite(x) || !finite(z)) return false; const k = idx(x, z); return k >= 0 && walk[k] === 1; };
    function height(x, z) { // bilinear over walkable neighbours (a curb is a small ramp, not a jump)
      const fx = (x - x0) / cell - .5, fz = (z - z0) / cell - .5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
      let sum = 0, wsum = 0;
      for (const [a, b, w] of [[i, j, (1 - u) * (1 - v)], [i + 1, j, u * (1 - v)], [i, j + 1, (1 - u) * v], [i + 1, j + 1, u * v]]) {
        if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const k = b * nx + a;
        if (!walk[k]) continue; sum += heights[k] * w; wsum += w;
      }
      if (wsum > 1e-6) return sum / wsum;
      const k = idx(x, z); return k >= 0 ? heights[k] : 0;
    }
    function nearest(x, z, maxR = 400) { // the closest walkable cell centre (spiral by rings)
      const ci = Math.floor((x - x0) / cell), cj = Math.floor((z - z0) / cell), R = Math.ceil(maxR / cell);
      for (let r = 0; r <= R; r++) {
        let best = null, bd = Infinity;
        for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= nx || j >= nz || !walk[j * nx + i]) continue;
          const px = x0 + (i + .5) * cell, pz = z0 + (j + .5) * cell, d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; best = { x: px, z: pz }; }
        }
        if (best) return best;
      }
      return null;
    }
    /** Moves state {x, z, ry, dist, walking} by world velocity (vx, vz) m/s for dt s; slides along walls; blocked(x, z) adds moving obstacles. */
    function move(s, vx, vz, dt, blocked = () => false, steer = '', restrict) {
      s.walking = false; if (!finite(dt) || dt <= 0 || !finite(vx) || !finite(vz)) return s;
      const speed = Math.hypot(vx, vz); if (speed < 1e-4) return s;
      const T = Math.min(dt, .1), n = Math.max(1, Math.ceil(speed * T / (cell * .4))), h = T / n, ox = s.x, oz = s.z;
      // a moving obstacle (a car) never traps the body: from inside its footprint the body may step out
      const inside = !!blocked(s.x, s.z), free = (x, z) => allowed(x, z) && (!restrict || restrict(x,z)) && (inside || !blocked(x, z)); // (from inside: free to step out)
      for (let k = 0; k < n; k++) {
        const x = s.x + vx * h, z = s.z + vz * h;
        if (free(x, z)) { s.x = x; s.z = z; }
        else if (steer === 'lateral') {
          // A sideways thumb may skim a shallow edge but must not be turned
          // into forward/backward travel by an axis-aligned fallback.
          const dx = x - s.x, dz = z - s.z;
          let skim = false;
          for (const a of [.13, -.13, .26, -.26, .39, -.39, .52, -.52, .65, -.65, .75, -.75]) {
            const c = Math.cos(a), t = Math.sin(a);
            const sx = s.x + (dx*c-dz*t)*c, sz = s.z + (dx*t+dz*c)*c;
            if (free(sx, sz)) { s.x = sx; s.z = sz; skim = true; break; }
          }
          if (!skim) break;
        } else if (steer === 'straight') {
          // Keep a straight touchscreen drag on its line and take the reachable part of the last
          // substep. Do not run the axis-slide fallback (it can drift along a car or rotate at a corner).
          let lo = 0, hi = 1; const dx = x - s.x, dz = z - s.z;
          for (let j = 0; j < 5; j++) { const m = (lo + hi) * .5; if (free(s.x + dx * m, s.z + dz * m)) lo = m; else hi = m; }
          s.x += dx * lo; s.z += dz * lo;
          break;
        } else if (free(x, s.z) && x !== s.x) s.x = x;
        else if (free(s.x, z) && z !== s.z) s.z = z;
        else if (steer === 'edge') {
          // An oblique solid (e.g. a rotated car) can reject both world axes even when a nearby
          // tangent is open. Allow it only on an explicit lateral/diagonal input, never on ↑ or ↓.
          const dx = x - s.x, dz = z - s.z;
          for (const a of [.26, -.26, .52, -.52, .79, -.79, 1.05, -1.05]) {
            const c = Math.cos(a), t = Math.sin(a);
            const sx = s.x + (dx * c - dz * t) * c, sz = s.z + (dx * t + dz * c) * c;
            if (free(sx, sz)) { s.x = sx; s.z = sz; break; }
          }
        }
      }
      const d = Math.hypot(s.x - ox, s.z - oz);
      if (d > 1e-5) { s.walking = true; s.dist = (s.dist || 0) + d; }
      if (speed > .05) s.ry = Math.atan2(vx, vz); // face where the stick points, also against a wall
      return s;
    }
    /** The top of whatever is there (roofs too): for the camera, which must not end up inside a building. */
    const top = (x, z) => { const k = idx(x, z); return k >= 0 ? heights[k] : -1e9; };
    return { ...spec, idx, allowed, height, nearest, move, top };
  }
  /** Camera-relative stick (h right, v forward, length <= 1) -> world velocity for a camera looking along yaw. */
  function velocity(h, v, yaw, speed) {
    const a = Math.hypot(h, v); if (!finite(a) || a < 1e-4) return [0, 0];
    const k = speed * Math.min(1, a) / a, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    return [(h * rx + v * fx) * k, (h * rz + v * fz) * k];
  }

  /* ---------------------------------------------------------------- the walk's own save (one per profile) */
  const SAVE_PREFIX = 'gotr.freewalk.v1.', LEGACY_KEY = 'fit.private.chapter1-roam.v1';
  const saveKey = id => SAVE_PREFIX + (typeof id === 'string' && id ? id : 'guest');
  function cleanManualWaypoint(route) {
    if(!route || route.story || !finite(route.target?.x) || !finite(route.target?.z))return null;
    return {id:typeof route.id==='string' && /^[a-z][a-z0-9_]{0,40}$/.test(route.id)?route.id:null,
      target:{x:route.target.x,z:route.target.z}};
  }
  const serialize = (s, route) => {
    const waypoint=cleanManualWaypoint(route);
    return JSON.stringify({ x: Math.round(s.x * 100) / 100, z: Math.round(s.z * 100) / 100, ry: Math.round((s.ry || 0) * 1000) / 1000, t: Date.now(), ...(waypoint?{waypoint}:{}) });
  };
  function savedWaypoint(raw) {
    try { return cleanManualWaypoint(JSON.parse(raw)?.waypoint); } catch { return null; }
  }
  /** A saved spot that is still walkable, else the fallback (a landmark). raw may be anything (old or broken saves). */
  function restore(raw, g, fallback) {
    let p = null; try { p = typeof raw === 'string' ? JSON.parse(raw) : null; } catch { p = null; }
    const ok = p && finite(p.x) && finite(p.z) && (!g || g.allowed(p.x, p.z));
    const at = ok ? p : fallback;
    return { x: at.x, z: at.z, ry: ok && finite(p.ry) ? Math.atan2(Math.sin(p.ry), Math.cos(p.ry)) : (fallback.ry || 0), dist: 0, walking: false, restored: !!ok };
  }
  /** The v1.92 Chapter 1 roam saved a district of its own page; it maps to the same district of the town. */
  function legacyPlace(raw) {
    try { const p = JSON.parse(raw); return ({ oldtown: 'bruno', market: 'market_stall', otto: 'otto', docks: 'docks_quay' })[p?.id] || null; } catch { return null; }
  }

  /* ---------------------------------------------------------------- districts and destinations */
  /** places: [{ id, x, z, r }] metres. The nearest landmark whose reach (r) covers the point, else null (outskirts). */
  function district(x, z, places) {
    let best = null, bd = Infinity;
    for (const p of places) { const d = Math.hypot(p.x - x, p.z - z) / (p.r || 1); if (d < 1 && d < bd) { bd = d; best = p; } }
    return best;
  }
  // Chapter 1 steps -> the place where they happen (the same table as the v1.92 roam). A waypoint only.
  const STORY_TARGETS = Object.freeze({ dream_gym_talk: 'bruno', first_brick: 'bruno', clean_gym: 'bruno', night_shadow: 'bruno', night_bag: 'bruno', dream_apology: 'bruno',
    market_robber: 'market_stall', buy_heavy_bag: 'otto', bag_drill: 'bruno', fight_prep: 'bruno', docks_fight: 'docks_quay', advanced_training: 'bruno', fair_kai:'kai_tent', fair_back_gym:'bruno', morning_prep:'bruno', brick: 'bruno',
    // Chapter 2, Junior League
    league_form: 'bruno', clean_hands: 'market_stall', league_kit: 'otto', kids_skateboard: 'market_stall', rooftop_balloons: 'market_stall', whistle_chase: 'market_stall',
    grandma_groceries: 'market_stall', crowd_circle: 'market_stall', fang_form: 'market_stall', laugh_drill: 'bruno', king_hyena: 'downtown' });
  const storyTarget = step => Object.hasOwn(STORY_TARGETS, step) ? STORY_TARGETS[step] : null;
  // Main-story waypoint only. Input is the active Adventure save, never a player position or an existing route.
  function storyMission(g,A,flow){
    if(!g||!A||!flow)return {chapter:1,step:null,target:null,done:false};
    const i=A.chapters.findIndex(c=>!A.bossWon(g,c.boss)),done=i<0,chapter=done?A.chapters.length:i+1;
    const step=flow.state(g,chapter)?.current?.id||null;
    const target=step?storyTarget(step)||(chapter===1?null:flow.chapters[chapter]?.pin||null):null;
    return {chapter,step,target,done};
  }
  const ARRIVE = 4; // metres
  /* ---- GOTR-0122 story walks (owner 2026-11-25): whenever the next Chapter 1 step happens at another place than where the
   * last film ended, the story goes on as a walk. Keyed by the step the walk leads to: from = where the film before it ends
   * (bus_stop: the arrival film ends when the Fighter has stepped off the bus), to = that step's place, carry = what the
   * Fighter carries (his duffel off the bus; the new heavy bag on his shoulder out of Otto's), after = the step it follows.
   * Same-place steps (the gym days, the boss in the gym) have no walk. Pinned by tests/story-walk.test.cjs. */
  const STORY_WALKS = Object.freeze({
    dream_gym_talk: Object.freeze({ after: 'dream_arrival', from: 'bus_stop', to: 'bruno', carry: 'duffel' }),
    market_robber: Object.freeze({ after: 'dream_apology', from: 'bruno', to: 'market_stall' }),
    buy_heavy_bag: Object.freeze({ after: 'market_robber', from: 'market_stall', to: 'otto' }),
    bag_drill: Object.freeze({ after: 'buy_heavy_bag', from: 'otto', to: 'bruno', carry: 'heavybag' }),
    docks_fight: Object.freeze({ after: 'fight_prep', from: 'bruno', to: 'docks_quay' }),
    advanced_training: Object.freeze({ after: 'docks_fight', from: 'docks_quay', to: 'bruno' }),
    fair_kai: Object.freeze({ after: 'advanced_training', from: 'bruno', to: 'kai_tent' }),
    fair_back_gym: Object.freeze({ after: 'fair_kai', from: 'kai_tent', to: 'bruno' }),
    // Chapter 2: the form is taken to the market, the money to Otto, the new kit back to the row, the night to the gym, Saturday to the hall
    clean_hands: Object.freeze({ after: 'league_form', from: 'bruno', to: 'market_stall' }),
    league_kit: Object.freeze({ after: 'clean_hands', from: 'market_stall', to: 'otto' }),
    kids_skateboard: Object.freeze({ after: 'league_kit', from: 'otto', to: 'market_stall' }),
    laugh_drill: Object.freeze({ after: 'fang_form', from: 'market_stall', to: 'bruno' }),
    king_hyena: Object.freeze({ after: 'laugh_drill', from: 'bruno', to: 'downtown' })
  });
  const walkFor = step => Object.hasOwn(STORY_WALKS, step) ? STORY_WALKS[step] : null;
  /** Is the walk to `step` still to be walked? record = the profile's walk record (parseWalk), attempted = the save already
   *  holds a try of that step (an older save that reached the step before walks existed: it is never sent back to walk). */
  function walkDue(step, record, attempted) {
    const w = walkFor(step); if (!w) return null;
    if (record && record.step === step) return record.phase === 'arrived' ? null : w;
    return attempted ? null : w;
  }
  /** The save already holds a try of that step (Vix's test: also its first half in older builds, played at her stall). */
  const walkTried = (g, step) => { const m = g?.adventure?.missions; return !!(m?.[step] || step === 'clean_hands' && m?.curb_footwork); };
  // The walk record (one per profile, localStorage): { step, phase: 'walk' | 'arrived', x?, z?, ry?, open?, t }
  const WALK_PREFIX = 'gotr.storywalk.v1.';
  const walkKey = id => WALK_PREFIX + (typeof id === 'string' && id ? id : 'guest');
  function parseWalk(raw) {
    let p = null; try { p = typeof raw === 'string' ? JSON.parse(raw) : null; } catch { return null; }
    if (p?.step === 'curb_footwork') p.step = 'clean_hands'; // the walk to Vix, saved by a build that had her footwork test as a step of its own
    if (!p || typeof p !== 'object' || !walkFor(p.step) || (p.phase !== 'walk' && p.phase !== 'arrived')) return null;
    const out = { step: p.step, phase: p.phase, open: p.open === true, t: finite(p.t) ? p.t : 0 };
    if (finite(p.x) && finite(p.z)) { out.x = p.x; out.z = p.z; out.ry = finite(p.ry) ? p.ry : 0; }
    return out;
  }
  /** The light of the town while the story stands at `step` (owner 2026-11-25: no Day/Night buttons, the walk follows the
   *  story): the nights of the old bag and the Docks (and the walk back from them), fight night in the evening, else the
   *  chapter's own grade (GlorylandMap.gradeForChapter). */
  const STEP_TIME = Object.freeze({ night_shadow: 'night', night_bag: 'night', docks_fight: 'night', advanced_training: 'night', fair_kai: 'evening', fair_back_gym:'night', morning_prep:'morning', brick: 'evening',
    league_form: 'morning', clean_hands: 'morning', league_kit: 'day', kids_skateboard: 'day', rooftop_balloons: 'day', whistle_chase: 'day', grandma_groceries: 'day', crowd_circle: 'evening', fang_form: 'evening', laugh_drill: 'morning', king_hyena: 'evening' });
  const CHAPTER_TIME = Object.freeze({ 1: 'morning', 2: 'evening', 3: 'night', 4: 'night', 5: 'night' });
  const storyTime = (step, chapter) => (step && Object.hasOwn(STEP_TIME, step) ? STEP_TIME[step] : CHAPTER_TIME[chapter] || 'day');
  /** Where the arrival bus stops in the town: the middle of a street 40-70 m from Bruno's gym (nearest to 52 m), on the kerb
   *  side toward the gym, at a spot a person can stand on. roads = roadGraph(..), g = grid(..), gym = { x, z }. */
  function busStop(roads, g, gym) {
    let best = null, bd = Infinity;
    for (const e of roads.edges) {
      if (e.len < 14) continue;
      const A = roads.nodes[e.a], mx = A.x + e.ux * e.len / 2, mz = A.z + e.uz * e.len / 2, d = Math.hypot(mx - gym.x, mz - gym.z);
      if (d < 40 || d > 70 || Math.abs(d - 52) >= bd) continue;
      const side = ((gym.x - mx) * -e.uz + (gym.z - mz) * e.ux) >= 0 ? 1 : -1, off = e.w / 2 + 1.2;
      const x = mx - e.uz * off * side, z = mz + e.ux * off * side, at = g.allowed(x, z) ? { x, z } : g.nearest(x, z, 6);
      if (!at) continue;
      bd = Math.abs(d - 52); best = { x: at.x, z: at.z, ry: Math.atan2(gym.x - at.x, gym.z - at.z) };
    }
    return best;
  }
  /* ---- the story walk: a one-time ticket (owner/integrator 2026-11-23). When the player deliberately marks the place of the
   * current Chapter 1 step (still playable), walking into that place's ring opens that step ONCE, through the game's own
   * quest action. Ordinary walking, any other marker, a locked step, a stale or reused ticket never start anything.
   * storage: sessionStorage-like ; now() ms ; nonce() 32 hex ; eligible() -> { profile, step, target, boss } | null (live). */
  const TICKET_KEY = 'gotr.freewalk.story.v1', TICKET_AGE = 30 * 60 * 1000;
  function storyWalk(storage, now, nonce, eligible) {
    const read = () => { try { const t = JSON.parse(storage().getItem(TICKET_KEY)); return t && /^[0-9a-f]{32}$/.test(t.nonce) && typeof t.profile === 'string' && t.profile && finite(t.created) && now() >= t.created && now() - t.created <= TICKET_AGE && STORY_TARGETS[t.step] === t.target ? t : null; } catch { return null; } };
    const clear = () => { try { storage().removeItem(TICKET_KEY); return true; } catch { return false; } };
    const same = (a, b) => !!a && !!b && a.profile === b.profile && a.step === b.step && a.target === b.target;
    return {
      /** The player marked `target` on purpose: a ticket when it is the live current step's place (not a boss), else none. */
      arm(target) {
        clear(); const cur = eligible(); if (!cur || cur.boss || cur.target !== target) return null;
        let n; try { n = nonce(); } catch { return null; } if (!/^[0-9a-f]{32}$/.test(n)) return null;
        const t = { profile: cur.profile, step: cur.step, target: cur.target, nonce: n, created: now() };
        try { storage().setItem(TICKET_KEY, JSON.stringify(t)); } catch { return null; }
        return t;
      },
      cancel(n) { const t = read(); if (!n || t?.nonce === n) clear(); },
      clear,
      /** Physically walked in: outside the ring the frame before, inside now (a spot saved inside the ring is not an entry). */
      entered: (before, after, radius = ARRIVE) => finite(before) && finite(after) && before > radius && after <= radius,
      /** Burns the ticket (always) and returns it only if it is this run's and still the live current step. */
      consume(n) { const t = read(); if (!t || t.nonce !== n) return null; if (!clear()) return null; return same(t, eligible()) ? t : null; },
      still: t => same(t, eligible()),
      read
    };
  }

  /* ---------------------------------------------------------------- traffic: one car on one lane
   * car: { s (m along the lane), speed, lane: { len }, cruise }, player: lane-local { u (along, from the car's lane start), v (across) } or null,
   * ahead: metres to the car in front on the same lane (Infinity if none). Brakes so it always stops before a person in its path. */
  const CAR = Object.freeze({ halfLen: 2.1, halfWidth: 1.0, body: .35, safety: .9, look: 1.1, accel: 1.6, brake: 4.2, cruise: 7.5 });
  // Runtime dimensions belong to the vehicle model, not its visual-detail tier.
  // Dimensions are measured in walking-world metres; unknown/legacy traffic uses CAR.
  const FLEET = Object.freeze({
    compact: CAR,
    van: Object.freeze({ ...CAR, halfLen: 2.53, halfWidth: 1.25, accel: 1.27, brake: 3.7, cruise: 6.5 }),
    bus: Object.freeze({ ...CAR, halfLen: 5.49, halfWidth: 1.69, minTurnRadius: 9.4, accel: .95, brake: 3.3, cruise: 5.8 }),
    truck: Object.freeze({ ...CAR, halfLen: 4.0, halfWidth: 1.24, accel: 1.05, brake: 3.5, cruise: 6.1 }),
    motorcycle: Object.freeze({ ...CAR, halfLen: 1.18, halfWidth: .44, look: .56, accel: 2.0, cruise: 7.8 }),
    bicycle: Object.freeze({ ...CAR, halfLen: .94, halfWidth: .34, look: .48, accel: 1.14, cruise: 4.4 }),
    scooter: Object.freeze({ ...CAR, halfLen: .78, halfWidth: .35, look: .50, accel: 1.25, cruise: 4.9 })
  });
  const trafficSize = car => Object.prototype.hasOwnProperty.call(FLEET, car?.kind) ? FLEET[car.kind] : CAR;
  const bumperSpacing = (car, other) => trafficSize(car).halfLen + trafficSize(other).halfLen + 1.5;
  // Most roads keep the historical inset. A road with authored symmetric lanes
  // can provide the measured centre offset in metres, once for both directions.
  const laneOffset = edge => Number.isFinite(edge.laneOffset) && edge.laneOffset > 0 && edge.laneOffset < edge.w / 2
    ? edge.laneOffset : Math.min(edge.w / 4, 2.2);
  const roadFits = (edge, vehicle) => {
    if (!edge) return false;
    const C = trafficSize(vehicle), offset = laneOffset(edge);
    return edge.len >= C.halfLen * 2 + 1.0 &&
      C.halfWidth + .11 <= Math.min(offset, edge.w / 2 - offset);
  };
  function footprint(pose, vehicle, pad = 0) {
    const C = trafficSize(vehicle);
    return [-1, 1].flatMap(l => [-1, 1].map(w => ({
      x: pose.x + pose.ux * l * (C.halfLen + pad) + pose.rx * w * (C.halfWidth + pad),
      z: pose.z + pose.uz * l * (C.halfLen + pad) + pose.rz * w * (C.halfWidth + pad)
    })));
  }
  function carStep(car, dt, player, ahead = Infinity, leader = null) {
    if (!finite(dt) || dt <= 0) return car;
    const C = trafficSize(car), start = car.s, space = bumperSpacing(car, leader), T = Math.min(dt, .1), n = Math.max(1, Math.ceil(T / (1 / 60))), h = T / n;
    for (let k = 0; k < n; k++) {
      let room = Math.max(0, ahead - space - (car.s - start));
      if (player && finite(player.u) && finite(player.v)) {
        const gap = player.u - car.s, side = Math.abs(player.v);
        if (gap > -C.halfLen && side < C.halfWidth + C.body + C.look) room = Math.min(room, Math.max(0, gap - C.halfLen - C.body - C.safety));
      }
      const vmax = Math.sqrt(2 * C.brake * Math.max(0, room - .05)), target = Math.min(car.cruise || C.cruise, vmax);
      const v1 = Math.max(0, Math.min(target, car.speed + C.accel * h), car.speed - C.brake * h * 1.6);
      const stepLen = Math.min(Math.max(0, room), (v1 + car.speed) * h / 2);
      car.s += stepLen; car.speed = stepLen <= 1e-6 && v1 < .05 ? 0 : Math.min(v1, target === 0 ? 0 : v1);
      car.waiting = room < 3 && car.speed < .3;
    }
    return car;
  }
  /** Is a body at lane-local (u, v) inside the car's footprint (the car at s)? */
  const carHits = (car, u, v, margin = trafficSize(car).body) => { const C=trafficSize(car); return Math.abs(u - car.s) < C.halfLen + margin && Math.abs(v) < C.halfWidth + margin; };

  /* ---------------------------------------------------------------- the street network for cars
   * segments: [{ a: [x, z], b: [x, z], w }] metres (street centre lines). Ends closer than snap join into one node, so a
   * car reaching the end of a street turns into a street that leaves the same crossing. */
  function roadGraph(segments, snap = 2) {
    const nodes = [], edges = [];
    const node = (x, z) => {
      for (let i = 0; i < nodes.length; i++) if (Math.hypot(nodes[i].x - x, nodes[i].z - z) <= snap) return i;
      nodes.push({ x, z, edges: [] }); return nodes.length - 1;
    };
    for (const s of segments) {
      const a = node(s.a[0], s.a[1]), b = node(s.b[0], s.b[1]); if (a === b) continue;
      const A = nodes[a], B = nodes[b], len = Math.hypot(B.x - A.x, B.z - A.z); if (len < 3) continue;
      if (edges.some(e => (e.a === a && e.b === b) || (e.a === b && e.b === a))) continue;
      const e = { id: edges.length, a, b, len, ux: (B.x - A.x) / len, uz: (B.z - A.z) / len, w: s.w || 6 };
      if (Number.isFinite(s.laneOffset)) e.laneOffset = s.laneOffset;
      edges.push(e); A.edges.push(e.id); B.edges.push(e.id);
    }
    return { nodes, edges };
  }
  /** Where a car on edge e driving dir (+1 a->b, -1 b->a) is at s metres: position, heading and its lane (right-hand traffic). */
  function lanePose(g, e, dir, s) {
    const E = g.edges[e], A = g.nodes[dir > 0 ? E.a : E.b], ux = E.ux * dir, uz = E.uz * dir, off = laneOffset(E);
    return { x: A.x + ux * s - uz * off, z: A.z + uz * s + ux * off, ux, uz, rx: -uz, rz: ux, ry: Math.atan2(ux, uz), off, sx: A.x, sz: A.z };
  }
  /** The next street after edge e (driving dir): any other street at the end crossing; a dead end turns back. */
  function nextEdge(g, e, dir, rnd = Math.random, allowed = () => true) {
    const E = g.edges[e], end = dir > 0 ? E.b : E.a, out = g.nodes[end].edges.filter(k => k !== e && allowed(g.edges[k]));
    if (!out.length) return { e, dir: -dir };
    // prefer going on (a small turn) over sharp turns, as traffic does
    const w = out.map(k => { const N = g.edges[k], d = N.a === end ? 1 : -1, dot = N.ux * d * E.ux * dir + N.uz * d * E.uz * dir; return { k, d, w: dot > .7 ? 3 : dot > -.3 ? 1.4 : .2 }; });
    let r = rnd() * w.reduce((n, x) => n + x.w, 0);
    for (const x of w) { r -= x.w; if (r <= 0) return { e: x.k, dir: x.d }; }
    return { e: w[0].k, dir: w[0].d };
  }

  // Convert two directed lanes into a tangent-continuous turn. Arc length
  // controls translation; heading is the derivative of the same position.
  function junctionPath(g, e, dir, next, vehicle, allowed = () => true) {
    const a=g.edges[e],b=g.edges[next?.e];
    if(!a || !b || (dir>0?a.b:a.a)!==(next.dir>0?b.a:b.b))return null;
    const u=lanePose(g,e,dir,a.len),v=lanePose(g,next.e,next.dir,0);
    const dot=Math.max(-1,Math.min(1,u.ux*v.ux+u.uz*v.uz)), angle=Math.acos(dot);
    // No abrupt reversing in the road. A valid U-turn needs an explicitly authored turnout.
    if(angle>2.60)return null;
    const size=trafficSize(vehicle);
    const requested=Math.max(.8,Math.min(8.8,2.6+size.halfLen*.72+angle*1.42));
    const on=Math.min(requested,a.len*.39), off=Math.min(requested,b.len*.39);
    if(Math.min(on,off)<.8)return null;
    const start=a.len-on,end=off, P=lanePose(g,e,dir,start), Q=lanePose(g,next.e,next.dir,end);
    const tang=Math.max(.45,Math.hypot(Q.x-P.x,Q.z-P.z)*(.31+angle*.065));
    const H={x:P.x+P.ux*tang,z:P.z+P.uz*tang},J={x:Q.x-Q.ux*tang,z:Q.z-Q.uz*tang};
    function at(t){
      const f=1-t, k=f*f*f,l=3*f*f*t,m=3*f*t*t,n=t*t*t;
      const x=P.x*k+H.x*l+J.x*m+Q.x*n,z=P.z*k+H.z*l+J.z*m+Q.z*n;
      const dx=f*f*(H.x-P.x)+2*f*t*(J.x-H.x)+t*t*(Q.x-J.x);
      const dz=f*f*(H.z-P.z)+2*f*t*(J.z-H.z)+t*t*(Q.z-J.z);
      const norm=Math.hypot(dx,dz);if(norm<1e-6)return null;
      const ux=dx/norm,uz=dz/norm;
      return {x,z,ux,uz,rx:-uz,rz:ux,ry:Math.atan2(ux,uz)};
    }
    const count=Math.max(32,Math.ceil((on+off+v.off+u.off)/.21));
    const table=[], bounds=[Infinity,Infinity,-Infinity,-Infinity];let len=0,last=null,speed=Infinity;
    for(let i=0;i<=count;i++){
      const pose=at(i/count);if(!pose || !allowed(pose,vehicle))return null;
      if(last){
        const ds=Math.hypot(last.x-pose.x,last.z-pose.z);
        if(ds<1e-6 || ds>.38)return null;
        len+=ds;
        const turn=Math.abs(Math.atan2(last.uz*pose.ux-last.ux*pose.uz,last.ux*pose.ux+last.uz*pose.uz));
        if(turn>1e-5){
          const radius=ds/turn;
          if(radius<Math.max(1.15,size.minTurnRadius ?? size.halfLen*.78))return null;
          speed=Math.min(speed,Math.sqrt(2.5*radius));
        }
      }
      table.push({s:len,pose});last=pose;
      bounds[0]=Math.min(bounds[0],pose.x);bounds[1]=Math.min(bounds[1],pose.z);
      bounds[2]=Math.max(bounds[2],pose.x);bounds[3]=Math.max(bounds[3],pose.z);
    }
    return {start,end,len,at,table,count,bounds,speed,from:e,dir,next:{...next}};
  }
  function junctionPose(path,s){
    const x=Math.max(0,Math.min(path.len,s)), A=path.table;
    let l=0,r=path.count;
    while(r-l>1){const m=(l+r)>>1;if(A[m].s<x)l=m;else r=m;}
    const d=A[r].s-A[l].s;
    return path.at((l+(d ? (x-A[l].s)/d : 0))/path.count);
  }
  const overlapsPoint=(pose,vehicle,point,margin=.35)=>{
    const x=point.x-pose.x,z=point.z-pose.z;
    return carHits({...vehicle,s:0},x*pose.ux+z*pose.uz,x*pose.rx+z*pose.rz,margin);
  };
  // Bound distance to the FIRST occupied pose, including when the front swings across the player.
  function junctionRoom(path,s,vehicle,point,look=13,margin=.55){
    if(!point)return Infinity;
    const body=trafficSize(vehicle),r=Math.hypot(body.halfLen+margin+.25,body.halfWidth+margin+.25),b=path.bounds;
    if(point.x<b[0]-r || point.x>b[2]+r || point.z<b[1]-r || point.z>b[3]+r)return Infinity;
    const end=Math.min(path.len,s+look), spacing=.19;
    for(let k=Math.max(0,s);;k=Math.min(end,k+spacing)){
      if(overlapsPoint(junctionPose(path,k),vehicle,point,margin+spacing))return Math.max(0,k-s-spacing);
      if(k>=end)return Infinity;
    }
  }
  function junctionInsideRoad(g,pose,e,next,vehicle){
    const ins=(p,id)=>{
      const edge=g.edges[id],a=g.nodes[edge.a],dx=p.x-a.x,dz=p.z-a.z,wide=edge.w/2;
      const longitudinal=dx*edge.ux+dz*edge.uz;
      return longitudinal>=-wide && longitudinal<=edge.len+wide && Math.abs(dz*edge.ux-dx*edge.uz)<=wide;
    };
    const points=footprint(pose,vehicle,.09);
    const mix=(p,q)=>({x:(p.x+q.x)/2,z:(p.z+q.z)/2});
    return [...points,mix(points[0],points[1]),mix(points[2],points[3]),mix(points[0],points[2]),mix(points[1],points[3]),pose]
      .every(p=>ins(p,e)||ins(p,next.e));
  }

  /** Top of opaque collision surfaces at each cell centre; no GPU/draw-order or depth-buffer state involved. */
  function heightRaster(spec) {
    const {x0,z0,cell,nx,nz}=spec, heights=new Float32Array(nx*nz).fill(-71);
    const ix=(x)=>(x-x0)/cell-.5, iz=(z)=>(z-z0)/cell-.5;
    function triangle(ax,ay,az,bx,by,bz,cx,cy,cz) {
      const xA=ix(ax),xB=ix(bx),xC=ix(cx),zA=iz(az),zB=iz(bz),zC=iz(cz);
      const u=xB-xA,v=zB-zA,w=xC-xA,q=zC-zA,det=u*q-v*w;
      if(!finite(det)||Math.abs(det)<1e-9)return;
      const l=Math.max(0,Math.ceil(Math.min(xA,xB,xC)-1e-6)),r=Math.min(nx-1,Math.floor(Math.max(xA,xB,xC)+1e-6));
      const d=Math.max(0,Math.ceil(Math.min(zA,zB,zC)-1e-6)),t=Math.min(nz-1,Math.floor(Math.max(zA,zB,zC)+1e-6));
      const i=1/det, wx=q*i, wz=-w*i, vx=-v*i, vz=u*i, dy1=by-ay,dy2=cy-ay;
      for(let z=d;z<=t;z++){
        let a=(l-xA)*wx+(z-zA)*wz,b=(l-xA)*vx+(z-zA)*vz;
        for(let x=l,j=z*nx+l;x<=r;x++,j++,a+=wx,b+=vx){
          if(a< -1e-6 || b< -1e-6 || a+b>1.000001)continue;
          const y=ay+a*dy1+b*dy2;
          if(y>heights[j])heights[j]=y;
        }
      }
    }
    return { ...spec, heights, triangle };
  }
  // Walkable caption anchors stand on the aisle side of every physical prop.
  const GALLERY_EXHIBITS=Object.freeze([
    ['belt','championLine',-.54,-.87],['poster','fair_posterLine',.02,-.93],
    ['photo','fair_photoLine',.71,-.69],['gouache','fair_gouacheLine',.91,-.26],
    ['portrait','fair_portraitLine',.85,.52],['trophiesA','fair_trophiesALine',-.84,-.34],
    ['trophiesB','fair_trophiesBLine',-.65,.62],['statueA','fair_statueALine',.38,-.43],
    ['statueB','fair_statueBLine',.56,.87]
  ].map(([id,copy,x,z])=>Object.freeze({id,copy,x,z})));
  function galleryAnchors(allowed=()=>true){
    const result=[];
    const offsets=[0,-.08,.08,-.16,.16,-.24,.24,-.32,.32];
    for(const e of GALLERY_EXHIBITS){
      let best=null;
      for(const dx of offsets)for(const dz of offsets){
        const x=e.x+dx,z=e.z+dz,cost=dx*dx+dz*dz;
        if((best&&cost>=best.cost)||!allowed(x,z)||result.some(p=>Math.hypot(p.x-x,p.z-z)<.22))continue;
        best={id:e.id,copy:e.copy,x,z,cost};
        if(!cost)break;
      }
      if(best)result.push(best);
    }
    return result;
  }
  function galleryExhibit(x,z,active=null,anchors=GALLERY_EXHIBITS){
    if(!Number.isFinite(x)||!Number.isFinite(z))return null;
    let choice=null,nearest=Infinity,current=null,held=Infinity;
    for(const e of anchors){
      const d=Math.hypot(e.x-x,e.z-z);
      if(e.id===active){current=e;held=d;}
      if(d<nearest){choice=e;nearest=d;}
    }
    if(current&&held<=.40&&(held<=nearest+.045||nearest>.30))return current;
    return nearest<=.30?choice:null;
  }
  const api = { GALLERY_EXHIBITS, galleryAnchors, galleryExhibit, COPY, LANGS, text, langOf, voicePoint, walkGrid, blockDiscs, keepConnected, grid, velocity, SAVE_PREFIX, LEGACY_KEY, saveKey, serialize, restore, savedWaypoint, legacyPlace,
    district, STORY_TARGETS, storyTarget, storyMission, ARRIVE, storyWalk, STORY_WALKS, walkFor, walkDue, walkTried, WALK_PREFIX, walkKey, parseWalk, STEP_TIME, storyTime, busStop, TICKET_KEY, CAR, FLEET, trafficSize, bumperSpacing, laneOffset, roadFits, footprint, carStep, carHits, roadGraph, lanePose, nextEdge, junctionPath, junctionPose, junctionRoom, junctionInsideRoad, overlapsPoint, heightRaster, SPEED: 2.22 };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.FreeWalkCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
