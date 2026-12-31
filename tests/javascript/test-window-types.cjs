const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console,Math,Date});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core;',ctx);
const C=ctx.C,m=C.initial(),c=m.components[0],before=C.calc(m).total,uw=C.uw(c);
C.setWindowWings(c,['fixed','turnLeft','tiltTurnRight']);assert.equal(C.requiredProjectVersion(m),5);assert.equal(C.uw(c),uw);assert.equal(C.calc(m).total,before);assert.equal(c.panes,undefined);
const view=()=>C.isoSVG(m,C.calc(m),{room:'demo',wall:'n0',component:c.id},{yaw:-.65,pitch:.1,focus:{room:'demo',wall:'n0',component:c.id}}).body;
for(const op of c.windowWings)assert.ok(view().includes('data-window-operation="'+op+'"'));
assert.equal((C.planSVG(m,C.calc(m)).body.match(/data-window-divider="true"/g)||[]).length,2);
const save=JSON.stringify(c);assert.throws(()=>C.setWindowWings(c,['x']),/Fensterflügel/);assert.equal(JSON.stringify(c),save);
C.setWindowFrame(c,{left:.1,right:.11,top:.09,bottom:.08});const measured=C.uw(c);C.setWindowWings(c,['tilt','fixed']);assert.equal(C.uw(c),measured);assert.equal(c.panes,undefined);
C.adoptWingPanes(c);assert.equal(c.panes.length,2);const detailed=JSON.stringify(c.panes),detailedU=C.uw(c);C.setWindowWings(c,['fixed','turnLeft','tilt']);assert.equal(JSON.stringify(c.panes),detailed);assert.equal(C.uw(c),detailedU);
C.setWindowWings(c,['fixed','turnLeft']);c.contactSensor='binary_sensor.demo_window';const live={components:{[c.id]:{status:'valid',open:true}}},closed={components:{[c.id]:{status:'valid',open:false}}};
const opts={yaw:-.65,pitch:.1,focus:{room:'demo',wall:'n0',component:c.id},dashboard:true};const surfaces=(s,p)=>{const a=[];C.isoSVG(m,C.calc(m),{}, {...opts,live:s,previousLive:p,onSurface:x=>a.push(x)});return a.filter(x=>x.attrs.includes('data-part="glass"'));};
assert.deepEqual(surfaces(live,closed).map(x=>x.points),surfaces(closed,live).map(x=>x.points));assert.ok(surfaces(live,closed).every(x=>!x.motion?.frames));assert.equal(C.componentLiveState(c,{live}).label,'Offen (Flügel/Öffnungsart unbekannt)');
const door={id:'door',room:'demo',wall:'s0',type:'door',offset:.2,width:.9,height:2,sill:0,u:2,confirmed:true};m.components.push(door);const dim=[door.offset,door.width,door.height,door.wall,door.u];C.mirrorDoor(door,'hinge');assert.equal(door.hinge,'right');C.mirrorDoor(door,'direction');assert.equal(door.openDirection,'outward');C.mirrorDoor(door,'both');assert.equal(door.hinge,'left');assert.equal(door.openDirection,'inward');assert.deepEqual([door.offset,door.width,door.height,door.wall,door.u],dim);
assert.ok(C.planSVG(m,C.calc(m),{}, {editable:true}).body.includes('data-door-construction="true"'));
vm.runInContext(fs.readFileSync('templates.js','utf8')+';this.T=TemplateTools;',ctx);const T=ctx.T,t=T.captureComponent(c),copy=T.createComponent(m,t,'demo','e0',true);assert.equal(copy.windowWings.join(','),'turnRight,fixed');assert.equal(copy.contactSensor,undefined);
console.log('PASS window/door construction: schematic wings do not alter thermal values, optional measured-pane conversion, static binary state, and independent door mirror.');

