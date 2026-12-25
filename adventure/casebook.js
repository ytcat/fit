/* The clue book: every clue the player has found, in three groups (the big story, the case of the chapter, small stories), open ones on top, solved
 * ones crossed out but still readable with what they proved. Nothing is stored here: a clue is read from the save (which steps are done) and from the
 * city notebook (CityMystery), so an old save gets its Chapter 1 clues at once. The only thing saved is a finished board: adventure.league.case.
 *   clues(g, found) -> [{ id, group, status, title, fact, note, proof?, ask?, from, at }]     status: open | part | solved | again
 * say = the one sentence that tells the clue when it is found (a message never shows a title: a title is not a clue); without it `fact` is that sentence.
 *   list(box, { g, found, lang, onPick })   the grouped list, used by this dialog and by the notebook in the city
 *   open({ focus, onClose })   the book: pages with the things he found, drawn by clue-journal.js        board(which, { onDone })   pick two clues that belong together ('stamp') or that clash ('friday')
 * The "Clues" button (dock) is the same everywhere the story rests: the walk, the cards, the maps, the options menu. It also tells the player what is
 * new. That is not tied to the step that gave the clue: news() compares the book with what this profile was already told (gotr.clues.v1.<profile>), so a
 * clue from a film, a skill game or a step that goes straight on to a walk is told at the next resting place, also after a reload. */
