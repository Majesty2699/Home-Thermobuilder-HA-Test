import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateModel} from '../studio/model.mjs';
const Core=Function(fs.readFileSync(new URL('../core.js',import.meta.url),'utf8')+'\nreturn Core')();
const LiveData=Function(fs.readFileSync(new URL('../live-data.js',import.meta.url),'utf8')+'\nreturn LiveData')();
const planerQuelle=fs.readFileSync(new URL('../ui.js',import.meta.url),'utf8');
const planerValidieren=Function('Core','LiveData',planerQuelle.slice(planerQuelle.indexOf(' function validate(m){'),planerQuelle.indexOf(' if(HA_MODE&&$(\'studio-open\'))'))+'\nreturn validate')(Core,LiveData);
test('Sonderzonen besitzen eine Mindestversion statt einer zweiten Formatliste',()=>{
 for(const kind of ['shaft','chimney']){
  const modell=Core.initial();modell.components=[];
  const zone={...modell.rooms[0],id:'neutral-zone',name:'Neutral',kind,rects:[[4,1,.8,.8]],temp:10,actual:12,zoneTempConfirmed:true};
  modell.rooms.push(zone);
  for(let version=1;version<=14;version++){
   const kandidat={...modell,version},original=JSON.stringify(kandidat);
   if(version>=2&&version<=13){
    assert.equal(validateModel(kandidat,Core,LiveData),kandidat);
    assert.equal(planerValidieren(kandidat),kandidat);
    assert.equal(Core.calc(kandidat).rooms.find(row=>row.r.id===zone.id).load,null);
    assert.equal(JSON.stringify(kandidat),original);
   }else{
    assert.throws(()=>validateModel(kandidat,Core,LiveData));
    assert.throws(()=>planerValidieren(kandidat));
   }
  }
 }
});
