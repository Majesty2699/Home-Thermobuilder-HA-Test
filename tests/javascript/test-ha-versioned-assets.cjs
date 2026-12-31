const assert=require('node:assert/strict'),fs=require('fs');
const root='custom_components/thermobuilder/',v=JSON.parse(fs.readFileSync(root+'manifest.json','utf8')).version,read=f=>fs.readFileSync(root+'www/'+f,'utf8');
assert.ok(read('index.html').includes('studio/index.html?v='+v+'#ha'));
const [major,minor,patch]=v.split('.').map(Number),channel=patch>0?'Developer':minor>0?'Beta':'Stable';assert.ok(read('studio/index.html').includes(channel+' '+v));assert.ok(fs.readFileSync('studio/index.html','utf8').includes(channel+' '+v));for(const wrong of ['Developer','Beta','Stable'].filter(x=>x!==channel))assert.ok(!read('studio/index.html').includes(wrong+' '+v));
assert.ok(read('studio/main.mjs').includes('../index.html?v='+v+'#ha'));
for(const f of fs.readdirSync(root+'www/studio').filter(f=>/\.(?:mjs|html)$/.test(f))){
 for(const match of read('studio/'+f).matchAll(/(['"])(\.\.?\/[^'"?#\s]+\.(?:mjs|js|css))(\?v=[^'"\s]+)?\1/g))assert.equal(match[3],'?v='+v,f+': '+match[2]);
}
for(const suffix of ['panel.js','scene-3d.mjs','studio/outdoor.mjs'])assert.ok(read('native-card.js').includes('/thermobuilder-assets/'+suffix+'?v='+v));
assert.ok(!fs.readFileSync('index.html','utf8').includes('studio/index.html?v='+v+'#ha'));
console.log('PASS HA frontend versioned assets and navigation, separate standalone bundle.');
