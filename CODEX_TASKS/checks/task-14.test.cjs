// The combination text is written only when it changes.
// Run from the repository root: node <this file>
const assert=require('node:assert/strict'),fs=require('node:fs');
const FILE=process.env.CODEX_FILE||'training-controls.js';
const source=fs.readFileSync(FILE,'utf8');
// Take the one 120 ms timer out of the file and run it with stand-in parts.
const start=source.indexOf('setInterval(()=>{'),end=source.indexOf('},120);',start);
assert.ok(start>0&&end>start&&source.indexOf('setInterval(()=>{',start+1)<0,'the file must keep exactly one 120 ms timer');
const timer=source.slice(start+'setInterval(()=>{'.length,end);
// A helper that the timer uses may stand directly above it, on the lines that start with "const put".
const helper=(source.match(/^ *const put=.*$/m)||[''])[0];
const words={fight:'Fight text',lion:'Lion',rabbit:'Rabbit',guard:'Guard',random:'Random text',read:'Read',next:'Next',incoming:'Incoming',slip:'Slip'};
const names={jab:'Jab',cross:'Cross',hook:'Hook',guard:'Guard'};
const BOXING_ROUTINES={speedDrills:[{id:'alternating',names:['Alternating','HE','RU']}],frame:()=>BOXING_ROUTINES.now,opponent:()=>({attack:false,move:'guard'}),now:{moves:['jab','cross'],slot:0,move:'jab',packet:0,rest:false}};
const e={targetMode:'none',technique:'combo',player:{enabled:false},animTime:0,currentAnim:'one_two',arena:{metrics:{}}},app={lang:'en'};
let writes=0;const nodes={};
for(const id of ['comboCodes','comboCues']){let text='';nodes[id]={get textContent(){return text;},set textContent(v){writes++;text=String(v);}};}
const document={getElementById:id=>nodes[id]};
const tick=new Function('e','app','document','BOXING_ROUTINES','w','names',`const words=()=>move=>names[move]||move;${helper}\nreturn ()=>{${timer}};`)(e,app,document,BOXING_ROUTINES,()=>words,names);
const run=(label,change,codes,cues)=>{
 change();writes=0;tick();const first=writes;for(let i=0;i<500;i++)tick();
 assert.equal(nodes.comboCodes.textContent,codes,label+': first line');assert.equal(nodes.comboCues.textContent,cues,label+': second line');
 assert.equal(writes,first,label+': the same text was written again '+(writes-first)+' times in one minute');
 assert.ok(first>=1&&first<=2,label+': a change is still written at once');
};
run('fight',()=>{e.targetMode='fight';},'VS','Fight text');
run('speed bag',()=>{e.targetMode='speed';},'↻','Alternating');
run('random sparring',()=>{e.targetMode='rabbit';e.technique='random';e.arena.metrics.random={lion:{move:'jab'},rabbit:{move:'guard'}};},'↔','Lion: Jab · Rabbit: Guard');
run('random, before the first exchange',()=>{e.arena.metrics.random=null;},'↔','Random text');
run('free style',()=>{e.targetMode='none';e.technique='freestyle';},'↻ 1','Jab · Next: Cross');
run('next move',()=>{BOXING_ROUTINES.now={moves:['jab','cross'],slot:1,move:'cross',packet:1,rest:false};},'↻ 2','Cross · Next: Jab');
run('rest',()=>{BOXING_ROUTINES.now={...BOXING_ROUTINES.now,rest:true};},'↻ 2','Read');
// While the player boxes, the timer still does nothing.
e.player.enabled=true;writes=0;e.targetMode='fight';tick();assert.equal(writes,0);
console.log('PASS the combination text is written only when it changes');
