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

const C=vm.runInContext('Core',ctx),close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b),wall=(r,i)=>C.geometry(r).walls.find(w=>w.id===i);
const room=(id,x,y,w,d)=>Object.assign(C.freshRoom(id,x,y,w,d),{id,confirmed:true});
{
 const a=room('a',0,0,4,3),b=room('b',4.24,0,3,3),m={...C.initial(),rooms:[a,b],components:[]};
 const snapped=C.snapRoom(m,b,true,0); assert.equal(snapped.blocked,false);close(snapped.room.rects[0][0],4);close(C.geometry(snapped.room).area,9);
 assert.equal(C.wallContacts(m,snapped.room,wall(snapped.room,'w0')).length,1);
 close(C.snapRoom(m,b,false,0).room.rects[0][0],4.24);
 C.setWallProperty(m,a,wall(a,'e0'),'thickness',.15); const physical=C.snapRoom(m,b,true,.05);close(physical.room.rects[0][0],4.15);close(C.wallContacts(m,physical.room,wall(physical.room,'w0'))[0].gap,.15);
 C.setWallProperty(m,a,wall(a,'e0'),'thickness',.135);const gridBlocked=C.snapRoom(m,b,true,.05);close(gridBlocked.room.rects[0][0],4.24);assert.match(gridBlocked.guide,/Raster/);
 const explicit=C.roomConnections(m,b,1.5,'w0')[0];close(explicit.room.rects[0][0],4.135);close(C.geometry(explicit.room).area,9);
 const attached=C.attachRoomAtWall(m,room('new',0,0,3,3),a,wall(a,'e0'),{x:4,y:1.5},.05);assert.equal(attached,null,'cannot overlap existing room b');
 const m2={...m,rooms:[a]};const directly=C.attachRoomAtWall(m2,room('new',0,0,3,3),a,wall(a,'e0'),{x:4,y:1.5},.05);assert.ok(directly);close(directly.rects[0][0],4.135);assert.equal(C.wallContacts(m2,directly,wall(directly,'w0')).length,1);
 assert.equal(C.snapRoom(m,room('z',1,1,1,1),true,0).blocked,true);
 const exact=C.snapRoom(m,b,true,.05,.15);close(exact.room.rects[0][0],4.135);close(exact.room.rects[0][1],0);close(exact.room.walls.w0.thickness,.135);
 console.log('PASS exact whole-room snap, disabled magnet, physical thickness, exact wall gap despite grid and direct attach overlap prevention.');
}
const el=id=>elements.get(id),read=()=>JSON.parse(stored['thermoplan-project-v1']);
el('grid-mode').value='grid';el('grid-mode').emit('change');el('join-thickness').value='13.5';el('join-thickness').emit('change');
let palette=el('palette').children.find(e=>e.dataset.tool==='room');assert.ok(palette);palette.click();
let target=el('plan').children.find(e=>e.dataset.room==='demo'&&e.dataset.wall==='e0');assert.ok(target);el('plan').emit('click',{target,clientX:400,clientY:150});
let m=read();assert.equal(m.rooms.length,2);let b=m.rooms[1];close(b.rects[0][0],4.135);close(C.geometry(b).area,9);close(b.walls.w0.thickness,.135);close(m.rooms[0].walls.e0.thickness,.135);assert.equal(m.version,3);close(C.wallSections(m,b,wall(b,'w0')).find(s=>s.contact).u,1);assert.equal(C.wallContacts(m,b,wall(b,'w0')).length,1);
function dragRoom(x1,x2){const target=el('plan').children.find(e=>e.dataset.room===b.id&&e.attrs.class==='room-floor');assert.ok(target);el('plan').emit('pointerdown',{target,clientX:x1,clientY:150});el('plan').emit('pointermove',{clientX:x2,clientY:150});el('plan').emit('pointerup',{clientX:x2,clientY:150});}
dragRoom(500,550);m=read();close(m.rooms[1].rects[0][0],4.65);
dragRoom(550,530);m=read();close(m.rooms[1].rects[0][0],4.135);assert.equal(C.wallContacts(m,m.rooms[1],wall(m.rooms[1],'w0')).length,1);
el('r0x').value='4.4';el('r0x').emit('change');m=read();close(m.rooms[1].rects[0][0],4.4);
let left=el('plan').children.find(e=>e.dataset.room===b.id&&e.dataset.wall==='w0');el('plan').emit('click',{target:left,clientX:440,clientY:100});assert.ok(el('connect-room'));el('room-connect-target').value='demo|e0';el('connect-room').click();m=read();close(m.rooms[1].rects[0][0],4.135);assert.equal(C.wallContacts(m,m.rooms[1],wall(m.rooms[1],'w0')).length,1);
// Changing thickness on either connected face retains room dimensions and moves only its isolated neighbor.
let a=m.rooms[0];C.setWallProperty(m,a,wall(a,'e0'),'thickness',.18);close(m.rooms[1].rects[0][0],4.18);close(m.rooms[1].walls.w0.thickness,.18);close(C.geometry(m.rooms[1]).area,9);C.setWallProperty(m,a,wall(a,'e0'),'thickness',.185);close(m.rooms[1].rects[0][0],4.185);close(m.rooms[1].walls.w0.thickness,.185);
console.log('PASS generated UI: 13.5 cm room placement with 5 cm raster, both faces saved, complete room drag and explicit connection; changed to 18 cm without altering area.');

