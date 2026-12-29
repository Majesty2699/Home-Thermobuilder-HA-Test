"""Pure backend parity, no HA installation or real entities needed."""
from pathlib import Path
from types import SimpleNamespace as N
import importlib.util
p=Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"live_data.py"
spec=importlib.util.spec_from_file_location("live_data",p);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
def st(state,unit=None,**attrs):return N(state=state,attributes={"unit_of_measurement":unit,**attrs})
h=N(config=N(units=N(temperature_unit="°F")),states={"sensor.room":st("21","°C"),"sensor.out":st("41","°F"),"climate.rad":st("heat",current_temperature=68,temperature=70),"sensor.h":st("45","%"),"sensor.bad":st("200","°C"),"sensor.no":st("unknown","°C"),"sensor.w":st("10","W"),"sensor.empty":st("","°C")})
m={"outsideSensor":"sensor.out","rooms":[{"id":"room","sensor":"sensor.room","thermostat":"climate.rad","humiditySensor":"sensor.h"}]}
t,th,target,humidity,status,out=mod.gather(h,m)
assert t["room"]==21 and th["room"]==20 and abs(target["room"]-21.111111)<.00001
assert humidity["room"]==45 and out["value"]==5
for key in ["sensor.bad","sensor.no","sensor.w","sensor.empty","sensor.missing","sensor.thermobuilder_loop","switch.x"]:assert mod.measurement(h,key)["status"]=="invalid",key
assert mod.measurement(h,"")["status"]=="unbound"
assert mod.measurement(h,"sensor.room","humidity")["status"]=="invalid"
assert set(status["room"])=={"temps","thermostats","targets","humidity"}
print("PASS C20 Python measurement parity, missing/invalid units and values.")
