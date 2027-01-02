const fs=require('fs'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const Core=Function(fs.readFileSync('core.js','utf8')+';return Core')();
const fixtures=[];const clone=x=>JSON.parse(JSON.stringify(x));
function ready(){const m=Core.initial(),r=m.rooms[0];r.confirmed=true;for(const w of Core.geometry(r).walls)Core.setWallProperty(m,r,w,'u',1);m.components[0].confirmed=true;m.components[1].radiatorNominalConfirmed=true;return m;}
function add(name,m,want){const result=Core.roomThermalIssues(m,m.rooms[0]);for(const code of want)assert(result.some(x=>x.code===code),name+': '+code);if(!want.length)assert.deepEqual(result,[],name);fixtures.push({name,model:clone(m),result});}
add('explicit room ready',ready(),[]);
add('unreviewed defaults',Core.initial(),['room-geometry-unconfirmed','wall-input-missing','opening-geometry-unconfirmed']);
{const m=ready();m.rooms[0].ceilU=0;m.rooms[0].air=0;m.components[0].u=0;add('zero placeholders',m,['surface-u-missing','ventilation-missing','opening-u-missing']);}
{const m=ready(),r=m.rooms[0];r.walls.n0.boundary='missing';add('invalid reference',m,['boundary-invalid']);}
{const m=ready(),r=m.rooms[0];m.components.push({...m.components[0],id:'other-window',offset:m.components[0].offset+.1});add('overlapping openings',m,['wall-conflict','wall-geometry-conflict']);}
{const m=ready(),r=m.rooms[0],b=Core.freshRoom('Neutral neighbor',4.25,0,3,3);b.id='b';m.rooms.push(b);Core.setWallProperty(m,r,Core.geometry(r).walls.find(w=>w.id==='e0'),'thickness',.25);Core.setWallProperty(m,r,Core.geometry(r).walls.find(w=>w.id==='e0'),'u',1);add('adjacent room need not be fully reviewed',m,[]);const q=clone(m);q.rooms[1].walls.w0.u=2;add('reciprocal wall conflict',q,['wall-conflict']);assert(!Core.roomThermalIssues(q,q.rooms[0]).some(x=>x.code==='wall-geometry-conflict'));delete m.rooms[1].walls.w0;add('missing other-side explicit wall',m,['shared-wall-u-missing']);}
{const m=ready();m.components[1].qn=0;add('missing heater capacity separate from load',m,[]);}
// Deliberate room overlap must not pass geometric readiness.
{const m=ready(),b=Core.freshRoom('Neutral overlap',3.9,1,3,3);b.id='b';m.rooms.push(b);add('overlap invalid',m,['room-geometry-invalid']);}
{const m=ready();m.rooms[0].ventilation={design:{infiltration:.2,window:.1,mechanicalFlow:20,recovery:80}};add('explicit ventilation profile',m,[]);m.rooms[0].ventilation.design.recovery=101;add('invalid ventilation profile',m,['ventilation-invalid']);}
{const m=ready(),r=m.rooms[0];for(const bad of [{geometry:true,thermal:true,x:1},{geometry:false,thermal:true},{geometry:1,thermal:false},null,[]]){r.review=bad;assert.throws(()=>Core.validateRoomReview(r,10));}r.review={geometry:true,thermal:true};assert.throws(()=>Core.validateRoomReview(r,9));assert(Core.validateRoomReview(r,10));}
{const m=ready(),c=m.components[0];Core.enableWindowPanes(c);Object.assign(c,{ug:0,uf:1.5,psi:.02});assert.equal(Core.uw(c),null);add('zero Ug hidden by frame',m,['opening-u-missing']);c.ug=2.9;c.uf=0;assert.equal(Core.uw(c),null);add('zero Uf hidden by glass',m,['opening-u-missing']);c.uf=7;Core.setWindowPaneMaterial(c,0,'panel',0,0);assert.equal(Core.uw(c),null);add('zero Up hidden by frame',m,['opening-u-missing']);Core.setWindowPaneMaterial(c,0,'panel',1.8,0);add('valid opaque infill zero edge coefficient',m,[]);}
{const m=ready(),c=m.components[0];c.u=0;Core.setWindowFrame(c,{left:.1,right:.1,top:.1,bottom:.1});assert.equal(c.uf,undefined);assert.equal(c.ug,undefined);assert.equal(c.psi,undefined);assert.equal(Core.fensterThermoStatus(c).quelle,'offen');add('geometry-only frame does not invent thermal parameters',m,['opening-u-missing']);Core.enableWindowPanes(c);assert.equal(Core.uw(c),null);assert.equal(Core.fensterThermoStatus(c).quelle,'detail-offen');add('geometry-only panes remain valid but thermally incomplete',m,['opening-u-missing']);Object.assign(c,{uf:6.9,ug:2.1});assert.equal(Core.uw(c),null);assert.match(Core.fensterThermoStatus(c).fehlend.join(','),/Ψ/);add('two coefficients without measured edge are incomplete',m,['opening-u-missing']);c.psi=0;assert.ok(Core.uw(c)>0);add('explicit zero edge coefficient accepted',m,[]);}
// A wall fully replaced by a window needs no fictional opaque-wall U. A remaining area does require it.
{const m=ready(),r=m.rooms[0],w=Core.geometry(r).walls.find(w=>w.id===m.components[0].wall),c=m.components[0];Object.assign(c,{offset:0,width:w.len,height:r.h,sill:0,u:1.5,confirmed:true});r.walls[w.id].u=0;add('full glazed facade with no opaque residual',m,[]);m.version=10;r.review={geometry:true,thermal:true};const r1=Core.calc(m,'design').rooms[0];assert.equal(r1.thermalReview.released,true);assert.ok(r1.load>0);assert.equal(r1.details.find(d=>d.id===w.id).area,0);assert.equal(r1.details.find(d=>d.id===w.id).q,0);assert.ok(r1.details.find(d=>d.id===c.id).q>0);const pyFull=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');x=importlib.util.module_from_spec(spec);spec.loader.exec_module(x);m=json.load(sys.stdin);print(json.dumps(x.calculate(m,{}, {},None)))`],{input:JSON.stringify(m),encoding:'utf8'});assert.equal(pyFull.status,0,pyFull.stderr);const pyRow=JSON.parse(pyFull.stdout)[r.id];assert.equal(pyRow.thermalReview.released,true);assert.ok(Math.abs(pyRow.design_w-r1.load)<.011);c.width-=.1;add('actual opaque residual must have explicit U',m,['wall-u-missing']);assert.equal(Core.calc(m,'design').rooms[0].load,null);}
{const m=ready(),r=m.rooms[0],w=Core.geometry(r).walls.find(w=>w.id==='s0');r.walls[w.id].u=0;r.walls[w.id].patches=[{name:'Neutral entire wall',x:0,y:0,width:w.len,height:r.h,u:1.2}];add('entire opaque wall with confirmed material patch',m,[]);r.walls[w.id].patches[0].width-=.1;add('remaining patch residual needs own U',m,['wall-u-missing']);}
{const m=ready(),r=m.rooms[0],g=Core.geometry(r),[x,y,w,h]=g.cells[0];r.ceilU=0;r.floorU=0;r.ceilPatches=[{name:'Neutral complete ceiling',x:0,y:0,width:w,height:h,u:.4}];r.floorPatches=[{name:'Neutral complete floor',x:0,y:0,width:w,height:h,u:.6}];add('complete patches need no residual U',m,[]);const rr=clone(m);rr.rooms[0].floorPatches[0].width=w-.01;add('partial patch needs residual U',rr,['surface-u-missing']);const overlap=clone(m);overlap.rooms[0].floorPatches.push({...r.floorPatches[0],name:'Overlap'});add('invalid overlapping patches',overlap,['surface-geometry-conflict']);}
{const m=ready(),r=m.rooms[0];r.ceilPatches=[{name:'Neutral ceiling patch',x:0,y:0,width:.5,height:.5,u:0}];r.walls.n0.patches=[{name:'Neutral wall patch',x:0,y:0,width:.5,height:.5,u:0}];add('zero detailed patch U',m,['surface-u-missing','wall-u-missing']);}
const py=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);data=json.load(sys.stdin);print(json.dumps([m.room_thermal_issues(x['model'],x['model']['rooms'][0]) for x in data]))`],{input:JSON.stringify(fixtures),encoding:'utf8'});assert.equal(py.status,0,py.stderr);const results=JSON.parse(py.stdout);for(const [i,x] of fixtures.entries())assert.deepEqual(results[i],x.result,x.name+' JS and HA Python must match');console.log('PASS '+fixtures.length+' room readiness fixtures; JS–Python issue parity, no heater dependency, missing/zero U and opening/shared geometry conflicts.');
const partial=ready();partial.geometryOnly=true;partial.rooms[0].review={geometry:true,thermal:true};Core.upgradeProjectVersion(partial);assert.equal(partial.version,10);const other=Core.freshRoom('Neutral pending room',8,8,2,2);other.id='pending';partial.rooms.push(other);const first=Core.calc(partial);assert(first.rooms[0].thermalReview.released);assert(first.rooms[0].load>0);assert(first.rooms[0].power>0);assert(first.rooms[1].load===null);assert.equal(first.total,null);
const variants=[partial,clone(partial),clone(partial),clone(partial)];variants[1].rooms[0].review.thermal=false;variants[2].rooms[0].floorU=0;variants[3].rooms[1].confirmed=true;variants[3].rooms[1].review={geometry:true,thermal:true,noRadiator:true};for(const w of Core.geometry(variants[3].rooms[1]).walls)Core.setWallProperty(variants[3],variants[3].rooms[1],w,'u',1);
assert.equal(Core.calc(variants[1]).rooms[0].load,null);assert.equal(Core.calc(variants[2]).rooms[0].load,null);assert(Core.calc(variants[3]).total>0);
const calcPy=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);data=json.load(sys.stdin);print(json.dumps([m.calculate(x,{}, {},None) for x in data]))`],{input:JSON.stringify(variants),encoding:'utf8'});assert.equal(calcPy.status,0,calcPy.stderr);const pyCalc=JSON.parse(calcPy.stdout);
for(const [i,m] of variants.entries()){const js=Core.calc(m),p=pyCalc[i];for(const row of js.rooms){const py=p[row.r.id];assert.equal(row.thermalReview.released,py.thermalReview.released);if(row.load===null)assert.equal(py.design_w,null);else assert(Math.abs(row.load-py.design_w)<=.011);}if(js.total===null)assert.equal(p.__total__.design_w,null);else assert(Math.abs(js.total-p.__total__.design_w)<=.02);}
console.log('PASS partial design loads: independently released room, missing or revoked checks block, total requires all heated rooms; cross-runtime numeric agreement.');
const lockCases=[];const locked=variants[3],rev=m=>Core.assertRoomReviewLocks(m,locked);
const change=(fn,allowed)=>{const a=clone(locked);fn(a);lockCases.push({prior:locked,next:a,allowed});if(allowed)assert.doesNotThrow(()=>rev(a));else assert.throws(()=>rev(a),/Gesperr/);};
change(m=>{m.rooms[0].sensor='sensor.demo_t';m.rooms[0].actual=21;m.rooms[0].name='Neutral name';m.components[0].contactSensor='binary_sensor.demo_window'},true);
change(m=>{m.rooms[0].rects[0][0]+=.1},false);change(m=>{m.rooms[0].ceilU+=.1},false);change(m=>{m.components[0].offset+=.1},false);change(m=>{m.rooms[0].review={geometry:false,thermal:false}},true);change(m=>{m.rooms[0].review={geometry:false,thermal:false};m.rooms[0].temp+=1},false);change(m=>{m.rooms.shift()},false);
console.log('PASS geometry/thermal lock scope, explicit isolated unlock, independent sensor names and values.');
{const m=ready();m.rooms[0].review={geometry:true,thermal:false};const b=Core.freshRoom('Neutral neighbor',4.25,0,3,3);b.id='b';m.rooms.push(b);const w=Core.geometry(m.rooms[0]).walls.find(w=>w.id==='e0');Core.setWallProperty(m,m.rooms[0],w,'thickness',.25);const old=clone(m);Core.setWallProperty(m,m.rooms[0],w,'u',2);assert.doesNotThrow(()=>Core.assertRoomReviewLocks(m,old));lockCases.push({prior:old,next:clone(m),allowed:true});const shifted=clone(old);shifted.rooms[1].rects[0][1]+=.2;assert.throws(()=>Core.assertRoomReviewLocks(shifted,old),/Gesperr/);lockCases.push({prior:old,next:shifted,allowed:false});const heatLocked=clone(old);heatLocked.rooms[0].review.thermal=true;const changed=clone(heatLocked);Core.setWallProperty(changed,changed.rooms[1],Core.geometry(changed.rooms[1]).walls.find(w=>w.id==='w0'),'u',2);assert.throws(()=>Core.assertRoomReviewLocks(changed,heatLocked),/Gesperr/);lockCases.push({prior:heatLocked,next:changed,allowed:false});}
console.log('PASS geometry-only lock permits U-value changes but detects neighbor displacement/contact changes.');
// A geometry-only lock must protect measured glass/frame geometry and legacy wing types too.
{const m=ready();m.rooms[0].review={geometry:true,thermal:false};const c=m.components[0];Core.setWindowFrame(c,{left:.1,right:.1,top:.1,bottom:.1});Core.setWindowWings(c,['turnLeft']);const verify=(fn,allowed)=>{const a=clone(m);fn(a.components[0]);lockCases.push({prior:m,next:a,allowed});if(allowed)assert.doesNotThrow(()=>Core.assertRoomReviewLocks(a,m));else assert.throws(()=>Core.assertRoomReviewLocks(a,m),/Gesperr/);};
verify(c=>Core.setWindowGlass(c,null,.95,1.15),false);verify(c=>{c.glassLeft+=.01;},false);verify(c=>Core.setWindowWings(c,['turnRight']),false);verify(c=>{c.ug+=.1;},true);}
{const m=ready(),b=Core.freshRoom('Neutral neighbor',4.25,0,3,3);b.id='b';m.rooms.push(b);const w=Core.geometry(m.rooms[0]).walls.find(w=>w.id==='e0');Core.setWallProperty(m,m.rooms[0],w,'thickness',.25);m.rooms[0].review={geometry:true,thermal:false};const a=clone(m);a.rooms[1].walls.w0.thickness=.26;assert.throws(()=>Core.assertRoomReviewLocks(a,m),/Gesperr/);lockCases.push({prior:m,next:a,allowed:false});}
console.log('PASS geometry-only locks cover legacy measured glass and frame, wing operation and reciprocal wall thickness; Ug remains editable.');
const lockPy=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);data=json.load(sys.stdin);out=[]\nfor x in data:\n try:m.assert_room_review_locks(x['next'],x['prior']);out.append(True)\n except ValueError:out.append(False)\nprint(json.dumps(out))`],{input:JSON.stringify(lockCases),encoding:'utf8'});assert.equal(lockPy.status,0,lockPy.stderr);assert.deepEqual(JSON.parse(lockPy.stdout),lockCases.map(x=>x.allowed));console.log('PASS '+lockCases.length+' lock decisions in JS and HA Python, including cross-wall U changes from the other room.');

{const m=ready(),bad=clone(m);bad.rooms[0].confirmed=false;bad.rooms[0].review={geometry:true,thermal:false};assert.throws(()=>Core.assertRoomReviewLocks(bad,m),/Raumgeometrie/);const good=clone(m);good.rooms[0].review={geometry:true,thermal:false};assert.doesNotThrow(()=>Core.assertRoomReviewLocks(good,m));const heat=clone(good);heat.rooms[0].review.thermal=true;heat.rooms[0].floorU=0;assert.throws(()=>Core.assertRoomReviewLocks(heat,good),/Raumwärmedaten/);heat.rooms[0].floorU=good.rooms[0].floorU;assert.doesNotThrow(()=>Core.assertRoomReviewLocks(heat,good));console.log('PASS client transition gate rejects incomplete locks even outside UI buttons.');}


// Release prerequisites are separate from physical heat loss.
const releaseCases=[];function checkRelease(name,m,codes){const r=m.rooms[0];m.version=10;r.review={geometry:true,thermal:true,...r.review};const issues=Core.roomReleaseIssues(m,r);assert.deepEqual(issues.map(x=>x.code),codes,name);const row=Core.calc(m,'design').rooms[0];assert.equal(row.thermalReview.released,true,name+' physical balance');assert.equal(row.thermalReview.fullyReleased,codes.length===0);assert.equal(row.thermalReview.emitterReady,codes.length===0);assert(row.thermalReview.preliminaryLoad>0,name+' preliminary');assert.equal(row.load,row.thermalReview.preliminaryLoad);if(codes.length)assert.equal(row.power,null);releaseCases.push(m);}
checkRelease('valid nominal confirmed',ready(),[]);{const m=ready();m.components[1].radiatorNominalConfirmed=false;checkRelease('unconfirmed nominal',m,['radiator-nominal-unconfirmed']);}{const m=ready();m.components[1].qn=0;checkRelease('zero placeholder',m,['radiator-nominal-unconfirmed']);}{const m=ready();m.components=m.components.filter(c=>c.type!=='radiator');checkRelease('no heater not confirmed',m,['radiator-plan-unconfirmed']);m.rooms[0].review.noRadiator=true;checkRelease('explicit no heater',m,[]);}{const m=ready();m.rooms[0].review={noRadiator:true};checkRelease('no heater contradiction',m,['radiator-plan-conflict']);}{const m=ready();m.components[1].radiatorReference={type:'22',height:.6,length:1.2};m.components[1].height=.7;checkRelease('stale dimension reference',m,['radiator-nominal-unconfirmed']);}
{const m=ready(),c=m.components[1];Core.applyRadiatorReference(c,'22');checkRelease('exact catalog values confirmed',m,[]);const vorher=clone(m);c.qn=11;checkRelease('altered QN cannot retain reference',m,['radiator-nominal-unconfirmed']);c.qn=vorher.components[1].qn;c.n=.5;checkRelease('altered exponent cannot retain reference',m,['radiator-nominal-unconfirmed']);const v=clone(m);delete v.components[1].radiatorReference;v.components[1].qn=11;checkRelease('explicit manual overwrite without reference',v,[]);}
const resultReleasePy=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);data=json.load(sys.stdin);print(json.dumps([m.calculate(x,{}, {},None)[x['rooms'][0]['id']] for x in data]))`],{input:JSON.stringify(releaseCases),encoding:'utf8'});assert.equal(resultReleasePy.status,0,resultReleasePy.stderr);for(const [i,p] of JSON.parse(resultReleasePy.stdout).entries()){const row=Core.calc(releaseCases[i],'design').rooms[0];assert.equal(row.thermalReview.released,p.thermalReview.released);assert.equal(row.thermalReview.fullyReleased,p.thermalReview.fullyReleased);assert.equal(row.thermalReview.emitterReady,p.thermalReview.emitterReady);assert(Math.abs(row.load-p.design_w)<.011);assert.deepEqual(row.thermalReview.issues,p.thermalReview.issues);assert(Math.abs(row.thermalReview.preliminaryLoad-p.thermalReview.preliminaryLoad)<.011);}
console.log('PASS separate physical heat release and emitter readiness: missing nominal, no-heater conflict, equal heat load and JS/Python parity.');

