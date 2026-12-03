/* Actual street entrances for three staffed skill booths. Never debit just for entering a ring. */
(() => {
  'use strict';
  const catalog = [
    { station:'fair-booth-2', game:'duck-targets', theme:'duck-targets', api:'FairDuckGame' },
    { station:'fair-booth-3', game:'basket-toss', theme:'ball-toss', api:'FairBasketGame' },
    { station:'fair-booth-4', game:'boxing-machine', theme:'boxing', api:'FairBoxingGame' },
    { station:'fair-booth-5', game:'high-striker', theme:'high-striker', api:'FairStrikerGame' }
  ];
  const locale = {
    en: { duck:'Duck Targets',duckRule:'Tag seven of ten moving cutouts to win 15 coins.', basket:'Three Basket Toss', boxing:'The Midnight Bell',striker:'High Striker',strikerRule:'Three swings. Hold to build power, then release. 1,000 points wins 10 coins; 1,500 wins 15.', closed:'This attraction is currently unavailable.',route:'Finish the current story route to play.',enter:'Play', pay:'Pay 5 coins and play', cancel:'Cancel', back:'Back to the fair', retry:'Retry saving', occupied:'A game is occupied in another tab.', low:'You need 5 earned coins.', fault:'The booth could not open. No coins were charged.', save:'Could not save this round.', basketRule:'Five throws. Land one ball in each basket to win 15 coins.', boxingRule:'Three punches. Score at least 1,050 on one punch to win 5 to 15 coins.', lost:'Round complete. No prize this time.', ended:'Round ended. No prize.', won:n=>'Prize: '+n+' coins.' },
    he: { duck:'מטרות ברווזים',duckRule:'סמנו שבעה מתוך עשרה ברווזי פח נעים כדי לזכות ב־15 מטבעות.', basket:'קליעה לשלושה סלים', boxing:'פעמון חצות',striker:'מבחן הפטיש',strikerRule:'שלוש מכות. החזיקו כדי לצבור כוח ושחררו. 1,000 נקודות מזכות ב־10 מטבעות ו־1,500 ב־15.', closed:'האטרקציה לא זמינה כרגע.',route:'כדי לשחק, סיימו קודם את המסלול הנוכחי של הסיפור.',enter:'לשחק', pay:'לשלם 5 מטבעות ולשחק', cancel:'ביטול', back:'חזרה ליריד', retry:'לנסות לשמור שוב', occupied:'משחק יריד כבר פעיל בכרטיסייה אחרת.', low:'צריך להרוויח 5 מטבעות לפני המשחק.', fault:'הביתן לא נפתח. לא חויבתם במטבעות.', save:'שמירת הסיבוב לא הצליחה.', basketRule:'חמש זריקות. קלעו כדור אחד לכל סל כדי לזכות ב־15 מטבעות.', boxingRule:'שלוש מכות. השיגו לפחות 1,050 נקודות במכה אחת כדי לזכות ב־5 עד 15 מטבעות.', lost:'הסיבוב הסתיים. הפעם אין פרס.', ended:'הסיבוב הסתיים ללא פרס.', won:n=>'זכיתם ב־'+n+' מטבעות.' },
    ru: { duck:'Уточки',duckRule:'Отметьте семь из десяти движущихся фигурок и выиграйте 15 монет.', basket:'Три корзины', boxing:'Полуночный колокол',striker:'Силомер с молотом',strikerRule:'Три удара. Удерживайте для набора силы и отпустите. 1 000 очков дают 10 монет, 1 500 — 15.', closed:'Аттракцион сейчас недоступен.',route:'Сначала завершите текущий сюжетный маршрут.',enter:'Играть', pay:'Заплатить 5 монет и играть', cancel:'Отмена', back:'На ярмарку', retry:'Повторить сохранение', occupied:'В другой вкладке уже идёт игра.', low:'Нужно заработать 5 монет.', fault:'Павильон не открылся. Монеты не списаны.', save:'Не удалось сохранить раунд.', basketRule:'Пять бросков. Попадите в каждую корзину, чтобы выиграть 15 монет.', boxingRule:'Три удара. Наберите не менее 1 050 очков одним ударом и выиграйте от 5 до 15 монет.', lost:'Раунд окончен. Приза нет.', ended:'Раунд завершён без приза.', won:n=>'Приз: '+n+' монет.' }
  };
  const uid=()=>globalThis.crypto.randomUUID();
  function points(town) {
    const {S,grid}=town, rows=town.map.layout?.fairAttendants||[];
    return catalog.flatMap(item=>{
      const row=rows.find(r=>r.id===item.station&&r.theme===item.theme);
      if(!row)return [];
      const {yaw}=row, fx=Math.sin(yaw),fz=Math.cos(yaw),sx=fz,sz=-fx;
      // Restore booth centre from its off-centre attendant, then step toward the public aisle.
      const cx=row.x+.59*fx-.41*sx,cz=row.z+.59*fz-.41*sz;
      for(const front of [1.24,1.42,1.59,1.76])for(const side of [0,.17,-.17]) {
        const x=(cx+fx*front+sx*side)*S,z=(cz+fz*front+sz*side)*S;
        if([[0,0],[.57,0],[-.57,0],[0,.57],[0,-.57]].every(([dx,dz])=>grid.allowed(x+dx,z+dz)&&grid.top(x+dx,z+dz)-grid.height(x+dx,z+dz)<.2&&!town.blocked(x+dx,z+dz)))return [{...item,x,z}];
      }
      return [];
    });
  }
  function mount({host,town,store,lang,position,available,onStoryRoute=()=>false,freeze}) {
    const profile=store?.current?.()?.id, domain=window.FairArcadeDomain;
    if(!profile||!domain||!store.atomic||!globalThis.crypto?.randomUUID)return null;
    const node=(tag,cls,parent)=>{const el=document.createElement(tag);el.className=cls;parent.append(el);return el;};
    const wrap=node('section','fw-arcade',host), heading=node('strong','fw-arcade-title',wrap), message=node('p','fw-arcade-status',wrap);
    const offer=node('button','fw-arcade-enter',wrap), cancel=node('button','fw-arcade-cancel',wrap);
    const shell=node('section','fw-arcade-layer',host), gameHost=node('div','fw-arcade-game',shell);
    const receipt=node('footer','fw-arcade-receipt',shell), result=node('p','',receipt), actionButton=node('button','',receipt);
    wrap.hidden=shell.hidden=receipt.hidden=true;message.setAttribute('role','status');result.setAttribute('role','status');
    offer.type=cancel.type=actionButton.type='button';
    const owner=uid();
    const stations=points(town).filter(s=>typeof window[s.api]?.open==='function').map(s=>{
      const ring=new THREE.Group();ring.name='Fair skill entry: '+s.game;
      // The authored pavers have raised stone faces; sit just above them, still depth-tested against the player.
      const lift=town.S*.028;
      const amber=s.game==='high-striker', rim=amber?0xffc963:0x81e3b9, border=amber?0x564023:0x163c3b;
      for(const [y,inner,outer,color] of [[lift,.68,.96,border],[lift+.004,.72,.88,rim]]){
        const g=new THREE.RingGeometry(inner,outer,40).rotateX(-Math.PI/2);
        const m=new THREE.MeshBasicMaterial({color,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
        const line=new THREE.Mesh(g,m);line.position.y=y;line.userData.fwSolid=false;line.renderOrder=4;ring.add(line);
      }
      ring.position.set(s.x,town.grid.height(s.x,s.z),s.z);ring.visible=false;town.scene.add(ring);return {...s,ring,rim,border};
    });
    let near, requested, attempt, instance, release, work=false, closed=false, pendingResult, leaving=false, note='', key='', timer=null, overlay=false;
    const text=()=>locale[lang()]||locale.en, keyFor=s=>s?.game==='duck-targets'?'duck':s?.game==='basket-toss'?'basket':s?.game==='high-striker'?'striker':'boxing';
    const current=()=>store.current()?.id===profile;
    const can=()=>!closed&&current()&&available();
    const hours=town.map.layout?.fairOperatingHours;
    const status=s=>(hours?.activities!=='always'&&!town.night)||!town.hasFairAttendant(s.station)?'closed':onStoryRoute()?'route':'';
    function paint(){
      for(const s of stations){
        s.ring.visible=can()&&!overlay;
        const unavailable=status(s);
        s.ring.children[0].material.color.setHex(unavailable?0x27303c:s.border);
        s.ring.children[1].material.color.setHex(unavailable?0xb0b9c9:s.rim);
      }
      const at=position();
      const next=stations.filter(s=>s.ring.visible&&Math.hypot(at.x-s.x,at.z-s.z)<1.32)
        .sort((a,b)=>Math.hypot(at.x-a.x,at.z-a.z)-Math.hypot(at.x-b.x,at.z-b.z))[0];
      if(near!==next&&!work){requested=null;note='';}
      near=next;
      const block=near?status(near):'';
      if(block&&!work)requested=null;
      const label=[lang(),near?.game,requested?.game,block,note,work,overlay].join('|');
      if(label===key)return;key=label;
      wrap.hidden=!near||overlay;
      if(!near)return;
      const L=text();
      heading.dir=message.dir=offer.dir=cancel.dir=result.dir=actionButton.dir='auto';heading.textContent=L[keyFor(near)];
      message.textContent=block?L[block]:note?L[note]:requested?L[keyFor(near)+'Rule']:'';
      message.hidden=!message.textContent;
      offer.hidden=!!block;
      offer.textContent=requested?L.pay:L.enter;offer.disabled=cancel.disabled=work;
      cancel.textContent=L.cancel;cancel.hidden=!requested;
    }
    const unlock=()=>{release?.();release=null;};
    function keepOverlay(on){overlay=on;shell.hidden=!on;host.classList.toggle('fw-arcade-active',on);freeze(on);}
    function clearGame(){
      clearTimeout(timer);timer=null;
      instance?.dispose?.();instance=null;gameHost.replaceChildren();gameHost.inert=false;
      receipt.hidden=true;actionButton.onclick=null;pendingResult=null;attempt=null;leaving=false;unlock();keepOverlay(false);paint();
    }
    const ticket=(move,a,data={})=>store.actionAsync({type:'fair-arcade',profile,owner,move,id:a.id,gameId:a.gameId,...data});
    function settlement(state,score){
      const L=text();receipt.hidden=false;
      result.textContent=state==='won'?L.won(domain.prize(attempt.gameId,score)):L[state==='lost'?'lost':'ended'];
      actionButton.textContent=L.back;actionButton.onclick=clearGame;
      if(leaving||!instance||attempt.gameId==='high-striker')actionButton.focus({preventScroll:true});
    }
    async function settle(move,data){
      if(!attempt||work||pendingResult?.saved||closed)return;
      pendingResult={move,data};work=true;
      let saved;try{saved=await ticket(move,attempt,data);}catch{/* show retry rather than announce unpaid prize */}
      work=false;
      if(closed){unlock();return;}
      if(!saved?.ok||saved.attempt.state==='active'){
        receipt.hidden=false;result.textContent=text().save;actionButton.textContent=text().retry;
        actionButton.onclick=()=>settle(move,data);actionButton.focus({preventScroll:true});return;
      }
      clearTimeout(timer);pendingResult={saved:true};unlock();
      if(leaving&&saved.attempt.state==='forfeit'){clearGame();return;}
      if(saved.attempt.state==='timeout'&&!leaving){instance?.dispose?.();instance=null;gameHost.replaceChildren();}
      settlement(saved.attempt.state,saved.attempt.score);
    }
    function exit(){
      leaving=true;instance=null;
      if(work)return;
      if(pendingResult?.saved){clearGame();return;}
      if(pendingResult){settle(pendingResult.move,pendingResult.data);return;}
      if(attempt)settle('forfeit');
    }
    offer.onclick=async()=>{
      if(work||!near||!can()||status(near))return;
      if(!requested){requested=near;note='';paint();return;}
      const choice=requested;
      work=true;paint();
      try{
        release=await store.fairLease(profile);
        if(!release){note='occupied';return;}
        store.refresh(profile); // another tab may just have earned coins; keep this tab's selected profile
        if(!can()||near!==choice||status(choice))return;
        if(store.wallet().coins<domain.FEE){note='low';return;}
        // Prove the renderer is ready before charging; prevent input until the transaction commits.
        keepOverlay(true);gameHost.inert=true;
        try{
          instance=window[choice.api].open({parent:gameHost,lang:lang(),...((choice.game==='basket-toss'||choice.api==='FairBoxingGame')?{light:town.night?'night':'day'}:{}),onExit:exit,onFinish:value=>{
            if(value?.id===choice.game)settle('finish',{score:value.score,tries:value.tries??value.punches??value.throws});
          }});
          if(!instance||instance.snapshot?.()?.fault){note='fault';return;}
        }catch{note='fault';return;}
        const paid=await ticket('start',{id:uid(),gameId:choice.game},{recover:true});
        if(!paid.ok||paid.attempt.state!=='active'){note=/Not enough/.test(paid.error)?'low':/active|progress|tab/i.test(paid.error)?'occupied':'save';return;}
        attempt=paid.attempt;requested=null;note='';
        if(!closed){gameHost.inert=false;timer=setTimeout(()=>settle('timeout'),Math.max(1,attempt.ends-Date.now()+100));gameHost.querySelector('button')?.focus({preventScroll:true});}
      }catch{note='save';}
      finally{
        work=false;
        if(!attempt||closed) {
          if(!closed){const prior=note;clearGame();note=prior;}
          else unlock();
        }
        if(!closed)paint();
      }
    };
    cancel.onclick=()=>{requested=null;note='';paint();};
    return {
      get active(){return overlay;}, get busy(){return work;},
      snapshot:()=>stations.map(s=>({game:s.game,x:s.x,z:s.z,visible:s.ring.visible&&!status(s),closedVisible:s.ring.visible&&!!status(s)})),
      tick:paint,
      leave(){if(!overlay)return !work;if(!work){if(pendingResult?.saved)clearGame();else if(typeof instance?.exit==='function')instance.exit();else gameHost.querySelector('.fair-punch-exit')?.click();}return false;},
      pagehide(){closed=true;clearTimeout(timer);if(!work)unlock();},
      pageshow(){closed=false;clearGame();},
      dispose(){closed=true;clearGame();for(const s of stations){town.scene.remove(s.ring);for(const c of s.ring.children){c.geometry.dispose();c.material.dispose();}}wrap.remove();shell.remove();}
    };
  }
  window.FairArcadeEntry={mount,points};
})();
