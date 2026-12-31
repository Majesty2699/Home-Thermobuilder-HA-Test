import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {validateOutdoorAreas,importOutdoorAreas,outdoorSurfaces,outdoorBounds,outdoorPlanSVG,balconyRailingRuns,OUTDOOR_LIMIT} from '../studio/outdoor.mjs';
const Core=vm.runInNewContext(fs.readFileSync('core.js','utf8')+'\nCore',{});
const room={id:'indoor-one',points:[[0,0],[4,0],[4,3],[0,3]]};
const shape=[[4,0],[7,0],[7,1],[5,1],[5,3],[4,3]];
const balcony=()=>({id:'outdoor-1',name:'Balkon 1',type:'balcony',points:shape.map(p=>[...p])});
const model=areas=>({rooms:[room],components:[],outdoorAreas:areas});
const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];

test('exact concave outdoor contour and boundary touch supported, no indoor or adjacent-area overlap',()=>{
 const a=balcony(),m=model([a,{id:'outdoor-2',name:'Terrasse 2',type:'terrace',points:rect(7,0,2,1)}]);
 assert.equal(validateOutdoorAreas(m,Core),m.outdoorAreas);
 assert.equal(Core.geometry({points:a.points}).area,5);
 assert.deepEqual(outdoorBounds(m,Core),[4,0,9,3]);
 assert.throws(()=>validateOutdoorAreas(model([{...a,points:rect(3,0,2,1)}]),Core),/Innenraum/);
 assert.throws(()=>validateOutdoorAreas(model([a,{...a,id:'outdoor-2',points:rect(4.5,.25,1,1)}]),Core),/anderer Außenbereich/);
 // The inner L-shaped notch is empty, not the rectangular bounding box.
 assert.doesNotThrow(()=>validateOutdoorAreas(model([a,{...a,id:'outdoor-2',points:rect(5,1,2,2)}]),Core));
 assert.deepEqual(validateOutdoorAreas({rooms:[]},Core),[]);
 assert.equal(outdoorBounds({rooms:[]},Core),null);
});

test('reject invalid, malformed and ambiguous model geometry rather than silently replacing it',()=>{
 const a=balcony();
 for(const bad of [{...a,points:[[4,0],[6,2],[4,2],[6,0]]},{...a,points:[[4,0],[4,0],[6,2]]},{...a,points:[[4,0],[1001,0],[7,1]]},{...a,points:[[4,0],[5,0],[5,NaN]]},{...a,type:'pool'},{...a,name:'\u0000'},{...a,id:'bad id'},{...a,id:'__proto__'},{...a,elevation:null},{...a,elevation:Infinity},{...a,thickness:0},{...a,thickness:4},{...a,thermalU:2},{...a,sensor:'neutral-hidden-reference'}]){
   assert.throws(()=>validateOutdoorAreas(model([bad]),Core),/Außenbereich/);
 }
 assert.throws(()=>validateOutdoorAreas(model([a,a]),Core),/doppelte/);
 assert.throws(()=>validateOutdoorAreas({...model([a]),components:[{id:a.id}]},Core),/bereits verwendete/);
 assert.throws(()=>validateOutdoorAreas(model(Array(OUTDOOR_LIMIT+1).fill(a)),Core),/maximal/);
 assert.throws(()=>validateOutdoorAreas(model({}),Core),/Außenbereichsliste/);
});

