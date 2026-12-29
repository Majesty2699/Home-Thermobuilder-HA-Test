import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const T=vm.runInThisContext(fs.readFileSync('studio/transfer.js','utf8')+'\nStudioTransfer');
const fixture=()=>{const cache=new Map([['thermoplan-project-v1','NEUTRAL ORIGINAL']]);return {getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k),cache};};
const validate=m=>{if(!m||typeof m.name!=='string')throw Error('invalid model');return m;};
test('draft slots do not overwrite original or each other; preview preserves exact model',()=>{const s=fixture(),m={name:'Neutral A',rooms:[{id:'one'}]},n={name:'Neutral B',rooms:[{id:'two'}]};const id=T.make(s,m,validate);assert.equal(T.make(s,m,validate),id);const next=T.make(s,n,validate);assert.notEqual(id,next);assert.deepEqual(T.load(s,id,validate),m);assert.deepEqual(T.load(s,next,validate),n);T.preview(s,m,validate,id);assert.deepEqual(T.loadPreview(s,validate),{model:m,draftId:id});T.remove(s,id);assert.equal(T.list(s).length,1);assert.deepEqual(T.load(s,next,validate),n);assert.equal(s.getItem('thermoplan-project-v1'),'NEUTRAL ORIGINAL');});
test('bounded slots, corrupt indexes, malicious keys and failed write protect existing data',()=>{const s=fixture();for(let i=0;i<4;i++)T.make(s,{name:'Draft '+i},validate);assert.throws(()=>T.make(s,{name:'Fifth'},validate),/vier/);assert.throws(()=>T.preview(s,JSON.parse('{"name":"bad","__proto__":{}}'),validate),/Projektschlüssel/);assert.equal(s.getItem('thermoplan-project-v1'),'NEUTRAL ORIGINAL');const fail=fixture();const orig=fail.setItem;fail.setItem=(k,v)=>{if(k.includes('index'))throw Error('quota');orig(k,v);};assert.throws(()=>T.make(fail,{name:'Draft'},validate),/quota/);assert.equal(fail.cache.size,1);});

test('import focus is one-use, bound to project geometry and editor scope; stale references do not select a different object',()=>{
 const s=fixture(),core={geometry:()=>({walls:[{id:'north'}]})},m={name:'Neutral',version:5,rooms:[{id:'one',h:2.5,rects:[[0,0,4,3]]}],components:[{id:'opening',room:'one',wall:'north',type:'window',width:1,height:1,offset:1,sill:1}],geometryImportIssues:[{id:'x',severity:'warning',room:'one',component:'opening',message:'Prüfen'},{id:'missing',severity:'error',room:'one',component:'missing',message:'Nicht übernommen'},{id:'wall',severity:'warning',room:'one',wall:'north',message:'Wand prüfen'},{id:'info',severity:'info',room:'one',message:'Info'}]};
 assert.equal(T.issueTarget(m,'info',core),null);assert.deepEqual(T.issueTarget(m,'missing',core),{kind:'room',room:'one',stale:true});
 assert.deepEqual(T.issueTarget(m,'wall',core),{kind:'wall',room:'one',wall:'north'});
 T.setIssueFocus(s,m,'x','ha',core);assert.deepEqual(T.takeIssueFocus(s,m,'ha',core),{kind:'component',room:'one',component:'opening',wall:'north'});assert.equal(T.takeIssueFocus(s,m,'ha',core),null);
 T.setIssueFocus(s,m,'x','ha',core);assert.equal(T.takeIssueFocus(s,m,'a'.repeat(32),core),null);
 T.setIssueFocus(s,m,'x','ha',core);const changed=structuredClone(m);changed.components[0].width=2;assert.equal(T.takeIssueFocus(s,changed,'ha',core),null);
 T.setIssueFocus(s,m,'wall','a'.repeat(32),core);assert.deepEqual(T.takeIssueFocus(s,m,'a'.repeat(32),core),{kind:'wall',room:'one',wall:'north'});
 assert.throws(()=>T.setIssueFocus(s,m,'info','ha',core),/Importbezug/);assert.equal(s.getItem('thermoplan-project-v1'),'NEUTRAL ORIGINAL');
});

test('explicit component focus is one-use and rejects changed geometry, wrong scope and absent target',()=>{
 const s=fixture(),core={geometry:()=>({walls:[{id:'north'}]})},m={name:'Neutral',version:5,rooms:[{id:'one',h:2.5,rects:[[0,0,4,3]]}],components:[{id:'heater',room:'one',wall:'north',type:'radiator',width:1,height:.6,offset:1,sill:.15}]};
 T.setComponentFocus(s,m,'heater','ha',core);
 assert.deepEqual(T.takeIssueFocus(s,m,'ha',core),{kind:'component',room:'one',component:'heater',wall:'north',source:'component'});
 assert.equal(T.takeIssueFocus(s,m,'ha',core),null);
 T.setComponentFocus(s,m,'heater','ha',core);assert.equal(T.takeIssueFocus(s,m,'a'.repeat(32),core),null);
 T.setComponentFocus(s,m,'heater','ha',core);const moved=structuredClone(m);moved.components[0].offset=1.1;assert.equal(T.takeIssueFocus(s,moved,'ha',core),null);
 T.setComponentFocus(s,m,'heater','a'.repeat(32),core);assert.equal(T.takeIssueFocus(s,m,'a'.repeat(32),core).component,'heater');
 assert.throws(()=>T.setComponentFocus(s,m,'missing','ha',core),/Bauteil/);
 assert.equal(s.getItem('thermoplan-project-v1'),'NEUTRAL ORIGINAL');
});

