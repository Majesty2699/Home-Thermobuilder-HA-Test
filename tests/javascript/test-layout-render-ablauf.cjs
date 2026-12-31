const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('src/view/layout-planer/render-ablauf.js','utf8')+';this.R=erstelleLayoutRenderAblauf;',ctx);
let state={model:{room:'neutral'},mode:'design',measure:null},aufrufe=[];
const r=ctx.R({modellstand:()=>JSON.stringify(state),allesDarstellen:animate=>aufrufe.push(['model',animate]),auswahlDarstellen:animate=>aufrufe.push(['selection',animate])});
assert.equal(r.auswahl(),'modell');for(let i=0;i<100;i++)assert.equal(r.auswahl(true),'auswahl');assert.equal(aufrufe.filter(a=>a[0]==='model').length,1);assert.equal(aufrufe.filter(a=>a[0]==='selection').length,100);
state.model.room='changed';assert.equal(r.auswahl(),'modell');state.mode='live';assert.equal(r.auswahl(),'modell');state.measure={temperature:20};assert.equal(r.auswahl(),'modell');state.measure.temperature=21;assert.equal(r.auswahl(),'modell');r.vollstaendig();assert.equal(aufrufe.filter(a=>a[0]==='model').length,6);console.log('PASS 100 selection-only transitions reuse full calculation path; in-place model and live changes trigger the full render.');
vm.runInContext('this.S=zeichneSichtbareLayoutAnsichten;',ctx);
let planAufrufe=0,isoAufrufe=0,stand=0;
const plan=()=>{planAufrufe++;return {stand,art:'plan'};},iso=()=>{isoAufrufe++;return {stand,art:'iso'};};
const zeichnen=ansicht=>JSON.parse(JSON.stringify(ctx.S(ansicht,plan,iso)));
for(let i=0;i<100;i++){stand++;assert.deepEqual(zeichnen('plan'),[['plan',{stand,art:'plan'}]]);}
assert.equal(planAufrufe,100);assert.equal(isoAufrufe,0);
for(let i=0;i<100;i++){stand++;assert.deepEqual(zeichnen('iso'),[['iso',{stand,art:'iso'}]]);}
assert.equal(planAufrufe,100);assert.equal(isoAufrufe,100);
assert.deepEqual(zeichnen('both'),[['plan',{stand,art:'plan'}],['iso',{stand,art:'iso'}]]);
assert.equal(planAufrufe,101);assert.equal(isoAufrufe,101);assert.throws(()=>zeichnen('unknown'));
console.log('PASS hidden layout views never invoke geometry; restored split view renders both from current state');

vm.runInContext('this.B=erstelleBewegungsRenderAblauf;',ctx);
const aufgaben=new Map(),ablauf=[];let frameId=0;
const bewegung=ctx.B({frameAnfordern:callback=>{aufgaben.set(++frameId,callback);return frameId;},frameAbbrechen:id=>aufgaben.delete(id),berechnen:()=>ablauf.push('calc'),raumliste:()=>ablauf.push('baum'),inspektor:()=>ablauf.push('inspektor'),ansichten:()=>ablauf.push('ansichten'),ergebnisse:()=>ablauf.push('ergebnisse')});
for(let i=0;i<100;i++)bewegung.anfordern({modell:true,baum:i===0,eigenschaften:i===99});
assert.equal(aufgaben.size,1);assert.deepEqual(ablauf,[]);const [id,callback]=[...aufgaben][0];aufgaben.delete(id);callback();assert.deepEqual(ablauf,['calc','baum','inspektor','ansichten','ergebnisse']);
bewegung.anfordern();const wartend=[...aufgaben.values()][0];bewegung.verwerfen();assert.equal(aufgaben.size,0);bewegung.anfordern();wartend();assert.equal(ablauf.length,5,'stale callback cannot consume a new gesture');const [neuId,neu]=[...aufgaben][0];aufgaben.delete(neuId);neu();assert.deepEqual(ablauf.slice(5),['ansichten']);
console.log('PASS 100 render requests merge their requirements in one frame; cancelled callbacks cannot touch newer frames.');
