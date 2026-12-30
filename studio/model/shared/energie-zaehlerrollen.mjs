/* Gemeinsame Definition der sechs unabhängigen Energiezählerrichtungen. */
export const energyCounters=Object.freeze({
 solarKWh:['solarW','positive','PV-Ertrag'],houseKWh:['houseW','positive','Hausverbrauch'],
 gridImportKWh:['gridW','positive','Netzbezug'],gridExportKWh:['gridW','negative','Einspeisung'],
 batteryDischargeKWh:['batteryW','positive','Akku-Entladung'],batteryChargeKWh:['batteryW','negative','Akku-Ladung']
});
