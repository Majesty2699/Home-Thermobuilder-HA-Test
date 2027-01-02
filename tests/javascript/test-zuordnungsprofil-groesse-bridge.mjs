import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {exportiereZuordnungsprofil,importiereZuordnungsprofil} from '../../studio/zuordnungsprofil-transfer.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const modell={name:'Neutral',rooms:[{id:'r0',name:'Neutral'}],components:[]};
// Same UTF-8 data/60,000 byte storage budget as the Python WS regression.
const raw={co2:{},energy:{},energyCounters:{},devices:Array.from({length:200},(_,i)=>{const entity='light.'+String(i).padStart(3,'0')+'x'.repeat(111);return {entity,room:'r0',kind:'light',label:entity};}),consumers:[]};
const withLabel=label=>({...raw,devices:[{...raw.devices[0],label},...raw.devices.slice(1)]});
// Python json.dumps adds 1,608 bytes of separator spaces for this structure.
const compactBytes=profil=>new TextEncoder().encode(JSON.stringify(profil)).length;
for(const [label,serverSize] of [['ä'.repeat(21),59999],['ä'.repeat(21)+'x',60000]]){
 const profil=withLabel(label),datei=await exportiereZuordnungsprofil(modell,profil);
 assert.equal(compactBytes(profil),serverSize-1608); // commas/colons are outside string data
 assert.deepEqual(await importiereZuordnungsprofil(modell,datei),profil);
}
const erlaubt=await exportiereZuordnungsprofil(modell,withLabel('ä'.repeat(21)+'x'));
const zuGross=withLabel('ä'.repeat(22));
assert.ok(compactBytes(zuGross)<60000,'old compact-only preflight would accept');
await assert.rejects(exportiereZuordnungsprofil(modell,zuGross),/60\.000 Byte/);
await assert.rejects(importiereZuordnungsprofil(modell,{...erlaubt,bindings:zuGross}),/60\.000 Byte/);
console.log('PASS #209 import/export raw UTF-8 size parity at 59,999, 60,000 and 60,001 bytes; server alone validates normalized merged records.');
