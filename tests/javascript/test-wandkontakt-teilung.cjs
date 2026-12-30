const fs=require('fs'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const C=Function(fs.readFileSync('core.js','utf8')+';return Core')(),clone=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const m=C.initial(),r=C.freshRoom('Neutral editing room',0,0,4,3),n=C.freshRoom('Neutral connected room',0,-2.2,1.4,2);
 r.id='editable';n.id='other';delete r.rects;r.points=[[0,0],[4,0],[4,3],[0,3]];m.version=12;m.rooms=[r,n];m.components=[];n.confirmed=true;n.review={geometry:true,objects:false,thermal:false};
 for(const a of m.rooms)for(const w of C.geometry(a).walls)a.walls[w.id]={u:1.2,boundary:'outside',neighborT:20,thickness:.2};
 r.walls.p0.boundary=n.id;
 m.components.push({id:'neutral-window',room:r.id,wall:'p0',type:'window',offset:2,width:1,height:1,sill:1,u:1.1,confirmed:true});
 return m;
}
const old=fixture(),snapshot=clone(old),v=C.wandkontaktTeilungVorschau(old,'editable','p0','neighbor');assert.ok(v.ok,v.reason);assert.deepEqual(old,snapshot);const n=v.kandidat,r=n.rooms[0];assert.equal(C.geometry(r).area,C.geometry(old.rooms[0]).area);assert.deepEqual(v.abschnitte.map(w=>[Math.round(w.laenge*10),w.gegenraum]),[[14,'other'],[26,null]]);assert.equal(r.walls[v.abschnitte[0].wandId].boundary,'other');assert.equal(r.walls[v.abschnitte[1].wandId].boundary,'neighbor');
assert.equal(r.walls[v.abschnitte[1].wandId].u,1.2);assert.equal(n.components[0].confirmed,true);assert.equal(n.components[0].offset,.6);assert.deepEqual(C.position(C.geometry(r).walls.find(w=>w.id===n.components[0].wall),n.components[0].offset),[2,0]);assert.deepEqual(n.rooms[1],old.rooms[1]);C.assertRoomReviewLocks(n,old);
const noMerge=C.vereineFluchtendeTeilwaende(n,r.id,v.abschnitte[0].wandId);assert.equal(noMerge.ok,false);
const crossing=fixture();crossing.components[0].offset=1;assert.equal(C.wandkontaktTeilungVorschau(crossing,'editable','p0','neighbor').ok,false);
const locked=fixture();locked.rooms[0].review={geometry:true,objects:false,thermal:false};assert.equal(C.wandkontaktTeilungVorschau(locked,'editable','p0','neighbor').ok,false);
const manual=fixture();const auto=clone(manual);auto.rooms[1].rects[0][0]=.2;auto.rooms[1].review.geometry=false;manual.rooms[1].review.geometry=false;C.normalisiereNeueWandkontakte(auto,manual,{room:'editable',wall:'p0'});assert.equal(C.geometry(auto.rooms[0]).walls.length,6);
const unmodified=fixture();C.normalisiereNeueWandkontakte(unmodified,clone(unmodified),{});assert.equal(C.geometry(unmodified.rooms[0]).walls.length,4);
const frei=fixture();frei.rooms.pop();const freiSplit=C.wandkontaktTeilungVorschau(frei,'editable','p0',undefined,1.1);assert.ok(freiSplit.ok,freiSplit.reason);assert.equal(freiSplit.abschnitte.length,2);assert.equal(freiSplit.abschnitte[0].laenge,1.1);
const einrasten=fixture();const snap=C.wandkontaktTeilungVorschau(einrasten,'editable','p0',undefined,1.36);assert.ok(snap.ok,snap.reason);assert.equal(snap.abschnitte.length,2);assert.equal(snap.abschnitte[0].laenge,1.4);
const t=fixture();t.rooms[1].review.geometry=false;const tr=t.rooms[0];tr.points=[[0,0],[1.36,0],[4,0],[4,3],[0,3]];tr.walls={p0:tr.walls.p0,p1:{...tr.walls.p0,boundary:'neighbor'},p2:tr.walls.p1,p3:tr.walls.p2,p4:tr.walls.p3};t.components[0].wall='p1';t.components[0].offset=.64;
const tSnap=C.rastenderWandTrennpunkt(t,'editable',1);assert.ok(tSnap.ok,tSnap.reason);assert.deepEqual(tSnap.punkt,[1.4,0]);assert.equal(tSnap.kandidat.rooms[0].points.length,5);assert.equal(tSnap.kandidat.components[0].offset,.6);assert.equal(C.vereineFluchtendeTeilwaende(tSnap.kandidat,'editable','p0').ok,false);
const result=spawnSync(process.env.PYTHON||'python',['-c',"import importlib.util,json,sys\nspec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py')\nx=importlib.util.module_from_spec(spec);spec.loader.exec_module(x)\no,n=json.load(sys.stdin);x.assert_room_review_locks(n,o);x.validate(n);print('PASS Python backend validation and protected neighbor')"],{input:JSON.stringify([old,n]),encoding:'utf8'});assert.equal(result.status,0,result.stderr);console.log(result.stdout);console.log('PASS contact split and exact remainder, safe lock, unchanged dimensions and window, boundary-safe fusion, atomic rejection and automatic new contacts');
