/* Story set 'dream_docks' (Chapter 1 beat 10, the Docks; docs/adventure/FILMS.md film 11): the same Dockside Hangar the bare-knuckle
 * fight is staged in (arena-sets.js 'docks': corrugated hall, quay door, high-bay sodium lamps, the work lamp over the painted circle,
 * the dock crew standing round it, crates, drums, the cash on the drum), placed in a story scene at night. Arena coordinates are the
 * story coordinates (metres, y up, the circle at the origin); the quay door opens on -z (x -6 .. 9, z -11), the quay and the water
 * beyond it. objects.tune(scene, set) turns the story set's day lights into the hangar's night lights; the crowd sways a little.
 * World: metres, y up. */
(() => {
  const NAMES = { en: 'Dockside Hangar', he: 'האנגר בנמל', ru: 'Портовый ангар' };
  function register() {
    const Sets = window.StorySets; if (!Sets || !window.ArenaSets?.has?.('docks') || Sets.ids().includes('dream_docks')) return;
    Sets.register('dream_docks', c => {
      const lang = ['en', 'he', 'ru'].includes(window.app?.lang) ? window.app.lang : 'en';
      const city = c.opts?.city, kit = city?.dockProps && window.CityAssets?.propKit ? window.CityAssets.propKit({ dockProps: city.dockProps }) : undefined; // the film waited for them (dream-scenes.js)
      const made = window.ArenaSets.build('docks', lang, NAMES, kit ? { kit } : {}); // no kit: arena-sets.js uses what is loaded
      c.group.add(made.group); c.disposables.push({ dispose: () => made.dispose() });
      const crowd = made.sectors.flatMap(s => s.crowd);
      if (c.opts?.docksWrap) {
        // A small partly unrolled hand wrap, left on the rim of the circle.
        // No identity marker: the only distinct feature is the gold running stitch.
        const T = THREE, wrap = new T.Group(); wrap.name = 'Discarded gold-stitched hand wrap';
        wrap.position.set(.42, .012, -1.40); wrap.rotation.y = -.26;
        const fabric = new T.MeshStandardMaterial({color:0x24262a, roughness:1});
        const binding = new T.MeshStandardMaterial({color:0x36353a, roughness:1});
        const gold = new T.MeshStandardMaterial({color:0xe7b663, emissive:0x473017, emissiveIntensity:.35, roughness:.75});
        c.disposables.push(fabric, binding, gold);
        const piece = (geo, mat, x, y, z) => {
          const m = new T.Mesh(geo, mat); m.position.set(x,y,z); wrap.add(m); c.disposables.push(geo); return m;
        };
        piece(new T.CylinderGeometry(.047,.047,.086,28),fabric,-.067,.047,0).rotation.x = Math.PI/2;
        for (const z of [-.044,.044]) {
          const rim = piece(new T.TorusGeometry(.042,.004,5,26),binding,-.067,.047,z);
          rim.scale.y = .97;
        }
        const points = [[-.071,.094],[-.033,.084],[.009,.045],[.075,.02],[.13,.023],[.158,.029]];
        const strip = new T.BufferGeometry();
        strip.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([x,y])=>[x,y,-.043,x,y,.043]),3));
        strip.setIndex(points.slice(1).flatMap((_,i)=>[2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2]));
        strip.computeVertexNormals(); piece(strip,fabric,0,0,0);
        const stitches = new T.InstancedMesh(new T.BoxGeometry(.01,.003,.003),gold,12);
        const m = new T.Matrix4();
        for (let i=0;i<12;i++) {
          const x = -.057+i*.018, j = points.findIndex(p=>p[0]>=x), a=points[j-1], b=points[j];
          const y=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
          stitches.setMatrixAt(i,m.makeTranslation(x,y+.003,.035));
        }
        stitches.instanceMatrix.needsUpdate=true; wrap.add(stitches); c.disposables.push(stitches.geometry, stitches);
        c.group.add(wrap);
      }
      // the crowd sways while anything renders (a never-culled, invisible helper drives it from the render loop)
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(.01, .01), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      tick.frustumCulled = false; tick.name = 'docks crowd sway'; const t0 = performance.now();
      // the realistic dock crew (dock-crew.js) clap and pump their fists on the same clock; crowdCheer(v) sets how loud they are
      const crewMats = [...new Set(made.group.children.flatMap(g => g.children).concat(made.group.children).filter(m => m.userData?.dockCrew).map(m => m.material))];
      let cheer = .45;
      tick.onBeforeRender = () => { const t = (performance.now() - t0) / 1000; crowd.forEach((m, j) => { m.position.y = .014 * Math.sin(t * 2.3 + j * 2.4); }); for (const m of crewMats) { m.uniforms.time.value = t; m.uniforms.cheer.value = cheer; } };
      c.add(tick, false, false);
      c.objects.docks = made; c.objects.crowd = crowd; c.objects.crowdCheer = v => { cheer = v; };
      c.objects.tune = (scene, set) => { // night in the hangar: the venue's own light rig (arena-sets.js mood.lights) on the story lights
        const L = made.mood.lights; scene.fog = new THREE.Fog(made.mood.background, made.mood.fog[0], made.mood.fog[1]); scene.background = new THREE.Color(made.mood.background);
        set.group.traverse(o => { if (o.isHemisphereLight) { o.color.setHex(L.hemi[0]); o.intensity = L.hemi[1] * 1.6; o.groundColor.setHex(L.hemi[2]); } else if (o.isAmbientLight) o.intensity = .12; });
        if (set.sun) { set.sun.color.setHex(L.fill[0]); set.sun.intensity = L.fill[1] * 1.6; } // cool moonlight through the quay door
        const lamp = new THREE.SpotLight(L.key[0], L.key[1] * 1.15, 14, .78, .55, 1.4); lamp.position.set(0, 4.2, 0); lamp.target.position.set(0, 0, 0); lamp.name = 'work lamp over the circle';
        const warm = new THREE.PointLight(L.a[0], L.a[1] * .55, 16, 1.6); warm.position.set(-1.5, 4.5, -5.5); warm.name = 'sodium bay';
        const rim = new THREE.PointLight(L.b[0], L.b[1] * .5, 18, 1.6); rim.position.set(2.5, 3, -12.5); rim.name = 'quay light';
        set.group.add(lamp, lamp.target, warm, rim);
      };
      return { x: 0, z: -3, r: 12, time: 'evening' };
    });
  }
  if (window.StorySets) register(); else window.addEventListener('DOMContentLoaded', register);
  // The stranger is an authored, shot-scale character, not a second boxing rig or a
  // texture of a character. Closed garment sections are vertex-coloured and batched
  // per moving segment. No new assets, textures, atlas uploads or isolated renderer.
  function stranger(scene, key) {
    const T = THREE, V = (x=0,y=0,z=0) => new T.Vector3(x,y,z), Parts = window.StoryCast.Parts;
    const color = { coat:'#2b343a', seam:'#3b454a', inside:'#191d22', welt:'#535c5c', pant:'#323436',
      shoe:'#292b2b', rubber:'#555650', fur:'#914f35', muzzle:'#bd966b', nose:'#392b22' };
    const root = new T.Group(); root.name = 'Dockside stranger'; root.visible = false; scene.add(root);
    const torso = new T.Group(); root.add(torso);
    const material = new T.MeshStandardMaterial({ vertexColors:true, roughness:.96, side:T.DoubleSide });
    const rounded = new T.SphereGeometry(1, 14, 9).toNonIndexed();
    const droplet = (P, xyz, radii, tint, rx=0) => P.add(rounded, P.m(V(...xyz), V(...radii), [rx,0,0]), tint);
    const add = (parent, parts, name) => { const o=new T.Mesh(parts.geometry(),material); o.name=name; parent.add(o); return o; };
    // Oval cross sections [height, x-radius, z-radius, z offset]. Squared front/back folds
    // are suggested by the graduated hem/collar and cuffs, not noisy normals or extra texture.
    function cloth(P, sections, tint, n=20) {
      const pts=[], ind=[];
      for (const [y, rx, rz, z] of sections) for (let i=0;i<n;i++) {
        const a=i/n*Math.PI*2; pts.push(Math.cos(a)*rx,y,z+Math.sin(a)*rz);
      }
      for(let k=0;k<sections.length-1;k++) for(let j=0;j<n;j++){
        const a=k*n+j,b=k*n+(j+1)%n,c=a+n,d=b+n; ind.push(a,c,b,b,c,d);
      }
      const g = new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(ind);g.computeVertexNormals();
      const flat=g.toNonIndexed();P.add(flat,new T.Matrix4(),tint);g.dispose();flat.dispose();
    }
    const jacket=new Parts();
    cloth(jacket,[[.85,.14,.102,0],[.92,.19,.133,0],[1.06,.206,.133,0],[1.24,.221,.148,0],
      [1.43,.265,.158,0],[1.55,.235,.140,0],[1.59,.153,.109,-.01],[1.62,.126,.100,-.01]],color.coat);
    const seam = (P, points, width, tint) => P.ribbon(points.map(v=>V(...v)),width,width*.68,tint,V(1,0,0),9,6);
    seam(jacket,[[0,.93,.135],[0,1.18,.149],[0,1.43,.163],[0,1.59,.115]],.014,color.seam);
    for(const side of [-1,1]){
      seam(jacket,[[side*.032,1.56,.124],[side*.066,1.42,.162],[side*.06,1.31,.157]],.009,color.welt);
      seam(jacket,[[side*.08,1.00,.137],[side*.151,1.07,.109],[side*.176,1.13,.09]],.014,color.seam);
    }
    add(torso,jacket,'Worn zip jacket');
    const head=new T.Group(); head.position.set(0,1.565,0); torso.add(head);
    const h=new Parts();
    // A hood with a genuinely open face rim; the furred cheeks end inside it.
    // Irregular front contour drapes over the brow, hiding eyes and ears, but stops under the muzzle.
    const profiles=[
      [-.205,.001,.002,.003],[-.197,.056,.070,.085],[-.176,.115,.147,.135],[-.103,.159,.219,.147],[-.019,.165,.234,.148],
      [.066,.153,.222,.145],[.118,.137,.172,.118],[.142,.124,.143,.100],[.133,.108,.122,.093]
    ];
    const N=30, hp=[], index=[];
    const curve=(z,rx,hi,lo,a)=>[Math.cos(a)*rx,.093+Math.sin(a)*(Math.sin(a)>0?hi:lo),
      z+(z>0?(.036*Math.max(0,Math.sin(a))-.017*Math.max(0,-Math.sin(a))):0)];
    for(const prof of profiles) for(let i=0;i<N;i++) hp.push(...curve(...prof,i/N*Math.PI*2));
    for(let k=0;k<profiles.length-1;k++)for(let j=0;j<N;j++){
      const a=k*N+j,b=k*N+(j+1)%N,c=a+N,d=b+N;index.push(a,b,c,b,d,c);
    }
    const H=new T.BufferGeometry();H.setAttribute('position',new T.Float32BufferAttribute(hp,3));H.setIndex(index);H.computeVertexNormals();
    // Outward normals across the main shell and a dark turn-under at the open edge.
    const G=H.toNonIndexed();h.add(G,new T.Matrix4(),color.coat);H.dispose();G.dispose();
    const rim = profiles[profiles.length-2], trim = [];
    for(let i=0;i<=24;i++) trim.push(V(...curve(...rim,i/24 * Math.PI*2)));
    h.ribbon(trim,.014,.015,color.seam,V(0,0,1),24,6);
    droplet(h,[0,.114,.020],[.109,.144,.115],color.inside);
    droplet(h,[0,.067,.108],[.080,.079,.076],color.fur,.22);
    // Cream lower muzzle rises into a tapered, longer nose bridge; no eyes,
    // teeth or unmistakable ears are visible. The coal tip is small and flat.
    droplet(h,[0,.028,.150],[.074,.041,.090],color.muzzle,.13);
    droplet(h,[0,.047,.224],[.034,.014,.022],color.nose,.18);
    add(head,h,'Open, shadowed fabric hood and partial muzzle');
    const jaw=new T.Group(); jaw.position.set(0,.008,.137);head.add(jaw);
    const j=new Parts();droplet(j,[0,-.014,.027],[.061,.015,.066],'#9e704e',-.18);add(jaw,j,'Subtle speaking jaw');

    const arms=[], legs=[];
    const upperLen=.444, lowerLen=.424, ankleY=.086, hipY=.915;
    for(const side of [-1,1]){
      const shoulder=new T.Group(), elbow=new T.Group(); shoulder.position.set(side*.207,1.493,0);torso.add(shoulder); elbow.position.set(0,-.272,0);shoulder.add(elbow);
      const sleeve=new Parts();cloth(sleeve,[[-.332,.064,.067,0],[-.286,.074,.074,0],[-.2,.089,.089,0],[-.07,.099,.095,0],[0,.087,.081,0],[.045,.064,.062,0],[.068,.025,.03,0]],color.coat,14);
      add(shoulder,sleeve,'Soft shoulder and upper sleeve');
      const cuff=new Parts();cloth(cuff,[[-.278,.052,.05,0],[-.249,.056,.056,0],[-.217,.063,.064,0],[-.074,.072,.073,0],[.060,.060,.062,0]],color.coat,14);
      cloth(cuff,[[-.278,.053,.051,0],[-.247,.057,.057,0]],color.seam,14);
      droplet(cuff,[0,-.291,.009],[.047,.068,.037],color.fur);
      add(elbow,cuff,'Sleeve cuff and paw');arms.push({shoulder,elbow,side});

      const hip=new T.Group(), knee=new T.Group(), foot=new T.Group();hip.position.set(side*.108,hipY,0);root.add(hip);knee.position.y=-upperLen;hip.add(knee);root.add(foot);
      const thigh=new Parts(), shin=new Parts(), shoe=new Parts();
      cloth(thigh,[[-upperLen-.063,.067,.07,.003],[-upperLen-.025,.078,.077,.003],[-.30,.088,.091,0],[-.10,.102,.103,0],[.04,.10,.103,0]],color.pant,16);
      cloth(shin,[[-lowerLen-.014,.060,.061,0],[-.29,.066,.066,0],[-.095,.077,.080,0],[.065,.068,.068,0]],color.pant,16);
      droplet(shoe,[0,-.028,.051],[.074,.058,.140],color.shoe);
      droplet(shoe,[0,-.070,.053],[.074,.015,.140],color.rubber);
      add(hip,thigh,'Trousers above knee');add(knee,shin,'Trousers below knee');add(foot,shoe,'Flat walking shoe');
      legs.push({hip,knee,foot,side});
    }
    rounded.dispose();
    let yaw=null, neck=0;
    function frame(state, actors, talks, dt, clock) {
      root.visible=Boolean(state&&state.act!=='off'); if(!root.visible){ yaw=null;return; }
      const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
      root.position.set(state.x,(state.y||0)-.015,state.z);
      yaw=yaw==null?state.ry:yaw+turn(yaw,state.ry)*(1-Math.exp(-dt*9));
      root.rotation.y=yaw;
      const weight=state.walking?Math.min(1,state.speed/.84):0, stride=.92;
      const pace=state.dist/stride;
      torso.rotation.z=Math.cos(pace*Math.PI*2)*.021*weight;
      torso.position.y=.013*weight*Math.cos(pace*4*Math.PI);
      for(const {hip,knee,foot,side} of legs){
        const u=(pace+(side<0?.5:0))%1, stance=u<.5, w=(u-(stance?0:.5))*2;
        const z=(stance?.23-.46*w:-.23+.46*(w*w*(3-2*w)))*weight;
        const y=ankleY+(stance?0:Math.sin(Math.PI*w)*.093*weight);
        const dy=hipY-y, d=Math.min(upperLen+lowerLen-.002,Math.hypot(dy,z));
        const bend=Math.acos((d*d-upperLen*upperLen-lowerLen*lowerLen)/(2*upperLen*lowerLen));
        const pitch=Math.atan2(z,dy)+Math.atan2(lowerLen*Math.sin(bend),upperLen+lowerLen*Math.cos(bend));
        hip.rotation.x=-pitch;knee.rotation.x=bend;foot.position.set(hip.position.x,y,z);
        foot.rotation.x=stance?0:-.12*Math.sin(Math.PI*w)*weight;
      }
      for(const {shoulder,elbow,side} of arms){
        shoulder.rotation.set(side*Math.sin(pace*Math.PI*2)*.26*weight-.02,0,side*.11);
        elbow.rotation.x=-.14-.22*weight*Math.max(0,-side*Math.sin(pace*Math.PI*2));
      }
      const look=actors[state.look], target=look?Math.atan2(look.x-state.x,look.z-state.z):state.ry;
      const to=Math.max(-.67,Math.min(.67,turn(yaw,target)));
      neck+=(to-neck)*(1-Math.exp(-dt*8));head.rotation.set(.14,neck,0); // chin stays tucked under the hood
      jaw.rotation.x=talks?-.19*(.4+.6*Math.abs(Math.sin(clock*12))):0;
    }
    return {key,root,small:true,headHeight:1.68,frame,reset(){yaw=null;neck=0;},dispose(){root.parent?.remove(root);root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});material.dispose();}};
  }
  window.DocksSets = { register, stranger };

  /* Props follow solved world contacts. All source boxing gloves keep their original geometry and visibility after the film. */
  function createFinale({ scene, rigs, kind }) {
    const T = THREE, V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
    const dispose = [], part = new T.Group();
    scene.add(part);
    function material(color, roughness = .65, metalness = 0) {
      const m = new T.MeshStandardMaterial({ color, roughness, metalness }); dispose.push(m); return m;
    }
    function mesh(geometry, m, g, x, y, z) {
      const o = new T.Mesh(geometry,m); o.position.set(x,y,z); g.add(o); dispose.push(geometry);
      o.castShadow=o.receiveShadow=true; return o;
    }
    function box(w,h,d,m,g,x,y,z) { return mesh(new T.BoxGeometry(w,h,d),m,g,x,y,z); }
    const smooth=(a,b,t)=>{ const u=Math.max(0,Math.min(1,(t-a)/(b-a))); return u*u*(3-2*u); };
    if(kind==='rematch') {
      // The authored close spectators occupy the front row. Fill the sides and far rows with the game's mobile-budget venue crowd.
      const CROWD = window.StoryGymFight?.CROWD;
      const people = CROWD && window.ArenaSets?.people?.({...CROWD, g:0, skip:(x,z)=>z<-3.8 || (z>3.2 && x>.00 && x<2.9),
        lights:[{ x:0,y:4.3,z:0,c:[1,.88,.69],power:1.5,r:7,wrap:.4 }]});
      if(people){ people.group.position.set(-4.6,0,-3.3); part.add(people.group); }
      return { frame:t=>people?.sway(t),dispose(){part.parent?.remove(part); people?.dispose();} };
    }
    const rigsMade = {};
    const fur = { brick:'#dcb38d', pip:'#939ba7', fighter:'#b98143' };
    for(const k of ['brick','fighter','pip']) {
      const rig=rigs[k]; if(!rig || !window.Paws?.attach) continue;
      const glove={}, flags={}, added=[];
      for(const side of ['L','R']) {
        const j=rig.joints['hand'+side]; glove[side]=j.children.filter(o=>!o.isBone);
        for(const o of glove[side]) flags[o.uuid]=o.visible;
      }
      const wrap = k==='fighter';
      const sets = window.Paws.attach(rig,{fallback:fur[k],wraps:wrap,name:'Finale hand'});
      for(const o of sets)o.visible=false;
      for(const side of ['L','R']) {
        const j=rig.joints['hand'+side]; for(const o of j.children) if(!o.isBone&&!glove[side].includes(o)) added.push(o);
      }
      rigsMade[k]={rig,glove,flags,paws:Object.fromEntries(sets.map(o=>[o.userData.paw.side,o])),added};
    }
    function gear(k, mode) {
      const made=rigsMade[k]; if(!made)return;
      for(const side of ['L','R']){
        const bare=mode==='both'||mode===side;
        for(const o of made.glove[side]) o.visible=!bare&&made.flags[o.uuid];
        if(made.paws[side]) made.paws[side].visible=bare;
      }
    }
    const dark=material(0x20252d,.57), steel=material(0x676360,.36,.42), wood=material(0x684936,.75), rubber=material(0x242527,.9), tape=material(0xe1d7c1,.88);
    const glove=new T.Group(); glove.visible=false; part.add(glove);
    for(const [x,y,z,a,b,c] of [[0,-.075,.024,.089,.105,.075],[-.061,-.049,.092,.047,.069,.043],[0,.029,.016,.091,.044,.074]]) {
      mesh(new T.SphereGeometry(1,16,10),dark,glove,x,y,z).scale.set(a,b,c);
    }
    box(.154,.023,.139,steel,glove,0,.031,.018);
    const wraps=new T.Group(); wraps.visible=false; part.add(wraps);
    const rolls=new T.CylinderGeometry(.046,.046,.059,18);
    for(const x of [-.036,.031]) {
      const o=mesh(rolls,tape,wraps,x,0,0); o.rotation.z=Math.PI*.5;
      mesh(new T.TorusGeometry(.026,.004,5,14),wood,wraps,x+.031,0,0).rotation.y=Math.PI*.5;
    }
    function chair(x,z,yaw) {
      const g=new T.Group(); g.position.set(x,0,z); g.rotation.y=yaw; part.add(g);
      box(.44,.036,.405,wood,g,0,.458,0);
      for(const xx of [-.168,.168]){
        for(const zz of [-.136,.148]){
          const o=box(.021,.49,.021,steel,g,xx,.247,zz); o.rotation.x=zz>0 ? .26 : -.23;
          box(.028,.022,.027,rubber,g,xx,.012,zz+(zz>0?.06:-.05));
        }
        box(.025,.433,.025,steel,g,xx,.66,-.165);
      }
      box(.39,.20,.031,wood,g,0,.852,-.165);
      box(.35,.027,.026,steel,g,0,.315,-.07);
      return g;
    }
    const chairs={
      fighter:{prop:chair(.25,.84,Math.PI),x:.25,z:.84,yaw:Math.PI,delay:0},
      bruno:{prop:chair(2.08,1.27,Math.PI+.12),x:2.08,z:1.27,yaw:Math.PI+.12,delay:.55}
    };
    const wrist=(rig,s)=>rig.joints['hand'+s].getWorldPosition(V());
    const loc=(rig,world)=>rig.root.worldToLocal(world.clone()).toArray();
    function poseChair(ctl,rig,u){
      const f=smooth(18.62,19.70,u),turn=u>19.70;
      const yaw=turn?rig.root.rotation.y:ctl.yaw;
      const r=rig.root.position;
      // The chair leaves the ground while it still faces the same way.
      // After that, both hands and the chair follow the player's turn together.
      ctl.prop.rotation.set(0,yaw,0);
      ctl.prop.position.set(
        ctl.x+(r.x+Math.sin(yaw)*.502-ctl.x)*f,
        .245*f,
        ctl.z+(r.z+Math.cos(yaw)*.502-ctl.z)*f
      );
      ctl.prop.updateWorldMatrix(true,false);
    }
    function reach(k,t) {
      const rig=rigs[k]; if(!rig)return null;
      if (k==='brick' && t>=.25 && t<1.92) {
        const w=smooth(.25,.66,t)*(1-smooth(1.56,1.92,t));
        const grip=loc(rig,wrist(rig,'R'));
        return { L:{at:[grip[0],grip[1]-.02,grip[2]+.045], w, paw:'grip',rest:true} };
      }
      if ((k==='brick'||k==='fighter') && t>=2.28 && t<5.45) {
        const w=smooth(2.28,3.08,t)*(1-smooth(4.22,5.15,t));
        const raised=.023*Math.sin((t-3.08)*12)*w, elbow=k==='brick'?1:-1;
        return { R:{at:loc(rig,V(-4.6+.044*elbow,2.28+raised,-3.04)),w,paw:'grip',palm:[-1,0,0],turn:.55,rest:true} };
      }
      if ((k==='pip'||k==='fighter') && t>=5.6 && t<9.32) {
        const w=smooth(5.68,6.46,t)*(1-smooth(k==='pip'?7.34:8.45,k==='pip'?8.04:9.15,t));
        return {R:{at:loc(rig,V(.42+(k==='pip'?.035:-.035),1.17,-4.13)),w,paw:'grip',rest:true}};
      }
      const ctl=chairs[k], u=t-(ctl?.delay||0);
      if(ctl&&u>=17.5){
        poseChair(ctl,rig,u);
        const w=smooth(17.70,18.60,u);
        const grip=x=>({at:loc(rig,ctl.prop.localToWorld(V(x,.904,-.132))),w,paw:'grip',pole:[-Math.sign(x)*.72,-.65,.14],palm:[0,0,-1],turn:.52,rest:true});
        return {R:grip(-.131),L:grip(.131)};
      }
      return null;
    }
    function before(t) {
      gear('brick', t>=1.32?'R':'kit');
      gear('fighter',t>=2.22?'both':'kit');
      gear('pip', t>=5.60?'both':'kit');
    }
    function frame(t) {
      glove.visible=t>=1.32&&t<5.6;
      if(glove.visible){const j=rigs.brick.joints.handL; glove.position.copy(j.getWorldPosition(V())); glove.quaternion.copy(j.getWorldQuaternion(new T.Quaternion())); glove.translateY(-.09);}
      wraps.visible=t>=5.60&&t<9.35;
      if(wraps.visible){const k=t<7.58?'pip':'fighter'; wraps.position.copy(wrist(rigs[k],'R')).add(V(0,.054,.025));}
      for(const [k,ctl] of Object.entries(chairs))poseChair(ctl,rigs[k],t-ctl.delay);
    }
    function cleanup(){
      for(const {glove,flags,added} of Object.values(rigsMade)){
        for(const side of ['L','R'])for(const o of glove[side])o.visible=flags[o.uuid];
        for(const o of added)o.parent?.remove(o);
      }
      part.parent?.remove(part);for(const o of new Set(dispose))o.dispose();
    }
    return { reach,before,frame,dispose:cleanup };
  }
  window.ChapterFinaleStage = { create:createFinale };
})();
