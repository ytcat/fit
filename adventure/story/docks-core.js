/* Chapter 1: Docks entrance and outcomes, return to Bruno's gym, Brick's rematch and the victory-only chapter ending.
 * Dialogue is shared with the portrait fallback (adventure/story.js). Docks films register only if the Rourke rig is available.
 * Gym films use the standard Bruno's Gym set (including the Kai Roo wall poster) and their own temporary hand and chair props. */
(() => {
  const C = typeof module !== 'undefined' ? require('./dream-core.js') : window.DreamCore;
  const Story = typeof module !== 'undefined' ? require('../story.js') : window.AdventureStory;
  const L = (en, he, ru) => ({ en, he, ru });
  const said = (id, kind, i, t, who) => { const l = Story.lines[id][kind][i]; return { t, who: who || l.who, text: l.text, hold: true }; };
  const PRIZE = (typeof window !== 'undefined' && window.GameDomain?.storyRewards?.docks_fight) || 120;
  const prize = s => String(s).replace(/\{prize\}/g, String(PRIZE));
  const P = (en, he, ru) => L(prize(en), prize(he), prize(ru));

  /* ---------------------------------------------------------------- beat 10: the Docks (arena-sets.js docks: circle at 0,0; quay door on -z) */
  const DOOR = [1.5, -11.2], STOP_F = [.4, -1.85], STOP_B = [-.55, -2.25], ROURKE = [.15, .95];
  const docks = {
    set: 'dream_docks', place: 'docks', chapter: 1, tap: true, duration: 24, outfit: { fighter: 'track_wraps' },
    actors: {
      fighter: { rig: 'fighter', keys: [
        { t: 0, x: 1.9, z: -15.5, face: [.2, -4], look: { yaw: 0, pitch: .1 } },                        // in through the quay door
        { t: 4.4, x: .9, z: -8.6, look: { yaw: 0, pitch: 0 } },
        { t: 6.4, x: .25, z: -4.6 },                                                                 // the lane through the crowd
        { t: 8.6, x: STOP_F[0], z: STOP_F[1], face: [ROURKE[0], ROURKE[1]], look: [0, 1.4, .3] },
        { t: 10.6, look: 'bruno', face: 'bruno' },
        { t: 13.3, arms: { R: 'open' } }, { t: 14.6, arms: {} },
        { t: 16.0, look: [ROURKE[0], 1.6, ROURKE[1]], face: [ROURKE[0], ROURKE[1]] },
        { t: 17.4, arms: { L: 'fist', R: 'fist' } }, { t: 18.8, arms: {} },                         // "I didn't come this far to walk away."
        { t: 21.6, arms: { R: 'fist' } }
      ] },
      bruno: { rig: 'bruno', keys: [
        { t: 0, x: .7, z: -16.1, face: [.2, -4], look: 'fighter' },
        { t: 4.6, x: -.1, z: -9.2 },
        { t: 6.8, x: .0, z: -5.2 },
        { t: 9.0, x: STOP_B[0], z: STOP_B[1], face: [0, .3], look: [0, 1.4, .3] },
        { t: 11.4, look: 'fighter', face: 'fighter', arms: { R: 'open' } }, { t: 13.0, arms: { L: 'hips', R: 'hips' } },
        { t: 19.4, look: [ROURKE[0], 1.6, ROURKE[1]] }
      ] },
      hook: { rig: 'rourke', keys: [
        { t: 0, x: ROURKE[0], z: ROURKE[1], face: [STOP_F[0], STOP_F[1]], look: [1.2, 1.6, -9], arms: { L: 'hips', R: 'hips' } },
        { t: 8.0, look: 'fighter' },
        { t: 18.6, arms: { R: 'point' } },                                                          // "Fresh meat. Wrap those hands, pup."
        { t: 20.6, x: ROURKE[0], z: ROURKE[1], arms: { L: 'fist', R: 'fist' } },
        { t: 21.8, x: ROURKE[0], z: .6 }
      ] }
    },
    camera: [
      { t: 0, pos: [-.7, 1.95, 1.7], look: [1.4, 1.5, -11], fov: 40 },                                // from the circle: the quay door, night outside, two figures
      { t: 4.4, pos: [-.6, 1.9, 1.5], look: [.9, 1.45, -8.5], fov: 38, ease: 'smooth' },
      { t: 4.4, cut: true, pos: [1.7, 1.7, -.6], look: [.3, 1.5, -6.2], fov: 36 },                  // through the lane in the crowd
      { t: 8.6, pos: [1.6, 1.7, -.4], look: [-.1, 1.5, -2.4], fov: 34, ease: 'smooth' },
      { t: 8.6, cut: true, pos: [1.25, 1.65, .6], look: [-.15, 1.5, -2.05], fov: 34 },              // the two of them inside the circle
      { t: 11.6, pos: [1.2, 1.65, .5], look: [-.15, 1.5, -2.05], fov: 33, ease: 'linear' },
      { t: 11.6, cut: true, pos: [.45, 1.66, -.55], look: [-.55, 1.5, -2.25], fov: 33 },          // three-quarter front on Bruno
      { t: 16.0, pos: [.48, 1.66, -.5], look: [-.55, 1.5, -2.25], fov: 32, ease: 'linear' },
      { t: 16.0, cut: true, pos: [-.05, 1.62, -.55], look: [.4, 1.62, -1.85], fov: 31 },            // on the Fighter: he stays
      { t: 18.4, pos: [-.08, 1.62, -.45], look: [.4, 1.62, -1.85], fov: 30, ease: 'linear' },
      { t: 18.4, cut: true, pos: [-.55, 1.7, -.7], look: [.15, 1.68, .95], fov: 30 },              // three-quarter front on Rourke
      { t: 24, pos: [-.6, 1.68, -.8], look: [.15, 1.64, .7], fov: 29, ease: 'linear' }
    ],
    props: {},
    lines: [
      { t: 2.2, who: 'bruno', dur: 2.0, text: L('Stay close. And keep your mouth shut.', 'תישאר קרוב. ותסתום את הפה.', 'Держись рядом. И помалкивай.') },
      said('docks_fight', 'intro', 0, 9.6),                                                         // "No ring, no gloves... this is illegal."
      said('docks_fight', 'intro', 1, 12.0),                                                        // Bruno: "Your call. Walk away or fight."
      { t: 16.4, who: 'fighter', hold: true, text: L("I didn't come this far to walk away.", 'לא באתי עד לפה כדי ללכת.', 'Я не для того так далеко зашёл, чтобы уйти.') },
      { t: 18.8, who: 'hook', hold: true, text: L('Fresh meat. Wrap those hands tight, pup.', 'בשר טרי. תהדק את התחבושות, גור.', 'Свежее мясо. Бинтуй руки крепче, щенок.') },
      { t: 21.8, who: 'bruno', text: L('Guard up. Go.', 'שמירה למעלה. קדימה.', 'Руки выше. Вперёд.') }
    ]
  };

  /* after the fight: in the circle under the work lamp */
  const after = win => ({
    set: 'dream_docks', place: 'docks', chapter: 1, tap: true, playDialogueGaps: true, duration: win ? 17 : 9, outcome: win ? 'win' : 'loss', playTailAfterDialogue: win, outfit: { fighter: 'track_wraps' },
    carry: win ? { pouch: [{ t: 0, on: 'off' }, { t: 3.4, on: 'hook', hand: 'R' }, { t: 6.4, on: 'fighter', hand: 'R' }] } : undefined,
    actors: {
      fighter: { rig: 'fighter', keys: win ? [
        { t: 0, x: -.55, z: -.2, face: [.9, .05], look: 'hook' },
        { t: 6.0, arms: { R: 'low' } }, { t: 7.2, arms: { R: 'fist' } },
        { t: 8.5, look: 'hook', arms: {} },
        { t: 10.3, look: 'offscreen' },                                             // hears the low voice and turns his head first
        { t: 13.9, face: [.2, -4], look: [.2, 1.55, -4] },
        { t: 16.4, x: -.23, z: -2.35, look: [.2, 1.55, -4] }
      ] : [
        { t: 0, x: -.55, z: -.2, face: [.9, .05], look: 'hook', lean: .08, arms: { L: 'low', R: 'hang' } },
        { t: 5.0, look: 'bruno' }
      ] },
      hook: { rig: 'rourke', keys: win ? [
        { t: 0, x: 2.35, z: -.05, face: [2.9, -.08], look: [2.9, .9, -.08] },                        // at the drum
        { t: 2.6, arms: { R: 'low' } },                                                            // picks up the purse
        { t: 3.6, x: 2.35, z: -.05, arms: {} },
        { t: 5.2, x: .75, z: .05, face: 'fighter', look: 'fighter', arms: { R: 'low' } },
        { t: 7.0, arms: {} }, { t: 8.65, look: 'offscreen' },
        { t: 10.7, face: 'offscreen', look: 'offscreen' }, { t: 13.35, look: 'fighter' }
      ] : [
        { t: 0, x: .95, z: .1, face: 'fighter', look: 'fighter', arms: { L: 'hips', R: 'hips' } },
        { t: 1.2, arms: { R: 'point' } }, { t: 3.4, arms: { L: 'hips', R: 'hips' } }
      ] },
      ...(win ? { offscreen: { rig: 'docks_stranger', ramp: .24, keys: [
        { t: 0, x: .15, z: -4.3, act: 'off' },
        { t: 8.6, x: 1.2, z: -1.15, act: 'idle', jump: true, face: 'hook', look: 'hook' },
        { t: 10.3, look: 'fighter' },                                              // sees the Lion glance over
        { t: 10.95, face: [.82, -2.05], look: [.82, 1.6, -2.05] },
        { t: 11.2, x: 1.2, z: -1.15 },
        { t: 12.15, x: .24, z: -2.24 },
        { t: 13.15, x: .16, z: -3.38 },                                            // use the existing crowd aisle
        { t: 14.0, x: .24, z: -4.35 },
        { t: 14.85, x: 1.32, z: -5.0 },                                            // behind the front ranks, not through them
        { t: 15.5, x: 2.28, z: -5.22 },
        { t: 15.7, act: 'off' }                                                   // only after the cut returns to the ring
      ] } } : {}),
      bruno: { rig: 'bruno', keys: [
        { t: 0, x: -1.7, z: -1.9, face: 'fighter', look: 'fighter' },
        { t: win ? 9.0 : 4.6, x: -1.15, z: -1.1, face: 'fighter', look: 'fighter', arms: win ? { R: 'thumb' } : { R: 'open' } },
        { t: win ? 11.0 : 6.6, arms: {} }
      ] }
    },
    camera: win ? [
      { t: 0, pos: [.6, 1.75, -1.2], look: [2.6, 1.0, -.05], fov: 36 },                               // Rourke at the drum (every camera inside the circle)
      { t: 3.8, pos: [.7, 1.72, -1.15], look: [2.4, 1.05, -.05], fov: 36, ease: 'smooth' },
      { t: 3.8, cut: true, pos: [-2.0, 2.15, 1.2], look: [.1, 1.25, -.07], fov: 40 },               // the purse changes hands (from behind the Fighter, high)
      { t: 8.6, pos: [-1.95, 2.1, 1.15], look: [.1, 1.25, -.07], fov: 39, ease: 'linear' },
      { t: 8.6, cut: true, pos: [1.8, 1.66, .65], look: [1.13, 1.57, -.96], fov: 33 },    // hood, not a full portrait
      { t: 9.47, pos: [1.74, 1.67, .62], look: [1.14, 1.57, -.98], fov: 33, ease: 'linear' },
      { t: 9.47, cut: true, pos: [2.32, 1.68, 1.15], look: [1.02, 1.47, -.42], fov: 41 },           // widen to include Rourke receiving the warning
      { t: 10.10, cut: true, pos: [.62, 1.66, -1.35], look: [-.53, 1.66, -.2], fov: 34 },   // Lion's reaction
      { t: 11.52, pos: [.61, 1.66, -1.31], look: [-.53, 1.66, -.2], fov: 34, ease: 'linear' },
      { t: 11.52, cut: true, pos: [-.05, 1.83, 1.08], look: [.43, 1.36, -3.25], fov: 38 },   // from inside the circle into the crowd
      { t: 15.7, pos: [-.10, 1.85, .95], look: [.28, 1.38, -4.2], fov: 38, ease: 'smooth' },
      { t: 15.7, cut: true, pos: [-1.45, 1.87, 1.02], look: [-.28, 1.31, -1.92], fov: 40 },
      // After the stranger leaves, cut to what actually remains on the floor.
      { t: 15.72, cut: true, pos: [.69, .56, -.72], look: [.42, .048, -1.40], fov: 32 },
      { t: 17, pos: [.64, .53, -.79], look: [.42, .048, -1.40], fov: 32, ease: 'smooth' }
    ] : [
      { t: 0, pos: [.2, 1.6, -2.2], look: [.2, 1.45, 0], fov: 34 },
      { t: 4.4, pos: [.15, 1.6, -2.1], look: [.2, 1.45, 0], fov: 33, ease: 'linear' },
      { t: 4.4, cut: true, pos: [-.6, 2.1, -2.2], look: [-.4, 1.2, -.4], fov: 38 },
      { t: 9, pos: [-.65, 2.25, -2.3], look: [-.4, 1.2, -.4], fov: 38, ease: 'smooth' }
    ],
    props: {},
    lines: win ? [
      { t: 4.2, who: 'hook', hold: true, text: P('Here. Your share: {prize} coins.', 'קח. החלק שלך: {prize} מטבעות.', 'Вот твоя доля: {prize} монет.') },
      { ...said('docks_fight', 'outro', 1, 8.8), dur: 2.8 },
      { t: 15.73, who: 'bruno', dur: 1.22, text: L('A black wrap. Gold stitch.', 'תחבושת שחורה. תפר זהוב.', 'Чёрный бинт. Золотой шов.') }
    ] : [
      said('docks_fight', 'lost', 0, 1.0, 'hook'),                                                   // "The Docks aren't a gym, pup."
      { t: 4.8, who: 'bruno', hold: true, text: L('Get up. We learn and we come back.', 'קום. לומדים וחוזרים.', 'Вставай. Учимся и возвращаемся.') }
    ]
  });

  /* The coach asks for the one moment that mattered. Rehearse the loss of balance on the gym floor. */
  const advanced = {
    set: 'dream_gym', place: 'gym', chapter: 1, duration: 10, tap: true, evening: true, gymBag: 'new',
    naturalBruno: true, playDialogueGaps: true, playTailAfterDialogue: true, outfit: { fighter: 'kit' },
    actors: {
      fighter: { rig: 'fighter', ramp: .22, keys: [
        { t: 0, x: -.6, z: 2.4, face: 'bruno', look: 'bruno' },
        { t: 1.1, x: -.95, z: 2.4, lean: -.14, drop: .075, arms: { L: 'open', R: 'open' } },
        { t: 1.7, lean: 0, drop: 0, arms: {} },
        { t: 4.0, arms: { R: 'coachAsk' } }, { t: 5.1, arms: {} },
        { t: 7.4, face: 'bruno', act: 'guard' },
        { t: 9.4, x: -.90, z: 2.28 }
      ] },
      bruno: { rig: 'bruno', keys: [
        { t: 0, x: .75, z: 2.52, face: 'fighter', look: 'fighter' },
        { t: 2.2, arms: { R: 'coachGuide' } }, { t: 3.1, arms: {} },
        { t: 5.8, arms: { R: 'coachAsk' } }, { t: 7.4, arms: {} }
      ] }
    },
    camera: [
      { t: 0, pos: [-.1, 1.80, 6.8], look: [0, 1.10, 2.4], fov: 39 },
      { t: 1.96, cut: true, pos: [-2.35, 1.62, 4.70], look: [.26, 1.54, 2.52], fov: 39 },
      { t: 3.65, cut: true, pos: [1.15, 1.70, 4.96], look: [-.68, 1.51, 2.44], fov: 42 },
      { t: 5.38, cut: true, pos: [-2.35, 1.62, 4.70], look: [.26, 1.54, 2.52], fov: 39 },
      { t: 7.55, cut: true, pos: [-.17, 2.01, 6.9], look: [-.16, 1.17, 2.47], fov: 39 },
      { t: 10, pos: [-.32, 1.86, 6.57], look: [-.20, 1.18, 2.42], fov: 39 }
    ],
    lines: [said('advanced_training','intro',0,2.18), said('advanced_training','intro',1,3.89), said('advanced_training','intro',2,5.63)]
  };

  /* Fight night: cast greetings are visual; the only spoken lines are the two before the bell. */
  const RX = -4.6, RZ = -3.3, TOP = .92;
  const night = {
    set: 'dream_gym', place: 'gym', chapter: 1, tap: true, playDialogueGaps: true, playTailAfterDialogue: true, duration: 12.5, evening: true, gymBag: 'new',
    finaleStage: 'rematch', outfit: { fighter: 'kit', pip: 'kit' },
    actors: {
      fighter: { rig: 'fighter', ramp: .33, keys: [
        { t: 0, x: RX - 1.65, y: TOP, z: RZ + 1.52, face: 'bruno', look: 'bruno' },
        { t: 3.7, face: 'brick', look: 'brick' },
        { t: 5.5, x: RX - .78, y: TOP, z: RZ + .28, face: 'brick', look: 'brick' },
        { t: 8.6, arms: { R: 'fist' } }, { t: 10.4, act: 'guard' }
      ] },
      bruno: { rig: 'bruno', keys: [
        { t: 0, x: RX - 1.63, y: TOP, z: RZ + 2.38, face: 'fighter', look: 'fighter', arms: { R: 'coachGuide' } },
        { t: 1.4, arms: {} }, { t: 4.08, look: 'brick', face: 'brick' }
      ] },
      brick: { rig: 'brick', ramp: .29, keys: [
        { t: 0, x: RX + 1.41, y: TOP, z: RZ -.75, face: 'fighter', look: 'fighter' },
        { t: 3.3, arms: { L: 'hips', R: 'hips' } },
        { t: 5.5, x: RX + .80, y: TOP, z: RZ + .20, face: 'fighter', look: 'fighter', arms: {} },
        { t: 10.4, act: 'guard' }
      ] },
      hazel: { rig: 'hazel', keys: [
        { t: 0, x: RX + .3, z: RZ + 4.0, face: [RX,RZ], look: 'fighter', arms: { R: 'wave' } },
        { t: 2.6, arms: {} }, { t: 5.0, look: 'brick' }
      ] },
      otto: { rig: 'otto', keys: [
        { t: 0, x: RX + 2.4, z: RZ + 4.0, face: [RX,RZ], look: 'fighter' },
        { t: 2.3, arms: { R: 'thumb' } }, { t: 3.5, arms: {} }
      ] },
      pip: { rig: 'pip', keys: [
        { t: 0, x: RX + 1.4, z: RZ + 4.0, face: [RX,RZ], look: 'fighter', arms: { R: 'fist' } },
        { t: 3.1, arms: {} }
      ] }
    },
    camera: [
      { t: 0, pos: [-.72, 2.83, 4.70], look: [-3.75, 1.82, -1.99], fov: 48 },
      { t: 1.35, cut: true, pos: [RX + .95, 1.9, RZ + 6.15], look: [RX + 1.34, 1.55, RZ + 3.99], fov: 50 },
      { t: 3.45, cut: true, pos: [RX + 1.6, 2.66, RZ + 1.70], look: [RX - .84, 2.28, RZ + 1.15], fov: 45 },
      { t: 5.8, cut: true, pos: [RX - .80, 2.49, RZ + 1.62], look: [RX + .81, 2.48, RZ + .21], fov: 38 },
      { t: 8.18, cut: true, pos: [RX + .98, 2.63, RZ + 1.63], look: [RX -.78, 2.49, RZ + .28], fov: 38 },
      { t: 10.54, cut: true, pos: [RX + .03, 2.79, RZ + 2.72], look: [RX, 2.10, RZ + .23], fov: 44 }
    ],
    lines: [said('brick','intro',0,6.0), {...said('brick','intro',1,8.40), dur:2.10}]
  };

  // Handshake and glove removal on the canvas; the time cut moves the cast to the (unchanged) Kai wall.
  const end = {
    set: 'dream_gym', place: 'gym', chapter: 1, tap: true, duration: 21.5, evening: true, gymBag: 'new',
    finaleStage: 'outro', playDialogueGaps: true, playTailAfterDialogue: true, naturalBruno: true, outfit: { fighter: 'kit', pip: 'kit' },
    actors: {
      fighter: { rig: 'fighter', keys: [
        { t: 0, x: RX -.73, y: TOP, z: RZ + .20, face: 'brick', look: 'brick' },
        { t: 1.75, face: 'brick' },
        { t: 2.71, x: RX -.40, y: TOP, z: RZ -.13, face: Math.PI/2, look: 'brick' },
        { t: 5.6, x: .02, y: 0, z: -4.42, face: Math.PI/2, look: 'pip', jump: true },
        { t: 9.35, x: -4.46, y: TOP, z: -5.18, face: [-5.7,-7.5], look: [-5.7,2.55,-7.41], jump: true },
        { t: 12.2, face:'bruno', look: 'bruno' },
        { t: 16.91, x: .25, y: 0, z: 1.43, jump: true, face: [.25,.82], look: [.25,.81,.82] },
        { t: 17.97, lean: .30, drop: .13, face: Math.PI },
        { t: 18.33, lean: .46, drop: .22, face: Math.PI },
        { t: 18.96, lean: .24, drop: .12 }, { t: 19.43, lean: .08, drop: .04 },
        { t: 19.70, lean: .02, drop: .01, face: Math.PI },
        { t: 19.87, face: 2.84 }, { t: 20.06, face: 2.23 },
        { t: 20.28, face: Math.PI/2, look: [1.4,1.25,1.45] },
        { t: 21.5, x: 1.23, z: 1.45, face: Math.PI/2, look: [1.4,1.25,1.45] }
      ] },
      brick: { rig: 'brick', keys: [
        { t: 0, x: RX + .68, y: TOP, z: RZ + .22, face: 'fighter', look: 'fighter', lean: .045 },
        { t: 1.75, face: 'fighter' },
        { t: 2.71, x: RX + .41, y: TOP, z: RZ + .66, face: -Math.PI/2, look: 'fighter' },
        { t: 5.6, act: 'off' }
      ] },
      pip: { rig: 'pip', keys: [
        { t: 0, x: .80, z: -3.86, face: -Math.PI/2, act: 'off' },
        { t: 5.6, act: 'idle', face: -Math.PI/2, look: 'fighter' },
        { t: 9.35, act: 'off' }
      ] },
      bruno: { rig: 'bruno', keys: [
        { t: 0, x: -2.86, y: TOP, z: -5.22, face: [-4.46,-5.18], act: 'off' },
        { t: 9.35, act: 'idle', face: 'fighter', look: 'fighter' },
        { t: 15.15, arms: { R: 'coachGuide' } },
        { t: 16.91, x: 2.08, y: 0, z: 1.92, jump: true, arms: {}, look: 'fighter' },
        { t: 17.75, face: [2.08,1.27], look: [2.08,.9,1.34] },
        { t: 18.75, lean: .31, drop: .135 }, { t: 20.10, lean: .01, drop: .01 }
      ] }
    },
    camera: [
      { t: 0, pos: [RX + .12, 2.79, RZ + 2.2], look: [RX + .04, 2.15, RZ + .2], fov: 48 },
      { t: 2.32, cut: true, pos: [RX - 1.58, 2.62, RZ + 1.90], look: [RX, 2.24, RZ + .28], fov: 48 },
      { t: 5.6, cut: true, pos: [.51, 1.63, -1.79], look: [.41, 1.39, -4.34], fov: 43 },
      { t: 9.35, cut: true, pos: [-4.2, 2.68, -3.99], look: [-5.29, 2.54, -7.23], fov: 42 },
      { t: 11.62, cut: true, pos: [-4.21, 2.66, -6.90], look: [-3.63, 2.37, -5.11], fov: 39 },
      { t: 16.91, cut: true, pos: [-1.48, 1.96, 4.48], look: [1.04, 1.11, 1.21], fov: 51 },
      { t: 21.5, pos: [-.94, 1.94, 4.37], look: [1.12, 1.11, 1.25], fov: 51 }
    ],
    lines: [
      { ...said('brick', 'outro', 0, 7.0), dur: 1.95 },
      said('brick', 'outro', 1, 11.95),
      said('brick', 'outro', 2, 13.34),
      {...said('brick', 'outro', 3, 15.01),dur:1.86}
    ]
  };

  const scenes = { dream_docks: docks, dream_docks_after: after(true), dream_advanced_training: advanced, dream_fight_night: night, dream_chapter_end: end };
  const variants = { dream_docks_after: { win: after(true), loss: after(false) }, dream_fight_night: { won: night, lost: night } };
  const api = { scenes, variants, ids: Object.keys(scenes), PRIZE, places: { DOOR, STOP_F, STOP_B, ROURKE, RING: [RX, RZ, TOP] } };
  if (typeof module !== 'undefined') module.exports = api;
  else {
    window.DocksCore = api;
    // The gym films register now; the Docks films need Rourke's rig (cast-docks.js): without it they stay unregistered and the step
    // keeps its portrait lines.
    const pick = ids => [Object.fromEntries(ids.map(k => [k, scenes[k]])), Object.fromEntries(ids.filter(k => variants[k]).map(k => [k, variants[k]]))];
    window.DreamCore?.register?.(...pick(['dream_advanced_training', 'dream_fight_night', 'dream_chapter_end']));
    const docksIn = () => { if (window.StoryCast?.defs?.rourke) window.DreamCore?.register?.(...pick(['dream_docks', 'dream_docks_after'])); };
    if (window.StoryCast?.defs?.rourke) docksIn(); else window.addEventListener('DOMContentLoaded', docksIn);
  }
})();
