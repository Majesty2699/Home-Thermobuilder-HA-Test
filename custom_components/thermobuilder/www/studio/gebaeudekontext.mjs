import {outdoorSurfaces} from './outdoor.mjs?v=1.1.58';

/** Rein visuelle, geschlossene Kopie der bekannten Fassadenform eine Etage
 * darunter. Kein Nachbargrundriss, keine thermische oder HA-Zuordnung.
 */
export function nachbarGeschossFlaechen(modell,kern,thema,{gelaenderHoehe=0}={}){
 const raeume=(modell.rooms??[]).filter(raum=>Number.isFinite(raum.h)&&raum.h>0&&kern.geometry(raum).area>0);
 if(!raeume.length)return [];
 const geschossHoehe=Math.max(...raeume.map(raum=>raum.h)),oben=-.12,unten=oben-geschossHoehe-.12;
 const farben=thema==='neon'?{wand:'#253f53',kante:'#78a5ba',decke:'#233848',rahmen:'#8aadb9',glas:'#203f50',platte:'#52677b',tuer:'#637b8d'}:{wand:'#d4d0c8',kante:'#849399',decke:'#c2c3bd',rahmen:'#e4e6e1',glas:'#526c7c',platte:'#9ba4a7',tuer:'#8b8b83'};
 const flaechen=[],hinzu=(punkte,part,farbe=farben.wand,kante=farben.kante)=>{if(punkte.length>=3&&punkte.every(punkt=>punkt.every(Number.isFinite)))flaechen.push({points:punkte,fill:farbe,stroke:kante,opacity:1,kind:'context',attrs:'data-building-context="'+part+'"',motion:null});};
 const deckel=kontur=>{hinzu(kontur.map(punkt=>[...punkt,oben]),'top',farben.decke,farben.decke);hinzu(kontur.slice().reverse().map(punkt=>[...punkt,unten]),'bottom',farben.decke,farben.decke);};
 for(const raum of raeume){
  const geo=kern.geometry(raum);for(const kontur of geo.polygon?[raum.points]:geo.cells.map(([x,y,b,h])=>[[x,y],[x+b,y],[x+b,y+h],[x,y+h]]))deckel(kontur);
  for(const wand of geo.walls){
   const abschnitte=kern.wallSections(modell,raum,wand),normal=kern.normal(wand),wandstaerke=kern.wallProps(modell,raum,wand).thickness??.2;
   const punkt=(laenge,tiefe,hoehe)=>{const p=kern.position(wand,laenge);return [p[0]+normal[0]*tiefe,p[1]+normal[1]*tiefe,hoehe];};
   const vier=(a,b,tiefe,unter,ober,part,farbe)=>{if(b-a>1e-6&&ober-unter>1e-6)hinzu([punkt(a,tiefe,unter),punkt(b,tiefe,unter),punkt(b,tiefe,ober),punkt(a,tiefe,ober)],part,farbe);};
   for(const abschnitt of abschnitte){const a=abschnitt.lo-wand.lo,b=abschnitt.hi-wand.lo,d=abschnitt.contact?abschnitt.contact.gap:wandstaerke;
    if(abschnitt.z0===0&&d>0){const kontur=[punkt(a,0,0),punkt(b,0,0),punkt(b,d,0),punkt(a,d,0)].map(p=>p.slice(0,2));if(!abschnitt.contact||abschnitt.owner!==false)deckel(kontur);}
    if(abschnitt.contact)continue;const z0=unten+abschnitt.z0,z1=abschnitt.z1>=raum.h-.001?oben:unten+abschnitt.z1;
    // Opaque wall remains behind the closed, opaque glazing. Ends are sealed.
    vier(a,b,d,z0,z1,'facade',farben.wand);
    for(const rand of [a,b])hinzu([punkt(rand,0,z0),punkt(rand,d,z0),punkt(rand,d,z1),punkt(rand,0,z1)],'edge',farben.wand);
    for(const bauteil of (modell.components??[]).filter(c=>c.room===raum.id&&c.wall===wand.id&&['window','balcony','door','shutter'].includes(c.type))){
     const von=Math.max(a,bauteil.offset),bis=Math.min(b,bauteil.offset+bauteil.width),basis=unten+bauteil.sill,ober=Math.min(z1,basis+bauteil.height),unter=Math.max(z0,basis);if(bis-von<=.001||ober-unter<=.001)continue;
     const rahmenfarbe=bauteil.type==='door'?farben.tuer:bauteil.type==='shutter'?farben.platte:farben.rahmen;
     vier(von,bis,d+.004,unter,ober,bauteil.type==='door'?'door':bauteil.type==='shutter'?'shutter':'window-frame',rahmenfarbe);
     if(!['window','balcony'].includes(bauteil.type))continue;
     const fenster=kern.windowGeometry(bauteil),felder=kern.windowVisualPanes(bauteil)??[{left:fenster.left,bottom:fenster.bottom,width:fenster.gw,height:fenster.gh}];
     for(const feld of felder){const x0=Math.max(von,bauteil.offset+feld.left),x1=Math.min(bis,bauteil.offset+feld.left+feld.width),y0=Math.max(unter,basis+feld.bottom),y1=Math.min(ober,basis+feld.bottom+feld.height);vier(x0,x1,d+.009,y0,y1,feld.kind==='panel'?'window-panel':'window-glass',feld.kind==='panel'?farben.platte:farben.glas);}
    }
   }
  }
 }
 // Only balconies recur on the schematic lower floor; no garden/terrace is invented.
 for(const flaeche of outdoorSurfaces({...modell,outdoorAreas:(modell.outdoorAreas??[]).filter(bereich=>bereich.type==='balcony')},kern,{theme:thema,railingHeight:gelaenderHoehe})){
  const part=flaeche.attrs.match(/data-outdoor-part="([^"]+)"/)?.[1]??'surface';hinzu(flaeche.points.map(([x,y,z])=>[x,y,z+unten]),'balcony-'+part,flaeche.fill,flaeche.stroke);
 }
 return flaechen;
}
