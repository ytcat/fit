/* The small things of a living street in the opening film (GOTR-0097): soft clouds drifting in the sky, people (one with a
 * dog) walking on the far pavement, pigeons that peck on the pavement and flap off when the Fighter comes close, leaves and
 * a little litter, and a cheap shadow stand-in for a character (real sun shadows, see dream-scenes.js). Everything is low-poly
 * and batched: each walker and the dog are ONE skinned mesh (one draw call), the pigeons three instanced meshes, the litter
 * one mesh, each cloud one sprite. Built when the street film plays, disposed with it.
 *
 *   StreetLife.build(scene, { level, track? }) -> { group, update(dt, t, fighter), level(n), stats(), dispose() }
 *       level 2 = everything, 1 = clouds and litter only (phones that cannot keep up), 0 = nothing
 *       update: dt seconds, t scene seconds (pigeons take off from the Fighter's position; going back in time resets them),
 *       fighter = world position of the Fighter's root (or null); track = [[t, x, z], ...] the Fighter's path sampled from
 *       the script (then a seek gives the same pigeons as playing through), else the positions seen so far
 *   StreetLife.shadowProxy(rig) -> SkinnedMesh   capsules on the rig's own skeleton, drawn only into the sun's shadow map
 *       (layer 1, the shadow camera sees it; the film camera does not): a 3k-triangle shadow instead of the 340k-triangle body
 *       and its 200 fur and clothing meshes. StreetLife.SHADOW_LAYER = 1.
 *   StreetLife.walkers / pigeons (data, tests) ; StreetLife.pigeonState(flock, t, fighterPositions) is pure (tests).
 * World: the 'dream_street' set (x along the street, road y -0.15 between z -3.5 and 3.5, far pavement z < -3.6, y 0). */
(() => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, SHADOW_LAYER = 1;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const rnd = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  /* ---------------------------------------------------------------- one skinned mesh from rigid parts */
  /** parts: [geometry (already placed in bind space), bone index, colour]; bones: [{ name, parent, at: [x, y, z] world rest }] */
  function rigidSkin(bones, parts, material, smoothParts = false) {
    const bs = bones.map(b => { const o = new THREE.Bone(); o.name = b.name; return o; });
    bones.forEach((b, i) => { const p = b.parent >= 0 ? bones[b.parent].at : [0, 0, 0]; bs[i].position.set(b.at[0] - p[0], b.at[1] - p[1], b.at[2] - p[2]); if (b.parent >= 0) bs[b.parent].add(bs[i]); });
    const pos = [], nor = [], col = [], si = [], sw = [], idx = []; let base = 0; const c = new THREE.Color();
    const palette=new Map();
    for (const [g0, bone, color, bind] of parts) {
      const g = !smoothParts && g0.index ? g0.toNonIndexed() : g0;
      if (!smoothParts || !g.attributes.normal) g.computeVertexNormals();
      const P = g.attributes.position, N = g.attributes.normal;
      if(typeof color!=='function')c.set(color).convertSRGBToLinear();
      for (let i = 0; i < P.count; i++) {
        const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
        pos.push(x,y,z);nor.push(N.getX(i),N.getY(i),N.getZ(i));
        if(typeof color==='function'){
          const hex=color(x,y,z);
          if(!palette.has(hex))palette.set(hex,new THREE.Color(hex).convertSRGBToLinear());
          c.copy(palette.get(hex));
        }
        col.push(c.r,c.g,c.b);
        const weights=bind?.(y);
        if(weights){si.push(bone,weights[0],0,0);sw.push(1-weights[1],weights[1],0,0);}
        else{si.push(bone,0,0,0);sw.push(1,0,0,0);}
      }
      if (smoothParts) {
        if (g.index) for (const i of g.index.array) idx.push(base + i);
        else for (let i = 0; i < P.count; i++) idx.push(base + i);
      }
      base += P.count; if (g !== g0) g.dispose(); g0.dispose();
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    if (smoothParts) { geo.setIndex(idx); geo.computeBoundingSphere(); }
    const mesh = new THREE.SkinnedMesh(geo, material); mesh.add(bs[0]); mesh.bind(new THREE.Skeleton(bs)); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData.bones = Object.fromEntries(bs.map(b => [b.name, b])); return mesh;
  }
  const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)));
  const cyl = (r0, r1, h, n = 7) => new THREE.CylinderGeometry(r0, r1, h, n, 1);
  const ball = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);

  /* ---------------------------------------------------------------- people of the city: animal heads, everyday clothes */
  const HUMAN = [
    { name: 'root', parent: -1, at: [0, 0, 0] }, { name: 'hips', parent: 0, at: [0, .95, 0] }, { name: 'spine', parent: 1, at: [0, 1.18, 0] }, { name: 'head', parent: 2, at: [0, 1.6, 0] },
    { name: 'thighL', parent: 1, at: [-.1, .93, 0] }, { name: 'shinL', parent: 4, at: [-.1, .5, 0] }, { name: 'thighR', parent: 1, at: [.1, .93, 0] }, { name: 'shinR', parent: 6, at: [.1, .5, 0] },
    { name: 'armL', parent: 2, at: [-.21, 1.52, 0] }, { name: 'foreL', parent: 8, at: [-.23, 1.24, 0] }, { name: 'armR', parent: 2, at: [.21, 1.52, 0] }, { name: 'foreR', parent: 10, at: [.23, 1.24, 0] }
  ];
  function walker(o) {
    const parts = [], P = (g, b, c) => parts.push([g, b, c]), B = Object.fromEntries(HUMAN.map((b, i) => [b.name, i]));
    P(at(cyl(.15, .16, .5, 8), 0, 1.33, 0, 0, 0, 0, 1, 1, .68), B.spine, o.top); P(at(cyl(.16, .15, .22, 8), 0, 1.03, 0, 0, 0, 0, 1, 1, .7), B.hips, o.legs);
    if (o.coat) P(at(cyl(.17, .21, .55, 8), 0, 1.08, 0, 0, 0, 0, 1, 1, .72), B.spine, o.top);
    P(at(ball(.125), 0, 1.74, .01, 0, 0, 0, 1, 1.05, 1), B.head, o.fur); P(at(ball(.06, 6, 4), 0, 1.71, .11, 0, 0, 0, 1, .8, 1), B.head, o.muzzle || o.fur); P(at(ball(.018, 4, 3), 0, 1.73, .17), B.head, '#1b1512');
    if (o.ears === 'long') for (const s of [-1, 1]) P(at(ball(.035, 5, 4), s * .05, 1.93, -.01, 0, 0, s * -.15, 1, 3.2, .55), B.head, o.fur);
    else for (const s of [-1, 1]) P(at(ball(.04, 5, 4), s * .095, 1.84, -.01, 0, 0, 0, 1, 1, .5), B.head, o.fur);
    for (const [s, th, sh, ar, fo] of [[-1, B.thighL, B.shinL, B.armL, B.foreL], [1, B.thighR, B.shinR, B.armR, B.foreR]]) {
      P(at(cyl(.075, .062, .44), s * .1, .71, 0), th, o.legs); P(at(cyl(.058, .05, .44), s * .1, .29, 0), sh, o.legs); P(at(new THREE.BoxGeometry(.1, .08, .25), s * .1, .045, .05), sh, o.shoes);
      P(at(cyl(.055, .048, .3), s * .22, 1.38, 0, 0, 0, s * .06), ar, o.top); P(at(cyl(.044, .04, .26), s * .235, 1.11, 0), fo, o.sleeve ? o.top : o.fur); P(at(ball(.045, 5, 4), s * .24, .96, .01), fo, o.fur);
    }
    if (o.bag) P(at(new THREE.BoxGeometry(.08, .26, .3), .27, 1.0, -.02), B.foreR, o.bag);
    const mesh = rigidSkin(HUMAN, parts, new THREE.MeshStandardMaterial({ vertexColors: true, skinning: true, roughness: .85 })); mesh.name = 'walker ' + o.id; return mesh;
  }
  // Town-only residents. The introductory film and bus still call walker()
  // above with their original roster. Fixed color blocks and shapes read at
  // phone scale without textures or attaching separate drawables.
  const civilianLooks = [
    { id:'harbor hare', species:'hare', coat:'duffle', fur:'#b7aa9a', light:'#e8ded1', top:'#254f58', trim:'#c9a471', inset:'#538a8a', legs:'#353d52', shoes:'#5a4238', carry:'satchel', fit:.90 },
    { id:'copper fox', species:'fox', coat:'bomber', fur:'#a85833', light:'#e8cfa8', top:'#7b3e32', trim:'#c79768', inset:'#b05f43', legs:'#32373b', shoes:'#49372f', carry:'tote', fit:.96 },
    { id:'market bear', species:'bear', coat:'work', fur:'#755140', light:'#ab7a55', top:'#ae824a', trim:'#d4b982', inset:'#5c6655', legs:'#414a58', shoes:'#453733', fit:1.13 },
    { id:'calico cat', species:'cat', coat:'knit', fur:'#a68067', light:'#e6d3b2', top:'#62607d', trim:'#be9473', inset:'#a6a0a5', legs:'#47474f', shoes:'#c2b3a0', scarf:true, fit:.92 },
    { id:'stone-grey terrier', species:'terrier', coat:'formal', fur:'#837f77', light:'#d0c6b6', top:'#3b4657', trim:'#b69d80', inset:'#8b6062', legs:'#333842', shoes:'#342e2b', fit:1.03 },
    { id:'park raccoon', species:'raccoon', coat:'hood', fur:'#8e8b82', light:'#d4c5b1', top:'#52634e', trim:'#b39b6c', inset:'#75816b', legs:'#4c565a', shoes:'#735640', carry:'pack', fit:1.04 },
    { id:'cream hare', species:'hare', coat:'knit', fur:'#d6c3a3', light:'#eee3ce', top:'#9a563c', trim:'#c6a376', inset:'#c58964', legs:'#454540', shoes:'#5c4139', fit:.86 },
    { id:'old-town fox', species:'fox', coat:'formal', fur:'#8d5b45', light:'#d5be9e', top:'#81715e', trim:'#c6b191', inset:'#61546a', legs:'#424755', shoes:'#493635', scarf:true, fit:.97 },
    { id:'shop cat', species:'cat', coat:'work', fur:'#777177', light:'#c9b9ac', top:'#426776', trim:'#c1ad7f', inset:'#68604d', legs:'#4c4847', shoes:'#865e49', carry:'tote', fit:.94 },
    { id:'blue bear', species:'bear', coat:'bomber', fur:'#926b51', light:'#d3a47d', top:'#47678a', trim:'#998075', inset:'#677f9b', legs:'#4b4d56', shoes:'#554239', fit:1.11 },
  ];
  // Small closed elliptical loft (bound in the same dimensions as HUMAN).
  function tailoring(rings, n = 10) {
    const pos = [], ids = [];
    for (const [y, rx, rz, x = 0, z = 0] of rings) for (let k = 0; k < n; k++) {
      const a = TAU*k/n;
      pos.push(x + rx*Math.sin(a), y, z + rz*Math.cos(a));
    }
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
      const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n,c=a+n,d=b+n;
      ids.push(a,b,c,b,d,c);
    }
    for(let i=1;i<n-1;i++) {
      const a=(rings.length-1)*n; ids.push(0,i+1,i,a,a+i,a+i+1);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ids);g.computeVertexNormals();
    return g;
  }
  const coatForm = {
    duffle: [[.999,.155,.096],[1.04,.177,.119],[1.17,.172,.116],[1.40,.169,.120],[1.52,.191,.107],[1.59,.128,.079],[1.613,.070,.054]],
    bomber: [[1.105,.141,.091],[1.16,.152,.108],[1.28,.170,.126],[1.47,.194,.128],[1.54,.174,.111],[1.60,.104,.073],[1.618,.063,.053]],
    work: [[1.08,.158,.097],[1.17,.173,.111],[1.37,.174,.113],[1.49,.187,.106],[1.55,.172,.093],[1.615,.068,.053]],
    formal: [[1.03,.155,.094],[1.09,.175,.108],[1.23,.158,.117],[1.49,.183,.112],[1.55,.176,.099],[1.617,.073,.054]],
    knit: [[1.10,.131,.086],[1.16,.157,.103],[1.33,.168,.104],[1.46,.173,.108],[1.55,.145,.075],[1.621,.064,.051]],
    hood: [[1.09,.138,.089],[1.16,.162,.112],[1.33,.172,.108],[1.51,.190,.118],[1.565,.148,.094],[1.617,.078,.061]],
  };
  const headForm = {
    hare: { shell:[.119,.121,.106], eye:.057, snout:[.076,.043,.060,.126], nose:[.026,.018,.017,.180], ear:'tall', brows:'#574c43' },
    fox: { shell:[.124,.113,.106], eye:.065, snout:[.071,.039,.076,.139], nose:[.024,.019,.019,.208], ear:'point', brows:'#562f27' },
    bear: { shell:[.139,.122,.119], eye:.065, snout:[.080,.053,.057,.131], nose:[.033,.022,.022,.185], ear:'round', brows:'#523627' },
    cat: { shell:[.126,.111,.112], eye:.058, snout:[.075,.039,.047,.130], nose:[.021,.017,.015,.176], ear:'point', brows:'#584740' },
    terrier: { shell:[.125,.114,.109], eye:.058, snout:[.081,.050,.068,.132], nose:[.031,.021,.022,.198], ear:'drop', brows:'#4a4140' },
    raccoon: { shell:[.130,.114,.116], eye:.059, snout:[.068,.047,.057,.129], nose:[.025,.016,.019,.187], ear:'round', brows:'#3b3a3c' },
  };
  function civilianWalker(o) {
    const ps=[], B=Object.fromEntries(HUMAN.map((b,i)=>[b.name,i])), w=o.fit;
    const add=(g,b,color,bind)=>ps.push([g,B[b],color,bind]);
    const ell=(b,color,x,y,z,rx,ry,rz, rzTurn=0,segments=8) =>
      add(at(ball(1,segments,segments===10?6:5),x,y,z,0,0,rzTurn,rx,ry,rz),b,color);
    const loft=(b,color,rings,n,bind)=>add(tailoring(rings,n),b,color,bind);
    const pipe=(bone,color,a,b,r,n=5)=>{
      const A=V(...a),D=V(...b).sub(A),g=new THREE.CylinderGeometry(r,r,D.length()+r*.40,n,1,true);
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),D.clone().normalize())));
      g.translate(...A.addScaledVector(D,.5).toArray());add(g,bone,color);
    };
    const suit=o.coat==='formal',long=o.coat==='duffle', rib=['bomber','hood','knit'].includes(o.coat);
    const cut=coatForm[o.coat].map(([y,x,z])=>[y,x*w,z]), hem=cut[0][0];
    if(rib){const [,x,z]=cut[0];cut.splice(1,0,[hem+.017,x*1.035,z*1.04],[hem+.030,x*1.07,z*1.09],[hem+.045,x*1.09,z*1.13]);}
    const point=(y,x,offset=.012)=>{
      let r=1;while(r<cut.length-1&&y>cut[r][0])r++;
      const [a,rx,rz]=cut[r-1],[b,sx,sz]=cut[r],t=clamp((y-a)/(b-a));
      const u=rx+(sx-rx)*t,v=rz+(sz-rz)*t;
      // Match the profile of the faceted cloth itself, rather than an
      // ideal ellipse, and keep seam/tabs on its outside.
      return [x,y,v*Math.sqrt(Math.max(.04,1-(x/u)**2))*.985+offset];
    };
    const trace=(bone,color,path,r,back=false)=>{
      const pts=path.map(([y,x])=>point(y,x,r*.68+.007));
      if(back)for(const p of pts)p[2]*=-1;
      for(let i=1;i<pts.length;i++)pipe(bone,color,pts[i-1],pts[i],r);
    };
    loft('spine',rib?(_x,y)=>y<hem+.027?o.inset:o.top:o.top,cut,12);
    loft('hips',o.legs,[[.908,.131*w,.081],[1.002,.156*w,.096],[1.094,.148*w,.097],[1.143,.130*w,.084]]);
    ell('spine',o.fur,0,1.612,.014,.066,.088,.061,0,8);
    if (suit) {
      const patch=[],tri=[];
      const rows=[[1.61,.052],[1.56,.068],[1.52,.054],[1.46,.031],[1.405,.006]];
      for(const [y,r] of rows)for(const x of [-r,0,r])patch.push(...point(y,x,.014));
      for(let j=1;j<rows.length;j++)for(let k=0;k<2;k++){const i=(j-1)*3+k;tri.push(i,i+3,i+1,i+1,i+3,i+4);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(patch,3));g.setIndex(tri);g.computeVertexNormals();
      add(g,'spine',o.inset);
      for(const sd of [-1,1])trace('spine',o.trim,rows.map(([y,r])=>[y,sd*r]),.008);
    } else if(long||o.coat==='work') {
      trace('spine',o.inset,[[1.60,-.009],[1.50,-.009],[1.39,-.009],[1.27,-.009],[long?1.06:1.13,-.009]],.007);
      for(const side of [-1,1]) {
        const y=long?1.185:1.305, u=side*.100*w, p=point(y,u,.004);
        ell('spine',o.inset,p[0],p[1],p[2],.042,.034,.011);
        trace('spine',o.trim,[[y+.025,side*.066*w],[y+.020,side*.139*w]],.006);
      }
      for(const y of [1.33,1.47]) {
        const p=point(y,-.004,.013);
        ell('spine',o.trim,p[0],p[1],p[2],.016,.007,.009);
      }
    } else {
      if(o.coat==='hood')ell('spine',o.inset,0,1.553,-.071,.114,.101,.076,0,10);
      if(o.coat==='bomber')trace('spine',o.trim,[[1.575,0],[1.49,0],[1.39,0],[1.29,0],[1.20,0],[hem+.040,0]],.006);
    }
    if(o.scarf){
      loft('spine',o.trim,[[1.571,.096,.085],[1.608,.102,.082],[1.64,.079,.079]],10);
      ell('spine',o.inset,.045,1.504,.098,.034,.086,.020,-.08);
    }

    const t=headForm[o.species], [sx,sy,sz]=t.shell;
    ell('head',o.fur,0,1.741,.014,sx,sy,sz,0,10);
    const [mx,my,mz,zz]=t.snout, [nx,ny,nz,zN]=t.nose;
    ell('head',o.light,0,1.694,zz,mx,my,mz,0,10);
    if(o.species==='fox'||o.species==='cat')for(const s of [-1,1])
      ell('head',o.light,s*.055,1.695,.092,.051,.036,.039,s*.22);
    ell('head','#342823',0,1.708,zN,nx,ny,nz,0,6);
    ell('head','#765953',-.007,1.712,zN+nz*.83,nx*.39,.005,.004,0,6);
    for(const s of [-1,1]){
      const f=t.eye, z=.017+sz*Math.sqrt(1-(f/sx)**2)*.97;
      if(o.species==='raccoon')ell('head',t.brows,s*.062,1.754,z-.009,.045,.032,.026,s*.24);
      ell('head',o.species==='raccoon'?'#b1aaa0':'#c3ae9c',s*f,1.759,z,.025,.020,.015,s*.17,6);
      ell('head','#302824',s*f,1.761,z+.011,.015,.014,.010,s*.14,6);
      ell('head','#ede5d2',s*f-.004,1.765,z+.019,.004,.005,.004,0,6);
      ell('head',t.brows,s*f,1.782,z-.002,.025,.006,.010,s*.14,6);
      if(t.ear==='tall'){
        ell('head',o.fur,s*.057,1.932,-.015,.035,.135,.034,s*-.19);
        ell('head','#aa7b71',s*.068,1.954,.013,.021,.091,.016,s*-.19);
      } else if(t.ear==='point'){
        loft('head',o.fur,[[1.80,.057,.037,s*.086,-.007],[1.849,.048,.036,s*.093,-.006],[1.905,.025,.024,s*.104,-.005],[o.species==='fox'?1.951:1.921,.005,.006,s*.115,-.004]],7);
        ell('head','#a36f64',s*.101,1.882,.018,.023,.046,.016,s*-.27);
      } else if(t.ear==='round') {
        ell('head',o.fur,s*.108,1.845,-.024,.049,.049,.031,s*-.22);
        ell('head',o.light,s*.112,1.846,.000,.033,.032,.018,s*-.22);
      } else {
        ell('head',t.brows,s*.115,1.763,-.025,.044,.079,.052,s*.28);
        ell('head',o.fur,s*.102,1.822,-.020,.036,.047,.041,s*.3);
      }
    }

    for(const [s,side] of [[-1,'L'],[1,'R']]){
      const th='thigh'+side,sh='shin'+side,ar='arm'+side,fo='fore'+side;
      const pants=suit?.061:.069, x=s*.10, leg=.91+.4*(w-.86);
      loft(th,(_x,y)=>y<.130?o.inset:o.legs,
        [[.098,.035*leg,.034,x],[.13,.042*leg,.041,x],[.19,.044*leg,.043,x],[.34,.052*leg,.054,x],
          [.46,.052*leg,.051,x],[.52,.055*leg,.050,x],[.58,pants*leg,.053,x],[.74,.078*leg,.068,x],[.91,.079*leg,.070,x],[.977,.068,.059,x]],
        9,y=>[B[sh],1-smooth((y-.442)/.115)]);
      ell(sh,o.shoes,x,.065,.062,.061,.052,.116,-s*.065,9);
      ell(sh,suit?'#402f29':'#746252',x,.025,.066,.060,.018,.116,0,8);
      const a=s*(.21+(w-1)*.07), f=s*(.231+(w-1)*.05);
      loft(ar,(_x,y)=>y<1.050?o.inset:o.top,[
        [1.014,.037,.037,f],[1.036,.038,.039,f],[1.055,.038,.040,f],[1.126,.044,.044,f],[1.196,.047,.046,f],
        [1.241,.049,.046,f],[1.303,.053,.051,f],[1.418,.060,.061,a],[1.488,.065,.067,a],[1.535,.060,.057,a-s*.018],[1.57,.047,.045,a-s*.038],[1.588,.015,.017,a-s*.061]
      ],9,y=>y>1.47?[B.spine,.82*smooth((y-1.488)/.097)]:[B[fo],1-smooth((y-1.171)/.130)]);
      ell(fo,o.fur,f,.967,.006,.040,.062,.039,s*.055,8);
    }
    if(o.carry==='satchel'){
      ell('spine','#543a2f',.145,1.118,.036,.060,.119,.139,0,8);
      const satchel=[[1.566,-.111],[1.5,-.076],[1.43,-.023],[1.36,.026],[1.30,.068],[1.24,.114],[1.20,.142]];
      trace('spine',o.trim,satchel,.012);
      trace('spine',o.trim,satchel,.010,true);
      ell('spine','#b08b60',.156,1.155,.154,.029,.030,.020);
    } else if(o.carry==='pack'){
      ell('spine','#4d4135',0,1.318,-.135,.119,.166,.099,0,10);
      ell('spine','#796349',0,1.285,-.218,.079,.080,.040);
      for(const s of [-1,1])trace('spine','#8c7659',[[1.565,s*.085],[1.510,s*.095],[1.447,s*.105],[1.389,s*.107]],.012);
    } else if(o.carry==='tote'){
      const c='#beab84';loft('foreR',c,[[.725,.063,.071,.280,.029],[.776,.070,.074,.280,.029],[.873,.068,.071,.280,.029],[.900,.055,.059,.273,.029]],7);
      for (const side of [-1,1])pipe('foreR','#958061',[.274,.883,.029+side*.046],[.241,.942,.018+side*.009],.009);
    }
    const mesh=rigidSkin(HUMAN,ps,new THREE.MeshStandardMaterial({vertexColors:true,skinning:true,roughness:.93}),true);
    mesh.name='walker '+o.id;
    mesh.userData.civilian={species:o.species,wardrobe:o.coat};
    return mesh;
  }
  /** Walk pose of a low-poly walker at step phase ph (cycles) — hips swing the legs, knees fold in the swing, arms swing against the legs. */
  function walkPose(m, ph, bob = 1) {
    const b = m.userData.bones, s = Math.sin(ph * TAU), c = Math.cos(ph * TAU);
    b.thighL.rotation.x = -.38 * s; b.thighR.rotation.x = .38 * s;
    b.shinL.rotation.x = .95 * Math.max(0, Math.cos((ph + .12) * TAU)) ** 2 + .06; b.shinR.rotation.x = .95 * Math.max(0, -Math.cos((ph + .12) * TAU)) ** 2 + .06;
    b.armL.rotation.x = .3 * s; b.armR.rotation.x = -.3 * s; b.foreL.rotation.x = -.25 - .12 * Math.max(0, -s); b.foreR.rotation.x = -.25 - .12 * Math.max(0, s);
    b.hips.position.y = .95 - .022 * bob * Math.abs(s) ** 1.5; // lowest with the legs apart b.hips.rotation.y = .07 * s; b.spine.rotation.y = -.1 * s; b.head.rotation.y = .03 * s;
  }
  const DOG = [{ name: 'root', parent: -1, at: [0, 0, 0] }, { name: 'body', parent: 0, at: [0, .38, 0] }, { name: 'head', parent: 1, at: [0, .48, .28] }, { name: 'fl', parent: 1, at: [-.07, .34, .2] }, { name: 'fr', parent: 1, at: [.07, .34, .2] }, { name: 'bl', parent: 1, at: [-.07, .34, -.2] }, { name: 'br', parent: 1, at: [.07, .34, -.2] }, { name: 'tail', parent: 1, at: [0, .44, -.27] }];
  function dog(color) {
    const parts = [], P = (g, b, c = color) => parts.push([g, b, c]);
    P(at(cyl(.1, .09, .52, 8), 0, .4, 0, Math.PI / 2), 1); P(at(ball(.09, 7, 5), 0, .55, .32), 2); P(at(ball(.05, 5, 4), 0, .52, .42, 0, 0, 0, 1, .8, 1.3), 2); P(at(ball(.015, 4, 3), 0, .53, .48), 2, '#111');
    for (const s of [-1, 1]) P(at(ball(.035, 4, 3), s * .06, .6, .3, 0, 0, s * .4, 1, 1.6, .6), 2, '#5a3a24');
    for (const [k, x, z] of [[3, -.07, .2], [4, .07, .2], [5, -.07, -.2], [6, .07, -.2]]) P(at(cyl(.03, .025, .34, 5), x, .17, z), k);
    P(at(cyl(.02, .012, .22, 5), 0, .5, -.34, -.9), 7); P(at(new THREE.TorusGeometry(.07, .012, 4, 10), 0, .5, .25, Math.PI / 2), 2, '#c0392b');
    const mesh = rigidSkin(DOG, parts, new THREE.MeshStandardMaterial({ vertexColors: true, skinning: true, roughness: .9 })); mesh.name = 'dog'; return mesh;
  }
  function trotPose(m, ph, t) { const b = m.userData.bones, s = Math.sin(ph * TAU); b.fl.rotation.x = -.5 * s; b.br.rotation.x = -.5 * s; b.fr.rotation.x = .5 * s; b.bl.rotation.x = .5 * s; b.body.position.y = .38 + .012 * Math.abs(Math.cos(ph * TAU)); b.tail.rotation.z = .35 * Math.sin(t * 9); b.head.rotation.x = .04 * Math.sin(ph * TAU * 2); }

  // the far pavement: two lanes; x0 start, speed m/s (sign = direction), outfits; the street loops between -34 and 66
  const walkers = [
    { id: 'rabbit in a coat', x0: 6, z: -6.3, v: 1.25, ears: 'long', fur: '#e9e1d4', muzzle: '#f5efe6', top: '#3f6b8c', legs: '#2e3440', shoes: '#4a3428', coat: true, sleeve: true },
    { id: 'bear with a shopping bag', x0: 38, z: -5.1, v: -1.1, fur: '#7a5236', muzzle: '#a7805e', top: '#c8a24a', legs: '#3d4b5c', shoes: '#222', sleeve: false, bag: '#e6dccb' },
    { id: 'cat with a dog', x0: -14, z: -5.0, v: 1.15, fur: '#d58a3c', muzzle: '#f0d2a8', top: '#8f3b3b', legs: '#262a33', shoes: '#ddd', sleeve: true, dog: '#c79257',
      townsperson: { species: 'fox', outfit: 'jacket', fur: '#c9743a', muzzle: '#f2ece2', top: '#8f3b3b', shirt: '#e8e2d6', legs: '#2b2f3a', shoes: '#e8e2d6', dog: '#c79257', side: -1, seed: .3 } }, // ch1-motion: a fox townswoman and her dog on a leash (dog-walker.js); the old figure without ArenaSets
    { id: 'dog in a suit', x0: 52, z: -6.5, v: -1.3, fur: '#9a9a9a', muzzle: '#cfcfcf', top: '#2c3138', legs: '#2c3138', shoes: '#111', sleeve: true }
  ];
  const LOOP = [-34, 66], WALK_STRIDE = 1.42;
  const walkerAt = (w, t) => { const L = LOOP[1] - LOOP[0]; let x = ((w.x0 + w.v * t - LOOP[0]) % L + L) % L + LOOP[0]; return { x, z: w.z, ry: w.v > 0 ? Math.PI / 2 : -Math.PI / 2, dist: Math.abs(w.v) * t }; };

  /* ---------------------------------------------------------------- pigeons */
  const pigeons = [
    { x: 6.0, z: 6.55, n: 4, seed: 7 },   // on the walk from the stop (walk shot 1)
    { x: 17.9, z: 6.9, n: 6, seed: 19 }   // in front of the café, he walks through them (walk shot 2)
  ];
  const FLUSH = 2.6; // metres: closer than this, the flock takes off
  /** When (scene time) the flock was flushed, given the Fighter's position at each sampled time; null while it is still on the ground. */
  function pigeonState(flock, t, track) { for (const [tt, x, z] of track) { if (tt > t) break; if (Math.hypot(x - flock.x, z - flock.z) < FLUSH) return tt; } return null; }
  function birdGeometry() {
    const body = at(ball(.06, 7, 5), 0, 0, 0, 0, 0, 0, .85, .8, 1.5), head = at(ball(.032, 6, 4), 0, .06, .075), beak = at(new THREE.ConeGeometry(.008, .025, 4), 0, .055, .11, Math.PI / 2), tail = at(new THREE.BoxGeometry(.06, .01, .07), 0, .01, -.1, -.25);
    const parts = [[body, '#767b88'], [head, '#4f5a6b'], [beak, '#3a3a3a'], [tail, '#4c5059']], pos = [], col = [], c = new THREE.Color();
    for (const [g0, cc] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; c.set(cc).convertSRGBToLinear(); for (let i = 0; i < g.attributes.position.count; i++) { pos.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); col.push(c.r, c.g, c.b); } if (g !== g0) g.dispose(); g0.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  function wingGeometry(s) { const g = new THREE.BufferGeometry(), v = [0, 0, .04, s * .17, 0, -.01, 0, 0, -.06, s * .12, 0, -.07]; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(s > 0 ? [0, 1, 2, 2, 1, 3] : [0, 2, 1, 2, 3, 1]); g.computeVertexNormals(); return g; }

  /* ---------------------------------------------------------------- clouds, litter */
  function cloudTexture(seed) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d'), r = rnd(seed);
    for (let k = 0; k < 22; k++) { const x = 40 + r() * 176, y = 58 + (r() - .5) * 34 - Math.sin((x - 40) / 176 * Math.PI) * 14, rr = 22 + r() * 30, gr = g.createRadialGradient(x, y, 2, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.55, 'rgba(250,249,246,.6)'); gr.addColorStop(1, 'rgba(240,240,242,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); }
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t;
  }
  function litter(rng) {
    const pos = [], col = [], c = new THREE.Color(), quad = (x, z, w, d, a, color, y = .006) => { const ca = Math.cos(a), sa = Math.sin(a), pts = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [x + u * ca - v * sa, y, z + u * sa + v * ca]); c.set(color).convertSRGBToLinear(); for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(...pts[k]); col.push(c.r, c.g, c.b); } };
    const leaf = ['#b8742c', '#c9962e', '#8f5a26', '#a7a03a', '#d4a642'];
    const spots = [[11.6, 5.4, 2.2, 22], [17.4, -5.4, 2.4, 20], [28, 5.6, 2.2, 18], [6.6, -5.3, 2.2, 14], [34.6, -5.4, 2, 12]]; // under the trees
    for (const [x, z, r, n] of spots) for (let k = 0; k < n; k++) { const a = rng() * TAU, d = Math.sqrt(rng()) * r; quad(x + Math.cos(a) * d, z + Math.sin(a) * d * .8, .035 + rng() * .02, .022 + rng() * .01, rng() * TAU, leaf[k % leaf.length]); }
    for (let k = 0; k < 26; k++) { const x = 2 + rng() * 26, z = (rng() < .5 ? 3.75 + rng() * .5 : 8.6 + rng() * .4); quad(x, z, .03 + rng() * .02, .02, rng() * TAU, leaf[k % leaf.length]); } // along the kerb and walls
    for (let k = 0; k < 18; k++) { const x = 19 + rng() * 9, z = -3.62 - rng() * .5; quad(x, z, .03, .02, rng() * TAU, leaf[k % 5]); }
    for (const [x, z, color] of [[9.1, 7.9, '#f2efe6'], [14.2, 4.0, '#e8e2d0'], [25.3, -4.3, '#d9473b'], [21.0, 3.75, '#f2efe6'], [3.6, 8.2, '#4a6fa5'], [30.4, -6.9, '#f2efe6']]) quad(x, z, .06 + rng() * .03, .045, rng() * TAU, color, .008); // paper, a ticket, a wrapper
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }

  function build(scene, opts = {}) {
    const group = new THREE.Group(); group.name = 'street life'; scene.add(group); const owned = [];
    const own = o => { owned.push(o); return o; };
    // clouds: soft sprites high over the far roofs and down the street, drifting with the wind
    const clouds = [], rng = rnd(97);
    for (let k = 0; k < 9; k++) {
      const tex = own(cloudTexture(11 + k * 7)), mat = own(new THREE.SpriteMaterial({ map: tex, fog: false, depthWrite: false, transparent: true, opacity: .9, color: new THREE.Color(k % 3 ? 0xfffaf2 : 0xf3ece4) })), s = new THREE.Sprite(mat);
      const a = -1.2 + k * .42 + rng() * .2, r = 125 + rng() * 45; s.position.set(20 + Math.cos(a) * r, 80 + rng() * 55, -Math.sin(a) * r * .9 - 20); const w = 85 + rng() * 60; s.scale.set(w, w * .42, 1); s.renderOrder = -2; // high enough to show over the towers and roofs
      s.userData.x0 = s.position.x; clouds.push(s); group.add(s);
    }
    // litter and leaves (one mesh)
    const lm = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), lg = own(litter(rnd(31))), lit = new THREE.Mesh(lg, lm); lit.name = 'leaves and litter'; lit.receiveShadow = true; group.add(lit);
    // walkers (and the dog)
    const people = walkers.map(w => {
      const dw = w.townsperson && window.DogWalker ? (() => { try { return window.DogWalker.build(w.townsperson); } catch (x) { console.warn('dog walker', x); return null; } })() : null;
      if (dw) { group.add(dw.group); owned.push({ dispose: dw.dispose }); return { w, dw, m: dw.person, d: dw.dog }; }
      // the realistic town people (town-crew.js) where loaded, for the walkers without a dog
      const tc = !w.dog && window.TownCrew?.complete && { 'rabbit in a coat': 'mom', 'bear with a shopping bag': 'seller', 'dog in a suit': 'suit' }[w.id];
      if (tc) { const m = window.TownCrew.person(tc); m.name = 'walker ' + w.id; own({ dispose: () => m.userData.townCrew.card.material.dispose() }); group.add(m); return { w, m, d: null }; }
      const m = walker(w); own(m.geometry); own(m.material); group.add(m); let d = null; if (w.dog) { d = dog(w.dog); own(d.geometry); own(d.material); group.add(d); } return { w, m, d };
    });
    const leash = own(new THREE.BufferGeometry().setFromPoints([V(), V()])), leashLine = new THREE.Line(leash, own(new THREE.LineBasicMaterial({ color: 0x2b2420 }))); group.add(leashLine);
    // pigeons
    const total = pigeons.reduce((n, f) => n + f.n, 0), bm = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })), wm = own(new THREE.MeshStandardMaterial({ color: 0x7d8290, roughness: .85, side: THREE.DoubleSide }));
    const body = new THREE.InstancedMesh(own(birdGeometry()), bm, total), wings = [-1, 1].map(s => new THREE.InstancedMesh(own(wingGeometry(s)), wm, total)); body.name = 'pigeons'; body.castShadow = true;
    for (const m of [body, ...wings]) { m.frustumCulled = false; group.add(m); }
    const track = opts.track ? opts.track.slice() : [], live = !opts.track; const birds = []; for (const f of pigeons) { const r = rnd(f.seed); for (let k = 0; k < f.n; k++) birds.push({ f, x: f.x + (r() - .5) * 1.6, z: f.z + (r() - .5) * 1.0, ry: r() * TAU, ph: r() * 10, fly: { a: (r() - .5) * 1.6, up: 2.2 + r() * 1.4, out: 3 + r() * 3, delay: r() * .35 } }); }
    let lastT = -1, level = opts.level ?? 2;
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = V(1, 1, 1), P = V(), W = new THREE.Matrix4();
    function setLevel(n) { level = n; for (const p of people) { p.m.visible = n >= 2; if (p.d) p.d.visible = n >= 2; if (p.dw) p.dw.group.visible = n >= 2; } leashLine.visible = n >= 2 && people.some(p => p.d && !p.dw); for (const m of [body, ...wings]) m.visible = n >= 2; for (const c of clouds) c.visible = n >= 1; lit.visible = n >= 1; }
    setLevel(level);
    function update(dt, t, fighter) {
      for (const c of clouds) c.position.x = c.userData.x0 + t * 1.1; // wind from the west, slow
      if (level < 2) return;
      for (const { w, m, d, dw } of people) {
        const p = walkerAt(w, t);
        if (dw) { dw.update(t, { ...p, speed: Math.abs(w.v) }); continue; } m.position.set(p.x, 0, p.z); m.rotation.y = p.ry; if (m.userData.townCrew) window.TownCrew.walkPose(m, p.dist / WALK_STRIDE + w.x0 * .13); else walkPose(m, p.dist / WALK_STRIDE + w.x0 * .13);
        if (d) { const off = w.v > 0 ? 1.15 : -1.15, dx = p.x + off, dz = p.z - .55; d.position.set(dx, 0, dz); d.rotation.y = p.ry; trotPose(d, p.dist / .62, t); m.updateMatrixWorld(true); const hand = m.userData.bones.foreL.localToWorld(V(-.02, -.28, .02)); leash.attributes.position.setXYZ(0, hand.x, hand.y, hand.z); leash.attributes.position.setXYZ(1, dx + off * .2, .5, dz); leash.attributes.position.needsUpdate = true; }
      }
      if (live) { if (t < lastT - 1e-6) track.length = 0; if (fighter) track.push([t, fighter.x, fighter.z]); } lastT = t;
      const flushed = new Map(pigeons.map(f => [f, pigeonState(f, t, track)])); let i = 0;
      for (const b of birds) {
        const t0 = flushed.get(b.f), u = t0 == null ? -1 : t - t0 - b.fly.delay; let flap = 0;
        if (u < 0) { // on the ground: walk a little, bob the head, peck
          const pk = Math.max(0, Math.sin(t * 3.1 + b.ph)) ** 6; P.set(b.x + .08 * Math.sin(t * .4 + b.ph), 0, b.z + .06 * Math.cos(t * .33 + b.ph)); E.set(.5 * pk, b.ry + .4 * Math.sin(t * .25 + b.ph), 0); P.y = .06;
        } else { // away from him: a burst up and out, wings beating
          const away = fighter ? Math.atan2(b.x - fighter.x, b.z - fighter.z) + b.fly.a : b.fly.a, k = Math.min(u, 4.5); P.set(b.x + Math.sin(away) * (b.fly.out * k + .4 * k * k), .06 + b.fly.up * k + .25 * k * k, b.z + Math.cos(away) * (b.fly.out * k + .4 * k * k)); E.set(-.5 * smooth(u * 3), away, 0); flap = 1;
        }
        Q.setFromEuler(E); M4.compose(P, Q, S1); body.setMatrixAt(i, u > 4.5 ? M4.makeScale(0, 0, 0) : M4);
        const beat = flap ? Math.sin(t * 42 + b.ph) * 1.1 : 0;
        for (const [s, wing] of [[-1, wings[0]], [1, wings[1]]]) { W.makeRotationZ(s * -beat).premultiply(W.clone().makeTranslation(s * .035, .045, 0)); const m = M4.clone().multiply(W); wing.setMatrixAt(i, u > 4.5 || !flap ? m.makeScale(0, 0, 0) : m); } // folded on the ground: the body shape reads as the bird
        i++;
      }
      body.instanceMatrix.needsUpdate = true; for (const w of wings) w.instanceMatrix.needsUpdate = true;
    }
    function stats() { let meshes = 0, tris = 0; group.traverse(o => { if (!o.visible || !(o.isMesh || o.isSprite)) return; meshes++; const g = o.geometry; tris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); }); return { meshes, triangles: Math.round(tris), level }; }
    function dispose() { scene.remove(group); for (const o of owned) o?.dispose?.(); }
    const probe = () => people.find(p => p.dw)?.dw.probe() || null; // QA (qa/ch1-motion/measure.cjs): the dog walker's feet, paws and leash
    return { group, update, level: setLevel, stats, dispose, clouds, people, birds, probe };
  }

  /* ---------------------------------------------------------------- a character's shadow stand-in */
  const CAPS = { hips: ['spine', .17], spine: ['chest', .17], chest: ['neck', .2], neck: ['head', .08], armL: ['elbowL', .07], elbowL: ['handL', .055], armR: ['elbowR', .07], elbowR: ['handR', .055], thighL: ['kneeL', .09], kneeL: ['footL', .065], thighR: ['kneeR', .09], kneeR: ['footR', .065] };
  function shadowProxy(c) {
    const sk = c.skin.skeleton, names = sk.bones.map(b => b.name), rest = sk.boneInverses.map(m => m.clone().invert()), head = i => V().setFromMatrixPosition(rest[i]), parts = [];
    const capsule = (a, b, r, bone) => { const len = a.distanceTo(b), g = new THREE.CylinderGeometry(r, r * .9, Math.max(.01, len), 8, 1), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); g.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, .5), q, V(1, 1, 1))); parts.push([g, bone]); for (const p of [a, b]) parts.push([at(ball(r, 8, 6), p.x, p.y, p.z), bone]); };
    for (const [n, [to, r]] of Object.entries(CAPS)) { const i = names.indexOf(n), j = names.indexOf(to); if (i >= 0 && j >= 0) capsule(head(i), head(j), r, i); }
    const hi = names.indexOf('head'); if (hi >= 0) { const h = head(hi); parts.push([at(ball(c.species === 'lion' ? .2 : .15, 10, 8), h.x, h.y + .14, h.z + .02), hi]); }
    for (const s of ['L', 'R']) { const i = names.indexOf('foot' + s); if (i >= 0) { const f = head(i); parts.push([at(new THREE.BoxGeometry(.11, .08, .27), f.x, f.y - .08, f.z + .07), i]); } const h = names.indexOf('hand' + s); if (h >= 0) { const p = head(h); parts.push([at(ball(.06, 6, 5), p.x, p.y - .05, p.z), h]); } }
    const pos = [], si = [], sw = [];
    for (const [g0, bone] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; for (let i = 0; i < g.attributes.position.count; i++) { pos.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); si.push(bone, 0, 0, 0); sw.push(1, 0, 0, 0); } if (g !== g0) g.dispose(); g0.dispose(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); geo.computeVertexNormals();
    const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial({ skinning: true, colorWrite: false, depthWrite: false })); mesh.name = 'shadow stand-in'; mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.layers.set(SHADOW_LAYER);
    c.skin.parent.add(mesh); mesh.bind(sk, c.skin.bindMatrix); mesh.matrixAutoUpdate = c.skin.matrixAutoUpdate; mesh.position.copy(c.skin.position); mesh.quaternion.copy(c.skin.quaternion); mesh.scale.copy(c.skin.scale);
    mesh.userData.dispose = () => { mesh.parent?.remove(mesh); geo.dispose(); mesh.material.dispose(); }; return mesh;
  }

  window.StreetLife = { build, shadowProxy, pigeonState, walkers, pigeons, FLUSH, SHADOW_LAYER, walkerAt, walker, walkPose, dog, trotPose, WALK_STRIDE, birdGeometry, wingGeometry, civilianLooks, civilianWalker }; // walker/walkPose and the pigeon shapes: the town's people and birds in the free walk
})();