test('source import preserves only exact supported outlines and generic labels; unsupported or crossing objects explicitly reported',()=>{
 const source={rooms:[room],outdoor:[
   {id:'private-source-id',type:'balcony',name:'private label',points:[...shape,shape[0]],height:null,depth:null,offset:0,entity:'private mapping',data:{nested:'private details'}},
   {id:'source-2',type:'terrace',points:rect(7,0,2,1),height:1,depth:2,offset:.3,slope:2},
   {type:'garden',points:rect(9,0,1,2)},
   {type:'pool',points:rect(10,0,1,1)},
   {type:'balcony',points:rect(3,0,2,1)},
   {type:'balcony',points:rect(4.5,.25,1,1)},
   {type:'outside',points:[[0,0],[2,2],[0,2],[2,0]]}
 ]};
 const before=JSON.stringify(source);const q=importOutdoorAreas(source,Core);
 assert.equal(JSON.stringify(source),before);
 assert.deepEqual(q.counts,{total:7,imported:3,skipped:4});
 assert.deepEqual(q.areas.map(a=>[a.id,a.type,a.name]),[['outdoor-1','balcony','Balkon 1'],['outdoor-2','terrace','Terrasse 2'],['outdoor-3','garden','Garten 3']]);
 assert.deepEqual(q.areas[0].points,shape);
 assert.ok(q.areas.every(a=>!Object.hasOwn(a,'elevation')&&!Object.hasOwn(a,'thickness')));
 assert.doesNotMatch(JSON.stringify(q),/private|source-2/);
 assert.match(q.issues.map(i=>i.message).join('\n'),/Eckpunkte entfernt/);
 assert.match(q.issues.map(i=>i.message).join('\n'),/nicht als verifizierte Höhenlage/);
 assert.equal(q.issues.filter(i=>i.message.includes('nicht übernommen.')).length,4);
 assert.doesNotThrow(()=>validateOutdoorAreas(model(q.areas),Core));
 // Order and IDs are deterministic, with input references never copied.
 assert.deepEqual(importOutdoorAreas(source,Core),q);
 assert.deepEqual(importOutdoorAreas({},Core).counts,{total:0,imported:0,skipped:0});
 assert.throws(()=>importOutdoorAreas({outdoor:[]},Core,{rooms:{}}),/Innenraumliste/);
 assert.throws(()=>importOutdoorAreas({outdoor:Array(OUTDOOR_LIMIT+1).fill({})},Core),/Außenbereichsliste/);
});

test('renderer uses the exact concave boundary, no phantom slab and no thermal room metadata',()=>{
 const a=balcony();const m=model([a]);let s=outdoorSurfaces(m,Core,{theme:'neon'});
 assert.equal(s.length,1);assert.equal(s[0].kind,'outdoor');
 assert.deepEqual(s[0].points,shape.map(([x,y])=>[x,y,0]));
 assert.match(s[0].attrs,/data-outdoor-elevation="unknown"/);assert.match(s[0].attrs,/data-outdoor-thickness="unknown"/);
 assert.doesNotMatch(s[0].attrs,/data-room|data-comp/);
 assert.ok(s[0].opacity<1);
 assert.equal(outdoorSurfaces(model([{...a,thickness:.2}]),Core).length,1);
 s=outdoorSurfaces(model([{...a,elevation:.12,thickness:.2}]),Core);
 assert.equal(s.length,shape.length+2);assert.equal(s[0].opacity,1);
 assert.ok(s[0].points.every(p=>p[2]===.12));
 assert.ok(s[1].points.every(p=>Math.abs(p[2]+.08)<1e-12));
 assert.equal(s.filter(p=>p.attrs.includes('data-outdoor-part="edge"')).length,shape.length);
 assert.ok(s.every(p=>p.kind==='outdoor'&&!p.room&&!p.component));
 const svg=outdoorPlanSVG(model([{...a,name:'<neutral> & "label"'}]),Core);
 assert.match(svg,/points="4,0 7,0 7,1 5,1 5,3 4,3"/);
 assert.doesNotMatch(svg,/neutral|data-room|data-comp/);
 assert.match(svg,/stroke-dasharray/);
 assert.notEqual(outdoorSurfaces(m,Core,{theme:'neon'})[0].fill,outdoorSurfaces(m,Core,{theme:'evening'})[0].fill);
 assert.deepEqual(outdoorSurfaces({rooms:[]},Core),[]);
});

test('outdoor geometry has no influence on thermal model output',()=>{
 const m=Core.initial(),before=Core.calc(m,'design'),bb=Core.modelBounds(m);
 const a={...balcony(),points:rect(bb[2]+.5,bb[1],2,2)};
 const next={...m,outdoorAreas:[a]};validateOutdoorAreas(next,Core);
 const after=Core.calc(next,'design');
 assert.equal(after.total,before.total);
 assert.deepEqual(Array.from(after.rooms,r=>[r.r.id,r.load]),Array.from(before.rooms,r=>[r.r.id,r.load]));
 assert.equal(next.rooms.length,m.rooms.length);
 assert.equal(next.components.length,m.components.length);
});

