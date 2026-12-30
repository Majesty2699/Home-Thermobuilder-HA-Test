import assert from 'node:assert/strict';
import {erstelleHimmelsBerechner,himmelsPosition,himmelsWeltpunkt,lokalerHimmelsTag} from '../studio/model/shared/himmelsverlauf.mjs';
// Independent NASA/JPL Horizons (Moon 301, geodetic Greenwich 0°,51.4779°,0 km),
// UTC 2026-12-30 00:00..24:00, apparent refracted altitude, quantities 4 and 10.
// https://ssd-api.jpl.nasa.gov/doc/horizons.html ; neutral astronomical reference.
const ort={latitude:51.4779,longitude:0,timeZone:'Europe/London'},start=Date.UTC(2026,11,30);
const referenz=[[100.040525,4.185416,57.75939],[139.200110,26.858651,56.61306],[189.948873,33.438935,55.62867],[235.867665,17.811065,54.61812],[270.967742,-7.948573,53.40974],[308.789294,-33.658280,51.94705],[4.016890,-45.342365,50.31357],[57.876992,-32.053591,48.68322],[95.330665,-6.703577,47.23153]];
const winkelabstand=(a,b)=>Math.abs((a-b+540)%360-180);
for(const [index,[azimut,hoehe,phase]] of referenz.entries()){
 const mond=himmelsPosition(start+index*3*3600000,ort).mond;
 assert.ok(winkelabstand(mond.azimut,azimut)<.02);
 assert.ok(Math.abs(mond.hoehe-hoehe)<(hoehe>0?.02:.25));
 assert.ok(Math.abs(mond.phase*100-phase)<1);
}
const berechnen=erstelleHimmelsBerechner(),bahn=berechnen(ort,0,start+3600000);
assert.equal(bahn.mond[0].zeit,start);assert.equal(bahn.mond.at(-1).zeit,start+86400000);
assert.ok(winkelabstand(bahn.mond[0].azimut,bahn.mond.at(-1).azimut)>1,'moon daily track must not be closed');
for(const art of ['sonne','mond']){
 const {oben,unten}=bahn.bahnabschnitte[art];
 assert.ok(oben.length&&unten.length);
 for(const segment of oben)assert.ok(segment.every(p=>p.hoehe>=0));
 for(const segment of unten)assert.ok(segment.every(p=>p.hoehe<=0));
 const geordnet=[...oben,...unten].sort((a,b)=>a[0].zeit-b[0].zeit);
 assert.equal(geordnet[0][0].zeit,start);assert.equal(geordnet.at(-1)[1].zeit,start+86400000);
 let kreuzungen=0;
 for(let index=1;index<geordnet.length;index++){
  assert.equal(geordnet[index-1][1],geordnet[index][0],'exact common endpoints');
  const p=geordnet[index][0];
  if(p.hoehe===0){kreuzungen++;assert.ok(Math.abs(himmelsPosition(p.zeit,ort)[art].hoehe)<.005);}
 }
 assert.ok(kreuzungen>=1);
}
const neu=berechnen(ort,90,start+86400000);assert.notEqual(neu.tag,bahn.tag);
assert.notEqual(neu.bahnabschnitte,bahn.bahnabschnitte);
const alt=berechnen(ort,0,start+86400000-1);assert.equal(alt.tag,bahn.tag);
for(const [monat,tag,stunden] of [[2,29,23],[9,25,25]]){const datum=lokalerHimmelsTag(Date.UTC(2026,monat,tag,12),'Europe/London');assert.equal(datum.ende-datum.start,stunden*3600000);}
const nahe=(a,b)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-8));
nahe(himmelsWeltpunkt(0,0,0,[0,0,0],1),[0,-1,0]);
nahe(himmelsWeltpunkt(0,0,90,[0,0,0],1),[1,0,0]);
nahe(himmelsWeltpunkt(180,90,90,[0,0,0],1),[0,0,1]);
assert.equal(berechnen(null,0,start),null);
console.log('PASS JPL moon azimuth/altitude/phase, local date boundaries, DST, horizon continuity, rotation and non-closed daily path');
