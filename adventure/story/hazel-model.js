/* Mrs. Hazel's modelled body: assets/models/hazel/hazel_game.glb (Blender-built, the wolf's bone names, recorded human movement),
 * shown in place of the code-built doe of cast-market.js on the shared cast layer (cast-model.js). The game still poses her own
 * rig (films, the handbag and the reward pouch in her hands); the model follows it and plays her Move_Lady_* clips.
 * The handbag stays the films' own prop (it passes to Fang and to the ground): the model's bag is never shown. Her pear is shown
 * while a film key says  show: { fruit: true }.  window.__hazelModelOff = true keeps the old Hazel (tests). */
(() => {
  'use strict';
  if (typeof window === 'undefined' || !window.CastModel) return;
  const URL_ = './assets/models/hazel/hazel_game.glb?v=20261214HAZEL1';
  const KEEP = /handbag|pouch|medal/i; // props the films hang on her hands stay visible
  const api = CastModel.register({
    id: 'hazel', name: 'Hazel: modelled body', alias: 'hazelModel', head: 'hazel', url: URL_, scale: 1.12,
    keep: KEEP, fight: false, swagger: null, fist: null, armFit: .62, travel: 'root',
    gaits: [{ clip: 'Walk_Cycle', stride: 1.009, band: [.13, .28, 1.0, 1.35], cad: 1.0 }], // her own steps up to a brisk walk, then longer
    jaw: { clip: 'Talk', open: 2.6 }, idle: { clip: 'Idle', weight: .8 },
    blink: { clip: 'Blink', every: [2.2, 5.5], wide: .45 }, ears: { clip: 'Ear_Flick', every: [4, 9], alarm: .45 }, // wide / alarm: while a film key shows { wide: true }
    hands: { grip: 'Hands_Grip', cup: 'Hands_Cup', loose: .3 }, props: { fruit: { mesh: 'Hazel_Fruit', hand: 'R', pose: 'cup' } },
    tail: { bones: ['Tail1', 'Tail2'], gain: 1.2, max: .35, k: 60, damp: 9 },
    onBuilt: M => { const bag = M.scene.getObjectByName('Hazel_Bag'); if (bag) bag.visible = false; },
    disabled: () => !!window.__hazelModelOff,
  });
  window.HazelModel = api;
})();
