'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','modes-menu.js'),'utf8');
const a=source.indexOf('  function go(id, options)'),b=source.indexOf('  // below any top HUD',a);
assert(a>=0&&b>a);
const fn=new Function('window','document','g','e','setOpen','const rg=()=>g,eng=()=>e;'+source.slice(a,b)+'return go;');
function run({activity,mode,action='train'}){
 const trace=[],e={targetMode:mode},g={activity,modalTab:null,close(){trace.push('close')},home(){trace.push('home')},open(){trace.push('open')}};
 let panel='settings';
 const window={AdventureOldTown:{leave(){trace.push('leave')}},gotrBoot:{mode(x){trace.push(x)},adventure(){trace.push('clearAdventure')}},clubInterface:{returnToGym(){trace.push('returnToGym')}},ringsideLayout:{setPanel(x){panel=x;trace.push('panel:'+x)}}};
 const document={getElementById(id){assert.equal(id,'openTrainingDrawer');return{click(){trace.push('drawer:'+panel)}}}};
 fn(window,document,g,e,()=>{})(action);
 return trace;
}
assert.deepEqual(run({activity:false,mode:'none'}),['leave','close','train','returnToGym','panel:practice','drawer:practice']);
assert.deepEqual(run({activity:true,mode:'speed'}),['leave','close','train','panel:practice','drawer:practice']);
assert.deepEqual(run({activity:false,mode:'fight',action:'adventure'}),['home']);
assert.deepEqual(run({activity:false,mode:'none',action:'learn'}),['clearAdventure','open']);
console.log('PASS explicit Training routes open practice station picker before drawer; other modes unchanged');