// An exactly wall-wide opening must not overhang at either endpoint, including selection.
const edge=C.initial(),wc=edge.components[0],ww=C.geometry(edge.rooms[0]).walls.find(w=>w.id===wc.wall);
wc.width=ww.len;wc.offset=0;
for(const selection of [{},{component:wc.id}]){const svg=C.planSVG(edge,C.calc(edge),selection).body;const line=svg.match(new RegExp('<line[^>]*data-comp="'+wc.id+'"[^>]*>'))?.[0];assert.ok(line);assert.match(line,/stroke-linecap="butt"/);}

{
 const c={type:'window',width:1.55,height:1.5,ug:1.1,uf:1.5,psi:.02};
 C.setWindowPanes(c,[{left:.1,bottom:.1,width:.6,height:.6,ug:1},{left:.76,bottom:.1,width:.69,height:.6,ug:2},{left:.1,bottom:.76,width:.6,height:.64},{left:.76,bottom:.76,width:.69,height:.64}]);
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b),before=JSON.parse(JSON.stringify(c)),a=C.windowBreakdown(c);
 assert.equal(C.windowMullions(c).length,4);
 close(C.moveWindowMullion(c,'x-0-1',.103),.1);
 close(c.panes[0].width,.7);close(c.panes[1].left,.86);close(c.panes[1].width,.59);
 close(c.panes[1].left-c.panes[0].left-c.panes[0].width,.06);
 close(c.width,before.width);close(c.height,before.height);
 close(C.windowBreakdown(c).Ag,a.Ag);close(C.windowBreakdown(c).hGlass,a.hGlass-.06);
 assert.equal(C.windowMullions(c).some(m=>m.id==='z-0-2'),false); // non-aligned T-junction no longer adjacent
 close(C.moveWindowMullion(c,'x-0-1',100),.58);
 close(c.panes[1].width,.01);C.validateOpeningThermal(c);
 assert.throws(()=>C.moveWindowMullion(c,'z-0-2',.1));
 const fresh=JSON.parse(JSON.stringify(before));close(C.moveWindowMullion(fresh,'z-0-2',-.103),-.1);
 close(fresh.panes[0].height,.5);close(fresh.panes[2].bottom,.66);close(fresh.panes[2].height,.74);
 close(fresh.panes[2].bottom-fresh.panes[0].bottom-fresh.panes[0].height,.06);
 const middle={type:'window',width:2,height:1,ug:1.1,uf:1.5,psi:.02};
 C.setWindowPanes(middle,[{left:.1,bottom:.1,width:.5,height:.8},{left:.7,bottom:.1,width:.5,height:.8},{left:1.3,bottom:.1,width:.6,height:.8}]);
 assert.equal(C.windowMullions(middle).length,2);assert.ok(!C.windowMullions(middle).some(m=>m.id==='x-0-2'));
 console.log('PASS true shared profiles, raster movement, minimum glass size, thermal model, T-junction and obstruction rejection.');
}

