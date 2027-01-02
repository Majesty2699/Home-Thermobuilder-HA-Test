const fs=require('node:fs'),assert=require('node:assert/strict');
const Core=Function(fs.readFileSync('core.js','utf8')+';return Core')();
const basis=JSON.parse(fs.readFileSync('tests/referenzfaelle/import-raumbezug.fixture','utf8'))[0].model;
const faelle=JSON.parse(fs.readFileSync('tests/referenzfaelle/import-heizkoerper-bauform.fixture','utf8'));
(async()=>{
 const {parseProject}=await import('../../custom_components/thermobuilder/www/studio/model.mjs');
 const {LiveData}=await import('../../custom_components/thermobuilder/www/live-data.module.js');
 for(const {feld,wert,fehlt,gueltig} of faelle){
  const model=JSON.parse(JSON.stringify(basis)),c={id:'neutral-radiator',room:'demo',wall:'s0',type:'radiator',offset:1,width:1,height:.6,sill:.1,qn:1000,n:1.3,u:0,confirmed:false};
  model.components.push(c);if(!fehlt)c[feld]=wert;
  const raw=JSON.stringify(model),meldung=/Heizkörper-(Bautiefe|Mittelpunktabstand)/;
  if(gueltig){assert.deepEqual(parseProject(raw,Core,LiveData),model);const koerper=Core.radiatorFootprint(c);assert.equal(koerper.depth,c.visualDepth??.13);assert.equal(koerper.center,c.visualWallOffset??.1);}
  else{assert.throws(()=>parseProject(raw,Core,LiveData),meldung);assert.throws(()=>Core.radiatorFootprint(c),meldung);}
 }
 console.log('PASS '+faelle.length+' native import cases: explicit body dimensions exact; only missing legacy values use defaults.');
})().catch(error=>{console.error(error);process.exit(1)});
