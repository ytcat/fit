'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
const root=path.resolve(__dirname,'../..');
const route='/__owner-menu-motion';
const source='<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/main-menu.css"><script src="/main-menu.js"></script></head><body><script>const modes={adventure:"Adventure",train:"Training",fight:"Fight"};window.app={lang:localStorage.lang||"en",engine:{career:{}},audio:{muted:true}};window.ringfighterGame={store:{current:()=>null}};window.CareerProgress={displayName:()=>"Guest"};window.GameModes={copy:{en:modes,he:modes,ru:modes}};window.GameMainMenu.show();</script></body></html>';
(async()=>{
  assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'assets/brand/menu-lion-owner.mp4'))).digest('hex'),'363bccbeb6188127e12c483d412e4237d652ea90495a5797d2a6e4bc3e9e14ef','unchanged original clip');
  const manifest=require('../../offline-manifest.json');
  assert.ok(manifest.urls.includes('./assets/brand/menu-lion-owner-poster.jpg'));
  const server=await serve();
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
    const visit=async({language='en',reduce=false,blockAuto=false,blockMedia=false,width=393,height=852}={})=>{
      const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:reduce?'reduce':'no-preference',serviceWorkers:'block'});
      await p.addInitScript(({language,blockAuto})=>{
        localStorage.lang=language;
        if(blockAuto){
          const play=HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play=function(){
            if(this.classList.contains('first-menu-motion')&&!navigator.userActivation.isActive)
              return Promise.reject(new DOMException('Test denied autoplay','NotAllowedError'));
            return play.call(this);
          };
        }
      },{language,blockAuto});
      await p.route('**'+route,r=>r.fulfill({contentType:'text/html',body:source.replace('localStorage.lang||"en"',JSON.stringify(language))}));
      if(blockMedia)await p.route('**/assets/brand/menu-lion-owner.{mp4,webm}',r=>r.abort());
      await p.goto('http://127.0.0.1:'+server.address().port+route);
      return p;
    };
    const asserts=async p=>{
      await p.waitForFunction(()=>{const v=document.querySelector('video');return v?.currentTime>.3&&!v.paused&&getComputedStyle(v).visibility==='visible';},null,{timeout:20000});
      const info=await p.locator('video').evaluate(v=>{
        const video=v.getBoundingClientRect(),art=v.closest('.first-menu-art').getBoundingClientRect();
        return {width:v.videoWidth,height:v.videoHeight,duration:v.duration,loop:v.loop,muted:v.muted,inline:v.playsInline,fit:getComputedStyle(v).objectFit,video:[video.x,video.y,video.width,video.height],art:[art.x,art.y,art.width,art.height]};
      });
      assert.deepEqual([info.width,info.height,info.loop,info.muted,info.inline,info.fit],[512,614,true,true,true,'contain']);
      assert.ok(Math.abs(info.duration-85/30)<.05);
      assert.deepEqual(info.video,info.art);
      assert.equal(await p.locator('.first-menu-choices button').count(),4);
      const versions=await p.locator('.first-menu-choice').evaluateAll(rows=>rows.map(x=>x.getBoundingClientRect().bottom));
      assert.ok(versions.every(bottom=>bottom<=p.viewportSize().height),'all menu choices stay in the phone viewport');
    };
    const home=await visit();await asserts(home);await home.close();
    for(const [language,name] of [['en','Play video'],['he','הפעלת הסרטון'],['ru','Включить видео']]){
      const blocked=await visit({language,blockAuto:true,width:375,height:667});
      const button=blocked.getByRole('button',{name,exact:true});
      try{await button.waitFor({state:'visible',timeout:10000});}catch(error){
        console.error(language,await blocked.locator('dialog.first-menu').evaluate(d=>({lang:d.lang,label:d.querySelector('.first-menu-motion-start')?.getAttribute('aria-label'),buttonHidden:d.querySelector('.first-menu-motion-start')?.hidden,time:d.querySelector('video')?.currentTime,active:navigator.userActivation.isActive})));throw error;
      }
      await button.tap();
      await asserts(blocked);
      await button.waitFor({state:'hidden'});
      await blocked.close();
    }
    for(const options of [{reduce:true},{blockMedia:true}]){
      const still=await visit(options);
      await still.waitForFunction(async ()=>{
        const art=document.querySelector('.first-menu-art'),v=art?.querySelector('video');
        const url=art&&getComputedStyle(art).backgroundImage;
        if(!url?.includes('menu-lion-owner-poster.jpg')||v&&getComputedStyle(v).visibility!=='hidden')return false;
        const img=new Image();img.src='/assets/brand/menu-lion-owner-poster.jpg';await img.decode();return img.naturalWidth===512;
      });
      await still.close();
    }
    console.log('PASS exact original MP4, visible inline loop, all menu controls, EN/HE/RU real tap recovery and static fallback');
  }finally{
    if(browser)await browser.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