// The real generated UI must snap a wall across the partition even when the pointer is still 5 cm away.
let wallTarget=el('plan').children.find(e=>e.dataset.room===b.id&&e.dataset.wall==='n0');el('plan').emit('click',{target:wallTarget,clientX:550,clientY:0});
// First move away with magnet off, then return to the reference line with magnet on.
el('snap').checked=false;wallTarget=el('plan').children.find(e=>e.dataset.room===b.id&&e.dataset.wall==='n0');el('plan').emit('pointerdown',{target:wallTarget,clientX:550,clientY:0});el('plan').emit('pointermove',{clientX:550,clientY:10});el('plan').emit('pointerup',{clientX:550,clientY:10});m=read();close(wall(m.rooms[1],'n0').f,.1);
el('snap').checked=true;wallTarget=el('plan').children.find(e=>e.dataset.room===b.id&&e.dataset.wall==='n0');el('plan').emit('pointerdown',{target:wallTarget,clientX:550,clientY:10});el('plan').emit('pointermove',{clientX:550,clientY:5});assert.match(el('plan').innerHTML,/data-wall-flucht="true"/);el('plan').emit('pointerup',{clientX:550,clientY:5});m=read();close(wall(m.rooms[1],'n0').f,0);close(wall(m.rooms[0],'n0').f,0);close(C.wallContacts(m,m.rooms[1],wall(m.rooms[1],'w0'))[0].gap,.135);
console.log('PASS generated UI: wall drag snaps across 13.5 cm partition and renders full guide with 5 cm raster.');

