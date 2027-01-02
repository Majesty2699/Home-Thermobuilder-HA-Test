import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {listNeonFloors,importNeonGeometry} from '../studio/neon-import.mjs';
import {validateModel} from '../studio/model.mjs';
const Core=vm.runInNewContext(fs.readFileSync('core.js','utf8')+'\nCore',{});
const room=(id='room-a',points=[[0,0],[4,0],[4,3],[0,3]])=>({id,name:'Musterraum',points,wall_thickness:points.map(()=>.135),wall_heights:points.map(()=>2.5),ceiling_height:2.5});
const opening=(id='opening-a',props={})=>({id,room_id:'room-a',edge:0,offset:2,type:'window',width:1,height:1.1,sill:1,...props});
const radiator=(id='radiator-a',props={})=>({id,type:'radiator',x:2,z:.2,w:1,d:.15,h:.6,rotation:0,scale:1,tilt:0,mount_y:.1,...props});
const floor=(props={})=>({id:'floor-a',name:'Musteretage',height:2.5,rooms:[room()],openings:[opening()],walls:[],furniture:[radiator()],placements:[],outdoor:[],...props});
const fixture=(...floors)=>({format:'neonplan3d',version:1,building:{version:1,floors:floors.length?floors:[floor()],settings:{}}});
const read=doc=>importNeonGeometry(doc,Core);
const validate=m=>validateModel(m,Core,{validEntity:()=>false});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);