// Reviewed room partial/reciprocal shared arrows, missing live temperatures and full export.
{const m=ready(),a=m.rooms[0],b=Core.freshRoom('Neutral neighbor',4.25,0,3,3);b.id='b';b.temp=16;b.confirmed=true;m.rooms.push(b);m.version=10;for(const w of Core.geometry(b).walls)Core.setWallProperty(m,b,w,'u',1);Core.setWallProperty(m,a,Core.geometry(a).walls.find(w=>w.id==='e0'),'thickness',.25);a.review={geometry:true,thermal:true};const r=Core.calc(m,'design');assert(r.rooms[0].thermalReview.released);assert(!r.rooms[1].thermalReview.released);assert(!Core.thermalExportReady(m));const shared=Core.heatFlowArrows(m,r,{room:'b'}).filter(x=>x.room===a.id&&x.wall==='e0');assert(shared.some(x=>x.q>0));assert(Core.heatFlowArrows(m,Core.calc(m,'live',{temps:{[a.id]:20},outside:3})).filter(x=>x.wall==='e0'&&x.q===shared[0].q).length===0);b.review={geometry:true,thermal:true,noRadiator:true};assert(Core.thermalExportReady(m));const both=Core.calc(m,'design');assert(both.rooms.every(x=>x.thermalReview.released));const sharedA=both.rooms[0].details.filter(d=>d.section?.contact?.r.id===b.id).reduce((sum,d)=>sum+d.q,0),sharedB=both.rooms[1].details.filter(d=>d.section?.contact?.r.id===a.id).reduce((sum,d)=>sum+d.q,0);assert(Math.abs(sharedA+sharedB)<1e-8);const changed=clone(m);changed.rooms[1].temp+=1;assert.throws(()=>Core.assertRoomReviewLocks(changed,m),/Gesperr/);const old=clone(m);old.version=9;delete old.rooms[0].review;delete old.rooms[1].review;assert(Core.thermalExportReady(old));console.log('PASS released-room shared surface arrows once, reciprocal signed power, missing live temperature and full export eligibility.');}

