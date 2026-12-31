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
let target=el('plan').children.find(e=>e.dataset.comp==='demo-window');el('plan').emit('pointerdown',{target,clientX:160,clientY:0});el('plan').emit('pointermove',{clientX:180,clientY:15});assert.equal(+el('coffset').value,1.6);el('plan').emit('pointerup',{clientX:180,clientY:15});assert.equal(read().components.find(c=>c.id==='demo-window').offset,1.6);assert.equal(read().components.find(c=>c.id==='demo-window').wall,'n0');
// Wheel zoom and right-button pan; neither modifies the project.
let vb=el('plan').attrs.viewBox.split(' ').map(Number);el('plan').emit('wheel',{clientX:200,clientY:100,deltaY:-150});let vb2=el('plan').attrs.viewBox.split(' ').map(Number);assert.ok(vb2[2]<vb[2]);el('plan').emit('pointerdown',{button:2,clientX:100,clientY:100});el('plan').emit('pointermove',{button:2,clientX:130,clientY:150});el('plan').emit('pointerup',{button:2,clientX:130,clientY:150});let vb3=el('plan').attrs.viewBox.split(' ').map(Number);assert.ok(vb3[0]<vb2[0]&&vb3[1]<vb2[1]);assert.equal(read().components.find(c=>c.id==='demo-window').offset,1.6);
let iso0=el('iso').attrs.viewBox.split(' ').map(Number);el('iso').emit('wheel',{clientX:0,clientY:0,deltaY:-140});let iso1=el('iso').attrs.viewBox.split(' ').map(Number);assert.ok(iso1[2]<iso0[2]);el('iso').emit('pointerdown',{button:2,clientX:0,clientY:0});el('iso').emit('pointermove',{button:2,clientX:20,clientY:30});el('iso').emit('pointerup',{button:2,clientX:20,clientY:30});let iso2=el('iso').attrs.viewBox.split(' ').map(Number);assert.ok(iso2[0]<iso1[0]&&iso2[1]<iso1[1]);let yaw0=+el('yaw').value;el('iso').emit('pointerdown',{clientX:0,clientY:0});el('iso').emit('pointermove',{clientX:25,clientY:10});el('iso').emit('pointerup',{clientX:25,clientY:10});assert.notEqual(+el('yaw').value,yaw0);el('fit').click();assert.equal(+el('yaw').value,-.65);
console.log('PASS model drag, mouse-wheel zoom, 2D and 3D pan, mouse orbit, reset, no project changes during camera movement.');

// Selected opening exposes both clear wall distances and exact centering.
el('centercomp').click();assert.equal(read().components.find(c=>c.id==='demo-window').offset,1.4);assert.equal(Number(el('cend').value),1.4);
assert.ok(el('plan').innerHTML.includes('data-dimension-overlay'));
el('cend').value='1.0';el('cend').emit('change');assert.equal(read().components.find(c=>c.id==='demo-window').offset,1.8);assert.equal(Number(el('coffset').value),1.8);
el('centercomp').click();assert.equal(read().components.find(c=>c.id==='demo-window').offset,1.4);
const snapResult=vm.runInContext("(()=>{const m=Core.initial(),c=m.components[0],w=Core.geometry(m.rooms[0]).walls.find(x=>x.id==='n0');return Core.snapOffset(m,w,c,1.43,true)})()",ctx);
assert.equal(snapResult.offset,1.4);assert.equal(snapResult.guide,'Wandmitte');
const noSnap=vm.runInContext("(()=>{const m=Core.initial(),c=m.components[0],w=Core.geometry(m.rooms[0]).walls.find(x=>x.id==='n0');return Core.snapOffset(m,w,c,1.43,false)})()",ctx);assert.equal(noSnap.offset,1.43);
let wall=el('plan').children.find(e=>e.dataset.wall==='e0'&&e.dataset.room==='demo');
el('plan').emit('pointerdown',{target:wall,clientX:400,clientY:100});el('plan').emit('pointermove',{clientX:430,clientY:100});assert.ok(el('plan').innerHTML.includes('data-adjacent-dimension="demo/n0"'));assert.ok(el('plan').innerHTML.includes('4,30 m'));assert.ok(el('inspector').innerHTML.includes('4,30 m'));el('plan').emit('pointerup',{clientX:430,clientY:100});
assert.equal(read().rooms[0].rects[0][2],4.3);assert.equal(read().components.find(c=>c.id==='demo-window').offset,1.4);
let result=vm.runInContext("Core.moveWall(Core.initial(),'demo','e0',-2)",ctx);assert.equal(result.ok,false);assert.ok(result.reason.includes('Bauteil'));
console.log('PASS clear dimensions, reverse-edge input, centering, snap toggle, wall drag, opening protection.');

