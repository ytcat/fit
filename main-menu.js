(() => {
  const labels = {
    en: { back: 'Back', settings: 'Settings', language: 'Language', sound: 'Sound', player: 'Player name', edit: 'Edit name', save: 'Save', cancel: 'Cancel', newGame: 'New Game', continueGame: 'Continue', saves: 'Saved adventure', keep: 'This starts a separate save. Your current adventure stays saved.', invalid: 'Enter a name. Choose a different one if it is already used.', saveError: 'Could not save. Check browser storage and try again.', saved: 'Name saved.' },
    he: { back: 'חזרה', settings: 'הגדרות', language: 'שפה', sound: 'צליל', player: 'שם השחקן', edit: 'עריכת שם', save: 'שמירה', cancel: 'ביטול', newGame: 'משחק חדש', continueGame: 'המשך', saves: 'הרפתקה שמורה', keep: 'ההרפתקה החדשה תישמר בנפרד. השמירה הקיימת תישאר.', invalid: 'יש להזין שם שאינו בשימוש.', saveError: 'השמירה נכשלה. כדאי לבדוק את אחסון הדפדפן ולנסות שוב.', saved: 'השם נשמר.' },
    ru: { back: 'Назад', settings: 'Настройки', language: 'Язык', sound: 'Звук', player: 'Имя игрока', edit: 'Изменить имя', save: 'Сохранить', cancel: 'Отмена', newGame: 'Новая игра', continueGame: 'Продолжить', saves: 'Сохранённая игра', keep: 'Будет создано отдельное сохранение. Текущее приключение останется.', invalid: 'Введите имя, которое ещё не используется.', saveError: 'Не удалось сохранить. Проверьте хранилище браузера.', saved: 'Имя сохранено.' }
  };
  const languages = { en: 'English', he: 'עברית', ru: 'Русский' };
  const entries = ['adventure', 'train', 'fight', 'world', 'learn'];
  const HOME_SELECTION_MS = 1000;
  let dialog = null, view = 'home', pendingHomeChoice = null;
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
    const input = nameField(words, store().current().name);
    input.id = 'first-menu-profile-name';
    title.htmlFor = input.id;
    const status = make('p', 'first-menu-notice');
    status.setAttribute('role', 'status'); message(status);
    const save = button(words.save, 'first-menu-compact', () => {});
    save.type = 'submit';
    form.addEventListener('submit', event => {
      event.preventDefault();
      try {
        const profile = career().editPlayerName(input.value);
        input.value = profile.name;
        message(status, words.saved);
      } catch (err) { message(status, errorCopy(words, err)); }
    });
    input.addEventListener('input', () => message(status));
    row.append(input, save);
    form.append(title, row, status);
    return form;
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

  function adventurePanel(words, lang, makeNew) {
    const panel = make('section', 'first-menu-settings first-menu-adventure');
    const status = make('p', 'first-menu-notice'); status.setAttribute('role','status'); message(status);
    if (!makeNew) {
      const label = make('label', 'first-menu-save-label', words.saves);
      const select = make('select', 'first-menu-name-input');
      select.setAttribute('aria-label', words.saves);
      for (const p of store().data.profiles) {
        const option = make('option', '', window.CareerProgress.displayName(p, lang));
        option.value = p.id; option.selected = p.id === store().current().id; select.append(option);
      }
      label.append(select); panel.append(label);
      const resumeSave = menuRow(words.continueGame, () => {
        try { if (select.value !== store().current().id) career().activateProfile(select.value); }
        catch (err) { message(status, errorCopy(words, err)); return; }
        enter('adventure');
      });
      resumeSave.dataset.adventureAction = 'continue';
      const newGame = menuRow(words.newGame, () => draw('new', true));
      newGame.dataset.adventureAction = 'new';
      panel.append(resumeSave, newGame);
    } else {
      const form = make('form', 'first-menu-new-form');
      const input = nameField(words, '');
      const label = make('label', 'first-menu-save-label', words.player); label.append(input);
      form.append(make('p', '', words.keep), label);
      const start = menuRow(words.newGame, () => {});
      start.type = 'submit'; start.dataset.adventureAction = 'start';
      form.append(start);
      form.addEventListener('submit', event => {
        event.preventDefault();
        try { career().createAdventure(input.value); }
        catch (err) { message(status, errorCopy(words, err)); return; }
        enter('adventure');
      });
      panel.append(form);
    }
    panel.append(status); return panel;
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
  function clearHomeChoice() {
    if (!pendingHomeChoice) return;
    window.clearTimeout(pendingHomeChoice.timer);
    pendingHomeChoice.row.classList.remove('is-selected');
    pendingHomeChoice = null;
  }
  function close() {
    clearHomeChoice();
    const open = dialog;
    dialog = null;
    open?.close();
    open?.remove();
  }
  function resume() {
    close();
    const game = window.ringfighterGame;
    if (game.modalTab || game.activity) return;
    if (window.gotrBoot?.mode() === 'train') game.activity = true;
    else game.home();
  }
  function enter(mode) {
    close();
    const game = window.ringfighterGame;
    const options = window.app.engine.fightOptions;
    window.GameModes.go(mode);
    if (mode !== 'fight') return;
    const setup = document.querySelector('dialog.fight-dialog[open]');
    setup?.addEventListener('close', () => {
      if (options === window.app.engine.fightOptions) show();
    }, { once: true });
  }
  function menuRow(label, action, delayed = false) {
    const node = button('', 'first-menu-choice', () => {
      if (!delayed) { action(); return; }
      if (pendingHomeChoice || view !== 'home' || !dialog?.open) return;
      const origin = dialog;
      node.classList.add('is-selected');
      const timer = window.setTimeout(() => {
        if (pendingHomeChoice?.row !== node) return;
        clearHomeChoice();
        if (dialog === origin && origin.open && node.isConnected && view === 'home') action();
      }, HOME_SELECTION_MS);
      pendingHomeChoice = { row: node, timer };
    });
    const title = make('span', '', label);
    title.dir = 'auto';
    const arrow = make('span', 'first-menu-arrow', '›');
    arrow.setAttribute('aria-hidden', 'true');
    node.append(title, arrow);
    return node;
  }
  function draw(page = 'home', focus = false) {
    clearHomeChoice();
    view = page;
    const lang = labels[window.app.lang] ? window.app.lang : 'en';
    const words = labels[lang];
    dialog.lang = lang;
    const title = page === 'settings' ? words.settings : page === 'new' ? words.newGame : page === 'adventure' ? window.GameModes.copy[lang].adventure : 'Glory of the Ring';
    dialog.setAttribute('aria-label', title);
    const bar = make('div', 'first-menu-bar');
    const back = page === 'home' ? null : button('←', 'first-menu-square', () => draw(page === 'new' ? 'adventure' : 'home', true));
    if (back) { back.setAttribute('aria-label', words.back); bar.append(back); }
    if (page === 'settings') {
      const heading = make('h1', '', words.settings);
      const panel = make('section', 'first-menu-settings');
      const language = make('h2', '', words.language);
      const choices = make('div', 'first-menu-languages');
      for (const [code, name] of Object.entries(languages)) {
        const option = button(name, '', () => {
          document.getElementById('lang' + code.toUpperCase()).click();
          draw('settings', true);
        });
        option.lang = code;
        option.dir = 'auto';
        option.setAttribute('aria-pressed', String(code === lang));
        choices.append(option);
      }
      const audio = window.app.audio;
      const sound = button(words.sound, 'first-menu-sound', () => {
        audio.muted = !audio.muted;
        if (audio.output) audio.output.gain.setTargetAtTime(audio.muted ? 0 : .82, audio.ctx.currentTime, .01);
        if (audio.muted && audio.crowdGain) audio.crowdGain.gain.setTargetAtTime(0, audio.ctx.currentTime, .01);
        if (!audio.muted) audio.init(true);
        audio.onState?.();
        sound.setAttribute('aria-checked', String(!audio.muted));
      });
      sound.setAttribute('role', 'switch');
      sound.setAttribute('aria-checked', String(!audio.muted));
      panel.append(language, choices, sound, nameEditor(words));
      dialog.replaceChildren(bar, heading, panel);
    } else if (page === 'adventure' || page === 'new') {
      dialog.replaceChildren(bar, make('h1', '', title), adventurePanel(words, lang, page === 'new'));
    } else {
      const scene = make('div', 'first-menu-scene');
      const art = make('div', 'first-menu-art');
      art.setAttribute('role', 'img');
      art.setAttribute('aria-label', 'Glory of the Ring');
      art.append(make('span', 'first-menu-gym-ceiling'), make('span', 'first-menu-logo-overlay'), logoChromaKey());
      const profile = make('div', 'first-menu-home-profile');
      const name = make('span', 'first-menu-player-name', window.CareerProgress.displayName(store().current(), lang));
      name.dir = 'auto';
      name.title = name.textContent;
      profile.append(name);
      scene.append(art, profile);
      const choices = make('nav', 'first-menu-choices');
      for (const mode of entries) {
        const row = menuRow(window.GameModes.copy[lang][mode], () => mode === 'adventure' ? draw('adventure', true) : enter(mode), true);
        row.dataset.entry = mode;
        choices.append(row);
      }
      const settings = menuRow(words.settings, () => draw('settings', true), true);
      settings.classList.add('first-menu-settings-row');
      choices.append(settings);
      dialog.replaceChildren(scene, choices);
    }
    dialog.dataset.menuPage = page;
    dialog.classList.toggle('first-menu-settings-open', page === 'settings');
    if (focus) (back || dialog.querySelector('[data-entry=adventure]'))?.focus({preventScroll:true});
  }
  function show() {
    if (!window.ringfighterGame?.store.current() || !window.GameModes) return false;
    if (dialog?.open) return true;
    dialog?.remove();
    dialog = make('dialog', 'first-menu');
    dialog.dir = 'ltr';
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (pendingHomeChoice) clearHomeChoice();
      else if (view !== 'home') draw(view === 'new' ? 'adventure' : 'home', true);
      else resume();
    });
    draw();
    document.body.append(dialog);
    dialog.showModal();
    return true;
  }
  window.GameMainMenu = { show };
})();
