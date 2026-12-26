(() => {
  const labels = {
    en: { options:'Options',devMissions:'DEV Mission Tools',resume:'Resume',mainMenu:'Main Menu',restore:'Use save',slot:'Save {n}', back: 'Back', settings: 'Settings', language: 'Language', sound: 'Sound', player: 'Player name', edit: 'Edit name', save: 'Save', cancel: 'Cancel', newGame: 'New Game', continueGame: 'Continue', saves: 'Saved adventure', keep: 'This starts a separate save. Your current adventure stays saved.', invalid: 'Enter a name. Choose a different one if it is already used.', saveError: 'Could not save. Check browser storage and try again.', saved: 'Name saved.', noProfile:'No save is available here. You can import a backup below.' },
    he: { options:'אפשרויות',devMissions:'כלי משימות DEV',resume:'המשך',mainMenu:'תפריט ראשי',restore:'בחירת שמירה',slot:'שמירה {n}', back: 'חזרה', settings: 'הגדרות', language: 'שפה', sound: 'צליל', player: 'שם השחקן', edit: 'עריכת שם', save: 'שמירה', cancel: 'ביטול', newGame: 'משחק חדש', continueGame: 'המשך', saves: 'הרפתקה שמורה', keep: 'ההרפתקה החדשה תישמר בנפרד. השמירה הקיימת תישאר.', invalid: 'יש להזין שם שאינו בשימוש.', saveError: 'השמירה נכשלה. כדאי לבדוק את אחסון הדפדפן ולנסות שוב.', saved: 'השם נשמר.', noProfile:'אין שמירה זמינה כאן. אפשר לייבא גיבוי למטה.' },
    ru: { options:'Настройки игры',devMissions:'Миссии DEV',resume:'Продолжить',mainMenu:'Главное меню',restore:'Выбрать сохранение',slot:'Сохранение {n}', back: 'Назад', settings: 'Настройки', language: 'Язык', sound: 'Звук', player: 'Имя игрока', edit: 'Изменить имя', save: 'Сохранить', cancel: 'Отмена', newGame: 'Новая игра', continueGame: 'Продолжить', saves: 'Сохранённая игра', keep: 'Будет создано отдельное сохранение. Текущее приключение останется.', invalid: 'Введите имя, которое ещё не используется.', saveError: 'Не удалось сохранить. Проверьте хранилище браузера.', saved: 'Имя сохранено.', noProfile:'Нет сохранения. Ниже можно импортировать копию.' }
  };
  const languages = { en: 'English', he: 'עברית', ru: 'Русский' };
  // Rivals & Cup and Fight Academy remain implemented but are paused on Home.
  const entries = ['adventure', 'train', 'fight'];
  const MENU_SELECTION_MS = 1000;
  let dialog = null, view = 'home', pendingChoice = null, entryEpoch = 0;
  const reduceMenuMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let menuMotion = null;
  const career = () => window.app.engine.career;
  const store = () => window.ringfighterGame.store;

  function nameField(words, value) {
    const input = make('input', 'first-menu-name-input');
    input.name = 'playerName'; input.maxLength = 32; input.required = true;
    input.autocomplete = 'nickname'; input.dir = 'auto'; input.value = value;
    input.setAttribute('aria-label', words.player);
    return input;
  }
  function message(node, value = '') { node.textContent = value; node.hidden = !value; }
  function errorCopy(words, error) { return /player name|already exists/i.test(error.message) ? words.invalid : words.saveError; }
  function nameEditor(words) {
    const form = make('form', 'first-menu-profile first-menu-settings-profile');
    const title = make('label', '', words.player);
    const row = make('div', 'first-menu-profile-row');
    const owner = store().current();
    const input = nameField(words, owner.name);
    input.id = 'first-menu-profile-name';
    input.dataset.profileId = owner.id;
    input.dataset.savedName = owner.name;
    title.htmlFor = input.id;
    const status = make('p', 'first-menu-notice');
    status.setAttribute('role', 'status'); message(status);
    const save = button(words.save, 'first-menu-compact', () => {});
    save.type = 'submit';
    let editRevision=0, submitRevision=0;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      // An origin-wide career write can wait while the player types again or
      // returns Home. A completed save must not replace a newer, unsaved edit
      // or leave the Home profile badge showing the pre-save name.
      const draft=input.value, edit=editRevision, request=++submitRevision;
      const current=()=>form.isConnected&&store().current()?.id===owner.id&&edit===editRevision&&request===submitRevision;
      try {
        const profile = await career().editPlayerName(draft, owner.id);
        refreshProfile();
        if(form.isConnected&&store().current()?.id===owner.id)input.dataset.savedName=profile.name;
        if(current()){input.value = profile.name;message(status, words.saved);}
      } catch (err) { if(current())message(status, errorCopy(words, err)); }
    });
    input.addEventListener('input', () => {++editRevision;message(status);});
    row.append(input, save);
    form.append(title, row, status);
    return form;
  }

  // A plain image crop is the Home fallback on iPhone. It does not depend
  // on successful autoplay, a multi-mask composite or a local SVG filter.
  function plainHomeArt(kind) {
    const layer = make('span', 'first-menu-plain-art first-menu-plain-' + kind);
    const picture = make('img');
    picture.alt = '';
    picture.width = 393; picture.height = 852;
    picture.decoding = 'async';
    picture.fetchPriority = 'high';
    const source = './assets/brand/first-menu-option-3.png';
    picture.addEventListener('error', () => {
      picture.src = source + '?v=20261128menu1';
    }, { once: true });
    picture.src = source + '?v=20261212plainhome1';
    layer.setAttribute('aria-hidden', 'true');
    layer.append(picture);
    return layer;
  }

  function logoChromaKey() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'first-menu-art-filters');
    svg.setAttribute('aria-hidden', 'true');
    const filter = document.createElementNS(ns, 'filter');
    filter.setAttribute('id', 'first-menu-logo-key');
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    const key = document.createElementNS(ns, 'feColorMatrix');
    key.setAttribute('type', 'matrix');
    // Keep the original gold/red title and gloves; key out the cool gray matte.
    key.setAttribute('values', '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  5 0 -4 0 -.05');
    filter.append(key); svg.append(filter);
    return svg;
  }

  function savedOptions(select, words, lang, selected=store().current()?.id) {
    const profiles=store().data.profiles;
    const rows=profiles.map((p,i)=>({id:p.id,label:window.CareerProgress.displayName(p,lang)+(profiles.filter(q=>q.name===p.name).length>1?' · '+words.slot.replace('{n}',i+1):'')}));
    if(rows.length===select.options.length&&rows.every((r,i)=>select.options[i].value===r.id&&select.options[i].textContent===r.label))return;
    const target=profiles.some(p=>p.id===selected)?selected:store().current()?.id;
    select.replaceChildren(...rows.map(r=>{const option=make('option','',r.label);option.value=r.id;option.selected=r.id===target;return option;}));
    select.value=target;
  }
  function savedAdventures(words, lang) {
    const box=make('section','first-menu-profile first-menu-saves');
    const label=make('label','first-menu-save-label',words.saves), select=make('select','first-menu-name-input');
    select.setAttribute('aria-label',words.saves);savedOptions(select,words,lang);
    const status=make('p','first-menu-notice');status.setAttribute('role','status');message(status);
    const use=button(words.restore,'first-menu-compact',async()=>{
      use.disabled=true;
      const origin=dialog;
      try {
        await career().activateProfile(select.value);
        // A cross-tab storage lock can delay the write until after Back.
        // Finish the requested selection, but never reopen an abandoned page.
        if(dialog===origin&&dialog?.open&&view==='settings')draw('settings',true);
        else refreshProfile();
      }
      catch(err){if(use.isConnected){use.disabled=false;message(status,errorCopy(words,err));}}
    });
    label.append(select);box.append(label,use,status);return box;
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function button(text, className, action) {
    const node = make('button', className, text);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }
  function clearChoice() {
    if (!pendingChoice) return;
    window.clearTimeout(pendingChoice.timer);
    pendingChoice.row.classList.remove('is-selected');
    pendingChoice = null;
  }

  // Prefer video decoding. If the browser refuses it, replay the same frames
  // as an animated image. The poster alone stays visible for reduced motion.
  function stopMenuMotion() {
    if (!menuMotion) return;
    const { art, video, animation, timer } = menuMotion;
    menuMotion = null;
    window.clearTimeout(timer);
    art.classList.remove('is-menu-motion-playing');
    video.pause();
    video.replaceChildren();
    video.load();
    video.remove();
    animation?.remove();
  }
  function syncMenuMotion() {
    const art = dialog?.querySelector('.first-menu-art');
    const shouldPlay = art && dialog?.open && view === 'home' &&
        !document.hidden && !reduceMenuMotion.matches;
    if (!shouldPlay || (menuMotion && menuMotion.art !== art)) stopMenuMotion();
    if (!shouldPlay || menuMotion) return;

    const video = make('video', 'first-menu-motion');
    video.muted = video.defaultMuted = video.loop = video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('aria-hidden', 'true');
    video.tabIndex = -1;
    video.preload = 'none';
    for (const [ext,type] of [['mp4','video/mp4'],['webm','video/webm']]) {
      const source = make('source');
      source.src = './assets/brand/menu-lion-owner.' + ext;
      source.type = type;
      video.append(source);
    }
    const layer = { art, video, animation: null, timer: null };
    menuMotion = layer;
    const active = () => menuMotion === layer && dialog?.open && view === 'home' &&
        !document.hidden && !reduceMenuMotion.matches;
    const useAnimation = () => {
      if (!active() || layer.animation) return;
      window.clearTimeout(layer.timer);
      art.classList.remove('is-menu-motion-playing');
      const animation = make('img', 'first-menu-motion');
      animation.alt = '';
      animation.setAttribute('aria-hidden', 'true');
      layer.animation = animation;
      video.pause();
      video.replaceChildren();
      video.load();
      video.remove();
      animation.addEventListener('load', () => {
        if (active()) art.classList.add('is-menu-motion-playing');
      }, { once: true });
      animation.src = './assets/brand/menu-lion-owner-fallback.webp';
      art.prepend(animation);
    };
    video.addEventListener('playing', () => {
      window.clearTimeout(layer.timer);
      if (active() && !layer.animation) art.classList.add('is-menu-motion-playing');
    });
    video.addEventListener('pause', useAnimation);
    video.addEventListener('error', useAnimation);
    art.prepend(video);
    // Some browsers leave play() pending when both source requests fail.
    layer.timer = window.setTimeout(useAnimation, 1800);
    video.play().catch(useAnimation);
  }
  document.addEventListener('visibilitychange', syncMenuMotion);
  reduceMenuMotion.addEventListener('change', syncMenuMotion);
  function close() {
    ++entryEpoch;
    clearChoice();
    stopMenuMotion();
    const open = dialog;
    dialog = null;
    open?.close();
    open?.remove();
  }
  async function prepareEntry(origin, stillNeeded=()=>dialog===origin&&origin?.open, row=origin.querySelector('[data-entry=train]')) {
    const engine=window.app.engine;
    if(!engine.ensureTrainingBoxer||engine.coach&&engine.arena&&engine.trainingBoxerReady!==false)return true;
    origin.querySelector('.first-menu-scene-loading')?.remove();
    origin.querySelector('.first-menu-entry-live')?.remove();
    const notice=make('span','first-menu-scene-loading');
    notice.dir='auto';
    const live=make('p','first-menu-entry-live');
    live.setAttribute('role','status');
    live.setAttribute('aria-live','polite');
    origin.append(live);
    const label=row?.firstElementChild;
    if(label){
      notice.setAttribute('aria-hidden','true');
      label.append(notice);
    }else origin.querySelector('.first-menu-choices')?.append(notice);
    const words=({he:['טוענים את הדמויות…','הטעינה נכשלה. נסו שוב.'],ru:['Загружаем бойцов…','Ошибка загрузки. Повторите.']})[window.app.lang]||['Loading fighters…','Load failed. Try again.'];
    const status=text=>{message(notice,text);live.textContent=text;};
    status(words[0]);
    const ready=await engine.ensureTrainingBoxer(stillNeeded);
    if(stillNeeded()&&notice.isConnected)status(ready?'':words[1]);
    return ready;
  }
  async function resume() {
    if(!store().current())return;
    const origin=dialog, page=view, epoch=++entryEpoch;
    const current=()=>dialog===origin&&view===page&&origin?.open&&epoch===entryEpoch;
    if(!current()||!await prepareEntry(origin,current)||!current())return;
    close();
    const game = window.ringfighterGame;
    if (game.modalTab || game.activity) return;
    if (window.gotrBoot?.mode() === 'train') {
      const e=window.app?.engine;
      // Home parks scene-owned training resources but keeps the selection.
      // Escape/Resume restores the chosen station, like the Training button.
      const mode=e?.targetMode,arena=e?.arena;
      const parked=arena?.mode==='none'&&(['heavy','dummy','speed'].includes(mode)?!arena.models?.[mode]:['rope','pads'].includes(mode)&&!arena.careerDrill);
      if(parked)arena.setTarget(mode);
      game.activity = true;
    }
    else game.home();
  }
  async function enter(mode, optionsForMode) {
    const origin=dialog, page=view, epoch=++entryEpoch;
    const current=()=>dialog===origin&&view===page&&origin?.open&&epoch===entryEpoch;
    if(!store().current()&&!await career().ensureBootProfile()){
      if(current())draw('settings',true);
      return;
    }
    if(!current())return;
    const row=mode==='adventure'?origin.querySelector('[data-adventure-action='+ (optionsForMode?.freshAdventure?'new':'continue') +']'):origin.querySelector('[data-entry='+mode+']');
    if(mode!=='fight'&&!await prepareEntry(origin,current,row))return;
    if(!current())return;
    close();
    const game = window.ringfighterGame;
    const options = window.app.engine.fightOptions;
    window.GameModes.go(mode, optionsForMode);
    if (mode !== 'fight') return;
    const setup = document.querySelector('dialog.fight-dialog[open]');
    setup?.addEventListener('close', () => {
      if (options === window.app.engine.fightOptions) show();
    }, { once: true });
  }
  function menuRow(label, action, delayed = false) {
    const node = button('', 'first-menu-choice', () => {
      if (!delayed) { action(); return; }
      if (pendingChoice || !dialog?.open || !node.isConnected) return;
      const origin = dialog, originView = view;
      // A new choice supersedes any earlier asynchronous scene entry.
      ++entryEpoch;
      origin.querySelector('.first-menu-scene-loading')?.remove();
      origin.querySelector('.first-menu-entry-live')?.remove();
      node.classList.add('is-selected');
      const timer = window.setTimeout(() => {
        if (pendingChoice?.row !== node) return;
        clearChoice();
        if (dialog === origin && origin.open && node.isConnected && view === originView) action();
      }, MENU_SELECTION_MS);
      pendingChoice = { row: node, timer };
    });
    const title = make('span', '', label);
    title.dir = 'auto';
    const arrow = make('span', 'first-menu-arrow', '›');
    arrow.setAttribute('aria-hidden', 'true');
    node.append(title, arrow);
    return node;
  }
  function changeSettingsLanguage(code) {
    // A language switch redraws Settings; keep the in-progress name edit
    // only within the same selected player's form. Save stays explicit.
    const input = dialog.querySelector('#first-menu-profile-name');
    const owner = input?.dataset.profileId;
    const draft = input?.value;
    const saveChoice = dialog.querySelector('.first-menu-saves select')?.value;
    document.getElementById('lang' + code.toUpperCase()).click();
    draw('settings', true);
    const next = dialog.querySelector('#first-menu-profile-name');
    if (owner && next?.dataset.profileId === owner) {
      next.value = draft;
      // Re-localizing the picker is not an explicit save activation. Keep the
      // pending choice by its identity so Use save still selects that career.
      const picker=dialog.querySelector('.first-menu-saves select');
      if(saveChoice&&picker&&Array.from(picker.options).some(option=>option.value===saveChoice))picker.value=saveChoice;
    }
  }
  function draw(page = 'home', focus = false) {
    clearChoice();
    if(view!==page)++entryEpoch;
    view = page;
    const lang = labels[window.app.lang] ? window.app.lang : 'en';
    const words = labels[lang];
    dialog.lang = lang;
    const title = page === 'settings' ? words.settings : page === 'adventure' ? window.GameModes.copy[lang].adventure : 'Glory of the Ring';
    dialog.setAttribute('aria-label', title);
    const bar = make('div', 'first-menu-bar');
    const back = page === 'home' ? null : button('←', 'first-menu-square', () => draw('home', true));
    if (back) { back.setAttribute('aria-label', words.back); bar.append(back); }
    if (page === 'settings') {
      const heading = make('h1', '', words.settings);
      const panel = make('section', 'first-menu-settings');
      const language = make('h2', '', words.language);
      const choices = make('div', 'first-menu-languages');
      for (const [code, name] of Object.entries(languages)) {
        const option = button(name, '', () => changeSettingsLanguage(code));
        option.lang = code;
        option.dir = 'auto';
        option.setAttribute('aria-pressed', String(code === lang));
        choices.append(option);
      }
      const audio = window.app.audio;
      const sound = button(words.sound, 'first-menu-sound', () => {
        audio.setMuted(!audio.muted);
        if (audio.output) audio.output.gain.setTargetAtTime(audio.muted ? 0 : .82, audio.ctx.currentTime, .01);
        if (audio.muted && audio.crowdGain) audio.crowdGain.gain.setTargetAtTime(0, audio.ctx.currentTime, .01);
        if (!audio.muted) audio.init(true);
        audio.onState?.();
        sound.setAttribute('aria-checked', String(!audio.muted));
      });
      sound.setAttribute('role', 'switch');
      sound.setAttribute('aria-checked', String(!audio.muted));
      panel.append(language, choices, sound);
      if(store().current())panel.append(nameEditor(words));
      else panel.append(make('p','first-menu-notice',words.noProfile));
      const backupOrigin=dialog;
      const backup=career().backupControls?.(()=>{
        // Import selects the new career; a previous name field or saves list
        // must not silently edit that different player.
        if(dialog===backupOrigin&&dialog?.open&&view==='settings'){
          const importedNotice=backup.notice.textContent;
          draw('settings',true);
          const currentBackup=dialog.querySelector('.career-backup-group');
          if(currentBackup)currentBackup.open=true;
          const currentNotice=dialog.querySelector('.career-error');
          if(currentNotice)currentNotice.textContent=importedNotice;
        }else refreshProfile();
      });
      if(backup){backup.backup.classList.add('first-menu-profile');panel.append(backup.backup,backup.notice);}
      if(store().current()&&store().data.profiles.length>1)panel.append(savedAdventures(words,lang));
      dialog.replaceChildren(bar, heading, panel);
    } else {
      const oldScene=dialog.querySelector('.first-menu-scene');
      const scene = oldScene || make('div', 'first-menu-scene');
      if(!oldScene){
      const art = make('div', 'first-menu-art');
      art.setAttribute('role', 'img');
      art.setAttribute('aria-label', 'Glory of the Ring');
      // Open the modal on its artwork rather than preselecting Adventure.
      // The first real Tab still goes to Adventure and retains focus styling.
      art.tabIndex = -1;
      art.setAttribute('autofocus', '');
      art.append(make('span', 'first-menu-gym-ceiling'), make('span', 'first-menu-logo-overlay'), logoChromaKey());
      if (window.CSS?.supports?.('-webkit-touch-callout', 'none') || /iPhone|iPad|iPod/.test(navigator.userAgent)) {
        art.classList.add('first-menu-plain');
        art.append(plainHomeArt('hero'), plainHomeArt('logo'));
      }
      const profile = make('div', 'first-menu-home-profile');
      const name = make('span', 'first-menu-player-name', window.CareerProgress.displayName(store().current(), lang));
      name.dir = 'auto';
      name.title = name.textContent;
      profile.append(name);
      scene.append(art, profile);
      }
      scene.querySelector('.first-menu-adventure-back')?.remove();
      const choices = make('nav', 'first-menu-choices');
      if(page==='adventure'){
        back.classList.add('first-menu-adventure-back');
        const status=make('p','first-menu-notice');status.setAttribute('role','status');message(status);
        const go=menuRow(words.continueGame,()=>enter('adventure',{resumePosition:true}),true);
        const fresh=menuRow(words.newGame,async()=>{
          if(fresh.disabled)return;
          fresh.disabled=go.disabled=back.disabled=true;
          try {
            if(!store().current()&&!await career().ensureBootProfile()){draw('settings',true);return;}
            if(!await prepareEntry(dialog,undefined,fresh)){fresh.disabled=go.disabled=back.disabled=false;return;}
            await career().forkAdventure();enter('adventure',{freshAdventure:true});
          }
          catch(err){fresh.disabled=go.disabled=back.disabled=false;message(status,errorCopy(words,err));}
        },true);
        go.dataset.adventureAction='continue';fresh.dataset.adventureAction='new';
        scene.append(back);choices.append(go,fresh,status);
      }else{
        for (const mode of entries) {
          const row = menuRow(window.GameModes.copy[lang][mode], () => mode === 'adventure' ? draw('adventure', true) : enter(mode), true);
          row.dataset.entry = mode;
          choices.append(row);
        }
        const settings = menuRow(words.settings, () => draw('settings', true), true);
        settings.classList.add('first-menu-settings-row');
        choices.append(settings);
      }
      if(oldScene)dialog.querySelector('.first-menu-choices').replaceWith(choices);
      else dialog.replaceChildren(scene, choices);
    }
    dialog.querySelector('.first-menu-version')?.remove();
    const version = window.APP_VERSION?.number;
    if (page === 'home' && typeof version === 'string' && version) {
      const badge = make('span', 'first-menu-version');
      const caption = ({ he: 'גרסה', ru: 'Версия' })[lang] || 'Version';
      const accessible = make('span', 'first-menu-version-label', caption + ' ' + version);
      accessible.dir = 'auto';
      const display = make('bdi', '', 'v' + version);
      display.setAttribute('aria-hidden', 'true');
      badge.append(accessible, display);
      dialog.append(badge);
    }
    dialog.dataset.menuPage = page;
    syncMenuMotion();
    dialog.classList.toggle('first-menu-settings-open', page === 'settings');
    if (focus) (back || dialog.querySelector('.first-menu-art'))?.focus({preventScroll:true});
  }
  function show() {
    if (!window.ringfighterGame?.store || !window.GameModes) return false;
    if (dialog?.open) return true;
    dialog?.remove();
    dialog = make('dialog', 'first-menu');
    dialog.dir = 'ltr';
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (pendingChoice) clearChoice();
      else if (view !== 'home') { if(!dialog.querySelector('[data-adventure-action=new]:disabled'))draw('home',true); }
      else resume();
    });
    draw();
    document.body.append(dialog);
    dialog.showModal();
    window.app?.audio?.releaseSceneSamples?.();
    syncMenuMotion();
    const art=dialog.querySelector('.first-menu-art');
    if(art&&document.activeElement!==art)art.focus({preventScroll:true});
    return true;
  }
  let optionsBox = null;
  async function returnToMainMenu(){
    const game=window.ringfighterGame,e=window.app?.engine;if(!game||!e)return false;
      if(window.FreeWalk?.playing){
        window.FreeWalk.close('quiet');
        if(window.FreeWalk.playing)return; // a pending maze close/payment stays in the live walk
      }
      window.AdventureOldTown?.leave?.();
      window.AcademyStage?.stop?.();
      try {await e.career.finish?.();} catch { /* persisted work remains intact */ }
      game.close?.();game.activity=false;window.GameModes?.clearRound?.();
      if(e.targetMode==='fight')window.trainingControls?.chooseTarget?.('none');
      // Park active scene-owned training resources. A retired rope drill
      // cannot keep its old boost clock or attached hand gear on Home.
      const mountedMode=e.arena?.mode;
      if(mountedMode==='rope'){e.ropeTrick=null;e.pendingRopeTrick=null;}
      if(['heavy','dummy','speed','rope','pads'].includes(mountedMode))e.arena.setTarget('none');
      e.arena?.releaseInactiveHeavy?.();
      e.arena?.releaseInactiveDummy?.();
      e.arena?.releaseInactiveSpeed?.();
      e.isPlaying=false;e.lastRenderStamp=null;window.app.updatePlayBtnText?.();
      window.gotrBoot?.adventure?.(null);
      show();
    return true;
  }
  function options({walk=false,openDevMissions=null}={}) {
    if(dialog?.open || optionsBox?.open || !store().current())return false;
    const game=window.ringfighterGame,e=window.app.engine,words=labels[window.app.lang]||labels.en;
    const old=e.isPlaying,parent=walk&&document.querySelector('dialog.free-walk[open]');
    const box=optionsBox=make('dialog','game-player-options');
    box.lang=window.app.lang;box.dir='ltr';box.setAttribute('aria-label',words.options);
    let leaving=false;
    if(!walk){e.isPlaying=false;e.lastRenderStamp=null;window.app.updatePlayBtnText?.();}
    const resume=menuRow(words.resume,()=>box.close());
    const home=menuRow(words.mainMenu,async()=>{
      if(leaving)return;
      leaving=true;box.close();
      await returnToMainMenu();
    });
    resume.dataset.option='resume';home.dataset.option='home';
    box.append(make('h2','',words.options),resume,home);
    if(walk&&typeof openDevMissions==='function'&&window.AdventureOldTown?.devMode?.()){
      const missions=menuRow(words.devMissions,()=>{if(leaving||!window.AdventureOldTown?.devMode?.())return;leaving=true;box.close();openDevMissions();});
      missions.dataset.option='dev-missions';box.append(missions);
    }
    box.addEventListener('close',()=>{
      if(!leaving&&!walk){e.isPlaying=old;e.lastRenderStamp=null;window.app.updatePlayBtnText?.();}
      box.remove();if(optionsBox===box)optionsBox=null;
    },{once:true});
    (parent||document.body).append(box);box.showModal();
    resume.focus({preventScroll:true});return true;
  }
  function refreshProfile(){
    const name=dialog?.querySelector('.first-menu-player-name');
    if(name){name.textContent=window.CareerProgress.displayName(store().current(),window.app.lang);name.title=name.textContent;}
  }
  // Other tabs commit asynchronously. Keep the read-only Home badge and the
  // open Settings list consistent with the refreshed store without throwing
  // away an unsaved name or a not-yet-applied save selection.
  function syncExternalProfile(){
    if(!dialog?.open)return;
    refreshProfile();
    if(view!=='settings')return;
    const profile=store().current(),input=dialog.querySelector('#first-menu-profile-name');
    if((input?.dataset.profileId||null)!==(profile?.id||null)){draw('settings',true);return;}
    if(!profile)return;
    if(input.dataset.savedName!==profile.name){
      const wasPristine=input.value===input.dataset.savedName;
      input.dataset.savedName=profile.name;
      if(wasPristine){input.value=profile.name;const status=input.closest('form')?.querySelector('.first-menu-notice');if(status)message(status);}
    }
    const lang=labels[window.app.lang]?window.app.lang:'en',words=labels[lang],box=dialog.querySelector('.first-menu-saves');
    if(store().data.profiles.length>1){if(box){const select=box.querySelector('select');savedOptions(select,words,lang,select.value);}else dialog.querySelector('.first-menu-settings').append(savedAdventures(words,lang));}
    else box?.remove();
  }
  window.GameMainMenu = { show, options, returnToMainMenu, refreshProfile, syncExternalProfile, optionLabel:()=> (labels[window.app?.lang]||labels.en).options };
})();
