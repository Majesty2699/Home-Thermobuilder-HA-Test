"""Pure-Python parity tests for B14 logical zones and B15 mixed insulation."""
import importlib.util
from pathlib import Path
import copy
src=Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"model.py"
spec=importlib.util.spec_from_file_location("model",src)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
r=dict(id="demo",name="Room",rects=[[0,0,4,3]],h=2.5,temp=20,actual=20,air=.5,ceilU=3.2,ceilT=15,floorU=2.5,floorT=20,walls={},confirmed=True,sensor="",thermostat="")
z=dict(id="ref-attic",name="Attic",kind="attic",mode="fixed",temp=15,actual=12,sensor="",outdoorH=None)
r["ceilRef"]=z["id"];r["ceilPatches"]=[dict(name="XPS",x=0,y=0,width=4,height=1,u=.49)]
m=dict(version=4,rooms=[r],components=[dict(id="window",type="window",room="demo",wall="n0",offset=1.4,width=1.2,height=1.4,sill=.8,u=1.3,confirmed=True)],outside=-10,currentOutside=5,flow=55,**{"return":45},thermalZones=[z])
def calc():return mod.calculate(mod.validate(m),{"demo":20,"ref-attic":11},{},5)["demo"]
def near(a,b):assert abs(a-b)<.011,(a,b)
a=calc();near(a["components_w"]["ceil"]+a["components_w"]["ceil-patch-0"],27.56*8)
z["mode"]="balance";z["outdoorH"]=18;a=calc();T=(27.56*20+18*5)/(27.56+18);near(a["components_w"]["ceil"]+a["components_w"]["ceil-patch-0"],18*(T-5))
z["outdoorH"]=None;assert calc()["load"] is None
z.update(mode="sensor",sensor="sensor.attic");near(calc()["components_w"]["ceil"]+calc()["components_w"]["ceil-patch-0"],27.56*9);assert mod.calculate(m,{"demo":20,"ref-attic":None},{},5)["demo"]["load"] is None
r["walls"]["n0"]=dict(u=1,boundary=z["id"],neighborT=5,patches=[dict(name="Wall",x=1,y=0,width=2,height=2.5,u=.5)])
a=calc();near(a["components_w"]["n0"]+a["components_w"]["n0-patch-0"],(5+3.32*.5)*9)
bad=copy.deepcopy(m);bad["rooms"][0]["ceilPatches"].append(dict(name="Overlap",x=1,y=.2,width=1,height=.2,u=1))
try:mod.validate(bad)
except ValueError:pass
else:raise AssertionError("Overlapping patches accepted")
bad=copy.deepcopy(m);bad["rooms"][0]["rects"]=[[0,0,3.8,3]]
try:mod.validate(bad)
except ValueError:pass
else:raise AssertionError("Out-of-room patch accepted")
print("PASS B14/B15 Python: manual and sensor refs, no fallback, balanced zone, exact area weighting and window deduction, invalid patch rejected.")
