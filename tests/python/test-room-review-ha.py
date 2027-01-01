"""Call actual HA integration websocket functions against an isolated in-memory runtime.
No Home Assistant install, credentials, device APIs or real project. HA decorator and storage
shims deliberately replace plumbing only; actual validate/model/save/metadata are imported.
"""
import asyncio, copy, importlib, json, pathlib, sys, types
from types import SimpleNamespace
# Import the repository package when executed from the grouped test directory.
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[2]))
def module(name, **attrs):
    m=types.ModuleType(name);m.__dict__.update(attrs);m.__path__=[]
    sys.modules[name]=m
    parent,_,key=name.rpartition('.')
    if parent in sys.modules:setattr(sys.modules[parent],key,m)
    return m
module('probatio', Required=lambda x:x, Optional=lambda x:x)
module('homeassistant')
module('homeassistant.components')
ws=module('homeassistant.components.websocket_api',require_admin=lambda f:f,websocket_command=lambda spec:lambda f:f,async_response=lambda f:f)
module('homeassistant.components.frontend')
module('homeassistant.components.panel_custom')
module('homeassistant.components.http',StaticPathConfig=object)
module('homeassistant.config_entries',ConfigEntry=object)
module('homeassistant.const',Platform=SimpleNamespace(SENSOR='sensor'))
module('homeassistant.core',HomeAssistant=object)
module('homeassistant.helpers')
module('homeassistant.helpers.config_validation',config_entry_only_config_schema=lambda x:None)
module('homeassistant.helpers.storage',Store=object)
module('homeassistant.helpers.update_coordinator',DataUpdateCoordinator=object)
module('homeassistant.loader',async_get_integration=lambda *_:None)
app=importlib.import_module('custom_components.thermobuilder')
class Store:
    def __init__(self):self.saved=[]
    async def async_save(self,data):self.saved.append(copy.deepcopy(data))
class Coordinator:
    def __init__(self):self.refreshes=0
    async def async_request_refresh(self):self.refreshes+=1
class Hass:
    def __init__(self,rt):self.data={'thermobuilder':{'demo':rt}}
    async def async_add_executor_job(self,fn,*args):return fn(*args)
class Connection:
    def __init__(self):self.response=None
    def send_error(self,id,code,message):self.response=(id,code,message)
    def send_result(self,id,result):self.response=(id,'ok',result)
def runtime(model,rev=0):
    return SimpleNamespace(model=copy.deepcopy(model),revision=rev,lock=asyncio.Lock(),store=Store(),studio_store=Store(),studio_profiles={},coordinator=Coordinator())
async def save(rt,model,rev=None):
    con=Connection();await app.ws_save(Hass(rt),con,{'id':1,'revision':rt.revision if rev is None else rev,'model':copy.deepcopy(model)});return con.response[1]
async def metadata(rt,patch):
    con=Connection();await app.ws_model_metadata(Hass(rt),con,{'id':1,'revision':rt.revision,'patch':patch});return con.response[1]
