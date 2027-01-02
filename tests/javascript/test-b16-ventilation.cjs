const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const ctx=vm.createContext({console,Math,JSON,Number,Array,Object});
vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core;'+fs.readFileSync('templates.js','utf8')+';this.T=TemplateTools;',ctx);
const {C,T}=ctx,model=C.initial(),r=model.rooms[0];
const entries=(mode='design',live={})=>C.calc(model,mode,live).rooms[0].details.filter(d=>d.id.startsWith('air'));
const sum=rows=>rows.reduce((n,x)=>n+x.q,0),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
near(sum(entries()),153);
assert.equal(entries()[0].id,'air');
near(sum(entries('sim')),76.5);
r.ventilation={design:{infiltration:.2,window:.1,mechanicalFlow:30,recovery:80}};
const rows=entries();
assert.equal(rows.length,3); assert.ok(rows.every(d=>d.unit==='m³/h'));
near(rows[0].q,61.2);near(rows[1].q,30.6);near(rows[2].q,61.2);near(sum(rows),153);
r.air=49;near(sum(entries()),153); // legacy value not double-counted
near(sum(entries('sim')),76.5);
r.ventilation.actual={infiltration:.1,window:0,mechanicalFlow:15,recovery:60};
near(sum(entries('sim')),45.9);
near(sum(entries('live',{temps:{demo:22},outside:12})),30.6);
near(sum(entries('live',{temps:{demo:22},outside:32})),-30.6);
r.ventilation.design.recovery=100;near(entries()[2].q,0);
r.ventilation.design.recovery=0;near(entries()[2].q,306);
assert.deepEqual(Array.from(entries('live',{temps:{demo:22}}),d=>d.q),[null,0,null]);
for(const invalid of [{},null,[],{design:{infiltration:-1,window:0,mechanicalFlow:10,recovery:80}},{design:{...r.ventilation.design,recovery:101}},{design:r.ventilation.design,actual:null},{design:{...r.ventilation.design,mechanicalFlow:'10'}}]){
 const saved=r.ventilation;r.ventilation=invalid;assert.throws(()=>C.validateVentilation(r));assert.equal(C.calc(model).total,null);r.ventilation=saved;
}
const template=T.capture(model,{room:r.id}),copy=T.createRoom(model,template);
assert.deepEqual(JSON.parse(JSON.stringify(copy.ventilation)),JSON.parse(JSON.stringify(r.ventilation)));
copy.ventilation.design.infiltration=.5;assert.equal(r.ventilation.design.infiltration,.2);
const special=C.freshZone('shaft','Zone',10,10);special.ventilation=JSON.parse(JSON.stringify(r.ventilation));model.rooms.push(special);
assert.ok(!C.calc(model).rooms.find(x=>x.r.id===special.id).details.some(d=>d.id.startsWith('air')));
console.log('PASS B16: legacy, split loss, recovery limits, separate profiles, live missing and signed temperature deltas, invalid input, templates and reference zone.');
