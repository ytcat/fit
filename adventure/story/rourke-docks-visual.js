/* The sculpted Rourke is used in the Docks introduction only. The fight and
 * post-fight pouch handoff keep the existing skeletal rig until retargeting. */
(() => {
  'use strict';
  const src = './assets/characters/rourke/rourke-docks.glb?v=1';
  let warmed = null, pending = null, epoch = 0;
  function free(scene) {
    const geometry = new Set(), material = new Set(), texture = new Set();
    scene.traverse(o => {
      if (!o.isMesh) return;
      geometry.add(o.geometry);
      for (const m of [o.material].flat()) if (m) material.add(m);
    });
    for (const m of material) for (const v of Object.values(m)) if (v?.isTexture) texture.add(v);
    for (const g of geometry) g?.dispose();
    for (const m of material) m.dispose();
    for (const t of texture) t.dispose();
  }
  function ready(limit = 8500) {
    if (!window.THREE?.GLTFLoader) return Promise.resolve(null);
    if (warmed) return Promise.resolve(warmed);
    if (!pending) {
      const current = ++epoch;
      let timer;
      const load = new THREE.GLTFLoader().setMeshoptDecoder(window.MeshoptDecoder).loadAsync(src).then(g => {
        if (epoch !== current) { free(g.scene); return null; }
        warmed = g; return g;
      });
      pending = Promise.race([load, new Promise(resolve => {
        timer = setTimeout(() => { if (epoch === current) epoch++; console.warn('Rourke asset timed out'); resolve(null); }, limit);
      })]).catch(x => { console.warn("Rourke asset load",x); return null; }).finally(() => { clearTimeout(timer); pending = null; });
    }
    return pending;
  }
  function attach(g, rig, scene) {
    if (!g?.scene || g !== warmed || !rig?.root) return null;
    const root = g.scene;
    let skin = null;
    root.traverse(o => { if (o.isMesh && (o.userData.name === 'Rourke continuous skin' || o.name.startsWith('Rourke_continuous_skin'))) skin = o; });
    const targets = skin?.geometry.morphAttributes;
    const clip = g.animations[0];
    if (!clip || !targets?.position?.length || targets.position.length !== targets.normal?.length) {
      console.warn('Rourke asset has no continuous face', skin?.name, root.children.map(o => o.name).join(','));
      return null;
    }
    // r128 hardware selects only four simultaneous shape keys when normals are
    // present. Resolve the small face mesh on demand, so none of its baked weights
    // get silently dropped. Geometry and GPU buffers are per film and disposed.
    const geo = skin.geometry, position = geo.getAttribute('position'), normal = geo.getAttribute('normal');
    const rest = [position.array.slice(), normal.array.slice()];
    const ps = targets.position.map(a => a.array), ns = targets.normal.map(a => a.array);
    const influences = skin.morphTargetInfluences;
    geo.morphAttributes = {};
    position.setUsage(THREE.DynamicDrawUsage);
    normal.setUsage(THREE.DynamicDrawUsage);
    skin.frustumCulled = false;
    // The glTF normalized stand has both feet on the stage floor.
    const box = new THREE.Box3().setFromObject(root);
    const scale = 2.12 / (box.max.y - box.min.y), floor = -box.min.y * scale;
    root.scale.setScalar(scale);
    const mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1).play().clampWhenFinished = true;
    const track = new THREE.Group();
    track.name = 'CinematicRourke';
    track.add(root); scene.add(track);
    // Aim from the authored scene actor and reproduce the preview's facing.
    root.position.y = floor;
    let last = -1, released = false, mouthAngle = 0;
    function synth(time) {
      if (last === time) return;
      last = time; mixer.setTime(time);
      // Each position-equivalent vertex is deformed identically by construction.
      for (const [a, base, delta] of [[position,rest[0],ps],[normal,rest[1],ns]]) {
        const out = a.array;
        out.set(base);
        for (let k=0; k<influences.length; k++) {
          const w = influences[k];
          if (Math.abs(w) < .00001) continue;
          const x = delta[k];
          for (let i=0; i<out.length; i++) out[i] += x[i] * w;
        }
        a.needsUpdate = true;
      }
      const lower = root.getObjectByName('Face_·_lower_mandible')?.quaternion;
      const upper = root.getObjectByName('Face_·_cranium_lift')?.quaternion;
      mouthAngle = lower && upper ? 2 * (Math.atan2(lower.x, lower.w) - Math.atan2(upper.x, upper.w)) : 0;
    }
    return {
      get mouth() { return mouthAngle; },
      get poseTime() { return last; },
      update(show, t, clock, speechUntil) {
        track.visible = show;
        if (!show) return;
        track.position.copy(rig.root.position);
        track.rotation.y = rig.root.rotation.y;
        // Speech returns to neutral at the last natural closed pose before the
        // other character talks. Holding subtitles doesn't loop the sentence.
        const time = t < 0 || t >= speechUntil ? 0 : clip.duration * (t / speechUntil);
        synth(time);
        // Stage presence without altering feet/floor contact.
        root.scale.y = scale * (1 + .0028 * Math.sin(clock * 2.25));
      },
      dispose() {
        if (released) return;
        released = true;
        mixer.stopAllAction(); mixer.uncacheRoot(root);
        scene.remove(track);
        // Reattach morph attributes for Three's full GPU cleanup.
        geo.morphAttributes = targets;
        free(root); if (warmed === g) warmed = null;
      }
    };
  }
  function releaseUnused(g) {
    if (!g || warmed !== g) return;
    warmed = null; free(g.scene);
  }
  window.RourkeDocksVisual = Object.freeze({ ready, attach, releaseUnused });
})();
