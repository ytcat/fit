'use strict';
// The bus arrival (2.22.64) and the restart helper (game-life.js) at the start of the page: a restored tab still goes back to the bus.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../game-shell.js'),'utf8'),{rules}=require('../game-life.js');
const from=src.indexOf('const life=window.GameLife?.start?.()'),line=src.slice(from,src.indexOf('  if(repair){',from));
const start=(life,saved,chapter2=false,own=false)=>new Function('window','current','game',line+'return repair;')({GameLife:{start:()=>life},gotrBoot:{recover:()=>saved},gotrOwnReturn:own,StoryFlow:{chapterOpen:()=>chapter2}},()=>({id:'p'}),()=>({}));
const now=1e9,life=(out,falls=null,sameTab=false)=>rules.decide({pid:'p',at:now-1000,out,place:{k:'scene',id:'dream_opening'},back:null,falls},{pid:'p',now,sameTab});
test('a tab restored as a new page goes back to the bus arrival, and only to that',()=>{
 assert.equal(life('page').cause,'closed');
 assert.equal(start(life('page'),'arrival'),'arrival');
 assert.equal(start(life('page'),'film'),null);
 assert.equal(start(life('page'),'arrival',false,true),null);
 assert.equal(start(life('page'),'arrival',true),null);
});
test('a page that died goes back to the arrival, but not for ever',()=>{
 assert.equal(start(life(null),'arrival'),'arrival');
 const key=rules.keyOf({k:'scene',id:'dream_opening'});
 assert.equal(start(life(null,{key,n:2,at:now-2000}),'arrival'),null);
 assert.equal(start(null,'arrival'),'arrival');
});