test('local geometry preserves exact polygons, directed opening centres, radiator dimensions and offsets, not source thermal/mapping fields',()=>{
 const source=fixture(floor({rooms:[{...room(),climate:{temperature:'private-sensor'},panel:[{private:'private-panel'}]}],
  openings:[opening('opening-a',{contact:'private-contact',cover:'private-cover'})],
  furniture:[radiator('radiator-a',{entity:'private-entity',extra:{private:'private-meta'}})]
 }));
 const orig=JSON.stringify(source);const {model,report}=read(source);
 assert.equal(JSON.stringify(source),orig);
 assert.deepEqual(report.counts,{rooms:1,openings:1,radiators:1,skipped:0});
 assert.equal(report.floorName,'Musteretage');assert.equal(model.geometryOnly,true);assert.equal(model.version,5);assert.equal(model.rooms[0].confirmed,false);
 assert.deepEqual(model.rooms[0].points,source.building.floors[0].rooms[0].points);
 close(Core.geometry(model.rooms[0]).area,12);assert.equal(model.rooms[0].h,2.5);
 assert.equal(model.rooms[0].walls.p0.thickness,.135);assert.equal(model.rooms[0].walls.p0.u,0);assert.equal(model.rooms[0].ceilU,0);
 const [win,rad]=model.components;assert.equal(win.type,'window');assert.equal(win.wall,'p0');close(win.width,1);close(win.offset,1.5);close(win.sill,1);assert.equal(win.u,0);
 assert.equal(rad.type,'radiator');assert.equal(rad.wall,'p0');close(rad.offset,1.5);close(rad.visualWallOffset,.2);close(rad.visualDepth,.15);close(rad.height,.6);close(rad.sill,.1);assert.equal(rad.qn,0);
 assert.equal(JSON.stringify(model).includes('private-'),false);
 assert.notEqual(win.id,'opening-a');assert.notEqual(model.rooms[0].id,'room-a');assert.deepEqual(model.geometryImportNotes,report.warnings);assert.equal(validate(model),model);
});
test('reversed edges, duplicate closing vertices and diagonal polygons retain directed centres and exact nonzero contour',()=>{
 const r=room('room-a',[[0,0],[4,0],[4,0],[4,3],[0,3],[0,0]]);
 r.wall_thickness=[.11,.12,.13,.14,.15,.16];
 const {model,report}=read(fixture(floor({rooms:[r],openings:[opening('o',{edge:3,offset:.75,width:.5}),opening('o2',{edge:1,offset:0,width:.2})],furniture:[]})));
 assert.deepEqual(model.rooms[0].points,[[0,0],[4,0],[4,3],[0,3]]);
 assert.deepEqual(Object.values(model.rooms[0].walls).map(x=>x.thickness),[.11,.13,.14,.15]);
 assert.equal(model.components[0].wall,'p2');close(model.components[0].offset,3);
 assert.equal(report.counts.skipped,1);assert.ok(report.warnings.some(x=>x.includes('identische')));
 // Diagonal wall, orientation independent and no snapping/rounding of polygon.
 const tri=room('room-a',[[0,0],[4,0],[3,3]]),d=read(fixture(floor({rooms:[tri],openings:[opening('o',{edge:1,offset:1,width:.5})],furniture:[]}))).model;
 assert.deepEqual(d.rooms[0].points,tri.points);close(d.components[0].offset,Math.sqrt(10)-1.25);
 assert.equal(validate(d),d);
});
test('standalone wall opening projects its exact centre onto the corresponding room boundary; unmatched wall is reported',()=>{
 const walls=[{id:'divider',a:[4,-.1],b:[0,-.1],thickness:.2,height:2.5},{id:'free',a:[5,5],b:[5,7],thickness:.2,height:2.5}];
 const source=fixture(floor({walls,openings:[opening('door-a',{wall:'divider',edge:3,offset:1,type:'door',sill:0,height:2,width:1})],furniture:[]}));
 const {model,report}=read(source);
 assert.equal(model.components[0].wall,'p0');close(model.components[0].offset,2.5);assert.equal(model.components[0].type,'door');
 assert.equal(report.counts.skipped,1);assert.ok(report.warnings.some(x=>x.includes('freie Wand')));
});
test('explicit floor choice required; selected floor only; no source identifiers in imported model',()=>{
 const first=floor({id:'private-floor-a',name:'Erste Ebene'}),second=floor({id:'private-floor-b',name:'Zweite Ebene',rooms:[room('private-room-b')],openings:[],furniture:[]});
 const source=fixture(first,second);
 assert.deepEqual(listNeonFloors(source),[{id:'private-floor-a',name:'Erste Ebene',roomCount:1},{id:'private-floor-b',name:'Zweite Ebene',roomCount:1}]);
 assert.throws(()=>read(source),/Etage auswählen/);assert.throws(()=>importNeonGeometry(source,Core,{floorId:'unknown'}),/Etage fehlt/);
 const {model,report}=importNeonGeometry(source,Core,{floorId:'private-floor-b'});
 assert.equal(report.floorName,'Zweite Ebene');assert.equal(model.components.length,0);assert.equal(model.rooms.length,1);assert.ok(report.warnings.some(x=>x.includes('weitere Etage')));
 assert.equal(JSON.stringify(model).includes('private-floor'),false);assert.equal(JSON.stringify(model).includes('private-room'),false);
});
test('malformed, duplicate, overlapping or unsafe room geometry rejected before a project is returned',()=>{
 for(const bad of [{format:'other'}, {...fixture(),version:2}, fixture(floor({rooms:[]})), fixture(floor({rooms:[room('a'),room('a')]})),fixture(floor({rooms:[room('a'),room('b')]})),fixture(floor({rooms:[room('a',[[0,0],[4,3],[4,0],[0,3]])]})),fixture(floor({rooms:[{...room(),wall_thickness:[.1]}]})),fixture(floor({rooms:[{...room(),ceiling_height:'2.5'}]}))]){
  assert.throws(()=>read(bad));
 }
 const raw=fixture();raw.building.settings=JSON.parse('{"__proto__":{}}');assert.throws(()=>read(raw),/Projektschlüssel/);
 assert.throws(()=>read(fixture(floor({rooms:[room('a',[[0,0],[.001,0],[4,0],[4,3],[0,3]])]}))),/Kontur/);
 const tooMany=floor({rooms:Array.from({length:101},(_,i)=>room('room-'+i))});assert.throws(()=>listNeonFloors(fixture(tooMany)),/Raumliste/);
});
test('overhang, unsupported, missing and conflicting openings are transparent; minor glass-wall rendering preserves original width',()=>{
 const source=fixture(floor({openings:[
  opening('glass',{width:4.15,offset:2,style:'glass_wall'}),
  opening('outside',{offset:4,width:.8,type:'window'}),
  opening('tall',{height:3,sill:0}),
  opening('unsupported',{type:'other'}),
  opening('missing',{room_id:'not-a-room'}),
  opening('overlap',{width:1,offset:2}),
 ],furniture:[]}));
 const {model,report}=read(source);assert.equal(report.counts.openings,1);assert.equal(report.counts.skipped,5);
 assert.equal(model.components[0].width,4);assert.equal(model.components[0].sourceWidth,4.15);assert.equal(model.components[0].offset,0);
 assert.ok(report.warnings.some(x=>x.includes('ursprüngliches Maß erhalten')));
 assert.ok(report.warnings.some(x=>x.includes('überlappt')));
});
test('radiator geometry not guessed: unconfirmed montage height, off-wall / angled / malformed excluded; additional objects reported',()=>{
 const source=fixture(floor({openings:[],furniture:[
  radiator('valid',{mount_y:null}),radiator('outside',{x:5}),radiator('off-wall',{z:1.5}),radiator('angled',{rotation:45}),radiator('scale',{scale:'broken'}),radiator('tilt',{tilt:'broken'}),{id:'furn',type:'chair',x:1,z:1}
 ],outdoor:[{type:'balcony',id:'outside-a'}],placements:[{type:'device'}]}));
 const {model,report}=read(source);assert.equal(report.counts.radiators,1);assert.equal(report.counts.skipped,8);
 assert.equal(model.components[0].sill,0);assert.equal(model.components[0].confirmed,false);
 assert.ok(report.warnings.some(x=>x.includes('Montagehöhe')));
 assert.ok(report.warnings.some(x=>x.includes('Außenbereich')));
});
test('radiator depth uses the same range as native geometry; explicit out-of-range import is reported, not drawn as a default',()=>{
 for(const [d,accepted] of [[.105,true],[2,true],[2.5,false],[0,false],[null,false],['.13',false]]){
  const source=fixture(floor({openings:[],furniture:[radiator('depth',{d})]})),original=JSON.stringify(source),{model,report}=read(source);
  assert.equal(JSON.stringify(source),original);
  assert.equal(report.counts.radiators,Number(accepted));assert.equal(report.counts.skipped,Number(!accepted));
  const persisted=JSON.parse(JSON.stringify(model));validate(persisted);
  if(accepted){assert.equal(persisted.components[0].visualDepth,d);assert.equal(Core.radiatorFootprint(persisted.components[0]).depth,d);}
  else {assert.equal(persisted.components.length,0);const issue=persisted.geometryImportIssues.find(i=>i.severity==='error');assert.match(issue.message,/Bautiefe.*nicht übernommen/);if(typeof d==='number')assert.ok(issue.message.includes(d+' m'));assert.equal(issue.room,persisted.rooms[0].id);}
 }
});
test('missing wall dimensions and varying wall heights reported without invented source values',()=>{
 const r={...room(),ceiling_height:null,wall_thickness:null,wall_heights:[2,2.5,2.5,2.5]};
 const {model,report}=read(fixture(floor({rooms:[r],openings:[],furniture:[]})));
 assert.equal(model.rooms[0].h,2.5);assert.equal(Object.hasOwn(model.rooms[0].walls.p0,'thickness'),false);
 assert.ok(report.warnings.some(x=>x.includes('Etagenhöhe')));
 assert.ok(report.warnings.some(x=>x.includes('Wandstärke')));
 assert.ok(report.warnings.some(x=>x.includes('abweichende Wandhöhe')));
});

