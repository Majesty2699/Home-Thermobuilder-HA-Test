/** Ein gemeinsamer fachlicher Vertrag für die ausdrücklich zugeordnete
 * Außentemperatur. Keine Wahl einer Ersatzquelle, keine HA-Aufrufe, keine GUI. */
const AussenTemperaturQuelle=(()=>{
 const entitaetGueltig=entitaet=>typeof entitaet==='string'&&entitaet.length<=255&&/^(sensor|climate|weather)\.[a-z0-9_]+$/.test(entitaet)&&!entitaet.startsWith('sensor.thermobuilder_');
 const ergebnis=(status,reason,value=null,pruefgrund)=>({status,reason,value,...(pruefgrund?{pruefgrund}:{})});
 function lesen(entitaet,datensatz,temperaturEinheit,{verbunden=true}={}){
  if(!entitaet)return ergebnis('unbound','Nicht verknüpft');
  if(!entitaetGueltig(entitaet))return ergebnis('invalid','Unpassender Entitätstyp',null,'daten');
  if(!verbunden)return ergebnis('invalid','HA-Verbindung unterbrochen',null,'verbindung');
  if(!datensatz)return ergebnis('invalid','Entität nicht vorhanden',null,'verbindung');
  if(['unavailable','offline','unknown',''].includes(datensatz.state))return ergebnis('invalid',['unavailable','offline'].includes(datensatz.state)?'Offline / unavailable':'Zustand unbekannt',null,'verbindung');
  const attribute=datensatz.attributes??{},wetter=entitaet.startsWith('weather.'),klima=entitaet.startsWith('climate.');
  const rohwert=wetter?attribute.temperature:klima?attribute.current_temperature:datensatz.state;
  const einheit=wetter?attribute.temperature_unit:klima?(attribute.temperature_unit??attribute.unit_of_measurement??temperaturEinheit):attribute.unit_of_measurement;
  const zahl=typeof rohwert==='number'?rohwert:typeof rohwert==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(rohwert.trim())?Number(rohwert):NaN;
  if(!Number.isFinite(zahl))return ergebnis('invalid','Messwert fehlt oder ist keine Zahl',null,'daten');
  let celsius;
  if(['°F','F','fahrenheit'].includes(einheit))celsius=(zahl-32)*5/9;
  else if(['°C','C','celsius'].includes(einheit))celsius=zahl;
  else return ergebnis('invalid','Temperatureinheit fehlt oder ist unplausibel',null,'daten');
  if(celsius< -80||celsius>80)return ergebnis('invalid','Temperatur außerhalb −80…80 °C',null,'daten');
  return ergebnis('valid','Verfügbar',celsius);
 }
 return Object.freeze({lesen,entitaetGueltig});
})();
export {AussenTemperaturQuelle};
