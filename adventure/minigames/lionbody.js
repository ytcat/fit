/* The player's lion as one light mesh (lion.json, made by extract.js + bake_lion.mjs from the game's own lion). Same outside as a CastBody, so Puppet can move either.
 * To put another lion here: give the chase any body with these bone names (a CastBody of the new lion fits as it is). */
(() => {
  'use strict';
  const T = THREE, D = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const PAR = { Hips: null, Spine: 'Hips', Chest: 'Spine', Neck: 'Chest', Head: 'Neck' }; for (const s of ['L', 'R']) Object.assign(PAR, { ['Shoulder.' + s]: 'Chest', ['UpperArm.' + s]: 'Shoulder.' + s, ['Forearm.' + s]: 'UpperArm.' + s, ['Hand.' + s]: 'Forearm.' + s, ['UpLeg.' + s]: 'Hips', ['LowLeg.' + s]: 'UpLeg.' + s, ['Foot.' + s]: 'LowLeg.' + s, ['Fingers1.' + s]: 'Hand.' + s, ['Index1.' + s]: 'Hand.' + s, ['Little1.' + s]: 'Hand.' + s });
  class LionBody {
    constructor(j) {
      const at = Object.fromEntries(j.rest.map(([n, p]) => [n, new T.Vector3(...p)])), names = j.rest.map(r => r[0]); for (const s of ['L', 'R']) { const h = at['Hand.' + s], x = s === 'L' ? 1 : -1; at['Fingers1.' + s] = h.clone().add(new T.Vector3(x * .08, 0, 0)); at['Index1.' + s] = h.clone().add(new T.Vector3(x * .08, 0, .03)); at['Little1.' + s] = h.clone().add(new T.Vector3(x * .08, 0, -.03)); }
      this.group = new T.Group(); this.bone = {}; this.inv = {}; this.rest = {}; this.rig = { bones: [] }; this.hand = {}; this.fill = { value: 0 }; this.id = 'lion';
      for (const n of Object.keys(PAR).sort((a, b) => dep(a) - dep(b))) { const b = new T.Bone(), p = PAR[n]; b.name = n; b.position.copy(at[n]); if (p) b.position.sub(at[p]); (p ? this.bone[p] : this.group).add(b); this.bone[n] = b; this.inv[n] = new T.Matrix4().makeTranslation(-at[n].x, -at[n].y, -at[n].z); this.rest[n] = { q: new T.Quaternion(), p: b.position.clone() }; this.rig.bones.push({ name: n, parent: p }); }
      const g = this.geometry = new T.BufferGeometry(), pos = new Int16Array(D(j.pos)), n = j.n, P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = pos[i] / 12000; const col = new Uint8Array(D(j.col)), C = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) C[i] = (col[i] / 255) ** 2;
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(D(j.nor)), 3, true)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(D(j.ji)), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(D(j.jw)), 4, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(D(j.ix)), 1)); this.kind = new Uint8Array(D(j.mat));
      // the tail has no bones of its own: it is bent in the shader about its root, more towards the tip. tail.value = (up behind, to the side)
      const ji0 = g.attributes.skinIndex.array, tk = new Float32Array(n); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (ji0[i * 4] === 0 && this.kind[i] === 0 && z < -.13 && y < 1.0 && y > .3 && x < .03 && x > -.3) tk[i] = Math.max(.001, Math.min(1, (.985 - y) / .55)); } g.setAttribute('tk', new T.BufferAttribute(tk, 1)); this.tail = { value: new T.Vector2(.2, 0) };
      const m = this.material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0, skinning: true }); m.onBeforeCompile = sh => { sh.uniforms.tail = this.tail; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tk; uniform vec2 tail; vec3 bendTail(vec3 v){ float a = tail.x*(.1+.95*tk*tk), b = tail.y*(.3+.9*tk), c = cos(a), s = sin(a); v = vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z); c = cos(b); s = sin(b); return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z); }').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n if(tk>0.) objectNormal = bendTail(objectNormal);').replace('#include <begin_vertex>', '#include <begin_vertex>\n if(tk>0.){ vec3 tb = vec3(0.,.98,-.13); transformed = tb+bendTail(transformed-tb); }'); };
      const o = this.mesh = new T.SkinnedMesh(g, m); o.bind(new T.Skeleton(names.map(x => this.bone[x]), names.map(x => this.inv[x])), new T.Matrix4()); o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; this.group.add(o); this.meshes = [o];
    }
    after() {}
    dispose() { this.geometry.dispose(); this.material.dispose(); this.mesh.skeleton.dispose(); }
  }
  const dep = n => { let d = 0; for (let p = PAR[n]; p; p = PAR[p]) d++; return d; };
  window.LionBody = LionBody;
})();
