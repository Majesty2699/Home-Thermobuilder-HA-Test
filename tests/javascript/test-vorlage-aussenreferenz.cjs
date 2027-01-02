const fs=require('node:fs'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const [Core,TemplateTools]=Function(fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('templates.js','utf8')+';return [Core,TemplateTools]')();
const clone=x=>JSON.parse(JSON.stringify(x)),close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<.001,a+' != '+b);
const neutral=version=>{const m=Core.initial(),r=m.rooms[0];Object.assign(m,{version,outside:-10,currentOutside:0,components:[]});Object.assign(r,{confirmed:true,temp:20,actual:20,ceilU:1,floorU:1,ceilT:20,floorT:20,review:{geometry:true,thermal:true,noRadiator:true,...(version>=12?{objects:true}:{})}});for(const w of Core.geometry(r).walls)r.walls[w.id]={u:1,boundary:'adiabatic',neighborT:20};return m;};
const storageData={},storage={getItem:k=>storageData[k],setItem:(k,v)=>storageData[k]=v},paritaet=[];
for(const version of [11,12,13])for(const [ceilRef,floorRef] of [['outside','outside'],['outside',undefined],['neutral-zone','outside'],[undefined,undefined]])for(const spiegeln of [false,true]){
 const source=neutral(version),r=source.rooms[0];
 source.thermalZones=[{id:'neutral-zone',name:'Neutraler Bereich',kind:'attic',mode:'fixed',temp:15,actual:15,outdoorH:null,sensor:''}];
 if(ceilRef!==undefined)r.ceilRef=ceilRef;if(floorRef!==undefined)r.floorRef=floorRef;
 r.sensor='sensor.private_fixture';r.thermostat='climate.private_fixture';
 const original=JSON.stringify(source),template=TemplateTools.newTemplate(source,{room:r.id},'Neutral');
 TemplateTools.writeTemplates(storage,[template]);const [stored]=TemplateTools.readTemplates(storage);
 const aussen=ceilRef==='outside'||floorRef==='outside';
 assert.equal(JSON.parse(storageData['thermobuilder-templates-v11']).length,aussen?1:0);
 assert.equal(JSON.parse(storageData['thermobuilder-templates-v1']).length,aussen?0:1);
 assert.equal(JSON.stringify(source),original);assert.ok(!JSON.stringify(stored).includes('neutral-zone'));assert.ok(!JSON.stringify(stored).includes('private_fixture'));
 assert.equal(stored.room.ceilRef,ceilRef==='outside'?'outside':undefined);assert.equal(stored.room.floorRef,floorRef==='outside'?'outside':undefined);
 const target={...neutral(1),rooms:[]};const copied=TemplateTools.createRoom(target,stored,spiegeln);
 assert.equal(target.version,aussen?11:1);assert.equal(copied.confirmed,false);assert.equal(copied.review,undefined);assert.equal(copied.sensor,'');assert.equal(copied.thermostat,'');
 assert.equal(copied.ceilT,20);assert.equal(copied.floorT,20);
 copied.confirmed=true;copied.review={geometry:true,thermal:true,noRadiator:true};Core.upgradeProjectVersion(target);
 const roundtrip=clone(target);Core.assertThermalAreas(roundtrip);const room=roundtrip.rooms[0],design=Core.calc(roundtrip,'design').rooms[0],live=Core.calc(roundtrip,'live',{temps:{[room.id]:20},outside:0}).rooms[0];
 assert.equal(design.thermalReview.released,true);assert.equal(live.thermalReview.released,true);
 for(const [key,ref] of [['ceil',ceilRef],['floor',floorRef]]){
  close(design.details.find(x=>x.id===key).q,ref==='outside'?360:0);close(live.details.find(x=>x.id===key).q,ref==='outside'?240:0);
 }
 paritaet.push({model:roundtrip,ceil:ceilRef==='outside'?240:0,floor:floorRef==='outside'?240:0});
}
const py=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys
spec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py')
x=importlib.util.module_from_spec(spec);spec.loader.exec_module(x)
for row in json.load(sys.stdin):
 m=row['model'];x.validate(m);rid=m['rooms'][0]['id'];res=x.calculate(m,{rid:20},{},0)[rid]
 assert res['thermalReview']['released'] and res['components_w']['ceil']==row['ceil'] and res['components_w']['floor']==row['floor'],res
print('PASS Python backend',24)`],{input:JSON.stringify(paritaet),encoding:'utf8'});
assert.equal(py.status,0,py.stderr);console.log(py.stdout.trim());
console.log('PASS 24 source format 11–13 template storage, reinsert/mirror cases: outside references reproduce 360 W design, 240 W live; fixed/local-zone references remain non-transferred; no review or binding copied.');
