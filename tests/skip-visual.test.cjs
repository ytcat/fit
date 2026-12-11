'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const css=read('skip-visual.css');
assert.match(css,/min-width:44px!important; min-height:44px!important/);
assert.match(css,/border:0!important/);
assert.match(css,/background:transparent!important/);
assert.match(css,/backdrop-filter:none!important/);
assert.match(css,/M2%202l6%206-6%206m8-12l6%206-6%206/,'two right chevrons, never dependent on text direction');
assert.match(css,/button\.gr-skip\[hidden\].*display:none!important/);
for(const [file,hook] of [
 ['adventure/story/dream-scenes.js','dream-skip gr-skip'],
 ['adventure/story/bag-break.js','dream-skip gr-skip'],
 ['adventure/story/story-scenes.js','story-hint gr-skip'],
 ['adventure/oldtown.js','sf-dev-skip gr-skip'],
 ['game-shell.js','store-otto-skip gr-skip'],
 ['camera-director.js','camera-intro-skip gr-skip'],
 ['fight-ui.js','fight-skip-break gr-skip'],
 ['sunday-punch.js',"hint.className='gr-skip'"]
]) assert.ok(read(file).includes(hook),file);
assert.match(read('adventure/oldtown.js'),/ok=await devSkip\(ctx,id,true,source.id\)/,'authoritative confirmed DEV skip stays intact');
assert.match(read('adventure/story/dream-scenes.js'),/skip.textContent = paused \? recovery\[1\] : w.skip/,'recovery still labels reload honestly');
assert.match(read('adventure/story/story-scenes.js'),/hint.hidden = kind === 'game'/,'does not add a skip to mini-game controls');
assert.match(read('sunday-punch.js'),/hint.hidden = !\(seen && show\)/,'do not add a skip to unseen finishers');

global.window=global;
const node=tag=>({tag,handlers:{},append(){},setAttribute(){},addEventListener(event,fn){this.handlers[event]=fn;}});
global.document={createElement:node};
const {CameraDirector}=require('../camera-director.js');
const stage={append(...nodes){this.nodes=nodes;}}, d=Object.create(CameraDirector.prototype);
Object.assign(d,{engine:{stage},locked:false,skipIntro(){this.skipped=true;}});
global.app={lang:'en'};d.mount();assert.equal(d.hint.tag,'button');assert.equal(d.hint.type,'button'); assert.equal(d.hint.textContent,'Skip');assert.equal(d.hint.hidden,true);
for(const [lang,label] of [['he','דילוג'],['ru','Пропустить']]){app.lang=lang;d.paint();assert.equal(d.hint.textContent,label);}
d.hint.handlers.click();assert.equal(d.skipped,true,'click/keyboard activation uses intro skip, not a different scene path');
console.log('PASS shared plate-free Skip surfaces, localized native intro button and distinct protected transactions');
