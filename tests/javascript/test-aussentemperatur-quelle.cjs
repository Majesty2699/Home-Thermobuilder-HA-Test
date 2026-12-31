const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {LiveData}=await import('../../custom_components/thermobuilder/www/live-data.module.js');
 const {collectHASnapshot,requestHAHistory}=await import('../../studio/ha-source.mjs');
 const faelle=JSON.parse(fs.readFileSync('tests/referenzfaelle/aussentemperatur-quelle.fixture','utf8')),end=Date.UTC(2026,1,1,12),start=end-60000;
 const wert=(a,b,name)=>b===null?assert.equal(a,null,name):assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,name+': '+a);
 for(const fall of faelle){
  const daten={state:fall.state,attributes:fall.attributes,last_updated:new Date(start).toISOString()},hass={user:{is_admin:true},config:{unit_system:{temperature:'°F'}},states:{[fall.entity]:daten,'weather.other':{state:'cloudy',attributes:{temperature:22,temperature_unit:'°C'}}}},model={outsideSensor:fall.entity,rooms:[],components:[]};
  const karte=LiveData.collect(hass,LiveData.mapping(model)),studio=collectHASnapshot(hass,model,{weather:'weather.other'}).live;
  const archiv=await requestHAHistory({...hass,callWS:async()=>({[fall.entity]:[{s:fall.state,a:fall.attributes,lu:start/1000}]})},model,{weather:'weather.other'},{start,end,now:end});
  for(const ansicht of [karte,studio,archiv.frames.at(-1).live]){
   assert.equal(ansicht.status.outside.status,fall.status,fall.name);wert(ansicht.outside,fall.value,fall.name);
   if(fall.status==='invalid')assert.equal(ansicht.status.outside.pruefgrund,karte.status.outside.pruefgrund,fall.name);
  }
 }

 const raumfaelle=JSON.parse(fs.readFileSync('tests/referenzfaelle/raum-messquelle.fixture','utf8'));
 for(const fall of raumfaelle){
  const daten={state:fall.state,attributes:fall.attributes,last_updated:new Date(start).toISOString()},hass={user:{is_admin:true},config:{unit_system:{temperature:'F'}},states:{[fall.entity]:daten}},model={rooms:[{id:'raum',[fall.field]:fall.entity}],components:[]};
  const profil=fall.quelle?{measurementSources:{['room|raum|'+fall.field]:fall.quelle}}:{};
  const archiv=await requestHAHistory({...hass,callWS:async()=>({[fall.entity]:[{s:fall.state,a:fall.attributes,lu:start/1000}]})},model,profil, {start,end,now:end});
  for(const ansicht of [LiveData.collect(hass,LiveData.mapping(model),profil),collectHASnapshot(hass,model,profil).live,archiv.frames.at(-1).live]){
   assert.equal(ansicht.status.rooms.raum[fall.valueField].status,fall.status,fall.name);wert(ansicht[fall.valueField].raum,fall.value,fall.name);
  }
 }
 console.log('PASS 13 common room, thermostat, target and humidity source fixtures.');
 console.log('PASS 12 common fixtures for HA card/Layout, Studio live and recorder: same source, value and status; no substitute weather reading.');
})().catch(err=>{console.error(err);process.exitCode=1;});
