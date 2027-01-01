"""Run using Python 3; no Home Assistant dependencies required."""
import copy
import importlib.util
import json
from pathlib import Path
src=Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"model.py"
spec=importlib.util.spec_from_file_location("thermobuilder_model",src)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
fixture=json.loads(r'''{"model":{"version":1,"name":"ThermoPlan – Beispiel","outside":-10,"currentOutside":5,"flow":55,"return":45,"outsideSensor":"","rooms":[{"id":"demo","name":"Beispielraum","rects":[[0,0,4,3]],"h":2.5,"temp":20,"actual":20,"air":0.5,"ceilU":1.25,"ceilT":15,"floorU":2.5,"floorT":20,"walls":{},"confirmed":false,"sensor":"","thermostat":""}],"components":[{"id":"demo-window","room":"demo","wall":"n0","type":"window","offset":1.4,"width":1.2,"height":1.4,"sill":0.8,"u":1.3,"confirmed":false},{"id":"demo-radiator","room":"demo","wall":"n0","type":"radiator","offset":1.5,"width":1,"height":0.6,"sill":0.1,"qn":1000,"n":1.3,"u":0,"confirmed":false}],"notes":"Neutrales Beispiel. Eigene JSON-Projektdatei lokal laden."},"expected":{"load":564.108,"design":1053.216,"details":{"e0":85.5,"n0":94.848,"demo-window":32.760000000000005,"s0":114,"w0":85.5,"ceil":75,"floor":0,"air":76.5}}}''')
m=mod.validate(fixture["model"]);weather_model=copy.deepcopy(m);weather_model['outsideSensor']='weather.home';assert mod.validate(weather_model)['outsideSensor']=='weather.home'
weather_model['rooms'][0]['sensor']='weather.home'
try:mod.validate(weather_model)
except ValueError:pass
else:raise AssertionError('weather assigned to room sensor')
r=mod.calculate(m,{"demo":20},{"demo":21},5)["demo"]
assert abs(r["load"]-fixture["expected"]["load"])<.01
assert abs(r["design_w"]-fixture["expected"]["design"])<.01
for key,v in fixture["expected"]["details"].items():assert abs(r["components_w"][key]-v)<.01
assert mod.calculate(m,{"demo":None},{},5)["demo"]["load"] is None
bad=copy.deepcopy(m);bad["components"][0]["offset"]=100
assert mod.calculate(bad,{"demo":20},{},5)["demo"]["load"] is None
bad=copy.deepcopy(m);bad["rooms"][0]["rects"][0][2]=-1
try:mod.validate(bad)
except ValueError:pass
else:raise AssertionError("invalid geometry accepted")
print("PASS: Python model agrees with JS, invalid geometry and missing temperature handled.")

# The Python sensor backend must match the partial-wall/door calculation used in the editor.
a=copy.deepcopy(m["rooms"][0]);a.update(id="a",name="A",rects=[[0,0,4,4]],temp=20,actual=20,air=0,ceilU=0,floorU=0,confirmed=True)
b=copy.deepcopy(a);b.update(id="b",name="B",rects=[[4,1,3,2]],temp=16,actual=16)
shared=copy.deepcopy(m);shared["rooms"]=[a,b];shared["components"]=[dict(id="door",room="b",wall="w0",type="door",offset=.5,width=1,height=2,sill=0,u=2,confirmed=True)]
mod.validate(shared)
r=mod.calculate(shared,{"a":20,"b":16},{},-10)
assert abs(r["a"]["components_w"]["e0@1"]+r["a"]["components_w"]["door@1@e0"]-28)<.01
assert abs(r["b"]["components_w"]["w0"]+r["b"]["components_w"]["door@w0"]+28)<.01
assert abs(r["a"]["components_w"]["e0@0"]-57)<.01
a["walls"]["e0"]={"u":.8,"boundary":"outside","neighborT":20};b["walls"]["w0"]={"u":1.5,"boundary":"outside","neighborT":20}
assert mod.calculate(shared,{"a":20,"b":16},{},-10)["a"]["load"] is None
print("PASS: shared partial wall, reciprocal door heat flow, U-conflict sensor protection.")

# Unheated reference zones are not counted as heated floor area or load; their walls still exchange heat.
base=copy.deepcopy(fixture["model"]);base["components"]=[];r=base["rooms"][0];r.update(rects=[[0,0,4,3]],air=0,ceilU=0,floorU=0)
z=copy.deepcopy(r);z.update(id="shaft",name="Shaft",kind="shaft",rects=[[4,1,.8,.8]],temp=10,actual=12,sensor="",zoneTempConfirmed=False)
base["rooms"].append(z);base["version"]=2;mod.validate(base)
result=mod.calculate(base,{"demo":20},{},5)
assert result["shaft"]["load"] is None and result["shaft"]["design_w"] is None
assert result["shaft"]["room_temperature"]==12
assert result["__total__"]["load"]==result["demo"]["load"]
assert abs(result["demo"]["components_w"]["e0@1"]-16)<.02
z["sensor"]="sensor.shaft";assert mod.calculate(base,{"demo":20,"shaft":None},{},5)["__total__"]["load"] is None
z["rects"]=[[3.5,1,.8,.8]]
try:mod.validate(base)
except ValueError:pass
else:raise AssertionError("overlapping reference zone accepted")
print("PASS: reference zones excluded from heating load, emit reciprocal wall flux, missing assigned sensor does not fall back.")

