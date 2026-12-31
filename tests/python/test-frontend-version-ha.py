"""Version notice backend handler test against synthetic runtime.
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
    expected=json.loads(pathlib.Path('custom_components/thermobuilder/manifest.json').read_text(encoding='utf-8'))['version']
    assert app._installed_version()==expected
    con=Connection();rt=runtime(None);rt.frontend_script_url='/thermobuilder-assets/native-card.js?v=1.1.36'
    await app.ws_frontend_version(Hass(rt),con,{'id':2})
    assert con.response==(2,'ok',{'loaded':'1.1.36','installed':expected})
    rt.frontend_script_url='/thermobuilder-assets/native-card.js?v=invalid'
    await app.ws_frontend_version(Hass(rt),con,{'id':3});assert con.response==(3,'ok',{'loaded':None,'installed':expected})
    con2=Connection();await app.ws_frontend_version(SimpleNamespace(data={}),con2,{'id':4});assert con2.response[1]=='not_loaded'
    from custom_components.thermobuilder.versionshinweis import Versionspruefung, versionsnummer, versionskanal
    voll=versionsnummer(expected)
    kanal=versionskanal(expected)
    if kanal=='developer':
        neuer=f"{voll[0]}.{voll[1]}.{voll[2]+1}"
    elif kanal=='beta':
        neuer=f"{voll[0]}.{voll[1]+1}.0"
    else:
        neuer=f"{voll[0]+1}.0.0"
    rt.versionspruefung=Versionspruefung(lambda *_: ({}, [{"version": neuer, "channel": kanal}], True))
    await app.ws_versionshinweis(Hass(rt),con,{'id':5})
    assert con.response[1]=='ok' and con.response[2]['version']==neuer and con.response[2]['installed']==expected
    await app.ws_versionshinweis(SimpleNamespace(data={}),con2,{'id':6})
    assert con2.response[1]=='not_loaded'
    assert not rt.store.saved and not rt.studio_store.saved and not rt.coordinator.refreshes
    print('PASS actual frontend_version WS handler with synthetic runtime; on-disk and loaded versions distinguished, no writes.')
asyncio.run(main())
