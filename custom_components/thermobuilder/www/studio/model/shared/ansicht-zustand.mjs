/* One deterministic Studio navigation state; no DOM, storage or HA calls. */
const seiten=new Set(['overview','room','climate','energy','devices','schedule','messages']);
export const messansichtArten=Object.freeze(['none','heat','temperature','humidity','co2','activity','energy','lighting','openings','ventilation','sensors','objects']);
const messansichten=new Set(messansichtArten);
const aussenansicht=z=>z.interiorMode==='aussen'||z.interiorMode==='auto'&&z.view!=='room';
const fertig=z=>({...z,exterior:aussenansicht(z)});
export function erstelleAnsichtszustand(praesentation=true,overlay='none'){
 return fertig({view:'overview',selectedRoom:null,previewRoom:null,interiorMode:'auto',meta:{mode:'live',source:'none'},overlay:messansichten.has(overlay)?overlay:'none',praesentation:!!praesentation});
}
export function aendereAnsichtszustand(zustand,aktion){
 switch(aktion.typ){
  case 'modell': return erstelleAnsichtszustand(zustand.praesentation,zustand.overlay);
  case 'navigation': if(seiten.has(aktion.seite)&&aktion.seite!=='room')return fertig({...zustand,view:aktion.seite,selectedRoom:null,previewRoom:null,interiorMode:aktion.seite==='overview'?'auto':zustand.interiorMode});break;
  case 'raum': if(typeof aktion.id==='string'&&aktion.id)return fertig({...zustand,view:'room',selectedRoom:aktion.id,previewRoom:null,interiorMode:zustand.selectedRoom===aktion.id?zustand.interiorMode:'auto'});break;
  case 'vorschau': if(['overview','room'].includes(zustand.view))return fertig({...zustand,previewRoom:aktion.id??null});break;
  case 'schnitt': return fertig({...zustand,interiorMode:zustand.interiorMode==='auto'?'innen':zustand.interiorMode==='innen'?'aussen':'auto'});
  case 'zeit': if(['live','replay'].includes(aktion.meta?.mode))return fertig({...zustand,meta:aktion.meta});break;
  case 'messansicht': if(messansichten.has(aktion.overlay))return fertig({...zustand,overlay:aktion.overlay});break;
  case 'praesentation': return fertig({...zustand,praesentation:!!aktion.aktiv});
 }
 return zustand;
}
export function praesentationDarfLaufen(zustand,{detailsOffen=false,verborgen=false,modellVorhanden=false,messungVorhanden=false,profilBereit=true}={}){
 return !!(zustand.praesentation&&zustand.view==='overview'&&!zustand.previewRoom&&!detailsOffen&&!verborgen&&zustand.meta.mode==='live'&&modellVorhanden&&messungVorhanden&&profilBereit);
}
