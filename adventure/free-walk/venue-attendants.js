/* Rounded ArenaSets animals with the existing weighted street rig.
 * mount(parent, [{id, x, z, yaw, theme, y?, scale?, profile?}], {tier})
 * uses local metre coordinates; vendors face local +Z before yaw.
 * No physics, collision, pathfinding, texture downloads or shadow passes.
 */
(() => {
  'use strict';
  const profiles = {
    baker: {species:'rabbit', outfit:'overalls', fur:'#be9980', muzzle:'#f2e0d4', top:'#997457', shirt:'#f2debd', legs:'#574838'},
    fish: {species:'otter', outfit:'jacket', fur:'#815944', muzzle:'#ddc3a6', top:'#e1d6be', shirt:'#457384', legs:'#344450'},
    spice: {species:'fox', outfit:'jacket', fur:'#b86a3f', muzzle:'#e8d0ac', top:'#dcc19a', shirt:'#874943', legs:'#543d32'},
    olive: {species:'bear', outfit:'overalls', fur:'#796354', muzzle:'#c5a786', top:'#89925d', shirt:'#ddd0ab', legs:'#554b3d'},
    textile: {species:'wolf', outfit:'hoodie', fur:'#96939c', muzzle:'#e5dfd8', top:'#925671', shirt:'#d4bb87', legs:'#505162'},
    fruit: {species:'deer', outfit:'jacket', fur:'#9a6640', muzzle:'#efe4d2', top:'#d9bb98', shirt:'#536a5d', legs:'#5f4a48'},
    game: {species:'dog', outfit:'vest', fur:'#8b7768', muzzle:'#d9c8b5', top:'#785586', shirt:'#a88051', legs:'#414d4c'},
    ride: {species:'rabbit', outfit:'jacket', fur:'#ac938a', muzzle:'#e4d3c5', top:'#e7cb92', shirt:'#286c77', legs:'#454d5f'},
    midway:{species:'bear',outfit:'jacket',fur:'#655044',muzzle:'#b6936f',top:'#e3b96d',shirt:'#7e393e',legs:'#44424a'},
    candy:{species:'fox',outfit:'overalls',fur:'#c4784d',muzzle:'#e6c9a4',top:'#e1bd86',shirt:'#9f5671',legs:'#58455d'},
    tickets:{species:'deer',outfit:'vest',fur:'#896244',muzzle:'#e3c8a6',top:'#36677a',shirt:'#e5cd9a',legs:'#4a454c'},
    operator:{species:'otter',outfit:'overalls',fur:'#80644e',muzzle:'#d7ba96',top:'#497b74',shirt:'#d4bb87',legs:'#3c4952'},
    fairSteward:{species:'bear',outfit:'vest',fur:'#655044',muzzle:'#b6936f',top:'#942e48',shirt:'#ffe2a5',legs:'#30293b'},
    fairUsher:{species:'rabbit',outfit:'vest',fur:'#ac938a',muzzle:'#e4d3c5',top:'#24716a',shirt:'#f9dfa0',legs:'#242b41'},
    fairRigger:{species:'otter',outfit:'overalls',fur:'#80644e',muzzle:'#d7ba96',top:'#385e77',shirt:'#f0bc61',legs:'#304054'},
    mansion:{species:'wolf',outfit:'jacket',fur:'#817f87',muzzle:'#d0bdbc',top:'#d8b5a1',shirt:'#5e4059',legs:'#3e3b43'}
  };
  const hash = id => Array.from(id).reduce((n,c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  // The realistic town people (town-crew.js picture cards) once all their pictures ship: one standing card per attendant, the
  // stall themes mapped to the cast (market keepers and sellers, fair stewards, riggers, ticket and ride staff).
  const CARD = Object.freeze({baker:['shopkeep','ewe'],fish:['seller','dad'],spice:['shopkeep','grandpa'],olive:['seller','granny'],
    textile:['shopkeep','mom'],fruit:['seller','ewe'],game:['teen','lanky'],ride:['lanky','teen'],midway:['seller','dad'],
    candy:['shopkeep','mom'],tickets:['badger','officecat'],operator:['builder','badger'],fairSteward:['cleaner','boxer'],
    fairUsher:['badger','teen'],fairRigger:['builder','boxer'],mansion:['suit','grandpa']});
  function mountCards(TC, parent, entries) {
    const group = new THREE.Group(); group.name = 'Venue attendants (town people)'; parent.add(group);
    const all = entries.map(e => {
      const key = e.profile && CARD[e.profile] ? e.profile : CARD[e.theme] ? e.theme : e.kind === 'attraction' ? 'ride' : 'game', h = hash(e.id);
      const pick = CARD[key], who = pick[h % 3 === 2 ? 1 : 0], info = TC.info(who), v = TC.vary(who, h % 997);
      // Heights stay in the venue's own scale: the fair's operators are 2.03 m tall in its 3x map units, the market's 1:1.
      const height = (e.adultHeight ? e.adultHeight / 1.76 : (e.scale ?? 1)) * v.height;
      return {...e, key, who, h, worldHeight: height, x: e.x, y: e.y ?? 0, z: e.z, yaw: e.yaw ?? 0, w: v.wide, species: info.animal};
    });
    let crowd=null;
    const addCrowd=()=>{
      crowd=TC.crowd(all.map(e => ({who:e.who,x:e.x,y:e.y,z:e.z,ry:e.yaw,h:e.worldHeight,w:e.w})),{name:'Venue attendant cards',body:!!window.TownFolk?.ready});
      crowd.traverse(o => {o.userData.fwSolid=false;o.castShadow=false;}); group.add(crowd);
    };
    const clearCrowd=()=>{if(crowd){crowd.parent?.remove(crowd);crowd.userData.dispose();crowd=null;}};
    const world = new THREE.Vector3(); let rendered = 0, lastLayout = -Infinity;
    function update(p, camera, t = performance.now() / 1000) {
      if (!p || (t - lastLayout < .2 && t >= lastLayout)) return; lastLayout = t; parent.updateWorldMatrix(true, false);
      const distances=all.map(e=>{world.set(e.x,e.y,e.z).applyMatrix4(parent.matrixWorld);return Math.hypot(world.x-p.x,world.z-p.z);});
      rendered=distances.filter(d=>d<68).length;
      if(rendered&&!crowd)addCrowd();
      else if(crowd&&distances.every(d=>d>87))clearCrowd();
      group.visible=rendered>0;
    }
    const stats = () => ({placed: all.length, rendered, animated:0,animationCap:0,staticBatches:new Set(all.map(e=>e.who)).size,rigPool:0,
      species:[...new Set(all.map(e=>e.species))],ids:all.map(e=>e.id),cards:all.map(e=>e.who)});
    const dispose=()=>{group.parent?.remove(group);clearCrowd();};
    group.userData.stats = stats; group.userData.update = update;
    group.userData.anchors = all.map(({id, x, y, z, yaw, key, worldHeight}) => ({id, x, y, z, yaw, key, worldHeight}));
    return {group, update, stats, dispose};
  }
  function mount(parent, entries, {tier='high'}={}) {
    const TC = tier !== 'low' && window.TownCrew?.complete ? window.TownCrew : null;
    if (TC && entries.length) return mountCards(TC, parent, entries);
    if (!window.DogWalker?.person || !window.ArenaSets?.spectators || !entries.length) return null;
    const T = THREE, low = tier === 'low', group = new T.Group(), byLook = new Map(), owned = [], matrix = new T.Matrix4(), q = new T.Quaternion(), E = new T.Euler(), scale = new T.Vector3(), world = new T.Vector3(), invisible = new T.Matrix4().makeScale(0,0,0);
    const own = value => { owned.push(value); return value; };
    const nearCap = low ? 3 : 6, nearRadius = low ? 9 : 13;
    const solidOff = obj => { obj.userData.fwSolid = false; obj.castShadow = false; return obj; };
    const staticMat = own(new T.MeshStandardMaterial({vertexColors:true, roughness:.82}));
    const movingMat = own(new T.MeshStandardMaterial({vertexColors:true, roughness:.82, skinning:true}));
    group.name = 'Venue attendants'; parent.add(group);
    for (const e of entries) {
      const key = e.profile && profiles[e.profile] ? e.profile : e.theme in profiles ? e.theme : e.kind === 'attraction' ? 'ride' : 'game', h = hash(e.id);
      if (!byLook.has(key)) byLook.set(key,{entries:[]});
      byLook.get(key).entries.push({...e,key,h,position:new T.Vector3(e.x,e.y ?? 0,e.z),scale:e.scale ?? (.99+(h%11)*.012),rig:null,visible:true});
    }
    const all = [...byLook.values()].flatMap(a=>a.entries);
    function rigFor(key, mat, detail) {
      // The rig composes to one mesh. Visual definition and geometry are shared across stalls.
      const rig = window.DogWalker.person({shoes:'#483c36',...profiles[key]},detail);
      rig.material.dispose(); rig.material=mat;
      return solidOff(rig);
    }
    for (const [key,bucket] of byLook) {
      const rig = rigFor(key,staticMat,low?0:1);
      bucket.geo = own(rig.geometry);
      bucket.geo.computeBoundingBox();
      const adultRigHeight=bucket.geo.boundingBox.max.y-bucket.geo.boundingBox.min.y;
      rig.skeleton.dispose?.();
      const {entries} = bucket, crowd = new T.InstancedMesh(bucket.geo, staticMat, entries.length);
      bucket.crowd = own(solidOff(crowd)); crowd.name = 'Static vendor ' + key;
      crowd.instanceMatrix.setUsage(T.DynamicDrawUsage);
      crowd.frustumCulled = false; group.add(crowd);
      entries.forEach((e,index)=>{
        e.index=index;e.bucket=bucket;
        if(e.adultHeight)e.scale=e.adultHeight/adultRigHeight;
        e.worldHeight=e.scale*adultRigHeight;
        q.setFromEuler(E.set(0,e.yaw ?? 0,0));
        scale.set(e.scale*(.92+(e.h%13)*.014),e.scale,e.scale);
        e.transform=new T.Matrix4().compose(e.position,q,scale);
        crowd.setMatrixAt(index,e.transform);
      });
      crowd.instanceMatrix.needsUpdate=true;
    }
    const moving = [];
    let rendered = all.length, animated = 0, last = -Infinity, lastLayout = -Infinity;
    function show(e,value) {
      if (value === e.visible) return;
      e.visible=value;
      e.bucket.crowd.setMatrixAt(e.index,value?e.transform:invisible);
      e.bucket.crowd.instanceMatrix.needsUpdate=true;
    }
    function pose(rig,e,t) {
      const b=rig.userData.bones, p=e.h%1000*.021, prep=t*(.75+e.h%5*.11)+p;
      // Staggered look-downs, straightening up, breathing and a brief sorting gesture.
      const move=Math.max(0,Math.sin(prep))**3, look=Math.sin(t*.58+p), side=e.h%2?1:-1;
      b.chest.rotation.set(.035+.055*move,.035*look,side*.02);
      b.head.rotation.set(.02+.12*move,.18*look,-.045*look);
      b.armP.rotation.set(-.24-.12*move,0,.08); b.armN.rotation.set(-.21-.11*move,0,-.06);
      b.foreP.rotation.x=-.50-.15*move; b.foreN.rotation.x=-.49-.05*look;
      b.handP.rotation.x=.09*move; b.handN.rotation.x=.07*look;
    }
    function activate(e) {
      let slot = moving.find(s=>s.entry===null && s.key===e.key) || moving.find(s=>s.entry===null);
      if(!slot){slot={entry:null};moving.push(slot);}
      if(slot.key!==e.key){
        if(slot.rig){slot.rig.parent?.remove(slot.rig);slot.rig.skeleton.dispose?.();}
        if(!e.bucket.nearGeometry){
          slot.rig=rigFor(e.key,movingMat,low?1:2);e.bucket.nearGeometry=own(slot.rig.geometry);
        } else {
          const p=e.bucket.prototype,bones=p.skeleton.bones.map(b=>{const copy=new T.Bone();copy.name=b.name;copy.position.copy(b.position);return copy;});
          bones.forEach((b,i)=>{const j=p.skeleton.bones.indexOf(p.skeleton.bones[i].parent);if(j>=0)bones[j].add(b);});
          const rig=solidOff(new T.SkinnedMesh(e.bucket.nearGeometry,movingMat));rig.add(bones[0]);rig.bind(new T.Skeleton(bones));
          rig.userData.bones=Object.fromEntries(bones.map(b=>[b.name,b]));slot.rig=rig;
        }
        // Immutable rest-pose skeleton recipe (never used for drawing).
        if(!e.bucket.prototype){
          const rig=slot.rig, bones=rig.skeleton.bones;
          e.bucket.prototype={skeleton:{bones:bones.map((b,i)=>({name:b.name,position:b.position.clone(),parentIndex:bones.indexOf(b.parent)}))}};
          for(const b of e.bucket.prototype.skeleton.bones) b.parent=e.bucket.prototype.skeleton.bones[b.parentIndex];
        }
        slot.rig.name='Animated venue vendor'; slot.key=e.key; group.add(slot.rig);
      }
      slot.entry=e;e.rig=slot.rig;
      slot.rig.visible=true; e.transform.decompose(slot.rig.position,slot.rig.quaternion,slot.rig.scale);
      show(e,false);
    }
    function update(p,camera,t=performance.now()/1000) {
      if(!p)return;
      // Re-evaluate caps and distances 5x per second, and animate only nearby animals at 15/24 Hz.
      if(t-lastLayout>=.2 || t<lastLayout){
        lastLayout=t; parent.updateWorldMatrix(true,false);
        const near=[];
        for(const e of all){
          world.copy(e.position).applyMatrix4(parent.matrixWorld);
          const d=Math.hypot(world.x-p.x,world.z-p.z);
          if(d<nearRadius)near.push([e,d]);
          e.inRange=d<(low?45:68);
        }
        const wanted=new Set(near.sort((a,b)=>a[1]-b[1]).slice(0,nearCap).map(a=>a[0]));
        for(const slot of moving)if(slot.entry&&!wanted.has(slot.entry)){
          slot.entry.rig=null;slot.entry=null;slot.rig.visible=false;
        }
        for(const e of wanted)if(!e.rig)activate(e);
        for(const e of all)show(e,e.inRange&&!e.rig);
        rendered=all.filter(e=>e.inRange).length;animated=wanted.size;group.visible=rendered>0;
      }
      if(t-last>=1/(low?15:24)||t<last){
        last=t;for(const slot of moving){if(slot.entry)pose(slot.rig,slot.entry,t);}
      }
    }
    const stats=()=>({placed:all.length,rendered,animated,animationCap:nearCap,staticBatches:byLook.size,rigPool:moving.length,
      species:[...byLook.keys()].map(k=>profiles[k].species), ids:all.map(e=>e.id)});
    function dispose(){group.parent?.remove(group); moving.forEach(s=>s.rig?.skeleton.dispose?.()); owned.forEach(x=>x.dispose?.());}
    group.userData.stats=stats;group.userData.update=update;group.userData.anchors=all.map(({id,x,y,z,yaw,key,worldHeight})=>({id,x,y,z,yaw,key,worldHeight}));
    return {group,update,stats,dispose};
  }
  const fairProfiles=Object.freeze({
    'ring-toss':'fairSteward','duck-targets':'game','ball-toss':'fairUsher','boxing':'fairSteward','high-striker':'fairRigger',
    cider:'operator',confectionery:'candy',prizes:'midway',photographs:'mansion',tickets:'tickets',
    'hedge-maze':'fairRigger','haunted-mansion':'mansion','ferris-wheel':'tickets','drop-tower':'fairRigger',
    carousel:'ride','bumper-cars':'game','big-top':'midway'
  });
  // Shoulder room next to the audited path centerlines, without touching the
  // stall, ride geometry, map pin, yaw or collision. Offsets are map units.
  const fairQueueClearance=Object.freeze({'fair-booth-9':[0,.16],'ferris-wheel':[0,-.12],'drop-tower':[0,-.10]});
  function mountFair(parent,layout,grid,{tier='high',time,scale=3}={}){
    const hours=layout?.fairOperatingHours;
    const staffed=hours?.attendants==='always'||time===hours?.attendants;
    const stations=layout?.fairAttendants?.filter(s=>staffed||(s.id==='fair-maze'&&hours?.maze==='always'));
    if(!stations?.length)return null;
    const entries=stations.map(s=>{
      const [dx,dz]=fairQueueClearance[s.id]||[0,0];
      const safe=s.present?.find(([u,v])=>[[0,0],[.21,0],[-.21,0],[0,.21],[0,-.21]].every(([a,b])=>grid.allowed(u*scale+a,v*scale+b)));
      const [u,v]=safe||[s.x+dx,s.z+dz], x=u*scale,z=v*scale;
      const y=grid.height(x,z);
      return {...s,x,z,y,adultHeight:2.03+(hash(s.id)%12)*.010,profile:fairProfiles[s.theme]||(s.kind==='attraction'?'ride':'game')};
    });
    const service=mount(parent,entries,{tier});
    if(service)service.group.name=staffed?'Fair attendants':'Fair maze daytime attendant';
    return service;
  }
  window.FreeWalkVenueAttendants={mount,mountFair};
})();
