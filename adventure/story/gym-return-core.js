/* Chapter 1 beats 8–9: in-game film scripts. Existing mission rules and save IDs stay unchanged. */
(() => {
  const C = typeof module !== 'undefined' ? require('./dream-core.js') : window.DreamCore;
  const Story = typeof module !== 'undefined' ? require('../story.js') : window.AdventureStory;
  const B = typeof module !== 'undefined' ? require('./bag-break-core.js') : window.BagBreakCore;
  const L = (en, he, ru) => ({ en, he, ru });
  const { x, z, stand } = B.PLACE;
  const X = 1.03 * stand;
  const strikes = [
    { who: 'fighter', t: 14.9, dur: .56, move: 'jab', push: 1 },
    { who: 'pip', t: 16.05, dur: .61, move: 'cross', push: -1 },
    { who: 'fighter', t: 17.20, dur: .61, move: 'cross', push: 1 },
    { who: 'pip', t: 18.35, dur: .56, move: 'jab', push: -1 }
  ];
  const line = (id, i, t) => ({ t, ...Story.lines[id].intro[i], hold: true });
  const scenes = {
    dream_new_bag: {
      set: 'dream_gym', place: 'gym', chapter: 1, tap: true, playTailAfterDialogue: true, playDialogueGaps: true,
      duration: 20.2, plant: true, ramp: .28, naturalBruno: true, gymBag: 'new', gymStrikes: true, gymHanging: true,
      outfit: { fighter: 'street', pip: 'kit' },
      actors: {
        fighter: { rig: 'fighter', keys: [
          { t: 0, x: x + .47, z: z + 3.65, face: [x+.47,z] },
          { t: 1.75, x: x + .47, z: z + 2.25, face: [x+.47,z], look: 'bruno' },
          { t: 4.85, look: 'pip' },
          { t: 5.0, x: x + .47, z: z + 2.25 },
          { t: 7.45, x: x + .65, z: z + .22, face: [x,z], look: [x,1.56,z], drop: .12 },
          { t: 8.72, drop: 0 }, { t: 9.0, look: 'pip' }, { t: 11.4, look: {yaw: -.15, pitch: -.36} },
          { t: 12.42, look: 'bruno' },
          { t: 13.25, x: x + .65, z: z + .22 }, { t: 14.17, x: x + X, z, face: [x,z], look: [x,1.56,z], act: 'guard' },
          { t: 19.18, act: 'idle', look: 'pip' }
        ] },
        pip: { rig: 'pip', keys: [
          { t: 0, x: x - 2.35, z: z + .03, face: 'bruno', look: 'bruno' },
          { t: 5.0, x: x - 2.35, z: z + .03 },
          { t: 7.45, x: x - .63, z: z + .1, face: [x,z], look: [x,1.56,z], drop: .15 },
          { t: 8.72, drop: 0 }, { t: 8.96, look: 'fighter' }, { t: 11.08, look: {yaw: .32, pitch: -.14} },
          { t: 12.42, look: 'bruno' },
          { t: 13.25, x: x - .63, z: z + .10 }, { t: 14.17, x: x - X, z, face: [x,z], look: [x,1.56,z], act: 'guard' },
          { t: 19.18, act: 'idle', look: 'fighter' }
        ] },
        bruno: { rig: 'bruno', keys: [
          { t: 0, x: x - .91, z: z + 1.31, face: 'fighter', look: 'fighter' },
          { t: 2.0, arms: { R: 'coachAsk' } }, { t: 2.8, arms: {} },
          { t: 4.55, face: 'pip', look: 'pip', arms: { R: 'coachGuide' } }, { t: 5.7, arms: {}, look: [x,1.42,z] },
          { t: 12.42, face: [x,z], arms: { R: 'coachGuide' } }, { t: 13.22, arms: {}, look: 'fighter' }
        ] }
      },
      camera: [
        { t: 0, pos: [x + 2.2,2.36,z + 5.4], look: [x -.20,1.44,z + 1.55], fov: 44 },
        { t: 1.97, cut: true, pos: [x+2.00,1.98,z+3.72], look: [x-.48,1.47,z+1.62], fov: 43 },
        { t: 6.35, cut: true, pos: [x+.14,2.00,z+4.40], look: [x,1.42,z+.65], fov: 43 },
        { t: 8.70, pos: [x+.35,2.07,z+3.91], look: [x,1.62,z+.15], fov: 42, ease: 'smooth' },
        { t: 9.00, cut: true, pos: [x+1.53,1.86,z+2.17], look: [x-.40,1.57,z+.06], fov: 46 },
        { t: 11.79, cut: true, pos: [x+1.20,1.94,z+2.59], look: [x+X,1.49,z+.17], fov: 42 },
        { t: 12.42, cut: true, pos: [x+.15,2.19,z+4.15], look: [x-.28,1.44,z+.55], fov: 44 },
        { t: 14.17, cut: true, pos: [x+.15,2.11,z+5.15], look: [x,1.43,z], fov: 42 },
        { t: 20.2, pos: [x+.46,2.02,z+4.86], look: [x,1.45,z], fov: 42, ease: 'smooth' }
      ],
      lines: [line('bag_drill',0,2.0),line('bag_drill',1,3.05),{...line('bag_drill',2,4.55),dur:1.2},
        line('bag_drill',3,9.0),line('bag_drill',4,10.1),{...line('bag_drill',5,11.08),dur:.7},
        {...line('bag_drill',6,12.42),dur:1.22}]
    },
    dream_mitts_intro: {
      set: 'dream_gym', place: 'gym', chapter: 1, tap: true, playTailAfterDialogue: true, duration: 5.1,
      plant: true, ramp: .22, naturalBruno: true, gymBag: 'new',
      outfit: { fighter: 'kit', pip: 'kit' },
      actors: {
        fighter: { rig: 'fighter', keys: [
          { t: 0, x: x+X, z, face: 'bruno', look: 'bruno' },
          { t: 3.15, look: 'pip' }, { t: 5.1, x: x+.35, z: z+1.43, face: 'pip' }
        ] },
        pip: { rig: 'pip', keys: [
          { t: 0, x: x-X, z, face: 'bruno', look: 'bruno' },
          { t: 2.77, look: 'fighter', arms: { L: 'low' } },
          { t: 3.25, arms: {} }, { t: 5.1, x: x-.85, z: z+1.55, face: 'fighter' }
        ] },
        bruno: { rig: 'bruno', keys: [
          { t: 0, x: x-.79, z: z+1.38, face: 'pip', look: 'pip' },
          { t: 1.0, arms: { R: 'coachGuide' } }, { t: 2.9, arms: {}, look: 'fighter' }
        ] }
      },
      camera: [
        { t: 0, pos: [x+.30,2.12,z+4.85], look: [x-.2,1.43,z+.41], fov: 43 },
        { t: 1.0, cut: true, pos: [x+1.39,2.03,z+3.91], look: [x-.6,1.49,z+.93], fov: 44 },
        { t: 5.1, pos: [x+1.48,2.04,z+4.13], look: [x-.54,1.46,z+1.2], fov: 44, ease: 'smooth' }
      ],
      lines: [{ t: 1.0, who: 'bruno', hold: true, dur: 2.2,
        text: L('All right, Mack. Grab the mitts and run him through a session.', 'טוב, מאק, קח את הכפות ותעביר לו אימון.', 'Ладно, Мак. Бери лапы, проведи с ним тренировку.') }]
    },
    dream_offer: {
      set: 'dream_gym', place: 'gym', chapter: 1, tap: true, playTailAfterDialogue: true, duration: 9, gymBag: 'new',
      outfit: { fighter: 'kit', pip: 'kit' },
      actors: {
        fighter: { rig: 'fighter', keys: [
          { t: 0, x: .64, z: 3.2, face: 'bruno', look: 'bruno' },
          { t: 4.05, arms: { R: 'fist' } }, { t: 5.25, arms: {} },
          { t: 6.35, look: [.18,1.56,8.2], face: [.18,8.2] }, { t: 8.6, x: .8, z: 4.8 }
        ] },
        bruno: { rig: 'bruno', keys: [
          { t: 0, x: -.70, z: 3.1, face: 'fighter', look: 'fighter' },
          { t: 1.3, arms: { R: 'open' } }, { t: 3.1, arms: {} },
          { t: 5.25, arms: { R: 'coachGuide' } }, { t: 6.55, arms: {} }
        ] },
        pip: { rig: 'pip', keys: [
          { t: 0, x: 1.16, z: 1.42, face: 'fighter', look: 'fighter' },
          { t: 6.6, look: [.18,1.56,8.2] }
        ] }
      },
      camera: [
        { t: 0, pos: [.12,2.0,7.55], look: [.08,1.45,2.84], fov: 39 },
        { t: 1.40, cut: true, pos: [1.86,1.85,5.50], look: [-.25,1.61,3.15], fov: 42 },
        { t: 4.20, cut: true, pos: [-1.78,1.82,5.34], look: [.20,1.57,3.15], fov: 43 },
        { t: 6.0, cut: true, pos: [.58,2.21,7.60], look: [.62,1.40,2.65], fov: 40 },
        { t: 9, pos: [.5,2.13,7.16], look: [.62,1.41,2.35], fov: 40, ease: 'smooth' }
      ],
      lines: [
        { t: 1.7, who: 'bruno', hold: true, text: L('There’s a fight at the Docks. Against Rourke. You want it?', 'יש קרב בנמל. מול רורק. אתה רוצה אותו?', 'Есть бой в доках. Против Рурка. Хочешь?') },
        { t: 4.45, dur: 1.3, who: 'fighter', hold: true, text: L('I’m in.', 'אני בפנים.', 'Я в деле.') }
      ]
    }
  };
  function punch(who, t) {
    const s = strikes.find(q => q.who === who && t >= q.t && t < q.t + q.dur);
    return s && { move: s.move, phase: (t - s.t) / s.dur };
  }
  function angle(t) {
    return strikes.reduce((v, s) => {
      const d = t - s.t - B.HIT_PHASE * s.dur;
      return d <= 0 ? v : v + s.push * .15 * Math.exp(-2.6*d) * Math.sin(7.5*d);
    }, 0);
  }
  // Work in the existing rig's pendulum frame: s along the first punch, y up, w perpendicular.
  function bagPose(base, t) { return bagPoseAt(base, angle(t)); }
  /** The new bag at swing angle th (rad, + toward Mack's side): used by the films and by the two-sided drill (story-scenes.js bag_duo). */
  function bagPoseAt(base, th) {
    const sn = Math.sin(th), co = Math.cos(th), pivot = B.BAG.mount;
    const turn = (s, h) => [s*co - h*sn, s*sn + h*co];
    const b = base.bag, [s,y] = turn(b.s,b.y - pivot);
    return { ...base, bag: { ...b, s, y: y + pivot, th }, links: base.links.map(l => {
      const [a,b] = turn(l.p[0],l.p[1] - pivot), [c,d] = turn(l.d[0],l.d[1]);
      return { ...l, p: [a,b + pivot,l.p[2]], d: [c,d,l.d[2]] };
    }) };
  }
  // The new bag is one mesh, carried in, lowered, then fastened, not swapped for a duplicate.
  const liftU = t => C.EASE.smooth((t - 7.45) / 1.25);
  function hanging(t, actor) {
    const u = C.EASE.smooth((t-5.15)/2.3), v = liftU(t);
    const load = actor.walking ? Math.sin(actor.dist * 10.2) * .028 : 0;
    return { x: (actor.x+.38)*(1-u)+x*u, y: (1.83+load)*(1-u)+.89*u+.65*v, z: actor.z*(1-u)+z*u, lay: 1-u };
  }
  // During the carry the Lion's near paw is tucked under the tilted bag.
  // The receivers later use the side that faces each posed shoulder.
  function handTargets(t, who, act) {
    if ((who !== 'fighter' && who !== 'pip') || t >= 8.99) return [];
    const p = hanging(t, act.fighter);
    const pitch = Math.PI*.5*p.lay, sn = Math.sin(pitch), co = Math.cos(pitch);
    const axes = {p, sn, co};
    const lower = C.EASE.smooth((t-5.15)/2.3), letGo = C.EASE.smooth((t-8.61)/.38);
    const hand = (side, turn, axial, extra, w, dynamic = false) =>
      ({side, turn, axial, extra, w, axes, dynamic, pole:[side==='L'?-.72:.72,-.61,-.29]});
    if (who === 'fighter') {
      const leave = C.EASE.smooth((t-6.40)/.53), take = C.EASE.smooth((t-6.40)/.50);
      const prepare = C.EASE.smooth((t-5.69)/.54) * (1-letGo);
      const stepSlack = .017 * (1-C.EASE.smooth((t-1.42)/.36));
      const intoLower = C.EASE.smooth((t-5.65)/.35);
      const rightPalm = .047 * Math.exp(-(((t-6.51)/.095)**2));
      const leftPalm = .035 * Math.exp(-(((t-6.84)/.13)**2));
      // At the early close shot a cold paw worker may still supply the
      // thicker relaxed right paw. Both real silhouettes need clearance.
      const walkingGrip = .036 * Math.exp(-(((t-.94)/.20)**2)) + .043 * Math.exp(-(((t-2.16)/.32)**2)) + .025 * Math.exp(-(((t-5.30)/.32)**2));
      const firstLift = C.EASE.smooth((t-7.53)/.15)*(1-C.EASE.smooth((t-7.84)/.40));
      return [
        ...(leave<1 ? [hand('R',.65+1.27*lower,.29-.41*lower,.113+walkingGrip+stepSlack*(1-lower)+.054*lower-.045*intoLower+rightPalm+.195*leave,1-leave,C.EASE.smooth((t-5.57)/.58))] : []),
        ...(prepare>0 ? [{...hand('L',-.18,.23,.099+.065*firstLift+leftPalm+.12*letGo,prepare,true), approach:take}] : [])
      ];
    }
    const take = C.EASE.smooth((t-7.04)/.66);
    const firstLift = C.EASE.smooth((t-7.54)/.24)*(1-C.EASE.smooth((t-8.10)/.29));
    return take > 0 ? [hand('R',.14,.24,.130+.15*(1-take)+.114*firstLift+.12*letGo,take*(1-letGo),true)] : [];
  }
  function support(h, shoulder) {
    const {p,sn,co}=h.axes;
    let turn=h.turn;
    if (h.dynamic && shoulder) {
      const dx=shoulder[0]-p.x, radial=(shoulder[1]-p.y)*sn+(shoulder[2]-p.z)*co;
      const near = Math.atan2(dx,-radial);
      if (h.dynamic === true) turn += near;
      else turn += Math.atan2(Math.sin(near-turn),Math.cos(near-turn))*h.dynamic;
    }
    const normal=[Math.sin(turn),-Math.cos(turn)*sn,-Math.cos(turn)*co];
    const r=B.BAG.r+h.extra;
    return {point:[p.x+r*normal[0],p.y+r*normal[1]+h.axial*co,p.z+r*normal[2]-h.axial*sn],normal:normal.map(n=>-n)};
  }
  // The authored Lion contact is specific to his arm lengths. Preserve the existing other-species performance.
  function legacyHandTargets(t, who, act) {
    if (who !== 'fighter' && who !== 'pip' || t>=8.99) return [];
    const p = hanging(t, act.fighter), u = C.EASE.smooth((t-6.52)/.88), release = 1-C.EASE.smooth((t-8.71)/.28);
    if (who === 'fighter' && t < 6.52) return [{ side:'R', at:[p.x+.19,p.y+.215,p.z-.21], w:1 }];
    if (who === 'pip' && !u) return [];
    const side = who==='fighter' ? 1 : -1, h = who==='fighter' ? .06 : (.53 + .24*liftU(t));
    const zone = [p.x + side*.285,p.y+h,p.z+.065];
    if (who==='pip') return [{ side:'R', at:zone, w:u*release }];
    const carry = [p.x+.19,p.y+.215,p.z-.21];
    return [{ side:'R', at:carry.map((q,i)=>q*(1-u)+zone[i]*u), w:release },
      { side:'L', at:[p.x+.27,p.y-.15,p.z-.08], w:u*release }];
  }
  const api = { scenes, hanging, handTargets, legacyHandTargets, support, strikes, punch, angle, bagPose, bagPoseAt };
  if (typeof module !== 'undefined') module.exports = api;
  else { window.GymReturnCore = api; C.register(scenes); }
})();
