// Cut whole combinations out of the continuous 30 Hz take in pull request 164. No joint value is edited.
// git show origin/review/aryeh-boxing-motion:approved-lion.json > take.json
// node scripts/animation/bake-combos.cjs take.json
const fs=require('node:fs'),path=require('node:path');
const {names,frames}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
// First and last source frame, chosen in the guard before and after each combination.
const combos={
  one_two:[8,58],
  one_two_fast:[564,592],
  slip_uppercut_hook:[8,142],
  roll_under:[268,324],
  double_jab:[424,484],
};
const out={fps:30,names,combos:Object.fromEntries(Object.entries(combos).map(([key,[from,to]])=>
  [key,{from,to,frames:frames.slice(from,to+1).map(f=>f.map(n=>Math.round(n*1e5)/1e5))}]))};
fs.writeFileSync(path.join(__dirname,'../../combos/combo-take.json'),JSON.stringify(out)+'\n');
