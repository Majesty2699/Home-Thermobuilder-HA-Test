"""Focused HA lifecycle test with documented frontend API mocked, no live HA required."""
import asyncio
import importlib.util
import json
from pathlib import Path
import sys
from types import ModuleType, SimpleNamespace

SRC = Path(__file__).resolve().parents[2] / "custom_components" / "thermobuilder"
MANIFEST = json.loads((SRC / "manifest.json").read_text(encoding="utf-8"))
assert MANIFEST["single_config_entry"] is True
assert {"frontend", "http"}.issubset(MANIFEST["dependencies"])

# Mock the external APIs at their real import paths. HA stores extra module URLs
# in a set, and remove_extra_js_url requires the URL to be present.
def module(name, **attrs):
    result = ModuleType(name)
    result.__dict__.update(attrs)
    sys.modules[name] = result
    parent, _, child = name.rpartition(".")
    if parent:
        if parent not in sys.modules:
            module(parent, __path__=[])
        setattr(sys.modules[parent], child, result)
    return result

calls = []
registered = set()
panels = {}
version = MANIFEST["version"]
fail_unload = False
fail_panel = False

def add_extra(hass, url, es5=False):
    assert not es5
    registered.add(url)
    calls.append(("add", url))

def remove_extra(hass, url, es5=False):
    assert not es5
    registered.remove(url)
    calls.append(("remove", url))

async def register_panel(hass, **options):
    if fail_panel:
        raise RuntimeError("synthetic setup failure")
    key = options["frontend_url_path"]
    assert key not in panels
    panels[key] = options
    calls.append(("panel", options["module_url"]))

def remove_panel(hass, key):
    panels.pop(key)
    calls.append(("unpanel", key))

async def integration(hass, domain):
    assert domain == "thermobuilder"
    return SimpleNamespace(manifest={"version": version})

class Store:
    data = {}
    writes = 0
    def __init__(self, hass, version, key, *, private):
        assert private is True
        self.key = key
    async def async_load(self):
        return self.data.get(self.key)
    async def async_save(self, value):
        Store.writes += 1
        self.data[self.key] = value

class Coordinator:
    def __init__(self, *args, **kwargs):
        assert kwargs.get("always_update") is False
    async def async_config_entry_first_refresh(self):
        calls.append(("refresh",))
    async def async_request_refresh(self):
        calls.append(("refresh",))

async def static_paths(paths):
    assert len(paths) == 1
    assert paths[0][0] == "/thermobuilder-assets"
    assert paths[0][2] is False
    calls.append(("static",))

async def forward(entry, platforms):
    calls.append(("forward", entry.entry_id))

async def unload(entry, platforms):
    calls.append(("unload", entry.entry_id))
    return not fail_unload

module("probatio", Required=lambda key: key, Optional=lambda key: key)
module("homeassistant.components.frontend", add_extra_js_url=add_extra,
       remove_extra_js_url=remove_extra, async_remove_panel=remove_panel)
module("homeassistant.components.panel_custom", async_register_panel=register_panel)
module("homeassistant.components.websocket_api", require_admin=lambda f: f,
       websocket_command=lambda schema: lambda f: f, async_response=lambda f: f,
       async_register_command=lambda hass, fn: calls.append(("ws", fn.__name__)))
module("homeassistant.components.http", StaticPathConfig=lambda *args: args)
module("homeassistant.config_entries", ConfigEntry=SimpleNamespace)
module("homeassistant.const", Platform=SimpleNamespace(SENSOR="sensor"))
module("homeassistant.core", HomeAssistant=SimpleNamespace)
module("homeassistant.helpers.config_validation", config_entry_only_config_schema=lambda domain: {})
module("homeassistant.helpers.storage", Store=Store)
module("homeassistant.helpers.update_coordinator", DataUpdateCoordinator=Coordinator)
module("homeassistant.loader", async_get_integration=integration)

spec = importlib.util.spec_from_file_location(
    "thermobuilder_fixture", SRC / "__init__.py",
    submodule_search_locations=[str(SRC)],
)
mod = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = mod
spec.loader.exec_module(mod)

