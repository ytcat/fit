/* Sounds of the dodge. Real punches, bell and applause come from the game's own files; the rest is worked out here, sample by sample, so that no file is needed.
 * DodgeSound.make(rate) -> { name: Float32Array }; new DodgeSound(files) plays them: play(name), unlock() on the first touch, level(slow) every frame. */
(() => {
  'use strict';
  const TAU = Math.PI * 2, ex = (t, d) => Math.exp(-t / d);
  function make(R) {
    let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1, buf = (d, f) => { const a = new Float32Array(Math.ceil(d * R)); for (let i = 0; i < a.length; i++) a[i] = f(i / R, i); return a; };
    const band = (a, f0, f1, q = 1) => { let l = 0, b = 0; const n = a.length, o = new Float32Array(n); for (let i = 0; i < n; i++) { const k = 2 * Math.sin(Math.PI * Math.min(.16, (f0 + (f1 - f0) * i / n) / R)); l += k * b; const h = a[i] - l - b / q; b += k * h; o[i] = b; } return o; }, noise = d => buf(d, rnd), env = (a, f) => { for (let i = 0; i < a.length; i++) a[i] *= f(i / R, i / a.length); return a; }, sum = (...L) => { const o = new Float32Array(Math.max(...L.map(a => a.length))); for (const a of L) for (let i = 0; i < a.length; i++) o[i] += a[i]; return o; }, gain = (a, g) => env(a, () => g), late = (a, d) => { const k = Math.round(d * R), o = new Float32Array(a.length + k); o.set(a, k); return o; };
    const whoosh = (d, f0, f1, g, p = .55) => env(band(noise(d), f0, f1, 1.6), (t, u) => g * Math.pow(Math.sin(Math.PI * Math.pow(u, p)), 2)), sub = (d, f0, f1, g, k) => { let p = 0; return buf(d, t => { p += TAU * (f1 + (f0 - f1) * ex(t, d * .18)) / R; return g * Math.sin(p) * ex(t, k) * Math.min(1, t * 200); }); }, tone = (d, f, g, k) => buf(d, t => g * Math.sin(TAU * f * t) * ex(t, k) * Math.min(1, t * 400));
    // a voice: pulses of the throat through three mouth openings
    const voice = (d, pitch, F, amp) => { let p = 0; const src = buf(d, t => { const f = pitch(t); p += f / R; if (p > 1) p -= 1; return (p < .4 ? Math.sin(Math.PI * p / .4) * (1 - p) : -.25) + rnd() * .12; }), o = new Float32Array(src.length); for (const [f, g, q] of F) { const b = band(src, f, f * .94, q); for (let i = 0; i < o.length; i++) o[i] += b[i] * g; } return env(o, amp); };
    const ha = (n, step, f0) => voice(n * step + .12, t => { const u = (t % step) / step, k = Math.floor(t / step); return f0 * (1.32 - .5 * u) * (1 + .05 * Math.sin(k * 2.3)) * (1 - k * .018); }, [[720, .8, 5], [1250, .5, 6], [2600, .22, 7]], t => { const u = (t % step) / step, k = Math.floor(t / step); return k >= n ? 0 : 1.5 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.5)), 1.5) * (1 - k / n * .45); });
    const grunt = (d, f, g) => voice(d, t => f * (1.15 - .4 * t / d), [[560, .9, 4], [980, .5, 5], [2300, .15, 6]], t => g * Math.sin(Math.PI * Math.min(1, t / d)) ** .7 * (1 - t / d * .3)), roar = (d, g) => { const a = noise(d), x = band(a, 620, 760, 1.1), y = band(a, 1500, 1250, 1.4), z = band(a, 330, 380, 1.2); return buf(d, (t, i) => g * (x[i] * .8 + y[i] * .4 + z[i] * .6) * Math.min(1, t * 5) * (t > d - 1 ? d - t : 1) * (.85 + .15 * Math.sin(t * 9 + Math.sin(t * 3)))); };
    return {
      load: gain(sum(grunt(.2, 88, .22), whoosh(.26, 260, 420, .16)), .9), laugh: sum(ha(6, .135, 150), gain(ha(6, .135, 152), .25)), throw: whoosh(.3, 500, 1500, 1.0, .8), fake: whoosh(.22, 500, 800, .5), slip: whoosh(.26, 900, 420, .75), whoosh: sum(whoosh(.62, 1300, 190, 1.7, .45), sub(.5, 95, 45, .35, .2)),
      slow: sum(sub(1.1, 150, 34, .85, .42), whoosh(.7, 2400, 160, .5, .35)), perfect: sum(...[1046.5, 1318.5, 1568, 2093].map((f, i) => late(tone(.7, f, .16, .2), i * .045)), whoosh(.3, 3000, 6000, .2)), open: sum(sub(.9, 70, 48, .5, .3), ...[523.25, 784, 1046.5].map((f, i) => late(tone(.6, f, .11, .22), i * .07))), effort: grunt(.24, 118, .5),
      boom: sum(sub(1.3, 170, 31, 1.0, .42), env(band(noise(.09), 1800, 900, 1), (t, u) => 1.3 * (1 - u) ** 2)), ring: sum(tone(1.7, 3150, .05, .7), sub(.5, 110, 44, .8, .15)), fall: late(sum(sub(.7, 90, 36, 1, .2), env(band(noise(.4), 300, 90, 1), (t, u) => 1.4 * (1 - u) ** 3)), .34), up: sum(...[392, 523.25].map((f, i) => late(tone(.5, f, .12, .18), i * .08))), medal: sum(...[1864, 2793, 4186, 5587].map((f, i) => tone(1.6, f * (1 + i * .003), .11 / (1 + i * .5), .5 - i * .08))), ooh: env(roar(1.5, .8), (t, u) => Math.sin(Math.PI * u) ** .8), roar: roar(4.5, 1.05), heart: sum(sub(.18, 78, 46, .8, .06), late(sub(.16, 66, 42, .55, .05), .2)),
      bed: (() => { const a = roar(4, .34), n = Math.floor(R * .5), m = a.length - n, o = a.slice(0, m); for (let i = 0; i < n; i++) { const k = i / n; o[i] = a[i] * k + a[m + i] * (1 - k); } return o; })()
    };
  }
  /** What each moment of the game sounds like: [name, loudness, seconds later]. */
  const CUES = { bell: [['bell', .7]], load: [['load', .6]], laugh: [['laugh', .85]], throw: [['throw', .55]], fake: [['fake', .5]], slow: [['slow', .75]], slip: [['slip', .35]], whoosh: [['whoosh', .8]], perfect: [['perfect', .7]], open: [['open', .7]], effort: [['effort', .7]], hit: [['head', 1], ['boom', .8], ['ooh', .8, .05], ['clap', .3, .3]], ko: [['head', 1], ['body', .7, .02], ['boom', 1], ['roar', 1, .25], ['fall', .9, 1.55]], hurt: [['body', 1], ['ring', .9], ['ooh', .45, .1]], fall: [['fall', .9], ['laugh', .7, .9]], up: [['up', .7]], win: [['bell', .7], ['bell', .7, .55], ['clap', .8, .2], ['roar', .7, .3]], medal: [['medal', .7]] };
  class DodgeSound {
    constructor(files) { this.files = files; this.on = true; }
    async unlock() {
      if (this.c) { if (this.c.state !== 'running') this.c.resume?.(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A && !this.shared) return;
      try { const c = this.c = this.shared || new A(), out = this.out = c.createGain(), lp = this.lp = c.createBiquadFilter(), k = c.createDynamicsCompressor(); lp.type = 'lowpass'; lp.frequency.value = 18000; k.threshold.value = -12; k.ratio.value = 5; out.gain.value = .9; out.connect(k); k.connect(c.destination); lp.connect(out); c.resume?.(); this.b = {};
        const m = make(24000); for (const n in m) { const b = c.createBuffer(1, m[n].length, 24000); b.getChannelData(0).set(m[n]); this.b[n] = b; } const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.b.bed; s.loop = true; this.bedNow = s; g.gain.value = .3; s.connect(g); g.connect(lp); s.start();
        for (const n in this.files) { const r = atob(this.files[n]), u = new Uint8Array(r.length); for (let i = 0; i < u.length; i++) u[i] = r.charCodeAt(i); c.decodeAudioData(u.buffer, b => { this.b[n] = b; }, () => {}); } } catch (x) { console.warn('sound', x); }
    }
    play(cue) { const c = this.c; if (!c || !this.on) return; for (const [n, g, d = 0] of CUES[cue] || []) { const b = this.b[n]; if (!b) continue; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; a.gain.value = g; s.connect(a); a.connect(this.out); s.start(c.currentTime + d); } }
    /** Slow time: the hall goes dull and far away. */
    level(scale) { if (this.c) this.lp.frequency.setTargetAtTime(scale < .5 ? 320 : 16000, this.c.currentTime, .06); }
    mute(v) { this.on = !v; if (this.out) this.out.gain.value = v ? 0 : .9; }
    dispose() { try { this.bedNow?.stop(); this.out?.disconnect(); } catch (x) { /* never started */ } if (!this.shared) this.c?.close?.(); this.c = null; this.b = {}; }
  }
  const root = typeof window !== 'undefined' ? window : globalThis; root.DodgeSound = Object.assign(DodgeSound, { make, CUES }); if (typeof module !== 'undefined') module.exports = root.DodgeSound;
})();
