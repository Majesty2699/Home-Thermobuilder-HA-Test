"""C21/C22 validation and thermal parity: visualization cannot subtract a second wall area."""
import importlib.util
import copy
from pathlib import Path
src=Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"model.py"
spec=importlib.util.spec_from_file_location("thermobuilder_model",src)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
r=dict(id="demo",name="Room",rects=[[0,0,4,3]],h=2.5,temp=20,actual=20,air=.5,ceilU=1.25,ceilT=15,floorU=2.5,floorT=20,walls={},confirmed=True)
w=dict(id="win",room="demo",wall="n0",type="window",offset=1.4,width=1.2,height=1.4,sill=.8,u=1.3,contactSensor="binary_sensor.demo_contact",hinge="left",openDirection="inward",confirmed=True)
v=dict(id="vent",room="demo",wall="n0",type="ventilation",offset=.2,width=.25,height=.25,sill=1.8,u=0,ventStatus="fan.demo_vent",ventDirectionSensor="sensor.demo_direction",ventTempSensor="sensor.demo_air",ventDirection="unknown",confirmed=True)
m=dict(version=4,outside=-10,currentOutside=5,flow=55,**{"return":45},rooms=[r],components=[w,v])
mod.validate(m)
result=mod.calculate(m,{"demo":20},{},5)["demo"]
without=copy.deepcopy(m);without["components"].pop()
assert result["load"]==mod.calculate(without,{"demo":20},{},5)["demo"]["load"]
assert "vent" not in result["components_w"]
for field,value in (("ventStatus","sensor.invalid"),("ventDirection","sideways"),("ventTempSensor","sensor.thermobuilder_feedback")):
    invalid=copy.deepcopy(m);invalid["components"][1][field]=value
    try:mod.validate(invalid)
    except ValueError:pass
    else:raise AssertionError(field+" accepted")
invalid=copy.deepcopy(m);invalid["version"]=3
try:mod.validate(invalid)
except ValueError:pass
else:raise AssertionError("format 3 recognized C21/C22 fields")
print("PASS: Python validates C21/C22 domains and format 4, excludes ventilation visualization from heat calculation.")