async def main():
    global fail_unload, version, fail_panel
    hass = SimpleNamespace(
        data={},
        http=SimpleNamespace(async_register_static_paths=static_paths),
        config_entries=SimpleNamespace(async_forward_entry_setups=forward, async_unload_platforms=unload),
    )
    entry = SimpleNamespace(entry_id="fixture")
    assert await mod.async_setup(hass, {})
    assert not registered
    assert await mod.async_setup_entry(hass, entry)
    card_url = "/thermobuilder-assets/native-card.js?v=" + version
    panel_url = "/thermobuilder-assets/panel.js?v=" + version
    assert registered == {card_url}
    assert panels[mod.DOMAIN]["module_url"] == panel_url
    assert panels[mod.DOMAIN]["require_admin"] is True
    assert mod.get_runtime(hass) is entry.runtime_data
    # Profile store is separate, scoped and only written on explicit save.
    rt = entry.runtime_data
    rt.model = {"name":"Fixture", "rooms":[{"id":"one"}]}
    rt.project_context = mod.lade_projektkontext(None, rt.model)
    rt.revision = 7
    class Connection:
        def send_result(self, mid, result):
            self.result, self.error = result, None
        def send_error(self, mid, code, message):
            self.result, self.error = None, code
    conn = Connection()
    await mod.ws_studio_get(hass, conn, {"id": 1})
    assert conn.result == {"model_revision":7, "profile_revision":0, "bindings":None}
    assert not Store.data
    payload = {"id":2,"model_revision":7,"profile_revision":0,"bindings":{"consumers":[{"id":"load","room":"one","label":"Neutral","power":"sensor.w"}]}}
    await mod.ws_studio_save(hass, conn, payload)
    assert conn.result["profile_revision"] == 1
    assert list(Store.data) == ["thermobuilder.fixture.studio"]
    writes_before=Store.writes
    for _ in range(50):
        await mod.ws_studio_save(hass, conn, {**payload,"profile_revision":1})
        assert conn.result["unchanged"] is True and conn.result["profile_revision"]==1
    assert rt.studio_profiles[mod.project_scope(rt.model)]["revision"]==1 and Store.writes==writes_before
    print("PASS unchanged profile requests keep revision and store content unchanged")
    await mod.ws_studio_save(hass, conn, payload)
    assert conn.error == "conflict"
    await mod.ws_studio_save(hass, conn, {**payload,"model_revision":6,"profile_revision":1})
    assert conn.error == "conflict"
    await mod.ws_studio_save(hass, conn, {**payload,"profile_revision":1,"bindings":{"consumers":[{"id":"load","room":"foreign","power":"sensor.w"}]}})
    assert conn.error == "invalid_bindings"
    rt.model["rooms"][0]["h"] = 2.9
    await mod.ws_studio_get(hass, conn, {"id":3})
    assert conn.result["bindings"]["consumers"][0]["power"] == "sensor.w"
    # Camera configuration is a separate private, project-scoped store.
    kamera = {"modus": "kompass", "winkel": 90, "neigung": 42}
    camera_payload = {"id": 6, "model_revision": 7, "profile_revision": 0, "camera": kamera}
    await mod.ws_get(hass, conn, {"id": 5})
    assert conn.result["view_profile"] == {"revision": 0, "camera": None}
    await mod.ws_ansicht_save(hass, conn, camera_payload)
    assert conn.result == {"model_revision": 7, "revision": 1, "camera": kamera}
    assert rt.revision == 7 and "thermobuilder.fixture" not in Store.data
    assert set(Store.data) == {"thermobuilder.fixture.studio", "thermobuilder.fixture.ansicht"}
    writes_before = Store.writes
    await mod.ws_ansicht_save(hass, conn, {**camera_payload, "profile_revision": 1})
    assert conn.result["unchanged"] is True and Store.writes == writes_before
    for fehler in ({**camera_payload, "model_revision": 6}, camera_payload):
        await mod.ws_ansicht_save(hass, conn, fehler)
        assert conn.error == "conflict" and Store.writes == writes_before
    for falsch in ({"modus":"kompass", "winkel":360, "neigung":42}, {"modus":"plan", "winkel":True, "neigung":42}, {**kamera, "extra":True}):
        await mod.ws_ansicht_save(hass, conn, {**camera_payload, "profile_revision":1, "camera":falsch})
        assert conn.error == "invalid_camera" and Store.writes == writes_before
    await mod.ws_get(hass, conn, {"id": 7})
    assert conn.result["view_profile"] == {"revision": 1, "camera": kamera}
    assert mod.ansichtsprofil(rt.ansichtsprofile, {"name":"Fixture", "rooms":[{"id":"other"}]})["camera"] is None
    print("PASS private project camera, explicit write, conflicts, validation and unchanged model")
    # Independent view preferences share one revision, never overwrite camera or model.
    farben = {"untereGrenze":16,"obereGrenze":25,"kalt":"#AABBCC","normal":"#abcdef","warm":"#FF9900","modus":"verlauf"}
    temperatur_payload = {"id":8,"model_revision":7,"profile_revision":1,"temperatureScale":farben}
    await mod.ws_ansicht_save(hass,conn,temperatur_payload)
    assert conn.error is None and conn.result["revision"]==2
    assert conn.result["camera"]==kamera and conn.result["temperatureScale"]["kalt"]=="#aabbcc"
    writes_before=Store.writes
    await mod.ws_ansicht_save(hass,conn,temperatur_payload)
    assert conn.error=="conflict" and Store.writes==writes_before
    await mod.ws_ansicht_save(hass,conn,{**temperatur_payload,"profile_revision":2,"temperatureScale":{**farben,"untereGrenze":26}})
    assert conn.error=="invalid_view" and Store.writes==writes_before
    await mod.ws_ansicht_save(hass,conn,{**temperatur_payload,"profile_revision":2,"camera":kamera})
    assert conn.error=="invalid_view" and Store.writes==writes_before
    for pfade in ({"one":"//external.example/path"},{"one":"javascript:alert(1)"},{"one":"/developer-tools/state"},{"foreign":"/lovelace/room"}):
        await mod.ws_ansicht_save(hass,conn,{"id":8,"model_revision":7,"profile_revision":2,"thermostatLinks":pfade})
        assert conn.error=="invalid_view" and Store.writes==writes_before
    await mod.ws_ansicht_save(hass,conn,{"id":8,"model_revision":7,"profile_revision":2,"thermostatLinks":{"one":"/lovelace/room"}})
    assert conn.error is None and conn.result["revision"]==3
    assert conn.result["camera"]==kamera and conn.result["temperatureScale"]["warm"]=="#ff9900"
    assert conn.result["thermostatLinks"]=={"one":"/lovelace/room"}
    gespeichert=mod.lade_ansichtsprofile(Store.data["thermobuilder.fixture.ansicht"])
    assert mod.ansichtsprofil(gespeichert,rt.model)=={key:conn.result[key] for key in ("revision","camera","temperatureScale","thermostatLinks")}
    await mod.ws_ansicht_save(hass,conn,{"id":8,"model_revision":7,"profile_revision":3,"camera":{"modus":"plan","winkel":55,"neigung":42}})
    assert conn.error is None and conn.result["revision"]==4 and conn.result["thermostatLinks"]=={"one":"/lovelace/room"}
    assert conn.result["temperatureScale"]["kalt"]=="#aabbcc"
    await mod.ws_ansicht_save(hass,conn,{"id":8,"model_revision":7,"profile_revision":4,"camera":kamera})
    assert conn.error is None and rt.revision==7
    print("PASS independent camera, temperature scale and internal thermostat reference, validation, revision conflict, persistence")
    # Humidity and CO2 have separate strict validators and retain all other private preferences.
    alte_ansicht=mod.ansichtsprofil(rt.ansichtsprofile,rt.model).copy()
    feuchte={"anker":[[20,"#000000"],[55,"#FFFFFF"],[80,"#0000FF"]]}
    co2={"anker":[[400,"#00FF00"],[900,"#00FF00"],[1300,"#FFFF00"],[2200,"#FF0000"]]}
    for feld,skala in (("humidityScale",feuchte),("co2Scale",co2)):
        revision=mod.ansichtsprofil(rt.ansichtsprofile,rt.model)["revision"]
        auftrag={"id":8,"model_revision":7,"profile_revision":revision,feld:skala}
        await mod.ws_ansicht_save(hass,conn,auftrag)
        assert conn.error is None and conn.result["revision"]==revision+1
        assert conn.result[feld]=={"anker":[[wert,farbe.lower()] for wert,farbe in skala["anker"]]}
        assert conn.result["camera"]==alte_ansicht["camera"] and conn.result["temperatureScale"]==alte_ansicht["temperatureScale"] and conn.result["thermostatLinks"]==alte_ansicht["thermostatLinks"]
        schreiben=Store.writes
        await mod.ws_ansicht_save(hass,conn,auftrag)
        assert conn.error=="conflict" and Store.writes==schreiben
        for falsch in ({"anker":skala["anker"][::-1]},{"anker":[]},{"anker":[[True,"#abcdef"]]+skala["anker"][1:]},{"anker":[[-1,"#abcdef"]]+skala["anker"][1:]}):
            await mod.ws_ansicht_save(hass,conn,{**auftrag,"profile_revision":revision+1,feld:falsch})
            assert conn.error=="invalid_view" and Store.writes==schreiben
    gespeichert=mod.lade_ansichtsprofile(Store.data["thermobuilder.fixture.ansicht"])
    assert mod.ansichtsprofil(gespeichert,rt.model)["humidityScale"]["anker"][1]==[55,"#ffffff"]
    assert mod.ansichtsprofil(gespeichert,rt.model)["co2Scale"]["anker"][-1]==[2200,"#ff0000"]
    assert rt.revision==7
    print("PASS independent humidity and CO2 view profiles, reload, revision conflicts, strict bounds, unchanged camera and model")
    vorher=mod.ansichtsprofil(rt.ansichtsprofile,rt.model).copy()
    groessen={"sonne":250,"mond":50}
    auftrag={"id":8,"model_revision":7,"profile_revision":vorher["revision"],"skyIconSizes":groessen}
    await mod.ws_ansicht_save(hass,conn,auftrag)
    assert conn.error is None and conn.result["revision"]==vorher["revision"]+1
    assert conn.result["skyIconSizes"]==groessen
    assert all(conn.result[key]==wert for key,wert in vorher.items() if key!="revision")
    schreiben=Store.writes
    await mod.ws_ansicht_save(hass,conn,auftrag)
    assert conn.error=="conflict" and Store.writes==schreiben
    for falsch in ({"sonne":True,"mond":50},{"sonne":49,"mond":100},{"sonne":100,"mond":251},{"sonne":55.5,"mond":100},{"sonne":100}):
        await mod.ws_ansicht_save(hass,conn,{**auftrag,"profile_revision":vorher["revision"]+1,"skyIconSizes":falsch})
        assert conn.error=="invalid_view" and Store.writes==schreiben
    gespeichert=mod.lade_ansichtsprofile(Store.data["thermobuilder.fixture.ansicht"])
    assert mod.ansichtsprofil(gespeichert,rt.model)["skyIconSizes"]==groessen and rt.revision==7
    print("PASS independent bounded sky icon sizes, profile reload and conflicts, all other views and model untouched")
    vorher=mod.ansichtsprofil(rt.ansichtsprofile,rt.model).copy()
    darstellung={"theme":"tageslauf","overlay":"humidity","presentation":False,"skyPaths":False,"importMarkers":True,"railing":"1.2","wallOpacity":20,"doorOpacity":80}
    auftrag={"id":9,"model_revision":7,"profile_revision":vorher["revision"],"studioDisplay":darstellung}
    await mod.ws_ansicht_save(hass,conn,auftrag)
    assert conn.error is None and conn.result["studioDisplay"]==darstellung and conn.result["revision"]==vorher["revision"]+1
    assert all(conn.result[key]==wert for key,wert in vorher.items() if key!="revision")
    schreiben=Store.writes
    await mod.ws_ansicht_save(hass,conn,auftrag)
    assert conn.error=="conflict" and Store.writes==schreiben
    for falsch in ({**darstellung,"wallOpacity":0},{**darstellung,"doorOpacity":110},{**darstellung,"doorOpacity":35},{**darstellung,"wallOpacity":"20"},{**darstellung,"wallOpacity":True},{k:v for k,v in darstellung.items() if k not in ("wallOpacity","doorOpacity")},{**darstellung,"theme":"unknown"},{**darstellung,"presentation":0},{**darstellung,"railing":1.2},{**darstellung,"overlay":"unknown"},{**darstellung,"other":True},{"theme":"neon"}):
        await mod.ws_ansicht_save(hass,conn,{**auftrag,"profile_revision":vorher["revision"]+1,"studioDisplay":falsch})
        assert conn.error=="invalid_view" and Store.writes==schreiben
    gespeichert=mod.lade_ansichtsprofile(Store.data["thermobuilder.fixture.ansicht"])
    assert mod.ansichtsprofil(gespeichert,rt.model)["studioDisplay"]==darstellung and rt.revision==7
    alte_darstellung={k:v for k,v in darstellung.items() if k not in ("wallOpacity","doorOpacity")}
    scope=mod.ansicht_scope(rt.model)
    alt=mod.lade_ansichtsprofile({"profiles": {scope:{"revision": 1,"studioDisplay":alte_darstellung}}})
    assert mod.ansichtsprofil(alt,rt.model)["studioDisplay"]=={**alte_darstellung,"wallOpacity":20,"doorOpacity":30}

    planer={"heat":True,"arrows":True,"measure":False,"snap":True,"gridMode":"free","gridCm":5,"joinThickness":15,"view":"both","side":"inside","temperatureMode":"live"}
    vorher=mod.ansichtsprofil(rt.ansichtsprofile,rt.model)
    auftrag={"id":10,"model_revision":7,"profile_revision":vorher["revision"],"planerDisplay":planer}
    await mod.ws_ansicht_save(hass,conn,auftrag)
    assert conn.error is None and conn.result["planerDisplay"]==planer and conn.result["revision"]==vorher["revision"]+1
    assert conn.result["studioDisplay"]==darstellung and rt.revision==7
    await mod.ws_ansicht_save(hass,conn,auftrag)
    assert conn.error=="conflict"
    for falsch in ({**planer,"temperatureMode":"invalid"},{**planer,"geometryLocked":True},{**planer,"gridCm":True}):
        await mod.ws_ansicht_save(hass,conn,{**auftrag,"profile_revision":vorher["revision"]+1,"planerDisplay":falsch})
        assert conn.error=="invalid_view"
    assert mod.ansichtsprofil(mod.lade_ansichtsprofile(Store.data["thermobuilder.fixture.ansicht"]),rt.model)["planerDisplay"]==planer and rt.revision==7
    print("PASS strict Studio explicit display preferences, exact revision and reload without model writes")

    vorher=mod.ansichtsprofil(rt.ansichtsprofile,rt.model).copy()
    umgebung={"version":1,"typ":"hochhaus","geschosse":5,"eigenesGeschoss":4,"geschossHoehe":3.1,"umgebung":[{"id":"neutral-tree","art":"baum","x":3,"y":-5,"breite":2,"tiefe":2,"hoehe":4,"winkel":0}]}
    kontext={"modus":"hochhaus","umgebung":umgebung}
    auftrag={"id":11,"model_revision":7,"profile_revision":vorher["revision"],"buildingContext":kontext}
    await mod.ws_ansicht_save(hass,conn,auftrag)
    assert conn.error is None and conn.result["buildingContext"]==kontext and conn.result["revision"]==vorher["revision"]+1
    assert all(conn.result[key]==wert for key,wert in vorher.items() if key!="revision") and rt.revision==7
    schreiben=Store.writes
    await mod.ws_ansicht_save(hass,conn,auftrag)
    assert conn.error=="conflict" and Store.writes==schreiben
    for falsch in ({"modus":"hochhaus","umgebung":None},{"modus":"mehrfamilienhaus","umgebung":umgebung},{"modus":"aus","umgebung":{**umgebung,"eigenesGeschoss":5}},{"modus":"aus","umgebung":{**umgebung,"umgebung":[{**umgebung["umgebung"][0],"x":501}]}},{"modus":"aus","umgebung":{**umgebung,"extra":"discard"}},{"modus":"aus","umgebung":{**umgebung,"umgebung":[{**umgebung["umgebung"][0],"extra":"discard"}]}}):
        await mod.ws_ansicht_save(hass,conn,{**auftrag,"profile_revision":vorher["revision"]+1,"buildingContext":falsch})
        assert conn.error=="invalid_view" and Store.writes==schreiben
    gespeichert=mod.lade_ansichtsprofile(Store.data["thermobuilder.fixture.ansicht"])
    assert mod.ansichtsprofil(gespeichert,rt.model)["buildingContext"]==kontext and rt.revision==7
    assert "buildingContext" not in mod.ansichtsprofil(gespeichert,rt.model,"b"*64)
    print("PASS revisioned building context HA storage, reload, rejection, project isolation, no model writes")

    # Use a valid thermal model for actual revision-safe metadata editing and profile migration.
    async def executor(fn, *args):
        return fn(*args)
    hass.async_add_executor_job = executor
    rt.model.update(version=1, outside=-10, currentOutside=5, flow=55, **{'return':45}, outsideSensor='', components=[])
    rt.model['rooms'][0].update(name='Neutral', rects=[[0,0,4,3]], temp=20, actual=20, air=.5, ceilU=1.25,ceilT=15,floorU=2.5,floorT=20,walls={},confirmed=False,sensor='',thermostat='')
    rt.model['geometryImportIssues']=[{'id':'review-one','severity':'warning','message':'Neutrale Prüfung','room':'one'}]
    old_scope=mod.project_scope(rt.model)
    await mod.ws_model_metadata(hass,conn,{'id':9,'revision':7,'patch':{'op':'rename','value':'Neuer Name'}})
    assert conn.error is None, conn.error
    assert rt.revision==8 and rt.model['name']=='Neuer Name' and old_scope in rt.studio_profiles
    assert mod.ansichtsprofil(rt.ansichtsprofile, rt.model, mod.profil_schluessel(rt, "view"))['camera'] == kamera
    assert rt.studio_profiles[mod.profil_schluessel(rt, "bindings")]['bindings']['consumers'][0]['power']=='sensor.w'
    await mod.ws_studio_get(hass,conn,{'id':10})
    assert conn.result['model_revision']==8 and conn.result['profile_revision']==1
    await mod.ws_model_metadata(hass,conn,{'id':11,'revision':7,'patch':{'op':'rename','value':'Konflikt'}})
    assert conn.error=='conflict' and rt.model['name']=='Neuer Name'
    await mod.ws_model_metadata(hass,conn,{'id':12,'revision':8,'patch':{'op':'review_import','value':'review-one'}})
    assert conn.error is None and rt.revision==9 and rt.model['geometryImportIssues'][0]['severity']=='info'
    assert 'Neutrale Prüfung' in rt.model['geometryImportIssues'][0]['message']
    import copy
    context_a=mod.projektkontext(rt)["active"]
    original=copy.deepcopy(rt.model)
    # Nine distinct room sets must not consume any new profile slots.
    for i in range(9):
        neuer=copy.deepcopy(rt.model)
        neuer['rooms'].append({**copy.deepcopy(original['rooms'][0]),'id':f'added{i}','name':f'Neutral {i}','rects':[[10+5*i,0,4,3]]})
        await mod.ws_save(hass,conn,{"id":5,"revision":rt.revision,"model":neuer,"project_target":context_a})
        assert conn.error is None,conn.error
        await mod.ws_get(hass,conn,{"id":6})
        assert conn.result['project_id']==context_a and conn.result['view_profile']['camera']==kamera
        await mod.ws_studio_get(hass,conn,{"id":7})
        assert conn.result['bindings']['consumers'][0]['power']=='sensor.w'
        assert len(rt.ansichtsprofile)==len(rt.studio_profiles)==1
    # Remove the bound room, keeping its dormant records; restore it afterwards.
    removed=copy.deepcopy(rt.model); removed['rooms']=[r for r in removed['rooms'] if r['id']!='one']; removed.pop('geometryImportIssues',None)
    await mod.ws_save(hass,conn,{"id":5,"revision":rt.revision,"model":removed,"project_target":context_a})
    assert conn.error is None,conn.error
    await mod.ws_studio_get(hass,conn,{"id":7})
    assert conn.result['bindings']['consumers']==[]
    await mod.ws_get(hass,conn,{"id":6})
    assert conn.result['view_profile']['thermostatLinks']=={}
    await mod.ws_save(hass,conn,{"id":5,"revision":rt.revision,"model":original,"project_target":context_a})
    assert conn.error is None,conn.error
    await mod.ws_studio_get(hass,conn,{"id":7})
    assert conn.result['bindings']['consumers'][0]['power']=='sensor.w'
    # Explicit project replacement uses a new identity even with identical room IDs.
    other={**original,'name':'Other'}; context_b='b'*64
    await mod.ws_save(hass,conn,{"id":5,"revision":rt.revision,"model":other,"project_target":"new:"+context_b})
    assert conn.error is None and conn.result['project_id']==context_b and conn.result['view_profile']=={'revision':0,'camera':None}
    await mod.ws_studio_get(hass,conn,{"id":4})
    assert conn.result["bindings"] is None
    await mod.ws_ansicht_save(hass,conn,{"id":9,"model_revision":rt.revision,"profile_revision":0,"camera":{"modus":"plan","winkel":33,"neigung":45}})
    assert conn.error is None
    await mod.ws_studio_save(hass,conn,{"id":9,"model_revision":rt.revision,"profile_revision":0,"bindings":{"co2":{"one":"sensor.co2_b"}}})
    assert conn.error is None
    await mod.ws_save(hass,conn,{"id":5,"revision":rt.revision,"model":original,"project_target":context_a})
    assert conn.error is None and conn.result['view_profile']['camera']==kamera
    # Same model and context survive HA restart; no legacy key recomputation.
    saved=Store.data['thermobuilder.fixture'];rt.model=mod.validate(saved['model']);rt.project_context=mod.lade_projektkontext(saved,rt.model)
    assert mod.projektkontext(rt)['active']==context_a
    await mod.ws_studio_get(hass,conn,{"id":7});assert conn.result['bindings']['consumers'][0]['power']=='sensor.w'
    await mod.ws_save(hass,conn,{"id":5,"revision":rt.revision,"model":other,"project_target":context_b})
    assert conn.error is None and conn.result['view_profile']['camera']['winkel']==33
    await mod.ws_studio_get(hass,conn,{"id":7});assert conn.result['bindings']['co2']['one']=='sensor.co2_b'
    await mod.ws_save(hass,conn,{"id":5,"revision":rt.revision,"model":original,"project_target":context_a})
    assert conn.error is None and conn.result['view_profile']['camera']==kamera
    print('PASS stable private identities through nine room additions, deletion/undo, rename, restart and two projects with overlapping room IDs.')
    before = len(calls)
    assert await mod.async_setup_entry(hass, entry)
    assert len(calls) == before  # same entry cannot register twice
    fail_unload = True
    assert not await mod.async_unload_entry(hass, entry)
    assert registered == {card_url}
    assert panels and mod.get_runtime(hass) is entry.runtime_data
    fail_unload = False
    version = "9.8.7"
    assert await mod.async_unload_entry(hass, entry)
    assert not registered and not panels and mod.get_runtime(hass) is None
    assert calls.count(("remove", card_url)) == 1  # remove the previously registered URL
    before = len(calls)
    assert await mod.async_unload_entry(hass, entry)
    assert len(calls) == before  # repeat unload cannot remove an absent URL
    assert await mod.async_setup_entry(hass, entry)
    new_url = "/thermobuilder-assets/native-card.js?v=9.8.7"
    assert registered == {new_url}
    assert entry.runtime_data.model['name'] == 'Neuer Name'
    assert mod.ansichtsprofil(entry.runtime_data.ansichtsprofile, entry.runtime_data.model, mod.profil_schluessel(entry.runtime_data, 'view'))['camera'] == kamera
    assert entry.runtime_data.model['geometryImportIssues'][0]['severity'] == 'info'
    await mod.ws_studio_get(hass, conn, {"id":5})
    assert conn.result["profile_revision"] == 1
    assert conn.result["bindings"]["consumers"][0]["label"] == "Neutral"
    assert panels[mod.DOMAIN]["module_url"] == "/thermobuilder-assets/panel.js?v=9.8.7"
    assert await mod.async_unload_entry(hass, entry)
    assert calls.count(("add", new_url)) == calls.count(("remove", new_url)) == 1
    assert calls.count(("static",)) == 1
    fail_panel = True
    try:
        await mod.async_setup_entry(hass, entry)
    except RuntimeError as err:
        assert str(err) == "synthetic setup failure"
    else:
        raise AssertionError("Expected failed panel setup")
    assert not registered  # do not register JS until the entry setup succeeds
    fail_panel = False
    assert await mod.async_setup_entry(hass, entry)
    assert registered == {new_url}
    assert await mod.async_unload_entry(hass, entry)
    assert not registered and not panels
    assert {call[1] for call in calls if call[0] == "ws"} == {"ws_get", "ws_save", "ws_studio_get", "ws_studio_save", "ws_model_metadata", "ws_frontend_version", "ws_ansicht_save", "ws_versionshinweis"}
    print("PASS HA frontend: automatic native card registration from manifest; idempotent entry setup/unload, failed unload, exact URL cleanup, upgraded version, retry after failed setup, once-per-HA-run static assets; admin panel preserved.")

