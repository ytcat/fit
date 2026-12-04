'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {speakerName}=require('../adventure/story.js');
test('chosen name is preserved across languages and is not confused with an automatic guest name',()=>{
 for(const lang of ['en','he','ru'])for(const name of ['Guest','Noa / נועה','Имя <7>'])assert.equal(speakerName('fighter',lang,'fallback',{name,guest:false}),name);
});
test('guests, missing names, and NPCs keep their localized names',()=>{
 for(const [language,fallback,bruno] of [['en','Lion','Coach Bruno'],['he','האריה','המאמן ברונו'],['ru','Лев','Тренер Бруно']]){
  for(const profile of [null,{name:'   '},{name:'Guest 2',guest:true}])assert.equal(speakerName('fighter',language,fallback,profile),fallback);
  assert.equal(speakerName('bruno',language,undefined,{name:'not Bruno'}),bruno);
 }
});
test('canonical store is preferred and a profile switch takes effect on the next line',()=>{
 const old=global.window;
 try{
  let current={name:'First'};
  global.window={ringfighterGame:{store:{current:()=>current}},app:{engine:{career:{store:{current:()=>({name:'Engine fallback'})}}}}};
  assert.equal(speakerName('fighter','he'),'First');
  current={name:'נועה'};assert.equal(speakerName('fighter','ru'),'נועה');
  current=null;assert.equal(speakerName('fighter','en'),'Engine fallback');
  window.ringfighterGame.store.current=()=>{throw Error('not ready')};assert.equal(speakerName('fighter','en'),'You');
 }finally{if(old===undefined)delete global.window;else global.window=old;}
});
test('market thoughts, films and dialogue use text and the same resolver',()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 assert.match(read('adventure/free-walk/free-walk.js'),/thoughtSpeaker\.textContent=window\.AdventureStory\?\.speakerName/);
 assert.match(read('adventure/story/dream-scenes.js'),/name\.textContent = l \? speaker\(l\.who\)/);
 assert.match(read('adventure/story/story-scenes.js'),/speakerName\?\.\(l\.who, lang\(\)\)/);
 assert.match(read('adventure/story.js'),/n\.textContent = speakerName/);
});

test('street dialogue uses the same localized fallback as films without replacing custom names',()=>{
 const {text}=require('../adventure/free-walk/free-walk-core.js');
 for(const lang of ['en','he','ru']){
  const anon=text(lang,'championSpeaker');
  assert.equal(anon,speakerName('fighter',lang,undefined,{guest:true,name:'Guest 2'}));
  assert.equal(speakerName('fighter',lang,anon,{guest:false,name:'נועה / Noa'}),'נועה / Noa');
 }
});
