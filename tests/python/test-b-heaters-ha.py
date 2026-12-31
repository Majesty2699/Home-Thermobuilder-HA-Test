
"""B17 passive/fan parity and hydraulic metadata validation (Python)."""
import importlib.util
import pathlib
import math
import copy
src=pathlib.Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"model.py"
spec=importlib.util.spec_from_file_location("model",src)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
r={"type":"radiator","qn":1709,"n":1.336,"radiatorReference":{"type":"22","height":.6,"length":1},"fanCurve":{"enabled":True,"extraQN":300,"n":1,"source":"Estimate"},"hydraulic":{"valve":"fixture","dpKPa":None,"curve":[["1",.1],["2",.2]]}}
mod.validate_heating(r)
assert math.isclose(mod.radiator_power(r,55,45,20),1709*.6**1.336+180)
assert mod.radiator_power(r,20,20,20)==0
assert mod.radiator_power(r,55,45,None) is None
r["fanCurve"]["enabled"]=False
assert math.isclose(mod.radiator_power(r,55,45,20),1709*.6**1.336)
bad=copy.deepcopy(r);bad["hydraulic"]["curve"].append(["1",.1])
try:mod.validate_heating(bad)
except ValueError:pass
else:raise AssertionError("Duplicate valve setting accepted")
bad=copy.deepcopy(r);bad["fanCurve"]["extraQN"]=-1
try:mod.validate_heating(bad)
except ValueError:pass
else:raise AssertionError("Invalid fan curve accepted")
print("PASS: Python passive / fan parity, valid and invalid hydraulic metadata.")

r["hydraulic"]={"mode":"flow","valve":"fixture flow","dpKPa":15,"curve":[["1",10,10,60],["2",20,10,60]]}
mod.validate_heating(r)
for row in (["1",10],["1",20,30,20],["2",-1,10,60]):
    bad=copy.deepcopy(r);bad["hydraulic"]["curve"]=[row]
    try:mod.validate_heating(bad)
    except ValueError:pass
    else:raise AssertionError("Invalid pressure independent curve accepted")
r["hydraulic"]={"mode":"flow","valve":"Oventrop AQ 10-170 l/h","dpKPa":15,"curve":[[str(i),i*10,10 if i<=13 else 15,60] for i in range(1,18)]}
mod.validate_heating(r)
print("PASS: Python pressure-independent valve metadata and range guards, 17 AQ marks.")

# A copied manufacturer table is ordinary pressure-dependent model metadata.
r["hydraulic"]={"mode":"kv","valve":"Oventrop AV 6 (1,5 K)","dpKPa":10,
                "curve":[["1",.055],["2",.170],["3",.296],["4",.370],["5",.42],["6",.49]]}
mod.validate_heating(r)
print("PASS: pressure-dependent catalog copied into existing model format.")

bath={"type":"radiator","radiatorKind":"bath","qn":581,"n":1.3115,"badheizkoerperReferenz":{"type":"flores2025","height":1.222,"length":.5}}
mod.validate_heating(bath)
assert math.isclose(mod.radiator_power(bath,75,65,20),581)
assert mod.heizkoerper_referenz_passt({**bath,"height":1.222,"width":.5})
abweichend={**bath,"height":1.222,"width":.5,"radiatorKind":"22"}
mod.validate_heating(abweichend)
assert not mod.heizkoerper_referenz_passt(abweichend)
for invalid in [{**bath,"badheizkoerperReferenz":{**bath["badheizkoerperReferenz"],"length":.51}},{**bath,"badheizkoerperReferenz":{**bath["badheizkoerperReferenz"],"type":[]}}]:
    try:
        mod.validate_heating(invalid)
    except ValueError:
        pass
    else:
        raise AssertionError(invalid)
print("PASS exact bath reference metadata, total power and rejected mismatches")

import json
fixture=json.loads((pathlib.Path(__file__).resolve().parents[1]/"referenzfaelle"/"heiztemperatur-vor-ruecklauf.fixture").read_text(encoding="utf-8"))
for fall in fixture["cases"]:
    x=mod.heiztemperatur_aus_raumlast(fixture["model"],fixture["result"],fall["options"])
    assert x["status"]==fall["status"]
    for k in ("flow","return"):
        assert x[k] is None if fall[k] is None else math.isclose(x[k],fall[k],abs_tol=1e-6)
unconfirmed=copy.deepcopy(fixture["model"]);unconfirmed["components"][0]["radiatorNominalConfirmed"]=False
assert mod.heiztemperatur_aus_raumlast(unconfirmed,fixture["result"],fixture["cases"][0]["options"])["status"]=="infeasible"
missing=copy.deepcopy(fixture["result"]);missing["rooms"][0]["load"]=None
assert mod.heiztemperatur_aus_raumlast(fixture["model"],missing,fixture["cases"][0]["options"])["flow"] is None
print("PASS inverse radiator power from shared JS/Python neutral fixtures, missing and unconfirmed inputs")
# Type 10 can be saved using verified catalogue sizes or independently entered nominal values.
type10={"type":"radiator","radiatorKind":"10","height":.6,"width":1,"qn":639,"n":1.2916,
        "radiatorReference":{"type":"10","height":.6,"length":1}}
mod.validate_heating(type10)
assert mod.heizkoerper_referenz_passt(type10)
assert math.isclose(mod.radiator_power(type10,75,65,20),639)
for height,length in ((.4,1),(.9,2.1)):
    invalid={**type10,"radiatorReference":{"type":"10","height":height,"length":length}}
    try: mod.validate_heating(invalid)
    except ValueError: pass
    else: raise AssertionError(invalid)
manual={**type10,"height":.4,"qn":450,"n":1.325}
del manual["radiatorReference"]
mod.validate_heating(manual)
print("PASS Type 10 reference and manual nominal values")

# Impossible heating temperatures must not produce arithmetic positive output.
assert mod.radiator_power(dict(type="radiator",qn=1000,n=1.3),45,55,20) is None
assert mod.radiator_power(dict(type="radiator",qn=1000,n=1.3),55,19,20) is None
assert mod.radiator_power(dict(type="radiator",qn=1000,n=1.3),20,20,20)==0

import json
example=json.loads((pathlib.Path(__file__).resolve().parents[2]/'docs/beispielhaus/Beispielhaus-Sonnenblick.json').read_text(encoding='utf-8'))
rad_room=next(c['room'] for c in example['components'] if c['type']=='radiator')
room=next(r for r in example['rooms'] if r['id']==rad_room)
temps={r['id']:r['temp'] for r in example['rooms']}
valid=mod.calculate(example,temps,{},3)[rad_room]
example['flow'],example['return']=45,55
invalid=mod.calculate(example,temps,{},3)[rad_room]
assert invalid['radiator_power_w'] is None
assert valid['design_w']==invalid['design_w'] and valid['load']==invalid['load']
print('PASS invalid emitter temperatures leave actual building heat balance unchanged')
