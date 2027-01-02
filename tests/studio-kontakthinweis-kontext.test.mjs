import assert from 'node:assert/strict';
import fs from 'node:fs';
import {contactAlerts} from '../studio/scene.mjs';
const C=Function(fs.readFileSync('core.js','utf8')+';return Core;')();
const m=C.initial(),vorlage=m.components.find(c=>c.type==='window');
m.rooms=[];m.components=[];
for(let i=0;i<6;i++){
 const r={...C.freshRoom('Neutral '+i,0,4*i,4,3),id:'r'+i,confirmed:true};
 m.rooms.push(r);
 for(let j=0;j<(i<2?3:2);j++){
  const w=C.geometry(r).walls.find(w=>w.side===['n','s','e'][j]);
  const c={...vorlage,id:'c'+i+'-'+j,room:r.id,wall:w.id,offset:.3,width:1.6,sill:.5,height:1.2,type:j===2?'door':j===1&&i===5?'ventilation':'window',contactSensor:'binary_sensor.demo_window'};
  if(c.type==='ventilation')c.ventStatus='fan.test';
  if(i===2){
   C.setWindowPanes(c,[{left:.05,bottom:.05,width:.7,height:1.1},{left:.8,bottom:.05,width:.75,height:1.1}]);
   C.setPaneLeaf(c,0,{id:'leaf',role:'window',operation:'turnLeft',direction:'inward',contactSensor:'binary_sensor.demo_contact'});
  }
  m.components.push(c);
 }
}
const result=C.calc(m),modellVorher=JSON.stringify(m);
const snapshot=status=>({live:{components:Object.fromEntries(m.components.map(c=>[c.id,{status,open:status==='valid'?false:null,leaves:{leaf:{status,open:status==='valid'?false:null}}}]))}});
const gesund=snapshot('valid'),ausfall=snapshot('invalid');
const alt=C.geometry;let aufrufe=0;C.geometry=(...args)=>{aufrufe++;return alt(...args);};
const lese=(modell,aufnahme,zeilen=[],raum=null,tueren=null,optional=[],live=true)=>{aufrufe=0;const hinweise=contactAlerts(modell,aufnahme,C,live,raum,tueren,optional,zeilen);return {hinweise,aufrufe};};
const ohneWarnung=lese(m,gesund);assert.deepEqual(ohneWarnung,{hinweise:[],aufrufe:0});
const offline=lese(m,ausfall),mitErgebnis=lese(m,ausfall,result.rooms);
assert.equal(offline.hinweise.length,14);assert.equal(offline.aufrufe,6);assert.deepEqual(mitErgebnis,{hinweise:offline.hinweise,aufrufe:0});
assert(offline.hinweise.every(h=>h.deviceAlert==='offline'));
assert.deepEqual(lese(m,ausfall,result.rooms,null,new Set()).hinweise,offline.hinweise.filter(h=>!h.component),'hidden doors do not float');
const teil=lese(m,ausfall,result.rooms,'r2');assert.equal(teil.aufrufe,0);assert.equal(teil.hinweise.length,2);
for(const c of m.components.filter(c=>c.panes?.some(p=>p.leaf))){
 const r=m.rooms.find(r=>r.id===c.room),w=alt(r).walls.find(w=>w.id===c.wall),t=C.tangent(w),n=C.normal(w),reverse=t[0]*n[1]-t[1]*n[0]>0,p=c.panes.find(p=>p.leaf),x=p.left+p.width/2;
 assert.deepEqual(teil.hinweise.find(h=>h.id==='sensor-'+c.id+'-leaf').position,[...C.position(w,c.offset+(reverse?c.width-x:x)),c.sill+p.bottom+p.height/2]);
}
assert.deepEqual(lese(m,ausfall,result.rooms,null,null,[],false),{hinweise:[],aufrufe:0},'replay never produces live offline alarms');
const meldung={...gesund,live:{...gesund.live,geraeteDiagnosen:{'binary_sensor.demo_window':[{art:'warning',text:'Batterie schwach'}]}}};
assert(lese(m,meldung,result.rooms).hinweise.every(h=>h.deviceAlert==='warning'&&h.title.includes('Batterie schwach')));
const unbound=structuredClone(m);delete unbound.components[0].contactSensor;
assert.equal(lese(unbound,gesund,[],null,null,['component|c0-0|contactSensor']).hinweise.length,0);
const missing=lese(unbound,gesund);assert.equal(missing.hinweise[0].deviceAlert,'unbound');assert.equal(missing.aufrufe,1);
// Same IDs but different model references: old calculation geometry is not
// authoritative. Fresh results and independent lookup give the moved anchor.
const moved=structuredClone(m);moved.rooms[0].rects[0][0]=1;
const neu=lese(moved,ausfall,result.rooms),frisch=lese(moved,ausfall,C.calc(moved).rooms);
assert.equal(neu.aufrufe,6);assert.equal(frisch.aufrufe,0);assert.deepEqual(neu.hinweise,frisch.hinweise);
assert.notDeepEqual(neu.hinweise[0].position,offline.hinweise[0].position);
assert.equal(JSON.stringify(m),modellVorher);
console.log('PASS #41: 14 warnings, six rooms, geometry calls '+offline.aufrufe+' without results / '+mitErgebnis.aufrufe+' with results, '+ohneWarnung.aufrufe+' on healthy snapshot; real movement, filtering, diagnosis, replay and independent leaf anchors verified.');
