const fs=require('node:fs'),assert=require('node:assert/strict');
const Core=Function(fs.readFileSync('core.js','utf8')+';return Core')();
const faelle=JSON.parse(fs.readFileSync('tests/referenzfaelle/import-raumbezug.fixture','utf8'));
(async()=>{
 const {parseProject}=await import('../../custom_components/thermobuilder/www/studio/model.mjs');
 const {LiveData}=await import('../../custom_components/thermobuilder/www/live-data.module.js');
 for(const {accepted,model} of faelle){const raw=JSON.stringify(model);if(accepted){assert.deepEqual(parseProject(raw,Core,LiveData),model);assert.equal(model.components.filter(c=>c.room===model.rooms[0].id).length,2);}else assert.throws(()=>parseProject(raw,Core,LiveData),/Bauteil second: Raumzuordnung/);}
 console.log('PASS Studio project JSON roundtrip: room references must be actual room IDs, not earlier component IDs, independent of order.');
})().catch(error=>{console.error(error);process.exit(1)});