{
 const fixture=C.initial(),p=fixture.components[0];Object.assign(p,{width:2,height:1.5,offset:.8,sill:.5,ug:1.1,uf:1.5,psi:.02});
 C.setWindowPanes(p,[{left:.1,bottom:.1,width:.85,height:1.3},{left:1.05,bottom:.1,width:.85,height:1.3,ug:.9,psi:.04}]);
 const original=JSON.stringify(p),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
 assert.throws(()=>C.setWindowPaneMaterial(p,1,'panel',.5));assert.equal(JSON.stringify(p),original);
 C.setWindowPaneMaterial(p,1,'panel',.5,.03);assert.equal(C.requiredProjectVersion(fixture),7);C.upgradeProjectVersion(fixture);assert.equal(fixture.version,7);
 const b=C.windowBreakdown(p);near(b.Ag,1.105);near(b.Ap,1.105);near(b.Af,.79);near(b.Ag+b.Ap+b.Af,b.A);
 near(b.hGlass,1.2155);near(b.hPanel,.5525);near(b.hEdge,.215);near(b.hFrame,1.185);near(b.U,3.168/3);
 const old=JSON.stringify(p);for(const patch of [{up:undefined},{panelPsi:undefined},{ug:1.1},{kind:'other'}]){const bad=JSON.parse(old);Object.assign(bad.panes[1],patch);assert.throws(()=>C.validateOpeningThermal(bad));}
 const saved=T.captureComponent(p),storage={d:{},setItem(k,v){this.d[k]=v},getItem(k){return this.d[k]}};
 T.writeTemplates(storage,[{id:'one',name:'Neutral',...saved}]);assert.equal(JSON.parse(storage.d['thermobuilder-templates-v7']).length,1);assert.equal(JSON.parse(storage.d['thermobuilder-templates-v1']).length,0);assert.equal(JSON.parse(storage.d['thermobuilder-templates-v5']).length,0);assert.equal(T.readTemplates(storage)[0].component.panes[1].up,.5);
 const copy=T.createComponent(fixture,saved,'demo','s0',true);assert.ok(copy.panes.some(x=>x.kind==='panel'&&x.up===.5&&x.panelPsi===.03));
 C.moveWindowMullion(p,'x-0-1',.1);assert.equal(p.panes[1].kind,'panel');assert.equal(p.panes[1].up,.5);assert.equal(p.panes[1].panelPsi,.03);near(C.windowBreakdown(p).Ag,1.235);near(C.windowBreakdown(p).Ap,.975);
 const getSurfaces=(open)=>{const a=[];p.contactSensor='binary_sensor.demo_window';C.isoSVG(fixture,C.calc(fixture),{}, {yaw:-.65,pitch:.1,focus:{room:'demo',wall:'n0',component:p.id},live:{components:{[p.id]:{status:'valid',open}}},onSurface:x=>a.push(x)});return a.filter(x=>x.attrs.includes('data-comp="'+p.id+'"')&&(x.attrs.includes('data-part="panel"')||x.attrs.includes('data-part="glass"')));};
 const open=getSurfaces(true),closed=getSurfaces(false);
 assert.deepEqual(open.map(x=>x.points),closed.map(x=>x.points));assert.ok(open.some(x=>x.attrs.includes('data-part="panel"')&&x.opacity===1));assert.ok(open.some(x=>x.attrs.includes('data-part="glass"')));assert.ok(open.every(x=>!x.attrs.includes('data-contact-leaf="open"')));
 C.setWindowPaneMaterial(p,1,'glass');assert.equal(p.panes[1].kind,undefined);near(C.windowBreakdown(p).Ap,0);assert.equal(p.panes[1].up,undefined);
 console.log('PASS mixed field exact conductance, format guard, separated template storage, material-safe drag and stationary contact rendering.');
}

