const fs=require('node:fs'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const Core=Function(fs.readFileSync('core.js','utf8')+';return Core')();
const clone=x=>JSON.parse(JSON.stringify(x)),close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<.011,a+' != '+b);
const model=Core.initial(),r=model.rooms[0];Object.assign(model,{outside:-9.4,currentOutside:5,version:10,components:[]});
Object.assign(r,{confirmed:true,temp:20,actual:20,ceilU:1.2,floorU:.8,ceilT:13,floorT:30,review:{geometry:true,thermal:true,noRadiator:true},ceilPatches:[{name:'Neutral partial surface',x:0,y:0,width:1,height:3,u:.5}]});
for(const w of Core.geometry(r).walls)r.walls[w.id]={u:1,boundary:'adiabatic',neighborT:20};
const fixed=clone(model);
assert.equal(Core.requiredProjectVersion(fixed),10);
const original=Core.calc(fixed,'design').rooms[0];assert.equal(original.thermalReview.released,true);close(original.details.find(x=>x.id==='ceil').q,75.6);close(original.details.find(x=>x.id==='floor').q,-96);
r.ceilRef='outside';r.floorRef='outside';
assert.equal(Core.requiredProjectVersion(model),11);assert.throws(()=>Core.assertThermalAreas(model));
assert.throws(()=>Core.assertRoomReviewLocks(model,fixed),/Gesperrte/);
Core.upgradeProjectVersion(model);Core.assertThermalAreas(model);assert.deepEqual(Core.roomReleaseIssues(model,r),[]);
const conductance={ceil:9*1.2,'ceil-patch-0':3*.5,floor:12*.8};
function verify(mode,ext,live={}){
 const row=Core.calc(model,mode,live).rooms[0];assert.equal(row.thermalReview.released,true);
 for(const [id,H] of Object.entries(conductance)){const d=row.details.find(x=>x.id===id);assert.equal(d.ref,ext);assert.equal(d.refZone,undefined);ext===null?assert.equal(d.q,null):close(d.q,H*(20-ext));}
 if(ext!==null){close(row.total,row.details.reduce((s,d)=>s+d.q,0));const arrows=Core.heatFlowArrows(model,Core.calc(model,mode,live));for(const id of Object.keys(conductance)){const a=arrows.find(q=>q.detail===id);assert.ok(a);assert.equal(Math.sign(a.q),Math.sign(20-ext));assert.equal(Math.sign(a.to[2]-a.from[2]),Math.sign(a.q)*(id==='floor'?-1:1));}}
 else assert.equal(row.total,null);
 return row;
}
const design=verify('design',-9.4),sim=verify('sim',5),live=verify('live',0,{temps:{demo:20},outside:0}),warm=verify('live',30,{temps:{demo:20},outside:30}),missing=verify('live',null,{temps:{demo:20},outside:null});
assert.equal(r.ceilT,13);assert.equal(r.floorT,30);
const liveUndefined=Core.calc(model,'live',{temps:{demo:20}}).rooms[0];assert.equal(liveUndefined.details.find(x=>x.id==='ceil').q,null);
const prior=clone(model);delete prior.rooms[0].floorRef;const fallback=Core.calc(prior,'design').rooms[0];close(fallback.details.find(x=>x.id==='floor').q,-96);
const zone=clone(model);zone.thermalZones=[{id:'ref-neutral',name:'Neutral zone',kind:'attic',mode:'fixed',temp:15,actual:10,outdoorH:null,sensor:''}];zone.rooms[0].ceilRef='ref-neutral';Core.assertThermalAreas(zone);close(Core.calc(zone,'design').rooms[0].details.find(d=>d.id==='ceil').q,54);
const bad=clone(model);bad.rooms[0].ceilRef='absent';assert.throws(()=>Core.assertThermalAreas(bad));
const py=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys
spec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py')
x=importlib.util.module_from_spec(spec);spec.loader.exec_module(x)
m=json.load(sys.stdin);x.validate(m)
old=json.loads(json.dumps(m));old['version']=10
try: x.validate(old)
except ValueError: pass
else: raise AssertionError('old format allowed')
results=[]
for ext in [0,30,None]:
 results.append(x.calculate(m,{'demo':20},{},ext)['demo'])
print(json.dumps(results))`],{input:JSON.stringify(model),encoding:'utf8'});
assert.equal(py.status,0,py.stderr);
const rows=JSON.parse(py.stdout);
for(const [i,row] of [live,warm,missing].entries()){const back=rows[i];assert.equal(back.thermalReview.released,true);close(back.design_w,design.load);row.total===null?assert.equal(back.net_w,null):close(back.net_w,row.total);for(const d of row.details)if(d.id in conductance)d.q===null?assert.equal(back.components_w[d.id],null):close(back.components_w[d.id],d.q);}
console.log('PASS format 11 explicit outside reference, signed ceiling/floor/patch flows, design/simulation/live 0 C and missing, existing fixed and zone references, room lock, JS/Python parity.');
