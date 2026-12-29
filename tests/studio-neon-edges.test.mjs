import assert from 'node:assert/strict';
import {wallBoundarySegments} from '../custom_components/thermobuilder/www/scene-3d.mjs';
const a=[[0,0,0],[1,0,0],[1,0,2],[0,0,2]],b=[[1,0,0],[2,0,0],[2,0,2],[1,0,2]];
const edges=wallBoundarySegments([a,b]);assert.equal(edges.length,6);assert.ok(!edges.some(([p,q])=>p[0]===1&&q[0]===1));
const c=[[2,0,0],[2,1,0],[2,1,2],[2,0,2]];assert.ok(wallBoundarySegments([a,b,c]).some(([p,q])=>p[0]===2&&q[0]===2&&p[1]===0&&q[1]===0));
// Four wall pieces surround an actual opening; keep its four reveal edges.
const tiles=[];for(let x=0;x<3;x++)for(let y=0;y<3;y++)if(x!==1||y!==1)tiles.push([[x,0,y],[x+1,0,y],[x+1,0,y+1],[x,0,y+1]]);
assert.equal(wallBoundarySegments(tiles).length,16);
console.log('PASS neon wall outlines: coplanar seams removed, corner and real opening edges retained.');
