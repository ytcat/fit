/* What a boxing game says without words, one language for all: DARK and one big gold arrow = swipe that way ; BRIGHT and one beating ring = press the button of that colour. Never both.
 * Plain functions on a 2D canvas (the look comes from giant.js). u: pixels of the canvas for one of 390 across the picture ; t: seconds, for the movement.
 *   GameSigns.arrow(c, x, y, dir, t, u)      96 long, gold, dark edge, it runs a little that way ; fly(c, x, y, dir, q, u) the same leaving, q 0..1 ; pointer(c, x, y, dir, u) standing still
 *   GameSigns.veil(c, W, H, u, k, holes)     k 0..1 (1 = half dark), holes [{ x, y, r, z? }] in canvas pixels stay bright ; draw it before anything else, the holes go through all that is there
 *   GameSigns.ring(c, x, y, t, u, colour, { r, pale, big })   ; line(c, a, b, u, colour, t) a thread of light ; burst(c, x, y, q, u, colour) q 0..1 ; stars(c, x, y, t, u, r)
 *   GameSigns.word(c, text, x, y, u, colour, { W, rtl })
 *   GameSigns.dim(on)                        the four punch buttons of pad.js at 35% while a swipe is asked for (does nothing without a page) */
(() => {
  'use strict';
  const TAU = Math.PI * 2, clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }, A = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
  const pointer = (c, x, y, dir, u, blue) => {
    c.save(); c.translate(x, y); c.rotate(A[dir]); c.lineJoin = 'round'; c.beginPath(); for (const [a, b] of [[48, 0], [4, -40], [4, -17], [-48, -17], [-48, 17], [4, 17], [4, 40]]) c.lineTo(a * u, b * u); c.closePath();
    c.shadowColor = blue ? 'rgba(80,170,255,.9)' : 'rgba(255,150,30,.9)'; c.shadowBlur = 20 * u; c.lineWidth = 11 * u; c.strokeStyle = blue ? '#0a1c40' : '#3a1206'; c.stroke(); c.shadowBlur = 0; const g = c.createLinearGradient(-48 * u, 0, 48 * u, 0); g.addColorStop(0, blue ? '#2f8dff' : '#ffab1a'); g.addColorStop(1, blue ? '#8fd6ff' : '#ffe663'); c.fillStyle = g; c.fill(); c.lineWidth = 2.5 * u; c.strokeStyle = '#fff6c8'; c.stroke(); c.restore();
  };
  const arrow = (c, x, y, dir, t, u, blue) => { const d = D[dir], e = (t * 1.5) % 1, m = (-7 + 19 * ss(0, .6, e) * (1 - ss(.75, 1, e))) * u; pointer(c, x + d[0] * m, y + d[1] * m, dir, u, blue); };
  const fly = (c, x, y, dir, q, u) => { if (q >= 1) return; const d = D[dir], z = (40 + 330 * q * q) * u; c.save(); c.globalAlpha *= 1 - q * q; pointer(c, x + d[0] * z, y + d[1] * z, dir, u); c.restore(); };
  const veil = (c, W, H, u, k, holes = []) => {
    if (k < .01) return; c.save(); c.fillStyle = `rgba(7,3,20,${.5 * k})`; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'destination-out';
    for (const h of holes) { const R = h.r; c.save(); c.translate(h.x, h.y); c.scale(1, h.z || 1); const g = c.createRadialGradient(0, 0, R * .5, 0, 0, R); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.5, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R); c.restore(); } c.restore();
  };
  const ring = (c, x, y, t, u, col, o = {}) => {
    c.save(); const arc = (r, w, s) => { c.lineWidth = w * u; c.strokeStyle = s; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };
    if (o.pale) { const r = o.r || 13 * u; c.globalAlpha *= .65; arc(r, 5, 'rgba(12,8,18,.6)'); arc(r, 2.6, col); c.restore(); return; }
    const r = (o.r || 42 * u) * (o.big ? 1.3 : 1) * (1 + .08 * Math.sin(t * 8)), z = o.big ? 1.25 : 1; arc(r, 15 * z, 'rgba(14,8,18,.82)'); c.shadowColor = col; c.shadowBlur = 16 * u; arc(r, 8.5 * z, col); c.shadowBlur = 0; c.globalAlpha *= .75; arc(r, 2 * z, '#fff'); const p = (t * 1.3) % 1; c.globalAlpha *= 1 - p; arc(r * (1.1 + .42 * p), 4 * z, col); c.restore();
  };
  /** From the edge of a to the edge of b, both { x, y, r }: light runs along it to the button. */
  const line = (c, a, b, u, col, t = 0) => { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy), n = l - (a.r || 0) - (b.r || 0); if (n < 6 * u) return; const X = q => a.x + dx * ((a.r || 0) + n * q) / l, Y = q => a.y + dy * ((a.r || 0) + n * q) / l; c.save(); c.lineCap = 'round'; const seg = (p, q, w, s) => { c.lineWidth = w * u; c.strokeStyle = s; c.beginPath(); c.moveTo(X(p), Y(p)); c.lineTo(X(q), Y(q)); c.stroke(); }; seg(0, 1, 6, 'rgba(12,8,18,.55)'); c.shadowColor = col; c.shadowBlur = 9 * u; c.globalAlpha *= .85; seg(0, 1, 2.8, col); const p = (t * 1.6) % 1; seg(p * .82, p * .82 + .18, 4.4, '#fff'); c.restore(); };
  const burst = (c, x, y, q, u, col = '#ffe08a') => { if (q >= 1) return; c.save(); c.lineCap = 'round'; c.globalAlpha *= 1 - q; c.strokeStyle = col; c.lineWidth = 12 * u * (1 - q) + 2 * u; c.setLineDash([(20 + 12 * q) * u, (4 + 30 * q) * u]); c.beginPath(); c.arc(x, y, (48 + 60 * q) * u, 0, TAU); c.stroke(); c.setLineDash([]); c.lineWidth = 6 * u * (1 - q) + 1; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r0 = (56 + 70 * q) * u, r1 = r0 + 22 * u; c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke(); } c.restore(); };
  /** Stars that go round: whoever they circle can't do anything now. */
  const stars = (c, x, y, t, u, r = 58 * u) => { const S = [0, 1, 2, 3, 4].map(i => t * 3.4 + i * TAU / 5).sort((a, b) => Math.sin(a) - Math.sin(b)); c.save(); c.lineJoin = 'round'; for (const a of S) { const f = Math.sin(a), s = (14 + 4.5 * f) * u; c.save(); c.globalAlpha *= .8 + .2 * f; c.translate(x + Math.cos(a) * r, y + f * r * .30); c.rotate(a * .7); c.beginPath(); for (let i = 0; i < 10; i++) { const b = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? s * .45 : s; c.lineTo(Math.cos(b) * k, Math.sin(b) * k); } c.closePath(); c.lineWidth = 4 * u; c.strokeStyle = '#4a2204'; c.stroke(); c.fillStyle = '#ffd83a'; c.fill(); c.restore(); } c.restore(); };
  const word = (c, s, x, y, u, col = '#fff', o = {}) => { c.save(); c.font = `800 ${34 * u}px system-ui, "Segoe UI", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = o.rtl ? 'rtl' : 'ltr'; c.lineJoin = 'round'; const m = c.measureText(s).width / 2 + 12 * u; if (o.W) x = Math.max(m, Math.min(o.W - m, x)); c.lineWidth = 9 * u; c.strokeStyle = 'rgba(38,8,34,.95)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); c.restore(); };
  let dimmed = null; const dim = on => { on = !!on; const e = typeof document === 'undefined' ? null : document.querySelector?.('.mg-pad .fp-strike-face'); if (!e || e === dimmed?.e && on === dimmed.on) return; dimmed = { e, on }; e.style.transition = 'opacity .12s'; e.style.opacity = on ? '.35' : ''; };
  window.GameSigns = { arrow, pointer, fly, veil, ring, line, burst, stars, word, dim, DIR: D };
})();
