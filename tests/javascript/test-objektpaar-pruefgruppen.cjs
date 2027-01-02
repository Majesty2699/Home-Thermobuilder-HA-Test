const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
// Count calls to the actual projection overlap function in the canonical review.
const quelle=fs.readFileSync('core.js','utf8'),paar=/const overlapArea=\(a,b\)=>([^\n;]+);/;
assert.ok(paar.test(quelle));const ctx=vm.createContext({paare:0});vm.runInContext(quelle.replace(paar,'const overlapArea=(a,b)=>(globalThis.paare++,$1);')+';this.C=Core;',ctx);
const C=ctx.C,clone=x=>JSON.parse(JSON.stringify(x));
const room=(w,d)=>({...C.freshRoom('Neutral',0,0,w,d),id:'r',confirmed:true,review:{geometry:true,objects:false,thermal:false}});
const fixture=(r,components)=>({...C.initial(),version:12,rooms:[r],components});
function messen(model){const vorher=JSON.stringify(model);ctx.paare=0;const issues=clone(C.roomObjectIssues(model,model.rooms[0])),paare=ctx.paare;assert.equal(JSON.stringify(model),vorher);return {issues,paare};}
let r=room(40,40),m=fixture(r,['n0','e0','s0','w0'].flatMap(wall=>Array.from({length:25},(_,i)=>({id:wall+'-'+i,room:r.id,wall,type:'window',offset:.5+1.5*i,width:1,height:1,sill:1,u:1.3,confirmed:true}))));
assert.deepEqual(messen(m),{issues:[],paare:1200}); // Original: 4,950 calls.
const approved=clone(m);approved.rooms[0].review.objects=true;assert.doesNotThrow(()=>C.assertNewRoomReviews(approved,m));
// Same-wall overlapping openings, independent exterior shutter projection,
// cross-wall radiator body overlap, and separated vertical radiator heights.
r=room(4,3);const bauteil=(id,wall,type,offset=.2,sill=1)=>({id,room:r.id,wall,type,offset,width:1,height:type==='radiator'?.6:1,sill,u:type==='radiator'?0:1.3,confirmed:true,...(type==='radiator'?{visualWallOffset:.2,visualDepth:.2,qn:1000,n:1.3}:{})});
m=fixture(r,[bauteil('w-a','n0','window',1.3),bauteil('r-n','n0','radiator',.1,.2),bauteil('w-other','s0','window',1.3),{...bauteil('sh-ext','n0','shutter',1.3),shutterVariant:'vorbau'},bauteil('r-w','w0','radiator',.1,.2),bauteil('w-b','n0','window',1.5),bauteil('r-high','w0','radiator',.1,1.3),{...bauteil('sh-int','n0','shutter',1.5),shutterVariant:'aufsatz'}]);
const expected=[{code:'wall-geometry-conflict',id:'n0'},...['w-a','w-b','sh-int'].map(id=>({code:'object-overlap-conflict',id})),...['r-n','r-w'].map(id=>({code:'object-radiator-overlap-conflict',id}))];
assert.deepEqual(messen(m),{issues:expected,paare:6});
// Previously confirmed objects cannot bypass either physical conflict. The
// existing issue-code and ID order must remain identical in batch approval.
const before=JSON.stringify(m);assert.deepEqual(clone(C.raumObjektSammelpruefung(m,r).probleme),expected);assert.throws(()=>C.bestaetigeRaumObjekte(m,r),/Sammelbestätigung/);assert.equal(JSON.stringify(m),before);
const invalid=clone(m);invalid.rooms[0].review.objects=true;assert.throws(()=>C.assertNewRoomReviews(invalid,m),/Objektpositionen/);
// Reordering inputs must still determine the same order as the original
// pair traversal; a new in-place edit must not reuse stale pair results.
m.components.reverse();
const reverseExpected=[{code:'wall-geometry-conflict',id:'n0'},...['sh-int','w-b','w-a'].map(id=>({code:'object-overlap-conflict',id})),...['r-w','r-n'].map(id=>({code:'object-radiator-overlap-conflict',id}))];
assert.deepEqual(messen(m),{issues:reverseExpected,paare:6});
m.components.find(c=>c.id==='r-w').offset=1;assert.ok(messen(m).issues.every(i=>i.code!=='object-radiator-overlap-conflict'));
m.components=m.components.filter(c=>c.id!=='w-b'&&c.id!=='sh-int');assert.deepEqual(messen(m).issues,[]);
console.log('PASS Objektpaar-Prüfung: 100 Fenster, 1200 statt 4950 Paarberechnungen, Innen-/Außenrollladen, Wandwechsel, vertikale Trennung, echte rechtwinklige Heizkörperkollision und unveränderte Freigabeverträge.');
