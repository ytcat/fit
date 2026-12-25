// The packed skins and ring equipment (assets/models/*.bin.gz) hold exactly the numbers of the .json files beside them, and the
// page asks for the packed file only where gzip can be unpacked.
const assert = require('assert'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), R = path.join(__dirname, '..');
const SP = require(path.join(R, 'surface-pack.js')), J = './assets/models/coach-surface-v2.json?v=1';
console.log(execFileSync(process.execPath, [path.join(R, 'tools/surfaces/pack_surfaces.cjs'), '--check'], { encoding: 'utf8' }).trim());
(async () => {
  assert.equal(SP.packed(SP.url(J)), true); for (const u of SP.urls) assert(fs.existsSync(path.join(R, u.split('?')[0])), u);
  assert.equal(SP.url('./assets/models/shoulder-correctives-v2.json?v=2'), './assets/models/shoulder-correctives-v2.json?v=2');
  const D = globalThis.DecompressionStream; delete globalThis.DecompressionStream; assert.equal(SP.url(J), J, 'an old browser reads the .json'); globalThis.DecompressionStream = D;
  const gz = fs.readFileSync(path.join(R, SP.url(J).split('?')[0])), a = await SP.read(new Response(gz)), b = await SP.read(new Response(require('zlib').gunzipSync(gz)));
  assert.equal(a.rigVersion, 2); assert(a.body.position instanceof Float64Array && a.body.index instanceof Uint16Array); assert.deepEqual(a.body.armBlend, b.body.armBlend, 'also when the server unpacked it');
  const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8'); assert(html.indexOf('surface-pack.js') < html.indexOf('createTrainingBoxer')); assert(html.includes('SurfacePack.read(r)'));
  console.log('surface pack: ok');
})().catch(e => { console.error(e); process.exit(1); });
