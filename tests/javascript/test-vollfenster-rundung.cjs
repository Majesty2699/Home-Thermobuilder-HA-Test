const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core;',ctx);const C=ctx.C;
const original=JSON.parse(fs.readFileSync('tests/referenzfaelle/vollfenster-rundung.fixture','utf8')),copy=m=>JSON.parse(JSON.stringify(m));
const r=original.rooms[0],opening=original.components[0],net=C.geometry(r).walls.find(w=>w.id==='p0').len*r.h-opening.width*opening.height;
assert.ok(net<0&&net>-1e-8,'fixture reproduces negative floating-point residue');
assert.equal(C.roomHeatReleaseIssues(original,r).length,0);
const before=JSON.stringify(original),released=copy(original);released.rooms[0].review.thermal=true;
assert.doesNotThrow(()=>C.assertRoomReviewLocks(released,original));
for(const [mode,live,to] of [['design',{},-10],['sim',{},5],['live',{outside:8,temps:{demo:20}},8]]){
 const row=C.calc(released,mode,live).rooms[0],wall=row.details.find(d=>d.id==='p0'),win=row.details.find(d=>d.id==='demo-window');
 assert.equal(wall.area,0);assert.equal(wall.q,0);assert.ok(Math.abs(win.q-6.5*1.3*(20-to))<1e-8);assert.ok(Number.isFinite(row.load));assert.ok(!row.warnings.includes('Öffnungsfläche größer als Wand'));
}
assert.equal(JSON.stringify(original),before);
const bad=copy(original);bad.components[0].width+=.0001;const badReleased=copy(bad);badReleased.rooms[0].review.thermal=true;
assert.throws(()=>C.assertRoomReviewLocks(badReleased,bad),/Raumwärmebilanz/);
assert.equal(C.calc(badReleased).rooms[0].load,null);assert.ok(C.calc(badReleased).rooms[0].warnings.includes('Öffnungsfläche größer als Wand'));
console.log('PASS full-height/width opening: roundoff clamped only at numeric zero, finite load and release; real overage blocked.');
