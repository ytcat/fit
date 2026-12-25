/* The controls of a mini-game in which he boxes: the four punch buttons of every fight (same places, colours and words as fighter-pad.js, dressed by the game's own fighter-pad.css), and a swipe anywhere on the picture to get away. No joystick, no cross.
 *   Swipe left, right: step away ; down: duck ; up: guard, held as long as the finger stays (at least .7 s). A tap on the moving arrow does the same as the swipe it shows
 *   const pad = new FightPad(host, { lang, press: (control, source) => {}, release: control => {} });   control: 'left' | 'right' | 'up' | 'down' | 'jab' | 'cross' | 'hook' | 'uppercut'
 *   pad.light('hook' | 'left' | null)   the button that is called for glows, or a finger shows the swipe ; pad.show(true | false) ; pad.dispose()
 *   FightPad.spots(w, h) -> { control: { x, y, r } }   where the buttons and the swiping finger stand in a portrait picture (also for a film, where there is no page)
 * Keyboard as in a fight: arrows, J jab, H cross, K hook, L uppercut. */
(() => {
  'use strict';
  const WORDS = {
    en: { pad: 'Fighter controls', jab: 'Jab', cross: 'Cross', hook: 'Hook', uppercut: 'Uppercut' },
    he: { pad: 'שליטה במתאגרף', jab: 'Jab', cross: 'Cross', hook: 'Hook', uppercut: 'Uppercut' },
    ru: { pad: 'Управление боксёром', jab: 'Джеб', cross: 'Кросс', hook: 'Hook', uppercut: 'Uppercut' },
  };
  /** The swipe: a broad arrow that points up, to be turned. */
  const ARROW = 'M0-33 21-9H9.5V22a9.5 9.5 0 0 1-19 0V-9H-21Z', TURN = { up: 0, right: 90, down: 180, left: -90 };
  const sign = a => `<svg viewBox="-54 -54 108 108" focusable="false" style="transform:rotate(${a}deg)"><g><path d="${ARROW}" fill="#ffd9a0" stroke="#7a4312" stroke-width="2" stroke-linejoin="round"/></g></svg>`;
  const CSS = '.mg-pad{position:absolute;inset:0;pointer-events:none}.mg-pad .fp-btn{pointer-events:auto}.mg-swipe{position:absolute;width:108px;height:108px;margin:-54px 0 0 -54px;opacity:0;transition:opacity .12s;pointer-events:none}.mg-swipe[data-on="1"]{opacity:1}.mg-swipe svg{width:100%;height:100%;overflow:visible;filter:drop-shadow(0 0 9px rgba(255,170,80,.85)) drop-shadow(0 2px 3px #000)}.mg-swipe g{animation:mgSwipe .8s ease-out infinite}@keyframes mgSwipe{0%{transform:translateY(16px);opacity:.25}35%{opacity:1}75%{transform:translateY(-14px);opacity:1}100%{transform:translateY(-18px);opacity:0}}.mg-swipe[data-done="1"] g{animation:none;transform:translateY(-12px)}';
  const FIST = 'M13 11h5.3l3.6-2.9a2.1 2.1 0 0 1 1.6-.4l3.9.4 3.5 2.8 1.1 3.3-.4 3.4-2.6 3.7-5.3 1.6-5.1-1.6H13Zm8 2.2 3.2-.5 3.3 1.1m-4.8 2.2 4.1.7m-5.1 2.3 3.8 1.1M7.4 12.4H13v7.5H7.4z';
  const ART = { jab: [0, 'M1.8 12.5h3.8m-4.2 3.7h4.2m-3 3.8h3'], hook: [-28, 'M4 23c-2-5 1-10 5-12m-5 16c-1.6-2-2-5-1.6-7.4M4 8.5c2-2 4.6-3 8-3'], cross: [-26, 'M1.5 11h4m-4.7 4h4.7m-3.1 4h3.1'], uppercut: [-59, 'M3 19.5c2.4-6.1 6.7-7.8 10-8.5M4.6 23.1c1.8-4 3.7-5 6-5.8M1.5 15.8c1.2-3.7 3.2-6 6.6-7.3'] };
  const COLOUR = { jab: ['#67e7f2', '#174b54'], cross: ['#ffbc5f', '#583618'], hook: ['#ff6e64', '#612426'], uppercut: ['#b98cff', '#41256b'] }, SWIPES = ['up', 'right', 'left', 'down'], PUNCHES = ['uppercut', 'jab', 'cross', 'hook'], KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyJ: 'jab', KeyH: 'cross', KeyK: 'hook', KeyL: 'uppercut' };
  const glyph = id => `<svg class="fp-fist" viewBox="-1 0 36 32" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><g transform="${ART[id][0] ? `rotate(${ART[id][0]} 20 17)` : ''}"><path class="fp-fist-trail" d="${ART[id][1]}"/><path class="fp-fist-drawing" d="${FIST}"/></g></svg>`;
  const make = (tag, cls) => { const n = document.createElement(tag); if (cls) n.className = cls; return n; };
  class FightPad {
    constructor(host, o = {}) {
      this.o = o; this.host = host; this.w = WORDS[o.lang] || WORDS.en; this.on = true; this.b = {}; this.cap = {}; this.off = []; this.timers = new Set(); this.finger = null; this.held = new Set();
      const pad = this.el = make('div', 'fighter-pad mg-pad'), right = make('div', 'fp-zone fp-right'), arc = make('div', 'fp-arc'), sf = make('div', 'fp-strike-face');
      pad.dir = 'ltr'; pad.setAttribute('role', 'group'); pad.setAttribute('aria-label', this.w.pad); pad.setAttribute('data-split', 'true'); if (!document.getElementById('mg-pad-css')) { const c = make('style'); c.id = 'mg-pad-css'; c.textContent = CSS; document.head.append(c); }
      const z = this.sign = make('div', 'mg-swipe'); z.setAttribute('aria-hidden', 'true');
      for (const k of PUNCHES) { const b = make('button', 'fp-btn'), i = make('span', 'fp-strike-ink'), c = make('span', 'fp-label'); b.type = 'button'; b.dataset.pad = k; i.innerHTML = glyph(k); c.dir = 'auto'; c.textContent = this.w[k]; b.setAttribute('aria-label', this.w[k]); i.append(c); b.append(i); sf.append(b); this.b[k] = b; this.cap[k] = c; this.punch(b, k); }
      arc.append(sf); right.append(arc); pad.append(z, right); host.append(pad); this.swipe(); this.listen(window, 'resize', () => this.size()); this.size();
      this.listen(document, 'keydown', e => { const k = KEYS[e.code]; if (!k || !this.on || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat && !this.held.has(k)) this.down(k, 'key'); }, true); this.listen(document, 'keyup', e => { const k = KEYS[e.code]; if (k && this.held.has(k)) this.up(k); }, true);
      const go = () => this.letGo(); this.listen(window, 'blur', go); this.listen(document, 'visibilitychange', () => { if (document.hidden) go(); });
    }
    listen(n, t, f, c) { n.addEventListener(t, f, c); this.off.push(() => n.removeEventListener(t, f, c)); }
    byKey(e) { return e.detail === 0 && !e.pointerType && !e.sourceCapabilities?.firesTouchEvents; }
    down(k, src = 'pad') { if (!this.on) return; this.held.add(k); if (this.b[k]) this.b[k].dataset.pressed = 'true'; else this.point(k, true); this.o.press?.(k, src); }
    up(k) { if (!this.held.delete(k)) return; if (this.b[k]) this.b[k].dataset.pressed = 'false'; this.o.release?.(k); }
    tap(k) { this.down(k, 'key'); setTimeout(() => this.up(k), 120); }
    letGo() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); for (const k of [...this.held]) this.up(k); this.finger = null; }
    later(ms, f) { const t = setTimeout(() => { this.timers.delete(t); f(); }, ms); this.timers.add(t); }
    /** The sign of a swipe: moving while it is asked for, still for a moment when it was done. */
    point(k, done) { const z = this.sign; if (k) z.innerHTML = sign(TURN[k]); z.dataset.done = done ? '1' : '0'; z.dataset.on = k ? '1' : '0'; if (done) this.later(260, () => { const l = this.lit; if (l && TURN[l] !== undefined) this.point(l); else z.dataset.on = '0'; }); }
    punch(b, k) { this.listen(b, 'pointerdown', e => { if (e.button > 0) return; e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { /* not everywhere */ } this.down(k); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.listen(b, t, () => this.up(k)); this.listen(b, 'click', e => { if (this.byKey(e)) this.tap(k); }); this.listen(b, 'contextmenu', e => e.preventDefault()); }
    /** One finger anywhere on the picture: the way it goes counts as soon as it is clear, without lifting. */
    swipe() {
      const h = this.host, far = () => Math.max(18, Math.min(34, h.getBoundingClientRect().width * .062)); let x0 = 0, y0 = 0, dir = null, t0 = 0;
      const start = e => { if (!this.on || e.button > 0 || e.target?.closest?.('button') || this.finger !== null) return; this.finger = e.pointerId; x0 = e.clientX; y0 = e.clientY; dir = null; try { h.setPointerCapture(e.pointerId); } catch { /* not everywhere */ } };
      const move = e => { if (e.pointerId !== this.finger) return; const x = e.clientX - x0, y = e.clientY - y0; if (Math.hypot(x, y) < far()) return; const k = Math.abs(x) > Math.abs(y) ? x < 0 ? 'left' : 'right' : y < 0 ? 'up' : 'down'; x0 = e.clientX; y0 = e.clientY; if (k === dir) return; if (dir) this.up(dir); dir = k; t0 = Date.now(); this.down(k); };
      const end = e => { if (e.pointerId !== this.finger) return; this.finger = null; const k = dir; dir = null; if (!k) { const p = this.place, r = h.getBoundingClientRect(); if (e.type === 'pointerup' && p && TURN[this.lit] !== undefined && Math.hypot(e.clientX - r.left - p.x, e.clientY - r.top - p.y) < 58) { const q = this.lit; this.down(q); this.later(q === 'up' ? 700 : 120, () => this.up(q)); } return; } const rest = (k === 'up' ? 700 : 120) - (Date.now() - t0); if (rest > 0) this.later(rest, () => { if (this.finger === null || dir !== k) this.up(k); }); else this.up(k); };
      this.listen(h, 'pointerdown', start); this.listen(h, 'pointermove', move); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.listen(h, t, end); for (const t of ['pointerup', 'pointercancel']) this.listen(document, t, end, true);
    }
    size() { const r = this.host.getBoundingClientRect(); if (!r.width) return; const p = r.width / r.height < .95, u = p ? Math.max(.82, Math.min(1, r.width / 390)) : r.height < 340 ? Math.max(.78, Math.min(.92, r.height / 310)) : Math.max(1, Math.min(1.35, Math.min(r.width / 1000, r.height / 465))); this.el.setAttribute('data-layout', p ? 'portrait' : r.height < 340 ? 'short' : 'wide'); this.el.style.setProperty('--u', u.toFixed(3)); const s = this.place = FightPad.spots(r.width, r.height).up; this.sign.style.left = s.x + 'px'; this.sign.style.top = s.y + 'px'; this.fit(); }
    /** A long word shrinks into its button, as in a fight. */
    fit() { for (const [k, c] of Object.entries(this.cap)) { c.style.removeProperty('--fp-fit-label'); const r = this.b[k].getBoundingClientRect(), l = c.getBoundingClientRect(); if (!r.width || !l.width) continue; const punch = !!ART[k], rad = r.width / 2 - (punch ? 3 : 0), dy = l.top + l.height / 2 - r.top - r.height / 2, room = punch ? 2 * Math.sqrt(Math.max(0, rad * rad - dy * dy)) - 1 : Math.max(1, r.width - 9); if (l.width > room && room > 0) c.style.setProperty('--fp-fit-label', Math.max(6, parseFloat(getComputedStyle(c).fontSize) * (room - 1) / l.width).toFixed(2) + 'px'); } }
    light(k) { if (k === this.lit) return; this.lit = k; for (const n in this.b) this.b[n].dataset.active = String(n === k); this.point(k && TURN[k] !== undefined ? k : null); }
    show(v) { v = !!v; if (v === this.on) return; this.on = v; this.el.hidden = !v; if (!v) this.letGo(); else this.size(); }
    /** The middle and half the width of each button, in pixels of the host. */
    spots() { const h = this.host.getBoundingClientRect(), o = {}; for (const k in this.b) { const r = this.b[k].getBoundingClientRect(); o[k] = { x: r.left + r.width / 2 - h.left, y: r.top + r.height / 2 - h.top, r: r.width / 2 }; } for (const k of SWIPES) o[k] = { ...FightPad.spots(h.width, h.height).up }; return o; }
    dispose() { this.letGo(); for (const f of this.off) f(); this.off.length = 0; this.el.remove(); }
  }
  /** The same places without a page (portrait). */
  FightPad.spots = (W, H) => { const u = Math.max(.82, Math.min(1, W / 390)), c = Math.max(143, 156 * u), g = c * .984, p = Math.max(52, 59 * u) / 2, b = H - 8 * u, X = 10 * u + c / 2, Y = b - c / 2, x = W - 8 * u - g / 2, y = b - g / 2, q = g / 2 - p; const f = { x: X + 4 * u, y: Y, r: 44 * u }; return { up: f, down: f, left: f, right: f, jab: { x, y: y - q, r: p }, uppercut: { x, y: y + q, r: p }, hook: { x: x - q, y, r: p }, cross: { x: x + q, y, r: p }, u, cluster: c, cx: X, cy: Y }; };
  /** The little fist of a punch button, drawn into a canvas: middle x, y and width. */
  FightPad.glyph = (c, id, x, y, w, col = COLOUR[id][0], k = 1) => { c.save(); c.translate(x, y); const z = w / 36; c.scale(z, z); c.translate(-17, -16); if (ART[id][0]) { c.translate(20, 17); c.rotate(ART[id][0] * Math.PI / 180); c.translate(-20, -17); } c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 3 * k; c.lineWidth = 1.65; c.lineCap = c.lineJoin = 'round'; c.globalAlpha *= .8; c.stroke(new Path2D(ART[id][1])); c.globalAlpha /= .8; c.stroke(new Path2D(FIST)); c.restore(); };
  window.FightPad = Object.assign(FightPad, { WORDS, ART, FIST, COLOUR, ARROW, TURN });
})();
