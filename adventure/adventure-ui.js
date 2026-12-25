/* Adventure tab, slice A (GOTR-0008, GOTR-0044): the Gloryland 3D map inside the game dialog.
 * Tap a pin -> the camera flies there -> a place card (chapter, coach, boss and entry level) with
 * buttons that open the matching existing activity. The map script is loaded and built only when the
 * tab opens, and everything (renderer, GPU memory, listeners) is released when the dialog closes. */
(() => {
  const MAP_SRC = './adventure/gloryland-map.js?v=20261225X1';
  const L = (en, he, ru) => ({ en, he, ru });
  const copy = {
    en: { loading: 'Building Gloryland…', failed: 'The map could not start on this device.', chapter: 'Chapter', side: 'Side zone', place: 'Chapter 4 place', coach: 'Coach', boss: 'Boss', entry: 'entry level', soon: 'Missions are coming next. For now everything is open: train or fight here freely.', sideSoon: 'Side missions come later. You can still fight a free bout.', train: 'Train', fight: 'Fight', day: 'Day', night: 'Night', all: 'Whole city', hint: 'Tap a place to travel there.', close: 'Back to map', more: 'Details', sq: 'Side quest', sqNote: 'Optional bonus zone' },
    he: { loading: 'בונים את גלורילנד…', failed: 'לא ניתן להפעיל את המפה במכשיר הזה.', chapter: 'פרק', side: 'אזור צדדי', place: 'מקום בפרק 4', coach: 'מאמן', boss: 'בוס', entry: 'רמת כניסה', soon: 'המשימות מגיעות בהמשך. בינתיים הכל פתוח: אפשר להתאמן או להתאגרף כאן בחופשיות.', sideSoon: 'משימות צדדיות יגיעו בהמשך. אפשר כבר עכשיו לקרב חופשי.', train: 'אימון', fight: 'קרב', day: 'יום', night: 'לילה', all: 'כל העיר', hint: 'הקישו על מקום כדי לנסוע אליו.', close: 'חזרה למפה', more: 'פרטים', sq: 'משימת צד', sqNote: 'אזור בונוס אופציונלי' },
    ru: { loading: 'Строим Глориленд…', failed: 'Карта не запускается на этом устройстве.', chapter: 'Глава', side: 'Побочная зона', place: 'Место главы 4', coach: 'Тренер', boss: 'Босс', entry: 'уровень входа', soon: 'Задания появятся следующими. Пока всё открыто: тренируйтесь или деритесь здесь свободно.', sideSoon: 'Побочные задания появятся позже. Свободный бой доступен уже сейчас.', train: 'Тренировка', fight: 'Бой', day: 'День', night: 'Ночь', all: 'Весь город', hint: 'Нажмите на место, чтобы отправиться туда.', close: 'Назад к карте', more: 'Подробнее', sq: 'Побочное задание', sqNote: 'Необязательная бонус-зона' }
  };
  // Content from the approved design (docs/adventure/gloryland-design.html). Bosses are not built yet.
  const PLACES = {
    oldtown: { name: L('Old Town', 'העיר העתיקה', 'Старый город'), sub: L('Home Gym · morning', 'אולם הבית · בוקר', 'Домашний зал · утро'), coach: L('Coach Bruno, bear · basics and guard', 'המאמן ברונו, דוב · יסודות ושמירה', 'Тренер Бруно, медведь · основы и защита'), boss: L('Brick, bulldog gym champion', 'בריק, בולדוג, אלוף האולם', 'Брик, бульдог, чемпион зала'), level: 5, train: 'default' },
    market: { name: L('Market Row', 'שדרת השוק', 'Рыночный ряд'), sub: L('Street fights · evening', 'קרבות רחוב · ערב', 'Уличные бои · вечер'), coach: L('Vix, fox · footwork and slipping', 'ויקס, שועלה · עבודת רגליים והתחמקויות', 'Викс, лиса · работа ног и уклоны'), boss: L('King Hyena, leader of the crew', 'מלך הצבועים, ראש החבורה', 'Король Гиен, главарь банды'), level: 12, arenas: ['street'] },
    docks: { name: L('The Docks', 'הנמל', 'Доки'), sub: L('The Basement · Dockside Hangar · night', 'המרתף · האנגר הנמל · לילה', 'Подвал · Портовый ангар · ночь'), coach: L('Tusk, retired walrus brawler · power punching', 'טאסק, סוס ים מתאגרף בדימוס · אגרופי עוצמה', 'Таск, морж-боец на пенсии · сильные удары'), boss: L('The Iron Bull', 'השור מברזל', 'Железный Бык'), level: 20, arenas: ['underground', 'docks'] },
    downtown: { name: L('Downtown', 'מרכז העיר', 'Центр'), sub: L('Boxing Club · City Sports Hall', 'מועדון האגרוף · היכל הספורט העירוני', 'Боксёрский клуб · Городской спортзал'), coach: L('Kip, kangaroo · technique and combos', 'קיפ, קנגורו · טכניקה ושילובים', 'Кип, кенгуру · техника и комбинации'), boss: L('Onyx, panther city champion', 'אוניקס, פנתר אלוף העיר', 'Оникс, пантера, чемпион города'), level: 30, arenas: ['boxing_club', 'regional'] },
    neon: { name: L('Neon Strip', 'רצועת הניאון', 'Неоновая набережная'), sub: L('Beach nightlife', 'חיי לילה על החוף', 'Ночная жизнь на пляже'), chapterOf: 4, arenas: ['neon_strip'] },
    dome: { name: L('Harbor Dome', 'כיפת הנמל', 'Купол гавани'), sub: L('In the bay', 'במפרץ', 'В бухте'), chapterOf: 4, arenas: ['harbor_dome'] },
    hill: { name: L('Glory Hill', 'גבעת התהילה', 'Холм славы'), sub: L('Championship Arena · stadium lights', 'זירת האליפות · אורות האצטדיון', 'Арена чемпионата · огни стадиона'), coach: L('Tembo, elephant · ring strategy', 'טמבו, פיל · אסטרטגיה בזירה', 'Тембо, слон · тактика ринга'), boss: L('Blaze, tiger world champion', 'בלייז, נמר אלוף העולם', 'Блейз, тигр, чемпион мира'), level: 40, arenas: ['championship'] },
    tech: { name: L('Tech Pier', 'מזח הטכנולוגיה', 'Технопирс'), sub: L('Sparring robots and gadget gloves', 'רובוטים לספרינג וכפפות גאדג׳טים', 'Роботы для спарринга и гаджет-перчатки'), side: true, arenas: ['default'] },
    fair: { name: L('Midnight Fairground', 'יריד חצות', 'Полуночная ярмарка'), sub: L('Spooky fights after dark', 'קרבות מפחידים אחרי החשכה', 'Жуткие бои после заката'), side: true, arenas: ['default'] },
    cove: { name: L('Pirate Cove', 'מפרץ הפיראטים', 'Пиратская бухта'), sub: L('A fight on a rocking deck', 'קרב על סיפון מתנדנד', 'Бой на качающейся палубе'), side: true, arenas: ['default'] },
    fort: { name: L('Old Fort', 'המבצר העתיק', 'Старый форт'), sub: L('Armour, a dragon mascot, jousting footwork', 'שריון, קמע דרקון ועבודת רגליים של אבירים', 'Доспехи, дракон-талисман, рыцарская работа ног'), side: true, arenas: ['default'] }
  };
  let loader = null, venueEntryPending = false;
  function loadMap() {
    if (window.GlorylandMap) return Promise.resolve();
    if (loader) return loader;
    loader = new Promise((resolve, reject) => {
      const s = document.createElement('script'), fail = () => { clearTimeout(timer); loader = null; s.onload = s.onerror = null; reject(Error('map script')); }, timer = setTimeout(fail, 15000); // a request that never answers: say so, and let the next opening ask again
      s.src = MAP_SRC; s.onload = () => { clearTimeout(timer); resolve(); }; s.onerror = fail; document.head.append(s);
    });
    return loader;
  }
  const VIEW = { yaw: .24, pitch: .9 };
  const PIN_MARK={
    otto:'M3 9h18l-2-5H5z M4 9v11h16V9 M9 20v-6h6v6',
    bruno:'M8 17c-1.1-.6-2.2-1.5-3-2.7l-1.3-2c-.9-1.4-.5-3 .6-3.7 1.1-.7 2.3-.3 3.1.8l.7 1V8a5 5 0 0 1 5-5h2.5A5.4 5.4 0 0 1 21 8.4v3.4c0 2.1-1.2 3.6-3 5.2v4H8z M8 17h10 M8.1 10.4l1.1 2.1',
    market:'M3 11h18l-2.4 8H5.4z M7 11l3-6m7 6-3-6 M9.5 14v2.5m5-2.5v2.5',
    fair:'M12 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M12 3v14M5 10h14M12 10l-6 11m6-11 6 11M4 21h16',
    docks:'M12 7v14m-4-10h8 M4 12v3a8 6 0 0 0 16 0v-3 M4 12l-2 2m18-2 2 2 M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    downtown:'M3 21V10h6V4h6v8h6v9z M6 14v2m6-8v2m0 4v2m6-1v2',
    neon:'M13 2 5 13h6l-1 9 9-12h-6z',
    dome:'M3 18h18 M5 18v-3a7 7 0 0 1 14 0v3 M12 8V3m0 0h5l-1.4 1.5L17 6h-5 M7 21h10',
    hill:'M3 20 9 9l4 5 2-3 6 9z M9 9V3m0 0h7l-2 2 2 2H9',
    tech:'M6 6h12v12H6z M9 9h6v6H9z M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3',
    cove:'M4 16h16l-2 4H6z M12 4v12 M12 4l6 9h-6m-2 0H6l4-6z',
    fort:'M4 21V5h4v4h3V5h3v4h3V5h3v16z M10 21v-5a2 2 0 0 1 4 0v5'
  };
  const makeIcon=id=>{
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),shape=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    shape.setAttribute('d',PIN_MARK[id]||PIN_MARK.downtown);
    svg.append(shape);return svg;
  };
  const PIN_COLORS = {
    bruno: ['#632c30','#fff2ed'], otto: ['#4f381c','#fff1c8'], market: ['#194c37','#eaffdd'],
    docks: ['#16436c','#e4f6ff'], dome: ['#16436c','#e4f6ff'], cove: ['#16436c','#e4f6ff'],
    fair: ['#4d2c64','#fcf0ff'], neon: ['#4d2c64','#fcf0ff'], hill: ['#4a3c31','#fff2dc'], fort: ['#4a3c31','#fff2dc']
  };
  const PIN_ART = 28, PIN_TILE = 36;
  function pinTexture(id, active) {
    const art = document.createElement('canvas'); art.width = art.height = 144;
    const c = art.getContext('2d'), [background, ink] = active ? ['#b0e7d7','#142b33'] : (PIN_COLORS[id] || ['#172c3a','#effbf7']);
    c.scale(4,4);
    const mid=PIN_TILE/2;
    c.fillStyle=background;
    c.shadowColor=active?'#142b3388':'#0d182655'; c.shadowOffsetY=4; c.shadowBlur=active?14:9;
    c.globalAlpha=active?1:.6;
    c.beginPath();c.arc(mid,mid,PIN_ART/2,0,Math.PI*2);c.fill();
    c.shadowBlur=c.shadowOffsetY=0;c.globalAlpha=1;
    c.translate(mid-9,mid-9);c.scale(.75,.75);
    c.strokeStyle=ink;c.lineWidth=2.2;c.lineCap='round';c.lineJoin='round';
    c.stroke(new Path2D(PIN_MARK[id]||PIN_MARK.downtown));
    const tex = new THREE.CanvasTexture(art);tex.encoding=THREE.sRGBEncoding;
    tex.generateMipmaps=false;tex.minFilter=THREE.LinearFilter;
    return tex;
  }
  function render(ctx) {
    const { modal, store, app, el, button, change, notify, startFight, startTraining, navigation } = ctx;
    const lang = copy[app.lang] ? app.lang : 'en', w = copy[lang], T = o => o ? (o[lang] || o.en) : '';
    const venueName = id => window.GameVenues?.catalog?.find(v => v.id === id)?.names?.[lang] || id;
    const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // Navigation keeps the street renderer alive underneath. Safari does not
    // expose deviceMemory, so budget this second framebuffer by input type,
    // not by the presence of a Chromium-only hint. Keep the exact same model.
    const handheld = !!navigation && !!window.matchMedia?.('(pointer: coarse)').matches;
    modal.classList.add('adv-dialog');
    let routing=!!navigation, startingWalk=false, previewRoute=null, selectedMission=null, previewError=false, userPinPreview=false;
    const stage = el('div', 'adv-stage'), status = el('p', 'adv-status', w.loading), pinsEl = el('div', 'adv-pins'), card = el('section', 'adv-card');
    card.hidden = true; card.setAttribute('aria-live', 'polite');
    let cardObserver=null;
    const tools = el('div', 'adv-tools'), seg = el('div', 'adv-seg'), dayB = button(w.day, () => setTime('day'), 'adv-seg-b'), nightB = button(w.night, () => setTime('night'), 'adv-seg-b'), allB = button(w.all, () => { card.hidden = true; setRouting(!!window.FreeWalkNav); fly(home()); }, 'adv-chip');
    if(!navigation){seg.append(dayB, nightB);tools.append(seg,allB);}
    // GOTR-0118: free walk across the whole town, any time (resumes where the player last walked)
    const navWords=L({route:'Route',next:'Next mission',you:'You',tap:'Tap a place or street to plan a walk'}, {route:'מסלול',next:'המשימה הבאה',you:'אתה כאן',tap:'בחרו מקום או רחוב כדי לתכנן הליכה'}, {route:'Маршрут',next:'Следующее задание',you:'Вы здесь',tap:'Нажмите на место или улицу'});
    const nav=navWords[lang], marker=el('span','adv-player-spot',nav.you), routeHint=el('span','adv-route-hint',nav.tap);
    marker.setAttribute('aria-label',nav.you);marker.hidden=routeHint.hidden=true;
    const FWC = window.FreeWalkCore, walkB = window.FreeWalk && FWC ? button(FWC.text(lang, 'entry'), () => window.FreeWalk.open({ start: 'resume' }), 'adv-chip adv-walk') : null;
    if (walkB && !navigation) { walkB.title = FWC.text(lang, 'freeWalkHint'); tools.append(walkB); }
    const routeB=button(nav.route,()=>setRouting(!routing),'adv-chip adv-route-tool');
    routeB.setAttribute('aria-pressed','false');
    if(!navigation&&window.FreeWalk&&window.FreeWalkNav){
      tools.append(routeB);
      if(window.FreeWalk.storyDestination?.())tools.append(button(nav.next,()=>routeFrom({story:true}),'adv-chip adv-next-mission'));
    }
    const N=window.FreeWalkNav,label=key=>N.text(lang,key);
    // Selecting Next may reveal Go under the same finger. Safari/Chromium
    // can retarget the compatibility click after the footer reflows. Share the
    // touch receipt across controls, not just the original touched button.
    let navTouchEcho=null;
    const rememberNavTouch=ev=>{navTouchEcho={x:ev.clientX,y:ev.clientY};};
    const isNavEcho=ev=>navTouchEcho&&ev&&(ev.detail||ev.pointerType==='touch')&&Math.hypot(ev.clientX-navTouchEcho.x,ev.clientY-navTouchEcho.y)<6;
    const navButton=(text,act,cls,clickOnly=false)=>{
      let down=null, armedClick=0;
      const b=button(text,ev=>{
        // Buttons that close the map require their own pointerdown, or a
        // keyboard / assistive click. A compatibility click left over from a
        // moving mission pin must never activate a newly displayed action.
        const realClick=!clickOnly || (!ev.detail&&!ev.pointerType) || (armedClick>0&&performance.now()-armedClick<1600);
        armedClick=0;
        if(realClick&&!b.disabled&&!isNavEcho(ev))act();
      },cls);
      if(clickOnly){
        b.addEventListener('pointerdown',ev=>{if(ev.isPrimary&&ev.button===0&&!b.disabled)armedClick=performance.now();});
        b.addEventListener('pointercancel',()=>{armedClick=0;});
        return b;
      }
      // A touch after dragging/capturing the map may deliver pointer events
      // without a compatibility click. Handle one true tap, not both events.
      b.addEventListener('pointerdown',ev=>{navTouchEcho=null;if(ev.pointerType==='touch'&&!b.disabled)down={id:ev.pointerId,x:ev.clientX,y:ev.clientY};});
      b.addEventListener('pointercancel',ev=>{if(ev.pointerId===down?.id)down=null;});
      b.addEventListener('pointerup',ev=>{
        if(ev.pointerId!==down?.id)return;
        const p=down,r=b.getBoundingClientRect();down=null;
        rememberNavTouch(ev);
        if(!b.disabled&&Math.hypot(ev.clientX-p.x,ev.clientY-p.y)<9&&ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom)act();
      });
      return b;
    };
    const navTools=el('div','adv-live-nav'),caption=el('p','adv-live-caption');
    const go=navButton(navigation?label('go'):'',()=>previewRoute&&navigation?.go(previewRoute),'adv-chip adv-live-go',true);
    const next=navButton(navigation?label('next'):'',()=>{const p=navigation?.nextMission();if(p)routeFrom({story:true});},'adv-chip adv-live-next');
    const direct=navButton(navigation?label('direct'):'',()=>{if(selectedMission)navigation?.direct?.(selectedMission);},'adv-chip adv-live-direct',true);
    const jump=navButton(navigation?label('jump'):'',()=>{if(previewRoute)navigation?.jump?.(previewRoute);},'adv-chip adv-live-jump',true);
    const back=navButton(navigation?label('close'):'',()=>navigation?.close(),'adv-chip adv-live-back',true);
    const stamp=(b,key,art,legend='')=>{
      const name=label(key);b.setAttribute('aria-label',name);b.title=name;
      b.innerHTML='<span class="adv-atlas-medal" aria-hidden="true"><svg viewBox="0 0 24 24">'+art+'</svg></span>';
      if(legend)b.append(el('span','adv-atlas-legend',legend));
    };
    const zoom=(factor,sign,key)=>{
      const b=navButton(sign,()=>{if(!camera||lost)return;goal=null;cam.dist*=factor;clamp();apply();},'adv-chip adv-map-zoom');
      b.setAttribute('aria-label',label(key));return b;
    };
    const actions=el('div','adv-live-actions');
    if(navigation){
      stamp(back,'close','<path d="m14 5-7 7 7 7M7 12h13"/>');
      stamp(next,'next','<path d="M12 2.5 14.6 9.4 21.5 12 14.6 14.6 12 21.5 9.4 14.6 2.5 12 9.4 9.4Z"/><circle cx="12" cy="12" r="1.5"/>');
      stamp(go,'go','<path d="M4 11.3 20 4l-6.6 16-2.2-7z"/><path d="m11.2 13 5.5-5.7"/>',label('go'));
      stamp(jump,'jump','<path d="M14 2.8 6 13h5l-1 8.2L18 11h-5z"/>',L('Jump','קפיצה','Прыжок')[lang]);
      stamp(direct,'direct','<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',label('direct'));
      stage.dataset.routing='on';
      caption.setAttribute('role','status');go.disabled=go.hidden=direct.disabled=direct.hidden=jump.disabled=jump.hidden=true;
      next.hidden=!navigation.nextMission();
      tools.append(zoom(.80,'+','more'),zoom(1.25,'−','less'));
      actions.append(go);if(navigation.jump)actions.append(jump);if(navigation.direct)actions.append(direct);
      navTools.append(caption,actions,next,back);
    }
    stage.append(status,pinsEl,marker,routeHint,tools);
    if(!navigation)window.CaseBook?.dock?.(stage,{place:'map',show:()=>!stage.querySelector('.sf-beat')}); // over the street map the walk's own button stays
    if(navigation)stage.append(navTools);
    function setRouting(on){
      routing=on;stage.dataset.routing=on?'on':'off';routeB.setAttribute('aria-pressed',String(on));routeHint.hidden=!on;
      if(on)card.hidden=true;dirty=pinsDirty=true;
    }
    async function routeFrom(p){
      if(!alive)return;
      if(navigation){
        const point=p.story?navigation.nextMission():p.id?navigation.target(p.id):p;
        if(p.id&&!p.story&&!previewRoute?.story&&previewRoute?.id===p.id){
          previewRoute=null;selectedMission=null;previewError=false;repaintNavigation();drawPreview(false);return;
        }
        pickRoute(point,p.id||point?.id||null,p.story?point?.step:null);return;
      }
      if(startingWalk||!window.FreeWalk)return;
      startingWalk=true;routeB.disabled=true;
      try{await window.FreeWalk.open({start:'resume',navigation:p});}
      finally{startingWalk=false;if(alive)routeB.disabled=false;}
    }
    function savedPlayer(){
      try{
        const id=store.current()?.id, saved=id&&FWC&&JSON.parse(localStorage.getItem(FWC.saveKey(id))||'null');
        return saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.z)?saved:null;
      }catch{return null;}
    }
    const playerAt=navigation?.player||savedPlayer();

    if(navigation)modal.append(stage);else modal.append(stage, card, el('p', 'adv-hint', w.hint));
    let alive = true, renderer = null, scene = null, camera = null, map = null, raf = 0, goal = null, time = store.game()?.adventureTime === 'night' ? 'night' : 'day', last = 0, dirty = true, idleAt = performance.now();
    const cam = { x: 0, z: 0, dist: 280, ...VIEW };
    let pinsDirty=true, shadowsDirty=true, lastShadow=-Infinity, lost=false, boxW=0, boxH=0, boxRatio=0;
    const disposeMap=()=>{if(!map)return;map.sun?.shadow?.dispose?.();map.dispose();map=null;};
    const portrait = () => stage.clientWidth / Math.max(1, stage.clientHeight) < .9;
    const home = () => {
      if(routing&&!navigation){
        const b=map?.bounds||{x0:-108,x1:108,z0:-74,z1:66},aspect=stage.clientWidth/Math.max(1,stage.clientHeight);
        const span=Math.max((b.x1-b.x0)/Math.max(.42,aspect),b.z1-b.z0);
        return {x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,dist:Math.max(282,span/.52)};
      }
      // Frame the actual major story destinations on the single live map.
      // Width, not an arbitrary world-space zoom, is the limit on narrow phones.
      if(navigation&&portrait()){
        const scale=navigation.scale||3, locations=['bruno','otto','docks'].map(id=>navigation.target(id)).filter(Boolean);
        if(locations.length>1){
          const sx=locations.map(p=>p.x/scale),sz=locations.map(p=>p.z/scale);
          const x=(Math.min(...sx)+Math.max(...sx))/2,z=(Math.min(...sz)+Math.max(...sz))/2;
          const sy=Math.sin(VIEW.yaw),cy=Math.cos(VIEW.yaw),sp=Math.sin(VIEW.pitch),cp=Math.cos(VIEW.pitch);
          const t=Math.tan(30*Math.PI/360),ratio=stage.clientWidth/Math.max(1,stage.clientHeight);
          const h=Math.max(.13,ratio)*t*.78,v=t*.69;
          let dist=300;
          for(let i=0;i<sx.length;i++){
            const dx=sx[i]-x,dz=sz[i]-z,along=dx*sy+dz*cy,side=dx*cy-dz*sy;
            dist=Math.max(dist,along*cp+Math.abs(side)/h,along*cp+Math.abs(along*sp)/v);
          }
          return{x,z,dist:Math.min(1020,dist)};
        }
      }
      return portrait() ? { x: 34, z: -14, dist: 250 } : { x: -2, z: 12, dist: 282 };
    };
    function cleanup() {
      if(!alive)return;
      alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); stage.__ro?.disconnect();
      cardObserver?.disconnect();cardObserver=null;
      routeTimers.forEach(clearTimeout);routeTimers=[];clearRoute3d();
      destinationArt?.dispose();destinationArt=null;destinationArtReady=false;
      ptrs.clear();clearPinGraphics();disposeMap();
      if (renderer) { renderer.domElement.removeEventListener('webglcontextlost',contextLost); renderer.domElement.removeEventListener('webglcontextrestored',contextRestored); renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove(); } renderer = null; scene = null;
    }
    modal.adventureCleanup = cleanup;
    function apply() {
      if (!camera) return; idleAt = performance.now();
      const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      camera.position.set(cam.x + Math.sin(cam.yaw) * cp * cam.dist, sp * cam.dist, cam.z + Math.cos(cam.yaw) * cp * cam.dist); camera.lookAt(cam.x, 0, cam.z);
      if (map&&scene.fog) { scene.fog.near = cam.dist * .85; scene.fog.far = cam.dist * 2.6 + 120; }
      dirty = pinsDirty = shadowsDirty = true;
    }
    function clamp() { cam.dist = Math.min(routing ? 1020 : 330, Math.max(34, cam.dist)); if (map) { const b = map.bounds; cam.x = Math.min(b.x1, Math.max(b.x0, cam.x)); cam.z = Math.min(b.z1, Math.max(b.z0, cam.z)); } }
    function fly(f) { if (!f) return; if (reduced) { Object.assign(cam, { x: f.x, z: f.z, dist: f.dist }); clamp(); apply(); } else goal = { ...f, t: 0, from: { x: cam.x, z: cam.z, dist: cam.dist } }; }
    function resize() {
      if (!renderer||lost) return;
      const W=stage.clientWidth,H=stage.clientHeight;
      if(!W||!H)return;
      navigationCssHeight.value=H;
      const ratio=Math.min(window.devicePixelRatio||1,handheld?1.25:1.75,handheld?Math.sqrt(640000/(W*H)):Infinity);
      if(ratio!==boxRatio){renderer.setPixelRatio(ratio);boxRatio=ratio;}
      if(W===boxW&&H===boxH)return;
      renderer.setSize(W,H,false);boxW=W;boxH=H;
      camera.aspect=W/H;camera.updateProjectionMatrix();for(const p of pins)if(p.tag)p.tag._w=0;apply();
    }
    let pins = [];
    // Navigation pins are drawn in the same framebuffer as the city. Safari
    // may present WebGL and DOM compositing layers from different frames during
    // a fast drag. DOM buttons stay over their world anchors for input/a11y.
    const bakedPins = !!navigation && !!THREE.Sprite && typeof Path2D === 'function';
    function clearPinGraphics(){
      for(const {sprite,off,on} of pins)if(sprite){
        scene?.remove(sprite);sprite.material.dispose();off.dispose();on.dispose();
      }
    }

    const CHAPTER_PIN = { 1: 'oldtown', 2: 'market', 3: 'docks', 4: 'downtown', 5: 'hill' };
    const P = () => window.AdventureProgress, game = () => store.game();
    // Side zones appear (and pulse) once their chapter is reached; the next chapter pin glows after a boss win.
    function pinState(p) {
      const g = game(), A = P(); if (!g || !A) return '';
      const z = A.sideZones.find(q => q.id === p.id); if (z) return A.chapterOpen(g, z.chapter, false) ? ' adv-pulse' : ' adv-hidden';
      const n = +Object.keys(CHAPTER_PIN).find(k => CHAPTER_PIN[k] === p.id) || 0, prev = n > 1 && A.chapterOpen(g, n, false) && A.bossWon(g, A.chapters[n - 2].boss);
      return prev && !A.bossWon(g, A.chapters[n - 1].boss) ? ' adv-nextpin' : '';
    }
    // Route dots from one chapter pin to the next (player moving 1 -> 2), then the next pin is highlighted.
    const flagKey = n => 'gotr.adv.route.' + n;
    const flag = (n, set) => { try { if (set) localStorage.setItem(flagKey(n), '1'); return localStorage.getItem(flagKey(n)) === '1'; } catch { return false; } };
    // Evenly spaced points along a polyline.
    function along(pts, count) {
      const seg = [0]; for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const total = seg[seg.length - 1], out = [];
      for (let k = 1; k <= count; k++) { const d = total * k / (count + 1); let i = 1; while (i < seg.length - 1 && seg[i] < d) i++; const f = (d - seg[i - 1]) / ((seg[i] - seg[i - 1]) || 1); out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i][1] + (pts[i][1] - pts[i - 1][1]) * f]); }
      return out;
    }
    let routeTimers = [], routeGroup = null, routeMarks = [], focusPending = false;
    const navigationCssHeight={value:1};
    let destinationArt=null,destinationArtReady=false,routeEndPin=null;
    function sizeRouteEndPin(){
      if(!routeEndPin||!camera)return;
      const size=2*37/(Math.max(1,stage.clientHeight)*camera.projectionMatrix.elements[5]);
      routeEndPin.scale.set(size,size,1);
    }
    function markLiveDestination(end,heightAt,scale,group){
      if(!navigation||!THREE.Sprite)return null;
      if(!destinationArt){
        destinationArt=new THREE.TextureLoader().load('assets/ui/route-destination.webp',()=>{
          if(!alive)return;
          destinationArtReady=true;
          if(routeEndPin?.userData.routeRevealed)routeEndPin.visible=true;
          dirty=true;
        });
        destinationArt.encoding=THREE.sRGBEncoding;
        destinationArt.generateMipmaps=false;destinationArt.minFilter=THREE.LinearFilter;
      }
      const mat=new THREE.SpriteMaterial({map:destinationArt,transparent:true,depthTest:false,depthWrite:false,
        toneMapped:false,fog:false,sizeAttenuation:false});
      const pin=new THREE.Sprite(mat),height=heightAt?.(end.x,end.z);
      pin.name='Navigation destination marker';
      pin.position.set(end.x/scale,(Number.isFinite(height)?height/scale:map.layout.blockY)+.087,end.z/scale);
      // The art's pointed tip is the exact walkable endpoint, not the
      // requested location if the street planner had to snap it.
      pin.center.set(.5,.086);pin.renderOrder=1003;pin.visible=reduced&&destinationArtReady;
      pin.userData.routeRevealed=reduced;
      pin.userData.routeTarget={x:end.x,z:end.z};pin.userData.routeScale=scale;
      group.add(pin);routeEndPin=pin;sizeRouteEndPin();return pin;
    }
    function readableGroundDots(material){
      material.onBeforeCompile=shader=>{
        shader.uniforms.navigationCssHeight=navigationCssHeight;
        shader.vertexShader='uniform float navigationCssHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          #ifdef USE_INSTANCING
            // Keep them on the street. A roughly 9 CSS-pixel fill before
            // foreshortening remains visible against pale paving on phones.
            float depth=max(1.,-(modelViewMatrix*instanceMatrix[3]).z);
            float gain=clamp(18.0*depth/(.50*max(1.,navigationCssHeight)*projectionMatrix[1][1]),1.,3.8);
            transformed.xz*=gain;
          #endif
        `);
      };
      material.customProgramCacheKey=()=> 'navigation-ground-dot-viewport-v2';
      return material;
    }
    // Route markers are real 3D discs on the road (depth-tested: buildings hide them), blue with a dark rim, appearing one by one.
    function clearRoute3d() {
      if(routeGroup){
        scene?.remove(routeGroup);
        const owned=new Set();
        routeGroup.traverse(o=>{
          // Three retains an InstancedMesh's instance attributes until the
          // mesh itself is disposed, not just its geometry and material.
          if(o.isInstancedMesh)o.dispose?.();
          if(o.geometry)owned.add(o.geometry);
          if(o.material)owned.add(o.material);
        });
        for(const item of owned)item.dispose?.();
      }
      routeGroup=null;routeEndPin=null;routeMarks=[];
    }
    function pickRoute(point,id,step) {
      selectedMission=point&&step?{id,step}:null;
      const found=point&&navigation?.preview(point);
      previewRoute=found?{...found,id,story:!!step,step,requested:{x:point.x,z:point.z}}:null;
      previewError=!previewRoute;focusPending=!!previewRoute&&!map;repaintNavigation();drawPreview(true);
    }
    function repaintNavigation(){
      if(!navigation)return;
      const mission=navigation.nextMission();
      const current=!!mission&&selectedMission?.id===mission.id&&selectedMission?.step===mission.step;
      next.hidden=!mission;next.setAttribute('aria-pressed',String(current));
      direct.hidden=direct.disabled=!navigation.direct||!current;
      if(navigation.jump){
        jump.hidden=jump.disabled=!previewRoute||!navigation.canJump?.(previewRoute);
      }
      const name=previewRoute?N.title(previewRoute.id,lang,navigation.label):'';
      caption.textContent=previewError?label('no'):previewRoute?name+' · '+navigation.metres(Math.round(previewRoute.distance))+(previewRoute.snapped?' · '+label('closeBy'):''):label('tap');
      actions.hidden=!previewRoute;caption.classList.toggle('adv-atlas-callout',!!previewRoute||previewError);
      go.hidden=go.disabled=!previewRoute;go.dataset.dots=String(previewRoute?.points?.length||0);
      for(const pin of pins)if(pin.icon){
        const selected=previewRoute?.id===pin.p.id;
        pin.el.setAttribute('aria-pressed',String(selected));
        if(pin.sprite){pin.sprite.material.map=selected?pin.on:pin.off;pin.sprite.renderOrder=selected?1002:1001;}
      }
      dirty=pinsDirty=true;
    }
    function drawPreview(center) {
      if(!navigation)return;
      drawDottedPath(previewRoute?.points,navigation.scale||3,navigation.height,center);
    }
    function drawDottedPath(pts,S,heightAt,center) {
      if(!map||!scene||!N)return;
      routeTimers.forEach(clearTimeout);routeTimers=[];clearRoute3d();
      delete stage.dataset.routeDots;delete stage.dataset.routeRevealed;
      if(!pts?.length)return;
      const positions=N.mapDots(pts.map(q=>[q.x,q.z]),pts.length>1 && Math.hypot(pts[0].x-pts.at(-1).x,pts[0].z-pts.at(-1).z)>110?3.68:2.65).dots;
      const end=pts[pts.length-1];positions.push([end.x,end.z]);
      const rim=readableGroundDots(new THREE.MeshBasicMaterial({color:0x102d49})),blue=readableGroundDots(new THREE.MeshBasicMaterial({color:0x6ce2ff}));
      const edge=new THREE.CircleGeometry(.34,12).rotateX(-Math.PI/2),fill=new THREE.CircleGeometry(.25,12).rotateX(-Math.PI/2);
      routeGroup=new THREE.Group();routeGroup.name='Navigation dots';
      const rims=new THREE.InstancedMesh(edge,rim,positions.length), fills=new THREE.InstancedMesh(fill,blue,positions.length), matrix=new THREE.Matrix4();
      rims.frustumCulled=fills.frustumCulled=false;routeGroup.add(rims,fills);
      const endPin=markLiveDestination(end,heightAt,S,routeGroup);
      positions.forEach(([x,z],i)=>{
        const height=heightAt?.(x,z),y=Number.isFinite(height)?height/S+.065:map.layout.blockY+.065;
        rims.setMatrixAt(i,matrix.makeTranslation(x/S,y,z/S));
        fills.setMatrixAt(i,matrix.makeTranslation(x/S,y+.012,z/S));
        if(!reduced)routeTimers.push(setTimeout(()=>{if(alive){
          rims.count=fills.count=i+1;stage.dataset.routeRevealed=String(i+1);
          if(endPin&&i===positions.length-1){endPin.userData.routeRevealed=true;endPin.visible=destinationArtReady;}dirty=true;
        }},Math.min(1800,28*i)));
      });
      rims.instanceMatrix.needsUpdate=fills.instanceMatrix.needsUpdate=true;
      rims.count=fills.count=reduced?positions.length:0;stage.dataset.routeRevealed=String(rims.count);
      scene.add(routeGroup);stage.dataset.routeDots=String(positions.length);
      if(center){
        const x=pts.map(v=>v.x/S), z=pts.map(v=>v.z/S);
        const x0=Math.min(...x),x1=Math.max(...x),z0=Math.min(...z),z1=Math.max(...z);
        const aspect=Math.max(.39,stage.clientWidth/Math.max(1,stage.clientHeight));
        const span=Math.max((x1-x0)/aspect,z1-z0);
        const focus={x:(x0+x1)/2,z:(z0+z1)/2,dist:Math.max(50,Math.min(330,32+span/.46))};
        if(navigation&&camera){
          // Fit the actual ground path in the oblique camera, not a flat
          // bounding box at an arbitrary zoom cap. On narrow phones, long
          // trips otherwise pan to the right area but cut off both ends.
          const sy=Math.sin(cam.yaw),cy=Math.cos(cam.yaw),sp=Math.sin(cam.pitch),cp=Math.cos(cam.pitch);
          const tanHalf=Math.tan(camera.fov*Math.PI/360);
          const frameWidth=tanHalf*Math.max(.20,stage.clientWidth/Math.max(1,stage.clientHeight))*.84;
          const frameHeight=tanHalf*.78;
          let dist=50;
          for(const [px,pz] of positions){
            const dx=px/S-focus.x,dz=pz/S-focus.z;
            const h=heightAt?.(px,pz),dy=(Number.isFinite(h)?h/S:map.layout.blockY)+.08;
            const along=dx*sy+dz*cy, side=dx*cy-dz*sy;
            const up=dy*cp-along*sp,toward=along*cp+dy*sp;
            dist=Math.max(dist,toward+Math.abs(side)/frameWidth,toward+Math.abs(up)/frameHeight);
          }
          focus.dist=dist;
        }
        fly(focus);
      }
      dirty=true;
    }
    function previewFromSaved(p){
      userPinPreview=true;
      if(!map||!p?.anchor||!playerAt||!N)return;
      const S=map.layout.scale===1?3:map.layout.scale||3;
      const origin={x:playerAt.x/S,z:playerAt.z/S};
      const path=map.route?.(origin,p.anchor);
      if(!path||path.length<2){drawDottedPath(null,S);return;}
      // This story overview has no walking grid resident. Its preview uses
      // the same authored streets; the live Map/Go confirms the walk grid.
      drawDottedPath(path.map(([x,z])=>({x:x*S,z:z*S})),S,null,true);
    }
    function playRoute(n, story) {
      const a = map?.places.find(q => q.id === CHAPTER_PIN[n]), b = map?.places.find(q => q.id === CHAPTER_PIN[n + 1]); if (!a || !b || !scene) return false;
      routeTimers.forEach(clearTimeout); routeTimers = []; clearRoute3d(); pins.forEach(q => q.el.classList.remove('adv-nextpin'));
      // Keep chapter previews on the mapped street graph, even if a path has only one turn.
      const S=map.layout.scale===1?3:map.layout.scale||3;
      const origin=playerAt?{x:playerAt.x/S,z:playerAt.z/S}:a.anchor, path=map.route?.(origin,b.anchor);
      if(!path||path.length<2)return false;
      const line=path,count=Math.max(12,Math.min(42,Math.round(line.length*.65)));
      routeGroup = new THREE.Group(); const rim = new THREE.MeshBasicMaterial({ color: 0x14314d }), blue = new THREE.MeshBasicMaterial({ color: 0x76d5ff });
      const g1 = new THREE.CylinderGeometry(.38,.38,.035,12), g2 = new THREE.CylinderGeometry(.27,.27,.05,12);
      const pts = [line[0], ...along(line,count), line[line.length-1]];
      for (const [x,z] of pts) { const m=new THREE.Group();m.add(new THREE.Mesh(g1,rim),new THREE.Mesh(g2,blue));m.position.set(x,map.layout.blockY+.08,z);m.scale.setScalar(.001);m.visible=false;routeGroup.add(m);routeMarks.push({m,t0:0}); }
      scene.add(routeGroup);
      fly({ x: (a.anchor.x + b.anchor.x) / 2, z: (a.anchor.z + b.anchor.z) / 2, dist: Math.min(300, 90 + a.anchor.distanceTo(b.anchor) * 1.1) });
      const step = reduced ? 0 : 42;
      routeMarks.forEach((d, i) => routeTimers.push(setTimeout(() => { if (!alive) return; d.m.visible = true; d.t0 = performance.now(); if (reduced) d.t0 = -1e9; dirty = true; }, reduced ? 0 : 500 + i * step)));
      routeTimers.push(setTimeout(() => { if (!alive) return; pins.find(q => q.p === b)?.el.classList.add('adv-nextpin'); modal.dataset.route = String(n); modal.dataset.routeDots = String(routeMarks.length); if (story) routeTimers.push(setTimeout(() => { if (alive) select(b); }, 700)); }, reduced ? 0 : 500 + routeMarks.length * step + 150));
      flag(n, true); dirty = true; return true;
    }
    function animateRoute(now) {
      if (!routeMarks.length) return; const base = Math.max(.7,Math.min(1.42,cam.dist/160));
      for (const d of routeMarks) { if (!d.t0) continue; const k = Math.min(1, (now - d.t0) / 140), pop = .25+.75*k; d.m.scale.setScalar(Math.max(.001, pop * base)); }
    }
    function checkRoute() { if(userPinPreview)return; const A = P(), g = game(); if (!A || !g) return; for (let n = 1; n <= 4; n++) if (A.bossWon(g, A.chapters[n - 1].boss) && !flag(n)) { playRoute(n, true); return; } }
    function makePins() {
      clearPinGraphics();pinsEl.replaceChildren(); pins = [];
      const S=navigation?.scale||3, custom=(id,kind)=>{
        const q=navigation?.target(id);
        return q?{id,kind,anchor:new THREE.Vector3(q.x/S,map.layout.blockY+.2,q.z/S)}:null;
      };
      const gym=custom('bruno','gym'),otto=custom('otto','shop');
      const list=map.places.map(p=>{
        if(p.id==='oldtown'&&gym)return gym;
        const quay=navigation&&p.id==='docks'&&navigation.target('docks');
        return quay?{...p,anchor:new THREE.Vector3(quay.x/S,map.layout.blockY+.2,quay.z/S)}:p;
      });
      if(otto)list.push(otto);
      for(const p of list){
        const info=PLACES[p.id],name=navigation?N.title(p.id,lang,navigation.label):T(info?.name);
        if(!name)continue;
        const b=button('',ev=>{
          // Native touch up on the stage owns a map-pin gesture. A keyboard
          // click (detail 0) or mouse click still activates the real button.
          if(navigation&&isNavEcho(ev))return;
          if(routing)routeFrom({id:p.id});else {select(p,true);previewFromSaved(p);}
        },'adv-pin adv-'+p.kind+(p.state?' adv-'+p.state:'')+pinState(p));
        let tag=null;
        if(navigation){
          const icon=el('span','adv-pin-icon');icon.append(makeIcon(p.id));b.append(icon);
          b.classList.add('adv-nav-pin');
          b.setAttribute('aria-pressed',String(previewRoute?.id===p.id));
        }else{
          tag=el('span','adv-tag');
          const badge=el('span','adv-badge',p.kind==='side'?'✦':String(p.chapter||info.chapterOf||'')),txt=el('span','adv-txt');
          txt.append(el('span','adv-name',name));if(p.kind==='chapter')txt.append(el('span','adv-sub',T(info.sub)));
          tag.append(badge,txt);b.append(tag,el('span','adv-stem'),el('span','adv-dot'));
        }
        b.setAttribute('aria-label',name);b.dataset.place=p.id;
        pinsEl.append(b);
        const item={p,el:b,tag,icon:!!navigation};
        if(bakedPins){
          item.off=pinTexture(p.id,false);item.on=pinTexture(p.id,true);
          const selected=previewRoute?.id===p.id,mat=new THREE.SpriteMaterial({map:selected?item.on:item.off,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fog:false,sizeAttenuation:false});
          item.sprite=new THREE.Sprite(mat);item.sprite.name='Destination pin: '+p.id;
          item.sprite.position.copy(p.anchor);item.sprite.renderOrder=selected?1002:1001;item.sprite.frustumCulled=false;
          scene.add(item.sprite);b.classList.add('adv-pin-in-scene');
        }
        pins.push(item);
      }
    }
    const v3 = window.THREE ? new THREE.Vector3() : null;
    function placePins() {
      const W = stage.clientWidth, H = stage.clientHeight;
      sizeRouteEndPin();
      if(playerAt&&map){
        const S=navigation?.scale||(map.layout.scale===1?3:map.layout.scale||3);
        v3.set(playerAt.x/S,map.layout.blockY+.1,playerAt.z/S).project(camera);
        marker.hidden=!(v3.z<1);
        const x=Math.max(31,Math.min(W-31,(v3.x+1)*W/2)),y=Math.max(20,Math.min(H-32,(1-v3.y)*H/2));
        if(!marker.hidden)marker.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
      }
      if(navigation&&map&&W&&H){
        const scale=navigation.scale||3;
        const q=navigation.nextMission();
        if(q){
          v3.set(q.x/scale,map.layout.blockY+.2,q.z/scale).project(camera);
          const x=Math.max(38,Math.min(W-38,(v3.x+1)*W/2+26));
          const y=Math.max(74,Math.min(H-31,(1-v3.y)*H/2-26));
          next.style.left=x+'px';next.style.top=y+'px';
        }
        if(previewRoute){
          const pin=pins.find(item=>item.p.id===previewRoute.id);
          if(pin)v3.copy(pin.p.anchor).project(camera);
          else {const q=previewRoute.requested||previewRoute.target;v3.set(q.x/scale,map.layout.blockY+.2,q.z/scale).project(camera);}
          const gx=(v3.x+1)*W/2,gy=(1-v3.y)*H/2;
          const side=gx>W/2?-1:1,half=(direct.hidden?jump.hidden?1:2:3)*25;
          const x=Math.max(half+11,Math.min(W-half-11,gx+side*(half+32)));
          const y=Math.max(75,Math.min(H-49,gy+(gy<105?49:0)));
          navTools.style.setProperty('--atlas-x',x+'px');navTools.style.setProperty('--atlas-y',y+'px');
        }else{navTools.style.setProperty('--atlas-x','50%');navTools.style.setProperty('--atlas-y','62px');}
      }
      for (const { p, el: b, tag, sprite } of pins) {
        v3.copy(p.anchor).project(camera);
        const vis = v3.z > -1 && v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1;
        if(sprite){
          // Three's no-attenuation SpriteMaterial uses view-space size at
          // unit depth. This keeps the icon 28 CSS px across zoom levels.
          const size=2*PIN_TILE/(Math.max(1,H)*camera.projectionMatrix.elements[5]);
          sprite.scale.set(size,size,1);sprite.visible=vis;
        }
        b.classList.toggle('adv-route-visible',routing&&vis);b.style.display = vis ? '' : 'none'; if (!vis) continue;
        const sx = (v3.x + 1) / 2 * W, sy = (1 - v3.y) / 2 * H;
        b.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,${tag?'-100%':'-50%'})`;
        if(!tag)continue;
        const half = (tag._w || (tag._w = tag.offsetWidth)) / 2, shift = Math.min(0, W - 6 - (sx + half)) + Math.max(0, 6 - (sx - half));
        tag.style.transform = shift ? `translateX(${shift.toFixed(1)}px)` : '';
      }
    }
    // Compact bottom sheet (GOTR-0055): peek = title, icon facts, chapter progress, mission tiles; tap the handle or a tile to expand.
    const SIDE_SHORT = { fort: L('Fort', 'מבצר', 'Форт'), fair: L('Fair', 'יריד', 'Ярмарка'), cove: L('Cove', 'מפרץ', 'Бухта'), tech: L('Tech Pier', 'מזח', 'Пирс') };
    const COACH_ICON = { bruno: '🐻', pip: '🐰', vix: '🦊', tusk: '🦭', kip: '🦘', tembo: '🐘' };
    function progressBar(chap) {
      const A = P(), g = game(), ms = A.missions.filter(m => m.chapter === chap), stars = ms.reduce((n, m) => n + (g.adventure?.missions[m.id]?.stars || 0), 0), max = ms.length * 3 || 27, boss = A.bossWon(g, A.chapters[chap - 1].boss), units = max + 1;
      const bar = el('div', 'adv-prog'), fillEl = el('i', 'adv-prog-fill'), key = 'gotr.adv.p.' + chap; let old = 0;
      try { old = Math.min(stars + (boss ? 1 : 0), +localStorage.getItem(key) || 0); localStorage.setItem(key, String(stars + (boss ? 1 : 0))); } catch { /* storage is optional */ }
      bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemax', String(max)); bar.setAttribute('aria-valuenow', String(stars));
      for (let k = 1; k <= max / 3; k++) { const m = el('b', 'adv-mark' + (stars >= 3 * k ? ' hit' : '')); m.style.insetInlineStart = (100 * 3 * k / units) + '%'; bar.append(m); }
      const bm = el('b', 'adv-mark adv-mark-boss' + (boss ? ' hit' : ''), '★'); bm.style.insetInlineStart = '100%'; bar.append(fillEl, bm);
      fillEl.style.width = (100 * old / units) + '%'; fillEl.dataset.to = String(100 * (stars + (boss ? 1 : 0)) / units);
      requestAnimationFrame(() => requestAnimationFrame(() => { fillEl.style.width = fillEl.dataset.to + '%'; }));
      const wrap = el('div', 'adv-prog-wrap'); wrap.append(bar, el('span', 'adv-prog-n', stars + '/' + max)); wrap.dataset.stars = String(stars); return wrap;
    }
    function select(p,userPin=false) {
      const info = PLACES[p.id]; if (!info) return;
      fly(p.focus);
      card.replaceChildren(); card.classList.remove('open');
      { const n = +Object.keys(CHAPTER_PIN).find(k => CHAPTER_PIN[k] === p.id) || 0; if (!ctx.devMissions && !userPin && n && n < 5 && P().bossWon(game(), P().chapters[n - 1].boss) && !reduced) { const first = !flag(n); setTimeout(() => { if (alive && !userPinPreview) playRoute(n, first); }, 700); } }
      const A = P(), g = game(), chap = p.chapter || info.chapterOf || 0, zone = A.sideZones.find(z => z.id === p.id), cinfo = A.chapters[chap - 1];
      const handle = button('', () => card.classList.toggle('open'), 'adv-handle'); handle.setAttribute('aria-label', w.more); handle.setAttribute('aria-expanded', 'false'); handle.append(el('span'));
      card.append(handle);
      const head = el('div', 'adv-card-head');
      head.append(el('span', 'adv-badge', p.kind === 'side' ? '✦' : String(chap || '')));
      const titles = el('div', 'adv-card-titles');
      titles.append(el('h3', '', T(info.name)), el('p', 'adv-kicker', p.kind === 'side' ? `${w.sq} · ${w.chapter} ${zone?.chapter || ''}` : p.kind === 'place' ? w.place : `${w.chapter} ${p.chapter} · ${T(info.sub)}`));
      head.append(titles, button('×', () => { card.hidden = true; }, 'adv-card-close'));
      card.append(head);
      if (window.FreeWalk && window.FreeWalkCore) { // GOTR-0118: walk this district (every place; no step starts, nothing is spent or saved in the game)
        const FWC = window.FreeWalkCore, story = p.id === 'oldtown' && chap === 1 ? window.FreeWalk.storyDestination() : null;
        const walk = button(story ? `${FWC.text(lang, 'walkHere')} · ${FWC.text(lang, story)}` : FWC.text(lang, 'walkHere'), () => window.FreeWalk.open(story ? { start: 'oldtown', destination: story, story: true } : { start: p.id }), 'game-button adv-go adv-alt adv-primary adv-walk');
        walk.title = FWC.text(lang, 'freeWalkHint'); walk.dataset.walk = p.id; card.append(walk);
      }
      // icons instead of sentences: coach, boss level, stars
      const story = (p.id === 'oldtown' || p.id === 'market') && !!window.AdventureOldTown && !!window.StoryFlow; // GOTR-0069: the quest panel carries progress and level
      if (info.coach && cinfo && !story) {
        const stars = A.missions.filter(m => m.chapter === chap).reduce((n, m) => n + (g.adventure?.missions[m.id]?.stars || 0), 0);
        const d = el('div', 'adv-glance');
        const fact = (icon, text, label) => { const f = el('span', 'adv-fact'); f.append(el('i', '', icon), document.createTextNode(text)); f.title = label; f.setAttribute('aria-label', label); return f; };
        // GOTR-0081: the coach as a small portrait (3D render or monogram badge in the metal ring) instead of an emoji
        const coachName = T(info.coach).split(/[,·]/)[0].trim(), coachFact = fact(COACH_ICON[cinfo.coach] || '🐾', coachName, `${w.coach}: ${T(info.coach)}`);
        if (window.StoryPortraits) { try { const pic = window.StoryPortraits.el(cinfo.coach, { name: coachName.replace(/^(Coach|המאמן|Тренер)\s+/i, '') }); pic.classList.add('adv-fact-face'); coachFact.querySelector('i').replaceWith(pic); } catch { /* keep the icon */ } }
        d.append(coachFact, fact('🥊', `Lv ${info.level}`, `${w.boss}: ${T(info.boss)} · ${w.entry} ${info.level}`), fact('★', `${stars}/${A.missions.filter(m => m.chapter === chap).length * 3}`, ''));
        card.append(d, progressBar(chap));
      } else if (info.sub && p.kind !== 'chapter') card.append(el('p', 'adv-sub-line', T(info.sub)));
      const town = (p.id === 'oldtown' || p.id === 'market') && window.AdventureOldTown ? AdventureOldTown.render(ctx, { select: id => { const q = map?.places.find(z => z.id === id); if (q) select(q); }, chapter: p.id === 'market' ? 2 : 1, expand: () => { card.classList.add('open'); handle.setAttribute('aria-expanded', 'true'); } }) : null;
      const tiles = el('div', 'adv-tiles');
      if (town?.quest) card.append(town.quest); else if (town) tiles.append(...town.tiles);
      const sideZone = A.sideZones.find(z => z.chapter === chap && A.chapterOpen(g, chap, false)), sp = sideZone && map.places.find(q => q.id === sideZone.id);
      if (sp) { const t = button('', () => select(sp), 'adv-tile adv-tile-side'); t.append(el('i', 'adv-tile-ico', '✦'), el('span', 'adv-tile-name', T(SIDE_SHORT[sp.id] || PLACES[sp.id].name)), el('span', 'adv-tile-state', w.sq)); t.setAttribute('aria-label', `${w.sq}: ${T(PLACES[sp.id].name)}`); tiles.append(t); }
      if (town) { const gl = card.querySelector('.adv-glance'); if (gl && town.goal) card.insertBefore(el('p', 'adv-goal-line', town.goal), gl); if (town.recap) card.append(town.recap); if (town.primary) card.append(town.primary); }
      if (tiles.children.length && !town?.quest) card.append(tiles);
      if (town) card.append(...town.rest);
      if (tiles.children.length && town?.quest) card.append(tiles); else if (p.kind !== 'chapter' || !info.coach) card.append(el('p', 'adv-soon', info.side ? w.sideSoon : w.soon));
      card.classList.toggle('adv-has-town', !!town); modal.classList.toggle('adv-town-open', true);
      const acts = el('div', 'adv-actions');
      async function enterVenue(id, start) {
        const profile = store.current()?.id, version = window.APP_VERSION;
        const current = () => alive && modal.open && modal.isConnected && !card.hidden &&
          acts.parentNode === card && !routing && !startingWalk && profile === store.current()?.id && version === window.APP_VERSION;
        const retry = () => { if (current()) notify?.(T(L('Could not enter this venue. Tap the same button to try again.', 'לא הצלחנו להיכנס למקום. הקישו שוב על אותו כפתור כדי לנסות מחדש.', 'Не удалось войти. Нажмите ту же кнопку, чтобы попробовать снова.'))); };
        if (!profile || !change || venueEntryPending || !current()) return;
        venueEntryPending = true;
        acts.setAttribute('aria-busy', 'true');
        for (const b of acts.querySelectorAll('button')) b.disabled = true;
        try {
          // The map can be opened cold. Load the boxer only after a venue
          // action, and do not save an abandoned or failed entry.
          const engine = app.engine;
          if ((!(engine?.coach && engine?.arena)||engine.trainingBoxerReady===false) && engine?.ensureTrainingBoxer) {
            const ready = await engine.ensureTrainingBoxer();
            if (!current()) return;
            if (!ready || !(engine.coach && engine.arena) || engine.trainingBoxerReady===false) { retry(); return; }
          }
          const saved = await change({ type: 'venue', venueId: id }, { silent: true });
          if (!current()) return;
          if (!saved || store.game()?.venue !== id) { retry(); return; }
          start();
        } catch { retry(); }
        finally {
          venueEntryPending = false;
          acts.removeAttribute('aria-busy');
          for (const b of acts.querySelectorAll('button')) b.disabled = false;
        }
      }
      if (info.train && startTraining) acts.append(button(`${w.train} · ${venueName(info.train)}`, () => enterVenue(info.train, () => startTraining({ mode: 'pads', play: true })), 'game-button adv-go'));
      if (startFight) for (const id of info.arenas || []) acts.append(button(`${w.fight} · ${venueName(id)}`, () => enterVenue(id, () => startFight({})), 'game-button adv-go' + (info.train ? ' adv-alt' : '')));
      card.append(acts); card.hidden = false;
      const fitPeek = () => { const t = card.querySelector('.sf-quest') || card.querySelector('.adv-tiles'); if (!card.classList.contains('open')) card.scrollTop = 0; if (alive) card.style.setProperty('--peek', t ? (t.offsetTop + t.offsetHeight + 4) + 'px' : 'none'); };
      requestAnimationFrame(fitPeek); setTimeout(fitPeek, 300); setTimeout(fitPeek, 1200); document.fonts?.ready?.then(fitPeek);
      // The persistent card owns one observer, not each replaced handle.
      // Always find the current handle so retired buttons are not retained.
      if(!cardObserver){
        cardObserver=new MutationObserver(()=>card.querySelector('.adv-handle')?.setAttribute('aria-expanded',String(card.classList.contains('open'))));
        cardObserver.observe(card,{attributes:true,attributeFilter:['class']});
      }
    }
    function setTime(t) {
      time = t; dayB.setAttribute('aria-pressed', String(t === 'day')); nightB.setAttribute('aria-pressed', String(t === 'night'));
      if (!renderer||lost) return;
      disposeMap();
      const g = game(), A = P(), chNow = g && A ? (A.chapters.findIndex(c => !A.bossWon(g, c.boss)) + 1 || 5) : 1, low = (navigator.deviceMemory && navigator.deviceMemory < 4) || /[?&]gfx=low/.test(location.search); // GOTR-0061 city-gfx hook
      map = GlorylandMap.build(scene, { time: time === 'night' ? 'night' : ({ 1: 'morning', 2: 'evening' })[chNow] || 'day', renderer, quality: low ? 'low' : 'high', shadowSize:handheld?512:undefined, lang, onArtReady: () => { dirty = true; } }); map.setCurrent?.(CHAPTER_PIN[chNow]); modal.dataset.grade = map.time || time; makePins(); apply(); if(navigation)drawPreview(false);
    }
    // input: drag to pan, wheel / pinch to zoom
    const ptrs = new Map(); let pinch0 = 0, dist0 = 0, moved = 0, multi = false;
    stage.addEventListener('pointerdown',ev=>{
      idleAt=performance.now();navTouchEcho=null;
      if(lost||ev.target.closest('.adv-tools,.adv-live-nav'))return;
      const pin=ev.target.closest('.adv-pin');
      const pinId=navigation&&ev.pointerType==='touch'?pin?.dataset.place:null;
      if(pin&&!pinId)return;
      stage.setPointerCapture(ev.pointerId);
      if(!ptrs.size){moved=0;multi=false;}
      ptrs.set(ev.pointerId,{x:ev.clientX,y:ev.clientY,pinId});goal=null;
      if(ptrs.size===2){multi=true;const[a,b]=[...ptrs.values()];pinch0=Math.hypot(a.x-b.x,a.y-b.y);dist0=cam.dist;}
    });
    stage.addEventListener('pointermove', ev => {
      const q = ptrs.get(ev.pointerId); if (!q || !camera) return;
      const dx = ev.clientX - q.x, dy = ev.clientY - q.y; q.x = ev.clientX; q.y = ev.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (ptrs.size === 1) { const k = cam.dist * 2 * Math.tan(camera.fov * Math.PI / 360) / (boxH||stage.clientHeight), c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); cam.x -= (dx * c + dy * s / Math.sin(cam.pitch)) * k; cam.z -= (-dx * s + dy * c / Math.sin(cam.pitch)) * k; }
      else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0&&d>0) cam.dist = dist0 * pinch0 / d; }
      clamp(); apply();
    });
    const up = ev => {
      const began=ptrs.get(ev.pointerId);ptrs.delete(ev.pointerId);if(ptrs.size<2)pinch0=0;
      if(began&&navigation&&ev.type==='pointerup'&&ev.pointerType==='touch')rememberNavTouch(ev);
      if(ev.type!=='pointerup'||!began||!routing||multi||moved>8||!map||!camera)return;
      if(began.pinId){routeFrom({id:began.pinId});return;}
      camera.updateMatrixWorld();
      const r=stage.getBoundingClientRect(),caster=new THREE.Raycaster(),a=new THREE.Vector3();
      caster.setFromCamera(new THREE.Vector2((ev.clientX-r.left)/r.width*2-1,1-(ev.clientY-r.top)/r.height*2),camera);
      const S=navigation?.scale||3;
      if(caster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-map.layout.blockY),a))routeFrom({x:a.x*S,z:a.z*S});
    };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('lostpointercapture', up);
    stage.addEventListener('wheel', ev => { ev.preventDefault(); if(lost)return; cam.dist *= Math.exp(ev.deltaY * .0012); clamp(); apply(); }, { passive: false });
    function contextLost(ev){
      ev.preventDefault();if(!alive||lost)return;
      lost=true;cancelAnimationFrame(raf);goal=null;
      for(const id of ptrs.keys())if(stage.hasPointerCapture(id))stage.releasePointerCapture(id);
      ptrs.clear();pinch0=0;
      stage.dataset.graphics='lost';
      status.textContent=w.failed;status.setAttribute('role','status');stage.append(status);
      pinsEl.hidden=true;marker.hidden=true;
    }
    function contextRestored(){
      if(!alive||!lost)return;
      lost=false;delete stage.dataset.graphics;status.remove();pinsEl.hidden=false;
      last=0;lastShadow=-Infinity;resize();apply();
      raf=requestAnimationFrame(frame);
    }
    function frame(now) {
      if (!alive || !renderer || lost) return;
      if (!modal.isConnected) { cleanup(); return; }
      raf=requestAnimationFrame(frame);
      // Coalesce pan and pinch events into at most one overview draw per
      // 32 ms (idle city animation needs at most ~16 draws/s). No redraw for
      // stable pins on animated water, traffic, and route-dot frames.
      const cadence=handheld?(ptrs.size||goal||dirty?32:62):0;
      if(last&&now-last<cadence)return;
      const dt=Math.min(handheld ? .10 : .05,(now-(last||now))/1000);last=now;
      if (goal) { const G = goal, F = G.from, far = Math.hypot(G.x - F.x, G.z - F.z); G.t = Math.min(1, G.t + dt / (1 + Math.min(.6, far / 220))); const k = G.t * G.t * (3 - 2 * G.t); cam.x = F.x + (G.x - F.x) * k; cam.z = F.z + (G.z - F.z) * k; cam.dist = F.dist + (G.dist - F.dist) * k + Math.sin(Math.PI * G.t) * Math.min(36, far * .22); if (G.t >= 1) goal = null; clamp(); apply(); idleAt = now; }
      else if (!handheld && !reduced && !ptrs.size && now - idleAt > 6000) { cam.yaw = VIEW.yaw + Math.sin((now - idleAt - 6000) * .00016) * .045; const cp = Math.cos(cam.pitch); camera.position.set(cam.x + Math.sin(cam.yaw) * cp * cam.dist, Math.sin(cam.pitch) * cam.dist, cam.z + Math.cos(cam.yaw) * cp * cam.dist); camera.lookAt(cam.x, 0, cam.z); pinsDirty=true; }
      if(shadowsDirty&&now-lastShadow>=(handheld?100:0)){
        map.focusShadows(cam.x,cam.z-cam.dist*.05,Math.max(26,cam.dist*.62));renderer.shadowMap.needsUpdate=true;
        lastShadow=now;shadowsDirty=false;dirty=true;
      }
      if (!reduced) { map.update(dt, camera, renderer); dirty = true; } else if (dirty) map.update(0, camera, renderer);
      animateRoute(performance.now());
      if (dirty) { if(pinsDirty){camera.updateMatrixWorld();placePins();pinsDirty=false;}renderer.render(scene,camera);dirty=false; }
    }
    loadMap().then(() => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)))).then(() => {
      if (!alive) return;
      renderer = new THREE.WebGLRenderer({ antialias: !handheld, powerPreference: handheld ? 'low-power' : 'high-performance' });
      renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
      renderer.domElement.className = 'adv-canvas';
      renderer.domElement.addEventListener('webglcontextlost',contextLost);
      renderer.domElement.addEventListener('webglcontextrestored',contextRestored);
      stage.prepend(renderer.domElement);
      scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(30, 1, 2, 1600);
      Object.assign(cam, home());
      setTime(time); resize();
      // Reopening the map shows the same city overview, so the player can
      // still browse other pins. Only a new, early selection asks us to fit.
      if(focusPending){focusPending=false;drawPreview(true);}
      status.remove();
      window.addEventListener('resize', resize);
      // Owner rule: the map is never stretched. Re-fit whenever the map box changes size (sheet expand/collapse, rotation, browser bars).
      if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(() => resize()); ro.observe(stage); stage.__ro = ro; }
      ctx.onReady?.({ route: playRoute, map, cam, select: id => { const p = map.places.find(q => q.id === id); if (p) select(p); }, pins: () => pins.map(q => q.el),
        // GOTR-0118: a story walk that walked into its place's ring (a one-time ticket, re-checked live) opens that step through the quest action
        story: ticket => alive && !window.StoryScenes?.playing && !window.app?.engine?.fightIQDemo && !!window.FreeWalk?.tickets?.().still(ticket) && !!window.AdventureOldTown?.start && (window.AdventureOldTown.start(ctx, ticket.step), true) }); // never on top of a film or another mode
      raf = requestAnimationFrame(frame);
      if(!navigation&&!ctx.devMissions){
        setTimeout(() => { if (alive) checkRoute(); }, 900);
        setTimeout(() => { if (alive) window.AdventureOldTown?.onOpen?.(ctx); }, 400);
      }
    }).catch(error => {
      if (!alive) return; console.warn('story map', error); status.textContent = w.failed;
      // The result card and the Next button of a step wait for the map: without a map they come anyway.
      if (!raf) { raf = -1; ctx.onReady?.({ route(){}, map: null, cam, select(){}, pins: () => [], story: ticket => alive && !!window.FreeWalk?.tickets?.().still(ticket) && !!window.AdventureOldTown?.start && (window.AdventureOldTown.start(ctx, ticket.step), true) }); }
    });
    if(navigation){
      previewRoute=navigation.active||null;
      if(previewRoute?.story)selectedMission={id:previewRoute.id,step:previewRoute.step};
      repaintNavigation();
    }
    return { select:pickRoute, paint:repaintNavigation, focus:()=>back.focus({preventScroll:true}), close:cleanup };
  }
  // Navigation uses the very same authored 3D scene, camera, input and controls
  // as the original Adventure map. Only the navigation overlay is additional.
  function mountNavigation({store,app,navigation}) {
    const el=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined){n.textContent=value;n.dir='auto';}return n;};
    const button=(value,click,cls)=>{const n=el('button',cls,value);n.type='button';n.onclick=click;return n;};
    const modal=el('section','fw-city-map adv-live-map');
    modal.setAttribute('aria-label',window.FreeWalkNav.text(app.lang,'title'));
    const api=render({modal,store,app,el,button,navigation});
    return { ...api,box:modal,close:()=>{api.close();modal.remove();} };
  }
  window.AdventureUI = { render, mountNavigation, places: PLACES, copy };
})();
