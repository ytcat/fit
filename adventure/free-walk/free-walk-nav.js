/* City walk navigation. Uses the same baked walk grid as the player's feet,
 * and route geometry rendered on the shared Adventure 3D map. */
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
      // Close trips retain exactly the previous path costs and search. For
      // city-spanning trips, reserve some work for a more goal-directed search
      // if the first budget runs out. A failure with an empty frontier really
      // is disconnected (retrying that same grid cannot help).
      function search(weight,budget) {
        if(++generation===0xffffffff){tag.fill(0);generation=1;}
        const ii=end%nx,jj=(end/nx)|0, ids=[],rank=[];
        function push(k,f){let i=ids.length;ids.push(k);rank.push(f);
          while(i>0){const p=(i-1)>>1;if(rank[p]<=f)break;ids[i]=ids[p];rank[i]=rank[p];i=p;}ids[i]=k;rank[i]=f;}
        function pop(){
          const id=ids[0],f=rank[0],k=ids.pop(),r=rank.pop(),n=ids.length;
          if(n){let i=0;for(;;){let c=i*2+1;if(c>=n)break;if(c+1<n&&rank[c+1]<rank[c])c++;if(rank[c]>=r)break;ids[i]=ids[c];rank[i]=rank[c];i=c;}ids[i]=k;rank[i]=r;}
          return [id,f];
        }
        const h=(i,j)=>{const a=Math.abs(ii-i),b=Math.abs(jj-j);return weight*(Math.max(a,b)+.41421356*Math.min(a,b));};
        tag[seed]=generation;cost[seed]=0;prev[seed]=-1;push(seed,h(seed%nx,(seed/nx)|0));
        let found=false,expanded=0;
        while(ids.length&&expanded<budget){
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
        if(!found)return {path:null,exhausted:ids.length>0&&expanded>=budget};
        const path=[];for(let k=end;k>=0;k=prev[k])path.push(center(k));path.reverse();
        return {path,exhausted:false};
      }
      const distant=len(start,target)>=180;
      const first=search(1.085,Math.min(count,distant?90000:265000));
      const path=first.path||(distant&&first.exhausted?search(1.35,Math.min(count,175000)).path:null);
      if(!path)return null;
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
  // Take a point on the proven walking route, never inside a city story
  // trigger. If the player is already near the pin, try a short connected
  // stretch of street facing it instead of choosing a point across a wall.
  function jumpLanding(g,route,forbidden,blocked,min=5) {
    const goal=route?.target,requested=route?.requested||goal,pts=route?.points;
    if(!finitePoint(goal)||!finitePoint(requested)||!pts?.length)return null;
    const safe=p=>len(p,goal)>=min&&len(p,requested)<=18&&g.allowed(p.x,p.z)&&
      !blocked(p.x,p.z)&&forbidden.every(q=>!finitePoint(q)||len(p,q)>=min)&&
      [[.25,0],[-.25,0],[0,.25],[0,-.25]].every(([x,z])=>g.allowed(p.x+x,p.z+z)&&!blocked(p.x+x,p.z+z));
    let tail=0;
    for(let i=pts.length-1;i>0&&tail<22;i--){
      const a=pts[i],b=pts[i-1],n=len(a,b);
      for(let d=.35;d<=n+.001;d+=.35){
        const p=key(a.x+(b.x-a.x)*d/n,a.z+(b.z-a.z)*d/n);
        if(safe(p))return p;
      }
      if(safe(b))return key(b.x,b.z);
      tail+=n;
    }
    for(let r=min+.25;r<=13;r+=.75)
      for(let i=0;i<24;i++){
        const a=2*Math.PI*i/24,p=key(goal.x+r*Math.sin(a),goal.z+r*Math.cos(a));
        if(safe(p)&&visible(g,p,goal))return p;
      }
    return null;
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
    next:['Next mission','המשימה הבאה','Следующее задание'], direct:['Go directly','הגעה ישירה','Сразу туда'],
    jump:['Jump nearby (DEV)','קפיצה ליעד (פיתוח)','Прыжок к цели (DEV)'],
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
  const api={planner,jumpLanding,guide,text:txt,title,visible,mapDots};
  if(typeof module!=='undefined')module.exports=api;
  else root.FreeWalkNav=api;
})(typeof window!=='undefined'?window:globalThis);
