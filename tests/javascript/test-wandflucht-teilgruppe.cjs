const fs=require('fs'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const C=Function(fs.readFileSync('core.js','utf8')+';return Core')(),clone=x=>JSON.parse(JSON.stringify(x));
function fixture(version,objects){
 const m=C.initial(),r=C.freshRoom('Neutral editing room',0,0,4,3),neighbor=C.freshRoom('Neutral protected room',4.2,0,2,3);
 r.id='editable';neighbor.id='locked';delete r.rects;r.points=[[0,0],[1,0],[2,0],[4,0],[4,3],[0,3]];neighbor.confirmed=true;neighbor.review={geometry:true,...(objects?{objects:true}:{}),thermal:false};m.version=version;m.rooms=[r,neighbor];m.components=[];
 for(const a of m.rooms)for(const w of C.geometry(a).walls)a.walls[w.id]={u:1.2,boundary:'outside',neighborT:20,thickness:.2};
 r.walls.p2.u=2.3; // intentional thermal divide, not merged into the compatible run
 const shared=C.geometry(r).walls.find(w=>w.side==='e');m.components.push({id:'neutral-door',room:r.id,wall:shared.id,type:'door',offset:.5,width:.8,height:2,sill:0,u:2,confirmed:true});
 return m;
}
const checks=[];
for(const [version,objects] of [[10,false],[12,true]]){
 const initial=fixture(version,objects),n=clone(initial),r=n.rooms[0],before=C.geometry(r).area,oldDoor=clone(n.components[0]),oldPosition=C.position(C.geometry(r).walls.find(w=>w.id===oldDoor.wall),oldDoor.offset);
 const res=C.vereineFluchtendeTeilwaende(n,r.id,'p1');assert(res.ok,res.reason);assert.equal(res.anzahl,2);assert.equal(C.geometry(r).walls.length,5);assert.equal(C.geometry(r).area,before);
 assert.equal(n.rooms[0].walls.p1.u,2.3,'different thermal part is not overwritten');
 assert.notEqual(n.components[0].wall,oldDoor.wall,'remote shared wall is reindexed');
 assert.deepEqual(C.position(C.geometry(r).walls.find(w=>w.id===n.components[0].wall),n.components[0].offset),oldPosition);
 assert.equal(n.components[0].confirmed,true);assert.deepEqual(n.rooms[1],initial.rooms[1]);C.assertRoomReviewLocks(n,initial);
 checks.push({old:initial,next:n,allowed:true});
 const moved=clone(n);moved.rooms[0].points=moved.rooms[0].points.map(([x,y])=>[x-.02,y]);assert.throws(()=>C.assertRoomReviewLocks(moved,initial),/Gesperrte/);checks.push({old:initial,next:moved,allowed:false});
 const door=clone(n);door.components[0].offset+=.1;assert.throws(()=>C.assertRoomReviewLocks(door,initial),/Gesperrte/);checks.push({old:initial,next:door,allowed:false});
 const preview=C.wandsegmentEntfernenVorschau(initial,'editable','p1','start');assert(preview.ok,preview.reason);assert.equal(C.geometry(preview.candidate.rooms[0]).area,before);
}
const py=spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys
spec=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py')
x=importlib.util.module_from_spec(spec);spec.loader.exec_module(x)
out=[]
for case in json.load(sys.stdin):
 try: x.assert_room_review_locks(case['next'],case['old']);out.append(True)
 except ValueError: out.append(False)
print(json.dumps(out))`],{input:JSON.stringify(checks),encoding:'utf8'});assert.equal(py.status,0,py.stderr);assert.deepEqual(JSON.parse(py.stdout),checks.map(c=>c.allowed));
console.log('PASS compatible selected wall subset merges without changing protected adjacent coordinates, objects or confirmation; actual neighboring movement and opening changes blocked; JS/Python lock parity; segment deletion preview.');
