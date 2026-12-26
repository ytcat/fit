/* Old Town playable (GOTR-0008 slice C1): Mack's mission list on the Old Town card, a small goal strip while a
 * mission runs on an EXISTING activity, measured results -> AdventureProgress.recordMission, and the boss bout against
 * Brick -> recordBoss. Nothing here changes how the activities work: it listens (engine.onImpact, career.onFrame,
 * career.onFight, AcademyStage.state) and measures what they already produce. Development build: everything open. */
(() => {
  const L = (en, he, ru) => ({ en, he, ru });
  const A = () => window.AdventureProgress, G = () => window.GotrGlossary;
  const POWER_MARK = .7; // the power meter's "strong" level (power-meter.js STRONG)
  // Coach-called bag combos: the last punch must land clean. The pad alternates the hands; with the v1.89 punch paths a clean jab
  // lands 0.51-0.61 and a cross ~0.67 (measured in the night training); 0.48 accepts either and rejects glancing hits on the
  // swinging bag (0.2-0.45).
  const copy = {
    en: { startStory: 'Start the story ▶', startCh: 'Start ▶', cont: 'Continue story ▶ {t}', goTo: 'Go to {c} ▶', step: 'Step {n} of 5', recap: 'Story so far', chWord: 'Chapter', chDone: 'Chapter {n} complete', goal1: "Earn your place in Bruno's gym and beat Brick.", goal2: "Win the street's respect and beat King Hyena.",  challenge: 'Challenge {b} ▶', challengeNeed: 'Challenge {b} (Level {n} needed · you are Level {l}) ▶', fightB: 'Fight {b}', nextCh: '{c} unlocked ▶',  journal: 'Story journal', jEmpty: 'No story lines seen yet.', beat: 'Story beat',  next: 'Next mission: {t} ▶', retry: 'Retry for ★★★', map: 'Old Town map', brickGo: 'Challenge Brick ▶', brickNeed: 'Challenge Brick (Level {n} needed · you are Level {l}) ▶', market: 'Market Row unlocked ▶', xp: '+{n} XP', coins: '+{n} ◈',  coach: 'Coach Bruno, bear', missions: "Coach Bruno's missions", stars: 'stars', goal: '3 stars', best: 'Best', start: 'Start', replay: 'Replay', soon: 'Coming soon', type: { training: 'Training', funny: 'Funny', help: 'Help' }, boss: 'Boss', fl: 'Fighter Level', entry: 'Entry Level', chance: 'Chance', fight: 'Fight Brick', won: 'Beaten', warnT: 'Big difference: low chance to win', warnGo: 'Fight anyway', warnBack: 'Train first', locked: 'Locked. Reach Level {n} to challenge Brick.', quit: 'Quit mission', back: 'Back to Old Town', again: 'Try again', rematch: 'Rematch', result: 'Result', newStars: '+{n} stars', noStars: 'No new stars', measured: 'Measured', level: 'Fighter Level {a} → {b}', stat: { power: 'Power', speed: 'Speed', stamina: 'Stamina' }, none: 'Not enough yet for a star. Try again.', bossWin: 'You beat Brick!', bossLoss: 'Brick won this one. Losing costs nothing.', open: 'Market Row is open.', err: 'Could not save the result: ', noStart: 'This activity could not start right now.', mission: 'Mission' },
    he: { startStory: 'להתחיל את הסיפור ◀', startCh: 'להתחיל ◀', cont: 'להמשיך בסיפור ◀ {t}', goTo: 'ללכת אל {c} ◀', step: 'שלב {n} מתוך 5', recap: 'עד כה בסיפור', chWord: 'פרק', chDone: 'פרק {n} הושלם', goal1: 'הרוויחו את מקומכם באולם של ברונו ונצחו את בריק.', goal2: 'זכו בכבוד הרחוב ונצחו את מלך הצבועים.',  challenge: 'לאתגר את {b} ◀', challengeNeed: 'לאתגר את {b} (נדרשת רמה {n} · אתם ברמה {l}) ◀', fightB: 'להילחם ב{b}', nextCh: '{c} נפתח ◀',  journal: 'יומן הסיפור', jEmpty: 'עוד לא נראו שורות סיפור.', beat: 'שלב בסיפור',  next: 'המשימה הבאה: {t} ◀', retry: 'שוב ל-★★★', map: 'מפת העיר העתיקה', brickGo: 'לאתגר את בריק ◀', brickNeed: 'לאתגר את בריק (נדרשת רמה {n} · אתם ברמה {l}) ◀', market: 'שדרת השוק נפתחה ◀', xp: '+{n} ניסיון', coins: '+{n} ◈',  coach: 'המאמן ברונו, דוב', missions: 'המשימות של המאמן ברונו', stars: 'כוכבים', goal: '3 כוכבים', best: 'שיא', start: 'התחלה', replay: 'שוב', soon: 'בקרוב', type: { training: 'אימון', funny: 'מצחיק', help: 'עזרה' }, boss: 'בוס', fl: 'רמת לוחם', entry: 'רמת כניסה', chance: 'סיכוי', fight: 'להילחם בבריק', won: 'ניצחתם', warnT: 'פער גדול: סיכוי נמוך לנצח', warnGo: 'להילחם בכל זאת', warnBack: 'קודם להתאמן', locked: 'נעול. הגיעו לרמה {n} כדי לאתגר את בריק.', quit: 'יציאה מהמשימה', back: 'חזרה לעיר העתיקה', again: 'עוד פעם', rematch: 'קרב חוזר', result: 'תוצאה', newStars: '+{n} כוכבים', noStars: 'אין כוכבים חדשים', measured: 'נמדד', level: 'רמת לוחם {a} ← {b}', stat: { power: 'כוח', speed: 'מהירות', stamina: 'סיבולת' }, none: 'עדיין לא מספיק לכוכב. נסו שוב.', bossWin: 'ניצחתם את בריק!', bossLoss: 'בריק ניצח הפעם. הפסד לא עולה כלום.', open: 'שדרת השוק פתוחה.', err: 'לא ניתן לשמור את התוצאה: ', noStart: 'לא ניתן להתחיל את הפעילות כרגע.', mission: 'משימה' },
    ru: { startStory: 'Начать историю ▶', startCh: 'Начать ▶', cont: 'Продолжить историю ▶ {t}', goTo: 'Перейти: {c} ▶', step: 'Шаг {n} из 5', recap: 'Что было', chWord: 'Глава', chDone: 'Глава {n} пройдена', goal1: 'Заслужи место в зале Бруно и победи Брика.', goal2: 'Заслужи уважение улицы и победи Короля гиен.',  challenge: 'Вызвать: {b} ▶', challengeNeed: 'Вызвать: {b} (нужен уровень {n} · у вас {l}) ▶', fightB: 'Бой: {b}', nextCh: '{c}: открыто ▶',  journal: 'Дневник истории', jEmpty: 'Пока нет увиденных реплик.', beat: 'Эпизод',  next: 'Следующее задание: {t} ▶', retry: 'Ещё раз на ★★★', map: 'Карта Старого города', brickGo: 'Вызвать Брика ▶', brickNeed: 'Вызвать Брика (нужен уровень {n} · у вас {l}) ▶', market: 'Рыночный ряд открыт ▶', xp: '+{n} опыта', coins: '+{n} ◈',  coach: 'Тренер Бруно, медведь', missions: 'Задания тренера Бруно', stars: 'звёзды', goal: '3 звезды', best: 'Рекорд', start: 'Начать', replay: 'Ещё раз', soon: 'Скоро', type: { training: 'Тренировка', funny: 'Забавное', help: 'Помощь' }, boss: 'Босс', fl: 'Уровень бойца', entry: 'Уровень входа', chance: 'Шанс', fight: 'Бой с Бриком', won: 'Побеждён', warnT: 'Большая разница: шанс победить низкий', warnGo: 'Всё равно драться', warnBack: 'Сначала тренировка', locked: 'Закрыто. Достигните уровня {n}, чтобы бросить вызов Брику.', quit: 'Выйти из задания', back: 'Назад в Старый город', again: 'Ещё раз', rematch: 'Реванш', result: 'Результат', newStars: '+{n} звёзд', noStars: 'Новых звёзд нет', measured: 'Результат', level: 'Уровень бойца {a} → {b}', stat: { power: 'Сила', speed: 'Скорость', stamina: 'Выносливость' }, none: 'Пока не хватает на звезду. Попробуйте ещё.', bossWin: 'Вы победили Брика!', bossLoss: 'Брик выиграл в этот раз. Поражение ничего не стоит.', open: 'Рыночный ряд открыт.', err: 'Не удалось сохранить результат: ', noStart: 'Сейчас это занятие нельзя начать.', mission: 'Задание' }
  };
  const lang = () => copy[window.app?.lang] ? window.app.lang : 'en', W = () => copy[lang()];
  const T = o => o ? (o[lang()] || o.en) : '';
  const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
  const term = x => (G() ? G().term(x, lang()) : x);
  // The 3-star goal in words, boxing terms stay English.
  function goalText(id, n) {
    if (id === 'night_shadow' && window.GymGames?.has(id)) return L('Beat the giant Brick in your dream', 'נצחו בחלום את בריק הענק', 'Победите во сне великана Брика');
    const l = lang(), jab = term('Jab'), cross = term('Cross'), roll = term('Roll'), hook = term('Hook'), guard = term('Guard'), slip = term('Slip'), shadow = term('Shadowboxing');
    const cleanHandsPass = id === 'clean_hands' ? A().missions.find(m => m.id === id).thresholds[0] : null;
    const t = {
      // GOTR-0078 "The Dream"
      clean_gym: L('Sweep the gym floor for Bruno', 'טאטאו את רצפת האולם בשביל ברונו', 'Подметите пол зала для Бруно'),
      night_shadow: L(`${shadow}: match ${n} single punches`, `${shadow}: בצעו ${n} מכות בודדות לפי הסימן`, `${shadow}: выполните ${n} одиночных ударов по команде`),
      night_bag: L(`Land ${n} clean single punches on the bag`, `פגעו בשק ${n} פעמים, מכה אחת בכל פעם`, `Нанесите ${n} чистых одиночных ударов по мешку`),
      bag_drill: L(`${n} hits on the new bag in 40 seconds`, `${n} פגיעות בשק החדש ב-40 שניות`, `${n} ударов по новому мешку за 40 секунд`),
      fight_prep: L(`Mitts: ${n} called combos with ${slip} and Duck`, `כפות: ${n} צירופים שנקראו עם ${slip} והתכופפות`, `Лапы: ${n} названных серий со ${slip} и нырком`),
      morning_prep: window.GymGames?.has('morning_prep') ? L('Run with Bruno through the market', 'רוצים עם ברונו דרך השוק', 'Пробежка с Бруно через рынок') : L(`Morning warm-up: ${n} called combinations`, `חימום בוקר: ${n} צירופים לפי הקריאה`, `Разминка: ${n} серий по команде`),
      advanced_training: L(`${slip} his punch, then hit back`, `התחמקו מהמכה שלו, ואז החזירו`, `Уклонись от удара и ответь`),
      first_stance: L(`Block ${n} partner punches with your ${guard}`, `חסמו ${n} מכות של בן הזוג עם ${guard}`, `Отбейте ${n} ударов партнёра, держа ${guard}`),
      one_two_mitts: L(`${n} clean ${jab}-${cross} hits on the mitts`, `${n} פגיעות נקיות של ${jab}-${cross} בכפות`, `${n} чистых попаданий ${jab}-${cross} по лапам`),
      bag_power: L(`Reach the power mark ${n} times`, `הגיעו לסימן העוצמה ${n} פעמים`, `Достигните отметки силы ${n} раз`),
      roll_under_hook: L(`${roll} under ${n} coach ${hook}s`, `בצעו ${roll} מתחת ל-${n} הוקים של המאמן`, `${roll} под ${n} ${hook} тренера`),
      rope_rhythm: L(`${n} seconds of rope in rhythm`, `${n} שניות חבל בקצב`, `${n} секунд скакалки в ритме`),
      teach_the_kid: L(`Show the ${jab}-${cross} cleanly ${n} times`, `הדגימו ${jab}-${cross} נקי ${n} פעמים`, `Покажите ${jab}-${cross} чисто: ${n} раза`),
      snoring_guard: L(`Sleep talker: repeat ${n} combos he mumbles`, `מדבר מתוך שינה: חזרו על ${n} רצפים שהוא ממלמל`, `Говорун во сне: повторите ${n} серий`), // GOTR-0061 skill trials
      heavy_bag_van: L(`Brick's bag: meet every swing with the punch he calls (${n} misses for gold)`, `השק של בריק: פגשו כל תנופה במכה שהוא קורא (${n} החטאות לזהב)`, `Мешок Брика: встречайте каждый замах названным ударом (${n} промахов для золота)`),
      rooftop_balloons: L(`Rooftop barrage: stay dry (${n} for gold)`, `מטח מהגגות: הישארו יבשים (${n} לזהב)`, `Обстрел с крыш: останьтесь сухим (${n} для золота)`),
      whistle_chase: L(`Cut him off: corner the raccoon 5 times in ${n} seconds`, `לחסום אותו: דחקו את הדביבון לפינה 5 פעמים ב-${n} שניות`, `Отрежь путь: загоните енота в угол 5 раз за ${n} секунд`),
      grandma_groceries: L(`The hustler's bet: ${n} clean hits on real openings`, `ההימור של הנוכל: ${n} פגיעות נקיות בפתחים אמיתיים`, `Пари жулика: ${n} чистых попаданий в настоящие окна`),
      curb_footwork: L(`${n} quick steps in 20 seconds`, `${n} צעדים מהירים ב-20 שניות`, `${n} быстрых шагов за 20 секунд`),
      clean_hands: L(`Win while taking up to ${cleanHandsPass} hits. Gold: ${n} hits.`, `נצחו וספגו עד ${cleanHandsPass} מכות. זהב: ${n} מכות.`, `Выиграйте раунд, пропустив не больше ${cleanHandsPass} ударов. Золото: ${n} ударов.`),
      kids_skateboard: L(`${n} body shots on the hyena who took it`, `${n} מכות לגוף לצבוע שלקח אותו`, `${n} ударов в корпус гиене, укравшей доску`),
      crowd_circle: L(`Beat ${n} challengers in a row`, `נצחו ${n} מתמודדים ברצף`, `Победите ${n} соперников подряд`),
      rooftop_callout: L(`Land ${n} punches in a 10-second round`, `פגעו ${n} פעמים בסיבוב של 10 שניות`, `Нанесите ${n} ударов за раунд в 10 секунд`),
      influencer_challenge: L(`${n} speed-bag punches in 15 seconds`, `${n} מכות בשק המהירות ב-15 שניות`, `${n} ударов по скоростной груше за 15 секунд`),
      morning_sparring: L(`Land ${n} punches in a 30-second round`, `פגעו ${n} פעמים בסיבוב של 30 שניות`, `Нанесите ${n} ударов за раунд в 30 секунд`)
    }[id];
    return t ? t[l] : '';
  }
  const starsText = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  const tap = () => window.AdventureOldTown;

  // How each playable mission starts and what it measures. Hooks: imp(run, hit), frame(run, frame, dt).
  const playerOn = () => !!window.app?.engine?.player?.enabled;
  const powerHit = h => { const p = window.PowerMeter?.power(h, 'heavy'); return playerOn() && p != null && p >= POWER_MARK; };
  const DEFS = {
    // ---- GOTR-0078 Chapter 1 "The Dream" (adventure/story-flow.js). Kinds: film (a 3D scene from agent/dream-1, with a
    // portrait-conversation fallback), talk (portrait conversation), story_fight (a bout whose result is a story event; any:true =
    // a loss advances too), buy (Otto's counter). Trainings reuse existing stations as clearly marked stand-ins (step.stand).
    dream_arrival: { kind: 'film', scene: 'dream_opening' },
    dream_gym_talk: { kind: 'film', scene: 'dream_gym_talk' },
    first_brick: { kind: 'story_fight', place: 'gym', brick: true, any: true, after: 'dream_after_brick', rounds: 1, roundSeconds: 60, restSeconds: 0, opponent: L('Brick', 'בריק', 'Брик'),
      // First spar only: a playable round that leads into a story-authored stoppage.
      foe: { power: 1.4, tempo: 1.18, skill: .1 } },
    clean_gym: { kind: 'scene', scene: 'dream_clean_gym' }, // the first evening: a film (adventure/story/gym-sweep.js), its end or Skip finishes the step
    // Coach-called combos (owner 2026-11-22, adventure/story/call-core.js): the player's real presses must follow the call in order and in time
    night_shadow: { kind: 'training', mode: 'none', duration: 40, calls: 'shadow' },
    night_bag: { kind: 'training', mode: 'heavy', duration: 45, calls: 'bag', after: 'dream_bag_break', imp: (r, h) => { const p = window.PowerMeter?.power(h, 'heavy'); if (playerOn()) r.caller?.bagContact(h, p); } },
    dream_apology: { kind: 'film', scene: 'dream_apology' }, // GOTR-0096: the morning in the gym (market-core.js); chains into the market
    market_robber: { kind: 'story_fight', venue: 'street', cast: 'fang', after: 'dream_market_reward', rounds: 1, roundSeconds: 45, restSeconds: 0, opponent: L('Fang', 'פאנג', 'Фанг'), foe: { power: 1.05, tempo: 1.02, skill: .02 } },
    buy_heavy_bag: { kind: 'buy', item: 'heavy_bag', film: 'dream_otto_shop' }, // the purchase is confirmed inside the film (GOTR-0096)
    bag_drill: { kind: 'scene', scene: 'bag_duo' }, // GOTR-0106: the two-sided drill with Mack is a skill game (story-scenes.js bag_duo, trials-core.js DuoTrial)
    fight_prep: { kind: 'training', mode: 'pads', duration: 45, calls: 'mitts' },
    docks_fight: { kind: 'story_fight', venue: 'docks', cast: 'rourke', after: 'dream_docks_after', rounds: 2, roundSeconds: 30, restSeconds: 8, opponent: L('Rourke', 'רורק', 'Рурк'), foe: { power: 1.12, tempo: 1.06, skill: .05 } },
    // The practice round with Bruno (adventure/story/coach-round.js): the fight engine, its own rules, stars like a training
    advanced_training: { kind: 'coach_round', place: 'gym', cast: 'bruno', opponent: L('Bruno', 'ברונו', 'Бруно') },
    fair_kai: { kind: 'film', scene: 'dream_fair_departure' },
    fair_back_gym: { kind: 'film', scene: 'dream_morning_rematch' },
    morning_prep: { kind: 'training', mode: 'pads', duration: 45, calls: 'mitts' },
    // ---- older chapter-1 missions (GOTR-0069 list): still valid in saves, no longer story steps
    heavy_bag_van: { kind: 'scene', scene: 'carry_bag' },
    snoring_guard: { kind: 'scene', scene: 'snoring_guard' }, // GOTR-0056 / GOTR-0061 skill trials in the story sets (adventure/story/story-scenes.js)
    rooftop_balloons: { kind: 'scene', scene: 'rooftop_barrage' }, whistle_chase: { kind: 'scene', scene: 'cut_him_off' }, grandma_groceries: { kind: 'scene', scene: 'hustlers_bet' },
    // first_stance (guard hold) stays "Coming soon": the sparring partner did not reliably throw at a guarding Fighter in testing, so no honest signal yet.
    one_two_mitts: { kind: 'training', mode: 'pads', duration: 60,
      imp: (r, h) => { if (playerOn() && h.actor === 'lion' && h.receiver === 'pads' && !h.blocked && (h.move === 'jab' || h.move === 'cross')) r.value++; } },
    bag_power: { kind: 'training', mode: 'heavy', duration: 60,
      imp: (r, h) => { const p = window.PowerMeter?.power(h, 'heavy'); if (playerOn() && p != null && p >= POWER_MARK) r.value++; } },
    roll_under_hook: { kind: 'training', mode: 'pads', duration: 60,
      frame: (r, f) => { if (playerOn() && f.defences > 0) r.value += f.defences; } },
    // Rope has no miss: the coach sets the rhythm. Measured: the longest stretch of rope seconds in rhythm (a jump at least every 1.5 s).
    rope_rhythm: { kind: 'training', mode: 'rope', duration: 45,
      frame: (r, f, dt) => { if (!f.rope || !(dt > 0)) return; r.t = (r.t || 0) + dt; if (f.jumps) { r.lastJump = r.t; r.runStart ??= r.t; } if (r.lastJump != null && r.t - r.lastJump > 1.5) r.runStart = null; if (r.runStart != null && r.lastJump != null) r.value = Math.max(r.value, Math.floor(r.lastJump - r.runStart + 1)); } },
    teach_the_kid: { kind: 'lesson', comboId: 'first_rhythm' },
    morning_sparring: { kind: 'fight', rounds: 1, roundSeconds: 30, restSeconds: 0 },
    // ---- Chapter 2, Market Row (Street arena). Signals that already exist; the three street mini-games stay "coming soon".
    // Footwork: every step the Fighter takes (Step buttons) while the heavy bag is up.
    curb_footwork: { kind: 'training', mode: 'heavy', duration: 20, steps: true },
    // Win a round and count the hits taken; a lost round counts as many.
    clean_hands: { kind: 'fight', rounds: 1, roundSeconds: 30, restSeconds: 0, opponent: L('Street regular', 'מקומי מהרחוב', 'Уличный боец'), live: (me, opp) => opp.landed, measure: (me, opp, won) => won ? opp.landed : 99 },
    kids_skateboard: { kind: 'fight', rounds: 1, roundSeconds: 30, restSeconds: 0, opponent: L('Hyena', 'צבוע', 'Гиена'), live: me => me.body, measure: me => me.body },
    crowd_circle: { kind: 'fight', rounds: 1, roundSeconds: 15, restSeconds: 0, chain: 3, opponent: L('Challenger', 'מתמודד', 'Соперник') },
    rooftop_callout: { kind: 'fight', rounds: 1, roundSeconds: 10, restSeconds: 0, opponent: L('Rooftop caller', 'המאתגר מהגג', 'Вызывающий с крыши'), live: me => me.landed, measure: me => me.landed },
    influencer_challenge: { kind: 'training', mode: 'speed', duration: 15,
      imp: (r, h) => { if (playerOn() && h.actor === 'lion' && h.receiver !== 'lion' && h.receiver !== 'platform' && window.app.engine.targetMode === 'speed') r.value++; } }
  };
  // Chapter data (GOTR-0058): venue, map pin, boss and the boss's look/strength. Chapter 2: Market Row, the Street arena, King Hyena.
  const CH = { 1: { venue: 'default', pin: 'oldtown', boss: 'brick' }, 2: { venue: 'street', pin: 'market', boss: 'king_hyena' } };
  const BOSS = {
    brick: { chapter: 1, name: L('Brick', 'בריק', 'Брик'), power: 1.08, tempo: 1.03, skill: .04, place: 'gym_ring' }, // fight night in Bruno's Gym (gym-fight.js ring mode)
    king_hyena: { chapter: 2, name: L('King Hyena', 'מלך הצבועים', 'Король гиен'), power: 1.14, tempo: 1.08, skill: .07 }
  };
  const chapterOfId = id => A().missions.find(m => m.id === id)?.chapter || BOSS[id]?.chapter || 1;
  let run = null, hooked = false;

  function strip(r) {
    const root = document.createElement('div'); root.className = 'adv-goal'; root.id = 'advGoal'; root.dir = document.documentElement.dir || 'ltr'; root.setAttribute('role', 'status');
    const txt = document.createElement('span'), bar = document.createElement('span'), fillBar = document.createElement('i');
    txt.className = 'adv-goal-text'; bar.className = 'adv-goal-bar'; bar.append(fillBar);
    // As in a live story bout, the story training objective is a status label,
    // not a one-touch abort that sends the player away from the current venue.
    // Standalone legacy/optional drills retain their deliberate exit control.
    const storyTraining = r.def.kind === 'training' && !!SF()?.find(r.id);
    const quit = storyTraining ? null : document.createElement('button');
    if (quit) {
      quit.type = 'button'; quit.className = 'adv-goal-quit'; quit.textContent = '×';
      quit.setAttribute('aria-label', W().quit); quit.title = W().quit; quit.onclick = () => abort();
    } else root.classList.add('adv-goal-no-quit');
    let count;
    if (r.def.kind === 'training') {
      root.dataset.layout = 'training';
      root.setAttribute('aria-atomic', 'true');
      const progress = document.createElement('span');
      progress.className = 'adv-training-progress';
      count = document.createElement('bdi'); count.className = 'adv-training-count'; count.dir = 'ltr';
      txt.dir = 'auto';
      progress.append(count, bar); root.append(txt, progress); if (quit) root.append(quit);
    } else root.append(txt, bar, quit);
    const dev=devSkipButton(r.id,{ctx:r.ctx,allowed:()=>run===r&&!r.ended&&!r.fightDone});if(dev){dev.classList.add('sf-dev-live');root.append(dev);}
    (window.app?.engine?.stage || document.body).append(root); r.ui = { root, txt, count, fillBar, quit };
    if (count) window.GameModes?.place();
  }
  // The coach's call (call-core.js): the moves as big chips in order, done ones filled, a bar for the time left; ✓ / ✕ after each call.
  const CALL_WORD = { jab:L('Jab','Jab','Джеб'),cross:L('Cross','Cross','Кросс'),high_guard:L('High guard','הגנת ראש','Защита головы'),body_guard:L('Low guard','הגנת גוף','Защита корпуса'),straight: L('Straight', 'ישרה', 'Прямой'), hook: 'Hook', uppercut: 'Uppercut', slip: 'Slip', duck: L('Duck', 'התכופפות', 'Нырок') };
  // This is a contact requirement for the last displayed punch, not a fourth
  // input. The real touch pad never has a Power button or a charge gesture.
  const BAG_CALL = {
    guide: L('One clean hit at {mark}+ power', 'פגיעה נקייה אחת בעוצמה {mark} ומעלה', 'Одно чистое попадание, сила от {mark}'),
    waiting: L('Checking the hit…', 'בודקים את הפגיעה…', 'Проверяем попадание…'),
    short: L('Hit landed: {actual}/{mark} power', 'פגעת בשק: {actual}/{mark} עוצמה', 'Удар попал: сила {actual}/{mark}'),
    missed: L('No clean bag contact', 'לא נרשמה פגיעה נקייה בשק', 'Чистого попадания по мешку нет')
  };
  const bagGoalReached = r => r?.id === 'night_bag' && r.caller?.value >= r.target;
  function paintCalls() {
    const r = run, host = window.app?.engine?.stage; let box = document.getElementById('advCalls');
    if (!r?.caller || r.ended || !host) { box?.remove(); document.body.classList.remove('adv-calling'); return; }
    document.body.classList.add('adv-calling');
    if (!box) { box = mk('div', 'adv-calls'); box.id = 'advCalls'; box.setAttribute('aria-live', 'polite'); host.append(box); }
    const v = r.caller.view(), share = (v.share * 100).toFixed(0) + '%';
    const key = [v.kind, v.seq?.join() || '', v.at, v.waiting, v.flash ? v.flash.ok + '' + v.flash.t : '', lang()].join('|');
    if (box.dataset.key === key) {
      const fill = box.querySelector('.adv-calls-bar i');
      if (fill && fill.style.width !== share) fill.style.width = share; // don't rebuild/announce the same instructions every tick
      return;
    }
    box.dataset.key = key; box.replaceChildren(); box.dir = 'ltr';
    if (v.seq) {
      const row = mk('div', 'adv-calls-row');
      v.seq.forEach((m, i) => { const w = CALL_WORD[m], c = mk('span', `adv-call adv-call-${m}${i < v.at ? ' adv-call-done' : i === v.at ? ' adv-call-now' : ''}`, (['slip','high_guard'].includes(m) ? '↑ ' : ['duck','body_guard'].includes(m) ? '↓ ' : '') + (typeof w === 'string' ? term(w) : T(w))); row.append(c); }); // Slip/Duck chips carry the D-pad arrow that does them
      const bar = mk('div', 'adv-calls-bar'), fill = mk('i'); fill.style.width = share; bar.append(fill); box.append(row, bar);
    } else if (v.flash) box.append(mk('div', 'adv-calls-flash ' + (v.flash.ok ? 'ok' : 'bad'), v.flash.ok ? '✓' : '✕'));
    if (v.power && !bagGoalReached(r)) {
      const status = v.waiting ? 'waiting' : v.flash?.why === 'soft' ? 'short' : v.flash?.why === 'no-contact' ? 'missed' : 'guide';
      // The previous verdict can still be shown when the next call appears.
      // Use the same completed punch for both numbers in a failed-hit receipt.
      const noteSequence = status === 'short' || status === 'missed' ? v.flash?.seq : (v.seq || v.flash?.seq);
      const note = mk('p', 'adv-bag-call-note', fill(T(BAG_CALL[status]), { mark: Math.round(window.CallCore.bagPowerMark(noteSequence?.at(-1)) * 100), actual: Math.floor((v.flash?.contactPower ?? 0) * 100) }));
      note.dir = 'auto'; note.dataset.state = status; box.append(note);
    }
  }
  function paintStrip() {
    const r = run; if (!r?.ui?.fillBar) return; // story fights and boss strips have no goal bar (they paint their own text)
    const lower = A().metrics[r.mission.metric]?.lower, stars = lower && !r.ended ? 0 : A().starsFor(r.id, r.value), key = r.id + '|' + r.value + '|' + lang();
    if (r.paintKey === key) return; r.paintKey = key;
    const shown = A().metrics[r.mission.metric].lower ? r.value : Math.min(r.value, r.target);
    const goal = goalText(r.id, r.target);
    const progress = lower ? String(r.value > 9 ? '9+' : r.value) : `${r.value >= r.target ? r.target : shown}/${r.target}\u00a0·\u00a0${starsText(stars)}`;
    if (r.ui.count) {
      if (r.ui.txt.textContent !== goal) r.ui.txt.textContent = goal;
      if (r.ui.root.lang !== lang()) {
        r.ui.root.lang = lang();
        if (r.ui.quit) { r.ui.quit.title = W().quit; r.ui.quit.setAttribute('aria-label', W().quit); }
      }
      r.ui.count.textContent = progress;
    } else r.ui.txt.textContent = `${goal} · ${progress}`;
    r.ui.fillBar.style.width = (lower ? 100 * (1 - Math.min(1, r.value / (r.mission.thresholds[0] + 1))) : Math.min(100, 100 * r.value / r.target)).toFixed(0) + '%';
    r.ui.root.dataset.stars = String(stars); placeStrip(true);
  }
  // GOTR-0086: the goal line goes where it covers nothing: not the Fighter's head and body (projected head joint with a margin for
  // the mane and ears, down to hands and hips), not the edge tools, the training cue or the power gauge. It wraps to two lines instead of being cut with "…".
  // Tried in order: the HUD status line, the very top of the stage, then lower bands in the upper half.
  function headBox(host) {
    const e = window.app?.engine, T = window.THREE, j = e?.coach?.joints?.head; if (!T || !j || !e.camera || e.coach.root?.visible === false) return null;
    const c = (e.renderer?.domElement || host).getBoundingClientRect(), h = j.getWorldPosition(new T.Vector3());
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [dx, dy, dz] of [[-.3, 0, 0], [.3, 0, 0], [0, 0, -.3], [0, 0, .3], [0, .34, 0], [0, -.24, 0]]) { const q = h.clone().add(new T.Vector3(dx, dy, dz)).project(e.camera); const x = c.left + (q.x + 1) / 2 * c.width, y = c.top + (1 - q.y) / 2 * c.height; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    // the body below it as well (hands, chest, hips), so a lower band never crosses the torso
    for (const n of ['handL', 'handR', 'chest', 'hips']) { const jn = e.coach.joints[n]; if (!jn) continue; const q = jn.getWorldPosition(new T.Vector3()).project(e.camera); const x = c.left + (q.x + 1) / 2 * c.width, y = c.top + (1 - q.y) / 2 * c.height; x0 = Math.min(x0, x - 12); x1 = Math.max(x1, x + 12); y1 = Math.max(y1, y); }
    return Number.isFinite(x0) ? { left: x0, right: x1, top: y0, bottom: y1 } : null;
  }
  let placedAt = 0;
  function placeStrip(force) {
    const g = document.getElementById('advGoal'), host = g?.parentElement;
    // Do not chase the fighter or the tools in training: the reserved CSS
    // lane doesn't move on hits, camera changes, clock ticks or text wrapping.
    if (!g || host?.id !== 'stageContainer' || g.dataset.layout === 'training') return;
    const now = performance.now(); if (!force && now - placedAt < 300) return; placedAt = now;
    const hb = host.getBoundingClientRect(), avoid = [], hd = headBox(host); if (hd) avoid.push(hd);
    // the stage's own buttons and top-band chips, and the edge tools (modes button, Auto / timer / settings) that live in #gameModes
    for (const el of [...host.querySelectorAll('button, .career-drill-cue, .gr-power-gauge, .bout-announcement, #fightHud, #fightHealth'), ...document.querySelectorAll('#gameModes .gm-fab, #gameModes .gm-tool')]) {
      if (g.contains(el) || el.hidden || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
      const r = el.getBoundingClientRect(); if (r.width && r.height && r.top < hb.top + hb.height * .55) avoid.push(r);
    }
    const gr = g.getBoundingClientRect(), h = gr.height || 24, base = parseFloat(getComputedStyle(host).getPropertyValue('--hud-status-top')) || 58;
    const free = y => { const t = hb.top + y, b = t + h; return !avoid.some(r => gr.left < r.right && gr.right > r.left && t < r.bottom + 2 && b > r.top - 2); };
    const cands = [base, 6]; for (let y = 6; y < hb.height * .5; y += 8) cands.push(y);
    const top = (cands.find(free) ?? 6) + 'px';
    if (g.style.top !== top) {
      g.style.top = top;
      // A counter can reflow while a reward is visible. Resolve it in the
      // same task rather than drawing them over each other for one frame.
      if (activeNotice?.box.parentElement === host) layoutActiveNotice(activeNotice, now);
    }
  }
  // Wrapped once: engine.onImpact (every contact), career.onFrame (every frame, with its dt), career.onFight (fight state each frame).
  function hook() {
    const e = window.app?.engine; if (hooked || !e?.career || !e.onImpact) return;
    hooked = true;
    const prevImpact = e.onImpact; e.onImpact = function (hit) { prevImpact?.call(this, hit); if (run && !run.ended) try { DEFS[run.id]?.imp?.(run, hit); paintStrip(); } catch (x) { console.warn('adventure', x); } };
    const c = e.career, prevFrame = c.onFrame; c.onFrame = function (frame, dt) {
      const out = prevFrame.call(this, frame, dt); watchNext();
      if (run && !run.ended) try { tickRun(frame, dt); } catch (x) { console.warn('adventure', x); }
      return out;
    };
    const pl = e.player; if (pl && typeof pl.press === 'function' && !pl.advStepHook) { pl.advStepHook = true; const orig = pl.press; pl.press = function (id, ...a) { const ok = orig.call(this, id, ...a); if (ok && run && !run.ended && run.caller && playerOn()) { if (run.id === 'night_bag') run.caller.input(window.CallCore.moveOf(String(id)), window.CallCore.bagOrder?.(pl, e.speed)); else run.caller.input(window.CallCore.moveOf(String(id))); paintCalls(); } if (ok && run && !run.ended && run.def.steps && /^step/.test(String(id))) { run.value++; paintStrip(); } return ok; }; }
    const prevFight = c.onFight; c.onFight = function (view) {
      const out = prevFight.call(this, view);
      if (run && !run.ended && (run.def.kind === 'fight' || run.def.kind === 'boss' || run.def.kind === 'story_fight') && view === run.view && view.match?.result) try { Promise.resolve(fightDone(view)).catch(x=>console.warn('adventure',x)); } catch (x) { console.warn('adventure', x); }
      return out;
    };
  }
  function tickRun(frame, dt) {
    const r = run, d = r.def, e = window.app.engine; r.ui?.refresh?.(); placeStrip();
    if (d.kind === 'training') {
      d.frame?.(r, frame, dt);
      if (r.caller) {
        // Keep the final checkmark until the existing completion transition.
        // The 700 ms settle is not another punch window.
        if (!bagGoalReached(r)) r.caller.step(dt);
        r.value = Math.max(r.value, r.caller.value);
        paintCalls();
      }
      paintStrip();
      const a = e.career.active;
      if (a) { r.session = a.id; if (!r.early && r.value >= r.target) { r.early = true; setTimeout(() => { if (run === r && !r.ended) e.career.finish(); }, 700); } }
      else if (r.session) finishRun();
    } else if (d.kind === 'fight' && d.live && r.view?.match && !r.fightDone) {
      const m = r.view.match, sp = r.view.careerEntry?.species || 'lion', t = m.totals, v = d.live(t[sp], t[sp === 'lion' ? 'rabbit' : 'lion']); if (v !== r.value) { r.value = v; paintStrip(); }
    } else if (d.kind === 'lesson') {
      const s = window.AcademyStage?.state;
      if (s && s.comboId === d.comboId) { r.seen = true; r.value = Math.max(r.value, s.reps || 0); paintStrip(); if (s.phase === 'pass' || s.passed) { r.value = Math.max(r.value, r.target); paintStrip(); setTimeout(() => { window.AcademyStage?.stop(); finishRun(); }, 400); r.passing = true; } }
      else if (r.seen && !r.passing) finishRun();
    }
  }
  // Fight finished (sparring mission or the boss bout): the verdict stays visible for a moment, then the result card opens.
  function fightDone(view) {
    const r = run; if (r.fightDone) return;
    if (view.match?.finisherHold?.()) return; // the Super Punch film (knockout, blackout, celebration) plays to its end first; called again next frame
    r.fightDone = true;
    if (r.def.kind === 'boss') {
      r.ui?.root?.querySelector?.('.adv-goal-quit')?.remove();
      if(!r.rematch){setTimeout(() => bossDone(view), 1500);return;}
      const started=performance.now(), finish=()=>{
        if(!currentBout(r)||r.ended||window.app.engine.arena?.fightView!==view)return;
        const m=view.match;
        if(m?.phase==='ceremony'&&m.phaseTime<3.2&&performance.now()-started<7000)
          setTimeout(finish,150);
        else bossDone(view);
      };
      setTimeout(finish,1500);return;
    }
    if (r.id === 'first_brick' && view.match.storyFinale) { setTimeout(()=>{if(currentBout(r))storyFightDone(view);},720); return; }
    if (r.def.kind === 'story_fight') { const t0 = performance.now(), wait = () => { const m = view.match; if (!m || m.phase !== 'ceremony' || m.phaseTime >= 3.2 || performance.now() - t0 > 7000) storyFightDone(view); else setTimeout(wait, 150); }; setTimeout(wait, 1500); return; } // the referee raises the winner's arm before the story goes on (GOTR-0083)
    const entry = view.careerEntry, m = view.match, totals = m.result.totals || m.totals, sp = entry.species, me = totals[sp], opp = totals[sp === 'lion' ? 'rabbit' : 'lion'], won = m.result.winner === sp, d = r.def;
    if (d.chain) { // Crowd circle: the next challenger steps in after every win; the first loss ends the run
      if (won) r.value = (r.wins = (r.wins || 0) + 1);
      paintStrip();
      if (won && r.value < d.chain) { setTimeout(() => { if (run !== r || r.ended) return; r.fightDone = false; fightStart(r.ctx, d, r); }, 1600); return; }
      r.extra = { won }; setTimeout(finishRun, 1500); return;
    }
    r.value = d.measure ? d.measure(me, opp, won) : me.landed; r.extra = { won }; paintStrip(); setTimeout(finishRun, 1500);
  }
  // Starts (or restarts, for a chain) one bout for a mission and names the opponent.
  function fightStart(ctx, d, r) {
    const e = window.app.engine;
    ctx.startFight({ preset: 'quick', rounds: d.rounds, roundSeconds: d.roundSeconds, restSeconds: d.restSeconds });
    r.view = e.arena?.fightView; if (!r.view) throw Error(W().noStart); r.view.storyFight = true;
    if (d.opponent && r.view.careerEntry) r.view.careerEntry.opponentName = d.opponent[lang()] + (d.chain ? ' ' + ((r.wins || 0) + 1) : '');
  }

  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (text, fn, cls) => { const b = mk('button', cls || 'game-button adv-go', text); b.type = 'button'; b.onclick = fn; return b; };
  function removeRunHud(r) {
    const root = r?.ui?.root;
    root?.remove();
    if (root?.id === 'storyFightHud') syncStoryFightHud();
  }
  function cleanup() { removeRunHud(run); document.getElementById('advNext')?.remove(); document.getElementById('advCalls')?.remove(); document.body.classList.remove('adv-calling'); }
  function backToTown() {
    cleanup(); window.BagBreak?.training?.(false); const keep = run; run = null; void keep;
    const pin = keep?.id ? CH[chapterOfId(keep.id)]?.pin : null;
    window.ringfighterGame?.open('adventure', { onReady: h => h.select(pin || 'oldtown') });
  }

  // ---- non-blocking feedback and the "Next" bar (GOTR-0052): replaces the full-screen post-activity card ----
  const rg = () => window.ringfighterGame, toastLog = [];
  const careerAction=(store,a)=>store.actionAsync?.(a)??store.gameAction(a);
  const gameCtx = () => ({ store: rg().store, startTraining: rg().startTraining, startFight: rg().startFight, change: async a => { const r = await careerAction(rg().store,a); if (r.ok) rg().apply?.(); return r.ok; } });
  const noticeQueue = [];
  let activeNotice = null, noticeTimer = 0;
  // The objective keeps its existing priority. Rewards use measured free slots
  // only, and wait briefly if the controls, goal or fighter cover the upper band.
  function placeNotice(box, t) {
    const host = box.parentElement;
    if (host?.id !== 'stageContainer') return true;
    const hb = host.getBoundingClientRect(), r = t.getBoundingClientRect(), avoid = [];
    const tracked = host.querySelectorAll('button, .adv-goal, .adv-calls, .academy-hud, .academy-hint, .career-drill-cue, .gr-power-gauge, .bout-announcement, .fight-knockout, .fight-card-grid, #fightHud, #fightHealth, .burst-tip, .fighter-pad');
    for (const el of [...tracked, ...document.querySelectorAll('#gameModes .gm-fab, #gameModes .gm-tool')]) {
      if (el.hidden || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
      const b = el.getBoundingClientRect();
      if (b.width && b.height) avoid.push(b);
    }
    const fighter = headBox(host); if (fighter) avoid.push(fighter);
    const goal = host.querySelector(':scope > .adv-goal[data-layout=training]');
    const maxY = Math.min(goal ? 164 : 132, hb.height * .35) - r.height;
    const old = box._stageSlot, y0 = Math.min(30, maxY);
    // One training feedback lane below the entire goal/counter group. If
    // blocked, wait; never alternate above/below the permanent controls.
    const centre = (hb.width - r.width) / 2;
    const ys = [y0, 6, 42, 58, 74, 90, 106], xs = [centre, 8, hb.width - r.width - 8];
    const candidates = goal ? [[centre, goal.getBoundingClientRect().bottom - hb.top + 7]] : old ? [old] : [];
    if (!goal) for (const y of ys) for (const x of xs) candidates.push([x, y]);
    const slot = candidates.find(([x, y]) => {
      if (x < 7 || y < 4 || x + r.width > hb.width - 7 || y > maxY) return false;
      const a = hb.left + x, b = hb.top + y;
      return !avoid.some(o => a < o.right + 4 && a + r.width > o.left - 4 && b < o.bottom + 4 && b + r.height > o.top - 4);
    });
    if (slot) { box._stageSlot = slot; t.style.left = slot[0] + 'px'; t.style.top = slot[1] + 'px'; }
    return !!slot;
  }
  function layoutActiveNotice(a, now) {
    if (placeNotice(a.box, a.el)) {
      if (!a.until) a.until = now + 2200;
      a.el.dataset.placed = 'true';
    } else delete a.el.dataset.placed;
  }
  function paintNotice() {
    noticeTimer = 0;
    const now = performance.now();
    if (activeNotice) {
      const a = activeNotice;
      const open = now < a.expires && a.box.isConnected;
      if (open && (!a.until || a.until > now)) layoutActiveNotice(a, now);
      else { a.el.remove(); activeNotice = null; }
    }
    if (!activeNotice) {
      while (noticeQueue.length) {
        const a = noticeQueue.shift();
        if (a.expires <= now || !a.box.isConnected) continue;
        const t = mk('div', 'adv-toast ' + (a.cls || ''), a.text); t.dir = 'auto';
        a.el = t; a.box._stageSlot = null; a.box.replaceChildren(t);
        activeNotice = a;
        layoutActiveNotice(a, now);
        break;
      }
    }
    if (activeNotice || noticeQueue.length) noticeTimer = setTimeout(paintNotice, 100);
  }
  function toast(text, cls) {
    let box = document.getElementById('advToasts');
    if (!box) { box = mk('div', 'adv-toasts'); box.id = 'advToasts'; box.setAttribute('aria-live', 'polite'); (window.app?.engine?.stage || document.body).append(box); } // GOTR-0054: reward chips live in the stage's centre zone
    toastLog.push(text);
    if (activeNotice?.text === text || noticeQueue.some(a => a.text === text)) return;
    noticeQueue.push({ box, text, cls, expires: performance.now() + 9600 });
    if (noticeQueue.length > 4) noticeQueue.shift();
    if (!noticeTimer) paintNotice();
  }
  const starsOf = (g, id) => g.adventure?.missions[id]?.stars || 0;
  function nextMission(g, afterId, chap) {
    const order = (window.AdventureStory?.order || A().missions.map(m => m.id)).filter(id => DEFS[id] && A().missions.some(m => m.id === id) && (!chap || chapterOfId(id) === chap)).map(id => A().missions.find(m => m.id === id)), i = order.findIndex(m => m.id === afterId), cand = i < 0 ? order : [...order.slice(i + 1), ...order.slice(0, i)];
    return cand.find(m => !starsOf(g, m.id)) || cand.find(m => starsOf(g, m.id) < 3) || null;
  }
  function openMap(id, then) { cleanup(); closeBeat(); run = null; rg()?.open('adventure', { onReady: h => { window.gotrBoot?.checkpoint?.(null); selectPin = h.select; h.select(id || 'oldtown'); if (then) setTimeout(then, 300); } }); }
  const pinOf = n => ({ 1: 'oldtown', 2: 'market', 3: 'docks', 4: 'downtown', 5: 'hill' }[n]);
  // What to do next, from the adventure state: { primary: [label, fn], more: [[label, fn]...] }
  function nextSteps(info) {
    const w = W(), g = rg().store.game(), ctx = gameCtx(), more = [], A_ = A();
    const ch = info.id ? chapterOfId(info.id) : 1, cd = A_.chapters[ch - 1], bossId = cd.boss, b = A_.bosses.find(x => x.id === bossId), bname = T(BOSS[bossId]?.name || b.names).split(/[,،]/)[0];
    const bossWon = A_.bossWon(g, bossId), lvl = A_.level(g), go = id => () => start(ctx, id), boss = () => bossStart(ctx, bossId);
    const nm = nextMission(g, info.id, ch), bossBtn = [lvl >= b.entry ? fill(w.challenge, { b: bname }) : fill(w.challengeNeed, { b: bname, n: b.entry, l: lvl }), boss];
    const chapterBtn = ch < 5 ? [fill(w.nextCh, { c: T(A_.chapters[ch].names) }), () => openMap(pinOf(ch + 1))] : null;
    let primary;
    if (info.kind === 'boss') {
      primary = info.won && chapterBtn ? chapterBtn : [w.rematch, boss];
      if (info.won) more.push([w.rematch, boss]);
    } else {
      if (info.kind === 'mission' && info.res?.ok && info.res.best < 3) more.push([w.retry, go(info.id)]);
      // GOTR-0078: the story's current step comes first (films, talks and story fights included), through its BEFORE beat on the map.
      const cur = SF() ? SF().state(g, ch).current : null;
      if (cur) primary = cur.boss ? bossBtn : [fill(w.next, { t: stepLabel(cur.id) }), () => openMap(pinOf(ch), () => before(gameCtx(), cur.id))];
      else {
        const here = nm; // no story data: the recommended next mission of this chapter first
        primary = here ? [fill(w.next, { t: T(here.titles) }), go(here.id)] : bossWon && chapterBtn ? chapterBtn : bossBtn;
        if (here && !bossWon) more.push(bossBtn);
      }
    }
    more.push([w.map, () => openMap(pinOf(ch))]);
    return { primary, more };
  }
  // A delayed reward from a previous activity must not attach Adventure navigation to a free bout.
  const standaloneBout = () => {
    const e = window.app?.engine;
    return e?.targetMode === 'fight' && !e.arena?.fightView?.storyFight;
  };
  const clearNext = () => document.getElementById('advNext')?.remove();
  function showNext(info) {
    clearNext(); if (standaloneBout() || !rg()?.store?.game()) return;
    const e = window.app.engine, { primary, more } = nextSteps(info), bar = mk('div', 'adv-next'); bar.id = 'advNext'; bar.dir = document.documentElement.dir || 'ltr';
    const storyOnly = fn => () => { if (standaloneBout()) { clearNext(); return; } return fn(); };
    bar.append(btn(primary[0], storyOnly(primary[1]), 'game-button adv-go adv-next-main'));
    for (const [label, fn] of more) bar.append(btn(label, storyOnly(fn), 'game-button adv-go adv-alt adv-next-alt'));
    bar._view = e.arena?.fightView || null; bar._mode = e.targetMode;
    (e.stage || document.body).append(bar); placeNext();
    // The result rows can appear after the bar while the scene is idle (no frames): keep the place right until the bar goes.
    const t = setInterval(() => { if (!bar.isConnected) clearInterval(t); else placeNext(); }, 400);
  }
  // GOTR-0078 (owner: no boxes over the game): the Next row is plain buttons in the stage's bottom action band, where the game
  // pad sits during play. While it is shown the idle pad steps aside (CSS), so nothing covers a fighter or another control.
  // A control that stays (the fight result's "details" row) keeps its place: the Next row goes just under it when it fits there,
  // else just above it.
  function placeNext() {
    const bar = document.getElementById('advNext'); if (!bar) return;
    const host = bar.parentElement, hr = host.getBoundingClientRect(), h = bar.getBoundingClientRect().height || 40; let low = -Infinity, high = Infinity;
    for (const el of document.querySelectorAll('#fightResults .fight-result-actions,.ringside-toolbar')) { if (el.offsetParent === null) continue; const r = el.getBoundingClientRect(); if (r.width && r.height && r.top > hr.top + hr.height / 2) { low = Math.max(low, r.bottom); high = Math.min(high, r.top); } }
    const pad = 6, room = hr.bottom - low - 2 * pad;
    bar.style.bottom = (low === -Infinity || room >= h ? pad : Math.max(pad, hr.bottom - high + pad)) + 'px';
  }
  // Called for every awarded activity (replaces the old full-screen card). Mission/boss runs add their own stars and Next bar.
  function reward(a) {
    const game = rg(), e = window.app?.engine;
    // A stored award may complete after a new profile, station, or session starts.
    // Preserve the actual award and same-profile feedback, but never attach an old
    // result's Adventure navigation to a different screen or an active round.
    if (a.data?.profileId && game?.store?.current()?.id !== a.data.profileId) return true;
    const w = W(), award = a.award; toast(fill(w.xp, { n: award.xp }), 'xp'); if (award.coins) toast(fill(w.coins, { n: award.coins }), 'coin');
    for (const id of award.unlocks || []) toast('✓ ' + (rg().comboName?.(id) || id), 'gain');
    if (standaloneBout()) clearNext();
    else if (a.data?.mode !== 'fight' && a.data?.mode === e?.targetMode && game?.activity !== false && !e?.career?.active && (!run || run.ended) && !pendingAfter) showNext({ kind: 'free' });
    return true;
  }
  function watchNext() {
    const bar = document.getElementById('advNext'); if (!bar) return; placeNext();
    const e = window.app.engine; if (standaloneBout() || e.career.active || e.arena?.fightView !== bar._view || e.targetMode !== bar._mode) bar.remove();
  }

  // GOTR-0063: leave a running mission/boss run without opening the map (the modes menu decides where to go). Returns its chapter pin.
  // GOTR-0078: Brick (agent/dream-1 StoryCast) stands in the partner slot only during his bouts; always put the partner back.
  function restoreCast(r) { try { r?.restore?.(); } catch (x) { console.warn('adventure', x); } if (r) r.restore = null; }
  function leave() { if(document.querySelector('.sf-gym-result'))closeBeat(); if (!run) { clearNext(); return null; } restoreCast(run); const pin = CH[chapterOfId(run.id)]?.pin || null; if (!run.ended) { if (run.def.kind === 'lesson') window.AcademyStage?.stop(); run.ended = true; try { window.app.engine.career.finish(); } catch { /* none active */ } } cleanup(); run = null; pendingAfter = false; return pin; }
  function abort() { if (!run || (run.def.kind==='boss'&&run.view?.match?.result)) return; restoreCast(run); const e = window.app.engine; if (run.def.kind === 'lesson') window.AcademyStage?.stop(); run.ended = true; try { e.career.finish(); } catch { /* none active */ } backToTown(); }

  async function finishRun() {
    const r = run; if (!r || r.ended) return; r.ended = true; r.ui?.root.remove(); document.getElementById('advCalls')?.remove(); document.body.classList.remove('adv-calling');
    const store = r.ctx.store, before = A().statPoints(store.game()), res = await careerAction(store,{ type: 'adventure', adventure: 'mission', missionId: r.id, measured: { [r.mission.metric]: r.value } });
    if(!currentBout(r))return; // a save may finish after Home or a different profile
    const after = A().statPoints(store.game()), w = W();
    if (!res.ok) toast(w.err + res.error, 'bad');
    else {
      toast(res.stars ? starsText(res.best) + (res.newStars > 0 ? ' · ' + fill(w.newStars, { n: res.newStars }) : '') : w.none, res.stars ? 'gold' : '');
      for (const k of A().stats) if (after[k] > before[k]) toast(`${w.stat[k]} +${after[k] - before[k]}`, 'gain');
    }
    stamp();
    window.dispatchEvent(new CustomEvent('adventure-mission-result', { detail: { missionId: r.id, value: r.value, result: res } }));
    afterRun(r, { stars: res.ok ? res.stars : 0 });
  }

  function begin(ctx, id) {
    const mission = A().missions.find(m => m.id === id), def = DEFS[id]; if (!mission || !def) return false;
    cleanup(); run = { id, mission, def, ctx, profileId:ctx.store.current()?.id, value: 0, target: mission.thresholds[2], ended: false };
    if (def.calls && window.CallCore) run.caller = new window.CallCore.CallDrill(def.calls, { time: def.duration });
    hook(); strip(run); paintStrip(); paintCalls(); return true;
  }
  // GOTR-0056: story scenes are seen once per browser (a replay of the step shows the short lines instead).
  // Old saves retain their original seen-film flags; a newly created Adventure has its own film history.
  const sceneKey = (p, k) => p?.scopedStory ? 'gotr-scene-' + p.id + ':' + k : 'gotr-scene-' + k;
  const seen = k => { try { return localStorage.getItem(sceneKey(rg()?.store.current(), k)) === '1'; } catch { return false; } };
  const mark = k => { try { localStorage.setItem(sceneKey(rg()?.store.current(), k), '1'); } catch { /* fine without storage */ } };
  // GOTR-0078: the older Brick scenes star Mack as the Coach, so the Dream rematch plays none (Bruno speaks in the summary instead).
  const BOSS_SCENE = { brick: [null, 'dream_chapter_end'], king_hyena: ['hyena_intro', 'hyena_outro'] };

  // ---- GOTR-0069 story mode: BEFORE beat -> the step -> AFTER beat (on the map, never over the Fighter) -> Next ----
  const SF = () => window.StoryFlow, FW = () => SF().copy[lang()] || SF().copy.en;
  const snaps = {}; let pendingAfter = false, selectPin = null;
  const stepLabel = id => { const s = SF()?.find(id); if (!s) return ''; if (s.side) return `${FW().side} · ${T(s.title)}`; const st = SF().state(rg().store.game(), s.chapter), x = st.main.find(m => m.id === id); return `${x ? x.n + '. ' : ''}${T(s.title)}`; };
  const beatHost = () => document.querySelector('dialog[open].adv-dialog .adv-stage') || window.app?.engine?.stage || document.body;
  function closeBeat() { document.querySelector('.sf-gym-result')?.remove(); document.getElementById('sfBeat')?.remove(); }
  // Plain text on the map: kicker, title, up to three character lines, info lines and one row of buttons. No card, no box.
  function beat(o) {
    closeBeat();
    const gym = o.inGym || o.inShop ? mk('dialog',o.inShop ? 'sf-gym-result sf-otto-counter' : 'sf-gym-result') : null;
    // Every modal story beat owns the screen, including retry/results and
    // the shop counter. A prior training HUD must not show through it.
    if (gym) gym.classList.add('sf-gym-clean-hud');
    if (gym && o.docksPrompt) gym.classList.add('sf-docks-prompt');
    if (gym && o.marketPrompt) gym.dataset.marketPrompt = 'true';
    if (gym && o.gymPrompt) gym.dataset.gymPrompt = o.gymPrompt;
    const host = gym || beatHost(), el = mk('div', 'sf-beat'); el.id = 'sfBeat'; el.dir = document.documentElement.dir || 'ltr'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    const top = mk('div', 'sf-beat-top'), foot = mk('div', 'sf-beat-foot');
    if (o.kicker) top.append(mk('p', 'sf-beat-kicker', o.kicker)); if (o.title) top.append(mk('p', 'sf-beat-title', o.title));
    for (const l of (o.lines || []).slice(0, 3)) {
      const p = mk('p', 'sf-beat-line' + (l.who ? '' : ' sf-beat-narr')), St = window.AdventureStory;
      if (l.who && St) { p.append(St.bust(l.who)); const t = mk('span'); t.append(mk('strong', '', St.who[l.who].name[lang()]), document.createTextNode(' ' + l.text)); p.append(t); } else p.textContent = l.text;
      top.append(p);
    }
    for (const t of o.info || []) if (t) foot.append(mk('p', 'sf-beat-info' + (t.cls ? ' ' + t.cls : ''), t.text ?? t));
    const row = mk('div', 'sf-beat-acts');
    for (const [label, fn, main, keep] of o.buttons || []) row.append(btn(label, () => { if(!keep)closeBeat(); fn(); }, 'game-button adv-go ' + (main ? 'sf-beat-main' : 'adv-alt')));
    const dev=o.mission&&devSkipButton(o.mission);if(dev)row.append(dev);
    foot.append(row); el.append(top, foot); host.append(el);
    document.querySelector('.adv-card.open')?.classList.remove('open');
    if(gym){
      gym.setAttribute('aria-label',o.inShop || o.docksPrompt || o.marketPrompt ? o.title : T(L("Bruno's gym","המכון של ברונו","Зал Бруно")));
      gym.addEventListener('cancel',ev=>ev.preventDefault());
      document.body.append(gym);gym.showModal();
    }
    requestAnimationFrame(() => row.querySelector('.sf-beat-main')?.focus({ preventScroll: true }));
    return el;
  }
  const gearPrice = id => window.GameDomain?.gear?.find(x => x.id === id)?.price ?? 90;
  const goalLine = s => s.boss ? (s.id==='brick'&&A().storyRematchReady(rg()?.store.game()) ? `${FW().goal}: ${FW().boss}` : `${FW().goal}: ${FW().boss} · ${W().entry} ${A().bosses.find(b => b.id === s.id).entry}`) : s.goal ? `${FW().goal}: ${fill(T(s.goal), { price: gearPrice('heavy_bag') })}` : `${FW().goal}: ${goalText(s.id, A().missions.find(m => m.id === s.id).thresholds[2])}`;
  const standLine = s => s?.stand ? { text: fill(FW().stand, { t: T(s.stand) }), cls: 'sf-beat-stand' } : null;
  // A step's spoken lines, following the first Brick fight (GOTR-0078): AdventureStory.pick(id, kind, 'won' | 'lost').
  const said = (id, kind, variant) => (window.AdventureStory?.pick?.(id, kind, variant) || window.AdventureStory?.lines[id]?.[kind] || []).map(l => ({ who: l.who, text: T(l.text) }));
  const coins = () => { try { return window.GameDomain?.wallet(rg().store.game()).coins ?? 0; } catch { return 0; } };
  const kickerOf = (g, s) => { const st = SF().state(g, s.chapter); return `${fill(FW().chapter, { n: s.chapter, c: T(SF().titles[s.chapter]) })} — ${s.side ? FW().side : fill(FW().stepOf, { i: st.main.find(m => m.id === s.id)?.n || 1, n: st.total })}`; };
  // ---- GOTR-0122 story walks (owner 2026-11-25): when the next Chapter 1 step happens at another place than where the last
  // film ended (FreeWalkCore.STORY_WALKS), the story goes on as a walk in the town: free walk opens where the film ended, the
  // destination set, and walking into its ring starts the step once (free-walk.js ticket -> start -> before, walk now done).
  // A device that cannot show the walk gets the old direct transition (the walk is marked done), so the story never blocks.
  const FWalk = () => window.FreeWalk;
  const walkFilms = { docks_fight: 'dream_offer', fair_kai: 'dream_fair_invite' };
  const needsWalkFilm = id => !!(walkFilms[id]&&!seen(walkFilms[id])&&window.StoryScenes?.sceneIds?.includes(walkFilms[id]));
  // Story transitions share the one canvas. Keep the arena underneath covered
  // while a save or venue transaction runs. Destination dialogs open above it.
  let handoff = null;
  function coverHandoff(label = T(L('Loading…','טוען…','Загрузка…'))) {
    if (!handoff) {
      const dlg = mk('dialog','sf-gym-transition'), status = mk('p','',label);
      dlg.lang=lang(); dlg.dir='ltr'; dlg.setAttribute('aria-label',label);
      status.setAttribute('role','status'); dlg.append(status);
      dlg.addEventListener('cancel',ev=>ev.preventDefault());
      document.body.append(dlg); dlg.showModal();
      handoff={dlg,users:0};
    }
    const h=handoff;h.users++;
    let released=false;
    return () => {
      if(released)return;released=true;
      if(--h.users===0){ if(handoff===h)handoff=null;h.dlg.close();h.dlg.remove(); }
    };
  }
  async function coverWhile(work,label) {
    const release=coverHandoff(label);
    try {return await work();} finally {release();}
  }
  // Give the configured arena a paint opportunity while it remains covered.
  const arenaPaint = () => new Promise(resolve=>{
    const timer=setTimeout(resolve,400);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve();}));
  });
  const rendererRetryWalk = id => ['buy_heavy_bag','docks_fight','advanced_training','market_robber','fair_back_gym'].includes(id);
  function walkGate(id) {
    const F = FWalk(), w = F?.storyWalk?.(), film = walkFilms[id], S = window.StoryScenes;
    if (!w || w.step !== id) return false;
    if (!F.available?.()) {
      if(rendererRetryWalk(id)){showFairWalkRetry(F,id,rg()?.store.current()?.id);return true;}
      return false;
    }
    if (needsWalkFilm(id)) {
      if (S.playing === film) return true;
      const profile = rg()?.store.current()?.id;
      closeBeat(); cleanup(); rg()?.close?.();
      S.play(film,{onDone:result=>{
        if(result?.replaced || !profile || rg()?.store.current()?.id!==profile || F.storyWalk()?.step!==id) return;
        mark(film);
        if(id==='docks_fight')walkGate(id);else startStoryWalk(id);
      }});
      return true;
    }
    return startStoryWalk(id);
  }
  // Only a real fresh bus arrival that attempted the city may claim the
  // recovery route on Continue. Existing saves with an unfinished Bruno
  // objective can also have no walk record, but must keep their saved street position.
  const freshArrivalRetryProfiles=new Set();
  const freshArrivalRetryKey=profile=>'gotr.adv.arrival-retry.'+profile;
  function markFreshArrivalRetry(profile, pending){
    if(!profile)return;
    if(pending)freshArrivalRetryProfiles.add(profile);else freshArrivalRetryProfiles.delete(profile);
    try{
      if(pending)localStorage.setItem(freshArrivalRetryKey(profile),'1');
      else localStorage.removeItem(freshArrivalRetryKey(profile));
    }catch{}
  }
  function hasFreshArrivalRetry(profile){
    if(!profile)return false;
    if(freshArrivalRetryProfiles.has(profile))return true;
    try{return localStorage.getItem(freshArrivalRetryKey(profile))==='1';}catch{return false;}
  }
  function showFairWalkRetry(F, id, profile, arrivalStart=false) {
    if (document.querySelector('dialog.sf-fair-walk-retry[open]')) return;
    const copy = T(L('The city could not open. Retry the walk or return to the main menu.',
      'לא הצלחנו לפתוח את העיר. אפשר לנסות שוב או לחזור לתפריט הראשי.',
      'Не удалось открыть город. Попробуйте снова или вернитесь в главное меню.'));
    const label = T(L('Adventure','הרפתקה','Приключение'));
    const dlg = mk('dialog','game-dialog sf-fair-walk-retry'), title = mk('h2','',label);
    const retry = mk('button','game-button adv-go',T(L('Retry','ניסיון נוסף','Повторить')));
    const menu = mk('button','game-button adv-go adv-alt',T(L('Main menu','תפריט ראשי','Главное меню')));
    dlg.dir='ltr'; dlg.lang=lang(); dlg.setAttribute('aria-label',label);
    retry.type=menu.type='button';
    const close=()=>{dlg.close?.();dlg.remove();};
    menu.onclick=()=>{close();window.gotrBoot?.adventure?.(null);
      if(arrivalStart||rendererRetryWalk(id))void window.GameMainMenu?.returnToMainMenu?.();
      else rg()?.home?.();
    };
    retry.onclick=async()=>{
      if(rg()?.store.current()?.id!==profile || F.storyWalk?.()?.step!==id){close();return;}
      retry.disabled=menu.disabled=true;
      let ok=false;try{
        if(rendererRetryWalk(id)&&!F.available?.())await window.app?.engine?.ensureTrainingBoxer?.();
        if(rg()?.store.current()?.id===profile&&F.storyWalk()?.step===id){
          if(id==='docks_fight'&&needsWalkFilm(id)&&F.available?.()){close();walkGate(id);return;}
          if(!rendererRetryWalk(id)||F.available?.())ok=!!await F.open({walk:id,quality:'low',...(arrivalStart?{arrivalStart:true}:{})});
        }
      }catch(error){console.warn('retry story walk',error);}
      if(ok&&arrivalStart)markFreshArrivalRetry(profile,false);
      if(ok || rg()?.store.current()?.id!==profile){close();return;}
      retry.disabled=menu.disabled=false;
    };
    dlg.addEventListener('cancel',ev=>{ev.preventDefault();if(!menu.disabled)menu.onclick();});
    dlg.append(title,mk('p','',copy),retry,menu);document.body.append(dlg);dlg.showModal();
  }
  function startStoryWalk(id) {
    const F = FWalk(), w = F?.storyWalk?.(); if (!w || w.step !== id || !F.available?.()) return false;
    closeBeat(); cleanup();
    // A paid Otto exit uses the same bounded recovery as Home Continue, but
    // begins at Otto unless this specific story walk already has a saved position.
    if (id === 'bag_drill' && rg()?.retryPaidBagWalk?.()) return true;
    const profile = rg()?.store.current()?.id;
    const direct = () => {
      if (!profile || rg()?.store.current()?.id!==profile || F.storyWalk?.()?.step!==id) return;
      // Do not pretend an unwalked route arrived when the city renderer failed.
      // Keep the trip to Otto (and the existing exhibition routes) retryable.
      if(id==='fair_kai' || id==='fair_back_gym'){showFairWalkRetry(F,id,profile);return;}
      if(rendererRetryWalk(id)){showFairWalkRetry(F,id,profile);return;}
      try { F.arrive?.(id); } catch { /* the save of the walk is optional */ }
      before(gameCtx(), id, { walked: true });
    };
    void coverWhile(async()=>{
      let ok=false;try{ok=await F.open({walk:id});}catch(x){console.warn('story walk',x);}
      if(!ok)direct();
    });
    return true;
  }
  /** After a story event: the walk the story waits for now (if any) opens at once. */
  const walkOn = () => { const w = FWalk()?.storyWalk?.(); return !!w && walkGate(w.step); };
  const currentBout = r => run === r && !!r.profileId && r.ctx.store.current()?.id === r.profileId;
  // Both bouts end inside Bruno's gym. Continue on its doorstep, not on
  // the legacy chapter map. Keep the chapter result available on request.
  async function openBrickStreet(stillHere, summary) {
    const F = FWalk();
    if (!F?.available?.() || F.busy?.()) return false;
    const opts = { start: 'bruno', fromGymFight: true, ...(summary ? { summary } : {}) };
    for (let attempt = 0; attempt < 2 && stillHere(); attempt++) {
      try {
        if (await F.open(attempt ? { ...opts, quality: 'low' } : opts)) return true;
      } catch (err) { console.warn('Brick street return', err); F.close?.('quiet'); }
    }
    return false;
  }
  async function brickStreet(r, fallback, summary = null) {
    if (!currentBout(r)) return;
    cleanup(); closeBeat();
    const stillHere = () => currentBout(r) && !window.StoryScenes?.playing;
    const opened = await openBrickStreet(stillHere, summary);
    // A failed town renderer must still leave a usable Next/Retry result.
    if (stillHere()) {
      run = null; pendingAfter = false;
      if (opened) rg().activity = false;
      else fallback();
    }
  }
  function brickChapterReturn(ctx, profile, cinematic) {
    const fallback = () => chapterSummary(1, !cinematic || !!cinematic.error || !!cinematic.skipped);
    return {fallback,summary:{
      label: () => fill(FW().complete, { n: 1 }),
      open: () => { if (ctx.store.current()?.id === profile) openMap(pinOf(1), fallback); }
    }};
  }
  // An automatic Chapter 1 exit uses the saved street/quest rather than
  // constructing the map behind a modal. Explicit Map and replay controls are
  // untouched. If the renderer cannot resume, retain the local retry/exit.
  async function returnToStoryCity(ctx, fallback) {
    const profile=ctx.store.current()?.id,F=FWalk();
    if(rg())rg().activity=false;
    const stillHere=()=>!!profile&&ctx.store.current()?.id===profile&&!window.StoryScenes?.playing&&!run&&window.gotrBoot?.mode?.()!=='train';
    cleanup();closeBeat();rg()?.close?.();
    if(!stillHere())return false;
    if(F?.playing)return true;
    for(let attempt=0;attempt<2&&F?.available?.()&&stillHere();attempt++){
      try{
        if(await F.open({start:'resume',resumePosition:true,storyReturn:true,...(attempt?{quality:'low'}:{})}))return true;
      }catch(error){console.warn('story return',error);F.close?.('quiet');}
    }
    if(stillHere())fallback?.();
    return false;
  }
  // A successful first bout (win or loss) saves the start of the gym shift.
  // Keep its Next button in the gym. Replays after the shift may still return
  // to the street; a reload may display the same result without re-awarding it.
  function firstBrickAtGym(at) {
    const g=rg()?.store?.game(),next=g&&SF()?.nextAfter(g,'first_brick');
    if(!g || !['clean_gym','night_shadow','night_bag','dream_apology','first_brick'].includes(next))return false;
    const panel=afterBeat('first_brick',{...at,inGym:true});
    return !!panel;
  }
  // The outcome of the first paid victory is already saved. Keeping the
  // presentation latch separate means restarting a scene can never pay again.
  const victoryFilms={
    docks_fight:{key:'docks',scene:'dream_docks_after',next:'advanced_training',checkpoint:'film'},
    market_robber:{key:'market',scene:'dream_market_reward',next:'buy_heavy_bag',checkpoint:'market'},
    brick:{key:'brick',scene:'dream_chapter_end',next:'curb_footwork',chapter:2,checkpoint:'brick'}
  };
  const victoryFilmKey=(profile,id)=>'gotr.adv.'+victoryFilms[id].key+'-victory.'+profile;
  function markVictoryFilm(profile,id,pending){
    if(!profile)return;
    try {
      const key=victoryFilmKey(profile,id);
      if(pending)localStorage.setItem(key,'1');
      else localStorage.removeItem(key);
    }catch{ /* film still runs in the live bout */ }
  }
  function resumeVictoryFilm(){
    const ctx=gameCtx(),g=ctx.store.game(),profile=ctx.store.current()?.id,S=window.StoryScenes;
    if(!profile||!g||FWalk()?.playing||run||S?.playing)return false;
    for(const [id,v] of Object.entries(victoryFilms)){
      if(lsGet(victoryFilmKey(profile,id))!=='1')continue;
      // A marker can survive a failed save; never fake a win or rewind a later step.
      if(!A().dreamDone(g,id)||SF()?.state(g,v.chapter??1)?.current?.id!==v.next){markVictoryFilm(profile,id,false);continue;}
      if(!S?.sceneIds?.includes(v.scene))return false;
      window.gotrBoot?.checkpoint?.(v.checkpoint);
      rg()?.close?.();
      S.play(v.scene,{outcome:'win',onDone(result){
        if(result?.replaced||ctx.store.current()?.id!==profile)return;
        if(!result?.error)markVictoryFilm(profile,id,false);
        const panel=()=>afterBeat(id,{ok:true,won:true,coins:0,inGym:id!=='market_robber'});
        void coverWhile(async()=>{
          if(id==='docks_fight')return returnToStoryCity(ctx,panel);
          const stillHere=()=>ctx.store.current()?.id===profile&&!FWalk()?.playing&&!run&&!S.playing&&window.gotrBoot?.mode?.()!=='train';
          if(!stillHere())return;
          cleanup();closeBeat();rg()?.close?.();
          if(id==='brick'){
            const {fallback,summary}=brickChapterReturn(ctx,profile,result);
            if(!await openBrickStreet(stillHere,summary)&&stillHere())fallback();
          }else if(!await openMarketStreet(stillHere)&&stillHere())panel();
        });
      }});
      return true;
    }
    return false;
  }
  // This is playback bookkeeping only, scoped to the current career and tab.
  function marketFilmState(profile, value) {
    if(!profile)return null;
    try {
      const key='gotr.market-film.'+profile;
      if(value)sessionStorage.setItem(key,value);
      return sessionStorage.getItem(key);
    } catch { return null; }
  }
  function resumeMarketEntry() {
    if(!FWalk()?.marketArrived?.() || window.StoryScenes?.playing)return false;
    const ctx=gameCtx();
    // Only a known pre-frame interruption qualifies for one automatic replay.
    // Existing saves without this evidence, a played film, or repeated
    // interruptions get the recoverable chooser instead of a reload loop.
    const profile=ctx?.store.current()?.id;
    if(marketFilmState(profile)==='pending'){
      marketFilmState(profile,'retrying');
      if(before(ctx,'market_robber',{walked:true,retryMarket:true}))return true;
    }
    return before(ctx,'market_robber',{walked:true,missingFilm:true});
  }
  function resumeOttoEntry(recovery=false) {
    const F=FWalk(),ctx=gameCtx();
    if(!ctx||F?.playing||window.StoryScenes?.playing||
       !(recovery?F?.storyArrived?.('buy_heavy_bag'):F?.lateVenueAtSavedPosition?.('buy_heavy_bag')))return false;
    // A real arrival already happened. Restore the existing interactive counter
    // without replaying the larger shop film or inferring a purchase.
    shop(ctx,'buy_heavy_bag',{counter:true});
    return true;
  }
  // The fair return and Continue share the same local gym retry. A
  // failed arena transaction must not schedule a later exit to the map.
  async function startMorningWarmup(ctx) {
    const profile=ctx.store.current()?.id;
    const ready=await launch(ctx,'morning_prep',{walked:true,chapterShown:true,stayAtVenue:true});
    if(!profile||ctx.store.current()?.id!==profile)return false;
    if(ready===false)return before(ctx,'morning_prep',{walked:true,chapterShown:true,missingFilm:true});
    return ready===true;
  }
  function resumeMorningGym() {
    const F=FWalk(),ctx=gameCtx(),g=ctx?.store.game(),flow=SF();
    if(!g||F?.playing||window.StoryScenes?.playing||
       flow?.state(g,1)?.current?.id!=='morning_prep'||!A().dreamDone(g,'fair_back_gym'))return false;
    void coverWhile(()=>startMorningWarmup(ctx));
    return true;
  }
  function resumeReadyRematch() {
    const F=FWalk(),ctx=gameCtx(),g=ctx?.store.game(),flow=SF();
    if(!g||F?.playing||window.StoryScenes?.playing||(run&&!run.ended)||!isStoryRematch(g))return false;
    // Passing the morning pads leaves Aryeh inside this gym. Continue should
    // offer the existing rematch prelude at that venue, not stream the city.
    return before(ctx,'brick',{walked:true});
  }
  function isStoryRematch(g){
    return !!g&&SF()?.state(g,1)?.current?.id==='brick'&&A().storyRematchReady(g)&&!A().bossWon(g,'brick');
  }
  function resumeFairHome() {
    const F=FWalk(),ctx=gameCtx();
    if(!ctx||F?.playing||!F?.storyArrived?.('fair_back_gym')||window.StoryScenes?.playing)return false;
    return before(ctx,'fair_back_gym',{walked:true});
  }
  function resumeLateVenue(id) {
    const F=FWalk(),ctx=gameCtx();
    if(!ctx||F?.playing||run||window.StoryScenes?.playing)return false;
    const steps=id?[id]:['docks_fight','advanced_training'];
    for(const step of steps){
      if(!['docks_fight','advanced_training'].includes(step)||!(id?F?.storyArrived?.(step):F?.lateVenueAtSavedPosition?.(step)))continue;
      window.gotrBoot?.checkpoint?.(step==='docks_fight'?'docks-entry':'advanced-entry');
      return before(ctx,step,{walked:true});
    }
    return false;
  }
  function resumeBagEntry() {
    const F=FWalk(),ctx=gameCtx(),g=ctx?.store.game();
    if(!g||F?.playing||!F?.storyArrived?.('bag_drill')||
       !window.GameDomain?.ownsGear(g,'heavy_bag')||window.StoryScenes?.playing)return false;
    return before(ctx,'bag_drill',{walked:true,resumeBag:true});
  }
  // Bruno can be reached by walking, watching/skipping his film, or a
  // confirmed DEV completion. They share one covered first-bout handoff:
  // the idle training stage is not a valid successor on a slow/faulty device.
  async function enterFirstBrick(ctx) {
    const profile=ctx.store.current()?.id;
    if(!profile||SF()?.state(ctx.store.game(),1)?.current?.id!=='first_brick')return false;
    window.gotrBoot?.checkpoint?.('first-brick-start');
    const ready=await launch(ctx,'first_brick',{walked:true,chapterShown:true}).catch(error=>{
      console.warn('first Brick handoff',error);return false;
    });
    if(ctx.store.current()?.id!==profile)return false;
    if(ready===true){await arenaPaint();return true;}
    return resumeFirstBrickStart();
  }
  function resumeFirstBrickStart() {
    const ctx=gameCtx(),g=ctx.store.game(),flow=SF();
    // A completed Bruno introduction is the only state that may bypass town
    // here. Neither interrupted dialogue nor a saved bout result may re-enter.
    if(!g||!flow?.doneOf(g,flow.find('dream_gym_talk'))||
       flow.state(g,1)?.current?.id!=='first_brick'||flow.firstBrick(g)||
       window.StoryScenes?.playing||FWalk()?.playing||run)return false;
    window.gotrBoot?.checkpoint?.('first-brick-start');
    return before(ctx,'first_brick',{walked:true,chapterShown:true,brickRecovery:true});
  }
  function resumeFirstBrickGym() {
    const ctx=gameCtx(),g=ctx?.store.game(),outcome=g&&SF()?.firstBrick(g);
    if(!outcome)return false;
    if(SF().nextAfter(g,'first_brick')==='clean_gym'){
      void coverWhile(()=>launch(ctx,'clean_gym',{walked:true}));
      return true;
    }
    return firstBrickAtGym({ok:true,won:outcome==='won'});
  }
  function resumeNightGym() {
    const ctx=gameCtx(),g=ctx?.store.game(),flow=SF();
    if(!g||!flow?.firstBrick(g)||run||FWalk()?.playing||window.StoryScenes?.playing)return false;
    const step=flow.state(g,1)?.current?.id;
    if(step==='clean_gym')return resumeFirstBrickGym();
    const previous={night_shadow:'clean_gym',night_bag:'night_shadow',dream_apology:'night_bag'}[step];
    return !!previous&&!!continueNightGym(previous,step);
  }
  async function openMarketStreet(stillHere){
    const F=FWalk();
    for(let i=0;i<2&&F?.available?.()&&stillHere();i++){
      try{
        // Close a failed City run before retrying once in low graphics.
        if(await F.open({start:'market_stall',marketReturn:true,...(i?{quality:'low'}:{})}))return true;
      }catch(err){console.warn('Market street return',err);F.close?.('quiet');}
    }
    return false;
  }
  // After Fang, return directly to the market on either outcome.
  async function marketStreet(r,fallback){
    if(!currentBout(r))return;
    cleanup();closeBeat();
    const opened=await openMarketStreet(()=>currentBout(r)&&!window.StoryScenes?.playing);
    if(currentBout(r)){
      run=null;pendingAfter=false;
      if(opened)rg().activity=false;
      else fallback();
    }
  }
  // The arrival film ends when the Fighter sets off from the bus (dream-core.js: he leaves the kerb at 14.8 s, the walk cut at 15.6 s);
  // the player walks on to the gym in the town.
  const OPENING_CUT = 15.6;
  let walkResumed = false;
  // BEFORE beat: the step's scene the first time, otherwise 1-2 lines from the Coach or the character who asks; then the step.
  // GOTR-0078: film steps start with the picture at once (never text first).
  function before(ctx, id, o = {}) {
    closeBeat(); const s = SF()?.find(id), g = ctx.store.game(); if (!s || !g) return false;
    const force=!!o.force&&devMode()&&!devBlock(g,id);
    if (A().blockedByGymShift(g,id) || (!SF().playable(g,id) && !force)) return false;
    if (!o.walked && !force && walkGate(id)) return true; // GOTR-0122: the step happens at another place: walk there first
    if(id==='fair_kai' && !o.walked && !force && !SF().doneOf(g,s)) {
      toast(T(L('Open the city to visit Kai’s exhibition.','פתח את העיר כדי לבקר בתערוכה של קאי.','Открой город, чтобы побывать на выставке Кая.')),'bad');
      return false;
    }
    const d = DEFS[id];
    if (d?.kind === 'film') { launch(ctx, id, o); return true; }
    if (d?.kind === 'buy') { shop(ctx, id); return true; }
    if (id === 'clean_gym' && !o.missingFilm && !o.lead) { launch(ctx, id, o); return true; } // the picture at once, no text first
    if(id==='docks_fight')void window.RourkeCombatVisual?.prepare();
    const S=window.StoryScenes, marketPrelude=id==='market_robber'&&!SF().doneOf(g,s),
      bagPrelude=id==='bag_drill'&&!SF().doneOf(g,s),
      lateVenuePrelude=(id==='docks_fight'||id==='advanced_training')&&!SF().doneOf(g,s),
      rematchPrelude=id==='brick'&&s.boss&&A().storyRematchReady(g)&&!A().bossWon(g,'brick'),
      profile=ctx.store.current()?.id;
    const sc=!o.missingFilm&&s.scene&&S&&(marketPrelude||!seen(s.scene))&&(S.sceneIds || []).includes(s.scene)?s.scene:null;
    const heading=!o.chapterShown&&chapterEntry(ctx,s,g);
    if(heading&&!sc){
      titleCard(heading.text,1900,()=>{if(heading.mark())before(ctx,id,{...o,chapterShown:true});});
      return true;
    }
    const go=async()=>{
      if(d?.kind==='talk'){const r=await recordStory(ctx,id);afterBeat(id,{ok:r.ok});return;}
      if(!sc){
        if(o.brickRecovery){
          await coverWhile(()=>enterFirstBrick(ctx));
        }
        else if(marketPrelude)await coverWhile(async()=>{
          const ready=await launch(ctx,id,o);
          if(ready===false)before(ctx,id,{...o,walked:true,missingFilm:true});
          else if(ready===true){await arenaPaint();window.gotrBoot?.checkpoint?.(null);}
        });
        else if(id==='morning_prep')await coverWhile(()=>startMorningWarmup(ctx));
        else if(id==='night_shadow')await coverWhile(async()=>{
          if(ctx.store.current()?.id!==profile)return;
          const ready=await launch(ctx,id,{...o,stayAtVenue:true});
          if(ready===false&&ctx.store.current()?.id===profile)
            before(ctx,id,{...o,walked:true,chapterShown:true,missingFilm:true});
        });
        else if(id==='advanced_training')await coverWhile(async()=>{
          const ready=await launch(ctx,id,{...o,stayAtVenue:true});
          if(rg()?.store.current()?.id!==profile)return;
          if(ready===false)before(ctx,id,{...o,walked:true,chapterShown:true,missingFilm:true});
          else if(ready===true&&run?.id===id&&!run.ended)window.gotrBoot?.checkpoint?.(null);
        });
        else if(id==='docks_fight')await coverWhile(async()=>{
          if(await launch(ctx,id,o)===false&&rg()?.store.current()?.id===profile)
            before(ctx,id,{...o,walked:true,missingFilm:true});
          else if(run?.id===id&&!run.ended)await arenaPaint();
        });
        else if(rematchPrelude)await coverWhile(async()=>{
          const ready=await launch(ctx,id,o);
          if(ready===false&&rg()?.store.current()?.id===profile)
            before(ctx,id,{...o,walked:true,missingFilm:true});
          else if(ready===true)await arenaPaint();
        });
        else launch(ctx,id,o);
        return;
      }
      if(!marketPrelude&&!bagPrelude&&!rematchPrelude&&!lateVenuePrelude&&id!=='night_shadow')mark(sc);
      if(heading&&!heading.mark())return;
      if(marketPrelude){
        marketFilmState(profile,o.retryMarket?'retrying':'pending');
        window.gotrBoot?.checkpoint?.('market-entry');
      }
      if(bagPrelude&&FWalk()?.storyArrived?.(id))window.gotrBoot?.checkpoint?.('bag-entry');
      if(lateVenuePrelude&&FWalk()?.storyArrived?.(id))window.gotrBoot?.checkpoint?.(id==='docks_fight'?'docks-entry':'advanced-entry');
      S.play(sc,{chapterHeading:heading?.text,outcome: SF().firstBrick(g) || undefined,
        onFirstFrame:marketPrelude?()=>marketFilmState(profile,'shown'):undefined,onDone:result=>{
        if(result?.replaced||!profile||rg()?.store.current()?.id!==profile)return;
        if(marketPrelude)marketFilmState(profile,result?.error?'failed':'settled');
        if((marketPrelude||lateVenuePrelude||id==='night_shadow')&&result?.error){
          // If the cinematic renderer cannot start, show the existing story
          // lines and an explicit start button instead of silently auto-starting.
          before(ctx,id,{...o,walked:true,missingFilm:true});return;
        }
        // An interrupted opening remains unseen, so Continue can replay
        // the existing film instead of replacing it with a new Fight prompt.
        if(marketPrelude||(bagPrelude||rematchPrelude||lateVenuePrelude||id==='night_shadow')&&!result?.error)mark(sc);
        void coverWhile(async()=>{
          const ready=await launch(ctx,id,['night_shadow','advanced_training'].includes(id)?{...o,stayAtVenue:true}:o);
          if(marketPrelude&&ready===true)window.gotrBoot?.checkpoint?.(null);
          if(lateVenuePrelude&&ctx.store.current()?.id===profile){
            const active=run?.id===id&&!run.ended;
            if(active){await arenaPaint();if(id!=='docks_fight')window.gotrBoot?.checkpoint?.(null);return;}
          }
          if(ready===false && (marketPrelude||bagPrelude||rematchPrelude||d?.kind==='story_fight')) before(ctx,id,{...o,resumeBag:false,walked:true,missingFilm:true});
          else if(ready===false&&id==='night_shadow')before(ctx,id,{...o,walked:true,missingFilm:true});
          else if(ready===false&&id==='advanced_training')before(ctx,id,{...o,walked:true,chapterShown:true,missingFilm:true});
          else if(['story_fight','training','coach_round'].includes(d?.kind)||s.boss) await arenaPaint();
        });
      }});
    };
    if (sc && !o.lead) { go(); return true; }
    if(bagPrelude&&o.resumeBag){
      // Older saves marked the film when it opened. A completed/seen film
      // should not force another walk or require confirmation before the drill.
      window.gotrBoot?.checkpoint?.('bag');
      void coverWhile(async()=>{
        if(await launch(ctx,id,{walked:true,chapterShown:true})===false&&rg()?.store.current()?.id===profile)
          before(ctx,id,{walked:true,missingFilm:true});
      });
      return true;
    }
    const lines = []; if (o.lead) lines.push({ text: T(o.lead) });
    if (!sc) lines.push(...said(id, 'intro', SF().firstBrick(g)).slice(0,id==='bag_drill'?7:2));
    const label = d?.kind === 'talk' ? FW().cont : d?.kind === 'story_fight' || s.boss ? FW().fight : FW().go;
    // a finished step that ended with a film can show it again (GOTR-0087)
    const again = d?.after && SF().doneOf(g, s) && S && (S.sceneIds || []).includes(d.after) ? [[T(L('Watch the scene ▶', 'לצפות בסצנה ◀', 'Смотреть сцену ▶')), () => { rg()?.close?.(); S.play(d.after, { onDone: () => openMap(CH[chapterOfId(id)]?.pin) }); }]] : [];
    // Gym briefings can appear over a still-mounted arena. Their dialog,
    // not the previous arena's pads, owns the input until the briefing closes.
    const gymPrompt = (['first_brick','clean_gym','bag_drill'].includes(id)||rematchPrelude||(s.chapter===1&&['training','coach_round'].includes(d?.kind))) && !FWalk()?.playing &&
      beatHost() === window.app?.engine?.stage ? id : null;
    const docksPrompt = id==='docks_fight'&&!FWalk()?.playing;
    const marketPrompt = marketPrelude && !sc && !FWalk()?.playing;
    const retryMarketFilm = marketPrompt && S?.sceneIds?.includes(s.scene)
      ? [[T(L('Watch market scene ▶','לצפות בסצנת השוק ◀','Смотреть сцену на рынке ▶')), () => {
        if(ctx.store.current()?.id===profile)before(ctx,id,{walked:true,chapterShown:true});
      }]] : [];
    beat({ kicker: kickerOf(g, s), title: T(s.title), lines, info: [goalLine(s), standLine(s)], mission:id,
      inGym:!!gymPrompt||docksPrompt||marketPrompt, gymPrompt, docksPrompt, marketPrompt, buttons: [[label, go, true], ...retryMarketFilm, ...again, [o.brickRecovery||rematchPrelude?T(L('Main menu','תפריט ראשי','Главное меню')):FW().back, () => { if(o.brickRecovery||rematchPrelude){if(rematchPrelude)leave();window.gotrBoot?.adventure?.(null);window.GameMainMenu?.show?.();} }]] });
    return true;
  }
  // Records a story event (film, talk, story fight, purchase) in the save. Returns the action result.
  async function recordStory(ctx, id, outcome) {
    const res = await careerAction(ctx.store,{ type: 'adventure', adventure: 'story', step: id, ...(outcome ? { outcome } : {}) });
    if (!res.ok) toast(W().err + res.error, 'bad'); else { stamp(); rg()?.apply?.(); }
    return res;
  }
  // Portrait conversation (the fallback while a film is missing, and the talk steps): pages of up to three lines, tap Next.
  function conversation(g, s, pages, done, o={}) {
    const page = i => beat({ kicker: kickerOf(g, s), title: T(s.title), lines: pages[i], info: i === pages.length - 1 ? [standLine(s)] : [], inGym:!!o.inGym, buttons: [[i < pages.length - 1 ? FW().cont : FW().go, () => i < pages.length - 1 ? page(i + 1) : done(), true], [FW().skipBtn, done]] });
    pages = pages.filter(p => p.length).reduce((out, p) => { const last = out[out.length - 1]; if (last && last.length + p.length <= 3) last.push(...p); else out.push([...p]); return out; }, []);
    if (!pages.length) { done(); return; } page(0);
  }
  // Film steps (beats 0-1). The 3D scene comes from agent/dream-1 (StoryScenes ids dream_opening / dream_gym_talk); without it the
  // lines are shown as a portrait conversation. Skip always advances. On the first run the films chain: arrival -> talk -> Brick.
  function playFilm(ctx, id) {
    const S = window.StoryScenes, d = DEFS[id], s = SF().find(id), g = ctx.store.game(), fresh = !SF().doneOf(g, s);
    const profile=ctx.store.current()?.id, active=()=>!!profile&&ctx.store.current()?.id===profile;
    const finish = async res => {
      if (res?.replaced||!active()) return;
      // Closing the film restores the shared canvas before the async venue
      // transaction completes. Cover it until the real bout owns the stage.
      const firstFight = fresh && id === 'dream_gym_talk';
      const label=firstFight ? T(L('Getting the bout ready…','מתכוננים לקרב…','Подготовка к бою…')) : undefined;
      return coverWhile(async()=>{
        // A replay must not write the player's Adventure progress again.
        if (fresh) {
          const r=await recordStory(ctx, id);
          if(!r.ok){if(ctx.store.current()?.id===profile)fallback();return;}
        }
        if(ctx.store.current()?.id!==profile) return;
        if(firstFight)window.gotrBoot?.checkpoint?.('first-brick-start');
        if(fresh&&id==='dream_arrival'&&res?.reloadArrival){
          // The ordinary user-requested skip is saved above. The existing
          // same-profile arrival recovery consumes this token after reload.
          window.gotrBoot?.checkpoint?.('arrival');
          window.location.reload();
          return;
        }
        await filmDone(ctx, id, res, fresh);
      },label);
    };
    const streetCut = id === 'dream_arrival' && FWalk()?.available?.();
    const until = streetCut ? OPENING_CUT : undefined; // GOTR-0122
    const chapterHeading=id==='dream_arrival'?chapterTitle(1):undefined;
    const fallback=()=>{
      if(!active())return;
      const fb=SF().firstBrick(g);
      conversation(g,s,[said(id,'intro',fb),said(id,'outro',fb)],()=>finish({id,skipped:true,fallback:true}),{inGym:id==='dream_apology'||id==='dream_gym_talk'});
    };
    if (S && (S.sceneIds || []).includes(d.scene)) {
      if(window.StoryScenes?.playing===d.scene)return;
      rg()?.close?.();mark(d.scene);
      if(fresh&&id==='fair_back_gym'&&FWalk()?.storyArrived?.(id))window.gotrBoot?.checkpoint?.('fair-home');
      S.play(d.scene,{onDone:result=>{
        if(result?.replaced||!active())return;
        if (result?.error && (id==='dream_gym_talk'||id==='dream_apology'||id==='fair_kai'||id==='fair_back_gym')) fallback();
        else finish(result);
      },until,chapterHeading,recoverOpeningGraphics:!!(streetCut&&fresh)});return;
    }
    if(chapterHeading)titleCard(chapterHeading,1900,fallback);else fallback();
  }
  // The cut ends at the bus stop, not on the map. A transient renderer/asset
  // handoff failure must not skip the street or mark the Bruno walk as completed.
  async function arrivalStreet(ctx, fresh) {
    // Safari's missing deviceMemory must not select the heavy town on
    // first entry just after the 3D film. Use the existing low recovery
    // budget up front on Apple touch devices; other city entries are intact.
    const appleTouch = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform || '');
    if(fresh&&appleTouch)window.app?.engine?.renderer?.renderLists?.dispose?.();
    const profile = ctx.store.current()?.id, F = FWalk();
    const sameProfile = () => !!profile && ctx.store.current()?.id === profile;
    let supported=false;
    const fallback = () => {
      if (!sameProfile() || window.StoryScenes?.playing || F?.playing) return;
      if(fresh&&supported&&F.storyWalk?.()?.step==='dream_gym_talk'){
        markFreshArrivalRetry(profile,true);
        window.gotrBoot?.checkpoint?.('arrival');
        showFairWalkRetry(F,'dream_gym_talk',profile,true);
        return;
      }
      if (fresh) { markFreshArrivalRetry(profile,false); snaps.dream_gym_talk = { done: false, stars: 0, level: A().level(ctx.store.game()) }; playFilm(ctx, 'dream_gym_talk'); }
      else afterBeat('dream_arrival', { ok:true,inGym:true });
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!sameProfile() || window.StoryScenes?.playing) return;
      if (F?.available?.()) {
        supported=true;
        if(fresh&&F.storyWalk?.()?.step==='dream_gym_talk')markFreshArrivalRetry(profile,true);
        const opts = fresh
          ? { arrivalStart: true, ...(F.storyWalk?.()?.step === 'dream_gym_talk' ? { walk: 'dream_gym_talk' } : {}) }
          : { arrivalReplay: true }; // replay cannot replace the saved quest or street position
        try {
          if (await F.open(attempt || (fresh&&appleTouch) ? { ...opts, quality: 'low' } : opts)) { if(fresh)markFreshArrivalRetry(profile,false); return; }
        } catch (error) { console.warn('arrival street', error); }
      }
      if (!attempt) await new Promise(resolve => setTimeout(resolve, 160));
    }
    fallback();
  }
  function resumeFreshArrival(){
    const ctx=gameCtx(),F=FWalk(),walk=F?.storyWalk?.(),profile=ctx.store.current()?.id;
    if(!hasFreshArrivalRetry(profile))return false;
    if(!F?.available?.()||F.playing||window.StoryScenes?.playing)return false;
    if(walk?.step!=='dream_gym_talk'||walk.record){markFreshArrivalRetry(profile,false);return false;}
    window.gotrBoot?.checkpoint?.('arrival');
    void coverWhile(()=>arrivalStreet(ctx,true));
    return true;
  }
  function filmDone(ctx, id, res, fresh) {
    if (id === 'dream_arrival') return arrivalStreet(ctx, fresh);
    const i = A().dreamSteps.indexOf(id), next = A().dreamSteps[i + 1];
    if (fresh && next && walkGate(next)) return; // the apology -> walk to the market
    if (fresh && next && DEFS[next]?.kind === 'film') { snaps[next] = { done: SF().doneOf(ctx.store.game(), SF().find(next)), stars: 0, level: A().level(ctx.store.game()) }; playFilm(ctx, next); return; }
    if (fresh && next === 'first_brick') return enterFirstBrick(ctx);
    if (fresh && id === 'fair_back_gym' && next === 'morning_prep') return startMorningWarmup(ctx);
    if (fresh && next === 'market_robber' && before(ctx, next)) return; // beat 5 -> the robbery film -> the street fight (GOTR-0096)
    return returnToStoryCity(ctx,()=>afterBeat(id,{ok:true,inGym:true}));
  }
  // Otto's Corner (beat 7): the film (GOTR-0096, dream_otto_shop) with the purchase confirmed inside it; the purchase itself
  // completes the step. Without the film, when the coins are short, or when the film was skipped before buying: the counter beat.
  function shop(ctx, id, o = {}) {
    const s = SF().find(id), g = ctx.store.game(), w = FW(), price = gearPrice(DEFS[id].item), have = coins(), free = !!window.GameDomain?.freeMode?.();
    const owned = SF().doneOf(g, s); snaps[id] = { done: owned, stars: 0, level: A().level(g) };
    const atOtto=!!FWalk()?.storyArrived?.(id);
    if(atOtto)window.gotrBoot?.checkpoint?.('otto-entry');
    const S = window.StoryScenes, film = DEFS[id].film;
    if (!o.counter && film && S && (S.sceneIds || []).includes(film) && (owned || free || have >= price)) {
      const profile = ctx.store.current()?.id;
      const active = () => !!profile && rg()?.store.current()?.id === profile;
      let bought = false; rg()?.close?.(); mark(film);
      S.play(film, { owned, price, onBuy: async () => { if(!active())return false;const res = await recordStory(ctx, id); bought = !!res.ok; return bought; },
        onDone: result => {
          if(result?.replaced || !active())return;
          if(atOtto)window.gotrBoot?.checkpoint?.('otto-entry');
          if(bought && walkOn())return;
          if(!bought && !owned){shop(ctx,id,{counter:true});return;}
          void coverWhile(()=>returnToStoryCity(ctx,()=>afterBeat(id,{ok:true,bought,inGym:true})));
        } }); // GOTR-0122: bought -> carry it to the gym
      return;
    }
    const short = !free && have < price, info = [goalLine(s), { text: fill(w.have, { c: have }) }, short ? { text: fill(w.short, { k: price - have }), cls: 'sf-beat-gate' } : null, standLine(s)];
    const profile=ctx.store.current()?.id;
    let counter, buying=false;
    const current=()=>!!profile&&ctx.store.current()?.id===profile&&counter?.isConnected;
    const buy = async () => {
      if(buying||!current())return;
      // Keep the actual purchase counter modal on screen while the atomic
      // career write is queued. A failed save must not expose the arena.
      buying=true;
      const controls=[...counter.querySelectorAll('button')], disabled=controls.map(b=>b.disabled);
      controls.forEach(b=>b.disabled=true);counter.setAttribute('aria-busy','true');
      let res;try{res=await recordStory(ctx,id);}catch(error){console.warn('Otto purchase',error);}
      buying=false;
      if(!current())return;
      if(res?.ok){closeBeat();if(!walkOn())afterBeat(id,{ok:true,bought:true});}
      else {
        controls.forEach((b,i)=>b.disabled=disabled[i]);counter.removeAttribute('aria-busy');
        shop(ctx,id,{counter:true});
      }
    };
    const back = () => { if(o.counter)openMap(CH[1].pin); };
    const buttons = short ? [[`${T(SF().find('clean_gym').title)} ▶`, () => before(ctx, 'clean_gym'), true], [w.back, back]] : [[fill(w.buy, { p: price }), buy, true, true], [w.back, back]];
    counter=beat({ kicker: kickerOf(g, s), title: T(s.title), lines: said(id, 'intro'), info, buttons, mission:id, inShop:!!o.counter });
  }
  // Starts the step itself (no beat). Remembers the state before, so the AFTER beat can say what changed.
  async function launch(ctx, id, o = {}) {
    const s = SF()?.find(id), g = ctx.store.game();
    if (A().blockedByGymShift(g,id) || s && !SF().playable(g,id) && !(o.force && devMode() && !devBlock(g,id))) return;
    const heading=s&&id!=='dream_arrival'&&!o.chapterShown&&chapterEntry(ctx,s,g);
    if(heading){
      if(s.scene&&window.StoryScenes?.sceneIds?.includes(s.scene)){before(ctx,id,{...o,walked:true});return;}
      titleCard(heading.text,1900,()=>{if(heading.mark())launch(ctx,id,{...o,chapterShown:true});});return;
    }
    if (s && g) snaps[id] = { done: SF().doneOf(g, s), stars: starsOf(g, id), level: A().level(g) };
    if (s?.boss || BOSS[id]) return bossStart(ctx, id);
    const S = window.StoryScenes, d0 = DEFS[id];
    if (d0?.kind === 'film') { playFilm(ctx, id); return; }
    if (d0?.kind === 'talk') { before(ctx, id, o); return; }
    if (d0?.kind === 'buy') { shop(ctx, id); return; }
    if (d0?.kind === 'story_fight') return storyFightStart(ctx, id);
    if (d0?.kind === 'coach_round') return coachRoundStart(ctx, id);
    if (id === 'clean_gym') return sweepGym(ctx, o);
    // The rebuilt mini-games of Chapter 1 (adventure/gym-games/): same step, same measure, same stars and rewards; without 3D the old step plays.
    if (window.GymGames?.has(id) && !o.flat) { void gymGame(ctx, id, o); return true; }
    if (d0 && d0.kind === 'scene') {
      const profile=ctx.store.current()?.id;
      return S ? S.play(d0.scene,{onDone:res=>{
        if(res?.replaced)return;
        if(id==='bag_drill'&&res?.error){
          if(profile&&ctx.store.current()?.id===profile&&!S.playing&&!document.querySelector('dialog.sf-gym-result[data-gym-prompt="bag_drill"][open]'))
            before(ctx,id,{walked:true,chapterShown:true,missingFilm:true});
          return;
        }
        void coverWhile(()=>sceneDone(id,res));
      }}) : false;
    }
    if (!begin(ctx, id)) return;
    const active=run, d = active.def, e = window.app.engine;
    try {
      const changed=await ctx.change({ type: 'venue', venueId: CH[chapterOfId(id)]?.venue || 'default' });
      if(!currentBout(active))return;
      if(changed===false)throw Error(W().noStart); // the chapter's arena (Old Town gym, Market Row street)
      if (d.kind === 'training') { window.BagBreak?.training?.(id === 'night_bag'); ctx.startTraining({ mode: d.mode, play: true, duration: d.duration, technique: d.technique }); if (!e.career.active) throw Error(W().noStart); if(o.stayAtVenue){await arenaPaint();return true;} }
      else if (d.kind === 'lesson') { const s2 = window.AcademyStage?.start(d.comboId); if (!s2?.ok) throw Error(s2?.error || W().noStart); }
      else if (d.kind === 'fight') fightStart(ctx, d, active);
    } catch (x) {
      if(!currentBout(active))return;
      const ui=active.ui; active.ended=true;
      if(o.stayAtVenue){cleanup();run=null;toast(W().noStart,'bad');return false;}
      if(ui?.txt)ui.txt.textContent=x.message;
      setTimeout(()=>{if(currentBout(active)&&active.ended)backToTown();},1800);
    }
  }
  // The first evening in the gym: the film, then its one save (full pay, three stars), also after Skip. A step that is already
  // done only shows the film again: nothing is written and nothing is paid. A failed save keeps him in the gym with "again".
  function sweepGym(ctx, o = {}) {
    const id='clean_gym', S=window.StoryScenes, scene=DEFS[id].scene, profile=ctx.store.current()?.id, g=ctx.store.game(), fresh=!SF().doneOf(g,SF().find(id));
    const here=()=>!!profile&&rg()?.store?.current()?.id===profile;
    if(!here())return false;
    const autoAdvance=fresh&&SF().state(g,1)?.current?.id===id;
    const save=async()=>{
      if(!here())return;
      if(!fresh)return afterBeat(id,{stars:starsOf(ctx.store.game(),id),inGym:true});
      const play=(ctx.store.game()?.adventure?.missions?.[id]?.plays||0)+1;
      const saved=await careerAction(ctx.store,{type:'adventure',adventure:'gym-delivery',pairs:window.GymDeliveryCore.COUNT,play});
      if(!here())return;
      if(!saved.ok){toast(W().err+saved.error,'bad');return sweepRetry(ctx,save);}
      rg()?.apply?.();stamp();
      return sceneDone(id,{mission:{stars:saved.stars,pay:saved.pay},saved},{autoAdvance});
    };
    const done=res=>{
      if(res?.replaced||!here())return;
      // No picture (3D could not start): first his line with a button, then the film once more, and at the latest then the step goes on.
      if(res?.error&&!o.missingFilm){before(ctx,id,{...o,walked:true,chapterShown:true,missingFilm:true});return;}
      void coverWhile(save);
    };
    if(!S){done({error:'no film player'});return false;}
    return S.play(scene,{outcome:SF().firstBrick(g)||undefined,onDone:done});
  }
  function sweepRetry(ctx, save) {
    const s=SF().find('clean_gym'), g=ctx.store.game();
    return beat({ kicker: kickerOf(g,s), title: T(s.title), lines: [], info: [{ text: T(L('Your progress was not saved.','ההתקדמות לא נשמרה.','Прогресс не сохранён.')), cls: 'sf-beat-result' }],
      buttons: [[T(L('Save again','לשמור שוב','Сохранить ещё раз')), () => void coverWhile(save), true]], mission: 'clean_gym', inGym: true, gymPrompt: 'clean_gym' });
  }
  async function gymGame(ctx, id, o) {
    const profile=ctx.store.current()?.id, e=window.app?.engine, r=await window.GymGames.play(id,{lang:lang(),renderer:e?.renderer,engine:e,sound:ctx.store.current()?.settings?.sound!==false});
    if(!profile||ctx.store.current()?.id!==profile)return;
    if(r.error)return launch(ctx,id,{...o,flat:true,chapterShown:true});
    if(!r.won)return afterBeat(id,{stars:0,inGym:true});
    const m=A().missions.find(x=>x.id===id), saved=await careerAction(ctx.store,{type:'adventure',adventure:'mission',missionId:id,measured:{[m.metric]:r.measured}});
    if(ctx.store.current()?.id!==profile)return;
    if(saved.ok)rg()?.apply?.();else{toast(W().err+saved.error,'bad');return before(ctx,id,{...o,walked:true,chapterShown:true,missingFilm:true});}
    stamp();window.dispatchEvent(new CustomEvent('adventure-mission-result',{detail:{missionId:id,value:r.measured,result:saved}}));
    // Same hand-overs as afterRun. The bag has just fallen in front of him, so the film of its fall counts as seen.
    const first=!snaps[id]?.done, next={night_shadow:'night_bag',night_bag:'dream_apology'}[id];
    if(first&&id==='night_bag')mark(DEFS[id].after);
    if(first&&next&&continueNightGym(id,next))return;
    if(first&&id==='fight_prep'&&walkOn())return;
    if(first&&id==='morning_prep'&&before(gameCtx(),'brick',{walked:true}))return;
    afterBeat(id,{stars:saved.stars??r.stars,coins:saved.pay||0,inGym:true});
  }
  // Older entry point (Next bar, tests, QA): a story step goes through its BEFORE beat when it is a story step.
  function start(ctx, id) { if (SF()?.find(id) && SF().playable(ctx.store.game(), id)) { if (!before(ctx, id)) launch(ctx, id); } else launch(ctx, id); }
  function startFromStreet(ticket) {
    if(!rg()?.store || window.StoryScenes?.playing || !FWalk()?.tickets()?.still(ticket))return false;
    const ctx=gameCtx();if(!ctx||!before(ctx,ticket.step,{walked:true}))return false;
    return true;
  }
  async function resumeGymAfterFilm(kind){
    const ctx=gameCtx(),g=ctx?.store.game(),step=SF()?.state(g,1)?.current?.id;
    const expected=kind==='bag'?'bag_drill':kind==='prep'?'fight_prep':null;
    if(!expected||step!==expected||!SF().playable(g,step)||!window.StoryScenes)return false;
    await launch(ctx,step);
    return kind==='bag'?window.StoryScenes.playing===DEFS[step].scene:run?.id===step&&!!window.app?.engine?.career?.active;
  }
  // Authored same-venue handoffs are not map destinations. Verify against
  // the actual saved next step, so neither replay nor failure can skip ahead.
  function continueNightGym(id, expected) {
    const ctx=gameCtx(),g=ctx?.store.game(),flow=SF();
    if(!g||flow?.state(g,1)?.current?.id!==expected||flow.nextAfter(g,id)!==expected)return false;
    cleanup();closeBeat();run=null;pendingAfter=false;rg()?.close?.();
    if(expected==='night_bag'||(expected==='night_shadow'&&seen('dream_night_training'))){
      const profile=ctx.store.current()?.id;
      return coverWhile(async()=>{
        const ready=await launch(ctx,expected,{walked:true,chapterShown:true,stayAtVenue:true});
        if(ctx.store.current()?.id===profile&&ready===false)
          before(ctx,expected,{walked:true,chapterShown:true,missingFilm:true});
        return true;
      });
    }
    return before(ctx,expected,{walked:true,chapterShown:true});
  }
  function sceneDone(id, res, options={}) {
    const g = rg()?.store?.game(), got = res?.mission?.stars ?? res?.saved?.stars;
    if(id==='clean_gym'&&options.autoAdvance&&got>0){
      const continued=continueNightGym(id,'night_shadow');
      if(continued)return continued;
    }
    if(id==='clean_gym'){
      // A cancelled/legacy shift never leaves Bruno's gym or races its retry
      // against an opening city renderer. Only the first finished shift
      // above continues automatically.
      return afterBeat(id,{stars:got||0,coins:res?.mission?.pay||0,inGym:true});
    }
    if(id==='bag_drill'){
      const ctx=gameCtx(),next=SF()?.nextAfter(g,id);
      // The drill already presents its own result. The next mission is
      // right here in Bruno's gym; only the later trip to the Docks walks out.
      if(got>0&&next==='fight_prep'&&ctx&&before(ctx,next,{walked:true}))return;
      afterBeat(id,{stars:got||0,coins:res?.mission?.pay||0,inGym:true});return;
    }
    if(chapterOfId(id)===1)return returnToStoryCity(gameCtx(),()=>afterBeat(id,{stars:got||0,coins:res?.mission?.pay||0,inGym:true}));
    if (res?.skipped && got == null && starsOf(g, id) === snaps[id]?.stars) { openMap(CH[chapterOfId(id)]?.pin); return; }
    openMap(CH[chapterOfId(id)]?.pin, () => afterBeat(id, { stars: got || 0, coins: res?.mission?.pay || 0 }));
  }
  // A training step can end with a film (GOTR-0087: the old bag breaks) the first time it is finished; Skip goes straight on.
  function afterRun(active, at) {
    const id=active.id;
    if(!currentBout(active))return;
    const S = window.StoryScenes, film = DEFS[id]?.after, first = !!film && at?.stars > 0 && !snaps[id]?.done && !!S && (S.sceneIds || []).includes(film);
    const go = () => {
      if(!currentBout(active))return;
      pendingAfter = false;
      const firstPass = at?.stars > 0 && !snaps[id]?.done;
      if(active.def.kind==='coach_round'){
        void coverWhile(async()=>{
          restoreCast(active);rg()?.close?.();
          if(firstPass&&walkOn())return;
          cleanup();run=null;
          if(firstPass)return returnToStoryCity(active.ctx,()=>afterBeat(id,{...at,inGym:true}));
          afterBeat(id,{...at,inGym:true});
        });
        return;
      }
      if(firstPass && id==='fight_prep' && walkOn()) return;
      if(firstPass && id==='morning_prep' && before(gameCtx(),'brick',{walked:true})) return;
      if(firstPass&&id==='night_shadow'&&continueNightGym(id,'night_bag'))return;
      if(firstPass&&id==='night_bag'&&continueNightGym(id,'dream_apology'))return;
      // Failures and optional replays retain a retry here instead of loading the map.
      if(id==='night_shadow'||id==='night_bag'){cleanup();run=null;afterBeat(id,{...at,inGym:true});return;}
      if(chapterOfId(id)===1){
        cleanup();run=null;
        if(firstPass)return coverWhile(()=>returnToStoryCity(active.ctx,()=>afterBeat(id,{...at,inGym:true})));
        return afterBeat(id,{...at,inGym:true});
      }
      openMap(CH[chapterOfId(id)]?.pin, () => afterBeat(id, at));
    };
    pendingAfter = true; setTimeout(() => { if(!currentBout(active))return; if (first) { rg()?.close?.(); mark(film); S.play(film, { onDone: res=>{if(!res?.replaced)void coverWhile(go);} }); } else go(); }, first ? 700 : active.def.kind==='coach_round' ? 900 : 1600);
  }
  // AFTER beat: the Coach reacts to the result (fail / 1-2 stars / 3 stars), the step's own line, the stars, level-up, what opened, and Next.
  function afterBeat(id, at = {}) {
    const s = SF()?.find(id), g = rg()?.store?.game(); if (!s || !g) return;
    const w = FW(), ctx = gameCtx(), snap = snaps[id] || { done: false, stars: 0, level: A().level(g) }, coach = SF().chapters[s.chapter].coach;
    const done = SF().doneOf(g, s), best = starsOf(g, id), fb = SF().firstBrick(g);
    // Story events (GOTR-0078): no stars. ok = finished now (a lost street fight is not); the first Brick fight is ok either way.
    const got = s.event ? (at.ok !== false && done ? 3 : 0) : s.boss ? (at.won ? 3 : 0) : (at.stars || 0);
    let lines, info;
    if (s.event) {
      const variant = id === 'first_brick' ? (at.won ? 'won' : 'lost') : fb;
      lines = (got ? said(id, 'outro', variant) : said(id, 'lost')).slice(0, 2);
      info = [id === 'first_brick' ? { text: at.won ? w.firstWon : w.firstLost, cls: 'sf-beat-result' } : !got ? { text: w.resultLost, cls: 'sf-beat-result' } : null,
        at.coins ? { text: fill(w.paid, { n: at.coins }), cls: 'sf-beat-up' } : null, at.bought ? { text: fill(w.bought, { t: T(window.GameDomain?.gear?.find(x => x.id === DEFS[id].item)?.names) || T(s.title) }), cls: 'sf-beat-up' } : null].filter(Boolean);
    } else {
      lines = [{ who: coach, text: T(SF().react[coach][SF().react3(got)]) }];
      const round = DEFS[id]?.kind === 'coach_round', own = got > 0 ? said(id, 'outro', fb)[0] : s.boss || round ? said(id, 'lost')[0] : null; if (round && !got && own) lines = [own]; else if (own && own.who !== coach) lines.push(own); else if (own) lines[0] = { who: own.who, text: `${lines[0].text} ${own.text}` };
      info = [{ text: s.boss ? (got ? w.resultBoss : w.resultLost) : got ? starsText(best) + (best > snap.stars ? '  ' + fill(w.newStars, { n: best - snap.stars }) : '') : w.noStar, cls: 'sf-beat-result' }];
      if (at.coins) info.push({ text: fill(w.wage || w.paid, { n: at.coins }), cls: 'sf-beat-up' }); // a job's wage (GOTR-0099)
    }
    const lvl = A().level(g); if (lvl > snap.level) info.push({ text: fill(w.levelUp, { l: lvl }), cls: 'sf-beat-up' });
    const next = SF().nextAfter(g, id);
    if (done && !snap.done) { const u = SF().unlocks(id), parts = [u.next && SF().playable(g, u.next) ? stepLabel(u.next) : null, ...u.side.map(stepLabel), u.extra ? T(u.extra) : null].filter(Boolean); if (parts.length) info.push({ text: fill(w.unlocked, { t: parts.join(' · ') }), cls: 'sf-beat-unlock' }); }
    else if (done && next) info.push({ text: fill(w.nextUp, { t: stepLabel(next) }) });
    const buttons = [];
    if (got > 0 || (done && !s.boss && !s.event)) {
      if (next) buttons.push([fill(w.next, { t: stepLabel(next) }), () => { const n2 = SF().find(next); if (n2.chapter !== s.chapter) { selectPin?.(SF().chapters[n2.chapter].pin); setTimeout(() => before(ctx, next), 400); } else if(at.inGym&&next==='clean_gym')launch(ctx,next,{walked:true}); else before(ctx, next,at.inGym?{walked:true}:{}); }, true]);
      if (!s.boss && !s.event && best < 3) buttons.push([w.retry, () => before(ctx, id), !next]);
    } else buttons.push([w.again, () => DEFS[id]?.kind === 'coach_round' ? void coverWhile(async () => { if (await launch(ctx, id, { walked: true, chapterShown: true }) === false) before(ctx, id, { walked: true, chapterShown: true, missingFilm: true }); }) : before(ctx, id), true]); // his round starts again at once
    if(at.inGym)buttons.push([window.GameMainMenu.optionLabel(),()=>window.GameMainMenu.options(),false,true]);
    else buttons.push([w.back, () => {}]);
    return beat({ kicker: `${fill(w.chapter, { n: s.chapter, c: T(SF().titles[s.chapter]) })} — ${s.side ? w.side : stepLabel(id)}`, lines, info, buttons, inGym:at.inGym, gymPrompt:at.inGym&&['bag_drill','fight_prep','brick'].includes(id)?id:null, firstBrickResult: id === 'first_brick' });
  }
  // Chapter end: the boss's outro scene has played; summary (stars, level), what opens, and Next to the new chapter's first step.
  function chapterSummary(n, withOutro = true) {
    const g = rg()?.store?.game(); if (!g) return; const w = FW(), st = SF().state(g, n), boss = st.boss.id, ctx = gameCtx(), nx = SF().chapters[n + 1];
    const lines = withOutro ? said(boss, 'outro', SF().firstBrick(g)).slice(0, 2) : [];
    const info = [{ text: fill(w.summary, { s: st.stars, m: st.maxStars, l: A().level(g) }), cls: 'sf-beat-result' }];
    if (snaps[boss] && A().level(g) > snaps[boss].level) info.push({ text: fill(w.levelUp, { l: A().level(g) }), cls: 'sf-beat-up' });
    if (st.boss.unlock) info.push({ text: fill(w.unlocked, { t: T(st.boss.unlock) }), cls: 'sf-beat-unlock' });
    const buttons = [];
    if (nx) buttons.push([fill(w.goTo, { c: T(SF().titles[n + 1]) }), () => { selectPin?.(nx.pin); setTimeout(() => before(ctx, nx.steps[0].id, { lead: SF().opener[n + 1] }), 500); }, true]);
    buttons.push([w.back, () => {}]);
    beat({ kicker: fill(w.chapter, { n, c: T(SF().titles[n]) }), title: fill(w.complete, { n }), lines, info, buttons });
  }

  // Boss: a bout in the chapter's arena against an existing opponent with the boss's name and strength. Its intro scene is the step's BEFORE beat.
  async function bossStart(ctx, bossId = 'brick') {
    const e = window.app.engine, b = A().bosses.find(x => x.id === bossId), cfg = BOSS[bossId], edge = A().bossEdge(ctx.store.game(), bossId);
    const rematch=bossId==='brick'&&isStoryRematch(ctx.store.game());
    if(rematch&&run&&!run.ended&&run.id===bossId)return;
    if(rematch)window.gotrBoot?.checkpoint?.('brick-rematch');
    // An intentional retry releases the previous result pose only now.
    if(rematch&&run?.ended)restoreCast(run);
    cleanup();
    const active=run={ id: bossId, def: { kind: 'boss' }, ctx, profileId: ctx.store.current()?.id, ended: false, rematch, mission: { titles: b.names, metric: 'wins' }, value: 0, target: 1 };
    hook();
    const failed=()=>{if(currentBout(active)){restoreCast(active);run=null;if(rematch)toast(W().noStart,'bad');return false;}};
    try {
      const changed=await ctx.change({ type:'venue',venueId:CH[cfg.chapter].venue });
      if(!currentBout(active))return;
      if(changed===false)return failed();
      const previousView=e.arena?.fightView;
      if(bossId==='brick')castBrick(active);
      ctx.startFight({preset:'quick',rounds:2,roundSeconds:30,restSeconds:8,...(cfg.place?{place:cfg.place}:{})});
      const view=e.arena?.fightView,entry=view?.careerEntry;
      if(!view||!entry||view===previousView)return failed();
      if(!currentBout(active))return;
      active.view=view;view.storyFight=true;const m=view.match,foe=m.fighters[entry.species==='lion'?'rabbit':'lion'];
      entry.opponentName=cfg.name[lang()];
      // Keep the existing rematch strength, time, and career settings.
      foe.power*=cfg.power*edge.damage;foe.tempo*=cfg.tempo/edge.reaction;foe.skill=Math.min(.99,foe.skill+cfg.skill);
      const goal=mk('div','adv-goal');goal.id='advGoal';goal.dir=document.documentElement.dir||'ltr';
      const txt=mk('span','adv-goal-text',rematch?T(b.names):`${T(b.names)} · ${W().entry} ${b.entry}`);goal.append(txt);
      if(!rematch){const quit=btn('×',()=>abort(),'adv-goal-quit');quit.title=W().quit;quit.setAttribute('aria-label',W().quit);goal.append(quit);}
      const dev=devSkipButton(bossId,{ctx,allowed:()=>run===active&&!active.ended&&!active.fightDone});
      if(dev){dev.classList.add('sf-dev-live');goal.append(dev);}
      (window.app?.engine?.stage||document.body).append(goal);active.ui={root:goal,txt};return true;
    }catch(error){console.warn('boss handoff',error);return failed();}
  }
  async function bossDone(view) {
    const r = run; if (!r || r.ended || view !== r.view) return; r.ended = true; r.ui?.root.remove(); if(!r.rematch)restoreCast(r);
    const entry = view.careerEntry, won = view.match.result.winner === entry.species, store = r.ctx.store, w = W();
    const firstVictory=r.id==='brick'&&won&&!A().bossWon(store.game(),'brick');
    if(firstVictory){
      markVictoryFilm(r.profileId,'brick',true);
      window.gotrBoot?.checkpoint?.('brick');
    }
    const res = await careerAction(store,{ type: 'adventure', adventure: 'boss', bossId: r.id, won });
    if(firstVictory&&!res?.ok){markVictoryFilm(r.profileId,'brick',false);if(r.rematch&&currentBout(r))window.gotrBoot?.checkpoint?.('brick-rematch');}
    if (r.id === 'brick' && !currentBout(r)) return;
    toast(res.ok ? (won ? w.bossWin : w.bossLoss) : w.err + res.error, won ? 'gold' : 'bad');
    stamp(); pendingAfter = true;
    const chp = BOSS[r.id].chapter, pin = pinOf(chp), S = window.StoryScenes, out = BOSS_SCENE[r.id]?.[1];
    if (won && res.ok) {
      lsSet('gotr.adv.route.' + chp, '1'); // don't re-run the old map's automatic chapter transition
      const result = withOutro => chapterSummary(chp, withOutro);
      const go = cinematic => {
        if(cinematic?.replaced)return;
        if(r.id==='brick'){
          if(!currentBout(r))return;
          if(firstVictory&&!cinematic?.error)markVictoryFilm(r.profileId,'brick',false);
          const {fallback,summary}=brickChapterReturn(r.ctx,r.profileId,cinematic);
          return brickStreet(r,fallback,summary);
        }
        const summary=()=>result(!cinematic || !!cinematic.error || !!cinematic.skipped);
        pendingAfter = false; openMap(pin, summary);
      };
      setTimeout(() => {
        if(r.id==='brick'&&!currentBout(r))return;
        if(r.rematch)restoreCast(r);
        if(S&&out)S.play(out,{onDone:go});else go();
      },600);
    } else setTimeout(() => {
      if(r.rematch){
        if(!currentBout(r)||window.app.engine.arena?.fightView!==view)return;
        // A failed rematch leaves the player at Bruno's gym. Keep the same-tab
        // recovery until another activity owns it or the player leaves Adventure.
        pendingAfter=false;window.gotrBoot?.checkpoint?.('brick-rematch');
        return afterBeat(r.id,{won:false,inGym:true});
      }
      const result = () => afterBeat(r.id, { won: false });
      if (r.id === 'brick') return brickStreet(r, result);
      pendingAfter = false; openMap(pin, result);
    }, 1200);
  }
  // ---- development build only (owner: "I want to get to all tasks to check them"): skip a step with its minimum passing result ----
  const devMode = () => { try { return !!(window.GameDomain?.freeMode ? window.GameDomain.freeMode() : A().freeMode()); } catch { return false; } };
  // The save action that finishes a step at its lowest pass: 1 star, the story event (first Brick fight = lost, street fights = won,
  // the bag granted free as every dev purchase), or the boss beaten. null outside the development build.
  function devSkipAction(id) {
    if (!devMode() || id === 'clean_gym') return null;
    const s = SF()?.find(id); if (!s) return null;
    if (s.boss || BOSS[id]) return { type: 'adventure', adventure: 'boss', bossId: id, won: true };
    if (s.event) return { type: 'adventure', adventure: 'story', step: id, ...(id === 'first_brick' ? { outcome: 'lost' } : ['market_robber', 'docks_fight'].includes(id) ? { outcome: 'won' } : {}) };
    const m = A().missions.find(x => x.id === id); return m ? { type: 'adventure', adventure: 'mission', missionId: id, measured: { [m.metric]: m.thresholds[0] } } : null;
  }
  const devBlock=(g,id)=>{
    if(A().blockedByGymShift(g,id))return 'pendingGym';
    if(id==='clean_gym'&&!A().dreamDone(g,'first_brick'))return 'needBrick';
    return '';
  };
  async function devSkip(ctx,id,confirmed=false,owner=ctx.store.current?.()?.id) {
    if(!confirmed||!devMode()||!owner||owner!==ctx.store.current?.()?.id||!SF()?.find(id)||devBlock(ctx.store.game(),id))return false;
    const res=await careerAction(ctx.store,{type:'adventure-dev-complete',id,profile:owner,confirmed:true});
    if(!res.ok){toast(W().err+res.error,'bad');return false;}
    stamp();rg()?.apply?.();return true;
  }
  const DEV_COPY={
    en:{title:'Development mission tools',back:'Back to the street',hint:'Test missions out of order, or mark them complete. These actions use the selected save.',pick:'Choose a mission',play:'Play selected mission',done:'Mark complete',cancel:'Cancel',confirm:'Confirm completion',ask:'Mark {t} complete in {p}? This can unlock later steps. No coins are awarded.',saved:'Marked complete.',error:'The selected save changed or this mission could not be updated.',pendingGym:'Sweep the gym or mark it complete first.',needBrick:'Finish or mark the first Brick bout complete first.',missing:'This mission has no playable implementation.',scratch:'Test on a separate save',scratchName:'Development test save',scratchOn:'You are using a separate test save.',original:'Return to original save.'},
    he:{title:'כלי בדיקת משימות לפיתוח',back:'חזרה לרחוב',hint:'אפשר לבדוק משימות מחוץ לסדר או לסמן אותן כהושלמו. הפעולות משפיעות על השמירה הנבחרת.',pick:'בחירת משימה',play:'לשחק במשימה שנבחרה',done:'לסמן כהושלמה',cancel:'ביטול',confirm:'לאשר השלמה',ask:'לסמן את {t} כהושלמה בשמירה של {p}? הפעולה עשויה לפתוח שלבים. לא יתווספו מטבעות.',saved:'המשימה סומנה כהושלמה.',error:'השמירה הנבחרת השתנתה או שלא ניתן היה לעדכן את המשימה.',pendingGym:'קודם טאטאו את האולם או סמנו שהמשימה הושלמה.',needBrick:'קודם סיימו את הקרב הראשון מול בריק או סמנו אותו כהושלם.',missing:'המשימה עדיין לא זמינה למשחק.',scratch:'לבדוק בשמירת בדיקה נפרדת',scratchName:'שמירת בדיקה לפיתוח',scratchOn:'אתם בשמירת בדיקה נפרדת.',original:'לחזור לשמירה המקורית'},
    ru:{title:'Инструменты проверки заданий',back:'Вернуться на улицу',hint:'Проверяйте задания вне очереди или отмечайте их пройденными. Действия относятся к выбранному сохранению.',pick:'Выберите задание',play:'Играть в выбранное задание',done:'Отметить пройденным',cancel:'Отмена',confirm:'Подтвердить прохождение',ask:'Отметить «{t}» пройденным в сохранении {p}? Это может открыть следующие этапы. Монеты не начисляются.',saved:'Задание отмечено пройденным.',error:'Выбранное сохранение изменилось или задание не удалось обновить.',pendingGym:'Сначала подметите зал или отметьте это задание пройденным.',needBrick:'Сначала завершите или отметьте пройденным первый бой с Бриком.',missing:'Это задание пока недоступно для игры.',scratch:'Проверить в отдельном сохранении',scratchName:'Тестовое сохранение',scratchOn:'Вы в отдельном тестовом сохранении.',original:'Вернуться к исходному сохранению'}
  };
  // The DEV UI uses the same gated transaction as the mission-tools panel.
  // The active scene is retired only after the selected profile saves the skip;
  // normal completion handlers are not called, so skips never pay a wage or a win.
  let devConfirm=null;
  function finishDevSkip(id, ctx, options) {
    const r=run, p=ctx.store.current?.();
    if(!p||p.id!==options.profile)return;
    if(options.dispose)options.dispose();
    if(options.scene && window.StoryScenes?.playing===options.scene)
      window.StoryScenes.stop({devSilent:true});
    if(options.inStreet && FWalk()?.playing)FWalk().close('quiet');
    if(r?.id===id && run===r) {
      r.ended=true;
      restoreCast(r);
      if(r.def.kind==='lesson')window.AcademyStage?.stop();
      cleanup();run=null;pendingAfter=false;
      const e=window.app?.engine;
      if(e){
        e.career?.discardSession?.();
        if(e.arena?.fightView)window.trainingControls?.chooseTarget?.('none');
        e.isPlaying=false;
      }
      window.BagBreak?.training?.(false);
    }
    closeBeat();rg()?.close?.();
    const s=SF().find(id), g=ctx.store.game(), next=SF().state(g,s.chapter).current;
    if(id==='dream_gym_talk'&&next?.id==='first_brick'){
      void coverWhile(()=>enterFirstBrick(ctx),T(L('Getting the bout ready…','מתכוננים לקרב…','Подготовка к бою…')));
      return;
    }
    if(next && before(ctx,next.id))return;
    const first=SF().chapters[s.chapter+1]?.steps?.find(x=>!x.side);
    if(!next && first && before(ctx,first.id))return;
    rg()?.home?.({resumePosition:true});
  }
  function devSkipButton(id,options={}) {
    const ctx=options.ctx || (rg()?.store&&gameCtx()), source=ctx?.store.current?.(), s=SF()?.find(id);
    if(!devMode()||!source||!s||devBlock(ctx.store.game(),id)||SF().doneOf(ctx.store.game(),s))return null;
    const c=DEV_COPY[lang()]||DEV_COPY.en;
    const eligible=()=>devMode()&&ctx.store.current?.()?.id===source.id&&!devBlock(ctx.store.game(),id)&&
      !SF().doneOf(ctx.store.game(),s)&&(!options.allowed||options.allowed());
    const label={en:'Skip',he:'דילוג',ru:'Пропустить'}[lang()];
    const b=btn(label,()=>{
      if(devConfirm||!b.isConnected||!eligible())return;
      const dlg=devConfirm=mk('dialog','sf-dev-skip-dialog'), heading=mk('h2','',FW().devSkip);
      const detail=mk('p','',fill(c.ask,{t:T(s.title),p:source.name}));
      const row=mk('div','sf-dev-skip-actions'), status=mk('p','');
      dlg.lang=lang();detail.dir='auto';status.setAttribute('role','status');
      dlg.setAttribute('aria-label',FW().devSkip);
      const close=()=>{if(devConfirm===dlg)devConfirm=null;dlg.remove();};
      let committing=false;
      const no=btn(c.cancel,close,'game-button adv-go adv-alt'),
        yes=btn(c.confirm,async()=>{
          if(committing)return;
          if(!b.isConnected||!eligible()){close();return;}
          committing=true;no.disabled=yes.disabled=true;
          let ok=false;
          try { ok=await devSkip(ctx,id,true,source.id); }
          catch(error){console.warn('development mission skip',error);}
          if(!ok){committing=false;no.disabled=yes.disabled=false;status.textContent=c.error;return;}
          close();finishDevSkip(id,ctx,{...options,profile:source.id});
        });
      row.append(no,yes);dlg.append(heading,detail,row,status);document.body.append(dlg);
      dlg.addEventListener('keydown',ev=>ev.stopPropagation());
      dlg.addEventListener('cancel',ev=>{ev.preventDefault();if(!committing)close();});
      dlg.addEventListener('close',close,{once:true});
      try{dlg.showModal();no.focus({preventScroll:true});}catch{close();}
    },'sf-dev-skip gr-skip');
    b.setAttribute('aria-label',FW().devSkip);b.title=FW().devSkip;
    b.dataset.devSkipMission=id;
    b.addEventListener('pointerdown',ev=>ev.stopPropagation());
    b.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' ')ev.stopPropagation();});
    return b;
  }
  function mountDevSceneSkip(host,scene,allowed) {
    if(!devMode()||!host)return;
    // The film control skips only the scene; mission completion stays in developer tools.
    if(host.querySelector('button.dream-skip, button.story-hint:not([hidden])'))return;
    const aliases={dream_market_robbery:'market_robber',dream_docks:'docks_fight',dream_new_bag:'bag_drill',dream_advanced_training:'advanced_training',dream_fight_night:'brick'};
    const id=aliases[scene]||Object.keys(walkFilms).find(x=>walkFilms[x]===scene)||
      Object.keys(DEFS).find(x=>DEFS[x].scene===scene||DEFS[x].film===scene)||
      Object.values(SF()?.chapters||{}).flatMap(c=>c.steps||[]).find(x=>x.scene===scene)?.id||
      Object.keys(BOSS_SCENE).find(x=>BOSS_SCENE[x][0]===scene);
    const b=id&&devSkipButton(id,{scene,allowed:()=>window.StoryScenes?.playing===scene&&(!allowed||allowed())});
    if(b){b.classList.add('sf-dev-cinematic');host.append(b);}
  }
  function devMissionPanel(ctx,chap,refresh,expand){
    if(!devMode()||!ctx.store.current?.())return null;
    const c=DEV_COPY[lang()]||DEV_COPY.en, panel=mk('details','sf-dev-tools'), summary=mk('summary','',c.title), label=mk('label','',''), picker=mk('select','sf-dev-select');
    const actions=mk('div','sf-dev-actions'), info=mk('p','sf-dev-status'), confirm=mk('div','sf-dev-confirm');
    info.setAttribute('role','status');
    let pending=false, target=null;
    function reopen(id,notice){
      refresh?.();expand?.();
      const fresh=document.querySelector('.sf-dev-tools');
      if(fresh&&fresh!==panel){
        fresh.open=true;
        const choice=fresh.querySelector('select');
        if(choice&&id){choice.value=id;choice.onchange?.();}
        if(notice)fresh.querySelector('.sf-dev-status').textContent=notice;
        fresh.querySelector('summary')?.focus({preventScroll:true});
      }
    }
    summary.onclick=()=>expand?.();
    const play=btn(c.play,()=>{const g=ctx.store.game(),id=picker.value;if(!pending&&devMode()&&!devBlock(g,id)&&(DEFS[id]||BOSS[id]))before(ctx,id,{force:true});},'game-button adv-go');
    const mark=btn(c.done,()=>{
      const p=ctx.store.current(),id=picker.value,s=SF().find(id),g=ctx.store.game();
      if(!devMode()||pending||!p||!s||devBlock(g,id)||SF().doneOf(g,s))return;
      target={id,owner:p.id};info.textContent=fill(c.ask,{t:T(s.title),p:p.name});draw();
    },'game-button adv-go adv-alt');
    const yes=btn(c.confirm,async()=>{
      if(!target||pending)return;const {owner,id}=target;
      pending=true;draw();
      let ok=false;try{ok=await devSkip(ctx,id,true,owner);}finally{pending=false;target=null;draw();}
      info.textContent=ok?c.saved:c.error;
      if(ok&&refresh)reopen(id,c.saved);
    },'game-button adv-go');
    const no=btn(c.cancel,()=>{target=null;draw(true);},'game-button adv-go adv-alt');
    const write=(fn)=>ctx.store.withWrite?ctx.store.withWrite(fn):fn();
    const scratch=btn(c.scratch,async()=>{
      const owner=ctx.store.current?.()?.id,id=picker.value,why=devBlock(ctx.store.game(),id);
      if(!owner||!why||pending||!devMode()||!(DEFS[id]||BOSS[id]))return;
      pending=true;draw();
      try{
        await write(()=>ctx.store.devMissionProfile(owner,c.scratchName,why==='pendingGym'));
        reopen(id,c.scratchOn);before(ctx,id,{force:true});
      }catch{info.textContent=c.error;}finally{pending=false;draw();}
    },'game-button adv-go adv-alt');
    const original=btn(c.original,async()=>{
      const current=ctx.store.current?.(),owner=current?.id,src=current?.qaSource;
      if(!owner||!src||!devMode()||pending)return;
      pending=true;draw();
      try{const ok=await write(()=>ctx.store.current()?.id===owner&&ctx.store.select(src));if(ok)reopen();else info.textContent=c.error;}
      catch{info.textContent=c.error;}finally{pending=false;draw();}
    },'game-button adv-go adv-alt');
    function draw(reason=false){
      const g=ctx.store.game(),id=picker.value,s=SF().find(id),why=devBlock(g,id),found=!!s;
      const disabled=pending||!!target||!found||!!why||!devMode();
      picker.disabled=pending||!!target;
      play.disabled=disabled||!(DEFS[id]||BOSS[id]);mark.disabled=disabled||SF().doneOf(g,s);
      yes.disabled=no.disabled=pending;confirm.hidden=!target;
      scratch.hidden=!why||!found||!(DEFS[id]||BOSS[id]);scratch.disabled=pending||!!target;
      original.hidden=!ctx.store.current?.()?.qaSource;original.disabled=pending||!!target;
      if(reason)info.textContent=why?c[why]:found&&!(DEFS[id]||BOSS[id])?c.missing:'';
    }
    const st=SF().state(ctx.store.game(),chap);
    for(const s of [{id:'',title:null},...st.main,...st.side]){
      const o=mk('option','',s.title?T(s.title)+(s.status==='locked'||s.status==='hidden'?' · '+FW().locked:s.done?' · '+FW().done:''):c.pick);
      o.value=s.id;picker.append(o);
    }
    picker.onchange=()=>{target=null;draw(true);};
    label.append(mk('span','',c.pick),picker);actions.append(play,mark,scratch,original);confirm.append(no,yes);
    panel.append(summary);
    if(ctx.devReturn)panel.append(btn(c.back,()=>{if(!pending)ctx.devReturn();},'game-button adv-go adv-alt'));
    panel.append(mk('p','',c.hint),label,actions,info,confirm);draw();
    return panel;
  }
  // ---- GOTR-0078 story fights: first fight vs Brick (a loss advances the story), the street fight, the Docks ----
  // Brick's look comes from agent/dream-1 (StoryCast.asOpponent); without it the partner fights under Brick's name and strength.
  // GOTR-0096: Fang the same way in the market street fight (bare hands, cast-market.js); the ringless venue dresses the Fighter.
  function castBrick(r, who = 'brick', options) {
    const e = window.app.engine, C = window.StoryCast;
    if(who==='brick')window.BrickVisual?.prepare();
    try { if (C?.outfit && e.coach) C.outfit(e.coach, 'kit'); } catch (x) { console.warn('adventure', x); }
    try { r.restore = typeof C?.asOpponent === 'function' && (who === 'brick' || C.ids?.includes(who)) ? C.asOpponent(e, who, options) || null : null; } catch (x) { r.restore = null; console.warn('adventure', x); }
  }
  function syncStoryFightHud() {
    window.fighterPad?.placeGuardTip?.();
    window.fightUI?.placeAnnouncement?.();
    window.GameModes?.place();
  }
  function goalStrip(s, line) {
    const stage = window.app?.engine?.stage || document.body;
    const health = stage.querySelector('#fightHealth');
    const goal = mk('div', 'adv-goal'); goal.id = 'advGoal'; goal.dir = 'ltr'; goal.setAttribute('role', 'status');
    const txt = mk('span', 'adv-goal-text');
    txt.dir = 'auto'; goal.append(txt);
    // This HUD only labels a live story bout. Exiting is a deliberate menu
    // action, not a tap beside the objective (which previously sent players to the map).
    goal.classList.add('adv-goal-no-quit');
    const active=run,dev=devSkipButton(s.id,{allowed:()=>run===active&&!active?.ended&&!active?.fightDone});if(dev){dev.classList.add('sf-dev-live');goal.append(dev);}
    let current = '';
    function refresh() {
      const w = line?.(), key = lang() + (w === undefined ? '' : '|' + (w ? T(w) : ''));
      if (current === key) return;
      current = key; goal.lang = lang();
      txt.textContent = w === undefined ? `${T(s.title)} · ${goalLine(s).split(': ').slice(1).join(': ')}` : w ? T(w) : '';
    }
    refresh();
    // The fight UI creates its health stack before a bout. Keep the normal
    // goal placement as a fallback if that UI could not mount.
    if (!health) { stage.append(goal); return { root: goal, txt, refresh }; }
    const root = mk('div', 'story-fight-hud');
    root.id = 'storyFightHud'; root.dir = 'ltr'; goal.dataset.layout = 'story-fight';
    root.append(goal, mk('div', 'story-fight-guide')); health.append(root);
    syncStoryFightHud();
    return { root, txt, refresh };
  }
  async function storyFightStart(ctx, id) {
    const e = window.app.engine, d = DEFS[id], s = SF().find(id);
    const docks=id==='docks_fight';
    // Preserve a real arrived player's restart point through arena entry and combat.
    // It recovers the prompt, never a win or a partly played round.
    if(docks&&FWalk()?.storyArrived?.(id))window.gotrBoot?.checkpoint?.('docks-entry');
    let rourkeAsset=docks?window.RourkeCombatVisual?.prepare():null;
    // The authored wolf is normally warm from the robbery. A resumed bout can
    // enter cold; overlap the request with venue loading and keep the stock fallback.
    const wolf=id==='market_robber'?window.FangModel:null;
    const wolfReady=wolf?.state()==='loading'||wolf?.state()==='idle';
    if(wolfReady)wolf.load()?.catch(()=>{});
    cleanup(); closeBeat();
    const r=run={ id, def: d, ctx, profileId: ctx.store.current()?.id, ended: false, mission: { titles: s.title, metric: 'wins' }, value: 0, target: 1 };
    hook();
    try {
      const ready=await ctx.change({ type: 'venue', venueId: d.venue || CH[1].venue });
      if(!currentBout(r))return;
      if(!ready){run=null;return false;}
    } catch (x) {
      console.warn('adventure venue',x);
      if(currentBout(r)){run=null;return false;}
      return;
    }
    if(rourkeAsset){
      let timer;
      try{rourkeAsset=await Promise.race([rourkeAsset,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),6500);})]);}
      finally{clearTimeout(timer);}
      if(!currentBout(r))return;
    }
    if(wolfReady&&wolf.state()==='loading'){
      let timer;
      try{await Promise.race([wolf.load(),new Promise(resolve=>{timer=setTimeout(resolve,2800);})]);}
      catch(x){console.warn('Market opponent model unavailable',x);}
      finally{clearTimeout(timer);}
      if(!currentBout(r))return;
    }
    const previousView=e.arena?.fightView;
    try {
      if (d.brick || d.cast) castBrick(r, d.cast || 'brick', { authoredWolf: wolf?.state()==='ready' });
      ctx.startFight({ preset: 'quick', rounds: d.rounds, roundSeconds: d.roundSeconds, restSeconds: d.restSeconds, ...(id === 'first_brick' ? { scriptFirstBrick: true } : {}), ...(d.place ? { place: d.place } : {}) }); // place 'gym': on the gym floor, Bruno referees
    } catch (x) { console.warn('adventure', x); }
    if(!currentBout(r))return;
    const view = e.arena?.fightView;
    if (!view || view===previousView) { restoreCast(r); run = null; toast(W().noStart, 'bad'); return false; }
    if(rourkeAsset)window.RourkeCombatVisual?.attach(view,rourkeAsset);
    run.view = view; view.storyFight = true; const entry = view.careerEntry, foe = view.match.fighters[entry?.species === 'lion' ? 'rabbit' : 'lion'];
    if (entry && d.opponent) entry.opponentName = T(d.opponent);
    if (foe && d.foe) { foe.power *= d.foe.power; foe.tempo *= d.foe.tempo; foe.skill = Math.min(.95, foe.skill + d.foe.skill); } // skill below the cap: a skilled player can still win
    run.ui = goalStrip(s);
    return true;
  }
  // The practice round with Bruno: started like a story fight on the gym floor, counted like a training (combos 8 / 14 / 20).
  async function coachRoundStart(ctx, id) {
    const e = window.app.engine, d = DEFS[id], s = SF().find(id), mission = A().missions.find(m => m.id === id);
    if (!window.CoachRound || !window.StoryCast) { toast(W().noStart, 'bad'); return false; }
    cleanup(); closeBeat();
    const r = run = { id, def: d, ctx, profileId: ctx.store.current()?.id, ended: false, mission, value: 0, target: mission.thresholds[2] };
    hook();
    try {
      const ready = await ctx.change({ type: 'venue', venueId: CH[1].venue });
      if (!currentBout(r)) return;
      if (!ready) { run = null; return false; }
    } catch (x) { console.warn('adventure venue', x); if (currentBout(r)) { run = null; return false; } return; }
    const previousView = e.arena?.fightView;
    let view = null;
    try {
      castBrick(r, d.cast);
      // Whoever ends it (the last line, Leave, the menu, the test skip): the fight view goes first, then Bruno is the coach again.
      const back = r.restore; r.restore = () => {
        try { if (e.arena?.fightView && e.arena.fightView === r.view) window.trainingControls?.chooseTarget?.('none'); } catch (x) { console.warn('adventure', x); }
        back?.();
      };
      ctx.startFight({ preset: 'quick', rounds: 1, roundSeconds: window.CoachRound.TIME.length, restSeconds: 0, place: d.place });
      view = e.arena?.fightView; if (view === previousView) view = null;
      if (view && currentBout(r)) {
        r.view = view; view.storyFight = true; if (view.careerEntry) view.careerEntry.opponentName = T(d.opponent);
        r.line = null; r.ui = goalStrip(s, () => r.line);
        r.round = window.CoachRound.attach(view, { hud: r.ui.root.querySelector('.story-fight-guide'), onLine: w => { r.line = w; r.ui?.refresh?.(); },
          onEnd: rules => { if (currentBout(r) && !r.ended) { r.value = rules.measured; finishRun().catch(x => console.warn('adventure', x)); } } });
      }
    } catch (x) { console.warn('adventure', x); view = null; }
    if (!currentBout(r)) return;
    if (!view) { removeRunHud(r); restoreCast(r); run = null; toast(W().noStart, 'bad'); return false; }
    return true;
  }
  async function storyFightDone(view) {
    const r = run; if (!r || r.ended || view !== r.view) return; r.ended = true; removeRunHud(r);
    const won = view.match.result.winner === view.careerEntry.species, d = r.def, ctx = r.ctx, pin = CH[1].pin, firstBrick = r.id === 'first_brick';
    // The first Brick fight records either outcome; the others only a win (a loss can be retried).
    const market=r.id==='market_robber', docksRetry=r.id==='docks_fight'&&FWalk()?.storyArrived?.(r.id);
    if(market)window.gotrBoot?.checkpoint?.('market');
    // A loss (or an unsuccessful result save) leaves an arrived player at
    // the Docks. Keep the reload checkpoint until a saved victory takes over.
    if(r.id==='docks_fight')window.gotrBoot?.checkpoint?.(docksRetry&&!won?'docks-entry':null);
    const firstVictory=!!victoryFilms[r.id]&&won&&!A().dreamDone(ctx.store.game(),r.id);
    if(firstVictory){
      markVictoryFilm(r.profileId,r.id,true);
      window.gotrBoot?.checkpoint?.(victoryFilms[r.id].checkpoint);
    }
    const res = d.any || won ? await recordStory(ctx, r.id, won ? 'won' : 'lost') : null;
    if(firstVictory&&!res?.ok){
      markVictoryFilm(r.profileId,r.id,false);
      if(docksRetry&&currentBout(r))window.gotrBoot?.checkpoint?.('docks-entry');
    }
    if (!currentBout(r)) return;
    if (res?.ok && res.coins) toast(fill(W().coins, { n: res.coins }), 'coin');
    pendingAfter = true; const at = { ok: d.any ? !!res?.ok : won && !!res?.ok, won, coins: res?.ok ? res.coins : 0 };
    const result = () => afterBeat(r.id, at);
    const after = film => {
      if(!currentBout(r))return;
      if (firstBrick) {
        const g=ctx.store.game();
        if (at.ok && !film?.error && film?.id==='dream_after_brick' &&
            SF().nextAfter(g,'first_brick')==='clean_gym') {
          cleanup(); run=null; pendingAfter=false;
          return launch(ctx,'clean_gym',{walked:true});
        }
        if (!firstBrickAtGym(at)) return brickStreet(r, result);
        cleanup(); run=null; pendingAfter=false;
        return;
      }
      if(market)return marketStreet(r,result);
      pendingAfter = false; if (at.ok && walkOn()) return;
      cleanup();run=null;
      if(at.ok)return coverWhile(()=>returnToStoryCity(ctx,()=>afterBeat(r.id,{...at,inGym:true})));
      return afterBeat(r.id,{...at,inGym:true});
    };
    // The street/Docks bout keeps its ringless look (no ring, no referee, bare hands, street clothes) until the next screen covers
    // it: gloves, outfit and hand gear go back in the same task that opens the film or the map, so no frame shows the ring or the
    // boxing kit in the street (owner report on v1.97: after the KO of Fang the ring, the referee and the gloves came back).
    const handBack = () => window.RinglessVenues?.release(window.app?.engine, true);
    const S = window.StoryScenes;
    if (d.after && res?.ok && S && (S.sceneIds || []).includes(d.after)) setTimeout(() => {
      if (!currentBout(r)) return;
      handBack(); restoreCast(r); rg()?.close?.();
      S.play(d.after,{outcome:won?'win':'loss',onDone:result=>{
        if(result?.replaced||!currentBout(r))return;
        if(firstVictory&&!result?.error)markVictoryFilm(r.profileId,r.id,false);
        void coverWhile(()=>after(result));
      }});
    },600); // Brick stays in the room until the scene takes over
    else setTimeout(() => { if (!currentBout(r)) return; handBack(); restoreCast(r); after(); }, 1200);
  }
  // ---- story flow (GOTR-0060): title cards, first open, Continue button, chapter goal, recap ----
  const CH_TITLE = { 1: L('The Dream', 'החלום', 'Мечта'), 2: L('Junior League', 'ליגת הנוער', 'Юниорская лига'), 3: L('The Underground', 'המחתרת', 'Подполье'), 4: L('Rising', 'בדרך למעלה', 'Восхождение'), 5: L('The Championship', 'האליפות', 'Чемпионат') };
  function chapterTitle(n) {
    const title=T(SF()?.titles?.[n]||CH_TITLE[n]);
    const ordinal=['','ראשון','שני','שלישי','רביעי','חמישי'][n];
    const lead=lang()==='he'&&ordinal?'פרק '+ordinal:W().chWord+' '+n;
    return title ? lead+': '+title : lead;
  }
  const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* optional */ } };
  function buildChapterHeading(text) {
    const heading=mk('h2','adv-title-heading');
    heading.dir='auto';
    heading.setAttribute('aria-label',text);
    // The first punctuation separates the existing localized ordinal from its title.
    // Keep the cinematic's text API unchanged and isolate direction on the text only.
    const separator=text.indexOf(': ');
    if(separator>0){
      const lead=mk('span','adv-title-kicker',text.slice(0,separator));
      lead.dir='auto';
      heading.append(lead);
    }
    const title=mk('span','adv-title-name',separator>0?text.slice(separator+2):text);
    title.dir='auto';
    heading.append(title);
    return heading;
  }
  // A chapter title is an overlay of the cinematic itself, not a second
  // dialog and never an input gate. Artwork/motion run underneath as usual.
  function mountChapterHeading(parent,text) {
    if(!text)return null;
    const veil=mk('div','story-chapter-heading');
    veil.lang=lang();veil.append(buildChapterHeading(text));
    veil.hidden=true;parent.append(veil);
    return elapsed=>{
      veil.hidden=elapsed<0||elapsed>=2;
      if(!veil.hidden)veil.style.opacity=String(Math.min(1,(2-elapsed)*3.4));
    };
  }
  // Automatic fallback for a chapter that has no opening movie.
  function titleCard(text,ms=1900,done) {
    if(document.getElementById('advTitleCard'))return;
    const el=mk('dialog','adv-title-card');el.id='advTitleCard';el.lang=lang();
    const title=buildChapterHeading(text);title.id='advChapterHeading';
    el.setAttribute('aria-labelledby',title.id);el.append(title);document.body.append(el);
    let fin=false;
    const end=()=>{
      if(fin)return;
      fin=true;clearTimeout(timer);el.close?.();el.remove();done?.();
    };
    const timer=setTimeout(end,ms);
    el.addEventListener('cancel',e=>{e.preventDefault();end();});
    el.addEventListener('close',end,{once:true});
    try{el.showModal();}catch{el.setAttribute('open','');}
  }
  function chapterEntry(ctx,s,g){
    const n=s.chapter,first=SF()?.chapters?.[n]?.steps?.find(x=>!x.side);
    if(n<2||first?.id!==s.id||SF().doneOf(g,s))return null;
    const profile=ctx.store.current(),key=sceneKey(profile,'chapter-card-'+n);
    if(lsGet(key)==='1')return null;
    return {text:chapterTitle(n),mark(){
      if(ctx.store.current()?.id!==profile?.id)return false;
      lsSet(key,'1');return true;
    }};
  }
  // First open of Adventure for this profile (GOTR-0078): pictures first. The opening film (beat 0) chains into the gym
  // conversation (beat 1) and the first fight vs Brick (beat 2); each part can be skipped and always advances.
  let pendingOpening = null;
  function openingPending(ctx) {
    const g = ctx.store.game(), first = SF()?.find('dream_arrival');
    return !!(ctx.store.current()?.id && g && first && lsGet('gotr.adv.nointro') !== '1'
      && !A().missions.some(m => starsOf(g, m.id)) && !A().bossWon(g, 'brick') && !SF().doneOf(g, first));
  }
  function onOpen(ctx) {
    if (!openingPending(ctx)) return resumeWalk();
    const player = ctx.store.current().id;
    if (pendingOpening === player || window.StoryScenes?.playing === 'dream_opening') return true;
    pendingOpening = player;
    window.CityAssets?.preload(); // Downloads alongside the rig; not a prerequisite to show the film.
    // Only the completed story step says the film is done. A browser killed mid-film
    // must keep the same profile eligible to replay it when the player chooses Continue.
    const play = (k = 0) => {
      if (pendingOpening !== player) return;
      if (ctx.store.current()?.id !== player || !openingPending(ctx)) { pendingOpening = null; return; }
      if (!window.app?.engine?.coach?.anatomy && k < 120) { setTimeout(() => play(k + 1), 500); return; }
      pendingOpening = null;
      launch(gameCtx(), 'dream_arrival');
    };
    play();
    return true;
  }
  // GOTR-0122: the player quit in the middle of a story walk (the walk was open when the page went away): back into it.
  function resumeWalk() {
    if (walkResumed) return false; const w = FWalk()?.storyWalk?.(); if (!w?.record?.open) return false;
    walkResumed = true;
    const go = (k = 0) => { // at boot the Fighter's rig may still be loading: try again (up to a minute), never over a film or a run
      if (window.StoryScenes?.playing || FWalk()?.playing || (run && !run.ended) || FWalk()?.storyWalk?.()?.step !== w.step) return;
      if (!walkGate(w.step) && k < 120) setTimeout(() => go(k + 1), 500);
    };
    setTimeout(go, 300); return true;
  }
  function chapterIntro(n) { const k = 'ch' + n; if (seen(k) || !window.AdventureStory?.lines['chapter_' + n]) return; mark(k); window.AdventureStory.show('chapter_' + n, 'intro'); }
  const stamp = () => { lsSet('gotr.adv.last', String(Date.now())); };
  // Short tile labels (at most 10 characters); the full title is in the detail. Boxing terms stay English.
  const SHORT = {
    clean_gym: L('Sweep up', 'לטאטא', 'Подмести'), night_shadow: L('The giant', 'הענק', 'Великан'), night_bag: L('Old bag', 'השק הישן', 'Мешок'), bag_drill: L('Bag drill', 'שק כפול', 'Вдвоём'),
    fair_kai: L('Fair', 'יריד', 'Ярмарка'), fair_back_gym: L('Back to the gym','חזרה למכון','Назад в зал'), morning_prep: L('Warm-up','חימום','Разминка'),
    fight_prep: L('Prep', 'הכנה', 'Подготовка'), advanced_training: L('With Bruno', 'עם ברונו', 'С Бруно'),
    first_stance: L('Stance', 'עמידה', 'Стойка'), one_two_mitts: L('One-two', 'ימין-שמאל', 'Двойка'), bag_power: L('Power', 'כוח', 'Сила'), roll_under_hook: L('Roll', 'Roll', 'Roll'), rope_rhythm: L('Rope', 'חבל', 'Скакалка'),
    heavy_bag_van: L('New bag', 'שק חדש', 'Мешок'), teach_the_kid: L('Teach kid', 'ללמד', 'Малыш'), morning_sparring: L('Sparring', 'ספארינג', 'Спарринг'), snoring_guard: L('Guard', 'שומר', 'Сторож'),
    curb_footwork: L('Footwork', 'רגליים', 'Шаги'), rooftop_balloons: L('Balloons', 'בלונים', 'Шарики'), whistle_chase: L('Whistle', 'משרוקית', 'Свисток'), kids_skateboard: L('Skateboard', 'סקייט', 'Скейт'), grandma_groceries: L('Grandma', 'סבתא', 'Бабушка'),
    influencer_challenge: L('Show-off', 'משפיען', 'Блогер'), clean_hands: L('Clean', 'נקי', 'Чисто'), crowd_circle: L('Crowd', 'מעגל', 'Круг'), rooftop_callout: L('Callout', 'אתגר', 'Вызов')
  };
  // GOTR-0069: the chapter sheet is a QUEST panel (chapter, step N of M, title, why, goal, reward, one primary button, progress
  // and Fighter Level), then a vertical timeline of every step (done / current / locked, side steps marked) and "Story so far".
  function render(ctx, opts = {}) {
    const w = FW(), W0 = W(), A_ = A(), F = SF(), g = ctx.store.game(), chap = opts.chapter || 1, st = F.state(g, chap), chName = T(F.titles[chap]);
    if (opts.select) selectPin = opts.select;
    const quest = mk('section', 'sf-quest'), rest = [], primary = (label, fn) => btn(label, fn, 'game-button adv-go adv-primary sf-primary');
    const kicker = text => mk('p', 'sf-kicker', text), chLine = fill(w.chapter, { n: chap, c: chName });
    const lvl = A_.level(g), toNext = F.starsToLevel(g, lvl + 1);
    // progress row: bar of finished main steps, Fighter Level and what the next level needs, and the timeline toggle
    const prog = mk('div', 'sf-prog'), bar = mk('span', 'sf-bar'), fillEl = mk('i'); fillEl.style.width = (100 * st.doneCount / st.total).toFixed(0) + '%'; bar.append(fillEl);
    bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(st.total)); bar.setAttribute('aria-valuenow', String(st.doneCount));
    const lv = mk('span', 'sf-level', `${st.doneCount}/${st.total} · ${fill(w.level, { l: lvl })} · ${fill(w.toNext, { k: toNext, n: lvl + 1 })}`);
    const tog = btn(w.steps + ' ▾', () => opts.expand?.(), 'sf-toggle'); prog.append(bar, lv, tog);
    if (!st.open) {
      const prev = F.chapters[chap - 1];
      quest.append(kicker(chLine), mk('p', 'sf-why', fill(w.lockedCh, { b: T(BOSS[prev.boss].name), c: T(F.titles[chap - 1]) })), primary(fill(w.goTo, { c: T(F.titles[chap - 1]) }), () => opts.select?.(prev.pin)));
    } else if (!st.current) {
      quest.append(kicker(chLine), mk('h4', 'sf-title', fill(w.complete, { n: chap })), mk('p', 'sf-why', fill(w.allDone, { n: chap })));
      const nx = F.chapters[chap + 1]; if (nx) quest.append(primary(fill(w.goTo, { c: T(F.titles[chap + 1]) }), () => opts.select?.(nx.pin)));
    } else {
      const cur = st.current, gt = cur.boss ? F.gate(g, chap) : null, m = A_.missions.find(x => x.id === cur.id);
      // GOTR-0078: the panel leads with the picture (who is in the scene), then ONE short line and the goal. No reward essay.
      if (cur.who && window.AdventureStory?.who[cur.who]) {
        const pic = mk('div', 'sf-pic'), St = window.AdventureStory; pic.append(St.bust(cur.who), Object.assign(mk('strong', 'sf-pic-name', St.speakerName?.(cur.who, lang()) ?? T(St.who[cur.who].name)), { dir: 'auto' }));
        quest.append(pic);
      }
      // GOTR-0100 follow-up (phones): the paws of the coming scene start building in the background while the panel is read
      try { if (!window.DreamScenes?.prefetch?.(cur.scene || cur.id) && cur.who) window.Paws?.prefetch?.([cur.who === 'hook' ? 'rourke' : cur.who], { prio: 2 }); } catch { /* paws are optional */ }
      quest.append(kicker(`${chLine} — ${fill(w.stepOf, { i: cur.n, n: st.total })}`), mk('h4', 'sf-title', T(cur.title)), mk('p', 'sf-why', T(cur.why)), mk('p', 'sf-goal', goalLine(cur)));
      if (cur.stand) quest.append(mk('p', 'sf-stand', standLine(cur).text));
      const u = F.unlocks(cur.id), opens = [u.next ? T(F.find(u.next).title) : null, u.extra ? T(u.extra) : null].filter(Boolean);
      const rw = cur.boss ? opens : [w.stars, m?.stat ? fill(w.statUp, { s: W0.stat[m.stat] }) : null, opens.length ? `${w.unlocks}: ${opens.join(' · ')}` : null].filter(Boolean);
      if (cur.boss && opens.length) rw.splice(0, rw.length, `${w.unlocks}: ${opens.join(' · ')}`);
      if (rw.length && !cur.who) quest.append(mk('p', 'sf-reward', `${w.reward}: ${rw.join(' · ')}`));
      if (gt) {
        const names = gt.steps.map(id => stepLabel(id)), list = gt.steps.map(id => { const s = F.find(id); return s.side ? `${w.side} · ${T(s.title)}` : fill(w.stepN, { i: st.main.find(x => x.id === id)?.n }); });
        quest.append(mk('p', 'sf-gate', fill(w.gate, { n: gt.need, l: gt.level, k: gt.stars, list: list.join(w.gateOr) })));
        if (gt.steps[0]) quest.append(primary(`${names[0]} ▶`, () => before(ctx, gt.steps[0])));
        const more = mk('div', 'sf-more'); if (gt.steps[1]) more.append(btn(`${names[1]} ▶`, () => before(ctx, gt.steps[1]), 'game-button adv-go adv-alt sf-small'));
        if (A_.freeMode()) more.append(btn(w.fightAnyway, () => before(ctx, cur.id, { force: true }), 'game-button adv-go adv-alt sf-small'));
        if (more.children.length) quest.append(more);
      } else if (FWalk()?.storyWalk?.()?.step === cur.id && window.FreeWalkCore) { quest.append(primary(`${window.FreeWalkCore.text(lang(), 'goal_' + cur.id)} ▶`, () => before(ctx, cur.id))); // GOTR-0122
      } else { const k = DEFS[cur.id]?.kind; quest.append(primary(k === 'film' ? w.watch : k === 'story_fight' || cur.boss ? w.fight : st.doneCount === 0 && !st.side.some(s => s.done) ? w.start : w.cont, () => before(ctx, cur.id))); }
      const skip=devSkipButton(cur.id,{ctx});if(skip)quest.append(skip);

    }
    const dev=devMissionPanel(ctx,chap,opts.select?()=>opts.select(F.chapters[chap].pin):null,opts.expand);if(dev)quest.append(dev);
    quest.append(prog);
    // timeline (shown when the sheet is expanded)
    const list = mk('ol', 'sf-steps'); list.setAttribute('aria-label', w.steps);
    for (const s of st.timeline) {
      // Development build: locked steps stay marked but can be started (like "Fight anyway").
      const can = s.status !== 'locked', row = mk('li', `sf-step sf-${s.status}${s.side ? ' sf-side' : ''}`), b = can ? btn('', () => before(ctx, s.id, { force: s.status === 'locked' }), 'sf-step-b') : mk('div', 'sf-step-b');
      if (!can) b.setAttribute('aria-disabled', 'true');
      const markTxt = s.status === 'done' ? '✓' : s.status === 'locked' ? '🔒' : s.side || s.status === 'optional' ? '✦' : String(s.n);
      const state = s.status === 'done' ? (s.boss ? W0.won : s.event ? w.done : starsText(s.stars)) : s.status === 'locked' ? w.locked : s.status === 'current' ? '▶' : s.status === 'optional' ? T(L('Optional','לא חובה','По желанию')) : w.side;
      b.append(mk('span', 'sf-mark', markTxt), mk('span', 'sf-name', `${s.side ? w.side + ' · ' : s.n + '. '}${T(s.title)}`), mk('span', 'sf-state', state));
      if (can) b.setAttribute('aria-label', `${s.side ? w.side : s.n}. ${T(s.title)} · ${state}`);
      row.append(b); const skip=devSkipButton(s.id,{ctx});if(skip)row.append(skip); list.append(row);
    }
    rest.push(list);
    // Story so far: one line per finished step, every chapter
    const jr = F.journal(g, lang()), sofar = mk('div', 'sf-sofar'); sofar.append(mk('strong', '', w.soFar));
    if (!jr.length) sofar.append(mk('p', '', w.soFarEmpty));
    for (const j of jr) { const n = F.state(g, j.chapter).main.find(x => x.id === j.id)?.n; sofar.append(mk('p', '', `✓ ${n ? n + '.' : w.side + ':'} ${j.text}`)); }
    rest.push(sofar);
    return { tiles: [], rest, quest, goal: null, primary: null, recap: null };
  }
  window.AdventureOldTown = { coverHandoff, resumeFreshArrival, resumeVictoryFilm, resumeMarketEntry, resumeOttoEntry, resumeNightGym, resumeLateVenue, resumeBagEntry, resumeFairHome, resumeMorningGym, resumeReadyRematch, resumeFirstBrickStart, resumePreWalkFilm(){const w=FWalk()?.storyWalk?.(); return !!(w && needsWalkFilm(w.step) && walkGate(w.step));}, devSkipAction, devSkip, devSkipButton, mountStreetMissionControl:devSkipButton, mountDevSceneSkip, devMode, recordStory, storyFightStart, storyFightDone, playFilm, shop, before, resumeFirstBrickGym, resumeGymAfterFilm, afterBeat, chapterSummary, launch, closeBeat, onOpen, openingPending, chapterIntro, titleCard, chapterTitle, mountChapterHeading, SHORT, CH, BOSS, toastLog, reward, render, start, startFromStreet, bossStart, goalText, leave, defs: DEFS, get run() { return run; }, copy, clearNext };
})();
