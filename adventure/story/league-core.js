/* Chapter 2 "Junior League": the scene scripts (pure data + a small director). No DOM, no three.js; used by dream-scenes.js in the browser
 * (registered into DreamCore) and by tests/league-story.test.cjs in node. Script: docs/adventure/CHAPTER2_JUNIOR_LEAGUE.md.
 * talk(o) turns a cast and a list of beats into one DreamCore scene, so a conversation is written as words and moves, not as key times:
 *   cast:  { id: { rig?, at: [x, z], from?: [x, z], face?, arms?, off?: true } }     from = walks in during the first seconds
 *   beats: { who, text, to?, shot?, do?: { id: { arms, look, face, lean, act } }, go?: { id: [x, z, seconds] }, gap? }  a line (waits for a tap)
 *          { wait: seconds, shot?, do?, go? }                                          a silent beat
 *   shot:  an actor's id (a front quarter view of that actor, from the listener's side), 'all', 'two' (speaker and listener) or { pos, look, fov };
 *          size: how much a single shows (.72 to the knees, .5 the chest); aim: the height it looks at
 * The camera cuts on every line, comes closer as the talk goes on and pushes in slowly while a shot lasts. World: metres, sets open toward +z. */
(() => {
  const L = (en, he, ru) => ({ en, he, ru }), SMALL = { nico: .8, raccoon: .86 }, TOP = { vix: 2.36, nico: 2.36, hazel: 2.38, fang: 2.4, rourke: 2.15 }, GIRTH = { brick: .5, bruno: .5, king: .5, otto: .5, rourke: .48, fighter: .44, hyena: .44, fang: .44, vix: .4, dash: .42, hazel: .38, nico: .34, raccoon: .38 }, mid = (a, b, k = .5) => a + (b - a) * k, clampTo = (v, a, b) => Math.max(a, Math.min(b, v));
  function talk(o) {
    const pos = {}, actors = {}, lines = [], cuts = [], marks = { end: 0 }, start = o.start ?? 1.5; let t = 0, speaker = null, before = null, shotKey = '';
    for (const [id, c] of Object.entries(o.cast)) {
      pos[id] = c.at.slice(); const keys = [{ t: 0, x: (c.from || c.at)[0], z: (c.from || c.at)[1], face: c.face ?? 0, look: c.look ?? (typeof c.face === 'string' ? c.face : undefined), arms: c.arms || {}, ...(c.off ? { act: 'off' } : {}), ...(c.act ? { act: c.act } : {}) }];
      if (c.from) { const d = Math.hypot(c.at[0] - c.from[0], c.at[1] - c.from[1]); keys.push({ t: +(c.delay || 0), x: c.from[0], z: c.from[1] }); keys.push({ t: +((c.delay || 0) + d / (c.pace || 1.3)).toFixed(2), x: c.at[0], z: c.at[1], face: c.face ?? 0 }); if (!c.delay) keys.splice(1, 1); }
      actors[id] = { rig: c.rig || id, ramp: .3, keys };
    }
    const here = () => Object.keys(pos).filter(id => !hidden.has(id)), hidden = new Set(Object.entries(o.cast).filter(([, c]) => c.off).map(([id]) => id)), rigOf = id => o.cast[id]?.rig || id, tall = id => SMALL[rigOf(id)] || 1, side = o.side ?? 0;
    const facing = Object.fromEntries(Object.entries(o.cast).map(([id, c]) => [id, c.face ?? 0])), shown = {}, axis = {}, was = {};
    const spot = v => typeof v === 'string' ? pos[v] : Array.isArray(v) ? [v[0], v[v.length - 1]] : null, toward = (id, v) => { const q = spot(v); return q ? Math.atan2(q[0] - pos[id][0], q[1] - pos[id][1]) : typeof v === 'number' ? v : null; };
    /* A single: the camera tries a fan of spots in front of the speaker and keeps the one with the lowest cost. It wants to see the face from
     * about 30 degrees, stays on its side of the line between two people, and keeps other bodies out of the foreground and other heads away
     * from the speaker's head. `back` lists the directions of a set that look poor behind somebody ([direction, weight, from]). The size of
     * the shot is what the lens sees at the speaker (half the height, in metres, on a wide screen; a phone shows more), so a longer distance
     * means a longer lens. */
    const single = (id, to, size, gaze) => {
      const [sx, sz] = pos[id], k0 = tall(id), body = toward(id, facing[id]), q = pos[to] || [sx, sz + 2], look = gaze ?? Math.atan2(q[0] - sx, q[1] - sz), turn = body == null ? 0 : clampTo(Math.atan2(Math.sin(body - look), Math.cos(body - look)), -1.6, 1.6), base = look + turn * (Math.abs(turn) > 1 ? .6 : .3);
      const half = size * mid(k0, 1, .35), others = here().filter(k => k !== id), pair = to && pos[to] ? [id, to].sort() : null, line = pair && [pos[pair[0]], pos[pair[1]]]; let best = null;
      for (const da of [.35, -.35, .5, -.5, .65, -.65, .85, -.85, 1.05, -1.05, 1.25, -1.25]) for (const r of [2.3, 2.0, 2.65, 1.75, 3.0]) {
        const a = base + da, x = sx + Math.sin(a) * r, z = sz + Math.cos(a) * r, fx = -Math.sin(a), fz = -Math.cos(a), fov = 2 * Math.atan(half / r) * 180 / Math.PI, wide = d => d * .345 * fov / 36; let bad = Math.abs(Math.abs(da) - .5) * .9 + Math.abs(r - 2.3) * .35;
        if (o.box && (x < o.box[0] || x > o.box[1] || z < o.box[2] || z > o.box[3])) bad += 9;
        for (const [dir, k, from] of o.back || []) bad += k * Math.max(0, fx * dir[0] + fz * dir[1] - from);
        if (o.rails && Math.abs(z) > o.rails) bad += .2;
        const over = line ? Math.sign((line[1][0] - line[0][0]) * (z - line[0][1]) - (line[1][1] - line[0][1]) * (x - line[0][0])) : 0; if (over && axis[pair] && axis[pair] !== over) bad += .55;
        for (const k of others) {
          const dx = pos[k][0] - x, dz = pos[k][1] - z, d = dx * fx + dz * fz, l = dx * fz - dz * fx, w = GIRTH[rigOf(k)] || .4;
          if (d < -.35) continue; if (d < .35) { if (Math.abs(l) < w + .3) bad += 6; continue; }
          const s = wide(d), lo = Math.max(-1, (l - w) / s), hi = Math.min(1, (l + w) / s), me = .42 / wide(r);
          if (d < r - .1) { if (hi > lo) bad += (hi - lo) * 3.2 + (lo < me && hi > -me ? 2.5 : 0) + .35; } else { const c = Math.abs(l / s), near = .3 / wide(r) + .24 / s; if (c < near && c > .08) bad += .9 * (1 - c / near) + .35; }
        }
        if (!best || bad < best.bad) best = { bad, over, pos: [+x.toFixed(3), +(1.8 * k0).toFixed(3), +z.toFixed(3)], look: [sx, +((TOP[rigOf(id)] || 2.3) * k0 + .05 - half).toFixed(3), sz], fov: +fov.toFixed(1) };
      }
      if (pair && best.over) axis[pair] ??= best.over; return best;
    };
    /** Everybody (or the ones named) in one picture, no farther away than needed. Whoever runs off is framed where the run starts. */
    const wide = (ids = here()) => {
      const P = ids.map(k => was[k] || pos[k]), cx = mid(Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0]))), cz = mid(Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[1]))), k = o.wideSide ?? .5, b = o.box || [-99, 99, -99, 99], fov = 40; let r = 2.9, at;
      for (; r < 7; r += .15) { at = [clampTo(cx + Math.sin(side) * r + Math.cos(side) * k, b[0], b[1]), 1.75, clampTo(cz + Math.cos(side) * r - Math.sin(side) * k, b[2], b[3])]; const h = Math.hypot(cx - at[0], cz - at[2]) || 1, fx = (cx - at[0]) / h, fz = (cz - at[2]) / h; if (P.every(p => { const dx = p[0] - at[0], dz = p[1] - at[2], d = dx * fx + dz * fz; return d > .8 && Math.abs(dx * fz - dz * fx) + .55 < d * .345 * fov / 36; })) break; }
      return { pos: at, look: [cx, 1.3, cz], fov };
    };
    const cut = (at, shot, key) => { if (key === shotKey) return; shotKey = key; cuts.push({ t: at, ...shot }); };
    const apply = (b, at) => {
      for (const k of Object.keys(was)) delete was[k];
      for (const [id, k] of Object.entries(b.do || {})) { if (k.act) k.act === 'off' ? hidden.add(id) : hidden.delete(id); actors[id].keys.push({ t: at, ...k }); if (k.x != null) pos[id] = [k.x, k.z]; if (k.face != null) facing[id] = k.face; }
      for (const [id, g] of Object.entries(b.go || {})) { const [x, z, d] = g; hidden.delete(id); actors[id].keys.push({ t: at, act: 'idle', x: pos[id][0], z: pos[id][1] }, { t: at + d, x, z, ...(g[3] || {}) }); if (Math.hypot(x - pos[id][0], z - pos[id][1]) > 3.2 && Math.hypot(x, z) > Math.hypot(...pos[id])) was[id] = [pos[id][0] + Math.sign(x - pos[id][0]) * .6, pos[id][1]]; pos[id] = [x, z]; }
    };
    /* Each time somebody comes back into picture the shot is a little closer; a second line in a row by the same speaker is a cut in. */
    const SIZE = [.72, .6, .5, .62];
    const see = (b, at) => {
      const s = b.shot || b.who; if (!s) return; if (typeof s === 'object') return cut(at, s, JSON.stringify(s)); if (s === 'all') return cut(at, wide(), 'all' + at);
      const to = b.to || (before && before !== s && pos[before] ? before : here().find(k => k !== s)); if (s === 'two') return cut(at, wide([b.who, to]), 'two' + at);
      const L = b.do?.[s]?.look, gaze = L && typeof L === 'object' && !Array.isArray(L) ? toward(s, facing[s]) : toward(s, L ?? b.do?.[s]?.face ?? null), n = shown[s] = (shown[s] ?? -1) + 1, hands = Object.values(b.do?.[s]?.arms || {}).some(a => !/^(hips|cross|cross2|hang)$/.test(a)), size = b.size ?? Math.max(hands ? .62 : 0, SIZE[n < 4 ? n : 2 + n % 2]), one = single(s, to, size, gaze); if (b.aim) one.look[1] = b.aim; cut(at, one, 'one:' + s + at);
    };
    if (o.open !== false) cut(0, typeof o.open === 'object' ? o.open : wide(), 'open'); t = start;
    for (const b of o.beats) {
      const at = +(t + (b.gap || 0)).toFixed(3); if (b.mark) marks[b.mark] = at; apply(b, at);
      if (b.wait) { see(b, at); t = at + b.wait; continue; }
      if (b.who !== speaker) { if (speaker) before = speaker; speaker = b.who; } see(b, at);
      for (const id of here()) if (id !== b.who && !b.still && !(b.do?.[id]?.look)) actors[id].keys.push({ t: at + .15, look: b.who }); // everybody looks at the one who talks
      if (!(b.do?.[b.who]?.look)) actors[b.who].keys.push({ t: at + .05, look: b.to || before || undefined }); lines.push({ t: at + .1, who: b.who, hold: true, text: b.text }); t = at + Math.max(1.25, ...Object.values(b.go || {}).map(g => g[2] || 0));
    }
    const duration = +(t + (o.tail ?? .5)).toFixed(2), camera = [];
    cuts.forEach((c, i) => { const end = (cuts[i + 1]?.t ?? duration) - .01; camera.push({ t: c.t, ...(i ? { cut: true } : {}), pos: c.pos, look: c.look, fov: c.fov }); if (end - c.t > .4) camera.push({ t: +end.toFixed(3), pos: c.to || c.pos.map((v, k) => k === 1 ? v : mid(v, c.look[k], .06)), look: c.lookTo || c.look, fov: c.fov, ease: 'linear' }); });
    for (const a of Object.values(actors)) { for (const k of a.keys) for (const f of Object.keys(k)) if (k[f] === undefined) delete k[f]; a.keys.sort((p, q) => p.t - q.t);
      // A look or an arm that changes in the middle of a walk must not stop the walk: give that key the place on the way.
      const P = a.keys.filter(k => k.x != null); for (const k of a.keys) if (k.x == null) { const n = P.findIndex(p => p.t > k.t); if (n < 1) continue; const p = P[n - 1], q = P[n], u = (k.t - p.t) / (q.t - p.t); k.x = +mid(p.x, q.x, u).toFixed(4); k.z = +mid(p.z, q.z, u).toFixed(4); } }
    // '@name+0.4' anywhere in the prop data is the moment of the beat marked `name`
    marks.end = duration; const timed = v => typeof v === 'string' && v[0] === '@' ? +(marks[v.slice(1).split(/[+-]/)[0]] + +(v.match(/[+-][\d.]+$/)?.[0] || 0)).toFixed(3) : Array.isArray(v) ? v.map(timed) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, timed(q)])) : v;
    const { cast, beats, start: _s, tail, open, box, back, rails, wideSide, side: _d, ...rest } = o; if (rest.league) rest.league = timed(rest.league);
    return { place: 'street', chapter: 2, alive: true, tap: true, playDialogueGaps: true, playTailAfterDialogue: true, props: {}, ...rest, duration, camera, actors, lines };
  }

  const GYM = { set: 'dream_gym', place: 'gym', gymBag: 'new', naturalBruno: true, box: [-1.3, 8, -7.2, 10], back: [[[0, 1], 8, .35]] }, ROW = { set: 'dream_market', place: 'street', box: [-14, 14, -2.2, 6.5], back: [[[0, 1], .9, .3]] }, NIGHT = { set: 'dream_market_dusk', place: 'street', box: [-14, 14, -2.2, 6.5], back: [[[0, 1], .9, .3]] }, HALL = { set: 'dream_hall', place: 'hall', box: [5.4, 12.4, -2.6, 2.9], back: [[[1, 0], .8, .2]], rails: 1 };
  const X = 40, PAPER = { pos: [-1.02, 1.9, -5.35], look: [-1.84, 1.84, -7.42], fov: 38 };

  const scenes = {
    /* 1 · The League form. Monday morning: a new poster beside Kai's, a form with three empty boxes and one empty line. */
    ch2_form: talk({
      ...GYM, finaleStage: 'league', league: { poster: true, form: [{ t: 0, at: 'wall' }, { t: '@take+.5', at: 'hand', who: 'fighter' }], inset: [['@corner', '@corner+1.25', 'form', -.03]] }, outfit: { fighter: 'street' }, start: 2.7,
      open: { pos: [1.9, 1.95, -2.6], look: [-.5, 1.62, -6.6], fov: 46, to: [1.5, 1.9, -3.1] },
      cast: { fighter: { at: [-.1, -6.0], from: [1.2, -3.4], face: [-1.9, -7.4] }, brick: { at: [1.6, -6.1], from: [3.8, -4.2], delay: .7, face: 'fighter', arms: { L: 'cross', R: 'cross2' } }, bruno: { at: [2.35, -4.95], from: [5.6, -3.4], delay: 6.4, pace: 1.25, face: 'fighter' } },
      beats: [
        { who: 'brick', shot: PAPER, text: L('That’s the Junior League. The poster went up this morning. Get three stamps and you can fight.', 'זאת ליגת הנוער. תלו את הפוסטר הבוקר. אוספים שלוש חותמות, ואז אפשר להילחם.', 'Это Юниорская лига. Афишу повесили сегодня утром. Соберёшь три печати, и тебя допустят.') },
        { who: 'fighter', to: 'brick', do: { fighter: { face: 'brick' } }, text: L('Have you ever tried to get in?', 'ניסית פעם להתקבל?', 'А ты сам пробовал туда попасть?') },
        { who: 'brick', to: 'fighter', text: L('Twice. Both times my kit got lost on the way, and they won’t let you fight without a kit.', 'פעמיים. בשתי הפעמים הציוד שלי הלך לאיבוד בדרך, ובלי ציוד לא נותנים לך להילחם.', 'Дважды. Оба раза моя форма пропала по дороге, а без формы не допускают.') },
        { who: 'brick', to: 'fighter', do: { brick: { arms: { R: 'thumb' } } }, text: L('Go to Vix first, she’s by the stalls. And don’t expect her to be nice.', 'תתחיל אצל ויקס, ליד הדוכנים. ואל תצפה שהיא תהיה נחמדה.', 'Начни с Викс, она у прилавков. И не жди, что она будет милой.') },
        { wait: 1.5, mark: 'take', shot: { pos: [1.15, 1.75, -4.1], look: [-.1, 1.55, -6.0], fov: 34 }, do: { fighter: { face: [.7, -4.6], arms: { R: 'open' }, look: { yaw: 0, pitch: -.35 } }, brick: { arms: {} } } },
        { who: 'fighter', mark: 'corner', to: 'bruno', do: { fighter: { look: { yaw: 0, pitch: -.3 } } }, text: L('It says here I need someone in my corner.', 'כתוב פה שאני צריך מישהו בפינה שלי.', 'Тут написано, что мне нужен свой человек в углу.') },
        { who: 'bruno', to: 'fighter', do: { fighter: { face: 'bruno', look: 'bruno' } }, text: L('Let’s see you get the stamps first.', 'קודם נראה אותך משיג את החותמות.', 'Сначала посмотрим, как ты соберёшь печати.') },
        { who: 'brick', to: 'fighter', do: { fighter: { look: { yaw: 0, pitch: -.3 } }, brick: { arms: { R: 'point' } } }, text: L('You missed a line.', 'שכחת שורה אחת.', 'Ты одну строчку пропустил.') },
        { who: 'fighter', mark: 'missed', to: 'brick', do: { brick: { arms: {} } }, text: L('I know.', 'אני יודע.', 'Знаю.') }
      ], tail: .9
    }),

    /* 2 · Vix's test. Dash passes; Vix looks at the feet before the face. */
    ch2_vix: talk({
      ...ROW, outfit: { fighter: 'street' }, start: 2.6, finaleStage: 'league', league: {},
      open: { pos: [-1.2, 1.75, 4.9], look: [-.6, 1.3, -1.2], fov: 43, to: [-.4, 1.7, 4.2] },
      cast: { fighter: { at: [-.75, -.35], from: [-3.3, .1], face: 'vix' }, vix: { at: [1.15, -.75], face: [-.6, 1.4], arms: { L: 'hips', R: 'hips' } }, dash: { at: [-1.7, 1.45], from: [7.4, 1.35], pace: 3.0, face: 'fighter' } },
      beats: [
        { who: 'dash', to: 'fighter', do: { dash: { arms: { R: 'count' }, look: 'fighter' } }, text: L('I got all three of my stamps in a week, you know.', 'אני, אגב, השגתי את שלוש החותמות תוך שבוע.', 'Я, между прочим, собрал все три печати за неделю.') },
        { wait: 1.6, shot: { pos: [1.7, 1.75, 3.6], look: [-3.0, 1.35, .4], fov: 40 }, do: { dash: { arms: {} }, fighter: { look: 'dash' } }, go: { dash: [-8.5, 1.2, 2.6] } },
        { who: 'fighter', to: 'vix', do: { fighter: { face: 'vix' }, dash: { act: 'off' } }, text: L('Who’s that guy?', 'מי זה?', 'А это кто такой?') },
        { who: 'vix', to: 'fighter', do: { vix: { face: 'fighter' } }, text: L('That’s Dash. He’s already in the league, and he never lets anyone forget it.', 'זה דאש. הוא כבר בליגה, והוא לא נותן לאף אחד לשכוח את זה.', 'Это Дэш. Он уже в лиге и никому не даёт об этом забыть.') },
        { who: 'fighter', to: 'vix', do: { fighter: { arms: { R: 'open' } } }, text: L('Brick told me you give the first stamp.', 'בריק אמר לי שאת נותנת את החותמת הראשונה.', 'Брик сказал, что первую печать ставишь ты.') },
        { who: 'vix', to: 'fighter', do: { fighter: { arms: {} }, vix: { look: [-.75, .1, -.35], arms: { L: 'cross', R: 'cross2' } } }, text: L('I do, but not to boxers whose feet are glued to the ground.', 'נכון, אבל לא למי שהרגליים שלו דבוקות לרצפה.', 'Ставлю. Но не тем, у кого ноги к земле приросли.') },
        { who: 'vix', to: 'fighter', do: { vix: { arms: { R: 'point' }, look: 'fighter' } }, text: L('One round with me, thirty seconds. Keep your feet moving, and the stamp is yours.', 'סיבוב אחד מולי, שלושים שניות. תמשיך לזוז, והחותמת שלך.', 'Один раунд со мной, тридцать секунд. Не стой на месте, и печать твоя.') }
      ]
    }),

    /* 3 · Stamp one, and somebody from the crew who saw it. */
    ch2_stamp1: talk({
      ...ROW, outfit: { fighter: 'street' }, finaleStage: 'league', league: { form: [{ t: 0, at: 'hand', who: 'vix' }, { t: '@stamp+1.2', at: 'none' }], stamps: 1, inset: [['@stamp+.15', '@stamp+1.2', 'form', .05]] }, start: 1.2,
      open: { pos: [.1, 1.75, 4.9], look: [.1, 1.3, -.55], fov: 42 },
      cast: { fighter: { at: [-.7, -.5], face: 'vix' }, vix: { at: [.95, -.6], face: 'fighter', arms: { R: 'open' } }, hyena: { at: [5.0, -1.7], face: [0, 0], arms: { L: 'cross', R: 'cross2' } } },
      beats: [
        { who: 'vix', to: 'fighter', mark: 'stamp', text: L('You’re still standing. Here’s my stamp.', 'נשארת על הרגליים. קח, החותמת שלי.', 'Устоял на ногах. Держи мою печать.') },
        { who: 'fighter', to: 'vix', text: L('Great. Two to go.', 'מעולה. נשארו שתיים.', 'Отлично. Осталось две.') },
        { who: 'vix', to: 'fighter', do: { vix: { face: [2.6, 1.4], look: 'hyena', arms: { L: 'hips' } } }, text: L('The King’s crew watched the whole round. They never stay till the end.', 'החבורה של המלך ראתה את כל הסיבוב. בדרך כלל הם הולכים באמצע.', 'Банда Короля смотрела весь раунд. Обычно они уходят раньше.') },
        { wait: 1.7, shot: { pos: [3.1, 1.7, .5], look: [5.0, 1.6, -1.7], fov: 34 }, do: { fighter: { look: 'hyena' }, hyena: { look: 'fighter' } } },
        { who: 'fighter', to: 'vix', do: { fighter: { face: 'vix' } }, text: L('Why? What do they want from me?', 'למה? מה הם רוצים ממני?', 'Зачем? Что им от меня нужно?') },
        { who: 'vix', to: 'fighter', do: { vix: { face: 'fighter', arms: {} } }, text: L('No idea. Go to Otto’s and get a kit, you can’t fight in a hoodie.', 'אין לי מושג. תקפוץ לחנות של אוטו ותקנה ציוד, לא נלחמים עם קפוצ׳ון.', 'Понятия не имею. Зайди к Отто за формой, в худи не дерутся.') }
      ]
    }),

    /* 4 · The first professional kit. The purchase happens inside the film (buy), the kit stays on for the rest of the game. */
    ch2_kit: talk({
      set: 'dream_shop', place: 'shop', outfit: { fighter: 'street' }, buyWith: 'kit', finaleStage: 'league', league: { kit: true, parcel: [{ t: 0, at: 'none' }, { t: '@go+0', at: 'hand', who: 'nico' }] }, side: null, box: [X - 2.6, X + 3.4, -2.55, 3.3], start: 2.6,
      open: { pos: [X + 1.7, 1.8, 3.15], look: [X + 1.0, 1.3, -1.6], fov: 43, to: [X + 1.55, 1.75, 2.7] },
      cast: { fighter: { at: [X + 1.35, -.35], from: [X + 3.4, 1.4], face: 'otto' }, otto: { at: [X + 1.2, -2.2], face: 'fighter', arms: { L: 'hips', R: 'hips' } }, nico: { at: [X + 3.5, 1.4], off: true, face: 'otto' } },
      beats: [
        { who: 'otto', to: 'fighter', do: { otto: { arms: { R: 'wave' } } }, text: L('Vix called this morning, so I packed you a league kit. This is what’s in it.', 'ויקס התקשרה הבוקר, אז ארזתי לך ציוד לליגה. זה מה שיש בפנים.', 'Викс звонила утром, и я собрал тебе комплект для лиги. Вот что внутри.') },
        { who: 'fighter', to: 'otto', shot: { pos: [X + 1.15, 1.5, -.1], look: [X + .42, 1.2, -1.55], fov: 40 }, do: { otto: { arms: {} }, fighter: { look: [X + .18, 1.08, -1.38] } }, text: L('You’ve still got that old glove.', 'הכפפה הישנה ההיא עדיין אצלך.', 'Та старая перчатка всё ещё у тебя.') },
        { who: 'otto', to: 'fighter', buy: true, do: { otto: { arms: { L: 'open' } } }, shot: { pos: [X + 1.12, 1.98, -.72], look: [X + 1.35, 1.08, -1.46], fov: 42, to: [X + 1.17, 1.88, -.82] }, text: L('Still not for sale. Gloves, trunks, boots, a belt. Pay me, and they’re all yours.', 'והיא עדיין לא למכירה. כפפות, מכנסיים, נעליים וחגורה. תשלם, והכול שלך.', 'И всё ещё не продаётся. Перчатки, шорты, боксёрки, пояс. Заплатишь, и всё твоё.') },
        { who: 'fighter', to: 'otto', do: { fighter: { arms: { R: 'fist' } }, otto: { arms: {} } }, text: L('Here. That’s what I won at the Docks on Friday.', 'קח. זה מה שהרווחתי בנמל ביום שישי.', 'Держи. Это я выиграл в Доках в пятницу.') },
        { who: 'otto', to: 'fighter', do: { fighter: { arms: {} }, otto: { arms: { L: 'hips', R: 'hips' } } }, text: L('I can’t think of a better way to spend it.', 'אין דרך טובה יותר לבזבז את זה.', 'Лучше и не потратишь.') },
        { wait: 1.6, shot: { pos: [X + 1.55, 1.75, -1.85], look: [X + 2.85, 1.15, .35], fov: 40 }, do: { nico: { act: 'idle' }, fighter: { look: 'nico' }, otto: { look: 'nico' } }, go: { nico: [X + 2.55, -.55, 1.5] } },
        { who: 'otto', to: 'nico', do: { otto: { arms: { R: 'point' } } }, text: L('Don’t carry it around all day. Nico! Parcel 214, by the back door, goes to Bruno’s gym.', 'חבל שתסחב את זה כל היום. ניקו! חבילה 214, ליד הדלת האחורית, הולכת למכון של ברונו.', 'Зачем тебе таскать это весь день? Нико! Посылка 214, у задней двери, едет в зал Бруно.') },
        { who: 'nico', mark: 'go', to: 'fighter', do: { nico: { arms: { L: 'thumb' } }, otto: { arms: {} } }, text: L('You’ll have it before dark, I promise!', 'היא תהיה אצלך לפני שמחשיך, מבטיח!', 'Привезу до темноты, обещаю!') }
      ]
    }),

    /* 5 · The skateboard. Vix may not step in: the league would take her licence. The Fighter has none to lose yet. */
    ch2_board: talk({
      ...NIGHT, outfit: { fighter: 'street' }, finaleStage: 'league', league: { board: [{ t: 0, at: 'hand', who: 'hyena' }] }, start: 2.3,
      open: { pos: [1.0, 1.95, 5.1], look: [.9, 1.15, -1.0], fov: 43, to: [.9, 1.85, 4.5] },
      cast: { hyena: { at: [2.1, -1.2], face: 'nico', arms: { R: 'low' } }, nico: { at: [.75, -.75], face: 'hyena', arms: { L: 'shrug', R: 'shrug' } }, fighter: { at: [-.65, .25], from: [-4.6, .7], face: 'hyena' }, vix: { at: [-1.75, -1.2], from: [-5.6, -.4], face: 'hyena', delay: .3 } },
      beats: [
        { who: 'nico', to: 'hyena', text: L('Hey, that’s my board! Give it back!', 'היי, זה הסקייטבורד שלי! תחזיר לי אותו!', 'Эй, это моя доска! Отдай!') },
        { who: 'hyena', to: 'nico', size: .84, aim: 1.42, text: L('I don’t see your name on it, kid.', 'אני לא רואה שכתוב עליו השם שלך, ילד.', 'Что-то я не вижу на ней твоего имени, малыш.') },
        { who: 'fighter', to: 'hyena', do: { nico: { arms: {} } }, text: L('You heard him. Give him the board.', 'שמעת אותו. תחזיר לו את הסקייטבורד.', 'Ты его слышал. Верни ему доску.') },
        { who: 'fighter', to: 'vix', do: { fighter: { look: 'vix', face: 'vix' } }, text: L('Vix, why aren’t you helping him?', 'ויקס, למה את לא עוזרת לו?', 'Викс, почему ты ему не поможешь?') },
        { who: 'vix', to: 'fighter', do: { vix: { arms: { L: 'cross', R: 'cross2' } } }, text: L('If I hit one of them, the league takes away my licence.', 'אם אני מרביצה לאחד מהם, הליגה לוקחת לי את הרישיון.', 'Если я ударю кого-то из них, лига отберёт у меня лицензию.') },
        { who: 'vix', to: 'fighter', do: { vix: { look: 'fighter' } }, text: L('You don’t have a licence yet, so they can’t take yours.', 'לך עוד אין רישיון, אז אין להם מה לקחת.', 'А у тебя лицензии ещё нет, так что отбирать нечего.') },
        { who: 'hyena', to: 'fighter', do: { hyena: { arms: { L: 'point', R: 'low' } }, fighter: { face: 'hyena', arms: { L: 'pound', R: 'pound' } } }, text: L('Come on then, rookie. Let’s see what you’ve got.', 'בוא, טירון. נראה מה אתה יודע.', 'Ну давай, новичок. Покажи, что умеешь.') }
      ]
    }),
    ch2_board_after: talk({
      ...NIGHT, outfit: { fighter: 'street' }, finaleStage: 'league', league: { board: [{ t: 0, at: 'hand', who: 'nico' }] }, start: 1.3,
      cast: { nico: { at: [.75, -.75], face: 'fighter' }, fighter: { at: [-.75, -.35], face: 'nico' }, vix: { at: [-.35, -2.0], face: 'nico' } },
      beats: [
        { who: 'nico', to: 'fighter', text: L('You got my board back! Thank you!', 'החזרת לי את הסקייטבורד! תודה!', 'Ты вернул мою доску! Спасибо!') },
        { who: 'nico', to: 'fighter', do: { nico: { look: [.6, .4, .4], lean: .08 } }, text: L('But they took your parcel. Otto’s going to think I lost another one.', 'אבל הם לקחו את החבילה שלך. אוטו יחשוב שאיבדתי עוד אחת.', 'Но они забрали твою посылку. Отто решит, что я потерял ещё одну.') },
        { who: 'fighter', to: 'nico', do: { fighter: { arms: { R: 'open' } }, nico: { lean: 0 } }, text: L('My new gloves were in there.', 'הכפפות החדשות שלי היו שם.', 'Там были мои новые перчатки.') },
        { who: 'vix', to: 'fighter', do: { fighter: { arms: {} } }, text: L('He’s my nephew. Thank you for helping him.', 'הוא האחיין שלי. תודה שעזרת לו.', 'Это мой племянник. Спасибо, что помог ему.') },
        { who: 'vix', to: 'fighter', do: { vix: { arms: { R: 'thumb' } } }, text: L('They ran that way, with the parcel. If you hurry, you can still catch them.', 'הם ברחו לשם, עם החבילה. אם תמהר, עוד תוכל לתפוס אותם.', 'Они убежали туда, с посылкой. Поторопись, ещё можешь их догнать.') }
      ]
    }),

    /* 6 · Right after the theft, on foot: the raccoon in brand-new league gloves. */
    ch2_gloves: talk({
      ...NIGHT, outfit: { fighter: 'street' }, finaleStage: 'league', league: { gloves: [{ t: 0, at: 'worn', who: 'raccoon' }] }, start: 1.6,
      open: { pos: [-3.3, 1.5, 2.5], look: [-.6, 1.3, -.6], fov: 42 },
      cast: { fighter: { at: [-.9, -.3], from: [-3.1, .3], face: [2.6, -1] }, nico: { at: [-1.9, -.95], from: [-4.4, -.4], face: 'raccoon' }, raccoon: { at: [2.7, -1.1], face: 'fighter', arms: { L: 'pound', R: 'pound' } } },
      beats: [
        { who: 'nico', to: 'raccoon', shot: { pos: [-.75, 1.55, 2.1], look: [-1.72, 1.3, -.95], fov: 36 }, do: { nico: { arms: { R: 'point' } } }, text: L('There he is! He’s got your gloves on!', 'הנה הוא! הוא עם הכפפות שלך!', 'Вон он! На нём твои перчатки!') },
        { who: 'raccoon', to: 'fighter', do: { nico: { arms: {} } }, text: L('Do you like them? I think they look better on me.', 'יפות, נכון? לדעתי הן יושבות עליי יותר טוב.', 'Нравятся? По-моему, мне они больше идут.') },
        { who: 'fighter', to: 'raccoon', text: L('They’re mine, and I want them back.', 'הן שלי, ואני רוצה אותן בחזרה.', 'Они мои, и я хочу их вернуть.') },
        { who: 'raccoon', to: 'fighter', do: { raccoon: { arms: { L: 'shrug', R: 'shrug' } } }, text: L('Sure, you can have them! You just have to catch me first!', 'אין בעיה, קח! רק תתפוס אותי קודם!', 'Да забирай! Только сначала поймай!') },
        { wait: 1.2, shot: { pos: [.5, 1.9, 3.4], look: [4.2, 1.1, -.6], fov: 42 }, do: { raccoon: { arms: {} } }, go: { raccoon: [9.5, -.6, 2.0] } }
      ], tail: .1
    }),
    ch2_stamp2: talk({
      ...NIGHT, outfit: { fighter: 'street' }, finaleStage: 'league', league: { gloves: [{ t: 0, at: 'hand', who: 'fighter' }], form: [{ t: 0, at: 'none' }, { t: '@two', at: 'hand', who: 'hazel' }, { t: '@two+1.05', at: 'none' }], stamps: 2, inset: [['@two', '@two+1.05', 'form', .05]] }, start: 1.3,
      cast: { raccoon: { at: [3.1, -1.75], face: 'fighter', arms: { L: 'shrug', R: 'shrug' } }, fighter: { at: [1.35, -.35], face: 'raccoon' }, hazel: { at: [-.4, -.75], from: [-2.7, -.9], face: 'fighter' } },
      beats: [
        { who: 'raccoon', to: 'fighter', text: L('Okay, you win. They were too tight for me anyway.', 'טוב, ניצחת. הן גם ככה היו קטנות עליי.', 'Ладно, твоя взяла. Они мне всё равно жмут.') },
        { wait: 1.2, shot: 'all', do: { raccoon: { arms: {} } }, go: { raccoon: [8.6, -1.4, 2.4] } },
        { who: 'hazel', to: 'fighter', do: { fighter: { face: 'hazel' }, raccoon: { act: 'off' } }, text: L('I’ve known him for ten years, and he’s never given anything back before.', 'אני מכירה אותו עשר שנים, והוא אף פעם לא החזיר משהו.', 'Я знаю его десять лет, и он ещё ни разу ничего не вернул.') },
        { who: 'hazel', to: 'fighter', do: { hazel: { arms: { R: 'open' } } }, text: L('The stalls have a stamp too, you know. Give me your form.', 'גם לדוכנים יש חותמת, אתה יודע. תן לי את הטופס.', 'У нас, торговцев, тоже есть печать. Дай-ка свой бланк.') },
        { who: 'fighter', to: 'hazel', mark: 'two', do: { hazel: { arms: {} } }, text: L('That’s two. Thank you, Mrs. Hazel.', 'זאת כבר השנייה. תודה, גברת הייזל.', 'Это уже вторая. Спасибо, миссис Хейзел.') }
      ]
    }),

    /* 7 · Side story, Nico's parcels: the labels under Otto's lamp. Somebody turned 351 into 357 with one stroke of gold ink. */
    ch2_nico: talk({
      set: 'dream_shop', place: 'shop', outfit: { fighter: 'street' }, side: null, box: [X - 2.6, X + 3.4, -2.55, 3.3], start: 1.5, finaleStage: 'league',
      league: { label: [{ t: 0, at: 'hand', who: 'nico' }, { t: '@take+.6', at: 'hand', who: 'fighter' }], inset: [['@gold', '@gold+3.4', 'label']], reveal: ['@gold+.5', '@gold+1.9'] },
      open: { pos: [X + 1.7, 1.8, 3.15], look: [X + 1.4, 1.3, -1.6], fov: 43, to: [X + 1.55, 1.75, 2.7] },
      cast: { otto: { at: [X + 1.2, -2.2], face: 'nico', arms: { L: 'hips', R: 'hips' } }, nico: { at: [X + 2.05, -.75], face: 'otto' }, fighter: { at: [X + .75, -.35], from: [X + 3.4, 1.4], face: 'nico' } },
      beats: [
        { who: 'otto', to: 'nico', text: L('Six parcels, Nico. Six! What am I supposed to tell these people?', 'שש חבילות, ניקו. שש! מה אני אמור להגיד לאנשים?', 'Шесть посылок, Нико. Шесть! Что мне людям говорить?') },
        { who: 'nico', to: 'otto', shot: { pos: [X + 1.5, 1.52, -1.72], look: [X + 2.08, 1.36, -.7], fov: 42 }, text: L('I didn’t lose them! I found their labels under the raccoon’s stall. Look!', 'לא איבדתי אותן! מצאתי את התוויות שלהן מתחת לדוכן של הדביבון. תראה!', 'Я их не терял! Их этикетки лежали под прилавком енота. Вот, смотри!') },
        { who: 'fighter', to: 'nico', mark: 'take', do: { otto: { arms: {} }, fighter: { arms: { R: 'open' } } }, text: L('Can I see one under the lamp?', 'אפשר לראות אחת מתחת למנורה?', 'Можно посмотреть одну под лампой?') },
        { who: 'fighter', to: 'otto', mark: 'gold', do: { fighter: { face: 'otto', arms: {} } }, text: L('There’s gold on it. Somebody added a line to the number.', 'יש פה זהב. מישהו הוסיף קו למספר.', 'Тут золото. Кто-то дорисовал к номеру черту.') },
        { who: 'otto', to: 'fighter', gap: 1.6, do: { otto: { arms: { R: 'chin' } } }, text: L('My book says 351. The label says 357, so it went to the wrong door.', 'בספר שלי כתוב 351. על התווית כתוב 357, אז היא הגיעה לדלת הלא נכונה.', 'В моей книге 351. А на этикетке 357, вот она и попала не в ту дверь.') },
        { who: 'fighter', to: 'otto', do: { otto: { arms: {} } }, text: L('So Nico took it exactly where the label said.', 'אז ניקו הביא אותה בדיוק לאן שכתוב על התווית.', 'Значит, Нико отвёз её точно туда, куда было написано.') },
        { who: 'nico', to: 'otto', shot: { pos: [X + 1.5, 1.52, -1.72], look: [X + 2.08, 1.36, -.7], fov: 38 }, do: { nico: { arms: { L: 'fist' } } }, text: L('I told you! I didn’t lose any of them!', 'אמרתי לך! לא איבדתי אף אחת!', 'Я же говорил! Я ни одной не потерял!') },
        { who: 'otto', to: 'fighter', do: { nico: { arms: {} }, otto: { arms: { L: 'open' } } }, text: L('All six have it. And they were all league kits, for six new boxers.', 'זה מופיע על כל השש. ובכולן היה ציוד לליגה, לשישה מתאגרפים חדשים.', 'И так на всех шести. А в них была форма лиги, для шести новых боксёров.') },
        { who: 'otto', to: 'nico', do: { otto: { arms: { R: 'open' } } }, text: L('I’m sorry, Nico. I should have believed you.', 'סליחה, ניקו. הייתי צריך להאמין לך.', 'Прости, Нико. Надо было тебе поверить.') }
      ]
    }),

    /* 8 · The hustler's bet, and what to do with him after it. */
    ch2_bet: talk({
      ...ROW, outfit: { fighter: 'street' }, start: 1.9, finaleStage: 'league', league: {},
      cast: { hazel: { at: [1.95, -1.05], face: 'raccoon', arms: { L: 'hips' } }, raccoon: { at: [.6, -1.45], face: 'hazel', arms: { R: 'open' } }, fighter: { at: [-.85, -.25], from: [-4.0, .4], face: 'raccoon' } },
      beats: [
        { who: 'raccoon', to: 'hazel', text: L('Come on, play one more time! You almost had it!', 'נו, עוד פעם אחת! כמעט הצלחת!', 'Ну давайте ещё разок! У вас почти получилось!') },
        { who: 'hazel', to: 'fighter', do: { raccoon: { look: 'fighter' } }, text: L('I can’t. That was all the money I made this week.', 'אני לא יכולה. זה כל הכסף שהרווחתי השבוע.', 'Не могу. Это всё, что я заработала за неделю.') },
        { who: 'fighter', to: 'raccoon', text: L('Then I’ll play. If I win, she gets her money back.', 'אז אני אשחק. אם אני מנצח, היא מקבלת את הכסף בחזרה.', 'Тогда сыграю я. Если выиграю, ты вернёшь ей деньги.') },
        { who: 'raccoon', to: 'fighter', do: { raccoon: { face: 'fighter', arms: { L: 'wave', R: 'open' } } }, text: L('You again? Fine. One round. Hit me four times, and she gets it all back.', 'שוב אתה? טוב. סיבוב אחד. תפגע בי ארבע פעמים, והיא מקבלת הכול בחזרה.', 'Опять ты? Ладно. Один раунд. Попадёшь четыре раза, и она получит всё обратно.') }
      ]
    }),
    ch2_choice: talk({
      ...ROW, outfit: { fighter: 'street' }, start: 1.2, finaleStage: 'league', league: {},
      cast: { hazel: { at: [1.95, -1.05], face: 'raccoon' }, raccoon: { at: [.6, -1.45], face: 'fighter', arms: { L: 'shrug', R: 'shrug' } }, fighter: { at: [-.85, -.25], face: 'raccoon' } },
      beats: [
        { who: 'hazel', to: 'raccoon', text: L('Now give me my money back, please. All of it.', 'ועכשיו תחזיר לי בבקשה את הכסף. את כולו.', 'А теперь верни мне, пожалуйста, деньги. Все.') },
        { who: 'raccoon', to: 'fighter', do: { raccoon: { arms: { R: 'open' } } }, text: L('Take it, take it! Just let me go, and I’ll tell you something about the King.', 'קחי, קחי! רק תנו לי ללכת, ואספר לכם משהו על המלך.', 'Берите, берите! Только отпустите, и я расскажу кое-что про Короля.') },
        { who: 'hazel', to: 'fighter', do: { hazel: { arms: { R: 'point' } } }, text: L('Or we could take him to the guard. There’s a reward for him.', 'או שניקח אותו לשומר. יש עליו פרס.', 'А можно отвести его к охраннику. За него дают награду.') }
      ], tail: .2
    }),
    ch2_freed: talk({
      ...ROW, outfit: { fighter: 'street' }, start: .7, finaleStage: 'league', league: { medal: [{ t: 0, at: 'none' }, { t: '@medal+.6', at: 'hand', who: 'hazel' }] },
      cast: { hazel: { at: [1.75, -1.75], face: 'raccoon' }, raccoon: { at: [.3, -.8], face: 'fighter' }, fighter: { at: [-1.05, .05], face: 'raccoon' } },
      beats: [
        { who: 'raccoon', to: 'fighter', do: { raccoon: { arms: { R: 'chin' }, lean: .07 } }, text: L('Listen for his laugh. The King laughs right before he really hits you.', 'תקשיב לצחוק שלו. המלך צוחק רגע לפני שהוא באמת מכה.', 'Слушай его смех. Король смеётся прямо перед настоящим ударом.') },
        { who: 'raccoon', to: 'fighter', do: { raccoon: { arms: {}, lean: 0 } }, text: L('And they never told us whose gloves those were. We just got a number, 274.', 'ואף פעם לא אמרו לנו של מי הכפפות. קיבלנו רק מספר, 274.', 'И нам не говорили, чьи это перчатки. Нам дали только номер, 274.') },
        { wait: 1.3, shot: 'all', go: { raccoon: [-8, -1.7, 2.6] } },
        { who: 'hazel', to: 'fighter', mark: 'medal', do: { fighter: { face: 'hazel' }, hazel: { face: 'fighter', arms: {} } }, text: L('You know, that wolf had my money in his hand, and he put it back.', 'אתה יודע, הזאב ההוא החזיק את הכסף שלי ביד, והוא החזיר אותו.', 'Знаешь, тот волк держал мои деньги в лапах и положил их обратно.') },
        { who: 'hazel', to: 'fighter', size: .46, aim: 1.74, text: L('All he wanted was this old medal. It isn’t even mine.', 'כל מה שהוא רצה זה את המדליה הישנה הזאת. והיא אפילו לא שלי.', 'Ему нужна была только эта старая медаль. А она ведь даже не моя.') }
      ]
    }),
    ch2_guarded: talk({
      ...ROW, outfit: { fighter: 'street' }, start: .7, finaleStage: 'league', league: { medal: [{ t: 0, at: 'none' }, { t: '@medal+.6', at: 'hand', who: 'hazel' }] },
      cast: { hazel: { at: [1.35, -1.55], face: 'fighter' }, raccoon: { at: [2.7, -.9], face: 'fighter', arms: { L: 'shrug', R: 'shrug' } }, fighter: { at: [-.35, -.35], face: 'hazel' } },
      beats: [
        { who: 'raccoon', to: 'fighter', text: L('You’re making a mistake! I could have told you something!', 'אתה עושה טעות! יכולתי לספר לך משהו!', 'Зря ты так! Я мог бы тебе кое-что рассказать!') },
        { who: 'hazel', to: 'fighter', do: { hazel: { arms: { R: 'open' } } }, text: L('Here’s your reward, forty coins. He had a note on him with just a number, 274.', 'הנה הפרס שלך, ארבעים מטבעות. היה לו פתק, ורק מספר כתוב בו: 274.', 'Вот твоя награда, сорок монет. У него была записка, а в ней только номер, 274.') },
        { who: 'hazel', to: 'fighter', mark: 'medal', do: { fighter: { face: 'hazel' }, hazel: { face: 'fighter', arms: {} } }, text: L('You know, that wolf had my money in his hand, and he put it back.', 'אתה יודע, הזאב ההוא החזיק את הכסף שלי ביד, והוא החזיר אותו.', 'Знаешь, тот волк держал мои деньги в лапах и положил их обратно.') },
        { who: 'hazel', to: 'fighter', size: .46, aim: 1.74, text: L('All he wanted was this old medal. It isn’t even mine.', 'כל מה שהוא רצה זה את המדליה הישנה הזאת. והיא אפילו לא שלי.', 'Ему нужна была только эта старая медаль. А она ведь даже не моя.') }
      ]
    }),

    /* 9 · The crowd circle, then the owner of the market. His laugh comes before the blow: the first look at his tell. */
    ch2_circle: talk({
      ...NIGHT, outfit: { fighter: 'street' }, start: 2.0, finaleStage: 'league', league: { crowd: true },
      cast: { dash: { at: [1.2, -.9], face: 'fighter', arms: { L: 'hips', R: 'hips' } }, fighter: { at: [-.6, -.3], from: [-4.2, .3], face: 'dash' }, vix: { at: [-.2, -2.0], face: 'fighter' }, rourke: { at: [1.35, .75], face: 'fighter' } },
      beats: [
        { who: 'dash', to: 'fighter', text: L('You’ve got two stamps already? It’s only Thursday!', 'כבר יש לך שתי חותמות? היום רק יום חמישי!', 'У тебя уже две печати? Сегодня только четверг!') },
        { who: 'fighter', to: 'dash', text: L('You said it took you a week.', 'אמרת שלקח לך שבוע.', 'Ты говорил, что у тебя ушла неделя.') },
        { who: 'dash', to: 'fighter', do: { dash: { arms: { R: 'count' } } }, text: L('Yeah, well, the last one is the hardest. There are three of us, one after the other.', 'כן, טוב, האחרונה הכי קשה. אנחנו שלושה, אחד אחרי השני.', 'Ну да, но последняя самая трудная. Нас трое, один за другим.') },
        { who: 'rourke', to: 'fighter', do: { dash: { arms: {} }, fighter: { face: 'rourke' } }, text: L('Remember me from Friday? I came for a rematch.', 'זוכר אותי מיום שישי? באתי לקרב חוזר.', 'Помнишь меня с пятницы? Я хочу отыграться.') },
        { who: 'rourke', to: 'fighter', text: L('You know, after our fight somebody went around asking who you were.', 'אתה יודע, אחרי הקרב שלנו מישהו הסתובב ושאל מי אתה.', 'Знаешь, после нашего боя кто-то ходил и расспрашивал, кто ты такой.') },
        { who: 'fighter', to: 'rourke', text: L('The man in the hood?', 'האיש עם הקפוצ׳ון?', 'Тот, в капюшоне?') },
        { who: 'rourke', to: 'fighter', text: L('What hood?', 'איזה קפוצ׳ון?', 'В каком капюшоне?') },
        { who: 'vix', to: 'fighter', do: { fighter: { face: 'dash' } }, text: L('This stamp comes from the crowd, not from me. So give them a good fight.', 'את החותמת הזאת נותן הקהל, לא אני. אז תן להם קרב טוב.', 'Эту печать ставит толпа, а не я. Так что покажи им хороший бой.') }
      ]
    }),
    ch2_king: talk({
      ...NIGHT, outfit: { fighter: 'street' }, start: 1.3, finaleStage: 'league', league: { crowd: true, crate: '@laugh+2.35', laugh: [['@laugh+.3', '@laugh+2.0']] },
      cast: { fighter: { at: [-.55, -.35], face: 'vix', arms: { R: 'fist' } }, vix: { at: [-1.6, -1.35], face: 'fighter' }, king: { at: [1.75, -.85], from: [7.0, -.4], delay: 2.2, pace: 1.15, face: 'fighter' }, hyena: { at: [3.0, -1.9], from: [8.4, -1.5], delay: 2.2, pace: 1.15, face: 'fighter' } },
      beats: [
        { who: 'vix', to: 'fighter', text: L('That was your third stamp. Now you just need somebody in your corner.', 'זאת הייתה החותמת השלישית. עכשיו חסר לך רק מישהו בפינה.', 'Это третья печать. Теперь нужен только свой человек в углу.') },
        { wait: 3.6, shot: { pos: [-.2, 1.6, 1.35], look: [3.9, 1.4, -.75], fov: 34, to: [.15, 1.6, 1.1], lookTo: [2.6, 1.4, -.8] }, do: { fighter: { face: 'king', look: 'king', arms: {} }, vix: { look: 'king', arms: { L: 'cross', R: 'cross2' } } } },
        { who: 'king', to: 'fighter', text: L('Not so fast. This is my market, and I decide who fights here.', 'לא כל כך מהר. זה השוק שלי, ואני מחליט מי נלחם כאן.', 'Не спеши. Это мой рынок, и я решаю, кто здесь дерётся.') },
        { who: 'fighter', to: 'king', text: L('Then come and fight me yourself.', 'אז בוא תילחם בי בעצמך.', 'Тогда выходи против меня сам.') },
        { wait: 3.4, mark: 'laugh', shot: { pos: [-.05, 1.35, 1.2], look: [1.72, 1.5, -.72], fov: 38, to: [.08, 1.35, 1.05] }, do: { king: { arms: { L: 'hips', R: 'hips' }, look: { yaw: 0, pitch: .35 } } } },
        { who: 'king', to: 'fighter', do: { king: { arms: { R: 'point' }, look: 'fighter' } }, text: L('I will. Saturday, at the City Sports Hall. Bring somebody to carry you home.', 'בשמחה. בשבת, באולם הספורט העירוני. תביא מישהו שיסחוב אותך הביתה.', 'С радостью. В субботу, в городском спортзале. Захвати кого-нибудь, кто понесёт тебя домой.') },
        { wait: 1.6, shot: 'all', go: { king: [8.4, -.3, 4.2], hyena: [9.4, -1.5, 4.0] }, do: { king: { arms: {} } } },
        { who: 'vix', to: 'fighter', do: { vix: { arms: {} }, fighter: { face: 'vix' }, king: { act: 'off' }, hyena: { act: 'off' } }, text: L('Did you see that? He laughed, and then he smashed that crate. He does that in the ring too.', 'ראית את זה? הוא צחק, ואז ריסק את הארגז. ככה הוא גם בזירה.', 'Видел? Он засмеялся, а потом разбил ящик. На ринге он делает так же.') }
      ]
    }),

    /* 10 · Fang wants the form. He is paid, and the slip has a gold stamp and no name. */
    ch2_fang: talk({
      ...NIGHT, outfit: { fighter: 'street' }, start: 2.4, finaleStage: 'league', league: { form: [{ t: 0, at: 'hand', who: 'fighter' }] },
      open: { pos: [-2.4, 1.75, 4.0], look: [-1.0, 1.3, -.6], fov: 42, to: [-1.9, 1.7, 3.5] },
      cast: { fighter: { at: [-.9, -.35], from: [-3.0, .1], face: [2, -.8], look: { yaw: 0, pitch: -.3 } }, fang: { at: [1.35, -.85], from: [4.6, -1.9], delay: 1.0, face: 'fighter' } },
      beats: [
        { who: 'fang', to: 'fighter', text: L('That’s a nice form you’ve got. Give it to me and go home.', 'יופי של טופס יש לך. תן לי אותו ולך הביתה.', 'Хороший у тебя бланк. Отдай его мне и иди домой.') },
        { who: 'fighter', to: 'fang', text: L('No way. I worked hard for those stamps.', 'אין סיכוי. עבדתי קשה בשביל החותמות האלה.', 'Ни за что. Я эти печати честно заработал.') },
        { who: 'fang', to: 'fighter', do: { fang: { arms: { L: 'pound', R: 'pound' } } }, text: L('Somebody paid me to stop you. That piece of paper will do.', 'מישהו שילם לי כדי לעצור אותך. הנייר הזה יספיק.', 'Мне заплатили, чтобы я тебя остановил. Этой бумажки хватит.') }
      ]
    }),
    ch2_fang_after: talk({
      ...NIGHT, outfit: { fighter: 'street' }, start: 1.4, finaleStage: 'league', league: { slip: [{ t: 0, at: 'none' }, { t: '@go+.9', at: 'ground', xz: [.75, -.35] }, { t: '@read', at: 'hand', who: 'fighter' }], inset: [['@read+.75', '@read+3', 'slip']] },
      cast: { fang: { at: [1.5, -.9], face: 'fighter', act: 'tired' }, fighter: { at: [-.7, -.35], face: 'fang' } },
      beats: [
        { who: 'fang', to: 'fighter', text: L('Fine, keep it. He’ll just send somebody else.', 'טוב, שיישאר אצלך. הוא כבר ישלח מישהו אחר.', 'Ладно, оставь себе. Он просто пришлёт другого.') },
        { wait: 2.6, mark: 'go', shot: 'all', do: { fang: { act: 'idle' } }, go: { fang: [7.5, -1.4, 3.6] } },
        { wait: 1.6, shot: { pos: [.35, 1.35, 1.35], look: [.75, .1, -.35], fov: 36 }, do: { fang: { act: 'off' }, fighter: { face: [.75, -.35], look: [.75, 0, -.35] } } },
        { who: 'fighter', mark: 'read', shot: { pos: [.55, 1.62, 1.2], look: [-.62, 1.32, -.3], fov: 34 }, do: { fighter: { face: [.5, 1.4], arms: { R: 'open' }, look: { yaw: 0, pitch: -.35 } } }, text: L('He dropped his pay slip. No name, just a gold stamp. And last Friday’s date.', 'נפל לו פתק של תשלום. אין עליו שם, רק חותמת זהב. והתאריך של יום שישי שעבר.', 'Он обронил квитанцию. Имени на ней нет, только золотая печать. И дата: прошлая пятница.') }
      ]
    }),

    /* 11 · Learning the laugh. Saturday morning; Vix has never been inside Bruno's Gym. */
    ch2_laugh: talk({
      ...GYM, finaleStage: 'league', league: { poster: true, laugh: [['@haha', '@haha+1.1']], laughs: 'brick' }, outfit: { fighter: 'kit' }, start: 2.2, box: [-1.9, 6, -7, 9],
      open: { pos: [.1, 1.95, 6.7], look: [-.15, 1.35, .9], fov: 43, to: [.05, 1.9, 6.2] },
      cast: { vix: { at: [1.75, 1.9], from: [4.4, 3.4], face: 'brick', arms: {} }, brick: { at: [.75, .55], face: 'vix', arms: {} }, fighter: { at: [-1.35, 1.7], face: 'brick' }, bruno: { at: [-.75, .1], face: 'fighter', arms: { L: 'cross', R: 'cross2' } } },
      beats: [
        { who: 'fighter', to: 'bruno', do: { fighter: { face: 'bruno' } }, text: L('I’ve got all three stamps, and the fight is tonight. Will you sign?', 'יש לי את כל שלוש החותמות, והקרב הערב. תחתום לי?', 'У меня все три печати, и бой сегодня вечером. Подпишешь?') },
        { who: 'bruno', to: 'fighter', text: L('Ask me tonight. First listen to Vix, she has an idea.', 'תשאל אותי הערב. קודם תקשיב לוויקס, יש לה רעיון.', 'Спроси вечером. Сначала послушай Викс, у неё есть идея.') },
        { who: 'vix', to: 'fighter', do: { vix: { look: 'fighter' } }, text: L('I paid them twice to leave Nico alone. Twice! And they still robbed him. Now go beat their King.', 'שילמתי להם פעמיים שיעזבו את ניקו. פעמיים! והם שדדו אותו בכל זאת. אז לך תנצח את המלך שלהם.', 'Я им дважды платила, чтобы отстали от Нико. Дважды! А они его всё равно ограбили. Так что иди и побей их Короля.') },
        { who: 'vix', to: 'brick', do: { vix: { arms: { R: 'point' } }, fighter: { face: 'brick' } }, text: L('Brick, today you’re the King. Laugh like him, and then throw a punch.', 'בריק, היום אתה המלך. תצחק כמוהו, ואז תיתן אגרוף.', 'Брик, сегодня ты Король. Засмейся, как он, а потом бей.') },
        { who: 'brick', to: 'vix', do: { vix: { arms: {} } }, text: L('I don’t really laugh much.', 'אני לא טיפוס שצוחק.', 'Я вообще-то не смеюсь.') },
        { who: 'vix', to: 'brick', do: { vix: { arms: { L: 'cross', R: 'cross2' } } }, text: L('Then we’ll stay here until you do.', 'אז נישאר פה עד שתצחק.', 'Значит, будем стоять здесь, пока не засмеёшься.') },
        { who: 'brick', mark: 'haha', to: 'fighter', do: { brick: { face: 'fighter' } }, text: L('Okay, okay. Ha, ha, ha.', 'טוב, טוב. חה, חה, חה.', 'Ладно, ладно. Ха, ха, ха.') }
      ]
    }),

    /* 12 · League night. The coach who said "not my fight" walks in, looks at the wraps and signs. */
    ch2_hall: talk({
      ...HALL, outfit: { fighter: 'track_wraps' }, finaleStage: 'league', league: { form: [{ t: 0, at: 'none' }, { t: '@empty+0', at: 'hand', who: 'bruno' }], inset: [['@empty+.7', '@empty+2.3', 'form', -.075, .42], ['@sign+.5', '@sign+1.2', 'form', -.03]], stamps: 3, signed: '@sign+.2' }, start: 2.6,
      open: { pos: [11.6, 2.35, 1.5], look: [5.6, 1.35, -.3], fov: 48, to: [10.9, 2.1, 1.25] },
      cast: { fighter: { at: [7.55, .2], face: [12, 0], arms: { L: 'pound', R: 'pound' } }, vix: { at: [6.75, -.55], face: 'fighter' }, bruno: { at: [8.75, -.2], from: [12.4, -.3], pace: 1.3, delay: 1.1, face: 'fighter' } },
      beats: [
        { who: 'vix', to: 'fighter', do: { vix: { arms: { R: 'thumb' } } }, text: L('You still don’t have anyone in your corner. They won’t let you fight alone.', 'עדיין אין לך אף אחד בפינה. לבד לא ייתנו לך להילחם.', 'В твоём углу до сих пор никого. Одного тебя на ринг не выпустят.') },
        { who: 'bruno', to: 'fighter', do: { vix: { arms: {}, look: 'bruno' }, fighter: { face: 'bruno', look: 'bruno' } }, text: L('Wait. Who did your wraps tonight?', 'רגע. מי קשר לך הערב את הבנדאז׳ים?', 'Стой. Кто тебе сегодня руки бинтовал?') },
        { who: 'fighter', to: 'bruno', do: { fighter: { arms: {} } }, text: L('I did it myself.', 'אני בעצמי.', 'Я сам.') },
        { who: 'bruno', to: 'fighter', shot: { pos: [8.25, 1.62, 1.15], look: [7.93, 1.22, .12], fov: 34 }, do: { bruno: { arms: { L: 'open', R: 'open' } }, fighter: { arms: { L: 'open', R: 'open' } } }, text: L('Twice around the thumb. I haven’t seen anyone do that in years.', 'פעמיים סביב האגודל. שנים לא ראיתי מישהו עושה את זה.', 'Дважды вокруг большого пальца. Много лет такого не видел.') },
        { who: 'fighter', to: 'bruno', text: L('It’s how my dad used to do it.', 'ככה אבא שלי היה עושה.', 'Так папа всегда делал.') },
        { wait: 2.4, shot: { pos: [8.3, 1.8, 2.6], look: [8.15, 1.55, 0], fov: 34 }, do: { fighter: { arms: { L: 'open', R: 'open' } }, bruno: { lean: .06, look: [8.1, 1.15, 0] } } },
        { who: 'bruno', to: 'fighter', do: { bruno: { arms: {}, lean: 0, look: 'fighter' }, fighter: { arms: {} } }, text: L('Give me the form. I’ll sign it.', 'תן לי את הטופס. אני חותם.', 'Давай бланк. Я подпишу.') },
        // his thumb stops on the line that is still empty ("Who taught you to box?"); he looks at the fighter, then he signs. No words.
        { wait: 4.4, mark: 'empty', shot: { pos: [7.75, 1.72, 1.35], look: [8.72, 1.62, -.2], fov: 30 }, do: { bruno: { look: { yaw: 0, pitch: -.35 } }, fighter: { look: 'bruno' } } },
        { who: 'bruno', mark: 'sign', to: 'fighter', text: L('From now on I’m in your corner. Let’s go.', 'מעכשיו אני בפינה שלך. בוא נלך.', 'Теперь я в твоём углу. Пошли.') }
      ], tail: 1.1
    }),
    ch2_win: talk({
      ...HALL, outfit: { fighter: 'kit' }, finaleStage: 'league', league: { cheer: true }, start: 1.5,
      open: { pos: [11.2, 2.1, 1.2], look: [6.9, 1.35, -.1], fov: 46 },
      cast: { king: { at: [8.75, -.3], face: 'fighter' }, fighter: { at: [7.35, .2], face: 'king', arms: { R: 'fist' } }, nico: { at: [8.35, .55], from: [12.8, .5], off: true, face: 'fighter' }, vix: { at: [6.5, -.5], face: 'king' } },
      beats: [
        { who: 'king', to: 'fighter', text: L('Okay, you beat me. My crew won’t bother you anymore.', 'טוב, ניצחת אותי. החבורה שלי לא תציק לך יותר.', 'Ладно, ты меня победил. Моя банда тебя больше не тронет.') },
        { who: 'king', to: 'fighter', do: { king: { arms: {} } }, text: L('But I’m not the one you should worry about. I just did what they paid me to do.', 'אבל לא ממני אתה צריך להיזהר. עשיתי רק מה ששילמו לי לעשות.', 'Но бояться тебе надо не меня. Я делал то, за что мне платили.') },
        { who: 'fighter', to: 'king', text: L('Who paid you?', 'מי שילם לך?', 'Кто тебе платил?') },
        { who: 'king', to: 'fighter', do: { king: { arms: { R: 'open' } } }, text: L('I never saw him. I just got an envelope with a gold stamp on it.', 'אף פעם לא ראיתי אותו. פשוט הגיעה מעטפה עם חותמת זהב.', 'Я его ни разу не видел. Просто приходил конверт с золотой печатью.') },
        { wait: 2.2, shot: { pos: [9.7, 1.75, -2.5], look: [8.05, 1.35, .15], fov: 42 }, do: { fighter: { arms: {} } }, go: { king: [12.8, -.45, 3.0, { arms: {} }], nico: [8.35, .5, 2.0] } },
        { who: 'nico', to: 'fighter', do: { fighter: { face: 'nico' }, king: { act: 'off' } }, text: L('You won! The whole place went crazy! Well, everybody except one guy.', 'ניצחת! כל האולם השתגע! טוב, כולם חוץ מאחד.', 'Ты победил! Весь зал с ума сошёл! Ну, все, кроме одного.') },
        { who: 'nico', to: 'fighter', do: { nico: { arms: { R: 'thumb' } } }, text: L('He stood at the back with his hood up and a gold seam on his gloves. The second you won, he left.', 'הוא עמד מאחור עם קפוצ׳ון על הראש ותפר זהוב על הכפפות. ברגע שניצחת, הוא הלך.', 'Он стоял сзади, в капюшоне и в перчатках с золотым швом. Ты победил, и он сразу ушёл.') },
        { who: 'vix', to: 'fighter', do: { nico: { arms: {} }, fighter: { face: 'vix' } }, text: L('The Docks already called. I said no. You’ve got a licence now, and you’d lose it.', 'כבר התקשרו מהנמל. אמרתי להם שלא. יש לך רישיון עכשיו, ואם תילחם שם ייקחו לך אותו.', 'Из Доков уже звонили. Я отказалась. У тебя теперь лицензия, а за бой там её отберут.') }
      ]
    }),
    ch2_pinned: talk({
      ...GYM, evening: true, finaleStage: 'league', league: { poster: true, form: [{ t: 0, at: 'pinned' }], slip: [{ t: 0, at: 'none' }, { t: '@read+0', at: 'hand', who: 'fighter' }], inset: [['@read+1.1', '@read+9', 'slip']], stamps: 3, signed: true }, outfit: { fighter: 'street' }, start: 2.4,
      open: { pos: [-2.0, 2.2, -7.05], look: [-.35, 1.75, -5.6], fov: 42, to: [-1.75, 2.15, -6.85] },
      cast: { fighter: { at: [-.95, -5.95], face: [-1.6, -7.5], look: [-1.6, 2.6, -7.5] }, bruno: { at: [.8, -5.25], from: [2.4, -3.0], face: [-1.6, -7.5], arms: {} } },
      beats: [
        { who: 'bruno', to: 'fighter', shot: { pos: [.35, 2.0, -4.0], look: [-1.35, 2.3, -7.4], fov: 38, to: [.1, 2.05, -4.5] }, do: { bruno: { look: [-1.6, 2.6, -7.5] } }, text: L('This whole wall used to be full of forms like yours.', 'פעם כל הקיר הזה היה מלא בטפסים כמו שלך.', 'Раньше вся эта стена была в таких бланках.') },
        { who: 'fighter', to: 'bruno', do: { fighter: { face: 'bruno' } }, text: L('The King got an envelope with that gold stamp, too. You know whose it is.', 'גם המלך קיבל מעטפה עם חותמת הזהב הזאת. אתה יודע של מי היא.', 'Королю тоже приходил конверт с этой печатью. Ты знаешь, чья она.') },
        { who: 'bruno', to: 'fighter', do: { bruno: { face: 'fighter', arms: { R: 'coachGuide' } } }, text: L('It’s his league. He buys boxers too. He bought Kai, and Kai never called me again.', 'הליגה שלו. הוא גם קונה מתאגרפים. הוא קנה את קאי, ומאז קאי לא התקשר אליי.', 'Лига его. И боксёров он покупает. Купил Кая, и Кай мне больше не звонил.') },
        { who: 'fighter', to: 'bruno', text: L('So it’s his league, and he doesn’t want me in it. What’s his name?', 'אז זאת הליגה שלו, והוא לא רוצה אותי בה. איך קוראים לו?', 'Значит, лига его, и меня он там видеть не хочет. Как его зовут?') },
        { who: 'bruno', to: 'fighter', do: { bruno: { arms: {}, look: [-2.05, 2.75, -7.4] } }, text: L('I don’t say his name in here. Go to bed, we start at six.', 'את השם שלו אני לא אומר פה. לך לישון, מתחילים בשש.', 'Его имени я здесь не произношу. Иди спать, начинаем в шесть.') },
        { wait: 1.9, shot: { pos: [-1.15, 2.5, -5.3], look: [-1.62, 2.58, -7.45], fov: 34, to: [-1.3, 2.52, -5.7] }, go: { bruno: [2.6, -3.0, 2.6] } },
        { wait: 2.9, mark: 'read', shot: { pos: [.35, 1.75, -4.25], look: [-.9, 1.58, -5.8], fov: 32 }, do: { fighter: { face: [.4, -4.2], arms: { R: 'open' }, look: { yaw: 0, pitch: -.35 } } } }
      ], tail: 1.5
    })
  };
  // the purchase waits at the line that shows the kit; the buy button belongs to dream-scenes.js
  { const s = scenes.ch2_kit, l = s.lines[2]; s.buy = { t: +(l.t + .95).toFixed(2) }; l.hold = true; }

  const api = { scenes, ids: Object.keys(scenes), talk, L };
  if (typeof module !== 'undefined') module.exports = api; else { window.LeagueCore = api; window.DreamCore?.register?.(scenes); }
})();
