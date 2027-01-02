/* #151: per-report object grouping reuses the canonical, lazy Core index. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const core=fs.readFileSync('core.js','utf8'),bericht=fs.readFileSync('reports.js','utf8');
function lade(quelle){const c=vm.createContext({});vm.runInContext(core+'\n'+quelle+';this.C=Core;this.R=Reports;this.scans=this.visits=this.lookups=0;',c);return c;}
// Reconstruct only the superseded report loop, keeping all other runtime logic identical.
const neu='for(const c of berichtKontext.bauteile(r)){',alt='globalThis.scans++;for(const c of model.components.filter(c=>{globalThis.visits++;return c.room===r.id;})){';
assert.ok(bericht.includes(neu));
const vorher=lade(bericht.replace('   const berichtKontext=Core.berechnungsKontext(model);\n','').replace(neu,alt));
const nachher=lade(bericht);
const kontextOriginal=nachher.C.berechnungsKontext;
nachher.C.berechnungsKontext=m=>{
 // Count traversal of the report's one Core index only, not the independent thermal calculations.
 const bauteile={*[Symbol.iterator](){nachher.scans++;for(const c of m.components){nachher.visits++;yield c;}}};
 const k=kontextOriginal({...m,components:bauteile}),lesen=k.bauteile;
 k.bauteile=(...args)=>{nachher.lookups++;return lesen(...args);};return k;
};
const zeit=new Date('2027-01-02T00:00:00Z');
function modell(raumzahl,fensterzahl,mitLeeremRaum=false){
 const C=nachher.C,m=C.initial();m.version=4;m.rooms=[];m.components=[];m.outside=0;
 for(let i=0;i<raumzahl;i++){
  const r=C.freshRoom('Neutral '+i,20*i,0,15,3);r.id='r'+i;r.confirmed=true;m.rooms.push(r);
 }
 // Interleaved order intentionally differs from room order. Preserve original component labels.
 for(let j=0;j<fensterzahl;j++)for(const r of [...m.rooms].reverse()){
  if(mitLeeremRaum&&r===m.rooms[0])continue;
  m.components.push({id:'c'+r.id+'-'+j,room:r.id,wall:'n0',type:'window',width:.8,height:1,sill:1,offset:.3+j*1.1,u:1.3,confirmed:true});
 }
 return m;
}
const ergebnisse=[];
for(const [n,k,modus,leer] of [[20,5,'design',false],[50,10,'design',false],[3,2,'sim',true],[3,2,'live',true],[0,0,'design',false]]){
 const m=modell(n,k,leer),text=JSON.stringify(m),live={outside:3,temps:{r1:21,r2:null}};
 vorher.scans=vorher.visits=vorher.lookups=nachher.scans=nachher.visits=nachher.lookups=0;
 const a=JSON.stringify(vorher.R.designSnapshot(m,modus,live,'test',zeit)),b=JSON.stringify(nachher.R.designSnapshot(m,modus,live,'test',zeit));
 assert.equal(b,a);assert.equal(JSON.stringify(m),text);
 assert.equal(vorher.scans,n);assert.equal(vorher.visits,n*m.components.length);
 assert.equal(nachher.scans,n?1:0);assert.equal(nachher.visits,m.components.length);assert.equal(nachher.lookups,n);
 assert.equal(JSON.parse(b).sheets[3].rows.length,m.components.length);
 ergebnisse.push({raeume:n,bauteile:m.components.length,modus,scans:[vorher.scans,nachher.scans],besuche:[vorher.visits,nachher.visits],bytes:Buffer.byteLength(b),sha256:crypto.createHash('sha256').update(b).digest('hex')});
}
console.log('PASS #151: vollständige Berichtssnapshots bytegleich; '+JSON.stringify(ergebnisse));
