'use strict';
/* One focused 393x852 run through the real phone menu and Adventure Continue.
   Each representative starts on a real sidewalk and traverses the crossing by
   the same simulated stick, physics, terrain and traffic used by the app. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
const out=path.resolve(process.argv[2]||'qa/free-walk-city/out-sidewalks');
fs.mkdirSync(out,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const server=await serve();
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,
      args:['--no-sandbox','--enable-unsafe-swiftshader']});
    const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,hasTouch:true,isMobile:true});
    const seed=new Map(), store=new CareerStore({getItem:k=>seed.get(k)??null,setItem:(k,v)=>seed.set(k,String(v)),removeItem:k=>seed.delete(k)});
    await store.withWrite(()=>store.create('Disposable sidewalk QA'));
    assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('crash',()=>errors.push('Phone renderer crashed'));
    await page.addInitScript(({key,value})=>{
      Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
      if(!localStorage.getItem(key))localStorage.setItem(key,value);
      localStorage.setItem('shadowbox-language','en');
    },{key:store.key,value:seed.get(store.key)});
    await page.goto('http://127.0.0.1:'+server.address().port+'/?citySidewalksQA=1',{waitUntil:'domcontentloaded',timeout:80000});
    await page.locator('.first-menu [data-entry=adventure]').tap({timeout:80000});
    await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:80000});
    await page.waitForFunction(()=>window.FreeWalk?.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:190000});
    const health=await page.evaluate(()=>{
      const town=FreeWalk.qa.town,S=town.S,G=town.grid, L=town.map.layout;
      const lerp=(u,v,t)=>u+(v-u)*t, inM=p=>({x:p[0]*S,z:p[1]*S});
      const transfer=(u,v,t)=>({x:lerp(u.x,v.x,t),z:lerp(u.z,v.z,t)});
      const valid=(u,v,l=0)=>{
        const len=Math.hypot(v.x-u.x,v.z-u.z),n=Math.ceil(len/.20);
        let bad=0,minY=Infinity,maxY=-Infinity;
        const dx=(v.x-u.x)/len,dz=(v.z-u.z)/len;
        for(let i=0;i<=n;i++){
          const q=transfer(u,v,i/n);
          if(!G.allowed(q.x-dz*l,q.z+dx*l))bad++;
          let y=G.height(q.x-dz*l,q.z+dx*l);
          minY=Math.min(minY,y);maxY=Math.max(maxY,y);
        }
        return {len,bad,minY,maxY};
      };
      const choices={},centers=[];
      const crossList=L.sidewalkCrossings||[];
      for(const [i,c] of crossList.entries()){
        const a=inM(c.ends[0].walk),b=inM(c.ends[1].walk),n=valid(a,b),people=valid(a,b,.35).bad+valid(a,b,-.35).bad;
        centers.push({i,n,people,districts:c.ends.map(e=>e.district),at:c.center});
        if(!c.marked||n.bad||people||n.maxY>1.423||n.minY<1.15)continue;
        for(let end=0;end<2;end++){
          const e=c.ends[end],u=end?b:a,v=end?a:b,district=e.district;
          const len=Math.hypot(v.x-u.x,v.z-u.z),dx=(v.x-u.x)/len,dz=(v.z-u.z)/len;
          const block= L.blocks.find(x=>x.district===district&&Math.hypot(x.x-e.walk[0],x.z-e.walk[1])<Math.max(x.w,x.d));
          const score=(block?.kind==='park'||block?.kind==='square'?2:0)+Math.min(e.toe&&Math.hypot(e.toe[0]-e.edge[0],e.toe[1]-e.edge[1]),.8);
          const yaw=Math.atan2(-dx,-dz);
          const view= [{x:u.x-dx*.25,z:u.z-dz*.25},{x:u.x,z:u.z}].find(q=>G.allowed(q.x,q.z));
          if(!view)continue;
          if(!choices[district]||choices[district].score<score)choices[district]={i,u,v,view,yaw,score,...n};
        }
      }
      return {crosses:crossList.length,marked:crossList.filter(c=>c.marked).length,unblocked:centers.filter(c=>!c.n.bad&&!c.people).length,
        blockers:centers.filter(c=>c.n.bad||c.people),choices,
        targets:Object.fromEntries(Object.entries(town.targets).map(([id,p])=>[id,G.allowed(p.x,p.z)]))};
    });
    assert.ok(health.crosses>=90);
    assert.ok(health.marked>=60&&health.unblocked>=health.marked,`Most true street-level crossings must be clear at both sides: ${JSON.stringify(health)}`);
    for(const district of ['oldtown','downtown','market','park','neon'])assert.ok(health.choices[district],district+' has a swipe-width direct crossing');
    assert.ok(Object.values(health.targets).every(Boolean),'existing city targets are walkable');
    const shot=async name=>{await sleep(650);await page.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:90});};
    const traversed=[];
    for(const district of ['oldtown','downtown','market','park','neon']){
      const data=health.choices[district];
      const stood=await page.evaluate(q=>{FreeWalk.qa.yaw=q.yaw;return FreeWalk.qa.teleport(q.view.x,q.view.z);},data);
      assert.equal(stood,true);
      await shot('393x852-'+district+'-ramp');
      const crossing=await page.evaluate(q=>{
        const G=FreeWalk.qa.town.grid,len=Math.hypot(q.v.x-q.u.x,q.v.z-q.u.z);
        const get=()=>FreeWalk.snapshot().s,initial=get(),sample=[G.height(initial.x,initial.z)];
        for(let k=0;k<120;k++){
          const s=get(),dx=q.v.x-s.x,dz=q.v.z-s.z,d=Math.hypot(dx,dz);
          if(d<.48)break;
          const yaw=FreeWalk.snapshot().yaw;
          FreeWalk.qa.walk((dx*Math.cos(yaw)-dz*Math.sin(yaw))/d,(-dx*Math.sin(yaw)-dz*Math.cos(yaw))/d,.092);
          const a=get();sample.push(G.height(a.x,a.z));
        }
        const end=get();
        return {len,mapDistance:Math.hypot(end.x-initial.x,end.z-initial.z),
          left:Math.hypot(end.x-q.v.x,end.z-q.v.z),min:Math.min(...sample),max:Math.max(...sample),gaitSamples:sample.length};
      },data);
      assert.ok(crossing.left<.52&&crossing.mapDistance>5.7,district+' real walk did not get to opposite sidewalk '+JSON.stringify(crossing));
      assert.ok(crossing.min<1.22&&crossing.max>1.33,district+' walks from elevated sidewalk down to street and back');
      traversed.push({district,...crossing});
      console.log(district,crossing);
    }
    const extras={
      suburb:[86.8,-167,.7],
      quay:[-10,154.6,-Math.PI/2],
      seafront:[246,97,-Math.PI/2],
      fair:[258,6,0],
    };
    const rendered={};
    for(const [id,[x,z,yaw]] of Object.entries(extras)){
      rendered[id]=await page.evaluate(({x,z,yaw})=>{
        const c=FreeWalk.qa.town.grid.nearest(x,z,5);
        if(!c||Math.hypot(c.x-x,c.z-z)>5)return null;
        FreeWalk.qa.yaw=yaw;
        return FreeWalk.qa.teleport(c.x,c.z)?c:null;
      },{x,z,yaw});
      assert.ok(rendered[id],id+' sample point is connected');
      await shot('393x852-'+id+'-paving');
    }
    assert.deepEqual(errors,[]);
    const report={viewport:[393,852],...health,traversed,rendered,errors};
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
    console.log('PASS real Adventure Continue, five game crosswalk journeys, all original navigation targets');
  }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
