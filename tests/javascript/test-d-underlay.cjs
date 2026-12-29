const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const context=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core',context);const C=context.C;
// A synthetic JPEG SOF header tests dimensions and bounds; actual decodable image tested in Chromium.
const data='data:image/jpeg;base64,'+Buffer.from([255,216,255,192,0,11,8,0,100,0,200,1,1,17,0,255,217]).toString('base64'),u={data,pixelWidth:200,pixelHeight:100,x:3,y:4,metersPerPixel:.025,rotation:0,opacity:.65,visible:true,calibrated:false};
assert.equal(C.jpegDimensions(data).width,200);assert.equal(C.validateUnderlay(u),true);
assert.throws(()=>C.validateUnderlay({...u,data:'data:image/svg+xml,<svg/>'}),/Ungültige/);assert.throws(()=>C.validateUnderlay({...u,pixelWidth:201}),/Ungültige/);assert.throws(()=>C.validateUnderlay({...u,data:data+'A'.repeat(250000)}),/Ungültige/);assert.throws(()=>C.validateUnderlay({...u,x:Infinity}),/Ungültige/);
const m=C.initial(),original=JSON.stringify(m.rooms),base=C.calc(m).total,geom=JSON.stringify(C.modelBounds(m));m.underlay=u;C.upgradeProjectVersion(m);assert.equal(m.version,4);
const anchor=Array.from(C.underlayWorld(u,[25,25]));C.calibrateUnderlay(u,[25,25],[125,25],4,'vertical');assert.equal(u.metersPerPixel,.04);assert.equal(u.rotation,90);assert.equal(u.calibrated,true);const after=Array.from(C.underlayWorld(u,[25,25]));assert.ok(Math.hypot(anchor[0]-after[0],anchor[1]-after[1])<1e-8);
const end=C.underlayWorld(u,[125,25]);assert.ok(Math.abs(end[0]-after[0])<1e-8&&Math.abs(end[1]-after[1]-4)<1e-8);const pixel=C.underlayPixel(u,end);assert.ok(Math.abs(pixel[0]-125)<1e-8&&Math.abs(pixel[1]-25)<1e-8);
assert.equal(JSON.stringify(m.rooms),original);assert.equal(C.calc(m).total,base);assert.equal(JSON.stringify(C.modelBounds(m)),geom);
let body=C.planSVG(m,C.calc(m),{},{underlayPoints:[[25,25],[125,25]]}).body;assert.ok(body.includes('data-underlay="true"'));assert.ok(body.includes('data-underlay-point="2"'));assert.ok(body.includes('fill-opacity=".25"'));
assert.ok(!C.planSVG(m,C.calc(m),{},{underlay:false}).body.includes('data-underlay="true"'));u.visible=false;assert.ok(!C.planSVG(m,C.calc(m)).body.includes('data-underlay="true"'));
const before=JSON.stringify(u);assert.throws(()=>C.calibrateUnderlay(u,[1,1],[1.5,1.5],4),/zu nahe/);assert.equal(JSON.stringify(u),before);
console.log('PASS D26: bounded JPEG-only underlay, true interior calibration, pivot-preserving alignment, heat/geometry unchanged, render/hide, invalid calibration rollback.');