import {encodeMarkerLayout,decodeMarkerLayout,mergeMarkerLayout} from '../studio/model.mjs';
test('device layout transfers geometry only, validates exact plan, and preserves HA bindings on merge',async()=>{
 const Core={isSpecial:()=>false},model={rooms:[{id:'one',h:2.5,rects:[[0,0,3,2],[0,2,1,1]]}],components:[]};
 const marker={id:'marker-neutral',room:'one',kind:'light',label:'Leuchte',positionCm:[100,100,200],entity:'light.light',consumer:'private-ref',reading:'secret'};
 const file=await encodeMarkerLayout(model,[marker],Core);
 assert.deepEqual(Object.keys(file.markers[0]).sort(),['id','kind','label','positionCm','room']);
 const incoming=await decodeMarkerLayout(model,file,Core);assert.equal(incoming[0].entity,'');assert.equal(incoming[0].consumer,'');
 assert.equal(mergeMarkerLayout([marker],incoming)[0].entity,'light.light');
 assert.throws(()=>mergeMarkerLayout([marker],[{...incoming[0],kind:'fan'}]),/bereits/);
 await assert.rejects(decodeMarkerLayout({...model,rooms:[{...model.rooms[0],h:3}]},file,Core),/passt nicht/);
 await assert.rejects(decodeMarkerLayout(model,{...file,markers:[{...file.markers[0],entity:'light.light'}]},Core),/Positionsdaten/);
 await assert.rejects(encodeMarkerLayout(model,[{...marker,positionCm:[200,250,100]}],Core),/Raumposition/);
 await assert.rejects(encodeMarkerLayout(model,[marker,marker],Core),/ID/);
});

test('geometry-only cover groups are transferable and duplicate targets rejected',async()=>{
 const Core={isSpecial:()=>false},model={rooms:[{id:'one',h:2.5,rects:[[0,0,4,3]]}],components:[{id:'win',room:'one',wall:'north',type:'window',offset:.2,width:1,sill:1,height:1.1,groupId:'g'},{id:'door',room:'one',wall:'north',type:'balcony',offset:1.2,width:1,sill:0,height:2.1,groupId:'g'}]};
 const marker={id:'marker-shade',room:'one',kind:'cover',label:'Neutral',positionCm:[100,100,210],entity:'cover.test',coverOpenings:['win','door']};
 const file=await encodeMarkerLayout(model,[marker],Core);assert.deepEqual(file.markers[0].coverOpenings,['win','door']);assert.equal(file.markers[0].entity,undefined);
 const decoded=await decodeMarkerLayout(model,file,Core);assert.equal(decoded[0].entity,'');assert.deepEqual(decoded[0].coverOpenings,marker.coverOpenings);
 await assert.rejects(encodeMarkerLayout(model,[marker,{...marker,id:'marker-duplicate',coverOpenings:['win']}],Core),/Rollladen/);
 await assert.rejects(encodeMarkerLayout({...model,components:[model.components[0],{...model.components[1],height:2.5}]},[marker],Core),/Rollladen/);
});

import {exportiereZuordnungsprofil,importiereZuordnungsprofil,profilVergleichen,profilAuswahlAnwenden} from '../studio/zuordnungsprofil-transfer.mjs';
test('private profile files are project-bound, bounded, exclude model and require an explicit conflict selection',async()=>{
 const modell={name:'Neutral',rooms:[{id:'one',rects:[[0,0,2,2]]}],components:[]},aktuellesProfil={energy:{houseW:'sensor.private_fixture'},customMeasurements:[]},anderesProfil={energy:{houseW:'sensor.neutral_temperature'},expectationMode:'optional'};
 const datei=await exportiereZuordnungsprofil(modell,anderesProfil);assert.equal(JSON.stringify(datei).includes('rects'),false);assert.equal(JSON.stringify(datei).includes('Neutral'),false);assert.deepEqual(await importiereZuordnungsprofil({...modell,rooms:[{id:'one',rects:[[0,0,3,3]]}]},datei),anderesProfil);await assert.rejects(importiereZuordnungsprofil({...modell,name:'Other'},datei));await assert.rejects(importiereZuordnungsprofil(modell,{...datei,bindings:JSON.parse('{"energy":{"__proto__":1}}')}));await assert.rejects(exportiereZuordnungsprofil(modell,{unknown:true}));
 const vorschau=profilVergleichen(aktuellesProfil,anderesProfil);assert.deepEqual(vorschau.map(zeile=>[zeile.key,zeile.konflikt]),[['energy',true],['expectationMode',false],['customMeasurements',true]]);assert.deepEqual(profilAuswahlAnwenden(aktuellesProfil,anderesProfil,[]),aktuellesProfil);assert.deepEqual(profilAuswahlAnwenden(aktuellesProfil,anderesProfil,['expectationMode']),{...aktuellesProfil,expectationMode:'optional'});assert.throws(()=>profilAuswahlAnwenden(aktuellesProfil,anderesProfil,['unknown']));assert.deepEqual(aktuellesProfil,{energy:{houseW:'sensor.private_fixture'},customMeasurements:[]});
});
