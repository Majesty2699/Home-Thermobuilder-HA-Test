const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({console,Math});vm.runInContext(fs.readFileSync('core.js','utf8')+'\nthis.C=Core;',context);
const C=context.C,model=C.initial(),r=model.rooms[0];
function at(room,expected){const actual=C.roomLabelAnchor(room);assert.ok(Math.hypot(actual[0]-expected[0],actual[1]-expected[1])<1e-8,JSON.stringify({actual,expected}));}
at({...r,rects:[[4,2,6,4]]},[7,4]);
const rr={...r,points:[[4,2],[10,2],[10,6],[4,6]]};delete rr.rects;
at(rr,[7,4]);at({...rr,points:[...rr.points].reverse()},[7,4]);
// A rotated rectangle: center is mean of opposite corners, not one triangle.
at({...rr,points:[[3,1],[7,4],[4,8],[0,5]]},[3.5,4.5]);
// Several overlapping rectangles constitute one room. Centroid is weighted by
// the disjoint union cells, not by the arbitrary largest cell or double-counted overlap.
at({...r,rects:[[0,0,3,2],[2,0,4,2]]},[3,1]);
const smallL={...rr,points:[[0,0],[4,0],[4,3],[3,3],[3,4],[0,4]]};
at(smallL,[(16*2-3.5)/15,(16*2-3.5)/15]);
const u={...rr,points:[[0,0],[7,0],[7,6],[5,6],[5,2],[2,2],[2,6],[0,6]]};
const p=C.roomLabelAnchor(u);assert.ok(p[0]>0&&p[0]<7&&p[1]>0&&p[1]<6&&(p[1]<2||p[0]<2||p[0]>5),JSON.stringify(p));
const l={...r,rects:[[0,0,5,1.5],[0,1.5,1.5,3.5]]},q=C.roomLabelAnchor(l);assert.ok(q[0]>0&&q[0]<5&&q[1]>0&&q[1]<5&&(q[0]<1.5||q[1]<1.5),JSON.stringify(q));
const ring={...r,rects:[[0,0,6,1],[0,5,6,1],[0,1,1,4],[5,1,1,4]]},v=C.roomLabelAnchor(ring);assert.ok(v[0]>0&&v[0]<6&&v[1]>0&&v[1]<6&&(v[0]<1||v[0]>5||v[1]<1||v[1]>5),JSON.stringify(v));
// Narrow vertical hall with a local recess: block fitting must stay centered,
 // rotate when the horizontal text would not fit, and keep the data unchanged.
const hall={...rr,name:'Flur',points:[[0,0],[.82,0],[.82,2],[1,2],[1,3],[.82,3],[.82,6],[0,6]]};
const hallGeometry=C.geometry(hall),hallLayout=C.roomLabelLayout(hall,hallGeometry,[['Flur',.17],['5,10 m2 20 C',.14],['123 W',.15]]);
assert.ok(hallLayout.mitte[0]>0&&hallLayout.mitte[0]<.82,JSON.stringify(hallLayout));
assert.ok(hallLayout.skalierung>.7&&hallLayout.drehung===90,JSON.stringify(hallLayout));
const hallModel={...model,rooms:[hall],components:[]},hallBefore=JSON.stringify(hallModel);
const hallPlan=C.planSVG(hallModel,C.calc(hallModel),{},{}).body;
assert.match(hallPlan,/data-room-label=.*?rotate\(90\)/);
assert.equal(JSON.stringify(hallModel),hallBefore);
const rectModel={...model,rooms:[rr],components:[]},before=JSON.stringify(rectModel),result=C.calc(rectModel);
const plan=C.planSVG(rectModel,result,{},{}).body;
assert.match(plan,/<text x="7" y="3\.84"/);assert.match(plan,/<text x="7" y="4\.1"/);
const iso=C.isoSVG(rectModel,result,{}, {editorStyle:true,yaw:-.65,pitch:.65,cut:true}).body;
assert.match(iso,/pointer-events="none" text-anchor="middle" transform="translate\(0,/);
assert.equal(JSON.stringify(rectModel),before);
assert.ok(C.isoSVG(rectModel,result,{}, {labels:false}).body.includes(rr.name),'legacy native SVG keeps room names');
assert.ok(!C.isoSVG(rectModel,result,{}, {labels:false,roomLabels:false}).body.includes(rr.name),'Studio own labels avoid duplicate core room names');
console.log('PASS centered room labels: exact rect/polygon center, reverse winding, rotated room, union and interior-centroid cases, concave/hole fallback, actual 2D and layout 3D markup, no model mutation.');
