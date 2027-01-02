/* Measure projection and unordered pair count using the real calculation and report entry points. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=f=>fs.readFileSync(f,'utf8');
const vorlage=load('core.js'),hook='const ueberlappt=roomsOverlap(raum,gegenraum,geometrie);';
assert.ok(vorlage.includes(hook));
const ctx=vm.createContext({});vm.runInContext(vorlage.replace(hook,'globalThis.paarPruefungen++;'+hook)+'\n'+load('reports.js')+';this.C=Core;this.R=Reports;this.paarPruefungen=0;',ctx);
const {C,R}=ctx;
function neutraleRaeume(n,version=13){
 const m=C.initial();m.version=version;m.rooms=[];m.components=[];m.outside=20;
 for(let i=0;i<n;i++){const a=C.freshRoom('Neutral '+i,10*i,0,4,3);a.id='r'+i;a.confirmed=true;
  if(version>=10)a.review={geometry:true,objects:true,thermal:true,noRadiator:true};
  a.ceilU=1;a.ceilT=20-129.004/12;a.floorT=20;a.floorU=1;for(const w of C.geometry(a).walls)a.walls[w.id]={u:1,boundary:'outside',neighborT:20,thickness:.25};m.rooms.push(a);}
 return m;
}
const m=neutraleRaeume(50),res=C.calc(m);
assert.equal(ctx.paarPruefungen,1225);assert.ok(Math.abs(res.total-6450.2)<1e-8);
const pairChecks=ctx.paarPruefungen;
// Cache life is one operation; edit introduces overlap. Cover rectangle,
// simple polygon and touching boundary with exact uncached thermal issue sets.
for(const [kind,x] of [['rect',3],['poly',3],['rect',4],['poly',4],['rect',10]]){
 const q=neutraleRaeume(2);if(kind==='poly'){delete q.rooms[1].rects;q.rooms[1].points=[[x,0],[x+4,0],[x+4,3],[x,3]];}else q.rooms[1].rects=[[x,0,4,3]];
 const raw=C.berechnungsKontext(q);delete raw.raeumeUeberlappen;const k=C.berechnungsKontext(q);
 for(const a of q.rooms)assert.equal(JSON.stringify(C.roomThermalIssues(q,a,k)),JSON.stringify(C.roomThermalIssues(q,a,raw)));
 assert.equal(k.raeumeUeberlappen(q.rooms[0],q.rooms[1]),x===3);
}
const many=neutraleRaeume(20,4);
for(const [i,a] of many.rooms.entries()){a.rects=[[i*10,0,6,3]];for(let n=0;n<5;n++)many.components.push({id:'c'+i+'-'+n,room:a.id,wall:'n0',type:'window',width:.8,height:1,sill:1,offset:.3+n*1.1,u:1.3,confirmed:true});}
let reportProps=0;const alt=C.wallProps;C.wallProps=(...args)=>{reportProps++;return alt(...args);};
const snapshot=R.designSnapshot(many,'design',{},'test',new Date('2027-01-02T00:00:00Z'));
assert.equal(reportProps,0);assert.equal(snapshot.sheets.find(s=>s.name==='Wärmeflächen').rows.length,240);
console.log('PASS #230/#231: reportseitige Wandprojektionen '+reportProps+' (240 Zeilen); exakte Raum-Paarprüfungen '+pairChecks+' (50 Räume); Geometrieänderung, Rechtecke/Polygone und Berührung geprüft.');
