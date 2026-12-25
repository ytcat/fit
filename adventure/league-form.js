/* The Junior League form (Chapter 2): one sheet of paper with three empty stamp boxes and an empty "Corner" line. It is the chapter's tracker:
 * the same drawing is the card the player opens, the paper in the characters' hands (league-stage.js) and the page pinned to the gym wall.
 * Everything on it is read from the save (AdventureProgress), nothing is stored here.
 * LeagueForm.state(game) -> { has, stamps: [bool x3], signed, count, raccoon } ; .paint(canvas, state, { lang, name, fresh, k }) ;
 * .open({ fresh, onClose }) shows the card, `fresh` = the stamp (0..2) or 'corner' that lands now. */
(() => {
  const L = (en, he, ru) => ({ en, he, ru }), root = typeof window !== 'undefined' ? window : globalThis, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const W = 540, H = 760, INK = '#24303f';
  const TEXT = {
    title: L('GLORYLAND JUNIOR LEAGUE', 'ליגת הנוער של גלורילנד', 'ЮНИОРСКАЯ ЛИГА ГЛОРИЛЕНДА'), sub: L('Boxer’s form', 'טופס מתאגרף', 'Бланк боксёра'), name: L('Boxer', 'מתאגרף', 'Боксёр'), corner: L('Corner', 'איש פינה', 'Угол'), taught: L('Who taught you to box?', 'מי לימד אותך להתאגרף?', 'Кто научил тебя боксировать?'),
    stamps: [L('Vix, Market Row', 'ויקס, שדרת השוק', 'Викс, Рыночный ряд'), L('The market stalls', 'דוכני השוק', 'Прилавки рынка'), L('The crowd circle', 'מעגל הקהל', 'Круг зрителей')],
    small: L('Three stamps and a corner. No corner, no fight.', 'שלוש חותמות ואיש פינה. אין פינה, אין קרב.', 'Три печати и угол. Нет угла — нет боя.'),
    close: L('Fold it up', 'לקפל ולשמור', 'Сложить и убрать'), open: L('League form', 'טופס הליגה', 'Бланк лиги'), empty: L('empty', 'ריק', 'пусто'), done: L('stamped', 'הוחתם', 'есть'), bruno: L('Bruno', 'ברונו', 'Бруно')
  };
  const NOTE = {
    start: L('Vix has the first stamp. She is at the stalls on Market Row.', 'החותמת הראשונה אצל ויקס, ליד הדוכנים בשדרת השוק.', 'Первая печать у Викс, у прилавков Рыночного ряда.'),
    1: L('That’s your first stamp. Two more to go.', 'זאת החותמת הראשונה שלך. נשארו עוד שתיים.', 'Это твоя первая печать. Осталось ещё две.'),
    2: L('Mrs. Hazel gave you the second stamp. One more to go.', 'גברת הייזל נתנה לך את החותמת השנייה. נשארה עוד אחת.', 'Миссис Хейзел поставила тебе вторую печать. Осталась ещё одна.'),
    3: L('You have all three stamps, but still nobody in your corner.', 'יש לך את כל שלוש החותמות, אבל עדיין אף אחד לא בפינה שלך.', 'У тебя есть все три печати, но в углу всё ещё никого.'),
    corner: L('Bruno signed it. You’re not alone in there anymore.', 'ברונו חתם. אתה כבר לא לבד שם.', 'Бруно подписал. Теперь ты там не один.')
  };
  const lang = () => ['he', 'ru'].includes(root.app?.lang) ? root.app.lang : 'en', T = (o, l = lang()) => o[l] || o.en;

  function state(g) {
    const A = root.AdventureProgress, a = g?.adventure, star = id => (a?.missions?.[id]?.stars || 0) > 0, boss = a?.bosses?.king_hyena, F = root.StoryFlow;
    const stamps = [star('clean_hands'), star('whistle_chase'), star('crowd_circle')], step = F?.find?.('league_form');
    return { has: !!(step && F.doneOf(g, step)), stamps, count: stamps.filter(Boolean).length, signed: !!(boss && (boss.wins > 0 || boss.losses > 0 && star('laugh_drill'))), raccoon: a?.league?.raccoon || null, won: !!A?.bossWon?.(g, 'king_hyena') };
  }

  /* ---------------------------------------------------------------- the drawing */
  const isHe = s => /[\u0590-\u05FF]/.test(s);
  function label(c, s, x, y, size, o = {}) {
    c.save(); c.font = `${o.weight || 700} ${size}px ${o.family || '"Inter","Segoe UI",system-ui,sans-serif'}`; c.fillStyle = o.color || INK; c.textBaseline = 'middle'; c.direction = isHe(s) ? 'rtl' : 'ltr'; c.textAlign = o.align || 'center';
    let z = size; while (o.max && z > 9 && c.measureText(s).width > o.max) { z--; c.font = c.font.replace(/\d+(\.\d+)?px/, z + 'px'); } c.fillText(s, x, y); c.restore();
  }
  const noise = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
  // each stamp has its own ink, border and picture, so three stamps never look like three ticks
  const INKS = ['#b8431f', '#3d7a3a', '#5b2f86'];
  const PICTURE = [
    c => { c.beginPath(); c.moveTo(-26, -24); c.lineTo(-12, -8); c.lineTo(12, -8); c.lineTo(26, -24); c.lineTo(24, 6); c.lineTo(0, 28); c.lineTo(-24, 6); c.closePath(); c.fill(); c.globalCompositeOperation = 'destination-out'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 10, 3, 3.4, 2.4, s * .5, 0, 7); c.fill(); } c.beginPath(); c.arc(0, 21, 3, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over'; }, // a fox
    c => { c.beginPath(); c.moveTo(0, -20); c.bezierCurveTo(14, -18, 10, -4, 18, 6); c.bezierCurveTo(28, 24, 10, 30, 0, 29); c.bezierCurveTo(-10, 30, -28, 24, -18, 6); c.bezierCurveTo(-10, -4, -14, -18, 0, -20); c.fill(); c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(2, -29, 8, -32); c.stroke(); c.beginPath(); c.ellipse(13, -24, 9, 4, -.5, 0, 7); c.fill(); }, // Mrs. Hazel's pear
    c => { for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; c.beginPath(); c.arc(Math.cos(a) * 27, Math.sin(a) * 27, 5, 0, 7); c.fill(); } c.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 6.5 : 15; c[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); } // the ring of people
  ];
  let scratch = null;
  function stamp(c, i, x, y, r, k = 1, l = lang()) {
    const S = 240; scratch = scratch || document.createElement('canvas'); scratch.width = scratch.height = S; const s = scratch.getContext('2d'), ink = INKS[i]; s.setTransform(1, 0, 0, 1, 0, 0); s.globalAlpha = 1; s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, S, S); s.translate(S / 2, S / 2); s.fillStyle = s.strokeStyle = ink; s.lineWidth = 6; s.scale(1.12, 1.12);
    if (i === 1) { s.beginPath(); for (let q = 0; q <= 36; q++) { const a = q / 36 * Math.PI * 2, rr = 88 + (q % 2 ? 6 : 0); s[q ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } s.closePath(); s.stroke(); } else if (i === 2) { s.beginPath(); for (let q = 0; q < 8; q++) { const a = (q + .5) / 8 * Math.PI * 2; s[q ? 'lineTo' : 'moveTo'](Math.cos(a) * 94, Math.sin(a) * 94); } s.closePath(); s.stroke(); } else { s.beginPath(); s.arc(0, 0, 90, 0, 7); s.stroke(); }
    s.lineWidth = 2.4; s.beginPath(); s.arc(0, 0, 76, 0, 7); s.stroke(); s.save(); s.translate(0, -14); s.scale(1.15, 1.15); PICTURE[i](s); s.restore();
    label(s, [T(L('VIX', 'ויקס', 'ВИКС'), l), T(L('THE STALLS', 'הדוכנים', 'ПРИЛАВКИ'), l), T(L('THE CIRCLE', 'המעגל', 'КРУГ'), l)][i], 0, 45, 19, { color: ink, weight: 900, max: 104 });
    s.globalCompositeOperation = 'destination-out'; for (let q = 0; q < 260; q++) { s.globalAlpha = .25 + .6 * noise(q, i + 9); s.fillRect(noise(q, 1 + i) * 220 - 110, noise(q, 2 + i) * 220 - 110, 1 + 5 * noise(q, 3), 1 + 2 * noise(q, 4)); } s.globalAlpha = 1; s.globalCompositeOperation = 'source-over'; // worn rubber
    c.save(); c.translate(x, y); c.rotate([-.16, .1, -.07][i]); c.globalAlpha *= .9; const d = r * 2 * k; c.drawImage(scratch, -d / 2, -d / 2, d, d); c.restore();
  }
  function paint(canvas, st, o = {}) {
    const l = o.lang || lang(), c = canvas.getContext('2d'), sx = canvas.width / W, sy = canvas.height / H, fresh = o.fresh, k = o.k ?? 1; c.setTransform(sx, 0, 0, sy, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, W, H);
    c.fillStyle = '#f3ead2'; c.fillRect(0, 0, W, H); for (let i = 0; i < 420; i++) { c.fillStyle = i % 2 ? '#00000008' : '#ffffff33'; c.fillRect(noise(i, 1) * W, noise(i, 2) * H, 1 + noise(i, 3) * 5, 1); }
    c.strokeStyle = '#00000014'; c.lineWidth = 1.5; for (const y of [H / 3, H * 2 / 3]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } // folded in three in his pocket
    c.fillStyle = '#1f3559'; c.fillRect(0, 0, W, 108); c.fillStyle = '#d3a62c'; c.fillRect(0, 108, W, 5); label(c, T(TEXT.title, l), W / 2, 44, 30, { color: '#fff7e2', weight: 900, max: W - 48 }); label(c, T(TEXT.sub, l), W / 2, 81, 20, { color: '#f0d999', weight: 700 });
    const rtl = l === 'he', line = (text, y, value, sign, from = 170) => { const x0 = 40, x1 = W - 40; label(c, text, rtl ? x1 : x0, y, 20, { align: rtl ? 'right' : 'left', weight: 700, color: '#5a6472', max: from - x0 - 10 }); c.strokeStyle = '#24303f88'; c.lineWidth = 2; c.beginPath(); c.moveTo(rtl ? x0 : from, y + 17); c.lineTo(rtl ? W - from : x1, y + 17); c.stroke(); if (value) label(c, value, rtl ? (x0 + W - 170) / 2 : (170 + x1) / 2, y + (sign ? 0 : -1), sign ? 42 : 27, { max: 300, weight: sign ? 700 : 800, family: sign ? '"Segoe Script","Bradley Hand","Snell Roundhand","Comic Sans MS",cursive' : undefined, color: sign ? '#1c3f8f' : INK }); };
    line(T(TEXT.name, l), 156, o.name || '');
    const cx = [W * .27, W * .73, W / 2], cy = [278, 278, 462], R = 74;
    for (let i = 0; i < 3; i++) {
      c.save(); c.setLineDash([9, 7]); c.strokeStyle = '#24303f66'; c.lineWidth = 2.5; c.beginPath(); c.arc(cx[i], cy[i], R, 0, 7); c.stroke(); c.restore(); if (!st.stamps[i] || fresh === i && k > 2.2) label(c, String(i + 1), cx[i], cy[i], 52, { color: '#24303f2e', weight: 900 });
      label(c, T(TEXT.stamps[i], l), cx[i], cy[i] + R + 22, 18, { color: '#3b4656', max: 214 }); if (st.stamps[i]) { c.save(); if (fresh === i) c.globalAlpha = clamp(2.6 - k); stamp(c, i, cx[i], cy[i], R * 1.04, fresh === i ? k : 1, l); c.restore(); }
    }
    line(T(TEXT.taught, l), 604, '', false, 318); // nobody ever fills this one in
    line(T(TEXT.corner, l), 658, st.signed ? T(TEXT.bruno, l) : '', true); label(c, T(TEXT.small, l), W / 2, 720, 16, { color: '#5a6472', max: W - 60, weight: 600 });
    if (o.thumb) thumb(c, rtl);
  }
  /** Bruno's thumb on the sheet, stopped at the line nobody filled in (ch2_hall). */
  function thumb(c, rtl) {
    c.save(); if (rtl) { c.translate(W, 0); c.scale(-1, 1); } c.translate(430, 628); c.rotate(.32); c.shadowColor = '#0006'; c.shadowBlur = 16; c.shadowOffsetY = 7;
    const g = c.createLinearGradient(0, -46, 0, 50); g.addColorStop(0, '#5d4436'); g.addColorStop(.45, '#4a3429'); g.addColorStop(1, '#2f2019'); c.fillStyle = g; c.beginPath(); c.moveTo(200, -58); c.quadraticCurveTo(80, -50, 24, -44); c.bezierCurveTo(-34, -40, -40, 36, 20, 42); c.quadraticCurveTo(90, 52, 200, 74); c.closePath(); c.fill(); c.shadowColor = 'transparent';
    c.strokeStyle = '#7a5b48'; c.lineWidth = 2; for (let k = 0; k < 90; k++) { const x = 18 + 160 * noise(k, 21), y = -38 + 82 * noise(k, 22); c.globalAlpha = .25 + .35 * noise(k, 23); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 9 - 8 * noise(k, 24), y + 3); c.stroke(); } c.globalAlpha = 1;
    c.fillStyle = '#1d1512'; c.beginPath(); c.moveTo(2, -20); c.bezierCurveTo(-26, -20, -52, -8, -58, 4); c.bezierCurveTo(-46, 14, -22, 20, 2, 18); c.closePath(); c.fill(); c.fillStyle = '#ffffff30'; c.beginPath(); c.ellipse(-22, -8, 18, 3.4, -.16, 0, 7); c.fill(); c.restore();
  }
  /** The league poster beside Kai's on the gym wall. The gold stamp in its corner is the one on Fang's pay slip. */
  function poster(canvas, l = lang()) {
    const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#24508a'); g.addColorStop(.62, '#152c50'); g.addColorStop(1, '#0f1d36'); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h * .5); c.fillStyle = '#ffffff10'; for (let k = 0; k < 14; k++) { c.rotate(Math.PI / 7); c.beginPath(); c.moveTo(0, 0); c.lineTo(-w * .09, -h); c.lineTo(w * .09, -h); c.fill(); } c.restore();
    label(c, T(L('JUNIOR', 'ליגת', 'ЮНИОРСКАЯ'), l), w / 2, h * .11, h * .1, { color: '#fff7e2', weight: 900, max: w * .88 }); label(c, T(L('LEAGUE', 'הנוער', 'ЛИГА'), l), w / 2, h * .215, h * .12, { color: '#f2c14e', weight: 900, max: w * .88 });
    for (const s of [-1, 1]) { c.save(); c.translate(w / 2 + s * w * .15, h * .47); c.rotate(-s * .5); c.fillStyle = s < 0 ? '#c7392f' : '#f3ead8'; c.beginPath(); c.ellipse(0, -h * .03, w * .135, h * .105, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(-s * w * .11, 0, w * .05, h * .055, s * .5, 0, 7); c.fill(); c.fillRect(-w * .085, h * .05, w * .17, h * .07); c.fillStyle = '#00000033'; c.fillRect(-w * .085, h * .05, w * .17, h * .012); c.restore(); }
    label(c, T(L('3 STAMPS. 1 CORNER.', '3 חותמות. פינה אחת.', '3 ПЕЧАТИ. 1 УГОЛ.'), l), w / 2, h * .70, h * .052, { color: '#ffffff', weight: 900, max: w * .84 }); label(c, T(L('City Sports Hall · Saturday', 'אולם הספורט העירוני · שבת', 'Городской спортзал · суббота'), l), w / 2, h * .77, h * .036, { color: '#bcd0ee', weight: 700, max: w * .84 }); goldStamp(c, w * .88, h * .89, h * .06);
  }
  /** Fang's pay slip: a few lines nobody can read, no name, one word (FRIDAY) and the gold stamp. In his hand in the films and alone on its page. */
  function slip(canvas, l = lang()) {
    const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#efe6cf'; c.fillRect(0, 0, w, h); c.fillStyle = '#24303f'; for (const [y, k] of [[.42, .74], [.56, .62], [.7, .4]]) c.fillRect(w * .08, h * y, w * k * .55, h * .045);
    label(c, T(L('FRIDAY', 'יום שישי', 'ПЯТНИЦА'), l), w * .07, h * .2, Math.round(h * .17), { weight: 800, align: 'left' }); goldStamp(c, w * .74, h * .52, h * .3);
  }
  /** The buyer's mark: a round gold seal with a stitched seam across it. No name. */
  function goldStamp(c, x, y, r) { c.save(); c.translate(x, y); c.fillStyle = '#d9a928'; c.strokeStyle = '#8d6413'; c.lineWidth = r * .1; c.beginPath(); for (let q = 0; q < 40; q++) { const a = q / 40 * Math.PI * 2, rr = r * (q % 2 ? 1 : .92); c[q ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); c.lineWidth = r * .06; c.beginPath(); c.arc(0, 0, r * .7, 0, 7); c.stroke(); c.lineWidth = r * .15; c.setLineDash([r * .26, r * .17]); c.beginPath(); c.moveTo(-r * .55, r * .34); c.quadraticCurveTo(0, -r * .1, r * .55, -r * .34); c.stroke(); c.restore(); }

  /* ---------------------------------------------------------------- sounds (made here, no files): the stamp, the King's laugh, a crate */
  let ctx = null;
  function audio() { const A = root.AudioContext || root.webkitAudioContext; if (!A || root.app?.audio?.muted) return null; try { ctx = ctx || new A(); if (ctx.state === 'suspended') ctx.resume?.(); return ctx; } catch { return null; } }
  function burst(a, at, len, freq, q, gain, type = 'lowpass') { const n = Math.floor(a.sampleRate * len), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.4); const s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain(); s.buffer = b; f.type = type; f.frequency.value = freq; f.Q.value = q; v.gain.value = gain; s.connect(f); f.connect(v); v.connect(a.destination); s.start(at); }
  const sound = {
    stamp() { const a = audio(); if (!a) return; const t = a.currentTime; burst(a, t, .16, 240, 1, .55); burst(a, t, .05, 1900, .8, .12, 'bandpass'); },
    sign() { const a = audio(); if (!a) return; for (let k = 0; k < 6; k++) burst(a, a.currentTime + k * .11, .09, 2600 + 500 * (k % 3), 1.5, .07, 'bandpass'); },
    crate() { const a = audio(); if (!a) return; const t = a.currentTime; burst(a, t, .3, 420, .9, .7); for (let k = 0; k < 5; k++) burst(a, t + .03 + .05 * k, .08, 900 + 300 * (k % 3), 2, .22, 'bandpass'); },
    /** King Hyena's laugh, "ha-ha-ha": short = the tell in the fight (three quick notes), else the long one in the film. dry = Brick's. */
    laugh(o = {}) {
      const a = audio(); if (!a) return; const n = o.dry ? 2 : o.short ? 3 : 7, gap = o.dry ? .5 : o.short ? .115 : .17, t0 = a.currentTime + .01;
      for (let k = 0; k < n; k++) { const t = t0 + k * gap, f0 = (o.dry ? 92 : 208 - 9 * k) * (k % 2 ? 1.09 : 1), s = a.createOscillator(), v = a.createGain(), out = a.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f0 * 1.12, t); s.frequency.exponentialRampToValueAtTime(f0 * .82, t + gap * .7); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(.5, t + .015); v.gain.exponentialRampToValueAtTime(.004, t + gap * .78);
        for (const [f, q, g] of [[760, 7, .55], [1240, 9, .32], [2600, 9, .1]]) { const b = a.createBiquadFilter(), bg = a.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; bg.gain.value = g; s.connect(b); b.connect(bg); bg.connect(v); } v.connect(out); out.gain.value = o.dry ? .35 : .55; out.connect(a.destination); s.start(t); s.stop(t + gap); burst(a, t, .05, 1500, 1, .06, 'bandpass'); }
    }
  };

  /* ---------------------------------------------------------------- the card */
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  function open(o = {}) {
    const store = root.ringfighterGame?.store, g = o.game || store?.game?.(); if (!g) { o.onClose?.(); return null; } document.getElementById('leagueForm')?.remove();
    const st = state(g), l = lang(), fresh = o.fresh, d = mk('dialog', 'league-form'), cv = mk('canvas', 'league-form-paper'), who = store?.current?.()?.name || '', note = fresh === 'corner' ? NOTE.corner : typeof fresh === 'number' ? NOTE[st.count] : st.signed ? NOTE.corner : st.count ? NOTE[st.count] : NOTE.start; if (fresh === 'corner') st.signed = true; if (typeof fresh === 'number') st.stamps[fresh] = true;
    d.id = 'leagueForm'; d.dir = 'ltr'; d.lang = l; cv.width = W * 2; cv.height = H * 2; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `${T(TEXT.title, l)}. ${TEXT.stamps.map((s, i) => `${T(s, l)}: ${T(st.stamps[i] ? TEXT.done : TEXT.empty, l)}`).join('. ')}. ${T(TEXT.corner, l)}: ${st.signed ? T(TEXT.bruno, l) : T(TEXT.empty, l)}`);
    const p = mk('p', 'league-form-note', T(note, l)); p.dir = 'auto'; const b = mk('button', 'game-button league-form-close', T(o.button || TEXT.close, l)); b.type = 'button'; d.append(cv, p, b); document.body.append(d);
    const calm = root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches, draw = k => paint(cv, st, { lang: l, name: who, fresh, k }); let raf = 0, over = false;
    const close = () => { if (over) return; over = true; cancelAnimationFrame(raf); try { d.close(); } catch { /* not open */ } d.remove(); o.onClose?.(); };
    b.onclick = close; d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    if (fresh == null || calm) { draw(1); if (fresh != null) (fresh === 'corner' ? sound.sign : sound.stamp)(); }
    else { // the stamp comes down after a breath, the paper jumps
      if (fresh === 'corner') st.signed = false; else st.stamps[fresh] = false; draw(1); if (fresh === 'corner') st.signed = true; else st.stamps[fresh] = true; let t0 = null, hit = false; const D = .55, F = .16;
      const step = ms => { if (over) return; t0 = t0 ?? ms; const t = (ms - t0) / 1000; if (t < D) { raf = requestAnimationFrame(step); return; } const u = clamp((t - D) / F); draw(fresh === 'corner' ? 1 : 2.4 - 1.4 * u * u); if (u >= 1 && !hit) { hit = true; cv.classList.add('hit'); (fresh === 'corner' ? sound.sign : sound.stamp)(); try { navigator.vibrate?.(25); } catch { /* optional */ } } if (u < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step);
    }
    try { d.showModal(); } catch { d.setAttribute('open', ''); } b.focus({ preventScroll: true }); return { close, state: st };
  }
  /* ---------------------------------------------------------------- the two papers he looks at himself */
  // Nobody can get stuck here: a tap anywhere near counts, after 10 seconds he says where to look, after 20 it glows, after 30 there is a way on.
  const LOOK = {
    title: L('Look at the poster: {n} of 2', 'הסתכלו על הפוסטר: {n} מתוך 2', 'Рассмотри афишу: {n} из 2'),
    line: L('Three stamps, and somebody in my corner. That’s all I need.', 'שלוש חותמות, ומישהו בפינה שלי. זה כל מה שצריך.', 'Три печати и свой человек в углу. Больше ничего не нужно.'),
    hint: L('There’s something small in the corner.', 'יש משהו קטן בפינה.', 'В углу есть что-то маленькое.'), hintLine: L('What does it take to get in? It says so in white.', 'מה צריך כדי להתקבל? זה כתוב בלבן.', 'Что нужно, чтобы попасть в лигу? Там белым написано.'),
    zone: [L('The white line', 'השורה הלבנה', 'Белая строка'), L('The corner of the poster', 'הפינה של הפוסטר', 'Угол афиши')], on: L('Go on ▶', 'ממשיכים ◀', 'Дальше ▶'), tap: L('Tap what looks important.', 'לחצו על מה שנראה חשוב.', 'Нажми на то, что кажется важным.'), clue: L('New clue', 'רמז חדש', 'Новая улика'),
    keep: L('Put it with the clues', 'לשמור עם הרמזים', 'Положить к уликам')
  };
  const LOOK_AT = { hint: 10000, glow: 20000, on: 30000 };
  function page(cls, id, onEnd) {
    document.getElementById(id)?.remove(); const d = mk('dialog', 'league-look ' + cls); d.id = id; d.dir = 'ltr'; d.lang = lang(); let over = false; const timers = [];
    const end = r => { if (over) return; over = true; timers.forEach(clearTimeout); try { d.close(); } catch { /* not open */ } d.remove(); onEnd(r); };
    d.addEventListener('cancel', e => { e.preventDefault(); end({ found: false }); }); return { d, end, after: (ms, fn) => timers.push(setTimeout(() => { if (!over) fn(); }, ms)) };
  }
  const say = (cls, text) => { const p = mk('p', cls, text); p.dir = 'auto'; return p; }, clueText = id => { const c = root.CaseBook?.CLUES?.find(x => x.id === id); return c ? T(c.say) : ''; };
  /** The poster, full screen: he finds the line about the stamps and the corner, and the gold stamp. onDone({ found }): found = he saw the stamp himself. */
  function lookPoster(o = {}) {
    const { d, end, after } = page('league-poster', 'leaguePoster', r => o.onDone?.(r)), l = lang(), seen = [false, false], cv = mk('canvas', 'league-poster-paper'), box = mk('div', 'league-poster-box'), title = say('league-look-title', ''), note = say('league-look-note', T(LOOK.tap, l)), acts = mk('div', 'league-look-acts');
    cv.width = 720; cv.height = 900; poster(cv, l); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', T(TEXT.title, l)); note.setAttribute('aria-live', 'polite'); box.append(cv);
    const on = mk('button', 'game-button league-look-on', T(LOOK.on, l)); on.type = 'button'; on.hidden = true; on.onclick = () => end({ found: seen[1] }); acts.append(on);
    const zones = [0, 1].map(i => { const b = mk('button', 'league-poster-zone league-poster-zone-' + i); b.type = 'button'; b.setAttribute('aria-label', T(LOOK.zone[i], l)); b.onclick = () => find(i); box.append(b); return b; });
    const count = () => { title.textContent = T(LOOK.title, l).replace('{n}', seen.filter(Boolean).length); }, left = () => seen.findIndex(x => !x), hint = () => { const i = seen[1] ? 0 : 1; if (seen[i]) return; note.className = 'league-look-note'; note.textContent = T(i ? LOOK.hint : LOOK.hintLine, l); }, glow = () => zones.forEach((b, i) => b.classList.toggle('glow', d.classList.contains('glowing') && !seen[i]));
    let readUntil = 0; // what he just found stays on the screen long enough to read; the next hint waits for it
    function find(i) {
      if (seen[i]) return; seen[i] = true; readUntil = Date.now() + 6000; zones[i].classList.add('found'); count(); glow(); sound.stamp(); note.className = 'league-look-note'; if (i) { note.replaceChildren(mk('small', 'cb-tag', T(LOOK.clue, l)), document.createTextNode(clueText('poster'))); note.classList.add('is-clue'); } else note.textContent = T(LOOK.line, l);
      if (left() < 0) { on.hidden = false; on.classList.add('ready'); on.focus({ preventScroll: true }); }
    }
    // a tap that lands on neither is answered too: the third one brings the hint at once
    const nudge = () => { if (left() < 0) return; const wait = readUntil - Date.now(); if (wait > 0) after(wait, nudge); else hint(); };
    let misses = 0; cv.onclick = () => { if (++misses === 3) nudge(); };
    count(); d.append(title, box, note, acts); document.body.append(d); after(LOOK_AT.hint, nudge); after(LOOK_AT.glow, () => { d.classList.add('glowing'); glow(); }); after(LOOK_AT.on, () => { on.hidden = false; });
    try { d.showModal(); } catch { d.setAttribute('open', ''); } return { find, end, el: d };
  }
  /** Fang's slip, alone on the screen with its one sentence; a tap on it (or on the button) puts it into the clue book. */
  function lookSlip(o = {}) {
    const { d, end } = page('league-slip', 'leagueSlip', r => o.onDone?.(r)), l = lang(), cv = mk('canvas', 'league-slip-paper'), b = mk('button', 'game-button league-look-on ready'), icon = mk('img'); let gone = false;
    cv.width = 900; cv.height = 600; slip(cv, l); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', clueText('slip')); icon.alt = ''; icon.src = `./assets/adventure/journal/notebook-icon-${l}.webp?v=22237book3`; b.type = 'button'; b.append(icon, mk('span', '', T(LOOK.keep, l)));
    const note = say('league-look-note is-clue', ''); note.append(mk('small', 'cb-tag', T(LOOK.clue, l)), document.createTextNode(clueText('slip'))); const acts = mk('div', 'league-look-acts'); acts.append(b);
    b.onclick = cv.onclick = () => { if (gone) return; gone = true; cv.classList.add('kept'); sound.stamp(); setTimeout(() => end({ found: true }), root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 0 : 420); };
    d.append(cv, note, acts); document.body.append(d); try { d.showModal(); } catch { d.setAttribute('open', ''); } b.focus({ preventScroll: true }); return { end, el: d };
  }
  const api = { state, paint, poster, slip, goldStamp, open, lookPoster, lookSlip, LOOK, LOOK_AT, sound, TEXT, NOTE, W, H };
  if (typeof module !== 'undefined') module.exports = api; else root.LeagueForm = api;
})();
