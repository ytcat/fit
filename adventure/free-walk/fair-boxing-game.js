/* Midnight Fair's fictional arcade punch machine. Gameplay and animation only:
   the caller owns confirmed entry, earned-coin payment and reward settlement. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.FairBoxingGame=api;
})(typeof window==='undefined'?globalThis:window,function(){
  'use strict';
  const ID='boxing-machine',MAX=1500,TRIES=3,WIN=1050,PERIOD=1710;
  const clamp=(n,l=0,h=1)=>Math.max(l,Math.min(h,n));
  const needle=(ms,attempt=0)=>{
    const turn=((ms+attempt*177)%PERIOD+PERIOD)%PERIOD/PERIOD;
    return turn<.5?turn*2:2*(1-turn);
  };
  const points=n=>Math.round(150+1350*Math.pow(clamp(1-Math.abs(n-.74)/.60),3.1));
  const words={
    en:{name:'The Midnight Bell',sub:'PUNCH MACHINE',hint:'Tap when the marker reaches gold.',hit:'Punch',leave:'Back to Fair',power:'Power',best:'Best',try:'Punch',win:'Bell rung!',lose:'The bell is still waiting',ready:'Watch the power meter.',done:'Result',perfect:'Clean hit!',good:'Strong hit',miss:'Off the mark',finish:'Done'},
    he:{name:'פעמון חצות',sub:'מכונת איגרוף',hint:'לחצו כשהסמן מגיע לזהב.',hit:'מכה',leave:'חזרה ליריד',power:'כוח',best:'שיא',try:'מכה',win:'הפעמון צלצל!',lose:'הפעמון עדיין מחכה',ready:'שימו לב למד הכוח.',done:'תוצאה',perfect:'פגיעה מדויקת!',good:'מכה חזקה',miss:'לא מדויק',finish:'סיום'},
    ru:{name:'Полуночный звон',sub:'БОКСЁРСКИЙ АВТОМАТ',hint:'Нажмите, когда метка войдёт в золото.',hit:'Удар',leave:'Назад на ярмарку',power:'Сила',best:'Рекорд',try:'Удар',win:'Колокол звенит!',lose:'Колокол ждёт',ready:'Следите за шкалой силы.',done:'Результат',perfect:'Точное попадание!',good:'Сильный удар',miss:'Мимо цели',finish:'Готово'}
  };
  function match(){
    let total=0,best=0;
    return {
      strike(p){if(total>=TRIES||!Number.isFinite(p))return null;
        const score=points(p);total++;best=Math.max(score,best);return {score,total,best,done:total===TRIES};},
      result(){return total===TRIES?{id:ID,won:best>=WIN,score:best,punches:total}:null;}
    };
  }
  function open({parent,lang='en',onFinish=()=>{},onExit=()=>{}}={}){
    if(!parent?.append||typeof document==='undefined')return null;
    const w=words[lang]||words.en,M=match(),D=parent.ownerDocument,W=D.defaultView;
    const el=(tag,c,t='')=>{const e=D.createElement(tag);if(c)e.className=c;e.textContent=t;return e;};
    const box=el('section','fair-punch');box.setAttribute('aria-label',w.name);box.lang=lang;
    const bar=el('header','fair-punch-head'),mark=el('span','fair-punch-brand','◆'),head=el('div','fair-punch-title');
    head.append(el('p','fair-punch-eyebrow',w.sub),el('h2','',w.name));bar.append(mark,head);
    const count=el('p','fair-punch-round'),best=el('strong','fair-punch-best','0');
    count.append(el('span','',w.best),best);bar.append(count);box.append(bar);
    const stage=el('canvas','fair-punch-machine');stage.width=720;stage.height=570;stage.setAttribute('aria-hidden','true');stage.dir='ltr';box.append(stage);
    const instructions=el('p','fair-punch-instructions',w.hint);instructions.dir='auto';box.append(instructions);
    const meter=el('div','fair-punch-meter');meter.setAttribute('aria-label',w.power);meter.setAttribute('role','img');
    meter.append(el('i','fair-punch-sweet'),el('i','fair-punch-needle'));box.append(meter);
    const info=el('p','fair-punch-info');info.setAttribute('role','status');info.dir='auto';box.append(info);
    const actions=el('footer','fair-punch-actions'),exit=el('button','fair-punch-exit',w.leave),hit=el('button','fair-punch-hit',w.hit);
    exit.type=hit.type='button';actions.append(exit,hit);box.append(actions);parent.append(box);
    const ctx=stage.getContext('2d');if(!ctx){box.remove();return null;}
    const reduced=!!W.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame=0,closed=false,done=false,total=0,top=0,last=null,start=W.performance.now(),itemAt=0,stamp=0,backdrop=null,shown=null;
    hit.disabled=true;
    const put=(s)=>{info.textContent=s;};
    put(w.try+' 1 / '+TRIES+' · '+w.ready);
    function gradient(x0,y0,x1,y1,stops){const g=ctx.createLinearGradient(x0,y0,x1,y1);for(const [a,c] of stops)g.addColorStop(a,c);return g;}
    function rounded(x,y,ww,h,r,fill,stroke,sw=1){
      ctx.beginPath();ctx.roundRect(x,y,ww,h,r);ctx.fillStyle=fill;ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=sw;ctx.stroke();}
    }
    function oval(x,y,rx,ry,fill){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();}
    function line(x,y,x2,y2,stroke,width=2){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
    function text(s,x,y,font,color,max=280){ctx.textAlign='center';ctx.fillStyle=color;ctx.font=font;ctx.fillText(s,x,y,max);}
    function render(t,m){
      if(backdrop)ctx.drawImage(backdrop,0,0);else{
      const background=gradient(0,0,0,570,[[0,'#10252c'],[.62,'#18292a'],[1,'#110f0e']]);
      ctx.fillStyle=background;ctx.fillRect(0,0,720,570);
      const glow=ctx.createRadialGradient(360,215,70,360,250,420);
      glow.addColorStop(0,'#e6a85f32');glow.addColorStop(1,'#111d2800');ctx.fillStyle=glow;ctx.fillRect(0,0,720,540);
      // Tangible booth layers: curtains, deck, angled lacquer shell, brass and enamel.
      for(let n=0;n<13;n++){const x=n*56;rounded(x-15,0,92,446,22,gradient(x-15,0,x+76,0,[[0,'#14282a'],[.35,'#263c37'],[1,'#162527']]));
        if(n%2===0)line(x+28,7,x+35,405,'#69837c25',3);}
      ctx.fillStyle=gradient(0,410,0,570,[[0,'#544336'],[1,'#211817']]);ctx.fillRect(0,420,720,150);
      for(let x=-320;x<1100;x+=85)line(360+(x-360)*.22,420,x,570,'#9369434b',2);
      oval(368,510,228,37,'#040909a8');oval(362,505,180,24,'#050a09ba');
      rounded(220,42,336,445,40,gradient(226,44,555,487,[[0,'#8b432f'],[.45,'#371f23'],[1,'#160f14']]),'#c58958',4);
      ctx.beginPath();ctx.moveTo(514,53);ctx.lineTo(553,79);ctx.lineTo(554,446);ctx.lineTo(516,485);ctx.closePath();
      ctx.fillStyle=gradient(514,0,555,0,[[0,'#533022'],[1,'#140f15']]);ctx.fill();
      rounded(178,46,351,446,36,gradient(180,40,514,450,[[0,'#95593a'],[.38,'#4a2c24'],[1,'#271c20']]),'#d29f64',5);
      rounded(192,60,324,430,24,'#242428','#7e583b',3);
      rounded(208,72,291,83,18,gradient(0,72,0,155,[[0,'#164041'],[1,'#0b232e']]),'#dcb277',3);
      text(w.name.toLocaleUpperCase(lang),354,110,'900 27px system-ui','#fae1a1',250);
      text('◆  '+w.sub+'  ◆',354,137,'700 14px system-ui','#7bd5bd',240);
      rounded(209,166,289,269,15,gradient(0,166,0,435,[[0,'#0b191e'],[.78,'#284442'],[1,'#101a20']]),'#945f45',3);
      for(let x=222;x<496;x+=12)line(x,186,x,416,'#cae7d80d',1);
      for(let y=198;y<422;y+=11)line(222,y,486,y,'#cae7d80d',1);
      for(const x of [228,479])for(let y=170;y<435;y+=19)oval(x,y,3.7,3.7,'#dfb876');
      rounded(210,441,288,33,10,'#111d21','#875d46',2);
      // Cache the scenery once; only the bag, score and glove move.
      backdrop=D.createElement('canvas');backdrop.width=stage.width;backdrop.height=stage.height;
      backdrop.getContext('2d').drawImage(stage,0,0);
      }
      text(String(top||0).padStart(4,'0'),354,465,'700 22px ui-monospace,monospace','#a9eacf');
      // Patent leather on a hinged bag. The impact visibly jerks the bag and flashes its rim.
      const elapsed=last?Math.max(0,t-itemAt):1000,impact=last?Math.sin(clamp((elapsed-75)/200)*Math.PI)*Math.exp(-elapsed/480):0;
      const swing=reduced?0:(Math.sin(t/600)*.05+impact*.55);
      const ring=last?.score>=WIN&&elapsed>90&&elapsed<730;
      ctx.save();ctx.translate(442,192);if(ring&&!reduced)ctx.rotate(Math.sin(elapsed/19)*.18);
      if(ring){ctx.shadowColor='#ffd68a';ctx.shadowBlur=16;}
      ctx.beginPath();ctx.moveTo(-19,17);ctx.quadraticCurveTo(-11,9,-12,-1);
      ctx.bezierCurveTo(-10,-22,11,-23,13,-1);ctx.quadraticCurveTo(13,9,19,17);ctx.closePath();
      ctx.fillStyle=gradient(-20,-20,20,19,[[0,'#9e644b'],[.45,'#ffe3a5'],[1,'#986344']]);ctx.fill();
      oval(0,17,20,4,'#f0c489');oval(0,22,4,4,'#9f6d47');ctx.restore();
      ctx.save();ctx.translate(356,196);ctx.rotate(swing);
      line(0,-25,0,65,'#dbb77d',8);
      rounded(-52,46,104,143,44,gradient(-52,55,60,154,[[0,'#692628'],[.35,'#b15c49'],[.55,'#9a4539'],[1,'#391d29']]),'#351e25',4);
      rounded(-43,59,86,110,38,gradient(-42,72,48,151,[[0,'#d77757'],[.38,'#993e39'],[1,'#4e2830']]),'#e89a66b0',2);
      for(let y=74;y<154;y+=8)line(35-Math.abs(y-116)*.11,y,40-Math.abs(y-116)*.11,y+4,'#f6c492c0',1.4);
      oval(-6,112,25,25,'#442829');oval(-6,112,21,21,'#dcad6d');
      text('◆',-6,122,'800 24px system-ui','#462925');
      ctx.restore();
      if(last&&elapsed<380){
        const progress=reduced?1:Math.sin(clamp(elapsed/290)*Math.PI),x=528-progress*145,y=484-progress*166;
        ctx.save();ctx.translate(x,y);ctx.rotate(-.45);
        const glove=gradient(-45,-55,46,35,[[0,'#f3bc70'],[.3,'#a45b3a'],[1,'#45252a']]);
        rounded(-48,-45,96,83,35,glove,'#ffe5ac',3);rounded(-12,14,71,38,14,glove,'#c08758',3);
        line(27,14,47,41,'#f3c480',2);ctx.restore();
        if(elapsed>105&&elapsed<310){
          ctx.save();ctx.globalAlpha=1-(elapsed-105)/205;
          for(let n=0;n<8;n++){const a=n*Math.PI/4,b=25+elapsed/8;line(358+Math.cos(a)*b,317+Math.sin(a)*b,358+Math.cos(a)*(b+19),317+Math.sin(a)*(b+19),'#ffd78e',3);}
          ctx.restore();
        }
      }
      const tier=last&&elapsed<735?last.score:null;
      if(tier!==null){
        rounded(244,200,222,41,12,'#132a2ceb','#f5ce8e',1.6);
        text('+'+tier,355,229,'900 25px system-ui','#fff0ba');
      }
      if(!done){box.style.setProperty('--punch-phase',String(m));if(!last){shown=m;hit.disabled=false;}}
    }
    function update(t){
      if(closed)return;
      if(last&&t-itemAt>850){
        if(last.done){
          if(!done){done=true;const result=M.result();put(w.done+' · '+(result.won?w.win:w.lose)+' · '+result.score);
            hit.disabled=false;hit.textContent=w.finish;onFinish(result);}
        }else {last=null;start=t;shown=null;put(w.try+' '+(total+1)+' / '+TRIES+' · '+w.ready);}
      }
      if(t-stamp>(reduced?29:15)){stamp=t;render(t,last?last.needle:needle(t-start,total));}
      if(!done)frame=W.requestAnimationFrame(update);
    }
    function reset(announce){
      if(closed)return;closed=true;W.cancelAnimationFrame(frame);box.remove();
      if(announce)onExit();
    }
    exit.addEventListener('click',()=>reset(true));
    hit.addEventListener('click',()=>{
      if(done){reset(true);return;}
      if(last||closed||shown===null)return;
      // The input handler can run well after the last paint. Judge the last displayed position.
      itemAt=W.performance.now();const n=shown;
      last={...M.strike(n),needle:n};total=last.total;top=last.best;best.textContent=String(top);
      hit.disabled=true;put((last.score>=WIN?w.perfect:last.score>650?w.good:w.miss)+' · '+last.score);
    });
    frame=W.requestAnimationFrame(update);hit.focus({preventScroll:true});
    return {dispose:()=>reset(false),element:box};
  }
  return {open,match,needle,points,WIN,MAX,TRIES,PERIOD,ID};
});
