/* A timed challenge in the walking scene, not a cutscene or a story step. */
(() => {
  'use strict';
  const words = {
    en: {name:'Hedge Maze', enter:'Enter maze', confirm:'Pay 5 coins and start', cancel:'Cancel', quit:'Leave maze', quitConfirm:'Leave and lose entry fee', help:'Find the checkpoint, then reach the exit in 90 seconds. Push the stick to its edge (or hold Shift) to run. Win 15 coins.', find:'Find the checkpoint. Stick to the edge = run', out:'Checkpoint found. Find the exit!', win:'Escaped! You won 15 coins.', timeout:'Time is up. No prize this time.', forfeit:'Maze ended. No prize.', poor:'You need 5 earned coins to enter.', other:'The maze is occupied. Wait for the next turn.', stale:'Close the other game tab and reload before trying again.', unsupported:'This browser cannot safely save paid maze attempts.', save:'Could not save the maze. Try again before leaving.'},
    he: {name:'מבוך השיחים', enter:'כניסה למבוך', confirm:'לשלם 5 מטבעות ולהתחיל', cancel:'ביטול', quit:'לצאת מהמבוך', quitConfirm:'לצאת בלי החזר דמי הכניסה', help:'מצאו את נקודת הביקורת ואז את היציאה בתוך 90 שניות. כדי לרוץ, דחפו את המוט עד הקצה (או החזיקו Shift). הפרס: 15 מטבעות.', find:'מצאו את נקודת הביקורת. מוט עד הקצה = ריצה', out:'נקודת הביקורת נמצאה. עכשיו מצאו את היציאה!', win:'יצאתם בזמן! זכיתם ב־15 מטבעות.', timeout:'נגמר הזמן. הפעם אין פרס.', forfeit:'הניסיון הסתיים ללא פרס.', poor:'צריך להרוויח 5 מטבעות כדי להיכנס.', other:'המבוך תפוס. חכו לתור הבא.', stale:'סגרו את הכרטיסייה השנייה של המשחק וטענו מחדש לפני ניסיון נוסף.', unsupported:'הדפדפן הזה לא יכול לשמור בבטחה ניסיון בתשלום.', save:'שמירת המבוך לא הצליחה. נסו שוב לפני היציאה.'},
    ru: {name:'Лабиринт из изгородей', enter:'Войти в лабиринт', confirm:'Заплатить 5 монет и начать', cancel:'Отмена', quit:'Покинуть лабиринт', quitConfirm:'Выйти без возврата оплаты', help:'Найдите контрольную точку и дойдите до выхода за 90 секунд. Чтобы бежать, отведите стик до края (или держите Shift). Приз: 15 монет.', find:'Найдите контрольную точку. Стик до края = бег', out:'Точка найдена. Теперь найдите выход!', win:'Вы успели! Ваш приз — 15 монет.', timeout:'Время истекло. Приза нет.', forfeit:'Попытка завершена без приза.', poor:'Для входа нужно заработать 5 монет.', other:'Лабиринт занят. Дождитесь следующего хода.', stale:'Закройте другую вкладку игры и перезагрузите страницу.', unsupported:'Этот браузер не может безопасно сохранить платную попытку.', save:'Не удалось сохранить лабиринт. Попробуйте ещё раз перед выходом.'}
  };
  const nonce = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-maze';
  const page = nonce();
  const point = (p, S) => ({ x:p.x*S, z:p.z*S });
  const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
  function mount({host, store, layout, S, lang, position, relocate, accessible, entryRing, freezeEntry}) {
    if (!store?.current?.() || !window.FairMazeDomain || !layout?.bounds) return null;
    const {FEE} = window.FairMazeDomain, profile = store.current().id;
    const entrance = point(layout.entrance,S), start = point(layout.start,S),
      checkpoint = point(layout.checkpoint,S), exit = point(layout.exit,S);
    const {x0,x1,z0,z1} = layout.bounds;
    const inside = (x,z) => x>=x0*S && x<=x1*S && z>=z0*S && z<=z1*S;
    let attempt=null, dialog='', result='', until=0, failed='', key='', ticket=null, checkRetry=0, pressed=0, pending=false, lease=null, closed=false;
    const add = (tag, cls) => {const node=document.createElement(tag);node.className=cls;host.append(node);return node;};
    const el = add('section','fw-maze'), title=document.createElement('strong'), msg=document.createElement('p'), primary=document.createElement('button'), cancel=document.createElement('button');
    el.hidden=true;title.dir=msg.dir='auto';primary.type=cancel.type='button';msg.setAttribute('role','status');el.append(title,msg,primary,cancel);
    async function action(move,a,extra={}) {
      const res=await store.actionAsync({type:'fair-maze',move,profile,id:a.id,owner:page,...extra});
      if (!res.ok) {
        failed=/another tab/i.test(res.error)?'stale':/save protection/.test(res.error)?'unsupported':/Not enough/.test(res.error)?'poor':/already active/.test(res.error)?'other':'save';
        return null;
      }
      failed='';return res.attempt;
    }
    async function finish(move) {
      if(pending||!attempt)return false;pending=true;paint();
      const a=await action(move,attempt);pending=false;
      if(closed){lease?.();lease=null;return false;}
      if(!a||a.state==='active'){paint();return false;}
      lease?.();lease=null;
      attempt=null;dialog='';result=a.state==='won'?'win':a.state;until=Date.now()+4200;
      relocate(a.state==='won'?exit:entrance, -Math.PI/2);
      paint();
      return true;
    }
    function paint() {
      const ready=(!accessible||accessible(start)), metres=dist(position(),entrance);
      if (entryRing) entryRing.visible=!closed&&ready&&!attempt&&metres<16;
      const near=ready&&metres<.92*S,t=words[lang()]||words.en;
      const time=attempt ? Math.max(0,Math.ceil((attempt.ends-Date.now())/1000)) : 0;
      const showing=until>Date.now(), visible=near||!!attempt||showing;
      const next=[lang(),visible,dialog,result,showing,failed,time,pending,!!attempt,attempt?.checkpoint,near].join('|');
      if(next===key)return;
      key=next; el.hidden=!visible;host.classList.toggle('fw-maze-active',!!attempt);
      if(!visible)return;
      title.textContent=t.name+(attempt?' · '+Math.floor(time/60)+':'+String(time%60).padStart(2,'0'):'');
      msg.textContent=failed?t[failed]:attempt?t[attempt.checkpoint?'out':'find']:result&&until>Date.now()?t[result]:dialog==='entry'?t.help:'';
      msg.hidden=!msg.textContent;
      primary.hidden=!near&&!attempt;cancel.hidden=!dialog;primary.disabled=cancel.disabled=pending;
      primary.textContent=t[attempt?(dialog?'quitConfirm':'quit'):(dialog?'confirm':'enter')];cancel.textContent=t.cancel;
    }
    primary.onclick=async()=>{
      if(pending||closed||(accessible && !accessible(start)) || Date.now()-pressed<350)return;pressed=Date.now();
      if(attempt) {if(dialog==='leave')await finish('forfeit');else dialog='leave';}
      else if(dist(position(),entrance)<.92*S) {
        if(dialog!=='entry'){ticket={id:nonce()};dialog='entry';failed='';result='';}
        else if(!store.atomic)failed='unsupported';
        else {
          pending=true;freezeEntry?.(true);paint();
          try{
            lease=await store.mazeLease(profile);
            if(!lease)failed='other';
            else if(!closed){
              const a=await action('start',ticket,{recover:true});
              if(a?.state==='active'){attempt=a;dialog='';if(!closed)relocate(start,Math.PI/2);}
            }
          }catch{failed='save';}
          pending=false;
          if(!attempt||closed){lease?.();lease=null;}
          freezeEntry?.(false);
        }
      }
      paint();
    };
    cancel.onclick=()=>{dialog='';failed='';paint();};
    return {
      get active(){return !!attempt;},
      get lobby(){return entrance;},
      routeGrid(g,makeGrid){
        const walk=g.walk.slice(), lo=(n,o)=>Math.max(0,Math.floor((n-o)/g.cell)), hi=(n,o,cap)=>Math.min(cap-1,Math.ceil((n-o)/g.cell));
        for(let j=lo(z0*S,g.z0);j<=hi(z1*S,g.z0,g.nz);j++)for(let i=lo(x0*S,g.x0);i<=hi(x1*S,g.x0,g.nx);i++)
          if(inside(g.x0+(i+.5)*g.cell,g.z0+(j+.5)*g.cell))walk[j*g.nx+i]=0;
        return makeGrid({...g,walk});
      },
      allowed(x,z) {return attempt ? inside(x,z)||(attempt.checkpoint&&(x<x0*S)&&Math.abs(z-exit.z)<.31*S&&x>=exit.x-.12*S) : !inside(x,z);},
      tick() {
        const now=Date.now(), at=position();
        if(attempt && !pending && now>=checkRetry) {
          if(store.current()?.id!==profile){lease?.();lease=null;attempt=null;relocate(entrance,-Math.PI/2);}
          else if(now>=attempt.ends){checkRetry=now+750;finish('timeout');}
          else if(!attempt.checkpoint&&dist(at,checkpoint)<.38*S){checkRetry=now+350;pending=true;action('checkpoint',attempt).then(a=>{if(a?.state==='active')attempt=a;pending=false;if(closed){lease?.();lease=null;}else paint();});}
          // Require both the physical exit portal and the checkpoint. On failure the receipt can be retried at the gate.
          else if(attempt.checkpoint&&at.x<(x0-.16)*S&&Math.abs(at.z-exit.z)<.30*S){checkRetry=now+350;finish('exit');}
        }
        if(!attempt&&dialog&&dist(at,entrance)>=.92*S){dialog='';failed='';}
        paint();
      },
      leave() {
        if(pending)return false;
        if(attempt){dialog='leave';paint();return false;}
        return true;
      },
      dispose(){closed=true;el.remove();if(!pending){lease?.();lease=null;}},
      pagehide(){closed=true;if(!pending){lease?.();lease=null;}},
      pageshow(){
        if(!closed)return;
        closed=false;if(!attempt)return;
        attempt=null;dialog='';result='forfeit';until=Date.now()+4200;
        relocate(entrance,-Math.PI/2);paint();
      },
      get pending(){return pending;},
      paint,
      contains({x,z}){return inside(x,z);}
    };
  }
  window.FairMaze = {mount};
})();
