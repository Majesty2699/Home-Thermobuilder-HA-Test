const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),child=require('node:child_process');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core;'+fs.readFileSync('src/fachlogik/einrichtung/raumpruef-befehl.js','utf8')+';this.befehl=raumpruefBefehl;',ctx);const C=ctx.C,clone=x=>JSON.parse(JSON.stringify(x));
function raum(id,rects,points=null){const r=C.freshRoom(id,...rects[0]);r.id=id;r.rects=rects;if(points){r.points=points;delete r.rects;}r.confirmed=true;r.review={geometry:true,objects:false,thermal:false};for(const w of C.geometry(r).walls)r.walls[w.id]={u:1,boundary:'outside',neighborT:20};return r;}
function heizkoerper(r,w,offset,depth,center){return {id:'neutral-radiator',room:r.id,wall:w.id,type:'radiator',offset,width:1,height:.6,sill:.15,visualDepth:depth,visualWallOffset:center,u:0,qn:1000,n:1.3,confirmed:true,radiatorNominalConfirmed:true};}
const model=(rs,cs)=>({...C.initial(),version:12,rooms:rs,components:cs}),faelle=[];
function ergaenze(name,m,r,c){const vor=JSON.stringify(m),issues=C.roomObjectIssues(m,r),collision=c.type==='radiator'?C.radiatorCollision(m,c):null,batch=C.raumObjektSammelpruefung(m,r);const codes=issues.filter(x=>['object-radiator-conflict','object-junction-conflict'].includes(x.code));assert.deepEqual(clone(codes),clone(batch.probleme.filter(x=>['object-radiator-conflict','object-junction-conflict'].includes(x.code))));if(collision!==null)assert.equal(codes.some(x=>x.code==='object-radiator-conflict'),collision>1e-6);assert.equal(JSON.stringify(m),vor);
 if(codes.length){assert.throws(()=>ctx.befehl(C,m,r.id,'objekte-sperren'));assert.equal(JSON.stringify(m),vor);const next=clone(m);next.rooms.find(x=>x.id===r.id).review.objects=true;assert.throws(()=>C.assertRoomReviewLocks(next,m));}
 if(codes.length){const prior=clone(m),pr=prior.rooms.find(x=>x.id===r.id);pr.review.objects=true;pr.review.thermal=true;const snapshot=JSON.stringify(prior);assert.equal(C.raumFreigabeStatus(prior,pr).released,false);assert.equal(pr.review.objects,true);assert.equal(pr.review.thermal,true);assert.equal(JSON.stringify(prior),snapshot);}
 faelle.push({name,m,room:r.id,component:c.id,codes:clone(codes),collision});}
