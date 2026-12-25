/* Chapter 2, "Junior League": the parts that are played and are not already a station, a fight or a scene elsewhere.
 *   - King Hyena's fight in three phases with one honest tell (kingTick): a BIG laugh, then the blow. Slip, then a Straight. A small laugh is bait.
 *   - the same laugh as a coach's call in the drill (paintLaugh, rules in story/call-core.js 'laugh')
 *   - Nico's parcels (parcels): six numbers changed with gold ink. A lamp shows the gold; the true number is in Otto's book.
 *   - the words of the raccoon choice and of the chapter's end.
 * adventure/oldtown.js runs the steps and the saves. The fight engine is not changed: the King uses its public attack(), like every other opponent.
 * Pure rules (Parcels, KingPlan) have no DOM: tests/league-story.test.cjs. */
(root => {
  const L = (en, he, ru) => ({ en, he, ru }), langOf = l => ['en', 'he', 'ru'].includes(l) ? l : 'en', lang = () => langOf(root.app?.lang), T = (o, l = lang()) => (o ? o[l] || o.en : '');
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  const CHOICE = {
    title: L('The raccoon', 'הדביבון', 'Енот'),
    line: L('Please don’t call the guard! Let me go, and I’ll tell you something about the King.', 'בבקשה אל תקרא לשומר! תן לי ללכת, ואספר לך משהו על המלך.', 'Пожалуйста, не зови охранника! Отпусти, и я расскажу кое-что про Короля.'),
    free: { label: L('Let him go', 'לתת לו ללכת', 'Отпустить'), info: L('His tip: more time to dodge the King', 'הטיפ שלו: יותר זמן להתחמק מהמלך', 'Его совет: больше времени уйти от удара Короля') },
    hand: { label: L('Call the guard', 'לקרוא לשומר', 'Позвать охранника'), info: L('The stalls pay you 40 coins', 'הדוכנים משלמים לכם 40 מטבעות', 'Прилавки заплатят тебе 40 монет') }
  };
  const SUMMARY = { walk: L('Walk the city', 'לטייל בעיר', 'Гулять по городу'), form: L('League form', 'טופס הליגה', 'Бланк лиги') };
  const LAUGH = { big: L('HA HA HA!', 'חה חה חה!', 'ХА-ХА-ХА!'), small: L('heh…', 'חה…', 'хе…'),
    hint: L('“HA HA HA!”: Slip, then Jab or Cross. “heh…”: don’t press.', '״חה חה חה!״: Slip, ואז Jab או Cross. ״חה…״: לא ללחוץ.', '«ХА-ХА-ХА!»: Slip, потом «Джеб» или «Кросс». «хе…»: не жми.'),
    bait: L('That was a trick. Wait for “HA HA HA!”.', 'זו הייתה הטעיה. חכו ל״חה חה חה!״.', 'Это был обман. Жди «ХА-ХА-ХА!».'), late: L('Too late. Press Slip while he laughs.', 'מאוחר מדי. לחצו Slip בזמן שהוא צוחק.', 'Поздно. Жми Slip, пока он смеётся.'), wrong: L('Slip first, then Jab or Cross.', 'קודם Slip, אחר כך Jab או Cross.', 'Сначала Slip, потом «Джеб» или «Кросс».'), calm: L('✓ Good, you waited.', '✓ יפה, חיכיתם.', '✓ Верно, не поддался.') };

  /* ---------------------------------------------------------------- what to do, in plain words */
  // One entry for every played part of the chapter. how + stars: the two lines on the card before it (the exact words on the buttons).
  // now: the strip in the first seconds; live(r): the strip while it runs; keys: the buttons that pulse in the first seconds;
  // bad(x): [what happened, what to try] on the result card. x = { value, landed, took, body, won, mine, his, ... } of that try.
  const n3 = id => root.AdventureProgress.missions.find(m => m.id === id).thresholds, starRow = (id, first) => { const [a, b, c] = n3(id), rest = `\u00a0★ · ${b}\u00a0★★ · ${c}\u00a0★★★`; return L(...['en', 'he', 'ru'].map(l => first(a)[l].replace('#', a + rest))); };
  const times = n => ({ en: n === 1 ? 'once' : `${n} times`, he: n === 1 ? 'פעם אחת' : n === 2 ? 'פעמיים' : `${n} פעמים`, ru: `${n} ${n % 10 > 1 && n % 10 < 5 && (n < 11 || n > 14) ? 'раза' : 'раз'}` });
  const health = x => L(`Your health ${x.mine} · his ${x.his}`, `החיים שלכם ${x.mine} · שלו ${x.his}`, `Твоё здоровье ${x.mine} · его ${x.his}`);
  const FIGHT_TIP = L('Hold High when he punches. When he stops, press Jab and Cross.', 'כשהוא מכה, החזיקו את הכפתור ״ראש״. כשהוא מפסיק, לחצו Jab ו־Cross.', 'Когда он бьёт, держи «Голова». Когда остановится, жми «Джеб» и «Кросс».');
  const PLAY = {
    // Vix: one round. The bell always brings the stamp; only a knock-out sends him back to the start of the same round.
    clean_hands: { keys: ['left', 'right', 'up', 'jab', 'cross'], lost: true,
      goal: L('Stay on your feet for 30 seconds.', 'תישארו על הרגליים 30 שניות.', 'Продержись на ногах 30 секунд.'),
      how: L('Move with Left and Right. Hold High to block. Punch back.', 'זוזו עם ״שמאלה״ ו״ימינה״. החזיקו ״ראש״ כדי לחסום. ותחזירו.', 'Двигайся: «Влево», «Вправо». Держи «Голова», чтобы закрыться. И бей в ответ.'),
      stars: () => { const [, two, three] = n3('clean_hands'), k = '\u00a0'; return L(`At the bell the stamp is yours. Fewer hits taken, more stars: ${two} or fewer${k}★★, ${three} or fewer${k}★★★`, `בפעמון החותמת שלכם. פחות מכות, יותר כוכבים: עד ${two}${k}★★, עד ${three}${k}★★★`, `Гонг, и печать твоя. Меньше пропустил, больше звёзд: до ${two}${k}★★, до ${three}${k}★★★`); },
      ifNot: L('Down before the bell? Try again, right here.', 'נפלתם לפני הפעמון? מנסים שוב, מאותו מקום.', 'Упал до гонга? Ещё раз, прямо здесь.'),
      live: x => x.phase === 'intro' ? PLAY.clean_hands.goal : x.over ? (x.out ? L('Down before the bell.', 'נפלתם לפני הפעמון.', 'Упал до гонга.') : L('The bell! The stamp is yours.', 'הפעמון! החותמת שלכם.', 'Гонг! Печать твоя.')) : (c => L(`${c} · Hits you took: ${x.took}`, `${c} · חטפתם: ${x.took}`, `${c} · Пропущено: ${x.took}`))(`0:${String(x.left).padStart(2, '0')}`),
      done: x => x.full === false ? L(`Hits you took: ${x.took}.`, `מכות שחטפתם: ${x.took}.`, `Пропущено ударов: ${x.took}.`) : L(`You stood for 30 seconds. Hits you took: ${x.took}.`, `עמדתם 30 שניות. מכות שחטפתם: ${x.took}.`, `Ты простоял 30 секунд. Пропущено ударов: ${x.took}.`),
      bad: x => [L(`You went down before the bell. Hits you took: ${x.took}.`, `נפלתם לפני הפעמון. מכות שחטפתם: ${x.took}.`, `Ты упал до гонга. Пропущено ударов: ${x.took}.`), L('Hold High while she punches, move away, and then hit back.', 'כשהיא מכה, החזיקו ״ראש״. התרחקו ממנה, ואז תחזירו.', 'Пока она бьёт, держи «Голова». Отойди от неё, а потом бей.')] },
    kids_skateboard: { keys: ['jab', 'cross', 'hook', 'uppercut'], aim: /jab|cross|hook|uppercut/,
      how: L('Press Jab, Cross, Hook or Uppercut. In this fight every punch goes to the body.', 'לחצו Jab, Cross, Hook או Uppercut. בקרב הזה כל המכות הולכות לגוף.', 'Жми «Джеб», «Кросс», Hook или Uppercut. В этом бою все удары идут в корпус.'),
      stars: () => starRow('kids_skateboard', () => L('Body hits in 30 seconds: #', 'פגיעות בגוף ב־30 שניות: #', 'Попаданий в корпус за 30 секунд: #')),
      now: L('Press any punch button', 'לחצו על כל כפתור של מכה', 'Жми любую кнопку удара'), count: L('Body hits', 'פגיעות בגוף', 'В корпус'),
      bad: x => [L(`Your body hits: ${x.value}. You need ${n3('kids_skateboard')[0]}.`, `פגיעות בגוף: ${x.value}. צריך ${n3('kids_skateboard')[0]}.`, `Попаданий в корпус: ${x.value}. Нужно ${n3('kids_skateboard')[0]}.`), L('Keep pressing the punch buttons, one after the other. Use all four.', 'המשיכו ללחוץ על כפתורי המכות בזה אחר זה. השתמשו בכל הארבעה.', 'Жми кнопки ударов одну за другой. Используй все четыре.')] },
    influencer_challenge: { keys: ['jab', 'cross', 'hook', 'uppercut'],
      how: L('Hit the heavy bag for 20 seconds: Jab, Cross, Hook or Uppercut.', 'הכו בשק הכבד 20 שניות: Jab, Cross, Hook או Uppercut.', 'Бей по мешку 20 секунд: «Джеб», «Кросс», Hook или Uppercut.'),
      stars: () => starRow('influencer_challenge', () => L('Hits: #', 'פגיעות: #', 'Попаданий: #')),
      now: L('Punch the bag, one after the other', 'הכו בשק, מכה אחרי מכה', 'Бей по мешку, удар за ударом'), count: L('Hits', 'פגיעות', 'Попадания'),
      bad: x => [L(`Your hits: ${x.value}. You need ${n3('influencer_challenge')[0]}.`, `הפגיעות שלכם: ${x.value}. צריך ${n3('influencer_challenge')[0]}.`, `Твои попадания: ${x.value}. Нужно ${n3('influencer_challenge')[0]}.`), L('Press the next punch as soon as the last one lands. Jab and Cross are the fastest.', 'לחצו על המכה הבאה ברגע שהקודמת פגעה. Jab ו־Cross הן המהירות ביותר.', 'Жми следующий удар, как только попал предыдущий. Быстрее всего «Джеб» и «Кросс».')] },
    crowd_circle: { keys: ['up', 'jab', 'cross'],
      how: L('Three fights, 15 seconds each. Whoever has more health at the bell wins. Hold High to block.', 'שלושה קרבות של 15 שניות. מי שנשארו לו יותר חיים בפעמון מנצח. כדי לחסום, החזיקו ״ראש״.', 'Три боя по 15 секунд. Побеждает тот, у кого к гонгу больше здоровья. Чтобы закрыться, держи «Голова».'),
      stars: () => starRow('crowd_circle', () => L('Wins: #. Lose once and it’s over.', 'ניצחונות: #. הפסד אחד, וזה נגמר.', 'Побед: #. Проиграешь раз, и всё.')),
      now: L('Punch, and hold High to block', 'תכו, והחזיקו ״ראש״ כדי לחסום', 'Бей, а чтобы закрыться, держи «Голова»'),
      live: x => L(`Wins ${x.value}/3 · ${health(x).en}`, `ניצחונות ${x.value}/3 · ${health(x).he}`, `Победы ${x.value}/3 · ${health(x).ru}`),
      done: x => L(`Fights won: ${x.value} of 3.`, `ניצחתם ב־${x.value} מתוך 3 קרבות.`, `Побед: ${x.value} из 3.`),
      bad: x => [L(`You lost the first fight. ${health(x).en}.`, `הפסדתם בקרב הראשון. ${health(x).he}.`, `Первый бой проигран. ${health(x).ru}.`), FIGHT_TIP] },
    fang_form: { keys: ['up', 'jab', 'cross'],
      how: L('Punch with Jab, Cross, Hook or Uppercut. Hold High to block.', 'מכים עם Jab, Cross, Hook או Uppercut. כדי לחסום, החזיקו ״ראש״.', 'Бей: «Джеб», «Кросс», Hook или Uppercut. Чтобы закрыться, держи «Голова».'),
      stars: () => L('Two rounds of 30 seconds. To win, have more health than Fang at the end.', 'שני סיבובים של 30 שניות. כדי לנצח צריך להישאר בסוף עם יותר חיים מפאנג.', 'Два раунда по 30 секунд. Чтобы победить, сохрани к концу больше здоровья, чем Фанг.'),
      now: L('Punch, and hold High to block', 'תכו, והחזיקו ״ראש״ כדי לחסום', 'Бей, а чтобы закрыться, держи «Голова»'), live: health,
      bad: x => [L(`Fang won. ${health(x).en}.`, `פאנג ניצח. ${health(x).he}.`, `Фанг победил. ${health(x).ru}.`), FIGHT_TIP] },
    laugh_drill: { keys: ['up'],
      how: L('“HA HA HA!”: press Slip, then Jab or Cross. “heh…”: don’t press anything.', '״חה חה חה!״: לחצו Slip, ואז Jab או Cross. ״חה…״: לא לוחצים על כלום.', '«ХА-ХА-ХА!»: жми Slip, потом «Джеб» или «Кросс». «хе…»: ничего не нажимай.'),
      stars: () => starRow('laugh_drill', () => L('Right answers in 45 seconds: #', 'תשובות נכונות ב־45 שניות: #', 'Верных ответов за 45 секунд: #')),
      now: L('“HA HA HA!”: Slip, then Jab or Cross. “heh…”: wait', '״חה חה חה!״: Slip, ואז Jab או Cross. ״חה…״: חכו', '«ХА-ХА-ХА!»: Slip, потом «Джеб» или «Кросс». «хе…»: жди'), count: L('Correct', 'נכון', 'Верно'),
      bad: x => [L(`Right answers: ${x.value}. You need ${n3('laugh_drill')[0]}.`, `תשובות נכונות: ${x.value}. צריך ${n3('laugh_drill')[0]}.`, `Верных ответов: ${x.value}. Нужно ${n3('laugh_drill')[0]}.`), L('Wait for “HA HA HA!”. Then press Slip (the top button), and right after it Jab.', 'חכו ל״חה חה חה!״. אז לחצו Slip (הכפתור העליון) ומיד אחריו Jab.', 'Дождись «ХА-ХА-ХА!». Потом нажми Slip (верхняя кнопка) и сразу «Джеб».')] },
    king_hyena: { keys: ['up'], slip: true,
      how: L('“HA HA HA!” means a punch is coming: press Slip, then Jab or Cross. “heh…” is a trick: wait.', '״חה חה חה!״ אומר שמכה בדרך: לחצו Slip, ואז Jab או Cross. ״חה…״ זו הטעיה: חכו.', '«ХА-ХА-ХА!» — сейчас ударит: жми Slip, потом «Джеб» или «Кросс». «хе…» — обман: жди.'),
      stars: () => L('Two rounds of 30 seconds. Finish them with more health than the King, and the last round is yours.', 'שני סיבובים של 30 שניות. סיימו אותם עם יותר חיים מהמלך, ותגיעו לסיבוב האחרון.', 'Два раунда по 30 секунд. Закончи их с большим здоровьем, чем Король, и выйдешь в последний раунд.'),
      bad: x => [L(`The King won. ${health(x).en}.`, `המלך ניצח. ${health(x).he}.`, `Король победил. ${health(x).ru}.`), x.slips ? L('Your Slip worked. After it press Cross at once, he can’t block then.', 'ה־Slip שלכם עבד. מיד אחריו לחצו Cross, כי אז הוא לא יכול לחסום.', 'Твой Slip сработал. Сразу после него жми «Кросс»: в этот миг он не закрыт.') : L('When he laughs “HA HA HA!”, press Slip (the top button) at once.', 'כשהוא צוחק ״חה חה חה!״, לחצו מיד Slip (הכפתור העליון).', 'Когда он смеётся «ХА-ХА-ХА!», сразу жми Slip (верхняя кнопка).')] },
    // The chase explains itself on its own screen: here is only what the result card says.
    nico_name: { done: () => L('One gold line on every label. Nico took them all where they said.', 'קו זהב אחד על כל תווית. ניקו הביא את כולן לאן שכתוב.', 'По одной золотой черте на каждой этикетке. Нико отвёз всё точно по адресу.') },
    whistle_chase: {
      done: x => x.hits == null ? null : x.downs ? L('You caught him, after a fall or two.', 'תפסתם אותו, אחרי נפילה או שתיים.', 'Ты его поймал, хоть и упал разок-другой.') : x.hits ? L(`You caught him. You ran into something ${times(x.hits).en}.`, `תפסתם אותו. נתקעתם במשהו ${times(x.hits).he}.`, `Ты его поймал. Врезался ${times(x.hits).ru}.`) : L('You caught him without running into anything.', 'תפסתם אותו בלי להיתקע בכלום.', 'Ты его поймал и ни во что не врезался.'),
      bad: () => [L('He got away.', 'הוא ברח.', 'Он убежал.'), L('Move the joystick to a side to change lanes, up to jump, down to slide.', 'הזיזו את הג׳ויסטיק לצד כדי לעבור מסלול, למעלה כדי לקפוץ, למטה כדי לגלוש.', 'Веди джойстик вбок, чтобы сменить дорожку, вверх, чтобы прыгнуть, вниз, чтобы проехать.')] },
    // The bet is a real round: the raccoon slips and runs, and every punch that lands counts.
    grandma_groceries: { keys: ['jab', 'cross', 'hook', 'uppercut'],
      how: L('One round. Walk up to him and press Jab, Cross, Hook or Uppercut.', 'סיבוב אחד. התקרבו אליו ולחצו Jab, Cross, Hook או Uppercut.', 'Один раунд. Подойди к нему и жми «Джеб», «Кросс», Hook или Uppercut.'),
      stars: () => starRow('grandma_groceries', () => L('Punches that land in 30 seconds: #', 'מכות שפוגעות ב־30 שניות: #', 'Точных ударов за 30 секунд: #')),
      now: L('Walk up to him and punch', 'התקרבו אליו ותכו', 'Подойди к нему и бей'), count: L('Hits', 'פגיעות', 'Попадания'),
      bad: x => [L(`You hit him ${times(x.value).en}. You need ${n3('grandma_groceries')[0]}.`, `פגעתם בו ${times(x.value).he}. צריך ${n3('grandma_groceries')[0]}.`, `Ты попал в него ${times(x.value).ru}. Нужно ${n3('grandma_groceries')[0]}.`), L('He runs away. Press Right to stay close, and punch when he has just missed.', 'הוא בורח. לחצו ״ימינה״ כדי להישאר קרוב, ותכו מיד אחרי שהוא מחטיא.', 'Он убегает. Жми «Вправо», чтобы не отстать, и бей сразу после его промаха.')] }
  };
  const TRY = { again: L('Try again ▶', 'עוד ניסיון ◀', 'Ещё раз ▶'), easy: L('Easier try, 1 star at most ▶', 'ניסיון קל יותר, עד כוכב אחד ◀', 'Попроще, максимум 1 звезда ▶'), easyFight: L('Easier fight ▶', 'קרב קל יותר ◀', 'Бой полегче ▶'), easyOn: L('Easier', 'קל יותר', 'Попроще') };
  /** The lines on the card before a step (goal, what to press, what counts, what if not), or null. */
  const how = (id, l) => { const P = PLAY[id]; return P?.how ? [P.goal, P.how, P.stars(), P.ifNot].filter(Boolean).map(t => T(t, l)) : null; };
  /** What both fighters did, for the strip and the result card. */
  function tally(r) { const m = r.view?.match, me = r.view?.careerEntry?.species || 'lion', foe = me === 'lion' ? 'rabbit' : 'lion', t = m?.result?.totals || m?.totals, left = m ? Math.max(0, m.roundSeconds - m.roundTime) : 0; return { value: r.value, slips: r.kingSlips || 0, ...(m ? { landed: t[me].landed, body: t[me].body, took: t[foe].landed, mine: Math.round(m.fighters[me].condition), his: Math.round(m.fighters[foe].condition), phase: m.phase, left: Math.ceil(left), over: !!m.result, full: left < .5, out: !!m.result && /^T?KO$/.test(m.result.stoppage) && m.result.winner !== me } : {}) }; }
  /** The strip while a step runs: the button to press at first, then the count toward the next star. */
  function live(r) {
    const P = PLAY[r.id]; if (!P) return null; const x = tally(r), easy = r.easy ? T(TRY.easyOn) + ' · ' : '', first = P.now && (r.clock || 0) < 6 ? T(P.now) : '';
    if (!P.count) return P.live ? { text: easy + (first || T(P.live(x))), count: '' } : null;
    const t = n3(r.id), goal = t.find(v => x.value < v) ?? t[2]; return { text: easy + T(P.now), count: `${T(P.count)} ${Math.min(x.value, goal)}/${goal}` };
  }
  /** 3, 2, 1 before the round, in the middle of the stage, for the steps that ask for it (def.countIn). */
  function countIn(r) {
    const m = r.view?.match, n = m && !r.ended && m.phase === 'intro' ? Math.min(3, Math.max(1, Math.ceil(3 - m.phaseTime))) : 0; let el = document.getElementById('leagueCount');
    if (!n) { el?.remove(); return; } if (!el) { el = mk('div', 'league-count'); el.id = 'leagueCount'; el.setAttribute('aria-live', 'polite'); (root.app?.engine?.stage || document.body).append(el); } if (el.textContent !== String(n)) { el.textContent = String(n); el.classList.remove('beat'); void el.offsetWidth; el.classList.add('beat'); }
  }
  /** The result in words: { what, tip }. */
  function report(id, x, passed) { const P = PLAY[id]; if (!P || !x) return null; const known = t => !/undefined|NaN/.test(t); if (passed) { const d = P.done?.(x), t = d && T(d); return t && known(t) ? { what: t } : null; } const b = P.bad?.(x); return b ? { what: known(T(b[0])) ? T(b[0]) : '', tip: T(b[1]) } : null; }
  /** An easier try is worth one star at most. */
  const cap = (id, value) => { const t = n3(id), A = root.AdventureProgress; return A.starsFor(id, value) > 1 ? id === 'whistle_chase' ? root.StoryTrials?.CUTOFF.pass ?? 40 : t[0] : value; };
  // Tries that failed, per player and step (this visit only). After two of them the card offers an easier try; every further one is easier still.
  const fails = new Map(), key = (id, p) => p + ':' + id;
  const tries = { fail: (id, p) => { fails.set(key(id, p), (fails.get(key(id, p)) || 0) + 1); return fails.get(key(id, p)); }, clear: (id, p) => fails.delete(key(id, p)), count: (id, p) => fails.get(key(id, p)) || 0, level: (id, p) => Math.max(0, (fails.get(key(id, p)) || 0) - 1) };

  /* ---------------------------------------------------------------- the laugh as a coach's call */
  let laughed = null;
  function paintLaugh(box, v, chip, share) {
    const id = v.call + '|' + v.tell; if (v.tell !== 'none' && laughed !== id) { laughed = id; root.LeagueForm?.sound.laugh({ short: true, dry: v.tell === 'small' }); }
    if (v.tell !== 'none') {
      const row = mk('div', 'adv-calls-row'); row.append(Object.assign(mk('strong', `league-laugh league-laugh-${v.tell}`, T(LAUGH[v.tell])), { dir: 'auto' })); if (v.tell === 'big' && (v.shown || v.at)) v.seq.forEach((m, i) => row.append(chip(m, i)));
      const bar = mk('div', 'adv-calls-bar'), fill = mk('i'); fill.style.width = share; bar.append(fill); box.append(row, bar);
    } else if (v.flash) box.append(mk('div', 'adv-calls-flash ' + (v.flash.ok ? 'ok' : 'bad'), v.flash.ok ? '✓' : '✕'));
    const say = v.tell === 'none' && v.flash ? v.flash.why === 'calm' ? LAUGH.calm : LAUGH[v.flash.why] || LAUGH.hint : LAUGH.hint, note = mk('p', 'adv-bag-call-note', T(say)); note.dir = 'auto'; box.append(note);
  }

  /* ---------------------------------------------------------------- King Hyena */
  // One plan object per bout, fed with the match clock. ask(...) says what he does now; the bout does it.
  const PHASES = [
    { from: 1, gap: 6.2, lead: .85, bait: 0, blow: 2, moves: ['cross'], text: L('“HA HA HA!”: press Slip, then Jab or Cross.', '״חה חה חה!״: לחצו Slip, ואז Jab או Cross.', '«ХА-ХА-ХА!»: жми Slip, потом «Джеб» или «Кросс».') },
    { from: .66, gap: 5.2, lead: .75, bait: .5, blow: 2, moves: ['cross', 'hook'], text: L('“heh…” is a trick. Press Slip only on “HA HA HA!”.', '״חה…״ זו הטעיה. לחצו Slip רק על ״חה חה חה!״.', '«хе…» — обман. Жми Slip только на «ХА-ХА-ХА!».') },
    { from: .33, gap: 4.2, lead: .65, bait: .34, blow: 2.1, moves: ['cross', 'hook', 'cross'], text: L('He’s tired. After your Slip, press Cross again and again.', 'הוא עייף. אחרי ה־Slip לחצו Cross שוב ושוב.', 'Он устал. После Slip жми «Кросс» снова и снова.') }
  ];
  class KingPlan {
    constructor(o = {}) { this.tip = !!o.tip; this.n = 0; this.next = null; this.tell = null; this.phase = 0; this.baits = 0; this.rng = o.rng || (() => { this.s = (Math.imul(this.s ?? (o.seed || 7), 1664525) + 1013904223) >>> 0; return this.s / 4294967296; }); }
    static phaseOf(share) { let k = 0; PHASES.forEach((p, i) => { if (share <= p.from) k = i; }); return k; }
    /** now = match time, share = his condition 0..1, ready = he can act and the two are in range. Returns null | {type:'laugh',bait,until} | {type:'strike',...} | {type:'wait'} | {type:'calm'}. */
    ask(now, share, ready) {
      const k = KingPlan.phaseOf(share), P = PHASES[k]; if (this.next == null) this.next = now + 2.4; if (k > this.phase) { this.phase = k; this.next = Math.min(this.next, now + 1.6); }
      if (this.tell) { if (now < this.tell.until) return { type: 'wait' }; const t = this.tell; this.tell = null; this.next = now + P.gap * (.85 + .3 * this.rng()); return t.bait ? { type: 'calm' } : { type: 'strike', moves: P.moves, power: P.blow, open: 1.2 - .1 * k }; }
      if (!ready || now < this.next) return null;
      const bait = this.n > 1 && this.baits < 1 && this.rng() < P.bait; this.baits = bait ? this.baits + 1 : 0; this.n++; // never two baits in a row
      this.tell = { bait, until: now + (bait ? 1.0 : P.lead + (this.tip ? .25 : 0)) }; return { type: 'laugh', bait, until: this.tell.until };
    }
  }
  function bubble(r, kind) {
    const host = root.app?.engine?.stage; if (!host) return; let b = document.getElementById('leagueLaugh'); if (!kind) { b?.remove(); return; }
    if (!b) { b = mk('div', 'league-laugh-stage'); b.id = 'leagueLaugh'; b.setAttribute('role', 'status'); host.append(b); }
    b.replaceChildren(Object.assign(mk('strong', `league-laugh league-laugh-${kind}`, T(LAUGH[kind])), { dir: 'auto' }), kind === 'big' ? Object.assign(mk('span', 'league-laugh-do', '↑ Slip'), { dir: 'ltr' }) : '');
  }
  function kingTick(r) {
    const v = r.view, m = v?.match; if (!m || r.ended) return; const me = v.careerEntry?.species || 'lion', foe = me === 'lion' ? 'rabbit' : 'lion', f = m.fighters[foe], p = m.fighters[me];
    if (m.phase !== 'round' || m.result) { if (r.kingCue || r.kingBubble) { r.kingCue = null; r.kingBubble = 0; bubble(r, null); } if (r.kingWide) { r.kingWide = 0; p.power = r.kingMine; } if (r.king) { r.king.tell = null; r.king.next = null; } if (r.kingPower) { f.power = r.kingPower; r.kingPower = 0; } return; }
    if (!r.king) { const g = r.ctx?.store?.game?.(); r.king = new KingPlan({ tip: root.AdventureProgress?.raccoonChoice?.(g) === 'freed', seed: Math.floor((g?.fights?.length || 0) * 131 + 11) }); r.kingFull = f.condition || 100; r.kingText = -1; f.power *= .25; p.power *= .7; r.kingMine = p.power;
      // While he is open his hands are too low to stop a punch: a glove in the way is pushed into his face. This bout only; the engine itself is not changed.
      const contact = m.contact.bind(m); m.contact = c => contact(r.kingWide && c.actor === me && (c.part === 'glove' || c.part === 'arm') ? { ...c, part: 'head' } : c); } // lighter blows on both sides: a bout long enough for its three phases
    const now = m.time, busy = !!(f.action || f.burst?.run || f.down || p.down || f.pendingDown || p.pendingDown || m.finisherChallenge), gap = m.manualGap, near = !Number.isFinite(gap) || gap < 1.9;
    // the blow after the laugh is heavier; his strength goes back as soon as that punch is over
    if (r.kingPower && !(f.action && r.kingIds?.has(f.action.id)) && !r.kingRest?.length) { f.power = r.kingPower; r.kingPower = 0; }
    if (r.kingRest?.length) { if (!f.action && !f.pendingDown && !f.down) { const a = m.attack(foe, r.kingRest.shift(), 'head'); if (a) { a.duration *= .92; r.kingIds.add(a.id); r.kingBlow = a; } if (!r.kingRest.length) { f.plan = []; r.kingOpen = r.kingOpenFor; } } return; }
    if (r.kingBubble && now >= r.kingBubble) { r.kingBubble = 0; bubble(r, null); }
    if (r.kingWide && now >= r.kingWide) { r.kingWide = 0; p.power = r.kingMine; }
    // The player slipped it: his hands are down for a moment (the engine's own tired step, no guard) and a clean hit counts for more. If it landed, he only resets.
    if (r.kingOpen && !f.action) {
      const hit = r.kingBlow && m.events.some(e => e.type === 'contact' && e.action === r.kingBlow.id && e.legal), slipped = r.kingBlow && !hit && (p.action?.move === 'slip' || p.last?.move === 'slip' && p.last.end > now - 1.2); f.plan = [];
      if (slipped && !f.down && !f.pendingDown) { f.action = { id: ++m.actionId, actor: foe, move: 'step', start: now, duration: r.kingOpen, attack: false }; p.power = r.kingMine * 2.6; r.kingWide = now + r.kingOpen; r.kingSlips = (r.kingSlips || 0) + 1; }
      else f.next = Math.max(f.next, now + .6); r.kingOpen = 0; return;
    }
    // He commits to the blow the moment the player really starts to slip, so a slip on the laugh is never too early.
    if (r.king.tell && !r.king.tell.bait && now - r.kingAt > .3 && p.action?.move === 'slip' && p.action.start > r.kingAt && now - p.action.start < .12) r.king.tell.until = now;
    const share = f.condition / r.kingFull, act = r.king.ask(now, share, !busy && near && now >= (f.dazedUntil || 0));
    if (r.kingText !== r.king.phase) { r.kingText = r.king.phase; if (r.ui?.txt) r.ui.txt.textContent = (r.easy ? T(TRY.easyOn) + ' · ' : '') + T(PHASES[r.king.phase].text); }
    if (!act) return;
    if (act.type === 'laugh') { r.kingCue = act.bait ? 'small' : 'big'; f.plan = []; f.next = Math.max(f.next, act.until + .02); bubble(r, r.kingCue); root.LeagueForm?.sound.laugh({ short: true, dry: act.bait }); r.kingAt = now; return; }
    if (act.type === 'wait') { f.plan = []; f.next = Math.max(f.next, r.king.tell.until + .02); return; }
    r.kingCue = null; if (act.type === 'calm') bubble(r, null); else r.kingBubble = now + .3;
    if (act.type === 'calm') { // the player who bit on the bait meets a quick counter
      const bit = p.action?.attack && p.action.start > (r.kingAt || 0); if (bit) m.attack(foe, 'hook', 'head'); else f.next = now + .7; return;
    }
    if (f.action) return; r.kingPower = f.power; f.power *= act.power; r.kingIds = new Set(); const [first, ...rest] = act.moves, a = m.attack(foe, first, 'head'); if (a) { r.kingIds.add(a.id); r.kingBlow = a; } r.kingRest = rest; r.kingOpenFor = act.open; if (!rest.length) r.kingOpen = act.open; f.plan = [];
  }
  function kingEnd() { bubble(null, null); }

  /* ---------------------------------------------------------------- Nico's parcels */
  // A digit is seven short strokes (like a stencil): a top, b/c right, d bottom, e/f left, g middle. Gold strokes were ADDED, so the true
  // digit is always the changed digit without the gold.
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd' };
  const PT = { shop: L('OTTO’S CORNER', 'הפינה של אוטו', 'УГОЛОК ОТТО'), parcel: L('Parcel', 'חבילה', 'Посылка') };
  const W = 600, H = 330, POS = { a: [[18, 10], [82, 10]], b: [[88, 16], [88, 74]], c: [[88, 86], [88, 144]], d: [[18, 150], [82, 150]], e: [[12, 86], [12, 144]], f: [[12, 16], [12, 74]], g: [[18, 80], [82, 80]] };
  const noise = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  /** The parcel's label under a lamp at (lx, ly): ink is ink everywhere; the gold strokes look like ink until the light finds them. */
  function paintLabel(canvas, item, o = {}) {
    const c = canvas.getContext('2d'), s = canvas.width / W, lx = o.x ?? -999, ly = o.y ?? -999, l = langOf(o.lang || lang()), glow = o.reveal || 0; c.setTransform(s, 0, 0, s, 0, 0);
    c.fillStyle = '#a97c4c'; c.fillRect(0, 0, W, H); for (let i = 0; i < 240; i++) { c.fillStyle = i % 2 ? '#6b471f18' : '#ffe3b014'; c.fillRect(noise(i, 1) * W, noise(i, 2) * H, 12 + 70 * noise(i, 3), 1.5); }
    c.fillStyle = '#d9c9a0cc'; c.fillRect(W * .5 - 30, 0, 60, H); c.fillStyle = '#0000000d'; c.fillRect(W * .5 - 30, 0, 3, H);
    c.fillStyle = '#00000030'; c.fillRect(64, 44, W - 116, H - 78); c.fillStyle = '#f5eeda'; c.fillRect(56, 36, W - 112, H - 74); c.fillStyle = '#1f3559'; c.fillRect(56, 36, W - 112, 34);
    c.fillStyle = '#fff7e2'; c.font = '800 19px system-ui, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText(`${T(PT.shop, l)}  ·  ${T(PT.parcel, l)} ${o.n || 1}/${o.count || 6}`, W / 2, 54);
    const step = 128, x0 = W / 2 - step * 1.5 + 14, y0 = 96;
    [...item.shown].forEach((d, i) => { for (const q of SEG[d]) {
      const [[ax, ay], [bx, by]] = POS[q], gold = item.gold[i].includes(q), X = x0 + i * step, mx = X + (ax + bx) / 2, my = y0 + (ay + by) / 2, near = gold ? Math.max(glow, clamp(1.25 - Math.hypot(mx - lx, my - ly) / 74)) : 0;
      c.lineCap = 'round'; c.lineWidth = 15 + 1.4 * noise(i * 7 + q.charCodeAt(0), 5); c.strokeStyle = '#26303d'; if (gold) c.strokeStyle = `rgb(${38 + 190 * near | 0},${48 + 124 * near | 0},${61 - 22 * near | 0})`;
      const jx = 2.4 * (noise(i, q.charCodeAt(0)) - .5), jy = 2.4 * (noise(q.charCodeAt(0), i) - .5); c.beginPath(); c.moveTo(X + ax + jx, y0 + ay + jy); c.lineTo(X + bx - jx, y0 + by + jy); c.stroke();
      if (gold && near > .35) { c.strokeStyle = `rgba(255,244,196,${(.85 * near).toFixed(2)})`; c.lineWidth = 3.4; c.beginPath(); c.moveTo(X + ax - 3, y0 + ay - 3); c.lineTo(X + bx - 3, y0 + by - 3); c.stroke(); }
    } });
    const g = c.createRadialGradient(lx, ly, 12, lx, ly, 330); g.addColorStop(0, 'rgba(255,226,150,.20)'); g.addColorStop(.26, 'rgba(255,214,130,.05)'); g.addColorStop(.42, 'rgba(12,14,24,.30)'); g.addColorStop(1, 'rgba(8,10,18,.58)'); if (glow < 1) { c.globalAlpha = 1 - glow; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  }
  const api = { PLAY, TRY, how, countIn, live, report, tally, cap, tries, CHOICE, SUMMARY, LAUGH, PHASES, KingPlan, SEG, paintLaugh, kingTick, kingEnd, paintLabel, W, H };
  if (typeof module !== 'undefined') module.exports = api; else root.League = api;
})(typeof window !== 'undefined' ? window : globalThis);