{
 const model=C.initial(),a=Object.assign(C.freshRoom('Raum A',0,0,4,3),{id:'a',confirmed:true}),b=Object.assign(C.freshRoom('Raum B',0,3.25,4,3),{id:'b',confirmed:true});
 model.rooms=[a,b];model.components=[];model.version=4;
 const wa=C.geometry(a).walls.find(w=>w.side==='s'),wb=C.geometry(b).walls.find(w=>w.side==='n');a.walls[wa.id]={u:1,boundary:'b',neighborT:20,thickness:.25};b.walls[wb.id]={u:1,boundary:'a',neighborT:20,thickness:.25};
 const da={id:'door-a',room:'a',wall:wa.id,type:'door',width:.8,height:2,sill:0,offset:.25,u:2,qn:0,n:1,confirmed:true},db={...da,id:'door-b',room:'b',wall:wb.id,offset:2.5};model.components=[da,db];
 const pre=C.calc(model).total,rooms=JSON.stringify(model.rooms),near=(x,y)=>assert(Math.abs(x-y)<1e-8);
 assert.equal((C.planSVG(model,C.calc(model),{}, {editable:true}).body.match(/data-door-construction="true"/g)||[]).length,2);
 C.setDoorMount(da,'room');C.setDoorMount(db,'opposite');C.mirrorDoor(db,'direction');C.upgradeProjectVersion(model);
 assert.equal(model.version,8);assert.equal(JSON.stringify(model.rooms),rooms);assert.equal(C.calc(model).total,pre);assert.equal(C.doorMountInfo(model,b,wb,db).opposite,'Raum A');near(C.doorMountInfo(model,b,wb,db).plane,.25);
 const surfaces=(live)=>{const s=[];C.isoSVG(model,C.calc(model),{}, {cut:false,live,onSurface:x=>{if(x.attrs.includes('data-comp="door-'))s.push(x);}});return s;};
 for(const x of surfaces())for(const p of x.points)near(p[1],3);
 da.contactSensor='binary_sensor.demo_window';db.contactSensor='binary_sensor.demo_contact';
 const st=(open)=>({components:{'door-a':{status:'valid',open},'door-b':{status:'valid',open}}}),closed=surfaces(st(false)),opened=surfaces(st(true)),frames=s=>s.filter(x=>x.attrs.includes('data-part="door-frame"')).map(x=>x.points);
 assert.equal(frames(opened).length,6);assert.deepEqual(frames(opened),frames(closed));
 for(const id of ['door-a','door-b']){const leaf=opened.find(s=>s.attrs.includes('data-comp="'+id+'"')&&s.attrs.includes('data-contact-leaf="open"'));assert(leaf);assert(leaf.points.some(p=>p[1]<2.8));assert(leaf.points.every(p=>p[1]<=3.00000001));}
 const cap=T.captureComponent(db),cp=T.createComponent(model,cap,'b',wb.id);assert.equal(cp.doorMount,'opposite');assert.equal(cp.contactSensor,undefined);
 C.setDoorMount(db,'center');near(C.doorMountInfo(model,b,wb,db).plane,.125);C.setDoorMount(db,'legacy');assert(!Object.hasOwn(db,'doorMount'));
 assert.throws(()=>C.setDoorMount(da,'invalid'));assert.throws(()=>C.validateComponentLive({...da,type:'window'}));
 console.log('PASS door mounting and default door leaf, two opposite room owners, shared plane, stationary frame and independent opening direction.');
}

{
 const c={type:'window',width:2.2,height:2,ug:1.1,uf:1.5,psi:.02};
 C.setWindowPanes(c,[{left:.1,bottom:.1,width:.9,height:1.8},{left:1.1,bottom:.1,width:1,height:.8},{left:1.1,bottom:1,width:1,height:.9}]);
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b),j=C.windowMullions(c).find(m=>m.id==='x-junction-0-1_2');assert.ok(j,'continuous T-junction');
 C.setPaneLeaf(c,0,{id:'door-a',role:'door',operation:'tiltTurnLeft',direction:'inward',contactSensor:'binary_sensor.demo_window'});
 C.editPaneDimension(c,0,'width',1.05);near(c.panes[0].width,1.05);near(c.panes[1].left,1.25);near(c.panes[2].left,1.25);near(c.panes[1].width,.85);near(c.panes[2].width,.85);near(c.panes[1].left-c.panes[0].left-c.panes[0].width,.1);near(c.panes[2].left-c.panes[0].left-c.panes[0].width,.1);
 assert.equal(c.panes[0].leaf.contactSensor,'binary_sensor.demo_window');near(c.width,2.2);near(c.height,2);
 const original=JSON.stringify(c);assert.throws(()=>C.editPaneDimension(c,0,'width',3));assert.equal(JSON.stringify(c),original);
 C.editPaneDimension(c,2,'height',.8,{moveProfile:false});near(c.panes[2].height,.8);near(c.panes[0].width,1.05);
 const saved=T.captureComponent({...c,offset:.1,sill:0});assert.equal(saved.component.panes[0].leaf.contactSensor,'');assert.equal(saved.component.panes[0].leaf.role,'door');const storage={d:{},setItem(k,v){this.d[k]=v},getItem(k){return this.d[k]}};T.writeTemplates(storage,[{id:'one',name:'Neutral',...saved}]);assert.equal(JSON.parse(storage.d['thermobuilder-templates-v9']).length,1);assert.equal(JSON.parse(storage.d['thermobuilder-templates-v8']).length,0);
 console.log('PASS continuous T-profile moves both neighboring panes, cm numeric edits, stable door contact, conflicting edit rejected, template strips contact.');
}

