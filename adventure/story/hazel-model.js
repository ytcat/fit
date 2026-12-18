/* Mrs. Hazel's modelled body: assets/models/hazel/hazel_game.glb (Blender-built, the wolf's bone names, recorded human movement),
 * shown in place of the code-built doe of cast-market.js on the shared cast layer (cast-model.js). The game still poses her own
 * rig (films, the handbag and the reward pouch in her hands); the model follows it and plays her Move_Lady_* clips.
 * The handbag stays the films' own prop (it passes to Fang and to the ground): the model's bag is never shown. Her pear is shown
 * while a film key says  show: { fruit: true }.  window.__hazelModelOff = true keeps the old Hazel (tests). */
(() => {
  'use strict';
  if (typeof window === 'undefined' || !window.CastModel) return;
  const URL_ = './assets/models/hazel/hazel_game.glb?v=20261214HAZEL2';
  const KEEP = /handbag|pouch|medal/i; // props the films hang on her hands stay visible
  // Her own colours glow a little, so the shade of the stalls does not turn the fur and the apron dark.
  const FILL = { hazel_cloth: .35, hazel_skin: .5, hazel_fur: .5, hazel_props: .25 }, dressed = new WeakSet();
  const dress = m => {
    if (!m || dressed.has(m)) return; dressed.add(m);
    const fill = FILL[m.name]; if (!fill || !m.emissive) return;
    if (m.map) { m.emissive.setRGB(1, 1, 1); m.emissiveMap = m.map; } else m.emissive.copy(m.color);
    m.emissiveIntensity = fill; m.needsUpdate = true;
  };
  const api = CastModel.register({
    id: 'hazel', name: 'Hazel: modelled body', alias: 'hazelModel', head: 'hazel', url: URL_, scale: 1.275,
    keep: KEEP, cloneSurface: CastModel.cloneSkinned, fight: false, swagger: null, fist: null, armFit: .62, standEase: .024, travel: 'root',
    gaits: [{ clip: 'Walk_Cycle', stride: 1.149, band: [.13, .28, 1.14, 1.54], cad: 1.14 }], // her own steps up to a brisk walk, then longer
    jaw: { clip: 'Talk', open: 2.6 }, idle: { clip: 'Idle', weight: .8, closeCycle: true },
    blink: { clip: 'Blink', every: [2.2, 5.5], wide: .45 }, ears: { clip: 'Ear_Flick', every: [4, 9], alarm: .45 }, // wide / alarm: while a film key shows { wide: true }
    hands: { grip: 'Hands_Grip', cup: 'Hands_Cup', loose: .3 }, props: { fruit: { mesh: 'Hazel_Fruit', hand: 'R', pose: 'cup' } },
    tail: { bones: ['Tail1', 'Tail2'], gain: 1.2, max: .35, k: 60, damp: 9 },
    tint: o => [].concat(o.material || []).forEach(dress),
    onBuilt: M => { const bag = M.scene.getObjectByName('Hazel_Bag'); if (bag) bag.visible = false; },
    disabled: () => !!window.__hazelModelOff,
  });
  window.HazelModel = api;
})();