test('optional balcony railings follow exposed L contour and leave the facade and adjacent access clear',()=>{
 const a=balcony(),m=model([a]),before=JSON.stringify(m);
 const normalized=runs=>JSON.parse(JSON.stringify(runs));
 assert.deepEqual(normalized(balconyRailingRuns(a,m,Core)),[
   [[4,0],[7,0]],[[7,0],[7,1]],[[7,1],[5,1]],[[5,1],[5,3]],[[5,3],[4,3]]
 ]);
 const surfaces=outdoorSurfaces(m,Core,{railingHeight:1.1});
 const panels=surfaces.filter(s=>s.attrs.includes('railing-panel'));
 assert.equal(panels.length,5);
 assert.equal(surfaces.filter(s=>s.attrs.includes('railing-top')).length,5);
 assert.ok(surfaces.some(s=>s.attrs.includes('railing-post')));
 assert.ok(surfaces.every(s=>s.kind==='outdoor'&&!s.attrs.includes('data-room')));
 assert.equal(Math.max(...surfaces.flatMap(s=>s.points.map(p=>p[2]))),1.1);
 assert.equal(JSON.stringify(m),before);
 assert.equal(outdoorSurfaces(m,Core,{railingHeight:0}).length,1);
 assert.equal(balconyRailingRuns({...a,type:'terrace'},m,Core).length,0);
 const b={id:'outdoor-2',type:'terrace',name:'Terrasse',points:rect(7,0,2,1)};
 assert.equal(balconyRailingRuns(a,model([a,b]),Core).length,4);
 const detached={...a,points:rect(9,0,2,1)};
 assert.equal(balconyRailingRuns(detached,model([detached]),Core).length,0);
 // Facade separation from light interior dimension: known thickness covers gap.
 const shifted={...a,points:shape.map(([x,y])=>[x+.22,y])};
 assert.equal(balconyRailingRuns(shifted,model([shifted]),Core).length,5);
 // Partial facade contact: remove only the adjacent part and clearance.
 const wider={...a,points:rect(4,-1,2,5)};
 const remaining=normalized(balconyRailingRuns(wider,model([wider]),Core));
 assert.equal(remaining.length,5);
 assert.ok(remaining.every(([p,q])=>!(p[0]===4&&q[0]===4&&Math.min(p[1],q[1])<3&&Math.max(p[1],q[1])>0)));
});

import {nachbarGeschossFlaechen} from '../studio/gebaeudekontext.mjs';
test('closed lower facade reflects actual recessed footprint, opaque panes and balconies without interior topology',()=>{
 const m=Core.initial();m.rooms[0].rects=[[0,0,4,2],[0,2,2,2]];m.rooms[0].walls={};m.components=[{id:'neutral-window',room:'demo',type:'window',wall:'n0',offset:.5,width:1.2,sill:.5,height:1.4,u:1.2}];m.outdoorAreas=[{id:'outdoor-neutral',name:'Neutral Balcony',type:'balcony',points:[[0,-1],[4,-1],[4,0],[0,0]]}];const before=JSON.stringify(m),surfaces=nachbarGeschossFlaechen(m,Core,'neon',{gelaenderHoehe:1});
 assert.ok(surfaces.length>10);assert.ok(surfaces.every(s=>s.kind==='context'&&s.opacity===1&&s.motion===null&&s.points.every(p=>p[2]<0)&&!s.attrs.includes('data-room')&&!s.attrs.includes('data-comp')&&!s.attrs.includes('neutral')));
 assert.ok(surfaces.some(s=>s.attrs.includes('window-frame')));assert.ok(surfaces.some(s=>s.attrs.includes('window-glass')));assert.ok(surfaces.some(s=>s.attrs.includes('balcony-railing')));assert.ok(surfaces.some(s=>s.attrs.includes('facade')));
 const top=surfaces.filter(s=>s.attrs.includes('"top"'));assert.ok(top.length>1);assert.ok(!top.some(s=>{const xs=s.points.map(p=>p[0]),ys=s.points.map(p=>p[1]);return Math.min(...xs)<3&&Math.max(...xs)>3&&Math.min(...ys)<3&&Math.max(...ys)>3;}),'the recessed corner must not become a bounding-box slab');assert.equal(JSON.stringify(m),before);
 const two=Core.initial();two.rooms.push(Object.assign(Core.freshRoom('Neutral adjacent',4.2,0,2,3),{id:'adjacent'}));two.rooms[0].walls.e0={u:1,boundary:'outside',neighborT:20,thickness:.2};two.rooms[1].walls.w0={u:1,boundary:'outside',neighborT:20,thickness:.2};two.components=[{id:'neutral-inner',room:'demo',type:'door',wall:'e0',offset:.5,width:.8,sill:0,height:2,u:1}];assert.ok(!nachbarGeschossFlaechen(two,Core,'evening').some(s=>s.attrs.includes('"door"')),'internal door must not become facade opening');
});

