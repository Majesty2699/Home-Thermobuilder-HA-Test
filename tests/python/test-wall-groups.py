"""Wall groups validate format 6 and preserve the thermal equation in HA."""
import copy
import importlib.util
from pathlib import Path
src=Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"model.py"
spec=importlib.util.spec_from_file_location("thermobuilder_model",src)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
def room(id,x,w,T):
    return dict(id=id,name=id,rects=[[x,0,w,3]],h=2.5,temp=T,actual=T,air=0,ceilU=0,ceilT=15,floorU=0,floorT=20,walls={k:dict(u=0,boundary="outside",neighborT=20) for k in ("n0","e0","s0","w0")},confirmed=True)
a,b=room("a",0,4,20),room("b",4,3,15)
for r,k,id in [(a,"n0","wg-ext"),(b,"n0","wg-ext"),(a,"e0","wg-inner"),(b,"w0","wg-inner")]:
    r["walls"][k].update(u=2.5,wallGroup=id)
m=dict(version=6,outside=0,currentOutside=0,flow=55,**{"return":45},rooms=[a,b],components=[],wallGroups=[dict(id="wg-ext",name="Aussenwand",u=2.5),dict(id="wg-inner",name="Trennwand",u=2.5)])
mod.validate(m)
res=mod.calculate(m,{"a":20,"b":15},{},0)
assert abs(res["a"]["design_w"]-593.75)<1e-8,res["a"]
assert abs(res["b"]["design_w"]-187.5)<1e-8,res["b"]
assert abs(res["__total__"]["design_w"]-781.25)<1e-8,res["__total__"]
def bad(fn):
    x=copy.deepcopy(m);fn(x)
    try:mod.validate(x)
    except ValueError:return
    raise AssertionError("Invalid wall group accepted")
bad(lambda x:x.update(version=5))
bad(lambda x:x.pop("wallGroups"))
bad(lambda x:x["rooms"][0]["walls"]["n0"].update(u=1.5))
bad(lambda x:x["rooms"][0]["walls"]["e0"].update(wallGroup="wg-ext"))
bad(lambda x:x["rooms"][0]["walls"]["e0"].update(wallGroup="wg-missing"))
bad(lambda x:x["wallGroups"].append(dict(id="wg-dup",name="Aussenwand",u=2.5)))
bad(lambda x:x["rooms"][0]["walls"]["p99"].update(wallGroup="wg-ext") if "p99" in x["rooms"][0]["walls"] else x["rooms"][0]["walls"].update(p99=dict(u=2.5,wallGroup="wg-ext",boundary="outside",neighborT=20)))
old=copy.deepcopy(m);old["version"]=5;old.pop("wallGroups")
for r in old["rooms"]:
    for p in r["walls"].values():p.pop("wallGroup",None)
mod.validate(old)
assert mod.calculate(old,{"a":20,"b":15},{},0)==res
print("PASS HA model format 6 wall groups, exact same thermal calculation as materialized legacy model; invalid metadata rejected.")
# The explicit global outside preset is used for not-yet-materialized walls; known custom U remains authoritative.
x=copy.deepcopy(m);x["rooms"]=[room("a",0,4,20)];x["rooms"][0]["walls"]={};x["wallGroups"]=[dict(id="wg-standard-aussen",name="Vorgabe Aussenwand",u=2.5)];mod.validate(x);result=mod.calculate(x,{"a":20},{},0);assert abs(result["a"]["design_w"]-1750)<1e-8,result
x["rooms"][0]["walls"]["n0"]=dict(u=1.2,boundary="outside",neighborT=20);result=mod.calculate(x,{"a":20},{},0);assert abs(result["a"]["design_w"]-1490)<1e-8,result
print("PASS HA configured global outside U and manual exception match materialized JavaScript behavior.")

from math import isclose
material_model=copy.deepcopy(m)
material_model["wallMaterialDefaults"]={"outside":{"name":"Test Concrete","lambda":2.3,"provenance":"derived"}}
wall=material_model["rooms"][0]["walls"]["n0"]
wall.pop("wallGroup",None);wall["u"]=round(1/(.17+.24/2.3),6);wall["uConstruction"]={"kind":"wall","method":"layers","layers":[{"name":"Test Concrete","cm":24,"lambda":2.3}],"ri":.13,"re":.04,"u":wall["u"]};wall["uProvenance"]="derived";wall["uThicknessLinked"]=True;wall["uMaterialGroup"]="outside"
mod.validate_wall_material_metadata(material_model)
for invalid in ["fabricated",True,None]:
    wrong=copy.deepcopy(material_model);wrong["rooms"][0]["walls"]["n0"]["uProvenance"]=invalid
    try: mod.validate_wall_material_metadata(wrong)
    except ValueError: pass
    else: raise AssertionError(invalid)
wrong=copy.deepcopy(material_model);wrong["rooms"][0]["walls"]["n0"]["u"]+=1
try:mod.validate_wall_material_metadata(wrong)
except ValueError:pass
else:raise AssertionError("incorrect U accepted")
print("PASS HA material defaults, exact thickness-linked U and strict provenance")

# A provenance-only format 13 project does not activate a new window method.
import json
before=json.loads((Path(__file__).resolve().parents[1]/"referenzfaelle"/"vollfenster-rundung.fixture").read_text())
before["rooms"][0]["review"]["thermal"]=True
confirmed=copy.deepcopy(before);confirmed["version"]=13
confirmed["rooms"][0]["walls"]["p1"]["uProvenance"]="confirmed"
confirmed["rooms"][0]["walls"]["p2"]["uProvenance"]="manufacturer"
mod.validate(confirmed)
assert mod.fenster_wert_methode(confirmed)=="legacy"
basis=mod.calculate(before,{"demo":20},{},0)
assert basis["demo"]["design_w"]>0
assert mod.calculate(confirmed,{"demo":20},{},0)==basis
for modify in [lambda x:x.update(version=12),lambda x:x["rooms"][0]["walls"]["p1"].update(u=0),lambda x:x["rooms"][0]["walls"]["p1"].update(wallGroup="wg-test"),lambda x:x["rooms"][0]["walls"]["p1"].update(uConstruction={})]:
    invalid=copy.deepcopy(confirmed);modify(invalid)
    try: mod.validate(invalid)
    except ValueError: pass
    else: raise AssertionError("Invalid provenance accepted")
try:mod.assert_room_review_locks(confirmed,before)
except ValueError:pass
else:raise AssertionError("Provenance changed under thermal lock")
print("PASS Python explicit confirmed / manufacturer provenance independently of window mode, unchanged thermal results, rejects invalid format or value.")
