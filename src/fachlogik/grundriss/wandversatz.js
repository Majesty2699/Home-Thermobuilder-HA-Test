/* A deliberate recess/projection, not the existing linked-wall translation.
 * Inputs in metres, relative to the selected wall's physical start.
 * Only the selected room changes; newly created side walls require thermal review.
 */
function wandversatzVorschau(core,modell,raumId,wandId,{anfang,ende,tiefe,anschlussStaerke}){
 const nein=reason=>({ok:false,reason}),original=modell.rooms.find(r=>r.id===raumId),wand=original&&core.geometry(original).walls.find(w=>w.id===wandId);
 if(!wand||core.isSpecial(original))return nein('Eine gewöhnliche Raumwand auswählen.');
 if(modell.version<12)return nein('Versatz benötigt das dreistufige Prüfverfahren (Projektformat 12).');
 if(modell.geometryLocked||original.review?.geometry)return nein('Raumgeometrie zuerst ausdrücklich entsperren.');
 if(![anfang,ende,tiefe,anschlussStaerke].every(Number.isFinite)||anfang<0||ende>wand.len+1e-8||anfang>0&&anfang<.01||wand.len-ende>1e-8&&wand.len-ende<.01||ende-anfang<.02||Math.abs(tiefe)<.01||Math.abs(tiefe)>5||anschlussStaerke<.01||anschlussStaerke>3)return nein('Teilbereich innerhalb der Wand (Reststücke mindestens 1 cm), Breite mindestens 2 cm; Versatz 1 cm bis 5 m, Anschlussstärke 1–300 cm.');
 if(core.wallContacts(modell,original,wand).length)return nein('Gemeinsame Wand: Kontakt zuerst fachlich trennen. Gegenräume werden nicht automatisch verändert.');
 const eigenschaft=original.walls[wand.id];
 if(eigenschaft?.patches?.length||Object.keys(eigenschaft?.constraints??{}).length)return nein('Teilflächen oder gesperrte Wandmaße zuerst prüfen.');
 if((modell.geometryImportIssues??[]).some(issue=>issue.room===raumId&&(issue.wall||issue.component)))return nein('Wand-/Objektbezogene Importprüfung vor Konturänderung abschließen.');
 const kandidat=JSON.parse(JSON.stringify(modell)),raum=kandidat.rooms.find(r=>r.id===raumId),gleich=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-7;
 const peilen=(w,a,b)=>gleich(w.a,a)&&gleich(w.b,b)||gleich(w.a,b)&&gleich(w.b,a);
 try{
  if(!raum.points){
   const umwandlung=core.polygonize(kandidat,raum);if(!umwandlung.ok)return umwandlung;
   const bestaetigt=new Map(kandidat.components.filter(c=>c.room===raumId).map(c=>[c.id,c.confirmed]));
   core.applyGeometry(kandidat,umwandlung);for(const c of kandidat.components)if(bestaetigt.has(c.id))c.confirmed=bestaetigt.get(c.id);
  }
  const altGeo=core.geometry(raum),alt=altGeo.walls.find(w=>peilen(w,wand.a,wand.b));
  if(!alt)return nein('Wand nach Konturumwandlung nicht eindeutig.');
  const a=core.position(alt,anfang),b=core.position(alt,ende),normale=core.normal(alt),versetzen=p=>p.map((x,i)=>core.round(x+normale[i]*tiefe,9)),aNeu=versetzen(a),bNeu=versetzen(b);
  const einfuegen=[...(anfang>0?[a]:[]),aNeu,bNeu,...(ende<alt.len-1e-8?[b]:[])];if(!gleich(raum.points[alt.vertex],alt.a))einfuegen.reverse();
  const punkte=raum.points.map(p=>[...p]);punkte.splice(alt.vertex+1,0,...einfuegen);
  if(!core.validPoints(punkte))return nein('Versatz kreuzt eine Raumwand oder erzeugt eine ungültige Kontur.');
  const neu={...raum,points:punkte},neuGeo=core.geometry(neu);
  const konflikt=kandidat.rooms.find(r=>r.id!==raumId&&core.roomsOverlap(neu,r));
  if(konflikt)return nein('Versatz kollidiert mit '+konflikt.name+'. Dieser Raum bleibt unverändert.');
  if(!core.roomPlacementValid(kandidat,neu))return nein('Versatz kollidiert mit einem Außenbereich.');
  const teile=[...(anfang>0?[{start:0,end:anfang,a:alt.a,b:a,verschoben:false}]:[]),{start:anfang,end:ende,a:aNeu,b:bNeu,verschoben:true},...(ende<alt.len-1e-8?[{start:ende,end:alt.len,a:b,b:alt.b,verschoben:false}]:[])],versetzterTeil=teile.find(t=>t.verschoben);
  for(const teil of teile){teil.wand=neuGeo.walls.find(w=>peilen(w,teil.a,teil.b));if(!teil.wand)return nein('Versetzte Wand nicht eindeutig.');}
  const anschluesse=[neuGeo.walls.find(w=>peilen(w,a,aNeu)),neuGeo.walls.find(w=>peilen(w,bNeu,b))];if(anschluesse.some(w=>!w))return nein('Seitliche Anschlusswand nicht eindeutig.');
  const neueWerte={},zuordnung=new Map();
  for(const old of altGeo.walls){
   if(old.id===alt.id)continue;
   const ziel=neuGeo.walls.find(w=>peilen(w,old.a,old.b));if(!ziel)return nein('Eine unbeteiligte Wand würde verändert.');
   zuordnung.set(old.id,ziel);if(raum.walls[old.id])neueWerte[ziel.id]=raum.walls[old.id];
  }
  for(const teil of teile)if(raum.walls[alt.id])neueWerte[teil.wand.id]=JSON.parse(JSON.stringify(raum.walls[alt.id]));
  // Boundary and U-value are not inferred from the original door wall. Unknown
  // is a regular unresolved boundary string: the v12 release check blocks it.
  for(const anschluss of anschluesse)neueWerte[anschluss.id]={thickness:anschlussStaerke,u:0,boundary:'unbekannt',neighborT:20};
  raum.points=punkte;delete raum.rects;raum.walls=neueWerte;raum.confirmed=false;
  const verschobeneObjekte=[];
  for(const c of kandidat.components.filter(c=>c.room===raumId)){
   if(c.wall!==alt.id){const ziel=zuordnung.get(c.wall);if(!ziel)return nein('Bauteilzuordnung fehlt.');c.wall=ziel.id;continue;}
   const teil=teile.find(t=>c.offset>=t.start-1e-7&&c.offset+c.width<=t.end+1e-7);
   if(!teil)return nein('Ein Bauteil überspannt eine neue Wandecke. Abstand oder Bereich korrigieren.');
   c.wall=teil.wand.id;c.offset=core.round(Math.max(0,c.offset-teil.start),9);
   if(teil.verschoben){c.confirmed=false;verschobeneObjekte.push(c.id);}
  }
  // Check world endpoints, including conversion of an older rectangular room.
  // Local reindexing must not silently round a measured opening.
  for(const c of kandidat.components.filter(c=>c.room===raumId)){
   const vorher=modell.components.find(x=>x.id===c.id),vorWand=core.geometry(original).walls.find(w=>w.id===vorher.wall),nachWand=neuGeo.walls.find(w=>w.id===c.wall);
   if(!vorWand||!nachWand)return nein('Bauteilposition nicht eindeutig.');
   const soll=p=>verschobeneObjekte.includes(c.id)?versetzen(p):p;
   if(!gleich(soll(core.position(vorWand,vorher.offset)),core.position(nachWand,c.offset))||!gleich(soll(core.position(vorWand,vorher.offset+vorher.width)),core.position(nachWand,c.offset+c.width)))return nein('Gemessene Bauteilkoordinaten würden sich ungewollt verändern.');
  }
  // Reject both symbolic/physical new contacts and actual intrusion of any
  // changed wall's band into another room, even if the clear polygons do not overlap.
  const geaendert=[versetzterTeil.wand,...anschluesse];
  for(const w of geaendert){
   const kontakt=core.wallContacts(kandidat,raum,w)[0];if(kontakt)return nein('Versatz erzeugt eine gemeinsame Wand mit '+kontakt.r.name+'. Anschlüsse zuerst prüfen.');
   const wandband=(r,wand)=>{const t=core.wallProps(kandidat,r,wand).thickness,n=core.normal(wand);return {points:[wand.a,wand.b,wand.b.map((x,i)=>x+t*n[i]),wand.a.map((x,i)=>x+t*n[i])]};},band=wandband(raum,w);
   const treff=kandidat.rooms.find(r=>r.id!==raumId&&core.roomsOverlap(band,r));if(treff)return nein('Wandstärke kollidiert mit '+treff.name+'.');
   const andereWand=kandidat.rooms.find(r=>r.id!==raumId&&core.geometry(r).walls.some(wand=>core.roomsOverlap(band,wandband(r,wand))));if(andereWand)return nein('Neue Wandstärke überschneidet eine Wand von '+andereWand.name+'.');
   if((kandidat.outdoorAreas??[]).some(f=>core.roomsOverlap(band,{points:f.points})))return nein('Neue Wandstärke kollidiert mit einem Außenbereich.');
  }
  for(const old of altGeo.walls.filter(w=>w.id!==alt.id)){
   const ziel=zuordnung.get(old.id),sign=(m,r,w)=>JSON.stringify(core.wallContacts(m,r,w).map(c=>[c.r.id,c.w.id,c.lo,c.hi,c.gap,c.thicknessConflict]));
   // Rectangle conversion may change own IDs, but never the opposite IDs or contact span.
   const originalWand=core.geometry(original).walls.find(w=>peilen(w,old.a,old.b));
   if(!originalWand||sign(modell,original,originalWand)!==sign(kandidat,raum,ziel))return nein('Eine bestehende Nachbarverbindung würde verändert.');
  }
  core.assertGeometryLock(kandidat,modell);core.assertRoomReviewLocks(kandidat,modell);core.assertConstraints(kandidat);core.assertWallGroups(kandidat);core.assertThermalAreas(kandidat);core.assertThermalAreaEdits(kandidat,modell);core.assertGroupMetadata(kandidat);core.assertJunctionEdits(kandidat,modell);core.assertRadiatorEdits(kandidat,modell);core.validiereAussenbereiche(kandidat);
  return {ok:true,kandidat,wandId:versetzterTeil.wand.id,anschluesse:anschluesse.map(w=>w.id),verschobeneObjekte,vorArea:core.geometry(original).area,nachArea:neuGeo.area,tiefe};
 }catch(fehler){return nein(fehler.message);}
}