asyncio.run(main())


class ProfilVerbindung:
    def __init__(self):
        self.antworten = []

    def send_result(self, mid, result):
        self.antworten.append(("result", mid, result))

    def send_error(self, mid, code, message):
        self.antworten.append(("error", mid, code, message))


def neutraler_waermeraum(raum_id="one"):
    return mod.validate({"version":1,"name":"Neutral","outside":-10,"currentOutside":5,"flow":55,"return":45,
                        "outsideSensor":"sensor.out","components":[],"rooms":[{"id":raum_id,"name":"Neutral",
                            "rects":[[0,0,4,3]],"h":2.9,"temp":20,"actual":20,"air":.5,"ceilU":1.25,
                            "ceilT":15,"floorU":2.5,"floorT":20,"walls":{},"confirmed":False,
                            "sensor":"sensor.room","thermostat":""}]})


def neutraler_profillauf():
    async def executor(fn, *args):
        return fn(*args)
    hass = SimpleNamespace(data={}, async_add_executor_job=executor,
                           config=SimpleNamespace(units=SimpleNamespace(temperature_unit="°C")),
                           states={"sensor.room":SimpleNamespace(state="20", attributes={"unit_of_measurement":"°C", "alternative":25}),
                                   "sensor.out":SimpleNamespace(state="5",attributes={"unit_of_measurement":"°C"})})
    runtime=mod.Runtime(hass, SimpleNamespace(entry_id="profile-fixture"))
    runtime.model=neutraler_waermeraum()
    runtime.project_context=mod.lade_projektkontext(None, runtime.model)
    runtime.revision=7
    hass.data[mod.DOMAIN]={"profile-fixture":runtime}
    verbindung=ProfilVerbindung()
    return hass,runtime,verbindung


