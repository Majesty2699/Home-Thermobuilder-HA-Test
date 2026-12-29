"""B12/B13 mirrored thermal model, standalone fixture."""
import importlib.util
import copy
from pathlib import Path
src=Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"model.py"
spec=importlib.util.spec_from_file_location("thermobuilder_model",src)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
close=lambda a,b:abs(a-b)<1e-7
r=dict(id="demo",name="Room",rects=[[0,0,4,3]],h=2.5,temp=20,actual=20,air=0,ceilU=0,ceilT=15,floorU=0,floorT=20,walls={},confirmed=True)
c=dict(id="win",room="demo",wall="n0",type="window",offset=.8,width=2,height=1.5,sill=.7,u=1.3,ug=1.1,uf=1.5,psi=.02,confirmed=True,panes=[dict(left=.1,bottom=.1,width=.85,height=1.3),dict(left=1.05,bottom=.1,width=.85,height=1.3,ug=.9,psi=.04)])
box=dict(id="box",room="demo",wall="n0",type="shutter",offset=.8,width=2,height=.3,sill=2.2,u=3.6,confirmed=True,shutterThermal=dict(rMaterial=.33,rsi=.13,rse=.04))
m=dict(version=4,outside=-10,currentOutside=-10,flow=55,**{"return":45},rooms=[r],components=[c,box])
mod.validate(m)
assert close(mod.uw(c),3.653/3)
assert close(mod.uw(box),2)
q=mod.calculate(m,{"demo":20},{},-10)["demo"]["components_w"]
assert close(q["win"],109.59)
assert close(q["box"],36)
assert close(q["n0"],145.92)
for change in ("overlap","outside","resistance"):
    bad=copy.deepcopy(m)
    if change=="overlap":bad["components"][0]["panes"].append(bad["components"][0]["panes"][0])
    elif change=="outside":bad["components"][0]["panes"][0]["left"]=2
    else:bad["components"][1]["shutterThermal"]["rMaterial"]=-1
    try:mod.validate(bad)
    except ValueError:pass
    else:raise AssertionError(change+" accepted")
print("PASS: Python detailed window and shutter resistance parity, geometry/wall deduction, invalid records rejected.")

for variant in ("aufsatz","sturz","vorbau"):
    explicit=copy.deepcopy(m);explicit["version"]=5;explicit["components"][1]["shutterVariant"]=variant
    if variant != "sturz":explicit["components"][1]["shutterDepth"]=.25
    mod.validate(explicit)
    q=mod.calculate(explicit,{"demo":20},{},-10)["demo"]["components_w"]
    if variant=="vorbau":
        assert "box" not in q
        assert close(q["n0"],159.6)
        explicit["components"][1]["sill"]=2.1
        assert mod.calculate(explicit,{"demo":20},{},-10)["demo"]["components_w"]==q
    else:
        assert close(q["box"],36)
        assert close(q["n0"],145.92)
    explicit["version"]=4
    try:mod.validate(explicit)
    except ValueError:pass
    else:raise AssertionError("format 4 accepted explicit shutter variant")
for bad_record in [dict(shutterVariant="bad"),dict(shutterVariant="sturz",shutterDepth=.25),dict(shutterVariant="vorbau",shutterDepth=True),dict(shutterVariant="vorbau",shutterDepth=.9)]:
    invalid=copy.deepcopy(m);invalid["version"]=5;invalid["components"][1].update(bad_record)
    try:mod.validate(invalid)
    except ValueError:pass
    else:raise AssertionError("invalid mounting record accepted")
geo=copy.deepcopy(m);geo["geometryOnly"]=True;mod.validate(geo)
hidden=mod.calculate(geo,{"demo":20},{},-10)
assert hidden["__total__"]["load"] is None
assert hidden["demo"]["load"] is None and hidden["demo"]["radiator_power_w"] is None
assert all(v is None for v in hidden["demo"]["components_w"].values())
print("PASS: Python shutter variants, format guard, geometry-only null model outputs.")

mixed=copy.deepcopy(m)
mixed["version"]=7
pane=mixed["components"][0]["panes"][1]
pane.pop("ug");pane.pop("psi")
pane.update(kind="panel",up=.5,panelPsi=.03)
mod.validate(mixed)
assert close(mod.uw(mixed["components"][0]),3.168/3)
assert close(mod.calculate(mixed,{"demo":20},{},-10)["demo"]["components_w"]["win"],3.168*30)
for field,value in (("up",None),("panelPsi",None),("kind","unexpected"),("ug",.5)):
    bad=copy.deepcopy(mixed);bad["components"][0]["panes"][1][field]=value
    try:mod.validate(bad)
    except ValueError:pass
    else:raise AssertionError("Invalid panel field accepted: "+field)
bad=copy.deepcopy(mixed);bad["version"]=6
try:mod.validate(bad)
except ValueError:pass
else:raise AssertionError("Format 6 accepted opaque data")
print("PASS: Python 7 mixed pane thermal parity, missing/mixed values rejected and format 6 guard.")

# Whole-wall opening uses detailed U even when the unused scalar is zero.
full=copy.deepcopy(m)
full["components"]= [dict(id="full",room="demo",wall="n0",type="window",offset=0,width=4,height=2.5,sill=0,u=0,ug=1.6,uf=3,psi=.04,confirmed=True,panes=[dict(left=.1,bottom=.1,width=3.8,height=2.3)])]
full["rooms"][0]["walls"]["n0"]=dict(u=1.6,boundary="outside",neighborT=20)
mod.validate(full)
q=mod.calculate(full,{"demo":20},{},0)["demo"]["components_w"]
assert close(q["n0"],0) and close(q["full"],4*2.5*mod.uw(full["components"][0])*20) and q["full"]>0
part=copy.deepcopy(full);part["components"]=[dict(id="partial",room="demo",wall="n0",type="window",offset=.2,width=1,height=1,sill=1,u=1.4,confirmed=True),dict(id="door2",room="demo",wall="n0",type="door",offset=2,width=1,height=2,sill=0,u=2,confirmed=True)]
mod.validate(part);q=mod.calculate(part,{"demo":20},{},0)["demo"]["components_w"]
assert close(q["n0"],224) and close(q["partial"],28) and close(q["door2"],80)
print("PASS Python independent facade/window/door U and wall-area deduction once, full opening scalar zero ignored.")
