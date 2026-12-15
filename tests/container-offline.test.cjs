'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const code = fs.readFileSync('offline-worker.js', 'utf8');
const {urls} = JSON.parse(fs.readFileSync('offline-manifest.json', 'utf8'));
const prefix = './assets/street/city-review/container-liveries/';
const url = 'https://game.test/' + prefix.slice(2) + 'shared-shell.glb';
const optional = /\/assets\/street\/[^?]+\.glb(?:\?|$)/;
const stalls = './assets/street/city-review/market-stalls-v1/';
assert.ok(!urls.some(u => optional.test(u) && !u.startsWith(stalls)), 'city GLBs are optional; not an entry in the shell install');
assert.ok(urls.some(u => u.startsWith(prefix) && u.includes('container-liveries.js?v=')), 'optional loader code is cached');
const cache = new Map(), handler = {};
let online = false;
const normalize = r => typeof r === 'string' ? r : r.url;
const rsp = {ok:true,clone(){return this;}};
vm.runInNewContext(code,{URL, self:{location:{origin:'https://game.test'},addEventListener:(n,f)=>{handler[n]=f;}},caches:{open:async n=>{
 if(!cache.has(n))cache.set(n,new Map());const c=cache.get(n);
 const key=(r, o)=>{const u=normalize(r);return o?.ignoreSearch?u.split('?')[0]:u;};
 return {match:async(r,o)=>o?.ignoreSearch?[...c].find(([k])=>key(k,o)===key(r,o))?.[1]:c.get(key(r,o)),
 delete:async(r,o)=>{for(const k of c.keys())if(key(k,o)===key(r,o))c.delete(k);},put:async(r,v)=>c.set(key(r),v)};
}},fetch:async()=>{if(!online)throw Error('offline');return rsp;}});
function fetchAsset(asset){let reply;handler.fetch({request:{method:'GET',url:asset},respondWith(r){reply=r;}});assert.ok(reply);return reply;}
(async()=>{
 await assert.rejects(fetchAsset(url),/offline/,'cold offline download is optional');
 online=true;assert.equal(await fetchAsset(url),rsp);
 await new Promise(r=>setImmediate(r));online=false;
 assert.equal(await fetchAsset(url),rsp,'same exact compatible URL is available on offline repeat');
 await assert.rejects(fetchAsset(url.replace('shared-shell','nordquay-markings')),/offline/,'a missing stencil cannot pretend to be loaded');
 const cast=['hazel/hazel_game.glb?v=20261214HAZEL2','wolf/wolf_game.glb?v=20261213FANG25'];
 for(const asset of cast){
  const relative='./assets/models/'+asset, exact='https://game.test/'+relative.slice(2);
  assert.ok(!urls.includes(relative),'full scene figures never enter the shell install: '+asset);
  await assert.rejects(fetchAsset(exact),/offline/,'cold offline uses the stock cast');
  online=true;assert.equal(await fetchAsset(exact),rsp);
  online=false;assert.equal(await fetchAsset(exact),rsp,'first on-demand request enables exact offline reuse');
  await assert.rejects(fetchAsset(exact.replace(/\?v=.*/, '?v=new')),/offline/,'new cast versions never receive stale model bytes');
 }
 console.log('PASS optional offline city and Market models: cold miss, warm exact hit, no stale cast');
})().catch(e=>{console.error(e);process.exitCode=1;});
