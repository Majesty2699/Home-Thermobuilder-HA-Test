"""Shared neutral model: explicit scalar/detail calculation, no fallback, thermal locks and old format guard."""
import copy, importlib.util, json, math
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('thermobuilder_model',root/'custom_components/thermobuilder/model.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
base=json.loads((root/'tests/referenzfaelle/vollfenster-rundung.fixture').read_text(encoding='utf-8'))
m=copy.deepcopy(base);c=m['components'][0];c.update(glassW=2.4,glassH=2.3,uf=7,ug=2.7,psi=.02)
expected=(2.4*2.3*2.7+(6.5-2.4*2.3)*7+2*(2.4+2.3)*.02)/6.5
assert mod.fenster_wert_methode(m)=='legacy';assert math.isclose(mod.bauteil_uwert(m,c),expected,abs_tol=1e-8)
def choose(prior,mode):
    n=copy.deepcopy(prior);n.update(version=13,windowThermalMode=mode);mod.validate(n);return n
def rejects(fn):
    try:fn()
    except ValueError:return
    raise AssertionError('Expected validation failure')
scalar=choose(m,'pauschal');detail=choose(m,'detail');assert scalar['components']==detail['components']==m['components']
for n,u in ((scalar,1.3),(detail,expected)):
    mod.assert_room_review_locks(n,m);assert mod.room_release_status(n,n['rooms'][0])['issues']==[]
    n['rooms'][0]['review']['thermal']=True;mod.assert_room_review_locks(n,m);mod.assert_new_room_reviews(n,m)
    row=mod.calculate(n,{'demo':20},{},8)['demo'];assert math.isclose(row['components_w'][c['id']],round(6.5*u*12,2),abs_tol=1e-8);assert math.isfinite(row['design_w'])
rejects(lambda:mod.assert_room_review_locks(detail,scalar));rejects(lambda:mod.assert_room_review_locks(scalar,detail))
noglas=choose(base,'detail');assert mod.bauteil_uwert(noglas,noglas['components'][0]) is None
assert any(x['code']=='opening-u-missing' for x in mod.room_release_status(noglas,noglas['rooms'][0])['issues'])
invalid=copy.deepcopy(noglas);invalid['rooms'][0]['review']['thermal']=True;rejects(lambda:mod.assert_new_room_reviews(invalid,noglas));assert mod.calculate(invalid,{'demo':20},{},8)['demo']['design_w'] is None
no_scalar=choose(m,'pauschal');no_scalar['components'][0]['u']=0;assert mod.bauteil_uwert(no_scalar,no_scalar['components'][0]) is None;assert any(x['code']=='opening-u-missing' for x in mod.room_release_status(no_scalar,no_scalar['rooms'][0])['issues'])
old=copy.deepcopy(scalar);old['version']=12;rejects(lambda:mod.validate(old));absent=copy.deepcopy(scalar);del absent['windowThermalMode'];mod.validate(absent);assert math.isclose(mod.bauteil_uwert(absent,absent['components'][0]),expected,abs_tol=1e-8);unknown=copy.deepcopy(scalar);unknown['windowThermalMode']='legacy';rejects(lambda:mod.validate(unknown))
print('PASS Python project format 13, explicit calculation, missing active value unknown, retained fields, locks and version guards.')
shared=json.loads((root/'tests/referenzfaelle/fensterwert-gemeinsame-wand.fixture').read_text())
same_scalar=choose(shared,'pauschal');diff_detail=choose(shared,'detail')
for r in same_scalar['rooms']:assert mod.room_release_status(same_scalar,r)['issues']==[]
for r in diff_detail['rooms']:
    assert any(x['code']=='wall-conflict' for x in mod.room_thermal_issues(diff_detail,r))
    assert not any(x['code']=='wall-geometry-conflict' for x in mod.room_object_issues(diff_detail,r))
for r in same_scalar['rooms']:r['review']['thermal']=True
rows=mod.calculate(same_scalar,{'a':20,'b':15},{},8)
powers=[[v for k,v in rows[r]['components_w'].items() if k.startswith('win-')] for r in ('a','b')]
assert list(map(len,powers))==[1,1];assert powers[0][0]==round(1.2*1.4*1.3*5,2);assert powers[1][0]==-powers[0][0]
rejects(lambda:mod.assert_room_review_locks(diff_detail,same_scalar))
both_missing=choose(shared,'detail')
for c in both_missing['components']:del c['psi']
for r in both_missing['rooms']:
    issues=mod.room_thermal_issues(both_missing,r);assert any(x['code']=='opening-u-missing' for x in issues);assert not any(x['code']=='wall-conflict' for x in issues)
print('PASS mirrored opening active U, no silent fallback, conflict solely thermal and no double heat.')
panel_model=choose(m,'pauschal')
panel=panel_model['components'][0]
panel['panes']=[dict(left=.1,bottom=.1,width=2.4,height=2.3,kind='panel')]
mod.validate(panel_model)
assert mod.bauteil_uwert(panel_model,panel)==1.3
old=copy.deepcopy(panel_model);old['version']=12;del old['windowThermalMode'];rejects(lambda:mod.validate(old));old['version']=13;rejects(lambda:mod.validate(old))
pd=choose(panel_model,'detail');pc=pd['components'][0]
assert mod.bauteil_uwert(pd,pc) is None
pc['panes'][0]['up']=2;mod.validate(pd);assert mod.bauteil_uwert(pd,pc) is None
pc['panes'][0]['panelPsi']=0;mod.validate(pd);assert mod.bauteil_uwert(pd,pc)>0
assert pc['u']==1.3
print('PASS format13 incomplete opaque geometry, scalar independent, detail requires both explicitly entered values, old format rejects.')
