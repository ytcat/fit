'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {rows,gates,ready,placeEvidence,readState,mergeState}=require('../adventure/free-walk/city-mystery.js');
const M=require('../adventure/story/market-core.js').scenes;

test('the opening letter and legacy evidence remain localized with acyclic prerequisites',()=>{
 assert.equal(Object.keys(rows).length,15);
 assert.equal(rows.father_letter.next,'bruno');
 function visit(id,seen){
  assert.ok(rows[id],'missing prerequisite '+id);
  assert.ok(!seen.includes(id),'cyclic prerequisite '+id);
  for(const p of rows[id].requires)visit(p,[...seen,id]);
 }
 for(const [id,row] of Object.entries(rows)){
  visit(id,[]);
  for(const name of ['title','action','note']) for(const lang of ['en','he','ru']) assert.ok(row[name][lang].trim(),id+': '+name+'/'+lang);
 }
 assert.deepEqual(gates,{photo:'dream_gym_talk',medal:'market_robber',wrap:'docks_fight',angler:'docks_fight'});
 assert.equal(ready('medal',[],()=>false),false);
 assert.equal(ready('wrap',[],step=>step==='market_robber'),false);
 assert.equal(ready('wrap',[],step=>step==='docks_fight'),true);
 assert.equal(ready('display',[],()=>true),false);
 assert.equal(ready('display',['medal'],()=>true),true);
 assert.equal(ready('display',['medal','display'],()=>true),false);
});
test('the retired Bruno photo and Otto crest cannot return from either a fresh or legacy save',()=>{
 const {notebookPages}=require('../adventure/free-walk/city-mystery.js');
 const saved={found:['father_letter','photo','gloves','medal'],pins:['photo','medal'],deduced:[],theory:'Keep my note'};
 const complete=()=>true;
 assert.equal(ready('photo',[],complete),false,'Bruno’s old pole is ineligible even after meeting him');
 assert.equal(ready('gloves',['photo'],complete),false,'an old photo cannot revive the crest clue at Otto');
 assert.equal(ready('medal',[],complete),true,'unrelated clues still work');
 assert.deepEqual(readState(JSON.stringify(saved)),saved,'keep all historic data intact');
 const book=notebookPages(saved,'clue','photo');
 assert.deepEqual(book,{ids:['medal','father_letter'],id:'medal',index:0,prev:null,next:'father_letter',view:'clue'});
 assert.equal(notebookPages(saved,'clue','father_letter').id,'father_letter');
 assert.deepEqual(notebookPages({...saved,found:['photo','gloves']},'clue').ids,[]);
 assert.equal(rows.father_letter.next,'bruno');
});
test('separate trophy serials establish difference; repair stub closes the case',()=>{
 assert.equal(rows.trophy_end.puzzle.correct,1);
 assert.match(rows.trophy.note.en,/184/);
 assert.match(rows.trophy_tag.note.en,/148/);
 assert.match(rows.trophy_end.evidence.en,/184.*repair/i);
 assert.equal(ready('trophy_end',['trophy'],()=>true),false);
 assert.equal(ready('trophy_end',['trophy','trophy_tag'],()=>true),true);
 const local=readState('{"found":["trophy","trophy_tag"],"deduced":["trophy_end"]}');
 const persisted=readState('{"found":["photo","trophy","trophy_tag"],"pins":["photo"],"theory":"One note"}');
 assert.deepEqual(mergeState(local,persisted),{...persisted,deduced:['trophy_end']});
 assert.deepEqual(readState('{"found":["trophy_end"],"deduced":["trophy_end"],"pins":["__proto__","photo"]}'),{found:['trophy_end'],pins:[],deduced:[],theory:''});
});
test('3D evidence placement rejects blocked cells and gives each marker a separate stop',()=>{
 const names=[...new Set(Object.values(rows).map(x=>x.location))];
 const targets=Object.fromEntries(names.map((id,i)=>[id,{x:i*45,z:0}]));
 const town={targets,grid:{allowed:(x,z)=>z>=0},blocked:(x,z)=>z<2};
 const anchors=placeEvidence(town),placed=Object.values(anchors);assert.equal(placed.length,8);
 for(const id of ['father_letter','ticket','clock','ticket_end','photo','gloves','medal'])assert.ok(!anchors[id],id);
 assert.deepEqual(readState('{"found":["ticket","clock","ticket_end"]}').found,['ticket','clock','ticket_end']);
 placed.forEach((p,i)=>{assert.ok(!town.blocked(p.x,p.z));for(const q of placed.slice(0,i))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>1.65);});
});
test('market recovery adapts shot without revealing Hazel’s medal before the win',()=>{
 assert.equal(M.dream_market_robbery.carry.recoveredMedal,undefined);
 const reward=M.dream_market_reward,m=reward.carry.recoveredMedal;
 assert.ok(m.from>reward.carry.handbag.at(-1).t);
 assert.ok(m.to>m.from);
 assert.equal(M.dream_market_robbery.carry.handbag.some(k=>k.on==='fang'&&k.snatch),true);
 assert.match(M.dream_otto_shop.lines.find(x=>x.who==='otto'&&/crest/.test(x.text.en)).text.en,/not for sale/);
});

test('journal layout never mirrors; only prose and input content use bidi auto',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 const journal=src('adventure/free-walk/city-mystery.js'),css=src('adventure/free-walk/free-walk.css')+src('journal-book.css');
 assert.match(journal,/panel\.dir='ltr'/);
 assert.doesNotMatch(journal,/panel\.dir=[^;]*rtl/);
 assert.match(journal,/textarea\|figcaption\)\$\/\.test\(tag\)\)x\.dir='auto'/);
 assert.match(journal,/node\('span','cm-theory-label',tr\(UI\.theory\)\)/);
 assert.doesNotMatch(css,/cm-panel\[dir=rtl\]/);
 assert.doesNotMatch(css,/text-align:\s*(start|end)\b/);
 assert.match(css,/\.cm-panel\[lang=he\] :is\(h2,h3,\.cm-book-kicker,\.cm-book-text[^}]+\{text-align:right\}/);
 assert.match(css,/\.cm-panel \.cm-book-controls\{display:flex;justify-content:space-between/);
 assert.match(journal,/subhead:L\('Journal','יומן','Дневник'\)/);
});

test('notebook paginates collected clues without revealing the rest or moving bookmarks',()=>{
 const {notebookPages}=require('../adventure/free-walk/city-mystery.js');
 const state={found:['father_letter','trophy','trophy_tag'],pins:['father_letter'],deduced:[],theory:'A theory'};
 const layout=notebookPages(state,'clue');
 assert.deepEqual(layout,{ids:['trophy_tag','trophy','father_letter'],id:'trophy_tag',index:0,prev:null,next:'trophy',view:'clue'});
 assert.deepEqual(notebookPages(state,'clue','trophy'),{...layout,id:'trophy',index:1,prev:'trophy_tag',next:'father_letter'});
 assert.equal(notebookPages(state,'theory','father_letter').id,'father_letter','notes preserve reading position');
 assert.equal(notebookPages(state,'theory','father_letter').view,'theory');
 assert.equal(notebookPages(state,'index','father_letter').view,'index');
 assert.equal(notebookPages(state,'clue','medal').id,'trophy_tag','uncollected clue cannot become an active page');
 assert.equal(notebookPages({...state,found:[]},'clue').view,'empty');
});
