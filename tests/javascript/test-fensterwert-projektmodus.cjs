const fs=require('node:fs'),assert=require('node:assert/strict');
const C=Function(fs.readFileSync('core.js','utf8')+';return Core')();
const base=JSON.parse(fs.readFileSync('tests/referenzfaelle/vollfenster-rundung.fixture','utf8')),copy=x=>JSON.parse(JSON.stringify(x));
const m=copy(base),c=m.components[0],r=m.rooms[0];Object.assign(c,{glassW:2.4,glassH:2.3,uf:7,ug:2.7,psi:.02});
const expected=(2.4*2.3*2.7+(6.5-2.4*2.3)*7+2*(2.4+2.3)*.02)/6.5;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
assert.equal(C.validiereFensterWertMethode(m),'legacy');close(C.bauteilUwert(m,c),expected);assert.equal(C.requiredProjectVersion(m),12);
const choose=(prior,modus)=>{const n=copy(prior);n.windowThermalMode=modus;assert.equal(C.upgradeProjectVersion(n),13);assert.equal(C.validiereFensterWertMethode(n),modus);return n;};
const scalar=choose(m,'pauschal'),detail=choose(m,'detail');assert.deepEqual(scalar.components,m.components);assert.deepEqual(detail.components,m.components);
for(const [n,u] of [[scalar,1.3],[detail,expected]]){
 assert.doesNotThrow(()=>C.assertRoomReviewLocks(n,m));assert.equal(C.roomHeatReleaseIssues(n,n.rooms[0]).length,0);
 n.rooms[0].review.thermal=true;assert.doesNotThrow(()=>C.assertRoomReviewLocks(n,m));
 for(const [mode,live,to] of [['design',{},-10],['sim',{},5],['live',{outside:8,temps:{demo:20}},8]]){const row=C.calc(n,mode,live).rooms[0];close(row.details.find(d=>d.id===c.id).q,6.5*u*(20-to));assert.ok(Number.isFinite(row.load));}
}
assert.throws(()=>C.assertRoomReviewLocks(detail,scalar),/Wärmedaten/);assert.throws(()=>C.assertRoomReviewLocks(scalar,detail),/Wärmedaten/);
const noglas=choose(base,'detail');assert.equal(C.bauteilUwert(noglas,noglas.components[0]),null);assert.ok(C.roomHeatReleaseIssues(noglas,noglas.rooms[0]).some(x=>x.code==='opening-u-missing'));const ungueltig=copy(noglas);ungueltig.rooms[0].review.thermal=true;assert.throws(()=>C.assertNewRoomReviews(ungueltig,noglas),/Raumwärmedaten/);assert.equal(C.calc(ungueltig).rooms[0].load,null);
const noScalar=choose(m,'pauschal');noScalar.components[0].u=0;assert.equal(C.bauteilUwert(noScalar,noScalar.components[0]),null);assert.ok(C.roomHeatReleaseIssues(noScalar,noScalar.rooms[0]).some(x=>x.code==='opening-u-missing'));
const old=copy(scalar);old.version=12;assert.throws(()=>C.validiereFensterWertMethode(old));const absent=copy(scalar);delete absent.windowThermalMode;assert.equal(C.validiereFensterWertMethode(absent),'legacy');close(C.bauteilUwert(absent,absent.components[0]),expected);const invalid=copy(scalar);invalid.windowThermalMode='legacy';assert.throws(()=>C.validiereFensterWertMethode(invalid));
console.log('PASS project format 13: explicit mode controls design/simulation/live, missing active value stays unknown, both values retained, thermal locks only.');
const shared=JSON.parse(fs.readFileSync('tests/referenzfaelle/fensterwert-gemeinsame-wand.fixture','utf8')),sameScalar=choose(shared,'pauschal'),diffDetail=choose(shared,'detail');
for(const r of sameScalar.rooms)assert.deepEqual(C.roomHeatReleaseIssues(sameScalar,r),[]);
for(const r of diffDetail.rooms){assert.ok(C.roomThermalIssues(diffDetail,r).some(x=>x.code==='wall-conflict'));assert.ok(!C.roomObjectIssues(diffDetail,r).some(x=>x.code==='wall-geometry-conflict'));}
sameScalar.rooms.forEach(r=>r.review.thermal=true);const rows=C.calc(sameScalar).rooms;const powers=rows.map(row=>row.details.filter(d=>d.c?.type==='window').map(d=>d.q));assert.deepEqual(powers.map(p=>p.length),[1,1]);close(powers[0][0],1.2*1.4*1.3*5);close(powers[1][0],-powers[0][0]);
// A mode switch still touches a thermal lock on a mirrored opening, not object geometry.
assert.throws(()=>C.assertRoomReviewLocks(diffDetail,sameScalar),/Wärmedaten/);
const bothMissing=choose(shared,'detail');bothMissing.components.forEach(c=>delete c.psi);for(const r of bothMissing.rooms){const issues=C.roomThermalIssues(bothMissing,r);assert.ok(issues.some(x=>x.code==='opening-u-missing'));assert.ok(!issues.some(x=>x.code==='wall-conflict'));}
console.log('PASS mirrored windows deduplicate by active U, unknown stays unknown, differing detail coefficients block thermally only.');
const V=Function(fs.readFileSync('src/fachlogik/waerme/fensterwert-vorgaben.js','utf8')+';return FensterwertVorgaben')();
const previewModel=copy(shared),prior=copy(previewModel);
previewModel.rooms[1].review.thermal=true;
const lockedBefore=copy(previewModel),plan=V.methodenVorschau(previewModel,'pauschal',C);
assert.equal(plan.betroffen.length,2);assert.equal(plan.gesperrt.length,1);assert.deepEqual(previewModel,lockedBefore);
assert.throws(()=>V.methodeAnwenden(previewModel,'pauschal',C),/Thermofreigabe zuerst lösen/);assert.deepEqual(previewModel,lockedBefore);
previewModel.rooms[1].review.thermal=false;
V.methodeAnwenden(previewModel,'pauschal',C);assert.equal(previewModel.version,13);assert.deepEqual(previewModel.components,prior.components);
assert.equal(V.methodenVorschau(previewModel,'pauschal',C).unveraendert,true);
assert.throws(()=>V.anwenden(previewModel,{uf:4,ug:2},C),/inaktiv/);assert.deepEqual(previewModel.components,prior.components);
const missing=copy(base),missingBefore=copy(missing);assert.equal(V.methodenVorschau(missing,'detail',C).offen.length,1);assert.deepEqual(missing,missingBefore);
const untouched=C.freshRoom('Neutraler Nebenraum',40,40,4,3);untouched.id='neutral-unrelated';untouched.review={geometry:true,objects:true,thermal:true};const standalone=copy(m);standalone.rooms.push(untouched);V.methodeAnwenden(standalone,'detail',C);assert.deepEqual(standalone.rooms[1],untouched);
console.log('PASS method preview is read-only, locked rooms block, unrelated locks and both coefficient sets retained.');
const panelModel=choose(m,'pauschal'),panel=panelModel.components[0];C.enableWindowPanes(panel);C.setWindowPaneMaterial(panel,0,'panel',undefined,undefined,'pauschal');
assert.ok(!Object.hasOwn(panel.panes[0],'up')&&!Object.hasOwn(panel.panes[0],'panelPsi'));assert.equal(C.bauteilUwert(panelModel,panel),1.3);
const legacyPanel=copy(panelModel);delete legacyPanel.windowThermalMode;legacyPanel.version=12;assert.equal(C.requiredProjectVersion(legacyPanel),13);assert.throws(()=>C.validiereFensterWertMethode(legacyPanel));legacyPanel.version=13;assert.throws(()=>C.validiereFensterWertMethode(legacyPanel));
const panelDetail=choose(panelModel,'detail'),panelBauteil=panelDetail.components[0];assert.equal(C.bauteilUwert(panelDetail,panelBauteil),null);
assert.deepEqual(C.fensterThermoStatus(panelBauteil,'detail').fehlend,['Up Platte 1','Ψ Platte 1']);panelBauteil.panes[0].up=2;
assert.equal(C.bauteilUwert(panelDetail,panelBauteil),null);panelBauteil.panes[0].panelPsi=0;assert.ok(C.bauteilUwert(panelDetail,panelBauteil)>0);
C.disableWindowPanes(panelBauteil,'detail');assert.equal(panelBauteil.u,1.3);
for(const modus of ['pauschal','detail']){const projekt=choose(m,modus),raum=C.freshRoom('Neutraler Anbau',25,25,4,3);projekt.rooms.push(raum);projekt.windowThermalDefaults={uf:4,ug:2};const neu=C.addComponent(projekt,'window',raum,C.geometry(raum).walls[0],2);assert.equal(neu.u,0);assert.equal(neu.uf,modus==='detail'?4:undefined);}
console.log('PASS scalar-mode opaque geometry with genuinely unknown detail coefficients, explicit zero edge and independent scalar retained; new windows never invent Uw.');
