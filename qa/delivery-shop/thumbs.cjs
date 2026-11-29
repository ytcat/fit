/* Build reproducible product images from the exact carton gear model, not a separate illustration. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const { serve, root } = require('../free-walk-city/serve.cjs');
(async () => {
  const families = process.argv.slice(2);
  assert.ok(families.length,'pass the implemented families, e.g. belt');
  const server=await serve(), browser=await chromium.launch({args:['--no-sandbox']});
  try {
    const page=await browser.newPage();
    const base='http://localhost:'+server.address().port;
    await page.route(base+'/qa-product-stage',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8><title>Product stage</title>'}));
    await page.goto(base+'/qa-product-stage');
    for(const source of ['/assets/vendor/three.min.js','/adventure/story/gym-delivery-core.js','/adventure/story/gym-delivery-art.js'])await page.addScriptTag({url:base+source});
    const images=await page.evaluate(families=>{
      const art=GymDeliveryArt.kit(THREE), renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(160,160);renderer.setPixelRatio(1);renderer.outputEncoding=THREE.sRGBEncoding;
      const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(34,1,.05,10);
      const light=new THREE.DirectionalLight(0xfff1de,1.4);light.position.set(-1,3,2);
      scene.add(light,new THREE.HemisphereLight(0xf4eee7,0x392d35,.82));
      try{
        return GymDeliveryCore.ITEMS.filter(i=>families.includes(i.family)).map(item=>{
          const pair=new THREE.Group();
          for(const [i,x] of [-.17,.17].entries()) {
            const gear=art.gear(item,i);gear.position.x=x;gear.rotation.y=(i?1:-1)*.105;pair.add(gear);
          }
          const size=new THREE.Box3().setFromObject(pair);
          pair.position.sub(size.getCenter(new THREE.Vector3()));
          camera.position.set(.22,1.31,.95);camera.lookAt(0,0,0);scene.add(pair);renderer.render(scene,camera);scene.remove(pair);
          return [GymDeliveryCore.product(item).id,renderer.domElement.toDataURL('image/webp',.9).split(',')[1]];
        });
      }finally{renderer.dispose();art.dispose();}
    },families);
    assert.ok(images.length>=4);
    assert.equal(new Set(images.map(x=>x[1])).size,images.length,'every thumbnail depicts a distinct model design');
    for(const [id,b64] of images)fs.writeFileSync(path.join(root,'assets/shop',id+'.webp'),Buffer.from(b64,'base64'));
    console.log('Rendered '+images.length+' carton model product thumbnails');
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
