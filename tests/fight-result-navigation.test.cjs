'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
async function verifyFightResult(source,baseline,assert,run){
 class Node {
  constructor(tag){this.tagName=tag;this.children=[];this.parentNode=null;this.dataset={};this.attrs={};this.className='';this.hidden=false;this.textContent='';this.disabled=false;this.classList={toggle(){}};}
  append(...xs){for(const x of xs){if(x.parentNode)x.parentNode.children=x.parentNode.children.filter(y=>y!==x);x.parentNode=this;this.children.push(x);}}
  prepend(...xs){this.append(...xs);this.children.unshift(...this.children.splice(-xs.length));}
  replaceChildren(...xs){for(const x of this.children)x.parentNode=null;this.children=[];this.append(...xs);}
  setAttribute(k,v){this.attrs[k]=String(v);}
  addEventListener(){}
  showModal(){this.open=true;}
  close(){this.open=false;}
  get isConnected(){return this.tagName==='document'||!!this.parentNode?.isConnected;}
 }
 const docRoot=new Node('document'),head=new Node('head'),body=new Node('body'),stage=new Node('stage'),footer=new Node('footer');
 docRoot.append(head,body);body.append(stage,footer);
 const all=(n,p)=>[...n.children.filter(p),...n.children.flatMap(c=>all(c,p))],one=(n,p)=>all(n,p)[0];
 const byClass=(n,cls)=>one(n,c=>c.className.split(' ').includes(cls));
 const doc={head,body,readyState:'complete',createElement:t=>new Node(t),getElementById:id=>id==='stageContainer'?stage:one(docRoot,n=>n.id===id),querySelector:q=>q==='footer'?footer:null,addEventListener(){}};
 const stats={landed:0,head:0,body:0,blocked:0,thrown:0},cards=Array.from({length:3},()=>({totals:[20,18],rounds:[]}));
 const result={winner:'lion',method:'points',stoppage:'points',decision:'unanimous',cards};
 let snapshot={phase:'scoring',round:2,rounds:2,remaining:0,restRemaining:0,count:0,cardsShown:0,health:{lion:90,rabbit:82},totals:{lion:stats,rabbit:stats},result};
 const m={snapshot:()=>snapshot,cards,totals:snapshot.totals},view={match:m},e={arena:{fightView:view},fightOptions:{standaloneFight:true}};

 let homes=0,settle,fail;
 const win={app:{engine:e,lang:'en',audio:{}},GameMainMenu:{returnToMainMenu(){homes++;return new Promise((resolve,reject)=>{settle=resolve;fail=reject;});}},dispatchEvent(){},addEventListener(){}};
 run(source,{window:win,document:doc,Event:class{}});
 win.fightUI.render(view);
 const panel=doc.getElementById('fightResults'),actions=byClass(panel,'fight-result-actions'),[details,newFight,home]=actions.children;
 const activeDialogs=()=>all(body,n=>n.tagName==='dialog'&&n.open);
 assert.deepEqual(actions.children.map(x=>x.textContent),['Round-by-round details','New fight','Main menu']);
 // Normal Details and New fight are still reachable BEFORE Home is tapped.
 details.onclick();assert.equal(activeDialogs().length,1);activeDialogs()[0].close();
 newFight.onclick();assert.equal(activeDialogs().length,1);activeDialogs()[0].close();
 const pending=home.onclick();assert.equal(homes,1);
 assert.deepEqual(actions.children.map(b=>b.disabled),[!baseline,!baseline,true]);
 // Dispatch as if an action had already been queued, even if a disabled
 // native control would normally suppress the click.
 details.onclick();newFight.onclick();assert.equal(activeDialogs().length,baseline?2:0);
 for(const d of activeDialogs())d.close();
 snapshot={...snapshot,cardsShown:1};win.fightUI.render(view);
 assert.equal(byClass(panel,'fight-result-actions'),actions);
 assert.deepEqual(actions.children.map(b=>b.disabled),[!baseline,!baseline,true]);
 if(baseline){settle(false);console.log('REPRODUCED Home pending: two conflicting result dialogs opened');return;}
 win.app.lang='ru';win.fightUI.render(view);
 const localized=byClass(panel,'fight-result-actions').children;
 assert.notEqual(localized[2],home);assert.deepEqual(localized.map(b=>b.disabled),[true,true,true]);
 localized[0].onclick();localized[1].onclick();localized[2].onclick();
 assert.equal(activeDialogs().length,0);assert.equal(homes,1);
 settle(false);await pending;assert.deepEqual(localized.map(b=>b.disabled),[false,false,false]);
 const denied=localized[2].onclick();assert.equal(homes,2);
 fail(new Error('Controlled save failure'));await denied;assert.deepEqual(localized.map(b=>b.disabled),[false,false,false]);
 localized[0].onclick();assert.equal(activeDialogs().length,1);activeDialogs()[0].close();
 localized[1].onclick();assert.equal(activeDialogs().length,1);activeDialogs()[0].close();
 const exiting=localized[2].onclick();assert.equal(homes,3);
 win.fightUI.hide();snapshot={...snapshot,cardsShown:2};const next={match:m};win.fightUI.render(next);
 const nextButtons=byClass(panel,'fight-result-actions').children;
 assert.deepEqual(nextButtons.map(b=>b.disabled),[false,false,false]);
 settle(true);await exiting;assert.deepEqual(nextButtons.map(b=>b.disabled),[false,false,false]);
 console.log('PASS result actions mutually exclusive during Home, locale rebuild stays locked, refusal/error restores controls, new result stays independent');
}
verifyFightResult(fs.readFileSync(path.join(root,'fight-ui.js'),'utf8'),baseline,assert,(s,c)=>vm.runInNewContext(s,c)).catch(e=>{console.error(e);process.exitCode=1});
