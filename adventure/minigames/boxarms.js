/* The player's own two arms for games seen through the lion's eyes: shoulder, arm, forearm and league glove, muscles that tighten (boxarm.json, made by bake.py; own work on a MakeHuman CC0 body).
 * It answers to what Puppet asks of a body (bone, inv, rest, rig, group, after), so the finished new lion can take its place: give the game that body instead of this one.
 *   const A = new BoxArms(json); new Puppet(A) ; A.tight.R = 0..1 ; every frame after puppet.write(): A.after(null, null, seconds) */
(() => {
  'use strict';
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const { LionHelpers } = (() => {
const I4=[1,0,0,0], D=180/Math.PI;
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
const inv=a=>[a[0],-a[1],-a[2],-a[3]];
const pow=(q,t)=>{ if(q[0]<0) q=q.map(x=>-x); const s=Math.hypot(q[1],q[2],q[3]); if(s<1e-9) return I4.slice(); const a=Math.atan2(s,q[0])*t,k=Math.sin(a)/s; return [Math.cos(a),q[1]*k,q[2]*k,q[3]*k]; };
const axis=(v,deg)=>{ const l=Math.hypot(...v),a=deg/D/2,k=Math.sin(a)/l; return [Math.cos(a),v[0]*k,v[1]*k,v[2]*k]; };
const rot=(q,v)=>mul(mul(q,[0,...v]),inv(q)).slice(1);
const split=q=>{ if(q[0]<0) q=q.map(x=>-x); const n=Math.hypot(q[0],q[2]),t=n>1e-6?[q[0]/n,0,q[2]/n,0]:I4.slice(); return [mul(q,inv(t)),t]; };
const deg=q=>2*D*Math.atan2(Math.hypot(q[1],q[2],q[3]),Math.abs(q[0]));
const mod=(a,b)=>((a%b)+b)%b, twist=t=>mod(2*D*Math.atan2(t[2],t[0])+180,360)-180;
const ramp=(x,a,b)=>{ const u=Math.min(1,Math.max(0,(x-a)/(b-a))); return u*u*(3-2*u); };
const q2m=q=>{ const [w,x,y,z]=q; return [[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]; };
const m2q=m=>{ const t=[1+m[0][0]+m[1][1]+m[2][2],1+m[0][0]-m[1][1]-m[2][2],1-m[0][0]+m[1][1]-m[2][2],1-m[0][0]-m[1][1]+m[2][2]],k=t.indexOf(Math.max(...t)),s=Math.sqrt(t[k])*2; const q=[[s/4,(m[2][1]-m[1][2])/s,(m[0][2]-m[2][0])/s,(m[1][0]-m[0][1])/s],[(m[2][1]-m[1][2])/s,s/4,(m[0][1]+m[1][0])/s,(m[0][2]+m[2][0])/s],[(m[0][2]-m[2][0])/s,(m[0][1]+m[1][0])/s,s/4,(m[1][2]+m[2][1])/s],[(m[1][0]-m[0][1])/s,(m[0][2]+m[2][0])/s,(m[1][2]+m[2][1])/s,s/4]][k],l=Math.hypot(...q); return q.map(x=>x/l); };
const mm=(a,b)=>a.map(r=>[0,1,2].map(j=>r[0]*b[0][j]+r[1]*b[1][j]+r[2]*b[2][j])), mv=(a,v)=>a.map(r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2]), tr=a=>[0,1,2].map(i=>[a[0][i],a[1][i],a[2][i]]);
const m3=r=>r.map(x=>x.slice(0,3)), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], Yv=[0,1,0];
class LionHelpers{
  constructor(json,root){
    this.J=json; this.R={}; this.b={}; const by={}; root&&root.traverse(o=>{ if(o.name&&!(o.name in by)) by[o.name]=o; });
    for(const b of json.bones){ const m=m3(b.rest); this.R[b.name]={m,p:b.rest.map(r=>r[3]),q:m2q(m),isNew:b.new}; const o=by[b.name]||by[b.name.replace('.','')]; if(o) this.b[b.name]=o; }   // GLTFLoader takes the dots out of names
    this.need=new Set(); for(const r of json.rules) for(const k of ['of','next','clav','arm']) if(r[k]) [].concat(r[k]).forEach(n=>this.need.add(n)); for(const r of json.shapes||[]) (r.kind==='arm'?[r.clav,r.arm]:r.of).forEach(n=>this.need.add(n));
    this.old={};
  }
  read(){ for(const n of this.need){ const o=this.b[n]; if(o){ const q=o.quaternion; this.old[n]=mul(inv(this.R[n].q),[q.w,q.x,q.y,q.z]); } } return this.old; }
  solve(old,breath=0){          // old: {name:[w,x,y,z] measured from rest}; gives {name:[quaternion,location]} measured from rest
    const q=n=>old[n]||I4, out={};
    for(const r of this.J.rules){ const n=r.bone;
      if(r.kind==='share'){ const [sw,tw]=split(q(r.of)),Q=mul(pow(sw,r.swing),pow(tw,r.twist)),a=deg(sw); let L=[0,0,0]; for(const p of r.push||[]){ const b=p.axis==='a'?a:2*D*Math.atan2(sw['wxyz'.indexOf(p.axis)],sw[0]); L=add(L,p.by,ramp(b*p.sign,p.from,p.to)); } out[n]=[Q,r.turned?rot(Q,L):L]; }
      else if(r.kind==='untwist'){ const T=twist(split(q(r.of))[1]),U=r.next?twist(split(q(r.next))[1]):0; out[n]=[axis(Yv,r.share*(T+U)-T),[0,0,0]]; }
      else if(r.kind==='scapula'){ const Rc=this.R[r.clav].m,S=this.R[n],M=mm(Rc,q2m(q(r.clav))),d0=mv(Rc,mv(r.arm0,Yv)),d=mv(M,mv(r.arm0,mv(q2m(q(r.arm)),Yv))),c=mv(M,Yv),c0=mv(Rc,Yv),F=r.fwd,U=r.up,dd=add(d,d0,-1),dc=add(c,c0,-1),up=dot(dd,U),fw=dot(dd,F),lift=dot(dc,U),prot=dot(dc,F);
        const yaw=r.yaw_arm*fw+r.yaw_clav*prot,tip=r.tip_arm*Math.max(-.3,up)+r.tip_clav*lift,rise=r.rise_arm*Math.max(0,up)+r.rise_clav*lift,Y=q2m(axis(U,r.side*yaw)),p=add(add(r.centre,mv(Y,add(S.p,r.centre,-1))),U,rise),R=mm(mm(Y,q2m(axis(r.normal,r.side*tip))),S.m),Si=tr(S.m);
        out[n]=[m2q(mm(Si,R)),mv(Si,add(p,S.p,-1))]; }
      else if(r.kind==='breath') out[n]=[axis([1,0,0],r.turn*breath),r.by.map(x=>x*breath)];
      else if(r.kind==='palm'){ let f=0; for(const b of r.of) f+=2*D*Math.atan2(q(b)[1],q(b)[0]); out[n]=[axis(r.axis,r.turn*ramp(f/r.of.length,20,85)),[0,0,0]]; }
    } return out; }
  update(breath=0){ const out=this.solve(this.read(),breath);
    for(const n in out){ const o=this.b[n]; if(!o) continue; const R=this.R[n],[q,l]=out[n],Q=mul(R.q,q),t=add(R.p,mv(R.m,l)); o.quaternion.set(Q[1],Q[2],Q[3],Q[0]); o.position.set(t[0],t[1],t[2]); } }
  shapes(old=this.read()){ const o={}; for(const r of this.J.shapes||[]){ if(r.kind==='arm'){ const d=mv(this.R[r.clav].m,mv(q2m(old[r.clav]||I4),mv(r.arm0,mv(q2m(old[r.arm]||I4),Yv)))); o[r.name]=ramp(dot(d,r.way),r.from,r.to); continue; } let f=0; for(const b of r.of){ const q=old[b]||I4; f+=2*D*Math.atan2(q[1],q[0]); } o[r.name]=ramp(f/r.of.length,r.from,r.to); } return o; }
  updateShapes(mesh){ const s=this.shapes(); for(const n in s){ const i=mesh.morphTargetDictionary?.[n]; if(i!==undefined) mesh.morphTargetInfluences[i]=s[n]; } }
}

return { LionHelpers }; })();
  class BoxArms {
    constructor(j, o = {}) {
      this.dye = { value: o.glove === 'blue' ? 1 : 0 };
      this.json = j; this.group = new T.Group(); this.group.name = 'own arms'; this.bone = {}; this.inv = {}; this.rest = {}; this.meshes = []; this.hand = {}; this.fill = { value: 0 }; this.lit = { value: .5 }; // lit: how much light the arms take; a hard lamp close by needs less
      this.tight = { L: .25, R: .25 }; this.heat = { value: 0 }; this.trash = []; const M = {}, list = j.bones.map(([n, p, m]) => [n, p, new T.Matrix4().fromArray(m)]);
      for (const s of 'LR') { const h = V().setFromMatrixPosition(list.find(b => b[0] === 'Hand.' + s)[2]), f = V().setFromMatrixPosition(list.find(b => b[0] === 'Fingers1.' + s)[2]), t = V().setFromMatrixPosition(list.find(b => b[0] === 'Thumb1.' + s)[2]), d = f.clone().sub(h).normalize(), w = t.sub(h); w.addScaledVector(d, -w.dot(d)).normalize(); for (const [n, k] of [['Index1.', .035], ['Little1.', -.04]]) list.push([n + s, 'Hand.' + s, new T.Matrix4().setPosition(f.clone().addScaledVector(w, k))]); }
      const has = new Set(list.map(b => b[0])); this.rig = { bones: [] }; for (const [n, p0, m] of list) { const p = has.has(p0) ? p0 : /^(Neck|Shoulder)/.test(n) ? 'Chest' : /^UpLeg/.test(n) ? 'Hips' : null; M[n] = m; const b = this.bone[n] = new T.Bone(); b.name = n.replace('.', ''); const l = p ? M[p].clone().invert().multiply(m) : m; l.decompose(b.position, b.quaternion, b.scale); b.scale.set(1, 1, 1); (p ? this.bone[p] : this.group).add(b); this.inv[n] = m.clone().invert(); this.rest[n] = { q: b.quaternion.clone(), p: b.position.clone() }; this.rig.bones.push({ name: n, parent: p || '' }); }
      for (const [n, q] of [['Fingers1', [.6428, 0, 0, .766]], ['Fingers2', [.766, 0, 0, .6428]], ['Thumb1', [.1626, .6294, .2635, .7127]], ['Thumb2', [.1493, .012, -.0764, .9858]]]) for (const s of 'LR') this.bone[n + '.' + s].quaternion.set(q[0], s === 'L' ? q[1] : -q[1], s === 'L' ? q[2] : -q[2], q[3]); // the closed hand inside the glove
      this.help = new LionHelpers(j.helpers, null); for (const b of j.helpers.bones) if (this.bone[b.name]) this.help.b[b.name] = this.bone[b.name];
      const n = this.n = raw(j.pos).byteLength / 6, S = j.scale / 32767, P = new Int16Array(raw(j.pos)), N = new Int8Array(raw(j.nor)), dT = new Int8Array(raw(j.tight)), dN = new Int8Array(raw(j.tightN)), dF = new Int8Array(raw(j.fwd)), nb = this.nb = j.n, C = j.centre, col = new T.BufferAttribute(new Uint8Array(raw(j.col)), 3, true), uv = new T.BufferAttribute(new Uint16Array(raw(j.uv)), 2, true), ji = new T.BufferAttribute(new Uint8Array(raw(j.ji)), 4), jw = new T.BufferAttribute(new Uint8Array(raw(j.jw)), 4, true), ix = new Uint16Array(raw(j.ix)); this.dT = dT; this.dN = dN; this.dF = dF;
      const pic = (s, srgb) => { const t = new T.Texture(); t.flipY = false; if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = 4; const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = 'data:image/webp;base64,' + s; this.trash.push(t); return t; }, map = pic(j.map, true), rel = pic(j.rel, false); this.arm = {};
      for (const s of 'RL') {
        const k = s === 'R' ? 1 : -1, g = new T.BufferGeometry(), b = new Float32Array(n * 3), q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { b[i * 3] = k * (P[i * 3] * S + C[0]); b[i * 3 + 1] = P[i * 3 + 1] * S + C[1]; b[i * 3 + 2] = P[i * 3 + 2] * S + C[2]; q[i * 3] = k * N[i * 3] / 127; q[i * 3 + 1] = N[i * 3 + 1] / 127; q[i * 3 + 2] = N[i * 3 + 2] / 127; }
        const pos = new T.BufferAttribute(b.slice(), 3).setUsage(T.DynamicDrawUsage), nor = new T.BufferAttribute(q.slice(), 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('rest', new T.BufferAttribute(b, 3)); g.setAttribute('uv', uv); g.setAttribute('info', col); g.setAttribute('skinIndex', ji); g.setAttribute('skinWeight', jw); let I = ix; if (k < 0) { I = ix.slice(); for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a; } } g.setIndex(new T.BufferAttribute(I, 1));
        const ax = j.axis.map(a => V(a[0] * k, a[1], a[2])), E = V().setFromMatrixPosition(M['Forearm.' + s]); const m = new T.MeshStandardMaterial({ map, normalMap: rel, roughness: 1, skinning: true }); const heat = s === 'R' ? this.heat : { value: 0 };
        m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { heat, own: this.fill, lit: this.lit, dye: this.dye, axU: { value: ax[0] }, axF: { value: ax[1] }, elb: { value: E } });
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest,info; varying vec3 vRest,vInfo;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest=rest; vInfo=info;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
            varying vec3 vRest,vInfo; uniform vec3 axU,axF,elb; uniform float heat,own,lit,dye; float furH; float isGl;
            float h3(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
            float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
            float coat(vec3 p){ vec3 d=p-elb; vec3 a=normalize(mix(axU,axF,smoothstep(-.03,.05,dot(d,axF)))); float s=dot(d,a); vec3 o=d-a*s; o+=.006*sin(s*31.+o.yzx*40.); return n3(o*330.+a*s*26.)*.6+n3(o*760.+a*s*60.+7.)*.4; }`)
            .replace('#include <map_fragment>', `#include <map_fragment>
              isGl=step(.5,vInfo.g); float sh=vInfo.r*2.; furH=coat(vRest); vec3 fu=diffuseColor.rgb; float lum=dot(fu,vec3(.35,.5,.15)); fu=mix(fu,vec3(.66,.245,.040)*(.52+1.0*lum),.80); fu*=mix(vec3(.26,.16,.12),vec3(1.),smoothstep(.25,1.,sh))*(1.+.5*max(0.,sh-1.)); fu*=.78+.46*furH; vec3 gl=diffuseColor.rgb; float rd=clamp((gl.r-max(gl.g,gl.b))*2.2,0.,1.); if(dye>.5) gl=mix(gl*.92,vec3(.012,.075,.50)*(.45+1.1*gl.r),smoothstep(.0,.12,gl.r-max(gl.g,gl.b)+.04*step(gl.r,.12))); else gl=mix(gl*.92,vec3(.50,.010,.014)*(.45+1.1*gl.r),rd); diffuseColor.rgb=mix(fu*lit,gl*.8,isGl);`)
            .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', '{ float L=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)), top=mix(.62,1.05,isGl); outgoingLight*=top*(1.-exp(-L/top))/max(L,1e-4); } gl_FragColor = vec4( outgoingLight, diffuseColor.a );') // close to the lamp the fur keeps its gold and does not go white
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.62+.25*furH, clamp(texture2D(normalMap,vUv).b*.75,.26,.8), isGl);')
            .replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace(/vec3 mapN = texture2D\(\s*normalMap,\s*vUv\s*\)\.xyz \* 2\.0 - 1\.0;/, 'vec2 bn = texture2D(normalMap,vUv).xy*2.-1.; vec3 mapN = vec3(bn*mix(.55,1.,isGl), sqrt(max(.02,1.-dot(bn,bn))));') + `
              if(isGl<.5){ vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); float hx=dFdx(furH),hy=dFdy(furH); vec3 r1=cross(dy,normal),r2=cross(normal,dx); float dt=dot(dx,r1); vec3 gr=sign(dt)*(hx*r1+hy*r2); normal=normalize(abs(dt)*normal-gr*.0006); }`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
              { float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.); totalEmissiveRadiance+=diffuseColor.rgb*(own+(1.-isGl)*(.10+fr*.16))+heat*isGl*(vec3(1.,.36,.06)*fr*.55+mix(vec3(.35,.03,.0),vec3(.02,.10,.35),dye)*.16); }`); };
        m.customProgramCacheKey = () => 'own arms 1'; m.extensions = { derivatives: true }; const o = new T.SkinnedMesh(g, m); o.name = 'own arm ' + s; o.bind(new T.Skeleton(j.keep.map(a => this.bone[a.replace('.R', '.' + s)]), j.keep.map(a => this.inv[a.replace('.R', '.' + s)].clone())), new T.Matrix4()); o.frustumCulled = false; o.receiveShadow = false; o.userData.part = 'Body'; this.group.add(o); this.meshes.push(o); this.trash.push(g, m); this.arm[s] = { o, pos, nor, b, q, k, t: -1, f: -1 };
      }
    }
    dress(s, t, f) { const a = this.arm[s]; if (Math.abs(a.t - t) < .008 && Math.abs(a.f - f) < .008) return; a.t = t; a.f = f; const { b, q, k } = a, P = a.pos.array, N = a.nor.array, A = this.dT, B = this.dN, F = this.dF, u = .03 / 127, m = this.nb * 3; for (let i = 0; i < m; i += 3) { P[i] = b[i] + k * u * (A[i] * t + F[i] * f); P[i + 1] = b[i + 1] + u * (A[i + 1] * t + F[i + 1] * f); P[i + 2] = b[i + 2] + u * (A[i + 2] * t + F[i + 2] * f); N[i] = q[i] + k * B[i] * t / 63; N[i + 1] = q[i + 1] + B[i + 1] * t / 63; N[i + 2] = q[i + 2] + B[i + 2] * t / 63; } for (const x of [a.pos, a.nor]) { x.updateRange.offset = 0; x.updateRange.count = m; x.needsUpdate = true; } }
    after() { this.help.update(0); const S = this.help.shapes(); for (const s of 'LR') this.dress(s, this.tight[s], S['Fix_ArmFwd.' + s] || 0); }
    dispose() { for (const x of this.trash) x.dispose(); for (const m of this.meshes) m.skeleton.dispose?.(); }
  }
  window.BoxArms = BoxArms;
})();