# Format 3: diagonal rooms with exact areas, contact normals and reciprocal heat flow.
poly=copy.deepcopy(fixture["model"]);poly["version"]=3;poly["components"]=[]
a=copy.deepcopy(poly["rooms"][0]);a.update(id="a",name="A",points=[[0,0],[4,0],[0,3]],temp=20,actual=20,air=0,ceilU=0,floorU=0,confirmed=True)
a.pop("rects",None)
b=copy.deepcopy(a);b.update(id="b",name="B",points=[[4,0],[4,3],[0,3]],temp=16,actual=16)
poly["rooms"]=[a,b];mod.validate(poly)
result=mod.calculate(poly,{"a":20,"b":16},{},-10)
assert result["a"]["area_m2"]==result["b"]["area_m2"]==6
assert abs(result["a"]["components_w"]["p1"]-50)<.01
assert abs(result["b"]["components_w"]["p2"]+50)<.01
assert mod.geometry(dict(a,points=list(reversed(a["points"]))))[0]==6
try:mod.validate(dict(poly,version=2))
except ValueError:pass
else:raise AssertionError("format 2 accepted polygon")
try:mod.validate(dict(poly,rooms=[dict(a,points=[[0,0],[4,3],[0,3],[4,0]])]))
except ValueError:pass
else:raise AssertionError("self-intersection accepted")
print("PASS: format 3 polygon, diagonal length and reciprocal thermal contact, legacy format protection.")
# Exact orthogonal cutout produced by the editor; shaft remains a reference zone.
notched=copy.deepcopy(a);notched.update(id="notched",name="Neutral",points=[[0,0],[4,0],[4,1],[3.5,1],[3.5,2],[4,2],[4,3],[0,3]],walls={})
shaft=copy.deepcopy(z);shaft.update(rects=[[3.5,1,1,1]],sensor="",walls={})
cutout=dict(poly,rooms=[notched,shaft],components=[]);mod.validate(cutout)
result=mod.calculate(cutout,{"notched":20},{},5)
assert result["notched"]["area_m2"]==11.5 and result["shaft"]["load"] is None
assert result["__total__"]["load"]==result["notched"]["load"]
print("PASS: editor orthogonal polygon shaft notch, exact area and reference-only thermal load.")


# Explicit 20 cm wall between clear inside dimensions. Contact is partial and counted thermally on both sides.
a=copy.deepcopy(fixture["model"]["rooms"][0]);a.update(id="a",name="A",rects=[[0,0,4,4]],temp=20,actual=20,air=0,ceilU=0,floorU=0,confirmed=True)
b=copy.deepcopy(a);b.update(id="b",name="B",rects=[[4.2,1,3,2]],temp=16,actual=16)
a["walls"]["e0"]={"u":1,"boundary":"outside","neighborT":20,"thickness":.2}
b["walls"]["w0"]={"u":1,"boundary":"outside","neighborT":20,"thickness":.2}
thick=dict(poly,rooms=[a,b]);mod.validate(thick)
result=mod.calculate(thick,{"a":20,"b":16},{},-10)
assert abs(result["a"]["components_w"]["e0@1"]-20)<.01
assert abs(result["b"]["components_w"]["w0"]+20)<.01
b["walls"]["w0"]["thickness"]=.21
assert mod.calculate(thick,{"a":20,"b":16},{},-10)["__total__"]["load"] is None
print("PASS: explicit wall thickness, partial shared wall and conflict protection.")

locked=copy.deepcopy(fixture["model"]);locked["geometryLocked"]=True
assert mod.validate(locked)["geometryLocked"] is True
locked["geometryLocked"]="true"
try:mod.validate(locked)
except ValueError:pass
else:raise AssertionError("invalid geometry lock accepted")
print("PASS: optional project-level geometry lock loads; invalid type rejected.")

exterior=copy.deepcopy(fixture["model"]);exterior["version"]=5
exterior["outdoorAreas"]=[{"id":"outdoor-1","name":"Balkon","type":"balcony","points":[[4,0],[6,0],[6,1],[5,1],[5,3],[4,3]]}]
exterior["components"][1]["radiatorKind"]="22";exterior["components"][1]["radiatorNominalConfirmed"]=True
assert mod.validate(exterior) is exterior
assert mod.calculate(exterior,{"demo":20},{},5)==mod.calculate(fixture["model"],{"demo":20},{},5)
bad=copy.deepcopy(exterior);bad["outdoorAreas"][0]["points"]=[[3,0],[5,0],[5,2],[3,2]]
try:mod.validate(bad)
except ValueError:pass
else:raise AssertionError("overlapping exterior")
print("PASS: concave exterior geometry stays visual only, overlap rejected, radiator metadata retained.")

