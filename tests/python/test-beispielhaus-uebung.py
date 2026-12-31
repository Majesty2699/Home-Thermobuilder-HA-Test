"""A neutral, initially unconfirmed onboarding exercise remains an actual HA model."""
import copy
import importlib.util
import json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('thermobuilder_model',root/'custom_components/thermobuilder/model.py')
model=importlib.util.module_from_spec(spec);spec.loader.exec_module(model)
m=json.loads((root/'docs/beispielhaus/Beispielhaus-Sonnenblick-Uebung.json').read_text(encoding='utf-8'))
model.validate(m)
assert m['version']==12
temps={r['id']:r['temp'] for r in m['rooms']}
def berechnung():return model.calculate(m,temps,{},m['outside'])['__total__']['design_w']
assert berechnung() is None
prior=copy.deepcopy(m)
for r in m['rooms']:
    r['confirmed']=True
    assert not model.room_geometry_issues(m,r)
    r['review']['geometry']=True
model.assert_room_review_locks(m,prior)
assert berechnung() is None
prior=copy.deepcopy(m)
for c in m['components']: c['confirmed']=True
for r in m['rooms']:
    assert not model.room_object_issues(m,r)
    r['review']['objects']=True
model.assert_room_review_locks(m,prior)
assert berechnung() is None
prior=copy.deepcopy(m)
for c in m['components']:
    if c['type']=='radiator': c['radiatorNominalConfirmed']=True
for r in m['rooms']:
    assert not model.room_release_issues(m,r)
    r['review']['thermal']=True
model.assert_room_review_locks(m,prior)
assert berechnung()==2654.6,berechnung()
print('PASS exercise starts without a released heat load and reaches 2654.6 W only through explicit separate review.')

# Actual model calculation reuses the already derived thermal issue list.
original=model.room_thermal_issues
calls=0
def counted(*args,**kwargs):
    global calls
    calls+=1
    return original(*args,**kwargs)
model.room_thermal_issues=counted
for room in m['rooms']:
    known=original(m,room)
    snapshot=copy.deepcopy(known)
    assert model.room_release_issues(m,room,known_issues=known)==model.room_release_issues(m,room)
    assert known==snapshot
calls=0
assert berechnung()==2654.6
assert calls==len(m['rooms']),calls
print('PASS one thermal issue derivation per room in actual HA calculation, identical issue lists and unchanged output.')
first=m['rooms'][0]
assert model.room_release_status(m,first)['released'] is True
first['review']['objects']=False
status=model.room_release_status(m,first)
assert status['geometry'] and status['thermal'] and not status['objects'] and not status['issues'] and not status['released']
assert berechnung() is None
print('PASS HA release pauses on independent object unlock even when physical issue list is empty.')