el('wmove').value='0.1';el('wmove').emit('change');assert.equal(read().rooms[0].rects[0][2],4.4);
let clash=vm.runInContext("(()=>{const m=Core.initial();m.rooms.push(Core.freshRoom('Neighbor',4.2,0,2,3));return Core.moveWall(m,'demo','e0',.4)})()",ctx);assert.equal(clash.ok,false);assert.ok(clash.reason.includes('überlappen'));
let lshape=vm.runInContext("(()=>{const m=Core.initial();m.rooms[0].rects=[[0,0,4,3],[.5,3,3.5,.4]];return Core.moveWall(m,'demo','n0',-.2)})()",ctx);assert.equal(lshape.ok,true);assert.equal(lshape.rects[0][1],-.2);
console.log('PASS numeric wall displacement, adjacent-room overlap guard, L-room wall movement.');


// Palette categories can be opened; grouped project walls/parts are selectable.
const openingGroup=el('palette').children.find(e=>e.dataset.group==='palette-openings');
assert.ok(openingGroup);assert.ok(!el('palette').children.some(e=>e.dataset.tool==='window'));openingGroup.click();assert.ok(el('palette').children.some(e=>e.dataset.tool==='window'));
const roomGroup=el('roomlist').children.find(e=>e.dataset.group==='room-demo');assert.ok(roomGroup);
const wallsGroup=el('roomlist').children.find(e=>e.dataset.group==='walls-demo');if(wallsGroup&&wallsGroup.attrs['aria-expanded']==='false')wallsGroup.click();
const treeWall=el('roomlist').children.find(e=>e.dataset.treeWall==='n0');assert.ok(treeWall);treeWall.click();assert.ok(el('wmove'));
const partsGroup=el('roomlist').children.find(e=>e.dataset.group==='parts-demo');if(partsGroup&&partsGroup.attrs['aria-expanded']==='false')partsGroup.click();
const treePart=el('roomlist').children.find(e=>e.dataset.treeComp==='demo-window');assert.ok(treePart);treePart.click();assert.ok(el('coffset'));
console.log('PASS collapsible palette and room tree selection.');


// Selecting a window creates a direct view; glass fields pulse only the corresponding part.
assert.ok(el('iso').innerHTML.includes('data-part="glass"'));
assert.ok(el('iso').innerHTML.includes('data-highlight="glass"'));
el('inspector').emit('focusin',{target:el('cgw')});
assert.ok(el('iso').innerHTML.includes('data-highlight="glass"'));assert.ok(!el('iso').innerHTML.includes('data-highlight="frame"'));
el('inspector').emit('focusout',{target:el('cgw')});
el('inspector').emit('focusin',{target:el('cuf')});
assert.ok(el('iso').innerHTML.includes('data-highlight="frame"'));assert.ok(!el('iso').innerHTML.includes('data-highlight="glass"'));
el('inspector').emit('focusout',{target:el('cuf')});
assert.ok(el('iso').innerHTML.includes('data-wall="n0"'));assert.ok(!el('iso').innerHTML.includes('data-wall="s0"'));

