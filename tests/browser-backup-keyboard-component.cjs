'use strict';
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),{chromium}=require('playwright');
const baseline=path.resolve(process.argv[2]),candidate=path.resolve(process.argv[3]);
const before=fs.readFileSync(path.join(baseline,'career-interface.js'),'utf8');
const after=fs.readFileSync(path.join(candidate,'career-interface.js'),'utf8');
assert.notEqual(before,after);
const extract=src=>src.slice(src.indexOf(' const make='),src.indexOf(' const fill=')) + src.slice(src.indexOf('  function backupControls('),src.indexOf('  let bootProfile;'));
(async()=>{
 const browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try {
 const page=await browser.newPage({viewport:{width:393,height:852}}); page.on('filechooser',()=>{});
 for(const [kind,src] of [['baseline',before],['patched',after]])for(const lang of ['en','he','ru']){
  await page.setContent('<html><body><button id="start">start</button><div id="fixture"></div><button id="end">end</button></body></html>');
  await page.evaluate(({code,lang})=>{
   const mount=new Function('lang',code+`
    const store={current:()=>({id:'qa'}),export:()=>'',import:raw=>{window.qaImported=raw;return 1;}},t=()=>words[lang],wrote=fn=>fn(),say=x=>x,applyFighter=()=>{},paint=()=>{};
    return {ui:backupControls(()=>window.qaNotified=true),busy:backupControls(null,undefined,true)};
   `)(lang);
   window.qaImported=null;window.qaNotified=false;
   const container=document.querySelector('#fixture');container.append(mount.ui.backup,mount.ui.notice);mount.ui.backup.open=true;
   const busy=mount.busy.backup;busy.id='busy';container.append(busy);
  },{code:extract(src),lang});
  await page.locator('#start').focus();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.tagName),'SUMMARY');
  await page.keyboard.press('Tab');
  const exportEl=await page.evaluate(()=>({tag:document.activeElement.tagName,text:document.activeElement.textContent}));
  await page.keyboard.press('Tab');
  const third=await page.evaluate(()=>({tag:document.activeElement.tagName,text:document.activeElement.textContent}));
  console.log(kind,lang,'export',JSON.stringify(exportEl),'following Tab',JSON.stringify(third));
  if(kind==='baseline') {assert.equal(third.tag,'SUMMARY');continue;}
  assert.equal(third.tag,'BUTTON');
  assert(await page.evaluate(()=>document.activeElement===document.querySelector('#fixture details:first-child .career-backup button:nth-child(2)')));
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.keyboard.press('Enter')]);
  await chooser.setFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from('{"test":true}')});
  await page.waitForFunction(()=>window.qaNotified);
  assert.equal(await page.evaluate(()=>window.qaImported),'{"test":true}');
  assert(await page.locator('#busy .career-backup button:nth-child(2)').isDisabled());
  const [chooser2]=await Promise.all([page.waitForEvent('filechooser'),page.locator('#fixture details:first-child .career-backup button:nth-child(2)').click()]);
  await chooser2.setFiles([]);
  console.log('PASS native Tab + Enter real file chooser, import callback and pointer chooser; busy disabled');
 }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
