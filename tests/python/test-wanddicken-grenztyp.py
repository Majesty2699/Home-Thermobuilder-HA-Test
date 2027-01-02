"""Shared JS cases: nominal automatic wall group classification in HA."""
import importlib.util,json,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('neutral_model',root/'custom_components/thermobuilder/model.py');domain=importlib.util.module_from_spec(spec);spec.loader.exec_module(domain)
cases=json.loads(subprocess.check_output(['node','tests/javascript/test-wanddicken-grenztyp.cjs','--fixture'],cwd=root,text=True).splitlines()[-1])
for case in cases:
    m=case['m'];domain.validate(m)
    for r,expected in zip(m['rooms'],case['issues']):
        actual=domain.room_thermal_issues(m,r);assert sorted(actual,key=lambda x:(x['code'],x['id']))==expected,(actual,expected)
locked=cases[2]['m'];prior=cases[1]['m']
try:domain.assert_new_room_reviews(locked,prior)
except ValueError:pass
else:raise AssertionError('Stale nominal template received thermal release')
print(f'PASS #207 {len(cases)} JS/Python neutral automatic nominal template category/dimension, manual groups and ambiguity parity.')
