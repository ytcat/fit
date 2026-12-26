/* Modelled bodies of the game's figures (GOTR cast 6): one skeleton, three draw calls, a real moving face.
 * MADE BY build_cast_js.mjs from cast_body_src.js + rig_helpers.js + hair_swing.js + facemove.js: change those, never this file.
 *   CastBody.load(id, { dir, level: 'hi' | 'lo', outfit: 'street' | 'league' }) -> Promise<Body | null>
 *   body.use(level, outfit) ; body.wear(outfit) -> Promise    one file at a time: the old one is given back when the new one is there
 *   body.sleep()                                     gives back meshes and pictures; the next frame that shows the body fetches them again
 *   body.after(rig, M, now)                          every frame, from cast-model.js, once the game's pose is on the bones:
 *        face (mood, words, blinks, gaze) -> fingers -> helper bones -> hair, tail and cloth swing -> shapes
 *   body.say(text) ; body.mood(name, k) ; body.hand = { L, R }  (relaxed | open | point | grip | fist; null: as the game's paws)
 * Shapes are thin lists added up on the CPU, only where and when something changed (three r128 mixes 8 at a time, a face needs 20).
 * World: metres, y up, the body faces +z; the rig it hangs on may be mirrored (scale -1 on x). */
(() => {
  'use strict';
  if (typeof window === 'undefined' || !window.THREE) return;
  const T = THREE, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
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

return { LionHelpers };
})();
  const { HairSwing } = (() => {
const V=(x,y,z)=>[x,y,z], add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], len=a=>Math.sqrt(dot(a,a));
const qmul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];   // w x y z
const qn=q=>{const l=1/Math.hypot(q[0],q[1],q[2],q[3]);return[q[0]*l,q[1]*l,q[2]*l,q[3]*l];}, qrot=(q,v)=>{const u=[q[1],q[2],q[3]],t=mul(cross(u,v),2);return add(add(v,mul(t,q[0])),cross(u,t));};
const qfromto=(a,b)=>{const d=dot(a,b);if(d<-.9999)return[0,1,0,0];const c=cross(a,b);return qn([1+d,c[0],c[1],c[2]]);}, qlerp=(a,b,t)=>{const s=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]<0?-1:1;return qn([0,1,2,3].map(i=>a[i]+(b[i]*s-a[i])*t));};
class HairSwing{
  constructor(cfg,{down=[0,0,-1],carry=.55,grav=6.5,rate=120,hair=.022,out=[0,-1,0],map=v=>v}={}){
    Object.assign(this,{down,carry,grav,rate});this.x=null;this.prev=null;
    this.ch=cfg.chains.map(c=>({parent:c.parent,out:c.front?map(out):null,B:c.bones.map((b,i)=>{const head=map(b.head),tail=map(b.tail),vec=sub(tail,head);return{name:b.name,head,tail,vec,len:len(vec),w:2*Math.PI*c.hz*(1-.12*i),z:c.damp,lim:c.limit*(1+.25*i)*Math.PI/180};})}));
    this.col=cfg.colliders.map(c=>({bone:c.bone,a:map(c.a),b:map(c.b),r:c.r+(c.arm?hair:0),arm:!!c.arm}));
    this.rest=this.ch.map(c=>c.B.map(b=>this.col.map(k=>k.arm?0:Math.min(k.r,.97*this.dist(b.tail,k.a,k.b)[0]))));
  }
  dist(x,a,b){const ab=sub(b,a),t=Math.min(1,Math.max(0,dot(sub(x,a),ab)/dot(ab,ab))),v=sub(x,add(a,mul(ab,t)));return[len(v),v];}
  reset(P){if(!P){this.x=null;return;}this.x=this.ch.map(c=>c.B.map(b=>add(qrot(P[c.parent].q,b.tail),P[c.parent].t)));this.v=this.ch.map(c=>c.B.map(()=>[0,0,0]));this.prev=P;}
  // P: {bone:{q:[w,x,y,z],t:[x,y,z]}} turn and move of each body bone from its rest place, in one common space
  step(P,dt){
    if(!this.x||len(sub(P.Head.t,this.prev.Head.t))>.6)this.reset(P);
    const n=Math.min(8,Math.max(1,Math.ceil(dt*this.rate-1e-6))),h=dt/n,out={},names=Object.keys(P),S=this.prev;if(!(h>0))return out;
    const at=f=>{const R={};for(const b of names)R[b]={q:qlerp(S[b].q,P[b].q,f),t:add(S[b].t,mul(sub(P[b].t,S[b].t),f))};return R;};
    const col=this.col.map((c,i)=>i).filter(i=>P[this.col[i].bone]);
    for(let k=0;k<n;k++){const A=at(k/n),Z=at((k+1)/n),cp=col.map(i=>{const c=this.col[i],m=Z[c.bone];return{i,arm:c.arm,r:c.r,a:add(qrot(m.q,c.a),m.t),b:add(qrot(m.q,c.b),m.t)};});
      this.ch.forEach((c,ci)=>{let D=Z[c.parent].q,j=add(qrot(D,c.B[0].head),Z[c.parent].t);const j0=add(qrot(A[c.parent].q,c.B[0].head),A[c.parent].t),mv=mul(sub(j,j0),1-this.carry);
        c.B.forEach((b,i)=>{const x=add(this.x[ci][i],mv);let v=this.v[ci][i];const rv=qrot(D,b.vec),goal=add(j,rv),g=mul(sub(this.down,qrot(D,this.down)),this.grav),w=b.w;
          v=mul(add(v,mul(add(g,mul(sub(goal,x),w*w)),h)),1/(1+2*b.z*w*h));let y=add(x,mul(v,h));
          for(const q of cp){const r=q.arm?q.r:this.rest[ci][i][q.i],[d,u]=this.dist(y,q.a,q.b);
            if(q.arm&&c.out&&d<r+.05){const o=qrot(Z[c.parent].q,c.out),f=dot(u,o);if(f>-.5*r)y=sub(y,mul(o,Math.min(.03,(f+.5*r)*.6)));continue;}      // an arm presses the chest hair back
            if(d<r&&d>1e-6)y=add(y,mul(u,(r-d)/d*(q.arm?.6:1)));}
          let u=sub(y,j);u=mul(u,1/Math.max(len(u),1e-9));const e=mul(rv,1/b.len),co=Math.min(1,Math.max(-1,dot(u,e)));
          if(Math.acos(co)>b.lim){let o=sub(u,mul(e,co));o=mul(o,1/Math.max(len(o),1e-9));u=add(mul(e,Math.cos(b.lim)),mul(o,Math.sin(b.lim)));}
          y=add(j,mul(u,b.len));this.v[ci][i]=mul(sub(y,x),1/h);this.x[ci][i]=y;D=qn(qmul(qfromto(e,u),D));j=y;out[b.name]=D;});});}
    this.prev=P;return out;}
}

