/* #228: zero demand must not require heating-mode supply/return or be reported as a missing flow target. */
const fs=require('node:fs'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const {Core,Reports}=Function(fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('reports.js','utf8')+';return {Core,Reports}')();
const modell=Core.initial(),raum=modell.rooms[0];
Object.assign(modell,{outside:20,currentOutside:20,flow:20,return:20});Object.assign(raum,{ceilT:20,floorT:20,temp:20,actual:20,confirmed:true});
const faelle=[];
for(const [art,anpassung,bedarf,hydraulik,kurve] of [
 ['aus',{},0,'off','off'],
 ['positiv',{outside:0},null,'invalid-temperatures','invalid'],
 ['unbekannt',{geometryOnly:true},null,'missing-load','infeasible'],
 ['aktiv_aus',{flow:55,return:45},0,'off','off'],
 ['aktiv_positiv',{outside:0,flow:75,return:65},null,'ok','ok'],
 ['fehlerhafte_temperaturen',{flow:10,return:30},0,'off','invalid'],
]){
 const m={...JSON.parse(JSON.stringify(modell)),...anpassung},rad=m.components.find(c=>c.type==='radiator'),rr=Core.calc(m,'design'),r=rr.rooms[0],optionen={ruecklaufArt:'spread',spreizung:m.flow-m.return,maxVorlauf:90};
 const hd=Core.hydraulicDesign(m,r,rad),inv=Core.heiztemperaturAusRaumlast(m,rr,optionen),heat=Core.heatCurve(m,m.outside,optionen.spreizung,90);
 if(bedarf===0)assert.equal(r.load,0);else if(art==='unbekannt')assert.equal(r.load,null);else assert.ok(r.load>0);
 assert.equal(hd.status,hydraulik,art);assert.equal(inv.status,kurve,art);assert.equal(heat.status,kurve,art);
 if(hydraulik==='off'){
  assert.equal(hd.designFlow,0);assert.equal(hd.load,0);assert.equal(hd.valve.status,'off');
  if(art==='aus'){assert.equal(r.power,0);assert.equal(hd.total,0);assert.equal(hd.spread,0);}
  if(art==='fehlerhafte_temperaturen'){assert.equal(r.power,null);assert.equal(hd.total,null);assert.equal(hd.spread,null);assert(r.warnings.some(x=>x.includes('Vorlauf/Rücklauf im Heizbetrieb prüfen')));}
 }else if(hydraulik!=='ok')assert.equal(hd.designFlow,undefined);
 if(art==='unbekannt')assert.throws(()=>Reports.designSnapshot(m),/gesperrt/);
 else{
  const b=Reports.designSnapshot(m,'design',{},'test',new Date('2027-01-02T00:00:00Z')),hz=b.sheets[4].rows[0],k=b.sheets[6].rows.find(r=>r[0]===m.outside);
  assert.equal(hz[15],hydraulik==='off'?0:hydraulik==='ok'?hd.designFlow:null);
  if(hydraulik==='off'){assert.equal(hz[26],'Kein Heizbedarf');assert.equal(hz[27],'Kein Durchfluss erforderlich');assert.equal(hz[22],'');}
  if(hydraulik==='invalid-temperatures')assert.equal(hz[26],'Unplausibler Vor-/Rücklauf');
  if(kurve==='off'){assert.equal(k[5],'Heizung aus');assert.deepEqual(k.slice(1,4),[0,null,null]);}
  if(kurve==='invalid')assert.equal(k[5],'Ungültige Eingaben');
 }
 faelle.push({m,art,optionen,load:r.load,power:r.power,inv});
}
// With released thermal data but unconfirmed emitter ratings, off does not fabricate capacity or hide separate issues.
const neu=JSON.parse(JSON.stringify(modell));neu.version=10;neu.rooms[0].review={geometry:true,thermal:true};for(const w of Core.geometry(neu.rooms[0]).walls)Core.setWallProperty(neu,neu.rooms[0],w,'u',1);
const radiator=neu.components.find(c=>c.type==='radiator');radiator.radiatorNominalConfirmed=false;neu.components[0].confirmed=true;
const rr=Core.calc(neu,'design');assert.equal(rr.rooms[0].thermalReview.emitterReady,false);assert.equal(rr.rooms[0].load,0);
const off=Core.hydraulicDesign(neu,rr.rooms[0],radiator);assert.equal(off.status,'off');assert.equal(off.designFlow,0);assert.equal(off.total,null);assert.ok(off.issues.length);
// Check the Python calculation and inverse using the identical neutral models, not JS-derived temperatures.
const py=spawnSync(process.env.THERMOBUILDER_PYTHON||process.env.PYTHON||'python',['-c',`import importlib.util,json,sys
spec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
a=[]
for f in json.load(sys.stdin):
 m=f['m'];r=m['rooms'][0];p.validate(m);q=p.calculate(m,{r['id']:r['temp']},{},m['outside'])[r['id']];q2={'total':q['design_w'],'rooms':[{'r':r,'T':r['temp'],'load':q['design_w']}]};a.append([q['design_w'],q['radiator_power_w'],p.heiztemperatur_aus_raumlast(m,q2,f['optionen'])])
print(json.dumps(a))`],{input:JSON.stringify(faelle),encoding:'utf8'});
assert.equal(py.status,0,py.stderr);
for(const [i,[load,power,inv]] of JSON.parse(py.stdout).entries()){
 const f=faelle[i];for(const [a,b] of [[load,f.load],[power,f.power]]){if(b===null)assert.equal(a,null,f.art);else assert.ok(Math.abs(a-b)<=.0051,f.art+': '+a+' vs '+b);}
 assert.equal(inv.status,f.inv.status,f.art);if(f.inv.flow===null)assert.equal(inv.flow,null);else assert.ok(Math.abs(inv.flow-f.inv.flow)<.001);
}
console.log('PASS #228: actual JS/Python neutral room/parity, known zero target, reported heating off, positive-load invalid, unknown-load missing, active flow, separate emitter/temperature diagnostics.');
