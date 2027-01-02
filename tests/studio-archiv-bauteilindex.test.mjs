import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {historyForModel} from '../studio/model.mjs';
import {normalizeHistory} from '../studio/timeline.mjs';

const ende=Date.UTC(2026,0,1,12),raum={id:'raum',h:2.5,rects:[[0,0,4,3]]};
const archiv=(frames)=>normalizeHistory({version:1,source:'history',frames},{now:ende});

test('Archivprüfung indiziert 50 Heizkörper für 289 Zeitaufnahmen einmal; Messwerte und Quellen bytegleich',()=>{
 const heizkoerper=Array.from({length:50},(_,i)=>({id:'hk-'+i,room:raum.id,type:'radiator'}));
 const radiators=Object.fromEntries(heizkoerper.map((c,i)=>[c.id,{supply:{status:'valid',value:40+i/10}}]));
 const radiatorSources=Object.fromEntries(heizkoerper.map(c=>[c.id,{supply:{entity:'sensor.temp',attribute:'',unit:'°C'}}]));
 const verlauf=archiv(Array.from({length:289},(_,i)=>({at:ende-(288-i)*300000,radiators,radiatorSources})));
 assert.equal(verlauf.frames.length,289);
 const original=JSON.stringify(verlauf);
 let idZugriffe=0,suchen=0;
 for(const bauteil of heizkoerper){const id=bauteil.id;Object.defineProperty(bauteil,'id',{enumerable:true,get(){idZugriffe++;return id;}});}
 for(const methode of ['some','find'])Object.defineProperty(heizkoerper,methode,{value(...args){suchen++;return Array.prototype[methode].apply(this,args);}});
 const modell={rooms:[raum],components:heizkoerper};
 const ergebnis=historyForModel(verlauf,modell),ausgabe=JSON.stringify(ergebnis);
 assert.equal(ergebnis,verlauf,'unverändertes Archiv bleibt identisch');
 assert.equal(ausgabe,original);
 console.log('Archivprüfung 289×50:',{suchen,idZugriffe,bytes:Buffer.byteLength(ausgabe),sha256:createHash('sha256').update(ausgabe).digest('hex')});
 // Exact operation count independent of CPU/timing.
 assert.equal(suchen,0);
 assert.equal(idZugriffe,50);
 // A second call after the model changes must not reuse an old index.
 modell.components[0].type='window';
 assert.throws(()=>historyForModel(verlauf,modell),/fremde Heizkörper/);
 modell.components[0].type='radiator';
 assert.equal(historyForModel(verlauf,modell),verlauf);
});

