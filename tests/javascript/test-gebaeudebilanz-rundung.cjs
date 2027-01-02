/* #229: room presentation rounding does not become an input to the building balance. */
const assert=require('node:assert/strict'),fs=require('node:fs'),{spawnSync}=require('node:child_process');
const C=Function(fs.readFileSync('core.js','utf8')+';return Core')();
const clone=x=>JSON.parse(JSON.stringify(x));
function modell(werte){
 const m=C.initial();Object.assign(m,{version:13,rooms:[],components:[],outside:20,currentOutside:20});
 for(const [i,watt] of werte.entries()){
  const r=C.freshRoom('Neutral '+i,10*i,0,4,3);
  Object.assign(r,{id:'neutral-'+i,temp:20,actual:20,confirmed:true,ceilU:1,ceilT:20-watt/12,floorU:1,floorT:20,review:{geometry:true,objects:true,thermal:true,noRadiator:true}});
  for(const w of C.geometry(r).walls)r.walls[w.id]={u:1,boundary:'outside',neighborT:20,thickness:.25};
  m.rooms.push(r);
 }
 return m;
}
const a=modell(Array(50).fill(129.004)),b=modell(Array(50).fill(129.006)),c=modell([...Array(25).fill(129.004),...Array(25).fill(-129.006)]);
const released=clone(a);released.rooms[0].review.thermal=false;
const missing=clone(a),negative=modell(Array(50).fill(-129.004));
const faelle=[{m:a},{m:b},{m:c},{m:released},{m:missing,fehlend:true},{m:negative}];
const rounded=x=>x===null?null:Number(x.toFixed(2));
for(const f of faelle){
 const m=f.m;f.temps=Object.fromEntries(m.rooms.map((r,i)=>[r.id,f.fehlend&&i===0?null:20]));
 const raw=JSON.stringify(m),design=C.calc(m,'design'),live=C.calc(m,'live',{temps:f.temps,outside:20});
 f.total={load:rounded(live.total),design_w:rounded(design.total),net_w:rounded(live.netTotal),design_net_w:rounded(design.netTotal)};
 f.rows=Object.fromEntries(design.rooms.map((r,i)=>[r.r.id,{load:rounded(live.rooms[i].load),design_w:rounded(r.load),net_w:rounded(live.rooms[i].total),design_net_w:rounded(r.total),preliminaryLoad:rounded(r.thermalReview.preliminaryLoad)}]));
 assert.equal(JSON.stringify(m),raw);
}
assert.equal(faelle[0].total.design_w,6450.2);assert.equal(faelle[1].total.design_w,6450.3);
assert.equal(faelle[2].total.design_w,3225.1);assert.equal(faelle[2].total.design_net_w,-.05);
assert.equal(faelle[3].total.design_w,null);assert.equal(faelle[4].total.load,null);assert.equal(faelle[5].total.design_w,0);assert.equal(faelle[5].total.design_net_w,-6450.2);
const py=spawnSync(process.env.THERMOBUILDER_PYTHON||process.env.PYTHON||'python',['-c',`import importlib.util,json,sys
spec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
for f in json.load(sys.stdin):
 m=f['m']; p.validate(m); p.assert_new_room_reviews(m,{'rooms':[],'components':[]})
 before=json.dumps(m,sort_keys=True)
 actual=p.calculate(m,f['temps'],{},m['outside'])
 assert json.dumps(m,sort_keys=True)==before
 for k,v in f['total'].items(): assert actual['__total__'][k]==v,(k,actual['__total__'][k],v)
 for r,expected in f['rows'].items():
  row=actual[r]
  for k,v in expected.items(): assert (row['thermalReview']['preliminaryLoad'] if k=='preliminaryLoad' else row[k])==v,(r,k,v,row)
print('PASS #229 HA validate/release/calculate: 50 released rooms; 6450.20 W and 6450.30 W (rather than rounded room sums 6450.00/6450.50); signed loss/gain, no-heating, unknown live and unapproved rooms, rounded room/preliminary output unchanged.')`],{input:JSON.stringify(faelle),encoding:'utf8',maxBuffer:10e6});
assert.equal(py.status,0,py.stderr);console.log(py.stdout.trim());
