/* Neutral import/roundtrip and JS/Python contract for independent thermal rows. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const read=f=>fs.readFileSync(f,'utf8'),load=(file,name)=>vm.runInContext(read(file)+';this.'+name+'='+name+';',ctx);
const ctx=vm.createContext({});load('core.js','Core');load('reports.js','Reports');load('project-storage.js','ProjectStorage');
const C=ctx.Core,R=ctx.Reports;
vm.runInContext(read('studio/model/shared/thermische-messquelle.mjs').replace('export {ThermischeMessquelle};','')+'\nconst {types}=Core;\n'+read('ui.js').match(/ function validate\(m\)\{[\s\S]*?return m;\}/)[0]+';this.validate=validate;',ctx);
const unpack=()=>JSON.parse(read('tests/referenzfaelle/vollfenster-rundung.fixture'));
const modern=()=>{const m=unpack();m.version=13;m.windowThermalMode='pauschal';m.rooms[0].review.thermal=true;return m;};
const storageData=new Map(),storage={getItem:k=>storageData.get(k)??null,setItem:(k,v)=>storageData.set(k,v)},ps=ctx.ProjectStorage.create(storage,{validate:ctx.validate});
const roundtrip=m=>{const parsed=ps.parseProject(JSON.stringify(m));assert.equal(JSON.stringify(parsed),JSON.stringify(m));assert.equal(ps.saveActive(parsed).ok,true);const reloaded=ps.loadActive().model;assert.equal(JSON.stringify(reloaded),JSON.stringify(m));return reloaded;};
const report=(m,mode='design',live={})=>R.designSnapshot(m,mode,live,'test',new Date('2027-01-02T00:00:00Z')).sheets.find(s=>s.name==='Wärmeflächen').rows;
const close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<.011,a+' != '+b);
const models=[],expected=[];
for(const id of ['demo-window','ceil','floor','air','p0','ceil-patch-0','air_infiltration','air_window','air_mechanical']){
 const m=modern(),r=m.rooms[0];r.ceilPatches=[{name:'Neutral',x:0,y:0,width:.5,height:.5,u:.8}];
 if(id.startsWith('air_'))r.ventilation={design:{infiltration:.3,window:.1,mechanicalFlow:8,recovery:40}};
 const base=C.calc(m).rooms[0];m.components[0].id=id;const landed=roundtrip(m),norm=C.calc(landed).rooms[0];
 assert.equal(norm.thermalReview.released,true);close(norm.load,base.load);
 const live={temps:{demo:22},outside:4},row=C.calc(landed,'live',live).rooms[0],surface=report(landed,'live',live);
 assert.equal(new Set(norm.details.map(C.waermeDetailSchluessel)).size,norm.details.length);
 assert.equal(new Set(C.waermeDetailKennungen(norm.details).values()).size,norm.details.length);
 const win=surface.find(d=>d[1]==='Fenster 1');assert.equal(win[3],'m²');close(win[11],norm.details.find(d=>d.c).q);close(win[12],row.details.find(d=>d.c).q);
 // Arrow-detail selection is unambiguous in the consuming view as well.
 for(const a of C.heatFlowArrows(landed,C.calc(landed))){const d=norm.details.find(d=>C.waermeDetailKennungen(norm.details).get(d)===a.detail);assert.ok(d);assert.ok(C.waermestromDetailText(C.calc(landed),'demo',a.detail)?.includes(d.name));}
 models.push(landed);expected.push({design:norm.load,current:row.load,details:Object.fromEntries([...C.waermeDetailKennungen(row.details)].map(([d,key])=>[key,d.q]))});
}
// Symbolic boundary values retain their documented meaning, even after import
// of a distant room with the same ID. A normal named room reference is retained.
const room=(id,x=50)=>{const a=C.freshRoom('Neutraler anderer Raum',x,50,4,3);Object.assign(a,{id,temp:5,actual:5,confirmed:true,review:{geometry:true,objects:true,thermal:true,noRadiator:true}});for(const w of C.geometry(a).walls)a.walls[w.id]={u:1,boundary:'outside',neighborT:20,thickness:.25};return a;};
for(const id of ['neighbor','outside','adiabatic','unrelated']){
 const m=modern(),r=m.rooms[0],other=room('unrelated');m.rooms.push(other);for(const w of Object.values(r.walls)){w.boundary=id;w.neighborT=20;}
 const original=C.calc(m).rooms[0].load,oldSig=JSON.stringify(C.roomReviewShape(m,r,'thermal'));
 other.id=id;const landed=roundtrip(m),row=C.calc(landed).rooms[0],live={temps:{demo:22,[id]:5},outside:4},current=C.calc(landed,'live',live).rooms[0],surface=report(landed,'live',live);
 close(row.load,original);assert.equal(row.thermalReview.released,true);assert.equal(JSON.stringify(C.roomReviewShape(landed,landed.rooms[0],'thermal')),oldSig);
 const t=id==='outside'?-10:id==='unrelated'?5:20,label=id==='outside'?'Außen':id==='adiabatic'?'Kein Wärmeaustausch':id==='unrelated'?other.name:'Feste Nachbartemperatur';
 for(const d of row.details.filter(d=>d.w))assert.equal(d.ref,t);
 if(id==='neighbor')for(const w of C.geometry(landed.rooms[0]).walls)assert.equal(C.classifyWallDefault(landed,landed.rooms[0],w),'neighbor');
 for(const d of surface.filter(d=>d[0]==="1. "+r.name&&d[2]))assert.equal(d[8],label);
 models.push(landed);expected.push({design:row.load,current:current.load,details:Object.fromEntries([...C.waermeDetailKennungen(current.details)].map(([d,key])=>[key,d.q]))});
}
// A genuine shared wall still uses the contacted room even when its ID equals
// a fixed boundary keyword. Boundary words alone do not form the connection.
for(const id of ['neighbor','outside','adiabatic','unbekannt']){
 const m=modern(),a=room('demo',0),b=room(id,4.25);
 a.rects=[[0,0,4,3]];b.rects=[[4.25,0,4,3]];a.temp=a.actual=20;
 m.rooms=[a,b];m.components=[];
 for(const r of m.rooms)for(const w of C.geometry(r).walls)r.walls[w.id]={u:1,boundary:'outside',neighborT:20,thickness:.25};
 const landed=roundtrip(m),row=C.calc(landed).rooms[0],current=C.calc(landed,'live',{temps:{demo:22,[id]:5},outside:4}).rooms[0];
 assert.equal(row.thermalReview.released,true);assert.ok(row.details.some(d=>d.section?.contact?.r.id===id&&d.ref===5));
 models.push(landed);expected.push({design:row.load,current:current.load,details:Object.fromEntries([...C.waermeDetailKennungen(current.details)].map(([d,key])=>[key,d.q]))});
}
const unbekannt=modern();unbekannt.rooms.push(room('unbekannt'));unbekannt.rooms[0].review.thermal=false;
const ersteWand=Object.keys(unbekannt.rooms[0].walls)[0];unbekannt.rooms[0].walls[ersteWand].boundary='unbekannt';
const offen=roundtrip(unbekannt),offenResult=C.calc(offen).rooms[0];
assert.ok(offenResult.thermalReview.issues.some(i=>i.code==='boundary-invalid'&&i.id===ersteWand));assert.equal(offenResult.load,null);
models.push(offen);expected.push(null);
const py=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys
spec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
out=[]
for m in json.load(sys.stdin):
 mod.validate(m)
 mod.assert_new_room_reviews(m, None)
 temps={r['id']:22 if r['id']=='demo' else 5 for r in m['rooms']}
 out.append(mod.calculate(m,temps,{},4)['demo'])
print(json.dumps(out))`],{input:JSON.stringify(models),encoding:'utf8'});
assert.equal(py.status,0,py.stderr);
for(const [i,result] of JSON.parse(py.stdout).entries()){
 const exp=expected[i];if(!exp){assert.equal(result.thermalReview.released,false);assert.equal(result.design_w,null);assert.ok(result.thermalReview.issues.some(i=>i.code==='boundary-invalid'&&i.id===ersteWand));continue;}assert.equal(result.thermalReview.released,true);close(result.design_w,exp.design);close(result.load,exp.current);
 assert.deepEqual(Object.keys(result.components_w).sort(),Object.keys(exp.details).sort());for(const [key,value] of Object.entries(exp.details))close(result.components_w[key],value);
}
console.log('PASS #204/#205: '+models.length+' neutrale Import-/Speicherfälle, eindeutige Teilströme und Norm-/Live-Berichtszeilen, JS/Python-Parität, unveränderte feste Gegentemperaturen.');
