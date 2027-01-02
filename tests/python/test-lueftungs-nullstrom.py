"""Shared neutral #147 cases; zero effective flow is not unknown heat transfer."""
import importlib.util,json,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('neutral_model',root/'custom_components/thermobuilder/model.py')
domain=importlib.util.module_from_spec(spec);spec.loader.exec_module(domain)
fixture=json.loads(subprocess.check_output(['node','tests/javascript/test-lueftungs-nullstrom.cjs','--fixture'],cwd=root,text=True).splitlines()[-1])
for c in fixture['cases']:
    q=list(domain.ventilation_details(c['r'],30,c['T'],c['outside'],c['design']).values())
    assert len(q)==len(c['expected'])
    for a,b in zip(q,c['expected']):
        assert (a is None if b is None else a is not None and abs(a-b)<1e-8),(c,q)
m=fixture['m'];domain.validate(m);rid=m['rooms'][0]['id'];row=domain.calculate(m,{rid:22},{},None)[rid]
assert abs(row['load']-fixture['live'])<.011,(row,fixture)
assert abs(row['design_w']-fixture['design'])<.011
assert all(v==0 for k,v in row['components_w'].items() if k.startswith('air'))
print('PASS #147: ten shared JS/Python airflow cases, validated Format-13 full live and norm calculation.')