test('Archivprüfung behält Typ, Raumzugehörigkeit, Flügel, Rollladen-Geometrie und Positionsprüfung bei',()=>{
 const fenster={id:'fenster',room:'raum',type:'window',wall:'p0',sill:1,height:1.1,width:1,offset:.2,groupId:'g',panes:[{leaf:{id:'fluegel'}}]};
 const tuer={id:'tuer',room:'raum',type:'balcony',wall:'p0',sill:0,height:2.1,width:1,offset:1.2,groupId:'g'};
 const luefter={id:'luefter',room:'raum',type:'ventilation'};
 const heizkoerper={id:'hk',room:'raum',type:'radiator'};
 const modell={rooms:[raum,{...raum,id:'anderer-raum'}],components:[heizkoerper,fenster,tuer,luefter]};
 const rollo={id:'rollo',room:'raum',kind:'cover',label:'Neutral',positionCm:[100,100,210],status:'valid',reading:'35 %',placementValid:true,coverPosition:35,coverOpenings:['fenster','tuer']};
 const frame={at:ende,live:{temps:{raum:20},components:{fenster:{status:'valid',open:true}}},radiators:{hk:{}},radiatorSources:{hk:{}},
  markers:[rollo,{id:'position',room:'raum',kind:'sensor',label:'Neutral',positionCm:[999,100,120],status:'valid',reading:'21 °C',placementValid:true}],
  events:[
   {id:'kontakt',room:'raum',label:'Offen',at:ende,severity:'info',ziel:{kind:'component',id:'fenster'},kontakt:{componentId:'fenster',leafId:'fluegel',status:'valid',open:true}},
   {id:'luft',room:'raum',label:'Lüftung',at:ende,severity:'info',ziel:{kind:'component',id:'luefter'},wechsel:{lueftung:{id:'luefter',art:'betrieb',status:'valid',running:true}}},
   {id:'shade',room:'raum',label:'Rollo',at:ende,severity:'info',ziel:{kind:'marker',id:'rollo'},wechsel:{marker:{id:'rollo',kind:'cover',status:'valid',reading:'35 %',coverPosition:35}}}
  ],
  customMeasurements:[{id:'messung',scope:'component',room:'raum',object:'hk',label:'Neutral',entity:'sensor.temp',unit:'°C',status:'valid',value:40}]};
 const normal=archiv([frame]),original=JSON.stringify(normal);
 const ergebnis=historyForModel(normal,modell);
 assert.notEqual(ergebnis,normal);
 assert.equal(ergebnis.frames[0].markers[0],normal.frames[0].markers[0]);
 assert.equal(ergebnis.frames[0].markers[1].placementValid,false);
 assert.equal(ergebnis.frames[0].markers[1].reading,'21 °C');
 assert.equal(JSON.stringify(normal),original);
 const erwartet=structuredClone(normal);erwartet.frames[0].markers[1].placementValid=false;
 assert.equal(JSON.stringify(ergebnis),JSON.stringify(erwartet));
 // Compare the exact output of every pre-existing rejection branch.
 const faelle=[
  [f=>{f.radiators={fenster:{}}},/fremde Heizkörper/],
  [f=>{f.radiatorSources={fremd:{}}},/fremde Heizkörper/],
  [f=>{f.live.temps.fremd=21},/fremde Raumdaten/],
  [f=>{f.markers[0].coverOpenings=['hk']},/fremde oder geänderte Rollladenöffnungen/],
  [f=>{f.events[0].ziel.id='fremd'},/fremdes Ereignisbauteil/],
  [f=>{f.events[0].room='anderer-raum'},/fremdes Ereignisbauteil/],
  [f=>{f.events[0].kontakt.leafId='fremd'},/fremden oder veränderten Öffnungskontakt/],
  [f=>{f.events[0].kontakt.componentId='hk'},/fremden oder veränderten Öffnungskontakt/],
  [f=>{f.events[1].wechsel.lueftung.id='hk';f.events[1].ziel.id='hk'},/fremdes Lüftungsereignis/],
  [f=>{f.events[2].ziel.id='fremd'},/fremdes Ereignisobjekt/],
  [f=>{f.events[2].wechsel.marker.id='fremd'},/fremdes Zustandsobjekt/],
  [f=>{f.customMeasurements[0].room='anderer-raum'},/fremde freie Messrollen/],
  [f=>{f.live.components.fremd={status:'valid',open:false}},/fremde Bauteile/],
  [f=>{f.devices=[{id:'neutral',room:'fremd',kind:'light',label:'Neutral',state:'on'}]},/fremde Geräte-Räume/]
 ];
 for(const [aendern,fehler] of faelle){const geaendert=structuredClone(frame);aendern(geaendert);assert.throws(()=>historyForModel(archiv([geaendert]),modell),fehler);}
 for(const aendern of [c=>{c.wall='p1'},c=>{c.groupId='anders'},c=>{c.height+=.03},c=>{c.width=0},c=>{c.room='anderer-raum'}]){
   const geaendert=structuredClone(modell);aendern(geaendert.components[2]);
   assert.throws(()=>historyForModel(normal,geaendert),/fremde oder geänderte Rollladenöffnungen/);
 }
 assert.equal(historyForModel(ergebnis,modell),ergebnis);
});
