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

# A geometry correction is accepted by the genuine HA model validator, not a
# separate thermal or browser-local representation.
geo=json.loads(subprocess.check_output(['node','tests/javascript/test-measure-constraints.cjs','--nennmass-fixture'],cwd=root,text=True).splitlines()[-1])
old,new=geo['vorher'],geo['kandidat'];domain.validate(old);domain.validate(new)
assert new['rooms'][0]['rects']==old['rooms'][0]['rects']
assert new['rooms'][1]['rects']==[[4.2,0,2.999,3]] and new['rooms'][2]['rects']==[[4.2,3.2,2.999,3]]
rooms={r['id']:r for r in new['rooms']};geos={r['id']:domain.geometry(r) for r in new['rooms']}
w=next(w for w in geos['a'][1] if w['id']=='e0');s=domain.wall_sections(rooms['a'],w,rooms,geos)
assert {x['contact']['id'] for x in s if x.get('contact')}=={'b','c'}
assert all(not x.get('geometry_conflict',False) for x in s)
locked=deepcopy(old);locked['rooms'][1]['review']=dict(geometry=True,objects=False,thermal=False);candidate=deepcopy(new);candidate['rooms'][1]['review']=locked['rooms'][1]['review']
try:domain.assert_room_review_locks(candidate,locked)
except ValueError:pass
else:raise AssertionError('Locked T-junction geometry correction accepted')
print('PASS JS T-junction correction accepted by Python with shared contact topology, exact geometry and thermal values; locked modification rejected.')
