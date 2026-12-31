/** Only observed, room-specific events at or before the displayed moment. */
export function raumEreignisse({raum,ereignisse,zeit,limit=4}){
 if(!raum||!Number.isFinite(zeit))return [];
 return (ereignisse??[]).filter(e=>e.room===raum&&Number.isFinite(e.at)&&e.at<=zeit).sort((a,b)=>b.at-a.at).slice(0,limit).map(e=>{
  const severity=String(e.severity??'info').toLowerCase();
  const stoerung=['error','critical','invalid','offline','red'].includes(severity),hinweis=['warning','warn','missing','yellow'].includes(severity);
  const geoeffnet=e.kontakt?.status==='valid'&&e.kontakt.open===true||!stoerung&&/\b(?:geöffnet|→ Offen)\b/i.test(e.label??'');
  return {id:e.id,at:e.at,label:e.label??'Meldung',symbol:stoerung?'!':geoeffnet?'↗':hinweis?'△':severity==='success'?'✓':'•',art:stoerung?'Störung':geoeffnet?'Öffnung':hinweis?'Hinweis':severity==='success'?'Wieder verfügbar':'Information'};
 });
}

/** Actual status in the selected snapshot; unbound/pending is never offline. */
export function raumAktuelleHinweise(modell,raumId,snapshot,limit=4){
 if(!snapshot?.live||!raumId)return [];
 const hinweise=[],add=(label,art,symbol)=>hinweise.push({label,art,symbol,at:null});
 const pruefen=(status,label)=>{
  if(status?.status==='invalid'&&status.pruefgrund==='verbindung')add(label+' · nicht verfügbar','Störung','!');
  else if(status?.status==='invalid'&&status.pruefgrund==='daten')add(label+' · Messwert prüfen','Hinweis','△');
 };
 for(const [rolle,name] of [['temps','Raumtemperatursensor'],['thermostats','Thermostat'],['targets','Sollwertsensor'],['humidity','Feuchtesensor']])pruefen(snapshot.live.status?.rooms?.[raumId]?.[rolle],name);
 for(const bauteil of modell?.components??[]){
  if(bauteil.room!==raumId||!['window','door','balcony'].includes(bauteil.type))continue;
  const status=snapshot.live.components?.[bauteil.id],name=bauteil.name||({window:'Fenster',door:'Tür',balcony:'Balkontür'}[bauteil.type]);
  if(!status)continue;
  const fluegel=(bauteil.panes??[]).filter(feld=>feld.leaf);
  if(fluegel.length&&status.leaves){
   for(const [index,feld] of fluegel.entries()){const zustand=status.leaves[feld.leaf.id],titel=name+' · Flügel '+(index+1);if(zustand?.status==='valid'&&zustand.open===true)add(titel+' geöffnet','Öffnung','↗');else pruefen(zustand,titel);}
  }else if(status.status==='valid'&&status.open===true)add(name+' geöffnet','Öffnung','↗');
  else pruefen(status,name);
 }
 // Device rows are supplied by the actual snapshot, not by unconfigured model objects.
 for(const geraet of snapshot.devices??[]){
  if(geraet.room!==raumId||!['unavailable','offline'].includes(String(geraet.state).toLowerCase()))continue;
  const label=geraet.label||'Gerät',text=label+' · nicht verfügbar';
  if(!hinweise.some(e=>e.label===text))add(text,'Störung','!');
 }
 return hinweise.sort((a,b)=>Number(b.art==='Störung')-Number(a.art==='Störung')).slice(0,limit);
}
