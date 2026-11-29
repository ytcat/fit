'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),{heightRaster}=require('../adventure/free-walk/free-walk-core.js');
test('raster takes the highest overlapping triangle, samples exact cell centres and clips outside',()=>{
 const f=heightRaster({x0:0,z0:0,cell:1,nx:4,nz:4});
 f.triangle(-2,1,-2, 7,1,-2, -2,1,7);
 f.triangle(0,2,0, 0,2,4, 4,6,0);
 f.triangle(1.5,15,0,1.5,15,4,1.5,0,4); // vertical wall, not a floor
 assert.equal(f.heights[0],2.5);
 assert.equal(f.heights[1],3.5);
 assert.equal(f.heights[2],4.5);
 assert.equal(f.heights[3],5.5);
 assert.equal(f.heights[15],-71);
 f.triangle(0,1,0,4,1,0,0,1,4);
 assert.equal(f.heights[0],2.5,'lower triangle cannot replace the roof');
});
test('opposite winding and two roof triangles agree at the seam',()=>{
 const f=heightRaster({x0:0,z0:0,cell:1,nx:2,nz:2});
 f.triangle(0,2,0, 2,2,0, 2,2,2);
 f.triangle(0,2,0, 0,2,2, 2,2,2);
 assert.deepEqual([...f.heights],[2,2,2,2]);
});
