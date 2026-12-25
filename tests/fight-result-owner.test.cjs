'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
function verifyFightResult(source,baseline,assert,run){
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
 let homes=0;
 const win={app:{engine:e,lang:'en',audio:{}},GameMainMenu:{returnToMainMenu(){homes++;}},dispatchEvent(){},addEventListener(){}};
 run(source,{window:win,document:doc,Event:class{}});
 win.fightUI.render(view);
 const panel=doc.getElementById('fightResults'),actions=byClass(panel,'fight-result-actions'),[details,newFight,home]=actions.children;
 assert.deepEqual(actions.children.map(x=>x.textContent),['Round-by-round details','New fight','Main menu']);
 assert.equal(details.isConnected,true);assert.equal(panel.hidden,false);
 const readCards=()=>all(byClass(panel,'fight-card-grid'),n=>n.tagName==='strong').map(x=>x.textContent);
 assert.deepEqual(readCards(),['•• – ••','•• – ••','•• – ••']);
 // Details remains available before the player commits to Home.
 if(!baseline){details.onclick();assert.equal(all(body,n=>n.tagName==='dialog'&&n.open).length,1);}
 home.onclick();assert.equal(home.disabled,true);assert.equal(homes,1);
 snapshot={...snapshot,cardsShown:1};win.fightUI.render(view);
 assert.deepEqual(readCards(),['20 – 18','•• – ••','•• – ••']);
 if(baseline){assert.equal(details.isConnected,false);assert.equal(newFight.isConnected,false);assert.equal(home.isConnected,false);assert.equal(byClass(panel,'fight-result-actions').children[2].disabled,false);}
 else {assert.equal(byClass(panel,'fight-result-actions'),actions);assert.deepEqual(actions.children,[details,newFight,home]);assert.equal(home.disabled,true);home.onclick();assert.equal(homes,1);}
 snapshot={...snapshot,cardsShown:3,phase:'ceremony'};win.fightUI.render(view);
 assert.equal(byClass(panel,'fight-result-title').textContent,'Lion won · unanimous decision');
 assert.deepEqual(readCards(),Array(3).fill('20 – 18'));
 if(!baseline){assert.deepEqual(byClass(panel,'fight-result-actions').children,[details,newFight,home]);assert.equal(details.disabled,true);assert.equal(newFight.disabled,true);}
 // A new result owner must still rebuild, not reuse stale action closures.
 win.fightUI.hide();snapshot={...snapshot,phase:'scoring',cardsShown:0};const view2={match:m};
 win.fightUI.render(view2);const next=byClass(panel,'fight-result-actions').children;
 assert.notEqual(next[0],details);assert.equal(next[2].disabled,false);
 // Both story and locale still have the intended distinct controls.
 win.app.lang='he';win.fightUI.render({...view2,storyFight:true});
 assert.equal(byClass(panel,'fight-result-actions').children.length,1);
 assert.equal(byClass(panel,'fight-result-actions').children[0].textContent,'פירוט לפי סיבוב');
 console.log(baseline?'REPRODUCED result buttons detach and pending Home becomes enabled on card reveal':'PASS stable result button identities, pending Home lock, delayed card texts, ceremony, different bout, story and locale');
}
verifyFightResult(fs.readFileSync(path.join(root,'fight-ui.js'),'utf8'),baseline,assert,(s,c)=>vm.runInNewContext(s,c));
