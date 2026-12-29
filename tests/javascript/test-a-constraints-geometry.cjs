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


let C=vm.runInContext('Core',ctx);
const fixture=(rooms)=>({...C.initial(),rooms,components:[],version:rooms.some(r=>r.points)?3:1});
const room=(id,x,y,w,d)=>({...C.freshRoom(id,x,y,w,d),id});
const wall=(r,id)=>C.geometry(r).walls.find(w=>w.id===id);
const close=(a,b,tol=.0011)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);
{
 const r={...room('poly',0,0,4,3),points:[[0,0],[4,0],[3,3],[0,3]]};delete r.rects;const m=fixture([r]),w=wall(r,'p1');
 C.setWallConstraint(m,r,w,'angle',true);let n=C.resizeWall(m,r.id,w.id,3,'start',false);assert.equal(n.ok,true,n.reason);C.applyGeometry(m,n);let resized=wall(r,n.selectedWid);close(resized.len,3);close(resized.a[0],w.a[0]);close(resized.a[1],w.a[1]);C.assertConstraints(m);
 C.setWallConstraint(m,r,resized,'length',true);n=C.resizeWall(m,r.id,resized.id,3.2,'start',false);assert.equal(n.ok,false);assert.match(n.reason,/Maßkonflikt/);
 const split=r.points.map(p=>[...p]),A=split[1],B=split[2];split.splice(2,0,[(A[0]+B[0])/2,(A[1]+B[1])/2]);
 const before=JSON.stringify(m);n=C.editPolygon(m,r.id,split,true);assert.equal(n.ok,false,'Locked wall split must fail before applying any changes');assert.match(n.reason,/Maßkonflikt/);assert.equal(JSON.stringify(m),before);
 console.log('PASS diagonal exact target length with fixed endpoint and angle; locked structural split rejected.');
}
{
 const a=room('a',0,0,4,3),b=room('b',4.15,0,3,3),m=fixture([a,b]);
 C.setWallProperty(m,a,wall(a,'e0'),'thickness',.15);C.setWallConstraint(m,b,wall(b,'w0'),'thickness',true);
 const before=JSON.stringify(m);assert.throws(()=>C.setWallProperty(m,a,wall(a,'e0'),'thickness',.20),/Maßkonflikt/);assert.equal(JSON.stringify(m),before,'Locked opposing thickness must reject before moving either room');
 C.setWallConstraint(m,b,wall(b,'w0'),'thickness',false);C.setWallProperty(m,a,wall(a,'e0'),'thickness',.20);close(b.walls.w0.thickness,.20);close(b.rects[0][0],4.20);C.assertConstraints(m);
 console.log('PASS shared wall thickness edit rejected atomically when opposing face is locked.');
}
{
 const a=room('a',0,0,4,3),m=fixture([a]);C.setWallConstraint(m,a,wall(a,'n0'),'length',true);const z=C.freshZone('chimney','Kamin',1,-.2);const before=JSON.stringify(m);
 assert.throws(()=>C.carveZone(m,z),/Maßkonflikt/);assert.equal(JSON.stringify(m),before,'Locked geometry must not be changed by automatic shaft cutout');
 C.setWallConstraint(m,a,wall(a,'n0'),'length',false);C.carveZone(m,z);m.rooms.push(z);assert.ok(C.geometry(a).area<12);assert.equal(C.specialOverlap(m,z),false);
 console.log('PASS cutout cannot discard locked wall properties; valid unlocked cutout succeeds.');
}
{
 const plan=el('plan'),hit=plan.children.find(e=>e.dataset.comp==='demo-window');assert.ok(hit);plan.emit('click',{target:hit});
 const lock=el('lock-c-start');assert.ok(lock);lock.checked=true;lock.emit('change');const before=read();
 assert.ok(C.openingGroup(before,before.components[0]).length>=2,'Neutral fixture must contain automatic opening/radiator group');
 let target=el('plan').children.find(e=>e.dataset.comp==='demo-window');el('plan').emit('pointerdown',{target,clientX:160,clientY:0});el('plan').emit('pointermove',{clientX:185,clientY:0});
 assert.match(el('status').textContent,/Maßkonflikt/);el('plan').emit('pointerup',{clientX:185,clientY:0});assert.deepEqual(read().components,before.components);
 console.log('PASS group drag retains all offsets when one member has a locked distance.');
}

// A hidden overlapping child rectangle must be cut along with the visible wall.
{
 const r=room('compound',0,0,4,3);r.rects=[[0,0,4,3],[.1,0,1,1],[1,3,3,1]];const m=fixture([r]);
 m.components.push({id:'preserve',room:r.id,wall:'n0',type:'door',offset:1.5,width:.8,height:2,sill:0,u:2,confirmed:true});
 r.walls.n0={u:.8,boundary:'outside',neighborT:20};const before=JSON.stringify(m);
 const n=C.resizeWall(m,r.id,'n0',3.8,'end',false);assert.equal(n.ok,true,n.reason);assert.equal(JSON.stringify(m),before);
 C.applyGeometry(m,n);let w=wall(r,n.selectedWid);close(w.len,3.8);close(w.a[0],.2);close(w.b[0],4);close(C.geometry(r).area,14.4);
 const c=m.components[0];close(wall(r,c.wall).lo+c.offset,1.5);close(r.walls[n.selectedWid].u,.8);
 assert.equal(C.geometry(r).walls.length,6);
 C.setWallConstraint(m,r,w,'length',true);assert.equal(C.resizeWall(m,r.id,w.id,3.7,'end',false).ok,false);
 console.log('PASS compound room hidden overlap removed, exact wall length and fixed endpoint, no new notch or moved opening.');
}
// The explicit center action is group-wide even for automatic or unlocked
// explicit members; a radiator/shutter overhang is not the reference.
{
 const m=C.initial(),r=m.rooms[0],w=C.geometry(r).walls.find(a=>a.id==='n0'),c=m.components[0];
 m.components=[{...c,offset:.3,width:1},{...c,id:'second',type:'window',offset:1.3,width:1},{...c,id:'rad',type:'radiator',offset:.65,width:1.3,height:.4,sill:0,qn:1000,n:1.3}];
 for(const a of m.components.filter(a=>a.type==='window'))a.sill=.8;
 const f=m.components[0],g=C.openingGroup(m,f);assert.equal(g.length,3);
 C.centerComponents(m,f,w);close(f.offset,1);close(m.components[1].offset,2);close(m.components[2].offset,1.35);
 C.linkComponents(m,f);C.setGroupLocked(m,f,false);
 const shutter={...f,id:'shutter',type:'shutter',offset:.85,width:2.6,height:.2,sill:2.25,groupId:f.groupId,groupLocked:false};m.components.push(shutter);
 for(const a of m.components)a.offset-=.2;
 C.centerComponents(m,m.components[1],w);close(f.offset,1);close(m.components[1].offset,2);close(shutter.offset,.85);
 C.setGroupLocked(m,f,true);const snap=C.snapOffset(m,{...w,len:4.03},f,1.02,true,C.openingGroup(m,f),.05);close(snap.offset,1.015);assert.equal(snap.guide,'Einheit in Wandmitte');
 C.setComponentConstraint(m,f,'start',true);for(const a of m.components)a.offset-=.1;f.distanceConstraints.start=f.offset;const before=JSON.stringify(m);
 assert.throws(()=>C.centerComponents(m,f,w),/Maßkonflikt/);assert.equal(JSON.stringify(m),before);
 console.log('PASS automatic and explicit group centering, overhanging accessory follows, exact off-grid magnetic center, locked group atomic rejection.');
}