async def test_profil_waermeaktualisierung():
    hass,runtime,verbindung=neutraler_profillauf()
    aktualisierungen=[]
    async def refresh():
        # A committed profile and success ACK exist before the calculation starts.
        assert not runtime.lock.locked()
        assert verbindung.antworten[-1][:2]==("result", 2 if not aktualisierungen else 5)
        aktualisierungen.append(await runtime.update())
    runtime.coordinator.async_request_refresh=refresh
    vorher=await runtime.update()
    assert vorher["one"]["room_temperature"]==20
    quelle={"entitaet":"sensor.room","attribut":"alternative","einheit":"°C"}
    bindings={"measurementSources":{"room|one|sensor":quelle}}
    auftrag={"id":2,"model_revision":7,"profile_revision":0,"bindings":bindings}
    await mod.ws_studio_save(hass,verbindung,auftrag)
    assert verbindung.antworten[-1][2]["profile_revision"]==1 and runtime.revision==7
    assert len(aktualisierungen)==1 and aktualisierungen[0]["one"]["room_temperature"]==25
    assert aktualisierungen[0]["one"]["load"]!=vorher["one"]["load"]
    await mod.ws_studio_save(hass,verbindung,{**auftrag,"id":3,"profile_revision":1})
    assert verbindung.antworten[-1][2]["unchanged"] is True and len(aktualisierungen)==1
    # A display-only consumer binding and view preference do not alter heat sources.
    weitere={**bindings,"consumers":[{"id":"load","room":"one","label":"Neutral","power":"sensor.w"}]}
    await mod.ws_studio_save(hass,verbindung,{**auftrag,"id":4,"profile_revision":1,"bindings":weitere})
    assert verbindung.antworten[-1][2]["profile_revision"]==2 and len(aktualisierungen)==1
    await mod.ws_ansicht_save(hass,verbindung,{"id":6,"model_revision":7,"profile_revision":0,
                                              "camera":{"modus":"plan","winkel":33,"neigung":45}})
    assert len(aktualisierungen)==1
    await mod.ws_studio_save(hass,verbindung,{**auftrag,"id":5,"profile_revision":2,"bindings":{"consumers":weitere["consumers"]}})
    assert verbindung.antworten[-1][2]["profile_revision"]==3 and runtime.revision==7
    assert len(aktualisierungen)==2 and aktualisierungen[-1]["one"]["room_temperature"]==20
    assert aktualisierungen[-1]==vorher
    print("PASS profile source 20 -> 25 -> 20 C refreshes real HA calculation immediately after acknowledged saves, no unrelated refresh.")


asyncio.run(test_profil_waermeaktualisierung())


async def test_profil_speicherfehler():
    hass,runtime,verbindung=neutraler_profillauf()
    aktualisierungen=[]
    async def refresh():
        aktualisierungen.append(await runtime.update())
    runtime.coordinator.async_request_refresh=refresh
    quelle={"entitaet":"sensor.room","attribut":"alternative","einheit":"°C"}
    bindings={"measurementSources":{"room|one|sensor":quelle}}
    auftrag={"id":9,"model_revision":7,"profile_revision":0,"bindings":bindings}
    await mod.ws_studio_save(hass,verbindung,auftrag)
    assert verbindung.antworten[-1][2]["profile_revision"]==1 and len(aktualisierungen)==1
    vorher=runtime.studio_profiles
    gespeichert=Store.data[runtime.studio_store.key]
    speichern=runtime.studio_store.async_save
    fehleranzahl=[]
    async def fehler(_wert):
        fehleranzahl.append(1)
        raise OSError("synthetic write failure")
    runtime.studio_store.async_save=fehler
    fehlgeschlagen={**auftrag,"id":10,"profile_revision":1,"bindings":{}}
    antworten_vorher=len(verbindung.antworten)
    await mod.ws_studio_save(hass,verbindung,fehlgeschlagen)
    assert verbindung.antworten[antworten_vorher:]==[("error",10,"save_failed","Zuordnungen nicht gespeichert. Entwurf behalten, Studio neu laden.")]
    assert len(fehleranzahl)==1 and len(aktualisierungen)==1
    assert runtime.revision==7 and runtime.studio_profiles is vorher and Store.data[runtime.studio_store.key] is gespeichert
    await mod.ws_studio_get(hass,verbindung,{"id":11})
    assert verbindung.antworten[-1][2]["profile_revision"]==1
    assert verbindung.antworten[-1][2]["bindings"]["measurementSources"]==bindings["measurementSources"]
    runtime.studio_store.async_save=speichern
    await mod.ws_studio_save(hass,verbindung,fehlgeschlagen)
    assert verbindung.antworten[-1][2]["profile_revision"]==2 and len(aktualisierungen)==2
    assert aktualisierungen[-1]["one"]["room_temperature"]==20
    assert Store.data[runtime.studio_store.key]["profiles"]==runtime.studio_profiles
    print("PASS failed profile write returns explicit save_failed, keeps revision/profile and allows manual retry with same revision.")


asyncio.run(test_profil_speicherfehler())


