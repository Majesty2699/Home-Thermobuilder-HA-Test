import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateModel} from '../custom_components/thermobuilder/www/studio/model.mjs';
import {LiveData} from '../custom_components/thermobuilder/www/live-data.module.js';
const Core=Function(fs.readFileSync(new URL('../core.js',import.meta.url),'utf8')+'\nreturn Core')();
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
const fixture=()=>{const m=Core.initial(),r=m.rooms[0],c=m.components[1];c.visualDepth=.1;c.visualWallOffset=.1;c.sill=.15;return {m,r,c};};
function surfaces(m,c,mode){const out=[];Core.isoSVG(m,Core.calc(m,'design'),{component:c.id,room:c.room,wall:c.wall},{cut:false,...mode,onSurface:s=>{if(s.attrs.includes('data-comp="'+c.id+'"')&&s.attrs.includes('data-part="thermostat"'))out.push(s);}});return out;}
test('all twelve combinations use physical wall directions, including diagonal walls, and preserve footprint and heat',()=>{
 const {m,r,c}=fixture(),before=Core.radiatorFootprint(c),power=Core.radiatorPower(c,55,45,20),modelVersion=m.version;
 const walls=[...Core.geometry(r).walls,...Core.geometry({...r,points:[[0,0],[4,2],[4,5],[0,3]]}).walls];
 for(const w of walls){const tangent=Core.tangent(w),n=Core.normal(w),reverse=tangent[0]*n[1]-tangent[1]*n[0]>0;for(const side of ['left','right'])for(const level of ['top','bottom'])for(const axis of ['room','along','vertical']){
  const atStart=(side==='left')!==reverse,sign=atStart?-1:1;Core.setThermostatMount(c,{side,level,axis});const f=Core.thermostatGeometry(c,w);
  near(Math.hypot(...f.axis),1);near(dot(f.axis,f.u),0);near(dot(f.axis,f.v),0);near(dot(f.u,f.v),0);near(Math.hypot(...f.tip.map((x,i)=>x-f.base[i])),f.h);
  if(axis==='room')near(dot(f.axis.slice(0,2),n),-1);if(axis==='along')near(dot(f.axis.slice(0,2),tangent),sign);if(axis==='vertical')near(f.axis[2],level==='top'?1:-1);
  const along=dot(f.base.slice(0,2).map((x,i)=>x-w.a[i]),tangent);assert.equal(along<c.offset+c.width/2,atStart);assert.equal(f.base[2]>c.sill+c.height/2,level==='top');
  assert.deepEqual(Core.radiatorFootprint(c),before);assert.equal(Core.radiatorPower(c,55,45,20),power);assert.equal(Core.requiredProjectVersion(m),modelVersion);
 }}
 assert.doesNotThrow(()=>validateModel(m,Core,LiveData));
 const bad=structuredClone(m);bad.components[1].thermostatMount.axis='unknown';assert.throws(()=>validateModel(bad,Core,LiveData));assert.throws(()=>Core.setThermostatMount(c,{side:'left',level:'top',axis:'room',unexpected:1}));assert.throws(()=>Core.setThermostatMount(m.components[0],{side:'left',level:'top',axis:'room'}));
});
test('builder + studio share exact mesh, live state remains independent, reset restores old placement',()=>{
 const {m,r,c}=fixture(),w=Core.geometry(r).walls.find(w=>w.id===c.wall),legacy=Core.thermostatGeometry(c,w);const original=structuredClone(c);
 Core.setThermostatMount(c,{side:'right',level:'bottom',axis:'room'});
 const a=surfaces(m,c,{editorStyle:true}),b=surfaces(m,c,{studioThermostats:{[c.id]:{climate:'climate.test',status:'valid'}}}),offline=surfaces(m,c,{studioThermostats:{[c.id]:{climate:'climate.test',status:'invalid'}}});
 assert.equal(a.length,12);assert.deepEqual(a.map(s=>s.points),b.map(s=>s.points));assert.deepEqual(b.map(s=>s.points),offline.map(s=>s.points));assert.ok(b.every(s=>s.attrs.includes('data-thermostat-state="available"')));assert.ok(offline.every(s=>s.attrs.includes('data-thermostat-state="offline"')));
 assert.match(Core.planSVG(m,Core.calc(m),{component:c.id},{editable:true}).body,/data-thermostat-plan="true"/);Core.setThermostatMount(c,null);assert.deepEqual(c,original);assert.deepEqual(Core.thermostatGeometry(c,w),legacy);
});


test('bottom left in room is horizontal, not downward, in 2D and 3D',()=>{
 const {m,r,c}=fixture(),w=Core.geometry(r).walls.find(w=>w.id===c.wall);Core.setThermostatMount(c,{side:'left',level:'bottom',axis:'room'});const kopf=Core.thermostatGeometry(c,w);near(kopf.base[2],kopf.tip[2]);near(dot(kopf.axis.slice(0,2),Core.normal(w)),-1);assert.ok(kopf.base[2]<c.sill+c.height/2);
 const plan=Core.planSVG(m,Core.calc(m),{component:c.id},{editable:true}).body;assert.match(plan,/<line[^>]+data-thermostat-plan="true" data-thermostat-axis="room" data-thermostat-level="bottom"/);assert.ok(surfaces(m,c,{editorStyle:true}).every(s=>s.attrs.includes('data-thermostat-axis="room" data-thermostat-level="bottom"')));
});
