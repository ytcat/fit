/* The gym delivery's packable gear and its overhead 3D scene. Shared gear geometry can also be used in the shop. */
(function (root) {
  'use strict';
  const core=typeof module!=='undefined'?require('./gym-delivery-core.js'):root.GymDeliveryCore;
  function kit(T) {
    const materials = new Map(), geometry = new Map(), own = new Set();
    const cached = (m, k, make) => { if (!m.has(k)) m.set(k, make()); return m.get(k); };
    const mat = (c, metalness = 0) => cached(materials, [c,metalness].join(':'), () => new T.MeshStandardMaterial({ color:c, roughness: metalness ? .42 : .78, metalness }));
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
    function gear(item, side = 0) {
      const p=g(), leather=mat(core.designs[item.color].tint), seam=mat(core.designs[item.color].accent);
      const mirror=side ? 1 : -1;
      switch (item.family) {
        case 'glove':
          oval(p,0,.12,-.08,.16,.105,.157,leather); oval(p,mirror*.128,.10,-.005,.073,.074,.09,leather);
          box(p,0,.08,.114,.22,.115,.127,dark); box(p,0,.144,.12,.213,.014,.024,seam);
          break;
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
    const cardboard = [mat(0xac8056),mat(0xb68d61),mat(0xa37750)], edge=mat(0x72573c), tape=mat(0xc5a170), paper=mat(0xe3d3b5), ink=mat(0x4a4335);
    function grain(materials, wood = false) {
      const canvas = document.createElement('canvas');canvas.width=canvas.height=128;
      const ctx=canvas.getContext('2d'), data=ctx.createImageData(128,128);
      let seed=251;
      for(let y=0;y<128;y++)for(let x=0;x<128;x++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const tracks=wood?Math.sin(x*1.38+Math.sin(y*.054)*.56)*7:Math.sin(x*2.4)*5;
        const color=239+tracks+(seed/4294967296-.5)*(wood?19:13);
        const i=(y*128+x)*4;data.data[i]=data.data[i+1]=data.data[i+2]=color;data.data[i+3]=255;
      }
      ctx.putImageData(data,0,0);const tex=new T.CanvasTexture(canvas);tex.anisotropy=2;own.add(tex);
      for(const m of materials)m.map=tex;
    }
    grain(cardboard);
    function carton(i) {
      const p=g(), width=.79, depth=.79, wall=.025, h=.235;
      const exterior=cardboard[i%cardboard.length], interior=cardboard[0];
      box(p,0,.026,0,width,.052,depth,interior);
      for(const s of [-1,1]) {
        box(p,s*(width-wall)/2,h/2,0,wall,h,depth,exterior);
        box(p,0,h/2,s*(depth-wall)/2,width,h,wall,exterior);
      }
      const lid=g(); lid.position.set(0,h,-depth/2);p.add(lid);
      box(lid,0,0,depth/2,width+.029,.037,depth+.02,exterior);
      box(lid,0,.023,depth/2,.091,.009,depth+.024,tape);
      box(lid,-.204,.024,.51,.172,.008,.096,paper);
      for(let j=0;j<4;j++) box(lid,-.236+j*.022,.03,.512,.009,.002,.049,ink);
      for(const s of [-1,1]) box(p,s*.355,.215,0,.027,.020,.71,edge);
      const packing=g();packing.visible=false;p.add(packing);
      for(let j=0;j<5;j++){
        const crinkle=box(packing,-.25+j*.124,.058,(j%2?-.19:.17),.16,.029,.1,paper);
        crinkle.rotation.y=(j%3-.9)*.53;
      }
      const bubbles=(i%3===1); if(bubbles)for(let j=0;j<9;j++) oval(packing,-.25+(j%3)*.057,.077,-.25+Math.floor(j/3)*.057,.025,.012,.025,cream);
      return { group:p,lid,packing };
    }
    function stage(scene) {
      const p=g();scene.add(p);
      const floor=[mat(0x895d3c),mat(0x946b46),mat(0x9c7049),mat(0x835a3a)];
      grain(floor,true);
      box(p,0,-.09,0,7.55,.12,14.1,mat(0x3e2b20));
      for(let col=0;col<15;col++){
        const x=-3.48+col*.496;
        for(let row=0;row<7;row++){
          const z=-6.85+row*2.47+(col%3)*.75;
          box(p,x,-.032,z,.482,.02,2.455,floor[(col*7+row*3)%floor.length]);
        }
      }
      box(p,0,-.006,.865,5.80,.022,7.69,mat(0xcaba96));
      const steel=mat(0x474340,.16), wood=mat(0x9b7451);
      for(let row=0;row<3;row++) {
        const z=-4.84+row*.64;
        box(p,0,.04,z,5.80,.075,.55,wood);
        box(p,0,.092,z-.29,5.76,.106,.038,steel);
        box(p,0,.092,z+.29,5.76,.106,.038,steel);
        for(let j=1;j<8;j++)box(p,-2.863+j*.718,.083,z,.015,.017,.53,edge);
      }
      for(const side of [-1,1])box(p,side*2.884,.13,-4.2,.078,.21,1.86,steel);
      return p;
    }
    function dispose() { for (const o of [...materials.values(), ...geometry.values(), ...own]) o.dispose(); }
    return { gear, carton, stage, dispose };
  }
  const api={kit};
  if(typeof module!=='undefined')module.exports=api;else root.GymDeliveryArt=api;
})(typeof globalThis==='object'?globalThis:this);