test('oversized report remains bounded without losing totals',()=>{
 const many=Array.from({length:250},(_,i)=>opening('unsupported-'+i,{type:'other'}));
 const {model,report}=read(fixture(floor({openings:many,furniture:[]})));
 assert.equal(model.geometryImportNotes.length,200);assert.equal(report.counts.skipped,250);
 assert.match(model.geometryImportNotes.at(-1),/weitere Hinweise/);assert.equal(report.warnings.length,252);
 assert.equal(validate(model),model);
});

test('bounded historical report preserves omitted open conflicts separately from omitted information',()=>{
 const make=(count,props)=>read(fixture(floor({openings:Array.from({length:count},(_,i)=>opening('skipped-'+i,props)),furniture:[]})));
 const {model,report}=make(205,{edge:999});
 assert.equal(report.counts.skipped,205);assert.equal(report.issues.length,207);assert.equal(report.vollstaendigePruefpunkte.length,207);
 const persisted=JSON.parse(JSON.stringify(model));validate(persisted);assert.equal(persisted.geometryImportIssues.length,200);
 const summary=persisted.geometryImportIssues.at(-1);assert.equal(summary.id,'import-issue-summary');assert.equal(summary.severity,'error');
 assert.match(summary.message,/6 Konflikte, 0 Warnungen, 2 Informationen.*6 offene Prüfpunkte/);
 assert.equal(offeneImportPruefpunkte(persisted,Core).length,200);
 // Resolving all individually documented issues must not silently resolve the omitted six.
 for(const issue of persisted.geometryImportIssues.slice(0,-1)){issue.severity='info';issue.message='Geprüft: '+issue.message;}
 const restored=JSON.parse(JSON.stringify(persisted));validate(restored);assert.deepEqual(offeneImportPruefpunkte(restored,Core),[summary]);
 const warnings=make(205,{type:'other'}).model.geometryImportIssues.at(-1);
 assert.equal(warnings.severity,'warning');assert.match(warnings.message,/0 Konflikte, 6 Warnungen, 2 Informationen.*6 offene Prüfpunkte/);
 const info=make(199,{edge:999}).model.geometryImportIssues.at(-1);
 assert.equal(info.severity,'info');assert.match(info.message,/0 Konflikte, 0 Warnungen, 2 Informationen.*Keine zusätzlichen offenen Prüfpunkte/);
 const large=read(fixture(floor({openings:Array.from({length:800},(_,i)=>opening('skipped-'+i,{edge:999})),furniture:Array.from({length:300},(_,i)=>radiator('invalid-'+i,{d:2.5}))})));
 assert.equal(large.report.issues.length,1000);assert.equal(large.report.vollstaendigePruefpunkte.length,1102);
 assert.equal(large.report.issues.at(-1).severity,'error');
 assert.match(large.report.issues.at(-1).message,/101 Konflikte, 0 Warnungen, 2 Informationen/);
});
import {resolveImportIssue,validateImportIssues} from '../studio/model.mjs';
import {importIssueHighlights,importIssueForSurface} from '../studio/scene.mjs';
test('import issues point to actual surfaces or a room only, never a fictional skipped component',()=>{
 const source=fixture(floor({openings:[opening('glass',{width:4.15,offset:2,style:'glass_wall'}),opening('conflict',{offset:4,width:1}),opening('missing',{room_id:'not-a-room'}),opening('overlap',{width:1,offset:2})],furniture:[radiator('unknown',{mount_y:null})]}));
 const {model,report}=read(source);
 assert.equal(model.components.length,2);
 const glass=model.geometryImportIssues.find(x=>x.component==='neon-opening-1'),rad=model.geometryImportIssues.find(x=>x.component==='neon-radiator-1'),conflict=model.geometryImportIssues.find(x=>x.severity==='error'&&x.room);
 assert.equal(glass.severity,'warning');assert.equal(rad.severity,'warning');assert.equal(conflict.component,undefined);assert.equal(conflict.wall,undefined);
 assert.ok(report.issues.some(x=>x.severity==='error'&&!x.room));
 const target=resolveImportIssue(model,glass,Core);assert.equal(target.kind,'component');assert.equal(target.component,'neon-opening-1');
 close(target.position[0],2);close(target.position[1],0);close(target.position[2],1.55);
 const roomTarget=resolveImportIssue(model,conflict,Core);assert.equal(roomTarget.kind,'room');assert.equal(roomTarget.component,undefined);
 const highlights=importIssueHighlights(model,Core,glass.id),roomHighlight=highlights.find(x=>x.kind==='room');
 assert.equal(highlights[0].component,glass.component);assert.equal(highlights[0].selected,true);assert.equal(highlights[0].color,'#ffd16a');assert.equal(roomHighlight.severity,'error');assert.equal(roomHighlight.color,'#ffd16a');assert.equal(roomHighlight.count,2);
 assert.equal(importIssueForSurface({attrs:'data-room="neon-room-1" data-comp="neon-opening-1" data-wall="p0"'},highlights).id,glass.id);
 assert.equal(importIssueForSurface({attrs:'data-room="neon-room-1" data-comp="missing" data-wall="p0"'},highlights),null);
 assert.equal(importIssueForSurface({attrs:'data-room="neon-room-1" data-wall="p0"'},highlights),null);
 const stale={...model,components:model.components.filter(c=>c.id!==glass.component)};
 assert.equal(resolveImportIssue(stale,glass,Core).stale,true);
 assert.equal(resolveImportIssue(stale,glass,Core).kind,'room');
 assert.equal(resolveImportIssue({...model,rooms:[]},glass,Core),null);
 assert.doesNotThrow(()=>validateImportIssues(stale)); // editing may remove old components; keep historical report.
});
test('wall issues resolve exact existing walls, reject unsafe, oversized or malformed historical references',()=>{
 const r={...room(),wall_thickness:[null,.135,.135,.135]};
 const {model}=read(fixture(floor({rooms:[r],openings:[],furniture:[]})));
 const issue=model.geometryImportIssues.find(x=>x.wall);assert.ok(issue);assert.equal(issue.wall,'p0');
 const t=resolveImportIssue(model,issue,Core);assert.equal(t.kind,'wall');assert.deepEqual([...t.position],[2,0,1.25]);
 const highlights=importIssueHighlights(model,Core);assert.equal(importIssueForSurface({attrs:'data-room="neon-room-1" data-wall="p0"'},highlights).wall,'p0');
 assert.equal(importIssueForSurface({attrs:'data-room="neon-room-1" data-wall="p0" data-comp="unrelated"'},highlights),null);
 for(const invalid of [{...issue,component:'x'},{...issue,room:undefined},{...issue,id:'__proto__'},{...issue,severity:'wrong'},{...issue,message:'x'.repeat(401)},{...issue,position:[1,2,3]}])assert.throws(()=>validateImportIssues({...model,geometryImportIssues:[invalid]}),/Importproblem/);
 assert.throws(()=>validateImportIssues({...model,geometryImportIssues:[issue,issue]}),/Importproblem/);
 assert.throws(()=>validateImportIssues({...model,geometryImportIssues:Array(201).fill(issue)}),/Importproblem/);
 assert.doesNotThrow(()=>validateImportIssues({...model,geometryImportIssues:undefined}));
});
import {importPruefstatus,offeneImportPruefpunkte,describeImportIssue,importPruefUebersicht} from '../studio/model.mjs';
test('current confirmed radiator mounting resolves only the exact historical missing-height issue',()=>{
 const {model}=read(fixture(floor({furniture:[radiator('unknown',{mount_y:null})]})));
 const c=model.components.find(x=>x.type==='radiator'),issue=model.geometryImportIssues.find(x=>x.component===c.id&&x.message.includes('Montagehöhe fehlt'));
 assert.equal(importPruefstatus(model,issue,Core).offen,true);assert.match(describeImportIssue(model,issue,Core).action,/Miss/);
 c.sill=.2;assert.equal(importPruefstatus(model,issue,Core).offen,true);assert.match(describeImportIssue(model,issue,Core).message,/eingetragen/);assert.match(describeImportIssue(model,issue,Core).action,/bestätig/i);
 c.confirmed=true;const original=JSON.stringify(issue);assert.equal(importPruefstatus(model,issue,Core).offen,false);assert.ok(!offeneImportPruefpunkte(model,Core).some(x=>x.id===issue.id));assert.ok(!importIssueHighlights(model,Core).some(x=>x.id===issue.id));assert.equal(JSON.stringify(issue),original,'archive remains intact');
 c.sill=0;assert.equal(importPruefstatus(model,issue,Core).offen,false,'explicitly confirmed floor mounting can be valid');c.sill=99;assert.equal(importPruefstatus(model,issue,Core).offen,true,'invalid dimension cannot resolve a warning');
 c.sill=.2;c.confirmed=false;assert.equal(importPruefstatus(model,issue,Core).offen,true,'later edit reopens');assert.equal(importPruefstatus(model,{...issue,message:'Montagehöhe prüfen'},Core).offen,true,'unrecognized warning never auto-resolves');
});

