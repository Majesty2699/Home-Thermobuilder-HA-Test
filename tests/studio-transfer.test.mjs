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

import {exportiereZuordnungsprofil,importiereZuordnungsprofil,leseZuordnungsdatei,profilAufAndereStruktur,pruefeProfilUebernahme,profilVergleichen,profilAuswahlAnwenden} from '../studio/zuordnungsprofil-transfer.mjs';
test('private profile files are project-bound, bounded, exclude model and require an explicit conflict selection',async()=>{
 const modell={name:'Neutral',rooms:[{id:'one',rects:[[0,0,2,2]]}],components:[]},aktuellesProfil={energy:{houseW:'sensor.private_fixture'},customMeasurements:[]},anderesProfil={energy:{houseW:'sensor.neutral_temperature'},expectationMode:'optional'};
 const datei=await exportiereZuordnungsprofil(modell,anderesProfil);assert.equal(JSON.stringify(datei).includes('rects'),false);assert.equal(JSON.stringify(datei).includes('Neutral'),false);assert.deepEqual(await importiereZuordnungsprofil({...modell,rooms:[{id:'one',rects:[[0,0,3,3]]}]},datei),anderesProfil);await assert.rejects(importiereZuordnungsprofil({...modell,name:'Other'},datei));await assert.rejects(importiereZuordnungsprofil(modell,{...datei,bindings:JSON.parse('{"energy":{"__proto__":1}}')}));await assert.rejects(exportiereZuordnungsprofil(modell,{unknown:true}));
 const vorschau=profilVergleichen(aktuellesProfil,anderesProfil);assert.deepEqual(vorschau.map(zeile=>[zeile.key,zeile.konflikt]),[['energy',true],['expectationMode',false],['customMeasurements',true]]);assert.deepEqual(profilAuswahlAnwenden(aktuellesProfil,anderesProfil,[]),aktuellesProfil);assert.deepEqual(profilAuswahlAnwenden(aktuellesProfil,anderesProfil,['expectationMode']),{...aktuellesProfil,expectationMode:'optional'});assert.throws(()=>profilAuswahlAnwenden(aktuellesProfil,anderesProfil,['unknown']));assert.deepEqual(aktuellesProfil,{energy:{houseW:'sensor.private_fixture'},customMeasurements:[]});
});

