"""A fresh blank format12 project has no invented heat load in HA."""
import importlib.util
import json
import subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('thermobuilder_model',root/'custom_components/thermobuilder/model.py')
model=importlib.util.module_from_spec(spec);spec.loader.exec_module(model)
m=json.loads(subprocess.check_output(['node','tests/javascript/test-neues-leeres-projekt.cjs','--fixture'],cwd=root,text=True).splitlines()[-1])
for geometry_only in (True,False):
    m['geometryOnly']=geometry_only
    model.validate(m)
    row=model.calculate(m,{},{},0)['__total__']
    assert all(row[field] is None for field in ('load','design_w','net_w','design_net_w')),row
print('PASS JS blank project accepted by HA, no zero heat load for an empty format12 building.')
