const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {CareerStore}=require('../career-progress.js'),Flow=require('../adventure/story-flow.js'),{Delivery}=require('../adventure/story/gym-delivery-core.js');
const raw=fs.readFileSync(path.join(__dirname,'../qa/gym-delivery/fixtures/2.00-stockroom-save.json'),'utf8'),old=new Map([['ringfighter-career-v1',raw]]);
const storage=map=>({getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)});
const direct=new CareerStore(storage(old)), target=new CareerStore(storage(new Map()));
assert.equal(target.import(raw),1);
const id='delivery-glove-oxblood';
for(const s of [direct,target]){
 assert.equal(s.locked,false);assert.equal(s.error,'');assert.ok(s.game().inventory.includes(id));assert.equal(s.game().equipment.gloves,id);assert.equal(s.game().adventure.missions.clean_gym.plays,1);assert.equal(Flow.state(s.game(),1).current.id,'night_shadow');
 const wages=()=>s.game().ledger.filter(t=>t.rule==='job-pay-v1');assert.equal(wages().length,1);assert.equal(wages()[0].coins,15);
 const coins=s.wallet().coins;assert.equal(s.gameAction({type:'adventure',adventure:'gym-delivery',pairs:12,play:1}).ok,false);assert.equal(s.wallet().coins,coins);
}
const g=new Delivery(481024),inShift=new Set();
for(let i=0;i<24;i+=2){g.tap(i);const e=g.tap(i+1);g.view().boxes.filter(v=>v.state==='open').forEach(v=>inShift.add('delivery-'+v.item.id));g.resolve(e.token);}
assert.equal(inShift.size,12);assert.equal(inShift.has(id),false);
console.log('PASS original 2.00 backup: direct load and import, out-of-deck Shop gear still owned/equipped, original 24-pair wage intact, no repeat payout.');
