/* Gemeinsame Definition der sechs unabhängigen Energiezählerrichtungen. */
export const energieLeistungsSchluessel=Object.freeze(['solarW','gridW','batteryW','houseW','priceEurKWh']);
export const energyCounters=Object.freeze({
 solarKWh:['solarW','positive','PV-Ertrag'],houseKWh:['houseW','positive','Hausverbrauch'],
 gridImportKWh:['gridW','positive','Netzbezug'],gridExportKWh:['gridW','negative','Einspeisung'],
 batteryDischargeKWh:['batteryW','positive','Akku-Entladung'],batteryChargeKWh:['batteryW','negative','Akku-Ladung']
});

/** One sensor may occupy only one consumer role per observation/profile.
 * Power and counter identities share this rule; empty assignments do not. */
export function einzelverbraucherSensorenEindeutig(sensorPaare){
 const sensoren=new Set();
 for(const paar of sensorPaare)for(const sensor of paar){
   if(!sensor)continue;
   if(sensoren.has(sensor))return false;
   sensoren.add(sensor);
 }
 return true;
}
