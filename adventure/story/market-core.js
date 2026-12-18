/* Chapter 1 "The Dream", beats 5-7 (GOTR-0096), pure part: the scene scripts of the apology, the market robbery, the market
 * reward and Otto's Corner. Same format and sampler as dream-core.js (DreamCore.sample / validate); played by dream-scenes.js
 * (StoryScenes.play forwards the ids). Sets: market-sets.js ('dream_market', 'dream_shop') and dream-sets.js ('dream_gym').
 * Script: docs/adventure/CHAPTER1_SCRIPT_V2.md beats 5-7; tracker docs/adventure/FILMS.md rows 6-8.
 *
 * Extra scene fields read by the player (dream-scenes.js):
 *   gymBag: 'broken'            the old bag lies on the floor under its empty chain whatever the save says (BagBreak.force)
 *   carry: { handbag | pouch | heavybag: [{ t, on, hand?, at? }] }
 *       handbag (Mrs. Hazel's, StoryCast.market.handbag) / pouch (the reward): on = an actor id (held in hand 'L' | 'R'),
 *       'ground' (at [x, z, ry]) or 'off'; heavybag (the new bag from Otto's display): on 'display' | 'shoulder' (the Fighter) | 'off'
 *   buy: { t }                  the timeline stops at t until the purchase is confirmed in the scene (opts.onBuy), unless opts.owned
 *   act 'jacketoff'             Fang takes his jacket off (StoryCast.market.jacketOff, about 2.2 s from that key)
 *   {price} in a line           filled with the heavy bag's price (game-domain.js gear) when the scene plays
 * MarketCore.scenes / ids ; in the browser they are registered into DreamCore (DreamCore.register). */
