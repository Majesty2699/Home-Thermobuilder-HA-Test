/* View: freies Messrollenformular; nur ein privater Entwurf, kein HA-Aufruf. */
import {freieMessrollenGrenze} from './freie-messrollen.mjs?v=1.1.59';
export function zeigeMessrollenEditor(host,entwurf,modell,katalog){
 const freigegebeneEntitaeten=katalog.filter(eintrag=>['sensor','number','climate'].includes(eintrag.domain));
 const bereiche=[['building','Gebäude'],['room','Raum'],['component','Bauteil']];
 const element=(tag,text='')=>{const knoten=document.createElement(tag);knoten.textContent=text;return knoten;};
 const feld=(zeile,titel,steuerelement)=>{const label=element('label',titel);label.append(steuerelement);zeile.append(label);return steuerelement;};
 const auswahl=(optionen,wert,wechsel)=>{const wahl=element('select');for(const [id,name] of optionen){const option=element('option',name);option.value=id;wahl.append(option);}wahl.value=wert;wahl.onchange=()=>wechsel(wahl.value);return wahl;};
 const textfeld=(zeile,titel,wert,max,wechsel)=>{const eingabe=element('input');eingabe.type='text';eingabe.maxLength=max;eingabe.value=wert;eingabe.oninput=()=>wechsel(eingabe.value);return feld(zeile,titel,eingabe);};
 function zeichnen(){
  host.replaceChildren(element('p','Freie numerische Messwerte werden nur angezeigt. Sie verändern keine Wärme- oder Energiesumme. Erst Speichern übernimmt das Profil.'));
  for(const rolle of entwurf.customMeasurements){
   const zeile=element('div');zeile.className='binding-room';zeile.dataset.customMeasurement=rolle.id;
   textfeld(zeile,'Messrollenname',rolle.label,80,wert=>rolle.label=wert);
   feld(zeile,'Geltungsbereich',auswahl(bereiche,rolle.scope,wert=>{rolle.scope=wert;rolle.object=wert==='building'?'':wert==='room'?modell.rooms[0]?.id??'':modell.components[0]?.id??'';zeichnen();}));
   if(rolle.scope!=='building'){
    const optionen=(rolle.scope==='room'?modell.rooms.map(raum=>[raum.id,raum.name]):modell.components.map(bauteil=>[bauteil.id,(modell.rooms.find(raum=>raum.id===bauteil.room)?.name??'')+' / '+(bauteil.name||bauteil.type)+' · '+bauteil.id]));
    feld(zeile,'Zugehöriges Objekt',auswahl([['','Bitte wählen'],...optionen],rolle.object,wert=>rolle.object=wert));
   }
   const entitaeten=[['','Nicht vorgesehen'],...freigegebeneEntitaeten.map(eintrag=>[eintrag.id,eintrag.name+' · '+eintrag.id])];if(rolle.entity&&!entitaeten.some(option=>option[0]===rolle.entity))entitaeten.push([rolle.entity,rolle.entity+' (nicht im Katalog)']);
   feld(zeile,'Numerische HA-Entität',auswahl(entitaeten,rolle.entity,wert=>{rolle.entity=wert;rolle.attribute='';rolle.unit='';zeichnen();}));
   textfeld(zeile,'Attribut (optional; bei climate erforderlich)',rolle.attribute,64,wert=>rolle.attribute=wert);
   textfeld(zeile,'Einheit (optional; Attribut-Einheit explizit)',rolle.unit,24,wert=>rolle.unit=wert);
   const entfernen=element('button','Messrolle entfernen');entfernen.type='button';entfernen.onclick=()=>{entwurf.customMeasurements=entwurf.customMeasurements.filter(eintrag=>eintrag!==rolle);zeichnen();};zeile.append(entfernen);host.append(zeile);
  }
  const hinzufuegen=element('button','Messrolle hinzufügen');hinzufuegen.type='button';hinzufuegen.id='custom-measurement-add';hinzufuegen.disabled=entwurf.customMeasurements.length>=freieMessrollenGrenze;hinzufuegen.onclick=()=>{entwurf.customMeasurements.push({id:'messrolle-'+crypto.randomUUID(),scope:'building',object:'',label:'',entity:'',attribute:'',unit:''});zeichnen();};host.append(hinzufuegen);
 }
 zeichnen();
}