test('cross-project profile mapping requires explicit matching rooms, components and leaves; preserves unrelated target data',async()=>{
 const quelle={name:'Neutral source',rooms:[{id:'alt',name:'Quellraum',h:2.5,rects:[[0,0,4,3]],sensor:'sensor.room'},{id:'weg',name:'Nicht übernehmen',h:2.5,rects:[[5,0,3,3]]}],components:[{id:'alt-hk',room:'alt',type:'radiator',name:'Heizkörper'},{id:'alt-fenster',room:'alt',type:'window',panes:[{leaf:{id:'alt-fluegel',role:'window',contactSensor:'binary_sensor.demo_window'}}]}]};
 const ziel={name:'Neutral target',rooms:[{id:'neu',name:'Zielraum',h:2.5,rects:[[0,0,3,3]],sensor:'sensor.room'},{id:'bestehend',name:'Unverändert',h:2.5,rects:[[5,0,2,2]]}],components:[{id:'neu-hk',room:'neu',type:'radiator'},{id:'neu-fenster',room:'neu',type:'window',panes:[{leaf:{id:'neu-fluegel',role:'window',contactSensor:'binary_sensor.demo_window'}}]}]};
 const profil={co2:{alt:'sensor.demo_air',weg:'sensor.out'},radiators:{'alt-hk':{climate:'climate.rad'}},devices:[{entity:'fan.demo',room:'alt',kind:'fan',label:'Neutral'}],markers:[{id:'objekt',room:'alt',kind:'light',label:'Lampe',entity:'light.light',positionCm:[100,100,120],consumer:''},{id:'ausserhalb',room:'alt',kind:'sensor',label:'Ausserhalb',entity:'sensor.temp',positionCm:[390,100,120],consumer:''}],customMeasurements:[{id:'rolle',scope:'component',object:'alt-hk',label:'Messung',entity:'sensor.demo_t',attribute:'',unit:'°C'}],measurementSources:{'room|alt|sensor':{entitaet:'sensor.room',attribut:'temperature',einheit:'°C'}},contactPolarities:{'component|alt-fenster|leaf:alt-fluegel':{entitaet:'binary_sensor.demo_window',invertiert:true}},expectationMode:'optional',expectedSensors:['profile|alt|co2','component|alt-fenster|leaf:alt-fluegel']};
 const aktuell={co2:{bestehend:'sensor.humidity'},expectationMode:'optional',expectedSensors:['room|bestehend|sensor']},original=JSON.stringify(ziel),datei=await exportiereZuordnungsprofil(quelle,profil);assert.equal(datei.version,2);assert.ok(!JSON.stringify(datei.struktur).includes('rects'));const fremd=await leseZuordnungsdatei(ziel,datei);assert.equal(fremd.fremd,true);assert.equal(fremd.struktur.raeume[0].name,'Quellraum');assert.deepEqual(profilAufAndereStruktur(ziel,aktuell,fremd,{}).profil,aktuell);
 const auswahl={raeume:{alt:'neu'},bauteile:{'alt-hk':'neu-hk','alt-fenster':'neu-fenster'},fluegel:{'alt-fenster|alt-fluegel':'neu-fluegel'}};const {profil:result,ausgelassen}=profilAufAndereStruktur(ziel,aktuell,fremd,auswahl);assert.equal(result.co2.neu,'sensor.demo_air');assert.equal(result.co2.bestehend,'sensor.humidity');assert.equal(result.radiators['neu-hk'].climate,'climate.rad');assert.equal(result.markers[0].room,'neu');assert.equal(result.markers.length,1);assert.equal(result.customMeasurements[0].object,'neu-hk');assert.equal(result.contactPolarities['component|neu-fenster|leaf:neu-fluegel'].invertiert,true);assert.ok(result.measurementSources['room|neu|sensor']);assert.ok(result.expectedSensors.includes('room|bestehend|sensor'));assert.ok(ausgelassen.some(row=>row.id==='ausserhalb'));assert.ok(ausgelassen.some(row=>row.id==='weg'));assert.equal(JSON.stringify(ziel),original);assert.deepEqual(aktuell,{co2:{bestehend:'sensor.humidity'},expectationMode:'optional',expectedSensors:['room|bestehend|sensor']});assert.doesNotThrow(()=>pruefeProfilUebernahme(ziel,result));
 assert.throws(()=>profilAufAndereStruktur(ziel,aktuell,fremd,{...auswahl,raeume:{alt:'neu',weg:'neu'}}),/doppelte/);assert.throws(()=>profilAufAndereStruktur(ziel,aktuell,fremd,{...auswahl,bauteile:{'alt-hk':'neu-fenster'}}),/Ungültige/);assert.throws(()=>profilAufAndereStruktur(ziel,aktuell,fremd,{...auswahl,fluegel:{'alt-fenster|alt-fluegel':'keiner'}}),/Flügel/);
 const altDatei={format:datei.format,version:1,projekt:datei.projekt,bindings:datei.bindings};const alterImport=await leseZuordnungsdatei(ziel,altDatei);assert.equal(alterImport.struktur.bauteile.length,0);assert.ok(alterImport.struktur.raeume.some(r=>r.id==='alt'));assert.deepEqual(await importiereZuordnungsprofil(quelle,altDatei),profil);
});

test('same-project partial transfer must retain coherent entity/attribute pairs and unrelated assignments',async()=>{
 const model={name:'Neutral',rooms:[{id:'one'}],components:[]},old={co2:{one:'sensor.co2'},measurementSources:{'profile|one|co2':{entitaet:'sensor.co2',attribut:'ppm',einheit:'ppm'}},energy:{houseW:'sensor.house'}};
 const incoming={co2:{one:'sensor.demo_air'},energy:{houseW:'sensor.grid'}},datei=await exportiereZuordnungsprofil(model,incoming),geprueft=await importiereZuordnungsprofil(model,datei);
 assert.throws(()=>pruefeProfilUebernahme(model,profilAuswahlAnwenden(old,geprueft,['co2'])),/Attribut-/);
 const coherent=pruefeProfilUebernahme(model,profilAuswahlAnwenden(old,geprueft,['co2','measurementSources']));
 assert.deepEqual(coherent,{co2:{one:'sensor.demo_air'},energy:{houseW:'sensor.house'}});
 assert.equal(old.measurementSources['profile|one|co2'].entitaet,'sensor.co2');
});

