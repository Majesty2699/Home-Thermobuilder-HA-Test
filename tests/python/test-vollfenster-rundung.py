"""Shared neutral regression: full facade opening and real overage."""
import copy, importlib.util, json, math
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location("thermobuilder_model",root/"custom_components"/"thermobuilder"/"model.py")
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
m=json.loads((root/"tests/referenzfaelle/vollfenster-rundung.fixture").read_text(encoding="utf-8"))
r=m["rooms"][0]; c=m["components"][0]
w=next(w for w in mod.geometry(r)[1] if w["id"]=="p0")
net=w["length"]*r["h"]-c["width"]*c["height"]
assert -1e-8<net<0, net
mod.validate(m)
assert mod.room_release_status(m,r)["issues"]==[]
released=copy.deepcopy(m); released["rooms"][0]["review"]["thermal"]=True
mod.assert_room_review_locks(released,m);mod.assert_new_room_reviews(released,m)
result=mod.calculate(released,{"demo":20},{},8)["demo"]
assert math.isfinite(result["design_w"]), result
assert result["components_w"]["p0"]==0
assert math.isclose(result["components_w"]["demo-window"],6.5*1.3*12,abs_tol=1e-8)
bad=copy.deepcopy(m);bad["components"][0]["width"]+=.0001
bad_released=copy.deepcopy(bad);bad_released["rooms"][0]["review"]["thermal"]=True
try:mod.assert_new_room_reviews(bad_released,bad)
except ValueError as exc:assert "Raumwärmebilanz" in str(exc), exc
else:raise AssertionError("real oversized opening incorrectly released")
assert mod.calculate(bad_released,{"demo":20},{},8)["demo"]["design_w"] is None
print("PASS Python full facade exact zero and finite release; real overage rejected.")
