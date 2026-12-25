/* Chapter One: optional street evidence; does not award coins or advance Adventure. */
(function(root){
'use strict';
const L=(en,he,ru)=>({en,he,ru});
const authored={
  "photo": {
    "location": "bruno",
    "requires": [],
    "next": "otto",
    "optional": true,
    "gate": "After Bruno encounter or on return; no new dialogue gate.",
    "trigger": "Inspect the photograph by the gym entrance. Prefer a physical marker attached to a photo prop.",
    "action": {
      "en": "Look at the photo",
      "he": "להסתכל בתצלום",
      "ru": "Рассмотреть фото"
    },
    "title": {
      "en": "The photograph",
      "he": "התצלום",
      "ru": "Старое фото"
    },
    "note": {
      "en": "Three fighters pose outside the gym. A fold hides one face. The fighter on the left wears gloves with the gym’s crest.",
      "he": "שלושה מתאגרפים עומדים בפתח המכון. קפל מסתיר פנים של אחד מהם. על הכפפות של המתאגרף משמאל מופיע סמל המכון.",
      "ru": "Трое боксёров стоят у входа в зал. Сгиб скрывает лицо одного из них. На перчатках боксёра слева видна эмблема зала."
    },
    "lead": {
      "en": "Look for the crest at Otto’s shop.",
      "he": "לחפש את הסמל אצל אוטו.",
      "ru": "Поискать эмблему в магазине Отто."
    }
  },
  "gloves": {
    "location": "otto",
    "requires": [
      "photo"
    ],
    "next": null,
    "optional": true,
    "gate": "On exterior revisit or in shop, secondary interaction; no purchase gate.",
    "trigger": "Inspect the old glove; no pickup.",
    "action": {
      "en": "Check the old glove",
      "he": "לבדוק את הכפפה הישנה",
      "ru": "Осмотреть старую перчатку"
    },
    "title": {
      "en": "The same crest",
      "he": "אותו סמל",
      "ru": "Та же эмблема"
    },
    "note": {
      "en": "The worn crest matches the one in the photograph. The glove has no owner’s name on it.",
      "he": "הסמל השחוק תואם לסמל שבתצלום. שם הבעלים לא מופיע על הכפפה.",
      "ru": "Потёртая эмблема совпадает с эмблемой на фото. Имени владельца на перчатке нет."
    },
    "speaker": "Otto",
    "line": {
      "en": "This one stays here. It isn’t for sale.",
      "he": "הכפפה הזאת נשארת פה. היא לא למכירה.",
      "ru": "Эта останется здесь. Она не продаётся."
    }
  },
  "medal": {
    "location": "market_stall",
    "requires": [],
    "next": "kai_tent",
    "optional": true,
    "gate": "From the recovered-bag scene after the saved Market win. Never expose contents in advance.",
    "trigger": "After the Market story reward, record Hazel’s medal in the journal without a street interaction.",
    "action": {
      "en": "Medal recorded",
      "he": "המדליה נרשמה ביומן",
      "ru": "Медаль записана"
    },
    "title": {
      "en": "A bronze medal",
      "he": "מדליית ברונזה",
      "ru": "Бронзовая медаль"
    },
    "note": {
      "en": "Hazel puts a bronze medal back in her bag. There’s a small dent on its edge.",
      "he": "הייזל מחזירה מדליית ברונזה לתיק. יש שקע קטן בשוליים שלה.",
      "ru": "Хейзел убирает бронзовую медаль в сумку. На её краю небольшая вмятина."
    },
    "speaker": "Hazel",
    "line": {
      "en": "That’s what I was looking for. Thanks for getting my bag back.",
      "he": "את זה חיפשתי. תודה שהחזרת לי את התיק.",
      "ru": "Вот что я искала. Спасибо, что вернул сумку."
    }
  },
  "display": {
    "location": "kai_tent",
    "requires": [
      "medal"
    ],
    "next": null,
    "optional": true,
    "gate": "When Fair exhibit is reachable under existing rule. Never report medal origin or imply exhibit is dock evidence.",
    "trigger": "Compare display medal against Hazel's recorded edge. Use view of display or name explicitly labelled inspection; no pickup.",
    "action": {
      "en": "Compare medals",
      "he": "להשוות בין המדליות",
      "ru": "Сравнить медали"
    },
    "title": {
      "en": "The medal at the fair",
      "he": "המדליה ביריד",
      "ru": "Медаль на ярмарке"
    },
    "note": {
      "en": "The display medal has the same outline as Hazel’s, but its edge is smooth.",
      "he": "למדליה שבתצוגה יש אותה צורה כמו למדליה של הייזל, אבל השוליים שלה חלקים.",
      "ru": "У медали на витрине такая же форма, как у медали Хейзел, но край гладкий."
    }
  },
  "wrap": {
    "location": "docks_quay",
    "requires": [],
    "next": null,
    "optional": true,
    "gate": "Only after confirmed docks_fight completion. Independent from previous clue chains.",
    "trigger": "Inspect the black wrap on quay railing. No suspect name on prop, journal, action, waypoint, subtitle, or description.",
    "action": {
      "en": "Check the railing",
      "he": "לבדוק את המעקה",
      "ru": "Осмотреть перила"
    },
    "title": {
      "en": "A black hand wrap",
      "he": "תחבושת שחורה",
      "ru": "Чёрный боксёрский бинт"
    },
    "note": {
      "en": "A black boxing wrap turned up by the quay. One seam is stitched with gold thread. There’s no name on it.",
      "he": "ליד הרציף נמצאה תחבושת אגרוף שחורה. אחד התפרים שלה בחוט זהוב. אין עליה שם.",
      "ru": "У причала нашёлся чёрный боксёрский бинт. Один шов прошит золотистой нитью. Имени на бинте нет."
    }
  },
  "trophy": {
    "location": "otto",
    "requires": [],
    "next": "market_stall",
    "optional": true,
    "gate": "Enter via secondary interaction; never hijack bag purchase or override its original dialogue.",
    "trigger": "Inspect dusty empty display pedestal and attached inventory card; serial 184 must be observable and retained in journal.",
    "action": {
      "en": "Check the display stand",
      "he": "לבדוק את מעמד התצוגה",
      "ru": "Осмотреть подставку"
    },
    "title": {
      "en": "The missing trophy",
      "he": "הגביע החסר",
      "ru": "Пропавший кубок"
    },
    "note": {
      "en": "The display stand is empty. The card fixed to it lists boxing trophy No. 184.",
      "he": "מעמד התצוגה ריק. בכרטיס שמחובר אליו רשום גביע אגרוף מס׳ 184.",
      "ru": "Подставка пуста. На прикреплённой к ней карточке указан боксёрский кубок № 184."
    },
    "speaker": "Otto",
    "line": {
      "en": "My trophy’s gone. The market stall has one just like it. Would you check the number?",
      "he": "הגביע שלי לא פה. ראיתי אחד בדיוק כזה בשוק. תוכל לבדוק את המספר שלו?",
      "ru": "Мой кубок пропал. На рынке есть такой же. Проверишь номер?"
    }
  },
  "trophy_tag": {
    "location": "market_stall",
    "requires": [
      "trophy"
    ],
    "next": "otto",
    "optional": true,
    "trigger": "Inspect the market cup tag or underside; #148 must be visible and saved independently of statement. Auction stamp is supplementary, not proof about #184.",
    "action": {
      "en": "Read the auction tag",
      "he": "לקרוא את תג המכירה",
      "ru": "Прочитать аукционную бирку"
    },
    "title": {
      "en": "Trophy No. 148",
      "he": "גביע מס׳ 148",
      "ru": "Кубок № 148"
    },
    "note": {
      "en": "The trophy at the market is numbered 148. Its card is stamped by an auction house.",
      "he": "על הגביע בשוק חרוט המספר 148. על התג יש חותמת של בית מכירות פומביות.",
      "ru": "На рыночном кубке выбит номер 148. На бирке стоит печать аукционного дома."
    }
  },
  "trophy_end": {
    "location": "otto",
    "requires": [
      "trophy",
      "trophy_tag"
    ],
    "next": null,
    "optional": true,
    "trigger": "Return to Otto and compare independently observed numbers. Only after a correct answer read #184 repair stub or clearly hear Otto read it. Only then close.",
    "action": {
      "en": "Compare the serial numbers",
      "he": "להשוות בין המספרים",
      "ru": "Сравнить номера"
    },
    "title": {
      "en": "The repair receipt",
      "he": "הקבלה מהתיקון",
      "ru": "Квитанция из мастерской"
    },
    "puzzle": {
      "prompt": {
        "en": "Otto’s card lists No. 184. The market trophy is No. 148. What do the numbers establish?",
        "he": "בכרטיס של אוטו רשום 184. על הגביע בשוק רשום 148. מה אפשר לקבוע לפי המספרים?",
        "ru": "В карточке Отто указан № 184. На рыночном кубке стоит № 148. Что можно установить по этим номерам?"
      },
      "answers": [
        {
          "en": "The market trophy is Otto’s.",
          "he": "הגביע בשוק הוא של אוטו.",
          "ru": "На рынке стоит кубок Отто."
        },
        {
          "en": "They’re two different trophies.",
          "he": "אלה שני גביעים שונים.",
          "ru": "Это два разных кубка."
        },
        {
          "en": "The numbers prove who took Otto’s trophy.",
          "he": "המספרים מוכיחים מי לקח את הגביע של אוטו.",
          "ru": "Номера показывают, кто забрал кубок Отто."
        }
      ],
      "correct": 1,
      "retry": {
        "en": "Compare 184 and 148. A number identifies a trophy, not who moved it.",
        "he": "השווה בין 184 ל־148. המספרים מזהים את הגביעים, לא מי העביר אותם.",
        "ru": "Сравни 184 и 148. Номер указывает на кубок, а не на того, кто его перенёс."
      }
    },
    "evidence": {
      "en": "Repair receipt: No. 184. Collected for repair of the loose base.",
      "he": "קבלה מהסדנה: גביע מס׳ 184. נאסף לתיקון הבסיס הרופף.",
      "ru": "Квитанция: кубок № 184. Забрали в мастерскую, чтобы закрепить основание."
    },
    "speaker": "Otto",
    "line": {
      "en": "Right, here’s the receipt. The repair shop picked mine up this morning. I owe the stallholder an apology.",
      "he": "נכון, הנה הקבלה. אספו את הגביע שלי לתיקון הבוקר. אני צריך להתנצל בפני המוכר בשוק.",
      "ru": "Точно, вот квитанция. Мой кубок утром забрали в мастерскую. Надо извиниться перед продавцом."
    },
    "note": {
      "en": "The market trophy was No. 148. The repair receipt confirms Otto’s trophy, No. 184, was collected by the repair shop.",
      "he": "הגביע בשוק היה מס׳ 148. הקבלה מאשרת שהסדנה אספה את גביע מס׳ 184 של אוטו לתיקון.",
      "ru": "На рынке был кубок № 148. Квитанция подтверждает, что кубок Отто № 184 забрали в мастерскую."
    }
  }
};
const local={
 ticket:{location:'bus_stop',requires:[],next:'downtown',action:L('Read the printed timetable','לקרוא את לוח הזמנים המודפס','Прочитать расписание'),title:L('Departure slip','פתק יציאה','Билет с временем отправления'),note:L('The slip says 19:10. A note on the back names the station clock.','על הפתק כתוב 19:10. בגב הפתק מצוין שעון התחנה.','На билете 19:10. На обороте указано, что время взято с часов станции.')},
 clock:{location:'downtown',requires:['ticket'],next:'bus_stop',action:L('Read the clock service card','לקרוא את כרטיס השירות של השעון','Прочитать карточку обслуживания часов'),title:L('Clock correction','תיקון השעה','Поправка часов'),note:L('The station clock was seven minutes fast at the time of the departure.','שעון התחנה הקדים בשבע דקות בזמן היציאה.','На момент отправления часы станции спешили на семь минут.')},
 ticket_end:{location:'bus_stop',requires:['clock'],next:null,action:L('Compare the departure records','להשוות את רישומי היציאה','Сверить записи об отправлении'),title:L('A real departure','יציאה אמיתית','Настоящий рейс'),note:L('The corrected time matches the 19:03 departure in the log. The bus was not missing.','השעה המתוקנת תואמת ליציאה ב־19:03 ביומן. האוטובוס לא נעלם.','После поправки время совпадает с рейсом 19:03. Автобус не пропадал.'),puzzle:{question:L('The slip says 19:10 and the clock ran seven minutes fast. Which log entry fits?','על הפתק 19:10, והשעון הקדים בשבע דקות. איזה רישום מתאים?','На билете 19:10, часы спешили на семь минут. Какая запись подходит?'),options:['19:03','19:10','19:17'],correct:0}},
 angler:{location:'docks_quay',requires:[],next:'cove',action:L('Read the quay notice','לקרוא את ההודעה ברציף','Прочитать объявление на причале'),title:L('A badge under review','תג בבדיקה','Пропуск под проверкой'),note:L('The former dock worker is waiting for a witness. His badge number was crossed out after a disputed shift.','עובד הנמל לשעבר מחכה לעד. מספר התג שלו נמחק אחרי משמרת שנויה במחלוקת.','Бывший рабочий ждёт свидетеля. Номер его пропуска зачеркнули после спорной смены.')},
 angler_badge:{location:'cove',requires:['angler'],next:'docks_quay',action:L('Check the duty record','לבדוק את רישום המשמרת','Проверить журнал смен'),title:L('The missing entry','הרישום החסר','Пропущенная запись'),note:L('A signed duty record places the worker in the cove when the quay gate opened.','רישום משמרת חתום מציב את העובד במפרץ כששער הרציף נפתח.','Подписанный журнал ставит рабочего в бухту в момент открытия ворот причала.')},
 angler_end:{location:'docks_quay',requires:['angler_badge'],next:null,action:L('File the witness record','למסור את רישום העד','Передать запись свидетеля'),title:L('The angler’s name is cleared','הדייג נוקה מהאשמה','Рыбак оправдан'),note:L('The duty record clears the worker. He can ask for his badge back.','רישום המשמרת מנקה את העובד מהאשמה. הוא יכול לבקש את התג בחזרה.','Журнал оправдывает рабочего. Теперь он может вернуть пропуск.'),puzzle:{question:L('What clears the worker?','מה מנקה את העובד מהאשמה?','Что оправдывает рабочего?'),options:[L('His fishing gear','ציוד הדיג שלו','Его рыболовные снасти'),L('The signed duty record','רישום המשמרת החתום','Подписанный журнал смен'),L('The scratched badge','התג השרוט','Поцарапанный пропуск')],correct:1}}
};
const fatherTitle=L('A letter from Dad','מכתב מאבא','Письмо от папы');
const fatherContinue=L('Back to the street','חזרה לרחוב','Вернуться на улицу');
const fatherText={"en": "My son,\n\nWhen you’re old enough to read this letter, you’ll know where I got my start. I made it to Gloryland, and Bruno is letting me train at his gym.\n\nBoxing is the only thing I’ve ever been good at. Now I’ve got a chance to make something of it. I hope you’ll be proud of me one day.\n\nLove, Dad", "he": "בן שלי,\n\nכשתגדל ותקרא את המכתב הזה, תדע איפה התחלתי. הגעתי לגלורילנד, וברונו נתן לי להתאמן במכון שלו.\n\nאגרוף זה הדבר היחיד שתמיד הייתי טוב בו. עכשיו יש לי הזדמנות לבנות מזה משהו. אני מקווה שיום אחד תהיה גאה בי.\n\nאוהב, אבא", "ru": "Сынок,\n\nКогда ты подрастёшь и прочтёшь это письмо, ты узнаешь, где всё началось. Я добрался до Глориленда. Здесь Бруно взял меня к себе в зал, и я уже начал тренироваться.\n\nНаконец у меня есть шанс стать самым лучшим. Надеюсь, однажды ты будешь мной гордиться.\n\nС любовью,\nпапа"};
const notebookOnly=new Set(['father_letter','ticket','clock','ticket_end','medal']);
// Keep legacy discoveries and bookmarks in saved data, but the father's
// letter supersedes the old gym-photo/crest trail in the world and journal.
const retiredTrail=new Set(['photo','gloves']);
const rows=Object.freeze({...authored,...local,father_letter:{location:'bus_stop',requires:[],next:'bruno',title:fatherTitle,action:fatherTitle,note:fatherText}});
const gates={photo:'dream_gym_talk',medal:'market_robber',wrap:'docks_fight',angler:'docks_fight'};
const trophyTrail=new Set(['trophy','trophy_tag','trophy_end']);
const ottoAccess=(complete,visited)=>visited||!!complete('buy_heavy_bag');
const closedIds=new Set(['trophy_end','ticket_end','angler_end']);
const names={bruno:L('Bruno’s gym','המכון של ברונו','Зал Бруно'),otto:L('Otto’s shop','החנות של אוטו','Магазин Отто'),market_stall:L('Market','השוק','Рынок'),docks_quay:L('Quay','הרציף','Причал'),kai_tent:L('Fair exhibition','התצוגה ביריד','Выставка на ярмарке'),bus_stop:L('Bus stop','תחנת האוטובוס','Остановка'),downtown:L('Downtown','מרכז העיר','Центр'),cove:L('Cove','המפרץ','Бухта')};
const UI={
 journal:L('Clue journal','יומן רמזים','Дневник улик'),journalShort:L('Journal','יומן','Дневник'),close:L('Close','סגור','Закрыть'),empty:L('Look for amber evidence stands when walking in the city.','בהליכה בעיר חפשו עמדות ראיה עם סימון ענברי.','Во время прогулки ищите янтарные стойки с уликами.'),
 pin:L('Bookmark','סמן להמשך','Закладка'),unpin:L('Remove bookmark','הסר סימון','Убрать закладку'),theory:L('My theory (not evidence)','ההשערה שלי (לא ראיה)','Моя версия (не факт)'),
 subhead:L('Journal','יומן','Дневник'),
 clueNotes:L('Clues / Notes','רמזים / השערות','Улики / Заметки'),
 photoCaption:L('Bruno’s gym · photo 01','המכון של ברונו · תצלום 01','Зал Бруно · фото 01'),
 trophyRecord:L('Display record','רישום תצוגה','Карточка экспоната'),
 trophyNumber:L('Trophy No. 184','גביע מס׳ 184','Кубок № 184'),
 emptyStand:L('The stand is empty','המעמד נמצא ריק','Подставка пуста'),
 clues:L('Clues','רמזים','Улики'),index:L('Index','תוכן','Указатель'),notes:L('Notes','הערות','Заметки'),
 prevPage:L('Previous page','העמוד הקודם','Предыдущая страница'),nextPage:L('Next page','העמוד הבא','Следующая страница'),pages:L('Clue pages','דפי רמזים','Страницы улик'),
 theoryHint:L('Write down what you suspect. Only facts you’ve checked belong on clue pages.','כאן אפשר לרשום השערות. בדפי הרמזים מופיעות רק עובדות שבדקתם.','Запиши свои догадки. На страницах улик остаются только проверенные факты.'),
 evidence:L('Compare the evidence','השוואת הראיות','Сверить улики'),wrong:L('That conclusion is not supported. Try again.','הראיות לא תומכות במסקנה. אפשר לנסות שוב.','Улики не подтверждают вывод. Попробуйте ещё раз.'),
 resume:L('Case closed','החקירה הושלמה','Дело закрыто'),recorded:L('Observation recorded','התצפית נשמרה','Наблюдение записано'),ack:L('Record evidence and close case','לשמור את הראיה ולסגור את התיק','Записать улику и закрыть дело'),
 storage:L('The clue could not be saved on this device.','לא ניתן לשמור את הרמז במכשיר הזה.','Сохранить улику на этом устройстве не удалось.'),
 notesStorage:L('Your notes could not be saved on this device. Try again before leaving the city.','לא ניתן לשמור את ההערות במכשיר הזה. כדאי לנסות שוב לפני שעוזבים את העיר.','Не удалось сохранить заметки на этом устройстве. Повторите попытку, прежде чем покинуть город.'),
 bookmarkStorage:L('The bookmark could not be saved. Try again.','לא ניתן לשמור את הסימון. כדאי לנסות שוב.','Не удалось сохранить закладку. Повторите попытку.'),
 retrySave:L('Try again','לנסות שוב','Повторить')
};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function readState(raw){
 let v;try{v=JSON.parse(raw);}catch{/* invalid save */}
 const keys=s=>Array.isArray(s)?Array.from(new Set(s.filter(x=>typeof x==='string'&&own(rows,x)))):[];
 const found=keys(v?.found);
 return {found,pins:(Array.isArray(v?.pins)?Array.from(new Set(v.pins.filter(x=>typeof x==='string'&&/^[\w-]{1,40}$/.test(x)))):[]).filter(x=>own(rows,x)?found.includes(x):!!root.CaseBook?.CLUES?.some(c=>c.id===x))/* a story clue is not a row of the street trail, its bookmark still stays */,deduced:keys(v?.deduced).filter(x=>x==='trophy_end'&&!found.includes(x)&&rows[x].requires.every(k=>found.includes(k))),theory:typeof v?.theory==='string'?v.theory.slice(0,2000):''};
}
function ready(id, found, complete, visitedOtto=false){
 const r=rows[id];
 return !!(own(rows,id)&&!retiredTrail.has(id)&&!found.includes(id)&&r.requires.every(k=>found.includes(k))&&(!gates[id]||complete(gates[id]))&&(!trophyTrail.has(id)||ottoAccess(complete,visitedOtto)));
}
// A saved Market win guarantees the bag was recovered. The returning city
// records the observation even after Skip or reload; it never opens the book.
// The saved arrival step is independent of the journal write. If that write
// failed after the opening, ordinary Continue restores the first clue quietly,
// in chronological order, without replaying the letter or changing the route.
function arrivalStoryClue(state,complete){
 return !state.found.includes('father_letter')&&complete('dream_arrival')?{...state,found:['father_letter',...state.found]}:state;
}
function marketStoryClue(state,complete){
 return ready('medal',state.found,complete)?{...state,found:[...state.found,'medal']}:state;
}
function mergeState(state,persisted,edit){
 const found=[...new Set([...persisted.found,...state.found])];
 // A missing first letter recovered from the story must not become the
 // newest page and displace another clue the player already collected.
 if(!persisted.found.includes('father_letter')&&state.found[0]==='father_letter'&&found[0]!=='father_letter'){
  found.splice(found.indexOf('father_letter'),1);found.unshift('father_letter');
 }
 const deduced=[...new Set([...persisted.deduced,...state.deduced])].filter(id=>!found.includes(id));
 let pins=persisted.pins,theory=persisted.theory;
 if(edit?.type==='pin')pins=edit.on?[...new Set([...pins,edit.id])]:pins.filter(id=>id!==edit.id);
 if(edit?.type==='theory')theory=edit.text;
 return {found,pins,deduced,theory};
}
// Page order is stable: bookmarks are annotations, not reorder operations.
function notebookPages(state, view, selected){
 const ids=state.found.filter(id=>!retiredTrail.has(id)).reverse();
 const id=ids.includes(selected)?selected:(ids[0]||null);
 const index=ids.indexOf(id);
 const page=view==='theory'||view==='index'?view:id?'clue':'empty';
 return {ids,id,index,prev:index>0?ids[index-1]:null,next:index>=0&&index+1<ids.length?ids[index+1]:null,view:page};
}
const RADIUS=4.2;
// The black wrap lies 5 m from where the walk back from the Docks begins, and that walk leads away from it: its button shows from there already.
const reach=id=>id==='wrap'?7:RADIUS;
function placeEvidence(town){
 const placed={};
 for(const [id,r] of Object.entries(rows)){
  if(notebookOnly.has(id)||retiredTrail.has(id))continue;
  const a=town.targets[r.location];if(!a)continue;
  const fits=p=>town.grid.allowed(p.x,p.z)&&!town.blocked(p.x,p.z)&&Object.values(placed).every(q=>Math.hypot(p.x-q.x,p.z-q.z)>1.65);
  let p=null;
  for(const d of [7,8.5,10,5.1,2.4,0]){
   for(let i=0;i<(d?16:1);i++){
    const angle=(i*5%16)*Math.PI/8,trial={x:a.x+Math.cos(angle)*d,z:a.z+Math.sin(angle)*d};
    if(fits(trial)){p=trial;break;}
   }
   if(p)break;
  }
  if(p)placed[id]={...p,location:r.location};
 }
 return placed;
}
const type={photo:'photo',gloves:'glove',medal:'medal',display:'medal',wrap:'wrap',trophy:'stand',trophy_tag:'cup',trophy_end:'card'};
function exhibits(town,T,at){
 const groups={}, geometries=[], materials=[],textures=[];
 const g=(kind,...args)=>{const a=new T[kind](...args);geometries.push(a);return a;};
 const m=(color,basic=false)=>{const a=basic?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.65});materials.push(a);return a;};
 const gold=m(0xf6b94e), bronze=m(0xbb8350), glint=m(0xffbd55,true), wood=m(0x44352c), slate=m(0x28333a), paper=m(0xe4d1aa), ink=m(0x645344), cloth=m(0x392c34), red=m(0x954235);
 const pole=g('CylinderGeometry',.045,.065,.69,8), base=g('BoxGeometry',.41,.08,.32), top=g('BoxGeometry',.49,.08,.39), card=g('BoxGeometry',.34,.24,.048),
       pin=g('OctahedronGeometry',.12,0), medal=g('CylinderGeometry',.11,.11,.027,16), dome=g('SphereGeometry',.15,10,7), bowl=g('CylinderGeometry',.16,.065,.16,12),
       strip=g('BoxGeometry',.205,.023,.011);
 const mesh=(o,a,b,x,y,z)=>{let n=new T.Mesh(a,b);n.position.set(x,y,z);o.add(n);return n;};
 const rim=new T.Shape();
 for(let i=0;i<32;i++){const a=i/32*Math.PI*2,r=.11-.027*Math.exp(-Math.pow((a-.8)/.23,2));rim[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);}
 rim.closePath();
 const dented=g('ExtrudeGeometry',rim,{depth:.027,bevelEnabled:false,curveSegments:2});
 const plaque=(o,serial)=>{
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=48;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  ctx.fillStyle='#efe1b7';ctx.fillRect(0,0,128,48);
  ctx.strokeStyle='#644d2b';ctx.lineWidth=3;ctx.strokeRect(4,4,120,40);
  ctx.fillStyle='#2f2219';ctx.font='bold 30px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(serial,64,25);
  const texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;textures.push(texture);
  const mat=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide});materials.push(mat);
  mesh(o,g('PlaneGeometry',.21,.079),mat,0,.842,.2).rotation.x=-.48;
 };
 Object.entries(at).forEach(([id,p])=>{
  const o=new T.Group();o.name='Chapter One evidence: '+id;o.position.set(p.x,town.grid.height(p.x,p.z),p.z);o.userData.chapterEvidence=id;o.visible=false;
  mesh(o,base,wood,0,.045,0);mesh(o,pole,slate,0,.40,0);mesh(o,top,wood,0,.775,0);mesh(o,pin,glint,0,1.39,0);
  switch(type[id]||'card'){
   case 'cup':
    mesh(o,pole,gold,0,.91,0).scale.set(.8,.3,.8);mesh(o,bowl,gold,0,1.09,0);mesh(o,base,gold,0,.841,0).scale.set(.43,.58,.55);plaque(o,'#148');break;
   case 'stand':
    mesh(o,base,slate,0,.84,0).scale.set(.8,.42,.76);mesh(o,strip,paper,0,.863,.12).rotation.x=-Math.PI/2;plaque(o,'#184');break;
   case 'medal':{
    const t=id==='medal'?mesh(o,dented,bronze,0,.985,0):mesh(o,medal,bronze,0,.985,0);
    if(id!=='medal')t.rotation.x=Math.PI/2;
    mesh(o,strip,red,0,1.101,0).rotation.z=.82;break;
   }
   case 'wrap':
    mesh(o,dome,cloth,0,.92,0).scale.set(1.05,.43,.70);mesh(o,strip,gold,0,.979,.04);break;
   case 'glove':
    mesh(o,dome,red,-.04,.98,0).scale.set(1,.8,.82);mesh(o,dome,red,.09,.925,.055).scale.set(.53,.44,.47);mesh(o,strip,paper,-.025,1.085,.06).scale.set(.36,1,1);break;
   case 'photo':
    mesh(o,card,wood,0,.98,0);mesh(o,card,paper,0,.98,.025).scale.set(.85,.78,.28);[-.083,0,.083].forEach((x,i)=>mesh(o,dome,i===1?paper:slate,x,.982,.042).scale.set(.17,.30,.05));break;
   default:
    mesh(o,card,paper,0,.977,0);[.93,.978,1.024].forEach(y=>mesh(o,strip,ink,0,y,.026));break;
  }
  groups[id]=o;town.scene.add(o);
 });
 return {groups,dispose(){Object.values(groups).forEach(o=>town.scene.remove(o));geometries.forEach(o=>o.dispose());materials.forEach(o=>o.dispose());textures.forEach(o=>o.dispose());}};
}
function mount({R,tools,lang,pause,complete,profile,Three}){
 if(!profile)return null;
 const key='gotr.mystery.v2.'+profile,visitKey='gotr.mystery.otto-visited.v1.'+profile;
 let state=readState(null),visitedOtto=false;
 try{state=readState(root.localStorage.getItem(key));visitedOtto=root.localStorage.getItem(visitKey)==='1';}catch{/* storage unavailable */}
 // Historical trophy entries remain saved. Until a confirmed visit (or the
 // recorded story purchase), do not expose the accidentally collected pages.
 const cityFound=()=>ottoAccess(complete,visitedOtto)?state.found:state.found.filter(id=>!trophyTrail.has(id));
 // The clue book (adventure/casebook.js) adds what the story itself found, and says which clue is open, answered or crossed out.
 const caseClues=()=>root.CaseBook?.mine?.(cityFound())||[];
 const caseOf=id=>caseClues().find(c=>c.id===id)||null;
 const rowOf=id=>own(rows,id)?rows[id]:caseOf(id);
 const visibleJournal=()=>{const found=cityFound(),mine=caseClues().slice().sort((a,b)=>a.order-b.order).filter(c=>!found.includes(c.id)).map(c=>c.id);return {...state,found:[...found,...mine]};};
 const markOttoVisited=()=>{
  visitedOtto=true;
  try{root.localStorage.setItem(visitKey,'1');}catch{/* keep current visit available even without storage */}
 };
 let mode='',markerSet=null,locations={},pinnedTown=null,selectedClue=null,tracking=null,opening=null,openingSerial=0,preparedCover=null,coverRetryAt=0,unsavedTheory=null,pendingStorySave=false,storyRetryAt=0;
 const animatable=()=>!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const journalArt=(kind)=>'./assets/adventure/journal/notebook-'+kind+'-'+(['he','ru'].includes(lang())?lang():'en')+'.webp?v=22237book3';
 const tr=v=>typeof v==='string'?v:v?.[lang()]||v?.en||'';
 const node=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(/^(h2|h3|small|p|span|textarea|figcaption)$/.test(tag))x.dir='auto';if(txt)x.textContent=txt;return x;};
 const button=(txt,fn,attr,val='')=>{const b=node('button','cm-btn',txt);b.type='button';b.dir='auto';b.onclick=fn;if(attr)b.setAttribute('data-cm-'+attr,val);return b;};
 const refresh=()=>{try{
  state=mergeState(state,readState(root.localStorage.getItem(key)));
  visitedOtto=visitedOtto||root.localStorage.getItem(visitKey)==='1';
 }catch{/* keep the mounted journal when storage is unavailable */}};
 const save=edit=>{try{
  const fresh=readState(root.localStorage.getItem(key)),merged=mergeState(state,fresh,edit);
  root.localStorage.setItem(key,JSON.stringify(merged));state=merged;pendingStorySave=false;return true;
 }catch{if(pendingStorySave)storyRetryAt=Date.now()+5000;return false;}};
 const allowed=()=>!R.closed&&!R.busy&&!R.lost&&!R.cityMap&&!R.shopOpen&&!R.arcade?.active&&!R.arcade?.busy&&!R.maze?.active&&!R.maze?.pending&&!R.fairChoiceOpen&&!R.pavilionView&&!R.opts.arrivalReplay&&!R.launched;
 const panel=node('section','cm-panel');panel.dataset.cmPanel='';panel.dir='ltr';panel.tabIndex=-1;panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','cm-heading');
 const journal=button('',()=>openJournal(),'journal');journal.classList.add('cm-journal');journal.setAttribute('aria-label',tr(UI.journal));journal.dir='ltr';journal.hidden=true;
 const journalIcon=node('img','cm-journal-book'),journalCount=node('span','cm-journal-count','0'),journalWord=node('span','cm-journal-word',tr(UI.clues)),journalNote=node('p','cm-journal-note',' ');
 journalIcon.alt='';journalIcon.draggable=false;
 const brand=node('img','cm-brand-mark');brand.alt='';brand.setAttribute('aria-hidden','true');brand.src='./assets/brand/logo-square.svg?v=2026112304';brand.draggable=false;brand.hidden=true;
 R.d.append(brand);
 // Only the visible locale's small closed cover is prepared when the real
 // City HUD is usable. Reuse the same decoded image on tap even without HTTP cache.
 const coverArt=(interactive=false)=>{
  const url=journalArt('cover'),now=Date.now();
  if(preparedCover?.getAttribute('src')===url&&
   (!preparedCover.complete||preparedCover.naturalWidth||!interactive||now<coverRetryAt))return preparedCover;
  const image=node('img','cm-book-opening-cover');image.alt='';image.draggable=false;
  image.setAttribute('aria-hidden','true');image.fetchPriority=interactive?'auto':'low';
  preparedCover=image;coverRetryAt=now+2500;image.src=url;return image;
 };
 const hintHinge=()=>{if(animatable()&&allowed())fetch(journalArt('hinge'),{cache:'force-cache'}).catch(()=>{});};
 journal.addEventListener('pointerover',hintHinge,{once:true,passive:true});journal.addEventListener('focus',hintHinge,{once:true});
 journalIcon.setAttribute('aria-hidden','true');journalCount.setAttribute('aria-hidden','true');journalWord.setAttribute('aria-hidden','true');journal.append(journalIcon,journalCount,journalWord);
 journalNote.setAttribute('role','status');journalNote.hidden=true;R.d.append(journal,journalNote);
 // A clue the story writes down by itself says so beside the book (from Chapter 2 on the Clues button does, casebook.js).
 let fresh=null,freshAt=0;
 const near=button('',()=>{const id=nearest();if(id)inspect(id);},'inspect');near.classList.add('cm-near');near.hidden=true;R.d.append(near,panel);
 // From Chapter 2 on the notebook's little picture gives way to the labelled Clues button, the same one as on the cards and the maps. It
 // stays on the city map, and it opens the clue book over the paused street; the notebook itself is one tap further, inside the book.
 const clueStreet=()=>!R.closed&&!R.busy&&!R.lost&&!R.shopOpen&&!R.arcade?.active&&!R.arcade?.busy&&!R.maze?.active&&!R.maze?.pending&&!R.fairChoiceOpen&&!R.pavilionView&&!R.opts.arrivalReplay&&!R.launched&&!root.DreamScenes?.playing&&(!mode||mode==='book');
 const clueDock=root.CaseBook?.dock?.(R.d,{place:'city',show:()=>clueStreet()&&!!root.CaseBook.active(root.CaseBook.game()),open:o=>openBook(o)})||null;
 function openBook({focus,onClose}={}){
  if(mode||!clueStreet())return false;
  pause();mode='book';R.mysteryOpen=true;
  const done=()=>{if(mode!=='book')return;mode='';R.mysteryOpen=false;tick();onClose?.();};
  if(root.CaseBook.open({focus,onClose:done,...(R.cityMap?{}:{notebook:()=>{done();openJournal();}})}))return true;
  done();return false;
 }
 const others=()=>[...R.d.children].filter(x=>x!==panel&&x!==near&&x.tagName!=='STYLE');
 let inertParts=[];
 function show(heading,view='case'){
  pause();mode='panel';R.mysteryOpen=true;near.hidden=true;
  delete panel.dataset.cmFather;
  if(panel.hidden){inertParts=others().map(x=>[x,x.inert]);inertParts.forEach(([x])=>{x.inert=true;});}
  panel.hidden=false;panel.setAttribute('aria-labelledby','cm-heading');panel.dataset.cmView=view;panel.lang=lang();panel.scrollTop=0;
  const top=node('header',view==='case'?'cm-header':'cm-header cm-book-masthead'),h=node('h2','',heading);h.id='cm-heading';top.append(h,button(tr(UI.close),close,'close'));panel.replaceChildren(top);
 }
 function close(){
  if(!mode)return;
  if(mode==='book'){mode='';R.mysteryOpen=false;root.CaseBook.close();tick();return;}
  clearTimeout(opening);delete R.d.dataset.cmJournalOpening;panel.removeAttribute('data-cm-opening');panel.querySelector('.cm-book-opening-cover')?.remove();
  mode='';clearSwipe();panel.hidden=true;R.mysteryOpen=false;
  inertParts.forEach(([x,b])=>{x.inert=b;});inertParts=[];
  tick();if(!journal.disabled)journal.focus({preventScroll:true});else if(clueDock&&!clueDock.el.hidden)clueDock.button.focus({preventScroll:true});
 }
 function active(id){return ready(id,state.found,complete,visitedOtto);}
 function nearest(){
  if(!allowed()||mode||!R.s)return null;
  let id=null,dist=Infinity;
  for(const [k,p] of Object.entries(locations)){
   const d=Math.hypot(R.s.x-p.x,R.s.z-p.z);
   if(d<reach(k)&&d<dist&&active(k)){id=k;dist=d;}
  }
  return id;
 }
 function collect(id){
  if(!active(id))return showJournal();
  state.found.push(id);const prior=state.deduced;state.deduced=prior.filter(k=>k!==id);
  if(!save()){state.found.pop();state.deduced=prior;const p=node('p','',tr(UI.storage));p.role='alert';panel.append(p);return;}
  showJournal(id);
 }
 function readEvidence(id){
  const r=rows[id];
  show(tr(r.title));panel.append(node('p','cm-evidence',tr(r.evidence)),
   button(tr(UI.ack),()=>collect(id),'confirm',id));panel.querySelector('[data-cm-confirm]').focus();
 }
 function inspect(id){
  if(id!==nearest())return;
  const r=rows[id], puzzle=r.puzzle;
  if(!puzzle){show(tr(r.title));collect(id);return;}
  if(state.deduced.includes(id)&&r.evidence){readEvidence(id);return;}
  show(tr(UI.evidence));
  const question=puzzle.question??puzzle.prompt??puzzle.q, answers=puzzle.options??puzzle.answers??puzzle.a, correct=puzzle.correct??puzzle.ok;
  panel.append(node('p','cm-question',tr(question)));
  const feedback=node('p','cm-feedback');feedback.setAttribute('aria-live','polite');
  for(const [i,a] of answers.entries())panel.append(button(tr(a),()=>{
   if(i!==correct){feedback.textContent=tr(puzzle.retry??UI.wrong);return;}
   if(r.evidence){if(!state.deduced.includes(id))state.deduced.push(id);save();readEvidence(id);}
   else collect(id);
  },'answer',String(i)));
  panel.append(feedback);panel.focus({preventScroll:true});
 }
 function openArrivalLetter(){
  if(!R.opts.arrivalStart||!R.town||!allowed()||mode||root.DreamScenes?.playing)return false;
  refresh();if(state.found.includes('father_letter'))return false;
  state.found.push('father_letter');pendingStorySave=true;save();
  tick();hintHinge();openJournal('father_letter');return true;
 }
 function openJournal(highlight){
  if(!allowed()||mode)return;
  const icon=journalIcon.getBoundingClientRect();
  refresh();showJournal(highlight,{announce:false,...(!highlight&&root.CaseBook&&visibleJournal().found.length>1?{view:'index'}:{})});
  if(animatable()){
   const book=panel.getBoundingClientRect();
   const dx=icon.left+icon.width/2-book.left-book.width/2;
   const dy=icon.top+icon.height/2-book.top-book.height/2;
   const scale=Math.max(.05,Math.min(.35,icon.width/book.width,icon.height/book.height));
   panel.style.setProperty('--cm-open-from-x',dx+'px');
   panel.style.setProperty('--cm-open-from-y',dy+'px');
   panel.style.setProperty('--cm-open-from-scale',String(scale));
   panel.dataset.cmOpening='waiting';
   const cover=coverArt(true),serial=++openingSerial;
   const done=()=>{
    if(serial!==openingSerial||!cover.isConnected)return;
    clearTimeout(opening);delete R.d.dataset.cmJournalOpening;panel.removeAttribute('data-cm-opening');cover.remove();
   };
   const hingeURL=journalArt('hinge')+'#opening-'+serial;
   const hinge=node('img','cm-book-opening-cover');hinge.alt='';hinge.draggable=false;hinge.setAttribute('aria-hidden','true');
   const playHinge=()=>{
    if(serial!==openingSerial||!cover.isConnected||panel.dataset.cmOpening!=='growing')return;
    clearTimeout(opening);
    opening=setTimeout(done,highlight==='father_letter'?2800:1400);
    hinge.addEventListener('load',()=>{
     if(serial!==openingSerial||!cover.isConnected||panel.dataset.cmOpening!=='growing')return;
     clearTimeout(opening);
     panel.dataset.cmOpening='playing';cover.replaceWith(hinge);
     opening=setTimeout(()=>{
      if(!hinge.isConnected)return;
      panel.dataset.cmOpening='revealing';
      opening=setTimeout(()=>{
       if(!hinge.isConnected)return;
       delete R.d.dataset.cmJournalOpening;panel.removeAttribute('data-cm-opening');hinge.remove();
      },240);
     },680);
    },{once:true});
    hinge.addEventListener('error',done,{once:true});
    hinge.src=hingeURL;
   };
   const grow=()=>{
    if(serial!==openingSerial||!cover.isConnected||panel.dataset.cmOpening!=='waiting')return;
    clearTimeout(opening);R.d.dataset.cmJournalOpening='yes';panel.dataset.cmOpening='growing';
    opening=setTimeout(playHinge,1440);
   };
   panel.append(cover);opening=setTimeout(done,1200);
   if(cover.complete){if(cover.naturalWidth)grow();else done();}
   else{cover.addEventListener('load',grow,{once:true});cover.addEventListener('error',done,{once:true});}
  }
 }
 function evidenceVisual(id){
  const gallery=root.GOTR_JOURNAL_EVIDENCE;
  const url=(gallery&&own(gallery,id)?gallery[id]:null)??(id==='photo'?'./assets/adventure/journal/team-photo-3d.webp?v=22237book2':null);
  const frame=node('figure','cm-book-evidence');
  frame.dataset.cmEvidence=id;
  if(typeof url==='string'&&url.startsWith('./assets/')){
   const img=node('img','cm-book-evidence-image');
   img.alt='';img.decoding='async';img.draggable=false;
   img.addEventListener('error',()=>frame.remove(),{once:true});
   img.src=url;frame.append(img);
   if(id==='photo')frame.append(node('figcaption','cm-book-evidence-caption',tr(UI.photoCaption)));
   return frame;
  }
  if(id==='trophy'){
   frame.classList.add('cm-book-evidence-note');frame.setAttribute('aria-hidden','true');
   frame.append(node('span','cm-book-paper-kicker',tr(UI.trophyRecord)),node('span','cm-book-paper-serial',tr(UI.trophyNumber)),node('span','cm-book-paper-detail',tr(UI.emptyStand)));
   return frame;
  }
  return null;
 }
 function pageFooter(book,page,turn){
  const foot=node('nav','cm-book-foot');foot.setAttribute('aria-label',tr(UI.pages));
  const count=node('span','cm-book-count',String(book.index+1).padStart(2,'0')+' / '+String(book.ids.length).padStart(2,'0'));count.dir='ltr';count.setAttribute('aria-live','polite');
  if(book.ids.length>1){
   const pageButton=(direction,glyph,label)=>{
    const control=button(glyph,()=>turnPage(direction,'page-'+direction),'page-turn',direction);
    control.setAttribute('aria-label',tr(label));
    control.disabled=!book[direction];
    return control;
   };
   foot.append(pageButton('prev','←',UI.prevPage),count,pageButton('next','→',UI.nextPage));
  }else foot.append(count);
  panel.append(foot);
  if(turn){
   page.dataset.cmTurn=turn;
   const leaf=node('div','cm-turn-leaf');leaf.dataset.cmLeaf=turn;leaf.setAttribute('aria-hidden','true');panel.append(leaf);
   setTimeout(()=>{leaf.remove();delete page.dataset.cmTurn;},820);
  }
 }
 function showJournal(highlight,{view='clue',focus='',announce=!!highlight,turn='',pinFailed=false}={}){
  panel.removeAttribute('data-cm-opening');
  const book=notebookPages(visibleJournal(),view,highlight||selectedClue);
  selectedClue=book.id;if(book.view==='clue')root.CaseBook?.seen?.(book.id);
  show(tr(UI.journal),book.view);
  if(book.view==='clue'&&book.id==='father_letter'){
   panel.dataset.cmFather='yes';
   const page=node('article','cm-book-page cm-father-page');page.dataset.cmClue=book.id;
   const l=['he','ru'].includes(lang())?lang():'en';
   const art=node('img','cm-father-art');art.alt='';art.draggable=false;
   art.src='./assets/adventure/journal/father-letter-'+l+'.webp?v=22238father1';
   art.addEventListener('error',()=>{panel.dataset.cmFather='fallback';art.remove();},{once:true});
   const title=node('h3','cm-father-readable',tr(fatherTitle));title.id='cm-clue-title';title.tabIndex=-1;
   const prose=node('p','cm-father-readable',tr(fatherText));
   const continueWalk=button('',close,'continue-walk','bruno');
   continueWalk.classList.add('cm-father-continue');
   continueWalk.append(node('span','cm-father-destination',tr(fatherContinue)));
   page.append(art,title,prose,continueWalk);panel.append(page);
   panel.setAttribute('aria-labelledby','cm-heading cm-clue-title');
   if(book.ids.length>1)pageFooter(book,page,turn);
   const direction=focus==='page-prev'?'prev':focus==='page-next'?'next':'';
   const control=direction&&panel.querySelector(`[data-cm-page-turn="${direction}"]:not(:disabled)`);
   (control||title).focus({preventScroll:true});
   return;
  }
  const head=node('div','cm-book-heading-line'),sub=node('span','cm-book-subhead',tr(UI.subhead));
  head.append(sub);panel.append(head);
  if(book.view==='clue'){
   const number=node('span','cm-book-case','CASE / '+String(book.index+1).padStart(2,'0'));number.dir='ltr';head.prepend(number);
  }
  const controls=node('nav','cm-book-controls cm-book-sections');controls.setAttribute('aria-label',tr(UI.journal));
  if(book.view!=='clue')for(const [tab,title] of [['clue',UI.clues],['index',UI.index],['theory',UI.notes]]){
   const b=button(tr(title),()=>showJournal(null,{view:tab,focus:tab}), 'tab',tab);
   b.classList.add('cm-book-tab');
   b.setAttribute('aria-pressed',String(tab===book.view||(tab==='clue'&&book.view==='empty')));
   controls.append(b);
  }
  if(book.view!=='clue')panel.append(controls);
  if(announce){const status=node('p','cm-recorded',tr(UI.recorded));status.role='status';panel.append(status);}
  const page=node('article','cm-book-page');
  if(book.view==='theory'){
   const label=node('label','cm-theory');label.append(node('span','cm-theory-label',tr(UI.theory)));
   const field=node('textarea');field.rows=4;field.maxLength=2000;field.value=unsavedTheory??state.theory;
   const hint=node('p','cm-book-text',tr(UI.theoryHint));hint.id='cm-theory-hint';
   const warning=node('p','cm-book-text');warning.id='cm-theory-save-error';warning.setAttribute('role','alert');
   const retry=button(tr(UI.retrySave),saveTheory,'theory-retry');
   function paintSaveFailure(){
    const failed=unsavedTheory!==null;
    warning.hidden=!failed;warning.textContent=failed?tr(UI.notesStorage):'';
    retry.hidden=retry.disabled=!failed;
    field.setAttribute('aria-describedby',failed?'cm-theory-hint cm-theory-save-error':'cm-theory-hint');
   }
   function saveTheory(){
    unsavedTheory=field.value;
    if(save({type:'theory',text:unsavedTheory})){
     unsavedTheory=null;
     if(document.activeElement===retry)panel.focus({preventScroll:true});
    }
    paintSaveFailure();
   }
   field.oninput=saveTheory;paintSaveFailure();label.append(field);page.append(hint,label,warning,retry);
  } else if(book.view==='index'){
   const cases=root.CaseBook,g=cases?.game?.();
   if(cases&&g&&book.ids.length)cases.list(page,{g,found:cityFound(),lang:lang(),onPick:c=>showJournal(c.id,{focus:'page',announce:false}),onBoard:w=>{close();cases.board(w,{onDone:()=>openJournal()});}});
   else if(!book.ids.length)page.append(node('p','cm-book-text',tr(UI.empty)));
   else{
    const list=node('ol','cm-book-contents');
    for(const id of book.ids){
     const li=node('li',''),r=rowOf(id);
     const open=button(tr(r.title),()=>showJournal(id,{focus:'page',announce:false}),'goto',id);
     if(id===book.id)open.setAttribute('aria-current','page');
     if(state.pins.includes(id)){
      const star=node('span','cm-book-index-bookmark','★');star.setAttribute('aria-label',tr(UI.pin));li.append(open,star);
     }else li.append(open);
     list.append(li);
    }
    page.append(list);
   }
  } else if(book.view==='clue'){
   const id=book.id,r=rowOf(id),mine=caseOf(id),actions=node('nav','cm-card-actions cm-book-controls');actions.setAttribute('aria-label',tr(UI.journal));page.dataset.cmClue=id;
   const title=node('h3','',tr((mine||r).title));title.tabIndex=-1;title.id='cm-clue-title';
   panel.setAttribute('aria-labelledby','cm-heading cm-clue-title');
   page.append(title,node('small','cm-book-kicker',tr(names[r.location])||tr(root.CaseBook?.UI.chapter).replace('{n}',String(r.chapter||1))));
   if(mine){const chip=node('small','cb-chip cb-chip-'+mine.status,tr(root.CaseBook.STATUS[mine.status]));chip.dir='auto';page.lastChild.after(chip);if(mine.status==='solved')title.classList.add('cb-struck');}
   const visual=evidenceVisual(id);if(visual)page.append(visual);
   page.append(node('p','cm-book-text',tr(r.note)));
   if(mine?.more)page.append(node('p','cm-book-text',tr(mine.more)));
   if(mine?.proof||mine?.ask)page.append(node('p','cm-book-lead cb-said',tr(mine.status==='solved'?mine.proof:mine.ask)));
   if(closedIds.has(id)&&!mine)page.append(node('p','cm-closed',tr(UI.resume)));
   if(r.next&&r.lead)page.append(node('p','cm-book-lead',tr(r.lead)));
   const pin=button(tr(state.pins.includes(id)?UI.unpin:UI.pin),()=>{
    const saved=save({type:'pin',id,on:!state.pins.includes(id)});
    showJournal(id,{focus:'pin',announce:false,pinFailed:!saved});
   },'pin',id);
   pin.classList.add('cm-book-pin');pin.setAttribute('aria-pressed',String(state.pins.includes(id)));
   const indexButton=button(tr(UI.clueNotes),()=>showJournal(null,{view:'index',focus:'index'}),'tab','index');
   indexButton.classList.add('cm-book-tab');
   actions.append(pin,indexButton);
   if(pinFailed){
    const warning=node('p','cm-book-text',tr(UI.bookmarkStorage));warning.id='cm-bookmark-save-error';warning.setAttribute('role','alert');
    pin.setAttribute('aria-describedby',warning.id);page.append(warning);
   }
   page.append(actions);
  }else page.append(node('p','cm-book-text',tr(UI.empty)));
  panel.append(page);
  if(book.view==='clue'){
   pageFooter(book,page,turn);
  }
  const pageDirection=focus==='page-prev'?'prev':focus==='page-next'?'next':'';
  const target=pageDirection?(panel.querySelector(`[data-cm-page-turn="${pageDirection}"]:not(:disabled)`)||page.querySelector('h3')):focus==='page'?page.querySelector('h3'):focus==='pin'?page.querySelector('[data-cm-pin]'):focus?controls.querySelector(`[data-cm-tab="${focus}"]`):null;
  (target||panel).focus({preventScroll:true});
  if(pinFailed)page.scrollTop=page.scrollHeight;
 }
 function turnPage(turn,focus=''){
  if(panel.hidden||panel.hasAttribute('data-cm-opening')||panel.dataset.cmView!=='clue')return false;
  const book=notebookPages(visibleJournal(),'clue',selectedClue),target=book[turn];
  if(!target)return false;
  showJournal(target,{focus,announce:false,turn});return true;
 }
 function clearSwipe(){
  if(tracking){delete tracking.paper.dataset.cmTurning;tracking.paper.style.removeProperty('--cm-swipe-progress');}
  tracking=null;
 }
 function ownsTouch(target){return !!target.closest('a,input,textarea,select,label,[contenteditable],[data-cm-close],[data-cm-page-turn]');}
 // Swipe over the paper or its inline actions; a substantial horizontal drag
 // cancels activation, but an ordinary pin/contents tap remains a button tap.
 // Leave fields, links and the close button in sole control of their touch.
 panel.addEventListener('touchstart',e=>{
  if(e.touches.length!==1||ownsTouch(e.target)||panel.hasAttribute('data-cm-opening')||panel.dataset.cmView!=='clue'){
   clearSwipe();return;
  }
  const paper=panel.querySelector('.cm-book-page'),book=notebookPages(visibleJournal(),'clue',selectedClue);
  if(!paper||(!book.prev&&!book.next))return;
  const finger=e.touches[0];tracking={id:finger.identifier,x:finger.clientX,y:finger.clientY,paper};
 },{passive:true});
 panel.addEventListener('touchmove',e=>{
  if(!tracking||e.touches.length!==1){clearSwipe();return;}
  const finger=e.touches[0];if(finger.identifier!==tracking.id)return;
  const offset=finger.clientX-tracking.x,dx=Math.abs(offset),dy=Math.abs(finger.clientY-tracking.y);
  if(!tracking.horizontal&&dy>14&&dy>dx){clearSwipe();return;}
  if(dx>14&&dx>dy*1.5){
   tracking.horizontal=true;if(e.cancelable)e.preventDefault();
   const direction=offset<0?'next':'prev',book=notebookPages(visibleJournal(),'clue',selectedClue);
   if(book[direction]){
    tracking.paper.dataset.cmTurning=direction;
    tracking.paper.style.setProperty('--cm-swipe-progress',String(Math.min(1,dx/110)));
    return;
   }
  }
  delete tracking.paper.dataset.cmTurning;tracking.paper.style.removeProperty('--cm-swipe-progress');
 },{passive:false});
 panel.addEventListener('touchcancel',clearSwipe,{passive:true});
 panel.addEventListener('touchend',e=>{
  if(!tracking)return;
  const finger=Array.from(e.changedTouches).find(t=>t.identifier===tracking.id);if(!finger)return;
  const dx=finger.clientX-tracking.x,dy=finger.clientY-tracking.y;clearSwipe();
  if(Math.abs(dx)>=48&&Math.abs(dx)>=1.5*Math.abs(dy)){
   if(e.cancelable)e.preventDefault();
   turnPage(dx<0?'next':'prev');
  }
 },{passive:false});
 panel.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
  if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.target.closest('input,textarea,select,[contenteditable]')){
   if(turnPage(e.key==='ArrowRight'?'next':'prev','page')){e.preventDefault();e.stopPropagation();}return;
  }
  if(e.key!=='Tab')return;
  const list=Array.from(panel.querySelectorAll('button:not([disabled]),textarea'));if(!list.length)return;
  const first=list[0],last=list.at(-1), activeElement=document.activeElement;
  if(e.shiftKey&&activeElement===first){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&activeElement===last){e.preventDefault();first.focus();}
 });
 function unbind(){close();markerSet?.dispose();markerSet=null;pinnedTown=null;locations={};near.hidden=true;}
 function bind(town){
  if(town===pinnedTown)return;
  unbind();pinnedTown=town;
  if(!R.opts.arrivalReplay){
   // Fresh arrival still owns the one-time automatic opening below the
   // first fully presented street frame. Ordinary/resumed city entry restores
   // only the saved evidence, never opens the journal automatically.
   const next=marketStoryClue(R.opts.arrivalStart?state:arrivalStoryClue(state,complete),complete);
   if(next!==state){
    // Only the bag clue announces itself beside the book; a letter restored after a failed write comes back quietly.
    fresh=next.found.find(id=>id!=='father_letter'&&!state.found.includes(id))||null;freshAt=0;
    state=next;pendingStorySave=true;save();
   }
  }
  locations=placeEvidence(town);if(Three)markerSet=exhibits(town,Three,locations);tick();
 }
 function tick(){
  const showable=allowed();
  // A transient storage failure must not leave story evidence visible only
  // in RAM. Retry at a bounded interval, only while the same city is usable.
  if(showable&&pendingStorySave&&Date.now()>=storyRetryAt)save();
  journal.setAttribute('aria-label',tr(UI.journal));journal.title=tr(UI.journal);
  const iconURL=journalArt('icon'),count=String(caseClues().length||visibleJournal().found.reduce((n,id)=>n+Number(!retiredTrail.has(id)),0));if(journalIcon.getAttribute('src')!==iconURL)journalIcon.src=iconURL;if(journalCount.textContent!==count)journalCount.textContent=count;
  const docked=!!root.CaseBook?.active?.(root.CaseBook.game());clueDock?.paint();
  if(showable&&!docked){if(R.d.dataset.cmJournalActive!=='yes')R.d.dataset.cmJournalActive='yes';}
  else if(R.d.dataset.cmJournalActive)delete R.d.dataset.cmJournalActive;
  brand.hidden=!showable;journal.hidden=!showable||docked;journal.disabled=!showable||docked;
  journalWord.textContent=tr(UI.clues);
  if(fresh&&showable&&!docked&&!mode){
   if(!freshAt){freshAt=Date.now();journalNote.textContent=(root.CaseBook?tr(root.CaseBook.UI.gained):'{t}').replace('{t}',tr((caseOf(fresh)||rows[fresh]).title));journalNote.hidden=false;}
   else if(Date.now()-freshAt>5000)fresh=null;
  }
  if(!fresh||!showable||docked||mode)journalNote.hidden=true;
  if(showable&&animatable())coverArt();
  const id=nearest();near.hidden=!id;
  if(id){near.dataset.cmInspect=id;near.textContent='◇ '+tr(rows[id].action);}else delete near.dataset.cmInspect;
  if(markerSet&&R.s)for(const [k,o] of Object.entries(markerSet.groups)){
   const p=locations[k];o.visible=showable&&Math.hypot(R.s.x-p.x,R.s.z-p.z)<24&&active(k);
  }
 }
 return {tick,close,bind,unbind,openArrivalLetter,markOttoVisited,destroy(){unbind();delete R.d.dataset.cmJournalActive;brand.remove();journal.remove();journalNote.remove();clueDock?.destroy();near.remove();panel.remove();},isWaypoint(id,p){return Object.values(locations).some(q=>q.location===id&&Math.hypot(p.x-q.x,p.z-q.z)<.025);},has(id){return state.found.includes(id);},get anchors(){return {...locations};}};
}
// What the city notebook of a profile shows, for the clue book outside the walk: the same rule as cityFound() above.
function storedFound(profile,complete){
 const found=readState(root.localStorage.getItem('gotr.mystery.v2.'+profile)).found;
 return ottoAccess(complete,root.localStorage.getItem('gotr.mystery.otto-visited.v1.'+profile)==='1')?found:found.filter(id=>!trophyTrail.has(id));
}
const api={mount,storedFound,rows,gates,ready,readState,placeEvidence,mergeState,notebookPages,arrivalStoryClue,marketStoryClue};root.CityMystery=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
