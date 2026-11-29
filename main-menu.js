(() => {
  const labels = {
    en: { back: 'Back', settings: 'Settings', language: 'Language', sound: 'Sound' },
    he: { back: 'חזרה', settings: 'הגדרות', language: 'שפה', sound: 'צליל' },
    ru: { back: 'Назад', settings: 'Настройки', language: 'Язык', sound: 'Звук' }
  };
  const languages = { en: 'English', he: 'עברית', ru: 'Русский' };
  const entries = ['adventure', 'train', 'fight', 'world', 'learn'];
  let dialog = null;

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
  function close() {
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
  function menuRow(label, action, primary = false) {
    const node = button('', 'first-menu-choice' + (primary ? ' first-menu-primary' : ''), action);
    const title = make('span', '', label);
    title.dir = 'auto';
    const arrow = make('span', 'first-menu-arrow', '›');
    arrow.setAttribute('aria-hidden', 'true');
    node.append(title, arrow);
    return node;
  }
  function draw(settings = false, focus = false) {
    const lang = labels[window.app.lang] ? window.app.lang : 'en';
    const words = labels[lang];
    dialog.lang = lang;
    dialog.setAttribute('aria-label', settings ? words.settings : 'Glory of the Ring');
    const bar = make('div', 'first-menu-bar');
    const back = button('←', 'first-menu-square', () => settings ? draw(false, true) : resume());
    back.setAttribute('aria-label', words.back);
    bar.append(back);
    if (settings) {
      const heading = make('h1', '', words.settings);
      const panel = make('section', 'first-menu-settings');
      const language = make('h2', '', words.language);
      const choices = make('div', 'first-menu-languages');
      for (const [code, name] of Object.entries(languages)) {
        const option = button(name, '', () => {
          document.getElementById('lang' + code.toUpperCase()).click();
          draw(true, true);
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
      panel.append(language, choices, sound);
      dialog.replaceChildren(bar, heading, panel);
    } else {
      const language = button(lang.toUpperCase(), 'first-menu-square first-menu-language', () => draw(true, true));
      language.setAttribute('aria-label', words.language);
      bar.append(language);
      const art = make('div', 'first-menu-art');
      art.setAttribute('role', 'img');
      art.setAttribute('aria-label', 'Glory of the Ring');
      const choices = make('nav', 'first-menu-choices');
      for (const mode of entries) {
        const row = menuRow(window.GameModes.copy[lang][mode], () => enter(mode), mode === 'adventure');
        row.dataset.entry = mode;
        choices.append(row);
      }
      choices.append(menuRow(words.settings, () => draw(true, true)));
      dialog.replaceChildren(bar, art, choices);
    }
    dialog.classList.toggle('first-menu-settings-open', settings);
    if (focus) back.focus();
  }
  function show() {
    if (!window.ringfighterGame?.store.current() || !window.GameModes) return false;
    if (dialog?.open) return true;
    dialog?.remove();
    dialog = make('dialog', 'first-menu');
    dialog.dir = 'ltr';
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (dialog.classList.contains('first-menu-settings-open')) draw(false, true);
      else resume();
    });
    draw();
    document.body.append(dialog);
    dialog.showModal();
    return true;
  }
  window.GameMainMenu = { show };
})();
