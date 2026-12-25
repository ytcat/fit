/* Long work in slices, so the page never stands still while it loads.
 * A builder is written once, as a generator that says `yield` at places where it may pause.
 *   Slices.drain(steps) -> value            runs it in one go (what every synchronous caller still gets)
 *   Slices.run(steps, o) -> Promise<value>  runs it a slice at a time: after `ms` of work (default 20) the page may draw,
 *                                           answer taps and move its loading dots, then the work goes on
 *     o.alive() false: stops at the next pause, the builder's own `finally` cleans up, the promise gives undefined.
 *   Slices.shaders(renderer, scene, camera, more) -> builder: every program the scene's materials need, one per step
 *   Slices.textures(renderer, scene) -> builder: every picture of the scene sent to the graphics chip, one per step
 *   Slices.rest() -> Promise                one pause by hand; Slices.pace(ms) -> async () => pauses only when ms are used up */
(() => {
  const now = () => performance.now();
  const rest = () => new Promise(done => setTimeout(done, 0));
  function drain(steps) { for (;;) { const r = steps.next(); if (r.done) return r.value; } }
  async function run(steps, { ms = 20, alive } = {}) {
    let t = now();
    for (;;) {
      const r = steps.next(); if (r.done) return r.value;
      if (now() - t < (document.hidden ? 200 : ms)) continue; // out of sight nothing has to move, and timers there are slow
      await rest(); if (alive && !alive()) { steps.return?.(); return undefined; } t = now();
    }
  }
  const pace = (ms = 20) => { let t = now(); return async () => { if (now() - t >= ms) { await rest(); t = now(); } }; };
  /** renderer.compile() for one material at a time. The view stands in for the scene (same lights, fog, environment) but shows
   *  compile() a single object. more: roots outside the scene that will be drawn with it (the Fighter). */
  function* shaders(renderer, scene, camera, more = []) {
    if (!renderer?.compile) return 0;
    const seen = new Set(), list = [], visit = o => {
      const g = o.geometry?.attributes, kind = (o.isInstancedMesh ? 'i' : '') + (o.instanceColor ? 'c' : '') + (o.isSkinnedMesh ? 's' + o.skeleton?.bones?.length : '') + (o.isPoints ? 'p' : o.isLine ? 'l' : o.isSprite ? 'r' : '') + (g?.color?.itemSize === 4 ? 'a' : '') + (g?.tangent ? 't' : '');
      for (const m of [].concat(o.material || [])) { const key = m.uuid + kind; if (!seen.has(key)) { seen.add(key); list.push({ m, o }); } }
    };
    scene.traverse(visit); for (const root of more) if (root) root.traverse(visit); yield;
    const view = Object.create(scene); let one = null; view.traverse = f => { const o = Object.create(one.o); Object.defineProperty(o, 'material', { value: one.m }); f(o); };
    for (one of list) { try { renderer.compile(view, camera); } catch (x) { console.warn('shader ahead', x); } yield; }
    return list.length;
  }
  function* textures(renderer, scene) {
    if (!renderer?.initTexture) return; const all = new Set();
    scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap', 'envMap', 'bumpMap']) if (m[k]?.isTexture && !m[k].isRenderTargetTexture) all.add(m[k]); }); yield;
    for (const t of all) { try { renderer.initTexture(t); } catch (x) { console.warn('picture ahead', x); } yield; }
  }
  window.Slices = { drain, run, rest, pace, shaders, textures };
})();
