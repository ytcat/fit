/* Gloryland story layer (GOTR-0056, docs/adventure/STORY.md): a 1-2 line intro and outro per mission, spoken by a character with a
 * small drawn portrait, shown as plain text on the scene (no box), tap to skip. Lines already seen are kept in a journal.
 * Display only: nothing here changes rules or the save. EN/HE/RU. */
(() => {
  const L = (en, he, ru) => ({ en, he, ru });
  const who = {
    offscreen: { name: L('A voice', 'קול מהקהל', 'Голос из толпы'), mono: '…' },
    pip: { name: L('Mack', 'מאק', 'Мак'), look: { ears: 'long', fur: '#e9e2d4', accent: '#e63946' } },
    brick: { name: L('Brick', 'בריק', 'Брик'), look: { ears: 'round', fur: '#8a5a38', accent: '#2b364a', teeth: true } },
    dash: { name: L('Dash', 'דאש', 'Дэш'), look: { ears: 'point', fur: '#d9a441', accent: '#5fd0c7', spiky: true } },
    nephew: { name: L("Mack's nephew", 'האחיין של מאק', 'Племянник Мака'), look: { ears: 'long', fur: '#f1ece0', accent: '#f4c152', small: true } },
    guard: { name: L('Night guard', 'שומר הלילה', 'Ночной сторож'), look: { ears: 'round', fur: '#7d8795', accent: '#243044', cap: true } },
    hyena: { name: L('Hyena', 'צבוע', 'Гиена'), look: { ears: 'point', fur: '#b08a5a', accent: '#6b3b2b' } },
    king: { mono: L('KH', 'מה', 'КГ'), name: L('King Hyena', 'מלך הצבועים', 'Король гиен'), look: { ears: 'point', fur: '#8c6a3a', accent: '#c9a227', spiky: true, teeth: true } },
    raccoon: { name: L('Raccoon', 'דביבון', 'Енот'), look: { ears: 'round', fur: '#8b8f98', accent: '#2b2f3a', cap: true } },
    nico: { name: L('Nico', 'ניקו', 'Нико'), look: { ears: 'point', fur: '#e07a33', accent: '#e5b32c', small: true } },
    grandma: { name: L('Mrs. Hazel', 'גברת הייזל', 'Миссис Хейзел'), look: { ears: 'round', fur: '#d8cfc4', accent: '#8e5fa8' } },
    influencer: { name: L('Show-off', 'השוויצר', 'Хвастун'), look: { ears: 'point', fur: '#e0c8a0', accent: '#ff4d8d' } },
    vix: { name: L('Vix', 'ויקס', 'Викс'), look: { ears: 'point', fur: '#d9692f', accent: '#f3f6fb' } },
    // GOTR-0078 "The Dream" cast (docs/adventure/CHAPTER1_SCRIPT_V2.md). The Fighter is the player's boxer, shown as "You".
    fighter: { name: L('You', 'אתם', 'Ты'), look: { ears: 'round', fur: '#d9a35a', accent: '#b5562f', mane: '#8a4b22' } },
    bruno: { name: L('Coach Bruno', 'המאמן ברונו', 'Тренер Бруно'), look: { ears: 'round', fur: '#7a5a42', accent: '#5b6472', cap: true, muzzle: '#b9b2a6' } },
    fang: { name: L('Fang', 'פאנג', 'Фанг'), look: { ears: 'point', fur: '#6f737c', accent: '#17181c', teeth: true, chain: true } },
    hazel: { name: L('Mrs. Hazel', 'גברת הייזל', 'Миссис Хейзел'), look: { ears: 'point', fur: '#b98a5e', accent: '#7fa36b' } },
    otto: { name: L('Otto', 'אוטו', 'Отто'), look: { ears: 'round', fur: '#6b4a32', accent: '#2f6f8f', small: true } },
    slick: { name: L('Slick', 'סליק', 'Слик'), look: { ears: 'round', fur: '#a8865a', accent: '#4a4a52' } },
    hook: { name: L('Rourke', 'רורק', 'Рурк'), look: { ears: 'none', fur: '#5f7a4a', accent: '#3b5a7a', teeth: true } }
  };
  // Resolve the active profile when each line is displayed, never when the script is loaded.
  function speakerName(id, language, fallback, profile) {
    const names = who[id]?.name;
    const defaultName = fallback ?? names?.[language] ?? names?.en ?? '';
    if (id !== 'fighter') return defaultName;
    if (profile === undefined && typeof window !== 'undefined') {
      try { profile = window.ringfighterGame?.store?.current?.() ?? window.app?.engine?.career?.store?.current?.(); }
      catch { /* profile is not ready; use the existing localized fallback */ }
    }
    const name = profile?.name;
    return !profile?.guest && typeof name === 'string' && name.trim() ? name : defaultName;
  }
  // Story beats of chapter 1 (STORY.md): the recommended order. Missions are ids from adventure-progress.js.
  // Chapter 1 "The Dream" (GOTR-0078): beats 0-12 and side job A, grouped by the script's build slices.
  const beats = [
    { n: 1, ids: ['dream_arrival', 'dream_gym_talk', 'first_brick'] },
    { n: 2, ids: ['clean_gym', 'night_shadow', 'night_bag', 'dream_apology'] },
    { n: 3, ids: ['market_robber', 'buy_heavy_bag'] },
    { n: 4, ids: ['bag_drill', 'fight_prep', 'docks_fight'] },
    { n: 5, ids: ['advanced_training', 'fair_kai', 'fair_back_gym', 'morning_prep', 'brick'] },
    // Chapter 2, Market Row (STORY.md): Vix tests footwork, the Hyena crew runs the market, the raccoon steals Mack's whistle,
    // Grandma and the skateboard, Dash takes the crowd circle first, then King Hyena.
    { n: 1, chapter: 2, ids: ['league_form', 'clean_hands', 'league_kit'] },
    { n: 2, chapter: 2, ids: ['kids_skateboard', 'rooftop_callout', 'rooftop_balloons', 'whistle_chase', 'nico_name'] },
    { n: 3, chapter: 2, ids: ['influencer_challenge', 'grandma_groceries', 'crowd_circle'] },
    { n: 4, chapter: 2, ids: ['fang_form', 'laugh_drill'] },
    { n: 5, chapter: 2, ids: ['king_hyena'] }
  ];
  // The older chapter-1 missions (GOTR-0069 list) are no longer story steps; their lines stay for saves and the journal.
  const legacy = ['first_stance', 'one_two_mitts', 'heavy_bag_van', 'bag_power', 'snoring_guard', 'teach_the_kid', 'roll_under_hook', 'rope_rhythm', 'morning_sparring'];
  const order = beats.flatMap(b => b.ids), beatOf = id => beats.find(b => b.ids.includes(id))?.n || 0;
  const S = (w, en, he, ru) => ({ who: w, text: L(en, he, ru) });
  // intro / outro: up to two lines each. Dash walks in at the start of beat 4 as a scene line.
  // Kept short (about 70 characters at most) so a line reads at a glance on a 402 px phone.
  const lines = {
    first_stance: { intro: [S('pip', 'Feet first, kid. A house starts at the floor.', 'קודם הרגליים. בית מתחיל מהרצפה.', 'Сначала ноги. Дом начинается с пола.')], outro: [S('pip', 'Good. Now nobody tips you over. Almost nobody.', 'יפה. עכשיו אף אחד לא יפיל אתכם. כמעט.', 'Хорошо. Теперь тебя не свалить. Почти.')] },
    one_two_mitts: { intro: [S('pip', 'Jab, Cross. Hit the mitt, not my nose.', 'Jab, Cross. לכפה, לא לאף שלי.', 'Jab, Cross. В лапу, а не мне в нос.')], outro: [S('pip', 'That is a one-two. The corner by the window is yours.', 'זה ימין-שמאל. הפינה ליד החלון שלכם.', 'Вот это двойка. Угол у окна теперь твой.')] },
    heavy_bag_van: { intro: [S('brick', 'Nice gloves, rookie. The new bag is outside. It bites.', 'כפפות יפות, טירון. השק החדש בחוץ. הוא נושך.', 'Милые перчатки, салага. Новый мешок на улице. Кусается.')], outro: [S('brick', 'Huh. It did not flatten you. Beginner luck.', 'הא. הוא לא שיטח אתכם. מזל של מתחילים.', 'Хм. Он тебя не расплющил. Новичкам везёт.')] },
    bag_power: { intro: [S('pip', 'Brick says you hit like a pillow. Tell the bag.', 'בריק אומר שאתם מכים כמו כרית. ספרו לשק.', 'Брик говорит, ты бьёшь как подушка. Объясни мешку.')], outro: [S('brick', '...Who taught the pillow to punch?', '...מי לימד את הכרית להכות?', '...Кто научил подушку бить?')] },
    snoring_guard: { intro: [S('guard', 'Zzz... Jab... Hook... five more minutes, Mum...', 'זזז... Jab... Hook... עוד חמש דקות, אמא...', 'Хррр... Jab... Hook... ещё пять минут, мам...')], outro: [S('guard', 'I was not sleeping! I was guarding. With my eyes shut.', 'לא ישנתי! שמרתי. בעיניים עצומות.', 'Я не спал! Я сторожил. С закрытыми глазами.')] },
    teach_the_kid: { intro: [S('nephew', 'Uncle Mack says you know the one-two. Show me!', 'דוד מאק אמר שאתם יודעים ימין-שמאל. תראו לי!', 'Дядя Мак сказал, ты знаешь двойку. Покажи!')], outro: [S('nephew', 'Jab, Cross! Look out, world!', 'Jab, Cross! עולם, תיזהר!', 'Jab, Cross! Берегись, мир!')] },
    roll_under_hook: { intro: [S('dash', 'So this is the new one? My warm-up hits harder.', 'זה החדש? החימום שלי מכה חזק יותר.', 'Это новенький? Моя разминка бьёт сильнее.'), S('pip', 'Not yet. First you learn to Roll.', 'עוד לא. קודם לומדים Roll.', 'Рано. Сначала научись Roll.')], outro: [S('pip', 'Clean. His Hook would have hit only air.', 'נקי. ה-Hook שלו היה פוגע רק באוויר.', 'Чисто. Его Hook попал бы только в воздух.')] },
    rope_rhythm: { intro: [S('pip', 'Footwork is music. Do not step on the rope.', 'עבודת רגליים היא מוזיקה. לא לדרוך על החבל.', 'Работа ног — это музыка. На скакалку не наступать.')], outro: [S('pip', 'Light feet. Now a real round.', 'רגליים קלות. עכשיו סיבוב אמיתי.', 'Лёгкие ноги. Теперь настоящий раунд.')] },
    morning_sparring: { intro: [S('pip', 'A friendly round. Friendly still means you duck.', 'סיבוב ידידותי. גם בידידותי מתכופפים.', 'Дружеский раунд. В дружеском тоже ныряют.')], outro: [S('pip', 'You are ready. Brick is at the door. Literally.', 'אתם מוכנים. בריק בדלת. ממש בדלת.', 'Ты готов. Брик стоит в дверях. Буквально.')] },
    clean_hands: { intro: [S('vix', 'Everybody tells me how hard they hit. Show me how you move.', 'כולם מספרים לי כמה חזק הם מכים. תראה לי איך אתה זז.', 'Все рассказывают мне, как сильно бьют. А ты покажи, как двигаешься.')], outro: [S('vix', 'Come back any time you want another round.', 'תחזור מתי שבא לך על עוד סיבוב.', 'Приходи, если захочешь ещё раунд.')], lost: [S('vix', 'Your feet stopped. Move, then hit back.', 'הרגליים שלך נעצרו. קודם תזוז, ואז תחזיר.', 'Ты встал как вкопанный. Двигайся, а потом бей.')] },
    kids_skateboard: { intro: [S('hyena', 'If the kid wants his board back, he can come and take it. Or you can.', 'אם הילד רוצה את הסקייטבורד, שיבוא לקחת. או שאתה תבוא.', 'Если малыш хочет свою доску, пусть сам заберёт. Или ты попробуй.')], outro: [S('nico', 'Aunt Vix says you hit pretty hard. Can you teach me?', 'דודה ויקס אומרת שאתה מכה די חזק. תלמד אותי?', 'Тётя Викс говорит, что ты сильно бьёшь. Научишь меня?')] },
    rooftop_balloons: { intro: [S('vix', 'Watch out for the water balloons, and don’t stand still.', 'תיזהר מבלוני המים, ואל תעמוד במקום.', 'Берегись бомбочек с водой и не стой на месте.')], outro: [S('fighter', 'This is the paper from my parcel. Otto said 214, so why does it say 274?', 'זה הנייר מהחבילה שלי. אוטו אמר 214, אז למה כתוב פה 274?', 'Это обёртка от моей посылки. Отто сказал 214, почему же тут 274?')] },
    whistle_chase: { intro: [S('raccoon', 'New gloves, and they fit me perfectly! Try and catch me!', 'כפפות חדשות, והן יושבות עליי בול! נראה אותך תופס אותי!', 'Новые перчатки, и сидят отлично! Попробуй догони!')], outro: [S('otto', 'So that’s where your kit went. That’s the seventh one this month. I’ll lock the back door from now on.', 'אז לשם הלך הציוד שלך. זה כבר השביעי החודש. מעכשיו אני נועל את הדלת האחורית.', 'Так вот куда делась твоя форма. Это уже седьмая за месяц. Теперь буду запирать заднюю дверь.')] },
    rooftop_callout: { intro: [S('hyena', 'Hey, you! I bet you can’t land two punches in ten seconds.', 'היי, אתה! אני מתערב שלא תצליח לתת שתי מכות בעשר שניות.', 'Эй, ты! Спорим, не попадёшь и двух раз за десять секунд?')], outro: [S('hyena', 'Okay, not bad. But it won’t help you. The King already got paid to deal with you.', 'טוב, לא רע. אבל זה לא יעזור לך. המלך כבר קיבל כסף כדי לטפל בך.', 'Ладно, неплохо. Но это не поможет. Королю уже заплатили, чтобы он тобой занялся.')] },
    grandma_groceries: { intro: [S('raccoon', 'Ten coins says you can’t hit me.', 'אני מתערב איתך על עשרה מטבעות שלא תצליח לפגוע בי.', 'Спорим на десять монет, что ты в меня не попадёшь?')], outro: [S('hazel', 'It’s all here. And take an apple, please.', 'הכול פה. וקח תפוח, בבקשה.', 'Всё на месте. И яблоко возьми.')] },
    influencer_challenge: { intro: [S('influencer', 'Beat my record on the speed bag, and I’ll stop filming you.', 'תשבור את השיא שלי בשק המהירות, ואני אפסיק לצלם אותך.', 'Побей мой рекорд на груше, и я перестану тебя снимать.')], outro: [S('influencer', 'Fine, I’ll stop. But look at this one from last week. Isn’t that Vix giving money to the King’s crew?', 'טוב, אני מפסיק. אבל תראה את זה, משבוע שעבר. זאת לא ויקס שנותנת כסף לחבורה של המלך?', 'Ладно, не снимаю. Но глянь, это с прошлой недели. Разве это не Викс даёт деньги банде Короля?')] },
    crowd_circle: { intro: [S('dash', 'There are three of us, and I’m the last one. Let’s see how far you get.', 'אנחנו שלושה, ואני האחרון. נראה עד לאן תגיע.', 'Нас трое, и последний я. Посмотрим, докуда дойдёшь.')], outro: [S('dash', 'Okay, you’re good. If you tell anyone I said that, I’ll deny it.', 'אוקיי, אתה באמת טוב. אם תספר למישהו שאמרתי את זה, אני אכחיש.', 'Ладно, ты хорош. Но если кому-то расскажешь, я буду всё отрицать.')] },
    king_hyena: { intro: [S('bruno', 'When he laughs loud, slip, then hit him. That’s all you have to do.', 'כשהוא צוחק חזק, תתחמק ותן לו אגרוף ישר. זה כל מה שאתה צריך לעשות.', 'Когда он громко засмеётся, уклонись и бей прямой. Больше ничего не нужно.')], outro: [S('nico', 'When you’re famous, tell everybody I carried your gloves!', 'כשתהיה מפורסם, תספר לכולם שאני סחבתי לך את הכפפות!', 'Когда станешь знаменитым, расскажи всем, что это я нёс твои перчатки!')], lost: [S('bruno', 'You went in while he was waiting for you. Let him laugh first, then hit him.', 'נכנסת בזמן שהוא חיכה לך. תן לו לצחוק קודם, ואז תכה.', 'Ты полез, когда он тебя ждал. Дай ему сначала засмеяться, а потом бей.')] },
    league_form: { intro: [S('brick', 'That’s the Junior League. Get three stamps and you can fight.', 'זאת ליגת הנוער. אוספים שלוש חותמות, ואז אפשר להילחם.', 'Это Юниорская лига. Соберёшь три печати, и тебя допустят.')], outro: [S('fighter', 'I’ve only been here a few days. Who’s going to stand in my corner?', 'אני פה כמה ימים. מי כבר יעמוד בפינה שלי?', 'Я здесь всего пару дней. Кто будет у меня в углу?')] },
    league_kit: { intro: [S('otto', 'Vix called me. I’ve got a league kit here in your size.', 'ויקס התקשרה אליי. יש לי פה ציוד ליגה במידה שלך.', 'Викс мне звонила. У меня есть форма лиги твоего размера.')], outro: [S('nico', 'I’ll carry it to the gym for you. See you there!', 'אני אביא לך את זה למכון. נתראה שם!', 'Я сам отнесу её в зал. Увидимся там!')] },
    nico_name: { intro: [S('nico', 'Otto says I lost six parcels. I didn’t! Look, their labels were under the raccoon’s stall.', 'אוטו אומר שאיבדתי שש חבילות. לא איבדתי! תראה, התוויות שלהן היו מתחת לדוכן של הדביבון.', 'Отто говорит, я потерял шесть посылок. Неправда! Смотри, их этикетки лежали под прилавком енота.')], outro: [S('nico', 'One of them was Brick’s! That’s why his kit never came! And Otto says I can stay!', 'אחת מהן הייתה של בריק! בגלל זה הציוד שלו לא הגיע! ואוטו אמר שאני יכול להישאר!', 'Одна была для Брика! Вот почему его форма не пришла! А Отто сказал, что я могу остаться!')], lost: [S('nico', 'I know it’s hard to read. Can you look at them one more time?', 'אני יודע שקשה לקרוא. תוכל להסתכל עליהן עוד פעם אחת?', 'Я знаю, там плохо видно. Посмотришь ещё разок?')] },
    fang_form: { intro: [S('fang', 'Last chance. Give me the form.', 'הזדמנות אחרונה. תן לי את הטופס.', 'Последний шанс. Отдай бланк.')], outro: [S('fighter', 'The same gold again. So whose stamp is it?', 'שוב אותו זהב. אז של מי החותמת?', 'Опять то же золото. Так чья это печать?')], lost: [S('fang', 'I told you to go home. Leave the form here.', 'אמרתי לך ללכת הביתה. תשאיר פה את הטופס.', 'Я же сказал тебе идти домой. А бланк оставь тут.')] },
    laugh_drill: { intro: [S('vix', 'When Brick laughs loud, slip and hit back. When he laughs quietly, he’s only trying to fool you.', 'כשבריק צוחק חזק, תתחמק ותחזיר. כשהוא צוחק בשקט, הוא סתם מנסה לבלבל אותך.', 'Когда Брик смеётся громко, уклонись и бей. Когда тихо, он просто хочет тебя обмануть.')], outro: [S('brick', 'My face hurts from all that laughing. Is that normal?', 'כואבות לי הפנים מכל הצחוק הזה. זה נורמלי?', 'У меня от смеха уже щёки болят. Это нормально?')] },
    chapter_2: { intro: [S('vix', 'Welcome to Market Row. Everything here is fought for.', 'ברוכים הבאים לשדרת השוק. כאן נלחמים על הכול.', 'Добро пожаловать на Рыночный ряд. Здесь за всё приходится драться.')] },
    // ---- GOTR-0078 / GOTR-0084 Chapter 1 "The Dream", spoken as people talk. The Fighter: eager, a bit out of breath, respectful.
    // Bruno: gruff, dry, has seen a hundred kids like this. Brick: dismissive. Hebrew and Russian are written as native speech
    // (Hebrew: the characters say "you" to one young man, masculine singular). Variants: <kind>_won / <kind>_lost follow the first
    // Brick fight (adventure.story.firstBrick); <kind> is the default. The gym talk and the job offer match dream-core.js subtitles.
    dream_arrival: { intro: [S('fighter', 'Gloryland, finally. Now, where’s Bruno’s gym?', 'סוף סוף גלורילנד. טוב, איפה המכון של ברונו?', 'Наконец-то Глориленд. Так, где зал Бруно?')],
      outro:[S('fighter', 'Bruno’s Gym. That’s the door from the old photo.', 'זאת הדלת מהתמונה הישנה של קאי.', 'Это дверь со старой фотографии Кая.')] },
    dream_gym_talk: { intro: [S('fighter', 'You were in Kai’s corner. I came here because I want to be like him.', 'היית בפינה של קאי. באתי עד לפה במיוחד בגללו. אני רוצה להיות כמוהו.', 'Ты тренировал Кая. Я приехал, потому что хочу стать таким, как он.'),
      S('bruno', 'Don’t get your hopes up. I haven’t seen you box yet.', 'אל תפתח ציפיות. עוד לא ראיתי אותך מתאגרף.', 'Не обольщайся. Я ещё не видел тебя в бою.')],
      outro:[S('fighter', 'I dream of facing Kai in the ring. Give me just one round.', 'אני חולם לעלות לזירה מול קאי. רק תן לי סיבוב אחד.', 'Я мечтаю выйти на ринг против Кая. Дай мне хотя бы один раунд.'),
      S('bruno', 'Let’s see what you can do. Brick. Gloves. One round.', 'בוא נראה מה אתה יודע לעשות. בריק. כפפות. סיבוב אחד.', 'Посмотрим, на что ты способен. Брик. Перчатки. Один раунд.')] },
    first_brick: { intro: [S('brick', "This one? He won't last a minute.", 'זה? הוא לא יחזיק דקה.', 'Этот? Да он и минуты не продержится.'), S('bruno', 'Hands up, kid. Just stay on your feet.', 'ידיים למעלה, ילד. רק תישאר על הרגליים.', 'Руки выше, парень. Просто устой на ногах.')],
      outro: [S('bruno', 'I saw a spark. Let’s give it a few days and see.', 'ראיתי בך ניצוץ. ניתן לזה כמה ימים ונראה.', 'Я увидел в тебе искру. Давай попробуем несколько дней.'), S('fighter', 'Deal! When do we start?', 'סגרנו! מתי מתחילים?', 'Договорились! Когда начинаем?')],
      outro_won: [S('bruno', 'You beat Brick on day one. Huh. Deal: you clean, I train you.', 'ניצחת את בריק ביום הראשון. מעניין. עסקה: אתה מנקה, אני מאמן.', 'Побил Брика в первый же день? Ну надо же. Уговор: убираешь, я тренирую.'), S('fighter', 'Deal! When do we start?', 'סגרנו! מתי מתחילים?', 'Договорились! Когда начинаем?')],
      reply: [S('bruno', "You already did. The cartons are over there.", 'כבר התחלת. הקרטונים שם.', 'Уже начали. Коробки вон там.')] },
    clean_gym: { intro: [S('bruno', 'Find the matching gear in those cartons.', 'מצאו את זוגות הציוד שבקרטונים.', 'Найди в коробках парные вещи.')],
      outro: [S('bruno', 'Good work. Everything is on the shelf. Here is your pay.', 'עבודה טובה. הכול על המדף. הנה השכר.', 'Хорошая работа. Всё на полке. Вот твоя плата.')],
      // GOTR-0099 night shift (adventure/story/mop-game.js): the Fighter alone in the gym. job = before the shift, job_<stars> = after it
      job: [S('fighter', 'Quiet. Lights go out at midnight. Better get moving.', 'שקט. האורות כבים בחצות. כדאי להתחיל.', 'Тихо. В полночь свет погаснет. Пора за дело.')],
      job_0: [S('fighter', 'Lights out, and the floor is still dirty. Once more.', 'האורות כבו והרצפה עדיין מלוכלכת. עוד פעם.', 'Свет погас, а пол всё ещё грязный. Ещё раз.')],
      job_1: [S('fighter', 'Not bad. Bruno will still find a few spots.', 'לא רע. ברונו עוד ימצא כמה כתמים.', 'Неплохо. Бруно ещё найдёт пару пятен.')],
      job_2: [S('fighter', 'Clean enough. I can almost see the lamp in it.', 'די נקי. כמעט רואים בה את המנורה.', 'Довольно чисто. В полу почти видна лампа.')],
      job_3: [S('fighter', 'It shines. Bruno won\'t believe it was me.', 'היא מבריקה. ברונו לא יאמין שזה אני.', 'Блестит. Бруно не поверит, что это я.')] },
    night_shadow: { intro: [S('fighter', 'Back to basics. One punch at a time.', 'חוזרים לבסיס. מכה אחת בכל פעם.', 'Начну с основ. По одному удару.')],
      intro_won: [S('fighter', 'One lucky win means nothing. Tonight I work.', 'ניצחון אחד במזל זה כלום. הלילה עובדים.', 'Одна удачная победа — это ничего. Ночью работаю.')],
      outro: [S('fighter', 'Again. Faster.', 'שוב. יותר מהר.', 'Ещё. Быстрее.')] },
    night_bag: { intro: [S('fighter', 'Come on, old bag. Harder. Harder!', 'יאללה, שק זקן. יותר חזק. יותר חזק!', 'Давай, старый мешок. Сильнее. Сильнее!')],
      outro: [S('fighter', 'The chain snapped... Bruno is going to kill me.', 'השרשרת נקרעה... ברונו יהרוג אותי.', 'Цепь лопнула... Бруно меня убьёт.')] },
    dream_apology: { intro: [S('fighter', 'I stayed to train last night. The bag fell halfway through.', 'נשארתי להתאמן אתמול. באמצע האימון השק נפל.', 'Я вчера остался потренироваться. Посреди тренировки мешок упал.'), S('bruno', 'That chain was already worn out.', 'היא כבר הייתה גמורה. הייתי צריך להחליף אותה מזמן.', 'Цепь давно износилась. Надо было давно её заменить.')],
      outro: [S('bruno', 'Go to Otto by the market. Tell him I sent you.', 'לך לאוטו ליד השוק. תגיד לו ששלחתי אותך.', 'Сходи к Отто у рынка. Скажи, что я тебя послал.'),
        S('bruno', 'Ask what a new bag costs. Let’s see if I can afford it.', 'תברר כמה עולה שק חדש. נראה אם אני יכול להרשות לעצמי.', 'Узнай, сколько стоит новый мешок. Посмотрим, по карману ли мне.')] },
    market_robber: { intro: [S('hazel', 'My bag! Somebody stop him!', 'התיק שלי! שמישהו יעצור אותו!', 'Моя сумка! Держите его!'), S('fang', 'Walk away, kid. Bare hands hurt.', 'תמשיך ללכת, ילד. ידיים חשופות כואבות.', 'Иди своей дорогой, малой. Голыми кулаками больно.')],
      outro: [S('hazel', 'You got it back! Wait, the whole market wants to thank you.', 'החזרת אותו! רגע, כל השוק רוצה להגיד לך תודה.', 'Ты её вернул! Погоди, весь рынок хочет тебя отблагодарить.'), S('fighter', 'Thank you. You didn’t have to do that.', 'תודה. לא הייתם צריכים.', 'Спасибо. Не стоило.')],
      lost: [S('fang', 'Told you. Go home, kid.', 'אמרתי לך. לך הביתה, ילד.', 'Я же говорил. Иди домой, малой.')] },
    buy_heavy_bag: { intro: [S('fighter', 'Bruno sent me to ask how much a new bag costs.', 'ברונו שלח אותי לברר כמה עולה שק חדש.', 'Бруно послал меня узнать, сколько стоит новый мешок.'), S('otto', 'Hazel’s my friend. I saw you help her. I’ll make you a deal.', 'הייזל חברה טובה שלי. ראיתי מה עשית בשבילה. אתן לך מחיר טוב.', 'Хейзел моя подруга. Я видел, как ты ей помог. Сделаю скидку.')],
      outro: [S('otto', 'Just tell that old bear he’s lucky he found you.', 'רק תגיד לדוב הזקן שהיה לו מזל שמצא אותך.', 'Передай старому медведю, что ему повезло тебя найти.')] },
    bag_drill: { intro: [S('bruno', 'Wait, you bought a bag? I only sent you to ask the price.', 'רגע, קנית שק? שלחתי אותך רק לברר מחיר.', 'Погоди, ты купил мешок? Я же просил только узнать цену.'),
      S('fighter', 'Don’t worry. I helped Hazel at the market when some wolf tried to snatch her bag. Otto saw what happened and gave me a good deal on this.', 'אל תדאג. עזרתי להייזל בשוק עם איזה זאב שניסה לחטוף לה את התיק. אוטו ראה את זה ונתן לי הנחה טובה על השק.', 'Не переживай. На рынке какой-то волк попытался выхватить у Хейзел сумку, и я ей помог. Отто всё видел и сделал мне хорошую скидку.'),
      S('bruno', 'Mack, come help him hang the bag.', 'מאק, בוא תעזור לו לתלות את השק.', 'Мак, помоги ему повесить мешок.'),
      S('pip', 'You’re better off staying away from that wolf.', 'עדיף לך לא להתעסק עם הזאב הזה.', 'Лучше тебе с этим волком не связываться.'),
      S('fighter', 'Why?', 'למה?', 'Почему?'),
      S('pip', 'I don’t want to get mixed up in it.', 'אני לא רוצה להיות מעורב בזה.', 'Я не хочу в это ввязываться.'),
      S('bruno', 'Come on, you two. Let’s see how the new bag feels.', 'יאללה, שניכם. בואו נראה איך השק הזה מרגיש.', 'Давайте, оба. Посмотрим, каков новый мешок.')],
      outro: [] },
    fight_prep: { intro: [S('bruno', 'All right, Mack. Grab the mitts and run him through a session.', 'טוב, מאק, קח את הכפות ותעביר לו אימון.', 'Ладно, Мак. Бери лапы, проведи с ним тренировку.')], outro: [] },
    docks_fight: { intro: [S('fighter', 'No ring, no gloves... this is illegal.', 'בלי זירה, בלי כפפות... זה לא חוקי.', 'Ни ринга, ни перчаток... это же незаконно.'), S('bruno', 'Your call. Walk away or fight.', 'אתה מחליט. ללכת או להילחם.', 'Тебе решать. Уйти или драться.')],
      outro: [S('hook', 'Here. Your share.', 'קח. החלק שלך.', 'Вот. Твоя доля.'), S('offscreen', 'You were supposed to end it fast.', 'היית אמור לסיים את זה מהר.', 'Ты должен был быстро с этим покончить.')],
      lost: [S('hook', "The Docks aren't a gym, pup.", 'הנמל זה לא אולם, גור.', 'Доки — не зал, щенок.')] },
    advanced_training: { intro: [
      S('bruno', 'Good. Now do it again, slowly.', 'יפה. עכשיו תעשה את זה שוב לאט.', 'Хорошо. А теперь повтори, медленно.'),
      S('fighter', 'The part where I won?', 'את החלק שניצחתי בו?', 'Тот момент, когда я победил?'),
      S('bruno', 'The part where you almost lost.', 'את החלק שכמעט הפסדת בו.', 'Тот, в котором ты чуть не проиграл.')], outro: [] },
    fair_kai: { intro:[S('fighter', 'Time to get some sleep. Big day tomorrow.', 'טוב, הגיע הזמן לישון. מחר יום חשוב.', 'Пора спать. Завтра важный день.')],
      outro:[S('fighter', 'Back to Bruno’s.', 'חזרה למכון של ברונו.', 'Пора обратно к Бруно.')] },
    fair_back_gym: { intro:[S('bruno', 'Morning. We have until tonight. Let’s warm up.', 'בוקר טוב. יש לנו עד הערב. בוא נתחיל בחימום.', 'Доброе утро. До вечера ещё есть время. Давай разомнёмся.')],
      outro:[S('bruno', 'Mitts on. Let’s get moving.', 'כפות. בוא נתחיל.', 'Лапы готовы. Начнём.')] },
    morning_prep: { intro:[S('bruno', 'Let’s warm up.', 'בוא נתחיל בחימום.', 'Давай разомнёмся.')],
      outro:[S('bruno', 'That’s enough. See you in the ring tonight.', 'זה מספיק. נתראה הערב בזירה.', 'На сегодня хватит. Вечером увидимся на ринге.')] },
    brick: { intro: [
      S('brick', 'You ready?', 'אתה מוכן?', 'Готов?'),
      S('fighter', 'Born ready.', 'נולדתי מוכן.', 'Я родился готовым.')],
      outro: [
        S('pip', 'These are for you. Vix is waiting at the market.', 'זה בשבילך. ויקס מחכה לך בשוק.', 'Это тебе. Викс ждёт тебя на рынке.'),
        S('bruno', 'Still looking at him?', 'עדיין מסתכל עליו?', 'Всё ещё на него смотришь?'),
        S('fighter', 'Yeah. If I fight him someday, will you be in my corner?', 'כן. אם יהיה לי קרב מולו יום אחד, אתה בפינה שלי?', 'Да. Если я когда-нибудь выйду против него, будешь в моём углу?'),
        S('bruno', 'Ask me when you have a fight. Now help me close up.', 'תשאל אותי כשיהיה לך קרב. עכשיו תעזור לי לסגור.', 'Спроси, когда назначат бой. А сейчас помоги мне закрыть зал.')],
      lost: [S('bruno', 'Not yet. Train, and he goes down next time.', 'עוד לא. תתאמן, ובפעם הבאה הוא נופל.', 'Пока нет. Тренируйся — и в следующий раз он ляжет.')] },
  };
  // The lines for a step and kind, following the first Brick fight: lines[id][kind + '_won'|'_lost'] when it exists, else lines[id][kind].
  const pick = (id, kind, firstBrick) => (firstBrick && lines[id]?.[kind + '_' + firstBrick]) || lines[id]?.[kind] || [];
  const KEY = 'gotr.adv.story';
  const seenSet = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
  const markSeen = id => { try { const s = seenSet(); if (!s.includes(id)) { s.push(id); localStorage.setItem(KEY, JSON.stringify(s)); } } catch { /* optional */ } };
  const lang = () => ['en', 'he', 'ru'].includes(window.app?.lang) ? window.app.lang : 'en';
  // Small drawn bust: head, ears, shoulders. No emoji.
  // GOTR-0081: portraits come from adventure/portraits.js (3D head renders / monogram badges in a metal ring). The drawn bust
  // below is only the last fallback when that module is not loaded.
  function bust(id) {
    if (window.StoryPortraits) return window.StoryPortraits.el(id, { name: speakerName(id, lang()), mono: who[id]?.mono?.[lang()], accent: who[id]?.look?.accent });
    const k = who[id]?.look || {}, ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 40 40'); svg.setAttribute('width', '40'); svg.setAttribute('height', '40'); svg.setAttribute('aria-hidden', 'true'); svg.classList.add('adv-bust');
    const add = (tag, attrs) => { const n = document.createElementNS(ns, tag); for (const [a, v] of Object.entries(attrs)) n.setAttribute(a, v); svg.append(n); return n; };
    add('circle', { cx: 20, cy: 20, r: 20, fill: '#1a2230' });
    add('path', { d: 'M4 40 C6 30 14 28 20 28 C26 28 34 30 36 40Z', fill: k.accent || '#2b364a' });
    if (k.mane) add('circle', { cx: 20, cy: 19, r: 15, fill: k.mane }); // the lion Fighter: a mane behind the head
    if (k.ears === 'none') { /* crocodile: no ears */ }
    else if (k.ears === 'long') { add('ellipse', { cx: 14, cy: 8, rx: 3, ry: 9, fill: k.fur }); add('ellipse', { cx: 26, cy: 8, rx: 3, ry: 9, fill: k.fur }); }
    else if (k.ears === 'point') { add('path', { d: 'M9 14 L12 3 L18 11Z', fill: k.fur }); add('path', { d: 'M31 14 L28 3 L22 11Z', fill: k.fur }); }
    else { add('circle', { cx: 11, cy: 11, r: 4, fill: k.fur }); add('circle', { cx: 29, cy: 11, r: 4, fill: k.fur }); }
    add('ellipse', { cx: 20, cy: 20, rx: k.small ? 8 : 10, ry: k.small ? 8 : 10, fill: k.fur });
    if (k.muzzle) add('ellipse', { cx: 20, cy: 23.5, rx: 5.5, ry: 4, fill: k.muzzle });
    if (k.chain) add('path', { d: 'M13 31 Q20 36 27 31', stroke: '#e0b23a', 'stroke-width': 1.6, fill: 'none' });
    if (k.spiky) add('path', { d: 'M10 14 L13 7 L17 12 L20 5 L23 12 L27 7 L30 14Z', fill: k.fur });
    if (k.cap) add('path', { d: 'M9 15 Q20 4 31 15Z', fill: '#243044' });
    add('circle', { cx: 16.5, cy: 19, r: 1.3, fill: '#111' }); add('circle', { cx: 23.5, cy: 19, r: 1.3, fill: '#111' });
    add('path', { d: k.spiky ? 'M16 25 Q20 28 24 24' : 'M17 25 Q20 27 23 25', stroke: '#111', 'stroke-width': 1.2, fill: 'none' });
    if (k.teeth) add('rect', { x: 18.5, y: 25.5, width: 3, height: 3.5, fill: '#fff' });
    return svg;
  }
  let cur = null;
  function stop() { if (cur) { clearTimeout(cur.timer); cur.el.remove(); cur = null; } }
  // Plays the lines one after another as plain text with a small portrait; a tap skips to the next line.
  function show(id, kind) {
    stop();
    const list = lines[id]?.[kind]; if (!list?.length) return false;
    const el = document.createElement('div'); el.className = 'adv-story'; el.id = 'advStory'; el.dir = document.documentElement.dir || 'ltr'; el.setAttribute('role', 'status');
    (document.querySelector('dialog[open]') || window.app?.engine?.stage || document.body).append(el); cur = { el, i: 0 };
    const next = () => {
      clearTimeout(cur.timer); const line = list[cur.i++]; if (!line) { stop(); return; }
      el.replaceChildren(bust(line.who)); const t = document.createElement('p'), n = document.createElement('strong');
      n.dir = 'auto'; n.textContent = speakerName(line.who, lang()); t.append(n, document.createTextNode(' ' + line.text[lang()])); el.append(t); markSeen(id + '.' + kind + '.' + (cur.i - 1)); el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
      cur.timer = setTimeout(next, 3600);
    };
    el.addEventListener('pointerdown', next); next(); return true;
  }
  // Journal: every line already seen, in story order.
  function journal() {
    const seen = seenSet(), out = [];
    for (const id of [...order, ...legacy]) for (const kind of Object.keys(lines[id] || {})) (lines[id]?.[kind] || []).forEach((l, i) => { if (seen.includes(id + '.' + kind + '.' + i)) out.push({ id, kind, who: l.who, name: speakerName(l.who, lang()), text: l.text[lang()] }); });
    return out;
  }
  // A line said somewhere else (a skill game's own screen) goes into the journal too.
  const mark = (id, kind, i = 0) => markSeen(id + '.' + kind + '.' + i);
  const api = { pick, legacy, who, speakerName, beats, order, beatOf, lines, show, stop, journal, bust, mark, seen: seenSet, reset: () => { try { localStorage.removeItem(KEY); } catch { /* optional */ } } };
  if (typeof module !== 'undefined') module.exports = api; else window.AdventureStory = api;
})();
