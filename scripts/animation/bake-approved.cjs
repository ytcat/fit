// Run with the approved Flex export directory. Preserve local XYZ and XYZW.
const fs=require('fs'),dir=process.argv[2];
const poses=JSON.parse(fs.readFileSync(dir+'/guard/front/jab.json'));
const curves=JSON.parse(fs.readFileSync(dir+'/curves/jab.json')).frames;
const names=Object.keys(poses[0].bones);
if(names.length!==19||poses.length!==641||poses.length!==curves.length)throw Error('Incomplete take');
const frames=poses.map(({bones},i)=>{
  const {legs,w}=curves[i];
  return [...names.flatMap(k=>bones[k]),.94*(1.3*legs[0][1]+.07*(w.C+w.H)),
    .94*(legs[3]*1.17+1.5*legs[1][1])];
});
fs.writeFileSync('approved-lion.json',JSON.stringify({names,frames}));
