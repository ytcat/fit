const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('../free-walk-city/serve.cjs');
const { Delivery } = require('../../adventure/story/gym-delivery-core.js');
const seed = 481024;
function knownPairs() {
  const probe = new Delivery(seed), out = new Map();
  for(let i=0;i<48;i+=2){
    probe.tap(i);const ready=probe.tap(i+1);
    for(const b of probe.view().boxes.filter(x=>x.state==='open')) {
      const ids=out.get(b.item.id)||[]; ids.push(b.id);out.set(b.item.id,ids);
    }
    probe.resolve(ready.token);
  }
  return [...out.values()];
}
(async () => {
  const server=await serve(), browser=await chromium.launch({args:['--no-sandbox']});
  try {
    const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(value => {
      localStorage.setItem('shadowbox-language','en');localStorage.setItem('gotr.adv.nointro','1');
      const rng=Crypto.prototype.getRandomValues;
      Crypto.prototype.getRandomValues=function(array){
        if(array instanceof Uint32Array&&array.length===1&&new Error().stack.includes('gym-delivery.js')){array[0]=value;return array;}
        return rng.call(this,array);
      };
    },seed);
    await page.goto('http://localhost:'+server.address().port);
    const welcome=page.locator('dialog.career-welcome[open]');
    await welcome.locator('input[name=player]').fill('Delivery QA',{timeout:180000});
    await welcome.locator('button[type=submit]').tap();
    await page.locator('dialog.first-menu[open]').getByRole('button',{name:'Adventure',exact:true}).tap();
    await page.waitForFunction(()=>window.ringfighterGame?.store?.game()&&window.AdventureOldTown&&window.GymDelivery);
    const results=await page.evaluate(()=>{
      const g=ringfighterGame,ctx={store:g.store,startTraining:g.startTraining,startFight:g.startFight,change:a=>g.store.gameAction(a).ok};
      const seed=[['dream_arrival'],['dream_gym_talk'],['first_brick','lost']].map(([step,outcome])=>g.store.gameAction({type:'adventure',adventure:'story',step,outcome}).ok);
      return [seed,AdventureOldTown.before(ctx,'clean_gym',{walked:true}),GameDomain.wallet(g.store.game()).coins];
    });
    assert.deepEqual(results.slice(0,2),[[true,true,true],true]);
    await page.locator('#sfBeat .sf-beat-main').tap();
    const dialog=page.locator('dialog.gym-delivery[open]'), cartons=dialog.locator('button.gym-delivery-carton');
    await dialog.waitFor();
    await cartons.nth(0).waitFor();
    assert.equal(await cartons.count(),48);
    for(let i=0;i<48;i++){
      const b=await cartons.nth(i).boundingBox(); assert.ok(b.width>=42&&b.height>=42&&b.y>=0&&b.y+b.height<=852,'carton fits touch viewport: '+i);
    }
    const capture=async n => {if(process.argv[2])await page.screenshot({path:path.join(process.argv[2],n)});};
    await capture('delivery-start-393.png');
    const pairs=knownPairs(), a=pairs[0][0], b=pairs[1][0]; 
    await cartons.nth(a).tap(); await cartons.nth(b).tap();
    await page.waitForFunction(([a,b])=>[a,b].every(i=>document.querySelector('[data-carton="'+i+'"]')?.getAttribute('aria-pressed')==='false'),[a,b]);
    assert.equal(await dialog.locator('.gym-delivery-count').textContent(),'0 / 24');
    for(const [index,[x,y]] of pairs.entries()){
      await cartons.nth(x).tap();await cartons.nth(y).tap();
      await page.waitForFunction(n=>document.querySelector('.gym-delivery-count')?.textContent===n+' / 24',index+1,{timeout:10000});
      if(index===10)await capture('delivery-mid-393.png');
    }
    await dialog.getByRole('button',{name:'Continue',exact:true}).waitFor();
    assert.equal(await dialog.locator('button.gym-delivery-carton:visible').count(),0);
    assert.equal(await page.evaluate(()=>GameDomain.wallet(ringfighterGame.store.game()).coins),results[2]+15);
    assert.equal(await page.evaluate(()=>ringfighterGame.store.game().ledger.filter(t=>t.rule==='job-pay-v1').length),1);
    await capture('delivery-finish-393.png');
    await dialog.getByRole('button',{name:'Continue',exact:true}).tap();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>StoryFlow.state(ringfighterGame.store.game(),1).current.id),'night_shadow');
    assert.deepEqual(errors,[]);
    console.log('PASS browser: real 393×852 adventure touch, 48 visible cartons, mismatch, 24 shelf pairs, one wage and next story beat');
  } finally {await browser.close(); server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