{
 const c={type:'window',width:2.2,height:2,ug:1.1,uf:1.5,psi:.02};
 C.setWindowPanes(c,[{left:.1,bottom:.1,width:.9,height:1.8},{left:1.1,bottom:.1,width:1,height:1.8}]);
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
 close(C.windowAutoBar(c,0,'x').width,.1);assert.equal(C.windowAutoBar(c,0,'x').inferred,true);
 close(C.windowAutoBar(c,0,'z').width,.06);assert.equal(C.windowAutoBar(c,0,'z').inferred,false);
 const other={...c.panes[1]};C.editPaneDimension(c,0,'width',.85,{moveProfile:false});assert.equal(JSON.stringify(c.panes[1]),JSON.stringify(other));close(C.windowMullions(c)[0].hi-C.windowMullions(c)[0].lo,.15);close(C.windowAutoBar(c,0,'x').width,.15);
 C.splitWindowPane(c,0,'x',C.windowAutoBar(c,0,'x').width);close(c.panes[1].left-c.panes[0].left-c.panes[0].width,.15);close(C.windowBreakdown(c).Af,2.2*2-c.panes.reduce((sum,p)=>sum+p.width*p.height,0));
 console.log('PASS profile widths derived from exact field gaps, automatic new profile and unchanged other field, thermal frame area.');
}