// Supplementary planning checks must remain read-only and not change thermal release.
{
 const pruefe=Function(fs.readFileSync('src/view/layout-planer/arbeitsansichten.js','utf8')+';return offenePlanungsangaben')();
 const m=Core.initial(),r=m.rooms[0],w=m.components[0],rad=m.components[1];
 const t={...w,id:'neutral-door',type:'door'},k={...w,id:'neutral-shutter',type:'shutter'};m.components.push(t,k);
 const original=clone(m),list=pruefe(Core,m,r),hat=(id,field)=>list.some(x=>x.id===id&&x.feld===field);
 assert(hat(w.id,'window-wings'));assert(hat(w.id,'window-glasmasse-bestaetigen'));assert(hat(t.id,'door-mount'));assert(hat(t.id,'contact-hinge'));assert(hat(k.id,'shutter-variant'));assert(hat(rad.id,'rad-kind'));assert(hat(rad.id,'rad-depth'));assert(hat(rad.id,'rad-thermostat-side'));assert(hat('n0','wthickness'));assert(hat(r.id,'rcu'));assert.deepEqual(m,original);
 w.windowWings=['unknown'];assert(pruefe(Core,m,r).some(x=>x.id===w.id&&x.feld==='window-operation-0'));w.windowWings=['tiltTurnRight'];w.glassW=.9;w.glassH=1.1;k.shutterVariant='vorbau';t.doorMount='room';t.hinge='left';t.openDirection='inward';const nachher=pruefe(Core,m,r);
 assert(!nachher.some(x=>x.id===w.id&&['window-wings','window-operation-0','window-glasmasse-bestaetigen'].includes(x.feld)));assert(!nachher.some(x=>x.id===t.id&&['door-mount','contact-hinge','contact-direction'].includes(x.feld)));assert(!nachher.some(x=>x.id===k.id&&['shutter-variant','cu'].includes(x.feld)));assert(nachher.some(x=>x.id===k.id&&x.feld==='shutter-depth'));r.review={geometry:true,thermal:true};assert(!pruefe(Core,m,r).some(x=>x.id===r.id&&x.ansicht==='thermo'));
 console.log('PASS planning defaults, explicit corrections and read-only review without thermal release changes.');
}