async def test_profil_und_projektrevision_im_executor():
    hass,runtime,verbindung=neutraler_profillauf()
    gestartet=asyncio.Event()
    freigabe=asyncio.Event()
    berechnungen=[]
    aktualisierungen=[]
    async def executor(fn, *args):
        if fn is mod.calculate:
            berechnungen.append((args[0],args[1]))
            if not gestartet.is_set():
                gestartet.set()
                await freigabe.wait()
        return fn(*args)
    async def refresh():
        # The real coordinator queues/debounces a new refresh during a running
        # update. This fake records the request; the blocked update owns the result.
        assert not runtime.lock.locked()
        aktualisierungen.append(runtime.revision)
    hass.async_add_executor_job=executor
    runtime.coordinator.async_request_refresh=refresh

    async def starte_update():
        gestartet.clear()
        freigabe.clear()
        berechnungen.clear()
        task=asyncio.create_task(runtime.update())
        await asyncio.wait_for(gestartet.wait(),timeout=3)
        return task

    task=await starte_update()
    altmodell=runtime.model
    neues_projekt="b"*64
    neuer_raum=neutraler_waermeraum("two")
    await mod.ws_save(hass,verbindung,{"id":12,"revision":7,"model":neuer_raum,"project_target":"new:"+neues_projekt})
    assert verbindung.antworten[-1][:2]==("result",12)
    assert verbindung.antworten[-1][2]["revision"]==8 and runtime.revision==8
    assert mod.projektkontext(runtime)["active"]==neues_projekt and aktualisierungen==[8]
    freigabe.set()
    resultat=await asyncio.wait_for(task,timeout=3)
    assert set(resultat)=={"two","__total__"} and len(berechnungen)==2
    assert berechnungen[0][0] is altmodell and berechnungen[1][0] is runtime.model
    assert resultat==await runtime.update()

    task=await starte_update()
    quelle={"entitaet":"sensor.room","attribut":"alternative","einheit":"°C"}
    bindings={"measurementSources":{"room|two|sensor":quelle}}
    await mod.ws_studio_save(hass,verbindung,{"id":13,"model_revision":8,"profile_revision":0,"bindings":bindings})
    assert verbindung.antworten[-1][2]["profile_revision"]==1 and aktualisierungen==[8,8]
    freigabe.set()
    resultat=await asyncio.wait_for(task,timeout=3)
    assert resultat["two"]["room_temperature"]==25 and len(berechnungen)==2
    assert [temperaturen["two"] for _,temperaturen in berechnungen]==[20,25]
    assert resultat==await runtime.update()

    task=await starte_update()
    weitere={**bindings,"consumers":[{"id":"load","room":"two","label":"Neutral","power":"sensor.w"}]}
    await mod.ws_studio_save(hass,verbindung,{"id":14,"model_revision":8,"profile_revision":1,"bindings":weitere})
    assert verbindung.antworten[-1][2]["profile_revision"]==2 and aktualisierungen==[8,8]
    freigabe.set()
    assert await asyncio.wait_for(task,timeout=3)==resultat
    assert len(berechnungen)==1
    print("PASS blocked executor retries old-project and changed-thermal-source snapshots; stable/display-only snapshots do not recalculate.")


asyncio.run(test_profil_und_projektrevision_im_executor())


async def test_projekt_speicher_lebenszyklus():
    # Old requests may be validating outside the Runtime lock. A successful
    # unload/reload must never leave them writing to the replacement Store.
    hass = SimpleNamespace(data={}, http=SimpleNamespace(async_register_static_paths=static_paths),
                           config_entries=SimpleNamespace(async_forward_entry_setups=forward, async_unload_platforms=unload))
    entry = SimpleNamespace(entry_id='lifecycle-fixture')
    verbindung = ProfilVerbindung()
    async def executor(fn, *args):
        return fn(*args)
    hass.async_add_executor_job = executor
    assert await mod.async_setup(hass, {})
    assert await mod.async_setup_entry(hass, entry)
    original = neutraler_waermeraum()
    await mod.ws_save(hass, verbindung, {'id': 1, 'revision': 0, 'model': original})
    assert verbindung.antworten[-1][2]['revision'] == 1
    alte_runtime = mod.get_runtime(hass)
    begonnen, freigabe = asyncio.Event(), asyncio.Event()
    async def langsame_validierung(fn, *args):
        if fn is mod.validate and not begonnen.is_set():
            begonnen.set()
            await freigabe.wait()
        return fn(*args)
    hass.async_add_executor_job = langsame_validierung
    alter_auftrag = asyncio.create_task(mod.ws_save(hass, verbindung, {
        'id': 2, 'revision': 1, 'model': {**original, 'name': 'Alter offener Stand'}}))
    await asyncio.wait_for(begonnen.wait(), timeout=3)
    assert await mod.async_unload_entry(hass, entry)
    assert await mod.async_setup_entry(hass, entry)
    neue_runtime = mod.get_runtime(hass)
    assert neue_runtime is not alte_runtime and neue_runtime.revision == 1
    await mod.ws_save(hass, verbindung, {
        'id': 3, 'revision': 1, 'model': {**original, 'name': 'Neuer Stand'}})
    assert verbindung.antworten[-1][:2] == ('result', 3)
    assert verbindung.antworten[-1][2]['revision'] == 2
    schreiben = Store.writes
    freigabe.set()
    await asyncio.wait_for(alter_auftrag, timeout=3)
    assert verbindung.antworten[-1][:3] == ('error', 2, 'not_loaded')
    assert Store.writes == schreiben
    assert Store.data[neue_runtime.store.key]['model'] == neue_runtime.model
    assert neue_runtime.model['name'] == 'Neuer Stand'
    assert await mod.async_unload_entry(hass, entry)
    assert await mod.async_setup_entry(hass, entry)
    assert mod.get_runtime(hass).model == neue_runtime.model and mod.get_runtime(hass).revision == 2

    # A Store write that already owns the lock is allowed to finish before
    # unload succeeds. All requests queued behind unload must fail explicitly.
    runtime = mod.get_runtime(hass)
    speichern = runtime.store.async_save
    schreiben_begonnen, schreiben_freigabe = asyncio.Event(), asyncio.Event()
    async def langsames_speichern(wert):
        schreiben_begonnen.set()
        await schreiben_freigabe.wait()
        await speichern(wert)
    runtime.store.async_save = langsames_speichern
    laufender_save = asyncio.create_task(mod.ws_save(hass, verbindung, {
        'id': 4, 'revision': 2, 'model': {**runtime.model, 'name': 'Commit vor Entladung'}}))
    await asyncio.wait_for(schreiben_begonnen.wait(), timeout=3)
    entladen = asyncio.create_task(mod.async_unload_entry(hass, entry))
    await asyncio.sleep(0)
    assert not entladen.done() and mod.get_runtime(hass) is runtime
    wartende_profilanfrage = asyncio.create_task(mod.ws_studio_save(hass, verbindung, {
        'id': 5, 'model_revision': 3, 'profile_revision': 0, 'bindings': {}}))
    wartende_ansichtsanfrage = asyncio.create_task(mod.ws_ansicht_save(hass, verbindung, {
        'id': 6, 'model_revision': 3, 'profile_revision': 0, 'camera': {'modus': 'plan', 'winkel': 0, 'neigung': 45}}))
    wartende_metadatenanfrage = asyncio.create_task(mod.ws_model_metadata(hass, verbindung, {
        'id': 7, 'revision': 3, 'patch': {'op': 'rename', 'value': 'Nicht übernehmen'}}))
    await asyncio.sleep(0)
    assert not laufender_save.done() and not entladen.done()
    schreiben_freigabe.set()
    await asyncio.wait_for(asyncio.gather(laufender_save, entladen, wartende_profilanfrage,
                                           wartende_ansichtsanfrage, wartende_metadatenanfrage), timeout=3)
    antworten = {a[1]: a for a in verbindung.antworten}
    assert antworten[4][:2] == ('result', 4) and antworten[4][2]['revision'] == 3
    assert all(antworten[i][:3] == ('error', i, 'not_loaded') for i in (5,6,7))
    assert runtime.studio_store.key not in Store.data and runtime.ansicht_store.key not in Store.data
    assert await mod.async_setup_entry(hass, entry)
    assert mod.get_runtime(hass).model['name'] == 'Commit vor Entladung'
    assert mod.get_runtime(hass).revision == 3
    assert await mod.async_unload_entry(hass, entry)
    print('PASS #208 old validation rejects after reload; started write drains before unload; queued writes reject; Store and restart agree.')


asyncio.run(test_projekt_speicher_lebenszyklus())


