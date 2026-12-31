
/* B17–B19 regression tests: manufacturer data, fan, hydraulics, heating curve. */
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.Core=Core;',ctx);
const C=ctx.Core,near=(v,x,t=1e-6)=>assert.ok(Math.abs(v-x)<t,v+' != '+x),clone=x=>JSON.parse(JSON.stringify(x));
const m=C.initial(),r=m.rooms[0],rad=m.components.find(c=>c.type==='radiator');
near(C.radiatorPower(rad,55,45,20),1000*.6**1.3);
const load=C.calc(m).total,base=C.calc(m).rooms[0].power;
C.applyRadiatorReference(rad,'22');near(rad.qn,1709);near(rad.n,1.336);C.validateHeating(rad);
rad.width=1.2;C.applyRadiatorReference(rad,'22');near(rad.qn,2050.8);
rad.height=.54;assert.throws(()=>C.applyRadiatorReference(rad,'22'));rad.height=.6;
assert.equal(C.calc(m).total,load);
rad.fanCurve={enabled:true,extraQN:300,n:1,source:'Estimated'};
C.validateHeating(rad);near(C.radiatorPower(rad,75,65,20),2350.8);near(C.radiatorPower(rad,55,45,20)-C.radiatorPower(rad,55,45,20,false),180);near(C.radiatorPower(rad,20,20,20),0);
rad.fanCurve.enabled=false;near(C.radiatorPower(rad,75,65,20),2050.8);rad.fanCurve.enabled=true;
let v={valve:'Fixture valve, 2K',dpKPa:10,curve:C.parseValveCurve('1; 0,10\n2; 0.20\n3; 0.30')};rad.hydraulic=v;C.validateHeating(rad);
assert.throws(()=>C.parseValveCurve('3:0.1'));assert.throws(()=>C.parseValveCurve('3;0.1bad'));
let match=C.valveMatch(50,v);assert.equal(match.setting,'2');near(match.requiredKv,.05/Math.sqrt(.1));near(match.flow,1000*.2*Math.sqrt(.1));
assert.equal(C.valveMatch(1000,v).status,'insufficient');assert.equal(C.valveMatch(50,{...v,dpKPa:null}),null);
let bad=clone(rad);bad.hydraulic.curve=[['1',.1],['1',.2]];assert.throws(()=>C.validateHeating(bad));bad=clone(rad);bad.fanCurve.extraQN=-1;assert.throws(()=>C.validateHeating(bad));
m.flow=65;m.return=55;
let rr=C.calc(m).rooms[0],hd=C.hydraulicDesign(m,rr,rad);assert.equal(hd.status,'ok');near(hd.load,rr.load);near(hd.designFlow,rr.load/(1.163*10));assert.ok(hd.valve);
const other={...clone(rad),id:'demo-radiator2',qn:rad.qn/2,fanCurve:{...rad.fanCurve,enabled:false}};
m.components.push(other);rr=C.calc(m).rooms[0];const a=C.hydraulicDesign(m,rr,rad),b=C.hydraulicDesign(m,rr,other);near(a.load+b.load,rr.load);near(a.designFlow+b.designFlow,rr.load/(1.163*10));assert.ok(a.load>b.load);
m.components.pop();const cold=C.heatCurve(m,-10,10,90),warm=C.heatCurve(m,10,10,90);assert.equal(cold.status,'ok');assert.equal(warm.status,'ok');assert.ok(cold.flow>warm.flow);near(cold.flow-cold.return,10);assert.equal(cold.limiting,r.name);near(C.radiatorPower(rad,cold.flow,cold.return,r.temp),cold.load,1e-3);
assert.equal(C.heatCurve(m,-50,10,35).status,'infeasible');assert.equal(C.heatCurve(m,-10,0,90).status,'invalid');
const noR=clone(m);noR.components=noR.components.filter(c=>c.type!=='radiator');assert.equal(C.heatCurve(noR,-10,10,90).status,'infeasible');
const allOff=clone(m);allOff.rooms[0].ceilT=allOff.rooms[0].floorT=20;assert.equal(C.heatCurve(allOff,20,10,90).status,'off');
assert.equal(C.hydraulicDesign({...m,return:m.flow},rr,rad).status,'invalid-temperatures');
assert.ok(base>0);console.log('PASS B17–B19: passive/fan curves, catalog, valve, load shares, fixed spread curve, missing capacity and invalid conditions.');

