/* The room review view owns DOM only. Explicit commands cross the shared
 * modification boundary; it never implements its own persistence or locking. */
function erstelleRaumpruefungsAnsicht({document,core:Core,einrichtungsstand,modellLesen,raumLesen,normErgebnisLesen,aendern,ansichtSetzen,raumWaehlen,wandWaehlen,bauteilWaehlen,pruefpunktOeffnen,planungsangabenLesen,haSperre=()=>false,bewertungLesen=()=>null}){
 const $=id=>document.getElementById(id),{geometry,fmt,esc,sides}=Core;
 function render(){const model=modellLesen(),r=raumLesen(),root=$('inspector');if(!r||Core.isSpecial(r)||!root?.prepend||typeof document.createElement!=='function')return;
  const bewertung=bewertungLesen(),p=bewertung?.raumPruefungen.find(p=>p.raum.id===r.id),physikPruefung=p?.thermischePruefung??Core.roomThermalIssues(model,r),freigabe=p?.freigabe??Core.raumFreigabeStatus(model,r,physikPruefung),legacy=freigabe.legacy,geo=freigabe.geometry,objects=freigabe.objects===true,thermal=freigabe.thermal,issues=[...freigabe.issues],geometryIssues=!legacy&&p?p.geometrie:Core.roomGeometryIssues(model,r,legacy,physikPruefung,bewertung?.kontext),objectIssues=legacy?[]:p?.objekt??Core.roomObjectIssues(model,r,physikPruefung);for(const issue of objectIssues)if(!issues.some(x=>x.code===issue.code&&x.id===issue.id))issues.push(issue);
  const labels=einrichtungsstand.prueftexte;
  const issueTarget=id=>einrichtungsstand.pruefziel(model,Core,r,{code:'',id}).zielName;
  const row=document.createElement('section');row.className='rect';row.id='room-review';row.innerHTML='<b>Raumprüfung &amp; Sperren</b><p class="small">'+(geo?'🔒 Geometrie gesperrt':'Geometrie offen')+' · '+(legacy?'Altes Prüfverfahren':objects?'🔒 Objekte gesperrt':'Objekte offen')+' · '+(thermal?'🔒 Wärmedaten gesperrt':'Wärmedaten offen')+'</p><p class="small">Berechnung als Modellnäherung, kein geprüfter DIN-Nachweis. HA-Zuordnungen und Istwerte bleiben bearbeitbar. Jede Sperre schützt ihren eigenen Bereich. Die Raumheizlast bleibt bis zur vollständigen Freigabe aller Bereiche aus. Bei tatsächlich betroffenen gemeinsamen Wand- oder Bauteildaten kann eine weitere Prüfung nötig sein. Gesperrte Werte zuerst ausdrücklich entsperren und in HA speichern.</p><div class="inspector-actions"><button id="review-geometry">'+(geo?(legacy&&thermal?'Geometrie und Wärmesperre lösen':'Geometrie entsperren'):'Geometrie sperren')+'</button>'+(legacy?'<button id="review-migrate">Dreistufige Prüfung aktivieren</button>':'<button id="review-objects">'+(objects?'Objekte entsperren':'Objekte bestätigen &amp; sperren')+'</button>')+'<button id="review-thermal">'+(thermal?'Wärmedaten entsperren':'Wärmedaten bestätigen &amp; sperren')+'</button></div>'+(issues.length?'<details><summary>'+issues.length+' Prüfpunkte für Raumheizlast</summary><ul>'+issues.map(x=>'<li>'+esc(labels[x.code]??x.code)+' · '+'<button type="button" data-review-code="'+esc(x.code)+'" data-review-target="'+esc(x.id)+'">'+esc(issueTarget(x.id))+'</button>'+'</li>').join('')+'</ul></details>':'<p class="small">Thermische Eingaben vollständig auf interne Plausibilität geprüft.</p>');root.prepend(row);
  const scope=model.components.filter(c=>c.room===r.id),wallCount=geometry(r).walls.length,radiatorScope=scope.filter(c=>c.type==='radiator');
  if(!legacy&&thermal&&(!geo||!objects)){const hinweis=document.createElement('p');hinweis.className='small';hinweis.textContent='Wärmedaten bleiben gesperrt. Heizlast pausiert, bis Geometrie und Objekte wieder freigegeben sind.';row.append(hinweis);}
  const overview=document.createElement('dl');overview.className='layout-review-checks';
  const geomCount=geometryIssues.length,objectCount=objectIssues.length,thermoCount=issues.filter(i=>!geometryIssues.some(q=>q.code===i.code&&q.id===i.id)&&!objectIssues.some(q=>q.code===i.code&&q.id===i.id)).length,conflictCount=bewertung?bewertung.stand.pruefung.hinweise.filter(h=>h.schwere==='rot'&&h.raumId===r.id).length:issues.filter(x=>/conflict|invalid/.test(x.code)).length;
  overview.innerHTML='<dt>Raumkontur</dt><dd>'+(r.confirmed?'Bestätigt':'Offen')+'</dd><dt>Wände</dt><dd>'+wallCount+' Segmente</dd><dt>Objektpositionen und Maße</dt><dd>'+scope.filter(c=>c.confirmed).length+' / '+scope.length+' bestätigt</dd><dt>Heizkörper-Nenndaten</dt><dd>'+radiatorScope.filter(c=>c.radiatorNominalConfirmed).length+' / '+radiatorScope.length+' bestätigt</dd><dt>Offene Geometrie / Objekte / Thermo</dt><dd>'+geomCount+' / '+objectCount+' / '+thermoCount+'</dd><dt>Widersprüche</dt><dd>'+conflictCount+'</dd>';row.insertBefore(overview,row.querySelector('.inspector-actions'));
  const sammelpruefung=Core.raumObjektSammelpruefung(model,r);
  if(sammelpruefung.anzahl){const sammelbereich=document.createElement('div');sammelbereich.className='rect';const sperrtexte={'object-review-locked':'Gesperrte Objektpositionen oder Gegenraum zuerst prüfen','object-junction-conflict':'Trennwand im Öffnungsbereich','object-radiator-conflict':'Heizkörper kollidiert mit einer Wand','object-overlap-conflict':'Objekte überlappen sich'};
   sammelbereich.innerHTML='<button type="button" id="review-confirm-all-objects"'+(sammelpruefung.probleme.length?' disabled':'')+'>Alle '+sammelpruefung.anzahl+' offenen Objektpositionen bestätigen</button><p class="small">Bestätigt Position und Maße nur in diesem Raum. Keine Wärmedaten, Heizkörper-Nenndaten oder Importhinweise; Objektsperre separat.</p>'+(sammelpruefung.probleme.length?'<p class="small" role="status">Vor der Sammelbestätigung prüfen:</p><ul>'+sammelpruefung.probleme.map(x=>'<li>'+esc(sperrtexte[x.code]??labels[x.code]??x.code)+' · '+esc(issueTarget(x.id))+'</li>').join('')+'</ul>':'');row.insertBefore(sammelbereich,row.querySelector('.inspector-actions'));
   $('review-confirm-all-objects').onclick=()=>aendern(()=>raumpruefBefehl(Core,modellLesen(),r.id,'positionen-bestaetigen'),sammelpruefung.anzahl+' Objektpositionen im Raum bestätigt.');
  }
  const detail=row.querySelector('details');if(detail)detail.open=true;
  const planungsangaben=planungsangabenLesen(Core,model,r);
  const planungsZiel=id=>{const c=model.components.find(x=>x.id===id),w=geometry(r).walls.find(x=>x.id===(c?.wall??id));return c?issueTarget(id)+(w?' · '+sides[w.side]+' ('+w.id+') · '+fmt(c.offset,2)+' m ab Wandanfang':' · Wand nicht zugeordnet'):w?issueTarget(id)+' ('+w.id+')':issueTarget(id);};
  const planungspruefung=document.createElement('details');planungspruefung.className='layout-review-planning';planungspruefung.open=planungsangaben.length>0;
  planungspruefung.innerHTML='<summary>'+planungsangaben.length+' offene Planungsangaben</summary><p class="small">Bestand, Vorgaben und nicht festgelegte Daten sind separat sichtbar. Diese Hinweise ersetzen keine Bestätigung und sind nicht gleichbedeutend mit fehlenden Heizlastdaten.</p>'+(planungsangaben.length?'<ul>'+planungsangaben.map(a=>'<li>'+esc(a.text)+' · <button type="button" data-planning-id="'+esc(a.id)+'" data-planning-field="'+esc(a.feld)+'" data-planning-view="'+esc(a.ansicht)+'">'+esc(planungsZiel(a.id))+'</button></li>').join('')+'</ul>':'<p class="small">Keine der hier erfassten offenen Planungsangaben gefunden.</p>');
  row.append(planungspruefung);
  for(const button of planungspruefung.querySelectorAll('[data-planning-id]'))button.onclick=()=>{
   const id=button.dataset.planningId,feld=button.dataset.planningField,ansicht=button.dataset.planningView;
   ansichtSetzen(ansicht);
   if(model.components.some(c=>c.id===id))bauteilWaehlen(id);else if(geometry(r).walls.some(w=>w.id===id))wandWaehlen(r.id,id);else raumWaehlen(r.id);
   const target=$(feld)??(feld==='cu'?root.querySelector('[data-effective-u]'):null);if(target){for(let box=target.closest('details');box;box=box.parentElement?.closest('details'))box.open=true;target.scrollIntoView?.({block:'center'});}
  };
  for(const button of row.querySelectorAll('[data-review-target]'))button.onclick=()=>pruefpunktOeffnen(einrichtungsstand.pruefziel(model,Core,r,{id:button.dataset.reviewTarget,code:button.dataset.reviewCode??''}));

  const radiators=model.components.filter(c=>c.room===r.id&&c.type==='radiator');
  if(!radiators.length||r.review?.noRadiator){const noRad=document.createElement('label');noRad.className='small';noRad.innerHTML='<input type="checkbox" id="review-no-radiator" '+(r.review?.noRadiator?'checked ':'')+(thermal?'disabled ':'')+'> Kein Heizkörper vorgesehen';row.append(noRad);$('review-no-radiator').onchange=e=>aendern(()=>raumpruefBefehl(Core,modellLesen(),r.id,'kein-heizkoerper',e.target.checked),'Heizkörperplanung geändert.');}
  if(freigabe.released&&!freigabe.emitterReady){const p=document.createElement('p');p.className='small';p.textContent='Wärmebilanz freigegeben. Heizkörper-Nenndaten separat offen; Heizkörperleistung bleibt unbekannt.';row.append(p);}
  const preliminary=normErgebnisLesen().rooms.find(x=>x.r.id===r.id)?.thermalReview?.preliminaryLoad;if((!thermal||!geo||!legacy&&!objects)&&Number.isFinite(preliminary)){const p=document.createElement('p');p.className='small';p.textContent='Vorläufige berechenbare Heizlast: '+fmt(preliminary,0)+' W (nicht freigegeben).';row.append(p);}
  $('review-geometry').disabled=!geo&&(legacy||geometryIssues.length>0);$('review-thermal').disabled=!thermal&&(legacy||!geo||!objects||freigabe.heatIssues.length>0);
  const ausfuehren=(befehl,text)=>aendern(()=>raumpruefBefehl(Core,modellLesen(),r.id,befehl),text);
  if(legacy){$('review-migrate').onclick=()=>ausfuehren('pruefung-aktualisieren','Dreistufige Prüfung aktiviert. Objekte und Thermo neu prüfen; in HA zuerst speichern.');}
  else {$('review-objects').disabled=!objects&&(!geo||objectIssues.length>0);$('review-objects').onclick=()=>ausfuehren(objects?'objekte-loesen':'objekte-sperren',objects?'Nur Objektsperre gelöst. In HA vor Änderungen speichern.':'Objekte bestätigt und gesperrt.');}
  $('review-geometry').onclick=()=>ausfuehren(geo?'geometrie-loesen':'geometrie-sperren',geo?'Raumsperre gelöst. In HA vor weiteren Änderungen speichern.':'Raumgeometrie gesperrt.');
  $('review-thermal').onclick=()=>ausfuehren(thermal?'thermo-loesen':'thermo-sperren',thermal?'Wärmesperre gelöst. In HA vor weiteren Änderungen speichern.':'Raumwärmedaten bestätigt und gesperrt.');
 }
 // Editing workspaces get precisely their own lock command. Full review calculations
 // remain lazy and are not rendered merely to make a lock available.
 function renderModulsperre(ansicht){
  const root=$('inspector');root?.querySelector('#module-room-lock')?.remove();
  const r=raumLesen(),model=modellLesen(),konfiguration={grundriss:['geometry','Geometrie','geometrie'],objekte:['objects','Objekte','objekte'],thermo:['thermal','Wärmedaten','thermo']}[ansicht];
  if(!konfiguration||!r||Core.isSpecial(r)||!root?.prepend||typeof document.createElement!=='function')return;
  const [feld,titel,befehl]=konfiguration,freigabe=r.review??{},gesperrt=freigabe[feld]===true,alt=!!r.review&&!Core.usesObjectReview(r),wartet=!gesperrt&&haSperre(r.id,feld);
  let hinweis='';
  if(alt)hinweis='Altes Prüfverfahren: zuerst in Prüfung & Freigabe auf drei unabhängige Bereiche umstellen.';
  else if(wartet)hinweis='Entsperrung zuerst in HA speichern und Bestätigung abwarten.';
  else if(!gesperrt){
   const p=bewertungLesen()?.raumPruefungen.find(p=>p.raum.id===r.id);
   if(feld==='geometry'&&(p?.geometrie??Core.roomGeometryIssues(model,r,false)).length)hinweis='Zuerst Wandgeometrie bestätigen und offene Geometrie-Prüfpunkte beheben.';
   if(feld==='objects'&&(!freigabe.geometry||(p?.objekt??Core.roomObjectIssues(model,r)).length))hinweis='Zuerst Geometrie sperren und Objektpositionen bestätigen.';
   if(feld==='thermal'&&(!freigabe.geometry||!freigabe.objects||(p?.freigabe.heatIssues??Core.roomHeatReleaseIssues(model,r)).length))hinweis='Zuerst Geometrie, Objekte und Wärmedaten vollständig prüfen.';
  }
  const row=document.createElement('section');row.className='rect';row.id='module-room-lock';row.dataset.layoutOnly=ansicht;
  row.innerHTML='<b>'+esc(r.name)+' · '+titel+'</b><p class="small">'+(gesperrt?'Gesperrt':'Offen')+'</p><button type="button" id="module-lock-'+feld+'"'+(hinweis?' disabled':'')+'>'+titel+(gesperrt?' entsperren':' sperren')+'</button>'+(hinweis?'<p class="small">'+esc(hinweis)+'</p><button type="button" id="module-lock-review">Prüfung öffnen</button>':'');
  root.prepend(row);
  $('module-lock-'+feld).onclick=()=>aendern(()=>raumpruefBefehl(Core,modellLesen(),r.id,befehl+(gesperrt?'-loesen':'-sperren')),titel+(gesperrt?' entsperrt.':' gesperrt.'));
  if($('module-lock-review'))$('module-lock-review').onclick=()=>ansichtSetzen('pruefung');
 }
 return Object.freeze({render,renderModulsperre});
}
