'use strict';
/* Matched exact-binary phone views, using the actual production Town.
 * --native separately enters the real Adventure flow by physical menu taps. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
const file='adventure/gloryland-map.js', base=process.env.BUMPER_BASE||'cef18e53a23eacf8147b1db13b60540a87d16ef5';
const target=path.resolve(process.argv[2]||'qa/free-walk-city/out-bumper'),native=process.argv.includes('--native');
const before=execFileSync('git',['show',`${base}:${file}`],{encoding:'utf8'});
fs.mkdirSync(target,{recursive:true});
const scripts=['assets/vendor/three.min.js',file,'adventure/story/story-sets.js','adventure/free-walk/free-walk-core.js',
  'adventure/free-walk/free-walk-look.js','adventure/free-walk/free-walk-sets.js','adventure/free-walk/free-walk-town.js'];
(async()=>{
  const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,
    args:['--no-sandbox','--enable-unsafe-swiftshader']});
  try{
    if(native){
      const errors=[],p=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,hasTouch:true,isMobile:true,serviceWorkers:'block'});
      p.on('pageerror',e=>errors.push(e.message));
      const src=new Map(),store=new CareerStore({getItem:k=>src.get(k)??null,setItem:(k,v)=>src.set(k,String(v)),removeItem:k=>src.delete(k)});
      await store.withWrite(()=>store.create('Disposable Bumper QA'));
      assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
      await p.addInitScript(({key,value})=>{
        Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
        localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');
      },{key:store.key,value:src.get(store.key)});
      await p.goto('http://127.0.0.1:'+server.address().port+'/?bumperQA=1',{waitUntil:'domcontentloaded',timeout:80000});
      await p.locator('.first-menu [data-entry=adventure]').tap({timeout:80000});
      await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:80000});
      console.log('A real Adventure and Continue tap accepted');
      await p.waitForFunction(()=>window.FreeWalk?.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:75000});
      const result=await p.evaluate(()=>{
        const town=FreeWalk.qa.town,S=town.S,p={x:83.85*S,z:2.52*S};
        if(!FreeWalk.qa.teleport(p.x,p.z))return null;
        const finish={x:80.21*S,z:1.65*S};
        const d=Math.hypot(p.x-finish.x,p.z-finish.z);
        const yaw=Math.atan2(p.x-finish.x,p.z-finish.z);
        FreeWalk.qa.yaw=yaw;
        for(let i=0;i<125;i++){
          const s=FreeWalk.snapshot().s,l=Math.hypot(s.x-finish.x,s.z-finish.z);
          if(l<.6)break;
          const y=FreeWalk.snapshot().yaw,dx=finish.x-s.x,dz=finish.z-s.z;
          FreeWalk.qa.walk((dx*Math.cos(y)-dz*Math.sin(y))/l,(-dx*Math.sin(y)-dz*Math.cos(y))/l,.10);
        }
        FreeWalk.qa.yaw=.20;
        const s=FreeWalk.snapshot().s;
        return {initial:d,left:Math.hypot(s.x-finish.x,s.z-finish.z),surface:town.grid.height(s.x,s.z),touch:navigator.maxTouchPoints};
      });
      assert.ok(result?.touch&&result?.left<.64,JSON.stringify(result));
      assert.deepEqual(errors,[]);
      await p.waitForTimeout(600);
      await p.screenshot({path:path.join(target,'native-adventure-393x852.jpg'),type:'jpeg',quality:90});
      fs.writeFileSync(path.join(target,'native.json'),JSON.stringify(result,null,2));
      console.log('PASS actual phone Adventure with public walk to the rebuilt pavilion',JSON.stringify(result));
      return;
    }
    const out={};
    for(const [variant,time] of [['before','day'],['after','day'],['before','night'],['after','night']]){
      const errors=[],p=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,hasTouch:true,isMobile:true,serviceWorkers:'block'});
      p.on('pageerror',e=>errors.push(e.message));
      await p.route('**/__qa-bumper',r=>r.fulfill({contentType:'text/html',body:
        '<meta name="viewport" content="width=device-width,initial-scale=1"><style>*{margin:0}canvas{display:block}</style>'+
        scripts.map(src=>'<script src="/'+src+'"></script>').join('')}));
      if(variant==='before')await p.route('**/'+file+'*',r=>r.fulfill({body:before,contentType:'text/javascript'}));
      await p.goto('http://127.0.0.1:'+server.address().port+'/__qa-bumper',{waitUntil:'load'});
      out[variant+'-'+time]=await p.evaluate(time=>{
        const T=THREE, renderer=new T.WebGLRenderer({antialias:false,powerPreference:'low-power'});
        renderer.outputEncoding=T.sRGBEncoding;
        renderer.shadowMap.enabled=false;
        renderer.setSize(innerWidth,innerHeight);
        document.body.appendChild(renderer.domElement);
        const town=window.BumperTown=FreeWalkTown.build({renderer,time,quality:'low',lang:'en',defer:true,continuousTraffic:false});
        renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);
        window.BumperRenderer=renderer;
        const q=town.map.layout.fairAttractions.find(o=>o.id==='bumper-cars');
        const g=town.grid,S=town.S;
        const steps=q.path.flatMap(([x,z],i)=>i?Array.from({length:25},(_,k)=>{const a=q.path[i-1],f=k/24;return [S*(a[0]+(x-a[0])*f),S*(a[1]+(z-a[1])*f)];}):[]);
        const bakedTop=g.top(78.5*S,-1.3*S);
        const fixed=[];
        town.scene.updateMatrixWorld(true);
        town.scene.traverse(o=>{if(o.isMesh&&/^(solid|Midnight Fair bumper pavilion deck and safety fence)$/.test(o.name))fixed.push(o);});
        const ray=new T.Raycaster(new T.Vector3(78.5*S,2,-1.3*S),new T.Vector3(0,-1,0),0,1.1);
        const deck=ray.intersectObjects(fixed,false)[0]?.point.y;
        return {view:[innerWidth,innerHeight],geometry:town.map.stats(),deck,bakedTop,ingress:steps.every(([x,z])=>g.allowed(x,z)),
          noAccess:!g.allowed(80.2*S,.56*S),playability:q.playability};
      },time);
      assert.ok(out[variant+'-'+time].ingress);
      const views=variant==='after'?['arrival','cars']:['arrival','cars'];
      if(variant==='after'&&time==='night')views.push('move1','move2','wide');
      for(const name of views){
        const stats=await p.evaluate(name=>{
          const T=THREE,town=BumperTown,renderer=BumperRenderer,S=town.S,b=town.map.layout.landY*S;
          const c=new T.PerspectiveCamera(name==='wide'?61:54,innerWidth/innerHeight,.08,140);
          if(name==='arrival'){c.position.set(84.56*S,b+2.21,8.00*S);c.lookAt(78.81*S,b+2.36,-.58*S);}
          else if(name==='wide'){c.position.set(86.55*S,b+4.8,7.75*S);c.lookAt(78.5*S,b+2.4,-.45*S);}
          else{c.position.set(80.10*S,b+3.45,2.08*S);c.lookAt(78.57*S,b+.75,-.56*S);}
          const seconds=name==='move1'?4:name==='move2'?5:0;
          for(let i=0;i<=seconds*60;i++)town.map.update(1/60,c,renderer);
          renderer.render(town.scene,c);
          const o=town.scene.getObjectByName('Midnight Fair bumper car colored shells');
          return {render:{...renderer.info.render},cars:o?Array.from({length:o.count},(_,i)=>[
            ...o.instanceMatrix.array.slice(i*16+12,i*16+15)
          ]):null};
        },name);
        assert.ok(stats.render.calls>1);
        out[variant+'-'+time][name]=stats;
        await p.screenshot({path:path.join(target,[variant,time,name,'393x852'].join('-')+'.jpg'),type:'jpeg',quality:91});
      }
      assert.deepEqual(errors,[]);
      await p.close();
    }
    for(const tone of ['day','night']){
      assert.equal(out['after-'+tone].playability,'decorative');
      assert.ok(out['after-'+tone].noAccess);
      assert.ok(out['after-'+tone].deck-out['before-'+tone].deck>.2,JSON.stringify([out['before-'+tone].deck,out['after-'+tone].deck]));
      assert.ok(Math.abs(out['after-'+tone].bakedTop-out['after-'+tone].deck)<.04,'overhead must not replace walk deck collision');
    }
    assert.notDeepEqual(out['after-night'].cars.cars,out['after-night'].move2.cars,'game animation actually moves at night');
    fs.writeFileSync(path.join(target,'matched-town.json'),JSON.stringify(out,null,2)+'\n');
    console.log('PASS rendered exact before/after Town scene, two times, ride motion and full public approach');
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
