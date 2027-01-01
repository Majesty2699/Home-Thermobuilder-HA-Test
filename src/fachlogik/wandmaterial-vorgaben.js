/* Fachlogik: materialbasierte Wandvorgaben ohne Geometrieänderung. */
const WandmaterialVorgaben=(()=>{
 const kategorien=['inside','outside','neighbor'];const kopie=wert=>JSON.parse(JSON.stringify(wert));
 // Read-only, per-preview context: each room geometry and wall contact
 // is resolved at most once. Never retain it across model changes.
 function vorschauKontext(modell,core){const kontext=core.berechnungsKontext(modell),arten=new Map();const art=(r,w)=>{const key=r.id+'|'+w.id;if(!arten.has(key))arten.set(key,core.wandGrenzVorschlag(modell,r,w,kontext));return arten.get(key);};return {kontext,art};}
 function pruefeEingabe(vorgabe){if(!vorgabe||typeof vorgabe.name!=='string'||!vorgabe.name.trim()||vorgabe.name.length>80||!Number.isFinite(vorgabe.lambda)||vorgabe.lambda<.001||vorgabe.lambda>500||!['derived','estimated'].includes(vorgabe.provenance))throw Error('Materialname, Wärmeleitfähigkeit und Herkunft angeben.');return {name:vorgabe.name.trim(),lambda:vorgabe.lambda,provenance:vorgabe.provenance};}
 function wandKandidat(modell,r,w,vorgabe,core,materialien,{global=true,ersetzen=false,lesekontext=vorschauKontext(modell,core)}={}){
  const {kontext,art}=lesekontext,vorschlag=art(r,w),kind=vorschlag.kind,faces=core.wallGroupFaces(modell,[{r,w}],kontext),ids=faces.map(a=>[a.r.id,a.w.id]),abweichung=faces.map(a=>art(a.r,a.w)).find(p=>p.kind!==kind);
  if(kind==='review'||abweichung)return {grund:vorschlag.reason??abweichung?.reason??'Gemischte oder unklare Grenze',ids};
  if(faces.some(a=>a.r.review?.thermal===true))return {grund:'Wärmedatensperre',ids};
  if(!global&&faces.some(a=>!!a.r.walls?.[a.w.id]?.wallGroup))return {grund:'Wandgruppe zuerst ausdrücklich lösen',ids};
  if(faces.some(a=>a.r.walls?.[a.w.id]?.patches?.length))return {grund:'Thermische Teilflächen vorhanden',ids};
  const staerken=faces.map(a=>core.wallProps(modell,a.r,a.w,kontext).thickness),dicke=staerken[0];if(!Number.isFinite(dicke)||dicke<=0||staerken.some(v=>!Number.isFinite(v)||Math.abs(v-dicke)>.0005))return {grund:'Wanddicke prüfen',ids};
  const gemessen=faces.every(a=>Number.isFinite(a.r.walls?.[a.w.id]?.thickness));
  if(global&&faces.some(a=>{const p=a.r.walls?.[a.w.id];if(p?.uMaterialGroup===kind&&p.uThicknessLinked===true)return false;return !!p?.wallGroup||!!p?.uConstruction||!!p?.uProvenance||(!ersetzen&&Number.isFinite(p?.u)&&p.u>0);}))return {grund:'Individuelle U-Werte / Gruppen geschützt',ids};
  const filme=core.wandUebergangswiderstaende(kind),record=materialien.fromLayers('wall',[{name:vorgabe.name,cm:dicke*100,lambda:vorgabe.lambda}],...filme),provenance=gemessen?vorgabe.provenance:'estimated';return {kind,ids,record,provenance,dicke};
 }
 function vorschau(modell,kategorie,vorgabe,core,materialien,ersetzen=false){if(!kategorien.includes(kategorie))throw Error('Unbekannte Wandart');vorgabe=pruefeEingabe(vorgabe);const seen=new Set(),treffer=[],ausgelassen=[],lesekontext=vorschauKontext(modell,core);for(const raum of modell.rooms){if(core.isSpecial(raum))continue;for(const wand of lesekontext.kontext.geometrie(raum).walls){const key=raum.id+'|'+wand.id;if(seen.has(key))continue;const art=lesekontext.art(raum,wand).kind;if(art!==kategorie&&art!=='review')continue;const kandidat=wandKandidat(modell,raum,wand,vorgabe,core,materialien,{global:true,ersetzen,lesekontext});for(const [r,w] of kandidat.ids)seen.add(r+'|'+w);const daten={room:raum.id,wall:wand.id,...kandidat};(daten.grund?ausgelassen:treffer).push(daten);}}return {treffer,ausgelassen};}
 function anwenden(modell,kategorie,vorgabe,core,materialien,ersetzen=false){const kandidat=kopie(modell),vor=core.geometrySignature?.(modell),plan=vorschau(kandidat,kategorie,vorgabe,core,materialien,ersetzen);kandidat.wallMaterialDefaults??={};kandidat.wallMaterialDefaults[kategorie]=pruefeEingabe(vorgabe);for(const item of plan.treffer)materialAnwenden(kandidat,item,core,materialien,kategorie);core.upgradeProjectVersion(kandidat);core.assertWallGroups(kandidat);core.assertRoomReviewLocks(kandidat,modell);core.assertGeometryLock(kandidat,modell);if(vor!==undefined&&vor!==core.geometrySignature?.(kandidat))throw Error('Geometrieänderung nicht erlaubt');Object.assign(modell,kandidat);return plan;}
 function materialAnwenden(modell,item,core,materialien,gruppe){const [rid,wid]=item.ids[0],r=modell.rooms.find(a=>a.id===rid),w=core.geometry(r).walls.find(a=>a.id===wid);materialien.apply({model:modell,r,w,kind:'wall'},item.record,core);for(const [raum,wand] of item.ids){const p=modell.rooms.find(a=>a.id===raum).walls[wand];p.uProvenance=item.provenance;p.uThicknessLinked=true;if(gruppe)p.uMaterialGroup=gruppe;else delete p.uMaterialGroup;}}
 function einzelVorschau(modell,r,w,vorgabe,core,materialien){return wandKandidat(modell,r,w,pruefeEingabe(vorgabe),core,materialien,{global:false,ersetzen:true});}
 function einzelwand(modell,r,w,vorgabe,core,materialien){const item=einzelVorschau(modell,r,w,vorgabe,core,materialien);if(item.grund)throw Error(item.grund);materialAnwenden(modell,item,core,materialien,null);return item;}
 // No new wall relationship: review each existing physical wall exactly once.
 const herkunftsarten=['confirmed','manufacturer','measured'];
 function herkunftsVorschau(modell,core,einzel=null){
  const k=core.berechnungsKontext(modell),gesehen=new Set(),treffer=[],ausgelassen=[];
  for(const r of einzel?[einzel.r]:modell.rooms)for(const w of einzel?[einzel.w]:k.geometrie(r).walls){
   const schluessel=JSON.stringify([r.id,w.id]);if(gesehen.has(schluessel)||core.isSpecial(r))continue;
   const seiten=core.wallGroupFaces(modell,[{r,w}],k),ids=seiten.map(a=>[a.r.id,a.w.id]),props=seiten.map(a=>a.r.walls?.[a.w.id]);
   for(const id of ids)gesehen.add(JSON.stringify(id));
   // Only existing, positive unclassified free values are review candidates.
   if(!props.some(p=>Number.isFinite(p?.u)&&p.u>0&&!p.uProvenance&&!p.wallGroup&&!p.uConstruction))continue;
   const u=props[0]?.u,arten=seiten.map(a=>core.wandGrenzVorschlag(modell,a.r,a.w,k)),kind=arten[0].kind;
   const grund=seiten.some(a=>a.r.review?.thermal===true||core.isSpecial(a.r))?'Wärmedaten gesperrt oder Referenzraum':
    kind==='review'||arten.some(a=>a.kind!==kind)?'Wandgrenze / Kontakt prüfen':
    props.some(p=>!Number.isFinite(p?.u)||p.u<=0||Math.abs(p.u-u)>1e-8)?'Gemeinsame Wand hat fehlende oder abweichende U-Werte':
    props.some(p=>p.uProvenance||p.wallGroup!==undefined||p.uConstruction!==undefined||p.patches?.length||p.uThicknessLinked!==undefined||p.uMaterialGroup!==undefined)?'Vorhandene Herkunft, Konstruktion, Teilfläche oder Gruppe geschützt':null;
   const item={id:JSON.stringify(ids.slice().sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))),ids,u,kind};
   (grund?ausgelassen:treffer).push(grund?{...item,grund}:item);
  }
  return {treffer,ausgelassen};
 }
 function herkunftAnwenden(modell,auswahl,core){
  const kandidat=kopie(modell),plan=herkunftsVorschau(kandidat,core),treffer=new Map(plan.treffer.map(x=>[x.id,x])),gesehen=new Set();
  if(!Array.isArray(auswahl)||!auswahl.length)throw Error('Mindestens eine Wand zur Herkunftsprüfung auswählen.');
  for(const item of auswahl){
   const wand=treffer.get(item.id);if(!wand||gesehen.has(item.id)||!herkunftsarten.includes(item.provenance))throw Error('Wand-Herkunft nicht mehr prüfbar; Vorschau erneuern.');
   gesehen.add(item.id);for(const [rid,wid] of wand.ids)kandidat.rooms.find(r=>r.id===rid).walls[wid].uProvenance=item.provenance;
  }
  core.upgradeProjectVersion(kandidat);core.assertWallGroups(kandidat);core.assertRoomReviewLocks(kandidat,modell);core.assertGeometryLock(kandidat,modell);
  if(core.geometrySignature(kandidat)!==core.geometrySignature(modell))throw Error('Geometrieänderung nicht erlaubt.');
  Object.assign(modell,kandidat);
 }
 return {pruefeEingabe,vorschau,anwenden,einzelVorschau,einzelwand,herkunftsVorschau,herkunftAnwenden};
})();
