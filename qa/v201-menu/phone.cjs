const assert=require('node:assert/strict'),{chromium}=require('playwright');
const origin=process.env.APP_URL||'http://127.0.0.1:8751';
(async()=>{
 const b=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:393,height:650},hasTouch:true,isMobile:true,serviceWorkers:'block'}), errors=[];
 p.on('pageerror', e=>errors.push(e.message)); p.setDefaultTimeout(90000);
 await p.addInitScript(()=>localStorage.setItem('gotr.adv.nointro','1'));
 await p.goto(origin, {waitUntil:'domcontentloaded',timeout:120000});
 await p.locator('dialog.career-welcome[open] input[name=player]').fill('Existing QA');
 await p.locator('dialog.career-welcome[open] button[type=submit]').tap();
 const home=p.locator('dialog.first-menu[data-menu-page=home][open]');
 await home.waitFor();
 const info=await home.evaluate(d=>({height:d.clientHeight,scrollHeight:d.scrollHeight,buttons:[...d.querySelectorAll('nav button')].map(b=>[b.textContent,b.getBoundingClientRect().bottom,b.getBoundingClientRect().height]),back:!!d.querySelector('.first-menu-square:not(.first-menu-language)'),art:d.querySelector('.first-menu-art').getBoundingClientRect().bottom,name:d.querySelector('form').getBoundingClientRect().top}));
 console.log('portrait geometry',JSON.stringify(info)); assert.equal(info.back,false);assert.ok(info.name>=info.art);
 assert.equal(info.buttons.length,6);assert.ok(info.scrollHeight<=info.height+1);assert.ok(info.buttons.every(([,bottom,height])=>bottom<=info.height&&height>=44));
 const original=await p.evaluate(()=>{const s=ringfighterGame.store;return {id:s.current().id,game:JSON.stringify(s.game())}});
 await home.getByRole('button',{name:'Edit name'}).tap();await home.locator('input').fill('יוסי QA');await home.getByRole('button',{name:'Save',exact:true}).tap();await home.getByText('יוסי QA',{exact:true}).waitFor();
 const renamed=await p.evaluate(()=>{const s=ringfighterGame.store;return {id:s.current().id,game:JSON.stringify(s.game()),name:s.current().name}});
 assert.equal(renamed.id,original.id);assert.equal(renamed.game,original.game);assert.equal(renamed.name,'יוסי QA');
 await p.reload({waitUntil:'domcontentloaded'});await home.getByText('יוסי QA',{exact:true}).waitFor();
 await home.locator('[data-entry=adventure]').tap();
 const adv=p.locator('dialog.first-menu[data-menu-page=adventure][open]');
 await adv.locator('[data-adventure-action=new]').tap();
 const fresh=p.locator('dialog.first-menu[data-menu-page=new][open]');
 await fresh.locator('input').fill('Adventure Two');
 await fresh.locator('[data-adventure-action=start]').tap();
 await p.locator('dialog.game-home[open]').waitFor();
 const state=await p.evaluate(id=>{const s=ringfighterGame.store;const old=s.data.profiles.find(q=>q.id===id);return {newId:s.current().id,count:s.data.profiles.length,newName:s.current().name,scopedStory:s.current().scopedStory,oldId:old.id,oldName:old.name,preStory:s.current().game.adventure.story.done};},original.id);
 assert.notEqual(state.newId,original.id);assert.equal(state.oldName,'יוסי QA');assert.equal(state.count,2);assert.equal(state.newName,'Adventure Two');assert.equal(state.scopedStory,true);assert.deepEqual(state.preStory,[]);
 await p.reload({waitUntil:'domcontentloaded'});await home.locator('[data-entry=adventure]').tap();
 await adv.locator('select').selectOption(original.id);
 await adv.locator('[data-adventure-action=continue]').tap();
 await p.locator('dialog.game-home[open]').waitFor();
 assert.equal(await p.evaluate(()=>ringfighterGame.store.current().id),original.id);
 assert.deepEqual(errors,[]);
 console.log('PASS phone home fits, root Back absent, rename persists, and independent new/continue saves work');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
