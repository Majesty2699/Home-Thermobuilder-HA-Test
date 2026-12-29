
/* Neutral geometry, SVG fill and true floor-boundary metadata regressions. */
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const C=vm.runInNewContext(fs.readFileSync('core.js','utf8')+'\nCore');
const m=C.initial(),poly={...C.freshRoom('Concave neutral',0,0),id:'poly',points:[[0,0],[4,0],[4,2],[2,2],[2,4],[0,4]]},ring={...C.freshRoom('Hole neutral',6,0),id:'ring',rects:[[6,0,4,1],[6,1,1,3],[9,1,1,3],[7,3,2,1]]};
delete poly.rects;m.rooms=[poly,ring];m.components=[];m.version=3;
const raw=JSON.stringify(m),before=C.calc(m),surfaces=[],heat=[];
const scene=C.isoSVG(m,before,{}, {yaw:0,pitch:1.55,heat:true,arrows:true,onSurface:s=>surfaces.push(s),onHeatArrow:a=>heat.push(a)});
assert.equal(JSON.stringify(m),raw);assert.equal(C.calc(m).total,before.total);
assert.equal(C.geometry(poly).area,12);assert.equal(C.geometry(ring).area,12);
const floor=s=>s.attrs.includes('data-zone-type=');
const contours=surfaces.filter(floor);
for(const [r,n] of [[poly,6],[ring,8]]){
 const own=contours.filter(s=>s.attrs.includes('data-room="'+r.id+'"'));
 const g=C.geometry(r),edges=own.flatMap(s=>s.floorBoundary);
 assert.equal(edges.length,n);assert.deepEqual(JSON.parse(JSON.stringify(edges)),JSON.parse(JSON.stringify(g.walls.map(w=>[w.a,w.b]))));
 assert.equal(own.filter(s=>s.floorBoundary.length).length,1);
 if(r===poly){assert.equal(own.length,1);assert.equal(own[0].points.length,6);}
 else{assert.equal(own.length,g.cells.length);assert.ok(own.length>1);assert.equal(g.cells.reduce((a,c)=>a+c[2]*c[3],0),12);}
}
const fill=scene.body.match(/<(polygon|path)[^>]*data-zone-type="heated"[^>]*\/>/g);
assert.equal(fill.length,2);assert.ok(fill.every(p=>p.includes('stroke="none"')));
const union=fill.find(p=>p.includes('data-floor-union="true"'));assert.ok(union);assert.ok(union.includes('fill-rule="nonzero"'));
assert.equal((union.match(/M /g)||[]).length,C.geometry(ring).cells.length);
const path=scene.body.match(/<path[^>]*data-floor-boundary="true"[^>]*\/>/g);assert.equal(path.length,2);assert.equal((path.find(p=>p.includes('data-room="poly"')).match(/M /g)||[]).length,6);assert.equal((path.find(p=>p.includes('data-room="ring"')).match(/M /g)||[]).length,8);
assert.ok(heat.length>0);
console.log('PASS floor boundaries: one true concave polygon, hole-safe union SVG, perimeter only including T-junctions and inner hole; heat model unchanged.');