// Gross contact surfaces are not thermal net surfaces and must not invent an outdoor boundary.
{
 const anzeigen=Function(fs.readFileSync('src/view/layout-planer/wandkontakt-anzeige.js','utf8')+';return wandkontaktAnzeige')();
 const m=Core.initial(),r=m.rooms[0],nachbar=Core.freshRoom('Neutraler Gegenraum',0,-2,2,2);nachbar.id='neutral-neighbor';nachbar.h=2;m.rooms.push(nachbar);
 m.components.push({id:'neutral-door',room:nachbar.id,wall:'s0',type:'door',offset:.2,width:.8,height:1.9,sill:0,u:2});
 const w=Core.geometry(r).walls.find(w=>w.id==='n0'),original=JSON.stringify(m),sections=Core.wallSections(m,r,w),anzeige=anzeigen(Core,m,r,w,sections);
 assert.match(anzeige.kontaktMarkup,/Brutto-Wandfläche: 10,00 m²/);assert.match(anzeige.kontaktMarkup,/Geometrisch zugeordnet: 4,00 m²/);assert.match(anzeige.kontaktMarkup,/Nicht zugeordnet: 6,00 m²/);assert.match(anzeige.kontaktMarkup,/nicht automatisch Außenluft/);
 assert.match(anzeige.bauteileMarkup,/data-compid="neutral-door" data-gegenwand-objekt="true"/);assert.match(anzeige.bauteileMarkup,/Neutraler Gegenraum · Tür/);assert.match(anzeige.bauteileMarkup,/data-compid="demo-window"/);assert.equal(JSON.stringify(m),original);
 const konflikt=sections.map(abschnitt=>abschnitt.contact?{...abschnitt,geometryConflict:true,conflict:true}:abschnitt),nichtEindeutig=anzeigen(Core,m,r,w,konflikt);
 assert.match(nichtEindeutig.kontaktMarkup,/Mehrdeutige Kontaktfläche: 4,00 m²/);assert.match(nichtEindeutig.kontaktMarkup,/Geometrisch zugeordnet: 0,00 m²/);assert.doesNotMatch(nichtEindeutig.bauteileMarkup,/data-gegenwand-objekt=/);
 console.log('PASS actual gross contact/remainder geometry, explicit ambiguity, opposite opening selection and no model modification.');
}