const directClick=part=>{let target=el('iso').children.find(e=>e.dataset.comp==='demo-window'&&e.dataset.part===part);assert.ok(target);el('iso').emit('pointerdown',{target});el('iso').emit('pointerup',{target:el('iso')});};
directClick('glass');assert.ok(el('inspector').innerHTML.indexOf('<h3>Glas</h3>')<el('inspector').innerHTML.indexOf('<h3>Rahmen'));assert.ok(el('iso').innerHTML.includes('data-highlight="glass"'));assert.ok(!el('iso').innerHTML.includes('data-highlight="frame"'));
el('cga').value='0.8';el('cga').emit('change');let ww=read().components.find(c=>c.id==='demo-window');assert.ok(Math.abs(ww.glassW*ww.glassH-.8)<1e-8);
directClick('frame');assert.ok(el('inspector').innerHTML.indexOf('<h3>Rahmen')<el('inspector').innerHTML.indexOf('<h3>Glas</h3>'));assert.ok(el('iso').innerHTML.includes('data-highlight="frame"'));el('cft').value='100';el('cft').emit('change');ww=read().components.find(c=>c.id==='demo-window');assert.ok(Math.abs(ww.height-ww.glassH-ww.glassBottom-.1)<1e-8);
let prev=JSON.stringify(ww);el('cfl').value='1199';el('cfl').emit('change');assert.equal(JSON.stringify(read().components.find(c=>c.id==='demo-window')),prev);
let radTarget=el('plan').children.find(e=>e.dataset.comp==='demo-radiator');el('plan').emit('pointerdown',{target:radTarget});el('plan').emit('pointerup',{target:el('plan')});el('coffset').value=String(read().components.find(c=>c.id==='demo-window').offset+.1);el('coffset').emit('change');assert.ok(el('inspector').innerHTML.includes('Verbundene Bauteile'));const oldRad=read().components.find(c=>c.id==='demo-radiator').offset,oldWindow=read().components.find(c=>c.id==='demo-window').offset;
let hit=el('plan').children.find(e=>e.dataset.comp==='demo-radiator');el('plan').emit('pointerdown',{target:hit,clientX:160,clientY:0});el('plan').emit('pointermove',{clientX:180,clientY:0});el('plan').emit('pointerup',{clientX:180,clientY:0});assert.ok(Math.abs((read().components.find(c=>c.id==='demo-radiator').offset-oldRad)-(read().components.find(c=>c.id==='demo-window').offset-oldWindow))<.00001);
console.log('PASS direct click frame/glass, synchronized editing and invalid frame rollback, radiator group dragging.');

