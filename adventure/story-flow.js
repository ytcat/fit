/* Story mode (GOTR-0069): each chapter is an ORDERED list of numbered story steps. Exactly one main step is current;
 * finished steps (at least one star, or the boss beaten) stay finished and can be replayed; later steps are locked.
 * Side steps are optional and appear once the step they follow is finished. A step's state is derived from the adventure save:
 * mission stars, boss wins and, for chapter 1 "The Dream" (GOTR-0078), adventure.story (films, talks, story fights, the purchase;
 * older saves are mapped once by adventure-progress.js migrate).
 * Data + pure rules + EN/HE/RU story text. Works in node (tests) and the browser (window.StoryFlow). */
(() => {
  const L = (en, he, ru) => ({ en, he, ru });
  // S(id, title, why, recap, opts): why = why the Fighter does this NOW (who asked, what is at stake); recap = one line for "Story so far".
  const S = (id, title, why, recap, o = {}) => ({ id, title, why, recap, ...o });
  const chapters = {
    // GOTR-0078 Chapter 1 "The Dream" (docs/adventure/CHAPTER1_SCRIPT_V2.md): beats 0-12 plus the required gym shift after the first fight. Ids are stable and listed in
    // adventure-progress.js dreamSteps (save order and old-save mapping). why = ONE short line under the picture; who = the face shown.
    // event: finished by a story event (film, talk, fight, purchase), not by stars. stand: what still stands in for the real scene.
    1: { coach: 'bruno', pin: 'oldtown', boss: 'brick', steps: [
      S('dream_arrival', L('The big city', 'העיר הגדולה', 'Большой город'),
        L('The bus stops. One bag, no money, and a dream.', 'האוטובוס עוצר. תיק אחד, בלי כסף, וחלום.', 'Автобус останавливается. Одна сумка, ни денег, и мечта.'),
        L('Came to the big city with one bag, no money and a dream: world champion.', 'הגעתם לעיר הגדולה עם תיק אחד, בלי כסף ועם חלום: אלוף העולם.', 'Приехал в большой город с одной сумкой, без денег и с мечтой: стать чемпионом мира.'),
        { event: true, who: 'fighter', beat: 0, goal: L('Watch the arrival (Skip any time)', 'צפו בהגעה (אפשר לדלג)', 'Посмотри приезд (можно пропустить)') }),
      S('dream_gym_talk', L('Coach Bruno', 'המאמן ברונו', 'Тренер Бруно'),
        L('Bruno was Kai Roo’s first coach. Ask him for a chance.', 'ברונו היה המאמן הראשון של קאי רוּ. בקשו ממנו הזדמנות.', 'Бруно был первым тренером Кая Ру. Попроси у него шанс.'),
        L('Bruno trained Kai before he was famous. Kai left when the cameras arrived. Bruno agreed to see what you could do.', 'ברונו אימן את קאי לפני שהתפרסם. כשבאו המצלמות, קאי עזב. ברונו הסכים לראות מה אתם יודעים לעשות.', 'Бруно тренировал Кая до славы. Когда появились камеры, Кай ушёл. Бруно согласился посмотреть, на что ты способен.'),
        { event: true, who: 'bruno', beat: 1, goal: L('Talk to Coach Bruno (Skip any time)', 'דברו עם המאמן ברונו (אפשר לדלג)', 'Поговори с тренером Бруно (можно пропустить)') }),
      S('first_brick', L('First fight: Brick', 'קרב ראשון: בריק', 'Первый бой: Брик'),
        L('Brick is the gym champion. Show Bruno you won’t back down.', 'בריק הוא אלוף האולם. תראו לברונו שאתם לא נרתעים.', 'Брик — чемпион зала. Покажи Бруно, что не отступишь.'),
        L('Lost to Brick on the first day, but didn’t quit. Bruno gave you a job and a bed.', 'הפסדתם לבריק ביום הראשון, אבל לא ויתרתם. ברונו נתן לכם עבודה ומיטה.', 'В первый день проиграл Брику, но не сдался. Бруно дал тебе работу и койку.'),
        { event: true, who: 'brick', beat: 2, recapWon: L('Beat Brick on the first day. Bruno gave you a job and a bed.', 'ניצחתם את בריק ביום הראשון. ברונו נתן לכם עבודה ומיטה.', 'В первый же день побил Брика. Бруно дал тебе работу и койку.'),
          goal: L('Box one round with Brick.', 'התאגרפו סיבוב אחד מול בריק.', 'Проведи один раунд с Бриком.'),
          unlock: L('a job and a bed', 'עבודה ומיטה', 'работа и койка') }),
      S('clean_gym', L('Sort the gym delivery', 'לסדר את המשלוח במכון', 'Разобрать доставку в зале'),
        L('Match the gear and shelve Bruno’s delivery.', 'מצאו את הזוגות במשלוח של ברונו וסדרו על המדף.', 'Найди пары и разложи доставку Бруно на полке.'),
        L('Sorted Bruno’s delivery and earned a wage.', 'סידרתם את המשלוח של ברונו וקיבלתם שכר.', 'Разобрал доставку Бруно и получил плату.'),
        { who: 'bruno', beat: 'A', goal: L('Find all 6 pairs in the cartons.', 'מצאו את כל 6 הזוגות בקרטונים.', 'Найди в коробках все 6 пар.'), unlock: L('the gym at night', 'האולם בלילה', 'ночной зал') }),
      S('night_shadow', L('Night Shadowboxing', 'Shadowboxing בלילה', 'Shadowboxing ночью'),
        L('Night, the gym is empty. Just you and your shadow.', 'לילה, האולם ריק. רק אתם והצל.', 'Ночь, зал пуст. Только ты и твоя тень.'),
        L('Trained Shadowboxing alone at night.', 'התאמנתם Shadowboxing לבד בלילה.', 'Ночью в одиночку тренировал Shadowboxing.'),
        { who: 'fighter', beat: 3, scene: 'dream_night_training' }),
      S('night_bag', L('The old bag', 'השק הישן', 'Старый мешок'),
        L('Still night. Hit the old heavy bag like you mean it.', 'עדיין לילה. הכו בשק הכבד הישן ברצינות.', 'Всё та же ночь. Бей старый тяжёлый мешок всерьёз.'),
        L('Hit the old heavy bag so hard the chain snapped.', 'הכיתם בשק הישן כל כך חזק שהשרשרת נקרעה.', 'Бил старый мешок так, что лопнула цепь.'),
        { who: 'fighter', beat: 4 }),
      S('dream_apology', L('Owning up', 'לקחת אחריות', 'Признание'),
        L('The bag is on the floor. Tell Bruno before he finds it.', 'השק על הרצפה. ספרו לברונו לפני שהוא ימצא.', 'Мешок на полу. Скажи Бруно, пока он сам не нашёл.'),
        L('Told Bruno what happened and set out to ask Otto for a price.', 'סיפרתם לברונו מה קרה ויצאתם לברר מחיר אצל אוטו.', 'Рассказал Бруно, что случилось, и пошёл узнать цену у Отто.'),
        { event: true, who: 'bruno', beat: 5, goal: L('Own up to Bruno', 'ספרו לברונו', 'Признайся Бруно') }),
      S('market_robber', L('The robber', 'השודד', 'Грабитель'),
        L("Market Row. A wolf just grabbed a lady's handbag.", 'שדרת השוק. זאב חטף עכשיו תיק לגברת.', 'Рыночный ряд. Волк только что вырвал сумку у дамы.'),
        L('Stopped Fang the robber; the market paid for a new heavy bag.', 'עצרתם את השודד פאנג; השוק שילם על שק כבד חדש.', 'Остановил грабителя Фанга; рынок заплатил за новый тяжёлый мешок.'),
        { event: true, who: 'fang', beat: 6, scene: 'dream_market_robbery', goal: L('Win the street fight', 'נצחו בקרב הרחוב', 'Выиграй уличную драку') }),
      S('buy_heavy_bag', L('A new bag', 'שק חדש', 'Новый мешок'),
        L("Otto's Corner. The reward pays for a new heavy bag.", 'הפינה של אוטו. הפרס משלם על שק כבד חדש.', 'Лавка Отто. Награды хватит на новый тяжёлый мешок.'),
        L("Bought a new heavy bag at Otto's Corner.", 'קניתם שק כבד חדש בפינה של אוטו.', 'Купил новый тяжёлый мешок в лавке Отто.'),
        { event: true, who: 'otto', beat: 7, goal: L('Buy the heavy bag: {price} ◈', 'קנו את השק הכבד: {price} ◈', 'Купи тяжёлый мешок: {price} ◈') }),
      S('bag_drill', L('Two-sided drill', 'תרגיל משני הצדדים', 'Мешок с двух сторон'),
        L('Hang the new bag with Mack and try it out together.', 'תלו את השק החדש עם מאק ונסו אותו יחד.', 'Повесь новый мешок вместе с Маком и опробуй его.'),
        L('Tested the new bag with Mack, from both sides.', 'בדקתם את השק החדש עם מאק, משני הצדדים.', 'Проверил новый мешок с Маком, с двух сторон.'),
        { who: 'bruno', beat: 8, scene: 'dream_new_bag' }), // the drill with Mack is the skill game bag_duo (GOTR-0106)
      S('fight_prep', L('Fight preparation', 'הכנה לקרב', 'Подготовка к бою'),
        L('Bruno asks Mack to take you through a mitts drill.', 'ברונו מבקש ממאק להעביר לך אימון כפות.', 'Бруно просит Мака провести тренировку на лапах.'),
        L('Trained with Mack on the mitts.', 'התאמנתם עם מאק על הכפות.', 'Потренировался с Маком на лапах.'),
        { who: 'pip', beat: 9, scene: 'dream_mitts_intro' }),
      S('docks_fight', L('The Docks', 'הנמל', 'Доки'),
        L('Night at the Docks. No ring, no gloves, cash on a barrel.', 'לילה בנמל. בלי זירה, בלי כפפות, כסף על חבית.', 'Ночь в Доках. Ни ринга, ни перчаток, деньги на бочке.'),
        L('Won a bare-knuckle fight against Rourke at the Docks.', 'ניצחתם את רורק בקרב בלי כפפות בנמל.', 'Выиграл бой без перчаток против Рурка в Доках.'),
        { event: true, who: 'hook', beat: 10, scene: 'dream_docks', goal: L('Win the fight at the Docks', 'נצחו בקרב בנמל', 'Выиграй бой в Доках') }),
      S('advanced_training', L('Advanced training', 'אימון מתקדם', 'Продвинутая тренировка'),
        L('Longer Combos: a counter after the Slip, body then head.', 'Combo ארוכים יותר: מכת נגד אחרי Slip, גוף ואז ראש.', 'Длинные Combo: контратака после Slip, корпус, потом голова.'),
        L('Learned to counter after a Slip.', 'למדתם להחזיר מכה אחרי Slip.', 'Научился контратаковать после Slip.'),
        { who: 'bruno', beat: 11, scene: 'dream_advanced_training' }),
      S('fair_kai', L('An evening at the fair', 'ערב חופשי ביריד', 'Вечер на ярмарке'),
        L('To continue the story, go to Kai Roo’s exhibition tent at the fair.', 'כדי להמשיך בסיפור, לך לאוהל התצוגה של קאי רו ביריד.', 'Чтобы продолжить историю, иди в выставочный шатёр Кая Ру на ярмарке.'),
        L('Spent the evening at the fair and visited Kai Roo’s exhibition.', 'ביליתם ערב ביריד וביקרתם בתערוכה של קאי רו.', 'Провёл вечер на ярмарке и посетил выставку Кая Ру.'),
        { event: true, who: 'fighter', goal: L('Visit Kai Roo’s exhibition', 'בקרו בתערוכה של קאי רו', 'Посети выставку Кая Ру') }),
      S('fair_back_gym', L('Back before morning', 'חזרה למכון', 'Возвращение в зал'),
        L('Walk back to Bruno’s gym to get some sleep.', 'חזרו ברגל למכון של ברונו לישון.', 'Вернись пешком в зал Бруно и отдохни.'),
        L('Went back to Bruno’s gym and slept before fight day.', 'חזרתם למכון של ברונו וישנתם לפני יום הקרב.', 'Вернулся в зал Бруно и выспался перед днём боя.'),
        { event: true, who: 'bruno', goal: L('Return to Bruno’s gym', 'חזרו למכון של ברונו', 'Вернись в зал Бруно') }),
      S('morning_prep', L('Morning warm-up', 'חימום בוקר', 'Утренняя разминка'),
        L('There’s time before tonight’s rematch. Warm up with the mitts.', 'יש עוד זמן לפני הקרב החוזר בערב. מתחממים על הכפות.', 'До вечернего реванша ещё есть время. Разомнись на лапах.'),
        L('Finished the morning session before the rematch.', 'סיימתם את אימון הבוקר לפני הקרב החוזר.', 'Закончил утреннюю тренировку перед реваншем.'),
        { who: 'bruno' }),
      S('brick', L('Rematch: Brick', 'קרב חוזר: בריק', 'Реванш: Брик'),
        L('Fight night at the gym. The whole neighbourhood came to watch.', 'ערב קרבות באולם. כל השכונה באה לראות.', 'Вечер боёв в зале. Посмотреть пришёл весь район.'),
        L('Beat Brick in front of the whole neighbourhood.', 'ניצחתם את בריק מול כל השכונה.', 'Победил Брика на глазах у всего района.'),
        { boss: true, who: 'brick', beat: 12, scene: 'dream_fight_night', unlock: L('Chapter 2: Junior League', 'פרק 2: ליגת הנוער', 'Глава 2: Юниорская лига') })
    ] },
    2: { coach: 'vix', pin: 'market', boss: 'king_hyena', steps: [
      S('league_form', L('Three stamps', 'שלוש חותמות', 'Три печати'),
        L('It’s Monday morning, and there’s a new poster in Bruno’s Gym. Brick is standing in front of it.', 'יום שני בבוקר, ובמכון של ברונו תלוי פוסטר חדש. בריק עומד מולו.', 'Утро понедельника, и в зале Бруно висит новая афиша. Перед ней стоит Брик.'),
        L('Took a Junior League form: three stamps, and a corner that is still empty.', 'לקחתם טופס של ליגת הנוער: שלוש חותמות, ואיש פינה שעוד חסר.', 'Взял бланк Юниорской лиги: три печати и пустая строка «Угол».'),
        { event: true, who: 'brick', scene: 'ch2_form', goal: L('Read the league poster', 'קראו את הפוסטר של הליגה', 'Прочитай афишу лиги'), unlock: L('your league form', 'טופס הליגה שלכם', 'твой бланк лиги') }),
      // Vix's test is one step: the walk to her, her film, one round, her stamp. (Older builds had 'curb_footwork' before it; saves may still hold that id.)
      S('clean_hands', L("Vix's test", 'המבחן של ויקס', 'Проверка Викс'),
        L('Vix has the first stamp, and she only gives it to people who can move.', 'החותמת הראשונה אצל ויקס. היא מסתכלת על הרגליים לפני שהיא מסתכלת על הפנים.', 'Первая печать у Викс. Сначала она смотрит на ноги, а уже потом в лицо.'),
        L('First stamp: Vix. The King’s crew was watching.', 'חותמת ראשונה: ויקס. החבורה של המלך הסתכלה.', 'Первая печать: Викс. Банда Короля смотрела.'),
        { who: 'vix', scene: 'ch2_vix', stamp: 0, unlock: L('stamp 1 of 3', 'חותמת 1 מתוך 3', 'печать 1 из 3') }),
      S('league_kit', L('A kit of your own', 'ציוד משלך', 'Своя форма'),
        L('It’s Tuesday. You can’t fight in the league with borrowed gloves, and Otto has a kit in your size.', 'יום שלישי. לזירה של הליגה לא עולים עם כפפות של אחרים, ובחנות של אוטו מחכה ציוד במידה שלכם.', 'Вторник. В лиге не дерутся в чужих перчатках, а у Отто есть комплект твоего размера.'),
        L('Bought your first professional kit with the money from the Docks.', 'קניתם את הציוד המקצועי הראשון שלכם, בכסף מהקרב בנמל.', 'Купил свою первую профессиональную форму на деньги из Доков.'),
        { event: true, who: 'otto', scene: 'ch2_kit', goal: L('Buy the league kit at Otto’s Corner', 'קנו את ציוד הליגה בפינה של אוטו', 'Купи форму лиги в «Уголке Отто»'), unlock: L('gloves, trunks, boots and belt', 'כפפות, מכנסיים, נעליים וחגורה', 'перчатки, трусы, боксёрки и пояс') }),
      S('kids_skateboard', L('The skateboard', 'הסקייטבורד', 'Скейтборд'),
        L('Nico was bringing you the kit. One of the King’s crew stopped him on the way.', 'ניקו היה בדרך אליכם עם הציוד. אחד מהחבורה של המלך עצר אותו.', 'Нико вёз тебе форму. По дороге его остановил один из банды Короля.'),
        L('Got Nico’s board back. The parcel with your kit was already gone.', 'החזרתם לניקו את הסקייטבורד. החבילה עם הציוד כבר נעלמה.', 'Вернул Нико скейт. А посылка с формой уже исчезла.'),
        { who: 'hyena', scene: 'ch2_board' }),
      S('rooftop_callout', L('Rooftop callout', 'אתגר על הגג', 'Вызов с крыши'),
        L('Somebody up there bets you can’t land two punches in ten seconds.', 'מישהו שם למעלה מתערב שלא תצליחו לפגוע פעמיים בעשר שניות.', 'Кто-то наверху спорит, что ты не попадёшь и двух раз за десять секунд.'),
        L('Won the rooftop bet.', 'ניצחתם בהתערבות על הגג.', 'Выиграл спор на крыше.'),
        { side: true, after: 'kids_skateboard', who: 'hyena' }),
      S('rooftop_balloons', L('Under the roofs', 'מתחת לגגות', 'Под крышами'),
        L('They took your parcel over the roofs, and they don’t want company. Keep moving.', 'הם ברחו עם החבילה דרך הגגות, והם לא רוצים חברה. אל תעצרו.', 'Они унесли посылку по крышам и гостей не ждут. Не останавливайся.'),
        L('Got through the alley under the roofs and found the wrapping: 214 had become 274.', 'עברתם את הסמטה מתחת לגגות ומצאתם את האריזה: 214 הפך ל־274.', 'Прошёл переулок под крышами и нашёл обёртку: 214 стало 274.'),
        { who: 'vix' }),
      S('whistle_chase', L('The stolen gloves', 'הכפפות הגנובות', 'Украденные перчатки'),
        L('A raccoon is running around in your new league gloves. Cut him off.', 'דביבון מסתובב עם כפפות הליגה החדשות שלכם. חסמו אותו.', 'По рынку бегает енот в твоих новых перчатках. Отрежь ему путь.'),
        L('Second stamp: the stalls. Mrs. Hazel had been saving it.', 'חותמת שנייה: הדוכנים. גברת הייזל שמרה אותה.', 'Вторая печать: прилавки. Миссис Хейзел её берегла.'),
        { who: 'raccoon', scene: 'ch2_gloves', stamp: 1, unlock: L('stamp 2 of 3', 'חותמת 2 מתוך 3', 'печать 2 из 3') }),
      S('nico_name', L('Nico’s name', 'השם הטוב של ניקו', 'Честное имя Нико'),
        L('Six other parcels went missing this month, and Otto blames Nico. If nobody can explain it by tonight, he loses his job.', 'עוד שש חבילות נעלמו החודש, ואוטו מאשים את ניקו. אם אף אחד לא יסביר את זה עד הערב, הוא מפוטר.', 'В этом месяце пропали ещё шесть посылок, и Отто винит Нико. Если никто не объяснит это до вечера, его уволят.'),
        L('Proved that Nico never lost a parcel. All six were kits for new boxers.', 'הוכחתם שניקו לא איבד אף חבילה. בכולן היה ציוד למתאגרפים חדשים.', 'Доказал, что Нико не терял посылок. Во всех была форма для новичков.'),
        { side: true, after: 'whistle_chase', who: 'nico' }),
      S('influencer_challenge', L('The show-off', 'השוויצר', 'Хвастун'),
        L('He films you for his channel and won’t stop. Beat his speed-bag record and the camera goes off.', 'הוא מצלם אתכם לערוץ שלו ולא מפסיק. שברו את השיא שלו בשק המהירות והמצלמה נכבית.', 'Он снимает тебя для своего канала и не отстаёт. Побей его рекорд на груше — и камера выключится.'),
        L("Beat the show-off's speed-bag record.", 'שברתם את השיא של השוויצר בשק המהירות.', 'Побил рекорд хвастуна на груше.'),
        { side: true, after: 'whistle_chase' }),
      S('grandma_groceries', L("The hustler's bet", 'ההימור של הנוכל', 'Пари жулика'),
        L('The raccoon is back with a new trick, and Mrs. Hazel has lost her fruit money to him. He only leaves himself open for a moment.', 'הדביבון חזר עם תרגיל חדש, וגברת הייזל הפסידה לו את הכסף של הפירות. הוא מוריד את ההגנה רק לרגע.', 'Енот вернулся с новым фокусом и выиграл у миссис Хейзел все её деньги. Раскрывается он всего на секунду.'),
        L('Won back Mrs. Hazel’s fruit money.', 'החזרתם לגברת הייזל את הכסף של הפירות.', 'Вернул миссис Хейзел деньги на фрукты.'),
        { who: 'raccoon', scene: 'ch2_bet', recapChoice: {
          freed: L('Won back Mrs. Hazel’s money and let the raccoon go. His tip: the King laughs right before he really hits.', 'החזרתם לגברת הייזל את הכסף ונתתם לדביבון ללכת. הטיפ שלו: המלך צוחק רגע לפני שהוא באמת מכה.', 'Вернул миссис Хейзел деньги и отпустил енота. Его совет: Король смеётся прямо перед настоящим ударом.'),
          handed: L('Won back Mrs. Hazel’s money and took the raccoon to the guard. The stalls paid the reward.', 'החזרתם לגברת הייזל את הכסף ולקחתם את הדביבון לשומר. הדוכנים שילמו את הפרס.', 'Вернул миссис Хейзел деньги и сдал енота охраннику. Прилавки заплатили награду.') } }),
      S('crowd_circle', L('The crowd circle', 'מעגל הקהל', 'Круг зрителей'),
        L('The last stamp comes from the crowd: three challengers, one after the other.', 'את החותמת האחרונה נותן הקהל: שלושה מתמודדים, אחד אחרי השני.', 'Последнюю печать даёт толпа: трое соперников, один за другим.'),
        L('Third stamp: the crowd. Then the King laughed and broke a crate.', 'חותמת שלישית: הקהל. ואז המלך צחק ושבר ארגז.', 'Третья печать: толпа. А потом Король засмеялся и разбил ящик.'),
        { who: 'dash', scene: 'ch2_circle', stamp: 2, unlock: L('stamp 3 of 3', 'חותמת 3 מתוך 3', 'печать 3 из 3') }),
      S('fang_form', L('Fang wants the form', 'פאנג רוצה את הטופס', 'Фангу нужен бланк'),
        L('Somebody is waiting outside the market. You’ve met him before.', 'מישהו מחכה ביציאה מהשוק. כבר פגשתם אותו.', 'Кто-то ждёт у выхода с рынка. Вы уже встречались.'),
        L('Kept the form. Fang dropped a pay slip: no name, one gold stamp.', 'שמרתם על הטופס. לפאנג נפל פתק תשלום: בלי שם, עם חותמת זהב.', 'Отстоял бланк. Фанг обронил квитанцию: без имени, с золотой печатью.'),
        { event: true, who: 'fang', scene: 'ch2_fang', goal: L('Win two bare-hand rounds', 'נצחו בשני סיבובים בלי כפפות', 'Выиграй два раунда без перчаток') }),
      S('laugh_drill', L('Learning the laugh', 'ללמוד את הצחוק', 'Урок смеха'),
        L('Saturday morning. Vix walks into Bruno’s Gym for the first time. She has a plan, and it needs Brick.', 'שבת בבוקר. ויקס נכנסת בפעם הראשונה למכון של ברונו. יש לה תוכנית, והיא צריכה את בריק.', 'Субботнее утро. Викс впервые входит в зал Бруно. У неё есть план, и для него нужен Брик.'),
        L('Learned the King’s tell: the laugh, then the blow. Slip, then the straight.', 'למדתם את הסימן של המלך: צחוק, ואז מכה. Slip ואז הישר.', 'Выучил примету Короля: смех, потом удар. Слип, потом прямой.'),
        { who: 'brick', scene: 'ch2_laugh', unlock: L('the King’s tell', 'הסימן של המלך', 'примета Короля') }),
      S('king_hyena', L('League night', 'ערב הליגה', 'Вечер лиги'),
        L('City Sports Hall. King Hyena is in the other corner. Yours is still empty.', 'אולם הספורט העירוני. מלך הצבועים בפינה השנייה. הפינה שלכם עדיין ריקה.', 'Городской спортзал. В другом углу Король гиен. Твой угол всё ещё пуст.'),
        L('Won your first league night. Bruno stood in the corner.', 'ניצחתם בערב הליגה הראשון שלכם. ברונו עמד בפינה.', 'Выиграл свой первый вечер лиги. В углу стоял Бруно.'),
        { boss: true, who: 'king', scene: 'ch2_hall', outro: 'ch2_win', unlock: L('Chapter 3 (coming next)', 'פרק 3 (בקרוב)', 'Глава 3 (скоро)') })
    ] }
  };
  // The chapter's Coach reacts to the result first: fail / 1-2 stars / 3 stars. Plain lines, the story line follows.
  const react = {
    bruno: { fail: L('Not yet. Shake it out. Again.', 'עוד לא. לנער את הידיים. שוב.', 'Пока нет. Встряхнись. Ещё раз.'),
      some: L('Good. Not great. Good.', 'טוב. לא מצוין. טוב.', 'Хорошо. Не отлично. Но хорошо.'),
      three: L('Hm. I have seen champions do worse.', 'הממ. ראיתי אלופים שעשו פחות.', 'Хм. Я видел чемпионов, которые делали хуже.') },
    pip: { fail: L('Not yet. Breathe, shake it out, go again.', 'עוד לא. נשימה, לנער את הידיים, ושוב.', 'Пока нет. Выдохни, встряхнись и ещё раз.'),
      some: L('Done. There is a third star in there if you want it.', 'עשיתם את זה. יש שם עוד כוכב שלישי, אם תרצו.', 'Готово. Там есть и третья звезда, если хочешь.'),
      three: L('Three stars. I have nothing to fix.', 'שלושה כוכבים. אין לי מה לתקן.', 'Три звезды. Мне нечего поправить.') },
    vix: { fail: L('That didn’t work, but I’ll give you another try.', 'זה לא הצליח, אבל אני נותנת לך עוד ניסיון.', 'Не вышло, но я дам тебе ещё одну попытку.'),
      some: L('You passed. You can do better than that, though.', 'עברת. אבל אתה יכול יותר טוב מזה.', 'Ты прошёл. Но ты можешь и лучше.'),
      three: L('Wow, that was clean. You almost made me smile.', 'וואו, זה היה נקי. כמעט הצלחת לגרום לי לחייך.', 'Ого, чисто сработано. Я чуть не улыбнулась.') }
  };
  // Chapter openers (the first time a chapter opens) and the end-of-chapter line.
  const opener = {
    1: L('Gloryland. One bag, no money, and a dream: world champion.', 'גלורילנד. תיק אחד, בלי כסף, וחלום: אלוף העולם.', 'Глориленд. Одна сумка, ни денег, и мечта: стать чемпионом мира.'),
    2: L('A form, three empty boxes and one empty line.', 'טופס, שלושה עיגולים ריקים ושורה ריקה אחת.', 'Бланк, три пустых круга и одна пустая строка.')
  };
  const titles = { 1: L('The Dream', 'החלום', 'Мечта'), 2: L('Junior League', 'ליגת הנוער', 'Юниорская лига') };
  const copy = {
    en: { statUp: '★★★: +1 {s}', chapter: 'Chapter {n} · {c}', stepOf: 'Step {i} of {n}', side: 'Side', done: 'Done', locked: 'Locked', goal: 'Goal', reward: 'Reward', stars: '★ 1 to finish · ★★★ best', boss: 'Win the bout', unlocks: 'Unlocks', start: 'Start ▶', go: "Let's go ▶", cont: 'Continue ▶', retry: 'Retry for more stars ▶', replay: 'Replay', next: 'Next: {t} ▶', back: 'Back to map', again: 'Retry ▶', level: 'Fighter Level {l}', toNext: '{k} ★ to Level {n}', gate: 'Level {n} needed, you are {l}: earn {k} more stars. Replay {list}.', gateOr: ' or ', stepN: 'step {i}', fightAnyway: 'Fight anyway (low chance)', unlocked: 'Unlocked: {t}', nextUp: 'Next: {t}', levelUp: 'Level up! Fighter Level {l}', result: '{s}', resultBoss: 'You won the bout!', resultLost: 'You lost the bout. Losing costs nothing.', noStar: 'No star yet.', newStars: '+{n} ★', complete: 'Chapter {n} complete', summary: '★ {s}/{m} · Fighter Level {l}', lockedCh: 'Locked. Beat {b} in {c} first.', goTo: 'Go to {c} ▶', allDone: 'Chapter {n} complete. Replay any step for more stars.', steps: 'All steps', soFar: 'Story so far', soFarEmpty: 'Your story starts with step 1.', skip: 'Tap to skip', stand: 'Stand-in: {t}', buy: 'Buy · {p} ◈ ▶', have: 'You have {c} ◈', short: 'You need {k} ◈ more. Earn coins by sorting Bruno’s delivery.', paid: '+{n} ◈ reward', wage: '+{n} ◈ pay', bought: 'Bought: {t}', watch: 'Watch ▶', fight: 'Fight ▶', talk: 'Talk ▶', firstLost: 'You lost to Brick. The story goes on.', firstWon: 'You beat Brick!', skipBtn: 'Skip ▶▶', devSkip: 'Skip step (dev)' },
    he: { statUp: '★★★: +1 {s}', chapter: 'פרק {n} · {c}', stepOf: 'שלב {i} מתוך {n}', side: 'צד', done: 'הושלם', locked: 'נעול', goal: 'מטרה', reward: 'פרס', stars: '★ אחד כדי לסיים · ★★★ הכי טוב', boss: 'נצחו בקרב', unlocks: 'פותח', start: 'להתחיל ◀', go: 'יוצאים ◀', cont: 'להמשיך ◀', retry: 'שוב, בשביל עוד כוכבים ◀', replay: 'שוב', next: 'הבא: {t} ◀', back: 'חזרה למפה', again: 'שוב ◀', level: 'רמת לוחם {l}', toNext: 'עוד {k} ★ לרמה {n}', gate: 'נדרשת רמה {n}, אתם ברמה {l}: הרוויחו עוד {k} כוכבים. שחקו שוב {list}.', gateOr: ' או ', stepN: 'שלב {i}', fightAnyway: 'להילחם בכל זאת (סיכוי נמוך)', unlocked: 'נפתח: {t}', nextUp: 'הבא: {t}', levelUp: 'עליתם רמה! רמת לוחם {l}', result: '{s}', resultBoss: 'ניצחתם בקרב!', resultLost: 'הפסדתם בקרב. הפסד לא עולה כלום.', noStar: 'עדיין אין כוכב.', newStars: '+{n} ★', complete: 'פרק {n} הושלם', summary: '★ {s}/{m} · רמת לוחם {l}', lockedCh: 'נעול. קודם נצחו את {b} ב{c}.', goTo: 'ללכת אל {c} ◀', allDone: 'פרק {n} הושלם. אפשר לשחק שוב כל שלב בשביל עוד כוכבים.', steps: 'כל השלבים', soFar: 'עד כה בסיפור', soFarEmpty: 'הסיפור שלכם מתחיל בשלב 1.', skip: 'הקישו כדי לדלג', stand: 'זמני: {t}', buy: 'לקנות · {p} ◈ ◀', have: 'יש לכם {c} ◈', short: 'חסרים {k} ◈. אפשר להרוויח מטבעות מסידור המשלוח של ברונו.', paid: '+{n} ◈ פרס', wage: '+{n} ◈ שכר', bought: 'נקנה: {t}', watch: 'לצפות ◀', fight: 'להילחם ◀', talk: 'לדבר ◀', firstLost: 'הפסדתם לבריק. הסיפור ממשיך.', firstWon: 'ניצחתם את בריק!', skipBtn: 'לדלג ◀◀', devSkip: 'דילוג על השלב (פיתוח)' },
    ru: { statUp: '★★★: +1 {s}', chapter: 'Глава {n} · {c}', stepOf: 'Шаг {i} из {n}', side: 'Побочное', done: 'Пройдено', locked: 'Закрыто', goal: 'Цель', reward: 'Награда', stars: '★ чтобы пройти · ★★★ лучший', boss: 'Выиграй бой', unlocks: 'Откроет', start: 'Начать ▶', go: 'Вперёд ▶', cont: 'Продолжить ▶', retry: 'Ещё раз за звёздами ▶', replay: 'Ещё раз', next: 'Дальше: {t} ▶', back: 'Назад к карте', again: 'Ещё раз ▶', level: 'Уровень бойца {l}', toNext: 'ещё {k} ★ до уровня {n}', gate: 'Нужен уровень {n}, у тебя {l}: заработай ещё {k} звёзд. Перепройди {list}.', gateOr: ' или ', stepN: 'шаг {i}', fightAnyway: 'Всё равно драться (шанс низкий)', unlocked: 'Открыто: {t}', nextUp: 'Дальше: {t}', levelUp: 'Новый уровень! Уровень бойца {l}', result: '{s}', resultBoss: 'Ты выиграл бой!', resultLost: 'Бой проигран. Поражение ничего не стоит.', noStar: 'Пока без звезды.', newStars: '+{n} ★', complete: 'Глава {n} пройдена', summary: '★ {s}/{m} · Уровень бойца {l}', lockedCh: 'Закрыто. Сначала победи: {b}, {c}.', goTo: 'Перейти: {c} ▶', allDone: 'Глава {n} пройдена. Любой шаг можно перепройти за звёздами.', steps: 'Все шаги', soFar: 'Что было', soFarEmpty: 'Твоя история начинается с шага 1.', skip: 'Нажмите, чтобы пропустить', stand: 'Временно: {t}', buy: 'Купить · {p} ◈ ▶', have: 'У тебя {c} ◈', short: 'Не хватает {k} ◈. Чтобы заработать монеты, разбери доставку Бруно.', paid: '+{n} ◈ награда', wage: '+{n} ◈ плата', bought: 'Куплено: {t}', watch: 'Смотреть ▶', fight: 'В бой ▶', talk: 'Говорить ▶', firstLost: 'Ты проиграл Брику. История продолжается.', firstWon: 'Ты победил Брика!', skipBtn: 'Пропустить ▶▶', devSkip: 'Пропустить шаг (разработка)' }
  };
  const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));
  const P = () => (typeof window !== 'undefined' && window.AdventureProgress) || (typeof require === 'function' ? require('../adventure-progress.js') : null);
  const all = n => chapters[n]?.steps || [];
  const find = id => { for (const n of Object.keys(chapters)) { const s = all(+n).find(x => x.id === id); if (s) return { ...s, chapter: +n }; } return null; };
  const starsOf = (g, id) => g?.adventure?.missions?.[id]?.stars || 0;
  // Chapter 1 beats use the Dream save (adventure.story + stars + boss win, adventure-progress.js dreamDone); the rest stars / boss wins.
  const doneOf = (g, s) => P().leagueEvents?.includes(s.id) || s.id === 'laugh_drill' ? P().leagueDone(g, s.id) : P().dreamSteps?.includes(s.id) ? P().dreamDone(g, s.id) : s.boss ? P().bossWon(g, s.id) : starsOf(g, s.id) > 0;
  const firstBrick = g => g?.adventure?.story?.firstBrick || null;
  // Chapter 1 is always open. Chapter n opens when the previous boss is beaten, or when an old save already finished a step there.
  function chapterOpen(g, n) { if (!chapters[n]) return false; if (n === 1) return true; return P().bossWon(g, chapters[n - 1].boss) || all(n).some(s => doneOf(g, s)); }
  // The chapter's steps with their state. Main steps are numbered; status: done | current | locked. Side: done | open | hidden.
  function state(g, n) {
    const ch = chapters[n], open = chapterOpen(g, n), main = [], side = []; let i = 0, current = null;
    for (const s of ch.steps) {
      const done = doneOf(g, s), stars = s.boss ? (done ? 3 : 0) : starsOf(g, s.id);
      if (s.side) continue;
      const optional = s.id === 'clean_gym' && !done && P().gymShiftGrandfathered(g);
      const st = { ...s, chapter: n, n: ++i, done: done || optional, stars, status: done ? 'done' : optional ? 'optional' : (!current && open ? 'current' : 'locked') };
      if (st.status === 'current') current = st; main.push(st);
    }
    for (const s of ch.steps.filter(x => x.side)) {
      const done = doneOf(g, s), parent = main.find(m => m.id === s.after);
      side.push({ ...s, chapter: n, done, stars: starsOf(g, s.id), status: done ? 'done' : (open && parent?.done ? 'open' : 'hidden') });
    }
    // Timeline order: side steps sit right after the step they follow.
    const timeline = []; for (const m of main) { timeline.push(m); for (const s of side) if (s.after === m.id && s.status !== 'hidden') timeline.push(s); }
    const visible = [...main, ...side.filter(s => s.status !== 'hidden')], stars = visible.reduce((k, s) => k + (s.boss ? 0 : s.stars), 0), maxStars = ch.steps.filter(s => !s.boss && !s.event).length * 3;
    return { chapter: n, open, main, side, timeline, current, total: main.length, doneCount: main.filter(m => m.done).length, complete: main.every(m => m.done), stars, maxStars, boss: main[main.length - 1] };
  }
  // Can this step be started now? Done (replay), current, or an open side step.
  function playable(g, id) { const s = find(id); if (!s) return false; const st = state(g, s.chapter), x = [...st.main, ...st.side].find(q => q.id === id); return !!x && ['done', 'current', 'open', 'optional'].includes(x.status); }
  // Stars still needed to reach a level (3 stars = 1 level; 3 stars on a training step also add a stat point, so it may take fewer).
  function starsToLevel(g, target) { const A = P(), lvl = A.level(g); if (lvl >= target) return 0; const s = A.stars(g); return 3 * (Math.floor(s / 3) + (target - lvl)) - s; }
  // Boss gate: when the boss is the current step and the Fighter Level is below his entry level, say exactly what to do.
  function gate(g, n) {
    const A = P(), st = state(g, n), b = A.bosses.find(x => x.id === chapters[n].boss), lvl = A.level(g);
    if (lvl >= b.entry || (b.id==='brick' && A.storyRematchReady(g)) || (b.id==='king_hyena' && A.leagueNightReady(g))) return null;
    const pool = [...st.main.filter(m => !m.boss && !m.event && m.status === 'done' && m.stars < 3), ...st.side.filter(s => s.status !== 'hidden' && s.stars < 3)]
      .sort((a, c) => a.stars - c.stars || st.timeline.indexOf(a) - st.timeline.indexOf(c));
    return { need: b.entry, level: lvl, stars: starsToLevel(g, b.entry), steps: pool.slice(0, 2).map(s => s.id), ready: st.current?.boss === true };
  }
  // What finishing a step opens: the next main step, side steps that follow it, and the step's own unlock (move / place / item).
  function unlocks(id) {
    const s = find(id); if (!s) return { next: null, side: [], extra: null };
    const ch = chapters[s.chapter], main = ch.steps.filter(x => !x.side), i = main.findIndex(x => x.id === id);
    const next = s.side ? null : (main[i + 1] || (chapters[s.chapter + 1] ? chapters[s.chapter + 1].steps[0] : null));
    return { next: next?.id || null, side: ch.steps.filter(x => x.side && x.after === id).map(x => x.id), extra: s.unlock || null };
  }
  // The step to play after this one: the chapter's current step, else the first open side step, else the next chapter's current step.
  function nextAfter(g, id) {
    const s = find(id); if (!s) return null; const st = state(g, s.chapter);
    if (st.current) return st.current.id;
    const side = st.side.find(x => x.status === 'open'); if (side && side.id !== id) return side.id;
    const nx = chapters[s.chapter + 1] ? state(g, s.chapter + 1) : null; return nx?.open && nx.current ? nx.current.id : null;
  }
  const react3 = n => n >= 3 ? 'three' : n >= 1 ? 'some' : 'fail';
  // "Story so far": finished steps, one line each, in story order.
  function journal(g, lang = 'en') { const out = []; for (const n of Object.keys(chapters)) for (const s of all(+n)) if (doneOf(g, s)) { const r = s.recapWon && firstBrick(g) === 'won' ? s.recapWon : s.recapChoice?.[P().raccoonChoice?.(g)] || s.recap; out.push({ id: s.id, chapter: +n, text: r[lang] || r.en }); } return out; }
  const api = { firstBrick, chapters, react, opener, titles, copy, fill, find, all, chapterOpen, state, playable, starsToLevel, gate, unlocks, nextAfter, react3, journal, doneOf };
  if (typeof module !== 'undefined') module.exports = api; else window.StoryFlow = api;
})();
