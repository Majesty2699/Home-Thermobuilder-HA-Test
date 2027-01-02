"""Shared legacy window calculation fixtures, full HA validate and heat calculation."""
import importlib.util,json,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('neutral_model',root/'custom_components/thermobuilder/model.py')
domain=importlib.util.module_from_spec(spec);spec.loader.exec_module(domain)
cases=json.loads(subprocess.check_output(['node','tests/javascript/test-altfenster-waerme.cjs','--fixture'],cwd=root,text=True).splitlines()[-1])
def near(a,b,tol=1e-8):
    assert (a is None if b is None else a is not None and abs(a-b)<tol),(a,b)
for case in cases:
    m=case['m'];r=m['rooms'][0];c=m['components'][0]
    domain.validate(m)
    near(domain.bauteil_uwert(m,c),case['u'])
    status=domain.fenster_waermestatus(c,domain.fenster_wert_methode(m))
    near(status['uw'],case['u']);assert status['freigabefaehig']==(case['u'] is not None)
    row=domain.calculate(m,{r['id']:20},{},-10)[r['id']]
    near(row['design_w'],case['load'],.011)
    near(row['components_w'][c['id']],case['q'],.011)
    assert any(x['code']=='opening-u-missing' for x in domain.room_thermal_issues(m,r))==(case['u'] is None)
print(f'PASS #148: {len(cases)} shared JS/Python validated legacy window losses, correct unknown propagation.')
