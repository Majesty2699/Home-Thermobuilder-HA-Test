"""Confirmed pair conflicts must block new object locks in server model."""
import copy,importlib.util,json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('mod',root/'custom_components/thermobuilder/model.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
m=json.loads((root/'docs/beispielhaus/Beispielhaus-Sonnenblick.json').read_text(encoding='utf-8'))
heater=next(c for c in m['components'] if c['type']=='radiator')
r=next(r for r in m['rooms'] if r['id']==heater['room'])
assert not any('overlap-conflict' in p['code'] for p in mod.room_object_issues(m,r))
collision=copy.deepcopy(heater);collision['id']='neutral-overlap-heater';collision['confirmed']=True
m['components'].append(collision)
issues=mod.room_object_issues(m,r)
assert {(p['id'],p['code']) for p in issues if p['code']=='object-radiator-overlap-conflict'}=={(heater['id'],'object-radiator-overlap-conflict'),(collision['id'],'object-radiator-overlap-conflict')}
m['components'].pop()
window=next(c for c in m['components'] if c['type']=='window')
r=next(r for r in m['rooms'] if r['id']==window['room'])
collision=copy.deepcopy(window);collision['id']='neutral-overlap-window';collision['confirmed']=True
m['components'].append(collision)
issues=mod.room_object_issues(m,r)
assert {(p['id'],p['code']) for p in issues if p['code']=='object-overlap-conflict'}=={(window['id'],'object-overlap-conflict'),(collision['id'],'object-overlap-conflict')}
print('PASS confirmed physical object pairs: radiator/radiator and opening overlaps, intentional distinct depth ignored.')