test('one import projection serves review lists, descriptions and highlights without repeated geometry or stale results',()=>{
 const {model}=read(fixture(floor({furniture:[radiator('unknown',{mount_y:null})]})));
 const c=model.components.find(x=>x.type==='radiator'),issue=model.geometryImportIssues.find(x=>x.component===c.id&&x.message.includes('Montagehöhe fehlt'));
 const issues=Array.from({length:15},(_,i)=>({...issue,id:'neutral-'+i}));model.geometryImportIssues=issues;c.sill=.18;
 let calls=0;const zaehler={...Core,geometry:r=>{calls++;return Core.geometry(r);}};const vor=JSON.stringify(model);
 const einzeln=issues.map(i=>({issue:i,befund:importPruefstatus(model,i,zaehler),target:resolveImportIssue(model,i,zaehler),details:describeImportIssue(model,i,zaehler)}));const vorher=calls;calls=0;
 const projection=importPruefUebersicht(model,zaehler);assert.deepEqual(projection.alle,einzeln);assert.equal(calls,1);assert.equal(vorher,45);assert.equal(projection.ziele.length,15);
 const highlights=importIssueHighlights(model,zaehler,issues[1].id,projection);assert.equal(calls,1);assert.equal(highlights.length,1);assert.equal(highlights[0].count,15);assert.equal(highlights[0].id,issues[1].id);assert.equal(JSON.stringify(model),vor);
 c.confirmed=true;calls=0;assert.equal(importPruefUebersicht(model,zaehler).offene.length,0);assert.equal(calls,1);
 console.log('Import projection: geometry calls',vorher,'-> 1, same 15 report rows and marker; new reads reflect edits.');
});
