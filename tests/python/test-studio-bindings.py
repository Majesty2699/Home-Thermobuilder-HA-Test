"""Pure neutral profile validation; never authenticates or touches a HA server."""
from pathlib import Path
import importlib.util
import copy
spec = importlib.util.spec_from_file_location("studio_bindings_fixture", Path(__file__).resolve().parents[2] / "custom_components/thermobuilder/studio_bindings.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
model = {"name":"Fixture","rooms":[{"id":"a"},{"id":"b"}]}
assert mod.project_scope(model) == mod.project_scope({"name":"Fixture","rooms":[{"id":"b","h":2.5},{"id":"a","h":2.6}]})
assert mod.project_scope(model) != mod.project_scope({"name":"Different","rooms":[{"id":"a"},{"id":"b"}]})
assert mod.project_scope(model) != mod.project_scope({"name":"Fixture","rooms":[{"id":"a"}]})
raw = {"co2":{"a":"sensor.h"},"energy":{"houseW":"sensor.w"},"energyCounters":{"houseKWh":"sensor.room"},
       "devices":[{"entity":"binary_sensor.win","kind":"window","room":"a","label":"Window"}],
       "consumers":[{"id":"dev","room":"b","label":"Fixture","power":"sensor.w","counter":"sensor.room"}]}
clean = mod.validate_bindings(raw, model)
assert clean == raw and mod.validate_bindings(clean, model) == clean
for field, value in [
    ("co2", {"foreign":"sensor.h"}), ("energy", {"houseW":"switch.foo"}),
    ("energyCounters", {"houseKWh":"sensor.room","solarKWh":"sensor.room"}),
    ("devices", [{"entity":"binary_sensor.win","kind":"fan","room":"a"}]),
    ("devices", raw["devices"]*2),
    ("consumers", raw["consumers"]*2), ("consumers", [{"id":"__proto__","room":"a","power":"sensor.w"}]),
    ("consumers", [{"id":"dev","room":"foreign","power":"sensor.w"}]), ("unexpected", True),
]:
    broken = {**raw,field:value}
    try:
        mod.validate_bindings(broken,model)
    except ValueError:
        pass
    else:
        raise AssertionError(field)
monitoring = [{"entity":"schedule.fixture","kind":"schedule","room":"a","label":"Neutraler Plan"},{"entity":"automation.fixture","kind":"automation","room":"b","label":"Neutrale Automation"}]
assert mod.validate_bindings({"devices":monitoring},model)["devices"] == monitoring
for invalid in [{**monitoring[0],"kind":"automation"},{**monitoring[1],"entity":"switch.fixture"},{**monitoring[0],"room":"foreign"}]:
    try: mod.validate_bindings({"devices":[invalid]},model)
    except ValueError: pass
    else: raise AssertionError("Invalid read-only monitoring binding accepted")
print("PASS explicit HA schedule and automation private profile domain and room validation.")
scope = mod.project_scope(model)
assert mod.load_profiles({"profiles": {scope: {"revision":1,"bindings":clean}, "invalid": {"revision":3,"bindings":{}}}}) == {scope: {"revision":1,"bindings":clean}}
assert mod.load_profiles(None) == {}
print("PASS project-scoped profile validation, domain filters, duplicates, unknown rooms and private Store format.")

room = {"id":"a","h":2.5,"rects":[[1,2,4,2],[1,4,2,2]]}
shape_model = {"name":"Fixture","rooms":[room]}
assert mod.marker_position(room,[100,300,120]) is True
assert mod.marker_position(room,[300,300,120]) is False
assert mod.marker_position({"h":3,"points":[[0,0],[4,0],[4,2],[2,2],[2,4],[0,4]]},[300,300,120]) is False
marker = {"id":"marker","room":"a","kind":"sensor","label":"Neutral","positionCm":[100,300,120],"entity":"sensor.h","consumer":""}
assert mod.validate_bindings({"markers":[marker]},shape_model)["markers"] == [marker]
outside = {**marker,"positionCm":[300,300,120]}
try:
    mod.validate_bindings({"markers":[outside]},shape_model)
except ValueError:
    pass
else:
    raise AssertionError("outside L-shaped room accepted")
assert mod.validate_bindings({"markers":[outside]},shape_model,strict_locations=False)["markers"] == [outside]
assert mod.validate_bindings({"markers":[{**marker,"entity":""}]},shape_model)["markers"][0]["entity"] == ""
print("PASS marker position validation and geometry-change preservation.")

cover_model = {**shape_model, "components":[{"id":"win","room":"a","wall":"north","type":"window","offset":0.2,"width":1,"sill":1,"height":1.1,"groupId":"g"},{"id":"door","room":"a","wall":"north","type":"balcony","offset":1.2,"width":1,"sill":0,"height":2.1,"groupId":"g"}]}
shade = {**marker, "kind":"cover","entity":"cover.test","coverOpenings":["win","door"]}
assert mod.validate_bindings({"markers":[shade]},cover_model)["markers"][0]["coverOpenings"] == ["win","door"]
for invalid in [[{**shade,"coverOpenings":["missing"]}],[shade,{**shade,"id":"duplicate","coverOpenings":["win"]}]]:
    try:
        mod.validate_bindings({"markers":invalid},cover_model)
    except ValueError:
        pass
    else:
        raise AssertionError("invalid or duplicate cover accepted")
print("PASS physical cover target validation.")

rad_model = {**model,"components":[{"id":"rad","type":"radiator","room":"a"}]}
rad_bind = {"radiators":{"rad":{"climate":"climate.rad","supply":"sensor.h","return":"sensor.room","flowRate":"sensor.w"}}}
assert mod.validate_bindings(rad_bind,rad_model)["radiators"] == rad_bind["radiators"]
assert mod.validate_bindings(rad_bind,model,strict_locations=False)["radiators"] == {}
for wrong in ({"radiators":{"other":{"supply":"sensor.h"}}},{"radiators":{"rad":{"flowRate":"switch.foo"}}}):
    try:
        mod.validate_bindings(wrong,rad_model)
    except ValueError:
        pass
    else:
        raise AssertionError("invalid radiator binding accepted")
print("PASS explicitly bound radiator sensors and stale-map guard.")

# Object labels are independent of HA mapping and target exact model IDs.
named = {**model, "components": [{"id":"a1","name":"Old","contactSensor":"binary_sensor.win"},{"id":"b1","name":"Other"}]}
renamed = mod.patch_model_metadata(named, {"op":"rename_component","value":{"id":"a1","name":"North"}})
assert renamed["components"][0]["name"] == "North"
assert renamed["components"][0]["contactSensor"] == "binary_sensor.win"
assert renamed["components"][1] == named["components"][1]
assert named["components"][0]["name"] == "Old"
assert mod.project_scope(named) == mod.project_scope(renamed)
assert "name" not in mod.patch_model_metadata(renamed, {"op":"rename_component","value":{"id":"a1","name":""}})["components"][0]
for invalid in [{"id":"missing","name":"X"},{"id":"a1","name":"x"*121},{"id":"a1","name":"bad\n"}]:
    try:
        mod.patch_model_metadata(named, {"op":"rename_component","value":invalid})
    except ValueError:
        pass
    else:
        raise AssertionError("Invalid object name accepted")
print("PASS exact component rename, independent contact, stable profile scope and invalid names rejected.")

# Device discovery filters are private, per room and cannot inject extra fields.
room_id = model["rooms"][0]["id"]
filters = {"roomSources": {room_id: {"areaId": "area-neutral", "labelIds": ["label-b", "label-a", "label-a"]}}}
assert mod.validate_bindings(filters, model)["roomSources"][room_id] == {"areaId": "area-neutral", "labelIds": ["label-a", "label-b"]}
for invalid in [{"areaId": "bad path", "labelIds": []}, {"areaId": "", "labelIds": ["__proto__"]}, {"areaId": "a", "labelIds": "label"}, {"areaId": "a", "labelIds": [], "extra": True}]:
    try:
        mod.validate_bindings({"roomSources": {room_id: invalid}}, model)
    except ValueError:
        pass
    else:
        raise AssertionError("Invalid discovery filter accepted")
print("PASS room area / label filters validate and deduplicate privately.")

allowed_expectation = f"room|{room_id}|sensor"
assert mod.validate_bindings({"notIntended": [allowed_expectation, allowed_expectation]}, model)["notIntended"] == [allowed_expectation]
try:
    mod.validate_bindings({"notIntended": ["component|missing|contactSensor"]}, model)
except ValueError:
    pass
else:
    raise AssertionError("Invalid expectation accepted")
print("PASS per-slot no-sensor expectation accepts exact model slots only.")

# Optional mode and exact explicit expected-slot validation use the same domain rules.

result=mod.validate_bindings({"expectationMode":"optional","expectedSensors":[allowed_expectation,allowed_expectation]},model)
assert result["expectationMode"]=="optional" and result["expectedSensors"]==[allowed_expectation]
assert mod.validate_bindings({"expectationMode":"optional"},model)["expectationMode"]=="optional"
for invalid in [{"expectationMode":"other"},{"expectedSensors":[allowed_expectation]},{"expectationMode":"optional","notIntended":[allowed_expectation]},{"expectationMode":"optional","expectedSensors":["component|missing|contactSensor"]}]:
    try: mod.validate_bindings(invalid,model)
    except ValueError: pass
    else: raise AssertionError("Invalid optional expectation accepted")
print("PASS optional mode, explicit role allowlist and conflicting legacy fields")

# Explicit measurement-source metadata cannot bind a new device or silently apply to a different role.
source_model = {"name":"Fixture","rooms":[{"id":"a","sensor":"sensor.neutral_temperature"}],"components":[{"id":"rad","type":"radiator","room":"a"}]}
source = {"entitaet":"sensor.neutral_temperature","attribut":"external_temperature","einheit":"°F"}
profile = {"measurementSources":{"room|a|sensor":source},"radiators":{"rad":{"flowRate":"sensor.w"}}}
assert mod.validate_bindings(profile,source_model)["measurementSources"] == profile["measurementSources"]
for key,value in [("room|a|sensor",{**source,"entitaet":"sensor.w"}),("room|missing|sensor",source),("room|a|sensor",{**source,"attribut":"__proto__"}),("room|a|sensor",{**source,"einheit":"W"}),("room|a|sensor",{**source,"extra":True}),("radiator|rad|flowRate",{**source,"entitaet":"sensor.w","einheit":"°C"})]:
    try: mod.validate_bindings({**profile,"measurementSources":{key:value}},source_model)
    except ValueError: pass
    else: raise AssertionError("Invalid measurement source accepted")
assert mod.validate_bindings(profile,{**source_model,"rooms":[{"id":"a","sensor":"sensor.w"}]},strict_locations=False)["measurementSources"] == {}
assert mod.validate_bindings({},source_model).get("measurementSources") is None
print("PASS exact entity/role-bound numeric attribute source validation, legacy and stale binding behavior.")

contact_model = {"name":"Neutral","rooms":[{"id":"a"}],"components":[{"id":"window","type":"window","room":"a","contactSensor":"binary_sensor.demo_window"}]}
polaritaet = {"component|window|contactSensor":{"entitaet":"binary_sensor.demo_window","invertiert":True}}
assert mod.validate_bindings({"contactPolarities":polaritaet},contact_model)["contactPolarities"] == polaritaet
for invalid in [{"component|window|contactSensor":{"entitaet":"binary_sensor.demo_contact","invertiert":True}},{"component|missing|contactSensor":next(iter(polaritaet.values()))},{"component|window|contactSensor":{"entitaet":"binary_sensor.demo_window","invertiert":False}}]:
    try: mod.validate_bindings({"contactPolarities":invalid},contact_model)
    except ValueError: pass
    else: raise AssertionError("Invalid contact polarity accepted")
assert mod.validate_bindings({"contactPolarities":polaritaet},{**contact_model,"components":[]},strict_locations=False)["contactPolarities"]=={}
print("PASS strictly entity- and slot-bound contact polarity, stale record pruning.")

custom_model = {**model, "components": [{"id": "fixture", "room": "a"}]}
custom_roles = [{"id": "custom_a", "scope": "building", "object": "", "label": "Pressure", "entity": "sensor.private_fixture", "attribute": "", "unit": "hPa"}, {"id": "custom_b", "scope": "component", "object": "fixture", "label": "Voltage", "entity": "climate.private_fixture", "attribute": "voltage", "unit": "V"}]
assert mod.validate_bindings({"customMeasurements":custom_roles},custom_model)["customMeasurements"] == custom_roles
assert len(mod.validate_bindings({"customMeasurements":custom_roles},model,strict_locations=False)["customMeasurements"]) == 1
for invalid in [{**custom_roles[0],"entity":"binary_sensor.demo_window"}, {**custom_roles[1],"attribute":"__proto__"}, {**custom_roles[1],"attribute":""}, {**custom_roles[0],"object":"a"}, {**custom_roles[0],"scope":"room","object":"missing"}]:
    try:
        mod.validate_bindings({"customMeasurements":[invalid]}, custom_model)
    except ValueError:
        pass
    else:
        raise AssertionError(invalid)
print("PASS free numeric measurement scope, strict profile schema and stale owner pruning")


# Removing a room is a read projection, not deletion of its private profile.
raeume = {"name":"Neutral", "rooms":[{"id":"a","h":2.5,"rects":[[0,0,3,3]]},{"id":"b","h":2.5,"rects":[[4,0,3,3]]}],
          "components":[{"id":"rad-b","type":"radiator","room":"b"}]}
beide = mod.validate_bindings({"co2":{"a":"sensor.co2_a","b":"sensor.co2_b"},
    "devices":[{"entity":"binary_sensor.a","room":"a","kind":"window"},{"entity":"binary_sensor.b","room":"b","kind":"window"}],
    "consumers":[{"id":"b-load","room":"b","power":"sensor.load_b"}],
    "markers":[{"id":"b-marker","room":"b","kind":"consumer","positionCm":[100,100,100],"consumer":"b-load"}],
    "radiators":{"rad-b":{"temperature":"sensor.rad_b"}},
    "roomSources":{"b":{"areaId":"area-b","labelIds":[]}},
    "expectedSensors":["room|b|sensor"],"expectationMode":"optional"},raeume)
original = copy.deepcopy(beide)
klein = {**raeume,"rooms":raeume["rooms"][:1],"components":[]}
projektion = mod.validate_bindings(beide,klein,strict_locations=False)
assert projektion["co2"] == {"a":"sensor.co2_a"} and len(projektion["devices"])==1
assert projektion["markers"] == [] and projektion["consumers"] == [] and projektion["radiators"] == {}
assert projektion["roomSources"] == {} and projektion["expectedSensors"] == [] and beide == original
try:mod.validate_bindings(beide,klein)
except ValueError:pass
else:raise AssertionError("Unknown room accepted for write")
neu = mod.validate_bindings({**projektion,"energy":{"houseW":"sensor.w"}},klein)
archiv = mod.erhalte_unverfuegbare_zuordnungen(beide,projektion,neu,klein)
assert mod.validate_bindings(archiv,klein,strict_locations=False)==neu
assert mod.validate_bindings(archiv,raeume)=={**beide,"energy":{"houseW":"sensor.w"}}
assert beide==original
# If a source is explicitly assigned elsewhere, the detached old device is not resurrected.
neu = mod.validate_bindings({**projektion,"devices":[{"entity":"binary_sensor.b","room":"a","kind":"window"}]},klein)
archiv=mod.erhalte_unverfuegbare_zuordnungen(beide,projektion,neu,klein)
assert mod.validate_bindings(archiv,raeume)["devices"] == neu["devices"]
print("PASS room deletion projects all active roles; dormant private bindings survive unrelated saves and undo; explicit reassignment wins.")

# Same neutral import domain/shape matrix used by the Studio JSON transfer tests.
import json
from pathlib import Path
profil_domaenen = json.loads((Path(__file__).resolve().parents[1] / "referenzfaelle" / "profil-domaenen.fixture").read_text(encoding="utf-8"))
for fall in profil_domaenen["cases"]:
    try:
        mod.validate_bindings(fall["bindings"], profil_domaenen["model"])
    except ValueError:
        assert fall["ok"] is False, fall
    else:
        assert fall["ok"] is True, fall
print("PASS #212 shared JS/Python role-domain and structure fixture.")

# #156: preserve a dormant, exact leaf slot, never activate against another entity.
fenster = {**contact_model["components"][0], "panes": [{"leaf": {"id":"fluegel", "contactSensor":"binary_sensor.demo_window"}}]}
fenster.pop("contactSensor")
mit_fluegel = {**contact_model, "components":[fenster]}
slot = "component|window|leaf:fluegel"
polaritaet = {slot:{"entitaet":"binary_sensor.demo_window","invertiert":True}}
vorher = mod.validate_bindings({"contactPolarities":polaritaet}, mit_fluegel)
orig = copy.deepcopy(vorher)
ohne_fluegel = {**mit_fluegel, "components":[{**fenster, "panes":[{}]}]}
sichtbar = mod.validate_bindings(vorher, ohne_fluegel, strict_locations=False)
assert sichtbar["contactPolarities"] == {}
neu = mod.validate_bindings({**sichtbar,"co2":{"a":"sensor.h"}}, ohne_fluegel)
gespeichert = mod.erhalte_unverfuegbare_zuordnungen(vorher, sichtbar, neu, ohne_fluegel)
assert mod.validate_bindings(gespeichert, ohne_fluegel, strict_locations=False) == neu
assert mod.validate_bindings(gespeichert, mit_fluegel)["contactPolarities"] == polaritaet
assert vorher == orig
for neue_entitaet in ["binary_sensor.demo_contact", ""]:
    neu_fenster = {**mit_fluegel,"components":[{**fenster,"panes":[{"leaf":{"id":"fluegel","contactSensor":neue_entitaet}}]}]}
    sichtbar_neu = mod.validate_bindings(gespeichert, neu_fenster, strict_locations=False)
    assert sichtbar_neu["contactPolarities"] == {}
    assert mod.erhalte_unverfuegbare_zuordnungen(gespeichert,sichtbar_neu,sichtbar_neu,neu_fenster)["contactPolarities"] == {}
# User deliberately changes polarity in the existing slot while both identity and entity match.
sichtbar = mod.validate_bindings(gespeichert, mit_fluegel)
neu = mod.validate_bindings({**sichtbar,"contactPolarities":{}}, mit_fluegel)
assert mod.erhalte_unverfuegbare_zuordnungen(gespeichert,sichtbar,neu,mit_fluegel)["contactPolarities"] == {}
print("PASS #156 leaf removal / unrelated CO2 profile save / exact reactivation, different or cleared entity and explicit polarity change never inherit stale polarity.")
