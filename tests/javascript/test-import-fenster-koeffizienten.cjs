const fs=require('node:fs'),assert=require('node:assert/strict');
const Core=Function(fs.readFileSync('core.js','utf8')+';return Core')();
const basis=JSON.parse(fs.readFileSync('tests/referenzfaelle/vollfenster-rundung.fixture','utf8'));
const {detail,faelle}=JSON.parse(fs.readFileSync('tests/referenzfaelle/import-fenster-koeffizienten.fixture','utf8'));
(async()=>{
 const {parseProject}=await import('../../custom_components/thermobuilder/www/studio/model.mjs');
 const {LiveData}=await import('../../custom_components/thermobuilder/www/live-data.module.js');
 for(const mehrscheiben of [false,true])for(const {feld,wert,fehlt,gueltig} of faelle){
  const model=JSON.parse(JSON.stringify(basis)),c=model.components[0];Object.assign(c,detail);if(mehrscheiben)Core.enableWindowPanes(c);
  if(fehlt)delete c[feld];else c[feld]=wert;
  const raw=JSON.stringify(model),meldung=new RegExp('Fensterwert '+feld);
  if(gueltig){assert.deepEqual(parseProject(raw,Core,LiveData),model);assert.doesNotThrow(()=>Core.windowBreakdown(c));}
  else{assert.throws(()=>parseProject(raw,Core,LiveData),meldung);assert.throws(()=>Core.windowBreakdown(c),meldung);}
 }
 console.log('PASS '+2*faelle.length+' single/multiple pane cases: same stored bounds, missing optional values accepted, invalid coefficients never enter detail calculation.');
})().catch(error=>{console.error(error);process.exit(1)});
