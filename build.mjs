import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url));
const get=async f=>(await fs.readFile(path.join(root,f),'utf8')).replace(/\r\n/g,'\n');
const [core,ui,card,template,templates,materials,live,trends,reports,projectStorage]=await Promise.all(['core.js','ui.js','ha-card.js','index-template.html','templates.js','materials.js','live-data.js','live-trends.js','reports.js','project-storage.js'].map(get));
const transfer=await get('studio/transfer.js');
const layoutArbeitsansichten=await get('src/view/layout-planer/arbeitsansichten.js');
const layoutNordausrichtung=await get('src/view/layout-planer/nordausrichtung.js');
const uiBundled=ui.replace('/* LAYOUT_ARBEITSANSICHTEN */',()=>layoutArbeitsansichten).replace('/* LAYOUT_NORDAUSRICHTUNG */',()=>layoutNordausrichtung).replace('/* STUDIO_TRANSFER */',()=>transfer).replace('/* TEMPLATE_TOOLS */',()=>templates).replace('/* MATERIAL_TOOLS */',()=>materials).replace('/* LIVE_DATA */',()=>live).replace('/* LIVE_TRENDS */',()=>trends).replace('/* REPORT_TOOLS */',()=>reports).replace('/* PROJECT_STORAGE */',()=>projectStorage).replace('/* LIVE_STRING */null',()=>JSON.stringify(live)).replace('/* TREND_STRING */null',()=>JSON.stringify(trends)).replace('/* CORE_STRING */null',()=>JSON.stringify(core)).replace('/* CARD_STRING */null',()=>JSON.stringify(card));
const notes=await get('CHANGELOG.md');const safe=notes.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');const rendered=template.replace('/* CORE */',()=>core).replace('/* UI */',()=>uiBundled).replace('/* CHANGELOG */',()=>safe);
await fs.writeFile(path.join(root,'index.html'),rendered);
const manifest=JSON.parse(await get('custom_components/thermobuilder/manifest.json'));
const release=manifest.version;if(!/^\d+\.\d+\.\d+$/.test(release))throw Error('Invalid HA manifest version');
const versioned=(source)=>source.replace(/(['"])(\.\.?\/[^'"?#\s]+\.(?:mjs|js|css))\1/g,(_,q,url)=>q+url+'?v='+release+q).replaceAll('../index.html#ha','../index.html?v='+release+'#ha');
const nativeCard=card.replace(/(\/thermobuilder-assets\/(?:scene-3d\.mjs|studio\/(?:outdoor|room-bindings|statusmeldungen)\.mjs|panel\.js))(?:\?v=[^'"\s]+)?/g,'$1?v='+release);
const haDir=path.join(root,'custom_components','thermobuilder','www');await fs.mkdir(haDir,{recursive:true});await fs.writeFile(path.join(haDir,'index.html'),rendered.replaceAll('studio/index.html#ha','studio/index.html?v='+release+'#ha'));await fs.writeFile(path.join(haDir,'live-data.module.js'),live+'\nexport {LiveData};\n');await fs.writeFile(path.join(haDir,'native-card.js'),[core,live,trends,'const THERMOPLAN_MODEL=null;',nativeCard].join('\n'));console.log('index.html, HA-Panel und native Dashboardkarte erstellt.');

const {studioFiles}=await import('./studio/serve.mjs');const studioDir=path.join(haDir,'studio');await fs.mkdir(studioDir,{recursive:true});for(const file of studioFiles)await fs.writeFile(path.join(studioDir,file),/\.(?:mjs|html)$/.test(file)?versioned(await get('studio/'+file)):await get('studio/'+file));await fs.writeFile(path.join(studioDir,'core.js'),core);await fs.writeFile(path.join(studioDir,'live-data.js'),live);
