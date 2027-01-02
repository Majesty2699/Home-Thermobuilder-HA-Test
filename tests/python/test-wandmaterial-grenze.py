"""Shared JS fixtures: same wall material provenance/grenzart review in HA."""
import importlib.util,json,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('neutral_model',root/'custom_components/thermobuilder/model.py');domain=importlib.util.module_from_spec(spec);spec.loader.exec_module(domain)
cases=json.loads(subprocess.check_output(['node','tests/javascript/test-wandmaterial-grenze.cjs','--fixture'],cwd=root,text=True).splitlines()[-1])
for case in cases:
    m=case['m'];domain.validate(m)
    for r,expected in zip(m['rooms'],case['issues']):
        actual=domain.room_thermal_issues(m,r);assert sorted(actual,key=lambda x:(x['code'],x['id']))==expected,(actual,expected)
locked=cases[3]['m']
assert any(x['code']=='wall-material-boundary-conflict' for x in domain.room_thermal_issues(locked,locked['rooms'][0]))
prior=json.loads(json.dumps(locked));prior['rooms'][0]['review']['thermal']=False
try:domain.assert_new_room_reviews(locked,prior)
except ValueError:pass
else:raise AssertionError('Stale auto material received new release')
print(f'PASS #206 {len(cases)} JS/Python neutral wall boundary/material cases, incompatible locked import remains blocked.')