// The direct view is independent of the stored overview's orientation, pan, and zoom.
el('fit').click();el('iso').emit('pointerdown',{clientX:0,clientY:0});el('iso').emit('pointermove',{clientX:30,clientY:-20});el('iso').emit('pointerup',{clientX:30,clientY:-20});
el('iso').emit('wheel',{clientX:0,clientY:0,deltaY:-140});el('iso').emit('pointerdown',{button:2,clientX:0,clientY:0});el('iso').emit('pointermove',{button:2,clientX:20,clientY:30});el('iso').emit('pointerup',{button:2,clientX:20,clientY:30});
const getCam=()=>[+el('yaw').value,+el('pitch').value,...el('iso').attrs.viewBox.split(' ').map(Number)];
const near=(a,b)=>{assert.ok(a.every((v,i)=>Math.abs(v-b[i])<1e-6),'camera mismatch '+a+' vs '+b);};
const insideSaved=getCam();treePart.click();const roomBefore=JSON.stringify(read());
assert.ok(+el('pitch').value<.1);directClick('glass');directClick('frame');
const treeRoom=el('roomlist').children.find(e=>e.dataset.id==='demo');
assert.ok(treeRoom);treeRoom.click();near(getCam(),insideSaved);
treePart.click();const glass=el('iso').children.find(e=>e.dataset.comp==='demo-window'&&e.dataset.part==='glass');
const directYaw=+el('yaw').value,directPitch=+el('pitch').value;
el('iso').emit('pointerdown',{target:glass,clientX:10,clientY:10});el('iso').emit('pointermove',{clientX:10,clientY:0});assert.ok(Math.abs(+el('yaw').value-directYaw)<1e-8,'vertical drag must not rotate horizontally');assert.ok(Math.abs(+el('pitch').value-(directPitch+.09))<1e-8,'initial pitch follows displayed camera');el('iso').emit('pointermove',{clientX:10,clientY:-190});el('iso').emit('pointerup',{clientX:10,clientY:-190});
// Orbit continues from direct orientation, without a jump to saved angles.
assert.ok(Math.abs(+el('pitch').value-Math.PI/2)<1e-8);assert.ok(el('iso').innerHTML.includes('data-wall="s0"'));assert.equal(JSON.stringify(read()),roomBefore);
// Continued pointer pressure above the limit must not create a dead zone:
el('iso').emit('pointerdown',{clientX:0,clientY:0});el('iso').emit('pointermove',{clientX:0,clientY:-500});assert.equal(+el('pitch').value,Math.PI/2);
el('iso').emit('pointermove',{clientX:0,clientY:-490});assert.ok(Math.abs(+el('pitch').value-(Math.PI/2-.09))<1e-8);
el('iso').emit('pointermove',{clientX:0,clientY:500});assert.equal(+el('pitch').value,.01);
el('iso').emit('pointermove',{clientX:0,clientY:490});assert.ok(Math.abs(+el('pitch').value-(.01+.09))<1e-8);
el('iso').emit('pointerup',{clientX:0,clientY:490});assert.equal(JSON.stringify(read()),roomBefore);
// A horizontal overview gesture on glazing is rotation, not component movement.
const overviewGlass=el('iso').children.find(e=>e.dataset.comp==='demo-window'&&e.dataset.part==='glass');assert.ok(overviewGlass);const overviewYaw=+el('yaw').value;el('iso').emit('pointerdown',{target:overviewGlass,clientX:10,clientY:10});el('iso').emit('pointermove',{clientX:40,clientY:10});el('iso').emit('pointerup',{clientX:40,clientY:10});assert.ok(Math.abs(+el('yaw').value-overviewYaw+.27)<1e-8,'drag right rotates model right');assert.equal(JSON.stringify(read()),roomBefore);
const insideOrbit=getCam();treePart.click();
el('side-view').value='outside';el('side-view').emit('change');assert.ok(el('iso').innerHTML.includes('data-wall="s0"'));assert.ok(!el('iso').innerHTML.includes('data-comp="demo-radiator"'));assert.equal(+el('pitch').value,.63);
el('iso').emit('pointerdown',{clientX:0,clientY:0});el('iso').emit('pointermove',{clientX:-50,clientY:10});el('iso').emit('pointerup',{clientX:-50,clientY:10});const outsideSaved=getCam();treePart.click();assert.ok(Math.abs(+el('yaw').value)>3);assert.ok(!el('iso').innerHTML.includes('data-comp="demo-radiator"'));
{ // Outside focused window -> radiator in 2D via the actual pointer click.
const radTarget=el('plan').children.find(e=>e.dataset.comp==='demo-radiator');assert.ok(radTarget);
el('plan').emit('pointerdown',{target:radTarget,clientX:160,clientY:20});el('plan').emit('pointerup',{clientX:160,clientY:20});
assert.equal(el('side-view').value,'inside');assert.equal(el('iso-side-toggle').getAttribute('aria-pressed'),'false');assert.match(el('iso-title').textContent,/Innenansicht/);assert.ok(Math.abs(+el('yaw').value)<1e-8);
const radiatorPoly=el('iso').innerHTML.match(/<polygon[^>]*data-comp="demo-radiator"[^>]*>/)[0];assert.match(radiatorPoly,/data-highlight="object"/);assert.ok(!radiatorPoly.includes('mask='));
assert.equal(JSON.stringify(read()),roomBefore);
el('iso-side-toggle').click();near(getCam(),outsideSaved);assert.equal(el('side-view').value,'outside');assert.ok(!el('iso').innerHTML.includes('data-comp="demo-radiator"'));
const radTree=el('roomlist').children.find(e=>e.dataset.treeComp==='demo-radiator');assert.ok(radTree);radTree.click();assert.equal(el('side-view').value,'inside');assert.ok(el('iso').innerHTML.includes('data-radiator="true"'));assert.equal(JSON.stringify(read()),roomBefore);
el('iso-side-toggle').click();near(getCam(),outsideSaved);}
el('side-view').value='inside';el('side-view').emit('change');near(getCam(),insideOrbit);assert.ok(el('iso').innerHTML.includes('data-wall="s0"'));
el('side-view').value='outside';el('side-view').emit('change');near(getCam(),outsideSaved);
el('side-view').value='inside';el('side-view').emit('change');near(getCam(),insideOrbit);
console.log('PASS saved overview restored after direct/window subpart, relative orbit above horizon, instant reversal at both clamps, independent inside/outside cameras, no model changes.');
assert.ok(el('iso-title').textContent.includes('Innenansicht'));el('iso-side-toggle').click();assert.equal(el('side-view').value,'outside');assert.ok(el('iso-title').textContent.includes('Außenansicht'));assert.equal(el('iso-side-toggle').getAttribute('aria-pressed'),'true');assert.ok(!el('iso').innerHTML.includes('data-cut-wall="true"'));el('iso-side-toggle').click();assert.equal(el('side-view').value,'inside');assert.ok(el('iso').innerHTML.includes('data-cut-wall="true"'));assert.equal(JSON.stringify(read()),roomBefore);
el('grid-mode').value='grid';el('grid-mode').emit('change');el('grid-cm').value='10';el('grid-cm').emit('change');assert.ok(el('plan').innerHTML.includes('id="plan-grid"'));el('snap').checked=false;
let gtarget=el('plan').children.find(e=>e.dataset.wall==='e0'&&e.dataset.room==='demo');el('plan').emit('pointerdown',{target:gtarget,clientX:440,clientY:100});el('plan').emit('pointermove',{clientX:447,clientY:100});el('plan').emit('pointerup',{clientX:447,clientY:100});assert.equal(read().rooms[0].rects[0][2],4.5);
el('grid-mode').value='free';el('grid-mode').emit('change');assert.ok(!el('plan').innerHTML.includes('id="plan-grid"'));el('snap').checked=true;
console.log('PASS custom raster step for wall drag and independent magnet toggle.');
// A frame animation must produce intermediate and final viewBoxes instead of an immediate jump.
let animationId=0;const frames=new Map();ctx.requestAnimationFrame=f=>{frames.set(++animationId,f);return animationId};ctx.cancelAnimationFrame=id=>frames.delete(id);
const beforeFit=el('iso').attrs.viewBox;el('fit').click();assert.equal(el('iso').attrs.viewBox,beforeFit);
const tick=t=>{const queued=[...frames.values()];frames.clear();for(const f of queued)f(t);};tick(0);tick(170);assert.notEqual(el('iso').attrs.viewBox,beforeFit);tick(340);assert.equal(frames.size,0);
const smoothOverview=getCam();treePart.click();tick(500);tick(840);
const elevation=getCam();treeRoom.click();assert.equal(+el('pitch').value,elevation[1]);tick(1000);tick(1170);assert.ok(+el('pitch').value>elevation[1]&&+el('pitch').value<smoothOverview[1]);tick(1340);near(getCam(),smoothOverview);
// Thirty geometry events before one display frame: keep all constraints, paint once.
vm.runInContext('this.planZeichnungen=0;this.planOriginal=Core.planSVG;Core.planSVG=(...args)=>{planZeichnungen++;return planOriginal(...args);};',ctx);
const bewegungVorher=stored['thermoplan-project-v1'];el('snap').checked=false;
const bewegungsZiel=()=>el('plan').children.find(e=>e.dataset.room==='demo'&&e.dataset.wall==='e0'&&!e.dataset.comp);
el('plan').emit('pointerdown',{target:bewegungsZiel(),clientX:450,clientY:100});ctx.planZeichnungen=0;
for(let abstand=5;abstand<=34;abstand++)el('plan').emit('pointermove',{clientX:450+abstand,clientY:100});
assert.equal(ctx.planZeichnungen,0,'no geometry redraw before frame');assert.equal(frames.size,1,'one scheduled preview');assert.equal(stored['thermoplan-project-v1'],bewegungVorher,'no persistence during drag');
tick(1400);assert.equal(ctx.planZeichnungen,1,'all 30 previews coalesced');assert.match(el('plan').innerHTML,/4,84 m/);
el('plan').emit('pointermove',{clientX:490,clientY:100});assert.equal(frames.size,1);el('plan').emit('pointerup',{clientX:490,clientY:100});assert.equal(frames.size,0,'release cancels stale preview');assert.equal(read().rooms[0].rects[0][2],4.9);assert.equal(ctx.planZeichnungen,2,'commit renders once');el('undo').click();assert.equal(stored['thermoplan-project-v1'],bewegungVorher);
el('plan').emit('pointerdown',{target:bewegungsZiel(),clientX:450,clientY:100});el('plan').emit('pointermove',{clientX:480,clientY:100});assert.equal(frames.size,1);el('plan').emit('pointercancel',{clientX:480,clientY:100});assert.equal(frames.size,0);assert.equal(stored['thermoplan-project-v1'],bewegungVorher,'cancel discards queued preview without committing');assert.equal(el('plan').children.find(e=>e.dataset.room==='demo'&&e.attrs.class==='room-floor').attrs.width,'4.5');
vm.runInContext('Core.planSVG=planOriginal;',ctx);el('snap').checked=true;
console.log('PASS 30 geometry events: one frame redraw, exact release/undo, cancellation clears queued preview.');
delete ctx.requestAnimationFrame;delete ctx.cancelAnimationFrame;
console.log('PASS selection focus, glass/frame pulse, smooth fit and final viewBox.');



