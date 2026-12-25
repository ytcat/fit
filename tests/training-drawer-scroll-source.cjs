'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const roots=process.argv.slice(2);assert.equal(roots.length,2,'pass exact baseline and staged source roots');
const [base,changed]=roots.map(r=>fs.readFileSync(path.join(r,'ringside-layout.css'),'utf8'));
const pairs=[
 ['.ringside-layout .ringside-drawer>[data-menu-panel]{min-height:0;overflow:hidden}',
  '.ringside-layout .ringside-drawer>[data-menu-panel]{min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain}'],
 ['.ringside-layout .ringside-drawer .club-sidebar{gap:13px;min-height:0;overflow:hidden}',
  '.ringside-layout .ringside-drawer .club-sidebar{gap:13px;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain}']
];
let exact=base;for(const [old,fresh] of pairs){assert.equal(exact.split(old).length,2,'released selector must exist exactly once');exact=exact.replace(old,fresh);}
assert.equal(changed,exact,'only scroll ownership declarations may change');
for(const rule of ['.ringside-layout .ringside-drawer[open]{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;gap:12px}','.ringside-layout .ringside-drawer>[data-menu-panel][hidden]{display:none!important}','.ringside-layout .ringside-drawer>.ringside-menu-footer{grid-row:4}'])assert(changed.includes(rule),'existing fixed drawer layout must remain');
console.log('PASS exact CSS A/B: only visible panel vertical scroll ownership changes; fixed grid, hidden tabs, header/footer retained (native reachability still required)');
