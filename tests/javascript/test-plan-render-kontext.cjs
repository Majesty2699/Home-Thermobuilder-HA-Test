const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let quelle=fs.readFileSync('core.js','utf8');for(const [f,k] of [['geometry(room)','geometrie'],['wallContacts(model,r,w,geometrieLesen=geometry)','kontakte'],['wandEigenschaftenBerechnen(model,r,w,kontext=null)','eigenschaften'],['openingGroup(model,c)','gruppe']]){
 const suchtext='function '+f+'{';assert.equal(quelle.split(suchtext).length,2,f);quelle=quelle.replace(suchtext,suchtext+'globalThis.zaehler.'+k+'++;');
}
const ctx=vm.createContext({zaehler:{geometrie:0,kontakte:0,eigenschaften:0,gruppe:0}});vm.runInContext(quelle+';this.C=Core;',ctx);
const C=ctx.C,modell={...C.initial(),rooms:[],components:[]};for(let i=0;i<12;i++){
 const r=C.freshRoom('Neutral '+i,(i%4)*4,Math.floor(i/4)*3,4,3);r.id='r'+i;r.temp=20-i/3;modell.rooms.push(r);
 for(const [j,t] of ['window','radiator'].entries())modell.components.push({id:'c'+i+'-'+j,room:r.id,wall:'n0',type:t,offset:1,width:1,height:t==='window'?1.2:.6,sill:t==='window'?.9:.1,u:1.3,qn:1000,n:1.3,confirmed:true});
}
const auswahl={room:'r0',wall:'n0',component:'c0-0'},optionen={editable:true,dimensions:true,arrows:true,grid:.05};
function messen(){const result=C.calc(modell),vor=JSON.stringify(modell);for(const k of Object.keys(ctx.zaehler))ctx.zaehler[k]=0;const svg=JSON.stringify(C.planSVG(modell,result,auswahl,optionen));assert.equal(JSON.stringify(modell),vor);return {svg,zaehler:{...ctx.zaehler}};}
const a=messen(),b=messen();assert.equal(a.svg,b.svg);assert.equal(a.zaehler.gruppe,1);assert.ok(a.zaehler.geometrie<=24);assert.ok(a.zaehler.kontakte<=49);assert.ok(a.zaehler.eigenschaften<=31);
modell.components[0].width=.67;const neu=messen();assert.notEqual(neu.svg,a.svg);assert.equal(neu.zaehler.gruppe,1);assert.ok(neu.zaehler.geometrie<=24);assert.ok(neu.zaehler.kontakte<=49);
console.log('PASS 2D plan: 12 rooms, 24 objects, one selected group; bounded actual geometry/contact/property counts, fresh after width edit, no mutation.');