test('cross-project radiator transfer changes only supplied roles; deliberate empty value removes only that role',async()=>{
 const source={name:'Neutral source',rooms:[{id:'old'}],components:[{id:'old-hk',room:'old',type:'radiator'}]},target={name:'Neutral target',rooms:[{id:'one'}],components:[{id:'rad',room:'one',type:'radiator'},{id:'other',room:'one',type:'radiator'}]};
 const previous={radiators:{rad:{supply:'sensor.vent',return:'sensor.outside',flowRate:'sensor.solar'},other:{supply:'sensor.temp'}},measurementSources:{'radiator|rad|supply':{entitaet:'sensor.vent',attribut:'external_temperature',einheit:'°C'},'radiator|rad|return':{entitaet:'sensor.outside',attribut:'external_temperature',einheit:'°C'}}};
 const before=JSON.stringify(previous),wahl={raeume:{old:'one'},bauteile:{'old-hk':'rad'}};
 const uebertragen=async row=>profilAufAndereStruktur(target,previous,await leseZuordnungsdatei(target,await exportiereZuordnungsprofil(source,{radiators:{'old-hk':row}})),wahl);
 const {profil,ausgelassen}=await uebertragen({supply:'sensor.newtemp'});assert.deepEqual(ausgelassen,[]);
 assert.deepEqual(profil.radiators,{rad:{supply:'sensor.newtemp',return:'sensor.outside',flowRate:'sensor.solar'},other:{supply:'sensor.temp'}});
 assert.deepEqual(profil.measurementSources,{'radiator|rad|return':previous.measurementSources['radiator|rad|return']});
 assert.throws(()=>pruefeProfilUebernahme(target,profilAuswahlAnwenden(previous,profil,['radiators'])),/Attribut-/);
 assert.deepEqual(pruefeProfilUebernahme(target,profilAuswahlAnwenden(previous,profil,['radiators','measurementSources'])),profil);
 const geloescht=(await uebertragen({supply:null})).profil;assert.deepEqual(geloescht.radiators.rad,{return:'sensor.outside',flowRate:'sensor.solar'});
 assert.deepEqual(geloescht.radiators.other,previous.radiators.other);assert.deepEqual(geloescht.measurementSources,profil.measurementSources);
 const leer=(await uebertragen({})).profil;assert.deepEqual(leer,previous);
 await assert.rejects(uebertragen({supply:'switch.invalid'}),/unzulässige Entität/);assert.equal(JSON.stringify(previous),before);
});

test('cover placement file roundtrip distinguishes explicit unassignment from older absent field',async()=>{
 const Core={isSpecial:()=>false},model={rooms:[{id:'one',h:2.5,rects:[[0,0,4,3]]}],components:[{id:'win',room:'one',wall:'north',type:'window',offset:.2,width:1,sill:1,height:1.1}]};
 const marker={id:'marker-shade',room:'one',kind:'cover',label:'Neutral',positionCm:[100,100,210],entity:'cover.test',consumer:'',coverOpenings:['win']};
 const before=structuredClone(marker),ohne=structuredClone(marker);delete ohne.coverOpenings;
 const neu=await encodeMarkerLayout(model,[ohne],Core);
 assert.equal(neu.version,1);assert.equal(neu.markers[0].coverOpenings,null);
 const eingang=await decodeMarkerLayout(model,JSON.parse(JSON.stringify(neu)),Core);
 assert.deepEqual(mergeMarkerLayout([marker],eingang),[ohne]);assert.deepEqual(marker,before);
 assert.equal(eingang[0].coverOpenings,null);assert.equal(Object.hasOwn(mergeMarkerLayout([],eingang)[0],'coverOpenings'),false);
 const alt=structuredClone(neu);delete alt.markers[0].coverOpenings;
 assert.deepEqual(mergeMarkerLayout([marker],await decodeMarkerLayout(model,alt,Core)),[marker]);
 const mit=await decodeMarkerLayout(model,await encodeMarkerLayout(model,[marker],Core),Core);
 assert.deepEqual(mergeMarkerLayout([ohne],mit),[marker]);
});

test('private import rejects unsupported role domains and invalid group structure before the preview or draft, same and foreign projects, v1/v2',async()=>{
 const {model,cases}=JSON.parse(fs.readFileSync('tests/referenzfaelle/profil-domaenen.fixture','utf8')),target={...model,name:'Neutral target'},previous={co2:{one:'sensor.co2'}},vor=JSON.stringify(previous);
 for(const {bindings,ok,field} of cases){
  const v2=await exportiereZuordnungsprofil(model,bindings),v1={format:v2.format,version:1,projekt:v2.projekt,bindings};
  for(const datei of [v1,v2])for(const ziel of [model,target]){
   if(ok){const incoming=await leseZuordnungsdatei(ziel,datei);assert.deepEqual(incoming.bindings,bindings);}
   else await assert.rejects(leseZuordnungsdatei(ziel,datei),e=>e.message.includes(field));
  }
  if(ok){assert.deepEqual(pruefeProfilUebernahme(model,bindings),bindings);assert.deepEqual(profilAuswahlAnwenden({},bindings,Object.keys(bindings)),bindings);}
  else{
   assert.throws(()=>pruefeProfilUebernahme(model,bindings),e=>e.message.includes(field));
   assert.throws(()=>profilAuswahlAnwenden({},bindings,Object.keys(bindings)),e=>e.message.includes(field));
   assert.throws(()=>profilAufAndereStruktur(target,previous,{bindings,struktur:v2.struktur},{raeume:{one:'one'}}),e=>e.message.includes(field));
  }
  assert.equal(JSON.stringify(previous),vor);
 }
 const beide={energy:{houseW:'light.light'},devices:[{room:'one',kind:'light',entity:'switch.invalid'}]};
 await assert.rejects(leseZuordnungsdatei(model,await exportiereZuordnungsprofil(model,beide)),e=>e.message.includes('energy.houseW')&&e.message.includes('devices[0].entity'));
});
