/* Nominal thickness presets reuse existing wall-group definitions and physical
 * membership. The 0-U group explicitly represents a missing usable template. */
const WanddickenVorgaben=(()=>{
 const kategorien={inside:'Innenwand',outside:'Außenwand',neighbor:'Nachbar / Referenz'},prefix='wg-standard-dicke-',offenId=prefix+'offen';
 const kopie=x=>JSON.parse(JSON.stringify(x)),nennmassToleranzMm=1,eps=1e-8;
 const id=(kind,mm)=>prefix+kind+'-'+mm;
 const istVorlage=gruppe=>typeof gruppe==='string'&&/^wg-standard-dicke-(?:offen|(?:inside|outside|neighbor)-[0-9]+)$/.test(gruppe);
 function pruefe(roh,core){
  if(!Array.isArray(roh)||roh.length>40)throw Error('Maximal 40 Wanddicken-Vorlagen.');const gesehen=new Set();
  return roh.map(v=>{
   if(!v||!Object.hasOwn(kategorien,v.kind)||!Number.isInteger(v.mm)||v.mm<10||v.mm>3000)throw Error('Wandart und Wanddicke (1–300 cm) angeben.');
   const schluessel=id(v.kind,v.mm);if(gesehen.has(schluessel))throw Error('Wanddicken-Vorlage doppelt.');gesehen.add(schluessel);
   if(Object.hasOwn(v,'material')){
    const material=v.material,u=core.wanddickenMaterialU(v.kind,v.mm,material);
    return {kind:v.kind,mm:v.mm,u,material:{name:material.name,lambda:material.lambda,provenance:material.provenance}};
   }
   if(!Number.isFinite(v.u)||v.u<=0||v.u>20)throw Error('U-Wert größer 0 angeben (max. 20 W/m²K).');
   return {kind:v.kind,mm:v.mm,u:v.u};
  });
 }
 function vorlagen(modell){return (modell.wallGroups??[]).flatMap(g=>{const m=/^wg-standard-dicke-(inside|outside|neighbor)-([0-9]+)$/.exec(g.id);return m?[{kind:m[1],mm:Number(m[2]),u:g.u,...(g.material?{material:kopie(g.material)}:{})}]:[];}).sort((a,b)=>a.kind.localeCompare(b.kind)||a.mm-b.mm);}
 function gruppen(rows){return [{id:offenId,name:'Wanddicke: U-Wert offen',u:0},...rows.map(v=>({id:id(v.kind,v.mm),name:kategorien[v.kind]+' · '+v.mm+' mm',u:v.u,...(v.material?{material:v.material}:{})}))];}
 const materialGleich=(a,b)=>!a&&!b||!!a&&!!b&&['name','lambda','provenance'].every(k=>a[k]===b[k]);
 function herkunftText(material){return material?' · '+material.name+' / λ '+material.lambda+' · '+(material.provenance==='estimated'?'geschätzt':'Material und λ bestätigt'):'';}
 function vorschau(modell,roh,core,{bestand=false}={}){
  const rows=pruefe(roh,core),treffer=[],geschuetzt=[],gesehen=new Set(),definitionen=new Map(gruppen(rows).map(g=>[g.id,g])),altgruppen=new Map((modell.wallGroups??[]).map(g=>[g.id,g])),kontext=core.berechnungsKontext(modell);
  for(const raum of modell.rooms)for(const wand of kontext.geometrie(raum).walls){
   if(core.isSpecial(raum)||gesehen.has(raum.id+'|'+wand.id))continue;
   const faces=core.wallGroupFaces(modell,[{r:raum,w:wand}],kontext);for(const a of faces)gesehen.add(a.r.id+'|'+a.w.id);
   const base={raum:raum.id,wand:wand.id,seiten:faces.map(a=>[a.r.id,a.w.id])},props=faces.map(a=>a.r.walls?.[a.w.id]);
   const sperre=faces.some(a=>a.r.review?.thermal===true||core.isSpecial(a.r));
   if(sperre){geschuetzt.push({...base,grund:'Wärmedaten gesperrt oder Referenzraum'});continue;}
   const eigentuemer=props.some(p=>{if(!p)return false;if(p.uConstruction||p.patches?.length||p.uThicknessLinked||p.uMaterialGroup||p.uProvenance)return true;if(p.wallGroup){if(istVorlage(p.wallGroup))return false;return !(bestand&&Object.values(core.standardWallGroupIds).includes(p.wallGroup));}return !bestand&&Number.isFinite(p.u)&&p.u>0;});
   if(eigentuemer){geschuetzt.push({...base,grund:'Individuelle U-Werte, Materialien oder Gruppen geschützt'});continue;}
   const arten=faces.map(a=>core.wandGrenzVorschlag(modell,a.r,a.w,kontext)),kind=arten[0].kind,dicken=props.map(p=>p?.thickness).filter(Number.isFinite).map(d=>d*1000),mm=dicken.length?Math.round(dicken[0]*1e6)/1e6:null;
   // A nominated template must fit every recorded face, not just the first.
   // An ambiguous nearby template never silently wins, even with an exact match.
   const eindeutigeDicke=mm!==null&&Math.max(...dicken)-Math.min(...dicken)<=nennmassToleranzMm+eps,eindeutigeArt=kind!=='review'&&arten.every(a=>a.kind===kind);
   const moeglich=eindeutigeArt&&eindeutigeDicke?rows.filter(v=>v.kind===kind&&dicken.every(d=>Math.abs(d-v.mm)<=nennmassToleranzMm+eps)):[];
   const nennmass=moeglich.length===1?moeglich[0].mm:null,gruppe=nennmass!==null?definitionen.get(id(kind,nennmass)):definitionen.get(offenId);
   const grund=gruppe.u>0?(dicken.every(d=>Math.abs(d-nennmass)<=eps)?'Passende Wanddicken-Vorlage':'Nennmaß '+nennmass+' mm (±1 mm); tatsächliche Wanddicke unverändert'):!eindeutigeArt?'Wandgrenze / Kontakt prüfen':!eindeutigeDicke?'Wanddicke fehlt oder widerspricht':moeglich.length>1?'Mehrere passende Nennmaße: Vorlage eindeutig festlegen':'Keine passende Vorlage innerhalb ±1 mm';
   treffer.push({...base,kind,mm,dickeEindeutig:eindeutigeDicke&&eindeutigeArt,u:gruppe.u,gruppe:gruppe.id,grund:grund+herkunftText(gruppe.material),...(gruppe.material?{material:gruppe.material}:{}),...(nennmass!==null?{nennmass}:{})});
  }
  // Removing or changing a template used by a protected face cannot silently rewrite it.
  const blockiert=[];for(const item of geschuetzt)for(const [rid,wid] of item.seiten){const p=modell.rooms.find(r=>r.id===rid)?.walls?.[wid];if(!istVorlage(p?.wallGroup))continue;const alt=altgruppen.get(p.wallGroup),neu=definitionen.get(p.wallGroup);if(!alt||!neu||(alt.u!==neu.u||!materialGleich(alt.material,neu.material)))blockiert.push({...item,grund:'Vorlage enthält gesperrte / geschützte Wandwerte; zuerst ausdrücklich prüfen.'});}
  return {treffer,geschuetzt,blockiert,rows};
 }
 // Suggest only recorded dimensions; no fictitious material or U-value.
 function erfasseWanddicken(modell,core,roh=[]){
  const plan=vorschau(modell,roh,core,{bestand:true}),vorschlaege=new Map();
  for(const x of plan.treffer){
   if(x.u>0||!Object.hasOwn(kategorien,x.kind)||!Number.isFinite(x.mm)||!x.dickeEindeutig)continue;
   const mm=Math.round(x.mm);if(mm<10||mm>3000||Math.abs(x.mm-mm)>1e-8||roh.some(v=>v.kind===x.kind&&Math.abs(v.mm-mm)<=nennmassToleranzMm))continue;
   const key=id(x.kind,mm),v=vorschlaege.get(key)??{kind:x.kind,mm,anzahl:0};v.anzahl++;vorschlaege.set(key,v);
  }
  return [...vorschlaege.values()].sort((a,b)=>a.kind.localeCompare(b.kind)||a.mm-b.mm);
 }
 function materialisieren(modell,plan,core){for(const x of plan.treffer){const r=modell.rooms.find(a=>a.id===x.raum),w=core.geometry(r).walls.find(a=>a.id===x.wand);const gleich=x.seiten.every(([rid,wid])=>{const p=modell.rooms.find(r=>r.id===rid)?.walls?.[wid];return p?.wallGroup===x.gruppe&&p.u===x.u;});if(!gleich)core.assignWallGroup(modell,r,w,x.gruppe);}}
 function anwenden(modell,roh,core,optionen={}){const kandidat=kopie(modell),plan=vorschau(kandidat,roh,core,optionen);if(plan.blockiert.length)throw Error(plan.blockiert[0].grund);const neu=[...(kandidat.wallGroups??[]).filter(g=>!istVorlage(g.id)),...gruppen(plan.rows)];if(neu.length>50)throw Error('Maximal 50 Wandgruppen insgesamt.');kandidat.wallGroups=neu;materialisieren(kandidat,plan,core);core.upgradeProjectVersion(kandidat);core.assertWallGroups(kandidat);core.assertRoomReviewLocks(kandidat,modell);core.assertGeometryLock(kandidat,modell);Object.assign(modell,kandidat);return plan;}
 function grenzen(modell){return JSON.stringify(modell.rooms.map(r=>[r.id,Object.entries(r.walls??{}).map(([id,p])=>[id,p.boundary??'outside'])]))}
 function nachGeometrie(modell,vorher,core){if(!core.wanddickenAktiv(modell)||core.geometrySignature(modell)===core.geometrySignature(vorher)&&grenzen(modell)===grenzen(vorher))return;const plan=vorschau(modell,vorlagen(modell),core);materialisieren(modell,plan,core);}
 return {vorlagen,vorschau,anwenden,nachGeometrie,istVorlage,erfasseWanddicken};
})();
