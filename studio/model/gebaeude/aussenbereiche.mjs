/* Pure building-domain model. No SVG, renderer, or HA dependencies. */
export const OUTDOOR_LIMIT=100;
export const aussenbereichBezeichnungen=Object.freeze({balcony:'Balkon',terrace:'Terrasse',garden:'Garten',outside:'Außenbereich'});
export function checkCore(Core){
 if(!Core||typeof Core.validPoints!=='function'||typeof Core.geometry!=='function'||typeof Core.roomsOverlap!=='function')throw Error('Außenbereich benötigt den ThermoBuilder-Geometriekern.');
}
export function checkArea(area,Core,n){return Core.pruefeAussenbereich(area,n);}
/** Shared with the actual Layout editor; no separate validation semantics. */
export function validateOutdoorAreas(model,Core){checkCore(Core);const bereiche=Core.validiereAussenbereiche(model);return model.outdoorAreas===undefined?[]:bereiche;}
