/* Offline tests: aggregate GitHub counts, source archives excluded, separate traffic permissions. */
import assert from 'node:assert/strict';
import { collect, formatReport } from './repo-analytics.mjs';
const date=new Date('2026-12-26T12:00:00Z'),requests=[];
const fixtures={
 '/repos/example/project/releases?per_page=100&page=1':[
  {id:123,tag_name:'v2.0.0',prerelease:false,draft:false,published_at:'2026-12-25T18:00:00Z',zipball_url:'https://example.invalid/auto.zip',tarball_url:'https://example.invalid/auto.tar.gz',author:{login:'private-fixture'}},
  {id:124,tag_name:'v2.1.0-beta.1',prerelease:true,draft:false},
  {id:125,tag_name:'draft',draft:true},
  {id:126,tag_name:'v1.0.0',draft:false}
 ],
 '/repos/example/project/releases/123/assets?per_page=100&page=1':[
  {name:'Planner.zip',download_count:42,uploader:{login:'private-fixture'}},
  {name:'Planner.zip.sha256',download_count:8},
  {name:'Planner.tar.gz',download_count:10}
 ],
 '/repos/example/project/releases/124/assets?per_page=100&page=1':[{name:'Planner-beta.zip',download_count:7}],
 '/repos/example/project/releases/126/assets?per_page=100&page=1':[],
 '/repos/example/project/traffic/clones?per=day':{count:35,uniques:9,clones:[{timestamp:'2026-12-25T00:00:00Z',count:15,uniques:8},{timestamp:'2026-12-26T00:00:00Z',count:20,uniques:7}]},
 '/repos/example/project/traffic/views?per=day':{count:72,uniques:19,views:[{timestamp:'2026-12-25T00:00:00Z',count:72,uniques:19}]}
};
const read=async path=>{requests.push(path);if(!(path in fixtures))throw Error('unexpected path');return fixtures[path];};
const r=await collect('example/project',read,date);
assert.equal(r.releases.state,'available');
assert.equal(r.releases.count,3);
assert.equal(r.releases.trackedAssets,4);
assert.equal(r.releases.trackedArchiveAssets,3);
assert.equal(r.releases.assetRequests,67);
assert.equal(r.releases.packageArchiveRequests,59);
assert.equal(r.releases.items[0].packageArchiveRequests,52);
assert.equal(r.releases.items[1].prerelease,true);
assert.equal(r.releases.items[2].assets.length,0);
assert.equal(r.traffic.clones.count,35);
assert.equal(r.traffic.clones.uniques,9); // not sum of individual days
assert.equal(r.traffic.clones.days[1].date,'2026-12-26');
assert.equal(r.traffic.views.uniques,19);
assert.ok(!JSON.stringify(r).includes('private-fixture'));
assert.ok(!JSON.stringify(r).includes('auto.zip'));
assert.ok(!requests.some(p=>p.includes('/125/')));
assert.match(formatReport(r),/keine hochgeladenen Assets/);
assert.match(formatReport(r),/keine automatisch erzeugten Source-Code-ZIP/);
console.log('PASS asset aggregation, checksum separation, source archives excluded, draft skipped, unique totals and no identity metadata.');

const accessLimited=await collect('example/project',async p=>{
 if(p.includes('/traffic/'))throw Error('forbidden');
 return read(p);
},date);
assert.equal(accessLimited.releases.state,'available');
assert.equal(accessLimited.traffic.clones.state,'unavailable');
assert.equal(accessLimited.traffic.views.state,'unavailable');
const missingCount=await collect('example/project',async p=>{
 if(p.includes('/123/assets'))return [{name:'Planner.zip'}];
 return read(p);
},date);
assert.equal(missingCount.releases.assetRequests,null);
assert.equal(missingCount.releases.packageArchiveRequests,null);
assert.match(formatReport(accessLimited),/nicht verfügbar/);
console.log('PASS absent traffic access not a fictitious zero; missing asset count remains unknown.');

const paginated=await collect('example/project',async p=>{
 if(p.includes('/releases?')&&p.endsWith('page=1'))return Array.from({length:100},(_,i)=>({id:i+1,draft:true,tag_name:'draft-'+i}));
 if(p.includes('/releases?')&&p.endsWith('page=2'))return [{id:110,tag_name:'last',draft:false}];
 if(p.includes('/110/assets?')&&p.endsWith('page=1'))return Array.from({length:100},(_,i)=>({name:'package-'+i+'.zip',download_count:1}));
 if(p.includes('/110/assets?')&&p.endsWith('page=2'))return [{name:'last.zip',download_count:3}];
 if(p.includes('/traffic/'))return {count:0,uniques:0,[p.includes('/clones')?'clones':'views']:[]};
 throw Error('unexpected request');
},date);
assert.equal(paginated.releases.trackedArchiveAssets,101);
assert.equal(paginated.releases.packageArchiveRequests,103);
assert.equal(paginated.traffic.clones.count,0);
await assert.rejects(collect('../project',()=>{throw Error('should not query');}),/OWNER\/REPO/);
console.log('PASS paginated releases and assets; actual zero distinguished; invalid repository rejected.');
