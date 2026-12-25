'use strict';
/* The fighters and story characters of one species share the numbers nothing may write to. Building one of them must never change the
 * next (Rourke once turned triangles in the shared list: every lion built after him wore his face's folds). Usage: node <this> [ids] */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');process.chdir(path.join(__dirname,'..'));
global.THREE=require('../assets/vendor/three.min.js');global.window=global;
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};
for(const f of ['slices.js','geometry-speed.js','boxing-routines.js','avatar-anatomy.js','avatar-detail.js','boxing-footwear.js','boxing-coach-v2.js','adventure/story/paws.js','adventure/story/story-cast.js','adventure/story/cast-market.js','adventure/story/cast-docks.js','adventure/story/cast-league.js'])if(fs.existsSync(f))vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json')),md5=a=>crypto.createHash('md5').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
const print=cast=>{const g=new LionCoach(data,{species:'lion',...(cast?{cast}:{})}).skin.geometry,o={index:md5(Uint32Array.from(g.index.array))};for(const k in g.attributes)o[k]=md5(g.attributes[k].array);return o;};
const ids=process.argv[2]?process.argv[2].split(','):['rourke','fang','king'],lion=print();
for(const id of ids){const def=StoryCast.defs[id];assert.ok(def,id);const first=print(def);assert.deepEqual(print(),lion,id+' leaves the plain lion as he was');assert.deepEqual(print(def),first,id+' built again is the same');}
console.log('PASS one character never changes the next: '+ids.join());