async def main():
    m=json.loads(__import__('subprocess').check_output(['node','-e',"const fs=require('fs');const Core=Function(fs.readFileSync('core.js','utf8')+';return Core')();const m=Core.initial(),r=m.rooms[0];r.confirmed=true;for(const w of Core.geometry(r).walls)Core.setWallProperty(m,r,w,'u',1);m.components[0].confirmed=true;m.components[1].radiatorNominalConfirmed=true;console.log(JSON.stringify(m))"],text=True,encoding='utf-8'))
    m['version']=10;m['geometryOnly']=True
    r=m['rooms'][0];r['review']={'geometry':False,'thermal':False}
    app.validate(m)
    rt=runtime(m)
    wrong=copy.deepcopy(m);wrong['rooms'][0]['confirmed']=False;wrong['rooms'][0]['review']['geometry']=True
    assert await save(rt,wrong)=='room_review_invalid' and rt.revision==0 and not rt.store.saved
    geo=copy.deepcopy(m);geo['rooms'][0]['review']['geometry']=True
    assert await save(rt,geo)=='ok'
    thermal=copy.deepcopy(geo);thermal['rooms'][0]['review']['thermal']=True
    incomplete=copy.deepcopy(thermal);incomplete['rooms'][0]['floorU']=0
    assert await save(rt,incomplete)=='room_review_invalid' and rt.revision==1
    assert await save(rt,thermal)=='ok' and rt.revision==2
    changed=copy.deepcopy(thermal);changed['rooms'][0]['floorU']+=.1
    assert await save(rt,changed)=='room_locked'
    changed['rooms'][0]['review']['thermal']=False
    assert await save(rt,changed)=='room_locked' and len(rt.store.saved)==2
    assert await save(rt,thermal,1)=='conflict'
    name=copy.deepcopy(thermal);name['rooms'][0]['sensor']='sensor.neutral_temperature'
    assert await save(rt,name)=='ok'
    assert await metadata(rt,{'op':'rename','value':'Neutral test apartment'})=='ok'
    assert rt.model['rooms'][0]['review']['thermal'] and rt.model['rooms'][0]['sensor']=='sensor.neutral_temperature'
    unlock=copy.deepcopy(rt.model);unlock['rooms'][0]['review']['thermal']=False
    assert await save(rt,unlock)=='ok'
    edit=copy.deepcopy(unlock);edit['rooms'][0]['floorU']+=.1
    assert await save(rt,edit)=='ok'
    # Identical requests preserve the revision and do not write or refresh. A
    # concurrent genuine change still requires exactly the current revision.
    rev=rt.revision; writes=len(rt.store.saved); refreshes=rt.coordinator.refreshes
    con=Connection(); await app.ws_save(Hass(rt),con,{'id':2,'revision':rev,'model':copy.deepcopy(edit)}); assert con.response[2]=={'revision':rev,'unchanged':True}
    for _ in range(50): assert await save(rt,edit,rev)=='ok'
    assert await metadata(rt,{'op':'rename','value':rt.model['name']})=='ok'
    assert rt.revision==rev and len(rt.store.saved)==writes and rt.coordinator.refreshes==refreshes
    first=copy.deepcopy(edit);first['rooms'][0]['floorU']+=.1
    second=copy.deepcopy(edit);second['rooms'][0]['floorU']+=.2
    out=await asyncio.gather(save(rt,first,rev),save(rt,second,rev))
    assert sorted(out)==['conflict','ok'] and rt.revision==rev+1
    assert len(rt.store.saved)==rt.revision and rt.coordinator.refreshes==rt.revision
    print('PASS 52 unchanged model/metadata saves: zero store writes/refreshes; genuine concurrent revision still guarded.')
    initial=runtime(None)
    assert await save(initial,incomplete)=='room_review_invalid' and initial.model is None
    # Actual sensor class, a tiny HA entity shim records publications only.
    class CoordinatorEntity:
        def __init__(self, coordinator, **kwargs): self.coordinator=coordinator; self.writes=0
        @property
        def available(self): return self.coordinator.last_update_success
        async def async_added_to_hass(self): pass
        def async_write_ha_state(self): self.writes+=1
    class SensorEntity: pass
    module('homeassistant.components.sensor',SensorEntity=SensorEntity,SensorDeviceClass=SimpleNamespace(POWER='power'),SensorStateClass=SimpleNamespace(MEASUREMENT='measurement'))
    sys.modules['homeassistant.const'].UnitOfPower=SimpleNamespace(WATT='W')
    sys.modules['homeassistant.core'].callback=lambda fn:fn
    sys.modules['homeassistant.helpers.update_coordinator'].CoordinatorEntity=CoordinatorEntity
    Sensor=importlib.import_module('custom_components.thermobuilder.sensor').HeatSensor
    co=SimpleNamespace(data={'a':{'name':'Neutral','load':120,'target':20},'b':{'name':'Neutral 2','load':100}},last_update_success=True)
    sensor=Sensor(co,'neutral','a'); await sensor.async_added_to_hass()
    for i in range(100): co.data['b']['load']+=i; sensor._handle_coordinator_update()
    assert sensor.writes==0
    co.data['a']['target']=21;sensor._handle_coordinator_update();assert sensor.writes==1
    co.data['a']['load']=121;sensor._handle_coordinator_update();assert sensor.writes==2
    co.last_update_success=False;sensor._handle_coordinator_update();sensor._handle_coordinator_update();assert sensor.writes==3
    co.last_update_success=True;sensor._handle_coordinator_update();assert sensor.writes==4
    print('PASS 100 unrelated updates: 0 repeated entity writes; attribute, load, offline and recovery each published once.')
    # Full wall opening with sub-1e-8 m² negative floating point residue.
    facade=json.loads((pathlib.Path(__file__).resolve().parents[2]/"tests/referenzfaelle/vollfenster-rundung.fixture").read_text(encoding="utf-8"))
    facade_rt=runtime(facade); released=copy.deepcopy(facade);released["rooms"][0]["review"]["thermal"]=True
    assert await save(facade_rt,released)=='ok' and facade_rt.model["rooms"][0]["review"]["thermal"] is True
    oversized=copy.deepcopy(facade);oversized["components"][0]["width"]+=.0001; oversized_rt=runtime(oversized);blocked=copy.deepcopy(oversized);blocked["rooms"][0]["review"]["thermal"]=True
    assert await save(oversized_rt,blocked)=='room_review_invalid' and oversized_rt.model==oversized
    print("PASS exact facade opening HA save: actual thermal lock persists; real overage rejected.")
    # Confirmed imported object positions may remain loadable, but cannot be newly released while colliding.
    collision=json.loads((pathlib.Path(__file__).resolve().parents[2]/"tests/referenzfaelle/objekt-kollision.fixture").read_text(encoding="utf-8"))
    app.validate(collision);collision_rt=runtime(collision)
    invalid_lock=copy.deepcopy(collision);invalid_lock["rooms"][0]["review"]["objects"]=True
    assert await save(collision_rt,invalid_lock)=='room_review_invalid' and collision_rt.model==collision and collision_rt.revision==0 and not collision_rt.store.saved
    # Valid correction without disturbing the geometry lock.
    corrected=copy.deepcopy(collision);corrected["components"][0]["offset"]=.2;corrected["components"][0]["confirmed"]=False
    assert await save(collision_rt,corrected)=='ok'
    confirmed=copy.deepcopy(corrected);confirmed["components"][0]["confirmed"]=True;confirmed["rooms"][0]["review"]["objects"]=True
    assert await save(collision_rt,confirmed)=='ok'
    thermal=copy.deepcopy(confirmed);thermal["rooms"][0]["review"]["thermal"]=True
    assert await save(collision_rt,thermal)=='ok' and collision_rt.model==thermal and collision_rt.revision==3
    assert len(collision_rt.store.saved)==3
    print('PASS actual HA save: existing collision rejected without writes; explicit correction, confirmed objects and heat lock saved.')
    print('PASS actual ws_save/patch_model_metadata handlers with synthetic runtime: valid/invalid initial locks, explicit unlock separately, stale/concurrent revisions, no lost sensor binding, rejected changes not stored.')
asyncio.run(main())
