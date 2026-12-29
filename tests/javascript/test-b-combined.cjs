const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core',ctx);const C=ctx.C;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
const old=C.initial();close(C.calc(old).total,1053.216);
const m=C.initial(),r=m.rooms[0],w=m.components[0];r.air=0;r.ceilU=3.2;r.floorU=0;
r.ceilRef='ref-attic';r.ceilPatches=[{x:0,y:0,width:1,height:3,u:.5,name:'XPS'}];
m.thermalZones=[{id:'ref-attic',name:'Dachboden',kind:'attic',mode:'fixed',temp:15,actual:15,sensor:'',outdoorH:null}];
for(const wall of C.geometry(r).walls)r.walls[wall.id]={u:wall.id==='n0'?1:0,boundary:'outside',neighborT:20};
r.walls.n0.patches=[{x:0,y:0,width:1,height:1,u:.5,name:'Dämmung'}];
Object.assign(w,{ug:1.1,uf:1.5,psi:.02});C.setWindowPanes(w,[{left:.1,bottom:.1,width:.45,height:1.2},{left:.65,bottom:.1,width:.45,height:1.2}]);
const box=C.fitShutterAbove(m,w);C.setShutterThermal(box,{rMaterial:.33,rsi:.13,rse:.04});
C.upgradeProjectVersion(m);assert.equal(m.version,4);C.assertThermalAreas(m);
const res=C.calc(m);close(res.total,463.5);
const d=res.rooms[0].details;close(d.filter(a=>a.id.startsWith('ceil')).reduce((a,b)=>a+b.q,0),151.5);
close(d.find(a=>a.id===w.id).q,66.6);close(d.find(a=>a.id===box.id).q,21.6);
console.log('PASS B mixed model: 463.5 W, ceiling patches 151.5 W, panes 66.6 W, shutter 21.6 W.');

// B16–B19 must use the SAME complete room balance including B11–B15.
r.ventilation={design:{infiltration:.2,window:.1,mechanicalFlow:40,recovery:75},actual:{infiltration:.1,window:0,mechanicalFlow:20,recovery:50}};
const rad=m.components.find(c=>c.type==='radiator');rad.fanCurve={enabled:true,extraQN:180,n:1,source:'Neutraler Test'};
C.validateVentilation(r);C.validateHeating(rad);
const full=C.calc(m);close(full.total,657.3);close(full.rooms[0].power,1000*.6**1.3+108);
const curve=C.heatCurve(m,-10,10,90);assert.equal(curve.status,'ok');close(curve.load,657.3);assert.equal(curve.limiting,r.name);
assert.equal(C.heatCurve(m,-10,10,45).status,'infeasible');
console.log('PASS B11–B19 combined 657.3 W: thermal balance, ventilation and fan, heating curve same load.');