// Format 12: staged review keeps old formats intact and never treats unconfirmed heaters as ready.
{
 const start=ready(),r=start.rooms[0];start.version=12;r.review={geometry:false,objects:false,thermal:false};start.components[1].confirmed=false;
 const models=[start],cases=[];
 function transition(name,prior,next,accepted){let ok=true;try{for(const x of next.rooms)Core.validateRoomReview(x,next.version);Core.assertRoomReviewLocks(next,prior);}catch{ok=false;}assert.equal(ok,accepted,name);cases.push({prior:clone(prior),next:clone(next),accepted});return next;}
 const geo=clone(start);geo.rooms[0].review.geometry=true;transition('geometry before heater confirmation',start,geo,true);
 const early=clone(geo);early.rooms[0].review.thermal=true;transition('thermal before objects',geo,early,false);
 const unconfirmed=clone(geo);unconfirmed.rooms[0].review.objects=true;transition('unconfirmed heater prevents object lock',geo,unconfirmed,false);
 const confirmed=clone(geo);confirmed.components[1].confirmed=true;transition('object editable despite geometry locked',geo,confirmed,true);
 const moving=clone(confirmed);moving.rooms[0].h+=.1;transition('geometry stays protected',confirmed,moving,false);
 const objects=clone(confirmed);objects.rooms[0].review.objects=true;transition('object stage accepted',confirmed,objects,true);
 const changed=clone(objects);changed.components[1].offset+=.1;transition('object geometry protected',objects,changed,false);changed.rooms[0].review.objects=false;transition('unlock and change separately',objects,changed,false);
 const unlock=clone(objects);unlock.rooms[0].review.objects=false;transition('explicit object unlock',objects,unlock,true);transition('change after unlock',unlock,changed,true);
 const thermal=clone(objects);thermal.rooms[0].review.thermal=true;transition('thermal last',objects,thermal,true);assert(Core.calc(thermal,'design').rooms[0].thermalReview.released);
 const sensors=clone(thermal);sensors.rooms[0].sensor='sensor.neutral_temperature';transition('sensor assignment remains editable',thermal,sensors,true);
 const geoOffen=clone(thermal);geoOffen.rooms[0].review.geometry=false;transition('only geometry unlock preserves other locks',thermal,geoOffen,true);assert.equal(Core.calc(geoOffen,'design').rooms[0].thermalReview.released,false);
 const konturOffen=clone(geoOffen);konturOffen.rooms[0].confirmed=false;transition('room confirmation editable without touching object/thermal locks',geoOffen,konturOffen,true);assert.equal(Core.calc(konturOffen,'design').rooms[0].load,null);
 const raumhoehe=clone(geoOffen);raumhoehe.rooms[0].h+=.1;raumhoehe.rooms[0].confirmed=false;transition('unrelated geometry height editable despite object and thermal locks',geoOffen,raumhoehe,true);
 assert.equal(Core.calc(raumhoehe,'design').rooms[0].load,null);
 const isoliertThermo=clone(geoOffen);isoliertThermo.rooms[0].ceilU+=.1;transition('unlocked geometry cannot edit locked thermal U',geoOffen,isoliertThermo,false);
 const geoWieder=clone(geoOffen);geoWieder.rooms[0].review.geometry=true;transition('reconfirm geometry without clearing unchanged downstream locks',geoOffen,geoWieder,true);assert(Core.calc(geoWieder,'design').rooms[0].thermalReview.released);
 const objekteOffen=clone(thermal);objekteOffen.rooms[0].review.objects=false;transition('only object unlock preserves thermal and geometry',thermal,objekteOffen,true);assert.equal(Core.calc(objekteOffen,'design').rooms[0].thermalReview.released,false);
 const position=clone(objekteOffen);position.components[1].offset+=.05;transition('radiator position edit with thermal still locked',objekteOffen,position,true);
 const fensterposition=clone(objekteOffen);fensterposition.components[0].offset+=.05;transition('window physical position independent of locked thermal input values',objekteOffen,fensterposition,true);
 const nummer=clone(objekteOffen);nummer.components[1].height+=.05;transition('manual capacity cannot retain stale confirmation after size change',objekteOffen,nummer,false);
 nummer.components[1].radiatorNominalConfirmed=false;transition('physical change may invalidate but not change locked manual QN',objekteOffen,nummer,true);
 const falscheLeistung=clone(nummer);falscheLeistung.components[1].qn+=10;transition('physical edit cannot modify locked QN',objekteOffen,falscheLeistung,false);
 const objektNeu=clone(nummer);objektNeu.rooms[0].review.objects=true;transition('objects reapproved without false thermal release',nummer,objektNeu,true);assert.equal(Core.calc(objektNeu,'design').rooms[0].thermalReview.released,true);assert.equal(Core.calc(objektNeu,'design').rooms[0].thermalReview.fullyReleased,false);assert.equal(Core.calc(objektNeu,'design').rooms[0].power,null);assert(Core.roomReleaseIssues(objektNeu,objektNeu.rooms[0]).some(x=>x.code==='radiator-nominal-unconfirmed'));
 const gruppen=clone(thermal);gruppen.components[0].groupDetached=true;transition('physical grouping metadata protected by object lock',thermal,gruppen,false);
 const thermoOffen=clone(geoOffen);thermoOffen.rooms[0].review.thermal=false;transition('thermal unlock never relocks geometry',geoOffen,thermoOffen,true);
 const wrong=clone(geoOffen);wrong.rooms[0].review.objects=false;wrong.rooms[0].review.thermal=false;const reopen=clone(wrong);reopen.rooms[0].review.objects=true;transition('no new object approval while geometry is open',wrong,reopen,false);
 const cascade=clone(thermal);cascade.rooms[0].review={geometry:false,objects:false,thermal:false};transition('geometry unlock clears all',thermal,cascade,true);
 const old=clone(geo);old.version=11;delete old.rooms[0].review.objects;old.rooms[0].review.thermal=true;
 const migrated=clone(old);migrated.version=12;migrated.rooms[0].review.objects=false;migrated.rooms[0].review.thermal=false;transition('explicit migration retains geometry with no implied confirmation',old,migrated,true);
 const draft=clone(migrated);draft.components[1].confirmed=true;transition('legacy scope protected until migration',old,draft,false);transition('new geometry scope after migration',migrated,draft,true);
 const reverted=clone(draft);delete reverted.rooms[0].review.objects;transition('cannot silently downgrade a staged review',draft,reverted,false);
 const py=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys
spec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);data=json.load(sys.stdin)
def test(c):
 try:
  m.validate(c['next']);m.assert_room_review_locks(c['next'],c['prior']);m.assert_new_room_reviews(c['next'],c['prior']);return True
 except ValueError:return False