test('same Core outdoor editor validates atomically, fits camera and leaves thermal model unchanged',()=>{
 const m=Core.initial(),before=JSON.stringify(m.rooms),components=JSON.stringify(m.components),load=Core.calc(m).total;
 const area=Core.erstelleAussenbereich(m,'terrace',[[-2,0],[0,0],[0,2],[-2,2]],'outdoor-editor');
 m.outdoorAreas=[area];Core.upgradeProjectVersion(m);assert.equal(m.version,5);assert.equal(JSON.stringify(m.rooms),before);assert.equal(JSON.stringify(m.components),components);assert.equal(Core.calc(m).total,load);
 assert.ok(Core.modelBounds(m)[0]<-2);assert.match(Core.planSVG(m,Core.calc(m)).body,/data-outdoor="outdoor-editor"/);assert.match(Core.isoSVG(m,Core.calc(m),{},{editorStyle:true}).body,/data-outdoor="outdoor-editor"/);
 assert.equal(Core.roomPlacementValid(m,{...m.rooms[0],id:'other',rects:[[-1,0,1,1]]}),false);
 const old=JSON.stringify(m);assert.throws(()=>Core.aussenbereichBearbeiten(m,area.id,{...area,points:[[0,0],[1,0],[1,1],[0,1]]}),/Innenraum/);assert.equal(JSON.stringify(m),old);
 const locked={...m,geometryLocked:true};assert.throws(()=>Core.aussenbereichBearbeiten(locked,area.id,null),/gesperrt/);assert.throws(()=>Core.assertGeometryLock({...locked,outdoorAreas:[]},locked),/gesperrt/);
 Core.aussenbereichBearbeiten(m,area.id,{...area,elevation:-.05,thickness:.1});assert.equal(m.outdoorAreas[0].thickness,.1);Core.aussenbereichBearbeiten(m,area.id,null);assert.equal(m.outdoorAreas.length,0);
});

import {gebaeudeVorlage,pruefeGebaeudeUmgebung,gebaeudeUmgebungFlaechen,umgebungsKontur} from '../studio/gebaeudekontext.mjs';
test('custom visual building types and environment have bounded opaque geometry, no planning mutation',()=>{
 const modell=Core.initial(),vorher=JSON.stringify(modell),bedarf=Core.calc(modell).total;
 for(const typ of ['einfamilienhaus','mehrfamilienhaus','hochhaus']){
  const v=gebaeudeVorlage(typ);assert.equal(v.typ,typ);assert.ok(v.geschosse>=1);
  const a=gebaeudeUmgebungFlaechen(modell,Core,'neon',v);assert(a.some(s=>s.attrs.includes('"grund"')));assert(a.every(s=>s.opacity===1&&s.kind==='context'&&!s.attrs.includes('data-room')));
 }
 const v={...gebaeudeVorlage('hochhaus'),geschosse:16,eigenesGeschoss:11,umgebung:[
  {id:'path',art:'weg',x:8,y:4,breite:5,tiefe:2,hoehe:.1,winkel:45},
  {id:'tree',art:'baum',x:7,y:2,breite:2,tiefe:2,hoehe:5,winkel:0},
  {id:'neighbor',art:'nachbar',x:12,y:1,breite:4,tiefe:8,hoehe:10,winkel:0}
 ]};
 const s=gebaeudeUmgebungFlaechen(modell,Core,'daylight',v);assert(s.some(x=>x.attrs.includes('geschoss-oben')));assert(s.some(x=>x.attrs.includes('geschoss-unten')));assert(s.some(x=>x.attrs.includes('umgebung-baum')));assert(s.some(x=>x.attrs.includes('umgebung-nachbar')));assert(s.some(x=>x.attrs.includes('umgebung-weg')));assert(s.length<200);assert.equal(gebaeudeUmgebungFlaechen(modell,Core,'daylight',v),s);
 assert(umgebungsKontur(v.umgebung[0]).every(p=>p.every(Number.isFinite)));
 assert.throws(()=>pruefeGebaeudeUmgebung({...v,eigenesGeschoss:16}));assert.throws(()=>pruefeGebaeudeUmgebung({...v,umgebung:[v.umgebung[0],v.umgebung[0]]}));assert.equal(JSON.stringify(modell),vorher);assert.equal(Core.calc(modell).total,bedarf);
});