return { HairSwing };
})();
  const { Face, FaceRig, moodNames } = (() => {
/* Face of the lion: moods, timing, talking, gaze, blinks, breath. Made by js_gen.py from facemove.py, same numbers.
   import { Face, FaceRig } from './facemove.js'
   const rig=new FaceRig(lionScene, THREE), face=new Face(7);
   each frame, AFTER mixer.update(dt) and the helper bones, BEFORE the hair: rig.apply(face.step(dt));
   face.set('anger',.8)  face.look(20,0)  face.say('This ring is mine.')  face.blink()  face.ears(-14,20)  face.breathe(1.8,1.5)
   Ready made curves: rig.apply(sample(json, seconds)) with performance.json. */
const SIDED=["Blink","Squint","EyeWide","BrowDown","BrowInnerUp","BrowUp","CheekUp","Snarl","NostrilOpen","Smile","Stretch","CornerDown","UpperLip","LowerLip","ear","earturn"];
const SINGLE=["Pucker","Press","Funnel","Gulp","jaw","jawside","tongue","tip","tout","nod","turn","tilt","neck","lookx","lookz"];
const LIM={"Blink":1,"Squint":1.1,"EyeWide":1.15,"BrowDown":1.8,"BrowInnerUp":1.4,"BrowUp":1.7,"CheekUp":1.8,"Snarl":1.3,"NostrilOpen":1.5,"Smile":1.2,"Stretch":1.1,"CornerDown":1.4,"UpperLip":1.1,"LowerLip":1.2,"Pucker":1,"Press":1,"Funnel":1,"Gulp":1,"jaw":36};
const GAIN={"BrowDown":0.62,"BrowInnerUp":0.7,"BrowUp":0.68,"CheekUp":0.45,"Snarl":0.72,"Smile":0.74};
const SNARL_LIP=0.62;
const G={"eye":[0,0.0,60,1.0,60],"lid":[0.02,0.22,26,0.72,9],"brow":[0.05,0.26,22,0.62,7],"head":[0.13,0.1,9,0.72,5.5],"ear":[0.09,0.18,20,0.55,7],"nose":[0.12,0.16,20,0.66,8],"cheek":[0.13,0.14,17,0.75,8],"lip":[0.17,0.06,20,0.68,9],"jaw":[0.21,0.0,19,0.62,10]};
const GR={"lookx":"eye","lookz":"eye","Blink":"lid","Squint":"lid","EyeWide":"lid","BrowDown":"brow","BrowInnerUp":"brow","BrowUp":"brow","nod":"head","turn":"head","tilt":"head","neck":"head","ear":"ear","earturn":"ear","Snarl":"nose","NostrilOpen":"nose","CheekUp":"cheek","Smile":"lip","Stretch":"lip","CornerDown":"lip","UpperLip":"lip","LowerLip":"lip","Pucker":"lip","Press":"lip","Funnel":"lip","Gulp":"lip","jaw":"jaw","jawside":"jaw","tongue":"jaw","tip":"jaw","tout":"jaw"};
const LEAD={"roar":[1.15,{"head":-0.12,"jaw":-0.1,"lip":-0.06,"brow":0.0}],"snarl":[0.9,{"nose":-0.06,"lip":0.02}],"anger":[0.62,{"nose":0.18,"lip":0.25,"ear":0.15}],"pain":[1.9,{"lid":-0.02,"brow":-0.03}],"smile":[0.55,{"lip":-0.12,"cheek":0.05,"lid":0.12,"brow":0.1}],"doubt":[0.75,{"brow":0,"head":0.12,"lip":0.2}],"sad":[0.36,{}],"tired":[0.32,{}],"surprise":[1.6,{"brow":-0.03}],"watchful":[1.0,{}],"calm":[0.6,{}],"proud":[0.5,{}],"blow":[0.9,{"lip":-0.1,"jaw":-0.1}],"effort":[1.3,{}]};
const VIS={"AA":[9.5,{"LowerLip":0.3,"UpperLip":0.06}],"AE":[7.5,{"LowerLip":0.28,"Stretch":0.18}],"EH":[6,{"LowerLip":0.25,"Stretch":0.18}],"IY":[3.2,{"Stretch":0.42,"LowerLip":0.26,"Smile":0.12}],"IH":[4.2,{"Stretch":0.25,"LowerLip":0.22}],"OW":[7,{"Funnel":0.55,"Pucker":0.3}],"UW":[3.6,{"Pucker":0.62,"Funnel":0.4}],"AO":[8.5,{"Funnel":0.38,"LowerLip":0.15}],"AH":[6,{"LowerLip":0.18}],"M":[0,{"Press":0.55}],"F":[1.6,{"UpperLip":0.16,"CornerDown":0.1}],"TH":[3.4,{"LowerLip":0.15,"tongue":-6,"tout":6}],"T":[2.6,{"LowerLip":0.18,"tongue":-7}],"L":[4.2,{"LowerLip":0.16,"tongue":-9}],"S":[1.6,{"LowerLip":0.24,"Stretch":0.2}],"SH":[2.6,{"Funnel":0.42,"Pucker":0.18}],"K":[4,{"LowerLip":0.12,"tongue":4}],"R":[3,{"Pucker":0.34,"Funnel":0.24}],"W":[2.4,{"Pucker":0.66,"Funnel":0.25}],"H":[5,{}]};
const VOW=["AA","AE","AH","AO","EH","IH","IY","OW","UW"];
const WORDS={"the":"TH AH","a":"AH","i":"AA IY","am":"AE M","are":"AA R","is":"IH S","you":"IY UW","your":"IY AO R","my":"M AA IY","me":"M IY","this":"TH IH S","that":"TH AE T","king":"K IH K","ring":"R IH K","to":"T UW","of":"AH F","do":"T UW","who":"H UW","one":"W AH T","come":"K AH M","was":"W AA S","here":"H IY R","there":"TH EH R","where":"W EH R","what":"W AH T","have":"H AE F","know":"T OW","now":"T AA UW","eye":"AA IY","lion":"L AA IY AH T","fight":"F AA IY T","right":"R AA IY T","night":"T AA IY T","only":"OW T L IY","home":"H OW M","said":"S EH T","again":"AH K EH T","never":"T EH F R","enough":"IH T AH F","mine":"M AA IY T"};
const TWO=[["tion","SH AH T"],["igh","AA IY"],["sh","SH"],["ch","T SH"],["th","TH"],["ph","F"],["wh","W"],["ck","K"],["ng","K"],["qu","K W"],["ee","IY"],["ea","IY"],["oo","UW"],["ou","AA UW"],["ow","OW"],["oa","OW"],["ai","EH IY"],["ay","EH IY"],["ey","IY"],["oy","AO IY"],["oi","AO IY"],["au","AO"],["aw","AO"],["ie","IY"],["ar","AA R"],["er","AH R"],["ir","AH R"],["ur","AH R"],["or","AO R"],["ll","L"],["ss","S"],["tt","T"],["pp","M"],["bb","M"],["mm","M"],["nn","T"],["rr","R"],["ff","F"],["dd","T"],["gg","K"]];
const ONE={"a":"AE","e":"EH","i":"IH","o":"AA","u":"AH","y":"IY","b":"M","p":"M","m":"M","f":"F","v":"F","t":"T","d":"T","n":"T","l":"L","s":"S","z":"S","x":"K S","c":"K","k":"K","g":"K","q":"K","r":"R","w":"W","h":"H","j":"SH"};
const LONG={"a":"EH IY","e":"IY","i":"AA IY","o":"OW","u":"UW"};
const WEAK=["a","am","an","and","are","at","be","for","he","i","in","is","it","me","my","of","on","or","she","that","the","they","this","to","was","we","you","your"];
const MOODS={"calm":{"Blink_L":0.1,"Blink_R":0.13,"Smile_L":0.1,"Smile_R":0.05,"ear_L":2.0,"earturn_L":4.0,"earturn_R":8.0},"watchful":{"Squint_L":0.42,"Squint_R":0.34,"BrowDown_L":0.75,"BrowDown_R":0.6,"NostrilOpen_L":0.35,"NostrilOpen_R":0.3,"ear_L":-9.0,"ear_R":-6.0,"earturn_L":-6.0,"earturn_R":-2.0,"Press":0.25,"nod":2.0},"proud":{"Blink_L":0.2,"Blink_R":0.24,"Squint_L":0.25,"Squint_R":0.2,"BrowUp_L":0.35,"BrowUp_R":0.2,"CheekUp_L":0.5,"CheekUp_R":0.35,"NostrilOpen_L":0.45,"NostrilOpen_R":0.45,"Smile_L":0.38,"Smile_R":0.26,"CornerDown_R":0.1,"ear_L":4.0,"ear_R":2.0,"earturn_L":6.0,"earturn_R":10.0,"nod":-8.0,"tilt":-2.0},"smile":{"Squint_L":0.62,"Squint_R":0.5,"BrowUp_L":0.6,"BrowUp_R":0.25,"CheekUp_L":1.9,"CheekUp_R":1.5,"Smile_L":1.05,"Smile_R":0.8,"UpperLip_L":0.06,"ear_L":4.0,"earturn_L":12.0,"earturn_R":6.0,"jaw":0.8,"nod":-3.0,"tilt":-4.0},"doubt":{"Squint_R":0.62,"EyeWide_L":0.25,"BrowDown_R":1.35,"BrowInnerUp_L":0.3,"BrowUp_L":1.6,"Smile_L":0.18,"CornerDown_L":0.1,"CornerDown_R":0.7,"ear_L":-6.0,"ear_R":12.0,"earturn_L":-4.0,"earturn_R":22.0,"Press":0.35,"jawside":1.2,"turn":-5.0,"tilt":7.0},"sad":{"EyeWide_L":0.5,"EyeWide_R":0.45,"BrowInnerUp_L":1.4,"BrowInnerUp_R":1.3,"BrowUp_L":1.1,"BrowUp_R":0.85,"CheekUp_L":0.7,"CheekUp_R":0.55,"CornerDown_L":0.85,"CornerDown_R":0.75,"LowerLip_L":0.05,"LowerLip_R":0.03,"ear_L":26.0,"ear_R":30.0,"earturn_L":28.0,"earturn_R":32.0,"nod":10.0,"turn":3.0,"tilt":4.0,"lookz":-5.0},"tired":{"Blink_L":0.5,"Blink_R":0.58,"BrowInnerUp_L":0.7,"BrowInnerUp_R":0.5,"BrowUp_L":0.2,"BrowUp_R":0.3,"NostrilOpen_L":0.3,"NostrilOpen_R":0.3,"CornerDown_L":0.7,"CornerDown_R":0.6,"ear_L":18.0,"ear_R":22.0,"earturn_L":26.0,"earturn_R":32.0,"jaw":3.0,"nod":8.0,"tilt":-4.0},"pain":{"Blink_L":1.0,"Blink_R":0.86,"Squint_L":1.0,"Squint_R":1.0,"BrowDown_L":1.3,"BrowDown_R":1.0,"BrowInnerUp_L":0.5,"BrowInnerUp_R":0.65,"CheekUp_L":1.9,"CheekUp_R":1.5,"Snarl_L":1.0,"Snarl_R":0.7,"NostrilOpen_L":0.4,"NostrilOpen_R":0.4,"Stretch_L":1.0,"Stretch_R":0.75,"CornerDown_L":0.3,"CornerDown_R":0.4,"UpperLip_L":0.45,"UpperLip_R":0.28,"LowerLip_L":0.75,"LowerLip_R":0.55,"ear_L":34.0,"ear_R":38.0,"earturn_L":30.0,"earturn_R":34.0,"jaw":5.0,"tongue":-3.0,"nod":3.0,"turn":6.0,"tilt":6.0},"effort":{"Squint_L":1.0,"Squint_R":0.85,"BrowDown_L":1.4,"BrowDown_R":1.2,"CheekUp_L":2.0,"CheekUp_R":1.7,"Snarl_L":0.7,"Snarl_R":0.5,"NostrilOpen_L":1.3,"NostrilOpen_R":1.3,"Stretch_L":0.15,"Stretch_R":0.08,"CornerDown_L":0.35,"CornerDown_R":0.25,"ear_L":22.0,"ear_R":26.0,"earturn_L":18.0,"earturn_R":20.0,"Press":0.6,"nod":6.0},"anger":{"Squint_L":0.42,"Squint_R":0.34,"EyeWide_L":0.25,"EyeWide_R":0.25,"BrowDown_L":1.8,"BrowDown_R":1.65,"CheekUp_L":0.4,"CheekUp_R":0.3,"Snarl_L":0.45,"Snarl_R":0.3,"NostrilOpen_L":1.2,"NostrilOpen_R":1.2,"CornerDown_L":0.35,"CornerDown_R":0.25,"ear_L":18.0,"ear_R":14.0,"earturn_L":26.0,"earturn_R":22.0,"Press":0.6,"nod":6.0},"snarl":{"Squint_L":0.6,"Squint_R":0.48,"BrowDown_L":1.8,"BrowDown_R":1.6,"CheekUp_L":1.7,"CheekUp_R":1.2,"Snarl_L":1.3,"Snarl_R":0.9,"NostrilOpen_L":1.1,"NostrilOpen_R":1.1,"Stretch_L":0.4,"Stretch_R":0.2,"UpperLip_L":1.1,"UpperLip_R":0.6,"LowerLip_L":0.3,"LowerLip_R":0.15,"ear_L":32.0,"ear_R":30.0,"earturn_L":34.0,"earturn_R":32.0,"jaw":6.0,"tongue":-3.0,"nod":4.0,"turn":-3.0,"tilt":-2.0},"roar":{"Squint_L":0.58,"Squint_R":0.74,"BrowDown_L":1.6,"BrowDown_R":1.45,"CheekUp_L":1.6,"CheekUp_R":1.75,"Snarl_L":1.3,"Snarl_R":1.15,"NostrilOpen_L":1.4,"NostrilOpen_R":1.4,"Stretch_L":0.25,"Stretch_R":0.18,"UpperLip_L":0.65,"UpperLip_R":0.55,"LowerLip_L":0.75,"LowerLip_R":0.65,"ear_L":38.0,"ear_R":36.0,"earturn_L":36.0,"earturn_R":34.0,"jaw":34.0,"tongue":-6.0,"tip":10.0,"tout":14.0,"nod":-9.0,"tilt":3.0},"blow":{"Blink_L":0.24,"Blink_R":0.3,"BrowInnerUp_L":0.3,"BrowInnerUp_R":0.4,"BrowUp_L":0.6,"BrowUp_R":0.5,"NostrilOpen_L":0.2,"NostrilOpen_R":0.2,"ear_L":8.0,"ear_R":6.0,"earturn_L":12.0,"earturn_R":14.0,"Pucker":1.0,"Funnel":0.8,"jaw":6.0,"tongue":-4.0,"nod":3.0},"surprise":{"EyeWide_L":1.05,"EyeWide_R":0.95,"BrowInnerUp_L":0.5,"BrowInnerUp_R":0.4,"BrowUp_L":1.6,"BrowUp_R":1.4,"NostrilOpen_L":0.8,"NostrilOpen_R":0.8,"LowerLip_L":0.12,"LowerLip_R":0.08,"ear_L":-14.0,"ear_R":-12.0,"earturn_L":-10.0,"earturn_R":-8.0,"jaw":9.0,"tongue":-3.0,"nod":-5.0}};
const SHOW=[[0,"breathe",0.8,0.8],[1.55,"ears",-14,20],[1.85,"look",-27,1],[2.05,"set","watchful",0.8],[3.15,"set","watchful",1.0],[3.9,"set","doubt",1.0],[4.0,"look",-20,-1],[4.95,"blink",1.0],[5.2,"ears",0,0],[5.35,"look",4,0],[5.55,"set","smile",1.0],[6.75,"say","This ring is mine."],[7.75,"look",0,0],[8.35,"set","calm",0.6],[8.55,"set","anger",1.0],[8.9,"look",0,2],[9.0,"breathe",1.8,1.5],[9.75,"set","snarl",1.0],[10.45,"breathe",0.0,1.0],[10.55,"set","roar",1.0],[11.95,"set","anger",0.45],[12.15,"blink",1.0,1.4],[12.3,"set","blow",0.9],[12.35,"breathe",1.6,0.9],[13.0,"look",0,0],[13.15,"set","calm",1.0],[13.7,"breathe",0.9,0.8]];

const CH=[];for(const c of SIDED)for(const s of 'LR')CH.push(c+'_'+s);CH.push(...SINGLE);
const clamp=(x,a,b)=>x<a?a:x>b?b:x,sided=k=>k.endsWith('_L')||k.endsWith('_R'),base=k=>sided(k)?k.slice(0,-2):k,sm=u=>u<=0?0:u>=1?1:u*u*(3-2*u),vow=new Set(VOW),weak=new Set(WEAK),E2=['_L','_R'];
const zero=()=>{const o={};for(const c of CH)o[c]=0;return o};
function clean(d){const o=zero();for(const k in d)if(k in o)o[k]=d[k];const j=Math.max(0,o.jaw),look=o.lookz;
 for(const s of E2){o['Blink'+s]+=clamp(look*.022,0,.4);o['EyeWide'+s]+=clamp(-look*.02,0,.3);
  const bu=o['BrowUp'+s],bd=o['BrowDown'+s];let m=Math.min(bu,bd);o['BrowUp'+s]=bu-m*.7;o['BrowDown'+s]=bd-m*.3;
  const b=clamp(o['Blink'+s],0,1);o['EyeWide'+s]*=1-b;o['Squint'+s]*=1-.9*b;o['CheekUp'+s]*=1-.45*b;
  const a=o['Smile'+s],c=o['CornerDown'+s];m=Math.min(Math.max(a,0),Math.max(c,0));o['Smile'+s]-=m*.6;o['CornerDown'+s]-=m*.6;
  o['CheekUp'+s]*=1-.38*clamp((o['Snarl'+s]-.4)/.8,0,1);o['CornerDown'+s]*=1-.8*clamp(j/20,0,1);o['Smile'+s]*=1-.4*clamp(j/12,0,1)}
 o.Press*=clamp(1-j/5,0,1);o.Pucker*=clamp(1.15-j/26,0,1);o.Funnel*=clamp(1.15-j/26,0,1);
 for(const k in o){const l=LIM[base(k)];if(l!==undefined)o[k]=clamp(o[k],0,l)}
 for(const s of E2){o['UpperLip'+s]=Math.max(0,o['UpperLip'+s]-SNARL_LIP*o['Snarl'+s]);for(const k in GAIN)o[k+s]*=GAIN[k]}return o}
function mood(n,k=1){const o={};for(const c in MOODS[n])o[c]=MOODS[n][c]*k;return clean(o)}
const moodNames=Object.keys(MOODS);
const show=SHOW;
function rng(a){let s=a>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function track(k,t){if(t<=k[0][0])return k[0][1];for(let i=1;i<k.length;i++)if(t<=k[i][0]){const[a,x]=k[i-1],[b,y]=k[i];return x+(y-x)*sm((t-a)/Math.max(b-a,1e-6))}return k[k.length-1][1]}
function phones(w){if(WORDS[w])return WORDS[w].split(' ');const o=[],n=w.length;let i=0;
 while(i<n){if(i==n-1&&w[i]=='e'&&n>2&&/[aeiouy]/.test(w.slice(0,i)))break;
  if(i==n-3&&LONG[w[i]]&&w[n-1]=='e'&&!'aeiouwrx'.includes(w[i+1])){o.push(...LONG[w[i]].split(' '));i++;continue}
  const q=TWO.find(q=>w.startsWith(q[0],i));if(q){o.push(...q[1].split(' '));i+=q[0].length;continue}
  if(w[i]=='y'&&i==0)o.push('IY');else if(ONE[w[i]])o.push(...ONE[w[i]].split(' '));i++}
 return o.filter((p,j)=>j==0||p!=o[j-1])}
function soft(ks,sg){const a=ks[0][0],b=ks[ks.length-1][0],n=Math.trunc((b-a)*30)+2,o=[];for(let i=0;i<n;i++){const t=a+i/30;let s=0,w=0;for(let j=-4;j<5;j++){const x=j*sg*.6,g=Math.exp(-.5*(x/sg)**2);s+=g*track(ks,t+x);w+=g}o.push([t,s/w])}o[0][1]=0;o.push([o[n-1][0]+.05,0]);return o}
function talk(text,speed=1,energy=1){let t=.28;const seg=[],beats=[],toks=text.match(/[A-Za-z']+|[.,!?;:-]/g)||[],al=x=>/[A-Za-z]/.test(x[0]);
 toks.forEach((x,k)=>{if(!al(x)){t+=({',':.2,'-':.16,';':.25,':':.25}[x]||.42)/speed;return}
  const lw=x.toLowerCase().replace(/'/g,''),ph=phones(lw),last=k==toks.length-1||!al(toks[k+1]),caps=x.length>1&&x==x.toUpperCase(),st=caps?1.3:weak.has(lw)?.75:1.1;let first=true;
  ph.forEach((p,j)=>{const v=vow.has(p),du=(v?.125:.070)*(.72+.33*st)*(last&&j>=ph.length-2?1.45:1)/speed;if(v&&first&&st>=1){beats.push([t+du*.4,st]);first=false}seg.push([t+du*.5,du,p,v?st:.8+.2*st]);t+=du});t+=.022/speed});
 const end=t+.12,tr={},ch=new Set(['jaw']),by=a=>a.sort((p,q)=>p[0]-q[0]);for(const s of seg)for(const c in VIS[s[2]][1])ch.add(c);
 for(const c of ch){const J=c=='jaw',ks=[[0,0]],pre=c=='Pucker'||c=='Funnel'||c=='Press'?.05:0;if(J)ks.push([.12,2.2],[.24,1.4]);let pe=null;
  for(const[m,,p,st]of seg){if(pe!==null&&m-pe>.30)ks.push([pe+.13,J?.5:0],[m-.13,J?.5:0]);const[j,sh]=VIS[p];ks.push([m-pre,(J?j*1.35:sh[c]||0)*st*energy]);pe=m}
  ks.push([end+.06,0]);tr[c]=soft(by(ks),J?.026:.028)}
 const sh=[[0,0]];for(const[m,,p]of seg)if(p=='M')sh.push([m-.045,0],[m-.012,1],[m+.014,1],[m+.05,0]);by(sh);sh.push([end+.1,0]);tr.shut=sh;
 const nod=[[0,0],[.2,-1.2]],bu=[[0,0],[.16,.10]];beats.forEach(([m,st],i)=>{const a=(i%2==0?3.4:2.3)*st*energy;nod.push([m-.13,-.6*st],[m+.05,a],[m+.24,.5]);bu.push([m-.10,.08],[m+.02,i%2==0?.42*st:.18],[m+.22,.08])});
 by(nod).push([end+.35,0]);by(bu).push([end+.35,0]);tr.nod=soft(nod,.05);tr.BrowUp=soft(bu,.05);tr.NostrilOpen=[[0,0],[.12,.5],[.32,0],[end,0],[end+.2,.35],[end+.5,0]];return[tr,end+.35]}
class Face{
 constructor(seed=7,life=1){this.v=zero();this.w=zero();this.to=zero();this.par={};this.wait={};for(const c of CH){this.par[c]=[10,1];this.wait[c]=null;this.v[c]=this.to[c]=MOODS.calm[c]||0}
  Object.assign(this,{t:0,r:rng(seed),life,gx:0,gz:0,ex:0,ez:0,hx:0,hz:0,hvx:0,hvz:0,hold:0,bl:[],next:1.5,sac:[0,0],nsac:.5,tr:[],name:'calm',br:0,brk:1,brt:1,eargo:[0,0],auto:true,lastb:-9,share:.62})}
 set(name,k=1,speed=1){const[s0,ld]=LEAD[name]||[1,{}],sp=s0*speed,nw=this.moods?.[name]||MOODS[name];this.name=name;
  for(const c of CH){const a=(nw[c]||0)*k,b=base(c),g=GR[b],[D,DO,wi,z,wo]=G[g];if(Math.abs(a-this.to[c])<1e-6&&!this.wait[c])continue;
   const rise=Math.abs(a)>Math.abs(this.to[c])+1e-9,lag=c.endsWith('_R')?.035+.02*(b.length%3):0,d=((rise?D:DO)+(ld[g]||0)*(rise?1:0)+lag)/Math.min(1.4,Math.max(.45,sp));
   this.wait[c]=[this.t+Math.max(0,d),a,(rise?wi:wo)*Math.pow(sp,.7),rise?z:1]}}
 look(x,z=0,hold=.13,share=.62){if(Math.abs(x-this.gx)+Math.abs(z-this.gz)>11&&this.auto&&this.t-this.lastb>.9)this.blink(.75,1,.02);this.gx=x;this.gz=z;this.hold=this.t+hold;this.share=share}
 ears(l,r){this.eargo=[l,r]}
 breathe(depth=1,rate=1){this.brk=depth;this.brt=rate}
 blink(amt=1,slow=1,delay=0){this.lastb=this.t+delay;this.bl.push([this.t+delay,amt,slow,.004+.012*this.r()])}
 play(tr,delay=0){let e=0;for(const k in tr)e=Math.max(e,tr[k][tr[k].length-1][0]);this.tr.push([this.t+delay,tr,e])}
 say(text,speed=1,energy=1){const[tr,d]=talk(text,speed,energy);this.play(tr);return d}
 step(dt){dt=Math.min(dt,.1);const n=Math.max(1,Math.ceil(dt*120-1e-6)),h=dt/n;for(let i=0;i<n;i++)this._sub(h);return this.out()}
 _sub(h){this.t+=h;const t=this.t;
  for(const c of CH){const q=this.wait[c];if(q&&t>=q[0]){this.to[c]=q[1];this.par[c]=[q[2],q[3]];this.wait[c]=null}const[w,z]=this.par[c];this.w[c]+=h*(w*w*(this.to[c]-this.v[c])-2*z*w*this.w[c]);this.v[c]+=h*this.w[c]}
  if(t>=this.hold)for(const[a,b,g]of[['hx','hvx',this.gx],['hz','hvz',this.gz]]){const x=this[a];let v=this[b];v+=h*(56.25*(g*this.share-x)-2*.82*7.5*v);this[b]=v;this[a]=x+h*v}
  if(t>=this.nsac){const a=(this.r()-.5)*3.2,b=(this.r()-.5)*2;this.sac=[a,b];this.nsac=t+.35+this.r()*1.3}
  const k=1-Math.exp(-h*75);this.ex+=k*(clamp(this.gx-this.hx+this.sac[0],-24,24)-this.ex);this.ez+=k*(clamp(this.gz-this.hz+this.sac[1],-13,13)-this.ez);
  if(t>=this.next){if(this.auto&&t-this.lastb>.9)this.blink(.92+.08*this.r());if(this.r()<.16&&this.auto)this.blink(.85,1,.36);this.next=t+1.8+this.r()*3.6}
  this.br+=h*this.brt*1.75;this.bl=this.bl.filter(b=>t-b[0]<.6*b[2]+.1);this.tr=this.tr.filter(q=>t-q[0]<q[2])}
 out(){const t=this.t,d={...this.v},L=this.life,k=this.brk,S=Math.sin,P=Math.PI;const ph=this.br%(2*P),inn=ph<P?.5-.5*Math.cos(ph):.5+.5*Math.cos(ph-P),nos=Math.max(0,S(ph+.5));
  d.NostrilOpen_L+=.34*nos*k*L;d.NostrilOpen_R+=.29*nos*k*L;d.neck-=.9*inn*k*L;d.nod+=(.5*inn*k+.55*S(t*.83+1)+.3*S(t*1.71))*L;d.turn+=(.7*S(t*.61)+.35*S(t*1.37+2))*L;d.tilt+=.5*S(t*.47+.7)*L;
  let i=0;for(const c of CH){const b=base(c),g=GR[b];if((g=='brow'||g=='lid'||g=='nose'||g=='lip'||g=='cheek')&&b!='Blink'){i++;d[c]*=1+L*(.05*S(t*(1.1+.13*i)+i*1.7)+.03*S(t*(3.1+.21*(i%7))+i*.9))}}
  const tens=Math.max(0,(d.BrowDown_L+d.Snarl_L)/3.4-.45)*L;E2.forEach((q,n)=>{const p=n?1.3:0;d['Snarl'+q]+=.05*tens*S(t*37+p);d['UpperLip'+q]+=.045*tens*S(t*43+p)});
  const ro=clamp((d.jaw-16)/12,0,1);d.jaw+=ro*(.55*S(t*58)+.35*S(t*91+1)+1.1*S(t*9));d.nod+=ro*(.35*S(t*51)+.5*S(t*7+1));d.tongue+=ro*1.6*S(t*46);d.tout+=ro*S(t*39+1);
  E2.forEach((q,n)=>{const a=(t+(n?2.1:0))%5.3;d['earturn'+q]+=this.eargo[n]+L*6*Math.exp(-(((a-1)/.05)**2))-L*4*Math.exp(-(((a-1.13)/.06)**2))});
  d.turn+=this.hx;d.nod+=this.hz;d.lookx+=this.ex;d.lookz+=this.ez;
  for(const[a,tr]of this.tr)for(const c in tr){const x=track(tr[c],t-a);if(c=='shut')d.jaw*=1-x;else if(c in d)d[c]+=x;else{d[c+'_L']+=x;d[c+'_R']+=.92*x}}
  for(const[a,amt,slow,off]of this.bl)E2.forEach((q,n)=>{const u=(t-a-(n?off:0))/slow;const x=(u<=0?0:u<.075?sm(u/.075):u<.105?1:1-sm((u-.105)/.21))*amt*(n?.98:1);d['Blink'+q]+=x*(1-clamp(d['Blink'+q],0,1));d['Squint'+q]+=.16*x;d['BrowDown'+q]+=.14*x});
  return clean(d)}
}
function sample(json,t){const i=Math.max(0,t*json.fps),a=Math.floor(i),u=i-a,o={};for(const c in json.curves){const k=json.curves[c],n=k.length-1;o[c]=k[Math.min(a,n)]*(1-u)+k[Math.min(a+1,n)]*u}return o}
/* Puts a state on the model. Bones turn about the axes of the resting LION (x to his left, y up, z forward, as three.js loads the GLB), on top of the rest pose,
   or, for Head and Neck, on top of what the body clip just wrote (additive). Call it once a frame, after the mixer. */
class FaceRig{
 constructor(root,THREE,opt={}){this.T=THREE;this.meshes=[];this.b={};root.updateMatrixWorld(true);const rq=new THREE.Quaternion();root.getWorldQuaternion(rq);rq.invert();
  root.traverse(o=>{if(o.morphTargetDictionary&&o.morphTargetInfluences)this.meshes.push(o);if(o.isBone)this.b[o.name.replace(/[.\s]/g,'')]=o});
  this.rest={};for(const n of['Jaw','EyeL','EyeR','EarL','EarR','Tongue1','Tongue2','Head','Neck']){const o=this.b[n];if(!o)continue;const w=new THREE.Quaternion();o.getWorldQuaternion(w);w.premultiply(rq);this.rest[n]={q:o.quaternion.clone(),p:o.position.clone(),wi:w.invert()}}
  this.additive=opt.additive!==false;this.head=opt.head===undefined?1:opt.head;this.scale=opt.tongueScale||1;this._q=new THREE.Quaternion();this._v=new THREE.Vector3();
  this.links=[];for(const m of this.meshes)for(const n in m.morphTargetDictionary){const k=n.replace(/\./g,'_');if(CH.includes(k))this.links.push([m.morphTargetInfluences,m.morphTargetDictionary[n],k])}}
 _turn(n,list,add){const o=this.b[n],r=this.rest[n];if(!o||!r)return;if(!add)o.quaternion.copy(r.q);else{if(r.last&&o.quaternion.equals(r.last))o.quaternion.copy(r.base);(r.base||(r.base=o.quaternion.clone())).copy(o.quaternion)}const D=Math.PI/180;for(const[x,y,z,a]of list)if(a){this._v.set(x,y,z).applyQuaternion(r.wi);this._q.setFromAxisAngle(this._v,a*D);o.quaternion.multiply(this._q)}if(add)(r.last||(r.last=o.quaternion.clone())).copy(o.quaternion)}
 apply(d){for(const[a,i,k]of this.links)a[i]=d[k]||0;const g=k=>d[k]||0,h=this.head;
  // Blender x,y,z -> three.js x,z,-y
  this._turn('Jaw',[[0,1,0,g('jawside')],[1,0,0,g('jaw')]]);
  this._turn('EyeL',[[0,1,0,g('lookx')],[1,0,0,g('lookz')]]);this._turn('EyeR',[[0,1,0,g('lookx')],[1,0,0,g('lookz')]]);
  this._turn('EarL',[[0,1,0,g('earturn_L')],[1,0,0,-g('ear_L')]]);this._turn('EarR',[[0,1,0,-g('earturn_R')],[1,0,0,-g('ear_R')]]);
  this._turn('Tongue1',[[1,0,0,g('tongue')]]);this._turn('Tongue2',[[1,0,0,g('tip')]]);
  const o=this.b.Tongue1,r=this.rest.Tongue1;if(o&&r){this._v.set(0,g('tout')*.001*this.scale,0).applyQuaternion(r.q);o.position.copy(r.p).add(this._v)}
  this._turn('Neck',[[1,0,0,(g('neck')+.25*g('nod'))*h],[0,1,0,.35*g('turn')*h]],this.additive);this._turn('Head',[[1,0,0,.75*g('nod')*h],[0,1,0,.65*g('turn')*h],[0,0,-1,g('tilt')*h]],this.additive)}
}

return { Face, FaceRig, moodNames };
})();

  // ---------------------------------------------------------------- shapes on the CPU
  class ShapeMix {
    constructor(mesh, list, buffer) {
      this.mesh = mesh; const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, n = P.count, base = this.base = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { base[i * 3] = P.getX(i); base[i * 3 + 1] = P.getY(i); base[i * 3 + 2] = P.getZ(i); }
      this.pos = new T.BufferAttribute(base.slice(), 3); this.pos.usage = T.DynamicDrawUsage; g.setAttribute('position', this.pos);
      const u16 = new Uint16Array(buffer), i16 = new Int16Array(buffer), i8 = new Int8Array(buffer), slot = new Int32Array(n).fill(-1), at = []; this.L = [];
      for (const [name, start, count, scale] of list) {
        const v = new Uint16Array(count), d = new Float32Array(count * 3), q = new Int8Array(count * 3); let a = n, b = 0;
        for (let i = 0; i < count; i++) { const k = u16[(start + i) * 6]; if (slot[k] < 0) { slot[k] = at.length; at.push(k); } v[i] = slot[k]; if (k < a) a = k; if (k > b) b = k; for (let c = 0; c < 3; c++) { d[i * 3 + c] = i16[(start + i) * 6 + 1 + c] * scale; q[i * 3 + c] = i8[(start + i) * 12 + 8 + c]; } }
        this.L.push({ name, v, d, q, w: 0, a, b, step: /^(Flex|Fist|Fix)_/.test(name) ? .012 : .0015 });
      }
      this.at = Uint32Array.from(at); this.dp = new Float32Array(at.length * 3); this.dn = new Float32Array(at.length * 3); this.nb = new Float32Array(at.length * 3);
      const nor = new Int8Array(n * 4), raw = N.normalized && (N.array || N.data.array) instanceof Int8Array, f = v => Math.round(raw ? v : v * 127); for (let i = 0; i < n; i++) { nor[i * 4] = f(N.getX(i)); nor[i * 4 + 1] = f(N.getY(i)); nor[i * 4 + 2] = f(N.getZ(i)); }
      at.forEach((k, i) => { for (let c = 0; c < 3; c++) this.nb[i * 3 + c] = nor[k * 4 + c]; });
      this.nor = new T.InterleavedBufferAttribute(this.nbuf = new T.InterleavedBuffer(nor, 4), 3, 0, true); this.nbuf.setUsage(T.DynamicDrawUsage); g.setAttribute('normal', this.nor);
    }
    _range(b, w, lo, hi) { const u = b.updateRange; if (u.count > 0) { hi = Math.max(hi, (u.offset + u.count) / w - 1); lo = Math.min(lo, u.offset / w); } u.offset = lo * w; u.count = (hi - lo + 1) * w; b.needsUpdate = true; }
    mix(val) {
      let diff = false, lo = 1e9, hi = -1;
      for (const s of this.L) { const w = val[s.name] || 0, x = Math.abs(w) < .002 ? 0 : w; if (Math.abs(x - s.w) > s.step || (x === 0) !== (s.w === 0)) { s.w = x; diff = true; if (s.a < lo) lo = s.a; if (s.b > hi) hi = s.b; } }
      if (!diff) return false;
      const { dp, dn, at } = this, P = this.pos.array, B = this.base, A = this.nbuf.array, nb = this.nb, m = at.length; dp.fill(0); dn.fill(0);
      for (const s of this.L) { const w = s.w; if (!w) continue; const { v, d, q } = s; for (let i = 0, j = 0, c = v.length; i < c; i++, j += 3) { const k = v[i] * 3; dp[k] += d[j] * w; dp[k + 1] += d[j + 1] * w; dp[k + 2] += d[j + 2] * w; dn[k] += q[j] * w; dn[k + 1] += q[j + 1] * w; dn[k + 2] += q[j + 2] * w; } }
      for (let i = 0, j = 0; i < m; i++, j += 3) { const k = at[i] * 3; P[k] = B[k] + dp[j]; P[k + 1] = B[k + 1] + dp[j + 1]; P[k + 2] = B[k + 2] + dp[j + 2]; const x = nb[j] + dn[j], y = nb[j + 1] + dn[j + 1], z = nb[j + 2] + dn[j + 2], l = 127 / Math.max(1, Math.sqrt(x * x + y * y + z * z)), e = at[i] * 4; A[e] = x * l; A[e + 1] = y * l; A[e + 2] = z * l; }
      this._range(this.pos, 3, lo, hi); this._range(this.nbuf, 4, lo, hi); return true;
    }
  }
  // ---------------------------------------------------------------- hair, tail and cloth: springs, worked out in a world that is never mirrored
  const _a = new T.Matrix4(), _b = new T.Matrix4(), _p = new T.Vector3(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _s = new T.Vector3(), FLIP = new T.Matrix4().makeScale(-1, 1, 1);
  class Swing {
    constructor(cfg, body) {
      this.core = new HairSwing(cfg, { rate: 60, down: [0, -1, 0], map: p => [p[0], p[2], -p[1]] }); this.body = body; this.need = [...new Set(['Head', ...cfg.chains.map(c => c.parent), ...cfg.colliders.map(c => c.bone)])].filter(n => body.bone[n]); this.rq = {}; this.list = [];
      for (const c of cfg.chains) for (const b of c.bones) if (body.bone[b.name]) { _a.copy(body.inv[b.name]).invert().decompose(_p, _q, _s); this.rq[b.name] = _q.clone(); this.list.push(b.name); }
    }
    reset() { this.core.reset(); }
    /** A frame without a step: the bones keep their turn. */
    hold() { for (const n of this.list) { const b = this.body.bone[n]; b.updateMatrix(); b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix); } }
    update(dt, flip) {
      const P = {}, B = this.body; for (const n of this.need) { _a.multiplyMatrices(B.bone[n].matrixWorld, B.inv[n]); if (flip) _a.premultiply(FLIP); _a.decompose(_p, _q, _s); const k = 1 / _s.x; P[n] = { q: [_q.w, _q.x, _q.y, _q.z], t: [_p.x * k, _p.y * k, _p.z * k] }; }
      const W = this.core.step(P, Math.min(dt, 1 / 15));
      for (const n of this.list) { const w = W[n], b = B.bone[n]; if (!w) continue; _q2.set(w[1], w[2], w[3], w[0]).multiply(this.rq[n]); _a.copy(b.parent.matrixWorld); if (flip) _a.premultiply(FLIP); _a.decompose(_p, _q, _s); b.quaternion.copy(_q.invert().multiply(_q2)); b.updateMatrix(); b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix); }
    }
  }
  // ---------------------------------------------------------------- materials
  const IG = 'fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))';
  // The game's film curve washes strong fur colours out to cream; the cast keeps its hue under the same exposure: true colour up to .62, then a soft shoulder.
  const TONE = `#if defined( TONE_MAPPING )
 { vec3 c = max( gl_FragColor.rgb, 0. ) * toneMappingExposure; float m = max( c.r, max( c.g, c.b ) ), a = .62, n = m <= a ? m : a + ( 1. - a ) * ( 1. - exp( -( m - a ) / ( 1. - a ) ) ); c *= n / max( m, 1e-4 ); c = mix( c, vec3( n ), .30 * smoothstep( .8, 3., m ) ); gl_FragColor.rgb = c; }
#endif`;
  /** Material as loaded -> ready for the game. The relief picture carries roughness in blue; a point's colour is a tint (stored as its root) and alpha its roughness. */
  function dress(m, renderer, body) {
    const spec = clamp((m.userData.spec ?? .5) / .5), kind = m.name, hair = kind === 'Hair', low = +m.userData.low || 0, fold = m.userData.foldMap, aa = !!renderer?.getContext?.().getContextAttributes?.()?.antialias, px = m.map?.image?.width || 1024; m.metalness = 0; m.skinning = true; m.envMapIntensity = window.RenderLook?.family?.(m) ?? 1; /* what the look of the place gives him a second later */
    const cap = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1); for (const t of [m.map, m.normalMap, fold]) if (t && !t.userData_) { t.userData_ = 1; t.anisotropy = cap; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true; const im = t.image, w = im?.width, h = im?.height; t.onUpdate = () => { t.onUpdate = null; t.image = { width: w, height: h }; im?.close?.(); }; } // the unpacked picture goes once the graphics chip has it
    if (hair) { m.transparent = false; m.depthWrite = true; m.side = T.DoubleSide; m.alphaTest = .4; m.alphaToCoverage = aa; } else if (kind === 'Skin') m.side = T.DoubleSide; m.roughness = 1; // a robe or an open sleeve is one sheet: its inside is seen too
    m.onBeforeCompile = sh => {
      let f = sh.fragmentShader; const cut = hair ? .18 : spec;
      f = f.replace('#include <color_fragment>', 'float castRough = 1.;\n#if defined( USE_COLOR_ALPHA )\n castRough = vColor.a * vColor.a; diffuseColor.rgb *= vColor.rgb * vColor.rgb;\n#elif defined( USE_COLOR )\n diffuseColor.rgb *= vColor * vColor;\n#endif' + (hair ? '' : '\n diffuseColor.a = 1.;'));
      f = f.replace('#include <roughnessmap_fragment>', hair ? 'float roughnessFactor = 1.;' : '#ifdef USE_NORMALMAP\n float roughnessFactor = max( .06, texture2D( normalMap, vUv ).b * castRough );\n#else\n float roughnessFactor = castRough;\n#endif');
      if (hair) f = f.replace('#include <normal_fragment_begin>', '#undef DOUBLE_SIDED\n#include <normal_fragment_begin>\n { vec3 vd=normalize(vViewPosition); normal=normalize(normal+vd*max(0.,.30-dot(normal,vd))); }').replace('#include <map_fragment>', T.ShaderChunk.map_fragment.replace(/texture2D\(\s*map,\s*vUv\s*\)/, 'texture2D( map, vUv, -.7 )') + (low ? `\n#ifdef USE_MAP\n diffuseColor.rgb = max( diffuseColor.rgb, vec3( ${low.toFixed(3)} ) );\n#endif` : ''))
        .replace('#include <alphatest_fragment>', `{ vec2 px=vUv*vec2(${px}.); vec2 a1=dFdx(px),a2=dFdy(px); float lod=clamp(.5*log2(max(dot(a1,a1),dot(a2,a2))),0.,4.); float al=clamp((diffuseColor.a*(1.+.28*lod)-.03)*1.12,0.,1.);
          ${aa ? `if(al<.03) discard; diffuseColor.a=clamp(al+(${IG}-.5)*.24*step(al,.97),0.,1.);` : `if(al<mix(.5,${IG},.6)) discard; diffuseColor.a=1.;`} }`);
      else {
        if (fold) { sh.uniforms.foldMap = { value: fold }; sh.uniforms.foldW = { value: body.foldW }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFoldX;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFoldX = position.x;'); f = f.replace('#include <common>', '#include <common>\nvarying float vFoldX; uniform sampler2D foldMap; uniform vec4 foldW;'); }
        f = f.replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace(/vec3 mapN = texture2D\(\s*normalMap,\s*vUv\s*\)\.xyz \* 2\.0 - 1\.0;/, `vec3 mapN; { vec2 bn = texture2D( normalMap, vUv ).xy * 2. - 1.; mapN = vec3( bn, sqrt( max( .02, 1. - dot( bn, bn ) ) ) ); }` + (fold ? ` { vec3 fd = texture2D( foldMap, vUv ).xyz; vec2 fn = fd.xy * 2. - 1.; float sd = smoothstep( -.008, .008, vFoldX ); float fw = clamp( mix( mix( foldW.w, foldW.z, sd ), mix( foldW.y, foldW.x, sd ), fd.z ), 0., 1.15 ); mapN = normalize( mix( mapN, vec3( fn, sqrt( max( .02, 1. - dot( fn, fn ) ) ) ), fw ) ); }` : '')));
      }
      if (cut < .99) f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n reflectedLight.directSpecular*=${cut.toFixed(3)}; reflectedLight.indirectSpecular*=${cut.toFixed(3)};`);
      // shade in the market is nearly black: the cast keeps a share of its own colour, as the films do for Fang and Mrs. Hazel
      sh.uniforms.castFill = body.fill; f = f.replace('#include <common>', '#include <common>\nuniform float castFill;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * castFill;');
      if (CastBody.tone) f = f.replace('#include <tonemapping_fragment>', TONE);
      sh.fragmentShader = f;
    };
    const key = ['cast', hair ? 'Hair' : 'Skin', cut3(spec), low, !!fold, aa, hair ? px : 0, CastBody.tone].join('|'); m.customProgramCacheKey = () => key; m.needsUpdate = true; return m;
  }
  const cut3 = x => x.toFixed(2);
  /** The face is worked out with the character's own left and right; the model lies the other way round, because the rig it hangs on is mirrored. */
  function turned(f) { const g = {}; for (const n in f) { const e = n.slice(-2); g[e === '_L' ? n.slice(0, -1) + 'R' : e === '_R' ? n.slice(0, -1) + 'L' : n] = f[n]; } g.lookx = -(f.lookx || 0); g.turn = -(f.turn || 0); g.tilt = -(f.tilt || 0); g.jawside = -(f.jawside || 0); return g; }
  // ---------------------------------------------------------------- one body
  const SWING = [[/Hood/, 1.6, .6, 8], [/String|Cord|Lace|Whistle|Chain|Medal/, 2.1, .4, 20], [/Leg/, 1.7, .55, 12], [/Robe|Tail|Skirt|Coat|Jacket/, 1.5, .55, 16], [/Bag|Satchel/, 1.4, .5, 14]], TAIL = { hz: 1.15, damp: .42, limit: 24 };
  const CURL = { relaxed: { all: .34, Thumb: .2 }, lap: { all: .5, Thumb: .3 }, open: { all: .05, Thumb: 0 }, point: { all: .92, Index: 0, Thumb: .75 }, grip: { all: .66, Thumb: .6 }, fist: { all: 1, Thumb: 1 } };
  const bytes = async f => { const r = await fetch(f); if (!r.ok) throw Error('cast: ' + f + ' ' + r.status); return r; };
  const parse = buf => new Promise((ok, no) => { const L = new T.GLTFLoader(); if (window.MeshoptDecoder) L.setMeshoptDecoder(window.MeshoptDecoder); L.parse(buf, '', ok, no); });
  /** One character. The bones, springs and the face stay; what is seen (one file: level + outfit) comes and goes with use() and sleep(). */
  class Body {
    constructor(id, o) { this.id = id; this.o = o; this.level = o.level; this.outfit = o.outfit; this.group = new T.Group(); this.group.name = id + ': modelled body'; this.open_ = false; this.group.updateMatrixWorld = f => { if (this.open_) T.Object3D.prototype.updateMatrixWorld.call(this.group, f); }; this.values = {}; this.foldW = new T.Vector4(); this.mix = []; this.meshes = []; this.bend = []; this.hand = { L: null, R: null }; this.curl = { L: {}, R: {} }; this.last = null; this.ms = 0; this.tension = {}; this.fill = { value: 0 }; this.seen = performance.now(); }
    /** The game walks its rig's whole tree many times a frame; these bones take part only when asked. */
    refresh() { this.open_ = true; try { this.group.updateMatrixWorld(true); } finally { this.open_ = false; } }
    async open() {
      this.base = this.o.dir + this.id + '/'; this.q = this.o.version ? '?v=' + this.o.version : ''; const first = this._file(this.level, this.outfit); first.catch(() => {}); const rig = this.rig = await bytes(this.base + 'rig.json' + this.q).then(r => r.json());
      const top = this.topNode = new T.Group(); top.name = 'Rig'; this.group.add(top); this.bone = {}; this.inv = {}; this.rest = {};
      for (const b of rig.bones) { const x = new T.Bone(); x.name = b.name.replace(/[.\s]/g, ''); x.position.fromArray(b.t); x.quaternion.fromArray(b.q); (this.bone[b.parent] || top).add(x); this.bone[b.name] = x; this.inv[b.name] = new T.Matrix4().fromArray(b.ibm); this.rest[b.name] = { q: x.quaternion.clone(), p: x.position.clone() }; }
      this.scale = rig.height / rig.skull; this._start(); await this.use(this.level, this.outfit, first); return this;
    }
    /** The packed file (0.6 or 1.3 MB). The last two stay in memory: waking up needs no network, and a body once shown never goes missing. */
    _file(level, outfit) {
      const key = level + '/' + outfit, K = this.kept ||= new Map(), hit = K.get(key); if (hit) { K.delete(key); K.set(key, hit); return Promise.resolve(hit); }
      return bytes(this.base + key + '.glb' + this.q).then(r => r.arrayBuffer()).then(b => { K.set(key, b); while (K.size > 2) K.delete(K.keys().next().value); return b; });
    }
    /** Another file already here, when the wanted one cannot be fetched: the same clothes in the other fineness first. */
    _spare(level, outfit) { const l = [...(this.kept?.keys() || [])].filter(k => k !== level + '/' + outfit); return l.find(k => k.endsWith('/' + outfit)) || l[0] || null; }
    /** Shows this level and outfit. The one before stays on until the new one is there, then it is given back. */
    use(level, outfit, buf, spare) {
      const key = level + '/' + outfit; if (this.want === key && this.job) return this.job; this.want = key; if (this.shown === key) return this.job = Promise.resolve(true);
      return this.job = (async () => {
        const g = await parse(await (buf || this._file(level, outfit))); if (this.want !== key) { drop(g.scene); return false; }
        const J = g.parser.json, S = new T.Skeleton(J.skins[0].joints.map(i => this.bone[J.nodes[i].name]), J.skins[0].joints.map(i => this.inv[J.nodes[i].name].clone())), names = J.skins[0].joints.map(i => J.nodes[i].name), list = [], mix = [], made = new Set(); g.scene.traverse(x => { if (x.isMesh) list.push(x); });
        for (const x of list) {
          const m = x.material; if (!made.has(m)) { made.add(m); if (m.userData.folds !== undefined) m.userData.foldMap = await g.parser.getDependency('texture', m.userData.folds); }
          const o = new T.SkinnedMesh(x.geometry, m); o.name = this.id + ': ' + x.name; o.bind(S, new T.Matrix4()); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = m.name !== 'Hair'; o.onBeforeRender = () => { this.seen = performance.now(); }; o.userData.part = x.name; o.userData.bones = names; // thin cards make spotted shadows on the face
          if (x.userData.shapes) mix.push(new ShapeMix(o, x.userData.shapes, await g.parser.getDependency('bufferView', x.userData.shapeView))); x.userData = {}; list[list.indexOf(x)] = o;
        }
        if (this.want !== key) { drop(...list); S.dispose(); return false; }
        for (const m of made) dress(m, this.o.renderer, this);
        const old = this.meshes, skel = this.skeleton; this.meshes = list; this.mix = mix; this.skeleton = S; this.level = level; this.outfit = outfit; this.shown = key; this.flexes = [...new Set(mix.flatMap(m => m.L.map(s => s.name)).filter(n => n.startsWith('Flex_')))]; for (const o of list) this.group.add(o); drop(...old); skel?.dispose(); this._bends(); const on = new Set(names); this.helpers.J = { ...this.rig.helpers, rules: this.rig.helpers.rules.filter(q => on.has(q.bone)) }; this.fresh = true; /* only the helpers this file has */ this.seen = performance.now(); this._points = null; return true;
      })().catch(x => { if (this.want === key) { this.job = null; this.want = this.shown || null; this.failedAt = performance.now(); } console.warn('cast ' + this.id, x); const o = !this.shown && !this.want && !spare && this._spare(level, outfit); return o ? this.use(...o.split('/'), null, true) : false; });
    }
    /** Bones back to their rest places (before the body is hung on another rig). */
    toRest() { for (const n in this.bone) { this.bone[n].quaternion.copy(this.rest[n].q); this.bone[n].position.copy(this.rest[n].p); this.bone[n].scale.set(1, 1, 1); } this.last = null; this.f = null; }
    wear(outfit) { return this.use(this.wantLevel || this.level, outfit); }
    /** Gives back everything the graphics chip holds for this body; the next frame that shows it fetches it again (some tenths of a second). */
    sleep() { this.want = this.job = this.shown = null; drop(...this.meshes); this.skeleton?.dispose(); this.skeleton = null; this.meshes = []; this.mix = []; this.bend = []; }
    /** Folds that a bent elbow, knee or a lifted thigh makes in the cloth. */
    _bends() {
      const P = n => new T.Vector3().setFromMatrixPosition(_a.copy(this.inv[n]).invert()), jobs = [], names = new Set(this.mix.flatMap(m => m.L.map(s => s.name))), D = 180 / Math.PI, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), at = (n, v) => v.setFromMatrixPosition(this.bone[n].matrixWorld), ang = () => a.sub(b).negate().angleTo(c.sub(b)) * D;
      for (const s of ['L', 'R']) {
        for (const [k, p, m, e, full] of [['Fold_Elbow.', 'UpperArm.', 'Forearm.', 'Hand.', 95], ['Fold_Knee.', 'UpLeg.', 'LowLeg.', 'Foot.', 105]]) if (names.has(k + s)) { a.copy(P(p + s)); b.copy(P(m + s)); c.copy(P(e + s)); const r = ang(); jobs.push(() => { at(p + s, a); at(m + s, b); at(e + s, c); this.values[k + s] = clamp((ang() - r) / full); }); }
        if (names.has('Sit.' + s)) jobs.push(() => { _a.multiplyMatrices(this.bone.Hips.matrixWorld, this.inv.Hips).invert(); at('UpLeg.' + s, a).applyMatrix4(_a); at('LowLeg.' + s, b).applyMatrix4(_a).sub(a); this.values['Sit.' + s] = clamp(Math.atan2(b.z, -b.y) * D / 90 - .05); });
      }
      this.bend = jobs;
    }
    _start() {
      this.helpers = new LionHelpers(this.rig.helpers, null); for (const b of this.rig.helpers.bones) if (this.bone[b.name]) this.helpers.b[b.name] = this.bone[b.name];
      const holder = new T.Object3D(), names = this.rig.shapes; holder.morphTargetDictionary = Object.fromEntries(names.map((n, i) => [n, i])); holder.morphTargetInfluences = new Array(names.length).fill(0); this.holder = holder;
      const top = this.topNode; top.add(holder); this.group.remove(top); this.faceRig = new FaceRig(top, T, { head: 1 }); this.group.add(top); top.remove(holder); this.face = new Face([...this.id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) >>> 0); this.face.moods = this.rig.moods || null;
      this.faceNames = names.filter(n => !/^(Flex|Fist|Fix|Over|Fold|Sit)/.test(n)); this.flexes = [];
      const mane = this.rig.mane; this.hair = mane?.chains?.length ? new Swing(mane, this) : null; const extra = (this.rig.extra || []).filter(c => c.bones.every(b => this.bone[b.name])), at = n => { const p = _p.setFromMatrixPosition(_a.copy(this.inv[n]).invert()); return [p.x, -p.z, p.y]; };
      const legs = ['L', 'R'].filter(s => this.bone['LowLeg.' + s]).flatMap(s => { const a = at('UpLeg.' + s), b = at('LowLeg.' + s), c = at('Foot.' + s); return [{ bone: 'UpLeg.' + s, a: [a[0], a[1], a[2] - .06], b, r: .115 }, { bone: 'LowLeg.' + s, a: b, b: c, r: .075 }]; }); /* what hangs behind him never comes through a leg */ const chain = c => { const t = /^Tail/.test(c.name) ? [null, TAIL.hz, TAIL.damp, TAIL.limit] : SWING.find(s => s[0].test(c.name)) || [null, 1.8, .55, 12]; return { ...c, hz: t[1], damp: t[2], limit: t[3], front: false }; };
      this.loose = extra.length ? new Swing({ chains: extra.map(chain), colliders: legs }, this) : null; this.fingers = Object.keys(this.rig.fist || {}).filter(n => this.bone[n]).map(n => ({ n, b: this.bone[n], r: this.rest[n].q, f: new T.Quaternion(...this.rig.fist[n]), s: n.slice(-1), k: n.replace(/\d.*/, '') }));
    }
    mood(name, k = 1, speed = 1) { const key = name + '|' + k.toFixed(2); if (this.moodKey === key) return; this.moodKey = key; if (moodNames.includes(name)) this.face.set(name, k, speed); }
    say(text, speed = 1, energy = 1) { this.face.tr.length = 0; return text ? this.face.say(text, speed, energy) : 0; }
    /** How tight the muscles are: bent and fast moving joints; only for bare skin (the ring look). */
    _flex(dt) {
      if (!this.flexes.length || this.outfit !== 'league') return; const S = this._f ||= {}, w = n => { const q = this.bone[n].quaternion, r = this.rest[n].q, o = S[n] ||= { q: q.clone(), v: 0 }, e = 2 * Math.acos(Math.min(1, Math.abs(q.dot(o.q)))); if (dt > 0) { o.v += (e / dt - o.v) * Math.min(1, dt * 18); o.q.copy(q); } return [2 * Math.acos(Math.min(1, Math.abs(q.dot(r)))), o.v]; };
      const set = (n, v) => { const g = clamp(v), o = this.tension[n] || 0; this.values[n] = this.tension[n] = o + (g - o) * (1 - Math.exp(-dt * (g > o ? 28 : 7))); }; let sh = 0;
      for (const s of ['L', 'R']) { const [ea, ev] = w('Forearm.' + s), [ua, uv] = w('UpperArm.' + s), [ka, kv] = w('LowLeg.' + s); set('Flex_Arm.' + s, .25 + .30 * ss(.6, 2.2, ea) + .7 * ss(3, 14, ev)); set('Flex_Shoulder.' + s, .17 + .3 * ss(.3, 1.3, ua) + .7 * ss(2, 10, uv)); set('Flex_Leg.' + s, .2 + .5 * ss(.2, 1.2, ka) + .4 * ss(2, 8, kv)); sh = Math.max(sh, ss(2, 10, uv)); }
      const [, sv] = w('Spine'); set('Flex_Chest', .25 + .7 * sh); set('Flex_Back', .25 + .6 * sh); set('Flex_Core', .25 + .3 * sh + .5 * ss(.6, 5, sv));
    }
    after(rig, M, now) {
      const t0 = performance.now(); this.seen = t0; if (!this.shown && !this.job && !(t0 - this.failedAt < 3000)) this.use(this.wantLevel || this.level, this.outfit); // asleep: called back by being shown
      if (this.fresh) { this.fresh = false; this.last = null; }
      const raw = this.last == null ? 0 : now - this.last, jump = raw < 0 || raw > .5, dt = jump ? 0 : Math.min(raw, .1); if (raw !== 0 || this.last == null) this.last = now; const fresh = dt > 0 || jump || !this.f; this.time = (this.time || 0) + dt;
      if (fresh) { const f = this.f = this.face.step(dt || 1e-4); for (const n in this.own) f[n] = (f[n] || 0) + this.own[n];
        if (this.laugh > 0) { const u = Math.abs(Math.sin(this.time * 14.5)), v = this.laugh; f.jaw = Math.max(f.jaw, v * (7 + 9 * u)); f.nod -= v * (3 + 2.5 * u); f.UpperLip_L += .25 * v; f.UpperLip_R += .22 * v; f.CheekUp_L += .3 * v; f.CheekUp_R += .3 * v; f.lookx *= .3; f.lookz = clamp(f.lookz, -2, 2); /* narrow eyes: the iris stays in them */ } this.g = turned(f); } this.faceRig.head = this.headShare ?? 1; this.faceRig.apply(this.g);
      if (fresh) { const V = this.values, D = this.holder.morphTargetDictionary, I = this.holder.morphTargetInfluences; for (const n of this.faceNames) V[n] = I[D[n]]; this.foldW.set(V.BrowDown_L || 0, V.BrowDown_R || 0, V.Snarl_L || 0, V.Snarl_R || 0); }
      // fingers: every joint a share of the way to the closed hand, eased
      const pose = s => this.hand[s] || 'relaxed', k = jump || !dt ? 1 : 1 - Math.exp(-dt * 16);
      if (fresh) for (const x of this.fingers) { const P = CURL[pose(x.s)] || CURL.relaxed, to = P[x.k] ?? P.all, c = this.curl[x.s], v = c[x.k] = (c[x.k] ?? to) + (to - (c[x.k] ?? to)) * (x.n.includes('1.') ? k : 0); x.b.quaternion.copy(_q.identity().slerp(x.f, v)).premultiply(x.r); if (x.n.includes('1.')) x.b.scale.setScalar(this.small?.[x.s] || 1); } /* small: a hand inside a glove */
      this.helpers.update(.5 - .5 * Math.cos(this.time * 1.85)); const S = this.helpers.shapes(); for (const n in S) this.values[n] = S[n];
      if (fresh) {
        if (dt) this._flex(dt); this.refresh(); const flip = this.group.matrixWorld.determinant() < 0;
        if (this.still) this.still = false; else for (const h of [this.loose, this.hair]) if (h) { if (jump) h.reset(); if (jump || !h.core.x) { h.update(1e-4, flip); for (let i = 0; i < 12; i++) h.update(1 / 30, flip); } else if (this.level !== 'lo') h.update(dt, flip); else { const k = h === this.hair ? 1 : 0; h.rest = (h.rest || 0) + dt; if ((this.tick & 1) === k || !this.loose || !this.hair) { h.update(h.rest, flip); h.rest = 0; } else h.hold(); } }
        for (const j of this.bend) j();
        // the light level spreads the work: face in one frame, body and cloth in the next
        this.tick = (this.tick || 0) + 1; for (const m of this.mix) if (this.level !== 'lo' || jump || !dt || (m.mesh.userData.part === 'Head') === !!(this.tick & 1)) m.mix(this.values);
      }
      this.ms += (performance.now() - t0 - this.ms) * .05;
    }
    /** World points of the head as posed, for a portrait: core = the face, all = with ears and crown. */
    headPoints() {
      const core = [], all = [], v = new T.Vector3(); this.refresh();
      const L = this._points ||= (() => { const out = [], neckY = _p.setFromMatrixPosition(_a.copy(this.inv.Head).invert()).y, eyeZ = this.eye().z; for (const m of this.meshes) { const part = m.userData.part; if (part === 'Body') continue; const N = m.userData.bones, on = N.map(n => /^(Head|Jaw|Ear|Eye|Mane_Crest|Mane_Crown)/.test(n)), g = m.geometry, P = g.attributes.position, J = g.attributes.skinIndex, step = Math.max(1, Math.floor(P.count / 1500)); for (let i = 0; i < P.count; i += step) { const b = J.getX(i); if (!on[b]) continue; v.fromBufferAttribute(P, i); if (v.y < neckY - .03) continue; out.push([N[b], v.clone(), part === 'Head' && v.y < this.top() && v.z > eyeZ - .24 && !N[b].startsWith('Ear')]); } } return out; })();
      const M = {}; for (const [n, p, c] of L) { const w = p.clone().applyMatrix4(M[n] ||= new T.Matrix4().multiplyMatrices(this.bone[n].matrixWorld, this.inv[n])); all.push(w); if (c) core.push(w); } // by its heaviest bone: near enough for a frame
      return { core, all };
    }
    eye() { return this._eye ||= new T.Vector3().setFromMatrixPosition(_a.copy(this.inv['Eye.L']).invert()); }
    top() { return this._top ||= this.rig.skull + .005; }
    stats() { let t = 0, v = 0; for (const o of this.meshes) { t += o.geometry.index.count / 3; v += o.geometry.attributes.position.count; } return { triangles: t, calls: this.meshes.length, points: v, bones: this.skeleton?.bones.length || 0, nodes: Object.keys(this.bone).length, level: this.level, outfit: this.outfit, shown: !!this.shown, ms: +this.ms.toFixed(3) }; }
    dispose() { this.sleep(); this.group.parent?.remove(this.group); }
  }
  function drop(...list) { const seen = new Set(), go = x => { if (x && !seen.has(x)) { seen.add(x); x.dispose?.(); if (x.isTexture) { x.image?.close?.(); x.image = undefined; } } }; const L = []; for (const r of list) r.traverse(o => { if (o.isMesh) L.push(o); }); L.forEach(o => { o.parent?.remove(o); go(o.geometry); const m = o.material; for (const t of [m.map, m.normalMap, m.roughnessMap, m.userData.foldMap]) go(t); go(m); go(o.customDepthMaterial); }); }
  const CastBody = window.CastBody = { Body, Swing, ShapeMix, moods: moodNames, tone: true, load: (id, o) => new Body(id, o).open() };
})();