print(json.dumps([test(c) for c in data]))`],{input:JSON.stringify(cases),encoding:'utf8'});assert.equal(py.status,0,py.stderr);assert.deepEqual(JSON.parse(py.stdout),cases.map(c=>c.accepted));
 console.log('PASS format 12 geometry -> objects -> thermal, unconfirmed radiator blocked, explicit migration, sensor independence, independent unlock, no heat until all approvals, legacy compatibility and JS/Python parity.');
}

// Physical and performance reference are independent: applying a bath reference
// must not change any field protected by an explicit objects review.
{
 const model=ready(),raum=model.rooms[0],heizkoerper=model.components[1];
 model.version=12;raum.review={geometry:true,objects:true,thermal:false};
 Object.assign(heizkoerper,{radiatorKind:'bath',height:1.222,width:.5,visualDepth:.105,visualWallOffset:.12,confirmed:true});
 const prior=clone(model),vor=clone(heizkoerper);
 Core.applyRadiatorReference(heizkoerper,'flores2025');
 assert.equal(heizkoerper.qn,581);
 for(const feld of ['radiatorKind','width','height','offset','visualDepth','visualWallOffset','confirmed'])assert.deepEqual(heizkoerper[feld],vor[feld],feld);
 assert.deepEqual(Core.roomReviewShape(model,raum,'objects'),Core.roomReviewShape(prior,prior.rooms[0],'objects'));
 Core.assertRoomReviewLocks(model,prior);
 const py=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');x=importlib.util.module_from_spec(spec);spec.loader.exec_module(x);vor,nach=json.load(sys.stdin);assert x.room_review_shape(vor,vor['rooms'][0],'objects')==x.room_review_shape(nach,nach['rooms'][0],'objects');assert x.heizkoerper_referenz_passt(nach['components'][1])`],{input:JSON.stringify([prior,model]),encoding:'utf8'});assert.equal(py.status,0,py.stderr);
 const kopie=clone(heizkoerper);Core.setRadiatorKind(heizkoerper,'22');
 assert.equal(heizkoerper.qn,kopie.qn);assert.deepEqual(heizkoerper.badheizkoerperReferenz,kopie.badheizkoerperReferenz);
 assert.equal(heizkoerper.radiatorNominalConfirmed,kopie.radiatorNominalConfirmed);
 assert.equal(Core.heizkoerperReferenzPasst(heizkoerper),false);
 Core.validateHeating(heizkoerper);assert(Core.roomReleaseIssues(model,raum).some(x=>x.code==='radiator-nominal-unconfirmed'));
 assert.throws(()=>Core.assertRoomReviewLocks(model,prior),/Gesperr/);
 console.log('PASS isolated thermal reference under object lock; physical change preserves nominal inputs, mismatch requires review, JS/Python object signature unchanged.');
}

