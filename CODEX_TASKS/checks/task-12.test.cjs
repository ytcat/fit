// The last training station is saved when the page is hidden, not only when it is closed.
// Run from the repository root: node <this file>
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const FILE=process.env.CODEX_FILE||'game-resume-ui.js';
const GameResume=require(path.resolve('game-resume.js'));

function setup(){
 const values=new Map(),listeners={window:{},document:{}};let writes=0;
 const on=where=>(name,fn)=>{(listeners[where][name]??=[]).push(fn);};
 const localStorage={getItem:k=>values.get(k)??null,setItem(k,v){writes++;values.set(k,String(v));}};
 const document={hidden:false,addEventListener:on('document')};
 const catalog={clips:['one_two','jab_only'],techniques:['guard','combo','jab']};
 class Store extends GameResume.Store{constructor(disk,options){super(disk,{...options,catalog});}}
 const context={GameResume:{...GameResume,Store},localStorage,document,JSON,addEventListener:on('window')};context.window=context;
 vm.runInNewContext(fs.readFileSync(FILE,'utf8'),context,{filename:'game-resume-ui.js'});
 const engine={targetMode:'none',coach:{species:'lion'},technique:'guard',currentAnim:'one_two',player:{enabled:false}};
 const store={data:{profiles:[{id:'p1'}]},current:()=>store.data.profiles[0],game:()=>({history:[]})};
 const api=context.GameResumeUI.attach({e:engine,store,app:{lang:'en'}});
 const fire=(where,name)=>{for(const fn of listeners[where][name]||[])fn({type:name});};
 return {api,engine,document,fire,writes:()=>writes,saved:()=>api.checkpoints.lookup('p1'),listeners};
}

// 1. Changing station and hiding the page saves the station.
{
 const s=setup();s.engine.targetMode='heavy';s.engine.technique='combo';
 s.document.hidden=true;s.fire('document','visibilitychange');
 assert.equal(s.writes(),1,'hiding the page must save the changed station once');
 assert.equal(s.saved().kind,'training');assert.equal(s.saved().mode,'heavy');assert.equal(s.saved().technique,'combo');
 // 2. The page then really closes: the same station is not written again.
 s.fire('window','pagehide');assert.equal(s.writes(),1,'an unchanged station is not written twice');
}
// 3. Coming back to the page saves nothing.
{
 const s=setup();s.engine.targetMode='heavy';s.document.hidden=false;s.fire('document','visibilitychange');
 assert.equal(s.writes(),0,'only hiding the page saves, showing it does not');
}
// 4. Opening the game and hiding it with no change keeps the older saved station.
{
 const s=setup();s.document.hidden=true;s.fire('document','visibilitychange');
 assert.equal(s.writes(),0,'starting values must never replace the saved station');
}
// 5. A fight in progress is never saved as a station.
{
 const s=setup();s.engine.targetMode='fight';s.document.hidden=true;s.fire('document','visibilitychange');
 assert.equal(s.writes(),0,'a fight is not a station');
}
// 6. Closing the page still saves, as before.
{
 const s=setup();s.engine.targetMode='rope';s.fire('window','pagehide');
 assert.equal(s.writes(),1);assert.equal(s.saved().mode,'rope');
}
console.log('PASS the training station is saved when the page is hidden and when it is closed');
