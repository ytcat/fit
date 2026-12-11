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
    "gate": "Only after confirmed completed market_robber and Hazel recovered bag; repeatable market revisit interaction, never expose contents in advance.",
    "trigger": "Ask Hazel / inspect medal just seen after her bag is returned. Medal remains with Hazel.",
    "action": {
      "en": "Ask about the medal",
      "he": "לשאול על המדליה",
      "ru": "Спросить о медали"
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
const rows=Object.freeze({...authored,...local});
const gates={photo:'dream_gym_talk',medal:'market_robber',wrap:'docks_fight',angler:'docks_fight'};
const closedIds=new Set(['trophy_end','ticket_end','angler_end']);
const names={bruno:L('Bruno’s gym','המכון של ברונו','Зал Бруно'),otto:L('Otto’s shop','החנות של אוטו','Магазин Отто'),market_stall:L('Market','השוק','Рынок'),docks_quay:L('Quay','הרציף','Причал'),kai_tent:L('Fair exhibition','התצוגה ביריד','Выставка на ярмарке'),bus_stop:L('Bus stop','תחנת האוטובוס','Остановка'),downtown:L('Downtown','מרכז העיר','Центр'),cove:L('Cove','המפרץ','Бухта')};
const UI={
 journal:L('Clue journal','יומן רמזים','Дневник улик'),journalShort:L('Journal','יומן','Дневник'),close:L('Close','סגור','Закрыть'),empty:L('Look for amber evidence stands when walking in the city.','בהליכה בעיר חפשו עמדות ראיה עם סימון ענברי.','Во время прогулки ищите янтарные стойки с уликами.'),map:L('Open map','פתח מפה','Открыть карту'),
 pin:L('Bookmark','סמן להמשך','Закладка'),unpin:L('Remove bookmark','הסר סימון','Убрать закладку'),theory:L('My theory (not evidence)','ההשערה שלי (לא ראיה)','Моя версия (не факт)'),
 evidence:L('Compare the evidence','השוואת הראיות','Сверить улики'),wrong:L('That conclusion is not supported. Try again.','הראיות לא תומכות במסקנה. אפשר לנסות שוב.','Улики не подтверждают вывод. Попробуйте ещё раз.'),
 resume:L('Case closed','החקירה הושלמה','Дело закрыто'),recorded:L('Observation recorded','התצפית נשמרה','Наблюдение записано'),ack:L('Record evidence and close case','לשמור את הראיה ולסגור את התיק','Записать улику и закрыть дело'),
 storage:L('The clue could not be saved on this device.','לא ניתן לשמור את הרמז במכשיר הזה.','Сохранить улику на этом устройстве не удалось.')
};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function readState(raw){
 let v;try{v=JSON.parse(raw);}catch{/* invalid save */}
 const keys=s=>Array.isArray(s)?Array.from(new Set(s.filter(x=>typeof x==='string'&&own(rows,x)))):[];
 const found=keys(v?.found);
 return {found,pins:keys(v?.pins).filter(x=>found.includes(x)),deduced:keys(v?.deduced).filter(x=>x==='trophy_end'&&!found.includes(x)&&rows[x].requires.every(k=>found.includes(k))),theory:typeof v?.theory==='string'?v.theory.slice(0,2000):''};
}
function ready(id, found, complete){
 const r=rows[id];
 return !!(own(rows,id)&&!found.includes(id)&&r.requires.every(k=>found.includes(k))&&(!gates[id]||complete(gates[id])));
}
function mergeState(state,persisted,edit){
 const found=[...new Set([...persisted.found,...state.found])];
 const deduced=[...new Set([...persisted.deduced,...state.deduced])].filter(id=>!found.includes(id));
 let pins=persisted.pins,theory=persisted.theory;
 if(edit?.type==='pin')pins=edit.on?[...new Set([...pins,edit.id])]:pins.filter(id=>id!==edit.id);
 if(edit?.type==='theory')theory=edit.text;
 return {found,pins,deduced,theory};
}
const RADIUS=4.2;
function placeEvidence(town){
 const placed={};
 for(const [id,r] of Object.entries(rows)){
  const a=town.targets[r.location];if(!a)continue;
  const fits=p=>town.grid.allowed(p.x,p.z)&&!town.blocked(p.x,p.z)&&Object.values(placed).every(q=>Math.hypot(p.x-q.x,p.z-q.z)>1.65);
  let p=null;
  for(const d of [7.0,8.5,10,5.1,2.4,0]){
   for(let i=0;i<16;i++){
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
    const t=id==='medal'?mesh(o,dented,bronze,0,.985,0):mesh(o,medal,gold,0,.985,0);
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
function mount({R,tools,lang,navigate,pause,complete,profile,Three}){
 if(!profile)return null;
 const key='gotr.mystery.v2.'+profile;
 let state=readState(null);try{state=readState(root.localStorage.getItem(key));}catch{/* storage unavailable */}
 let mode='',markerSet=null,locations={},pinnedTown=null;
 const tr=v=>typeof v==='string'?v:v?.[lang()]||v?.en||'';
 const node=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(/^(h2|h3|small|p|span|textarea)$/.test(tag))x.dir='auto';if(txt)x.textContent=txt;return x;};
 const button=(txt,fn,attr,val='')=>{const b=node('button','cm-btn',txt);b.type='button';b.dir='auto';b.onclick=fn;if(attr)b.setAttribute('data-cm-'+attr,val);return b;};
 const refresh=()=>{try{
  state=mergeState(state,readState(root.localStorage.getItem(key)));
 }catch{/* keep the mounted journal when storage is unavailable */}};
 const save=edit=>{try{
  const fresh=readState(root.localStorage.getItem(key)),merged=mergeState(state,fresh,edit);
  root.localStorage.setItem(key,JSON.stringify(merged));state=merged;return true;
 }catch{return false;}};
 const allowed=()=>!R.closed&&!R.busy&&!R.lost&&!R.cityMap&&!R.shopOpen&&!R.arcade?.active&&!R.arcade?.busy&&!R.maze?.active&&!R.maze?.pending&&!R.fairChoiceOpen&&!R.pavilionView&&!R.opts.arrivalReplay&&!R.launched;
 const panel=node('section','cm-panel');panel.dataset.cmPanel='';panel.dir='ltr';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','cm-heading');
 const journal=button('',()=>openJournal(),'journal');journal.classList.add('cm-journal');journal.setAttribute('aria-label',tr(UI.journal));journal.dir='ltr';journal.hidden=true;
 const journalIcon=node('span','cm-journal-icon','▤'),journalName=node('span','cm-journal-name',tr(UI.journalShort)),journalCount=node('span','cm-journal-count','0');
 journalIcon.setAttribute('aria-hidden','true');journalCount.setAttribute('aria-hidden','true');journalName.dir='auto';journal.append(journalIcon,journalName,journalCount);tools.append(journal);
 const near=button('',()=>{const id=nearest();if(id)inspect(id);},'inspect');near.classList.add('cm-near');near.hidden=true;R.d.append(near,panel);
 const others=()=>[...R.d.children].filter(x=>x!==panel&&x!==near&&x.tagName!=='STYLE');
 let inertParts=[];
 function show(heading){
  pause();mode='panel';R.mysteryOpen=true;near.hidden=true;
  if(panel.hidden){inertParts=others().map(x=>[x,x.inert]);inertParts.forEach(([x])=>{x.inert=true;});}
  panel.hidden=false;panel.lang=lang();panel.scrollTop=0;
  const top=node('header','cm-header'),h=node('h2','',heading);h.id='cm-heading';top.append(h,button(tr(UI.close),close,'close'));panel.replaceChildren(top);
 }
 function close(){
  if(!mode)return;
  mode='';panel.hidden=true;R.mysteryOpen=false;
  inertParts.forEach(([x,b])=>{x.inert=b;});inertParts=[];
  tick();if(!journal.disabled)journal.focus({preventScroll:true});
 }
 function active(id){return ready(id,state.found,complete);}
 function nearest(){
  if(!allowed()||mode||!R.s)return null;
  let id=null,dist=RADIUS;
  for(const [k,p] of Object.entries(locations)){
   const d=Math.hypot(R.s.x-p.x,R.s.z-p.z);
   if(d<dist&&active(k)){id=k;dist=d;}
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
  panel.append(feedback);panel.querySelector('[data-cm-close]').focus();
 }
 function openJournal(){if(!allowed()||mode)return;refresh();showJournal();}
 function showJournal(highlight){
  show(tr(UI.journal));
  if(highlight){const status=node('p','cm-recorded',tr(UI.recorded));status.role='status';panel.append(status);}
  if(!state.found.length)panel.append(node('p','',tr(UI.empty)));
  const ordered=[...state.found].reverse().sort((a,b)=>Number(b===highlight)-Number(a===highlight)||Number(state.pins.includes(b))-Number(state.pins.includes(a)));
  for(const id of ordered){
   const r=rows[id], a=node('article','cm-card'), actions=node('div','cm-card-actions');a.dataset.cmClue=id;
   a.append(node('h3','',tr(r.title)),node('small','',tr(names[r.location])),node('p','',tr(r.note)));
   if(closedIds.has(id))a.append(node('p','cm-closed',tr(UI.resume)));
   if(r.next&&R.town?.targets[r.next]){
    if(r.lead)a.append(node('p','',tr(r.lead)));
    actions.append(button(tr(UI.map)+' · '+tr(names[r.next]),()=>{
     const next=Object.entries(rows).find(([,x])=>x.location===r.next&&x.requires.includes(id));
     const p=next&&locations[next[0]];close();navigate(r.next,p);
    },'map',r.next));
   }
   actions.append(button(tr(state.pins.includes(id)?UI.unpin:UI.pin),()=>{
    save({type:'pin',id,on:!state.pins.includes(id)});showJournal(highlight);
    panel.querySelector('[data-cm-clue="'+id+'"] [data-cm-pin]')?.focus({preventScroll:true});
   },'pin',id));a.append(actions);panel.append(a);
  }
  const label=node('label','cm-theory');label.append(node('span','cm-theory-label',tr(UI.theory)));const field=node('textarea');field.rows=2;field.maxLength=2000;field.value=state.theory;
  field.oninput=()=>{save({type:'theory',text:field.value});};label.append(field);panel.append(label);panel.querySelector('[data-cm-close]').focus({preventScroll:true});
 }
 panel.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
  if(e.key!=='Tab')return;
  const list=Array.from(panel.querySelectorAll('button:not([disabled]),textarea'));if(!list.length)return;
  const first=list[0],last=list.at(-1), activeElement=document.activeElement;
  if(e.shiftKey&&activeElement===first){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&activeElement===last){e.preventDefault();first.focus();}
 });
 function unbind(){close();markerSet?.dispose();markerSet=null;pinnedTown=null;locations={};near.hidden=true;}
 function bind(town){if(town===pinnedTown)return;unbind();pinnedTown=town;locations=placeEvidence(town);if(Three)markerSet=exhibits(town,Three,locations);tick();}
 function tick(){
  const showable=allowed();
  journal.setAttribute('aria-label',tr(UI.journal));journal.title=tr(UI.journal);
  const label=tr(UI.journalShort),count=String(state.found.length);if(journalName.textContent!==label)journalName.textContent=label;if(journalCount.textContent!==count)journalCount.textContent=count;
  journal.hidden=!showable;journal.disabled=!showable;
  const id=nearest();near.hidden=!id;
  if(id){near.dataset.cmInspect=id;near.textContent='◇ '+tr(rows[id].action);}else delete near.dataset.cmInspect;
  if(markerSet&&R.s)for(const [k,o] of Object.entries(markerSet.groups)){
   const p=locations[k];o.visible=showable&&Math.hypot(R.s.x-p.x,R.s.z-p.z)<24&&active(k);
  }
 }
 return {tick,close,bind,unbind,destroy(){unbind();journal.remove();near.remove();panel.remove();},isWaypoint(id,p){return Object.values(locations).some(q=>q.location===id&&Math.hypot(p.x-q.x,p.z-q.z)<.025);},has(id){return state.found.includes(id);},get anchors(){return {...locations};}};
}
const api={mount,rows,gates,ready,readState,placeEvidence,mergeState};root.CityMystery=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
