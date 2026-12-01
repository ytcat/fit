/* The Chapter 1 story bridge from advanced training to the second Brick bout. */
(() => {
  const C = typeof module !== 'undefined' ? require('./dream-core.js') : window.DreamCore;
  const line = (t, who, en, he, ru) => ({ t, who, text: { en, he, ru }, hold: true });
  const gym = { set: 'dream_gym', place: 'gym', chapter: 1, tap: true, playTailAfterDialogue: true, gymBag: 'new', plant: true, ramp: .32, naturalBruno: true };
  const scenes = {
    dream_fair_invite: {
      ...gym, evening: true, playDialogueGaps: true, duration: 6.1, outfit: { fighter: 'kit' },
      actors: {
        fighter: { rig: 'fighter', keys: [
          { t: 0, x: .82, z: 3.04, face: 'bruno', look: 'bruno', act: 'tired' },
          { t: 1.2, act: 'idle' }, { t: 2.85, look: 'bruno' },
          { t: 4.48, face: [1.4, 8], look: [1.4, 1.5, 8] }, { t: 6.1, x: 1.4, z: 5.1 }
        ] },
        bruno: { rig: 'bruno', keys: [
          { t: 0, x: -.68, z: 2.6, face: 'fighter', look: 'fighter' },
          { t: .86, arms: { R: 'coachGuide' } }, { t: 2.05, arms: {} },
          { t: 2.82, arms: { R: 'open' } }, { t: 4.16, arms: {} }
        ] }
      },
      camera: [
        { t: 0, pos: [.1, 2.02, 7.97], look: [.0, 1.26, 2.94], fov: 41 },
        { t: .85, pos: [.23, 1.95, 7.42], look: [.0, 1.43, 2.87], fov: 41 },
        { t: .85, cut: true, pos: [1.40, 1.74, 5.62], look: [-.49, 1.54, 2.65], fov: 40 },
        { t: 4.43, pos: [1.29, 1.76, 5.32], look: [-.49, 1.56, 2.65], fov: 40 },
        { t: 4.43, cut: true, pos: [-2.31, 1.92, 6.6], look: [.47, 1.25, 3.31], fov: 42 },
        { t: 6.1, pos: [-2.7, 2.08, 6.89], look: [1.25, 1.31, 4.45], fov: 42 }
      ],
      lines: [
        line(.96, 'bruno', "That's enough for today. Take the evening off. There's a fair open nearby. Go have some fun.", 'מספיק להיום. קח ערב חופשי. יש יריד פתוח לא רחוק, לך תיהנה קצת.', 'На сегодня хватит. Отдохни вечером. Тут рядом ярмарка ещё открыта. Сходи, развейся.'),
        { ...line(2.91, 'bruno', "And stay out of trouble. You've got a big fight tomorrow.", 'ואל תסתבך, מחר יש לך קרב חשוב.', 'И смотри, не влипни ни во что. Завтра у тебя важный бой.'), dur: 1.42 }
      ]
    },
    dream_fair_departure: {
      set: 'dream_fair_departure', place: 'street', chapter: 1, tap: true, playTailAfterDialogue: true, duration: 5.1,
      outfit: { fighter: 'street' }, plant: true, ramp: .26,
      actors: { fighter: { rig: 'fighter', keys: [
        { t: 0, x: .06, z: 4.75, face: [.31, 8], look: [.31, 1.6, 8] },
        { t: 1.17, x: .26, z: 6.03 }, { t: 1.47, look: { yaw: .31, pitch: .15 } },
        { t: 1.9, look: { yaw: .1, pitch: -.10 }, lean: .035 },
        { t: 2.24, look: { yaw: -.12, pitch: .0 }, lean: 0 },
        { t: 3.5, face: [1.75, 9], look: [1.75, 1.4, 9] },
        { t: 5.1, x: 1.55, z: 7.75 }
      ] } },
      camera: [
        { t: 0, pos: [3.63, 1.96, 11.92], look: [-.26, 2.69, 5.06], fov: 47 },
        { t: 1.65, pos: [2.69, 1.81, 10.31], look: [.08, 2.01, 5.92], fov: 43 },
        { t: 1.65, cut: true, pos: [-2.40, 1.72, 8.74], look: [.20, 1.60, 6.01], fov: 37 },
        { t: 3.38, pos: [-2.28, 1.70, 8.59], look: [.21, 1.60, 6.02], fov: 37 },
        { t: 3.38, cut: true, pos: [2.55, 1.75, 4.99], look: [.55, 1.33, 7.14], fov: 48 },
        { t: 5.1, pos: [2.44, 1.83, 5.46], look: [1.48, 1.38, 8.80], fov: 48 }
      ],
      lines: [{ ...line(2.27, 'fighter', "Right. Time for bed. Big day tomorrow.", 'טוב, הגיע הזמן לישון. מחר יום חשוב.', 'Ладно, пора спать. Завтра важный день.'), dur: 1.10 }]
    },
    dream_morning_rematch: {
      ...gym, overnight: true, overnightKitAt: 6.3, duration: 10, outfit: { fighter: 'street' },
      actors: {
        fighter: { rig: 'fighter', keys: [
          { t: 0, x: 7.03, z: 8.55, face: [8.70, 8.31], look: [8.87, 1.58, 8.30] },
          { t: 1.37, x: 8.42, z: 8.33 }, { t: 1.68, arms: { R: 'point' } },
          { t: 2.15, arms: {}, face: [8.55, 10.3], look: [8.55, 1.38, 10.3] },
          { t: 3.48, x: 8.55, z: 10.38 }, { t: 3.53, act: 'off' },
          { t: 6.3, jump: true, x: .72, z: 3.0, face: 'bruno', look: 'bruno', act: 'idle' },
          { t: 9.12, act: 'guard' }
        ] },
        bruno: { rig: 'bruno', keys: [
          { t: 0, x: -.76, z: 2.67, face: 'fighter', look: 'fighter', act: 'off' },
          { t: 6.3, act: 'idle' }, { t: 7.75, arms: { R: 'coachGuide' } }, { t: 9.1, arms: {} }
        ] }
      },
      props: {
        // [daylight]. The lamp goes out while he passes the partition; sunrise follows a separate empty-window shot.
        lighting: [
          { t: 0, v: [0] }, { t: 4.18, v: [0] }, { t: 6.28, v: [1], ease: 'smoother' }, { t: 10, v: [1] }
        ]
      },
      camera: [
        { t: 0, pos: [5.08, 1.82, 10.84], look: [8.21, 1.14, 8.65], fov: 46 },
        { t: 2.13, pos: [5.43, 1.77, 11.11], look: [8.38, 1.18, 8.81], fov: 44 },
        { t: 2.13, cut: true, pos: [6.23, 1.34, 10.83], look: [8.83, 1.02, 9.61], fov: 44 },
        { t: 4.18, pos: [6.4, 1.27, 11.12], look: [8.94, 1.06, 9.72], fov: 44 },
        { t: 4.18, cut: true, pos: [4.80, 1.92, 1.02], look: [6.34, 2.56, -5.58], fov: 39 },
        { t: 6.31, pos: [4.82, 1.93, .52], look: [6.46, 2.62, -5.72], fov: 39 },
        { t: 6.31, cut: true, pos: [1.55, 1.71, 6.26], look: [-.15, 1.55, 2.83], fov: 40 },
        { t: 8.53, pos: [1.43, 1.71, 5.98], look: [-.19, 1.54, 2.87], fov: 40 },
        { t: 8.53, cut: true, pos: [-.02, 2.01, 7.66], look: [.01, 1.34, 2.9], fov: 42 },
        { t: 10, pos: [.17, 2.00, 7.38], look: [.12, 1.40, 2.89], fov: 42 }
      ],
      lines: [{ ...line(7.85, 'bruno', "Morning. We've got until tonight. Let's start with a warm-up.", 'בוקר טוב. יש לנו עד הערב. בוא נתחיל בחימום.', 'Доброе утро. У нас есть время до вечера. Начнём с разминки.'), dur: 1.12 }]
    }
  };
  if (typeof module !== 'undefined') module.exports = { scenes };
  else { C.register(scenes); window.OvernightCore = { scenes }; }
})();
