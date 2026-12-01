'use strict';
// Fallback QA for hosts where the complete arena preload and Town exceed the
// software renderer. Builds production Town/sets/grid, not the launcher/rig.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
const out=path.resolve(process.argv[2]||'qa/free-walk-city/out-sidewalks-town');
const time=process.argv[3]||'morning';
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const s=await serve();
  const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  try{
    const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true}),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const scripts=[
      'assets/vendor/three.min.js','adventure/gloryland-map.js','adventure/story/story-sets.js',
      'adventure/free-walk/free-walk-core.js','adventure/free-walk/free-walk-look.js',
      'adventure/free-walk/free-walk-sets.js','adventure/free-walk/free-walk-town.js',
    ];
    await p.route('**/__qa-sidewalks-town',r=>r.fulfill({contentType:'text/html',body:
      '<meta name="viewport" content="width=device-width,initial-scale=1"><style>*{margin:0}canvas{display:block}</style>'+
      scripts.map(src=>'<script src="/'+src+'"></script>').join('')}));
    await p.goto('http://127.0.0.1:'+s.address().port+'/__qa-sidewalks-town',{waitUntil:'load'});
    const report=await p.evaluate(time=>{
      const T=THREE;
      const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'low-power'});
      renderer.outputEncoding=T.sRGBEncoding;
      renderer.setSize(innerWidth,innerHeight);
      document.body.appendChild(renderer.domElement);
      const town=window.SidewalkTown=FreeWalkTown.build({renderer,time,quality:'low',lang:'en',defer:true,continuousTraffic:false});
      renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);town.viewRender=renderer;
      const G=town.grid,S=town.S,C=FreeWalkCore,layout=town.map.layout;
      const desired={
        downtown:[-29.62,17.16],oldtown:[62.4,-50.6],market:[28.2,-18.9],
        neon:[91.5,19.09],park:[35.5,1.9],seafront:[68.55,26],
      };
      const districts={},fails=[],paths={};
      const boxes=[];
      for(const {center,ends,marked} of layout.sidewalkCrossings){
        if(!marked)continue;
        const [a,b]=ends.map(e=>e.walk.map(v=>v*S));
        const d=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(a[0]-b[0],a[1]-b[1]),n=Math.ceil(d*35);
        const [vx,vz]=C.velocity(0,1,yaw,d*60/n);
        for(const sign of [-1,1]){
          const q=sign>0?a:b,r=sign>0?b:a, s={x:q[0],z:q[1],dist:0};
          const ys=[G.height(s.x,s.z)];
          for(let i=0;i<n;i++){G.move(s,vx*sign,vz*sign,1/60,()=>false,'straight');ys.push(G.height(s.x,s.z));}
          const left=Math.hypot(s.x-r[0],s.z-r[1]);
          if(left>.15||Math.min(...ys)>layout.landY*S+.020||Math.max(...ys)<layout.blockY*S-.027)
            fails.push({center,dir:sign,left,y:[Math.min(...ys),Math.max(...ys)]});
          if(sign>0)boxes.push({center,meters:s.dist,low:Math.min(...ys),high:Math.max(...ys)});
        }
        for(const e of ends){
          const name=e.district,d0=desired[name];
          districts[name]=(districts[name]||0)+1;
          if(!d0)continue;
          const rank=Math.hypot(center[0]-d0[0],center[1]-d0[1]);
          if(!paths[name]||rank<paths[name].rank)
            paths[name]={rank,center: center.map(v=>v*S),a,b,axis: [(b[0]-a[0])/d,(b[1]-a[1])/d],travel:d};
        }
      }
      const targets=Object.fromEntries(Object.entries(town.targets).map(([id,p])=>[id,G.allowed(p.x,p.z)]));
      return {tier:town.tier,time,ramps:layout.sidewalkCrossings.length*2,totalMarked:boxes.length,districts,
        walkedBothDirections:boxes.length*2,fails,paths,targets,view:[innerWidth,innerHeight],box:boxes};
    },time);
    fs.writeFileSync(path.join(out,time+'.json'),JSON.stringify(report,null,2)+'\n');
    assert.ok(report.totalMarked>=60,`not enough verified pedestrian crossings (${report.totalMarked})`);
    assert.ok(Object.values(report.targets).every(Boolean),'existing city targets stay walkable');
    assert.deepEqual(report.fails,[],'every painted crossing transfers by the actual straight-stick movement, including its curb rise');
    for(const name of ['downtown','oldtown','market','neon','park','quay','seafront','homes']){
      const stats=await p.evaluate(({name,info})=>{
        const T=THREE,town=window.SidewalkTown,cam=new T.PerspectiveCamera(51,innerWidth/innerHeight,.12,240);
        const x=info?.center?.[0],z=info?.center?.[1],a=info?.axis;
        if(a){
          const g=town.grid;
          const [dx,dz]=[[2.7,1.25],[3.0,-1.2],[2.3,0],[1.55,0]].map(([d,o])=>
            [x-a[0]*d-a[1]*o,z-a[1]*d+a[0]*o]).find(([X,Z])=>g.allowed(X,Z)&&g.top(X,Z)<1.51)||[x,z];
          const top=g.height(dx,dz);
          cam.position.set(dx,top+2.07,dz);
          cam.lookAt(x+a[0]*2.9,1.42,z+a[1]*2.9);
        }else if(name==='homes'){
          const h=town.map.layout.blocks.find(b=>b.frontPaths?.some(p=>p.side>0)).frontPaths.find(p=>p.side>0);
          const u=h.a[0]*town.S,z=h.a[1]*town.S;
          cam.position.set(u+1.28,3.35,z+3.4);cam.lookAt(h.b[0]*town.S,1.95,h.b[1]*town.S-.25);
        }else if(name==='seafront'){cam.position.set(244,3.2,96.0);cam.lookAt(268,1.65,100.0);}
        else {cam.position.set(-30,3.0,154.5);cam.lookAt(8,1.45,154.5);}
        town.viewRender.render(town.scene,cam);
        return {...town.viewRender.info.render};
      },{name,info:report.paths[name]});
      assert.ok(stats.calls>1&&stats.triangles>100);
      await p.screenshot({path:path.join(out,time+'-'+name+'-393x852.jpg'),type:'jpeg',quality:90});
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({time,marked:report.totalMarked,transfers:report.walkedBothDirections,districts:report.districts}));
  }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
