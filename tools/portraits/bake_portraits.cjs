// Takes the portrait pictures of the story characters once, with the game's own portrait camera (adventure/portraits.js), and
// writes them to assets/adventure/portraits/<id>.webp, so a story card shows a 56 px face without building the whole character
// (tens of MB and seconds of blocked page on a phone). Run it again after a change to a character's head, coat, collar or clothes:
//   RIG=<folder of the Node page rig: game.js, rig.js, node_modules> GAME=<this repository> xvfb-run -a -s "-screen 0 1280x1024x24 +extension GLX" node tools/portraits/bake_portraits.cjs [ids...]
const path = require('path'), fs = require('fs'), RIG = path.resolve(process.env.RIG || '.'), OUT = path.join(__dirname, '../../assets/adventure/portraits');
process.env.GAME = process.env.GAME || path.join(__dirname, '../..'); const { start } = require(RIG + '/game'), NC = require(require.resolve('@napi-rs/canvas', { paths: [RIG] }));
(async () => {
  const r = await start({ lang: 'en' }), { w } = r, e = w.app.engine; e.renderer.render = e.renderer.render.bind(e.renderer);
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : [...w.StoryCast.ids, 'pip'];
  for (const id of ids) {
    const rig = w.StoryCast.rig(id, e); if (!rig) { console.log(id, 'no rig'); continue; }
    const head = w.StoryCast.market?.heads?.[rig.castHead?.id]; // an authored head model is waited for, as the page does
    if (rig.castHead) { head?.load?.(); await r.until(() => rig.castHead.on || head?.state?.() === 'failed', 60000, 16.7, 5); if (!rig.castHead.on) throw Error(id + ': its head model did not load'); }
    await r.run(300, 50); // its pictures are decoded
    const url = w.StoryPortraits.render(rig, e); if (!url) throw Error(id + ': empty picture');
    const im = await NC.loadImage(Buffer.from(url.split(',')[1], 'base64')), c = NC.createCanvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0);
    const b = c.toBuffer('image/webp', 92); fs.writeFileSync(path.join(OUT, id + '.webp'), b); console.log(id, im.width + 'x' + im.height, b.length, 'bytes', rig.castHead ? 'authored head' : '');
  }
  console.log([...new Set(r.log)].filter(l => !/resized/.test(l)).slice(0, 6).join('\n').slice(0, 900)); process.exit(0);
})().catch(x => { console.error(x); process.exit(1); });