(root => {
  const L = (en, he, ru) => ({ en, he, ru });
  const GROUPS = [
    { id: 'big', name: L('The big story', 'הסיפור הגדול', 'Большая история'), about: L('It started before you came to Gloryland.', 'זה התחיל עוד לפני שהגעתם לגלורילנד.', 'Это началось ещё до твоего приезда в Глориленд.') },
    { id: 'case', name: L('This chapter’s case', 'התעלומה של הפרק', 'Дело этой главы'), about: L('Who wants to keep me out of the league?', 'מי רוצה שלא אהיה בליגה?', 'Кто не хочет пускать меня в лигу?') },
    { id: 'small', name: L('Small stories', 'סיפורים קטנים', 'Маленькие истории') }
  ];
  const STATUS = { open: L('Open', 'פתוח', 'Открыто'), again: L('Open again', 'נפתח מחדש', 'Снова открыто'), part: L('Partly answered', 'נפתר חלקית', 'Ответ неполный'), solved: L('✓ Solved', '✓ נפתר', '✓ Раскрыто') };
  // city(id) = the clue lies in the city notebook; done(id) = that story step is finished; tried / won = King Hyena; said(k) = a board that was finished
  const CLUES = [
    { id: 'father_letter', group: 'big', chapter: 1, when: x => x.city('father_letter'), city: true, title: L('A letter from Dad', 'מכתב מאבא', 'Письмо от папы'), fact: L('He trained at Bruno’s gym.', 'הוא התאמן במכון של ברונו.', 'Он тренировался в зале Бруно.'),
      note: L('Dad wrote that Bruno let him train at his gym, and that he finally had a chance to make something of boxing.', 'אבא כתב שברונו נותן לו להתאמן במכון שלו, ושסוף סוף יש לו הזדמנות להצליח באגרוף.', 'Папа писал, что Бруно пустил его в свой зал и что у него наконец появился шанс чего-то добиться в боксе.'), ask: L('What happened to him after that?', 'מה קרה לו אחרי זה?', 'Что с ним было потом?') },
    { id: 'thumb', group: 'big', chapter: 2, when: x => x.tried, title: L('Twice around the thumb', 'פעמיים סביב האגודל', 'Дважды вокруг большого пальца'), fact: L('I wrap my hands like Dad did, and Bruno has seen that before.', 'אני קושר את הבנדאז׳ים כמו אבא, וברונו כבר ראה את זה פעם.', 'Я бинтую руки, как папа, и Бруно уже видел такое.'),
      note: L('I wrap my hands the way Dad did. Bruno saw it, went quiet, and then he signed my form.', 'אני קושר את הבנדאז׳ים כמו אבא. ברונו ראה את זה, השתתק, ואז חתם לי על הטופס.', 'Я бинтую руки так, как папа. Бруно увидел это, замолчал, а потом подписал мой бланк.'), ask: L('Why didn’t Bruno tell me he knew Dad?', 'למה ברונו לא אמר לי שהוא הכיר את אבא?', 'Почему Бруно не сказал, что знал папу?') },
    { id: 'docks', say: L('Somebody saw me fight at the Docks on Friday.', 'מישהו ראה אותי נלחם בנמל ביום שישי.', 'Кто-то видел мой бой в Доках в пятницу.'), group: 'big', chapter: 2, when: x => x.said('friday'), title: L('Friday at the Docks', 'יום שישי בנמל', 'Пятница в Доках'), fact: L('Somebody saw me fight there.', 'מישהו ראה אותי נלחם שם.', 'Кто-то видел там мой бой.'),
      note: L('Fang was paid on Friday, before I’d even heard of the league. All I did that night was fight at the Docks.', 'לפאנג שילמו ביום שישי, עוד לפני ששמעתי בכלל על הליגה. כל מה שעשיתי באותו ערב היה להילחם בנמל.', 'Фангу заплатили в пятницу, когда я про лигу ещё и не слышал. В тот вечер у меня был только бой в Доках.'), ask: L('Who was asking about me at the Docks?', 'מי שאל עליי בנמל?', 'Кто расспрашивал обо мне в Доках?') },
    { id: 'wrap', group: 'big', chapter: 1, when: x => x.city('wrap') || x.won, city: true, title: L('The gold seam', 'התפר הזהוב', 'Золотой шов'), fact: L('Black hand wrap from the Docks, gold thread.', 'בנדאז׳ שחור מהנמל, חוט זהוב.', 'Чёрный бинт из Доков, золотая нить.'),
      note: L('A black hand wrap by the quay, stitched with gold thread. There was no name on it.', 'בנדאז׳ שחור ליד הרציף, תפור בחוט זהוב. לא היה עליו שם.', 'Чёрный бинт у причала, прошитый золотой нитью. Имени на нём не было.'),
      part: x => x.won && L('Nico saw a man at League night with the same gold seam on his gloves. He left the second I won.', 'ניקו ראה בערב הליגה איש עם אותו תפר זהוב על הכפפות. הוא הלך ברגע שניצחתי.', 'На вечере лиги Нико видел кого-то с таким же золотым швом на перчатках. Он ушёл, как только я победил.'), first: L('Whose is it?', 'של מי הוא?', 'Чей он?'), ask: L('Who comes to watch and leaves without a word?', 'מי בא לצפות והולך בלי להגיד מילה?', 'Кто приходит смотреть и уходит, не сказав ни слова?') },
    { id: 'gold_stamp', say: L('The gold on my parcel label matches Fang’s pay slip.', 'הזהב על התווית של החבילה שלי זהה לזהב על הפתק של פאנג.', 'Золото на ярлыке моей посылки такое же, как на квитанции Фанга.'), group: 'big', chapter: 2, when: x => x.done('fang_form'), title: L('The gold stamp', 'חותמת הזהב', 'Золотая печать'), fact: L('On the league poster and on Fang’s pay slip.', 'על הפוסטר של הליגה ועל הפתק של פאנג.', 'На афише лиги и на квитанции Фанга.'),
      note: L('The same gold stamp is on the league poster and on the pay slip that Fang dropped.', 'אותה חותמת זהב מופיעה על הפוסטר של הליגה ועל הפתק שנפל לפאנג.', 'Одна и та же золотая печать стоит на афише лиги и на квитанции, которую обронил Фанг.'),
      part: x => x.won && L('Bruno says it’s the mark of the man who owns the league. He buys boxers too. He bought Kai, and Kai never called Bruno again.', 'ברונו אומר שזה הסימן של מי שהליגה שלו. הוא גם קונה מתאגרפים. הוא קנה את קאי, ומאז קאי לא התקשר לברונו.', 'Бруно говорит, что это знак хозяина лиги. Он и боксёров покупает. Купил Кая, и с тех пор Кай Бруно не звонил.'), first: L('Whose stamp is it?', 'של מי החותמת?', 'Чья это печать?'), ask: L('What’s his name, and what does he want with me?', 'איך קוראים לו, ומה הוא רוצה ממני?', 'Как его зовут и что ему от меня нужно?') },
    { id: 'medal', group: 'big', chapter: 1, when: x => x.city('medal') || x.done('market_robber'), city: true, title: L('The one with the dent', 'המדליה עם השקע', 'Медаль с вмятиной'), fact: L('Mrs. Hazel keeps it. Bronze, with a dent.', 'גברת הייזל שומרת אותה. ברונזה, עם שקע.', 'Хранится у миссис Хейзел. Бронзовая, с вмятиной.'),
      note: L('Fang took Mrs. Hazel’s bag at the market. There was a bronze medal in it, with a small dent on the edge.', 'פאנג לקח לגברת הייזל את התיק בשוק. הייתה בו מדליית ברונזה עם שקע קטן בשוליים.', 'Фанг украл у миссис Хейзел сумку на рынке. В ней была бронзовая медаль с небольшой вмятиной на краю.'),
      part: x => x.done('grandma_groceries') && L('He had her money in his hand and he put it back. He only wanted the medal. And it isn’t even hers.', 'הכסף שלה היה לו ביד, והוא החזיר אותו. הוא רצה רק את המדליה. והיא אפילו לא שלה.', 'Он держал её деньги в лапах и положил обратно. Ему нужна была только медаль. А она даже не её.'), first: L('Why did Fang take that bag?', 'למה פאנג לקח דווקא את התיק הזה?', 'Почему Фанг взял именно эту сумку?'), ask: L('What does Fang want with an old medal?', 'מה פאנג צריך ממדליה ישנה?', 'Зачем Фангу старая медаль?') },
    { id: 'display', group: 'big', chapter: 1, when: x => x.city('display'), city: true, title: L('The smooth one', 'המדליה החלקה', 'Гладкая медаль'), fact: L('The medal at the fair looks the same, but its edge is smooth.', 'המדליה ביריד נראית אותו דבר, אבל השוליים שלה חלקים.', 'Медаль на ярмарке такая же, но край у неё гладкий.'),
      note: L('The medal at the fair looks just like Mrs. Hazel’s, only its edge is smooth.', 'המדליה ביריד נראית בדיוק כמו זאת של גברת הייזל, רק שהשוליים שלה חלקים.', 'Медаль на ярмарке точно такая же, как у миссис Хейзел, только край у неё гладкий.'), ask: L('Which of the two is the real one?', 'איזו מהשתיים היא האמיתית?', 'Какая из двух настоящая?') },

    { id: 'slip', say: L('No name, a gold stamp, and Friday’s date. Who paid him?', 'בלי שם, חותמת זהב, והתאריך של יום שישי. מי שילם לו?', 'Имени нет, золотая печать и дата: пятница. Кто ему заплатил?'), group: 'case', chapter: 2, when: x => x.done('fang_form'), gold: true, title: L('Fang’s pay slip', 'פתק התשלום של פאנג', 'Квитанция Фанга'), hidden: L('Gold stamp, no name, and a date.', 'חותמת זהב, בלי שם, ויש תאריך.', 'Золотая печать, без имени, и дата.'), fact: L('Gold stamp, no name. Paid on Friday.', 'חותמת זהב, בלי שם. שולם ביום שישי.', 'Золотая печать, без имени. Оплачено в пятницу.'),
      note: L('Somebody paid Fang to stop me. The slip has no name on it, only a gold stamp, and it says Friday.', 'מישהו שילם לפאנג כדי לעצור אותי. בפתק אין שם, רק חותמת זהב, וכתוב בו יום שישי.', 'Кто-то заплатил Фангу, чтобы тот меня остановил. На квитанции нет имени, только золотая печать и слово «пятница».'),
      ask: L('Who paid Fang?', 'מי שילם לפאנג?', 'Кто заплатил Фангу?'), proof: L('It’s the same gold as on the label. One man paid them all.', 'זה אותו זהב כמו על התווית. איש אחד שילם לכולם.', 'Золото то же, что на этикетке. Всем заплатил один человек.'), again: L('There’s something else on it. What did I miss?', 'יש בו עוד משהו. מה פספסתי?', 'На нём есть что-то ещё. Что я упустил?'), proof2: L('He paid Fang on Friday, before I had a form to steal. He wasn’t after the form.', 'הוא שילם לפאנג ביום שישי, עוד לפני שהיה לי טופס. לא הטופס עניין אותו.', 'Он заплатил в пятницу, когда у меня ещё не было бланка. Ему нужен был не бланк.') },
    { id: 'poster', say: L('A small gold stamp in the corner, and no name next to it.', 'חותמת זהב קטנה בפינה, ובלי שום שם לידה.', 'В углу маленькая золотая печать, а имени рядом нет.'), group: 'case', chapter: 2, when: x => x.done('league_form'), gold: true, title: L('The league poster', 'הפוסטר של הליגה', 'Афиша лиги'), fact: L('Gold stamp in the corner. I first saw it on Monday.', 'חותמת זהב בפינה. ראיתי אותו לראשונה ביום שני.', 'Золотая печать в углу. Впервые увидел в понедельник.'),
      note: L('The poster went up on Monday morning. That was the first time I heard about the league. There’s a small gold stamp in the corner.', 'תלו את הפוסטר ביום שני בבוקר. זאת הייתה הפעם הראשונה ששמעתי על הליגה. בפינה יש חותמת זהב קטנה.', 'Афишу повесили в понедельник утром. Тогда я впервые услышал про лигу. В углу стоит маленькая золотая печать.'), ask: L('Who put that stamp there?', 'מי שם שם את החותמת?', 'Кто поставил эту печать?'), proof: L('Before Monday I didn’t know about the league, so nobody could know I’d join.', 'לפני יום שני לא ידעתי על הליגה, אז אף אחד לא יכול היה לדעת שאצטרף.', 'До понедельника я не знал про лигу, и никто не мог знать, что я в неё пойду.'), late: true },
    { id: 'label', say: L('Otto wrote 214. Now it says 274, and the 7 is gold.', 'אוטו כתב 214. עכשיו כתוב 274, וה־7 זהוב.', 'Отто написал 214. Теперь тут 274, и семёрка золотая.'), group: 'case', chapter: 2, when: x => x.done('rooftop_balloons'), gold: true, title: L('The parcel label', 'התווית של החבילה', 'Этикетка посылки'), fact: L('214 became 274, in gold ink.', '214 הפך ל־274, בדיו זהובה.', '214 стало 274, золотыми чернилами.'),
      note: L('Otto packed parcel 214 and left it by the back door. On the torn paper it says 274. Somebody turned the 1 into a 7 with gold ink.', 'אוטו ארז את חבילה 214 והשאיר אותה ליד הדלת האחורית. על הנייר הקרוע כתוב 274. מישהו הפך את ה־1 ל־7 בדיו זהובה.', 'Отто собрал посылку 214 и оставил её у задней двери. На порванной бумаге написано 274. Кто-то золотыми чернилами переделал 1 в 7.'), ask: L('Who changed the number?', 'מי שינה את המספר?', 'Кто изменил номер?'), proof: L('The gold 7 told the crew which parcel to take. I still don’t know who got in by Otto’s back door.', 'ה־7 הזהוב סימן לחבורה איזו חבילה לקחת. אני עדיין לא יודע מי נכנס מהדלת האחורית של אוטו.', 'По золотой семёрке банда поняла, какую посылку брать. Я так и не знаю, кто был у задней двери Отто.') },
    { id: 'number', say: L('They sent him for number 274. Nobody told him whose kit it was.', 'שלחו אותו להביא את מספר 274. אף אחד לא אמר לו של מי הציוד.', 'Его послали за номером 274. Чья это форма, ему не сказали.'), group: 'case', chapter: 2, when: x => x.done('grandma_groceries'), title: L('A number, not a name', 'מספר, לא שם', 'Номер вместо имени'), fact: L('The raccoon was sent for 274.', 'את הדביבון שלחו להביא את 274.', 'Енота послали за номером 274.'),
      note: L('Nobody told the raccoon whose gloves they were. All he got was a number, 274.', 'אף אחד לא אמר לדביבון של מי הכפפות. הוא קיבל רק מספר, 274.', 'Никто не сказал еноту, чьи это перчатки. Он получил только номер, 274.'), ask: L('Who sent him?', 'מי שלח אותו?', 'Кто его послал?'), proof: L('They didn’t steal just anything. They were sent for my kit.', 'הם לא גנבו סתם משהו. שלחו אותם לקחת את הציוד שלי.', 'Они крали не что попало. Их послали именно за моей формой.') },
    { id: 'vixpays', say: L('Vix gave money to one of the King’s hyenas. What for?', 'ויקס נתנה כסף לאחד הצבועים של המלך. בשביל מה?', 'Викс дала денег одной из гиен Короля. За что?'), group: 'case', chapter: 2, when: x => x.done('influencer_challenge'), solved: x => x.done('laugh_drill'), title: L('Vix pays the crew', 'ויקס משלמת לחבורה', 'Викс платит банде'), fact: L('A video shows her giving a hyena money.', 'בסרטון רואים אותה נותנת כסף לצבוע.', 'На видео она даёт гиене деньги.'),
      note: L('The show-off filmed Vix last week. She was giving money to one of the King’s hyenas.', 'השוויצר צילם את ויקס בשבוע שעבר. היא נתנה כסף לאחד הצבועים של המלך.', 'Хвастун снял Викс на прошлой неделе. Она давала деньги одной из гиен Короля.'), ask: L('Why is she paying them?', 'למה היא משלמת להם?', 'За что она им платит?'), proof: L('She paid them to leave Nico alone.', 'היא שילמה להם כדי שיעזבו את ניקו בשקט.', 'Она платила, чтобы они не трогали Нико.') },
    { id: 'paidfor', say: L('Somebody paid the King to deal with me.', 'מישהו שילם למלך כדי שיטפל בי.', 'Кто-то заплатил Королю, чтобы он мной занялся.'), group: 'case', chapter: 2, when: x => x.done('rooftop_callout'), title: L('“The King got paid”', '״המלך קיבל כסף״', '«Королю заплатили»'), fact: L('Somebody gave him money to deal with me.', 'מישהו נתן לו כסף כדי לטפל בי.', 'Кто-то дал ему денег, чтобы он мной занялся.'),
      note: L('The hyena on the roof said that the King was already paid to deal with me.', 'הצבוע על הגג אמר שהמלך כבר קיבל כסף כדי לטפל בי.', 'Гиена на крыше сказала, что Королю уже заплатили, чтобы он мной занялся.'), ask: L('Who paid the King?', 'מי שילם למלך?', 'Кто заплатил Королю?'), proof: L('The King takes the money. He isn’t the one who pays.', 'המלך לוקח את הכסף. הוא לא זה שמשלם.', 'Король берёт деньги. Платит не он.') },
    { id: 'asked', say: L('Somebody went round the Docks asking who I was. Why me?', 'מישהו הסתובב בנמל ושאל מי אני. למה דווקא אני?', 'Кто-то ходил по Докам и спрашивал, кто я такой. Почему я?'), group: 'case', chapter: 2, when: x => x.done('crowd_circle'), late: true, title: L('Somebody asked about me', 'מישהו שאל עליי', 'Обо мне расспрашивали'), fact: L('Rourke says it was right after Friday’s fight.', 'רורק אומר שזה היה מיד אחרי הקרב של יום שישי.', 'Рурк говорит, сразу после пятничного боя.'),
      note: L('Rourke told me that somebody went around the Docks after our fight on Friday, asking who I was.', 'רורק סיפר לי שאחרי הקרב שלנו ביום שישי מישהו הסתובב בנמל ושאל מי אני.', 'Рурк рассказал, что после нашего пятничного боя кто-то ходил по Докам и спрашивал, кто я такой.'), ask: L('Who was asking about me?', 'מי שאל עליי?', 'Кто обо мне спрашивал?'), proof: L('Somebody was interested in me before I’d even heard of the league.', 'מישהו התעניין בי עוד לפני ששמעתי בכלל על הליגה.', 'Кто-то заинтересовался мной ещё до того, как я услышал про лигу.') },

    { id: 'stolen_kit', say: L('They dropped the board and ran off with my parcel. Why that parcel?', 'הם זרקו את הסקייטבורד וברחו עם החבילה שלי. למה דווקא איתה?', 'Доску они бросили, а мою посылку унесли. Почему именно её?'), group: 'small', chapter: 2, when: x => x.done('kids_skateboard'), solved: x => x.done('whistle_chase'), title: L('My stolen kit', 'הציוד שגנבו לי', 'Моя украденная форма'), fact: L('One of the King’s hyenas took it from Nico.', 'אחד הצבועים של המלך לקח אותו מניקו.', 'Её забрала у Нико одна из гиен Короля.'),
      note: L('One of the King’s hyenas stopped Nico and took the parcel with my new kit.', 'אחד הצבועים של המלך עצר את ניקו ולקח את החבילה עם הציוד החדש שלי.', 'Одна из гиен Короля остановила Нико и забрала посылку с моей новой формой.'), ask: L('Where did they take it?', 'לאן הם לקחו אותו?', 'Куда они её унесли?'), proof: L('The raccoon had my gloves on. The rest was under his stall, and I got it all back.', 'הכפפות שלי היו על הדביבון. כל השאר היה אצלו מתחת לדוכן, וקיבלתי הכול בחזרה.', 'Мои перчатки были на еноте. Остальное лежало у него под прилавком, и я всё вернул.') },
    { id: 'laugh', say: L('The King laughed, and then he smashed the crate.', 'המלך צחק, ואז ריסק את הארגז.', 'Король засмеялся, а потом разбил ящик.'), group: 'small', chapter: 2, when: x => x.done('crowd_circle'), solved: x => x.done('laugh_drill'), title: L('The King’s laugh', 'הצחוק של המלך', 'Смех Короля'), fact: L('He laughed, then he smashed the crate.', 'הוא צחק, ואז ריסק את הארגז.', 'Он засмеялся, а потом разбил ящик.'),
      note: L('The King laughed right before he smashed the crate. Vix says he does it in the ring too.', 'המלך צחק רגע לפני שריסק את הארגז. ויקס אומרת שככה הוא גם בזירה.', 'Король засмеялся прямо перед тем, как разбил ящик. Викс говорит, на ринге он делает так же.'), ask: L('How do I use that against him?', 'איך אני משתמש בזה נגדו?', 'Как использовать это против него?'), proof: L('When he laughs loud, a hard punch is coming. When he laughs quietly, he’s only trying to fool me.', 'כשהוא צוחק חזק, באה מכה חזקה. כשהוא צוחק בשקט, הוא סתם מנסה לבלבל אותי.', 'Смеётся громко, значит, сейчас сильно ударит. Смеётся тихо, значит, просто хочет меня обмануть.') },
    { id: 'fruit', group: 'small', chapter: 2, when: x => x.done('grandma_groceries'), solved: () => true, title: L('Mrs. Hazel’s fruit money', 'הכסף של גברת הייזל', 'Деньги миссис Хейзел'), fact: L('Lost on a bet.', 'הפסידה אותו בהתערבות.', 'Проиграны в споре.'),
      note: L('The raccoon talked Mrs. Hazel into a bet and took all the money she’d made that week.', 'הדביבון שכנע את גברת הייזל להתערב, ולקח לה את כל הכסף שהרוויחה באותו שבוע.', 'Енот уговорил миссис Хейзел поспорить и забрал всё, что она заработала за неделю.'), proof: L('I beat him at his own game, and she got it all back.', 'ניצחתי אותו במשחק שלו, והיא קיבלה הכול בחזרה.', 'Я обыграл его в его же игру, и она всё вернула.') },
    { id: 'parcels', say: L('Six more parcels are gone, and Otto blames Nico.', 'עוד שש חבילות נעלמו, ואוטו מאשים את ניקו.', 'Пропали ещё шесть посылок, и Отто винит Нико.'), group: 'small', chapter: 2, when: x => x.done('kids_skateboard') && x.done('rooftop_balloons'), solved: x => x.done('nico_name'), title: L('Nico’s lost parcels', 'החבילות האבודות של ניקו', 'Пропавшие посылки Нико'), fact: L('Six parcels, and Otto blames him.', 'שש חבילות, ואוטו מאשים אותו.', 'Шесть посылок, и Отто винит его.'),
      note: L('Six parcels never arrived, and Otto thinks that Nico lost them.', 'שש חבילות לא הגיעו, ואוטו חושב שניקו איבד אותן.', 'Шесть посылок не дошли, и Отто думает, что их потерял Нико.'), ask: L('Did Nico really lose them?', 'ניקו באמת איבד אותן?', 'Нико правда их потерял?'), proof: L('He never lost one. All six were kits for new boxers, and somebody marked them in gold ink. One was Brick’s.', 'הוא לא איבד אף אחת. בכולן היה ציוד למתאגרפים חדשים, ומישהו סימן אותן בדיו זהובה. אחת מהן הייתה של בריק.', 'Он не потерял ни одной. Во всех шести была форма для новичков, и кто-то пометил их золотыми чернилами. Одна была для Брика.') },
    ...[['trophy', L('Otto’s missing trophy', 'הגביע החסר של אוטו', 'Пропавший кубок Отто'), L('Trophy No. 184 is gone from Otto’s stand.', 'גביע מס׳ 184 נעלם מהמעמד של אוטו.', 'Кубок № 184 пропал с подставки Отто.'), L('Where is trophy No. 184?', 'איפה גביע מס׳ 184?', 'Где кубок № 184?'), L('Nobody stole it. The repair shop picked it up that morning.', 'אף אחד לא גנב אותו. הסדנה אספה אותו באותו בוקר.', 'Его никто не крал. Утром его забрали в мастерскую.')],
      ['ticket', L('The bus that vanished', 'האוטובוס שנעלם', 'Пропавший автобус'), L('The slip says 19:10, but no bus left at 19:10.', 'בפתק כתוב 19:10, אבל שום אוטובוס לא יצא ב־19:10.', 'В билете указано 19:10, но в 19:10 автобус не уходил.'), L('Which bus was it?', 'איזה אוטובוס זה היה?', 'Какой это был автобус?'), L('The station clock was seven minutes fast. The bus left at 19:03.', 'שעון התחנה הקדים בשבע דקות. האוטובוס יצא ב־19:03.', 'Часы на станции спешили на семь минут. Автобус ушёл в 19:03.')],
      ['angler', L('The angler’s badge', 'התג של הדייג', 'Пропуск рыбака'), L('They took the dock worker’s badge because of an argument about one shift.', 'לקחו לעובד הנמל את התג בגלל ויכוח על משמרת אחת.', 'У портового рабочего забрали пропуск из-за спорной смены.'), L('Where was he that night?', 'איפה הוא היה באותו לילה?', 'Где он был той ночью?'), L('The duty record proves he was in the cove. He can get his badge back.', 'רישום המשמרת מוכיח שהוא היה במפרץ. הוא יכול לקבל את התג בחזרה.', 'Журнал смен доказывает, что он был в бухте. Ему могут вернуть пропуск.')]
    ].map(([id, title, note, ask, proof]) => ({ id, group: 'small', chapter: 1, city: true, when: x => x.city(id), solved: x => x.city(id + '_end'), title, fact: note, note, ask, proof }))
  ];
  const gameCtx = () => root.AdventureOldTown?.caseContext?.() || null;
  function foundIn() { const id = gameCtx()?.store?.current?.()?.id; if (!id || !root.CityMystery) return []; try { return root.CityMystery.storedFound(id, s => { const g = gameCtx().store.game(), x = root.StoryFlow?.find(s); return !!(g && x && root.StoryFlow.doneOf(g, x)); }); } catch { return []; } }
  function facts(g, found = []) {
    const F = root.StoryFlow, A = root.AdventureProgress, k = g?.adventure?.bosses?.king_hyena || {}, saved = g?.adventure?.league?.case || [];
    return { city: id => found.includes(id), done: id => { const s = F?.find(id); return !!(g && s && F.doneOf(g, s)); }, tried: (k.wins || 0) > 0 || (k.losses || 0) > 0 && (g?.adventure?.missions?.laugh_drill?.stars || 0) > 0, won: (k.wins || 0) > 0 || !!(g && A?.bossWon?.(g, 'king_hyena')), said: id => saved.includes(id) };
  }
  const RANK = { again: 0, open: 1, part: 1, solved: 2 };
  function clues(g, found = []) {
    const x = facts(g, found), closed = x.said('stamp'), turned = x.said('friday');
    return CLUES.filter(c => c.when(x)).map((c, i) => {
      let status = 'open', proof = null, ask = c.first || c.ask || null, more = null;
      if (c.group === 'case') {
        if (turned || c.solved?.(x)) { status = 'solved'; proof = c.proof2 || c.proof; }
        else if (closed && !c.late && !c.solved) { status = 'solved'; proof = c.proof; if (c.again && x.won) { status = 'again'; ask = c.again; } }
      } else if (c.solved?.(x)) { status = 'solved'; proof = c.proof; ask = null; }
      else if (c.part?.(x)) { status = 'part'; more = c.part(x); ask = c.ask; }
      return { id: c.id, group: c.group, chapter: c.chapter, city: !!c.city, title: c.title, say: c.say || c.fact, fact: c.fact, note: c.note, status, proof, ask: status === 'solved' ? null : ask, more, gold: !!c.gold, hidden: c.hidden || null, order: i };
    }).sort((a, b) => RANK[a.status] - RANK[b.status] || a.order - b.order);
  }
  // Which board waits: 'stamp' once the pay slip lies beside another gold mark, 'friday' once the league is won and the first board is finished.
  function waiting(g, found = []) { const x = facts(g, found); if (!x.said('stamp')) return x.done('fang_form') && x.done('rooftop_balloons') ? 'stamp' : null; return !x.said('friday') && x.won && x.done('league_form') ? 'friday' : null; }
  function caseStatus(g, found = []) { const x = facts(g, found); return x.said('friday') ? 'solved' : x.said('stamp') ? (x.won ? 'again' : 'solved') : 'open'; }

  /* The two boards. A wrong pair is answered with what those two clues do say, so every try teaches something. */
  const BOARDS = {
    stamp: { kicker: L('Put it together', 'לחבר את הרמזים', 'Сложи улики'), title: L('Who’s behind all this?', 'מי עומד מאחורי כל זה?', 'Кто за всем этим стоит?'), text: L('They stole my kit, and Fang wanted my form. Which two clues show the same man was behind both?', 'גנבו לי את הציוד, ופאנג רצה את הטופס שלי. אילו שני רמזים מראים שאותו אדם עומד מאחורי שניהם?', 'У меня украли форму, а Фанг хотел забрать бланк. Какие две улики показывают, что за этим стоит один человек?'),
      win: L('It’s the same gold. The King’s crew steals the kits, but whoever owns that gold stamp pays for it. He keeps new boxers out of the league, and now it’s my turn.', 'זה אותו זהב. החבורה של המלך גונבת את הציוד, אבל מי שמשלם הוא הבעלים של חותמת הזהב. הוא מרחיק מתאגרפים חדשים מהליגה, ועכשיו הגיע תורי.', 'Золото одно и то же. Банда Короля крадёт форму, но платит хозяин золотой печати. Он не пускает новичков в лигу, и теперь моя очередь.'), done: L('You found the link', 'מצאתם את הקשר', 'Связь найдена') },
    friday: { kicker: L('Something doesn’t add up', 'משהו לא מסתדר', 'Что-то не сходится'), title: L('What did I miss?', 'מה פספסתי?', 'Что я упустил?'), text: L('He paid Fang to keep me out of the league. That’s what I thought. Look at the dates. Which two clues show that can’t be right?', 'הוא שילם לפאנג כדי שלא אהיה בליגה. ככה חשבתי. שימו לב לתאריכים. אילו שני רמזים מראים שזה לא יכול להיות?', 'Он заплатил Фангу, чтобы не пустить меня в лигу. Так я думал. Посмотри на даты. Какие две улики показывают, что это не так?'),
      win: L('He paid Fang on Friday. On Friday there was no form to steal, and even I didn’t know I’d join a league. The others only lost their kits. To stop me, he sent Fang. This isn’t about the league. It’s about me.', 'הוא שילם לפאנג ביום שישי. ביום שישי לא היה שום טופס לגנוב, ואפילו אני לא ידעתי שאצטרף לליגה. לאחרים רק גנבו ציוד. אליי הוא שלח את פאנג. זה לא בגלל הליגה. זה בגללי.', 'Он заплатил Фангу в пятницу. В пятницу красть было нечего, я и сам не знал, что пойду в лигу. У других просто крали форму, а ко мне он прислал Фанга. Дело не в лиге. Дело во мне.'), done: L('That changes everything', 'זה משנה הכול', 'Это всё меняет'),
      next: L('All I did on Friday was fight at the Docks. And somebody in a hood wanted it over fast. Why?', 'כל מה שעשיתי ביום שישי היה להילחם בנמל. ומישהו עם קפוצ׳ון רצה שזה ייגמר מהר. למה?', 'В пятницу я только дрался в Доках. А кто-то в капюшоне хотел, чтобы всё закончилось быстро. Зачем?') }
  };
  const VIX = { who: 'vix', text: L('I pay them so they’ll leave Nico alone. I’ve paid twice now. Does it look like it’s working?', 'אני משלמת להם כדי שיעזבו את ניקו בשקט. כבר שילמתי פעמיים. נראה לך שזה עוזר?', 'Я плачу им, чтобы они не трогали Нико. Уже дважды. Похоже, что это помогает?') };
  function judge(which, a, b) {
    const has = (p, q) => (a === p && b === q) || (a === q && b === p), one = p => a === p || b === p, G = id => CLUES.find(c => c.id === id)?.gold;
    if (which === 'stamp') {
      if (has('slip', 'label')) return { ok: true };
      if (has('slip', 'poster')) return { ok: false, text: L('It’s the same stamp. But what ties it to my stolen kit?', 'זאת אותה חותמת. אבל מה קושר אותה לציוד שגנבו לי?', 'Печать та же. Но что связывает её с моей украденной формой?') };
      if (has('slip', 'number')) return { ok: false, text: L('That number was on my parcel. Look closer at how it was written.', 'המספר הזה היה על החבילה שלי. צריך להסתכל טוב איך כתבו אותו.', 'Этот номер был на моей посылке. Присмотрись, как он написан.') };
      if (one('vixpays')) return { ok: false, ...VIX };
      if (has('label', 'poster')) return { ok: false, text: L('The gold looks the same, but neither of these shows that anybody got paid.', 'הזהב נראה אותו דבר, אבל אף אחד מהם לא מראה שמישהו קיבל כסף.', 'Золото похоже, но ни по одной из этих улик не видно, что кому-то заплатили.') };
      if (has('slip', 'paidfor')) return { ok: false, text: L('So Fang and the King both got money. Now find something that ties the slip to the stolen kit.', 'אז גם פאנג וגם המלך קיבלו כסף. עכשיו צריך משהו שקושר את הפתק לציוד הגנוב.', 'Значит, деньги получили и Фанг, и Король. Осталось найти то, что связывает квитанцию с украденной формой.') };
      if (has('slip', 'asked')) return { ok: false, text: L('Rourke only said that somebody was asking. He didn’t say who.', 'רורק אמר רק שמישהו שאל. הוא לא אמר מי.', 'Рурк сказал только, что кто-то спрашивал. Кто именно, он не сказал.') };
      if (has('number', 'label')) return { ok: false, text: L('That’s how the crew found the parcel. But who wrote the number for them?', 'ככה החבורה מצאה את החבילה. אבל מי כתב להם את המספר?', 'Так банда нашла посылку. Но кто написал им номер?') };
      if (one('paidfor')) return { ok: false, text: L('So somebody paid the King, but this doesn’t say who. Look for a mark he left behind.', 'אז מישהו שילם למלך, אבל לא כתוב פה מי. צריך לחפש סימן שהוא השאיר.', 'Значит, Королю кто-то заплатил, но кто, отсюда не видно. Ищи знак, который оставил плательщик.') };
      return { ok: false, text: L('Both are true, but they don’t have anything in common. Look for a mark that shows up twice.', 'שניהם נכונים, אבל אין ביניהם שום דבר משותף. צריך לחפש סימן שמופיע פעמיים.', 'Обе верны, но между ними нет ничего общего. Ищи знак, который встречается дважды.') };
    }
    if (has('slip', 'poster')) return { ok: true };
    if (has('slip', 'asked')) return { ok: false, text: L('Both of those were on Friday. So where does the league come in?', 'שניהם היו ביום שישי. אז איך הליגה קשורה?', 'И то и другое было в пятницу. А при чём тут лига?') };
    if (has('asked', 'poster')) return { ok: false, text: L('First somebody asked about me, and then I heard about the league. That’s close. When did the money change hands?', 'קודם מישהו שאל עליי, ורק אחר כך שמעתי על הליגה. קרוב. מתי הכסף עבר ידיים?', 'Сначала обо мне спросили, а потом я услышал про лигу. Близко. А когда заплатили?') };
    if (one('vixpays')) return { ok: false, who: 'vix', text: L('I paid them to leave Nico alone. That had nothing to do with you.', 'שילמתי להם כדי שיעזבו את ניקו. זה לא היה קשור אליך.', 'Я платила, чтобы они не трогали Нико. Ты тут ни при чём.') };
    if (one('slip')) return { ok: false, text: L('There’s something else on Fang’s slip. Read it again in the clue book.', 'יש עוד משהו על הפתק של פאנג. כדאי לקרוא אותו שוב ברמזים.', 'На квитанции Фанга есть что-то ещё. Перечитай её в уликах.') };
    return { ok: false, text: L('These two fit together fine. When did each thing happen?', 'השניים האלה מסתדרים מצוין. מתי קרה כל דבר?', 'Эти две прекрасно сходятся. А что когда случилось?') };
  }
  // What a step leaves behind on its result card: the new clue, and the question that is still open.
  const GAINS = { league_form: 'poster', kids_skateboard: 'stolen_kit', rooftop_balloons: 'label', grandma_groceries: 'number', crowd_circle: 'asked', fang_form: 'slip', influencer_challenge: 'vixpays', rooftop_callout: 'paidfor' }, SOLVES = { whistle_chase: 'stolen_kit', laugh_drill: 'laugh', nico_name: 'parcels' };
  // (kids_skateboard and fang_form ask theirs in the clue's own sentence.)
  const HOOK = {
    league_form: L('Brick’s kit got lost on the way. Twice. Who would want that?', 'הציוד של בריק הלך לאיבוד בדרך. פעמיים. מי ירצה דבר כזה?', 'Форма Брика пропала по дороге. Дважды. Кому это нужно?'),
    clean_hands: L('The King’s crew watched you to the end. What do they want?', 'החבורה של המלך הסתכלה עליכם עד הסוף. מה הם רוצים?', 'Банда Короля смотрела на тебя до конца. Что им нужно?'),
    league_kit: L('It’s getting late, and Nico still isn’t here.', 'כבר מאוחר, וניקו עדיין לא הגיע.', 'Уже поздно, а Нико всё ещё нет.'),
    rooftop_balloons: L('Who changed the number?', 'מי שינה את המספר?', 'Кто изменил номер?'),
    whistle_chase: L('Somebody changed the number at Otto’s back door. Who knew which parcel was yours?', 'מישהו שינה את המספר ליד הדלת האחורית של אוטו. מי ידע איזו חבילה שלכם?', 'Кто-то изменил номер у задней двери Отто. Кто знал, какая посылка твоя?'),
    grandma_groceries: L('Fang left Mrs. Hazel’s money. Why did he only want the medal?', 'פאנג השאיר לגברת הייזל את הכסף. למה הוא רצה רק את המדליה?', 'Фанг не тронул деньги миссис Хейзел. Зачем ему только медаль?'),
    crowd_circle: L('Saturday is two days away. Will they really leave you alone until then?', 'שבת עוד יומיים. הם באמת יעזבו אתכם בשקט עד אז?', 'До субботы два дня. Они правда оставят тебя в покое?'),
    laugh_drill: L('It’s Saturday. The fight is tonight, and your corner is empty. Will Bruno sign?', 'הגיעה שבת. הקרב הערב, והפינה שלכם ריקה. ברונו יחתום?', 'Вот и суббота. Бой сегодня вечером, а твой угол пуст. Бруно подпишет?'),
    nico_name: L('Six parcels, six new boxers. Who doesn’t want them in the ring?', 'שש חבילות, שישה מתאגרפים חדשים. מי לא רוצה אותם בזירה?', 'Шесть посылок, шесть новичков. Кто не хочет видеть их на ринге?'),
    influencer_challenge: L('Vix never said a word about this. Why is she paying them?', 'ויקס לא אמרה על זה מילה. למה היא משלמת להם?', 'Викс об этом ни слова не сказала. За что она им платит?'),
    rooftop_callout: L('Who paid the King?', 'מי שילם למלך?', 'Кто заплатил Королю?')
  };
  const UI = { title: L('Clues', 'רמזים', 'Улики'), gained: L('New clue: {t}', 'רמז חדש: {t}', 'Новая улика: {t}'), solved: L('Clue solved: {t}', 'רמז נפתר: {t}', 'Улика раскрыта: {t}'), more: L('Clue updated: {t}', 'רמז התעדכן: {t}', 'Улика дополнена: {t}'), many: L('And {n} more', 'ועוד {n}', 'И ещё {n}'), tap: L('Tap to read', 'לחצו כדי לקרוא', 'Нажми, чтобы прочитать'), hint: L('Clues you find are kept here', 'כאן נשמרים הרמזים שמצאתם', 'Здесь хранятся найденные улики'), isNew: L('New', 'חדש', 'Новое'), openOnes: L('Open', 'פתוחים', 'Открытые'), solvedOnes: L('Solved', 'נפתרו', 'Раскрытые'), notebook: L('Notebook: Dad’s letter and my notes', 'המחברת: המכתב מאבא וההערות שלי', 'Дневник: письмо от папы и мои заметки'), close: L('Close', 'סגור', 'Закрыть'), later: L('Not now', 'לא עכשיו', 'Не сейчас'), on: L('Continue', 'להמשיך', 'Дальше'), board: L('Put two clues together', 'לחבר שני רמזים', 'Сопоставить две улики'), pick: L('Tap two clues.', 'צריך לבחור שני רמזים.', 'Нажми на две улики.'), pick1: L('And one more.', 'ועוד אחד.', 'И ещё одну.'), check: L('Do these two go together?', 'השניים האלה קשורים?', 'Эти две связаны?'), empty: L('No clues yet. Finish the next story step: what you find on the way is written down here.', 'עוד אין רמזים. סיימו את השלב הבא בסיפור: מה שתמצאו בדרך יירשם כאן.', 'Улик пока нет. Пройди следующий шаг истории: всё, что найдёшь по пути, появится здесь.'), chapter: L('Chapter {n}', 'פרק {n}', 'Глава {n}'), count: L('{o} open, {s} solved', '{o} פתוחים, {s} נפתרו', 'Открыто: {o}, раскрыто: {s}'), saveError: L('That couldn’t be saved. Try again.', 'לא הצלחנו לשמור. נסו שוב.', 'Не удалось сохранить. Попробуй ещё раз.') };
  const langNow = () => ['he', 'ru'].includes(root.app?.lang) ? root.app.lang : 'en';
  const tr = (v, l) => v?.[l] || v?.en || '', fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
  const mk = (tag, cls, text) => { const e = root.document.createElement(tag); if (cls) e.className = cls; if (text) { e.textContent = text; e.dir = 'auto'; } return e; };

  // The list: the question of the chapter on top, then the open clues, then the solved ones, crossed out. A clue is a title and one line: what was seen
  // and what is still asked (or, once solved, what it proved). A tap opens the rest.
  function list(box, o = {}) {
    const l = o.lang || langNow(), found = o.found || [], all = clues(o.g, found); if (!all.length) { box.append(mk('p', 'cb-empty', tr(UI.empty, l))); return 0; }
    const wait = waiting(o.g, found), rec = o.fresh || {}, group = id => GROUPS.find(g => g.id === id);
    if (all.some(c => c.group === 'case')) {
      const st = caseStatus(o.g, found), sec = mk('section', 'cb-case'), q = mk('p', 'cb-question' + (st === 'solved' ? ' cb-struck' : '')); q.append(mk('span', 'cb-t', tr(group('case').about, l)), mk('small', 'cb-chip cb-chip-' + st, tr(STATUS[st], l)));
      sec.append(mk('h3', 'cb-group-name', tr(group('case').name, l)), q); if (wait && o.onBoard) { const b = mk('button', 'cb-board-open', tr(UI.board, l)); b.type = 'button'; b.onclick = () => o.onBoard(wait); sec.append(b); } box.append(sec);
    }
    for (const [cls, name, rows] of [['open', UI.openOnes, all.filter(c => c.status !== 'solved')], ['solved', UI.solvedOnes, all.filter(c => c.status === 'solved')]]) {
      if (!rows.length) continue; const sec = mk('section', 'cb-group cb-' + cls), h = mk('h3', 'cb-group-name'); h.append(mk('span', '', tr(name, l)), mk('small', 'cb-n', String(rows.length))); const ul = mk('ul', 'cb-rows');
      for (const c of rows.sort((a, b) => (rec[b.id] ? 1 : 0) - (rec[a.id] ? 1 : 0))) {
        const li = mk('li', 'cb-row cb-is-' + c.status), b = mk('button', 'cb-head'), line = mk('p', 'cb-line'); b.type = 'button'; b.dataset.clue = c.id; b.append(mk('span', 'cb-t', tr(c.title, l)));
        const chip = rec[c.id] ? ['new', UI.isNew] : c.status === 'again' || c.status === 'part' ? [c.status, STATUS[c.status]] : null; if (chip) b.append(mk('small', 'cb-chip cb-chip-' + chip[0], tr(chip[1], l)));
        if (c.status === 'solved') { line.dir = 'auto'; line.textContent = tr(c.proof, l); } else { line.dir = 'auto'; line.append(tr(c.fact, l) + ' ', mk('strong', '', tr(c.ask, l))); } // the seen part is the line's own text: it decides which way a Hebrew line runs
        li.append(b, line); ul.append(li); if (o.onPick) { b.onclick = line.onclick = () => o.onPick(c); continue; }
        const more = mk('div', 'cb-more'); more.hidden = true; more.append(mk('p', '', tr(c.note, l))); if (c.more) more.append(mk('p', '', tr(c.more, l))); more.append(mk('small', 'cb-from', `${tr(group(c.group).name, l)} · ${fill(tr(UI.chapter, l), { n: c.chapter })}`)); li.append(more);
        const turn = on => { more.hidden = !on; b.setAttribute('aria-expanded', String(on)); }; turn(o.focus === c.id); if (o.focus === c.id) li.classList.add('cb-new'); b.onclick = line.onclick = () => turn(more.hidden);
      }
      sec.append(h, ul); box.append(sec);
    }
    return all.length;
  }

  /* What the player was already told and has already read. Only from Chapter 2 on; what Chapter 1 left behind is not news. */
  const active = g => { try { return !!(g && root.StoryFlow?.chapterOpen?.(g, 2)); } catch { return false; } };
  const REC = 'gotr.clues.v1.'; let memo = null;
  function record() {
    const id = gameCtx()?.store?.current?.()?.id; if (!id) return null; if (memo?.id === id) return memo;
    let v = null; try { v = JSON.parse(root.localStorage.getItem(REC + id)); } catch { /* a new book */ }
    const old = clues(gameCtx().store.game(), foundIn()).filter(c => c.chapter === 1), base = () => Object.fromEntries(old.map(c => [c.id, c.status])), ok = o => o && typeof o === 'object' && !Array.isArray(o);
    memo = { id, told: ok(v?.told) ? v.told : base(), read: ok(v?.read) ? v.read : base(), hint: v?.hint === 1 ? 1 : 0 }; if (!v) keep(memo); return memo;
  }
  const keep = r => { try { root.localStorage.setItem(REC + r.id, JSON.stringify({ told: r.told, read: r.read, hint: r.hint })); } catch { /* told again next time */ } };
  const MAIN = id => Object.values(GAINS).includes(id) || Object.values(SOLVES).includes(id);
  /** The sentence that tells a clue: what was seen (new), what it proved (solved), or what was added (known before). Always the first sentence of a longer text. */
  const first = v => v && Object.fromEntries(Object.entries(v).map(([l, t]) => [l, t.split(/(?<=[.!?])\s+/)[0]]));
  const sentence = (c, known) => c.status === 'solved' ? first(c.proof) : known ? (c.status === 'again' ? c.ask : first(c.more) || c.ask) : c.say || c.fact;
  /** The difference between the book and what was told: [{ id, title, kind: 'gained' | 'more' | 'solved', status }], the step's own clue first. */
  function news(all, told) {
    return all.filter(c => told[c.id] !== c.status).map(c => ({ id: c.id, title: c.title, say: sentence(c, told[c.id] !== undefined), status: c.status, kind: c.status === 'solved' ? 'solved' : told[c.id] === undefined ? 'gained' : 'more' })).sort((a, b) => MAIN(b.id) - MAIN(a.id));
  }
  function look() { const g = gameCtx()?.store?.game?.(), r = active(g) ? record() : null; if (!r) return null; const all = clues(g, foundIn()); return { g, r, all, news: news(all, r.told), unread: all.filter(c => r.read[c.id] !== c.status) }; }
  const told = items => { const r = record(); if (!r) return; for (const n of items) r.told[n.id] = n.status; keep(r); };
  // a clue read on its own page of the city notebook
  const seen = id => { const x = look(), c = x?.all.find(k => k.id === id); if (!c || x.r.read[id] === c.status) return; x.r.told[id] = x.r.read[id] = c.status; keep(x.r); };
  const say = (n, l) => fill(tr(UI[n.kind], l), { t: tr(n.say, l) });
  /** At most `max` lines for a list of news; the last one counts the rest. */
  function lines(items, l, max) { const shown = items.length > max ? items.slice(0, max - 1) : items, out = shown.map(n => ({ text: say(n, l), id: n.id, kind: n.kind })); if (items.length > shown.length) out.push({ text: fill(tr(UI.many, l), { n: items.length - shown.length }), id: items[shown.length].id, kind: 'many' }); return out; }

  /* The "Clues" button: a picture of the book, the word, how many clues, and a dot until the new ones are read. With it, on the walk and on the maps, the
   * thing he found as a picture above the button (after a while it drops into it by itself), and once the hint that says what the button is for. */
  const NOTE_MIN = 3000, NOTE_FOR = 7000, HINT_FOR = 8000, EVERY = 250, now = () => root.performance.now();
  function dock(host, o = {}) {
    const doc = root.document, el = doc.createElement('div'), b = mk('button', 'cb-btn'), img = doc.createElement('img'), word = mk('span', 'cb-word', ' '), count = mk('span', 'cb-count', '0'), dot = mk('i', 'cb-dot'), hint = mk('p', 'cb-hint', ' '), note = mk('button', 'cb-note');
    el.className = 'cb-dock cb-dock-' + (o.place || 'card'); el.dir = 'ltr'; b.type = note.type = 'button'; img.alt = ''; img.draggable = false; img.setAttribute('aria-hidden', 'true'); note.hidden = hint.hidden = dot.hidden = true; note.setAttribute('aria-live', 'polite'); b.append(img, word, count, dot); el.append(hint, b, note); host.append(el);
    // the maps under it pan with a captured pointer: a tap that starts on the button is not theirs
    el.addEventListener('pointerdown', e => e.stopPropagation());
    let noteAt = 0, noteFor = [], hintAt = 0, over = false, last = '', at = now();
    // another window lies over this one (a film, the options, the book itself): what is on screen is not being read, so its time stands still
    const covered = () => { const own = el.closest('dialog'); return [...doc.querySelectorAll('dialog[open]')].some(d => d !== own && (own || el).compareDocumentPosition(d) & 4); };
    const seenHint = () => { const r = record(); hint.hidden = true; if (r && !r.hint) { r.hint = 1; keep(r); } };
    const dropNote = () => { if (note.hidden) return; note.hidden = true; if (now() - noteAt >= NOTE_MIN) told(noteFor); noteFor = []; };
    const press = focus => { if (noteFor.length) told(noteFor); note.hidden = true; noteFor = []; if (!hint.hidden || !focus) seenHint(); (o.open || open)({ focus, onClose: () => { paint(); if (el.isConnected) b.focus({ preventScroll: true }); } }); };
    b.onclick = () => press(); note.onclick = () => press(noteFor[0]?.id);
    function paint() {
      if (over) return; const t = now(), step = t - at, own = el.closest('dialog'); at = t; const x = o.show && !o.show() || own?.isConnected && !own.open ? null : look(); if (!x) { if (!el.hidden) { dropNote(); el.hidden = true; last = ''; } return; }
      const l = langNow(), key = [l, x.all.length, x.unread.length].join('|'); el.hidden = false; el.lang = l;
      if (key !== last) { last = key; img.src = `./assets/adventure/journal/notebook-icon-${l}.webp?v=22237book3`; word.textContent = tr(UI.title, l); count.textContent = String(x.all.length); dot.hidden = !x.unread.length; b.setAttribute('aria-label', `${tr(UI.title, l)} ${x.all.length}${x.unread.length ? ' · ' + tr(UI.isNew, l) : ''}`); hint.textContent = tr(UI.hint, l); }
      if (covered()) { noteAt += step; hintAt += step; return; }
      if (o.notes !== false) {
        if (!note.hidden && t - noteAt >= NOTE_FOR - 600 && !note.classList.contains('cb-drop')) { note.classList.add('cb-drop'); b.classList.remove('cb-nod'); root.setTimeout(() => b.classList.add('cb-nod'), 420); } // it falls into the button
        if (!note.hidden && (t - noteAt >= NOTE_FOR || !x.news.length)) dropNote();
        if (note.hidden && x.news.length) { noteFor = x.news; noteAt = t; fill2(note, noteFor, l, 2); note.classList.remove('cb-drop'); note.hidden = false; root.LeagueForm?.sound?.stamp?.(); }
      }
      if (hint.hidden ? o.place !== 'card' && !x.r.hint && note.hidden && x.all.some(c => c.chapter > 1) : false) { hint.hidden = false; hintAt = t; }
      if (!hint.hidden && !x.r.hint && t - hintAt >= NOTE_MIN) { x.r.hint = 1; keep(x.r); } if (!hint.hidden && o.notes !== false && t - hintAt >= HINT_FOR) hint.hidden = true;
    }
    const timer = root.setInterval(() => { if (!el.isConnected) return api.destroy(); paint(); }, EVERY);
    const api = { el, button: b, paint, destroy() { if (over) return; over = true; root.clearInterval(timer); el.remove(); } }; paint(); return api;
  }
  // On a story card (oldtown.js beat()): the button between the words and the buttons, and every clue that was not told yet as the thing itself.
  const LINE = '.sf-beat-clue';
  // o.quiet: a card that asks its own question; the new clues are told on the next one. o.alone: only the step's own clue, the others wait for the next place.
  function card(el, o = {}) {
    if (o.quiet || o.gymPrompt || o.docksPrompt || o.marketPrompt || o.firstBrickResult) return null; const x = look(); if (!x) return null;
    const l = langNow(), foot = el.querySelector('.sf-beat-foot'), acts = foot?.querySelector('.sf-beat-acts'), has = [...el.querySelectorAll(LINE)];
    const said = has.map(b => b.dataset.clue), rest = o.alone ? [] : x.news.filter(n => !said.includes(n.id)), kind = new Map(has.map(b => [b, b.classList.contains('is-solved') ? 'solved' : x.news.find(n => n.id === b.dataset.clue)?.kind || 'gained']));
    for (const n of lines(rest, l, Math.max(1, 3 - has.length))) { const b = mk('button', 'sf-beat-info sf-beat-clue' + (n.kind === 'solved' ? ' is-solved' : ''), n.text); b.type = 'button'; b.dataset.clue = n.id; b.onclick = () => open({ focus: n.id }); kind.set(b, n.kind); has.push(b); }
    // the thing itself, not a sentence: the words stay for a screen reader, and in the book
    if (has.length) { const row = mk('div', 'cj-found'); foot?.insertBefore(row, el.querySelector('.sf-beat-hook') || foot.querySelector('.sf-beat-info:not(.sf-beat-clue)') || acts); for (const b of has) { face(b, b.dataset.clue, kind.get(b), l); row.append(b); } }
    told(o.alone ? x.news.filter(n => said.includes(n.id)) : x.news);
    const d = dock(el, { place: 'card', notes: false }); if (foot) el.insertBefore(d.el, foot); root.ClueJournal?.drop(el, has.map(b => b.firstElementChild).filter(Boolean), d.button); return d;
  }
  // A button that shows a clue: its picture on a scrap of paper and one word; "and 2 more" is a number.
  function face(b, id, kind, l) { const J = root.ClueJournal, c = CLUES.find(k => k.id === id), text = b.textContent; if (!J || !c) return; b.setAttribute('aria-label', `${text} ${tr(UI.tap, l)}`); b.replaceChildren(J.tile(c, l, kind, kind === 'many' ? '+' + (text.match(/\d+/) || [''])[0] : '')); }
  function fill2(note, items, l, max) { note.replaceChildren(...lines(items, l, max).map(n => { const s = mk('span', 'cb-note-one', n.text); face(s, n.id, n.kind, l); return s; })); note.setAttribute('aria-label', [...note.children].map(s => s.getAttribute('aria-label') || s.textContent).join(' ')); }
  /** For the options menu: the same words, or null when there is no book to show. */
  const label = () => { const x = look(); return x ? `${tr(UI.title, langNow())} ${x.all.length}` : null; };
  let dlg = null;
  const shut = () => { const d = dlg; dlg = null; if (d) { try { d.close(); } catch { /* not open */ } d.remove(); } };
  function sheet(cls, onEscape) { shut(); const d = dlg = root.document.createElement('dialog'); d.id = 'caseBook'; d.className = 'case-book ' + cls; d.dir = 'ltr'; d.lang = langNow(); d.addEventListener('cancel', ev => { ev.preventDefault(); onEscape(); }); root.document.body.append(d); return d; }
  const show = d => { try { d.showModal(); } catch { d.setAttribute('open', ''); } };
  let lastPage = null; // the page the book was closed on, for this visit only
  function open(o = {}) {
    const ctx = gameCtx(), g = ctx?.store?.game?.(), J = root.ClueJournal; if (!g || !J) return false; const l = langNow(), found = foundIn(), x = look(), f = facts(g, found), all = clues(g, found), profile = ctx.store.current?.()?.id; let v = null;
    const leave = () => { v?.destroy(); shut(); o.onClose?.(); }, d = sheet('cj', () => { if (!v?.back()) leave(); });
    // Opening the book tells everything; a clue is read when its page was open. So the dot stays until the new things were seen, and the book opens at them. (1 = new, 2 = known, but changed)
    const fresh = o.fresh || Object.fromEntries((x?.unread || []).map(c => [c.id, x.r.read[c.id] === undefined ? 1 : 2])); if (x) told(x.all.map(c => ({ id: c.id, status: c.status })));
    const read = id => { const c = all.find(k => k.id === id); if (!x || !c || x.r.read[id] === c.status) return; x.r.read[id] = c.status; keep(x.r); };
    d.setAttribute('aria-label', tr(UI.title, l));
    v = J.view(d, { all, lang: l, said: f.said, focus: o.focus, fresh, page: lastPage?.id === profile ? lastPage.page : undefined, onRead: read, onPage: page => { lastPage = { id: profile, page }; }, caseSolved: caseStatus(g, found) === 'solved', wait: waiting(g, found), onBoard: w => { v.destroy(); board(w, { onDone: () => open({ ...o, focus: undefined, fresh }) }); }, notebook: o.notebook ? () => { v.destroy(); shut(); o.notebook(); } : null, onClose: leave, words: { ...UI, groups: GROUPS, first } });
    show(d); v.focus(); api.book = v; return true;
  }
  function board(which, o = {}) {
    const ctx = gameCtx(), g = ctx?.store?.game?.(), B = BOARDS[which]; if (!g || !B) { o.onDone?.(null); return false; }
    const l = langNow(), end = r => { shut(); o.onDone?.(r); }, d = sheet('cb-board', () => end(null)), picked = [];
    const head = mk('header', 'cb-ask'); head.append(mk('small', 'cb-kicker', tr(B.kicker, l)), mk('h2', '', tr(B.title, l)), mk('p', '', tr(B.text, l)));
    const J = root.ClueJournal, grid = mk('div', 'cb-cards'), say = mk('p', 'cb-say'); say.setAttribute('aria-live', 'polite'); say.textContent = tr(UI.pick, l); say.dir = 'auto';
    const acts = mk('div', 'cb-acts'), go = mk('button', 'cb-go', tr(UI.check, l)), no = mk('button', 'cb-later', tr(UI.later, l)); go.type = no.type = 'button'; go.disabled = true; no.onclick = () => end(null); acts.append(say, go, no);
    const cards = new Map(), order = ['poster', 'label', 'number', 'vixpays', 'paidfor', 'asked', 'slip'], have = clues(g, foundIn()).filter(c => c.group === 'case').sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    const paint = () => { for (const [id, b] of cards) { const on = picked.includes(id); b.classList.toggle('cb-on', on); b.setAttribute('aria-pressed', String(on)); } go.disabled = picked.length !== 2; };
    for (const c of have) { const b = mk('button', 'cb-card'); b.type = 'button'; b.dataset.clue = c.id; b.setAttribute('aria-label', `${tr(c.title, l)}. ${tr(which === 'friday' && c.hidden || c.fact, l)}`); if (J) b.append(J.picture(c, l), mk('span', 'cj-ink', tr(J.LINES[c.id]?.[0] || c.title, l))); else b.append(mk('strong', '', tr(c.title, l))); b.onclick = () => { const i = picked.indexOf(c.id); if (i >= 0) picked.splice(i, 1); else { if (picked.length === 2) picked.shift(); picked.push(c.id); } say.className = 'cb-say'; say.textContent = picked.length === 2 ? '' : tr(picked.length ? UI.pick1 : UI.pick, l); paint(); }; cards.set(c.id, b); grid.append(b); }
    let busy = false;
    go.onclick = async () => {
      if (busy || picked.length !== 2) return; const r = judge(which, picked[0], picked[1]);
      if (!r.ok) { say.className = 'cb-say cb-wrong'; say.textContent = (r.who ? (tr(root.AdventureStory?.who?.[r.who]?.name || root.AdventureStory?.who?.[r.who], l) || 'Vix') + ': ' : '') + tr(r.text, l); picked.length = 0; paint(); return; }
      busy = true; go.disabled = true; let ok = false; try { ok = (await root.AdventureOldTown.recordCase(which))?.ok !== false; } catch { ok = false; } busy = false; if (dlg !== d) return;
      if (!ok) { say.className = 'cb-say cb-wrong'; say.textContent = tr(UI.saveError, l); go.disabled = false; return; }
      { const x = look(); if (x) told(x.news.filter(n => x.all.find(c => c.id === n.id).group === 'case')); } // the board just said it
      d.classList.add('cb-won'); const two = mk('div', 'cb-cards cb-two'); for (const id of picked) { const b = cards.get(id); b.disabled = true; two.append(b); } if (J) { const t = root.document.createElement('template'); t.innerHTML = `<svg class="cj-tied" viewBox="0 0 200 60" fill="none" stroke-linecap="round" aria-hidden="true">${J.thread([50, 14], [150, 14], 30)}</svg>`; two.append(t.content.firstChild); }
      const res = mk('div', 'cb-result'); res.append(mk('small', 'cb-seal', tr(B.done, l)), mk('p', '', tr(B.win, l))); if (B.next) res.append(mk('p', 'cb-next', tr(B.next, l))); const on = mk('button', 'cb-go', tr(UI.on, l)); on.type = 'button'; on.onclick = () => end(which); const a = mk('div', 'cb-acts'); a.append(on); d.replaceChildren(two, res, a); on.focus({ preventScroll: true }); root.LeagueForm?.sound?.stamp?.();
    };
    const desk = mk('div', 'cb-scroll cb-desk'); desk.append(head, grid); d.append(desk, acts); show(d); return true;
  }
  // A result card only asks what is still open: not after the clue it points at is solved, or after the chapter.
  const asks = (id, g) => { const x = facts(g), c = clues(g).find(k => k.id === GAINS[id]); return !x.won && !(c && c.status === 'solved' && !SOLVES[id]) && !(id === 'nico_name' && x.said('stamp')); };
  // The lines a result card adds: { text, clue }
  function gain(id, now, l = langNow()) { const out = [], one = k => CLUES.find(c => c.id === k); if (now && GAINS[id]) out.push({ text: fill(tr(UI.gained, l), { t: tr(one(GAINS[id]).say, l) }), clue: GAINS[id] }); if (now && SOLVES[id]) out.push({ text: fill(tr(UI.solved, l), { t: tr(first(one(SOLVES[id]).proof), l) }), clue: SOLVES[id], done: true }); return out; }
  /** Was this clue told already (found by hand on its own page, or read in the book)? */
  const isTold = id => { const x = look(); return !!x && !x.news.some(n => n.id === id); };
  const mine = found => { const g = gameCtx()?.store?.game?.(); return g ? clues(g, found) : []; };
  const api = { active, news, lines, look, seen, isTold, dock, card, label, mine, game: () => gameCtx()?.store?.game?.() || null, words: (v, l = langNow()) => tr(v, l), CLUES, GROUPS, STATUS, BOARDS, HOOK, UI, GAINS, SOLVES, asks, clues, waiting, caseStatus, judge, list, open, board, gain, close: shut, get isOpen() { return !!dlg; } };
  root.CaseBook = api; if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
