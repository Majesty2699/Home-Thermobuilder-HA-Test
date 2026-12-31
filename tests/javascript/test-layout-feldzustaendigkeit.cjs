const assert=require('node:assert/strict'),fs=require('fs');
const {layoutFeldZustaendigkeit}=Function(fs.readFileSync('src/view/layout-planer/arbeitsansichten.js','utf8')+';return {layoutFeldZustaendigkeit}')();
const test=(feld,ansichten,sperren)=>assert.deepEqual(layoutFeldZustaendigkeit(feld),{ansichten,sperren},feld);
for(const feld of ['cwall','coffset','cend','cwidth','cheight','csill','centercomp','lock-c-start','rad-kind','rad-depth','rad-thermostat-side','distribution-equal','opening-spacing-gap','pane-leaf-0-operation','pane-0-width','cconfirmed'])test(feld,['objekte'],['objekte']);
for(const feld of ['cqn','cn','rad-catalog','rad-apply-catalog','rad-apply-bath-catalog','rad-confirm-nominal','rad-store-curve','rad-eclipse','rad-valve-mode','rad-fan-enabled','cug','cuf','pane-0-up','pane-reset-0','ceil-ref','floor-ref','wg-assignment','wm-einzel-berechnen','vent-d-flow','fenster-vorgabe-einzel'])test(feld,['thermo'],['thermo']);
for(const feld of ['rh','wthickness','rconfirmed','confirmThickness','wand-teilen','pt0x','r0w'])test(feld,['grundriss'],['grundriss']);
for(const feld of ['rsensor','rhumidity','contact-sensor','pane-leaf-0-contact','pane-leaf-0-transfer','vent-status'])test(feld,['ha'],[]);
test('pane-leaf-0-save',['objekte','ha'],[]);test('ra',['thermo'],[]);test('module-lock-geometry',['grundriss'],[]);test('module-lock-objects',['objekte'],[]);test('module-lock-thermal',['thermo'],[]);test('review-geometry',['pruefung'],[]);test('review-confirm-all-objects',['pruefung'],['objekte']);test('review-no-radiator',['pruefung'],['thermo']);
for(const feld of ['window-wings-thermal','pane-to-panel-0','pane-x-0'])test(feld,['objekte'],['objekte','thermo']);
test('edit-glass',['objekte','thermo','ha'],[]);test('kontakt-teilung',['grundriss'],['grundriss','thermo']);
assert.deepEqual(layoutFeldZustaendigkeit('',{compid:'neutral'}),{ansichten:['objekte','ha'],sperren:[]});
assert.deepEqual(layoutFeldZustaendigkeit('',{mergeWall:'p1'}),{ansichten:['grundriss'],sperren:['grundriss']});
console.log('PASS single ownership catalogue: geometry, objects, thermal, review, shared navigation, unblocked sensor fields, explicit mixed conversions.');

test('contact-hinge',['objekte'],['objekte']);test('contact-direction',['objekte'],['objekte']);test('contact-sensor',['ha'],[]);
test('window-glasmasse-bestaetigen',['objekte'],['objekte','thermo']);
