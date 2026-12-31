/* Gemeinsame, plattformverträgliche Dateinamen für Projekt-JSON-Exporte. */
function projektDateiname(projektname, entwurf=false) {
 const bereinigt=typeof projektname==='string'?projektname.normalize('NFC').replace(/[<>:"/\\|?*\p{Cc}\p{Cf}]/gu,'_').trim().replace(/\s+/gu,'_').replace(/_+/g,'_').replace(/^[._]+|[._]+$/g,''):'';
 const dateiname=Array.from(bereinigt).slice(0,45).join('').replace(/[._]+$/g,'')||'Ohne_Name';
 return 'ThermoPlan_Projekt_'+dateiname+(entwurf?'_Entwurf':'')+'.json';
}
export {projektDateiname};