// A valid design result may be displayed as an explicitly labelled estimate, never as a live heat path.
{
 const m=ready(),a=m.rooms[0],b=Core.freshRoom('Neutral neighbor',4.25,0,3,3);b.id='b';b.temp=16;b.confirmed=true;m.rooms.push(b);m.version=10;
 for(const w of Core.geometry(b).walls)Core.setWallProperty(m,b,w,'u',1);
 Core.setWallProperty(m,a,Core.geometry(a).walls.find(w=>w.id==='e0'),'thickness',.25);a.review={geometry:true,thermal:true};
 const norm=Core.calc(m,'design'),live=Core.calc(m,'live',{temps:{[a.id]:20},outside:3});
 const before=JSON.stringify(live),label=Core.raumHeizlastAnzeige(live,norm,'live');
 assert.equal(live.rooms[0].load,null);assert.equal(label[a.id].quelle,'norm-ersatz');assert.equal(label[a.id].value,norm.rooms[0].load);assert.equal(label[b.id].quelle,'fehlend');
 for(const svg of [Core.planSVG(m,live,{},{heizlastAnzeige:label,arrows:true}),Core.isoSVG(m,live,{},{heizlastAnzeige:label,arrows:true})]){assert(svg.body.includes('data-heat-value-source="norm-ersatz"'));assert(svg.body.includes('~'+Core.fmt(label[a.id].value,0)+' W'));assert(svg.body.includes('Keine Messung.'));}
 assert.equal(JSON.stringify(live),before);assert.equal(live.total,null);
 assert.equal(Core.heatFlowArrows(m,live).some(x=>x.room===a.id&&x.wall==='e0'),false);
 const recovered=Core.calc(m,'live',{temps:{[a.id]:20,b:16},outside:3}),restored=Core.raumHeizlastAnzeige(recovered,norm,'live');
 assert(Number.isFinite(recovered.rooms[0].load));assert.equal(restored[a.id].quelle,'live-modell');assert.equal(restored[a.id].value,recovered.rooms[0].load);
 const zero=Core.raumHeizlastAnzeige({rooms:[{r:a,load:0,thermalReview:{released:true}}]},norm,'live');assert.equal(zero[a.id].value,0);assert.equal(zero[a.id].quelle,'live-modell');
 assert.equal(Core.raumHeizlastAnzeige(live,norm,'manual')[a.id].quelle,'fehlend');
 console.log('PASS labelled design estimate only, live balance untouched, partial arrows, missing review, zero and sensor recovery.');
}

