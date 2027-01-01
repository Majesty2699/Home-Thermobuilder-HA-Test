/** Ein gemeinsamer fachlicher Vertrag für die ausdrücklich zugeordnete
 * Temperatur- und Feuchte-Messrollen. Keine Ersatzquelle, HA-Aufrufe oder GUI. */
const ThermischeMessquelle=(()=>{
 const entitaetGueltig=(entitaet,art='outsideTemperature')=>typeof entitaet==='string'&&entitaet.length<=255&&/^(sensor|climate|weather)\.[a-z0-9_]+$/.test(entitaet)&&!entitaet.startsWith('sensor.thermobuilder_')&&(art==='outsideTemperature'||art==='temperature'&&!entitaet.startsWith('weather.')||art==='humidity'&&entitaet.startsWith('sensor.'));
 // Live views share the same 5-second tolerance for HA/client clock skew.
 const zukunftstoleranzMs=5000,zeitfehlerText='Messzeitpunkt liegt zu weit in der Zukunft';
 const zeitstempel=wert=>typeof wert==='number'&&Number.isFinite(wert)?(Math.abs(wert)<1e12?wert*1000:wert):typeof wert==='string'?Date.parse(wert):NaN;
 const liveZeitfehler=(datensatz,jetzt)=>{const zeit=zeitstempel(datensatz?.lu??datensatz?.last_updated??datensatz?.lc??datensatz?.last_changed);return Number.isFinite(zeit)&&Number.isFinite(jetzt)&&zeit>jetzt+zukunftstoleranzMs;};
 function projektQuellenValidieren(modell){
  const pruefe=(wert,art)=>{if(wert!==undefined&&wert!==''&&!entitaetGueltig(wert,art))throw Error('Ungültige HA-Entität ('+art+').');};
  pruefe(modell.outsideSensor,'outsideTemperature');
  for(const raum of modell.rooms)for(const [feld,art] of [['sensor','temperature'],['thermostat','temperature'],['targetSensor','temperature'],['humiditySensor','humidity']])pruefe(raum[feld],art);
 }
 const ergebnis=(status,reason,value=null,pruefgrund)=>({status,reason,value,...(pruefgrund?{pruefgrund}:{})});
 function lesen(entitaet,datensatz,temperaturEinheit,{verbunden=true,art='outsideTemperature',attribut='current_temperature',quelle=null}={}){
  if(!entitaet)return ergebnis('unbound','Nicht verknüpft');
  if(!entitaetGueltig(entitaet,art))return ergebnis('invalid','Unpassender Entitätstyp',null,'daten');
  if(!verbunden)return ergebnis('invalid','HA-Verbindung unterbrochen',null,'verbindung');
  if(!datensatz)return ergebnis('invalid','Entität nicht vorhanden',null,'verbindung');
  if(datensatz.zeitfehler===true)return ergebnis('invalid',zeitfehlerText,null,'daten');
  if(['unavailable','offline','unknown',''].includes(datensatz.state))return ergebnis('invalid',['unavailable','offline'].includes(datensatz.state)?'Offline / unavailable':'Zustand unbekannt',null,'verbindung');
  const attribute=datensatz.attributes??{},wetter=entitaet.startsWith('weather.'),klima=entitaet.startsWith('climate.');
  const einheiten=art==='humidity'?['%']:['°C','C','celsius','°F','F','fahrenheit'];
  // An attribute source is valid only for this exact stored entity and role.
  const explizit=art!=='outsideTemperature'&&quelle&&typeof quelle==='object'&&!Array.isArray(quelle)&&Object.keys(quelle).sort().join(',')==='attribut,einheit,entitaet'&&quelle.entitaet===entitaet&&typeof quelle.attribut==='string'&&/^[a-zA-Z0-9_]{1,64}$/.test(quelle.attribut)&&!['__proto__','constructor','prototype'].includes(quelle.attribut)&&einheiten.includes(quelle.einheit);
  const rohwert=explizit?(Object.hasOwn(attribute,quelle.attribut)?attribute[quelle.attribut]:null):wetter?attribute.temperature:klima?attribute[attribut]:datensatz.state;
  const einheit=explizit?quelle.einheit:wetter?attribute.temperature_unit:klima?(attribute.temperature_unit??attribute.unit_of_measurement??temperaturEinheit):attribute.unit_of_measurement;
  const zahl=typeof rohwert==='number'?rohwert:typeof rohwert==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(rohwert.trim())?Number(rohwert):NaN;
  if(!Number.isFinite(zahl))return ergebnis('invalid','Messwert fehlt oder ist keine Zahl',null,'daten');
  if(art==='humidity')return einheit==='%'&&zahl>=0&&zahl<=100?ergebnis('valid','Verfügbar',zahl):ergebnis('invalid','Luftfeuchte außerhalb 0…100 % oder falsche Einheit',null,'daten');
  let celsius;
  if(['°F','F','fahrenheit'].includes(einheit))celsius=(zahl-32)*5/9;
  else if(['°C','C','celsius'].includes(einheit))celsius=zahl;
  else return ergebnis('invalid','Temperatureinheit fehlt oder ist unplausibel',null,'daten');
  if(celsius< -80||celsius>80)return ergebnis('invalid','Temperatur außerhalb −80…80 °C',null,'daten');
  return ergebnis('valid','Verfügbar',celsius);
 }
 return Object.freeze({lesen,entitaetGueltig,projektQuellenValidieren,zeitstempel,liveZeitfehler,zukunftstoleranzMs,zeitfehlerText});
})();
export {ThermischeMessquelle};
