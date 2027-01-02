const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({console,Math});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core;',ctx);const C=ctx.C;
const profile={infiltration:0,window:0,mechanicalFlow:100,recovery:100},design={...profile,infiltration:.5};
const cases=[
 {r:{ventilation:{design,actual:profile}},T:20,outside:null,design:false,expected:[0,0,0]},
 {r:{ventilation:{design,actual:profile}},T:null,outside:5,design:false,expected:[0,0,0]},
 {r:{ventilation:{design,actual:profile}},T:20,outside:null,design:true,expected:[null,0,0]},
 {r:{ventilation:{design,actual:{...profile,window:.1,recovery:80}}},T:20,outside:null,design:false,expected:[0,null,null]},
 {r:{ventilation:{design,actual:{...profile,mechanicalFlow:0,recovery:0}}},T:null,outside:null,design:false,expected:[0,0,0]},
 {r:{ventilation:{design,actual:{...profile,recovery:80}}},T:20,outside:5,design:false,expected:[0,0,102]},
 {r:{air:0},T:null,outside:null,design:false,expected:[0]},
 {r:{air:.5},T:20,outside:null,design:false,expected:[null]},
 {r:{air:null},T:20,outside:5,design:false,expected:[null]},
 {r:{ventilation:{design,actual:{...profile,recovery:101}}},T:20,outside:5,design:false,expected:[null]}
];
for(const c of cases){const q=Array.from(C.ventilationDetails(c.r,30,c.T,c.outside,c.design),d=>d.q); assert.equal(q.length,c.expected.length);q.forEach((v,i)=>c.expected[i]===null?assert.equal(v,null):assert.ok(Number.isFinite(v)&&Math.abs(v-c.expected[i])<1e-8,JSON.stringify({c,q})));}
const m=C.initial(),r=m.rooms[0];m.version=13;r.confirmed=true;r.review={geometry:true,objects:true,thermal:true,noRadiator:true};m.components=[];for(const w of C.geometry(r).walls)r.walls[w.id]={u:1,boundary:'neighbor',neighborT:20};r.ceilT=r.floorT=20;r.ventilation={design,actual:profile};
const result=C.calc(m,'live',{temps:{[r.id]:22}});assert.equal(result.rooms[0].thermalReview.released,true);assert.ok(Number.isFinite(result.rooms[0].load));assert.ok(result.rooms[0].details.filter(d=>d.id.startsWith('air')).every(d=>d.q===0));const designLoad=C.calc(m,'design').rooms[0].load;assert.ok(designLoad>0);
if(process.argv.includes('--fixture')) console.log(JSON.stringify({cases,m,live:result.rooms[0].load,design:designLoad}));else console.log('PASS #147: zero effective airflows need no temperature; positive flow still requires both, full live room result retained.');
