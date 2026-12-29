"""Optional visual mounting is validated without changing heating power."""
import importlib.util, pathlib, copy
src=pathlib.Path(__file__).resolve().parents[2]/'custom_components'/'thermobuilder'/'model.py'
spec=importlib.util.spec_from_file_location('model',src); mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
c={'type':'radiator','qn':1000,'n':1.3}
power=mod.radiator_power(c,55,45,20)
for side in ('left','right'):
    for level in ('top','bottom'):
        for axis in ('room','along','vertical'):
            c['thermostatMount']={'side':side,'level':level,'axis':axis}
            mod.validate_heating(c)
            assert mod.radiator_power(c,55,45,20)==power
for mount in (None, {}, {'side':'left','level':'top','axis':'bad'}, {'side':'left','level':'top','axis':'room','extra':5}):
    bad=copy.deepcopy(c);bad['thermostatMount']=mount
    try: mod.validate_heating(bad)
    except ValueError: pass
    else: raise AssertionError('Invalid mounting accepted')
bad=copy.deepcopy(c);bad['type']='window'
try: mod.validate_heating(bad)
except ValueError: pass
else: raise AssertionError('Non-radiator mounting accepted')
# Complete backend project validation and calculation preserve the physical metadata and thermal output.
model={'version':1,'name':'Neutral','outside':-10,'currentOutside':5,'flow':55,'return':45,'outsideSensor':'','rooms':[{'id':'r','name':'Neutral','rects':[[0,0,4,3]],'h':2.5,'temp':20,'actual':20,'air':.5,'ceilU':1.25,'ceilT':15,'floorU':2.5,'floorT':20,'walls':{},'confirmed':True,'sensor':'','thermostat':''}],'components':[dict(c,id='rad',room='r',wall='n0',offset=1,width=1,height=.6,sill=.15,u=0,confirmed=True)]}
without=copy.deepcopy(model);del without['components'][0]['thermostatMount']
validated=mod.validate(copy.deepcopy(model));assert validated['components'][0]['thermostatMount']==c['thermostatMount']
assert mod.calculate(validated,{'r':20},{},5)==mod.calculate(mod.validate(without),{'r':20},{},5)
print('PASS thermostat mounts, validation, full project persistence and thermal invariance')
