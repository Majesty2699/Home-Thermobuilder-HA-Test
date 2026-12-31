/* A new empty project contains no sample rooms, sensors or confirmed thermal
 * values. Finite standard inputs are explicit provisional starting values only. */
function neuesLeeresProjekt(name){
 if(typeof name!=='string'||!name.trim()||name.trim().length>100||/[\u0000-\u001f]/.test(name))throw Error('Bitte einen Projektnamen mit 1–100 Zeichen eingeben.');
 return {version:12,name:name.trim(),outside:-10,currentOutside:5,flow:55,return:45,outsideSensor:'',geometryOnly:true,rooms:[],components:[],wallGroups:[{id:Core.wanddickenOffenId,name:'Wanddicke: U-Wert offen',u:0}],notes:'Leeres Projekt. Globale Temperaturwerte sind vorläufige Startwerte und in Thermo zu prüfen. Keine Raumeingaben freigegeben.'};
}