// A released building heat balance is not permission to recommend hydraulic
// settings or supply temperature using stale, contradictory emitter data.
{
 const m=ready(),r=m.rooms[0],rad=m.components[1];
 m.version=12;r.review={geometry:true,objects:true,thermal:true};Core.setRadiatorKind(rad,'22');Core.applyRadiatorReference(rad,'22');rad.confirmed=true;m.flow=75;m.return=65;rad.hydraulic=Core.eclipseValve();rad.hydraulic.dpKPa=20;
 const norm=Core.calc(m,'design'),basis=norm.rooms[0],kurve=Core.heatCurve(m,m.outside,10);
 assert(basis.thermalReview.emitterReady&&basis.thermalReview.released);assert.equal(kurve.status,'ok');assert.equal(Core.hydraulicDesign(m,basis,rad).status,'ok');
 const Report=Function('Core',fs.readFileSync('reports.js','utf8')+';return Reports')(Core);
 const prueffaelle=[];
 for(const aendern of [
  n=>{n.components[1].radiatorReference.length=.9;},
  n=>{n.components[1].radiatorNominalConfirmed=false;},
  n=>{n.components[1].qn=0;},
  n=>{n.rooms[0].review.noRadiator=true;},
  n=>{n.components[1].radiatorKind='10';},
 ]){
  const n=clone(m);aendern(n);const vorher=JSON.stringify(n),erg=Core.calc(n,'design'),row=erg.rooms[0],c=n.components[1];
  assert.equal(row.load,basis.load);assert.equal(row.thermalReview.released,true);assert.equal(row.thermalReview.emitterReady,false);assert.equal(row.power,null);
  for(const [art,opt] of [['Spreizung',{ruecklaufArt:'spread',spreizung:10,maxVorlauf:90}],['Fest',{ruecklaufArt:'fixed',ruecklauf:45,maxVorlauf:90}]]){
   const q=Core.heiztemperaturAusRaumlast(n,erg,opt);assert.equal(q.status,'infeasible',art);assert.equal(q.flow,null);assert.equal(q.return,null);assert(q.rooms[0].issues.length);
   // Supplying an old, previously valid load result cannot bypass current emitter checks.
   const stale=Core.heiztemperaturAusRaumlast(n,norm,opt);assert.equal(stale.status,'infeasible');prueffaelle.push({model:n,result:{total:erg.total,rooms:[{r:row.r,T:row.T,load:row.load,thermalReview:row.thermalReview}]},opt,expected:q});
  }
  assert.equal(Core.heatCurve(n,n.outside,10).flow,null);
  for(const rr of [row,basis]){const hd=Core.hydraulicDesign(n,rr,c);assert.equal(hd.status,'unconfirmed-emitter');assert(hd.issues.length);assert.equal(hd.designFlow,undefined);assert.equal(hd.valve,undefined);}
  const bericht=Report.designSnapshot(n,'design'),hk=bericht.sheets[4].rows[0];assert.equal(hk[11],null);assert.equal(hk[12],null);assert.equal(hk[15],null);assert.match(hk[26],/nicht bestätigt/);
  assert.equal(JSON.stringify(n),vorher);
 }
 const parity=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);data=json.load(sys.stdin);print(json.dumps([m.heiztemperatur_aus_raumlast(x['model'],x['result'],x['opt']) for x in data]))`],{input:JSON.stringify(prueffaelle),encoding:'utf8'});assert.equal(parity.status,0,parity.stderr);for(const [i,result] of JSON.parse(parity.stdout).entries())assert.deepEqual(result,prueffaelle[i].expected);
 const ohne=clone(m);ohne.components=ohne.components.filter(c=>c.type!=='radiator');ohne.rooms[0].review.noRadiator=true;assert.equal(Core.heatCurve(ohne,ohne.outside,10).rooms[0].status,'insufficient');delete ohne.rooms[0].review.noRadiator;assert.equal(Core.heatCurve(ohne,ohne.outside,10).rooms[0].status,'unknown');
 assert.equal(Core.calc(m,'design').rooms[0].load,basis.load);assert.equal(Core.heatCurve(m,m.outside,10).flow,kurve.flow);
 console.log('PASS release, hydraulic and inverse emitter readiness: stale reference, stale load result, confirmation, zero QN, type change, no-heater conflict, 10 JS/Python inverse cases and reports.');
}
