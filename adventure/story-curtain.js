/* The dark curtain between two story scenes (Chapter 2). A film, the city, a card and a bout are different windows over one shared picture of the
 * gym; whenever one closed before the next was up, the player saw the menu bar and a lion standing in the gym. The curtain hangs in front of that
 * picture (and behind every window) from the first story scene on, and opens only for a bout or drill that is really running.
 * It can never stay for good: with no window over it and nothing running it leaves by itself (LEAVE). StoryCurtain.up() / down() / .shown */
(() => {
  'use strict';
  const LEAVE = 4000, WAIT = 700, EVERY = 60, T = { en: 'Loading…', he: 'טוען…', ru: 'Загрузка…' };
  let el = null, idle = 0, timer = null;
  const now = () => performance.now(), open = () => document.querySelector('dialog[open]');
  /** The shared picture is the scene itself: a bout or a drill of the story runs on it. */
  function live() {
    const r = window.AdventureOldTown?.run, e = window.app?.engine; if (!r || r.ended) return false;
    return !!(r.view && r.view === e?.arena?.fightView || e?.career?.active);
  }
  const away = () => document.querySelector('dialog[open]:is(#firstMenu,.first-menu,.adv-dialog)') || document.body.classList.contains('first-menu-open');
  function tick() {
    if (!el) return;
    if (live() || away()) return down();
    if (open()) { idle = 0; el.dataset.wait = 'false'; return; }
    if (!idle) { idle = now(); return; }
    el.dataset.wait = String(now() - idle > WAIT); if (now() - idle > LEAVE) down();
  }
  function up() {
    let ch2 = false; try { ch2 = !!window.StoryFlow?.chapterOpen?.(window.ringfighterGame?.store?.game?.(), 2); } catch { /* no save yet */ }
    if (!ch2) return; idle = 0; if (el) { el.classList.remove('going'); return; }
    el = document.createElement('div'); el.id = 'storyCurtain'; el.setAttribute('role', 'status'); el.dataset.wait = 'false';
    const p = document.createElement('p'); p.textContent = T[window.app?.lang] || T.en; el.append(p); document.body.append(el); timer = setInterval(tick, EVERY);
  }
  function down() {
    if (!el) return; clearInterval(timer); const gone = el; el = null; gone.classList.add('going'); setTimeout(() => gone.remove(), 280);
  }
  window.StoryCurtain = { up, down, live, get shown() { return !!el; } };
})();