{
 const model=C.initial(),c=model.components[0];
 Object.assign(c,{width:2,height:1.6,offset:.3,sill:.5});
 C.setWindowPanes(c,[{left:.1,bottom:.1,width:1.8,height:1.4}]);
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
 for(const operation of ['turnLeft','turnRight','tiltTurnLeft','tiltTurnRight']){
  C.setPaneLeaf(c,0,{id:'neutral-leaf',role:'door',operation,direction:'inward',contactSensor:''});
  const surfaces=[];
  C.isoSVG(model,C.calc(model),{component:c.id},{cut:false,focus:{room:c.room,wall:c.wall,component:c.id},onSurface:x=>{if(x.attrs.includes('data-comp="'+c.id+'"')&&x.attrs.includes('data-part="glass"'))surfaces.push(x);}});
  const pane=surfaces.find(x=>x.fill!=='#eaf8ff'),marks=surfaces.filter(x=>x.fill==='#eaf8ff');
  assert.ok(pane);assert.equal(marks.length,operation.startsWith('tilt')?4:2);
  const a=pane.points[0],b=pane.points[1],dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
  const u=p=>((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den;
  // Endpoints are the centers of the two opposite edges of each thin quadrilateral.
  const ends=mark=>[0,1].map(i=>[(mark.points[i][0]+mark.points[3-i][0])/2,(mark.points[i][1]+mark.points[3-i][1])/2,(mark.points[i][2]+mark.points[3-i][2])/2]);
  const handle=operation.endsWith('Left')?.88:.12;
  for(const mark of marks.slice(0,2)){const e=ends(mark);near(u(e[1]),handle);near(u(e[0]),1-handle);}
  const pose=C.paneLeafPose(c.panes[0],{point:x=>[x,0],normal:[0,-1],z0:0},{status:'valid',open:true});
  const hinge=operation.endsWith('Left')?.1:1.9;
  for(const i of operation.endsWith('Left')?[0,3]:[1,2]){near(pose.points[i][0],hinge);near(pose.points[i][1],0);}
 }
 console.log('PASS editor opening symbol points to handle; physical hinge unchanged for both directions and turn-tilt.');
}

// Optional independent leaves must remain neutral in both plan and section, including during loading.
{
 const m=C.initial(),c=m.components[0];Object.assign(c,{width:2,height:1.6,offset:.3,sill:.5});C.setWindowPanes(c,[{left:.1,bottom:.1,width:1.8,height:1.4}]);C.setPaneLeaf(c,0,{id:'neutral-leaf',role:'door',operation:'turnLeft',direction:'inward',contactSensor:''});const key='component|'+c.id+'|leaf:neutral-leaf';
 const render=(options)=>[C.planSVG(m,C.calc(m),{},options).body,C.isoSVG(m,C.calc(m),{component:c.id},{cut:false,...options}).body];
 const original=JSON.stringify(m),optional={live:{components:{},sensorErwartungen:{expectationMode:'optional',expectedSensors:[]}}};for(const body of render(optional)){assert.match(body,/data-facade-leaf="neutral-leaf"[^>]*data-leaf-status="unknown"/);assert.doesNotMatch(body,/data-facade-leaf="neutral-leaf"[^>]*data-device-alert=/);}
 const required={live:{components:{},sensorErwartungen:{expectationMode:'optional',expectedSensors:[key]}}};for(const body of render(required))assert.match(body,/data-facade-leaf="neutral-leaf"[^>]*data-device-alert="unbound"/);
 for(const body of render({...required,studioProfileReady:false})){assert.doesNotMatch(body,/data-facade-leaf="neutral-leaf"[^>]*data-device-alert=/);}assert.equal(JSON.stringify(m),original);
 c.panes[0].leaf.contactSensor='binary_sensor.demo_window';const live=pruefgrund=>({live:{components:{[c.id]:{leaves:{'neutral-leaf':{status:'invalid',open:null,pruefgrund}}}},sensorErwartungen:{expectationMode:'optional',expectedSensors:[]}}});for(const body of render(live('daten')))assert.match(body,/data-facade-leaf="neutral-leaf"[^>]*data-device-alert="warning"/);for(const body of render(live('verbindung')))assert.match(body,/data-facade-leaf="neutral-leaf"[^>]*data-device-alert="offline"/);
 console.log('PASS optional/required/loading independent leaves consistent in plan and section, assigned malformed reading yellow and unavailable red.');
}

// Independent leaf contact: one moving sash, the other closed; static panels never receive a pulse.
{
 const model=C.initial(),komponente=model.components[0];Object.assign(komponente,{width:2,height:1.6,offset:.3,sill:.5});
 C.setWindowPanes(komponente,[{left:.1,bottom:.1,width:.85,height:1.4},{left:1.05,bottom:.1,width:.85,height:1.4}]);
 C.setPaneLeaf(komponente,0,{id:'offener-fluegel',operation:'turnLeft',direction:'inward',contactSensor:'binary_sensor.demo_window'});
 C.setPaneLeaf(komponente,1,{id:'geschlossener-fluegel',operation:'turnRight',direction:'inward',contactSensor:'binary_sensor.demo_contact'});
 const original=JSON.stringify(model),result=C.calc(model),live={components:{[komponente.id]:{leaves:{'offener-fluegel':{status:'valid',open:true},'geschlossener-fluegel':{status:'valid',open:false}}}}};
 for(const aussen of [false,true]){
  const markierungen=[];C.isoSVG(model,result,{}, {cut:false,outside:aussen,live,onSurface:flaeche=>{if(flaeche.attrs.includes('data-studio-open-highlight="true"'))markierungen.push(flaeche);}});
  assert.ok(markierungen.length);assert.ok(markierungen.every(flaeche=>flaeche.attrs.includes('data-facade-leaf="offener-fluegel"')&&flaeche.attrs.includes('data-leaf-status="valid"')));
 }
 assert.equal(JSON.stringify(model),original);
}
