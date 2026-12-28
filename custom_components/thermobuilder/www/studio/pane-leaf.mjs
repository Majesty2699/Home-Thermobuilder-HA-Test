// Draft of independent facade-leaf semantics, based on public HA 1.1.31.
// This module is deliberately side-effect free: no HA service calls or store writes.
const ops=new Set(['turnLeft','turnRight','tilt','tiltTurnLeft','tiltTurnRight']);
const idOk=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s)&&!['__proto__','prototype','constructor'].includes(s);
const entityOk=s=>typeof s==='string'&&(s===''||s.length<=255&&/^binary_sensor\.[a-z0-9_]+$/.test(s));
const own=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:undefined;
const finite=n=>typeof n==='number'&&Number.isFinite(n);

export function validatePaneLeaves(c){
 const ids=new Set(),contacts=new Set();
 if(c?.contactSensor)contacts.add(c.contactSensor);
 for(const p of c?.panes??[]){
  if(!Object.hasOwn(p,'leaf'))continue;
  const l=p.leaf;
  if(!['window','balcony'].includes(c.type)||p.kind==='panel'||!l||typeof l!=='object'||Array.isArray(l)||Object.keys(l).some(k=>!['id','operation','direction','contactSensor','role'].includes(k))||!idOk(l.id)||ids.has(l.id)||!ops.has(l.operation)||l.role!==undefined&&!['window','door'].includes(l.role)||l.role==='door'&&!['turnLeft','turnRight'].includes(l.operation)||!['inward','outward'].includes(l.direction)||!entityOk(l.contactSensor)||l.contactSensor&&contacts.has(l.contactSensor))throw Error('Ungültiger oder doppelt zugeordneter Fassadenflügel.');
  ids.add(l.id);if(l.contactSensor)contacts.add(l.contactSensor);
 }
 return true;
}
export function usesIndependentLeaves(model){return (model?.components??[]).some(c=>c.panes?.some(p=>Object.hasOwn(p,'leaf')));}
export function configuredLeafContacts(c){
 validatePaneLeaves(c);
 return (c.panes??[]).filter(p=>p.leaf).map(({leaf:l})=>({id:l.id,entity:l.contactSensor||null}));
}
export function leafReadings(c,read){
 return Object.fromEntries(configuredLeafContacts(c).map(({id,entity})=>{
  const q=entity?read(entity):{status:'unbound'};
  const valid=q?.status==='valid'&&typeof q.value==='boolean';
  return [id,{status:!entity?'unbound':valid?'valid':'invalid',open:valid?q.value:null}];
 }));
}
export function leafState(p,snapshot){
 if(!p?.leaf)return null;
 if(!p.leaf.contactSensor)return {status:'unbound',open:null,alert:true};
 if(snapshot==null)return {status:'unknown',open:null,alert:false};
 const q=own(snapshot,p.leaf.id);
 if(!q)return {status:'unknown',open:null,alert:false};
 if(q.status!=='valid'||typeof q.open!=='boolean')return {status:'invalid',open:null,alert:true};
 return {status:'valid',open:q.open,alert:false};
}
// Input points are in pane-local metre coordinates, returned as [x,y,z].
// point(x) maps facade x to its real wall-plane world XY; z0 is opening sill.
// Normal points outward. No dimensions/U-values/shapes are mutated.
// An open tilt-turn contact cannot distinguish hinge mode; leave it a reference shape.
export function paneLeafPose(p,{point,normal,z0},state){
 const op=p?.leaf?.operation,dir=p?.leaf?.direction;
 const source=[[p.left,p.bottom],[p.left+p.width,p.bottom],[p.left+p.width,p.bottom+p.height],[p.left,p.bottom+p.height]];
 const flat=source.map(([x,z])=>[...point(x),z0+z]);
 if(!p.leaf||state?.status!=='valid'||state.open!==true||op?.startsWith('tiltTurn'))return {points:flat,moving:false,reference:!!p.leaf&&(state?.status!=='valid'||state.open&&op?.startsWith('tiltTurn'))};
 if(!finite(p.width)||!finite(p.height)||p.width<=0||p.height<=0)throw Error('Ungültige Feldabmessungen.');
 const sign=dir==='outward'?1:-1,angle=op==='tilt'?Math.PI/12:Math.PI*.3;
 if(op==='tilt'){
  const points=source.map(([x,z])=>{const h=z-p.bottom,xy=point(x);return [xy[0]+normal[0]*h*Math.sin(angle)*sign,xy[1]+normal[1]*h*Math.sin(angle)*sign,z0+p.bottom+h*Math.cos(angle)];});
  return {points,moving:true,reference:false};
 }
 const hinge=op==='turnLeft'?p.left:p.left+p.width,origin=point(hinge);
 const points=source.map(([x,z])=>{const xy=point(x),d=Math.abs(x-hinge);return [origin[0]+(xy[0]-origin[0])*Math.cos(angle)+normal[0]*d*Math.sin(angle)*sign,origin[1]+(xy[1]-origin[1])*Math.cos(angle)+normal[1]*d*Math.sin(angle)*sign,z0+z];});
 return {points,moving:true,reference:false};
}
export function assertLeafCanSplit(p){
 if(p?.leaf)throw Error('Beweglichen Flügel zuerst ausdrücklich aufheben; Kontakt darf beim Teilen nicht verdoppelt werden.');
}
