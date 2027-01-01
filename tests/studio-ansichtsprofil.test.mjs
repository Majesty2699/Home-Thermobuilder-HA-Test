import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ansichtsAckGueltig,validiereThermostatlinks,validiereThermostatpfad,ansichtsfeldValidieren,sichereHimmelsgroessen,validiereHimmelsgroessen,validiereStudioAnzeige,sichereStudioAnzeige,standardStudioAnzeige,lokaleStudioAnzeige,studioAnzeigeAusQuelle,studioAnzeigeSchluessel,ansichtsFelder} from '../studio/model/shared/ansichtsprofil.mjs';
import {raumEreignisse,raumAktuelleHinweise} from '../studio/view/shared/raum-info.mjs';
const core=Function(fs.readFileSync('core.js','utf8')+';return Core')();
const modell=core.initial(),raum=modell.rooms[0].id;
const links={ [raum]:'/lovelace/room' };
assert.deepEqual(validiereThermostatlinks(links,modell),links);
for(const pfad of ['//example.invalid/view','https://example.invalid/view','/developer-tools/states','/lovelace/../settings','/lovelace/%2fview','/lovelace/room?next=abc','javascript:alert(1)','/lovelace/room#anchor','/lovelace/room\n'])assert.throws(()=>validiereThermostatpfad(pfad));
assert.throws(()=>validiereThermostatlinks({foreign:'/lovelace/room'},modell));
const skala=ansichtsfeldValidieren('temperatureScale',{untereGrenze:16,obereGrenze:25,kalt:'#AABBCC',normal:'#abcdef',warm:'#FF9900',modus:'verlauf'});
const erwartet={requestId:'neutral',profilRevision:2,feld:'temperatureScale',wert:skala};
const antwort={requestId:'neutral',model_revision:7,revision:3,camera:core.startPerspektiveStandard,temperatureScale:skala,thermostatLinks:links};
assert.ok(ansichtsAckGueltig(antwort,erwartet,{core,modell,revision:7}));
for(const falsch of [{...antwort,revision:4},{...antwort,model_revision:6},{...antwort,requestId:'other'},{...antwort,temperatureScale:{...skala,warm:'#123456'}}])assert.equal(ansichtsAckGueltig(falsch,erwartet,{core,modell,revision:7}),false);
assert.ok(ansichtsAckGueltig({...antwort,revision:2,unchanged:true},erwartet,{core,modell,revision:7}));
const zeit=1700000000000;
const events=[{id:'one',room:raum,at:zeit-1,label:'Fenster geöffnet',severity:'warning',kontakt:{status:'valid',open:true}},{id:'two',room:'foreign',at:zeit-3,label:'Fremdes Ereignis',severity:'error'},{id:'three',room:raum,at:zeit+1,label:'Zukunft',severity:'error'},{id:'four',room:raum,at:zeit-2,label:'Gerät offline',severity:'error'}];
assert.deepEqual(raumEreignisse({raum,ereignisse:events,zeit}).map(e=>[e.id,e.art]),[['one','Öffnung'],['four','Störung']]);
const fenster=modell.components.find(c=>c.type==='window');
let snapshot={live:{status:{rooms:{[raum]:{temps:{status:'invalid',pruefgrund:'verbindung'},humidity:{status:'unbound'},targets:{status:'pending'},thermostats:{status:'invalid',pruefgrund:'daten'}}}},components:{[fenster.id]:{status:'valid',open:true}}}};
assert.deepEqual(raumAktuelleHinweise(modell,raum,snapshot).map(e=>e.art),['Störung','Hinweis','Öffnung']);
snapshot={live:{status:{rooms:{[raum]:{temps:{status:'unbound'},humidity:{status:'pending'}}}},components:{[fenster.id]:{status:'unbound'}}}};
assert.deepEqual(raumAktuelleHinweise(modell,raum,snapshot),[]);
assert.deepEqual(raumAktuelleHinweise(modell,raum,null),[]);
snapshot.devices=[{id:'one',room:raum,state:'unavailable',label:'Licht'},{id:'two',room:raum,state:'unknown',label:'Weiteres Gerät'},{id:'three',room:'foreign',state:'offline',label:'Anderer Raum'}];assert.deepEqual(raumAktuelleHinweise(modell,raum,snapshot).map(e=>e.label),['Licht · nicht verfügbar']);
console.log('PASS isolated view ACK, strict local links, room-only historical events, actual open/offline status, optional sensors never offline.');

