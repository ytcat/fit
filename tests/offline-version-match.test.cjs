// The offline worker accepts only the manifest version it names; a mismatch breaks the offline install.
const assert = require('assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'offline-manifest.json'), 'utf8'));
const worker = fs.readFileSync(path.join(root, 'offline-worker.js'), 'utf8');
const script = fs.readFileSync(path.join(root, 'scripts/build_offline_manifest.py'), 'utf8');
assert.ok(worker.includes(`manifest.version!=='${manifest.version}'`), 'offline-worker.js does not accept manifest ' + manifest.version);
assert.ok(worker.includes(`ringfighter-offline-${manifest.version}`), 'offline cache name does not match ' + manifest.version);
assert.ok(script.includes(`'version':'${manifest.version}'`), 'build_offline_manifest.py writes another version');
for (const u of manifest.urls) assert.ok(fs.existsSync(path.join(root, u.split('?')[0])), 'missing ' + u);
for (const url of ['./assets/models/coach-surface-v2.json?v=1','./assets/models/equipment-surfaces-r76.json','./assets/models/rabbit-surface-r78.json','./assets/models/shoulder-correctives-v2.json?v=2']) assert.ok(manifest.urls.includes(url),'required fighter asset omitted from the pack: '+url);
const version=fs.readFileSync(path.join(root,'version.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const versionNumber=version.match(/number:'([^']+)'/)[1].replace(/\./g,'');
assert.ok(manifest.version.startsWith('v'+versionNumber+'-'),'visible release and offline version differ');
const versionKey=manifest.version.split('-')[1];
assert.ok(html.includes('./version.js?v='+versionKey),'index release key disagrees');
console.log('offline-version-match: ok', manifest.version);
