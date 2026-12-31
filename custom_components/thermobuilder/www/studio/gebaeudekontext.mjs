import {outdoorSurfaces} from './outdoor.mjs?v=1.1.68';

/** Rein visuelle, geschlossene Kopie der bekannten Fassadenform eine Etage
 * darunter. Kein Nachbargrundriss, keine thermische oder HA-Zuordnung.
 */
export function nachbarGeschossFlaechen(modell,kern,thema,{gelaenderHoehe=0}={}){
 const raeume=(modell.rooms??[]).filter(raum=>Number.isFinite(raum.h)&&raum.h>0&&kern.geometry(raum).area>0);
 if(!raeume.length)return [];
 const geschossHoehe=Math.max(...raeume.map(raum=>raum.h)),oben=-.12,unten=oben-geschossHoehe-.12;
 const farben=thema==='neon'?{wand:'#253f53',kante:'#78a5ba',decke:'#233848',rahmen:'#8aadb9',glas:'#203f50',platte:'#52677b',tuer:'#637b8d'}:{wand:'#d4d0c8',kante:'#849399',decke:'#c2c3bd',rahmen:'#e4e6e1',glas:'#526c7c',platte:'#9ba4a7',tuer:'#8b8b83'};
 const flaechen=[],hinzu=(punkte,part,farbe=farben.wand,kante=farben.kante)=>{if(punkte.length>=3&&punkte.every(punkt=>punkt.every(Number.isFinite)))flaechen.push({points:punkte,fill:farbe,stroke:kante,opacity:1,kind:'context',attrs:'data-building-context="'+part+'"',motion:null});};
 const deckel=kontur=>{hinzu(kontur.map(punkt=>[...punkt,oben]),'top',farben.decke,farben.decke);hinzu(kontur.slice().reverse().map(punkt=>[...punkt,unten]),'bottom',farben.decke,farben.decke);};
 for(const raum of raeume){
  const geo=kern.geometry(raum);for(const kontur of geo.polygon?[raum.points]:geo.cells.map(([x,y,b,h])=>[[x,y],[x+b,y],[x+b,y+h],[x,y+h]]))deckel(kontur);
  for(const wand of geo.walls){
   const abschnitte=kern.wallSections(modell,raum,wand),normal=kern.normal(wand),wandstaerke=kern.wallProps(modell,raum,wand).thickness??.2;
   const punkt=(laenge,tiefe,hoehe)=>{const p=kern.position(wand,laenge);return [p[0]+normal[0]*tiefe,p[1]+normal[1]*tiefe,hoehe];};
   const vier=(a,b,tiefe,unter,ober,part,farbe)=>{if(b-a>1e-6&&ober-unter>1e-6)hinzu([punkt(a,tiefe,unter),punkt(b,tiefe,unter),punkt(b,tiefe,ober),punkt(a,tiefe,ober)],part,farbe);};
   for(const abschnitt of abschnitte){const a=abschnitt.lo-wand.lo,b=abschnitt.hi-wand.lo,d=abschnitt.contact?abschnitt.contact.gap:wandstaerke;
    if(abschnitt.z0===0&&d>0){const kontur=[punkt(a,0,0),punkt(b,0,0),punkt(b,d,0),punkt(a,d,0)].map(p=>p.slice(0,2));if(!abschnitt.contact||abschnitt.owner!==false)deckel(kontur);}
    if(abschnitt.contact)continue;const z0=unten+abschnitt.z0,z1=abschnitt.z1>=raum.h-.001?oben:unten+abschnitt.z1;
    // Opaque wall remains behind the closed, opaque glazing. Ends are sealed.
    vier(a,b,d,z0,z1,'facade',farben.wand);
    for(const rand of [a,b])hinzu([punkt(rand,0,z0),punkt(rand,d,z0),punkt(rand,d,z1),punkt(rand,0,z1)],'edge',farben.wand);
    for(const bauteil of (modell.components??[]).filter(c=>c.room===raum.id&&c.wall===wand.id&&['window','balcony','door','shutter'].includes(c.type))){
     const von=Math.max(a,bauteil.offset),bis=Math.min(b,bauteil.offset+bauteil.width),basis=unten+bauteil.sill,ober=Math.min(z1,basis+bauteil.height),unter=Math.max(z0,basis);if(bis-von<=.001||ober-unter<=.001)continue;
     const rahmenfarbe=bauteil.type==='door'?farben.tuer:bauteil.type==='shutter'?farben.platte:farben.rahmen;
     vier(von,bis,d+.004,unter,ober,bauteil.type==='door'?'door':bauteil.type==='shutter'?'shutter':'window-frame',rahmenfarbe);
     if(!['window','balcony'].includes(bauteil.type))continue;
     const fenster=kern.windowGeometry(bauteil),felder=kern.windowVisualPanes(bauteil)??[{left:fenster.left,bottom:fenster.bottom,width:fenster.gw,height:fenster.gh}];
     for(const feld of felder){const x0=Math.max(von,bauteil.offset+feld.left),x1=Math.min(bis,bauteil.offset+feld.left+feld.width),y0=Math.max(unter,basis+feld.bottom),y1=Math.min(ober,basis+feld.bottom+feld.height);vier(x0,x1,d+.009,y0,y1,feld.kind==='panel'?'window-panel':'window-glass',feld.kind==='panel'?farben.platte:farben.glas);}
    }
   }
  }
 }
 // Only balconies recur on the schematic lower floor; no garden/terrace is invented.
 for(const flaeche of outdoorSurfaces({...modell,outdoorAreas:(modell.outdoorAreas??[]).filter(bereich=>bereich.type==='balcony')},kern,{theme:thema,railingHeight:gelaenderHoehe})){
  const part=flaeche.attrs.match(/data-outdoor-part="([^"]+)"/)?.[1]??'surface';hinzu(flaeche.points.map(([x,y,z])=>[x,y,z+unten]),'balcony-'+part,flaeche.fill,flaeche.stroke);
 }
 return flaechen;
}