(() => {
  const L = (en, he, ru) => ({ en, he, ru });
  const JACKET_T = 6.4; // seconds of Fang's jacket-off beat (StoryCast.market.jacketOff u = 0..1)
  // ---- places (set coordinates)
  const BAG_FLOOR = [3.0, -2.7];                  // where the old bag lies in Bruno's Gym (BagBreakCore.rest(), dream_gym)
  const HZ = [1.85, -1.75];                       // Mrs. Hazel beside her fruit stall (dream_market, stall at x 0)
  const BAG_LOW = [2.11, 1.1, -1.44];             // her bag hand at her side as she stands there (the handles in her fist)
  const TUG = [[1.86, 1.12, -1.77], [2.02, 1.24, -1.58], [1.97, 1.21, -1.63], [2.0, 1.24, -1.57], [2.01, 1.3, -1.56]]; // up as he grabs, back to her once, then up as he rips it
  const SHOP = 40;                                // dream_shop: the interior stands at x 36..44; the street front at x -12..12
  /** Walking keys round half a circle (n even steps, from angle a0 to a1 round centre [x, z], radius r): a turn made with
   *  steps, so a load on the shoulder comes round with him at walking pace instead of in a spin on the spot (arm-fixes). */
  const arc = (t0, t1, [cx, cz], r, a0, a1, n = 12) => Array.from({ length: n }, (_, i) => { const k = (i + 1) / n, a = a0 + (a1 - a0) * k; return { t: +(t0 + (t1 - t0) * k).toFixed(3), x: +(cx - r * Math.sin(a)).toFixed(3), z: +(cz - r * Math.cos(a)).toFixed(3) }; });

  const scenes = {
    /* Beat 5. Morning, Bruno's Gym: the old bag on the floor. The Fighter owns up; Bruno grumbles, then sends him to the market. */
    dream_apology: {
      set: 'dream_gym', place: 'gym', duration: 34.5, chapter: 1, tap: true, playTailAfterDialogue: true, naturalBruno: true, gymBag: 'broken', outfit: { fighter: 'street' },
      camera: [
        { t: 0, pos: [-1.4, 1.95, 4.8], look: [2.4, .8, -2.2] },                               // the hall in the morning: him and the bag
        { t: 3.2, pos: [-.9, 1.75, 4.1], look: [2.5, .85, -2.2], ease: 'smooth' },
        { t: 3.2, cut: true, pos: [1.0, 1.55, 3.1], look: [5.0, 1.35, -2.8] },                // Bruno comes out of his office
        { t: 5.8, pos: [1.2, 1.6, 2.6], look: [4.1, 1.45, -1.6], ease: 'smooth' },
        { t: 5.8, cut: true, pos: [.55, 1.72, -.05], look: [4.15, 1.6, -1.25], fov: 30 },    // over the Fighter's shoulder, on Bruno
        { t: 9.4, pos: [.6, 1.72, -.1], look: [4.15, 1.62, -1.25], fov: 29, ease: 'linear' },
        { t: 9.4, cut: true, pos: [5.6, 1.74, .85], look: [1.75, 1.5, -1.45], fov: 27 },    // past Bruno's shoulder, on the Fighter
        { t: 13, pos: [5.55, 1.74, .8], look: [1.75, 1.52, -1.45], fov: 26, ease: 'linear' },
        { t: 13, cut: true, pos: [1.7, 1.35, 1.9], look: [3.75, 1.2, -1.75], fov: 44 },        // Bruno over the bag on the floor
        { t: 16.6, pos: [1.85, 1.38, 1.75], look: [3.75, 1.22, -1.75], fov: 43, ease: 'linear' },
        { t: 16.6, cut: true, pos: [5.6, 1.74, .85], look: [1.75, 1.5, -1.45], fov: 26 },
        { t: 20.2, pos: [5.55, 1.74, .8], look: [1.75, 1.52, -1.45], fov: 25, ease: 'linear' },
        { t: 20.2, cut: true, pos: [.55, 1.72, -.05], look: [4.15, 1.6, -1.25], fov: 29 },
        { t: 27.4, pos: [.65, 1.72, -.15], look: [4.15, 1.62, -1.25], fov: 27, ease: 'linear' },
        { t: 27.4, cut: true, pos: [3.0, 1.55, 5.2], look: [2.6, 1.25, -1.3] },               // wide: he heads out, Bruno stays with the bag
        { t: 34.5, pos: [3.4, 1.6, 4.8], look: [3.4, 1.15, -1.8], ease: 'smooth' }
      ],
      actors: {
        fighter: { rig: 'fighter', keys: [
          { t: 0, x: 1.75, z: -1.45, face: [3.0, -2.6], look: [3.0, .25, -2.7], lean: .05, arms: {} },
          { t: 3.6, look: { yaw: .6, pitch: 0 } },                                              // hears the office door
          { t: 4.6, face: 'bruno', look: 'bruno', lean: 0 },
          { t: 9.6, arms: { R: 'fist' } },                                                       // "I'm sorry, Bruno."
          { t: 13.2, arms: {}, look: [3.0, .25, -2.7], lean: .05 },
          { t: 16.4, look: 'bruno', lean: 0 },
          { t: 16.8, arms: { L: 'open', R: 'open' } },                                          // "I'll pay it back."
          { t: 20.4, arms: {} },
          { t: 27.6, arms: { R: 'fist' } },                                                      // "On my way, Coach!"
          { t: 28.6, arms: {} },
          { t: 28.8, x: 1.75, z: -1.45 },
          { t: 30.2, x: 1.0, z: .3 },
          { t: 34.5, x: -.9, z: 5.6 }                                                            // out toward the street door
        ] },
        bruno: { rig: 'bruno', keys: [
          { t: 0, x: 8.3, z: -6.9, act: 'off', face: [4.2, -1.3] },
          { t: .6, act: 'idle' },
          { t: .6, x: 8.3, z: -6.9 },
          { t: 5.4, x: 4.15, z: -1.2, face: 'fighter', look: [3.0, .3, -2.7] },
          { t: 5.8, look: 'fighter', arms: { R: 'coachGuide' } }, { t: 6.67, arms: {} },       // "What happened?"
          { t: 13.0, look: [3.0, .3, -2.7], arms: { L: 'coachAsk' } }, { t: 13.85, arms: {} },
          { t: 16.6, look: 'fighter' },
          { t: 20.2, look: [5.6, 3.2, -2.5], arms: { R: 'chin' } }, { t: 21.03, arms: {} },
          { t: 22.0, look: 'fighter' },
          { t: 23.8, arms: { R: 'thumb' } }, { t: 24.65, arms: {} },                           // point him back toward town
          { t: 30.4, look: [3.0, .3, -2.7] }                                                   // alone, looking at the bag
        ] }
      },
      props: {},
      lines: [
        { t: 9.4, who: 'fighter', hold: true, text: L('I stayed to train last night. The bag fell halfway through.', 'נשארתי להתאמן אתמול. באמצע האימון השק נפל.', 'Я вчера остался потренироваться. Посреди тренировки мешок упал.') },
        { t: 13.0, who: 'bruno', hold: true, text: L('That chain was already worn out. I should have replaced it ages ago.', 'היא כבר הייתה גמורה. הייתי צריך להחליף אותה מזמן.', 'Цепь давно износилась. Надо было давно её заменить.') },
        { t: 16.6, who: 'fighter', hold: true, text: L('Where can we get a new bag?', 'איפה משיגים שק חדש?', 'Где можно взять новый мешок?') },
        { t: 20.2, who: 'bruno', hold: true, text: L('Go to Otto by the market. Tell him I sent you and ask what a new bag costs.', 'לך לאוטו ליד השוק. תגיד לו ששלחתי אותך ותברר כמה עולה שק חדש.', 'Сходи к Отто у рынка. Скажи, что я тебя послал, и узнай, сколько стоит новый мешок.') },
        { t: 23.8, who: 'bruno', hold: true, dur: 3.6, text: L('Business has been slow lately. Let’s see if I can afford it.', 'היה פה קצת חלש לאחרונה. נראה אם אני יכול להרשות לעצמי.', 'Дела в последнее время идут неважно. Посмотрим, по карману ли мне.') }
      ]
    },

    /* Beat 6. Day, Market Row: Fang snatches Mrs. Hazel's handbag and runs; the Fighter blocks his way; Fang drops the bag,
     * takes his jacket off. The film ends with the two facing each other: the street fight starts (oldtown.js). */
    dream_market_robbery: {
      set: 'dream_market', place: 'street', duration: 26.99, chapter: 1, outfit: { fighter: 'street' },
      // Fang's body plays recorded human movement at each beat (act 'move:<name>', tools/motion; fang-model.js). A move that travels is
      // followed by a key at start + its own travel (snatch .78 m forward in 1.43 s; pushed_back 2.01 m back and .41 m to his left in 1.9 s).
      // Mrs. Hazel's body plays her own recorded movements too (hazel-model.js). The bag is held by both from Fang's grab (6.27) to
      // 6.95: the handles' middle runs along tug.path, her hand on her side of it, his paw on his; then it is torn from her hand.
      carry: { handbag: [{ t: 0, on: 'hazel', hand: 'L' }, { t: 6.95, on: 'fang', hand: 'L', snatch: true, tug: { from: 6.32, grip: .045, path: TUG } }, { t: 13.69, on: 'ground', at: [-1.73, .33, .6], fallFrom: [-.718, 1.011, .683, -1.53235] }] },
      moveAt: {
        'move:snatch': { hand: 'L', t: .67, span: .28, p: 'handbag', hold: [.67, 1.35], grip: true },                  // the grabbing paw meets the handle and pulls
        'move:lady_guarded': { hand: 'L', span: .3, p: BAG_LOW, hold: [.3, 1.5] },                         // the bag stays low at her side
        'move:lady_offer': { hand: 'L', span: .3, p: BAG_LOW, hold: [0, 3], mirror: true },               // the pear hand reaches to the crates
        'move:lady_tug': { hand: 'L', span: .2, p: 'handbag', hold: [0, 1.1], mirror: true, grip: true, lean: .2 }              // her bag hand is pulled out to her right
      },
      camera: [
        { t: 0, pos: [-3.2, 2.5, 8.6], look: [.2, 1.25, -2.4] },                               // Market Row by day
        { t: 1.2, pos: [-2.9, 2.4, 8.2], look: [.4, 1.25, -2.3], ease: 'linear' },
        { t: 1.2, cut: true, pos: [-1.25, 1.4, -.85], look: [1.85, 1.15, -1.75], fov: 46 },    // Mrs. Hazel at her stall: "Pears! Sweet pears!"
        { t: 3.55, pos: [-1.2, 1.4, -.9], look: [1.85, 1.15, -1.75], fov: 46, ease: 'linear' },
        { t: 3.55, cut: true, pos: [.2, 1.7, -.45], look: [1.85, 1.8, -1.75], fov: 46 },     // closer: a glance over her shoulder, a hand on the bib
        { t: 5.05, pos: [.25, 1.7, -.5], look: [1.85, 1.8, -1.75], fov: 46, ease: 'linear' },
        { t: 5.05, cut: true, pos: [-1.1, 1.45, -.6], look: [2.2, 1.15, -1.6], fov: 44 },      // she picks out pears; Fang comes up behind her
        { t: 5.85, pos: [-1.05, 1.45, -.63], look: [2.2, 1.15, -1.6], fov: 44, ease: 'linear' },
        { t: 5.85, cut: true, pos: [3.9, 1.3, -3.35], look: [2.3, 1.2, -1.4], fov: 58 },        // from between the stalls, square to the two of them: the grab, the tug, torn from her hand
        { t: 7.27, pos: [3.85, 1.3, -3.3], look: [2.3, 1.2, -1.4], fov: 58, ease: 'linear' },
        { t: 7.27, cut: true, pos: [1.0, 1.85, -.45], look: [1.52, 1.95, -1.98], fov: 40 },       // on her: she reels, cries out
        { t: 8.0, pos: [1.0, 1.85, -.5], look: [1.85, 1.95, -1.92], fov: 40, ease: 'linear' },
        { t: 8.0, cut: true, pos: [-.3, 1.7, -2.2], look: [1.9, 1.6, -1.8], fov: 40 },       // she reaches after him
        { t: 8.79, pos: [-.35, 1.7, -2.25], look: [1.9, 1.6, -1.82], fov: 40, ease: 'linear' },
        { t: 8.79, cut: true, pos: [-6.3, 1.5, 2.8], look: [-1.2, 1.25, -.6] },              // past the Fighter: Fang runs at him
        { t: 10.29, pos: [-6.1, 1.5, 2.8], look: [-1.7, 1.3, -.4], ease: 'linear' },
        { t: 10.29, cut: true, pos: [-2.1, 1.5, 4.5], look: [-2.5, 1.3, -.25], fov: 40 },      // side two-shot: the push, he staggers back
        { t: 12.49, pos: [-1.6, 1.5, 4.7], look: [-1.8, 1.25, -.1], fov: 40, ease: 'smooth' },
        { t: 12.49, cut: true, pos: [-1.15, 1.5, 5.5], look: [-1.15, .85, .3], fov: 40 },      // from the side: Fang throws the bag down, it lands and spills
        { t: 15.09, pos: [-1.15, 1.45, 5.2], look: [-1.15, .85, .3], fov: 40, ease: 'linear' },
        { t: 15.09, cut: true, pos: [-3.5, 1.5, 3.5], look: [-.85, .9, .55], fov: 42 },        // one shot: the jacket comes off his arms, he throws it down, it lies on the street
        { t: 19.66, pos: [-3.4, 1.45, 3.4], look: [-.85, .9, .55], fov: 42, ease: 'linear' },
        { t: 19.66, cut: true, pos: [-1.95, 1.2, 7.4], look: [-1.95, 1.2, -.1] },            // wide on both: arms open at the Fighter
        { t: 21.49, pos: [-1.95, 1.2, 7.2], look: [-1.95, 1.2, -.1], ease: 'linear' },
        { t: 23.19, pos: [-2.7, 1.3, 5.2], look: [-2.85, 1.3, -.2], ease: 'smooth' },          // closes in as he walks up to him
        { t: 26.99, pos: [-2.75, 1.3, 4.9], look: [-2.85, 1.32, -.2], ease: 'linear' }
      ],
      actors: {
        fighter: { rig: 'fighter', keys: [
          { t: 0, x: -10.5, z: .85, arms: {} },
          { t: 6.4, x: -4.3, z: .75 },
          { t: 6.91, look: [2.0, 1.6, -1.6], face: [0, -1] },                                     // "Stop him!"
          { t: 8.34, x: -4.3, z: .75 },
          { t: 9.84, x: -3.4, z: -.2, face: 'fang', look: 'fang' },                              // steps into his way
          { t: 10.56, arms: { L: 'open', R: 'open' }, lean: .14 },                                // both paws out: stops him with a push
          { t: 11.24, arms: {}, lean: 0 },
          { t: 11.59, arms: { R: 'low' } },                                                       // "The bag stays."
          { t: 12.79, arms: {} }
        ] },
        fang: { rig: 'fang', ramp: 0, keys: [                                                    // no speed ramp: his keys are timed to the recorded movements, so each must be met on its own time
          { t: 0, x: 9.5, z: 1.4, act: 'off' },
          { t: 2.0, act: 'idle' },
          { t: 2.0, x: 9.5, z: 1.4 },
          { t: 3.52, x: 7.5, z: .72 },                                                             // strolls in, eyes on the bag
          { t: 5.35, x: 3.44, z: -.67 },                                                          // then sprints at her
          { t: 5.6, x: 3.01, z: -.81, face: [1.95, -1.61], look: [1.95, .97, -1.61], act: 'move:snatch' }, // pulls up at her side (never behind her) and grabs with the paw next to her
          { t: 7.3, x: 2.55, z: -1.16, act: 'idle', arms: { L: 'carry' }, face: [-3.4, -.2], look: [-3.4, 1.4, -.2] },
          { t: 7.7, x: 2.2, z: -.5 },                                                             // runs off round her, well clear on the street side
          { t: 10.4, x: -2.5, z: -.25 },                                                          // pulls up short: the Fighter is in his way
          { t: 10.69, x: -2.5, z: -.25, face: 'fighter', look: 'fighter', act: 'move:pushed_back' }, // runs into the Fighter's paws
          { t: 12.58, x: -.49, z: .16 },
          { t: 12.59, act: 'idle', arms: { L: 'carry' } },                        // thrown back two metres
          { t: 12.79, act: 'move:throw_down' },                                                   // slams the bag down
          { t: 14.99, act: 'idle', arms: { L: 'hang', R: 'hang' } },
          { t: 15.09, act: 'jacketoff' },                                                         // off his arms, into his paw, thrown down (lies there from 19.09); then arms open
          { t: 21.54, act: 'idle', arms: { L: 'hang', R: 'hang' }, lean: .05, look: 'fighter' },
          { t: 21.59, x: -.49, z: .16 },
          { t: 23.14, x: -2.3, z: -.2, face: 'fighter', act: 'move:point' },                       // walks up to him: "You don't know who you're messing with."
          { t: 25.94, act: 'idle', arms: { L: 'hang', R: 'hang' }, lean: .05 }
        ] },
        hazel: { rig: 'hazel', keys: [
          { t: 0, x: HZ[0], z: HZ[1], face: [-1.5, 2.2], arms: {}, look: { yaw: 0, pitch: 0 }, show: { fruit: true } },
          { t: 1.0, act: 'move:lady_call' },                                                     // "Pears! Sweet pears!": the pear held up
          { t: 3.55, act: 'move:lady_guarded' },                                                 // a glance over her shoulder, a hand on the bib
          { t: 5.05, act: 'move:lady_offer', face: -.75 },                                       // picks out pears, not watching the bag
          { t: 5.85, x: 1.76, z: -1.86, act: 'move:lady_tug', face: .5 },                                  // holds on to it and is dragged a step
          { t: 6.95, x: 1.6, z: -1.96, act: 'move:lady_startle', show: { wide: true } },                              // torn from her hand (each key: the last one + the movement's own travel)
          { t: 8.0, x: 1.92, z: -1.88, act: 'move:lady_reach_after', face: -.75 },
          { t: 10.1, x: 1.29, z: -1.66, act: 'idle', arms: {}, look: 'fang', show: { wide: false } }
        ] }
      },
      props: {},
      lines: [
        { t: 1.2, who: 'hazel', dur: 2.6, text: L('Pears! Sweet pears! Best on Market Row!', 'אגסים! אגסים מתוקים! הכי טובים בשוק!', 'Груши! Сладкие груши! Лучшие на рынке!') },
        { t: 7.3, who: 'hazel', dur: 2.3, text: L('Hey! My bag! Stop him!', 'היי! התיק שלי! תעצרו אותו!', 'Эй! Моя сумка! Держите его!') },
        { t: 10.89, who: 'fighter', dur: 1.7, text: L('You can go. The bag stays.', 'אתה יכול ללכת. התיק נשאר.', 'Можешь идти. Сумка остаётся.') },
        { t: 23.09, who: 'fang', dur: 2.3, text: L('You don’t know who you’re messing with.', 'אין לך מושג עם מי אתה מתעסק.', 'Ты не знаешь, с кем связался.') },
        { t: 25.49, who: 'fighter', dur: 1.3, text: L('I know whose bag that is.', 'אני יודע של מי התיק הזה.', 'Зато я знаю, чья это сумка.') }
      ]
    },

    /* Beat 6, after a won street fight: Mrs. Hazel gets her bag back; she, Otto and the stall owners hand over the reward
     * (exactly the heavy bag's price, game-domain.js storyRewards.market_robber). */
    dream_market_reward: {
      set: 'dream_market', place: 'street', duration: 26, chapter: 1, tap: true, playDialogueGaps: true, playTailAfterDialogue: true, outfit: { fighter: 'street' },
      carry: {
        handbag: [{ t: 0, on: 'fighter', hand: 'R' }, { t: 2.3, on: 'hazel', hand: 'L' }], // ch1-motion: his right hand to her left (the hands on the same side meet)
        recoveredMedal: { from: 5.02, to: 6.24 }, // only on the already recovered bag, inside the existing bag-check cut

        pouchGrip: true, // the Market reward is carried by its drawstring, not its base
        pouch: [{ t: 0, on: 'off' }, { t: 12.0, on: 'hazel', hand: 'R' }, { t: 14.1, on: 'fighter', hand: 'L' }] // her right hand to his left (ch1-motion)
      },
      camera: [
        { t: 0, pos: [-.2, 1.7, 4.6], look: [-.1, 1.3, -.2] },                                // two-shot: the bag goes back
        { t: 4.2, pos: [-.15, 1.65, 4.2], look: [-.1, 1.3, -.2], ease: 'linear' },
        { t: 4.2, cut: true, pos: [1.9, 1.85, 1.95], look: [-.32, 1.6, .18], fov: 44 },        // Hazel checks the bag
        { t: 8.2, pos: [1.85, 1.85, 1.9], look: [-.25, 1.61, .18], fov: 44, ease: 'linear' },
        { t: 8.2, cut: true, pos: [-1.2, 1.55, 4.9], look: [1.3, 1.3, -.4] },                 // Otto comes over from his corner
        { t: 12.2, pos: [-1.0, 1.55, 4.5], look: [1.0, 1.3, -.3], ease: 'smooth' },
        { t: 12.2, cut: true, pos: [-1.65, 1.6, 3.4], look: [-.1, 1.3, -.05], fov: 34 },     // past the Fighter, on Mrs. Hazel: the reward (ch1-motion: she stands closer to him now)
        { t: 16.2, pos: [-1.55, 1.6, 3.25], look: [-.1, 1.3, -.05], fov: 33, ease: 'linear' },
        { t: 16.2, cut: true, pos: [.3, 1.3, 2.6], look: [-.85, 1.68, .55], fov: 30 },        // low on the Fighter: "exactly a new bag"
        { t: 20.2, pos: [.25, 1.3, 2.45], look: [-.85, 1.7, .55], fov: 28, ease: 'linear' },
        { t: 20.2, cut: true, pos: [-.4, 1.65, 5.2], look: [.5, 1.3, -.3] },                  // the three of them
        { t: 26, pos: [-.4, 1.75, 5.8], look: [.5, 1.3, -.3], ease: 'smooth' }
      ],
      actors: {
        fighter: { rig: 'fighter', keys: [
          { t: 0, x: -.85, z: .55, face: 'hazel', look: 'hazel', arms: { R: 'low' } },
          { t: 2.6, arms: {} },
          { t: 8.6, look: 'otto' },
          { t: 12.0, look: 'hazel' },
          { t: 13.8, arms: { L: 'low' } },                                                       // takes the pouch
          { t: 15.0, arms: { L: 'fist' } },
          { t: 16.4, arms: { L: 'open', R: 'fist' } },                                          // "That's exactly a new bag!"
          { t: 20.2, arms: {}, look: 'otto' }
        ] },
        hazel: { rig: 'hazel', keys: [
          { t: 0, x: .55, z: -.25, face: 'fighter', look: 'fighter', arms: {} },
          { t: 1.6, arms: { L: 'low' } },                                                        // reaches for her bag
          { t: 2.6, arms: { R: 'fist' } },                                                       // hand on her heart
          { t: 6.0, arms: {} },
          { t: 8.6, look: 'otto' },
          { t: 11.8, look: 'fighter', arms: { R: 'low' } },                                      // the pouch
          { t: 14.4, arms: {} }
        ] },
        otto: { rig: 'otto', keys: [
          { t: 0, x: 6.4, z: 1.6, act: 'off' },
          { t: 8.2, act: 'idle' },
          { t: 8.2, x: 6.4, z: 1.6 },
          { t: 10.4, x: 1.75, z: .85, face: 'fighter', look: 'fighter', arms: { L: 'hang', R: 'wave' } },
          { t: 11.6, arms: {} },
          { t: 20.4, arms: { R: 'point' } },                                                     // "Otto's Corner. I've got one."
          { t: 23.0, arms: { L: 'hips', R: 'hips' } }
        ] }
      },
      props: {},
      lines: [
        { t: .9, who: 'fighter', hold: true, text: L('Did he hurt you?', 'הוא פגע בך?', 'Он вас не тронул?') },
        { t: 4.4, who: 'hazel', hold: true, text: L('No. It’s all here.', 'לא. הכול פה.', 'Нет. Всё на месте.') },
        { t: 12.4, who: 'hazel', hold: true, text: L('The whole row chipped in. {price} coins. Take it.', 'כל השוק אסף בשבילך. {price} מטבעות. קח.', 'Весь ряд скинулся. {price} монет. Бери.') },
        { t: 15.5, who: 'fighter', hold: true, text: L('I didn’t do it for money.', 'לא עשיתי את זה בשביל כסף.', 'Я не ради денег это сделал.') },
        { t: 17.6, who: 'hazel', hold: true, text: L('I know. That’s why I’m giving it to you.', 'יודעת. בגלל זה אני נותנת לך.', 'Знаю. Потому и даю.') },
        { t: 20.4, who: 'otto', hold: true, dur: 2.7, text: L('If you’re around, drop by my shop.', 'אם אתה בסביבה, תעבור אצלי בחנות.', 'Будешь рядом — загляни ко мне в лавку.') }
      ]
    },

    /* Beat 7. Otto's Corner: the Fighter walks in, Otto greets him and shows the heavy bag; the purchase is confirmed in the
     * scene (the save action of buy_heavy_bag); he carries the bag out on his shoulder. arm-fixes: after "Deal!" he steps up to
     * the display (the bag front-right of him), reaches out to the side of it, bends his knees ("Lift with your legs!"), lifts it
     * off the hook onto his right shoulder with his hand on the leather all the way (market-sets.js CARRY), turns and walks out. */
    dream_otto_shop: {
      set: 'dream_shop', place: 'shop', duration: 39.1, chapter: 1, tap: true, playTailAfterDialogue: true, playDialogueGaps: true, outfit: { fighter: 'street' }, buy: { t: 21.8 },
      carry: { heavybag: [{ t: 0, on: 'display', yaw: Math.PI / 2 }, { t: 24.95, on: 'reach' }, { t: 26.9, on: 'lift' }, { t: 27.9, on: 'shoulder' }] }, // yaw: the bag's +x = his right side at the pickup
      camera: [
        { t: 0, pos: [-5.6, 1.45, 3.4], look: [-.6, 2.0, -4.2] },                              // the street: Otto's Corner
        { t: 4.4, pos: [-4.4, 1.4, 2.4], look: [.4, 2.1, -4.2], ease: 'smooth' },
        { t: 4.4, cut: true, pos: [SHOP + 1.2, 1.75, 3.1], look: [SHOP + 1.0, 1.35, -1.6] },  // inside: counter, glove wall, Otto
        { t: 7.6, pos: [SHOP + .9, 1.7, 2.8], look: [SHOP + 1.2, 1.35, -1.6], ease: 'smooth' },
        { t: 7.6, cut: true, pos: [SHOP + 2.95, 1.78, 1.45], look: [SHOP + 1.15, 1.45, -2.1], fov: 30 }, // past the Fighter, on Otto
        { t: 11.0, pos: [SHOP + 2.9, 1.78, 1.4], look: [SHOP + 1.15, 1.45, -2.1], fov: 29, ease: 'linear' },
        { t: 11.0, cut: true, pos: [SHOP + .55, 1.75, -2.85], look: [SHOP + 1.5, 1.5, -.35], fov: 32 }, // past Otto, on the Fighter
        { t: 14.2, pos: [SHOP + .5, 1.75, -2.85], look: [SHOP + 1.5, 1.52, -.35], fov: 31, ease: 'linear' },
        { t: 14.2, cut: true, pos: [SHOP + .36, 1.58, -.56], look: [SHOP + .17, 1.10, -1.38], fov: 33 },
        { t: 15.23, cut: true, pos: [SHOP + 2.4, 1.6, 3.0], look: [SHOP - .4, 1.3, -.6] },     // back to the bag
        { t: 17.8, pos: [SHOP + 1.9, 1.6, 2.7], look: [SHOP - .8, 1.35, -.2], ease: 'smooth' },
        { t: 17.8, cut: true, pos: [SHOP - 1.6, 1.5, 3.1], look: [SHOP - .55, 1.35, -.05], fov: 40 }, // the new bag between them
        { t: 22.4, pos: [SHOP - 1.5, 1.5, 2.95], look: [SHOP - .55, 1.35, -.05], fov: 39, ease: 'linear' },
        { t: 22.4, cut: true, pos: [SHOP - 1.95, 1.62, -1.2], look: [SHOP + .35, 1.62, .65], fov: 30 }, // "Deal!"
        { t: 23.8, pos: [SHOP - 1.94, 1.62, -1.19], look: [SHOP + .35, 1.62, .65], fov: 29.7, ease: 'linear' },
        { t: 23.8, cut: true, pos: [SHOP - .25, 1.5, -1.38], look: [SHOP - .85, 1.45, .7], fov: 40 }, // from behind his right: the pickup, the lift
        { t: 29.4, pos: [SHOP - .2, 1.55, -1.33], look: [SHOP - .8, 1.5, .8], fov: 40, ease: 'linear' },
        { t: 29.4, cut: true, pos: [SHOP - .5, 1.8, 3.3], look: [SHOP - 1.0, 1.45, 1.8], fov: 40 }, // he comes round and carries it to the door
        { t: 33.8, pos: [SHOP - .2, 1.8, 3.3], look: [SHOP + 2.8, 1.45, .9], fov: 40, ease: 'smooth' },
        { t: 33.8, cut: true, pos: [5.6, 1.5, 1.6], look: [1.6, 1.5, -2.6] },                  // out on the street, toward the gym
        { t: 39.1, pos: [5.0, 1.6, 2.0], look: [6.8, 1.35, -2.3], ease: 'linear' }                // pans with him to the end (he left the frame before, GOTR-0103)
      ],
      actors: {
        fighter: { rig: 'fighter', keys: [
          { t: 0, x: -6.2, z: -2.4, arms: {} },
          { t: 3.6, x: -.9, z: -2.85, look: { yaw: 0, pitch: .3 } },                             // looks up at the sign
          { t: 4.4, x: .9, z: -3.3 },
          { t: 4.4, x: SHOP + 3.55, z: 1.45, jump: true, look: { yaw: 0, pitch: 0 } },           // inside, at the door
          { t: 7.0, x: SHOP + 1.45, z: -.4, face: 'otto', look: 'otto' },
          { t: 11.2, arms: { R: 'open' } },                                                      // "Mrs. Hazel sent me."
          { t: 14.2, arms: {} },
          { t: 15.0, x: SHOP + 1.45, z: -.4 },
          { t: 17.2, x: SHOP + .35, z: .65, face: [SHOP - 1.15, .45], look: [SHOP - 1.15, 1.6, .45] },
          { t: 19.6, look: 'otto' },
          { t: 22.5, arms: { R: 'fist' } },                                                      // "Deal!"
          { t: 23.8, x: SHOP + .35, z: .65, arms: {} },
          { t: 24.8, x: SHOP - .75, z: .92, face: [SHOP - 1.75, .92], look: [SHOP - 1.15, 1.35, .45] }, // the bag hangs front-right of him (its middle 0.40 m ahead, 0.47 m to his right)
          { t: 26.0, drop: .07, lean: .05 },                                                     // knees bent, hand on the bag
          { t: 26.9, drop: 0, lean: 0, look: { yaw: 0, pitch: 0 } },                             // the lift (with his legs)
          { t: 28.4, x: SHOP - .75, z: .92 },
          ...arc(28.4, 30.4, [SHOP - .75, 1.49], .57, 0, Math.PI, 16),                              // comes round to the door in a few steps
          { t: 33.8, x: SHOP + 3.55, z: 1.45 },
          { t: 33.8, x: .9, z: -3.4, jump: true },                                               // out of the door
          { t: 39.1, x: 7.2, z: -2.2 }
        ] },
        otto: { rig: 'otto', keys: [
          { t: 0, x: SHOP + 1.25, z: -2.2, face: [SHOP + 1.25, 0], arms: { L: 'hips', R: 'hips' }, look: { yaw: 0, pitch: -.2 } },
          { t: 5.2, look: 'fighter', arms: { R: 'wave' } },                                      // "Welcome!"
          { t: 7.4, arms: {} },
          { t: 11.2, arms: { L: 'hips', R: 'hips' } },
          { t: 14.6, arms: { R: 'point' } },                                                     // "Right this way."
          { t: 15.0, x: SHOP + 1.25, z: -2.2 },
          { t: 16.2, x: SHOP - .25, z: -2.05 },
          { t: 17.6, x: SHOP - .1, z: -.5, face: 'fighter', look: 'fighter', arms: { L: 'open' } },
          { t: 18.0, arms: { R: 'open' } },                                                      // "Double-stitched."
          { t: 20.65, arms: {} },
          { t: 23.8, x: SHOP - .1, z: -.5 },
          { t: 24.8, x: SHOP + .6, z: .1 },                                                      // steps out of his way, watches
          { t: 26.0, arms: { L: 'hips', R: 'point' } },                                          // "Lift with your legs!"
          { t: 28.6, arms: { L: 'hips', R: 'wave' } },
          { t: 30.7, arms: { L: 'hips', R: 'hips' } }
        ] }
      },
      props: {},
      lines: [
        { t: 7.35, who: 'fighter', hold: true, text: L('Bruno sent me to ask how much a new bag costs.', 'ברונו שלח אותי לברר כמה עולה שק חדש.', 'Бруно послал меня узнать, сколько стоит новый мешок.') },
        { t: 8.8, who: 'otto', hold: true, text: L('The old bear’s finally replacing it? That bag was done for last time I saw it. So, how much have you got?', 'הדוב הזקן סוף סוף מחליף את השק? הוא כבר היה גמור בפעם האחרונה שהייתי אצלו. נו, כמה יש לך?', 'Старый медведь наконец-то меняет мешок? В прошлый раз он уже разваливался. Ну, сколько у тебя есть?') },
        { t: 11.2, who: 'fighter', hold: true, dur: 3, text: L('{spokenPriceUpper} coins. Hazel gave them to me at the market. That’s all I’ve got.', '{spokenPriceUpper} מטבעות. הייזל נתנה לי אותם בשוק. זה כל מה שיש לי.', '{spokenPriceUpper} монет. Хейзел дала мне их на рынке. Больше у меня нет.') },
        { t: 14.45, who: 'otto', hold: true, text: L('That old glove? Bruno’s gym crest. It’s not for sale.', 'הכפפה הישנה? הסמל של המכון של ברונו. היא לא למכירה.', 'Старая перчатка? Эмблема зала Бруно. Она не продаётся.') },
        { t: 18.0, who: 'otto', hold: true, text: L('I usually ask more for this. But Hazel’s a good friend. I saw what you did for her. It’s yours for {spokenPrice}.', 'בשביל השק הזה אני בדרך כלל מבקש יותר. אבל הייזל חברה טובה שלי. ראיתי מה עשית בשבילה. ב{spokenPrice} הוא שלך.', 'Обычно он стоит дороже. Но Хейзел — моя хорошая подруга. Я видел, как ты ей помог. За {spokenPrice} он твой.') },
        { t: 22.5, who: 'fighter', hold: true, text: L('Really? Thanks, Otto. I thought I was going back without a bag.', 'באמת? תודה, אוטו. כבר חשבתי שאני חוזר בלי שק.', 'Правда? Спасибо, Отто. Я уже думал, что вернусь без мешка.') },
        { t: 24.1, who: 'otto', hold: true, dur: 3, text: L('Just tell that old bear he’s lucky he found you.', 'רק תגיד לדוב הזקן שהיה לו מזל שמצא אותך.', 'Передай старому медведю, что ему повезло тебя найти.') }
      ]
    }
  };
  // ch1-motion (PR #40 "Market motion"): in the market street the feet stay where they stand (DreamPose plant: no sliding
  // when someone starts, stops or turns; turns on the spot are taken in steps) and walks and runs speed up from standing and
  // slow into their stop (actor ramp, inside the same key times).
  for (const id of ['dream_market_robbery', 'dream_market_reward']) Object.assign(scenes[id], { plant: true, ramp: .4 });
  // the bag and the reward pass from hand to hand (market-sets.js handover): Mrs. Hazel steps up to the Fighter first, so their
  // hands can meet between them (they stood 1.6 m apart: the bag jumped from his hand to hers)
  scenes.dream_market_reward.actors.hazel.keys.splice(1, 0, { t: .4, x: .55, z: -.25 }, { t: 1.5, x: .02, z: .05 });
  scenes.dream_market_reward.actors.otto.ramp = .2; // Fang runs off with the bag, Otto hurries over (2.1 m/s): a short speed-up keeps them under a jog
  // The reward line names the price; filled when the scene plays (the price lives in game-domain.js).
  const spokenNinety = { en:'ninety', he:'תשעים', ru:'девяносто' };
  const wordJoiner=L('', 'ב', ''), numberJoiner=L('', 'ב־', '');
  const fill = (scene, price, listPrice = price + 15) => {
    if (price == null) return scene;
    const format = (lang, value) => {
      const spoken = price===90 ? spokenNinety[lang] || 'ninety' : String(price);
      const upper = spoken.slice(0,1).toUpperCase()+spoken.slice(1);
      return String(value).replace(/\{price\}/g, String(price)).replace(/\{listPrice\}/g, String(listPrice))
        .replace(/ב\{spokenPrice\}/g, (price===90 ? wordJoiner : numberJoiner)[lang] + spoken)
        .replace(/\{spokenPrice\}/g, spoken).replace(/\{spokenPriceUpper\}/g, upper);
    };
    return { ...scene, lines: scene.lines.map(l => ({ ...l, text: Object.fromEntries(Object.entries(l.text).map(([lang,value])=>[lang,format(lang,value)])) })) };
  };
  // Fang's jacket beat as recorded movement: he takes it off and throws it down in one recorded movement (the jacket itself is moved in Blender,
  // tools/wolf/d3_jacket.py), then he opens his arms at the Fighter. Returns the clip and its time for a time into the beat.
  const JACKET_MOVE_T = 4.57; // seconds of the recorded take-off and throw (tools/motion clip jacket_throw)
  const jacketMove = s => s < JACKET_MOVE_T ? { name: 'jacket_throw', t: s } : { name: 'come_on', t: s - JACKET_MOVE_T };
  // If either optional Market model fails to prepare, use the live choreography with the stock rigs.
  const stockRobbery = {
      set: 'dream_market', place: 'street', duration: 18.8, chapter: 1, outfit: { fighter: 'street' },
      carry: { handbag: [{ t: 0, on: 'hazel', hand: 'L' }, { t: 6.05, on: 'fang', hand: 'L', snatch: true }, { t: 13.9, on: 'ground', at: [-1.73, .33, .6], fallFrom: [-1.978, 1.011, .273, -1.53235] }] },
      camera: [
        { t: 0, pos: [-3.2, 2.5, 8.6], look: [.2, 1.25, -2.4] },                               // Market Row by day
        { t: 3.6, pos: [-2.2, 2.15, 7.4], look: [.8, 1.25, -2.0], ease: 'smooth' },
        { t: 3.6, cut: true, pos: [.2, 1.55, 2.6], look: [2.35, 1.25, -1.4], fov: 36 },      // Mrs. Hazel; Fang walks up, grabs the bag
        { t: 5.4, pos: [.32, 1.50, 2.47], look: [2.27, 1.30, -1.44], fov: 36, ease: 'linear' },
        { t: 5.4, cut: true, pos: [.98, 1.42, 1.67], look: [2.27, 1.15, -1.47], fov: 37 }, // both faces, two paws and the handle
        { t: 6.8, pos: [.94, 1.40, 1.71], look: [2.25, 1.15, -1.44], fov: 37, ease: 'linear' },
        { t: 6.8, cut: true, pos: [-6.3, 1.5, 2.8], look: [-1.2, 1.25, -.6] },              // past the Fighter: Fang runs at him
        { t: 9.4, pos: [-6.0, 1.5, 2.8], look: [-1.9, 1.3, -.4], ease: 'linear' },
        { t: 9.4, cut: true, pos: [-2.4, 1.55, 3.6], look: [-2.4, 1.48, -.25], fov: 32 },    // side two-shot: the stand-off
        { t: 13.4, pos: [-2.4, 1.55, 3.35], look: [-2.4, 1.48, -.25], fov: 31, ease: 'linear' },
        { t: 13.4, cut: true, pos: [-2.65, 1.6, 4.0], look: [-2.22, .92, .02], fov: 42 },     // continuous view of Fang’s left paw, ground contact and contents
        { t: 14.95, pos: [-2.65, 1.6, 4.0], look: [-2.22, .92, .02], fov: 42 },
        { t: 14.95, cut: true, pos: [-4.0, 1.5, 2.0], look: [-1.75, 1.4, -.3], fov: 32 },    // resume the original jacket closeup
        { t: 16.4, pos: [-3.85, 1.48, 1.8], look: [-1.75, 1.38, -.3], fov: 30, ease: 'linear' },
        { t: 16.4, cut: true, pos: [-2.2, .95, 4.4], look: [-2.3, 1.4, -.6] },               // low and wide: Mrs. Hazel behind them
        { t: 18.8, pos: [-2.25, .95, 4.0], look: [-2.3, 1.42, -.6], ease: 'linear' }
      ],
      actors: {
        fighter: { rig: 'fighter', keys: [
          { t: 0, x: -10.5, z: .85, arms: {} },
          { t: 6.2, x: -4.3, z: .75 },
          { t: 6.4, look: [2.0, 1.6, -1.6], face: [0, -1] },                                     // "Stop him!"
          { t: 6.55, x: -4.3, z: .75 },
          { t: 8.25, x: -3.05, z: -.2, face: 'fang', look: 'fang' },                             // steps into his way
          { t: 9.6, arms: { L: 'open' } },                                                       // "Going somewhere?"
          { t: 11.4, arms: {} },
          { t: 13.5, arms: { R: 'low' } },                                                       // "Give the lady her bag back."
          { t: 15.0, arms: {} }
        ] },
        fang: { rig: 'fang', keys: [
          { t: 0, x: 9.5, z: 1.4, act: 'off' },
          { t: 1.6, act: 'idle' },
          { t: 1.6, x: 9.5, z: 1.4 },
          { t: 4.65, x: 3.42, z: -.95, face: 'hazel', look: [.75,1.10,-2.62], arms: { R: 'point' } }, // looks like a customer
          { t: 5.6, x: 2.60, z: -1.65, face: 'hazel', look: [1.95, .97, -1.61], arms: {} },       // checks where the handle is
          { t: 6.05, arms: { L: 'carry' }, lean: .10 },                                            // grip + sharp pull
          { t: 6.21, face: [-2.5,-.2], look: [-2.5,1.4,-.2], lean: .05 },                        // turns to flee only after gripping
          { t: 6.4, x: 2.60, z: -1.65 },
          { t: 8.6, x: -1.75, z: -.25, face: 'fighter', look: 'fighter', lean: 0 },                // runs, stops short
          { t: 11.2, arms: { L: 'carry', R: 'hips' }, lean: .06 },                               // "Move, kid."
          { t: 13.5, arms: { L: 'low', R: 'hang' }, lean: 0 },                                   // drops the bag
          { t: 14.19, act: 'jacketoff' },                                                   // ch1-motion: the jacket changes hands on the cut at 14.95 (cast-market.js J_CUT)
          { t: 16.4, act: 'idle', arms: { L: 'hang', R: 'hang' }, lean: .05, look: 'fighter' }   // "You asked for it."
        ] },
        hazel: { rig: 'hazel', keys: [
          { t: 0, x: HZ[0], z: HZ[1], face: [-1.5, 2.2], arms: {}, look: { yaw: 0, pitch: 0 } },
          { t: 1.2, arms: { R: 'open' } },                                                       // "Pears! Sweet pears!"
          { t: 3.4, arms: {} },
          { t: 4.3, face: 'fang', look: 'fang' },
          { t: 5.06, face: -.75, look: [.55,1.14,-2.58], arms: { R: 'open' } },                              // picks out pears, not watching the bag
          { t: 6.05, look: [2.23,1.07,-1.47], arms: {}, lean: .13 },                             // feels the pull
          { t: 6.3, arms: { R: 'point' }, lean: .07 },                                           // sees him run
          { t: 6.6, face: [-2.5, -.2], look: 'fang' },
          { t: 9.0, arms: {}, lean: 0 }
        ] }
      },
      props: {},
      lines: [
        { t: 1.2, who: 'hazel', dur: 2.6, text: L('Pears! Sweet pears! Best on Market Row!', 'אגסים! אגסים מתוקים! הכי טובים בשוק!', 'Груши! Сладкие груши! Лучшие на рынке!') },
        { t: 4.25, who: 'fang', dur: 1.23, text: L('Could I get two of those pears?', 'אפשר שני אגסים משם?', 'Можно мне две груши вон оттуда?') },
        { t: 6.3, who: 'hazel', dur: 2.6, text: L('Hey! My bag! Stop him!', 'היי! התיק שלי! תעצרו אותו!', 'Эй! Моя сумка! Держите его!') },
        { t: 9.5, who: 'fighter', dur: 1.7, text: L('You can go. The bag stays.', 'אתה יכול ללכת. התיק נשאר.', 'Можешь идти. Сумка остаётся.') },
        { t: 11.3, who: 'fang', dur: 2.0, text: L('You don’t know who you’re getting in the way of.', 'אין לך מושג למי אתה מפריע.', 'Ты не знаешь, у кого встал на пути.') },
        { t: 13.5, who: 'fighter', dur: 2.6, text: L('I know whose bag it is. Give it back.', 'אני יודע של מי התיק. תחזיר אותו.', 'Зато я знаю, чья это сумка. Верни.') }
      ]
    };
  stockRobbery.actors.fang.ramp = .2;
  const stockRewardCamera = [
        { t: 0, pos: [-.2, 1.7, 4.6], look: [-.1, 1.3, -.2] },                                // two-shot: the bag goes back
        { t: 4.2, pos: [-.15, 1.65, 4.2], look: [-.1, 1.3, -.2], ease: 'linear' },
        { t: 4.2, cut: true, pos: [1.9, 1.7, 1.95], look: [-.32, 1.55, .18], fov: 38 },        // Hazel checks the bag
        { t: 8.2, pos: [1.85, 1.7, 1.9], look: [-.25, 1.56, .18], fov: 38, ease: 'linear' },
        { t: 8.2, cut: true, pos: [-1.2, 1.55, 4.9], look: [1.3, 1.3, -.4] },                 // Otto comes over from his corner
        { t: 12.2, pos: [-1.0, 1.55, 4.5], look: [1.0, 1.3, -.3], ease: 'smooth' },
        { t: 12.2, cut: true, pos: [-1.65, 1.6, 3.4], look: [-.1, 1.3, -.05], fov: 34 },     // past the Fighter, on Mrs. Hazel: the reward (ch1-motion: she stands closer to him now)
        { t: 16.2, pos: [-1.55, 1.6, 3.25], look: [-.1, 1.3, -.05], fov: 33, ease: 'linear' },
        { t: 16.2, cut: true, pos: [.3, 1.3, 2.6], look: [-.85, 1.68, .55], fov: 30 },        // low on the Fighter: "exactly a new bag"
        { t: 20.2, pos: [.25, 1.3, 2.45], look: [-.85, 1.7, .55], fov: 28, ease: 'linear' },
        { t: 20.2, cut: true, pos: [-.4, 1.65, 5.2], look: [.5, 1.3, -.3] },                  // the three of them
        { t: 26, pos: [-.4, 1.75, 5.8], look: [.5, 1.3, -.3], ease: 'smooth' }
      ];
  const api = { stockRobbery, stockRewardCamera, scenes, ids: Object.keys(scenes), fill, JACKET_T, jacketMove, places: { BAG_FLOOR, HZ, SHOP } };
  if (typeof module !== 'undefined') module.exports = api;
  else { window.MarketCore = api; window.DreamCore?.register?.(scenes); }
})();
