'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),source=fs.readFileSync(path.join(root,'fight-ui.js'),'utf8');
class El{
 get isConnected(){return this.tag==='body'||!!this.parentElement?.isConnected;}
 querySelectorAll(tag){return this.children.filter(node=>node.tag===tag);}
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.listeners={};this.classList={toggle(){}};}
 append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parentElement=this;}}
 prepend(n){n.remove();this.children.unshift(n);n.parentElement=this;}
 remove(){if(this.parentElement){const a=this.parentElement.children;a.splice(a.indexOf(this),1);this.parentElement=null;}}
 replaceChildren(...nodes){this.children.forEach(n=>n.parentElement=null);this.children=[];this.append(...nodes);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,f){(this.listeners[k]||=[]).push(f);}
 showModal(){this.open=true;}
 close(){this.open=false;for(const f of this.listeners.close||[])f();}
 click(){if(!this.disabled)return this.onclick?.();}
}
const body=new El('body'),stage=new El('div'),footer=new El('footer');body.append(stage,footer);
const doc={body,readyState:'complete',createElement:t=>new El(t),getElementById:id=>id==='stageContainer'?stage:null,querySelector:s=>s==='footer'?footer:null};
const oldOptions={base:true};
let disposals=0,attempts=0,refresh=0,readyCalls=0,fail=true,lateView=null;
const arena={mode:'none',fightView:null,setTarget(mode){if(this.fightView){this.fightView.dispose();this.fightView=null;}this.mode=mode||'none';}};
const e={coach:{},arena,targetMode:'none',fightOptions:oldOptions,technique:'guard',animTime:12,speed:.75,isPlaying:false,player:{enabled:false,setEnabled(value){this.enabled=!!value;e.isPlaying=true;}},trainingBoxerReady:true,ensureTrainingBoxer(){readyCalls++;return Promise.resolve(true);}};
const app={lang:'en',engine:e},controls={
 chooseTarget(mode){attempts++;e.arena.mode=mode;e.arena.fightView={dispose(){disposals++;}};if(fail){lateView=e.arena.fightView;throw Error('late ring fault');}},
 refresh(){refresh++;}
};
const ctx={app,document:doc,trainingControls:controls,ringfighterGame:{activity:false},setTimeout,clearTimeout};ctx.window=ctx;
vm.runInNewContext(source,ctx);
const ui=ctx.fightUI,config=()=>{ui.configure();return body.children.at(-1);};
const buttons=d=>d.children.find(n=>n.className==='routine-grid').children;
const note=d=>d.children.at(-1);
(async()=>{
 for(const lang of ['en','he','ru']){
  app.lang=lang;fail=true;const d=config();
  await buttons(d)[0].click();
  assert.equal(d.open,true);assert.equal(d.dataset.fightPreparing,undefined);assert(buttons(d).every(b=>!b.disabled));
  assert.equal(e.fightOptions,oldOptions);assert.equal(e.targetMode,'none');assert.equal(e.arena.mode,'none');assert.equal(e.arena.fightView,null);
  assert.equal(e.technique,'guard');assert.equal(e.animTime,12);assert.equal(e.speed,.75);assert.equal(e.isPlaying,false);assert.equal(e.player.enabled,false);
  assert.equal(disposals,attempts);assert(note(d).textContent.length>0);
  d.close();
 }
 assert.equal(readyCalls,3);assert.equal(refresh,3);
 // Same chooser retry, not only cancel/re-entry.
 app.lang='en';fail=true;const d=config();await buttons(d)[0].click();const rejectedView=lateView;
 fail=false;await buttons(d)[1].click();assert.equal(d.open,false);assert.equal(e.fightOptions.preset,'standalone90');assert.equal(e.arena.mode,'fight');
 assert.notEqual(e.arena.fightView,rejectedView);assert.equal(disposals,4);assert.equal(attempts,5);
 console.log('PASS cold late Fight mount rollback, exact player/clock/options restoration, all three localized retry notices, same chooser chooses a new successful bout');
})().catch(error=>{console.error(error);process.exitCode=1;});
