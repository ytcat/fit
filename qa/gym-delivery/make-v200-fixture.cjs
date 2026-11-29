// Run with the path to an unmodified original ed957cd0 checkout (not the candidate).
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const old=path.resolve(process.argv[2]), oldCore=require(old+'/adventure/story/gym-delivery-core.js');
assert.equal(oldCore.COUNT,24);
const domain=require(old+'/game-domain.js'),{CareerStore}=require(old+'/career-progress.js');
const map=new Map(),disk={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
const store=new CareerStore(disk);const p=store.create('Delivery compatibility fixture',false,'lion');
for(const [step,outcome] of [['dream_arrival'],['dream_gym_talk'],['first_brick','lost']])assert.ok(store.gameAction({type:'adventure',adventure:'story',step,outcome}).ok);
const earn=store.gameAction({type:'adventure',adventure:'gym-delivery',pairs:24,play:1});assert.equal(earn.pay,15);
for(let i=0;store.wallet().coins<60;i++){assert.ok(store.award({id:'fixture-'+i,profileId:p.id,species:'lion',mode:'heavy',control:'play',seconds:60,hits:45,attempts:45}));}
const item=domain.catalog.find(it=>it.id==='delivery-glove-oxblood');
assert.ok(store.gameAction({type:'buy',itemId:item.id}).ok);assert.ok(store.gameAction({type:'equip',slot:item.slot,itemId:item.id}).ok);
fs.writeFileSync(path.join(__dirname,'fixtures/2.00-stockroom-save.json'),store.export());
console.log({item:item.id,wallet:store.wallet().coins,awarded:earn.pay,completed:store.game().adventure.missions.clean_gym.plays});