# A 20 W internal transfer is one loss plus one gain: zero signed net, 20 W nonnegative room heating demand.
warmraum=copy.deepcopy(fixture["model"]["rooms"][0]);warmraum.update(id="warm_balance",name="Warm",rects=[[0,0,2,2]],temp=24,actual=24,air=0,ceilU=0,floorU=0,confirmed=True)
kaltraum=copy.deepcopy(warmraum);kaltraum.update(id="cold_balance",name="Cold",rects=[[2,0,2,2]],temp=20,actual=20)
for raum in (warmraum,kaltraum):
    raum["walls"]={seite:dict(u=1,boundary="adiabatic",neighborT=20) for seite in ("n0","s0","e0","w0")}
warmraum["walls"]["e0"]["boundary"]="cold_balance";kaltraum["walls"]["w0"]["boundary"]="warm_balance"
bilanzmodell=copy.deepcopy(fixture["model"]);bilanzmodell.update(rooms=[warmraum,kaltraum],components=[])
bilanz=mod.calculate(mod.validate(bilanzmodell),{"warm_balance":24,"cold_balance":20},{},0)
assert bilanz["warm_balance"]["net_w"]==20 and bilanz["cold_balance"]["net_w"]==-20
assert bilanz["__total__"]["load"]==20 and bilanz["__total__"]["net_w"]==0 and bilanz["__total__"]["design_net_w"]==0
assert mod.calculate(bilanzmodell,{"warm_balance":24,"cold_balance":None},{},0)["__total__"]["net_w"] is None
print("PASS: signed building net and nonnegative room demand match JS.")
orientation_model=copy.deepcopy(fixture["model"])
orientation_model["northAzimuthDegrees"]=90
assert mod.validate(orientation_model)["northAzimuthDegrees"]==90
assert mod.calculate(orientation_model,{"demo":20},{"demo":21},5)==mod.calculate(fixture["model"],{"demo":20},{"demo":21},5)
for invalid_orientation in (-1,360,True,"90",None):
    try:
        mod.validate({**orientation_model,"northAzimuthDegrees":invalid_orientation})
    except ValueError:
        pass
    else:
        raise AssertionError(invalid_orientation)
print("PASS orientation is optional, strictly numeric and thermal calculation unchanged")

# A special reference room requires at least format 2, not a second whitelist
# of already supported model versions. No migration or thermal reclassification.
for kind in ("shaft", "chimney"):
    zonenmodell=copy.deepcopy(fixture["model"])
    zonenmodell["components"]=[]
    zonenmodell["rooms"].append(dict(copy.deepcopy(zonenmodell["rooms"][0]),id="neutral-zone",name="Neutral",kind=kind,rects=[[4,1,.8,.8]],temp=10,actual=12,zoneTempConfirmed=True))
    for version in range(1,15):
        kandidat=dict(zonenmodell,version=version)
        if 2 <= version <= 13:
            original=json.dumps(kandidat,sort_keys=True)
            assert mod.validate(kandidat) is kandidat
            ergebnis=mod.calculate(kandidat,{"demo":20},{},5)
            assert ergebnis["neutral-zone"]["load"] is None
            assert ergebnis["neutral-zone"]["design_w"] is None
            assert json.dumps(kandidat,sort_keys=True)==original
        else:
            try:mod.validate(kandidat)
            except ValueError:pass
            else:raise AssertionError(f"Unzulässiges Sonderzonenformat {version}")
print("PASS: shaft/chimney in supported formats 2–13; reference is never heated.")

# The project import contract agrees with the actual HA temperature readers.
for feld in ("outsideSensor","sensor","thermostat","targetSensor","humiditySensor"):
    for wert,gueltig in [
        ("",True),("sensor.neutral",True),("climate.neutral",feld!="humiditySensor"),
        ("weather.neutral",feld=="outsideSensor"),("switch.neutral",False),
        ("sensor.thermobuilder_neutral",False),("sensor."+"a"*248,True),("sensor."+"a"*249,False),
        (None,False),(False,False),(0,False),("SENSOR.neutral",False),("sensor.a-b",False)
    ]:
        projekt=copy.deepcopy(fixture["model"]);projekt["version"]=13
        objekt=projekt if feld=="outsideSensor" else projekt["rooms"][0];objekt[feld]=wert
        vorher=json.dumps(projekt)
        if gueltig:assert mod.validate(projekt) is projekt
        else:
            try:mod.validate(projekt)
            except ValueError as fehler:assert "Invalid temperature entity" in str(fehler),str(fehler)
            else:raise AssertionError(f"Unzulässige Zuordnung {feld}: {wert!r}")
        assert json.dumps(projekt)==vorher
    del objekt[feld];assert mod.validate(projekt) is projekt
print("PASS: 70 thermal entity import cases, same optional fields, domains and length as browser.")
