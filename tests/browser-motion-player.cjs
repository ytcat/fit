'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),out=process.env.MOTION_QA_DIR||'motion-qa-evidence';fs.mkdirSync(out,{recursive:true});
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const filename=path.resolve(root,'.'+rel);
  if(filename!==root&&!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable Codex Motion QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try {
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value)},{key:store.key,value:data.get(store.key)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});

  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await p.waitForFunction(version=>window.FlexMotion&&window.APP_VERSION?.number===version,version,{timeout:120000});
  // Render-only instrumentation: compare normal authoritative pose immediately before and during the exact rendered frame.
  await p.evaluate(()=>{
    const old=FlexMotion.arena;window.motionQA={frames:{},captures:{},integrity:0,restores:0,restoreFailures:0,opponentFailures:0};
    function snap(c){return Object.values(c.joints).flatMap(j=>[...j.position.toArray(),...j.quaternion.toArray()])}
    const gap=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
    FlexMotion.arena=(stage,render)=>{
      const v=stage?.fightView,c=v?.coaches?.lion,s=v?.specs?.lion,m=v?.match;
      if(stage?.mode!=='fight'||!c?.joints||!s||m?.phase!=='round')return old(stage,render);
      const before=snap(c),rival=v.coaches.rabbit,rivalBefore=snap(rival),r=old(stage,()=>{const d=gap(before,snap(c));const rows=motionQA.frames[s.move]??={n:0,delta:0,phases:[]};rows.n++;rows.delta=Math.max(rows.delta,d);if(d>1e-5&&rows.phases.length<24)rows.phases.push(s.phase);motionQA.integrity++;if(gap(rivalBefore,snap(rival))>1e-7)motionQA.opponentFailures++;const result=render();
      const expected=motionQA.expected;
      if(expected){
        const canvas=stage.engine.renderer.domElement, cap=motionQA.captures[expected]??={shots:[],recovered:false};
        const shot=label=>cap.shots.push({label,move:s.move,phase:s.phase,delta:d,time:m.time,opponentMove:v.specs.rabbit?.move,opponentAttack:!!v.specs.rabbit?.attack,opponentPhase:v.specs.rabbit?.phase,reaction:v.reaction('lion')?.amount||0,png:canvas.toDataURL('image/png')});
        const attack=s.move===expected||s.move==='rear_'+expected;
        if(attack){
          for(const threshold of [.10,.25,.40,.55,.70,.85]){
            const label='phase-'+Math.round(threshold*100);
            if(s.phase>=threshold&&s.phase<threshold+.16&&!cap.shots.some(x=>x.label===label)){shot(label);break;}
          }
        }else if(cap.shots.length&&s.move==='guard'&&!cap.recovered){shot('guard-return');cap.recovered=true;}
      }
      return result;});
      if(gap(before,snap(c))>1e-7||gap(rivalBefore,snap(rival))>1e-7)motionQA.restoreFailures++;else motionQA.restores++;
      return r;
    };
  });
  const tap=async selector=>p.locator(selector).first().tap({timeout:120000});
  const wait=async fn=>p.waitForFunction(fn,null,{timeout:180000});
  await tap('.first-menu[open] [data-entry=fight]');
  await tap('dialog.fight-dialog[open] [data-fight-preset=standalone180]');
  for(let i=0;i<42;i++){const d=await p.evaluate(()=>({phase:app.engine.arena?.fightView?.match?.phase,time:app.engine.arena?.fightView?.match?.time,mode:app.engine.targetMode,playing:app.engine.isPlaying,enabled:app.engine.player?.enabled,pad:window.fighterPad?.shown,dialogs:[...document.querySelectorAll('dialog[open]')].map(n=>n.innerText.slice(0,250)),renderer:app.engine.renderer?.info?.render}));console.log('PHASE',JSON.stringify(d));if(d.phase==='round'&&d.enabled&&d.pad)break;await p.waitForTimeout(10000);if(i===41)throw Error('unable to reach actual round');}
  console.log('NATIVE ROUND',await p.evaluate(()=>({actor:app.engine.player.actor(),phase:app.engine.arena.fightView.match.phase,time:app.engine.arena.fightView.match.time})));
  for(const control of ['jab','cross','hook','uppercut']){
   let passed=false;
   for(let attempt=1;attempt<=4&&!passed;attempt++){
    await p.waitForFunction(()=>{let v=app.engine.arena.fightView,m=v.match,f=m.fighters[app.engine.player.actor()];return m.phase==='round'&&!f.action?.attack&&m.playerQueue.length===0&&!v.specs?.rabbit?.attack&&(v.reaction('lion')?.amount||0)<.015},null,{timeout:120000});
    const old=await p.evaluate(control=>{motionQA.expected=control;return fighterPad.log.length},control);
    await tap('#fighterPad [data-pad='+control+']');
    await p.waitForFunction(({control,old})=>fighterPad.log.slice(old).some(r=>r.control===control&&r.ok),{control,old},{timeout:60000});
    await p.waitForFunction(control=>motionQA.captures[control]?.recovered,control,{timeout:180000});
    console.log('RENDERED TOUCH',control,JSON.stringify(await p.evaluate(()=>motionQA.frames)));
    const capture=await p.evaluate(control=>{const c=motionQA.captures[control];delete motionQA.captures[control];motionQA.expected=null;return c},control);
    const shots=capture.shots, stem=control+'-attempt-'+attempt;
    for(const [i,shot] of shots.entries()){
      assert(shot.png.startsWith('data:image/png;base64,'));const bytes=Buffer.from(shot.png.split(',')[1],'base64');assert(bytes.length>10000,'blank canvas');
      fs.writeFileSync(path.join(out,stem+'-'+String(i).padStart(2,'0')+'-'+shot.label+'.png'),bytes);delete shot.png;console.log('CAPTURE',stem,JSON.stringify(shot),bytes.length);
    }
    fs.writeFileSync(path.join(out,stem+'.json'),JSON.stringify(shots,null,2));
    const actual=shots.filter(x=>x.move===control||x.move==='rear_'+control);
    const learned=actual.filter(x=>x.delta>1e-5);
    // A real opponent strike can intentionally suppress the learned overlay. Keep every such
    // attempt as evidence; seek a genuinely uninterrupted attempt without changing fight state.
    passed=actual.length>=5 && learned.some(x=>x.phase<.3) && learned.some(x=>x.phase>=.4&&x.phase<.8) && learned.some(x=>x.phase>=.8) && shots.at(-1)?.label==='guard-return'&&shots.at(-1).delta>1e-5;
    console.log('SEQUENCE',stem,passed?'PASS':'INTERRUPTED/INCOMPLETE',JSON.stringify({samples:actual.length,learned:learned.length,guard:shots.at(-1)}));
    if(passed)fs.writeFileSync(path.join(out,control+'-verified-attempt.txt'),stem);
   }
   assert(passed,control+' no full learned sequence across 4 genuine attempts');
  }
  const report=await p.evaluate(()=>({qa:motionQA,log:fighterPad.log.slice(-16),time:app.engine.arena.fightView.match.time}));
  assert.equal(report.qa.restoreFailures,0);assert.equal(report.qa.opponentFailures,0);assert(report.qa.restores>0);assert.deepEqual(errors,[]);console.log('PASS EXACT NATIVE',JSON.stringify(report));
 } finally {await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
