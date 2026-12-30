import fs from 'node:fs/promises';
import path from 'node:path';
export const studioFiles=['index.html','studio.css','timeline.css','dashboards.css','main.mjs','scene.mjs','model.mjs','demo.mjs','timeline.mjs','model/shared/energie-zaehlerrollen.mjs','model/shared/energie-statistik.mjs','services/ha-recorder-dienst.mjs','model/shared/messwerte.mjs','model/archiv/zeitaufnahme.mjs','view/zeitleiste/zeitleiste-anzeige.mjs','dashboards.mjs','ha-source.mjs','insights.mjs','neon-import.mjs','outdoor.mjs','gebaeudekontext.mjs','statusmeldungen.mjs','freie-messrollen.mjs','freie-messrollen-editor.mjs','zuordnungsprofil-transfer.mjs','zuordnungsprofil-editor.mjs','temperatur-farbskala.mjs','temperatur-skala-editor.mjs','tageslicht.mjs','view/shared/raum-messwertanzeige.mjs','radiator-inspector.mjs','radiator-inspector.css','room-bindings.mjs','messwerte.mjs','pane-leaf.mjs','transfer.js'];
const map=Object.fromEntries(studioFiles.map(f=>['/studio/'+f,'studio/'+f]));
Object.assign(map,{'/studio/':'studio/index.html','/studio/core.js':'core.js','/studio/live-data.js':'live-data.js','/scene-3d.mjs':'custom_components/thermobuilder/www/scene-3d.mjs','/three/three.module.min.js':'custom_components/thermobuilder/www/three/three.module.min.js','/three/three.core.min.js':'custom_components/thermobuilder/www/three/three.core.min.js'});
export async function serveStudio(req,res,pathname,root,headers={}){
 if(req.method!=='GET'||!Object.hasOwn(map,pathname))return false;
 const f=map[pathname],ext=path.extname(f),type=ext==='.html'?'text/html':ext==='.css'?'text/css':'text/javascript';
 try{const data=await fs.readFile(path.join(root,f));res.writeHead(200,{...headers,'Content-Type':type+'; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'"});res.end(data);}catch{res.writeHead(404,headers);res.end();}return true;
}
