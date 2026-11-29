const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {CareerStore}=require('../career-progress.js'), D=require('../game-domain.js'), A=require('../game-accessories.js');
const C=require('../adventure/story/gym-delivery-core.js'), Shop=require('../game-shell.js');
const live=global.APP_VERSION={channel:'live'};
try {
  const products=A.catalog.filter(c=>c.delivery);
  assert.equal(products.length,12);
  assert.deepEqual(products.map(c=>c.delivery),C.ITEMS.filter(c=>['belt','wrap','headguard'].includes(c.family)));
  assert.equal(new Set(products.map(c=>c.id)).size,12);
  const memory=new Map(),disk={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)};
  const store=new CareerStore(disk),p=store.create('Delivery Collection');
  for(let i=0;i<20;i++)assert.ok(store.award({id:'prep-'+i,profileId:p.id,species:'lion',mode:'heavy',control:'play',seconds:60,hits:45,attempts:45}));
  for(const item of products){
    const file=path.join(__dirname,'../assets/shop',item.id+'.webp');
    assert.equal(fs.readFileSync(file).toString('ascii',8,12),'WEBP');
    for(const lang of ['en','he','ru'])assert.ok(item.names[lang]);
    const old=store.wallet();
    assert.equal(Shop.state(item,store.game(),old.coins,false),'price');
    assert.equal(store.gameAction(Shop.wear(item,store.game(),'lion')).ok,false,'must pay before equipping');
    assert.ok(store.gameAction(Shop.buy(item)).ok);
    assert.equal(store.wallet().coins,old.coins-item.price);
    assert.equal(store.wallet().xp,old.xp);
    assert.equal(store.gameAction(Shop.buy(item)).ok,false);
    assert.ok(store.gameAction(Shop.wear(item,store.game(),'lion')).ok);
    assert.deepEqual(store.game().accessories.equipped.filter(id=>A.catalog.find(x=>x.id===id).kind===item.kind),[item.id]);
    assert.equal(Shop.state(item,store.game(),D.wallet(store.game()).coins,false),'equipped');
  }
  const worn=D.catalog.filter(c=>c.delivery);
  assert.equal(worn.length,12);
  assert.deepEqual(worn.map(c=>c.delivery),C.ITEMS.filter(c=>['glove','boot','shorts'].includes(c.family)));
  for(let i=20;i<44;i++)assert.ok(store.award({id:'prep-'+i,profileId:p.id,species:'lion',mode:'heavy',control:'play',seconds:60,hits:45,attempts:45}));
  for(const item of worn){
    assert.equal(fs.readFileSync(path.join(__dirname,'../assets/shop',item.id+'.webp')).toString('ascii',8,12),'WEBP');
    const before=store.wallet().coins;
    assert.equal(store.gameAction(Shop.wear(item,store.game(),'lion')).ok,false);
    assert.ok(store.gameAction(Shop.buy(item)).ok);
    assert.equal(store.wallet().coins,before-item.price);
    assert.equal(store.gameAction(Shop.buy(item)).ok,false);
    assert.ok(store.gameAction(Shop.wear(item,store.game(),'lion')).ok);
    assert.equal(store.game().equipment[item.slot],item.id);
  }
  const again=new CareerStore(disk);
  assert.equal(again.game().accessories.owned.length,12);
  assert.equal(again.game().inventory.length,16);
  assert.equal(again.game().equipment.shorts,'delivery-shorts-sand');
  assert.deepEqual(again.game().accessories.equipped,['delivery-belt-sand','delivery-wrap-sand','delivery-headguard-sand']);
  assert.equal(again.game().ledger.filter(x=>x.rule==='cosmetic-accessory-v1').length,12);
  console.log('Delivery Shop: twenty-four shared 3D products, real coin payments, atomic purchase, wear, exclusivity and reload pass');
}finally{if(global.APP_VERSION===live)delete global.APP_VERSION;}
