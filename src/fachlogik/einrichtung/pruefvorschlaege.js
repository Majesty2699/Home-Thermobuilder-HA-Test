/* Deterministic suggestions from explicit project inputs; never invent a sensor,
 * thermal coefficient, radiator type or measurement. Preview is read-only. */
const PruefVorschlaege=(()=>{
 function erzeuge(core,modell,bewertung,wandvorgaben=null,fenstervorgaben=null){
  const ausgabe=new Map(),bauteile=new Map(modell.components.map(c=>[c.id,c])),raeume=new Map(modell.rooms.map(r=>[r.id,r]));
  const offen=raum=>raum&&!core.isSpecial(raum)&&raum.review?.thermal!==true;
  const add=v=>ausgabe.set(v.schluessel,v);
  let wandplan=null;
  for(const p of bewertung.raumPruefungen??[]){
   for(const problem of p.freigabe.issues){
    const c=bauteile.get(problem.id),raum=c?raeume.get(c.room):p.raum;
    if(!offen(raum))continue;
    if(problem.code==='radiator-nominal-unconfirmed'&&c?.type==='radiator'){
     let typ=c.radiatorKind==='21'?'21S':c.radiatorKind,vergleich=[];
     if(typ==='bath'){
      vergleich=modell.components.filter(a=>a.id!==c.id&&a.type==='radiator'&&a.radiatorKind==='bath'&&a.width===c.width&&a.height===c.height&&a.radiatorNominalConfirmed===true&&core.heizkoerperReferenzPasst(a)&&a.badheizkoerperReferenz?.type);
      const reihen=[...new Set(vergleich.map(a=>a.badheizkoerperReferenz.type))];typ=c.badheizkoerperReferenz?.type??(reihen.length===1?reihen[0]:null);
     }
     if(!typ||typ==='custom')typ=c.radiatorReference?.type??null;
     if(!typ)continue;
     try{
      const ref=core.radiatorReference(c,typ);
      const andere=modell.components.filter(a=>a.id!==c.id&&a.type==='radiator'&&a.width===c.width&&a.height===c.height&&a.radiatorNominalConfirmed===true&&core.heizkoerperReferenzPasst(a)&&(a.radiatorReference??a.badheizkoerperReferenz)?.type===typ&&Math.abs(a.qn-ref.qn)<1e-8&&Math.abs(a.n-ref.n)<1e-8);
      const quelle='Purmo-Herstellerreferenz '+(ref.label??typ),bezug=[...new Set(andere.map(a=>raeume.get(a.room)?.name).filter(Boolean))].sort();
      add({schluessel:'radiator:'+c.id,art:'radiator',raumId:raum.id,zielId:c.id,typ,qn:ref.qn,n:ref.n,hoehe:c.height,breite:c.width,quelle,text:'QN '+core.fmt(ref.qn,1)+' W, n '+core.fmt(ref.n,4)+' für '+core.fmt(c.height*1000,0)+' × '+core.fmt(c.width*1000,0)+' mm. '+quelle+(bezug.length?' · übereinstimmende bestätigte Referenzen in '+bezug.join(', '):'')+'. Nur übernehmen, wenn diese Referenz zum vorhandenen Heizkörper passt.'});
     }catch{}
    }
    if(['wall-u-missing','shared-wall-u-missing','wall-thickness-template-conflict'].includes(problem.code)&&wandvorgaben){
     try{
      if(wandplan===null)wandplan=wandvorgaben.vorschau(modell,wandvorgaben.vorlagen(modell),core);
      const x=wandplan.treffer.find(a=>a.u>0&&a.seiten.some(([rid,wid])=>rid===p.raum.id&&wid===problem.id));
      if(x&&x.seiten.every(([rid])=>offen(raeume.get(rid))))add({schluessel:'wand:'+x.raum+':'+x.wand,art:'wand',raumId:x.raum,zielId:x.wand,gruppe:x.gruppe,u:x.u,seiten:x.seiten,...(x.material?{material:x.material}:{}),text:'Globale Wanddicken-Vorlage · '+(x.nennmass??x.mm)+' mm · U '+core.fmt(x.u,3)+' W/(m²K)'+(x.material?' · '+x.material.name+' / λ '+core.fmt(x.material.lambda,3)+' ('+(x.material.provenance==='estimated'?'geschätzt':'belegt')+')':'')+'. Betroffene Räume: '+[...new Set(x.seiten.map(([rid])=>raeume.get(rid)?.name))].join(', ')+'. Material und Wandart vor Übernahme prüfen.'});
     }catch{}
    }
    if(problem.code==='opening-u-missing'&&c&&['window','balcony'].includes(c.type)&&fenstervorgaben&&modell.windowThermalDefaults&&core.fensterWertMethode(modell)!=='pauschal'){
     try{
      const werte=fenstervorgaben.validiere(modell.windowThermalDefaults),plan=fenstervorgaben.vorschau(modell,werte,core,{bauteilId:c.id});
      if(!plan.treffer.includes(c.id)||plan.offen.includes(c.id)||plan.pauschal.includes(c.id))continue;
      add({schluessel:'fenster:'+c.id,art:'fenster',raumId:raum.id,zielId:c.id,werte,text:'Globale Fenstervorgabe: Uf '+core.fmt(werte.uf,2)+' und Ug '+core.fmt(werte.ug,2)+' W/(m²K). Vorhandene individuelle Glasfeldwerte bleiben erhalten; Konstruktion prüfen.'});
     }catch{}
    }
   }
  }
  return [...ausgabe.values()];
 }
 function uebernehmen(core,modell,vorschlag,bewertung,wandvorgaben,fenstervorgaben){
  const aktuell=erzeuge(core,modell,bewertung,wandvorgaben,fenstervorgaben).find(v=>v.schluessel===vorschlag.schluessel);
  if(!aktuell||JSON.stringify(aktuell)!==JSON.stringify(vorschlag))throw Error('Vorschlag hat sich geändert. Bitte erneut prüfen.');
  if(aktuell.art==='radiator'){const c=modell.components.find(c=>c.id===aktuell.zielId);core.applyRadiatorReference(c,aktuell.typ);}
  else if(aktuell.art==='wand'){const r=modell.rooms.find(r=>r.id===aktuell.raumId),w=core.geometry(r).walls.find(w=>w.id===aktuell.zielId);core.assignWallGroup(modell,r,w,aktuell.gruppe);}
  else if(aktuell.art==='fenster')fenstervorgaben.anwenden(modell,aktuell.werte,core,{bauteilId:aktuell.zielId});
  else throw Error('Unbekannter Prüfungsvorschlag.');
 }
 return Object.freeze({erzeuge,uebernehmen});
})();
