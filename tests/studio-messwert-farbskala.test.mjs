import assert from 'node:assert/strict';
import {messwertSkalenDefinitionen,validiereMesswertSkala,sichereMesswertSkala,messwertSkalenFarbe,messwertSkalenLegende} from '../studio/model/shared/messwert-farbskala.mjs';
import {overlayFarbskala,overlayLegend,studioRoomMetric} from '../studio/view/shared/raum-messwertanzeige.mjs';
import {ansichtsAckGueltig,ansichtsfeldValidieren} from '../studio/model/shared/ansichtsprofil.mjs';
const feuchte=validiereMesswertSkala('humidity',{anker:[[20,'#000000'],[55,'#FFFFFF'],[80,'#0000FF']]});
const co2=validiereMesswertSkala('co2',{anker:[[400,'#00FF00'],[900,'#00FF00'],[1300,'#FFFF00'],[2200,'#FF0000']]});
const skalen={humidity:feuchte,co2};
const r={r:{id:'neutral',humiditySensor:'sensor.humidity'}},daten=(h,c)=>({live:{humidity:{neutral:h}},co2:{neutral:c}});
assert.equal(messwertSkalenFarbe('humidity',37.5,feuchte),'#808080');
assert.equal(messwertSkalenFarbe('humidity',67.5,feuchte),'#8080ff');
assert.equal(messwertSkalenFarbe('humidity',0,feuchte),'#000000');
assert.equal(messwertSkalenFarbe('humidity',100,feuchte),'#0000ff');
assert.equal(messwertSkalenFarbe('humidity',101,feuchte),null);
assert.equal(messwertSkalenFarbe('co2',1100,co2),'#80ff00');
assert.equal(messwertSkalenFarbe('co2',1750,co2),'#ff8000');
assert.equal(messwertSkalenFarbe('co2',249,co2),null);
for(const [art,skala] of Object.entries(skalen)){
 for(const [wert,farbe] of skala.anker){
  assert.equal(overlayFarbskala(art,undefined,skalen).anker.find(x=>x[0]===wert)[1],farbe);
  assert.equal(studioRoomMetric(r,daten(wert,wert),art,{},undefined,skalen).color,farbe);
 }
 assert.deepEqual(overlayLegend(art,undefined,skalen).slice(0,skala.anker.length),messwertSkalenLegende(art,skala));
 assert.deepEqual(sichereMesswertSkala(art,{}),messwertSkalenDefinitionen[art].standard);
 const feld=art==='humidity'?'humidityScale':'co2Scale';
 const erwartet={requestId:'neutral',profilRevision:2,feld,wert:ansichtsfeldValidieren(feld,skala)};
 assert(ansichtsAckGueltig({requestId:'neutral',model_revision:7,revision:3,[feld]:skala},erwartet,{revision:7}));
 assert(!ansichtsAckGueltig({requestId:'neutral',model_revision:7,revision:3,[feld]:messwertSkalenDefinitionen[art].standard},erwartet,{revision:7}));
 for(const falsch of [{anker:[]},{anker:skala.anker.slice().reverse()},{anker:skala.anker.map(([v,c],i)=>[i?v:NaN,c])},{anker:skala.anker.map(([v,c],i)=>[v,i?c:'red'])},{...skala,extra:true}])assert.throws(()=>validiereMesswertSkala(art,falsch));
}
assert.deepEqual(overlayFarbskala('temperature'),overlayFarbskala('temperature',undefined,skalen));
assert.equal(studioRoomMetric(r,daten(null,0),'humidity',{},undefined,skalen).status,'invalid');
assert.equal(studioRoomMetric(r,{co2:{neutral:{status:'invalid',value:900}}},'co2',{},undefined,skalen).status,'invalid');
assert.equal(studioRoomMetric({r:{id:'neutral'}},{},'humidity',{},undefined,skalen).status,'unbound');
assert.equal(studioRoomMetric({r:{id:'neutral'}},{},'co2',{},undefined,skalen).status,'unbound');
console.log('PASS independent humidity/CO2 palettes, exact anchor interpolation, consistent legend and room colors, invalid/unbound preserved, revision ACK per field.');

// Exercise the actual editor callbacks in a synthetic DOM; real browser fixtures remain separate.
import {erstelleMesswertSkalaEditor} from '../studio/view/shared/messwert-skala-editor.mjs';
class Element{
 constructor(doc,tag='div'){this.ownerDocument=doc;this.tagName=tag;this.children=[];this.dataset={};this.style={};this.value='';this.open=false;this.disabled=false;this.handlers={};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(){}
 addEventListener(name,fn){this.handlers[name]=fn;}
 showModal(){this.open=true;}
 close(){this.open=false;this.handlers.close?.();}
 click(){if(!this.disabled)this.onclick?.();}
}
const ids=new Map(),doc={createElement:tag=>new Element(doc,tag),getElementById:id=>ids.get(id)};
for(const id of ['messskala-felder','messskala-meldung','messskala-vorschau','messskala-paletten','messskala-speichern','messskala-titel','messskala-standard','messskala-abbrechen'])ids.set(id,new Element(doc));
const dialog=new Element(doc),knoepfe={humidity:new Element(doc,'button'),co2:new Element(doc,'button')},gespeichert=[],vorschauen=[];
erstelleMesswertSkalaEditor({dialog,knoepfe,lesen:art=>skalen[art],speichern:(art,skala)=>gespeichert.push([art,skala]),vorschau:(art,skala)=>vorschauen.push([art,skala])});
const feld=(i,j)=>ids.get('messskala-felder').children[i].children[j].children[0];
knoepfe.humidity.click();assert.equal(dialog.open,true);assert.equal(ids.get('messskala-felder').children.length,3);assert.equal(feld(0,0).value,'20');
feld(0,0).value='90';feld(0,0).oninput();assert.equal(ids.get('messskala-speichern').disabled,true);ids.get('messskala-abbrechen').click();assert.equal(gespeichert.length,0);
knoepfe.humidity.click();assert.equal(feld(0,0).value,'20');feld(0,0).value='25';feld(0,0).oninput();assert.equal(ids.get('messskala-speichern').disabled,false);ids.get('messskala-speichern').click();assert.equal(gespeichert[0][0],'humidity');assert.equal(gespeichert[0][1].anker[0][0],25);
knoepfe.co2.click();assert.equal(ids.get('messskala-felder').children.length,4);ids.get('messskala-standard').click();assert.equal(feld(3,0).value,'2000');ids.get('messskala-speichern').click();assert.deepEqual(gespeichert[1],['co2',messwertSkalenDefinitionen.co2.standard]);assert.equal(skalen.humidity.anker[0][0],20);
assert(vorschauen.some(([art,skala])=>art==='humidity'&&skala===null));assert(vorschauen.some(([art,skala])=>art==='co2'&&skala===null));
console.log('PASS actual editor callback: independent form fields, validation, cancel, save, reset, no accidental mutation.');
