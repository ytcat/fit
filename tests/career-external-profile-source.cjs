'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(process.argv[2]),source=path.resolve(process.argv[3]),baseline=process.argv[4]==='baseline';
const menu=fs.readFileSync(path.join(source,'main-menu.js'),'utf8'),career=fs.readFileSync(path.join(source,'career-interface.js'),'utf8');
const {CareerStore,displayName}=require(path.join(root,'career-progress.js'));
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j);};
const h=cut(career,"window.addEventListener('storage'","window.addEventListener('shadowbox-ready'");
const codes=[cut(menu,'  function nameField(','  // A plain image crop'),cut(menu,baseline?'  function savedAdventures(':'  function savedOptions(','  function make('),cut(menu,'  function refreshProfile(){','  window.GameMainMenu =')].join('\n');
class Element{
 constructor(tag,cls='',text=''){this.tag=tag;this.cls=cls;this.textContent=text;this.children=[];this.value='';this.dataset={};this.events={};this.isConnected=true;}
 append(...children){for(const child of children)child.parent=this;this.children.push(...children);}
 replaceChildren(...children){this.children=[];this.append(...children);}
 setAttribute(n,v){this[n]=v;}
 addEventListener(n,f){this.events[n]=f;}
 remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}
 get options(){return this.children;}
 get all(){return [this,...this.children.flatMap(c=>c.all)];}
 querySelector(sel){return this.all.find(x=>sel.startsWith('.')?x.cls.split(' ').includes(sel.slice(1)):sel.startsWith('#')?x.id===sel.slice(1):x.tag===sel)||null;}
 closest(sel){return this.parent?.tag===sel?this.parent:this.parent?.closest(sel);}
}
const make=(...a)=>new Element(...a),button=(...a)=>make('button',a[1],a[0]);
const disk=new Map(),storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,String(v))};
const seed=new CareerStore(storage),a=seed.create('First Fox',false,'lion'),local=new CareerStore(storage),remote=new CareerStore(storage);
const dialog=make('dialog'),panel=make('div','first-menu-settings');dialog.open=true;dialog.append(panel);
let callback,paints=0;const window={CareerProgress:{displayName},app:{lang:'en'},addEventListener:(event,fn)=>{assert.equal(event,'storage');callback=fn;}};
const words={player:'Player',save:'Save',saves:'Saved adventure',slot:'Save {n}',restore:'Use save'};
const context=vm.createContext({make,button,store:()=>local,career:()=>({}),dialog,view:'settings',window,labels:{en:words},words,draw:()=>{throw Error('unexpected settings redraw')},paint:()=>paints++});
vm.runInContext(codes+'\nthis.form=nameEditor(words);window.GameMainMenu={'+(baseline?'':'syncExternalProfile')+'};',context);
panel.append(context.form);
// The actual production storage listener has a local variable named store,
// independent from the menu helper. Install it unchanged in a separate scope.
vm.runInNewContext(h,{window,store:local,paint:()=>paints++});
const notify=()=>callback({key:local.key}),field=dialog.querySelector('#first-menu-profile-name');
remote.rename('Updated name');notify();assert.equal(local.current().name,'Updated name');assert.equal(field.value,baseline?'First Fox':'Updated name');
const b=remote.create('Second Rabbit',false,'rabbit');notify();assert.equal(local.data.profiles.length,2);assert.equal(local.current().id,a.id);
const box=dialog.querySelector('.first-menu-saves');console.log('SOURCE EXTERNAL RENAME/IMPORT',JSON.stringify({name:field.value,profiles:local.data.profiles.length,select:!!box}));
if(baseline){assert.equal(box,null);console.log('REPRODUCED storage listener updates actual store but not its visible Settings');}
else{
 assert.equal(box.querySelector('select').options.length,2);const select=box.querySelector('select');field.value='My unsaved draft';select.value=b.id;
 remote.rename('Updated rabbit');notify();assert.equal(field.value,'My unsaved draft');assert.equal(select.value,b.id);assert.equal(select.options.find(o=>o.value===b.id).textContent,'Updated rabbit');
 remote.select(a.id);remote.rename('Second remote edit');notify();assert.equal(field.value,'My unsaved draft');assert.equal(select.value,b.id);assert.equal(local.current().name,'Second remote edit');assert.equal(local.current().id,a.id);
 context.view='home';const badge=make('span','first-menu-player-name','Old badge');dialog.append(badge);remote.rename('Synced Home');notify();assert.equal(badge.textContent,'Synced Home');console.log('PASS exact store listener, open Settings and Home sync, pending draft and selection retained');
}
assert(paints>=2);
