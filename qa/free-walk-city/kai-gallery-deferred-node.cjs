'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../../adventure/gloryland-map.js'),'utf8');
const helper=src.slice(src.indexOf('function deferredChampionArt'),src.indexOf('function build(scene, opts'));
const spec=vm.runInNewContext(helper+'; deferredChampionArt',{document:{createElementNS() {}}});
const calls=[];
class Texture { dispose(){calls.push(['dispose',this]);} }
class DataTexture extends Texture { constructor(data,width,height){super();Object.assign(this,{data,width,height});} }
let onLoad,loaded;
const T={sRGBEncoding:3001,DataTexture,TextureLoader:class {
  load(url,done){onLoad=done;calls.push(['request',url]);return loaded=new Texture();}
}};
const M={color:{set(value){calls.push(['color',value]);}}};
const distant={x:100,z:12},near={x:39,z:12};
const R={initTexture(t){calls.push(['upload',t]);},getContext(){return {isContextLost:()=>lost};}};
let lost=false;
const G=spec(T,M,{x:5,frontZ:6},2,4),placeholder=M.map;
assert.equal(placeholder.width,1); assert.equal(placeholder.encoding,T.sRGBEncoding);
G.prepare(distant,R);
assert.equal(calls.length,0,'no gallery atlas request on unrelated streets');
G.prepare(near,R);G.prepare(near,R);
assert.deepEqual(calls,[['request','./assets/adventure/champion-gallery.webp?v=20261201ChampionGallery1']]);
const art=loaded;
onLoad(art);
G.prepare(distant,R);
lost=true;G.prepare(near,R);
assert.equal(M.map,placeholder,'decode alone cannot alter parked/distant/lost renderer');
lost=false;G.prepare(near,R);G.prepare(near,R);
assert.equal(M.map,art);
assert.deepEqual(calls.slice(1),[['upload',art],['color',0xffffff],['dispose',placeholder]]);
G.dispose();G.dispose();
assert.deepEqual(calls.at(-1),['dispose',art]);
const next=spec(T,M,{x:5,frontZ:6},2,4),pending=M.map;
next.prepare(near,R);next.dispose();
const before=calls.length;onLoad(new Texture());next.prepare(near,R);
assert.equal(calls.length,before,'late decode and further frames do not resurrect a disposed city');
assert.ok(calls.some(([type,t])=>type==='dispose'&&t===pending));
assert.equal(spec(T,M,null,2,4),null,'missing entrance retains the matte fallback');
console.log('PASS remote city, approach, parked decode, lost context, one-time upload, disposal');