vm.runInContext(fs.readFileSync('templates.js','utf8')+';this.T=TemplateTools;',ctx);
rad.fanCurve.extraUnknown='sensor.private_fixture';rad.hydraulic.extraUnknown='sensor.private_fixture';rad.entity='sensor.private_fixture';
const templ=ctx.T.captureComponent(rad);
assert.equal(templ.component.fanCurve.extraQN,rad.fanCurve.extraQN);assert.equal(templ.component.hydraulic.dpKPa,null);assert.equal(templ.component.hydraulic.curve.length,3);assert.ok(!JSON.stringify(templ).includes('private_fixture'));
const copied=ctx.T.createComponent(m,templ,r.id,'s0');assert.equal(copied.radiatorReference.type,'22');assert.equal(copied.fanCurve.n,1);assert.equal(copied.hydraulic.dpKPa,null);assert.equal(copied.qn,rad.qn);assert.equal(rad.hydraulic.dpKPa,10);
console.log('PASS radiator template keeps thermal reference, fan and valve curve; local valve pressure and HA IDs are not copied.');

const ec=C.eclipseValve();assert.equal(ec.dpKPa,null);assert.equal(ec.curve.length,15);assert.equal(C.valveMatch(50,ec).status,'pressure-unverified');
ec.dpKPa=10;assert.equal(C.valveMatch(49,ec).setting,'5');assert.equal(C.valveMatch(49,ec).flow,50);assert.equal(C.valveMatch(99,ec).status,'pressure-range');assert.equal(C.valveMatch(101,ec).status,'pressure-range');
ec.dpKPa=15;assert.equal(C.valveMatch(100,ec).setting,'10');assert.equal(C.valveMatch(101,ec).setting,'11');assert.equal(C.valveMatch(151,ec).status,'insufficient');
ec.dpKPa=61;assert.equal(C.valveMatch(40,ec).status,'pressure-range');
ec.dpKPa=60;assert.equal(C.valveMatch(40,ec).status,'ok');
const aq=C.oventropAqVentil();assert.equal(aq.dpKPa,null);assert.equal(aq.curve.length,17);
assert.deepEqual(clone(aq.curve[12]),['13',130,10,60]);assert.deepEqual(clone(aq.curve[13]),['14',140,15,60]);
assert.equal(C.valveMatch(130,aq).status,'pressure-unverified');
aq.dpKPa=10;assert.equal(C.valveMatch(130,aq).setting,'13');assert.equal(C.valveMatch(130.1,aq).status,'pressure-range');
aq.dpKPa=15;assert.equal(C.valveMatch(130.1,aq).setting,'14');assert.equal(C.valveMatch(170,aq).setting,'17');assert.equal(C.valveMatch(170.1,aq).status,'insufficient');
aq.dpKPa=60;assert.equal(C.valveMatch(90,aq).status,'ok');aq.dpKPa=60.1;assert.equal(C.valveMatch(90,aq).status,'pressure-range');aq.dpKPa=150;assert.equal(C.valveMatch(90,aq).status,'pressure-range');
rad.hydraulic=aq;C.validateHeating(rad);const aqCopy=ctx.T.captureComponent(rad);assert.equal(aqCopy.component.hydraulic.dpKPa,null);assert.equal(aqCopy.component.hydraulic.curve.length,17);
console.log('PASS Oventrop AQ source, 130 l/h boundary, missing and conservative noise pressure bounds and portable curve.');
const userFlow={mode:'flow',valve:'Fixture flow valve',dpKPa:15,curve:C.parseValveCurve('1; 25; 20; 50\n2; 30; 10; 40','flow')};
const matchFlow=C.valveMatch(20,userFlow);assert.equal(matchFlow.setting,'2');assert.equal(matchFlow.flow,30);assert.equal(matchFlow.status,'over');
rad.hydraulic=userFlow;C.validateHeating(rad);const flowCopy=ctx.T.captureComponent(rad);assert.equal(flowCopy.component.hydraulic.mode,'flow');assert.equal(flowCopy.component.hydraulic.dpKPa,null);assert.equal(flowCopy.component.hydraulic.curve[0].length,4);
const invalidFlow=clone(rad);invalidFlow.hydraulic.curve[0][3]=9;assert.throws(()=>C.validateHeating(invalidFlow));
assert.throws(()=>C.parseValveCurve('1; 50; 10','flow'));console.log('PASS Eclipse pressure range, unknown pressure, minimum adequate permitted flow preset, user l/h table and template copy.');

