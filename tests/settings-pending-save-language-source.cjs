'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.argv[2],mode=process.argv[3];assert(['baseline','candidate'].includes(mode));
const menu=fs.readFileSync(path.join(root,'main-menu.js'),'utf8');const cut=(a,b)=>{const i=menu.indexOf(a),j=menu.indexOf(b,i);assert(i>=0&&j>i);return menu.slice(i,j);};
const code=[cut('  const labels =','  // Rivals'),cut('  function nameField(','  // A plain image crop'),cut('  function savedOptions(','  function clearChoice('),cut('  function changeSettingsLanguage(','  function show()')].join('\n');
// DOM boundary only: use the exact production redraw, localized save picker,
// choice handler and activation argument without synthetic persistence.
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.classList={toggle:()=>{}};this.events={};this.isConnected=true;this.value='';}
 append(...children){for(const child of children)child.parent=this;this.children.push(...children);}
 replaceChildren(...children){for(const child of this.children)child.isConnected=false;this.children=[];this.append(...children);}
 setAttribute(n,v){this.attrs[n]=v;}
 addEventListener(n,f){this.events[n]=f;}
 focus(){}
 get options(){return this.children;}
 get all(){return [this,...this.children.flatMap(c=>c.all)];}
 matches(sel){return sel.startsWith('.')?(this.className||'').split(' ').includes(sel.slice(1)):sel.startsWith('#')?this.id===sel.slice(1):this.tag===sel;}
 querySelector(sel){const [a,b]=sel.split(' '),first=this.all.find(x=>x.matches(a));return b?first?.all.find(x=>x!==first&&x.matches(b))||null:first||null;}
}
const profiles=[{id:'A',name:'Same Boxer',guest:false},{id:'B',name:'Same Boxer',guest:false},{id:'C',name:'Other Boxer',guest:false}];
let active='A',activations=[];const store={data:{profiles},current:()=>profiles.find(p=>p.id===active)};
const dialog=new Element('dialog');dialog.open=true;const app={lang:'en',audio:{muted:false}};
const document={createElement:t=>new Element(t),getElementById:id=>({click:()=>{app.lang=id.slice(4).toLowerCase();}})};
const context=vm.createContext({window:{app,CareerProgress:{displayName:p=>p.name}},document,dialog,view:'settings',entryEpoch:0,clearChoice:()=>{},syncMenuMotion:()=>{},store:()=>store,career:()=>({activateProfile:id=>{activations.push(id);active=id;}})});
vm.runInContext(code+'\nthis.redraw=draw;this.switchLanguage=changeSettingsLanguage;',context);
const picker=()=>dialog.querySelector('.first-menu-saves select'),name=()=>dialog.querySelector('#first-menu-profile-name');
(async()=>{
 context.redraw('settings');assert.equal(picker().value,'A');
 picker().value='B';name().value='Unsaved draft';
 context.switchLanguage('he');assert.equal(app.lang,'he');assert.equal(name().value,'Unsaved draft');assert.equal(active,'A');assert.deepEqual(activations,[]);
 assert.equal(picker().value,mode==='baseline'?'A':'B');
 assert.match(picker().options.find(x=>x.value==='B').textContent,/שמירה 2/);
 context.switchLanguage('ru');assert.equal(app.lang,'ru');assert.equal(name().value,'Unsaved draft');assert.equal(active,'A');assert.deepEqual(activations,[]);
 assert.equal(picker().value,mode==='baseline'?'A':'B');
 assert.match(picker().options.find(x=>x.value==='B').textContent,/Сохранение 2/);
 const use=dialog.querySelector('.first-menu-saves button');await use.events.click();
 assert.equal(active,mode==='baseline'?'A':'B');assert.deepEqual(activations,[active]);
 console.log(mode==='baseline'?'REPRODUCED language redraw sends wrong save identity to real activation callback':'PASS pending save identity survives both language redraws, localized duplicate labels and unsaved draft; no activation until Use save',JSON.stringify({active,activations}));
})().catch(e=>{console.error(e);process.exitCode=1});