const shaftTool=el('palette').children.find(e=>e.dataset.tool==='shaft');assert.ok(shaftTool);const priorArea=vm.runInContext("Core.geometry(Core.initial().rooms[0]).area",ctx);const areaBefore=vm.runInContext("Core.geometry("+JSON.stringify(read().rooms[0]) +").area",ctx);shaftTool.click();el('plan').emit('click',{clientX:440,clientY:100});assert.equal(read().rooms.length,2);assert.equal(read().version,2);const areaAfter=vm.runInContext("Core.geometry("+JSON.stringify(read().rooms[0]) +").area",ctx);assert.ok(areaAfter<areaBefore);const zone=read().rooms.find(r=>r.kind==='shaft');assert.ok(zone);assert.ok(el('inspector').innerHTML.includes('Referenztemperatur Norm'));assert.ok(!el('inspector').innerHTML.includes('id="quickRadiator"'));assert.ok(el('kpis').innerHTML.includes('Sonderzonen'));
const shaftAgain=el('palette').children.find(e=>e.dataset.tool==='shaft');shaftAgain.click();el('plan').emit('click',{clientX:440,clientY:100});assert.ok(/überlapp/i.test(el('status').textContent));assert.equal(read().rooms.length,2);
el('rt').value='14';el('rt').emit('change');assert.equal(read().rooms.find(r=>r.kind==='shaft').temp,14);
console.log('PASS palette reference zone, automatic cutout, duplicate-zone rejection, temperature and no radiator button.');
const zoneState=stored['thermoplan-project-v1'];assert.ok(el('delzone'));el('delzone').click();assert.equal(read().rooms.length,1);assert.doesNotMatch(el('plan').innerHTML,/data-zone-symbol/);
el('undo').click();assert.equal(stored['thermoplan-project-v1'],zoneState);
let zoneWall=el('plan').children.find(e=>e.dataset.room===zone.id&&e.dataset.wall==='n0');assert.ok(zoneWall);el('plan').emit('click',{target:zoneWall});assert.ok(el('delzone'));el('delzone').click();assert.equal(read().rooms.length,1);el('undo').click();assert.equal(stored['thermoplan-project-v1'],zoneState);
console.log('PASS special zone remove action accessible in room and wall selection; undo restores complete model.');
// Global lock survives user selection, object edits, and undo/redo; old geometry
// changes cannot be undone while locked. Disabled widgets are not the only guard.
el('geometry-lock').checked=true;el('geometry-lock').emit('change');assert.equal(read().geometryLocked,true);const lockedPlan=read();
assert.ok(el('delzone').disabled);el('delzone').click();assert.equal(read().rooms.length,lockedPlan.rooms.length);assert.match(el('status').textContent,/Grundriss gesperrt/);
const rootWall=el('plan').children.find(e=>e.dataset.room==='demo'&&e.dataset.wall==='n0'&&!e.dataset.comp);el('plan').emit('pointerdown',{target:rootWall,clientX:200,clientY:0});el('plan').emit('pointerup',{clientX:200,clientY:0});assert.ok(el('wlength').disabled);assert.ok(el('wthickness').disabled);
const oldLength=el('wlength').value;el('wlength').value=String(+oldLength+.2);el('wlength').emit('change');assert.deepEqual(read().rooms,lockedPlan.rooms);assert.match(el('status').textContent,/Grundriss gesperrt/);
const wallHit=el('plan').children.find(e=>e.dataset.room==='demo'&&e.dataset.wall==='n0'&&!e.dataset.comp);el('plan').emit('pointerdown',{target:wallHit,clientX:200,clientY:0});el('plan').emit('pointermove',{clientX:200,clientY:-20});el('plan').emit('pointerup',{clientX:200,clientY:-20});assert.deepEqual(read().rooms,lockedPlan.rooms);
const opening=el('plan').children.find(e=>e.dataset.comp==='demo-window');el('plan').emit('pointerdown',{target:opening,clientX:160,clientY:0});el('plan').emit('pointerup',{clientX:160,clientY:0});assert.ok(!el('coffset').disabled);const oldOffset=read().components.find(c=>c.id==='demo-window').offset;
el('coffset').value=String(oldOffset+.05);el('coffset').emit('change');assert.ok(Math.abs(read().components.find(c=>c.id==='demo-window').offset-oldOffset-.05)<.00001);assert.deepEqual(read().rooms,lockedPlan.rooms);el('undo').click();assert.equal(read().geometryLocked,true);assert.equal(read().components.find(c=>c.id==='demo-window').offset,oldOffset);
el('redo').click();assert.equal(read().geometryLocked,true);assert.ok(Math.abs(read().components.find(c=>c.id==='demo-window').offset-oldOffset-.05)<.00001);el('undo').click();
el('geometry-lock').checked=false;el('geometry-lock').emit('change');assert.equal(read().geometryLocked,undefined);
console.log('PASS global lock: locked zone removal, numeric dimensions, pointer wall drag, editable component offsets and undo/redo.');


