import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.schnitt=Core.automatischerSchnittAnteil;',ctx);
const schnitt=ctx.schnitt,desktop={breitePx:1200,hoehePx:650,fitPixelProMeter:12},mobil={breitePx:390,hoehePx:360,fitPixelProMeter:12},svg={...mobil,svgBox:[0,0,2700,2700]};
for(const zoom of [1,1.1,1.2,1.5,1.95,2,4,8]){
 const q=Math.min(1,Math.max(0,(zoom-1.10)/.85));
 assert.ok(Math.abs(schnitt({...desktop,zoom})-q*q*(3-2*q))<1e-12);
 assert.ok(Math.abs(schnitt({...mobil,zoom})-schnitt({...svg,zoom}))<1e-12);
}
assert.equal(schnitt({...mobil,zoom:1.75}),0);assert.equal(schnitt({...mobil,zoom:4}),1);
assert.equal(schnitt({...mobil,fitPixelProMeter:.5,maxZoom:5,zoom:5}),1);
assert.equal(schnitt({...mobil,zoom:1,modus:'innen'}),1);assert.equal(schnitt({...mobil,zoom:4,modus:'aussen',fokus:true}),0);assert.equal(schnitt({...mobil,zoom:1,fokus:true}),1);
const diskret={...desktop,bewegungReduziert:true,zoom:1.55};
assert.equal(schnitt({...diskret,vorher:0}),0);assert.equal(schnitt({...diskret,vorher:1}),1);assert.equal(schnitt({...diskret,zoom:1.6,vorher:0}),1);assert.equal(schnitt({...diskret,zoom:1.5,vorher:1}),0);
console.log('PASS shared orthographic viewport scale: desktop legacy curve, compact SVG/WebGL parity, reversible smooth transition, manual/focus priority, max zoom and reduced-motion hysteresis.');
