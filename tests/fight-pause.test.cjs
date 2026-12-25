// Owner 2026-11-22 (iPhone, first Brick fight): "The game stuck" — the bout was paused during a Burst; the punches were refused while
// the Burst ran, so no fight button resumed it and only the small play button did. And before the fight Bruno stood inside the fighters.
const assert = require('assert'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const input = read('boxing-input.js'), burst = read('burst-ui.js'), pause = read('fight-pause.js'), gym = read('adventure/story/gym-fight.js'), html = read('index.html');
assert.match(input, /resumeFight\(\)\{const e=this\.engine;if\(e\.isPlaying\|\|window\.ringfighterGame\?\.isModalOpen\|\|!this\.enabled\|\|!e\.arena\?\.fightView\?\.match\|\|e\.arena\.fightView\.match\.result\)return false;e\.isPlaying=true;/);
assert.match(input, /press\(id\)\{\n   if\(this\.resumeFight\(\)\)return true;/, 'every fight button resumes a paused bout before anything else');
assert.match(burst, /if\(!e\.isPlaying&&e\.player\?\.resumeFight\?\.\(\)\)\{paint\(\);return true;\}/, 'a paused Burst repaints immediately and returns before any Burst request');
assert.match(pause, /W = \{ en: \['Paused', 'Tap to continue'\], he: \['מושהה', 'הקישו כדי להמשיך'\], ru: \['Пауза', 'Нажмите, чтобы продолжить'\] \}/);
assert.match(pause, /!e\.isPlaying && !window\.ringfighterGame\?\.isModalOpen/, 'not shown while a menu pauses the game on purpose');
assert.match(read('fight-hud.css'), /\.fight-paused\[hidden\]\{display:none!important\}/);
assert.ok(html.indexOf('fight-pause.js') > html.indexOf('burst-ui.js'));
assert.ok(JSON.parse(read('offline-manifest.json')).urls.some(u => u.startsWith('./fight-pause.js')));
// a resumed bout: behave with a stub engine
{ global.window = { ringfighterGame: { isModalOpen: false }, app: { updatePlayBtnText() {} } };
  const src = input.match(/resumeFight\(\)\{[^\n]*\}/)[0], fn = new Function('return {' + src + '}')();
  const e = { isPlaying: false, arena: { fightView: { match: { result: null } } }, onInputState() {} };
  assert.strictEqual(fn.resumeFight.call({ engine: e, enabled: true }), true); assert.strictEqual(e.isPlaying, true);
  assert.strictEqual(fn.resumeFight.call({ engine: e, enabled: true }), false, 'a running bout is left alone');
  e.isPlaying = false; window.ringfighterGame.isModalOpen = true; assert.strictEqual(fn.resumeFight.call({ engine: e, enabled: true }), false); }
// Compare the actual posed referee location across frames, instead of
// asserting an internal local variable name or forcing the new standalone
// referee rail onto Bruno's deliberately separate story fights.
(async()=>{
const vm=require('node:vm');
global.THREE=require('../assets/vendor/three.min.js');
global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
for(const f of ['boxing-routines.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js','adventure/story/gym-fight.js'])vm.runInThisContext(read(f),{filename:f});
const data=JSON.parse(read('assets/models/coach-surface-v2.json')), coach=new LionCoach(data);
const engine={scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),coach,animTime:0,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};
engine.demoModel=coach.root;engine.scene.add(coach.root);
const arena=engine.arena=new TrainingArena(engine,data);
const bruno={root:new THREE.Group()};
Object.assign(global,{StoryCast:{rig:()=>bruno},DreamPose:{reset(){},civil(){}},StorySets:{ready:()=>Promise.resolve(),build:()=>({group:new THREE.Group()})}});
engine.fightOptions={place:'gym',scriptFirstBrick:true,seed:17};
arena.setTarget('fight');
const gymView=arena.fightView;
assert.equal(gymView.fastLab,false,'story fight must not inherit the standalone referee station');
await Promise.resolve();
assert.ok(gymView.referee.isBruno,'actual story install creates Bruno before the first frame');
const home=bruno.root.position.clone();
assert.deepEqual(home.toArray(),[1.13,0,-.83],'Bruno starts off centre before the first fight update');
assert.equal(bruno.root.rotation.y,-.55);
gymView.match.phase='round';gymView.pose();
assert.ok(bruno.root.visible&&bruno.root.position.distanceTo(home)<1e-9,'first posed gym round keeps the intro position');
gymView.pose();
assert.ok(bruno.root.position.distanceTo(home)<1e-9,'repeating pose while paused must not move Bruno into the fighters');
arena.setTarget('none');
engine.fightOptions={standaloneFight:true,preset:'quick',seed:17,playerActor:'lion'};
arena.setTarget('fight');
const view=arena.fightView;
// Actual authored stock floor, not a magic expected position.
vm.runInThisContext(read('club-world.js'),{filename:'club-world.js'});
const layout=Object.create(ClubWorld.prototype);
Object.assign(layout,{arena:new THREE.Group(),materials:{dark:new THREE.MeshBasicMaterial()},boxGeometry:new THREE.BoxGeometry(1,1,1),label(){},rod(){}});
layout.buildArena();
const floor=new THREE.Box3().setFromObject(layout.arena.getObjectByName('Arena floor'));
assert.equal(view.audience.root.children.length,72);
for(const person of view.audience.root.children) {
 assert.ok(Math.abs(person.position.y-floor.max.y)<1e-6,'the spectator stands on the stock arena floor');
 assert.ok(person.position.x>=floor.min.x&&person.position.x<=floor.max.x&&person.position.z>=floor.min.z&&person.position.z<=floor.max.z,'spectators remain in bounds');
}
assert.equal(view.fastLab,true);
assert.equal(view.referee.root.visible,true,'standalone referee is already visible in the intro');
assert.equal(view.referee.isModel,undefined,'with no prepared file, the bounded fallback is chosen before the first pose');
const introMark=view.referee.root.position.clone();
assert.ok(['lion','rabbit'].every(n=>view.coaches[n].root.position.distanceTo(introMark)>1.1),'intro referee starts outside the fighters’ space');
view.pose();
assert.ok(view.referee.root.position.distanceTo(introMark)<1e-9,'frozen intro holds his spot');
view.match.setPlayer('lion');
view.match.phase='round';view.pose();
assert.ok(view.referee.root.visible&&view.referee.root.position.distanceTo(introMark)<1e-9,'the referee stays at his station as the bell rings');
assert.equal(view.referee.isModel,undefined,'the fallback has not changed into another appearance');
assert.ok(view.referee.root.position.distanceTo(home)>.1,'standalone play does not reuse Bruno’s story position');
const mark=view.referee.root.getWorldPosition(new THREE.Vector3());
for(let i=0;i<16;i++){
 const yaw=i*Math.PI/8;
 engine.camera.position.set(5*Math.sin(yaw),3.6,5*Math.cos(yaw));engine.camera.lookAt(0,1,0);engine.camera.updateMatrixWorld(true);
 view.pose();
 assert.ok(view.referee.root.getWorldPosition(new THREE.Vector3()).distanceTo(mark)<1e-9,'camera orbit does not move the referee');
}
arena.setTarget('none');
console.log('fight-pause: ok');
})().catch(error=>{ console.error(error);process.exitCode=1; });
