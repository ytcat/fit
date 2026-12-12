const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs');
const { chromium } = require('playwright');
const { serve } = require('../free-walk-city/serve.cjs');
const { Delivery } = require('../../adventure/story/gym-delivery-core.js');
const seed = 481024;
function knownPairs() {
  const probe = new Delivery(seed), out = new Map();
  for(let i=0;i<24;i+=2){
    probe.tap(i);const ready=probe.tap(i+1);
    for(const b of probe.view().boxes.filter(x=>x.state==='open')) {
      const ids=out.get(b.item.id)||[]; ids.push(b.id);out.set(b.item.id,ids);
    }
    probe.resolve(ready.token);
  }
  return [...out.values()];
}
(async () => {
  const server=await serve(), browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(value => {
      localStorage.setItem('shadowbox-language','en');localStorage.setItem('gotr.adv.nointro','1');
      const rng=Crypto.prototype.getRandomValues;
      Crypto.prototype.getRandomValues=function(array){
        if(array instanceof Uint32Array&&array.length===1&&new Error().stack.includes('gym-delivery.js')){array[0]=value;return array;}
        return rng.call(this,array);
      };
    },seed);
    await page.goto('http://localhost:'+server.address().port,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForSelector('dialog.career-welcome[open],dialog.first-menu[open]',{timeout:120000});
    const welcome=page.locator('dialog.career-welcome[open]');
    if(await welcome.count()){await welcome.locator('input[name=player]').fill('Stockroom QA');await welcome.locator('button[type=submit]').tap();}

    await page.waitForFunction(()=>window.ringfighterGame?.store?.game()&&window.AdventureOldTown&&window.GymDelivery);
    const results=await page.evaluate(async()=>{
      const g=ringfighterGame;localStorage.setItem('gotr.adv.intro.'+g.store.current().id,'1');
      const seed=[];
      for(const [step,outcome] of [['dream_arrival'],['dream_gym_talk'],['first_brick','lost']]){
        seed.push((await g.store.actionAsync({type:'adventure',adventure:'story',step,outcome})).ok);
      }
      return [seed,StoryFlow.state(g.store.game(),1).current.id,GameDomain.wallet(g.store.game()).coins];
    });
    assert.deepEqual(results.slice(0,2),[[true,true,true],'clean_gym']);
    // Restore the ordinary Chapter 1 story-card route on this disposable save.
    // Bare Continue now intentionally resumes the saved city instead.
    await page.evaluate(()=>history.replaceState(null,'','#chapter1-story'));
    await page.locator('dialog.first-menu[open] [data-entry=adventure]').tap({timeout:90000});
    await page.locator('dialog.first-menu[open] [data-adventure-action=continue]').tap({timeout:90000});
    const quest=page.locator('.sf-quest').filter({hasText:'Sort the gym delivery'});
    await quest.locator('.sf-primary').tap({timeout:60000});
    await page.evaluate(()=>{
      const old=GymDeliveryArt.kit,Renderer=THREE.WebGLRenderer;
      window.stockReview={ids:[],bad:[],frames:[],cartons:[],flapPath:[]};THREE.WebGLRenderer=class extends Renderer{
        constructor(...args){super(...args);const original=this.render;
          this.render=(s,c)=>{const out=original.call(this,s,c);if(s.children.length>20)stockReview.frames.push([this.info.render.calls,this.info.render.triangles]);return out;};}
      };
      GymDeliveryArt.kit=function(T){const kit=old(T),gear=kit.gear,carton=kit.carton;kit.carton=i=>{const part=carton(i);stockReview.cartons[i]=part;const fold=part.flaps.fold;part.flaps.fold=p=>{
        fold(p);if(p>0&&p<.6)stockReview.flapPath.push(part.flaps.mains.map(([m])=>m.rotation.z).concat(part.flaps.ends.map(([m])=>m.rotation.x)));
      };return part;};kit.gear=function(it,side){const obj=gear(it,side);stockReview.ids.push(it.id);if(!obj.userData.shop)stockReview.bad.push(it.id);return obj;};return kit;};

    });
    // Keep the unrelated map static on software WebGL, then use normal motion in the delivery itself.
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('#sfBeat .sf-beat-main').tap();
    const dialog=page.locator('dialog.gym-delivery[open]'), cartons=dialog.locator('button.gym-delivery-carton');
    await dialog.waitFor();
    await cartons.nth(0).waitFor();
    assert.equal(await cartons.count(),24);
    for(let i=0;i<24;i++){
      const b=await cartons.nth(i).boundingBox(); assert.ok(b.width>=42&&b.height>=42&&b.y>=0&&b.y+b.height<=852,'carton fits touch viewport: '+i);
    }
    const capture=async n => {if(process.argv[2])await page.screenshot({path:path.join(process.argv[2],n)});};
    await capture('delivery-start-393.png');
    const handler=dialog.locator('.gym-delivery-handler');
    const checkIdle=async width=>{
      await page.emulateMedia({reducedMotion:'no-preference'});
      const frame=async(ms,name)=>{
        const observed=await handler.evaluate((el,t)=>{
          const a=el.getAnimations()[0];a.pause();a.currentTime=t;
          const r=el.getBoundingClientRect(),css=getComputedStyle(el);
          const floor=r.y+r.height*224/256;
          return {offset:css.backgroundPositionX,bounds:{x:r.x,y:r.y,w:r.width,h:r.height},floor};
        },ms);
        await capture('lion-'+name+'-'+width+'.png');
        if(process.argv[2]){
          // The atlas has transparent gutters outside the visible viewport.
          // A locator screenshot auto-scrolls the page and moves the layout under test.
          const r=observed.bounds,v=page.viewportSize();
          const x=Math.max(0,Math.floor(r.x)),y=Math.max(0,Math.floor(r.y));
          const w=Math.min(v.width,Math.ceil(r.x+r.w))-x,h=Math.min(v.height,Math.ceil(r.y+r.h))-y;
          await page.screenshot({path:path.join(process.argv[2],'lion-'+name+'-detail-'+width+'.png'),clip:{x,y,width:w,height:h}});
        }
        return observed;
      };
      const upright=await frame(0,'upright'),peak=await frame(1650,'peak');
      assert.notEqual(upright.offset,peak.offset);
      assert.deepEqual(upright.bounds,peak.bounds,'stance must not slide with animation frames');
      // Sprite frame has transparent gutters; validate its actual opaque silhouette.
      const {x,y,w,h}=peak.bounds;
      assert.ok(h*230/256>108&&x+w*33/192>=0&&x+w*164/192<=width&&y+h*6/256>=0,JSON.stringify(peak.bounds));
      await page.emulateMedia({reducedMotion:'reduce'});
    };
    await checkIdle(393);
    await page.setViewportSize({width:375,height:667});await page.waitForTimeout(180);
    assert.ok(await cartons.evaluateAll(nodes=>nodes.every(n=>{const r=n.getBoundingClientRect();return r.width>=42 && r.height>=42 && r.left>=-1&& r.right<=innerWidth+1&&r.bottom<=innerHeight && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===n;})),'compact phone: all targets fit and hit the right box');
    await capture('delivery-start-375.png');
    await checkIdle(375);
    await page.setViewportSize({width:393,height:852});await page.waitForTimeout(180);
    const pairs=knownPairs(),a=pairs[0][0],b=pairs[1][0];
    // Every projected touch target actually hits its corresponding carton, with all 24 on screen.
    assert.ok(await cartons.evaluateAll(nodes=>nodes.every(n=>{const b=n.getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===n;})));
    assert.ok(await dialog.locator('.gym-delivery-handler').evaluate(n=>{const r=n.getBoundingClientRect();return r.height>116&&getComputedStyle(n).backgroundImage.includes('lion-stocktake-cartons.webp');}));
    assert.ok(await page.evaluate(()=>!!LionCoach.gloveGeometry && GymDeliveryCore.ITEMS.length===24));

    const cartonProof=async(id,phase)=>{
      const proof=await page.evaluate(({id,phase})=>{
        const carton=stockReview.cartons[id],opened=phase==='open';
        if(carton.packing.visible!==opened)throw Error('Expected actual carton in state '+phase);
        const [left,right]=carton.flaps.mains.map(([mesh])=>mesh),[back,front]=carton.flaps.ends.map(([mesh])=>mesh);
        if(left.parent!==carton.group||right.parent!==carton.group||!(left.position.x<0&&right.position.x>0))throw Error('Major hinges must attach to opposite rims');
        if(opened&&(left.rotation.z<Math.PI/2||right.rotation.z>-Math.PI/2||front.rotation.x<Math.PI/2||back.rotation.x>-Math.PI/2))throw Error('Every flap must fold outward without covering the gift');
        if(!opened&&[left.rotation.z,right.rotation.z,back.rotation.x,front.rotation.x].some(Boolean))throw Error('Flaps did not reset');
        const {Vector3}=THREE;
        const insideEnds=(part,sign)=>new Vector3(sign*.2,0,0).applyEuler(part.rotation).add(part.position);
        if(opened&&(insideEnds(left,1).x>=left.position.x||insideEnds(right,-1).x<=right.position.x))throw Error('Part extends across the cavity instead of outwards');

        const news=carton.packing.getObjectByName('Crumpled newsprint'),P=news?.geometry.getAttribute('position');
        if(!P||!news.material.map||P.count!==600)throw Error('Missing folded printed antique paper');
        let low=Infinity,high=-Infinity;
        for(let k=0;k<P.count;k++){const y=P.getY(k);low=Math.min(low,y);high=Math.max(high,y);}
        if(high-low<.035)throw Error('Packing is flat');
        // Use an alternate QA camera on the exact runtime carton and same 3D item, not a hand-built mockup.
        const T=THREE,r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
        try{
          const g=carton.group.clone(true);
          g.position.set(0,0,0);g.rotation.set(0,0,0);g.scale.setScalar(1);
          const s=new T.Scene();s.background=new T.Color(0x554637);
          const light=new T.DirectionalLight(0xffe5bd,1.10);light.position.set(-3,8,2);
          s.add(g,light,new T.HemisphereLight(0xfff2dd,0x795541,.92));
          const c=new T.OrthographicCamera(-.78,.78,.65,-.65,.03,6);c.position.set(.65,2.3,1.5);c.lookAt(0,.22,-.15);
          r.outputEncoding=T.sRGBEncoding;r.setSize(528,440);r.render(s,c);
          return r.domElement.toDataURL('image/webp',.94).split(',')[1];
        }finally{r.dispose();r.forceContextLoss();}
      },{id,phase});
      if(process.argv[2])fs.writeFileSync(path.join(process.argv[2],'delivery-carton-'+phase+'.webp'),Buffer.from(proof,'base64'));
    };
    if(process.argv[2])await cartonProof(a,'closed');
    await cartons.nth(a).tap();await page.waitForTimeout(220);await capture('delivery-open-393.png');
    assert.ok(await dialog.locator('.gym-delivery-inspect').isVisible());
    await cartons.nth(b).tap();
    await page.waitForFunction(([a,b])=>[a,b].every(i=>document.querySelector('[data-carton="'+i+'"]')?.getAttribute('aria-pressed')==='false'),[a,b]);
    assert.equal(await dialog.locator('.gym-delivery-count').textContent(),'0 / 12');
    await page.waitForFunction(([a,b])=>[a,b].every(i=>{const c=stockReview.cartons[i];return !c.packing.visible&&c.flaps.mains.every(([p])=>p.rotation.z===0)&&c.flaps.ends.every(([p])=>!p.visible&&p.rotation.x===0);}),[a,b]);
    for(const [index,[x,y]] of pairs.entries()){
      await cartons.nth(x).tap();
      const id=await page.evaluate(()=>stockReview.ids.at(-1));
      if(process.argv[2]&&id.startsWith('glove-')&&!global.gloveProof){await page.waitForFunction(i=>stockReview.cartons[i].flaps.ends[1][0].rotation.x>Math.PI/2+.20,x);
        await capture('delivery-shop-glove-393.png');await cartonProof(x,'open');global.gloveProof=true;}
      await cartons.nth(y).tap();
      await page.waitForFunction(n=>document.querySelector('.gym-delivery-count')?.textContent===n+' / 12',index+1,{timeout:10000});
      if(index===5)await capture('delivery-mid-393.png');
    }
    await dialog.locator('.gym-delivery-status').filter({hasText:'All gear sorted.'}).waitFor();
    assert.equal(await dialog.getByRole('button',{name:'Continue',exact:true}).count(),0,'completed delivery cannot wait for Continue');
    assert.equal(await dialog.locator('button.gym-delivery-carton:visible').count(),0);
    assert.equal(await page.evaluate(()=>GameDomain.wallet(ringfighterGame.store.game()).coins),results[2]+15);
    assert.equal(await page.evaluate(()=>ringfighterGame.store.game().ledger.filter(t=>t.rule==='job-pay-v1').length),1);
    await capture('delivery-finish-393.png');
    await dialog.waitFor({state:'hidden'});
    await page.waitForFunction(()=>StoryScenes.playing==='dream_night_training',null,{timeout:60000});
    assert.equal(await page.locator('dialog.adv-dialog[open],#sfBeat').count(),0,'delivery flows directly into the actual night film, not the map or Next');
    assert.equal(await page.evaluate(()=>StoryFlow.state(ringfighterGame.store.game(),1).current.id),'night_shadow');
    assert.deepEqual(errors,[]);
    assert.ok(await page.evaluate(()=>stockReview.flapPath.some(([l,r,b,f])=>l>.12&&r<-.03&&Math.abs(l+r)>.05&&b===0&&f===0)),'normal motion: independent majors separate first, the tucked end flaps follow');
    const perf=await page.evaluate(()=>{const a=stockReview.frames;return{drawsAtStart:a[0],peakDraws:Math.max(...a.map(v=>v[0])),peakTris:Math.max(...a.map(v=>v[1])),frames:a.length};});
    console.log('Renderer counters, no physical-device FPS claim:',JSON.stringify(perf));
    const checked=await page.evaluate(()=>({families:[...new Set(stockReview.ids.map(v=>v.split('-')[0]))],bad:stockReview.bad}));
    assert.equal(checked.families.length,6);assert.deepEqual(checked.bad,[],'all rendered products used the actual Shop constructions');

    console.log('PASS browser: real 393×852 adventure touch, 24 visible cartons, mismatch, 12 shelf pairs, one wage and next story beat');
    if(process.env.GOTR_GYM_NIGHT_FROM_CARTONS==='1'){
      await require('./stockroom-to-bruno.cjs').check(page,errors);
    }
  } finally {await browser.close(); server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
