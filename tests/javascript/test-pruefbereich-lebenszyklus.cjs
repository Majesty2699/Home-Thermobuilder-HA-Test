const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console,Math});vm.runInContext(fs.readFileSync('src/view/layout-planer/arbeitsansichten.js','utf8')+';this.start=erstelleLayoutArbeitsansichten;',ctx);
const transitions=[],document={getElementById:()=>null},ansicht=ctx.start({document,fachmodell:{},modellLesen:()=>{throw Error('Hidden review read model');},auswahlLesen:()=>null,bauteilLesen:()=>null,raumAuswaehlen:()=>{},htmlMaskieren:v=>v,pruefungSichtbar:v=>transitions.push(v)});
assert.equal(ansicht.aktuelleAnsicht(),'grundriss');
for(const name of ['objekte','thermo','grundriss','objekte'])ansicht.arbeitsansichtSetzen(name);
assert.equal(transitions.length,0);
ansicht.arbeitsansichtSetzen('pruefung');assert.equal(ansicht.aktuelleAnsicht(),'pruefung');ansicht.arbeitsansichtSetzen('pruefung');ansicht.arbeitsansichtSetzen('objekte');ansicht.arbeitsansichtSetzen('thermo');
assert.deepEqual(transitions,[true,false]);ansicht.arbeitsansichtSetzen('pruefung');ansicht.arbeitsansichtSetzen('grundriss');assert.deepEqual(transitions,[true,false,true,false]);
console.log('PASS review panel lifecycle only on actual review workspace transitions, no background review model reads in other workspaces.');
