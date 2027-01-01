const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
// Actual work, not the number of calls to the cached getters.
let quelle=fs.readFileSync('core.js','utf8');
for(const [f,k] of [['geometry(room)','geometrie'],['wallContacts(model,r,w,geometrieLesen=geometry)','kontakte'],['wandAbschnitteBerechnen(model,r,w,kontext=null)','abschnitte']]){
 const suchtext='function '+f+'{';assert.equal(quelle.split(suchtext).length,2,f);quelle=quelle.replace(suchtext,suchtext+'globalThis.zaehler.'+k+'++;');
}
const ctx=vm.createContext({zaehler:{geometrie:0,kontakte:0,abschnitte:0}});vm.runInContext(quelle+';this.C=Core;',ctx);
const C=ctx.C,clone=x=>JSON.parse(JSON.stringify(x)),modell={...C.initial(),version:12,rooms:[],components:[]};
for(let i=0;i<12;i++){
 const r=C.freshRoom('Neutral '+i,5*(i%4),4*Math.floor(i/4),4,3);r.id='neutral-'+i;r.confirmed=true;r.review={geometry:true,objects:true,thermal:true,noRadiator:true};
 for(const w of C.geometry(r).walls)r.walls[w.id]={u:1,boundary:'outside',neighborT:20};modell.rooms.push(r);
}
const vorher=clone(modell);for(const r of vorher.rooms)Object.assign(r.review,{geometry:false,objects:false,thermal:false});
function pruefen(nachher,alt){for(const k of Object.keys(ctx.zaehler))ctx.zaehler[k]=0;const unveraendert=JSON.stringify([nachher,alt]);let fehler=null;try{C.assertRoomReviewLocks(nachher,alt);}catch(e){fehler=e.message;}assert.equal(JSON.stringify([nachher,alt]),unveraendert);return {fehler,zaehler:{...ctx.zaehler}};}
const ok=pruefen(modell,vorher);assert.equal(ok.fehler,null);assert.deepEqual(ok.zaehler,{geometrie:24,kontakte:96,abschnitte:96});
const faelle=[{nachher:modell,alt:vorher,erlaubt:true}];
for(const fehler of [m=>m.rooms[10].confirmed=false,m=>m.rooms[11].walls.n0.u=0,m=>m.rooms[5].review.objects=false,m=>m.rooms[9].review.geometry=false]){
 const ungueltig=clone(modell);fehler(ungueltig);assert.notEqual(pruefen(ungueltig,vorher).fehler,null);faelle.push({nachher:ungueltig,alt:vorher,erlaubt:false});
}
// All flags already false: no new reviews, so do not compute any geometry.
const keine=pruefen(vorher,vorher);assert.equal(keine.fehler,null);assert.deepEqual(keine.zaehler,{geometrie:0,kontakte:0,abschnitte:0});faelle.push({nachher:vorher,alt:vorher,erlaubt:true});
const py=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys
s=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');p=importlib.util.module_from_spec(s);s.loader.exec_module(p)
original=p.geometry;count=0
def zaehle(r):
 global count
 count+=1
 return original(r)
p.geometry=zaehle
out=[]
for f in json.load(sys.stdin):
 count=0;vor=json.dumps(f,sort_keys=True)
 try:p.assert_room_review_locks(f['nachher'],f['alt']);p.assert_new_room_reviews(f['nachher'],f['alt']);erlaubt=True
 except ValueError:erlaubt=False
 assert json.dumps(f,sort_keys=True)==vor
 out.append({'erlaubt':erlaubt,'geometrie':count})
print(json.dumps(out))`],{input:JSON.stringify(faelle),encoding:'utf8'});
assert.equal(py.status,0,py.stderr);const ergebnis=JSON.parse(py.stdout);assert.deepEqual(ergebnis.map(x=>x.erlaubt),faelle.map(x=>x.erlaubt));assert.equal(ergebnis[0].geometrie,24);assert.equal(ergebnis.at(-1).geometrie,0);
console.log('PASS 12 rooms / 36 new reviews: 24 JS and Python geometry builds; 96 JS contacts and sections; rejected locks, unchanged models, no work without new approvals.');
