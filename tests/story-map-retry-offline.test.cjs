'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../offline-worker.js'),'utf8');
(async()=>{
 const origin='https://game.example',packed=origin+'/fit/adventure/gloryland-map.js?v=20261206APPLEMEM',attempt=packed+'&storyRetry=123-1';
 const log=[],listeners={};
 let online=false,offlineCopy=true;
 const cache={match:async q=>{const url=typeof q==='string'?q:q.url;log.push(['cache',url]);return url===packed&&offlineCopy?{from:'exact saved map'}:undefined;}};
 const self={location:{origin},addEventListener:(k,fn)=>listeners[k]=fn};
 vm.runInNewContext(source,{self,URL,Response,caches:{open:async()=>cache},fetch:async r=>{
  log.push(['fetch',r.url]);if(!online)throw Error('offline');return{ok:true,from:'network'};
 }});
 function request(url){let response;listeners.fetch({request:{method:'GET',url,mode:'no-cors'},respondWith:q=>response=q});return response;}
 assert.equal((await request(attempt)).from,'exact saved map');
 assert.deepEqual(log,[['fetch',attempt],['cache',packed]]);
 log.length=0;online=true;
 assert.equal((await request(attempt)).from,'network');
 assert.deepEqual(log,[['fetch',attempt]]);
 log.length=0;online=false;offlineCopy=false;
 assert.equal((await request(attempt)).type,'error');
 assert.deepEqual(log,[['fetch',attempt],['cache',packed]]);
 console.log('PASS storyboard retries bypass hung fetch, exact version remains available offline');
})().catch(err=>{console.error(err);process.exitCode=1;});
