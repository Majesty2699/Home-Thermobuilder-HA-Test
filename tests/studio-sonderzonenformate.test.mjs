import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateModel} from '../studio/model.mjs';
import {ThermischeMessquelle} from '../studio/model/shared/thermische-messquelle.mjs';
const Core=Function(fs.readFileSync(new URL('../core.js',import.meta.url),'utf8')+'\nreturn Core')();
import {LiveData} from '../custom_components/thermobuilder/www/live-data.module.js';
const planerQuelle=fs.readFileSync(new URL('../ui.js',import.meta.url),'utf8');
const planerValidieren=Function('Core','LiveData','ThermischeMessquelle','const {types}=Core;'+planerQuelle.slice(planerQuelle.indexOf(' function validate(m){'),planerQuelle.indexOf(' if(HA_MODE&&$(\'studio-open\'))'))+'\nreturn validate')(Core,LiveData,ThermischeMessquelle);
test('Sonderzonen besitzen eine Mindestversion statt einer zweiten Formatliste',()=>{
 for(const kind of ['shaft','chimney']){
  const modell=Core.initial();modell.components=[];
  const zone={...modell.rooms[0],id:'neutral-zone',name:'Neutral',kind,rects:[[4,1,.8,.8]],temp:10,actual:12,zoneTempConfirmed:true};
  modell.rooms.push(zone);
  for(let version=1;version<=14;version++){
   const kandidat={...modell,version},original=JSON.stringify(kandidat);
   if(version>=2&&version<=13){
    assert.equal(validateModel(kandidat,Core,LiveData),kandidat);
    assert.equal(planerValidieren(kandidat),kandidat);
    assert.equal(Core.calc(kandidat).rooms.find(row=>row.r.id===zone.id).load,null);
    assert.equal(JSON.stringify(kandidat),original);
   }else{
    assert.throws(()=>validateModel(kandidat,Core,LiveData));
    assert.throws(()=>planerValidieren(kandidat));
   }
  }
 }
});

test('Projektimporte und HA-Zuordnungen benutzen gleiche Rollen- und Längengrenzen',()=>{
 const felder=['outsideSensor','sensor','thermostat','targetSensor','humiditySensor'];
 for(const feld of felder){
  const nurSensor=feld==='humiditySensor',aussen=feld==='outsideSensor';
  for(const [wert,gueltig] of [[undefined,true],['',true],['sensor.neutral',true],['climate.neutral',!nurSensor],['weather.neutral',aussen],['switch.neutral',false],['sensor.thermobuilder_neutral',false],['sensor.'+'a'.repeat(248),true],['sensor.'+'a'.repeat(249),false],[null,false],[false,false],[0,false],['SENSOR.neutral',false],['sensor.a-b',false]]){
   const projekt=Core.initial();projekt.version=13;
   const objekt=aussen?projekt:projekt.rooms[0];if(wert===undefined)delete objekt[feld];else objekt[feld]=wert;
   const vorher=JSON.stringify(projekt);
   for(const pruefung of [()=>LiveData.assertMapping(projekt),()=>validateModel(projekt,Core,LiveData),()=>planerValidieren(projekt)]){
    if(gueltig)assert.doesNotThrow(pruefung,feld+' '+String(wert));else assert.throws(pruefung,/HA-Entität/,feld+' '+String(wert));
   }
   assert.equal(JSON.stringify(projekt),vorher);
  }
 }
});
