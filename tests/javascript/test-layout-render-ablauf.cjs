const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('src/view/layout-planer/render-ablauf.js','utf8')+';this.R=erstelleLayoutRenderAblauf;',ctx);
let state={model:{room:'neutral'},mode:'design',measure:null},aufrufe=[];
const r=ctx.R({modellstand:()=>JSON.stringify(state),allesDarstellen:animate=>aufrufe.push(['model',animate]),auswahlDarstellen:animate=>aufrufe.push(['selection',animate])});
assert.equal(r.auswahl(),'modell');for(let i=0;i<100;i++)assert.equal(r.auswahl(true),'auswahl');assert.equal(aufrufe.filter(a=>a[0]==='model').length,1);assert.equal(aufrufe.filter(a=>a[0]==='selection').length,100);
state.model.room='changed';assert.equal(r.auswahl(),'modell');state.mode='live';assert.equal(r.auswahl(),'modell');state.measure={temperature:20};assert.equal(r.auswahl(),'modell');state.measure.temperature=21;assert.equal(r.auswahl(),'modell');r.vollstaendig();assert.equal(aufrufe.filter(a=>a[0]==='model').length,6);console.log('PASS 100 selection-only transitions reuse full calculation path; in-place model and live changes trigger the full render.');
