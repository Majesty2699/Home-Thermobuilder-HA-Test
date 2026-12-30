const assert=require('node:assert/strict'),fs=require('node:fs');
const Core=Function(fs.readFileSync('core.js','utf8')+'\nreturn Core')();
const nah=(ist,soll)=>assert.ok(Math.abs(ist-soll)<1e-8,ist+' != '+soll);
for(const nord of [0,23,90,180,359])for(const winkel of [0,90,180,270,359.9]){const p={modus:'kompass',winkel,neigung:45},k=Core.startPerspektiveKamera(p,nord),x=Math.sin(k.yaw),z=Math.cos(k.yaw);nah(x,Math.sin((nord+winkel)*Math.PI/180));nah(z,-Math.cos((nord+winkel)*Math.PI/180));nah(k.pitch,Math.PI/4);const wieder=Core.startPerspektiveAusKamera(k,nord);nah(wieder.winkel,winkel);assert.equal(wieder.modus,'kompass');}
const plan=Core.startPerspektiveKamera({modus:'plan',winkel:90,neigung:30},undefined);nah(plan.yaw,Math.PI/2);nah(plan.pitch,Math.PI/6);assert(Core.startPerspektiveKamera({modus:'kompass',winkel:0,neigung:45},null).nordFehlt);assert.equal(Core.startPerspektiveAusKamera(plan,undefined).modus,'plan');
for(const p of [null,{}, {modus:'x',winkel:0,neigung:45},{modus:'plan',winkel:360,neigung:45},{modus:'plan',winkel:-1,neigung:45},{modus:'plan',winkel:0,neigung:Infinity},{modus:'plan',winkel:0,neigung:0}])assert.equal(Core.validiereStartPerspektive(p),null);
console.log('PASS Kompass-/Planblick, Nordrotation, Winkelgrenzen, Unbekannt und Kamera-Rückrechnung');