async def test_profilgroesse_und_rundlauf():
    hass = SimpleNamespace(data={}, http=SimpleNamespace(async_register_static_paths=static_paths),
                           config_entries=SimpleNamespace(async_forward_entry_setups=forward, async_unload_platforms=unload))
    entry = SimpleNamespace(entry_id='budget-fixture')
    verbindung = ProfilVerbindung()
    async def executor(fn, *args):
        return fn(*args)
    hass.async_add_executor_job = executor
    assert await mod.async_setup(hass, {})
    assert await mod.async_setup_entry(hass, entry)
    await mod.ws_save(hass, verbindung, {'id': 1, 'revision': 0, 'model': neutraler_waermeraum('r0')})
    runtime = mod.get_runtime(hass)
    size = lambda x: len(json.dumps(x, ensure_ascii=False).encode('utf-8'))
    # Before normalization 33,413 bytes (the documented issue); filling
    # default device labels would exceed the 60,000 byte storage budget.
    raw = {'devices': [{'entity': 'light.'+str(i).zfill(3)+'x'*111, 'room': 'r0', 'kind': 'light'} for i in range(200)]}
    canonical = {'co2':{}, 'energy':{}, 'energyCounters':{}, 'devices': [{**d, 'label':d['entity']} for d in raw['devices']], 'consumers': []}
    assert size(raw) == 33413 and size(canonical) == 60077
    schreiben = Store.writes
    auftrag = {'id': 2, 'model_revision': 1, 'profile_revision': 0, 'bindings': raw}
    await mod.ws_studio_save(hass, verbindung, auftrag)
    assert verbindung.antworten[-1][:3] == ('error', 2, 'invalid_bindings')
    assert '60.000 Byte' in verbindung.antworten[-1][3] and Store.writes == schreiben
    assert runtime.studio_profiles == {}
    # 59,999, 60,000 and 60,001 normalized UTF-8 bytes with Unicode labels.
    for id_, label_text, erwartet in [(3,'ä'*21,59999),(4,'ä'*21+'x',60000),(5,'ä'*22,60001)]:
        payload = {'devices': [{**raw['devices'][0], 'label':label_text}, *raw['devices'][1:]]}
        norm = {**canonical, 'devices':[{**canonical['devices'][0], 'label': label_text}, *canonical['devices'][1:]]}
        assert size(norm) == erwartet and size(payload) < 60000
        revision = id_-3 if id_ < 5 else 2
        schreiben = Store.writes
        await mod.ws_studio_save(hass, verbindung, {**auftrag, 'id': id_, 'profile_revision': revision, 'bindings': payload})
        if erwartet > 60000:
            assert verbindung.antworten[-1][:3] == ('error', id_, 'invalid_bindings')
            assert Store.writes == schreiben
        else:
            assert verbindung.antworten[-1][2]['bindings'] == norm
            assert verbindung.antworten[-1][2]['profile_revision'] == revision+1
            await mod.ws_studio_get(hass, verbindung, {'id': id_+10})
            assert verbindung.antworten[-1][2]['bindings'] == norm
            schreiben = Store.writes
            await mod.ws_studio_save(hass, verbindung, {**auftrag, 'id':id_+20, 'profile_revision': revision+1, 'bindings': norm})
            assert verbindung.antworten[-1][2]['unchanged'] is True and Store.writes == schreiben
    gespeichert = runtime.studio_profiles
    assert await mod.async_unload_entry(hass, entry)
    assert await mod.async_setup_entry(hass, entry)
    assert mod.get_runtime(hass).studio_profiles == gespeichert
    await mod.ws_studio_get(hass, verbindung, {'id': 30})
    assert verbindung.antworten[-1][2]['profile_revision'] == 2
    assert size(verbindung.antworten[-1][2]['bindings']) == 60000
    assert await mod.async_unload_entry(hass, entry)
    print('PASS #209 normalized 33,413 -> 60,077 bytes rejected, 59,999/60,000 accepted, 60,001 rejected; roundtrip + restart.')


asyncio.run(test_profilgroesse_und_rundlauf())


async def test_metadaten_unveraendert_ohne_vollpruefung():
    hass,runtime,verbindung = neutraler_profillauf()
    vorlage = neutraler_waermeraum()['rooms'][0]
    runtime.model = mod.validate({**runtime.model, 'rooms': [
        {**vorlage, 'id': f'r{i}', 'rects': [[i*5,0,4,3]]} for i in range(50)]})
    aufrufe = []
    async def executor(fn, *args):
        aufrufe.append(fn.__name__)
        return fn(*args)
    hass.async_add_executor_job = executor
    schreiben = Store.writes
    auftrag = {'id': 1, 'revision': 7, 'patch': {'op':'rename','value': runtime.model['name']}}
    for _ in range(20):
        await mod.ws_model_metadata(hass, verbindung, auftrag)
        assert verbindung.antworten[-1][2] == {'model': runtime.model, 'revision': 7, 'unchanged': True}
    assert not aufrufe and Store.writes == schreiben
    # Revision and malformed patch errors still reject without work.
    await mod.ws_model_metadata(hass, verbindung, {**auftrag,'revision':6})
    assert verbindung.antworten[-1][:3] == ('error',1,'conflict')
    await mod.ws_model_metadata(hass, verbindung, {**auftrag,'patch':{'op':'rename','value':''}})
    assert verbindung.antworten[-1][:3] == ('error',1,'invalid_metadata')
    assert not aufrufe and Store.writes == schreiben
    # Changed data must pass both full validations and persist atomically.
    await mod.ws_model_metadata(hass, verbindung, {**auftrag,'patch':{'op':'rename','value':'Neu'}})
    assert aufrufe.count('validate') == aufrufe.count('assert_room_review_locks') == 1
    assert verbindung.antworten[-1][2]['revision'] == 8 and runtime.model['name'] == 'Neu'
    assert Store.writes == schreiben+1 and Store.data[runtime.store.key]['model'] == runtime.model
    print('PASS #232 20 same metadata patches: full model and review-lock checks 20 -> 0; changed/invalid/stale paths verified.')


asyncio.run(test_metadaten_unveraendert_ohne_vollpruefung())


async def test_profilgroesse_mit_verborgenen_zuordnungen():
    hass,runtime,verbindung = neutraler_profillauf()
    raum = runtime.model['rooms'][0]
    runtime.model = mod.validate({**runtime.model,'rooms':[raum,{**raum,'id':'two','rects':[[5,0,4,3]]}]})
    runtime.project_context = mod.lade_projektkontext(None, runtime.model)
    store = runtime.studio_store
    size = lambda x: len(json.dumps(x, ensure_ascii=False).encode('utf-8'))
    raw = {'devices': [{'entity':'light.'+str(i).zfill(3)+'x'*111,'room':'two','kind':'light'} for i in range(200)]}
    raw['devices'][0] = {**raw['devices'][0], 'room':'one', 'label':'x'*40}
    raw['devices'][1]['label'] = 'x'*20
    raw['devices'][2]['label'] = 'x'*23
    # Three-character room IDs add 200 bytes to the first budget fixture.
    # Shorten three labels by 80 + 100 + 97 so the result is 60,000 bytes.
    output = {'co2':{}, 'energy':{}, 'energyCounters':{}, 'devices': [{**d,'label':d.get('label',d['entity'])} for d in raw['devices']], 'consumers': []}
    assert size(output) == 60000
    await mod.ws_studio_save(hass,verbindung,{'id':1,'model_revision':7,'profile_revision':0,'bindings':raw})
    assert verbindung.antworten[-1][:2] == ('result',1)
    vorher = runtime.studio_profiles
    assert size(verbindung.antworten[-1][2]['bindings']) == 60000
    speicherstand = Store.data[store.key]
    # Geometry edit removes a room; detached assignments are preserved in the
    # Store, invisible in the current Get projection. Growing the surviving
    # label by one byte would make the *merged stored* profile unreadable.
    await mod.ws_save(hass,verbindung,{'id':2,'revision':7,'model':{**runtime.model,'rooms':[raum]}})
    assert verbindung.antworten[-1][2]['revision'] == 8
    await mod.ws_studio_get(hass,verbindung,{'id':3})
    sichtbar = verbindung.antworten[-1][2]['bindings']
    assert len(sichtbar['devices']) == 1 and size(sichtbar) < 60000
    geaendert = {**sichtbar,'devices':[{**sichtbar['devices'][0],'label':sichtbar['devices'][0]['label']+'x'}]}
    schreiben = Store.writes
    await mod.ws_studio_save(hass,verbindung,{'id':4,'model_revision':8,'profile_revision':1,'bindings':geaendert})
    assert verbindung.antworten[-1][:3] == ('error',4,'invalid_bindings')
    assert '60.000 Byte' in verbindung.antworten[-1][3]
    assert Store.writes == schreiben and Store.data[store.key] is speicherstand and runtime.studio_profiles is vorher
    await mod.ws_studio_get(hass,verbindung,{'id':5})
    assert verbindung.antworten[-1][2] == {'model_revision':8,'profile_revision':1,'bindings':sichtbar}
    print('PASS #209 merged detached assignments cannot exceed storage limit or erase existing profile; visible GET remains unchanged.')


asyncio.run(test_profilgroesse_mit_verborgenen_zuordnungen())


