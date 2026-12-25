/* Overhead, touch-first gym delivery: this modal owns its renderer and only calls the story save on completion. */
(function (root) {
  'use strict';
  const copy = {
    en: ['Bruno’s delivery', 'Open two cartons. Put matching gear on the shelf.', 'Carton', 'Match!', 'Not a pair.', 'All gear sorted.', 'Coins earned:', 'Continue', 'Leave', 'The result was not saved. Try again.', 'Save result', '3D could not start.', 'Leave? You will start over.', 'Yes, leave'],
    he: ['המשלוח של ברונו', 'פתחו שני קרטונים. שימו ציוד תואם על המדף.', 'קרטון', 'יש זוג!', 'זה לא זוג.', 'כל הציוד מסודר.', 'מטבעות שהרווחתם:', 'המשך', 'יציאה', 'התוצאה לא נשמרה. נסו שוב.', 'שמירת התוצאה', 'לא ניתן להפעיל את התצוגה התלת־ממדית.', 'לצאת? תתחילו מההתחלה.', 'כן, לצאת'],
    ru: ['Доставка Бруно', 'Откройте две коробки. Сложите одинаковые вещи на полку.', 'Коробка', 'Пара!', 'Это разные вещи.', 'Всё снаряжение разложено.', 'Заработано монет:', 'Далее', 'Выйти', 'Результат не сохранён. Повторите.', 'Сохранить', 'Не удалось запустить трёхмерную сцену.', 'Выйти? Придётся начать заново.', 'Да, выйти']
  };
  let active = null;
  function open({ lang, onSave, onDone, devSkip, autoAdvance = false }) {
    if (active) return false;
    const T=root.THREE, words=copy[lang]||copy.en;
    const [title,intro,cartonWord,matchWord,missWord,doneWord,wageWord,nextWord,leaveWord,saveError,saveWord,graphicsError,leaveAsk,leaveSure]=words;
    const el=(tag, cls, value='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=value;return n;};
    const d=el('dialog','story-scene gym-delivery');d.dir='ltr';
    d.setAttribute('aria-label',title);
    const head=el('header','gym-delivery-head'), heading=el('h2','',title), leave=el('button','story-btn',leaveWord),
      instruction=el('p','gym-delivery-intro',intro), viewport=el('div','gym-delivery-viewport'),
      pads=el('div','gym-delivery-pads'), bottom=el('footer','gym-delivery-footer'),
      count=el('span','gym-delivery-count','0 / '+(root.GymDeliveryCore?.COUNT||6)), status=el('span','gym-delivery-status'),
      next=el('button','story-btn story-btn-main',nextWord);
    head.append(heading,leave);bottom.append(count,status,next);next.hidden=true;
    status.setAttribute('role','status');d.append(head,instruction,viewport,bottom);
    for(const b of [leave,next])b.type='button';
    let renderer;
    try { if (!T || !root.GymDeliveryCore || !root.GymDeliveryArt) throw Error('Missing scene');
      renderer=new T.WebGLRenderer({alpha:false,antialias:true,powerPreference:'low-power'});
    } catch {
      document.body.append(d);d.showModal();status.textContent=graphicsError;
      const close=(silent=false)=>{d.remove();if(silent!==true)onDone?.({skipped:true});};const skip=devSkip?.({dispose:()=>close(true)});if(skip)head.append(skip);leave.onclick=()=>close();d.oncancel=e=>{e.preventDefault();close();};return true;
    }
    const seed=root.crypto?.getRandomValues?.(new Uint32Array(1))?.[0] ?? Date.now();
    const game=new root.GymDeliveryCore.Delivery(seed), art=root.GymDeliveryArt.kit(T),
      scene=new T.Scene(), camera=new T.PerspectiveCamera(), buttons=[], boxes=[];
    const angular=new T.DirectionalLight(0xffe5bd,1.10);angular.position.set(-3,8,2);
    scene.background=new T.Color(0x151313);
    scene.add(angular,new T.HemisphereLight(0xfff2dd,0x795541,.92));art.stage(scene);
    renderer.setPixelRatio(Math.min(1.6,root.devicePixelRatio||1));renderer.outputEncoding=T.sRGBEncoding;
    renderer.domElement.setAttribute('aria-hidden','true');renderer.domElement.style.visibility='hidden';
    // Pre-rendered poses of the actual street player, not a second full skinned rig or a second GL context.
    const handler=el('div','gym-delivery-handler');handler.setAttribute('aria-hidden','true');
    const inspect=el('div','gym-delivery-inspect'),inspectLabels=el('div','gym-delivery-labels');
    inspect.setAttribute('aria-live','polite');inspect.append(inspectLabels);inspect.hidden=true;
    viewport.append(renderer.domElement,handler,pads,inspect);
    const inspectionScene=new T.Scene(), inspectionCamera=new T.OrthographicCamera(), previewItems=[];
    inspectionScene.background=new T.Color(0x303a35);
    const key=new T.DirectionalLight(0xffedcc,1.42);key.position.set(-1.7,3,2.4);
    inspectionScene.add(key,new T.HemisphereLight(0xffffff,0x8f726a,1.1));
    let inspectionRect=null;
    function inspectItem(state){
      const item=art.gear(state.item,state.side);
      item.rotation.y=state.side?.16:-.16;previewItems.push(item);inspectionScene.add(item);
      const label=el('span','',root.GymDeliveryCore.product(state.item).names[lang]||root.GymDeliveryCore.product(state.item).names.en);label.dir='auto';
      inspectLabels.append(label);inspect.hidden=false;
    }
    function clearInspect(){
      for(const item of previewItems)inspectionScene.remove(item);
      previewItems.length=0;inspect.hidden=true;inspectLabels.replaceChildren();
    }
    let frame=0, deadline=0, advanceTimer=0, width=0,height=0,closed=false,saved=null,busy=false;
    const reduce=!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const smooth=t=>t*t*(3-2*t), p=new T.Vector3(),shelfScale=new T.Vector3(1,1,1);
    const ensureDraw=()=>{if(!frame&&!closed)frame=requestAnimationFrame(draw);};
    let audio=null;
    function sound(kind){
      try{
        const A=root.AudioContext||root.webkitAudioContext;if(!A||root.app?.audio?.muted)return;
        audio??=new A();audio.resume().catch(()=>{});const now=audio.currentTime;
        (kind==='match'?[440,659]:kind==='miss'?[190,133]:[216]).forEach((freq,i)=>{
          const a=audio.createOscillator(),v=audio.createGain(),t=now+i*.09;a.type=kind==='open'?'triangle':'sine';
          a.frequency.setValueAtTime(freq,t);v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.054,t+.02);
          v.gain.exponentialRampToValueAtTime(.0001,t+.14);a.connect(v).connect(audio.destination);a.start(t);a.stop(t+.15);
        });
      }catch{ /* audio is optional */ }
    }
    function itemShown(i,state){
      const b=boxes[i]; b.item??=art.gear(state.item,state.side);
      if(!b.item.parent)b.group.add(b.item);
      // Gear is initially low in the box. Draw raises it only as the flaps clear.
      b.item.position.y=.075;b.item.scale.setScalar(.88);b.item.visible=false;
    }
    async function save(){
      if(saved||busy||!game.completed)return;
      busy=true;
      try { const result=await onSave?.(game.view().matched);if(result?.ok)saved=result; }
      catch { /* show retry instead of pretending success */ }
      busy=false;
      if(closed)return;
      status.textContent=saved?(saved.pay>0?doneWord+' '+wageWord+' '+saved.pay:doneWord):saveError;
      // Let the final items reach the shelf and the wage readout appear in place.
      // A failed save never advances; the same explicit retry remains available.
      if(saved&&autoAdvance){
        leave.disabled=true;
        advanceTimer=window.setTimeout(()=>finish(false),950);
        return;
      }
      next.hidden=false;next.textContent=saved?nextWord:saveWord;next.focus({preventScroll:true});
    }
    function tap(i){
      const event=game.tap(i);if(!event)return;
      const view=game.view();
      itemShown(i,view.boxes[i]);inspectItem(view.boxes[i]);boxes[i].target=1;sound('open');
      buttons[i].setAttribute('aria-pressed','true');ensureDraw();
      if(!view.pending){status.textContent='';return;}
      deadline=window.setTimeout(()=>{
        if(closed)return;
        const result=game.resolve(event.token);if(!result)return;clearInspect();
        if(result.kind==='match'){
          status.textContent=matchWord;sound('match');
          for(const [j,id] of result.ids.entries()){
            const b=boxes[id];
            // A slow/temporarily hidden tab can reach the game's match timer before
            // the visual tween finishes. Transfer a fully visible piece of stock.
            b.item.visible=true;b.item.position.y=b.h*.64;b.item.scale.setScalar(1.45);
            scene.attach(b.item);
            const baseScale=b.item.scale.clone();
            b.travel={ from:b.item.position.clone(), to:art.shelfPoint(result.shelf,j),baseScale,start:performance.now() };
            b.group.visible=false;buttons[id].hidden=true;
          }
          count.textContent=game.view().matched+' / '+view.total;
          if(result.completed)save();
        }else{
          status.textContent=missWord;sound('miss');
          for(const id of result.ids){boxes[id].target=0;buttons[id].setAttribute('aria-pressed','false');}
        }
        ensureDraw();
      },event.kind==='match'?1050:1550);
    }
    const boxCount=game.view().boxes.length;
    for(let i=0;i<boxCount;i++){
      const b=art.carton(i),loc=art.pos(i);b.group.position.set(loc.x,0,loc.z);b.group.rotation.y=loc.yaw;b.group.scale.setScalar(loc.scale);
      scene.add(b.group);boxes.push({...b,target:0,opening:0,item:null,travel:null});
      const button=el('button','gym-delivery-carton');button.type='button';
      button.setAttribute('aria-label',cartonWord+' '+(i+1));button.setAttribute('aria-pressed','false');button.dataset.carton=String(i);
      button.onclick=()=>tap(i);pads.append(button);buttons.push(button);
    }
    function screen(x,y,z){p.set(x,y,z).project(camera);return [(p.x*.5+.5)*width,(.5-p.y*.5)*height];}
    function layout(){
      width=viewport.clientWidth;height=viewport.clientHeight;if(!width||!height)return;
      const ar=width/height, sx=Math.max(6.33,10.65*ar), sy=sx/ar;
      renderer.setSize(width,height,false);
      // Finite-distance view, like the street camera: plank seams converge
      // and the same-sized cartons get smaller toward the back of the room.
      camera.position.set(0,19,24);
      const aimZ=.12, distance=Math.hypot(19,24-aimZ);
      camera.aspect=ar;camera.fov=2*Math.atan(sy/(2*distance))*180/Math.PI;
      camera.near=.03;camera.far=75;
      camera.lookAt(0,0,aimZ);camera.updateProjectionMatrix();camera.updateMatrixWorld();
      boxes.forEach((b,i)=>{
        const {cellX:x,cellZ:z,halfWidth:hw}=art.pos(i);
        // Use the common row edge so the invisible targets cannot overlap
        // when nearer row edges grow in perspective.
        const [l]=screen(x-hw,.29,z),[r]=screen(x+hw,.29,z);
        const [,t]=screen(0,.29,z-.765),[,k]=screen(0,.29,z+.765);
        const touchTop=Math.min(t,k-42.25);
        Object.assign(buttons[i].style,{left:l+'px',top:touchTop+'px',width:(r-l)+'px',height:(k-touchTop)+'px'});
      });
      let lo=0,hi=9;
      for(let i=0;i<22;i++){const m=(lo+hi)/2;if(screen(0,.02,m)[1]<height*.934)lo=m;else hi=m;}
      const groundZ=(lo+hi)/2, unit=screen(1,.02,groundZ)[0]-width/2, groundX=.362*width/unit;
      art.setHandlerGround(groundX,groundZ);
      const [fx,fy]=screen(groundX,.02,groundZ),hh=Math.min(width*.501,height*.295);
      Object.assign(handler.style,{left:(fx-hh*.375)+'px',top:(fy-hh*224/256)+'px',width:(hh*.75)+'px',height:hh+'px'});
      const [il,it]=screen(-1.51+art.rackOffset,2.08,-5.36),[ir,ib]=screen(2.94+art.rackOffset,.02,-3.69);
      inspectionRect={x:Math.round(il),y:Math.max(1,Math.round(it)),w:Math.round(ir-il),h:Math.round(ib-it)};
      Object.assign(inspect.style,{left:inspectionRect.x+'px',top:inspectionRect.y+'px',width:inspectionRect.w+'px',height:inspectionRect.h+'px'});
      ensureDraw();
    }
    function drawInspection(){
      if(!previewItems.length||!inspectionRect)return;
      const {x,y,w,h}=inspectionRect,n=previewItems.length,lw=Math.floor(w/n),ih=Math.max(10,h-22);
      renderer.setScissorTest(true);
      for(let j=0;j<n;j++){
        previewItems.forEach((item,k)=>{item.visible=j===k;});
        const ar=lw/ih,span=Math.max(.49,.55/ar);
        Object.assign(inspectionCamera,{left:-span*ar/2,right:span*ar/2,top:span/2,bottom:-span/2,near:.01,far:10});
        inspectionCamera.position.set(.29,.80,.65);inspectionCamera.lookAt(0,.105,0);inspectionCamera.updateProjectionMatrix();
        renderer.setViewport(x+j*lw,height-y-ih,lw,ih);renderer.setScissor(x+j*lw,height-y-ih,lw,ih);renderer.render(inspectionScene,inspectionCamera);
      }
      renderer.setScissorTest(false);renderer.setViewport(0,0,width,height);
    }
    function draw(now){
      frame=0;if(closed)return;let animating=false;
      for(const b of boxes){
        if(b.group.visible){
          const gap=b.target-b.opening;
          if(Math.abs(gap)>.004){
            b.opening+=gap*(reduce?1:.21);b.flaps.fold(b.opening);animating=true;
          }else if(gap!==0){
            b.opening=b.target;b.flaps.fold(b.opening);
          }
          if(b.item){
            const lift=smooth(Math.max(0,Math.min(1,(b.opening-.69)/.26)));
            b.item.position.y=.075+(b.h*.64-.075)*lift;b.item.scale.setScalar(.88+.57*lift);
            b.item.visible=b.opening>.68;b.packing.visible=b.opening>.20;
          }
        }
        if(b.travel){
          const {from,to,start}=b.travel,t=Math.min(1,(now-start)/(reduce?1:410)),u=smooth(t);
          b.item.position.copy(from).lerp(to,u);b.item.position.y+=.40*Math.sin(Math.PI*u);
          b.item.scale.copy(b.travel.baseScale).lerp(shelfScale,u);
          if(t===1)b.travel=null;else animating=true;
        }
      }
      renderer.render(scene,camera);renderer.domElement.style.visibility='';drawInspection();if(animating)ensureDraw();
    }
    const resize=new ResizeObserver(layout);
    function finish(skip,silent=false){
      if(closed||busy)return;
      closed=true; active=null;clearTimeout(deadline);clearTimeout(advanceTimer);cancelAnimationFrame(frame);resize.disconnect();
      renderer.dispose();art.dispose();audio?.close().catch(()=>{});d.remove();
      if(!silent)onDone?.(skip?{skipped:true}:{skipped:false,mission:{stars:saved.stars,pay:saved.pay},saved});
    }
    next.onclick=()=>saved?finish(false):save();
    // The shift is lost when he walks out: the first press asks, a second one within five seconds leaves.
    let askedAt=-1e9, askTimer=0;
    const askLeave=()=>{
      if(saved){finish(false);return;}
      const wait=performance.now()-askedAt;if(wait<350)return;if(wait<5000){finish(true);return;}
      askedAt=performance.now();status.textContent=leaveAsk;leave.textContent=leaveSure;clearTimeout(askTimer);
      askTimer=window.setTimeout(()=>{if(closed)return;leave.textContent=leaveWord;if(status.textContent===leaveAsk)status.textContent='';},5000);
    };
    leave.onclick=askLeave;d.oncancel=e=>{e.preventDefault();if(!advanceTimer)askLeave();};
    const skip=devSkip?.({allowed:()=>!busy&&!closed&&!saved,dispose:()=>finish(true,true)});if(skip){skip.classList.add('sf-dev-delivery');head.append(skip);}
    active=d;document.body.append(d);d.showModal();resize.observe(viewport);layout();return true;
  }
  root.GymDelivery={open};
})(window);
