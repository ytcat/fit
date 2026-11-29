/* Verify normal spawning from the player entry: no test hook injects a bus, road, driver or vehicle input. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
(async()=>{
  const server=await serve(),b=await chromium.launch({args:['--no-sandbox']});
  try{
    const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{if(location.protocol==='http:')localStorage.setItem('gotr.adv.nointro','1');});
    await p.goto('http://127.0.0.1:'+server.address().port+'/');
    const welcome=p.locator('dialog.career-welcome[open]');
    await welcome.locator('input[name=player]').fill('Normal City Bus QA',{timeout:90000});
    await welcome.locator('button[type=submit]').tap();
    await p.locator('dialog.first-menu[open] [data-entry=adventure]').tap();
    await p.locator('button.adv-chip.adv-walk').tap({timeout:60000});
    await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:180000});
    const current=await p.evaluate(()=>({st:CityAssets.status(),perf:FreeWalk.snapshot().perf,start:FreeWalk.snapshot().s,eligible:FreeWalk.qa.town.trafficRoads.edges.filter(e=>e.fleet.includes('bus')).length}));
    console.log('normal map',JSON.stringify(current));
    const dispatch=await p.evaluate(()=>{
      const t=FreeWalk.qa.town,C=FreeWalkCore;
      const roads=t.turnProbe.busLoops();
      const base=FreeWalk.snapshot().s,first=roads.map(r=>({...r,d:Math.hypot(r.anchor.x-base.x,r.anchor.z-base.z)})).sort((a,b)=>a.d-b.d)[0];
      if(!first)return {loops:0};
      if(!t.turnProbe.bus()){
        const p={x:first.anchor.x+first.anchor.rx*62,z:first.anchor.z+first.anchor.rz*62}, n=t.grid.nearest(p.x,p.z);
        if(n)FreeWalk.qa.teleport(n.x,n.z);
        FreeWalk.qa.walk(0,0,4);
      }
      return {loops:roads.length,first,at:FreeWalk.snapshot().s};
    });
    console.log('dispatch routes',JSON.stringify(dispatch));
    await p.waitForFunction(()=>!!FreeWalk.qa.town.turnProbe.bus()?.skin,null,{timeout:23000,polling:300});
    const proof=await p.evaluate(()=>{
      const t=FreeWalk.qa.town,Q=t.turnProbe,C=FreeWalkCore,g=t.trafficRoads;
      const at=Q.bus();
      if(!at)throw Error('no normal bus');
      const M=t.map.layout.marketFrame,S=t.S;
      const market=p=>{const dx=p.x/S-M.o[0],dz=p.z/S-M.o[1],u=dx*M.U[0]+dz*M.U[1],v=dx*M.Wv[0]+dz*M.Wv[1];return u> -1.5&&u<50.5&&Math.abs(v)<3.5;};
      const turns=at.loop.map((a,i)=>{const b=at.loop[(i+1)%at.loop.length],A=Q.curve({...a,kind:'bus'},b);
        if(!A)throw Error('unapproved bus turn');
        let intrusions=0,marketCorners=0;
        for(let j=0;j<=50;j++){
          const pose=C.junctionPose(A,A.len*j/50);
          if(!C.junctionInsideRoad(g,pose,a.e,b,{kind:'bus'}))intrusions++;
          marketCorners+=C.footprint(pose,{kind:'bus'},.09).filter(market).length;
        }
        return {from:a.e,to:b.e,length:A.len,intrusions,marketCorners};
      });
      const follow=(distance)=>{
        const b=Q.bus(),q=b.pose;
        for(const side of [1,-1]) {
          const n=t.grid.nearest(q.x+q.rx*distance*side,q.z+q.rz*distance*side);
          if(n&&Math.hypot(n.x-q.x,n.z-q.z)>distance-5&&FreeWalk.qa.teleport(n.x,n.z))return true;
        }
        return false;
      };
      const occurrences=[];
      for(let i=0;i<90;i++){
        if(i%8===0)follow(23);
        FreeWalk.qa.walk(0,0,.30);
        const bb=Q.bus();
        if(!bb)break;
        if(i%3===0||i===89)occurrences.push({e:bb.e,arc:bb.arc,speed:bb.speed,proof:bb.skin,population:bb.population});
      }
      follow(55);FreeWalk.qa.walk(0,0,.1);const far=Q.bus().skin;
      follow(20);FreeWalk.qa.walk(0,0,.1);const close=Q.bus().skin;
      return {start:at,turns,occurrences,far,close};
    });
    console.log('normal occupied route',JSON.stringify({start:proof.start,turns:proof.turns,seen:[...new Set(proof.occurrences.map(v=>v.e))],near:proof.close,far:proof.far}));
    assert.ok(proof.start.population>=8 && proof.start.population<=12);
    assert.ok(proof.turns.length>=4 && proof.turns.every(t=>!t.intrusions&&!t.marketCorners));
    assert.ok(proof.occurrences.some(v=>v.arc)&&new Set(proof.occurrences.map(v=>v.e)).size>=2);
    assert.ok(proof.far.far&&!proof.far.near&&!proof.far.occupied);
    assert.ok(proof.close.near&&!proof.close.far&&proof.close.occupied);
    assert.deepEqual(errors,[]);
    if(process.argv[2]){
      const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
      const shots=await p.evaluate(()=>{
        const t=FreeWalk.qa.town,T=THREE,root=t.scene.getObjectByName('Gloryland occupied city bus');
        const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
        r.setSize(393,852);r.outputEncoding=T.sRGBEncoding;r.toneMapping=T.ACESFilmicToneMapping;
        const cam=new T.PerspectiveCamera(43,393/852,.08,400);
        const views=[['runtime-front',[20,4.5,27],[0,1.45,0]],['runtime-driver',[10,2.25,2.5],[4.15,1.60,.67]],['runtime-passenger',[-2.2,2.2,5.6],[-1.45,1.70,.68]]];
        const actor=[root.children[2],root.children[3]],images={},visibility={};
        const gl=r.getContext(),capture=()=>{const c=new Uint8Array(393*852*4);gl.readPixels(0,0,393,852,gl.RGBA,gl.UNSIGNED_BYTE,c);return c;};
        root.updateMatrixWorld(true);
        for(const [i,[key,p,a]] of views.entries()){
          cam.position.copy(root.localToWorld(new T.Vector3(...p)));cam.lookAt(root.localToWorld(new T.Vector3(...a)));
          r.render(t.scene,cam);images[key]=r.domElement.toDataURL();
          if(i>0) {
            const A=capture();actor[i-1].visible=false;r.render(t.scene,cam);const B=capture();actor[i-1].visible=true;
            let changed=0;for(let j=0;j<A.length;j+=4)if(Math.abs(A[j]-B[j])+Math.abs(A[j+1]-B[j+1])+Math.abs(A[j+2]-B[j+2])>32)changed++;
            visibility[key]=changed;
          }
        }
        r.dispose();r.forceContextLoss();return {images,visibility};
      });
      for(const [name,data] of Object.entries(shots.images))fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data.split(',')[1],'base64'));
      fs.writeFileSync(path.join(out,'proof.json'),JSON.stringify({current,proof,errors,visibility:shots.visibility},null,2));
      assert.ok(shots.visibility['runtime-driver']>100&&shots.visibility['runtime-passenger']>100,JSON.stringify(shots.visibility));
    }
    console.log('PASS natural original occupied bus with safe circuit and both distance tiers');
  }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