async def test_veralteter_modellstand_ohne_validierung():
    hass, runtime, verbindung = neutraler_profillauf()
    vorlage = runtime.model['rooms'][0]
    runtime.model = mod.validate({**runtime.model, 'rooms': [
        {**vorlage, 'id': f'r{i}', 'rects': [[i*5, 0, 4, 3]]} for i in range(50)]})
    runtime.project_context = mod.lade_projektkontext(None, runtime.model)
    runtime.revision = 100
    aufrufe = []
    async def executor(fn, *args):
        aufrufe.append(fn.__name__)
        return fn(*args)
    hass.async_add_executor_job = executor
    schreiben = Store.writes
    auftrag = {'id': 1, 'revision': 99, 'model': runtime.model}
    for _ in range(10):
        await mod.ws_save(hass, verbindung, auftrag)
        assert verbindung.antworten[-1][:3] == ('error', 1, 'conflict')
    print(f'#161 stale: {aufrufe.count("validate")} validations for ten conflicts')
    assert not aufrufe and Store.writes == schreiben
    # Current requests still undergo full validation; invalid current data is rejected.
    await mod.ws_save(hass, verbindung, {**auftrag, 'id': 2, 'revision': 100, 'model': {}})
    assert verbindung.antworten[-1][:3] == ('error', 2, 'invalid_model')
    assert aufrufe.count('validate') == 1 and Store.writes == schreiben
    await mod.ws_save(hass, verbindung, {**auftrag, 'id': 3, 'revision': 100})
    assert verbindung.antworten[-1][2]['unchanged'] is True
    assert aufrufe.count('validate') == 2 and Store.writes == schreiben
    # Both requests start at a matching revision. A second request commits
    # while the first performs validation, so only the second may write.
    begonnen, freigabe = asyncio.Event(), asyncio.Event()
    altmodell = {**runtime.model, 'name': 'Alter Entwurf'}
    async def langsame_validierung(fn, *args):
        aufrufe.append(fn.__name__)
        if fn is mod.validate and args[0] is altmodell:
            begonnen.set()
            await freigabe.wait()
        return fn(*args)
    hass.async_add_executor_job = langsame_validierung
    alt = asyncio.create_task(mod.ws_save(hass, verbindung, {
        'id': 4, 'revision': 100, 'model': altmodell}))
    await asyncio.wait_for(begonnen.wait(), timeout=3)
    await mod.ws_save(hass, verbindung, {'id':5, 'revision':100,
                      'model':{**runtime.model, 'name':'Neuer Entwurf'}})
    assert verbindung.antworten[-1][2]['revision'] == 101
    freigabe.set()
    await asyncio.wait_for(alt, timeout=3)
    assert verbindung.antworten[-1][:3] == ('error', 4, 'conflict')
    assert runtime.revision == 101 and runtime.model['name'] == 'Neuer Entwurf'
    assert Store.writes == schreiben+1 and Store.data[runtime.store.key]['model'] == runtime.model
    print('PASS #161 stale revision prefilter 10 -> 0 full validations; current invalid/unchanged and concurrent commit verified.')


asyncio.run(test_veralteter_modellstand_ohne_validierung())


