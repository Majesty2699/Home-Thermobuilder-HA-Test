"""D26 pure model validation; no external file or user reference image."""
import base64
import copy
import importlib.util
from pathlib import Path
src=Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"model.py"
spec=importlib.util.spec_from_file_location("thermobuilder_model",src)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
r=dict(id="demo",name="Room",rects=[[0,0,4,3]],h=2.5,temp=20,actual=20,air=.5,ceilU=1.25,ceilT=15,floorU=2.5,floorT=20,walls={},confirmed=True)
data="data:image/jpeg;base64,"+base64.b64encode(bytes([255,216,255,192,0,11,8,0,100,0,200,1,1,17,0,255,217])).decode()
u=dict(data=data,pixelWidth=200,pixelHeight=100,x=3,y=4,metersPerPixel=.04,rotation=90,opacity=.65,visible=True,calibrated=True,calibration=dict(p1=[25,25],p2=[125,25],distance=4))
m=dict(version=4,outside=-10,currentOutside=5,flow=55,**{"return":45},rooms=[r],components=[],underlay=u)
mod.validate(m)
without=copy.deepcopy(m);del without["underlay"]
assert mod.calculate(m,{"demo":20},{},5)==mod.calculate(without,{"demo":20},{},5)
for field,value in (("data","data:image/svg+xml,<svg/>"),("pixelWidth",201),("rotation",181),("metersPerPixel",.05),("visible","yes")):
    invalid=copy.deepcopy(m);invalid["underlay"][field]=value
    try:mod.validate(invalid)
    except ValueError:pass
    else:raise AssertionError(field+" accepted")
invalid=copy.deepcopy(m);invalid["version"]=3
try:mod.validate(invalid)
except ValueError:pass
else:raise AssertionError("format 3 recognized underlay")
print("PASS: Python validates underlay JPEG format, dimensions, calibration and version4; thermal values unchanged.")
