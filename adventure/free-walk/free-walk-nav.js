/* City walk navigation. Uses the same baked walk grid as the player's feet,
 * and a lightweight map drawn from the real city's land and street layout. */
(function(root) {
  'use strict';
  const hyp=Math.hypot, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const finitePoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
  const key=(x,z)=>({x,z});
  const len=(a,b)=>hyp(a.x-b.x,a.z-b.z);
  const D=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  function visible(g,a,b) {
    const n=Math.max(1,Math.ceil(len(a,b)/(g.cell*.4))), dx=b.x-a.x,dz=b.z-a.z;
    let q=a;
    for(let i=0;i<=n;i++){
      const p=key(a.x+dx*i/n,a.z+dz*i/n);
      if(!g.allowed(p.x,p.z))return false;
      // Two axes crossed together: don't shave the corner of an obstacle.
      if(g.idx(p.x,q.z)!==g.idx(q.x,q.z)&&g.idx(q.x,p.z)!==g.idx(q.x,q.z)
        &&(!g.allowed(p.x,q.z)||!g.allowed(q.x,p.z)))return false;
      q=p;
    }
    return true;
  }
  function streetField(grid,roads) {
    const cell=3,w=Math.ceil(grid.nx*grid.cell/cell),h=Math.ceil(grid.nz*grid.cell/cell),a=new Uint8Array(w*h);
    if(!roads?.edges?.length)return ()=>true;
    for(const edge of roads.edges){
      const p=roads.nodes[edge.a],q=roads.nodes[edge.b];
      if(!finitePoint(p)||!finitePoint(q))continue;
      const dx=q.x-p.x,dz=q.z-p.z,d=dx*dx+dz*dz||1,hh=(edge.w||4)*.5+2.4;
      const col=x=>Math.floor((x-grid.x0)/cell),row=z=>Math.floor((z-grid.z0)/cell);
      for(let j=Math.max(0,row(Math.min(p.z,q.z)-hh));j<=Math.min(h-1,row(Math.max(p.z,q.z)+hh));j++)
      for(let i=Math.max(0,col(Math.min(p.x,q.x)-hh));i<=Math.min(w-1,col(Math.max(p.x,q.x)+hh));i++){
        const x=grid.x0+(i+.5)*cell-p.x,z=grid.z0+(j+.5)*cell-p.z,t=clamp((x*dx+z*dz)/d,0,1);
        if((x-t*dx)**2+(z-t*dz)**2<=hh*hh)a[j*w+i]=1;
      }
    }
    return (x,z)=>a[Math.floor((z-grid.z0)/cell)*w+Math.floor((x-grid.x0)/cell)]===1;
  }
  function planner(g,roads) {
    const {nx,nz,walk,x0,z0,cell}=g, count=nx*nz, street=streetField(g,roads);
    let cost, prev, tag, generation=0;
    const center=k=>key(x0+(k%nx+.5)*cell,z0+(((k/nx)|0)+.5)*cell);
    function find(from,requested,{snap=9}={}) {
      if(!finitePoint(from)||!finitePoint(requested))return null;
      const start=g.allowed(from.x,from.z)?from:g.nearest(from.x,from.z,2);
      const target=g.allowed(requested.x,requested.z)?requested:(snap>0?g.nearest(requested.x,requested.z,snap):null);
      if(!start||!target||len(target,requested)>snap+.001)return null;
      const seed=g.idx(start.x,start.z),end=g.idx(target.x,target.z);
      if(seed<0||end<0)return null;
      const finish=points=>({points,target:key(target.x,target.z),snapped:len(target,requested)>.04,
        distance:points.slice(1).reduce((sum,p,i)=>sum+len(points[i],p),0)});
      if(seed===end)return finish([key(start.x,start.z),key(target.x,target.z)]);
      if(!cost){cost=new Float32Array(count);prev=new Int32Array(count);tag=new Uint32Array(count);}
      if(++generation===0xffffffff){tag.fill(0);generation=1;}
      const ii=end%nx,jj=(end/nx)|0, ids=[],rank=[];
      function push(k,f){let i=ids.length;ids.push(k);rank.push(f);
        while(i>0){const p=(i-1)>>1;if(rank[p]<=f)break;ids[i]=ids[p];rank[i]=rank[p];i=p;}ids[i]=k;rank[i]=f;}
      function pop(){
        const id=ids[0],f=rank[0],k=ids.pop(),r=rank.pop(),n=ids.length;
        if(n){let i=0;for(;;){let c=i*2+1;if(c>=n)break;if(c+1<n&&rank[c+1]<rank[c])c++;if(rank[c]>=r)break;ids[i]=ids[c];rank[i]=rank[c];i=c;}ids[i]=k;rank[i]=r;}
        return [id,f];
      }
      const h=(i,j)=>{const a=Math.abs(ii-i),b=Math.abs(jj-j);return 1.085*(Math.max(a,b)+.41421356*Math.min(a,b));};
      tag[seed]=generation;cost[seed]=0;prev[seed]=-1;push(seed,h(seed%nx,(seed/nx)|0));
      let found=false,expanded=0;
      while(ids.length&&expanded<Math.min(count,265000)){
        const [k,f]=pop(),i=k%nx,j=(k/nx)|0;
        if(f>cost[k]+h(i,j)+.0002)continue;
        if(k===end){found=true;break;}expanded++;
        for(const [a,b] of D){
          const u=i+a,v=j+b,n=v*nx+u;
          if(u<0||v<0||u>=nx||v>=nz||!walk[n]||(a&&b&&(!walk[j*nx+u]||!walk[v*nx+i])))continue;
          const close=u<=0||u>=nx-1||v<=0||v>=nz-1||!walk[n-1]||!walk[n+1]||!walk[n-nx]||!walk[n+nx];
          const toll=(street(x0+(u+.5)*cell,z0+(v+.5)*cell)?0:.13)+(close?.27:0);
          const d=cost[k]+(a&&b?Math.SQRT2:1)+toll;
          if(tag[n]===generation&&d>=cost[n]-.0001)continue;
          tag[n]=generation;cost[n]=d;prev[n]=k;push(n,cost[n]+h(u,v));
        }
      }
      if(!found)return null;
      const path=[];for(let k=end;k>=0;k=prev[k])path.push(center(k));path.reverse();
      path.unshift(key(start.x,start.z));path.push(key(target.x,target.z));
      // Bound shortcuts to 3.5 m so the marked route retains the street bends
      // and can't cut through terrain or slash across the next intersection.
      const points=[path[0]];
      for(let i=0;i<path.length-1;){
        let j=i+1;
        while(j+1<path.length&&len(path[i],path[j+1])<=3.5&&visible(g,path[i],path[j+1]))j++;
        points.push(path[j]);i=j;
      }
      return finish(points);
    }
    return {find};
  }
  function guide(g,path,at) {
    if(!path?.points?.length)return null;
    const pts=path.points, goal=path.target;
    if(len(at,goal)<=1.65&&visible(g,at,goal))return {arrived:true,remaining:0,next:goal,off:0};
    let ix=0,best=Infinity;
    for(let i=0;i<pts.length;i++){const d=len(at,pts[i]);if(d<best){best=d;ix=i;}}
    // Favor the first forward point with clear sight. Never point directly
    // at the end on the other side of a wall.
    let next=null;
    for(let i=ix;i<pts.length;i++){
      if(len(at,pts[i])>7||!visible(g,at,pts[i]))break;
      if(len(at,pts[i])>.35)next=pts[i];
    }
    const remaining=pts.slice(ix+1).reduce((d,p,i)=>d+len(pts[ix+i],p),best);
    return {arrived:false,remaining,next,off:best};
  }
  const WORD={
    title:['City map','מפת העיר','Карта города'], you:['You','אתה כאן','Вы здесь'], tap:['Tap a place or a street','בחרו מקום או רחוב במפה','Нажмите на место или улицу'],
    next:['Next mission','המשימה הבאה','Следующее задание'],
    story:['Story','סיפור','Сюжет'], go:['Go','צא','В путь'], close:['Back','חזרה','Назад'], menu:['Main menu','תפריט ראשי','Главное меню'],
    place:['Picked point','נקודה במפה','Выбранная точка'], no:['No walkable route to that point','אין מעבר רגלי לנקודה הזאת','К этой точке нет прохода'],
    closeBy:['Nearest walkable point','הנקודה הנגישה הקרובה','Ближайшая доступная точка'],
    clear:['Clear route','נקה מסלול','Сбросить путь'], walk:['Walk to','ללכת אל','Идти к'],
    north:['N','צ׳','С'], more:['Zoom in','התקרב','Приблизить'], less:['Zoom out','התרחק','Отдалить'],
    walkIntro:['Follow the green arrow to the blue circle.','עקבו אחר החץ הירוק עד לעיגול הכחול.','Идите по зелёной стрелке к синему кругу.'],
    missionIntro:['Follow the green arrow into the blue circle. Complete the mission to collect any reward it offers.','עקבו אחר החץ הירוק והיכנסו לעיגול הכחול. אם יש פרס במשימה, תקבלו אותו בסיומה.','Идите по зелёной стрелке в синий круг. Если за задание положена награда, вы получите её после выполнения.'],
    route:['Intersections and streets','רחובות וצמתים','Улицы и перекрёстки']
  };
  const short={
    otto:['Otto Boxing Shop','חנות האיגרוף של אוטו','Боксёрский магазин Отто'],
    fair:['Fair','יריד','Ярмарка'],market:['Market','שוק','Рынок'], oldtown:['Old Town','העיר העתיקה','Старый город'],
    docks:['Docks','נמל','Порт'],downtown:['Downtown','מרכז העיר','Центр'], cove:['Cove','מפרץ','Бухта'],
    tech:['Tech Pier','מזח','Технопирс'], fort:['Fort','מבצר','Форт'], neon:['Neon','ניאון','Неон'], hill:['Hill','גבעה','Холм'], dome:['Dome','כיפה','Купол']
  };
  const txt=(lang,key)=>WORD[key][lang==='he'?1:lang==='ru'?2:0];
  function title(id,lang,long){return (id&&(long?.(id)||short[id]?.[lang==='he'?1:lang==='ru'?2:0]))||txt(lang,'place');}
  // Sample each straight walkable segment in projected pixels; never smooth across a turn.
  function mapDots(pts,spacing=7){
    const dots=[];let carry=0,distance=0;
    for(let k=1;k<pts.length;k++){
      const a=pts[k-1],b=pts[k],dx=b[0]-a[0],dy=b[1]-a[1],segment=hyp(dx,dy);
      if(segment<.001)continue;
      for(let n=carry;n<=segment;n+=spacing)dots.push([a[0]+dx*n/segment,a[1]+dy*n/segment,distance+n]);
      const residue=(segment-carry)%spacing;
      carry=segment>=carry?spacing-residue:carry-segment;distance+=segment;
    }
    return {dots,distance};
  }
  function view(town,s,opts) {
    const {map,S,grid}=town, otto=town.targets?.otto,
      places=[...town.places,...(otto?[{id:'otto',kind:'shop',...otto,door:otto}]:[])],
      land=map.layout.land.map(([x,z])=>[x*S,z*S]), scheme=map.layout;
    const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let start=-Infinity,anim=0;
    let lang=opts.lang(), zoom=1, W=0,H=0,DPR=1, scale=1, route=opts.active||null, error=false, moved=0,multi=false,pinch=0;
    const center=key(0,0), city=map.bounds, mid=key((city.x0+city.x1)*S/2,(city.z0+city.z1)*S/2);
    Object.assign(center,mid);
    const el=(name,cls)=>{const e=document.createElement(name);if(cls)e.className=cls;return e;};
    const box=el('section','fw-city-map'), header=el('div','fw-map-header'), h=el('h2'), tools=el('div','fw-map-tools');
    const canvas=el('canvas','fw-map-board');canvas.tabIndex=0;canvas.setAttribute('role','img');
    const foot=el('div','fw-map-footer'), summary=el('div','fw-map-summary'), caption=el('div','fw-map-caption'), chipRow=el('div','fw-map-chips'), actions=el('div','fw-map-actions');
    const button=(fn)=>{const b=el('button');b.type='button';b.onclick=fn;return b;};
    const back=button(()=>opts.close()), home=button(()=>opts.home()), go=button(()=>{
      if(!route||error)return;
      if(route.story){
        const live=opts.nextMission?.();
        if(!live){route=null;paint();return;}
        if(live.step!==route.step||live.id!==route.id){select(live,live.id,live.step);return;}
      }
      opts.go(route);
    });
    const next=button(()=>{const p=opts.nextMission?.();if(p)select(p,p.id,p.step);});
    next.className='fw-map-next';
    const clear=button(()=>{route=null;error=false;opts.clear();paint();});
    const story=button(()=>opts.story());story.className='fw-map-story';story.hidden=!opts.story;
    const me=button(()=>{zoom=Math.max(zoom,1.5);center.x=s.x;center.z=s.z;paint();});
    const plus=button(()=>{zoomBy(1.25);}), minus=button(()=>{zoomBy(.8);});
    plus.textContent='+';minus.textContent='−';
    tools.append(me,minus,plus,back);header.append(h,tools,story);
    const chips=['otto','market','fair','oldtown','docks'].map(id=>{const p=places.find(p=>p.id===id);if(!p)return null;
      const b=button(()=>select(p.door||p,p.id));b.dataset.place=id;chipRow.append(b);return[id,b];}).filter(Boolean);
    caption.setAttribute('role','status');caption.dir='auto';
    summary.append(caption,next);actions.append(home,clear,go);foot.append(summary,chipRow,actions);box.append(header,canvas,foot);
    box.setAttribute('role','region');
    const g=canvas.getContext('2d');if(!g)return null;
    const groundLayer=el('canvas'), landscape=groundLayer.getContext('2d');
    let lastGround='',lastAnim=-Infinity;
    function tick(now){
      anim=0;
      if(now-lastAnim<28){anim=requestAnimationFrame(tick);return;}
      lastAnim=now;paint(now);
    }
    const pt=(x,z)=>[(x-center.x)*scale+W*.5,(z-center.z)*scale+H*.5];
    const invert=(x,y)=>key(center.x+(x-W*.5)/scale,center.z+(y-H*.5)/scale);
    function select(p,id=null,step=null){
      const a=opts.plan.find(s,p);error=!a;
      route=a?{...a,id,story:!!step,step,requested:key(p.x,p.z)}:null;start=reduced?-Infinity:performance.now();paint();
    }
    function zoomBy(q,x=W*.5,y=H*.5){
      const a=invert(x,y),old=zoom;zoom=clamp(zoom*q,1,5);
      if(old!==zoom){const k=zoom/old;center.x=a.x-(a.x-center.x)/k;center.z=a.z-(a.z-center.z)/k;}
      paint();
    }
    function text(){
      lang=opts.lang();h.textContent=txt(lang,'title');h.dir='auto';box.setAttribute('aria-label',h.textContent);
      for(const [b,w] of [[back,'close'],[home,'menu'],[go,'go'],[clear,'clear'],[me,'you'],[next,'next'],[story,'story']]){b.textContent=txt(lang,w);b.dir='auto';}
      plus.setAttribute('aria-label',txt(lang,'more'));minus.setAttribute('aria-label',txt(lang,'less'));
      canvas.setAttribute('aria-label',txt(lang,'tap'));for(const [id,b] of chips)b.textContent=short[id][lang==='he'?1:lang==='ru'?2:0];
      const metres=n=>opts.metres(Math.round(n));
      caption.textContent=error?txt(lang,'no'):route?title(route.id,lang,opts.label)+' · '+metres(route.distance)+(route.snapped?' · '+txt(lang,'closeBy'):''):txt(lang,'tap');
      next.hidden=!opts.nextMission?.();next.setAttribute('aria-pressed',String(!!route?.story));
      go.disabled=!route||error;clear.hidden=!opts.hasActive();go.dataset.dots=String(route?.points?.length||0);
      for(const [id,b] of chips)b.setAttribute('aria-pressed',String(route?.id===id));
    }
    function poly(a,closed=false,world=false,ctx=g){
      if(!a.length)return;ctx.beginPath();a.forEach((p,i)=>{const v=pt(p[0]*(world?1:S),p[1]*(world?1:S));i?ctx.lineTo(...v):ctx.moveTo(...v);});if(closed)ctx.closePath();
    }
    function circle(x,y,r,fill,stroke=null,width=1){
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke();}
    }
    function paint(frameTime){
      const now=typeof frameTime==='number'?frameTime:performance.now();
      if(typeof frameTime!=='number')text();
      const a=canvas.getBoundingClientRect();W=Math.round(a.width);H=Math.round(a.height);
      if(!W||!H)return;
      DPR=Math.min(devicePixelRatio||1,1.65);const w=Math.round(W*DPR),h0=Math.round(H*DPR);
      if(canvas.width!==w||canvas.height!==h0){canvas.width=w;canvas.height=h0;}
      g.setTransform(DPR,0,0,DPR,0,0);
      scale=Math.min((W-20)/((city.x1-city.x0)*S),(H-22)/((city.z1-city.z0)*S))*zoom;
      if(!Number.isFinite(scale)||scale<=0)return;
      center.x=clamp(center.x,city.x0*S,city.x1*S);center.z=clamp(center.z,city.z0*S,city.z1*S);
      // Route-only frames reuse the same rendered streets, avoiding repeating
      // hundreds of paths while a simple small-dot reveal is in progress.
      const groundKey=[w,h0,DPR,zoom,center.x,center.z].join('/');
      const c=landscape||g;
      if(!landscape||lastGround!==groundKey){
        if(landscape){groundLayer.width=w;groundLayer.height=h0;c.setTransform(DPR,0,0,DPR,0,0);}
        c.fillStyle='#142c3a';c.fillRect(0,0,W,H);
        poly(land,true,true,c);c.fillStyle='#4b6058';c.fill();c.lineWidth=1.5;c.strokeStyle='#8a9682';c.stroke();
        c.lineJoin='round';c.lineCap='round';
        for(const b of scheme.blocks){
          const cs=Math.cos(b.ang||0),sn=Math.sin(b.ang||0),bw=b.w*.5,bd=b.d*.5;
          const a=[[-bw,-bd],[bw,-bd],[bw,bd],[-bw,bd]].map(([x,z])=>[b.x+x*cs+z*sn,b.z-x*sn+z*cs]);
          poly(a,true,false,c);c.fillStyle='#9a967c';c.fill();c.lineWidth=.8;c.strokeStyle='#756f61';c.stroke();
        }
        const roads=[...scheme.roads.map(r=>[r.pts,r.w]),...scheme.streets.map(r=>[[r.a,r.b],r.w])];
        for(const [p,w] of roads){poly(p,false,false,c);c.strokeStyle='#4e5558';c.lineWidth=Math.max(1.8,w*S*scale+1.1);c.stroke();}
        for(const [p,w] of roads){poly(p,false,false,c);c.strokeStyle='#778184';c.lineWidth=Math.max(1,w*S*scale*.56);c.stroke();}
        lastGround=groundKey;
      }
      if(landscape)g.drawImage(groundLayer,0,0,W,H);
      g.lineJoin='round';g.lineCap='round';
      if(route?.points?.length){
        const pts=route.points.map(p=>pt(p.x,p.z));
        const {dots,distance}=mapDots(pts),duration=clamp(350+distance*5.2,440,1550),progress=clamp((now-start)/duration,0,1);let revealed=0;
        for(const [x,y,along] of dots){
          if(along>distance*progress)break;
          circle(x,y,1.25,'#76d5ff','#14314d',.55);revealed++;
        }
        canvas.dataset.routeDots=String(dots.length);canvas.dataset.revealed=String(revealed);
        if(progress<1&&!anim)anim=requestAnimationFrame(tick);
        if(progress>=1){const [x,y]=pt(route.target.x,route.target.z);circle(x,y,4.5,'#102a41','#94e0ff',1.5);circle(x,y,1.2,'#9be3ff');}
      }else{delete canvas.dataset.routeDots;delete canvas.dataset.revealed;}
      g.textBaseline='middle';
      const major=new Set(['oldtown','market','fair','downtown','docks']);
      for(const p of places){
        const [x,y]=pt(p.x,p.z);if(x<-8||x>W+8||y<-8||y>H+8)continue;
        const chosen=route?.id===p.id;
        if(!chosen&&p.kind==='shop'){
          g.fillStyle='#eea788';g.fillRect(x-4,y-4,8,8);
          g.strokeStyle='#702b2a';g.lineWidth=1.3;g.strokeRect(x-4,y-4,8,8);
        }else if(!chosen)circle(x,y,major.has(p.id)?3.6:2.5,'#f1ead1','#263238',1);
        if(chosen||major.has(p.id)||p.kind==='shop'||zoom>1.55){
          const label=short[p.id]?.[lang==='he'?1:lang==='ru'?2:0];if(!label)continue;
          g.font='700 11px system-ui,sans-serif';g.textAlign='center';g.lineWidth=2.8;g.strokeStyle='#263238';g.strokeText(label,x,y-10);
          g.fillStyle=chosen?'#f7cc72':'#fff7df';g.fillText(label,x,y-10);
        }
      }
      let [x,y]=pt(s.x,s.z), markerX=clamp(x,13,W-13),markerY=clamp(y,13,H-13);
      if(markerX!==x||markerY!==y){x=markerX;y=markerY;}
      circle(x,y,10,'#122b38','#66e5ce',2);
      const angle=s.ry||0;g.save();g.translate(x,y);g.rotate(-angle+Math.PI);
      g.fillStyle='#8af2dc';g.beginPath();g.moveTo(0,-6);g.lineTo(4,5);g.lineTo(0,2);g.lineTo(-4,5);g.closePath();g.fill();g.restore();
      g.font='700 10px system-ui,sans-serif';g.textAlign='left';g.lineWidth=2.6;g.strokeStyle='#142c3a';
      const you=txt(lang,'you'), ux=clamp(x+12,4,Math.max(4,W-g.measureText(you).width-4));
      g.strokeText(you,ux,y+4);g.fillStyle='#a3ffec';g.fillText(you,ux,y+4);
      g.textAlign='right';g.fillStyle='#b0cbd0';g.fillText('↑ '+txt(lang,'north'),W-9,13);
      canvas.dataset.playerX=s.x.toFixed(2);canvas.dataset.playerZ=s.z.toFixed(2);
    }
    const pointers=new Map(), at=ev=>{const a=canvas.getBoundingClientRect();return {x:ev.clientX-a.left,y:ev.clientY-a.top};};
    canvas.onpointerdown=ev=>{if(pointers.size===0){moved=0;multi=false;}pointers.set(ev.pointerId,at(ev));canvas.setPointerCapture(ev.pointerId);
      if(pointers.size===2){multi=true;const [a,b]=pointers.values();pinch=hyp(a.x-b.x,a.y-b.y);}};
    canvas.onpointermove=ev=>{
      if(!pointers.has(ev.pointerId))return;const a=pointers.get(ev.pointerId),b=at(ev);pointers.set(ev.pointerId,b);moved+=hyp(a.x-b.x,a.y-b.y);
      if(pointers.size===1&&moved>7){center.x-=(b.x-a.x)/scale;center.z-=(b.y-a.y)/scale;paint();}
      if(pointers.size===2){const [u,v]=pointers.values(),d=hyp(u.x-v.x,u.y-v.y);if(pinch>4)zoomBy(d/pinch,(u.x+v.x)*.5,(u.y+v.y)*.5);pinch=d;}
    };
    canvas.onpointerup=ev=>{
      if(!pointers.has(ev.pointerId))return;pointers.delete(ev.pointerId);if(multi||moved>7)return;
      const {x,y}=at(ev);let target=null,best=15;
      for(const p of places){const [px,py]=pt(p.x,p.z),d=hyp(x-px,y-py);if(d<best){best=d;target=p;}}
      if(target)select(target.door||target,target.id);else select(invert(x,y));
    };
    canvas.onpointercancel=ev=>pointers.delete(ev.pointerId);
    canvas.addEventListener('wheel',ev=>{ev.preventDefault();const p=at(ev);zoomBy(Math.exp(-ev.deltaY*.0018),p.x,p.y);},{passive:false});
    const resize=typeof ResizeObserver==='function'?new ResizeObserver(paint):null;
    if(resize)resize.observe(canvas);else window.addEventListener('resize',paint);
    return {box,paint,select,focus:()=>back.focus({preventScroll:true}),close:()=>{if(anim)cancelAnimationFrame(anim);resize?.disconnect();window.removeEventListener('resize',paint);box.remove();},
      project:(x,z)=>pt(x,z),get route(){return route;}};
  }
  const api={planner,guide,view,text:txt,title,visible,mapDots};
  if(typeof module!=='undefined')module.exports=api;
  else root.FreeWalkNav=api;
})(typeof window!=='undefined'?window:globalThis);