def test_rollladenoeffnungs_index():
    vorlage = neutraler_waermeraum()
    raum = vorlage['rooms'][0]
    raeume = [{**raum, 'id': f'r{i}', 'rects': [[(i%10)*25,(i//10)*6,20,3]]} for i in range(50)]
    fenster = [{'id':f'w{i}_{j}', 'room':f'r{i}', 'wall':'n0', 'type':'window', 'offset':j*1.5,
                'width':1, 'height':1, 'sill':1, 'u':1.5} for i in range(50) for j in range(10)]
    modell = mod.validate({**vorlage, 'rooms':raeume, 'components':fenster})
    class Zaehlliste(list):
        durchlaeufe = besuche = 0
        def __iter__(self):
            self.durchlaeufe += 1
            for element in super().__iter__():
                self.besuche += 1
                yield element
    bauteile = Zaehlliste(modell['components'])
    modell = {**modell, 'components':bauteile}
    marker = [{'id':f'rollo{i}', 'room':f'r{i//10}', 'kind':'cover', 'label':f'Rollo {i}',
               'positionCm':[100,100,120], 'entity':'', 'consumer':'',
               'coverOpenings':[f'w{i//10}_{i%10}']} for i in range(80)]
    roh = {'markers':marker}
    erwartet = {'co2':{}, 'energy':{}, 'energyCounters':{}, 'devices':[], 'consumers':[], 'markers':marker}
    assert mod.validate_bindings(roh, modell) == erwartet
    print(f'#160 {bauteile.durchlaeufe} opening scans, {bauteile.besuche} visits for 80 markers.')
    assert (bauteile.durchlaeufe, bauteile.besuche) == (1,500)
    # No opening-index scan when none of the markers specifies an opening.
    bauteile.durchlaeufe = bauteile.besuche = 0
    assert mod.validate_bindings({'markers':[{k:v for k,v in marker[0].items() if k != 'coverOpenings'}]}, modell)['markers'][0]['id'] == 'rollo0'
    assert (bauteile.durchlaeufe, bauteile.besuche) == (0,0)
    # The complete exact room/type/group/wall/top selection contract remains.
    gruppenfenster = [dict(c, groupId='g') if c['id'] in ('w0_0','w0_1') else c for c in fenster]
    gruppe = {**marker[0], 'coverOpenings':['w0_1','w0_0']}
    ziel = {**modell, 'components':gruppenfenster}
    assert mod.validate_bindings({'markers':[gruppe]}, ziel)['markers'] == [gruppe]
    def ablehnen(markers, projekt):
        try:
            mod.validate_bindings({'markers':markers}, projekt)
        except ValueError:
            return
        raise AssertionError('Invalid cover selection accepted')
    for ids in [['w1_0'], ['missing'], ['w0_0','w0_2'], ['w0_0','w0_0']]:
        ablehnen([{**gruppe,'coverOpenings':ids}], ziel)
    ablehnen([gruppe,{**marker[0],'id':'double'}], ziel)
    for aenderung in ({'wall':'s0'}, {'height':1.1}, {'type':'door'}):
        neu = {**ziel, 'components':[dict(c,**aenderung) if c['id']=='w0_1' else c for c in gruppenfenster]}
        ablehnen([gruppe],neu)
    # A model change must never reuse the previous request's room/opening index.
    ohne = {**ziel, 'components':[c for c in gruppenfenster if c['id']!='w0_1']}
    ablehnen([gruppe],ohne)
    assert mod.validate_bindings({'markers':[gruppe]}, ohne, strict_locations=False)['markers'] == [gruppe]
    assert mod.validate_bindings({'markers':[gruppe]}, ziel)['markers'] == [gruppe]
    print('PASS #160 80 -> 1 scans, 40,000 -> 500 visits; room/group/wall/height, double assignment, detached read and fresh index verified.')


test_rollladenoeffnungs_index()


async def test_ungueltiges_autoritatives_messprofil():
    hass, runtime, verbindung = neutraler_profillauf()
    assert (await runtime.update())['one']['room_temperature'] == 20
    scope = mod.profil_schluessel(runtime, 'bindings')
    quelle = {'entitaet':'sensor.room', 'attribut':'alternative', 'einheit':'°C'}
    gueltig = {'measurementSources':{'room|one|sensor':quelle}}
    speichern = {'id':1,'model_revision':7,'profile_revision':0,'bindings':gueltig}
    await mod.ws_studio_save(hass, verbindung, speichern)
    assert verbindung.antworten[-1][2]['profile_revision'] == 1
    assert (await runtime.update())['one']['room_temperature'] == 25
    # Corrupted stored device row unrelated to the temperature source.
    kaputt = {**gueltig,'devices':[{'entity':'switch.foo','room':'one','kind':'light'}]}
    gespeichert = {'profiles':{scope:{'revision':1,'bindings':kaputt}}}
    runtime.studio_profiles = mod.load_profiles(gespeichert)
    await mod.ws_studio_get(hass, verbindung, {'id':2})
    assert verbindung.antworten[-1][:3] == ('error',2,'invalid_profile')
    daten = await runtime.update()
    print('#211 invalid profile: room temperature',daten['one']['room_temperature'],daten['one']['temperature_status']['temps'])
    assert daten['one']['room_temperature'] is None
    assert daten['one']['temperature_status']['temps'] == 'invalid'
    # Truly independent model sources outside the profile stay available;
    # unbound room roles remain unbound rather than falsely reporting a fault.
    assert daten['one']['outdoor_temperature'] == 5
    assert daten['one']['outdoor_temperature_status'] == 'valid'
    assert daten['one']['temperature_status']['thermostats'] == 'unbound'
    assert runtime.studio_profiles[scope]['bindings'] == kaputt

    aktualisierungen = []
    async def refresh():
        assert not runtime.lock.locked()
        aktualisierungen.append(await runtime.update())
    runtime.coordinator.async_request_refresh = refresh
    # Repair to no explicit sources; even that must refresh immediately, since
    # invalid profile and absence have different semantics.
    await mod.ws_studio_save(hass, verbindung, {**speichern,'id':3,'profile_revision':1,'bindings':{}})
    assert verbindung.antworten[-1][2]['profile_revision'] == 2
    assert len(aktualisierungen) == 1 and aktualisierungen[-1]['one']['room_temperature'] == 20
    assert aktualisierungen[-1]['one']['temperature_status']['temps'] == 'valid'
    await mod.ws_studio_get(hass, verbindung, {'id':4})
    assert verbindung.antworten[-1][2]['profile_revision'] == 2

    # A calculation already using an old valid profile must not publish that
    # snapshot as current after the profile becomes invalid mid-executor.
    begonnen, freigabe = asyncio.Event(), asyncio.Event()
    berechnungen = []
    async def executor(fn, *args):
        if fn is mod.calculate:
            berechnungen.append(args[1]['one'])
            if not begonnen.is_set():
                begonnen.set()
                await freigabe.wait()
        return fn(*args)
    hass.async_add_executor_job = executor
    laufend = asyncio.create_task(runtime.update())
    await asyncio.wait_for(begonnen.wait(), timeout=3)
    runtime.studio_profiles = mod.load_profiles(gespeichert)
    freigabe.set()
    daten = await asyncio.wait_for(laufend, timeout=3)
    assert berechnungen == [20, None]
    assert daten['one']['room_temperature'] is None and daten['one']['temperature_status']['temps'] == 'invalid'
    print('PASS #211 corrupted profile => unknown, no silent 20 C raw fallback; explicit recovery and in-flight profile transition verified.')


asyncio.run(test_ungueltiges_autoritatives_messprofil())


async def test_thermostatverweise_budget_und_neustart():
    hass = SimpleNamespace(data={}, http=SimpleNamespace(async_register_static_paths=static_paths),
                           config_entries=SimpleNamespace(async_forward_entry_setups=forward, async_unload_platforms=unload))
    entry = SimpleNamespace(entry_id='thermostat-budget-fixture')
    verbindung = ProfilVerbindung()
    async def executor(fn, *args):
        return fn(*args)
    hass.async_add_executor_job = executor
    assert await mod.async_setup(hass, {})
    assert await mod.async_setup_entry(hass, entry)
    vorlage = neutraler_waermeraum()
    raum = vorlage['rooms'][0]
    def generation(nummer, anzahl=50):
        return {**vorlage, 'rooms': [
            {**raum, 'id': f'g{nummer}-r{i}', 'rects': [[i*5, 0, 4, 3]]}
            for i in range(anzahl)]}
    async def modell_speichern(projekt):
        rev = mod.get_runtime(hass).revision
        await mod.ws_save(hass, verbindung, {'id': 1, 'revision': rev, 'model': projekt})
        assert verbindung.antworten[-1][:2] == ('result', 1)
    async def ansicht_speichern(feld, wert):
        runtime = mod.get_runtime(hass)
        scope = mod.profil_schluessel(runtime, 'view')
        revision = mod.ansichtsprofil(runtime.ansichtsprofile, runtime.model, scope)['revision']
        await mod.ws_ansicht_save(hass, verbindung, {'id': 2, 'model_revision': runtime.revision,
                                                    'profile_revision': revision, feld: wert})
        return verbindung.antworten[-1]
    await modell_speichern(generation(0))
    kamera = {'modus':'plan','winkel':45,'neigung':30}
    assert (await ansicht_speichern('camera', kamera))[:2] == ('result', 2)
    assert (await ansicht_speichern('skyIconSizes', {'sonne':140,'mond':90}))[:2] == ('result', 2)
    for nummer in range(5):
        if nummer:
            await modell_speichern(generation(nummer))
        runtime = mod.get_runtime(hass)
        pfade = {r['id']: '/lovelace/room' for r in runtime.model['rooms']}
        antwort = await ansicht_speichern('thermostatLinks', pfade)
        assert antwort[:2] == ('result', 2)
        assert antwort[2]['thermostatLinks'] == pfade
        scope = mod.profil_schluessel(runtime, 'view')
        assert len(runtime.ansichtsprofile[scope]['thermostatLinks']) == 50*(nummer+1)
    gespeichert = mod.get_runtime(hass).ansichtsprofile
    assert await mod.async_unload_entry(hass, entry)
    assert await mod.async_setup_entry(hass, entry)
    runtime = mod.get_runtime(hass)
    assert runtime.ansichtsprofile == gespeichert
    await mod.ws_get(hass, verbindung, {'id':3})
    profil = verbindung.antworten[-1][2]['view_profile']
    assert profil['thermostatLinks'] == pfade
    assert profil['camera'] == kamera and profil['skyIconSizes'] == {'sonne':140,'mond':90}
    # The next room generation would create 251 or 300 stored links,
    # even though its current model contains no more than 50 rooms.
    for anzahl in (1, 50):
        await modell_speichern(generation(5, anzahl))
        runtime = mod.get_runtime(hass)
        writes = Store.writes
        neue_pfade = {r['id']: '/lovelace/room' for r in runtime.model['rooms']}
        antwort = await ansicht_speichern('thermostatLinks', neue_pfade)
        assert antwort[:3] == ('error', 2, 'invalid_view'), antwort
        assert '250' in antwort[3]
        assert runtime.ansichtsprofile == gespeichert and Store.writes == writes
    # Undo/reintroduce a prior room generation and confirm that all saved,
    # still valid links and unrelated preferences survived a real reload.
    await modell_speichern(generation(4))
    assert await mod.async_unload_entry(hass, entry)
    assert await mod.async_setup_entry(hass, entry)
    await mod.ws_get(hass, verbindung, {'id':4})
    assert verbindung.antworten[-1][2]['view_profile'] == profil
    assert await mod.async_unload_entry(hass, entry)
    print('PASS #154 merged 250 accepted/restart, 251 and 300 explicitly rejected before Store, undo and other preferences preserved.')


asyncio.run(test_thermostatverweise_budget_und_neustart())


async def test_bestandsmarker_nach_raumverkleinerung():
    hass = SimpleNamespace(data={}, http=SimpleNamespace(async_register_static_paths=static_paths),
                           config_entries=SimpleNamespace(async_forward_entry_setups=forward, async_unload_platforms=unload))
    entry = SimpleNamespace(entry_id='marker-position-fixture')
    verbindung = ProfilVerbindung()
    async def executor(fn, *args):
        return fn(*args)
    hass.async_add_executor_job = executor
    assert await mod.async_setup(hass, {})
    assert await mod.async_setup_entry(hass, entry)
    original = neutraler_waermeraum()
    klein = {**original, 'rooms': [{**original['rooms'][0], 'rects': [[0,0,3,3]]}]}
    async def modell_speichern(projekt):
        rev = mod.get_runtime(hass).revision
        await mod.ws_save(hass, verbindung, {'id': 1, 'revision': rev, 'model': projekt})
        assert verbindung.antworten[-1][:2] == ('result', 1)
    async def lesen():
        await mod.ws_studio_get(hass, verbindung, {'id': 3})
        antwort = verbindung.antworten[-1]
        assert antwort[:2] == ('result', 3)
        return antwort[2]
    async def speichern(bindungen, revision):
        runtime = mod.get_runtime(hass)
        await mod.ws_studio_save(hass, verbindung, {'id':2, 'model_revision': runtime.revision,
                                                   'profile_revision':revision, 'bindings':bindungen})
        return verbindung.antworten[-1]
    marker = {'id':'marker-neutral', 'room':'one', 'kind':'sensor', 'label':'Neutral',
              'positionCm':[350,100,100], 'entity':'sensor.room', 'consumer':''}
    await modell_speichern(original)
    assert (await speichern({'markers':[marker]}, 0))[:2] == ('result', 2)
    await modell_speichern(klein)
    runtime = mod.get_runtime(hass)
    assert sys.modules[mod.__name__+".studio_bindings"].marker_position(runtime.model['rooms'][0], marker['positionCm']) is False
    vorher = await lesen()
    assert vorher['bindings']['markers'] == [marker]
    nachher = {**vorher['bindings'], 'co2':{'one':'sensor.co2_b'}}
    antwort = await speichern(nachher, vorher['profile_revision'])
    assert antwort[:2] == ('result', 2), antwort
    assert antwort[2]['bindings'] == nachher
    assert await mod.async_unload_entry(hass, entry)
    assert await mod.async_setup_entry(hass, entry)
    assert (await lesen())['bindings'] == nachher
    version = (await lesen())['profile_revision']
    vor_writes = Store.writes
    for neu in ([{**marker,'positionCm':[351,100,100]}],
                [{**marker,'id':'marker-other'}],
                [{**marker,'positionCm':[350,100,99999]}],
                [{**marker,'positionCm':[350.0,100,100]}]):
        abgewiesen = await speichern({**nachher,'markers':neu}, version)
        assert abgewiesen[:3] == ('error',2,'invalid_bindings'), abgewiesen
        assert Store.writes == vor_writes
    # Undoing the room geometry recovers the original unchanged position.
    await modell_speichern(original)
    assert sys.modules[mod.__name__+".studio_bindings"].marker_position(mod.get_runtime(hass).model['rooms'][0], marker['positionCm'])
    assert (await lesen())['bindings'] == nachher
    await modell_speichern(klein)
    # Explicit correction and removal both work, without changing CO2.
    korrigiert = {**nachher,'markers':[{**marker,'positionCm':[250,100,100]}]}
    assert (await speichern(korrigiert, version))[:2] == ('result',2)
    assert (await lesen())['bindings'] == korrigiert
    assert (await speichern({**korrigiert,'markers':[]}, version+1))[:2] == ('result',2)
    assert (await lesen())['bindings'] == {**korrigiert,'markers':[]}
    assert await mod.async_unload_entry(hass, entry)
    print('PASS #155 old out-of-room marker retained through unrelated save/restart, new invalid coordinates rejected, Undo/correction/removal work.')


asyncio.run(test_bestandsmarker_nach_raumverkleinerung())