const symbole=validiereHimmelsgroessen({sonne:250,mond:50});assert.deepEqual(symbole,{sonne:250,mond:50});
for(const ungueltig of [{sonne:0,mond:100},{sonne:100,mond:251},{sonne:50.5,mond:100},{sonne:true,mond:50},{sonne:100},{sonne:100,mond:50,extra:1}]){
 assert.throws(()=>validiereHimmelsgroessen(ungueltig));assert.deepEqual(sichereHimmelsgroessen(ungueltig),{sonne:100,mond:100});
}
const symbolErwartet={requestId:'neutral',profilRevision:2,feld:'skyIconSizes',wert:symbole};
assert.ok(ansichtsAckGueltig({...antwort,skyIconSizes:symbole},symbolErwartet,{core,modell,revision:7}));
assert.equal(ansichtsAckGueltig({...antwort,skyIconSizes:{sonne:50,mond:250}},symbolErwartet,{core,modell,revision:7}),false);
console.log('PASS independent bounded sky icon sizes, rejection and exact revision ACK');

const studioAnzeige={...standardStudioAnzeige,theme:'tageslauf',overlay:'humidity',presentation:false,skyPaths:false,importMarkers:true,railing:'1.2'};assert.deepEqual(validiereStudioAnzeige(studioAnzeige),studioAnzeige);
assert.ok(ansichtsFelder.includes('studioDisplay'));
for(const bad of [{...studioAnzeige,overlay:'foreign'},{...studioAnzeige,presentation:0},{...studioAnzeige,railing:1.2},{...studioAnzeige,temperatureScale:{}},{...studioAnzeige,theme:'other'},{theme:'neon'}])assert.throws(()=>validiereStudioAnzeige(bad));
const old={'thermobuilder-studio-ansicht-v1':'evening','thermobuilder-praesentation-v1':'aus','thermobuilder-himmelsbahn-v1':'aus'};const speicher={getItem:k=>old[k]??null};assert.deepEqual(lokaleStudioAnzeige(speicher),{...standardStudioAnzeige,theme:'evening',presentation:false,skyPaths:false});old[studioAnzeigeSchluessel]=JSON.stringify(studioAnzeige);assert.deepEqual(lokaleStudioAnzeige(speicher),studioAnzeige);
const anzeigeErwartet={requestId:'neutral',profilRevision:2,feld:'studioDisplay',wert:studioAnzeige};assert.ok(ansichtsAckGueltig({...antwort,studioDisplay:studioAnzeige},anzeigeErwartet,{core,modell,revision:7}));assert.equal(ansichtsAckGueltig({...antwort,studioDisplay:{...studioAnzeige,overlay:'temperature'}},anzeigeErwartet,{core,modell,revision:7}),false);
console.log('PASS explicit studio preferences, legacy migration, exact ACK and strict independent field validation');

const fremderBrowser={getItem(){throw Error('HA darf nicht den Browser befragen');}};
assert.deepEqual(studioAnzeigeAusQuelle(true,null,fremderBrowser),standardStudioAnzeige);
assert.deepEqual(studioAnzeigeAusQuelle(true,{revision:0,camera:null},speicher),standardStudioAnzeige);
assert.deepEqual(studioAnzeigeAusQuelle(true,{revision:2,studioDisplay:studioAnzeige},fremderBrowser),studioAnzeige);
assert.deepEqual(studioAnzeigeAusQuelle(true,{revision:0},fremderBrowser),standardStudioAnzeige,'project switch without profile resets defaults');
assert.deepEqual(studioAnzeigeAusQuelle(false,null,speicher),studioAnzeige,'standalone still restores local preferences');
console.log('PASS HA project-scoped display preferences: empty profile resets and local storage never becomes HA default.');

