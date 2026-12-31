"""Neutral resource maintenance tests; no HA instance or user data."""
import asyncio
import copy
import importlib.util
from pathlib import Path
import sys
from types import ModuleType, SimpleNamespace

SRC = Path(__file__).resolve().parents[2] / "custom_components" / "thermobuilder" / "resource_maintenance.py"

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

URL = "/thermobuilder-assets/native-card.js?v="
ACTIVE = URL + "1.1.9"

class ResourceStorageCollection:
    def __init__(self, items, loaded=True):
        self.items = copy.deepcopy(items)
        self.loaded = loaded
        self.deleted = []
    def async_items(self):
        return list(self.items)
    async def async_delete_item(self, item_id):
        self.deleted.append(item_id)
        self.items = [x for x in self.items if x["id"] != item_id]

class Store:
    def __init__(self, hass, version, key, *, private):
        assert version == 1 and key == "thermobuilder.resource_maintenance" and private
        self.hass = hass
    async def async_load(self):
        return copy.deepcopy(self.hass.journal)
    async def async_save(self, data):
        if self.hass.fail_save:
            raise OSError("Synthetic journal failure")
        self.hass.journal = copy.deepcopy(data)
        self.hass.saves += 1
        if self.hass.change_on_save is not None:
            action, self.hass.change_on_save = self.hass.change_on_save, None
            action()

def interval(hass, fn, delay):
    assert delay.total_seconds() == 15
    hass.tick = fn
    hass.timer = True
    def cancel():
        hass.timer = False
    return cancel

module("homeassistant.components.frontend", DATA_EXTRA_MODULE_URL="extra")
module("homeassistant.components.lovelace", LOVELACE_DATA="lovelace", MODE_STORAGE="storage")
module("homeassistant.components.lovelace.resources", ResourceStorageCollection=ResourceStorageCollection)
module("homeassistant.helpers.storage", Store=Store)
module("homeassistant.helpers.event", async_track_time_interval=interval)
spec = importlib.util.spec_from_file_location("maintenance_fixture", SRC)
mod = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = mod
spec.loader.exec_module(mod)

class Hass:
    def __init__(self, items, *, loaded=True, mode="storage", auto=True):
        self.resources = ResourceStorageCollection(items, loaded)
        self.data = {"extra": {ACTIVE} if auto else set(), "lovelace": SimpleNamespace(resource_mode=mode, resources=self.resources)}
        self.journal = None
        self.saves = 0
        self.fail_save = False
        self.change_on_save = None
        self.timer = False
        self.tick = None
        self.tasks = []
    def async_create_task(self, coro):
        task = asyncio.create_task(coro)
        self.tasks.append(task)
        return task

def item(i, url, type="module"):
    return {"id": i, "url": url, "type": type}

items = [
    item("old", URL + "1.1.7"),
    item("same", ACTIVE),
    item("older", URL + "1.0.19"),
    item("future", URL + "2.0.0"),
    item("static", "/local/community/thermobuilder-manual/thermoplan-card.js"),
    item("other", "/local/community/test-card/test.js?v=1.1.7"),
    item("foreign", "https://example.test/thermobuilder-assets/native-card.js?v=1.1.7"),
    item("noquery", "/thermobuilder-assets/native-card.js"),
    item("extraquery", URL + "1.1.7&foo=1"),
    item("css", URL + "1.1.7", "css"),
    item("lookalike", "/thermobuilder-assets-other/native-card.js?v=1.1.7"),
    item("malformed", URL + "1.1.7%2F")
]
assert [x["id"] for x in mod.redundant_native_resources(items, ACTIVE)] == ["old", "same", "older"]
assert mod.redundant_native_resources(items, URL + "1.1.9-beta") == []

async def start(hass):
    m = mod.ResourceMaintenance(hass, ACTIVE)
    m.start()
    await asyncio.gather(*hass.tasks)
    return m

async def main():
    hass = Hass(items, loaded=False)
    m = await start(hass)
    assert hass.timer and hass.saves == 0 and hass.resources.deleted == []
    hass.resources.loaded = True
    await hass.tick(None)
    assert hass.resources.deleted == ["old", "same", "older"]
    assert {x["id"] for x in hass.resources.items} == {x["id"] for x in items} - {"old", "same", "older"}
    assert hass.saves == 2 and not hass.timer
    assert {x["outcome"] for x in hass.journal["entries"]} == {"removed"}
    assert [x["url"] for x in hass.journal["entries"]] == [URL + "1.1.7", ACTIVE, URL + "1.0.19"]
    await m.async_check()
    assert hass.saves == 2  # one pass only
    for h in [Hass(items, mode="yaml"), Hass(items, auto=False), Hass([item("f", URL + "2.0.0")]), Hass([item(str(i), URL + "1.1.7") for i in range(21)])]:
        await start(h)
        assert not h.resources.deleted and not h.saves and not h.timer
    fail = Hass(items)
    fail.fail_save = True
    await start(fail)
    assert not fail.resources.deleted and fail.journal is None and not fail.timer
    corrupt = Hass(items)
    corrupt.journal = {"entries": [{"url": "/local/example.js", "type": "module"}]}
    await start(corrupt)
    assert not corrupt.resources.deleted and not corrupt.saves and not corrupt.timer
    changed = Hass([item("edit", URL + "1.1.7")])
    changed.change_on_save = lambda: changed.resources.items[0].update(url="/local/other.js")
    await start(changed)
    assert not changed.resources.deleted and changed.journal["entries"][0]["outcome"] == "skipped"
    unloaded = Hass(items, loaded=False)
    u = await start(unloaded)
    u.stop()
    unloaded.resources.loaded = True
    await u.async_check()
    assert not unloaded.resources.deleted and not unloaded.saves and not unloaded.timer
    print("PASS HA maintenance: bounded, version-scoped, protected YAML/foreign/future/static resources, original journal before deletion, race/backup corruption guard, normal cancellation and no repeated scan.")

asyncio.run(main())

# Lovelace resource maintenance is optional: order it when configured, never require it.
import json as _json
from pathlib import Path as _Path
_manifest=_json.loads((_Path(__file__).resolve().parents[2]/'custom_components/thermobuilder/manifest.json').read_text(encoding='utf-8'))
assert 'lovelace' in _manifest.get('after_dependencies',[])
assert 'lovelace' not in _manifest.get('dependencies',[])
assert _manifest['categories']==['climate','helpers.calculate_value']
assert list(_manifest)==['domain','name']+sorted(k for k in _manifest if k not in ('domain','name'))
print('PASS optional Lovelace dependency declared without a hard dependency; categories reflect the integration.')
