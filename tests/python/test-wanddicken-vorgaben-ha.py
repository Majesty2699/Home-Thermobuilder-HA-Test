"""The existing wall-group model carries exact thickness templates across HA validation."""
import importlib.util,json,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('neutral_model',root/'custom_components/thermobuilder/model.py');domain=importlib.util.module_from_spec(spec);spec.loader.exec_module(domain)
fixture=json.loads(subprocess.check_output(['node','tests/javascript/test-wanddicken-vorgaben.cjs','--fixture'],cwd=root,text=True).splitlines()[-1]);m=fixture['model'];domain.validate(m)
assert m['rooms'][0]['walls']['e0']['u']==3.3 and m['rooms'][1]['walls']['w0']['u']==3.3
for r in m['rooms']:
    actual=domain.room_thermal_issues(m,r)
    expected=fixture['issues'][r['id']]
    assert sorted(actual,key=lambda x:(x['code'],x['id']))==expected,(actual,expected)
assert any(x['code']=='wall-u-missing' for x in fixture['issues']['demo'])
for changed in (0,-1):
    bad=json.loads(json.dumps(m));next(g for g in bad['wallGroups'] if g['id']=='wg-standard-dicke-inside-100')['u']=changed
    try:domain.validate(bad);raise AssertionError('malformed group accepted')
    except ValueError:pass
print('PASS exact JS wall thickness group definitions and HA validation; shared U and missing-template zero issues agree.')

from copy import deepcopy
material=fixture['materialFixture'];domain.validate(material)
g=next(g for g in material['wallGroups'] if g['id']=='wg-standard-dicke-outside-250')
assert abs(g['u']-1/(.13+.25/2.3+.04))<5e-7
assert material['rooms'][0]['walls']['n0']['u']==g['u'] and domain.fenster_wert_methode(material)=='legacy'
for change in (lambda x:x.update(version=12),lambda x:next(g for g in x['wallGroups'] if 'material' in g)['material'].update({'lambda':3}),lambda x:next(g for g in x['wallGroups'] if 'material' in g)['material'].update(provenance='measured'),lambda x:next(g for g in x['wallGroups'] if 'material' in g)['material'].update(name=' ')):
    bad=deepcopy(material);change(bad)
    try:domain.validate(bad)
    except ValueError:pass
    else:raise AssertionError('Malformed material template accepted')
locked=deepcopy(material);locked['rooms'][0]['review']=dict(geometry=True,objects=True,thermal=True)
candidate=deepcopy(locked);next(g for g in candidate['wallGroups'] if 'material' in g)['material']['provenance']='derived'
domain.validate(candidate)
try:domain.assert_room_review_locks(candidate,locked)
except ValueError:pass
else:raise AssertionError('Thermal material provenance changed under lock')
print('PASS JS material wall template accepted by Python, independent legacy windows, invalid source/U and equal-U provenance edits under lock rejected.')
