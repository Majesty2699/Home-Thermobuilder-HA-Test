/* Non-browser, synthetic DOM fixture: exercise the app's event handlers on its own generated HTML. */
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const elements=new Map();let all=[];let stored={};
class E{constructor(tag,attrs={},parent=null){this.tagName=tag.toUpperCase();this.attrs=attrs;this.parent=parent;this.id=attrs.id;this.dataset={};for(const [k,v] of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=v;this.value=attrs.value??'';this.checked='checked'in attrs;this.min=attrs.min??'';this.max=attrs.max??'';this.handlers={};this.textContent='';this.classList={add(){},remove(){},toggle(){}};this.children=[];if(this.id)elements.set(this.id,this);}
 set innerHTML(h){this._html=h;for(const ch of this.children){if(ch.id)elements.delete(ch.id);}this.children=parse(h,this);}
 get innerHTML(){return this._html||'';}get valueAsNumber(){return Number(this.value);}
 addEventListener(k,f){(this.handlers[k]??=[]).push(f);}setAttribute(k,v){this.attrs[k]=v;}getAttribute(k){return this.attrs[k]??null;}
 querySelectorAll(q){return this.children.filter(x=>match(x,q));}
 closest(q){if(q.split(',').some(s=>match(this,s)))return this;return this.parent?.closest(q)||null;}
 setPointerCapture(){}createSVGPoint(){const scale=this.id==='plan'?.01:1;return {x:0,y:0,matrixTransform(){return {x:this.x*scale,y:this.y*scale}}};}getScreenCTM(){return {inverse:()=>({})}};click(){this.emit('click');}
 emit(k,opts={}){const e={target:this,currentTarget:this,button:0,clientX:0,clientY:0,pointerId:1,preventDefault(){},...opts};for(const f of this.handlers[k]??[])f(e);if(typeof this['on'+k]==='function')this['on'+k](e);}
}
function match(el,q){if(q==='button')return el.tagName==='BUTTON';let m=q.match(/^\[([a-z-]+)(?:="([^"]*)")?\]$/);return m?m[1] in el.attrs&&(m[2]===undefined||el.attrs[m[1]]===m[2]):false;}
function parse(h,parent){let out=[];for(const m of h.matchAll(/<([a-z][a-z0-9-]*)([^<>]*?)>/gi)){let a={};for(const x of m[2].matchAll(/([\w:-]+)(?:="([^"]*)")?/g))a[x[1]]=x[2]??'';const e=new E(m[1],a,parent);out.push(e);}return out;}
const html=fs.readFileSync('index.html','utf8');const markup=html.split('<script>')[0];all=parse(markup,null);const ctx={console,location:{protocol:'file:',hostname:''},document:{getElementById:id=>elements.get(id)||null,querySelectorAll:q=>all.filter(x=>match(x,q)),addEventListener(){}},localStorage:{getItem:k=>stored[k]||null,setItem:(k,v)=>stored[k]=v},setTimeout:f=>f(),Math,JSON,Number,Array,Object,confirm:()=>true};vm.createContext(ctx);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],ctx);
const el=id=>elements.get(id),read=()=>JSON.parse(stored['thermoplan-project-v1']);assert.ok(el('kpis').innerHTML.includes('12,00'));assert.ok(el('plan').innerHTML.includes('data-comp="demo-window"'));

const C=vm.runInContext('Core',ctx);
const m=C.initial(),r=m.rooms[0],w=m.components[0],wall=C.geometry(r).walls.find(a=>a.id==='n0'),base=C.calc(m).total;
const device=C.addComponent(m,'ventilation',r,wall,.4);
assert.ok(device);assert.equal(m.version,4);assert.equal(C.calc(m).total,base);assert.ok(!C.calc(m).rooms[0].details.some(a=>a.id===device.id));
w.contactSensor='binary_sensor.demo_window';w.hinge='left';w.openDirection='inward';device.ventStatus='fan.demo_vent';device.ventDirectionSensor='sensor.demo_dir';device.ventTempSensor='sensor.demo_t';device.ventDirection='unknown';
for(const c of m.components)assert.equal(C.validateComponentLive(c),true);
assert.equal(C.requiredProjectVersion(m),4);
assert.throws(()=>C.validateComponentLive({...w,contactSensor:'sensor.wrong'}),/Ungültige/);assert.throws(()=>C.validateComponentLive({...device,ventDirection:'sideways'}),/Ungültige/);
const result=C.calc(m),ids={[w.id]:{status:'valid',open:true},[device.id]:{status:'valid',running:true,direction:'supply',temperature:12}},live={components:ids};
const plan=opts=>C.planSVG(m,result,{},opts).body,iso=opts=>C.isoSVG(m,result,{room:r.id},{yaw:-.65,pitch:.6,cut:false,...opts}).body;
assert.ok(!plan({}).includes('data-component-status'));assert.ok(!iso({}).includes('data-component-status'));assert.ok(plan({}).includes('data-ventilation="true"'));assert.ok(iso({}).includes('data-ventilation="true"'));
for(const body of [plan({live}),iso({live})]){
 assert.ok(body.includes('data-contact-leaf="open"'));assert.ok(body.includes('data-airflow="supply"'));assert.ok(body.includes('data-vent-running="true"'));assert.ok(body.includes('repeatCount="indefinite"'));assert.ok(body.includes('12,0 °C'));
}
const shut={components:{[w.id]:{status:'valid',open:false},[device.id]:{status:'valid',running:false,direction:'exhaust',temperature:12}}};
for(const body of [plan({live:shut,previousLive:live}),iso({live:shut,previousLive:live})]){assert.ok(body.includes('data-contact-leaf="closed"'));assert.ok(body.includes('dur=".35s"'));assert.ok(!body.includes('data-airflow='));assert.ok(!body.includes('repeatCount="indefinite"'));}
const fixedFrame=reading=>{const parts=[];C.isoSVG(m,result,{room:r.id},{yaw:-.65,pitch:.6,cut:false,live:reading,previousLive:live,onSurface:surface=>{if(surface.attrs?.includes('data-stationary-jamb="true"'))parts.push(surface);}});return parts;};
const openFrame=fixedFrame(live),closedFrame=fixedFrame(shut);
assert.equal(openFrame.length,4,'four physical stationary window jamb bands');
assert.equal(closedFrame.length,4);assert.deepEqual(JSON.parse(JSON.stringify(openFrame.map(s=>s.points))),JSON.parse(JSON.stringify(closedFrame.map(s=>s.points))));
assert.ok(openFrame.every(s=>!s.motion?.frames&&!s.attrs.includes('data-contact-leaf')),'fixed jamb never swings');
const bewegt=[];C.isoSVG(m,result,{}, {cut:false,live,previousLive:shut,onSurface:s=>{if(s.attrs.includes('data-legacy-sash-face')&&s.attrs.includes('data-part="glass"'))bewegt.push(s);}});assert.equal(bewegt.length,6,'legacy glazing has two faces and four edges');const front=bewegt.find(s=>s.attrs.includes('data-legacy-sash-face="0"')),back=bewegt.find(s=>s.attrs.includes('data-legacy-sash-face="1"'));assert.equal(front.motion.frames.length,9);for(let i=0;i<9;i++)assert.ok(Math.abs(Math.hypot(...front.motion.frames[i][0].map((x,j)=>x-back.motion.frames[i][0][j]))-.018)<1e-8,'legacy glazing retains schematic depth through motion');
assert.ok(iso({live}).includes('data-stationary-jamb="true"'));assert.equal(C.calc(m).total,base);
const planJambs=reading=>[...plan({live:reading}).matchAll(/<line[^>]*data-stationary-jamb="true"[^>]*>/g)].map(x=>x[0]);assert.equal(planJambs(live).length,2);assert.deepEqual(planJambs(live),planJambs(shut));
const exteriorJambs=[];C.isoSVG(m,result,{}, {cut:false,outside:true,live,onSurface:surface=>{if(surface.attrs?.includes('data-stationary-jamb="true"'))exteriorJambs.push(surface);}});assert.equal(exteriorJambs.length,4);const wallNormal=C.normal(C.geometry(r).walls.find(a=>a.id===w.wall));assert.ok(exteriorJambs.every((surface,i)=>surface.points.every((point,j)=>point.slice(0,2).reduce((sum,value,k)=>sum+(value-openFrame[i].points[j][k])*wallNormal[k],0)>0)));
// An aggregate contact with an explicit wing arrangement but no per-sash mapping must never mark a sash open.
const grouped=JSON.parse(JSON.stringify(m)),groupWindow=grouped.components.find(x=>x.id===w.id);C.setWindowWings(groupWindow,['fixed','turnLeft']);assert.equal(groupWindow.panes,undefined);for(const render of [C.planSVG,C.isoSVG]){const svg=render(grouped,C.calc(grouped),{}, {live,cut:false}).body;assert.ok(svg.includes('data-contact-leaf="unknown"'));assert.ok(!svg.includes('data-contact-leaf="open"'));}
// The renderer contract marks only proof of an open movable leaf, never the stationary jamb or aggregate contact.
const offeneMarkierungen=body=>[...body.matchAll(/<polygon[^>]*data-studio-open-highlight="true"[^>]*>/g)].map(treffer=>treffer[0]);
assert.ok(offeneMarkierungen(iso({live})).length>0);
assert.ok(offeneMarkierungen(iso({live})).every(flaeche=>flaeche.includes('data-comp="'+w.id+'"')&&flaeche.includes('data-contact-leaf="open"')&&!flaeche.includes('data-stationary-jamb')));
assert.equal(offeneMarkierungen(iso({live:shut})).length,0);
assert.equal(offeneMarkierungen(C.isoSVG(grouped,C.calc(grouped),{}, {live,cut:false}).body).length,0);
assert.equal(offeneMarkierungen(iso({live:{components:{[w.id]:{status:'invalid',open:true}}}})).length,0);
console.log('PASS stationary legacy window jamb in open/closed state; moving leaf and thermal area independent.');
const bad={components:{[w.id]:{status:'invalid',reason:'<bad>'},[device.id]:{status:'valid',running:true,direction:null}}};
for(const body of [plan({live:bad}),iso({live:bad})]){assert.ok(body.includes('data-component-status="invalid"'));assert.ok(body.includes('&lt;bad&gt;'));assert.ok(!body.includes('data-contact-leaf='));assert.ok(body.includes('data-vent-running="true"'));assert.ok(!body.includes('data-airflow='));}
const unbound=JSON.parse(JSON.stringify(m));delete unbound.components.find(a=>a.id===w.id).contactSensor;
assert.ok(C.planSVG(unbound,C.calc(unbound),{},{live}).body.includes('data-component-status="unbound"'));
const red=C.planSVG(m,result,{},{live:{components:{[w.id]:{status:'valid',open:'false'},[device.id]:{status:'valid',running:'on'}}}}).body;assert.ok(red.includes('data-component-status="invalid"'));assert.ok(!red.includes('data-contact-leaf='));
for(const body of [plan({live,reducedMotion:true}),iso({live,reducedMotion:true})])assert.ok(!body.includes('<animate'));
const liveReader=Function(fs.readFileSync('custom_components/thermobuilder/www/studio/live-data.js','utf8')+'\nreturn LiveData')(),mapped=liveReader.mapping(m);const independent=liveReader.collect({states:{'fan.demo_vent':{state:'on'},'sensor.demo_dir':{state:'unknown'},'sensor.demo_t':{state:'12',attributes:{unit_of_measurement:'°C'}}}},mapped).components[device.id];assert.equal(independent.status,'valid');assert.equal(independent.running,true);assert.equal(independent.direction,null);assert.equal(independent.directionStatus,'invalid');assert.equal(independent.temperature,12);const neutral=liveReader.collect({states:{'fan.demo_vent':{state:'on'},'sensor.demo_dir':{state:'supply'},'sensor.demo_t':{state:'unavailable'}}},mapped).components[device.id];assert.equal(neutral.status,'valid');assert.equal(neutral.direction,'supply');assert.equal(neutral.temperature,null);assert.equal(neutral.tempStatus,'invalid');assert.match(C.airColor(12),/^#[a-f0-9]{6}$/);assert.notEqual(C.airColor(12),C.airColor(35));assert.equal(C.airColor(null),'#8496a3');for(const render of [plan,iso]){assert.ok(!render({live:{components:{[device.id]:independent}}}).includes('data-airflow='));assert.ok(render({live:{components:{[device.id]:neutral}}}).includes('#8496a3'));}

const T=vm.runInContext(fs.readFileSync('templates.js','utf8')+';TemplateTools',ctx),winCopy=T.captureComponent(w),ventCopy=T.captureComponent(device);
for(const key of ['contactSensor','ventStatus','ventTempSensor','ventDirectionSensor'])assert.ok(!(key in winCopy.component)&&!(key in ventCopy.component));
assert.equal(winCopy.component.hinge,'left');assert.equal(ventCopy.component.ventDirection,'unknown');
const copied=T.createComponent(m,winCopy,'demo','s0',true);assert.equal(copied.hinge,'right');assert.ok(!copied.contactSensor);
console.log('PASS C21/C22: unchanged heat calculation, visual-only placements, contact validity, state transitions & reduced motion, ventilation direction, temperature, sensor redaction, mirror geometry.');
const target=el('plan').children.find(e=>e.dataset.comp==='demo-window');el('plan').emit('click',{target});
assert.ok(el('contact-sensor'));el('contact-sensor').value='binary_sensor.demo_contact';el('contact-sensor').emit('change');assert.equal(read().components[0].contactSensor,'binary_sensor.demo_contact');assert.equal(read().version,4);
el('contact-hinge').value='right';el('contact-hinge').emit('change');assert.equal(read().components[0].hinge,'right');
el('backroom').click();assert.ok(el('quickVent'));el('quickVent').click();const saved=read();assert.ok(saved.components.some(c=>c.type==='ventilation'));assert.ok(el('vent-status'));el('vent-status').value='fan.demo';el('vent-status').emit('change');assert.equal(read().components.find(c=>c.type==='ventilation').ventStatus,'fan.demo');
console.log('PASS C21/C22: generated editor input saves valid contact settings and ventilation placements/bindings.');

// Both render paths consume exactly the same world data, including motion,
// contacts, fitted jambs, floor boundaries, covers and actual heat flow arrows.
const sammeln=(render,optionen)=>{
 const flaechen=[],pfeile=[],ausgabe=render(m,result,{},{...optionen,onSurface:s=>flaechen.push(s),onHeatArrow:a=>pfeile.push(a)});
 return {flaechen,pfeile,ausgabe};
};
for(const aussen of [false,true])for(const richtung of [-1,0,1])for(const messlage of [live,shut,bad]){
 const optionen={dashboard:true,cut:!aussen,outside:aussen,cutFacingOverride:richtung,arrows:true,live:messlage,previousLive:shut,studioCovers:{[w.id]:{top:w.sill+w.height,bottom:w.sill,position:30,previousPosition:60,status:'valid',label:'Neutral'}}};
 const mitSvg=sammeln(C.isoSVG,optionen),nurWelt=sammeln(C.isoFlaechen,optionen);
 assert.deepEqual(nurWelt.flaechen,mitSvg.flaechen,'identical actual world geometry and animation frames');
 assert.deepEqual(nurWelt.pfeile,mitSvg.pfeile,'identical physical heat-flow arrow data');
 assert.ok(mitSvg.ausgabe.body.length>0&&mitSvg.ausgabe.viewBox);
 assert.deepEqual(JSON.parse(JSON.stringify(nurWelt.ausgabe)),{viewBox:null,body:''});
}
console.log('PASS 18 surface variants, same positions, moving geometry, measured status, covers and heat arrows; no unused SVG body for WebGL');

// A configured single movable sash owns an unambiguous whole-window contact.
// Real HA reader, explicit hinge overrides legacy hinge, tilt remains a tilt.
{
 const neutral=C.initial(),window=neutral.components[0],source='binary_sensor.demo_window';window.contactSensor=source;window.hinge='right';window.openDirection='inward';
 const profile={contactPolarities:{['component|'+window.id+'|contactSensor']:{entitaet:source,invertiert:true}}};
 const read=state=>liveReader.collect({states:{[source]:{state,attributes:{}}}},liveReader.mapping(neutral),profile);
 const closed=read('on'),open=read('off');assert.equal(closed.components[window.id].open,false);assert.equal(open.components[window.id].open,true);
 const surfaces=(live,previousLive)=>{const a=[];C.isoSVG(neutral,C.calc(neutral),{}, {cut:false,live,previousLive,onSurface:s=>a.push(s)});return a.filter(s=>s.attrs.includes('data-comp="'+window.id+'"'));};
 const glass=rows=>rows.find(s=>s.attrs.includes('data-part="glass"')&&s.attrs.includes('data-legacy-sash-face="0"'));
 const jamb=rows=>JSON.stringify(rows.filter(s=>s.attrs.includes('data-stationary-jamb')).map(s=>s.points));
 let left,right;
 for(const operation of ['turnLeft','turnRight','tilt','tiltTurnLeft','tiltTurnRight']){
  C.setWindowWings(window,[operation]);const before=JSON.stringify(neutral),was=surfaces(closed),now=surfaces(open,closed),again=surfaces(closed,open);
  assert.ok(glass(now));assert.match(glass(now).attrs,/data-contact-leaf="open"/);assert.notDeepEqual(glass(now).points,glass(was).points);
  assert.equal(glass(now).motion.frames.length,9);assert.deepEqual(glass(now).motion.frames[0],glass(was).points);assert.deepEqual(glass(again).points,glass(was).points);assert.equal(jamb(now),jamb(was));
  assert.equal(JSON.stringify(neutral),before);assert.match(C.planSVG(neutral,C.calc(neutral),{}, {live:open,previousLive:closed}).body,/data-contact-leaf="open"/);
  if(operation==='turnLeft')left=JSON.stringify(glass(now).points);if(operation==='turnRight')right=JSON.stringify(glass(now).points);
  if(operation==='tilt'){assert.ok(glass(now).points[2][2]<glass(was).points[2][2]);assert.ok(glass(now).points[3][2]<glass(was).points[3][2]);}
  if(operation.startsWith('tiltTurn'))assert.match(C.componentLiveState(window,{live:open}).label,/Dreh-\/Kippstellung unbekannt/);
 }
 assert.notEqual(left,right,'explicit hinge changes geometry even with unchanged conflicting legacy hinge');
 for(const wings of [['fixed'],['unknown'],['fixed','turnLeft'],['turnLeft','turnRight']]){C.setWindowWings(window,wings);const actual=surfaces(open,closed);assert.ok(actual.every(s=>!s.attrs.includes('data-studio-open-highlight="true"')));assert.ok(actual.every(s=>!s.motion?.frames));}
 C.setWindowWings(window,['turnLeft']);assert.ok(surfaces(read('unavailable'),open).every(s=>!s.attrs.includes('data-contact-leaf="open"')));
 delete window.contactSensor;assert.ok(surfaces(open,closed).every(s=>!s.attrs.includes('data-contact-leaf="open"')));
 console.log('PASS #246: explicit turn and tilt single sash, fixed jamb, closing motion, unchanged thermal model and ambiguous/unavailable/unmapped contacts stay static.');
}