test('all lower floors repeat closed window and balcony exterior, no upper floor at top, bounded distant detail and cache',()=>{
 const modell=Core.initial();modell.outdoorAreas=[{id:'outdoor-neutral-balcony',name:'Neutraler Balkon',type:'balcony',points:[[1,-1.7],[3,-1.7],[3,-.25],[1,-.25]],elevation:0,thickness:.15}];modell.rooms[0].walls.n0={u:1.2,boundary:'outside',neighborT:20,thickness:.25};
 const vorher=JSON.stringify(modell),v={...gebaeudeVorlage('hochhaus'),geschosse:5,eigenesGeschoss:4,geschossHoehe:3.3};
 const f=gebaeudeUmgebungFlaechen(modell,Core,'neon',v,{gelaenderHoehe:1.0});assert(!f.some(x=>x.attrs.includes('geschoss-oben')));assert(f.every(x=>x.kind==='context'&&x.opacity===1&&!x.attrs.includes('data-room')&&!x.attrs.includes('data-comp')&&x.motion===null));
 for(let i=1;i<=4;i++){const etage=f.filter(x=>x.attrs.includes('data-context-floor="'+(-i)+'"'));assert(etage.some(x=>x.attrs.includes('window-glass')));assert(etage.some(x=>x.attrs.includes('balcony-top')));assert(etage.some(x=>x.attrs.includes('balcony-railing-panel')));assert(etage.every(x=>x.points.every(p=>p[2]<0)));}
 const e1=f.find(x=>x.attrs.includes('window-glass')&&x.attrs.includes('data-context-floor="-1"')),e4=f.find(x=>x.attrs.includes('window-glass')&&x.attrs.includes('data-context-floor="-4"'));for(let i=0;i<e1.points.length;i++){assert.deepEqual(e1.points[i].slice(0,2),e4.points[i].slice(0,2));assert.ok(Math.abs(e1.points[i][2]-e4.points[i][2]-9.9)<1e-8);}
 assert.equal(gebaeudeUmgebungFlaechen(modell,Core,'neon',v,{gelaenderHoehe:1.0}),f);
 const hoch=gebaeudeUmgebungFlaechen(modell,Core,'neon',{...v,geschosse:40,eigenesGeschoss:39},{gelaenderHoehe:1.0});assert(hoch.length<1500);assert(hoch.some(x=>x.attrs.includes('data-context-floor="-39"')&&x.attrs.includes('balcony-top')));assert(!hoch.some(x=>x.attrs.includes('data-context-floor="-39"')&&x.attrs.includes('balcony-railing-post')));assert.equal(JSON.stringify(modell),vorher);
});

test('domain and import entry points are independent of presentation and legacy exports delegate',async()=>{const domain=await import('../studio/model/gebaeude/aussenbereiche.mjs'),service=await import('../studio/services/aussenbereich-import.mjs');assert.equal(domain.validateOutdoorAreas,validateOutdoorAreas);assert.equal(service.importOutdoorAreas,importOutdoorAreas);assert.equal(domain.OUTDOOR_LIMIT,OUTDOOR_LIMIT);assert.equal(Object.hasOwn(domain,'outdoorSurfaces'),false);assert.equal(Object.hasOwn(service,'outdoorSurfaces'),false);});
