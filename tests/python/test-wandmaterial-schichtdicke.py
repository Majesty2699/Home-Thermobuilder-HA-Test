"""Shared #149 wall layer/geometry consistency and actual HA release validation."""
import importlib.util,json,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('neutral_model',root/'custom_components/thermobuilder/model.py')
domain=importlib.util.module_from_spec(spec);spec.loader.exec_module(domain)
cases=json.loads(subprocess.check_output(['node','tests/javascript/test-wandmaterial-schichtdicke.cjs','--fixture'],cwd=root,text=True).splitlines()[-1])
for c in cases:
    m=c['m'];domain.validate(m);result=domain.calculate(m,{}, {},None)
    for i,r in enumerate(m['rooms']):
        actual=[p['id'] for p in domain.room_thermal_issues(m,r) if p['code']=='wall-material-thickness-conflict']
        assert actual==c['issues'][i],(c['name'],actual,c['issues'][i])
        load=result[r['id']]['design_w'];expected=c['load'][i]
        assert (load is None if expected is None else load is not None and abs(load-expected)<.011),(c['name'],load,expected)
        if actual:assert not result[r['id']]['thermalReview']['released']
stale=cases[1]['m'];prior=json.loads(json.dumps(stale));prior['rooms'][0]['review']['thermal']=False
try:domain.assert_new_room_reviews(stale,prior)
except ValueError:pass
else:raise AssertionError('Stale linked wall was released')
print(f'PASS #149: {len(cases)} shared validated JS/Python layer dimension cases, physical wall faces and release gate.')
