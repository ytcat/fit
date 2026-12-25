'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../main-menu.js'),'utf8');
const helper=source.slice(source.indexOf('  function changeSettingsLanguage('),source.indexOf("  function draw(page"));
assert.match(source,/input\.dataset\.profileId\s*=\s*owner\.id/);
assert.match(source,/changeSettingsLanguage\(code\)\);/);
function run(before,after){
 let node=before,events=[];
 const ctx=vm.createContext({dialog:{querySelector:()=>node},document:{getElementById:id=>({click:()=>events.push(id)})},draw:(view,focus)=>{events.push([view,focus]);node=after;}});
 vm.runInContext(helper+"\nchangeSettingsLanguage('he');",ctx);
 assert.deepEqual(events,['langHE',['settings',true]]);
 return node;
}
const input=(id,value)=>({dataset:{profileId:id},value});
test('same-profile language redraw preserves both mixed-language and blank drafts',()=>{
 assert.equal(run(input('one','New אבג'),input('one','Original')).value,'New אבג');
 assert.equal(run(input('one',''),input('one','Original')).value,'');
});
test('no draft can leak into a different selected profile',()=>{
 assert.equal(run(input('one','Unsaved'),input('two','Second')).value,'Second');
 assert.equal(run(null,input('one','First')).value,'First');
 assert.equal(run(input('one','Unsaved'),null),null);
});