// A previously running server may report an old version. The UI version must remain authoritative.
// After "already current" the browser refreshes because files can have been updated externally.
(async()=>{let reloads=0;ctx.location={protocol:'http:',hostname:'127.0.0.1',reload(){reloads++}};
ctx.fetch=async (url,options)=>({ok:true,json:async()=>url==='/api/version'?{ok:true,version:'0.3 · c9ab532',token:'test'}:{ok:true,changed:false,message:'Bereits aktuell'}});
el('version').textContent='3D · Version 1.0.5';const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];vm.runInContext(scripts.at(-1)[1],ctx);
await new Promise(setImmediate);assert.equal(el('version').textContent,'3D · Version 1.0.5');el('update').click();await new Promise(setImmediate);assert.equal(reloads,1);console.log('PASS stale server version cannot override UI version, current-update refresh works.');
// A mismatched live backend must display repair guidance and request a secure restart.
let restartRequests=0,afterRestart=false;ctx.location={protocol:'http:',hostname:'127.0.0.1',port:'8766',reload(){reloads++}};
ctx.fetch=async (url,options)=>({ok:true,json:async()=>{if(url==='/api/version')return afterRestart?{ok:true,version:'1.0.5',commit:'new',serverVersion:'1.0.5',channel:'main',channels:true,token:'fresh',restartSupported:true,restartRequired:false}:{ok:true,version:'1.0.0',commit:'old',serverVersion:'1.0.0',diskVersion:'1.0.5',diskCommit:'new',channel:'main',channels:true,token:'old',restartSupported:true,restartRequired:true};assert.equal(url,'/api/restart');restartRequests++;afterRestart=true;return {ok:true,restart:true,channel:'main',commit:'new'};}});
vm.runInContext(scripts.at(-1)[1],ctx);await new Promise(setImmediate);assert.equal(el('channel').disabled,true);assert.ok(el('server-warning-text').textContent.includes('1.0.0'));assert.ok(el('restart-server').textContent.includes('reparieren'));el('restart-server').click();await new Promise(setImmediate);await new Promise(setImmediate);assert.equal(restartRequests,1);assert.equal(reloads,2);console.log('PASS mismatched server warning, repair action and verified reload.');

})().catch(err=>{console.error(err);process.exitCode=1;});
