"""A real JS partial-contact choice is accepted by the HA model without spreading to rest walls."""
import importlib.util
import json
import subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('thermobuilder_model',root/'custom_components/thermobuilder/model.py')
model=importlib.util.module_from_spec(spec);spec.loader.exec_module(model)
fixture=json.loads(subprocess.check_output(['node','tests/javascript/test-wandkontakt-abgleich.cjs','--fixture'],cwd=root,text=True).splitlines()[-1])
model.validate(fixture)
a,b,c=fixture['rooms']
assert model.geometry(a)[0]==12 and model.geometry(b)[0]==4
assert sorted(p['u'] for p in a['walls'].values())==[1.2,1.2,2.1]
assert c['walls']['n0']['u']==1.2
assert b['walls']['s0']['u']==2.1 and b['walls']['s0']['boundary']=='a'
assert fixture['components'][0]['offset']==.2 and fixture['components'][0]['confirmed'] is True
print('PASS JS partial wall group resolution accepted by HA; both rest segments and unrelated group members preserved.')
