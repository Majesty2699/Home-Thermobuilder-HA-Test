import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
const root=path.dirname(fileURLToPath(import.meta.url));
const get=async f=>{const quelle=new TextDecoder('utf-8',{fatal:true}).decode(await fs.readFile(path.join(root,f))).replace(/\r\n/g,'\n');if(/[\u251c\u252c][\u2500-\u257f\u0080-\u00ff]|\u00c3[\u0080-\u00bf]|\ufffd/.test(quelle))throw Error('Moeglicherweise falsch codierter UTF-8-Text: '+f);return quelle;};
const [core,ui,card,template,templates,materials,liveRoh,trends,reports,projectStorage]=await Promise.all(['core.js','ui.js','ha-card.js','index-template.html','templates.js','materials.js','live-data.js','live-trends.js','reports.js','project-storage.js'].map(get));
const aussenTemperaturQuelle=await get('studio/model/shared/thermische-messquelle.mjs');
const classicExport='export {ThermischeMessquelle};';if(!aussenTemperaturQuelle.trimEnd().endsWith(classicExport))throw Error('Aussentemperaturquelle: klassischer Export fehlt.');
const kontaktMessquelle=await get('studio/model/shared/kontakt-messquelle.mjs'),kontaktExport='export {KontaktMessquelle};';if(!kontaktMessquelle.trimEnd().endsWith(kontaktExport))throw Error('Kontaktmessquelle: klassischer Export fehlt.');
const lueftungsMessquelle=await get('studio/model/shared/lueftungs-messquelle.mjs'),lueftungsExport='export {LueftungsMessquelle};';if(!lueftungsMessquelle.trimEnd().endsWith(lueftungsExport))throw Error('Lüftungsmessquelle: klassischer Export fehlt.');
const live=aussenTemperaturQuelle.trimEnd().slice(0,-classicExport.length)+'\n'+kontaktMessquelle.trimEnd().slice(0,-kontaktExport.length)+'\n'+lueftungsMessquelle.trimEnd().slice(0,-lueftungsExport.length)+'\n'+liveRoh;
const transfer=await get('studio/transfer.js');
const projektDateinameQuelle=await get('studio/model/shared/projekt-dateiname.mjs'),projektDateinameExport='export {projektDateiname};';if(!projektDateinameQuelle.trimEnd().endsWith(projektDateinameExport))throw Error('Projekt-Dateiname: klassischer Export fehlt.');
const projektDateinameKlassisch=projektDateinameQuelle.trimEnd().slice(0,-projektDateinameExport.length);
const layoutArbeitsansichten=await get('src/view/layout-planer/arbeitsansichten.js');
const wandkontaktAnzeige=await get('src/view/layout-planer/wandkontakt-anzeige.js');
const layoutNordausrichtung=await get('src/view/layout-planer/nordausrichtung.js');
const masskettenVorschau=await get('src/fachlogik/massketten-vorschau.js');
const wandbewegungAnwenden=await get('src/fachlogik/grundriss/wandbewegung-anwenden.js');
const wandmaterialVorgaben=await get('src/fachlogik/wandmaterial-vorgaben.js');
const wanddickenVorgaben=await get('src/fachlogik/waerme/wanddicken-vorgaben.js'),wanddickenEditor=await get('src/view/layout-planer/wanddicken-vorgaben-editor.js');const wandmaterialEditor=await get('src/view/layout-planer/wandmaterial-vorgaben-editor.js');
const fenstermassEditor=await get('src/view/layout-planer/fenstermass-editor.js');
const fensterwertVorgaben=await get('src/fachlogik/waerme/fensterwert-vorgaben.js');const fensterwertEditor=await get('src/view/layout-planer/fensterwert-vorgaben-editor.js');
const layoutRenderAblauf=await get('src/view/layout-planer/render-ablauf.js');const planerVertrag=await get('studio/model/shared/planer-ansichtsvertrag.mjs'),planerExport='export {PlanerAnsichtsvertrag};';if(!planerVertrag.trimEnd().endsWith(planerExport))throw Error('Planer-Ansichtsvertrag: klassischer Export fehlt.');const planerAnsichtsprofil=planerVertrag.trimEnd().slice(0,-planerExport.length)+'\n'+await get('src/view/layout-planer/ansichtsprofil.js');
const importPruefungQuelle=await get('studio/model/shared/import-pruefung.mjs'),importPruefungExport='export {ImportPruefung};';if(!importPruefungQuelle.trimEnd().endsWith(importPruefungExport))throw Error('Importprüfung: klassischer Export fehlt.');
const einrichtungsstand=importPruefungQuelle.trimEnd().slice(0,-importPruefungExport.length)+'\n'+await get('src/fachlogik/einrichtung/einrichtungsstand.js');const einrichtungsAssistent=await get('src/view/layout-planer/einrichtungsassistent.js');
const wandversatz=await get('src/fachlogik/grundriss/wandversatz.js');
const pruefvorschlaege=await get('src/fachlogik/einrichtung/pruefvorschlaege.js');
const raumpruefBefehl=await get('src/fachlogik/einrichtung/raumpruef-befehl.js');const raumpruefungsAnsicht=await get('src/view/layout-planer/raumpruefung.js');
const neuesProjekt=await get('src/fachlogik/einrichtung/neues-projekt.js');
const uiBundled=ui.replace('/* NEUES_PROJEKT */',()=>neuesProjekt).replace('/* RAUMPRUEF_BEFEHL */',()=>raumpruefBefehl).replace('/* PRUEFVORSCHLAEGE */',()=>pruefvorschlaege).replace('/* RAUMPRUEFUNGS_ANSICHT */',()=>raumpruefungsAnsicht).replace('/* WANDVERSATZ */',()=>wandversatz).replace('/* EINRICHTUNGSSTAND */',()=>einrichtungsstand).replace('/* EINRICHTUNGSASSISTENT */',()=>einrichtungsAssistent).replace('/* LAYOUT_RENDER_ABLAUF */',()=>layoutRenderAblauf).replace('/* PLANER_ANSICHTSPROFIL */',()=>planerAnsichtsprofil).replace('/* FENSTERWERT_VORGABEN */',()=>fensterwertVorgaben).replace('/* FENSTERWERT_EDITOR */',()=>fensterwertEditor).replace('/* FENSTERMASS_EDITOR */',()=>fenstermassEditor).replace('/* LAYOUT_ARBEITSANSICHTEN */',()=>layoutArbeitsansichten).replace('/* WANDKONTAKT_ANZEIGE */',()=>wandkontaktAnzeige).replace('/* LAYOUT_NORDAUSRICHTUNG */',()=>layoutNordausrichtung).replace('/* STUDIO_TRANSFER */',()=>transfer).replace('/* TEMPLATE_TOOLS */',()=>templates).replace('/* MATERIAL_TOOLS */',()=>materials).replace('/* MASSKETTEN_VORSCHAU */',()=>masskettenVorschau).replace('/* WANDBEWEGUNG_ANWENDEN */',()=>wandbewegungAnwenden).replace('/* WANDMATERIAL_VORGABEN */',()=>wandmaterialVorgaben).replace('/* WANDDICKEN_VORGABEN */',()=>wanddickenVorgaben).replace('/* WANDDICKEN_EDITOR */',()=>wanddickenEditor).replace('/* WANDMATERIAL_EDITOR */',()=>wandmaterialEditor).replace('/* LIVE_DATA */',()=>live).replace('/* LIVE_TRENDS */',()=>trends).replace('/* REPORT_TOOLS */',()=>reports).replace('/* PROJECT_STORAGE */',()=>projectStorage).replace('/* PROJEKT_DATEINAME */',()=>projektDateinameKlassisch).replace('/* LIVE_STRING */null',()=>JSON.stringify(live)).replace('/* TREND_STRING */null',()=>JSON.stringify(trends)).replace('/* CORE_STRING */null',()=>JSON.stringify(core)).replace('/* CARD_STRING */null',()=>JSON.stringify(card));
const notes=await get('CHANGELOG.md');const safe=notes.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');const rendered=template.replace('/* CORE */',()=>core).replace('/* UI */',()=>uiBundled).replace('/* CHANGELOG */',()=>safe);
await fs.writeFile(path.join(root,'index.html'),rendered);
const manifest=JSON.parse(await get('custom_components/thermobuilder/manifest.json'));
const release=manifest.version;if(!/^\d+\.\d+\.\d+$/.test(release))throw Error('Invalid HA manifest version');
const versioned=(source)=>source.replace(/(['"])(\.\.?\/[^'"?#\s]+\.(?:mjs|js|css))\1/g,(_,q,url)=>q+url+'?v='+release+q).replaceAll('../index.html#ha','../index.html?v='+release+'#ha');
const nativeCard=card.replace(/(\/thermobuilder-assets\/(?:scene-3d\.mjs|studio\/(?:outdoor|room-bindings|statusmeldungen)\.mjs|panel\.js))(?:\?v=[^'"\s]+)?/g,'$1?v='+release);
const haDir=path.join(root,'custom_components','thermobuilder','www');await fs.mkdir(haDir,{recursive:true});await fs.writeFile(path.join(haDir,'index.html'),rendered.replaceAll('studio/index.html#ha','studio/index.html?v='+release+'#ha'));await fs.writeFile(path.join(haDir,'live-data.module.js'),live+'\nexport {LiveData};\n');await fs.writeFile(path.join(haDir,'native-card.js'),[core,live,trends,'const THERMOPLAN_MODEL=null;',nativeCard].join('\n'));console.log('index.html, HA-Panel und native Dashboardkarte erstellt.');

// Build the parent frame's exact manufacturer-source allowlist from the same authoritative catalog data.
const quellenKontext=vm.createContext({});vm.runInContext(core+';this.Core=Core;',quellenKontext);
const quellenCore=quellenKontext.Core,herstellerQuellen=[quellenCore.radiatorCatalogSource,quellenCore.radiatorTyp10Quelle,quellenCore.radiatorTyp10BautiefeQuelle,quellenCore.badheizkoerperKatalogQuelle,quellenCore.eclipseValveSource,quellenCore.oventropAqQuelle,...Object.values(quellenCore.valveCatalog).flatMap(ref=>[ref.source,ref.pressureSource])];
for(const quelle of herstellerQuellen){const url=new URL(quelle);if(url.protocol!=='https:'||url.username||url.password||url.search)throw Error('Ungültige Herstellerquelle im Katalog');}
await fs.writeFile(path.join(haDir,'hersteller-quellen.mjs'),'/* Generated from the canonical Core catalog. */\nexport const herstellerQuellen=Object.freeze('+JSON.stringify([...new Set(herstellerQuellen)].sort())+');\n');
// The HA backend uses the identical manufacturer values, not a manually duplicated table.
const katalogdaten={platten:quellenCore.radiatorCatalog,bad:Object.fromEntries(Object.entries(quellenCore.badheizkoerperKatalog).map(([id,reihe])=>[id,reihe.groessen]))};
await fs.writeFile(path.join(root,'custom_components','thermobuilder','heizkoerper-katalog.json'),JSON.stringify(katalogdaten)+'\n');
const {studioFiles}=await import('./studio/serve.mjs');const studioDir=path.join(haDir,'studio');await fs.mkdir(studioDir,{recursive:true});for(const file of studioFiles){const ziel=path.join(studioDir,file);await fs.mkdir(path.dirname(ziel),{recursive:true});await fs.writeFile(ziel,/\.(?:mjs|html)$/.test(file)?versioned(await get('studio/'+file)):await get('studio/'+file));}await fs.writeFile(path.join(studioDir,'core.js'),core);await fs.writeFile(path.join(studioDir,'live-data.js'),live);
