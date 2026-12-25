'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
test('street mesh builds on actual use, not on the Home load or an idle timer',()=>{
 const wear=read('adventure/story/street-wear.js'),film=read('adventure/story/dream-scenes.js');
 assert.doesNotMatch(wear,/addEventListener\(['"]load|requestIdleCallback/,'do not schedule street mesh construction before a mode is chosen');
 assert.match(wear,/const prewarm = rig => drain\(prewarmSteps\(rig\)\);\s*function\* prewarmSteps\(rig\).*SKIN_CACHE/s);
 const mount=film.slice(film.indexOf('const mountScene = async'),film.indexOf('scene = new THREE.Scene()',film.indexOf('const mountScene = async')));
 assert.match(mount,/if \(run\.closed\).*return; \}/);
 assert.match(mount,/if \(scene0\.outfit\?\.fighter === 'street'\) Cast\(\)\.streetWear\?\.prewarm\(e\.coach\)/);
});