const {wallOpacity,doorOpacity,...alteAnzeige}=studioAnzeige;
assert.deepEqual(sichereStudioAnzeige(alteAnzeige),studioAnzeige,'old six fields retained, new defaults added');assert.throws(()=>validiereStudioAnzeige(alteAnzeige),'new saves require explicit opacity fields');
const deckkraftAnzeige={...studioAnzeige,wallOpacity:10,doorOpacity:80};assert.deepEqual(validiereStudioAnzeige(deckkraftAnzeige),deckkraftAnzeige);
for(const schlecht of [{...deckkraftAnzeige,wallOpacity:0},{...deckkraftAnzeige,doorOpacity:110},{...deckkraftAnzeige,doorOpacity:35},{...deckkraftAnzeige,wallOpacity:'20'},{...deckkraftAnzeige,wallOpacity:true}])assert.throws(()=>validiereStudioAnzeige(schlecht));
console.log('PASS independent bounded wall/door opacity and exact legacy migration');
const umgebung={version:1,typ:'hochhaus',geschosse:5,eigenesGeschoss:4,geschossHoehe:3.1,umgebung:[{id:'neutral-tree',art:'baum',x:3,y:-5,breite:2,tiefe:2,hoehe:4,winkel:0}]};
const kontext=ansichtsfeldValidieren('buildingContext',{modus:'hochhaus',umgebung});
assert.deepEqual(kontext,{modus:'hochhaus',umgebung});assert.equal(ansichtsFelder.includes('buildingContext'),true);
const kontextErwartet={requestId:'neutral',profilRevision:2,feld:'buildingContext',wert:kontext};
assert.ok(ansichtsAckGueltig({...antwort,buildingContext:kontext},kontextErwartet,{core,modell,revision:7}));
assert.equal(ansichtsAckGueltig({...antwort,buildingContext:{modus:'aus',umgebung}},kontextErwartet,{core,modell,revision:7}),false);
assert.deepEqual(ansichtsfeldValidieren('buildingContext',{modus:'aus',umgebung}),{modus:'aus',umgebung},'hidden retained');
for(const invalid of [{modus:'hochhaus',umgebung:null},{modus:'mehrfamilienhaus',umgebung},{modus:'aus',umgebung:{...umgebung,eigenesGeschoss:5}},{modus:'aus',umgebung:{...umgebung,umgebung:[{...umgebung.umgebung[0],x:501}]}},{modus:'aus',umgebung:{...umgebung,extra:'discard'}},{modus:'aus',umgebung:{...umgebung,umgebung:[{...umgebung.umgebung[0],extra:'discard'}]}}])assert.throws(()=>ansichtsfeldValidieren('buildingContext',invalid));
console.log('PASS bounded project building context with strict ACK, retained hidden scene and validation; no model fields.');

// A revisioned HA profile owns every view field, not just studioDisplay.
const {haAnsichtsdaten}=await import('../studio/model/shared/ansichtsprofil.mjs');
const {standardTemperaturSkala}=await import('../studio/temperatur-farbskala.mjs');
const {sichereMesswertSkala}=await import('../studio/model/shared/messwert-farbskala.mjs');
const neutral={revision:null,camera:core.startPerspektiveStandard,temperatureScale:standardTemperaturSkala,humidityScale:sichereMesswertSkala('humidity'),co2Scale:sichereMesswertSkala('co2'),skyIconSizes:{sonne:100,mond:100},thermostatLinks:{},studioDisplay:standardStudioAnzeige};
const kamera={modus:'plan',winkel:80,neigung:60},profilAlle={revision:2,camera:kamera,temperatureScale:skala,humidityScale:{anker:[[25,'#123456'],[50,'#234567'],[80,'#345678']]},co2Scale:{anker:[[400,'#123456'],[800,'#234567'],[1300,'#345678'],[2300,'#456789']]},skyIconSizes:symbole,thermostatLinks:links,studioDisplay:studioAnzeige};
assert.deepEqual(haAnsichtsdaten(profilAlle,core,modell),profilAlle);
for(const profil of [null,undefined,{...profilAlle,revision:-1},{...profilAlle,revision:'2'},{...profilAlle,revision:1.5}])assert.deepEqual(haAnsichtsdaten(profil,core,modell),neutral);
assert.deepEqual(haAnsichtsdaten({revision:0},core,modell),{...neutral,revision:0});
assert.deepEqual(haAnsichtsdaten({...profilAlle,thermostatLinks:{foreign:'/lovelace/room'}},core,modell).thermostatLinks,{});
assert.deepEqual(core.startPerspektiveAusQuelle(true,null,fremderBrowser),core.startPerspektiveStandard);
assert.deepEqual(core.startPerspektiveAusQuelle(true,profilAlle,fremderBrowser),kamera);
assert.deepEqual(core.startPerspektiveAusQuelle(false,null,{getItem:()=>JSON.stringify(kamera)}),kamera);
console.log('PASS complete HA profile authority: every field uses valid revision or neutral default; isolated local camera remains available only standalone.');
