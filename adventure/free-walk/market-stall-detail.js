/* Authored Market Row stalls. Optional assets, stable counter collision, only two close decorations. */
(() => {
  'use strict';
  const BASE = './assets/street/city-review/market-stalls-v1/';
  // Measured against the ~2 m player. The same transform applies to the art and colliders.
  const profile = Object.freeze({ x:1.06, y:.92, z:1.02, row:4.80 });
  const banks = Object.freeze([
    // West entrance, Hazel's courtyard, then the east market hall: gaps are intentional cross-passages.
    { side:-1, x:[-53,-47,-41,-15,-10,-5,5,10,15,30,38,47,58,67], kinds:['baker','olive','spice','textile','baker','olive','spice','textile','baker','fish','olive','spice','baker','textile'] },
    { side: 1, x:[-51,-45,-39,-15,-10,-5,5,10,15,33,41,50], kinds:['fish','textile','olive','spice','fish','baker','olive','textile','fish','baker','fish','textile'] }
  ].map(bank=>Object.freeze({side:bank.side,x:Object.freeze(bank.x),kinds:Object.freeze(bank.kinds)})));
  const slots = Object.freeze(Object.fromEntries(banks.flatMap(bank=>bank.x.map((x,i)=>[bank.side+':'+x,bank.kinds[i]]))));
  const titles = Object.freeze({ baker: 'BAKERY', fish: 'FISH MARKET', spice: 'SPICES & GRAINS', olive: 'OLIVES & PICKLES', textile: 'TEXTILES' });
  const ids = [...new Set(Object.values(slots))];
  const loaded = new Map(), request = new Map(), batched = new WeakMap();
  // Remove the old high fabric panels from the vendor mesh only. Upright
  // posts, the lower faces of the frame and all merchandise stay intact.
  // GLB accessors are not aligned to the street: inspect the transformed Y.
  function withoutOldCanopy(source,T) {
    const v=new T.Vector3(), kept=[];
    source.updateMatrixWorld(true);
    source.traverse(o=>{
      const g=o.geometry,p=g?.attributes?.position;
      if(!o.isMesh||!p)return;
      const index=g.index,h=Array.from({length:p.count},(_,i)=>v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).y);
      const count=index?.count||p.count,a=[];
      for(let i=0;i+2<count;i+=3){
        const e=index?index.getX(i):i,f=index?index.getX(i+1):i+1,k=index?index.getX(i+2):i+2;
        if(Math.min(h[e],h[f],h[k])<2.28)a.push(e,f,k);
      }
      if(a.length<count)kept.push([o,a]);
    });
    for(const [o,a] of kept){
      if(!a.length){o.parent?.remove(o);continue;}
      // This is the rig-free shop prop, not a player character mesh.
      const original=o.geometry;
      o.geometry=original.clone();o.geometry.setIndex(a);o.geometry.setDrawRange(0,a.length);
      original.dispose();
    }
    return source;
  }
  // One shared, rig-free geometry per finish family, not 11–16 draw calls per authored table.
  // These shipped stalls have only opaque flat materials. Unfamiliar textured art stays intact.
  function phoneModel(source,T) {
    if (batched.has(source)) return batched.get(source);
    const bins=new Map(), v=new T.Vector3(), n=new T.Vector3(), normalMatrix=new T.Matrix3();
    let compatible=true; source.updateMatrixWorld(true);
    source.traverse(o=>{
      if(!o.isMesh)return;
      const m=o.material, g=o.geometry, p=g?.attributes.position, q=g?.attributes.normal;
      if(!m?.color||m.map||m.normalMap||m.alphaMap||m.emissiveMap||m.roughnessMap||m.metalnessMap||m.transparent||m.vertexColors||!p||!q){compatible=false;return;}
      const key=m.metalness>.33?'metal':m.roughness<.48?'glaze':'matte';
      if(!bins.has(key))bins.set(key,{p:[],n:[],c:[]});
      const a=bins.get(key),idx=g.index;colorMesh(o,m,p,q,idx,a);
    });
    function colorMesh(o,m,p,q,idx,a){
      normalMatrix.getNormalMatrix(o.matrixWorld);
      for(let j=0,N=idx?.count||p.count;j<N;j++){
        const k=idx?idx.getX(j):j;
        v.fromBufferAttribute(p,k).applyMatrix4(o.matrixWorld);n.fromBufferAttribute(q,k).applyNormalMatrix(normalMatrix);
        a.p.push(v.x,v.y,v.z);a.n.push(n.x,n.y,n.z);a.c.push(m.color.r,m.color.g,m.color.b);
      }
    }
    if(!compatible||!bins.size)return source;
    const group=new T.Group();
    for(const [key,a] of bins){
      const g=new T.BufferGeometry();for(const [k,v] of [['position',a.p],['normal',a.n],['color',a.c]])g.setAttribute(k,new T.Float32BufferAttribute(v,3));
      g.computeBoundingSphere();
      const m=new T.MeshStandardMaterial({vertexColors:true,roughness:key==='glaze'?.35:key==='metal'?.56:.82,metalness:key==='metal'?.38:0,side:T.DoubleSide});
      group.add(new T.Mesh(g,m));
    }
    batched.set(source,group);return group;
  }
  function load(id, detail) {
    const key = id + '-' + detail, T = window.THREE;
    if (!T?.GLTFLoader || !ids.includes(id)) return Promise.resolve(null);
    if (loaded.has(key)) return Promise.resolve(loaded.get(key));
    if (request.has(key)) return request.get(key);
    const p = new Promise(resolve => {
      new T.GLTFLoader().load(BASE + key + '.glb', resolve, undefined, () => resolve(null));
    }).then(g => g?.scene || null, () => null).then(scene => {
      request.delete(key); // keep successful geometry, not permanent failed requests
      if (scene) loaded.set(key, withoutOldCanopy(scene,T));
      return scene;
    });
    request.set(key,p); return p;
  }
  const prepare = () => Promise.all(ids.map(id => load(id, 'mid')));
  function create(c, id, x, z, yaw, options = null) {
    const T = window.THREE, art = loaded.get(id + '-mid');
    if (!T || !ids.includes(id) || (!art && !options?.placeholder)) return null;
    const root = new T.Group(); root.scale.set(profile.x,profile.y,profile.z); root.name = 'Market stall ' + id; root.position.set(x,0,z); root.rotation.y = yaw;
    const prep = (source,compact) => { const clone = (compact?phoneModel(source,T):source).clone(true); clone.traverse(m => { if (m.isMesh) { m.userData.fwSolid=false; m.castShadow=false; m.receiveShadow=true; } }); return clone; };
    const solid = new T.Mesh(new T.BoxGeometry(2.60,1.03,1.23), new T.MeshBasicMaterial({visible:false,colorWrite:false,depthWrite:false}));
    solid.name='Market counter collision'; solid.position.y=.515; solid.userData.fwSolid=true;
    let mid, hi, placeholder, timer, alive=true, want=false, fetchingHi=false, attempts=0;
    const item = {root,detail,near:false,id,ready:false,dispose};
    function install(source) {
      if (!alive || mid || !source) return;
      if (placeholder) {
        root.remove(placeholder);
        placeholder = null;
      }
      mid = prep(source,true); mid.name = 'Authored mid stall ' + id; root.add(mid); item.ready=true;
      options?.onReady?.();
      if (want) detail(true);
    }
    function populate() {
      if (!alive || mid || !options) return;
      attempts++;
      load(id, 'mid').then(source => {
        if (!alive) return;
        if (source) install(source);
        else if (attempts < 3) timer=setTimeout(populate, attempts * 1200);
      });
    }
    if (art) install(art);
    else { placeholder=options.placeholder();if(placeholder)root.add(placeholder); }
    root.add(solid); c.group.add(root);
    c.disposables.push(solid.geometry,solid.material);
    // Keep identical blockers before/after the art swap so the already-baked height grid stays valid.
    const g = new T.BoxGeometry(.10,2.35,.10); c.disposables.push(g);
    for (const px of [-1.37,1.37]) for (const pz of [-.77,.74]) {
      const post = new T.Mesh(g,solid.material); post.position.set(px,1.175,pz); post.userData.fwSolid=true; post.name='Market stall post collision'; root.add(post);
    }
    if (!art) populate();
    function detail(on) {
      want=on;
      if (on && mid && id!=='textile' && !hi && !fetchingHi) {
        fetchingHi=true; load(id,'near').then(v => {
          fetchingHi=false;
          if (!v || !alive || !root.parent) return;
          hi=prep(v,false); hi.name='Authored near stall ' + id; root.add(hi); hi.visible=want; mid.visible=!want;
        });
      }
      if (hi) { hi.visible=on; mid.visible=!on; }
    }
    function dispose() {
      alive=false; if (timer !== undefined) clearTimeout(timer);
    }
    return item;
  }
  const where = new (window.THREE.Vector3)();
  function update(items,p,cap=2) {
    const list=items.map(e=>{e.root.getWorldPosition(where);return{e,d:Math.hypot(p.x-where.x,p.z-where.z)};});
    const near=list.filter(o=>o.d<=(o.e.near?10:8)).sort((a,b)=>a.d-b.d).slice(0,cap);
    for (const {e} of list){let next=near.some(q=>q.e===e);if(next!==e.near){e.near=next;e.detail(next);}}
  }
  window.FreeWalkMarketStalls = {prepare,create,update,slots,titles,profile,banks};
})();