// This is a separate, deliberately visual environment. No project-format or thermal changes.
export const gebaeudeVorlagen=Object.freeze({
 einfamilienhaus:{titel:'Einfamilienhaus',geschosse:1},
 mehrfamilienhaus:{titel:'Mehrfamilienhaus',geschosse:3},
 hochhaus:{titel:'Hochhaus',geschosse:12}
});
export const umgebungsArten=Object.freeze({weg:'Weg / Platz',gruen:'Grünfläche',baum:'Baum',strauch:'Strauch',nachbar:'Nachbargebäude'});
const begrenzt=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
export function gebaeudeVorlage(typ){
 if(!Object.hasOwn(gebaeudeVorlagen,typ))throw Error('Unbekannte Gebäudevorlage.');
 const geschosse=gebaeudeVorlagen[typ].geschosse;
 return {version:1,typ,geschosse,eigenesGeschoss:0,geschossHoehe:3,umgebung:[]};
}
export function pruefeGebaeudeUmgebung(v){
 if(!v||v.version!==1||!Object.hasOwn(gebaeudeVorlagen,v.typ)||!Number.isInteger(v.geschosse)||!begrenzt(v.geschosse,1,40)||!Number.isInteger(v.eigenesGeschoss)||!begrenzt(v.eigenesGeschoss,0,v.geschosse-1)||!begrenzt(v.geschossHoehe,2,6)||!Array.isArray(v.umgebung)||v.umgebung.length>80)throw Error('Gebäude: 1–40 Geschosse, eigenes Geschoss innerhalb des Gebäudes, Geschosshöhe 2–6 m.');
 const ids=new Set(),umgebung=v.umgebung.map(o=>{
  if(!o||typeof o.id!=='string'||!/^[a-zA-Z0-9_-]{1,60}$/.test(o.id)||ids.has(o.id)||!Object.hasOwn(umgebungsArten,o.art)||!begrenzt(o.x,-500,500)||!begrenzt(o.y,-500,500)||!begrenzt(o.breite,.1,80)||!begrenzt(o.tiefe,.1,80)||!begrenzt(o.hoehe,.1,100)||!begrenzt(o.winkel,0,359.9))throw Error('Umgebung: gültige Position, Größe, Höhe und Winkel erforderlich (max. 80 Elemente).');
  ids.add(o.id);return {id:o.id,art:o.art,x:o.x,y:o.y,breite:o.breite,tiefe:o.tiefe,hoehe:o.hoehe,winkel:o.winkel};
 });
 return {version:1,typ:v.typ,geschosse:v.geschosse,eigenesGeschoss:v.eigenesGeschoss,geschossHoehe:v.geschossHoehe,umgebung};
}
export function umgebungsKontur(o){
 const a=o.winkel*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return [[-o.breite/2,-o.tiefe/2],[o.breite/2,-o.tiefe/2],[o.breite/2,o.tiefe/2],[-o.breite/2,o.tiefe/2]].map(([x,y])=>[o.x+c*x-s*y,o.y+s*x+c*y]);
}
const kontextCache=new WeakMap();
export function gebaeudeUmgebungFlaechen(modell,kern,thema,entwurf,{gelaenderHoehe=0}={}){
 if(!entwurf)return [];
 const key=thema+'|'+gelaenderHoehe+'|'+JSON.stringify(entwurf),cached=kontextCache.get(modell);if(cached?.key===key)return cached.flaechen;
 const v=pruefeGebaeudeUmgebung(entwurf),bbox=kern.modelBounds(modell),neon=thema==='neon',farben=neon?{wand:'#293e52',kante:'#678da3',decke:'#193348',boden:'#1b3338',weg:'#4c6170',gruen:'#315c50',baum:'#3d7061',stamm:'#746052',nachbar:'#3b4e60'}:{wand:'#c4c6c3',kante:'#87949a',decke:'#b5b9b8',boden:'#abb6a6',weg:'#b8b2a7',gruen:'#81a278',baum:'#537950',stamm:'#8d7057',nachbar:'#aaafb4'};
 const flaechen=[],hinzu=(punkte,part,farbe,stroke=farben.kante)=>{if(punkte.length>=3&&punkte.every(p=>p.every(Number.isFinite)))flaechen.push({points:punkte,fill:farbe,stroke,opacity:1,kind:'context',attrs:'data-building-context="'+part+'"',motion:null});};
 const deckel=(kontur,z,part,farbe)=>hinzu(kontur.map(p=>[...p,z]),part,farbe,farbe);
 const block=(kontur,z0,z1,part,farbe)=>{deckel(kontur,z1,part,farbe);deckel(kontur.slice().reverse(),z0,part,farbe);for(let i=0;i<kontur.length;i++){const a=kontur[i],b=kontur[(i+1)%kontur.length];hinzu([[...a,z0],[...b,z0],[...b,z1],[...a,z1]],part,farbe);}};
 const h=Math.max(2.5,...modell.rooms.map(r=>r.h)),hoehe=Math.max(v.geschossHoehe,h+.12),boden=-v.eigenesGeschoss*hoehe-.15,oben=h+.12;
 // The actual apartment stays at its original z=0. Only unmodeled closed
 // storeys are schematic. The opaque envelope is extruded once per span;
 // lower exterior details use a single cached, closed facade template.
 for(const [z0,z1,anzahl,richtung] of [[boden,-.12,v.eigenesGeschoss,'unten'],[oben,oben+(v.geschosse-v.eigenesGeschoss-1)*hoehe,v.geschosse-v.eigenesGeschoss-1,'oben']]){
  if(anzahl<=0)continue;
  for(const r of modell.rooms){const g=kern.geometry(r);for(const kontur of g.polygon?[r.points]:g.cells.map(([x,y,b,h])=>[[x,y],[x+b,y],[x+b,y+h],[x,y+h]])){deckel(kontur,z0,'geschoss-'+richtung+'-boden',farben.decke);deckel(kontur,z1,'geschoss-'+richtung+'-dach',farben.decke);}
   for(const w of g.walls)for(const q of kern.wallSections(modell,r,w)){if(q.contact||q.z0>0)continue;const n=kern.normal(w),d=kern.wallProps(modell,r,w).thickness??.2,a=kern.position(w,q.lo-w.lo),b=kern.position(w,q.hi-w.lo);const pa=[a[0]+n[0]*d,a[1]+n[1]*d],pb=[b[0]+n[0]*d,b[1]+n[1]*d];
    hinzu([[...pa,z0],[...pb,z0],[...pb,z1],[...pa,z1]],'geschoss-'+richtung+'-fassade',farben.wand);
    // Up to 16 bands even for a 40-storey visual model.
    const schritt=Math.max(1,Math.ceil(anzahl/16));for(let i=schritt;i<anzahl;i+=schritt){const z=z0+(z1-z0)*i/anzahl,aa=[pa[0]+n[0]*.005,pa[1]+n[1]*.005],bb=[pb[0]+n[0]*.005,pb[1]+n[1]*.005];hinzu([[...aa,z-.035],[...bb,z-.035],[...bb,z+.035],[...aa,z+.035]],'geschoss-band',farben.kante,farben.kante);}
   }
  }
 }
 // Repeat the known facade below the apartment, without duplicating rooms,
 // sensor identities, interior walls, thermal values or live opening poses.
 // The long solid backdrop above already seals every floor. Only the actual
 // exterior window/door fields and balcony geometry need to be repeated.
 if(v.eigenesGeschoss>0){
  const basis=nachbarGeschossFlaechen(modell,kern,thema,{gelaenderHoehe}),basisUnten=-Math.max(...modell.rooms.map(r=>r.h))-.24;
  const details=basis.map(f=>({f,part:f.attrs.match(/data-building-context="([^"]+)"/)?.[1]??''})).filter(({part})=>/^(window-(frame|glass|panel)|door|shutter|balcony-)/.test(part));
  const naheGrenze=Math.max(2,Math.min(6,Math.floor(2400/Math.max(1,details.length))));
  for(let etage=1;etage<=v.eigenesGeschoss;etage++){
   const verschiebung=-etage*hoehe-basisUnten;
   for(const {f,part} of details){
    // Far storeys retain the same windows, panels, balcony contour and
    // continuous rail, but omit fine individual railing posts.
    if(etage>naheGrenze&&part==='balcony-railing-post')continue;
    const punkte=f.points.map(([x,y,z])=>[x,y,z+verschiebung]);
    if(punkte.some(p=>p[2]>-.001))continue; // never mask the actual apartment
    hinzu(punkte,'geschoss-unten-'+part,f.fill,f.stroke);
    flaechen.at(-1).attrs+=' data-context-floor="'+(-etage)+'"';
   }
  }
 }
 const rand=2.2,grund=[[bbox[0]-rand,bbox[1]-rand],[bbox[2]+rand,bbox[1]-rand],[bbox[2]+rand,bbox[3]+rand],[bbox[0]-rand,bbox[3]+rand]];
 deckel(grund,boden-.025,'grund',farben.boden);
 for(const o of v.umgebung){const part='umgebung-'+o.art,k=umgebungsKontur(o);
  if(o.art==='weg'||o.art==='gruen'){deckel(k,boden+(o.art==='weg'?.014:.008),part,farben[o.art]);continue;}
  if(o.art==='nachbar'){block(k,boden,boden+o.hoehe,part,farben.nachbar);continue;}
  // Faceted crowns, fixed eight corners, no textures or animated vegetation.
  const durchmesser=Math.min(o.breite,o.tiefe),radius=durchmesser/2,stamm=Math.max(.035,durchmesser*.055);
  if(o.art==='baum')block([[o.x-stamm,o.y-stamm],[o.x+stamm,o.y-stamm],[o.x+stamm,o.y+stamm],[o.x-stamm,o.y+stamm]],boden,boden+o.hoehe*.53,part+'-stamm',farben.stamm);
  const z=boden+(o.art==='baum'?o.hoehe*.45:o.hoehe*.12),mitteZ=boden+o.hoehe*.70,unten=[],mitte=[];for(let i=0;i<8;i++){const a=i*Math.PI/4;unten.push([o.x+Math.cos(a)*radius*.55,o.y+Math.sin(a)*radius*.55,z]);mitte.push([o.x+Math.cos(a)*radius,o.y+Math.sin(a)*radius,mitteZ]);}
  for(let i=0;i<8;i++){const j=(i+1)%8;hinzu([unten[i],unten[j],mitte[j],mitte[i]],part,farben.baum,farben.baum);hinzu([mitte[i],mitte[j],[o.x,o.y,boden+o.hoehe]],part,farben.baum,farben.baum);}
 }
 kontextCache.set(modell,{key,flaechen});return flaechen;
}


export function erstelleUmgebungsEditor(document,kern){
 const $=id=>document.getElementById(id),dialog=$('umgebung-dialog'),plan=$('umgebung-plan'),NS='http://www.w3.org/2000/svg';
 let entwurf=null,modell=null,auswahl=null,verlauf=[],speichern=null,abbrechen=null;
 const felder={art:'umgebung-art',x:'umgebung-x',y:'umgebung-y',breite:'umgebung-breite',tiefe:'umgebung-tiefe',hoehe:'umgebung-objekthoehe',winkel:'umgebung-winkel'};
 const kopie=x=>JSON.parse(JSON.stringify(x)),status=text=>$('umgebung-status').textContent=text;
 const option=(wert,text)=>{const o=document.createElement('option');o.value=wert;o.textContent=text;return o;};
 $('umgebung-art').replaceChildren(...Object.entries(umgebungsArten).map(([id,titel])=>option(id,titel)));
 function merken(){verlauf.push(kopie(entwurf));if(verlauf.length>30)verlauf.shift();$('umgebung-undo').disabled=false;}
 function geschossAuswahl(anzahl,position){const auswahl=$('umgebung-eigenes');auswahl.replaceChildren(...Array.from({length:anzahl},(_,i)=>option(String(i),i===0?(anzahl===1?'Erdgeschoss (einziges Geschoss)':'Erdgeschoss (EG)'):i===anzahl-1?'Oberstes Geschoss ('+i+'. OG)':i+'. Obergeschoss')));auswahl.value=String(position);$('umgebung-geschoss-hinweis').textContent=position+' Geschoss'+(position===1?'':'e')+' darunter · '+(anzahl-position-1)+' darüber'+(position===anzahl-1?' · Oberstes Geschoss':'');}
 function gebaeudeFelder(){const p=entwurf;$('umgebung-vorlage').value=p.typ;$('umgebung-geschosse').value=p.geschosse;geschossAuswahl(p.geschosse,p.eigenesGeschoss);$('umgebung-hoehe').value=p.geschossHoehe;}
 function gebaeudeLesen(){const kandidat={...entwurf,typ:$('umgebung-vorlage').value,geschosse:$('umgebung-geschosse').valueAsNumber,eigenesGeschoss:$('umgebung-eigenes').value===''?NaN:Number($('umgebung-eigenes').value),geschossHoehe:$('umgebung-hoehe').valueAsNumber};if(kandidat.geschossHoehe<Math.max(...modell.rooms.map(r=>r.h))+.12)throw Error('Geschosshöhe muss Raumhöhe plus 12 cm Geschossabstand umfassen.');return pruefeGebaeudeUmgebung(kandidat);}
 function objFelder(o={art:'baum',x:0,y:0,breite:2,tiefe:2,hoehe:3,winkel:0}){for(const [k,id] of Object.entries(felder))$(id).value=o[k];$('umgebung-element').textContent=auswahl?'Element ändern':'Element hinzufügen';$('umgebung-loeschen').disabled=!auswahl;}
 function elementWahl(id){auswahl=entwurf.umgebung.some(o=>o.id===id)?id:null;$('umgebung-auswahl').value=auswahl??'';const o=entwurf.umgebung.find(o=>o.id===auswahl);if(o)objFelder(o);else{const b=kern.modelBounds(modell);objFelder({art:'baum',x:b[2]+2,y:b[1],breite:2,tiefe:2,hoehe:3,winkel:0});}zeichnen();}
 function listenRendern(){$('umgebung-auswahl').replaceChildren(option('','Neues Element'),...entwurf.umgebung.map((o,i)=>option(o.id,(i+1)+' · '+umgebungsArten[o.art])));if(!entwurf.umgebung.some(o=>o.id===auswahl))auswahl=null;$('umgebung-auswahl').value=auswahl??'';$('umgebung-loeschen').disabled=!auswahl;$('umgebung-element').textContent=auswahl?'Element ändern':'Element hinzufügen';$('umgebung-undo').disabled=!verlauf.length;}
 const fill={weg:'#a49a87',gruen:'#80a775',baum:'#426e4c',strauch:'#638b57',nachbar:'#a0a9b5'};
 function zeichnen(){if(!modell||!entwurf)return;const b=kern.modelBounds(modell),punkte=[...entwurf.umgebung.flatMap(umgebungsKontur),[b[0]-4,b[1]-4],[b[2]+4,b[3]+4]],minX=Math.min(...punkte.map(p=>p[0]))-1,minY=Math.min(...punkte.map(p=>p[1]))-1,maxX=Math.max(...punkte.map(p=>p[0]))+1,maxY=Math.max(...punkte.map(p=>p[1]))+1;plan.setAttribute('viewBox',[minX,minY,maxX-minX,maxY-minY].join(' '));plan.replaceChildren();
  const polygon=(p,farbe,kante,id)=>{const e=document.createElementNS(NS,'polygon');e.setAttribute('points',p.map(v=>v.join(',')).join(' '));e.setAttribute('fill',farbe);e.setAttribute('stroke',kante);e.setAttribute('stroke-width',id===auswahl?'.16':'.07');if(id)e.setAttribute('data-context-id',id);plan.append(e);};
  for(const r of modell.rooms){const g=kern.geometry(r);for(const kontur of g.polygon?[r.points]:g.cells.map(([x,y,w,h])=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]))polygon(kontur,'#e7e8e4','#4d676e');}
  for(const o of entwurf.umgebung)polygon(umgebungsKontur(o),fill[o.art],o.id===auswahl?'#0578c0':'#41555c',o.id);
 }
 function aktualisiere(){gebaeudeFelder();listenRendern();elementWahl(auswahl);}
 $('umgebung-vorlage').onchange=()=>{merken();const vorlage=gebaeudeVorlage($('umgebung-vorlage').value);entwurf={...vorlage,geschossHoehe:Math.max(vorlage.geschossHoehe,Math.max(...modell.rooms.map(r=>r.h))+.12),umgebung:entwurf.umgebung};aktualisiere();status('Vorlage gewählt. Geschosse und Umgebung sind frei anpassbar.');};
 for(const id of ['umgebung-geschosse','umgebung-eigenes','umgebung-hoehe'])$(id).onchange=()=>{try{if(id==='umgebung-geschosse'){const anzahl=$(id).valueAsNumber;if(!Number.isInteger(anzahl)||anzahl<1||anzahl>40)throw Error('Bitte 1–40 Geschosse einschließlich Erdgeschoss eintragen.');geschossAuswahl(anzahl,Math.min(entwurf.eigenesGeschoss,anzahl-1));}const neu=gebaeudeLesen();merken();entwurf=neu;gebaeudeFelder();status('Gebäudedaten im Entwurf.');}catch(e){gebaeudeFelder();status(e.message);}};
 $('umgebung-auswahl').onchange=e=>elementWahl(e.target.value);
 $('umgebung-neu').onclick=()=>elementWahl(null);
 $('umgebung-art').onchange=()=>{if(auswahl)return;const a=$('umgebung-art').value,werte=a==='nachbar'?[6,8,7]:a==='weg'?[4,1.2,.1]:a==='gruen'?[5,4,.1]:a==='strauch'?[1.5,1.5,1]:[2,2,3];$('umgebung-breite').value=werte[0];$('umgebung-tiefe').value=werte[1];$('umgebung-objekthoehe').value=werte[2];};
 plan.addEventListener('click',event=>{const target=event.target.closest?.('[data-context-id]');if(target){elementWahl(target.getAttribute('data-context-id'));return;}const p=plan.createSVGPoint();p.x=event.clientX;p.y=event.clientY;const pos=p.matrixTransform(plan.getScreenCTM().inverse());$('umgebung-x').value=Math.round(pos.x*10)/10;$('umgebung-y').value=Math.round(pos.y*10)/10;status('Position gewählt. Element hinzufügen oder ändern.');});
 $('umgebung-element').onclick=()=>{try{const basis=gebaeudeLesen(),o={id:auswahl??'u-'+kern.uid()};for(const [k,id] of Object.entries(felder))o[k]=k==='art'?$(id).value:$(id).valueAsNumber;const umgebung=auswahl?basis.umgebung.map(x=>x.id===auswahl?o:x):[...basis.umgebung,o],neu=pruefeGebaeudeUmgebung({...basis,umgebung});merken();entwurf=neu;auswahl=o.id;aktualisiere();status('Element im Entwurf übernommen.');}catch(e){status(e.message);}};
 $('umgebung-loeschen').onclick=()=>{if(!auswahl)return;merken();entwurf={...entwurf,umgebung:entwurf.umgebung.filter(o=>o.id!==auswahl)};auswahl=null;aktualisiere();status('Element aus Entwurf entfernt.');};
 $('umgebung-undo').onclick=()=>{if(!verlauf.length)return;entwurf=verlauf.pop();aktualisiere();status('Letzten Entwurfsschritt rückgängig gemacht.');};
 $('umgebung-speichern').onclick=()=>{try{const neu=gebaeudeLesen();speichern(neu);dialog.close();}catch(e){status(e.message);}};
 function cancel(){abbrechen?.();dialog.close();} $('umgebung-abbrechen').onclick=cancel;dialog.addEventListener('cancel',e=>{e.preventDefault();cancel();});
 return {oeffnen({typ,vorhanden,projekt,uebernehmen,verwerfen}){modell=projekt;entwurf=vorhanden?pruefeGebaeudeUmgebung(vorhanden):gebaeudeVorlage(typ);if(entwurf.typ!==typ){entwurf={...gebaeudeVorlage(typ),umgebung:entwurf.umgebung};}entwurf.geschossHoehe=Math.max(entwurf.geschossHoehe,Math.max(...modell.rooms.map(r=>r.h))+.12);auswahl=null;verlauf=[];speichern=uebernehmen;abbrechen=verwerfen;aktualisiere();status('Schematischer Entwurf; nichts gespeichert.');dialog.showModal();}};
}