const shapes=[
 ['diagonal',[[0,0],[4,0],[3,3],[1,3]]],
 ['konkav',[[0,0],[6,0],[6,3],[4,3],[4,.3],[3,.3],[3,3],[0,3]]],
 ['umgekehrt',[[0,0],[1,3],[3,3],[4,0]]],
 ['collinear',[[0,0],[2,0],[4,0],[3,3],[1,3]]]
];
for(const [name,points] of shapes){for(const offset of [0,.001,.1,.15,.5,1.5,2,2.9])for(const [depth,center] of [[.13,.1],[.2,.3],[.2,.1]]){const r=raum('shape',[[0,0,4,3]],points),w=C.geometry(r).walls.find(w=>w.a[1]===0&&w.b[1]===0&&offset+1<=w.len+.001);if(!w)continue;const c=heizkoerper(r,w,offset,depth,center);ergaenze(name+' '+offset+'/'+depth+'/'+center,model([r],[c]),r,c);}}
for(const rects of [[[0,0,4,3]],[[0,0,3,3],[2,0,3,2]],[[0,0,3,3],[3,0,3,.3],[4,.3,2,2.7]]])for(const offset of [0,.1,1,2,2.9]){const r=raum('rect',rects),w=C.geometry(r).walls.find(w=>w.side==='n'&&offset+1<=w.len+.001);if(!w)continue;const c=heizkoerper(r,w,offset,.2,.3);ergaenze('rect union '+offset,model([r],[c]),r,c);}
for(const gap of [0,.2])for(const offset of [0,2.8,2.925,2.94,3]){const a=raum('host',[[0,0,4,3]]),b=raum('counter',[[4+gap,0,3,3]]);if(gap){a.walls.e0.thickness=b.walls.w0.thickness=gap;}const c=heizkoerper(a,C.geometry(a).walls.find(w=>w.side==='n'),offset,.13,.1);ergaenze('shared wall '+gap+'/'+offset,model([a,b],[c]),a,c);}
for(const gap of [0,.15])for(const offset of [0,.8,1,2,3,3.001,3.25,4,4.25,5]){const a=raum('host',[[0,0,6,4]]),b=raum('counter',[[1,4+gap,3,3]]);if(gap)a.walls.s0.thickness=b.walls.n0.thickness=gap;b.walls.w0.thickness=.2;b.walls.e0.thickness=.25;const c={id:'door-protect',room:a.id,wall:'s0',type:'door',offset,width:1,height:2,sill:0,u:2,confirmed:true};ergaenze('wall junction '+gap+'/'+offset,model([a,b],[c]),a,c);}
const python=child.spawnSync(process.env.PYTHON||'python',['-c',`import importlib.util,json,sys
s=importlib.util.spec_from_file_location('neutral_model','custom_components/thermobuilder/model.py');p=importlib.util.module_from_spec(s);s.loader.exec_module(p)
out=[]
for x in json.load(sys.stdin):
 m=x['m'];rooms={r['id']:r for r in m['rooms']};geos={r['id']:p.geometry(r) for r in m['rooms']};r=rooms[x['room']];c=next(c for c in m['components'] if c['id']==x['component']);w=next(w for w in geos[r['id']][1] if w['id']==c['wall'])
 codes=[i for i in p.room_object_issues(m,r,geos,rooms) if i['code'] in ('object-radiator-conflict','object-junction-conflict')]
 collision=p.heizkoerper_kollision(r,w,c,rooms,geos,lambda r,w:p.wandkontakte(r,w,rooms,geos),lambda r,w:p.wall_sections(r,w,rooms,geos),p.konvexe_raumflaechen(r)) if c['type']=='radiator' else None
 if codes:
  import copy
  nxt=copy.deepcopy(m);next(r for r in nxt['rooms'] if r['id']==x['room'])['review']['objects']=True
  try:p.assert_room_review_locks(nxt,m);p.assert_new_room_reviews(nxt,m)
  except ValueError:pass
  else:raise AssertionError(x['name'])
  locked=copy.deepcopy(m);lr=next(r for r in locked['rooms'] if r['id']==x['room']);lr['review'].update(objects=True,thermal=True)
  prior=json.dumps(locked,sort_keys=True);assert p.room_release_status(locked,lr)['released'] is False
  assert lr['review']['objects'] and lr['review']['thermal'] and json.dumps(locked,sort_keys=True)==prior
 out.append({'codes':codes,'collision':collision})
print(json.dumps(out))`],{input:JSON.stringify(faelle),encoding:'utf8'});assert.equal(python.status,0,python.stderr);const out=JSON.parse(python.stdout);for(const [i,x] of faelle.entries()){assert.deepEqual(out[i].codes,x.codes,x.name);if(x.collision!==null)assert.ok(Math.abs(out[i].collision-x.collision)<1e-8,x.name+JSON.stringify([out[i],x.collision]));}
console.log(faelle.length+' JS/Python physical collision/lock cases matched; '+faelle.filter(x=>x.codes.length).length+' conflicts, '+faelle.filter(x=>!x.codes.length).length+' free; all inputs unchanged.');
