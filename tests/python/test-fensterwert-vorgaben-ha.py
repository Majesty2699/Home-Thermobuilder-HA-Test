"""Persist optional global thermal defaults without silently changing existing windows."""
import copy
import json
import importlib.util
from pathlib import Path
src=Path(__file__).resolve().parents[2]/'custom_components'/'thermobuilder'/'model.py'
spec=importlib.util.spec_from_file_location('thermobuilder_model',src)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
r=dict(id='neutral',name='Prüfraum',rects=[[0,0,4,3]],h=2.5,temp=20,actual=20,air=0,ceilU=1,ceilT=15,floorU=1,floorT=20,walls={},confirmed=True)
c=dict(id='win',room='neutral',wall='n0',type='window',offset=.8,width=1.5,height=1.4,sill=.5,u=1.3,confirmed=True,ug=1.1,uf=1.5,psi=.02,glassW=1.2,glassH=1.1)
m=dict(version=1,outside=-10,currentOutside=-10,flow=55,**{'return':45},rooms=[r],components=[c]);mod.validate(m)
before=mod.calculate(m,{'neutral':20},{},-10);candidate=copy.deepcopy(m);candidate['windowThermalDefaults']={'uf':5.7,'ug':2.7};candidate=json.loads(json.dumps(candidate));mod.validate(candidate);assert mod.calculate(candidate,{'neutral':20},{},-10)==before
candidate['components'][0].update(candidate['windowThermalDefaults']);mod.validate(candidate)
expected=(1.2*1.1*2.7+(1.5*1.4-1.2*1.1)*5.7+2*(1.2+1.1)*.02)/(1.5*1.4);assert abs(mod.uw(candidate['components'][0])-expected)<1e-10
for v in [None,{}, {'ug':0,'uf':5.7},{'ug':'2.7','uf':5.7},{'ug':2.7,'uf':21},{'ug':2.7,'uf':True},{'uf':2,'ug':2,'extra':1}]:
    invalid=copy.deepcopy(candidate);invalid['windowThermalDefaults']=v
    try: mod.validate(invalid)
    except ValueError: pass
    else: raise AssertionError(f'Unexpected valid defaults: {v!r}')
print('PASS Python global window value persistence, legacy Uw unchanged, explicit detailed Uw and invalid inputs.')
