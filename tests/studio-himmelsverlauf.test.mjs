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

// The only display-size dependence is radius and label layout, never the projected astronomical path.
import {erstelleHimmelsAnzeige} from '../studio/view/shared/himmelsverlauf-anzeige.mjs';
class NeutralSvgElement{
 constructor(tag){this.tag=tag;this.attrs=new Map();this.children=[];this.style={};this.classList={add(){}};this.textContent='';}
 setAttribute(key,wert){this.attrs.set(key,String(wert));}getAttribute(key){return this.attrs.get(key);}
 append(...elemente){this.children.push(...elemente);}remove(){}getComputedTextLength(){return this.textContent.length*5;}
}
const host=new NeutralSvgElement('div');host.ownerDocument={createElementNS:(_,tag)=>new NeutralSvgElement(tag)};host.getBoundingClientRect=()=>({width:390,height:300});
const anzeige=erstelleHimmelsAnzeige(host,{modelBounds:()=>[0,0,10,10]}),proj=([x,y,z])=>[195+x*8,150-y*4-z*3],svg=host.children[0],element=(attr,wert)=>svg.children.find(e=>e.getAttribute(attr)===wert),modell={};
anzeige.zeichnen(bahn,modell,proj);const positionen=['sonne','mond'].map(art=>{const el=element('data-himmelsposition',art);return [el.getAttribute('cx'),el.getAttribute('cy')];}),pfade=['sonne','mond'].map(art=>element('data-himmelsbahn',art).getAttribute('d'));
anzeige.zeichnen(bahn,modell,proj,{sonne:250,mond:50});
assert.deepEqual(['sonne','mond'].map(art=>Number(element('data-himmelsposition',art).getAttribute('r'))),[17.5,3.5]);
assert.deepEqual(['sonne','mond'].map(art=>element('data-himmelsbahn',art).getAttribute('d')),pfade);
assert.deepEqual(['sonne','mond'].map(art=>{const el=element('data-himmelsposition',art);return [el.getAttribute('cx'),el.getAttribute('cy')];}),positionen);
anzeige.zeichnen(bahn,modell,()=>[385,150],{sonne:50,mond:250});
assert.equal(element('data-himmelsposition','sonne').getAttribute('visibility'),'visible');
assert.equal(element('data-himmelsposition','mond').getAttribute('visibility'),'hidden','larger symbol cannot clip at screen edge');
assert.equal(element('data-himmelsbeschriftung','sonne').getAttribute('text-anchor'),'end');
anzeige.ausblenden();assert.equal(svg.hidden,true);
console.log('PASS independent screen radius, unchanged actual paths/world position, smaller mobile edge fit and label placement');

// #98: actual repeated point projection inside the real sky view. Instrument
// geometry, not wall-clock timing, on the same twelve-room neutral project.
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const instrumentiert=fs.readFileSync(new URL('../core.js',import.meta.url),'utf8').replace('function geometry(room){','function geometry(room){globalThis.geometrieAufrufe++;');
const projektionsKontext=vm.createContext({geometrieAufrufe:0});vm.runInContext(instrumentiert+';this.Core=Core;',projektionsKontext);const C=projektionsKontext.Core;
const neutral=C.initial();neutral.rooms=Array.from({length:12},(_,i)=>C.freshRoom('Neutral '+i,i%4*7,Math.floor(i/4)*6,4,3));neutral.components=[];
const neutralBahn=erstelleHimmelsBerechner()({latitude:0,longitude:0,timeZone:'UTC'},23,Date.UTC(2026,11,29,12));
const zusammenfassung=el=>({tag:el.tag,attrs:[...el.attrs],text:el.textContent,children:el.children.map(zusammenfassung)});
const zeichne=(batch,yaw,pitch)=>{
 const host=new NeutralSvgElement('div');host.ownerDocument={createElementNS:(_,tag)=>new NeutralSvgElement(tag)};host.getBoundingClientRect=()=>({width:390,height:300});
 const anzeige=erstelleHimmelsAnzeige(host,C);projektionsKontext.geometrieAufrufe=0;let punkte=0;
 const grenzen=batch?C.modelBounds(neutral):null,projektion=batch?C.isoPunktProjektor(grenzen,yaw,pitch):punkt=>C.projectIso(neutral,yaw,pitch,punkt);
 anzeige.zeichnen(neutralBahn,neutral,punkt=>{punkte++;return projektion(punkt);},{sonne:125,mond:80},grenzen);
 return {punkte,aufrufe:projektionsKontext.geometrieAufrufe,markup:JSON.stringify(zusammenfassung(host.children[0]))};
};
for(const [yaw,pitch] of [[-.65,.63],[0,0],[2.5,Math.PI/2]]){
 const vorher=zeichne(false,yaw,pitch),nachher=zeichne(true,yaw,pitch);
 assert.equal(vorher.punkte,586);assert.equal(nachher.punkte,vorher.punkte);assert.equal(vorher.aufrufe,12*(vorher.punkte+1));assert.equal(nachher.aufrufe,12);assert.equal(nachher.markup,vorher.markup);
 console.log('PASS #98 sky projection:',vorher.aufrufe,'->',nachher.aufrufe,'geometry calls;',nachher.punkte,'points; same markup SHA256',createHash('sha256').update(nachher.markup).digest('hex'));
}
const vorher=zeichne(true,-.65,.63);neutral.rooms[11].rects[0][0]+=8;const nachher=zeichne(true,-.65,.63);
assert.notEqual(nachher.markup,vorher.markup);assert.equal(nachher.markup,zeichne(false,-.65,.63).markup);assert.equal(nachher.aufrufe,12);