const expectedValves={
 'v-exact-ii-1k':[.049,.082,.130,.215,.246,.303,.335,.343],
 'v-exact-ii-2k':[.049,.090,.150,.265,.330,.470,.590,.670],
 'av6-1k':[.055,.141,.221,.247,.28,.32],
 'av6-1.5k':[.055,.170,.296,.370,.42,.49],
 'av6-2k':[.055,.170,.313,.446,.56,.65],
 'av9-1k':[.05,.09,.13,.17,.21,.25,.29,.33,.36],
 'av9-2k':[.05,.09,.14,.20,.26,.32,.43,.57,.67]};
for(const [key,expected] of Object.entries(expectedValves)){
 const row=C.catalogValve(key,10);
 assert.deepEqual(clone(row.curve),expected.map((x,i)=>[String(i+1),x]));
 assert.equal(C.valveCatalogMatch(row),key);
 assert.equal(C.valveCatalogPressure(row),null);
 assert.ok(C.valveCatalog[key].source.startsWith('https://'));
 assert.equal(C.valveCatalogPressure({...row,dpKPa:21}),'outside-recommended');
 assert.equal(C.valveCatalogPressure({...row,dpKPa:101}),'beyond-maximum');
 rad.hydraulic=row;C.validateHeating(rad);
 row.curve[0][1]=.003;
 assert.equal(C.valveCatalogMatch(row),null); // custom edits cannot retain exact catalog attribution
 assert.equal(C.catalogValve(key).curve[0][1],expected[0]);
}
assert.equal(C.valveCatalogPressure(C.catalogValve('av6-1k',2)),'outside-recommended');
assert.equal(C.valveCatalogPressure(C.catalogValve('v-exact-ii-1k',2)),null);
const exact2=C.catalogValve('v-exact-ii-2k',10);
assert.equal(C.valveMatch(1000*.2*Math.sqrt(.1),exact2).setting,'4');
assert.equal(C.catalogValve('av9-1k').dpKPa,null);
assert.throws(()=>C.catalogValve('invalid'));
console.log('PASS verified pressure-dependent manufacturer tables, exact identity, independent copies, manual pressure and preset calculation.');

const bathFixture=clone(rad);bathFixture.height=1.222;bathFixture.width=.5;bathFixture.visualDepth=.105;bathFixture.visualWallOffset=.1;bathFixture.radiatorKind='bath';const lichterAbstand=C.radiatorFootprint(bathFixture).near;const physik=JSON.stringify([bathFixture.visualDepth,bathFixture.visualWallOffset,bathFixture.confirmed]);C.applyRadiatorReference(bathFixture,'flores2025');near(bathFixture.qn,581);near(bathFixture.n,1.3115);assert.equal(JSON.stringify([bathFixture.visualDepth,bathFixture.visualWallOffset,bathFixture.confirmed]),physik);C.uebernehmeBadheizkoerperBautiefe(bathFixture,'flores2025');near(bathFixture.visualDepth,.03);near(C.radiatorFootprint(bathFixture).near,lichterAbstand);assert.equal(bathFixture.radiatorKind,'bath');C.validateHeating(bathFixture);assert.throws(()=>C.radiatorReference({...bathFixture,width:.51},'flores2025'));near(C.radiatorReference({...bathFixture,height:1.764,width:.9},'santoriniM2025').qn,1462);assert.equal(Object.values(C.badheizkoerperKatalog).reduce((sum,serie)=>sum+Object.values(serie.groessen).reduce((n,hoehe)=>n+Object.keys(hoehe).length,0),0),36);console.log('PASS 36 exact bath catalog sizes, full nominal power, exact physical depth, preserved wall gap, no extrapolation');

