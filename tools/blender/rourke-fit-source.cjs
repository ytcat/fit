/* tools/blender/rourke-fit-source.cjs */
const fs=require('node:fs'),vm=require('node:vm');
global.THREE=require('../../assets/vendor/three.min.js');global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
for(const f of ['boxing-routines.js','avatar-anatomy.js','avatar-detail.js','boxing-footwear.js','boxing-coach-v2.js','adventure/story/paws.js','adventure/story/story-cast.js','adventure/story/cast-market.js','adventure/story/cast-docks.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
const rig=StoryCast.rig('rourke',{roster:{data:JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json'))}}),g=rig.skin.geometry,a=x=>Array.from(x.array);
fs.writeFileSync(process.argv[2],JSON.stringify({p:a(g.attributes.position),n:a(g.attributes.normal),c:a(g.attributes.color),tri:a(g.index),rep:Array.from(g.userData.storyTopo.rep),si:a(g.attributes.skinIndex),sw:a(g.attributes.skinWeight),blend:a(g.attributes.coachLinear),names:rig.bones.map(b=>b.name),heads:rig.skeleton.boneInverses.map(b=>new THREE.Vector3().setFromMatrixPosition(b.clone().invert()).toArray()),parents:rig.bones.map(b=>rig.bones.indexOf(b.parent))}));
