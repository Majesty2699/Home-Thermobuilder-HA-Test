const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console});vm.runInContext(fs.readFileSync('core.js','utf8')+';globalThis.C=Core;',ctx);const C=ctx.C;
const close=(a,b)=>Math.abs(a-b)<1e-8;
for(const side of ['n','e','s','w'])for(const depth of [undefined,.08,.24])for(const detail of [false,true]){
 const m=C.initial(),r=m.rooms[0],w=C.geometry(r).walls.find(w=>w.side===side),c=m.components[0];
 m.components=[c];Object.assign(c,{wall:w.id,offset:.3,width:1.2,height:1.4,sill:.5});
 if(depth!==undefined)r.walls[w.id]={u:1.22,thickness:depth};
 if(detail){C.setWindowPanes(c,[{left:.05,bottom:.05,width:.5,height:1.3},{left:.65,bottom:.05,width:.5,height:1.3}]);C.setPaneLeaf(c,0,{id:'leaf',operation:'tiltTurnLeft',role:'window',direction:'inward',contactSensor:'binary_sensor.demo_window'});}
 else c.contactSensor='binary_sensor.demo_window';
 const vorher=JSON.stringify(m),berechnung=C.calc(m),thickness=C.wallProps(m,r,w).thickness;
 const normal=C.normal(w),depthOf=p=>(p[0]-w.a[0])*normal[0]+(p[1]-w.a[1])*normal[1];
 function surfaces(outside,open){const list=[];const live={components:{[c.id]:{status:'valid',open,leaves:{leaf:{status:'valid',open}}}}};C.isoSVG(m,berechnung,{}, {dashboard:true,cut:false,outside,live,onSurface:s=>list.push(s)});return list;}
 for(const open of [false,true]){
  const innen=surfaces(false,open),aussen=surfaces(true,open),fenster=s=>s.attrs.includes('data-comp="'+c.id+'"'),coords=s=>s.filter(fenster).map(q=>q.points);
  assert.deepEqual(coords(innen),coords(aussen),'Window geometry must never jump during exterior/interior blend');
  for(const ansicht of [innen,aussen]){
   const sturz=ansicht.filter(q=>q.attrs.includes('data-wall="'+w.id+'"')&&q.attrs.includes('data-opening-reveal="lintel"'));
   assert.ok(sturz.length>0,'Missing lintel underside');
   assert.ok(sturz.every(q=>q.points.every(p=>close(p[2],c.sill+c.height))));
   assert.ok(sturz.some(q=>q.points.some(p=>close(depthOf(p),0))&&q.points.some(p=>close(depthOf(p),thickness))));
   const fest=ansicht.filter(q=>fenster(q)&&(q.attrs.includes('data-stationary-jamb="true"')||q.attrs.includes('data-fixed-facade-profile="true"')));
   assert.ok(fest.length>0);
   assert.ok(fest.every(q=>q.points.every(p=>close(depthOf(p),thickness/2))),'Fixed jamb shares wall opening plane');
  }
 }
 assert.equal(JSON.stringify(m),vorher);assert.equal(C.calc(m).total,berechnung.total);
}
console.log('PASS 24 facade fixtures, every wall direction, explicit/default depth, legacy/detailed opening with closed/open state: fixed window plane, solid lintel underside, unchanged thermal model.');
