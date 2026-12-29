"""Python HA backend parity for detailed ventilation."""
import importlib.util
import copy
from pathlib import Path
src=Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"model.py"
spec=importlib.util.spec_from_file_location("thermobuilder_model",src)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
r={"id":"demo","name":"Neutral","rects":[[0,0,4,3]],"walls":{},"h":2.5,"temp":20,"actual":20,"air":.5,"ceilU":1.25,"ceilT":15,"floorU":2.5,"floorT":20}
m={"version":1,"rooms":[r],"components":[],"outside":-10,"currentOutside":5,"flow":55,"return":45}
def read(inside=20,outside=5):
    return mod.calculate(m,{"demo":inside},{},outside)["demo"]
def near(a,b):
    assert abs(a-b)<.011,(a,b)
mod.validate(m)
legacy=read();near(legacy["components_w"]["air"],76.5)
r["ventilation"]={"design":{"infiltration":.2,"window":.1,"mechanicalFlow":30,"recovery":80}}
# Integration will raise the project format version centrally; validate detailed profile directly.
mod.validate_ventilation(r)
result=read();detail=result["components_w"]
assert "air" not in detail
near(detail["air_infiltration"],30.6);near(detail["air_window"],15.3);near(detail["air_mechanical"],30.6)
near(legacy["design_w"],result["design_w"]);near(legacy["load"],result["load"])
r["air"]=49;near(read()["load"],legacy["load"])
r["ventilation"]["actual"]={"infiltration":.1,"window":0,"mechanicalFlow":15,"recovery":60}
result=read();detail=result["components_w"]
near(sum(v for k,v in detail.items() if k.startswith("air")),45.9)
near(result["design_w"],legacy["design_w"])
detail=read(22,32)["components_w"];near(sum(v for k,v in detail.items() if k.startswith("air")),-30.6)
assert read(None,5)["load"] is None
for cfg in [None,{},[],{"design":dict(r["ventilation"]["design"],recovery=101)},{"design":r["ventilation"]["design"],"actual":None},{"design":dict(r["ventilation"]["design"],infiltration=True)}]:
    test=copy.deepcopy(r);test["ventilation"]=cfg
    try:mod.validate_ventilation(test)
    except ValueError:pass
    else:raise AssertionError("Invalid ventilation accepted")
    assert mod.ventilation_details(test,30,20,5,False)=={"air":None}
print("PASS B16: HA legacy parity, split paths, WRG, actual profile, signed temperature delta, missing and invalid sensor/data.")
