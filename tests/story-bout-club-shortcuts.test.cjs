'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(process.argv[2]||path.join(__dirname,'../club-interface.js'),'utf8');
const part=(a,b)=>{const start=source.indexOf(a),end=source.indexOf(b,start);assert.ok(start>=0&&end>start);return source.slice(start,end);};
const nav=part('  const selectedCamera=','  const setLanguage='),keys=part("  document.addEventListener('keydown'",'  // Persist only');
const boot=({story,mode='fight',phase='active'})=>{
 const view={storyFight:story,match:{phase}},e={targetMode:mode,arena:{fightView:mode==='fight'?view:null}};
 const calls=[],buttons={},get=id=>buttons[id]??={setAttribute(){},addEventListener(){},click(){this.onclick?.();}};
 const nodes={gymNav:get('gym'),fightNav:get('fight'),returnButton:get('return')};
 let onKey=null,dialog=false;
 const window={trainingControls:{chooseTarget(v){calls.push(['train',v]);e.arena.fightView=null;e.targetMode=v;}},fightUI:{configure(){calls.push(['configure']);}}};
 const isolated={...nodes,e,window,lastPractice:'bag',byId:get,paint(){},document:{querySelector(){return dialog?{}:null;},addEventListener(k,f){if(k==='keydown')onKey=f;}}};
 vm.runInNewContext(nav+keys+'\nthis.direct=returnToGym;',isolated);
 return {e,view,calls,get,direct:isolated.direct,key(key){onKey({key,target:{tagName:'BODY'},preventDefault(){}});},dialog(v){dialog=v;}};
};
for(const phase of ['active','ceremony','done']){
 const x=boot({story:true,phase});
 x.key('g');x.key('f');x.get('gym').click();x.get('fight').click();x.get('return').click();
 assert.equal(x.e.arena.fightView,x.view,'legacy shortcut disposed Adventure-owned fight');
 assert.deepEqual(x.calls,[],'legacy mode action escaped Adventure ownership');
}
const f=boot({story:false});f.key('f');f.key('g');
assert.deepEqual(f.calls,[['configure'],['train','bag']]);
const t=boot({story:false,mode:'bag'});t.dialog(true);t.key('f');assert.deepEqual(t.calls,[]);t.dialog(false);t.key('f');t.get('gym').click();
assert.deepEqual(t.calls,[['configure'],['train','bag']]);
const explicit=boot({story:true});explicit.direct();
assert.deepEqual(explicit.calls,[['train','bag']],'explicit menu Train transition still invokes the exported ungated return');
console.log('PASS exact live handlers protect Adventure bout and keep Standalone/Training navigation');
