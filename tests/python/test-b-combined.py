"""Cross-feature parity for B11–B15 and format guard."""
import importlib.util
import copy
from pathlib import Path
src=Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"model.py"
spec=importlib.util.spec_from_file_location("thermobuilder_model",src)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
r=dict(id="demo",name="Room",rects=[[0,0,4,3]],h=2.5,temp=20,actual=20,air=0,ceilU=3.2,ceilT=15,floorU=0,floorT=20,walls={k:dict(u=1 if k=="n0" else 0,boundary="outside",neighborT=20) for k in ("n0","e0","s0","w0")},confirmed=True)
r["ceilRef"]="ref-attic";r["ceilPatches"]=[dict(x=0,y=0,width=1,height=3,u=.5,name="XPS")]
r["walls"]["n0"]["patches"]=[dict(x=0,y=0,width=1,height=1,u=.5,name="Daemmung")]
z=dict(id="ref-attic",name="Attic",kind="attic",mode="fixed",temp=15,actual=15,sensor="",outdoorH=None)
w=dict(id="win",room="demo",wall="n0",type="window",offset=1.4,width=1.2,height=1.4,sill=.8,u=1.3,ug=1.1,uf=1.5,psi=.02,confirmed=True,panes=[dict(left=.1,bottom=.1,width=.45,height=1.2),dict(left=.65,bottom=.1,width=.45,height=1.2)])
box=dict(id="box",room="demo",wall="n0",type="shutter",offset=1.4,width=1.2,height=.3,sill=2.2,u=3.6,confirmed=True,shutterThermal=dict(rMaterial=.33,rsi=.13,rse=.04))
m=dict(version=4,outside=-10,currentOutside=-10,flow=55,**{"return":45},rooms=[r],components=[w,box],thermalZones=[z])
mod.validate(m)
assert abs(mod.calculate(m,{"demo":20},{},-10)["demo"]["design_w"]-463.5)<1e-6
bad=copy.deepcopy(m);bad["version"]=3
try:mod.validate(bad)
except ValueError:pass
else:raise AssertionError("format 3 must reject new thermal data")
print("PASS combined Python thermal parity and format guard: 463.5 W.")

r["ventilation"]={"design":{"infiltration":.2,"window":.1,"mechanicalFlow":40,"recovery":75},"actual":{"infiltration":.1,"window":0,"mechanicalFlow":20,"recovery":50}}
rad=dict(id="rad",room="demo",wall="n0",type="radiator",offset=1.5,width=1,height=.6,sill=.1,u=0,qn=1000,n=1.3,confirmed=True,fanCurve=dict(enabled=True,extraQN=180,n=1,source="Neutral test"))
m["components"].append(rad)
mod.validate(m)
result=mod.calculate(m,{"demo":20},{},-10)["demo"]
assert abs(result["design_w"]-657.3)<1e-6
assert abs(result["radiator_power_w"]-round(1000*.6**1.3+108,2))<.01
assert abs(result["load"]-(463.5+0.34*(3+10)*30))<.01
print("PASS all B combined Python heating load and actual ventilation/fan parity.")
