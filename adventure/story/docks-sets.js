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
      // the crowd sways while anything renders (a never-culled, invisible helper drives it from the render loop)
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(.01, .01), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      tick.frustumCulled = false; tick.name = 'docks crowd sway'; const t0 = performance.now();
      tick.onBeforeRender = () => { const t = (performance.now() - t0) / 1000; crowd.forEach((m, j) => { m.position.y = .014 * Math.sin(t * 2.3 + j * 2.4); }); };
      c.add(tick, false, false);
      c.objects.docks = made; c.objects.crowd = crowd;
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
  window.DocksSets = { register };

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