{
 const a=room('flucht-a',0,.023,4,3),b=room('flucht-b',4.2,.05,3,2),m={...C.initial(),rooms:[a,b],components:[]};
 a.walls.e0={u:1,boundary:'outside',neighborT:20,thickness:.135};
 const before=JSON.stringify(m),r=C.snapRoom(m,b,true,.05,.15,[0,.012]);
 close(r.room.rects[0][0],4.135);close(r.room.rects[0][1],.023);close(C.geometry(r.room).area,6);
 assert.equal(r.roomGuideTargets[0].from,'n0');assert.equal(r.roomGuideTargets[0].room,a.id);
 close(C.wallContacts(m,r.room,wall(r.room,'w0'))[0].gap,.135);assert.equal(JSON.stringify(m),before);
 const baseRoom=room('free',.05,7.05,3,2),east=room('east',8,7.023,3,3),north=room('north',.02,0,3,3),isolated={...C.initial(),rooms:[baseRoom,east,north],components:[]};
 const both=C.snapRoom(isolated,baseRoom,true,.05,.15,[.006,.002]);
 close(both.room.rects[0][0],.02);close(both.room.rects[0][1],7.023);close(C.geometry(both.room).area,6);assert.equal(both.roomGuideTargets.length,2);
 assert.ok(C.geometry(both.room).walls.every(w=>C.wallContacts(isolated,both.room,w).length===0),'no invented thermal connection');
 assert.equal(C.snapRoom(isolated,baseRoom,false,.05,.15).roomGuideTargets,undefined);close(C.snapRoom(isolated,baseRoom,false,.05,.15).room.rects[0][1],7.05);
 const beyond=room('free',.1,7.15,3,2),outside=C.snapRoom(isolated,beyond,true,.05,.15);close(outside.room.rects[0][0],.1);close(outside.room.rects[0][1],7.15);
 const rendered=C.planSVG({...isolated,rooms:[both.room,east,north]},C.calc({...isolated,rooms:[both.room,east,north]}),{room:'free'},{dimensions:false,snap:true,roomGuideTargets:both.roomGuideTargets}).body;
 assert.equal((rendered.match(/data-room-flucht="true"/g)||[]).length,2);
 console.log('PASS rigid whole-room alignment on two axes, exact off-grid tangential flush and physical gap, no thermal contact and no model mutations.');
}
// Real drag on floor, not the wall handle: horizontal wall alignment across the partition.
el('snap').checked=false;
let floor=el('plan').children.find(e=>e.dataset.room===b.id&&e.attrs.class==='room-floor');assert.ok(floor);
el('plan').emit('pointerdown',{target:floor,clientX:550,clientY:100});el('plan').emit('pointermove',{clientX:550,clientY:110});el('plan').emit('pointerup',{clientX:550,clientY:110});
m=read();close(m.rooms[1].rects[0][1],.1);const originalArea=C.geometry(m.rooms[1]).area;
el('snap').checked=true;el('measure').checked=false;
floor=el('plan').children.find(e=>e.dataset.room===b.id&&e.attrs.class==='room-floor');el('plan').emit('pointerdown',{target:floor,clientX:550,clientY:110});el('plan').emit('pointermove',{clientX:550,clientY:105});
assert.match(el('plan').innerHTML,/data-room-flucht="true"/);el('plan').emit('pointerup',{clientX:550,clientY:105});m=read();close(m.rooms[1].rects[0][1],0);close(m.rooms[1].rects[0][0],4.135);close(C.geometry(m.rooms[1]).area,originalArea);close(C.wallContacts(m,m.rooms[1],wall(m.rooms[1],'w0'))[0].gap,.135);
assert.doesNotMatch(el('plan').innerHTML,/data-room-flucht="true"/);el('undo').click();close(read().rooms[1].rects[0][1],.1);el('redo').click();close(read().rooms[1].rects[0][1],0);
console.log('PASS generated UI: whole room floors drag to neighboring flush wall with exact gap, even without measure lines; guide clears, undo and redo work.');

{
 const home=read().rooms.find(a=>a.id==='demo'),idsBefore=read().components.map(c=>c.id).sort();
 const roomButton=el('roomlist').children.find(e=>e.dataset.id==='demo');roomButton.click();
 const old=read(),oldWindow=old.components.find(c=>c.id==='demo-window'),oldAt=C.position(wall(old.rooms[0],oldWindow.wall),oldWindow.offset);
 const palette=el('palette').children.find(e=>e.dataset.tool==='rect');assert.ok(palette);
 const transfer={data:{},setData(k,v){this.data[k]=v},getData(k){return this.data[k]||'';}};
 palette.emit('dragstart',{dataTransfer:transfer});
 el('plan').emit('drop',{dataTransfer:transfer,clientX:0,clientY:-100});
 let state=read();assert.equal(state.rooms[0].rects.length,home.rects.length+1);assert.deepEqual(state.components.map(c=>c.id).sort(),idsBefore);
 const afterWindow=state.components.find(c=>c.id==='demo-window');C.position(wall(state.rooms[0],afterWindow.wall),afterWindow.offset).forEach((v,i)=>close(v,oldAt[i]));
 const beforeDrop=stored['thermoplan-project-v1'];el('plan').emit('drop',{dataTransfer:{getData:()=> 'door'},clientX:300,clientY:0});assert.equal(stored['thermoplan-project-v1'],beforeDrop);
 console.log('PASS palette room-part drop preserves component IDs and physical positions; foreign plain-text door drops ignored.');
}
