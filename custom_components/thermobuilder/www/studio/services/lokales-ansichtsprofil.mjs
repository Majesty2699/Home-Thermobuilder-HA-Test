/** A local preference patch stays pending until the persisted round-trip is confirmed.
 * All storage operations are supplied by the owning adapter, not by model or rendering.
 * Re-read the current profile on every explicit edit/retry and storage notification.
 */
const LokalesAnsichtsprofil=(()=>{
 function erstellen({start,lesen,schreiben,validieren}){
  let bestaetigt=start,offen={};
  const wunsch=()=>({...bestaetigt,...offen});
  const zustand=()=>({profil:wunsch(),offen:Object.keys(offen).length>0});
  function uebernehmen(feld,wert){
   const geprueft=validieren({...wunsch(),[feld]:wert});
   // Keep even the previous desired value if a write is still pending.
   offen={...offen,[feld]:geprueft[feld]};
   return speichern();
  }
  function speichern(){
   try{
    if(!Object.keys(offen).length)return {...zustand(),ok:true,geschrieben:false};
    bestaetigt=lesen();
    const ziel=validieren(wunsch()),gleich=JSON.stringify(ziel)===JSON.stringify(bestaetigt);
    if(!gleich){schreiben(ziel);const gelesen=lesen();if(JSON.stringify(gelesen)!==JSON.stringify(ziel))throw Error('Speicherung konnte nicht bestätigt werden.');bestaetigt=gelesen;}
    offen={};return {...zustand(),ok:true,geschrieben:!gleich};
   }catch(fehler){return {...zustand(),ok:false,fehler:fehler.message};}
  }
  function aktualisieren(){
   try{bestaetigt=lesen();return {...zustand(),ok:true,geschrieben:false};}
   catch(fehler){return {...zustand(),ok:false,fehler:fehler.message};}
  }
  return {uebernehmen,speichern,aktualisieren,zustand};
 }
 return {erstellen};
})();
export {LokalesAnsichtsprofil};
