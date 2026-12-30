/** Lesende Darstellung der tatsächlich berechneten geometrischen Wandabschnitte.
 * Keine Modelländerungen: die Auswahl-Callbacks bleiben im Layout-Controller.
 */
function wandkontaktAnzeige(fachmodell, modell, raum, wand, abschnitte) {
 const {esc,fmt,types}=fachmodell;
 const kontaktflaechen=abschnitte.filter(abschnitt=>abschnitt.contact);
 const flaeche=abschnitt=>(abschnitt.hi-abschnitt.lo)*(abschnitt.z1-abschnitt.z0);
 const eindeutigeKontakte=kontaktflaechen.filter(abschnitt=>!abschnitt.geometryConflict);
 const kontaktSumme=eindeutigeKontakte.reduce((summe,abschnitt)=>summe+flaeche(abschnitt),0);
 const pruefSumme=kontaktflaechen.filter(abschnitt=>abschnitt.geometryConflict).reduce((summe,abschnitt)=>summe+flaeche(abschnitt),0);
 const restSumme=abschnitte.filter(abschnitt=>!abschnitt.contact).reduce((summe,abschnitt)=>summe+flaeche(abschnitt),0);
 const eigenesObjekt=bauteil=>`<button data-compid="${esc(bauteil.id)}">${esc(types[bauteil.type].label)}${bauteil.name?' · '+esc(bauteil.name):''} · ${fmt(bauteil.width,2)} m</button>`;
 const eigeneBauteile=modell.components.filter(bauteil=>bauteil.room===raum.id&&bauteil.wall===wand.id);
 const gegenueberliegend=fachmodell.sharedWallOpeningEntries(modell,raum,wand).filter(eintrag=>eintrag.room.id!==raum.id&&eindeutigeKontakte.some(abschnitt=>abschnitt.contact.r.id===eintrag.room.id&&abschnitt.contact.w.id===eintrag.wall.id&&eintrag.start>=abschnitt.lo-.001&&eintrag.end<=abschnitt.hi+.001&&eintrag.component.sill>=abschnitt.z0-.001&&eintrag.component.sill+eintrag.component.height<=abschnitt.z1+.001));
 const bauteileMarkup='<h3>Bauteile an der Wand</h3><div class="roomlist">'+eigeneBauteile.map(eigenesObjekt).join('')+'</div>'+(gegenueberliegend.length?'<h3>Bauteile an der Gegenwand</h3><p class="small">Nur Öffnungen innerhalb der tatsächlichen gemeinsamen Wandgrenze. Auswählen öffnet das Originalobjekt im angegebenen Raum.</p><div class="roomlist" data-gegenwand-objekte>'+gegenueberliegend.map(({component:bauteil,room:gegenraum,start})=>`<button data-compid="${esc(bauteil.id)}" data-gegenwand-objekt="true">${esc(gegenraum.name)} · ${esc(types[bauteil.type].label)}${bauteil.name?' · '+esc(bauteil.name):''} · ${fmt(bauteil.width,2)} m · ab ${fmt(start-wand.lo,2)} m</button>`).join('')+'</div>':'');
 const kontaktMarkup=`<h3>Geometrische Wandzuordnung</h3><div id="wand-kontakt-uebersicht" class="small"><b>Brutto-Wandfläche: ${fmt(wand.len*raum.h,2)} m²</b><br>Geometrisch zugeordnet: ${fmt(kontaktSumme,2)} m²<br>Nicht zugeordnet: ${fmt(restSumme,2)} m²${pruefSumme>0?'<br>Mehrdeutige Kontaktfläche: '+fmt(pruefSumme,2)+' m² · prüfen':''}${kontaktflaechen.map(abschnitt=>`<br>${esc(abschnitt.contact.r.name)} · ${fmt(abschnitt.lo-wand.lo,2)}–${fmt(abschnitt.hi-wand.lo,2)} m · Höhe ${fmt(abschnitt.z1-abschnitt.z0,2)} m · ${fmt(flaeche(abschnitt),2)} m²${abschnitt.conflict?' · Prüfen':''}`).join('')}<br>Nicht zugeordnete Teilflächen sind nicht automatisch Außenluft. Öffnungsabzüge erfolgen separat in Thermo.</div>`;
 return {bauteileMarkup,kontaktMarkup};
}
