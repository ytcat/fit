/* The gym delivery's packable gear and its overhead 3D scene. Shared gear geometry can also be used in the shop. */
(function (root) {
  'use strict';
  const core=typeof module!=='undefined'?require('./gym-delivery-core.js'):root.GymDeliveryCore;
  function kit(T) {
    const materials = new Map(), geometry = new Map(), own = new Set();
    const cached = (m, k, make) => { if (!m.has(k)) m.set(k, make()); return m.get(k); };
    const mat = (c, metalness = 0) => cached(materials, [c,metalness].join(':'), () => new T.MeshStandardMaterial({ color:new T.Color(c).convertSRGBToLinear(), roughness: metalness ? .42 : .78, metalness }));
    const cube = () => cached(geometry,'cube',() => new T.BoxGeometry(1,1,1));
    const ball = () => cached(geometry,'ball',() => new T.SphereGeometry(1,12,8));
    const drum = () => cached(geometry,'drum',() => new T.CylinderGeometry(1,1,1,14));
    const g = () => new T.Group();
    const mesh = (parent, shape, x,y,z,sx,sy,sz,m) => {
      const n = new T.Mesh(shape,m); n.position.set(x,y,z); n.scale.set(sx,sy,sz); parent.add(n); return n;
    };
    const box = (p,x,y,z,w,h,d,m) => mesh(p,cube(),x,y,z,w,h,d,m);
    const oval = (p,x,y,z,w,h,d,m) => mesh(p,ball(),x,y,z,w,h,d,m);
    const cyl = (p,x,y,z,w,h,d,m) => mesh(p,drum(),x,y,z,w,h,d,m);
    const dark = mat(0x202121), cream = mat(0xd5c6ab), metal = mat(0xd6a95d,.65);
    const prototypes=new Map(),lods=new WeakMap();
    // The locker can show a full-size fighter. A carton needs the same silhouette and finish at up to ~130 px,
    // not hundreds of thousands of duplicated triangles for off-body gear. Cluster dense closed surfaces once;
    // keep small stitching, piping, labels and authored hard-surface details unchanged. Never modify the rig.
    function displayLod(src){
      if(lods.has(src))return lods.get(src);
      const P=src.attributes.position,idx=src.index?.array,U=src.attributes.uv,N=src.attributes.normal;
      if((idx?.length||P.count)<10500||!N){lods.set(src,src);return src;}
      src.computeBoundingBox();const {min,max}=src.boundingBox,step=Math.max(max.x-min.x,max.y-min.y,max.z-min.z)/39;
      const by=new Map(),v=[],nor=[],uv=[],cnt=[],remap=new Uint32Array(P.count);
      for(let j=0;j<P.count;j++){const x=P.getX(j),y=P.getY(j),z=P.getZ(j),k=Math.round((x-min.x)/step)+64*Math.round((y-min.y)/step)+4096*Math.round((z-min.z)/step);
        let id=by.get(k);if(id===undefined){id=cnt.length;by.set(k,id);v.push(0,0,0);nor.push(0,0,0);uv.push(0,0);cnt.push(0);}
        const q=id*3,r=id*2;v[q]+=x;v[q+1]+=y;v[q+2]+=z;nor[q]+=N.getX(j);nor[q+1]+=N.getY(j);nor[q+2]+=N.getZ(j);
        if(U){uv[r]+=U.getX(j);uv[r+1]+=U.getY(j);}cnt[id]++;remap[j]=id;
      }
      const tri=[];for(let j=0;j<(idx?.length||P.count);j+=3){const a=remap[idx?idx[j]:j],b=remap[idx?idx[j+1]:j+1],c=remap[idx?idx[j+2]:j+2];if(a!==b&&b!==c&&a!==c)tri.push(a,b,c);}
      for(let i=0;i<cnt.length;i++){const q=i*3,r=i*2,L=Math.hypot(nor[q],nor[q+1],nor[q+2])||1;for(let j=0;j<3;j++){v[q+j]/=cnt[i];nor[q+j]/=L;}if(U){uv[r]/=cnt[i];uv[r+1]/=cnt[i];}}
      const gg=new T.BufferGeometry();gg.setIndex(tri);gg.setAttribute('position',new T.Float32BufferAttribute(v,3));gg.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
      if(U)gg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));own.add(gg);lods.set(src,gg);return gg;
    }
    function stockModel(item,side){
      const coach=root.app?.engine?.coach;if(!coach||!root.GamePresentation?.deliveryFinish||!root.GameAccessories?.stockModel)return null;
      const key=item.id+':'+((item.family==='glove'||item.family==='wrap')?side:0), hit=prototypes.get(key);
      if(hit)return hit.clone(true);
      const prod=core.product(item), Tbody=g(), slot={glove:'gloves',boot:'boots',shorts:'shorts'}[item.family];
      if(!slot){
        const part=root.GameAccessories.stockModel(coach,prod,side);if(!part)return null;
        part.traverse(n=>{if(n.geometry)own.add(n.geometry);});Tbody.add(part);
      }else{
        const design=root.GamePresentation.deliveryFinish({...prod,slot});
        const fabric=cached(materials,'shop:'+prod.id,()=>new T.MeshStandardMaterial({color:0xffffff,map:design,side:T.DoubleSide,roughness:item.family==='glove'?.49:.76}));
        const add=(geo,material,parent=Tbody)=>{const n=new T.Mesh(geo,material);parent.add(n);return n;};
        if(slot==='gloves'){
          const sculpt=root.LionCoach?.gloveGeometry;if(!sculpt)return null;
          const hand=g();hand.rotation.order='YXZ';hand.rotation.set(Math.PI/2,2.15,0);hand.scale.x=side?1:-1;Tbody.add(hand);
          add(sculpt,fabric,hand);cyl(hand,0,.017,0,.066,.069,.060,dark);const rim=add(cached(geometry,'straprim',()=>new T.TorusGeometry(.064,.0025,6,36)),mat(prod.accent),hand);
          rim.rotation.x=Math.PI/2;rim.position.y=.052;rim.scale.y=.91;
          box(hand,0,.016,-.059,.052,.023,.002,cream);
        }else if(slot==='shorts'){
          if(!root.LionCoach?.shortsGeometry)return null;
          const fold=g();fold.rotation.x=-.96;fold.scale.z=.55;Tbody.add(fold);
          add(root.LionCoach.shortsGeometry,fabric,fold);if(root.LionCoach.pipingGeometry)add(root.LionCoach.pipingGeometry,mat(prod.accent),fold);
          cyl(fold,0,1.083,0,.244,.062,.18,dark);box(fold,0,1.086,.184,.099,.043,.004,cream);
        }else{
          // A disconnected copy of the actual Shop boot construction. No attachment to or change of the fighter.
          if(!root.BoxingFootwear)return null;
          const boot=g();root.BoxingFootwear.attach(boot,{species:'lion'});const style=['classic','mid','panel','classic'][item.style];
          const groups=boot.userData.bootStyles;
          const disposable=new Set();boot.traverse(n=>{if(n.isMesh){own.add(n.geometry);disposable.add(n.material);}});
          for(const m of disposable)own.add(m);
          for(const [name,n] of Object.entries(groups.styles))if(name!==style){n.parent.remove(n);groups.feet[name].parent.remove(groups.feet[name]);}
          // Chosen shaft/panels must be visible even when not classic.
          groups.styles[style].visible=groups.feet[style].visible=true;
          boot.traverse(n=>{if(!n.isMesh)return;
            if(['Sculpted boxing boot upper','Boxing boot upper','Boxing boot ankle','Boot tongue'].includes(n.name)){
              const geo=n.geometry,P=geo.attributes.position;
              if(!geo.attributes.uv){geo.computeBoundingBox();const {min,max}=geo.boundingBox,uv=new Float32Array(P.count*2);
                for(let i=0;i<P.count;i++){uv[i*2]=(P.getZ(i)-min.z)/Math.max(.001,max.z-min.z);uv[2*i+1]=(P.getY(i)-min.y)/Math.max(.001,max.y-min.y);}
                geo.setAttribute('uv',new T.BufferAttribute(uv,2));}
              n.material=fabric;
            }
          });
          boot.userData={};boot.rotation.y=-.35;Tbody.add(boot);
        }
      }
      // Normalize a detached model to the carton: fit the whole model and rest it on the packing.
      Tbody.traverse(n=>{if(n.isMesh)n.geometry=displayLod(n.geometry);});
      const bounds=new T.Box3().setFromObject(Tbody),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
      const sc=.41/Math.max(size.x,size.z,size.y);Tbody.scale.setScalar(sc);Tbody.position.set(-center.x*sc,.025-bounds.min.y*sc,-center.z*sc);
      const pack=g();pack.name='Shop stock '+prod.id;pack.add(Tbody);prototypes.set(key,pack);
      return pack.clone(true);
    }
    function gear(item, side = 0) {
      const fitted=stockModel(item,side);if(fitted){fitted.userData={itemId:item.id,side,shop:true};return fitted;}
      const p=g(), leather=mat(core.designs[item.color].tint), seam=mat(core.designs[item.color].accent);
      const mirror=side ? 1 : -1;
      switch (item.family) {
        case 'glove': {
          // Live mission: use the exact shared, undeformed fight/Shop glove sculpt, never mutate it.
          const sculpt=root.LionCoach?.gloveGeometry;
          if(sculpt){
            const glove=g();glove.name='Fitted Shop glove';glove.rotation.set(Math.PI/2+.10,0,.14*mirror);
            glove.position.set(0,.15,.13);glove.scale.set(mirror*1.5,1.5,1.5);p.add(glove);
            const skin=new T.Mesh(sculpt,leather);glove.add(skin);
            cyl(glove,0,.016,0,.067,.071,.060,dark);cyl(glove,0,.050,0,.066,.006,.061,seam);
            box(glove,0,.017,-.060,.058,.028,.003,cream);
            break;
          }
          oval(p,0,.12,-.08,.16,.105,.157,leather); oval(p,mirror*.128,.10,-.005,.073,.074,.09,leather);
          box(p,0,.08,.114,.22,.115,.127,dark); box(p,0,.144,.12,.213,.014,.024,seam);
          break;
        }
        case 'boot':
          oval(p,0,.044,0,.122,.038,.229,dark); oval(p,0,.089,-.043,.106,.062,.15,leather);
          oval(p,0,.104,.088,.095,[.093,.059,.081,.098][item.style],.122,leather); box(p,0,.083,-.11,.19,.018,.11,seam);
          if(item.style===2)for(const s of [-1,1])oval(p,s*.091,.091,-.025,.011,.035,.105,seam);
          if(item.style===3)box(p,0,.163,.13,.147,.014,.038,seam);
          for(let i=0;i<4;i++) box(p,0,.168-i*.012,-.018-i*.031,.092,.009,.013,cream).rotation.y=(i%2?1:-1)*.24;
          break;
        case 'belt': {
          const strap=cached(geometry,'strap',()=>new T.TorusGeometry(.129,.023,6,22));
          const band=new T.Mesh(strap,leather); band.rotation.x=Math.PI/2; band.position.y=.049; band.scale.set(1.26,.75,1.75);p.add(band);
          const plaque=item.style%2?oval(p,0,.062,0,.139,.038,.089,metal):box(p,0,.062,0,.258,.053,.165,metal);
          plaque.rotation.y=(item.style%2?1:-1)*.081; oval(p,0,.091,0,.048,.012,.052,seam);
          break;
        }
        case 'wrap': {
          const roll=cyl(p,-.035,.072,0,.116,.125,.116,leather);
          cyl(p,-.035,.136,0,.080,.013,.080,seam); cyl(p,-.035,.144,0,.035,.006,.035,dark);
          box(p,.075,.033,.076,.15,.019,.116,leather).rotation.y=mirror*.29;
          box(p,.133,.044,.1,.044,.016,.093,cream).rotation.y=mirror*.29;
          roll.rotation.y=mirror*.18;
          break;
        }
        case 'headguard': {
          const band=cached(geometry,'headguard',()=>new T.TorusGeometry(.134,.053,8,22,Math.PI*1.65));
          const loop=new T.Mesh(band,leather);loop.rotation.set(Math.PI/2,0,-.045);loop.position.set(0,.094,.015);p.add(loop);
          for(const s of [-1,1])oval(p,s*.13,.122,.014,.061,.087,.078,leather);
          box(p,0,.084,.142,.166,.044,.035,dark);box(p,0,.149,-.113,.125,.02,.05,seam);
          break;
        }
        case 'shorts':
          for(const s of [-1,1]) {
            const leg=box(p,s*.079,.06,.065,.145,.075,.225,leather);leg.rotation.y=s*.115;
            box(p,s*.147,.099,.062,.014,.012,.176,seam).rotation.y=s*.115;
          }
          box(p,0,.099,-.11,.287,.043,.074,dark);box(p,0,.123,-.1,.10,.012,.028,cream);
          break;
      }
      // A different sewn stripe layout for each design, not just a different color.
      const styleMark=mat(item.style===3?0x422023:0xf2d5aa);
      for(let i=0;i<=item.style;i++) box(p,-.043+i*.026,.193,-.058-i*.009,.014,.004,.014,styleMark);
      p.userData={itemId:item.id,side}; return p;
    }
    // Independently of the hidden pairs: five carton profiles, seven print runs and a numbered dispatch slip.
    const cardboard=[0xb38551,0x8f5e39,0xc19b6b,0x99836a,0xa07145].map(c=>mat(c));
    const profiles=[[.72,.69,.31],[.82,.54,.26],[.55,.78,.40],[.64,.62,.44],[.76,.65,.35]];
    const openAngles=Object.freeze({major:[1.73,1.76],end:[1.83,1.88]});
    const inside=mat(0x805937);
    const frac=n=>n-Math.floor(n);
    const noise=(i,c)=>frac(Math.sin((i+3)*17.317+c*57.293)*43758.54);
    function texture(w,h,paint) {
      const c=document.createElement('canvas');c.width=w;c.height=h;
      paint(c.getContext('2d'),w,h);const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;tex.anisotropy=2;own.add(tex);return tex;
    }
    function painted(key,map) {
      return cached(materials,key,()=>new T.MeshStandardMaterial({map,roughness:.96}));
    }
    const stamp=['▲ ▲','G / R','07','◇','↟ ↟','G • R','▼'];
    function cartonClosurePrint(i,tint) {
      const a=i%7, dark=['#453526','#663a28','#425145','#3c4b4d'][i%4];
      return cached(materials,'closure'+i,()=>new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.96,map:texture(256,128,ctx=>{
        ctx.fillStyle='#'+tint.clone().convertLinearToSRGB().getHexString();ctx.fillRect(0,0,128,128);
        for(let k=0;k<500;k++){
          ctx.fillStyle=k%2?'rgba(23,12,6,.07)':'rgba(255,250,221,.13)';
          ctx.fillRect(noise(i+k,2)*128,noise(i+k,3)*128,1+noise(i+k,4)*5,.8);
        }
        // One or two cloth/kraft tape strips; wear, scuffs and uneven folds at the edges.
        ctx.save();ctx.translate(64,64);
        ctx.fillStyle=['#b69b72','#c7ae84','#b39775','#b99b6b','#c6b596','#a78b6f','#c9ae79'][a];ctx.fillRect(-8,-64,16,128);
        ctx.fillStyle='rgba(53,40,32,.34)';ctx.fillRect(-.5,-64,1,128);
        if(a===2||a===5){ctx.fillStyle='#8a7357';ctx.fillRect(-64,-36,128,8);ctx.fillRect(-64,35,128,8);}
        if(a===4){ctx.fillStyle='#c7aa7b88';ctx.fillRect(-64,10,128,12);}ctx.restore();
        ctx.strokeStyle='rgba(68,43,27,.39)';ctx.lineWidth=.9;
        for(const x of [2.5,125.5]){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,128);ctx.stroke();}
        const lx=i%2?8:76,ly=7+Math.floor(noise(i,5)*27);
        ctx.save();ctx.translate(lx,ly);ctx.rotate((noise(i,6)-.5)*.18);ctx.fillStyle='#e8dbc5';ctx.fillRect(0,0,43,23);
        ctx.fillStyle='#37352f';ctx.font='bold 8px monospace';ctx.fillText(String(110+i),3,9);
        for(let k=0;k<14;k++)ctx.fillRect(3+k*2.6,12,noise(i,k+5)*1.8+.65,7);ctx.restore();
        ctx.fillStyle=dark;ctx.font='bold 18px sans-serif';ctx.fillText(stamp[a],i%2?75:10,106);
        if(a===0||a===3){ctx.strokeStyle=dark;ctx.lineWidth=2;ctx.strokeRect(i%2?73:7,87,39,24);}
        ctx.strokeStyle='rgba(44,29,18,.42)';ctx.lineWidth=1.2;
        for(let k=0;k<3;k++){const x=noise(i,k)*120;ctx.beginPath();ctx.moveTo(x,127);ctx.lineTo(x+5,120);ctx.lineTo(x+8,122);ctx.stroke();}
        // Atlas upper right: matte inner kraft liner. Keep the printed exterior at its original 128².
        const inner=tint.clone().convertLinearToSRGB().lerp(new T.Color(0x9d724a),.38);
        ctx.save();ctx.translate(128,0);ctx.scale(1,.5);
        ctx.fillStyle='#'+inner.getHexString();ctx.fillRect(0,0,128,128);
        for(let k=0;k<430;k++){
          ctx.fillStyle=k%2?'rgba(59,40,22,.16)':'rgba(242,219,179,.16)';
          ctx.fillRect(noise(i+k,17)*128,1+noise(i+k,21)*125,1+noise(i+k,9)*5,1);
        }
        ctx.fillStyle='#4e352555';ctx.fillRect(8,1,1,126);
        ctx.fillStyle='#e6c38d55';ctx.fillRect(9,1,2,126);ctx.restore();
        // Atlas lower right: dark wavy medium in between the two thin undyed liners.
        ctx.save();ctx.translate(128,64);ctx.scale(1,.5);
        ctx.fillStyle='#674936';ctx.fillRect(0,0,128,128);
        ctx.strokeStyle='#c6a26c';ctx.lineWidth=10;ctx.beginPath();
        for(let x=0;x<129;x++)ctx.lineTo(x,64+44*Math.sin(x*Math.PI/4));ctx.stroke();
        ctx.fillStyle='#d0a773';ctx.fillRect(0,0,128,10);ctx.fillRect(0,118,128,12);ctx.restore();
      })}));
    }
    const shadow=(()=>{const tex=texture(32,32,c=>{const gd=c.createRadialGradient(16,16,1,16,16,16);gd.addColorStop(0,'rgba(33,20,15,.73)');gd.addColorStop(.63,'rgba(33,20,15,.36)');gd.addColorStop(1,'rgba(33,20,15,0)');c.fillStyle=gd;c.fillRect(0,0,32,32);});const m=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});own.add(m);return m;})();
    const cardTop=cached(geometry,'carton-top',()=>new T.PlaneGeometry(1,1));
    function sideStock(i,base){
      const k='parcel-side'+i;if(materials.has(k))return materials.get(k);
      return painted(k,texture(96,64,c=>{
        c.fillStyle='#'+base.color.clone().convertLinearToSRGB().getHexString();c.fillRect(0,0,96,64);
        for(let j=0;j<96;j+=2){c.fillStyle='rgba(58,39,26,.05)';c.fillRect(j,0,.65,64);}
        c.strokeStyle='rgba(61,38,24,.36)';c.lineWidth=1.15;
        for(let j=0;j<3;j++){const x=noise(i,j*3)*90;c.beginPath();c.moveTo(x,64);c.lineTo(x+3,55);c.lineTo(x+2,52-noise(i,j)*5);c.stroke();}
        c.fillStyle='rgba(232,204,159,.30)';c.fillRect(0,60,96,3);
        if(i%3!==0){c.fillStyle='rgba(212,185,140,.56)';c.fillRect(i%3===1?38:55,0,10,18);}
        if(i%4===1){c.fillStyle='#5b4636';c.font='bold 11px monospace';c.fillText('↑ ↑',6,51);}
      }));
    }
    const paperCopy={
      en:{title:'City Gazette',columns:['city press','field notes','weather','neighborhood','afternoon','roundup']},
      he:{title:'חדשות העיר',columns:['חדשות','רשימות','מזג אוויר','שכונה','אחר הצהריים','סיכום']},
      ru:{title:'Вести города',columns:['новости','заметки','погода','район','днём','обзор']}
    };
    const print=()=>cached(materials,'newsprint',()=>{
      const copy=paperCopy[root.app?.lang]||paperCopy.en;
      const map=texture(128,128,c=>{
        c.fillStyle='#c2bdb2';c.fillRect(0,0,128,128);
        for(let i=0;i<350;i++){
          c.fillStyle=i%2?'rgba(70,61,49,.13)':'rgba(233,222,193,.19)';
          c.fillRect(noise(i,14)*128,noise(i,20)*128,1+noise(i,1)*4,1);
        }
        c.fillStyle='#464747';c.font='bold 16px Georgia';
        c.fillText(copy.title,8,21);c.fillRect(7,25,114,1);
        c.fillStyle='#686760';c.fillRect(85,32,33,26);
        for(let y=0;y<12;y++)for(let x=0;x<16;x++){
          const v=82+Math.floor(noise(x+y*16,6)*62+19*Math.sin(x*.71+y*.43));
          c.fillStyle='rgb('+v+','+v+','+v+')';c.fillRect(86+x*2,33+y*2,2,2);
        }
        const words=copy.columns;
        for(let i=0;i<3;i++)for(let j=0;j<16;j++){
          if(i===2&&j<5)continue;
          c.fillStyle=j%6?'rgba(67,68,67,.63)':'rgba(51,50,50,.83)';
          c.font=(j%6?'':'bold ')+(j%6?4:5)+'px Georgia';
          c.fillText(words[(i*7+j)%words.length]+' · '+words[(i+j+4)%words.length],8+i*38,34+j*5.4,32-noise(j,i)*6);
        }
      });
      return new T.MeshStandardMaterial({map,roughness:1,side:T.DoubleSide,vertexColors:true});
    });
    function newspaper(id,w,d,h){
      const P=[],UV=[],C=[],indices=[],size=6;
      for(let q=0;q<4;q++){
        const base=P.length/3,signX=q%2?1:-1,signZ=q<2?1:-1,seed=id*7+q;
        const angle=(noise(seed,15)-.5)*.60+(q%2?.14:-.09),cs=Math.cos(angle),sn=Math.sin(angle);
        const x0=signX*w*.326,z0=signZ*d*.339,rx=w*(.120+.022*noise(seed,8)),rz=d*(.097+.035*noise(seed,9));
        const alt=(noise(seed,10)-.5)*.024;
        for(let iz=0;iz<size;iz++)for(let ix=0;ix<size;ix++){
          const u=ix/(size-1),v=iz/(size-1),n=iz*size+ix;
          // Compress the torn perimeter unevenly. Sharp alternate ridges, rounded high spots and
          // lower creases mimic a squeezed piece, with no pristine planar triangle decoration.
          const x=(u-.5)*2*rx*(.87+.26*noise(seed,12+iz))+(noise(seed,30+n)-.5)*rx*.35;
          const z=(v-.5)*2*rz*(.82+.31*noise(seed,22+ix))+(noise(seed,69+n)-.5)*rz*.34;
          const edge=Math.max(Math.abs(2*u-1),Math.abs(2*v-1));
          const ridge=Math.sin(ix*2.83+iz*.79+q)*Math.cos(iz*1.64-ix*.46);
          const tuck=.5+.5*Math.sin(iz*.91+ix*.38+q);
          const lift=.045*(1-edge*.72)+ridge*.033+tuck*.022;
          P.push(x0+x*cs-z*sn,Math.min(h*.69,h*.50+alt+lift),z0+x*sn+z*cs);
          UV.push(.04+u*.92,.035+v*.93);
          const fade=.77+ridge*.14+noise(seed,120+n)*.12;C.push(fade,fade,fade);
        }
        for(let iz=0;iz<size-1;iz++)for(let ix=0;ix<size-1;ix++){
          const a=base+iz*size+ix,b=a+size;
          if((iz+ix+q)%2)indices.push(a,b,a+1,a+1,b,b+1);else indices.push(a,b,b+1,a,b+1,a+1);
        }
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(UV,2));geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
      geo.setIndex(indices);
      const wrinkled=geo.toNonIndexed();geo.dispose();wrinkled.computeVertexNormals();own.add(wrinkled);
      const shreds=new T.Mesh(wrinkled,print());shreds.name='Crumpled newsprint';return shreds;
    }
    function corrugatedPanel(i,w,d,span,length,side,major,liner){
      const p=[],uv=[],delta=.0085,steps=5,cells=steps-1;
      const point=(t,f,face)=>{
        // Keep the scored fold straight. Dents grow toward the loose corners, not into the hinge.
        const edge=Math.pow(t,1.6),corner=Math.pow(Math.abs(2*f-1),2)*edge;
        const along=length*t+(noise(i,30+Math.round(f*10))-.48)*.012*edge;
        const across=span*(f-.5)+(noise(i,67+Math.round(t*10))-.48)*.014*corner;
        const y=face*delta/2+edge*(Math.sin(t*4.4+f*10+i)*.006+corner*.009);
        return major ? [-side*along,y,across] : [across,y,-side*along];
      };
      const faceUV=(t,f,v,outer)=>{
        if(!outer||!major)return [.514+.465*t,.521+.463*f];
        const u=(v[0]+side*w*.5)/w+.5,z=v[2]/d+.5;
        return [Math.max(.002,Math.min(.495,u*.5)),Math.max(.007,Math.min(.993,1-z))];
      };
      const triangle=(a,b,c,ua,ub,uc,up=0)=>{
        const cross=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
        if(up&&up*cross<0){[b,c]=[c,b];[ub,uc]=[uc,ub];}
        p.push(...a,...b,...c);uv.push(...ua,...ub,...uc);
      };
      for(const face of [-1,1])for(let x=0;x<cells;x++)for(let y=0;y<cells;y++){
        const samples=[[x/cells,y/cells],[(x+1)/cells,y/cells],[(x+1)/cells,(y+1)/cells],[x/cells,(y+1)/cells]];
        const q=samples.map(([t,f])=>point(t,f,face)),a=samples.map(([t,f],i)=>faceUV(t,f,q[i],face>0));
        triangle(q[0],q[1],q[2],a[0],a[1],a[2],face);triangle(q[0],q[2],q[3],a[0],a[2],a[3],face);
      }
      for(const edge of [s=>[1,s],s=>[s,0],s=>[s,1]])for(let k=0;k<cells;k++){
        const a=edge(k/cells),b=edge((k+1)/cells),p1=point(...a,1),p2=point(...b,1),p3=point(...b,-1),p4=point(...a,-1);
        const u0=.505+(k%2)*.238,u1=u0+.236;
        triangle(p1,p2,p3,[u0,.489],[u1,.489],[u1,.015]);triangle(p1,p3,p4,[u0,.489],[u1,.015],[u0,.015]);
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.computeVertexNormals();own.add(geo);
      return new T.Mesh(geo,liner);
    }
    function closure(carton,i,w,d,h,liner){
      const mains=[],ends=[];
      for(const side of [-1,1]){
        const a=g(),b=g();a.name=side<0?'Left major cardboard flap':'Right major cardboard flap';
        b.name=side<0?'Rear inner cardboard flap':'Front inner cardboard flap';
        a.position.set(side*w*.5,h+.006,0);b.position.set(0,h-.010,side*d*.5);
        a.add(corrugatedPanel(i+(side<0?1:97),w,d,d-.006,w*.5-.0048,side,true,liner));
        b.add(corrugatedPanel(i+side*17,w,d,w-.045,d*(side<0?.29:.24),side,false,liner));
        carton.add(a,b);mains.push([a,side]);ends.push([b,side]);
      }
      const phase=(x,from,to)=>{const n=Math.max(0,Math.min(1,(x-from)/(to-from)));return n*n*(3-2*n);};
      const fold=u=>{
        // Break the split tape at the middle, open the two major leaves, then clear the
        // lower ends. Traversing the same path in reverse keeps closing order physical.
        mains.forEach(([a,side],k)=>{
          a.rotation.z=-side*phase(u,k*.10,.89+k*.10)*openAngles.major[k];
        });
        ends.forEach(([b,side],k)=>{
          b.visible=u>.19; // at rest they are tucked underneath the meeting major flaps
          b.rotation.x=side*phase(u,.35+k*.06,1)*openAngles.end[k];
        });
      };
      fold(0);return {fold,mains,ends};
    }
    function carton(i) {
      const p=g(), idx=Math.floor(noise(i,14)*profiles.length),[w,d,h]=profiles[idx], wall=.029,
        outside=cardboard[Math.floor(noise(i,11)*cardboard.length)],sideMat=sideStock(i,outside);
      const shade=mesh(p,cardTop,.035,.008,.047,w*1.55,d*1.52,1,shadow);shade.rotation.x=-Math.PI/2;
      box(p,0,.043,0,w,.05,d,inside);
      for(const side of [-1,1]){box(p,side*(w-wall)/2,h*.5,0,wall,h,d,sideMat);box(p,0,h*.5,side*(d-wall)/2,w,h,wall,sideMat);}
      const flaps=closure(p,i,w,d,h,cartonClosurePrint(i,outside.color));
      const packing=g();p.add(packing);packing.visible=false;
      packing.add(newspaper(i,w,d,h));
      batch(p);return {group:p,flaps,packing,h};
    }
    const pos=(i)=>{
      // Real clusters and small aisles, rather than a rectangular memory-card matrix.
      const rows=[4,4,5,4,4,3],starts=[0,4,8,13,17,21],row=starts.findIndex((v,j)=>i>=v&&i<v+rows[j]);
      const cols=rows[row],col=i-starts[row],aisle=row>=4,step=(aisle?3.87:6.05)/cols;
      const cellX=(col-(cols-1)/2)*step-(aisle?.685:0),cellZ=-2.57+row*1.59+(row===5?.26:0);
      const halfWidth=step*.483, dx=(noise(i,1)-.5)*step*.15,dz=(noise(i,2)-.5)*.30;
      const yaw=(noise(i,10)-.5)*.69, [w,d]=profiles[Math.floor(noise(i,14)*profiles.length)];
      const c=Math.abs(Math.cos(yaw)),r=Math.abs(Math.sin(yaw));
      const preferred=(aisle?(cols===4?1.25:1.48):cols===5?1.30:1.52)*(1+(noise(i,7)-.5)*.09);
      // Bound the complete flap sweep inside its bay, not just the closed box.
      // The stiff leaves are open past upright, but never enter a neighbour's bay.
      const openW=w*(1-Math.cos(openAngles.major[1]))+.025;
      const openD=d*(1-.58*Math.cos(openAngles.end[1]))+.025;
      const footW=openW*c+openD*r,footD=openW*r+openD*c;
      const scale=Math.min(preferred,2*(halfWidth-Math.abs(dx)-.057)/footW,
        2*(.765-Math.abs(dz)-.077)/footD);
      return {x:cellX+dx,z:cellZ+dz,yaw,cellX,cellZ,halfWidth,scale,footW,footD};
    };
    // Three shelves at distinct heights. Put stock on the real plank (not the floor).
    const rack={left:-1.54,right:2.91,z:-4.54,height:[.27,1.12,1.97]}, rackOffset=0;
    const handler=Object.freeze({x:2.22,z:7.65});
    let handlerShadow = null;
    const setHandlerGround = (x,z) => { if(handlerShadow){handlerShadow.position.x=x;handlerShadow.position.z=z;} };
    const shelfPoint=(slot,side)=>{
      const row=Math.floor(slot/4), col=slot%4;
      return new T.Vector3(rackOffset+rack.left+.59+col*1.08+(side?1:-1)*.20,rack.height[row]+.05,rack.z-.26*row+.05);
    };
    // All immobile architecture uses shared instanced geometry, not one draw per board/bolt.
    function batch(parent){
      parent.updateMatrixWorld(true);
      const batches=new Map(),source=[...parent.children];
      for(const n of source){if(!n.isMesh)continue;const k=n.geometry.uuid+n.material.uuid;
        if(!batches.has(k))batches.set(k,[]);batches.get(k).push(n);}
      for(const children of batches.values()){
        if(children.length<2)continue;const first=children[0],inst=new T.InstancedMesh(first.geometry,first.material,children.length);
        children.forEach((n,i)=>{inst.setMatrixAt(i,n.matrix);parent.remove(n);});parent.add(inst);
      }
    }
    function stage(scene){
      const p=g();scene.add(p);
      const feet=mesh(p,cardTop,handler.x,.006,handler.z,1.06,.40,1,shadow);feet.rotation.x=-Math.PI/2;handlerShadow=feet;
      const wood=(key,tint)=>painted(key,texture(64,256,c=>{
        c.fillStyle=tint;c.fillRect(0,0,64,256);
        for(let i=0;i<63;i++){c.beginPath();c.strokeStyle=i%4?'rgba(49,24,12,.054)':'rgba(255,218,146,.067)';c.lineWidth=.7+noise(i,9);const x=noise(i,2)*64;c.moveTo(x,0);c.bezierCurveTo(x-2,80,x+4,135,x+1,256);c.stroke();}
      }));
      const floor=['#885a3d','#7b5138','#966b49','#815a3e'].map((v,i)=>wood('floor'+i,v));
      box(p,0,-.09,0,15,.12,19,mat(0x402c22));
      for(let col=0;col<26;col++)for(let row=-3;row<4;row++){const z=row*2.87+((col*7)%5)*.49;
        box(p,-7.12+col*.565,-.033,z,.556,.023,2.854,floor[(col*5+row+12)%4]);}
      // Same vocabulary as Bruno's main hall: warm exposed brick, navy
      // wainscot and oxblood-painted steel, with purpose-built boxing storage.
      const brick=painted('stockroom-masonry',texture(1024,256,c=>{
        c.fillStyle='#5c4642';c.fillRect(0,0,1024,256);
        const reds=['#a56c57','#a8725c','#975e4e','#b27a62','#9c654f','#ad765e'];
        for(let y=0;y<9;y++)for(let x=-1;x<22;x++){
          const u=x*49+(y%2)*24,v=y*29;
          c.fillStyle=reds[Math.floor(noise(y*29+x+62,3)*reds.length)];
          c.fillRect(u+1,v+1,47,26);c.fillStyle='#e5b59a35';c.fillRect(u+2,v+2,45,2);
          c.fillStyle='#523a362c';c.fillRect(u+2,v+24,46,2);
          for(let k=0;k<7;k++){c.fillStyle=k%2?'#f6c5aa27':'#522f222b';c.fillRect(u+5+noise(x+y+k+30,1)*39,v+5+noise(y*7+k+3,7)*17,2+k%3,1);}
        }
      }));
      const navy=mat(0x273843), iron=mat(0x2d3032,.27), trim=mat(0xa3a398,.34);
      box(p,0,2.15,-5.73,15,4.3,.18,brick);
      box(p,0,.62,-5.59,15,1.24,.06,navy);
      box(p,0,1.26,-5.54,15,.048,.04,trim);
      box(p,0,.09,-5.51,15,.18,.08,iron);

      const loadingDoor=g();loadingDoor.name='Gym lockers';p.add(loadingDoor);
      const locker=mat(0x383f41,.25), lockerInset=mat(0x555955,.24);
      box(loadingDoor,-2.70,1.01,-5.16,1.44,2.02,.73,locker);
      for(const x of [-3.04,-2.36]){
        box(loadingDoor,x,1.035,-4.776,.627,1.89,.046,lockerInset);
        for(let i=0;i<6;i++)box(loadingDoor,x,1.72-i*.045,-4.747,.265,.012,.008,iron);
        box(loadingDoor,x+.20,1.12,-4.731,.038,.17,.033,trim);
        box(loadingDoor,x,1.88,-4.745,.128,.050,.009,trim);
      }
      for(const x of [-3.27,-2.14])box(loadingDoor,x,.045,-4.9,.13,.09,.18,iron);

      const placard=painted('stockroom-boxing-placard',texture(512,176,c=>{
        c.fillStyle='#23282d';c.fillRect(0,0,512,176);
        c.strokeStyle='#c9a66d';c.lineWidth=3;c.strokeRect(8,8,496,160);
        c.fillStyle='#e0caa0';c.textAlign='center';c.font='bold 46px Georgia';
        c.fillText('GLORY OF THE RING',256,72);
        c.fillStyle='#bd5143';c.fillRect(194,111,124,4);c.fillRect(222,127,68,3);
        for(const x of [159,353]){c.fillStyle='#c6a872';c.beginPath();c.moveTo(x,101);c.lineTo(x+12,113);c.lineTo(x,125);c.lineTo(x-12,113);c.closePath();c.fill();}
      }));
      box(p,.71,2.96,-5.55,3.67,1.14,.09,iron);
      box(p,.71,2.96,-5.49,3.57,1.04,.03,placard);
      const gold=mat(0xc8a36a,.42), leather=mat(0x77332d), welt=mat(0xa24f45), canvas=mat(0xe5d5b6);
      function hanger(x,side){
        const h=g();h.name='Hanging boxing glove';p.add(h);h.position.set(x,2.55,-5.34);h.rotation.z=side*.14;
        box(h,0,.65,0,.026,.47,.028,gold);
        box(h,0,.28,.07,.23,.23,.19,welt);
        box(h,0,.35,.075,.225,.060,.20,canvas);
        oval(h,-side*.04,-.05,.10,.39,.56,.31,leather);
        oval(h,side*.13,.067,.14,.16,.26,.19,welt);
      }
      box(p,-2.57,3.14,-5.45,1.21,.18,.13,iron);
      hanger(-2.84,-1);hanger(-2.30,1);

      // Three clear, load-bearing levels; contents use the very same rack
      // coordinates. Toe plates and braces make the rack distinct from UI.
      const rackGroup=g();rackGroup.name='Boxing storage rack';rackGroup.position.x=rackOffset;p.add(rackGroup);
      const ply=wood('gym-rack-laminate','#79634e'), steel=mat(0x762f2a,.28), endCap=mat(0x353535,.2);
      for(const x of [rack.left,rack.right])for(const z of [rack.z-.51,rack.z+.29]){
        box(rackGroup,x,1.13,z,.103,2.25,.105,steel);
        box(rackGroup,x,.045,z,.178,.081,.198,endCap);
        box(rackGroup,x,2.267,z,.112,.046,.112,endCap);
      }
      for(const side of [-1,1]){
        const strap=box(rackGroup,.685,1.13,rack.z-.55,.057,4.86,.04,iron);strap.rotation.z=side*1.13;
      }
      for(let i=0;i<3;i++){
        const z=rack.z-.26*i,y=rack.height[i],mid=(rack.left+rack.right)/2;
        box(rackGroup,mid,y,z,4.39,.081,.62,ply);
        box(rackGroup,mid,y-.054,z+.317,4.44,.145,.070,steel);
        box(rackGroup,mid,y-.062,z-.319,4.43,.116,.068,iron);
        for(const x of [rack.left+.056,rack.right-.056]){
          box(rackGroup,x,y-.08,z,.095,.12,.73,iron);
          box(rackGroup,x,y-.041,z+.362,.042,.044,.016,trim);
        }
      }
      batch(rackGroup);batch(loadingDoor);batch(p);return p;
    }
    function dispose() { for (const o of [...materials.values(), ...geometry.values(), ...own]) o.dispose(); }
    return {gear,carton,stage,pos,shelfPoint,handler,setHandlerGround,rackOffset,dispose};
  }
  const api={kit};
  if(typeof module!=='undefined')module.exports=api;else root.GymDeliveryArt=api;
})(typeof globalThis==='object'?globalThis:this);
