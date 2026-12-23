// Render each whole combination at real speed: node scripts/animation/render-combos.cjs OUT_DIR [combo ...]
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'../..'),out=path.resolve(process.argv[2]||'combo-videos'),only=process.argv.slice(3);
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json'};
const server=http.createServer((req,res)=>{const name=path.resolve(root,'.'+decodeURIComponent(req.url.split('?')[0]));
  if(!name.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
  try{const body=fs.readFileSync(name);res.setHeader('Content-Type',types[path.extname(name)]||'application/octet-stream');res.end(body);}catch{res.statusCode=404;res.end();}});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']}),page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto(`http://127.0.0.1:${server.address().port}/combos/review.html`);
    await page.evaluate(()=>window.ready);
    const list=await page.evaluate(()=>Object.entries(take.combos).map(([id,c])=>[id,c.frames.length,take.fps]));
    for(const [id,count,fps] of list){
      if(only.length&&!only.includes(id))continue;
      const dir=path.join(out,id);fs.mkdirSync(dir,{recursive:true});
      for(let i=0;i<count;i++){
        const url=await page.evaluate(([id,t])=>draw(id,t),[id,i/fps]);
        fs.writeFileSync(path.join(dir,String(i).padStart(3,'0')+'.png'),Buffer.from(url.split(',')[1],'base64'));
      }
      // Played three times, holding the first frame briefly so the start can be seen.
      const run=spawnSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',path.join(dir,'%03d.png'),
        '-vf',`tpad=start_mode=clone:start_duration=0.4,loop=loop=2:size=${count+Math.round(.4*fps)}:start=0,setpts=N/${fps}/TB`,'-r',String(fps),'-pix_fmt','yuv420p','-crf','20',path.join(out,id+'.mp4')],{stdio:'inherit'});
      if(run.status)throw Error('ffmpeg failed on '+id);
      console.log('rendered',id,count,'frames');
    }
    if(errors.length)throw Error(errors.join('; '));
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
