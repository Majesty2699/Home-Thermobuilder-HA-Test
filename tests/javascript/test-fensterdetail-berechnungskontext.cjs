/* #153: thermal detail is evaluated once per original window in an immutable calculation. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const quelle=fs.readFileSync('core.js','utf8');
// Only remove the two detail-cache exports from the context; future independent indices remain active.
const muster=/const kontext=\{[^\n]*,fensterDetail,fensterStatus(?=[,}])[^\n]*\};/g;
assert.equal([...quelle.matchAll(muster)].length,1);
const alt=quelle.replace(muster,zeile=>zeile.replace(',fensterDetail,fensterStatus',''));
assert.notEqual(quelle,alt);
function engine(code){
 const text=code.replace('function windowBreakdown(c){','function windowBreakdown(c){if(["window","balcony"].includes(c.type)){globalThis.breakdowns++;globalThis.panes+=(c.panes?.length??0);}').replace('function validateOpeningThermal(c){','function validateOpeningThermal(c){if(["window","balcony"].includes(c.type))globalThis.validations++;');
 assert.notEqual(text,code);
 const ctx=vm.createContext({console,breakdowns:0,panes:0,validations:0});vm.runInContext(text+';this.C=Core;',ctx);
 return {C:ctx.C,reset:()=>{ctx.breakdowns=ctx.panes=ctx.validations=0;},counts:()=>[ctx.breakdowns,ctx.validations,ctx.panes]};
}
const vorher=engine(alt),nachher=engine(quelle);
const basis=JSON.parse(fs.readFileSync('tests/referenzfaelle/vollfenster-rundung.fixture','utf8'));basis.version=13;basis.windowThermalMode='detail';basis.rooms[0].review.thermal=true;
const win=basis.components[0];Object.assign(win,{uf:1.6,ug:1.1,psi:.04,panes:Array.from({length:24},(_,n)=>({left:.05+(n%6)*.42,bottom:.05+Math.floor(n/6)*.60,width:.39,height:.57}))});
const shared=JSON.parse(fs.readFileSync('tests/referenzfaelle/fensterwert-gemeinsame-wand.fixture','utf8'));
shared.version=13;shared.windowThermalMode='detail';for(const r of shared.rooms)r.review.thermal=true;
// Ensure identical opposing opening U-values before introducing an explicit conflict.
for(const c of shared.components){Object.assign(c,{uf:1.6,ug:1.1,psi:.04,panes:[{left:.05,bottom:.05,width:c.width-.10,height:c.height-.10}]});delete c.glassW;delete c.glassH;}
const clone=x=>JSON.parse(JSON.stringify(x));
const many=clone(basis);many.rooms=[];many.components=[];
for(let i=0;i<10;i++){const r=clone(basis.rooms[0]);r.id='neutral-room-'+i;r.points=r.points.map(([x,y])=>[x+10*i,y]);many.rooms.push(r);many.components.push({...clone(win),room:r.id,id:'neutral-window-'+i});}
const check=(m,mode='design',live={})=>{
 const raw=JSON.stringify(m);vorher.reset();nachher.reset();
 const a=vorher.C.calc(m,mode,live),b=nachher.C.calc(m,mode,live);
 assert.equal(JSON.stringify(a),JSON.stringify(b));assert.equal(JSON.stringify(m),raw);
 const v=vorher.counts(),n=nachher.counts();assert(n[0]<=v[0]&&n[1]<=v[1]&&n[2]<=v[2]);
 return {a,b,v,n};
};
const one=check(basis);assert.deepEqual(one.v,[2,2,48]);assert.deepEqual(one.n,[1,1,24]);assert.equal(one.b.rooms[0].thermalReview.released,true);
const ten=check(many);assert.deepEqual(ten.v,[20,20,480]);assert.deepEqual(ten.n,[10,10,240]);
const scalar={...clone(basis),windowThermalMode:'pauschal'};assert.deepEqual(check(scalar).n,[0,0,0]);
const legacy=clone(basis);delete legacy.windowThermalMode;assert.deepEqual(check(legacy).n,[1,1,24]);
const broken=clone(basis);broken.components[0].panes[0].width=10;
const bad=check(broken);assert.deepEqual(bad.n,[1,1,24]);assert.equal(bad.b.total,null);assert(bad.b.rooms[0].thermalReview.issues.some(x=>x.code==='opening-u-missing'));
const missing=clone(basis);delete missing.components[0].ug;assert.equal(check(missing).b.total,null);
const pair=check(shared);assert.equal(pair.b.rooms.every(x=>x.thermalReview.released),true);assert.equal(pair.n[0],shared.components.length);assert.equal(pair.n[1],shared.components.length);
const conflict=clone(shared);conflict.components[0].ug=3.0;assert.equal(check(conflict).b.total,null);
const old=JSON.stringify(one.b);basis.components[0].panes[0].width=.29;basis.components[0].ug=2;
assert.notEqual(JSON.stringify(check(basis).b),old);
assert.equal(check(basis,'live',{temps:{demo:21},outside:4}).n[0],1);
const oldBroken=clone(broken);delete oldBroken.windowThermalMode;
assert.throws(()=>vorher.C.calc(oldBroken));assert.throws(()=>nachher.C.calc(oldBroken));
console.log('PASS #153 measured detail/validation/pane counts 2/2/48→1/1/24; 10 windows 20/20/480→10/10/240; exact serialized heat output, scalar/legacy, invalid detail, mirrored openings and edits.');