const dynamic=JSON.parse(fs.readFileSync('tests/referenzfaelle/heiztemperatur-vor-ruecklauf.fixture','utf8'));
for(const fall of dynamic.cases){const x=C.heiztemperaturAusRaumlast(dynamic.model,dynamic.result,fall.options);assert.equal(x.status,fall.status);if(fall.flow===null)assert.equal(x.flow,null);else near(x.flow,fall.flow);if(fall.return===null)assert.equal(x.return,null);else near(x.return,fall.return);}
const unconfirmed=clone(dynamic.model);unconfirmed.components[0].radiatorNominalConfirmed=false;assert.equal(C.heiztemperaturAusRaumlast(unconfirmed,dynamic.result,dynamic.cases[0].options).status,'infeasible');const missing=clone(dynamic.result);missing.rooms[0].load=null;assert.equal(C.heiztemperaturAusRaumlast(dynamic.model,missing,dynamic.cases[0].options).flow,null);const off=clone(dynamic.result);for(const row of off.rooms)row.load=0;assert.equal(C.heiztemperaturAusRaumlast(dynamic.model,off,dynamic.cases[0].options).status,'off');console.log('PASS central inverse radiator power, fixed/derived return and no fictitious supply when incomplete');
// Type 10: actual Compact nominal values, source-depth geometry, unsupported dimensions and manual fallback.
{
 const radiator={...C.initial().components.find(item=>item.type==='radiator'),width:1,height:.6};
 const gap=C.radiatorFootprint(radiator).near;
 C.setRadiatorKind(radiator,'10');assert.equal(radiator.radiatorKind,'10');
 near(radiator.visualDepth,.047);near(C.radiatorFootprint(radiator).near,Math.max(0,gap));
 for(const [height,qn,n] of [[.5,546,1.3086],[.55,593,1.3001],[.6,639,1.2916],[.9,903,1.2988]]){
  radiator.height=height;C.applyRadiatorReference(radiator,'10');
  near(radiator.qn,qn);near(radiator.n,n);C.validateHeating(radiator);
  assert.equal(C.heizkoerperReferenzPasst(radiator),true);near(C.radiatorPower(radiator,75,65,20),qn);
 }
 radiator.width=2.1;assert.throws(()=>C.radiatorReference(radiator,'10'));
 radiator.height=.4;assert.throws(()=>C.radiatorReference(radiator,'10'));
 delete radiator.radiatorReference;radiator.qn=450;radiator.n=1.325;C.validateHeating(radiator);
 assert.equal(C.heizkoerperReferenzPasst(radiator),true);
 assert.equal(C.radiatorBautiefenMm['22'],102);assert.equal(C.radiatorBautiefenMm['11'],60);
}
console.log('PASS Type 10 exact reference and manual fallback.');

// An impossible heating temperature combination is unknown rather than a positive output or numeric zero.
{const r={type:'radiator',qn:1000,n:1.3};assert.equal(C.radiatorPower(r,45,55,20),null);assert.equal(C.radiatorPower(r,55,19,20),null);assert.equal(C.radiatorPower(r,20,20,20),0);let m=C.initial();m.flow=45;m.return=55;const x=C.calc(m,'design');assert.equal(x.rooms[0].power,null);assert(Number.isFinite(x.rooms[0].load));}
