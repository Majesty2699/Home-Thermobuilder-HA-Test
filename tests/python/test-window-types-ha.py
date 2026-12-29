"""Window-wing metadata and rendering hints must not modify thermal values."""
import copy
import importlib.util
from pathlib import Path
src=Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"model.py"
spec=importlib.util.spec_from_file_location("thermobuilder_model",src)
mod=importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
r=dict(id="demo",name="Room",rects=[[0,0,4,3]],h=2.5,temp=20,actual=20,air=0,ceilU=0,ceilT=15,floorU=0,floorT=20,walls={},confirmed=True)
c=dict(id="win",room="demo",wall="n0",type="window",offset=.8,width=2,height=1.5,sill=.7,u=1.3,confirmed=True)
m=dict(version=1,outside=-10,currentOutside=-10,flow=55,**{"return":45},rooms=[r],components=[c])
mod.validate(m); before=mod.calculate(m,{"demo":20},{},-10)
p=copy.deepcopy(m);p["version"]=5;p["components"][0]["windowWings"]=["fixed","turnLeft","tiltTurnRight"]
mod.validate(p); assert mod.calculate(p,{"demo":20},{},-10)==before
for changes in ({"version":4},{"windowWings":[]},{"windowWings":["x"]},{"windowWings":["fixed"]*4},{"windowWings":[{}]},{"type":"radiator"}):
    invalid=copy.deepcopy(p)
    if "version" in changes: invalid.update(changes)
    else: invalid["components"][0].update(changes)
    try: mod.validate(invalid)
    except ValueError: pass
    else: raise AssertionError(str(changes)+" unexpectedly accepted")
print("PASS Python explicit window wings: valid opt-in, legacy thermal parity and malformed metadata rejected.")

# An explicitly placed jamb is a visualization property, not a second opening.
door=copy.deepcopy(m);door["components"][0].update(type="door",offset=.2,width=.9,height=2,sill=0,u=2)
mod.validate(door);base=mod.calculate(door,{"demo":20},{},-10)
placed=copy.deepcopy(door);placed["version"]=8;placed["components"][0]["doorMount"]="opposite"
mod.validate(placed);assert mod.calculate(placed,{"demo":20},{},-10)==base
for key,value in (("version",7),("doorMount","invalid"),("type","window")):
    invalid=copy.deepcopy(placed)
    if key=="version":invalid[key]=value
    else:invalid["components"][0][key]=value
    try:mod.validate(invalid)
    except ValueError:pass
    else:raise AssertionError(key+" unexpectedly accepted")
print("PASS Python explicit door mounting: format 8 guard and unchanged thermal output.")

# Independent leaves are opt-in format 9; glass and plate heat loss remains unchanged.
plain=copy.deepcopy(m);plain['version']=7;component=plain['components'][0]
component.update(ug=2.1,uf=3.0,psi=.02,panes=[dict(left=.05,bottom=.05,width=.65,height=1.4),dict(left=.75,bottom=.05,width=.55,height=1.4),dict(left=1.35,bottom=.05,width=.6,height=1.4,kind='panel',up=1.4,panelPsi=.03)])
mod.validate(plain);calc_plain=mod.calculate(plain,{'demo':20},{},-10)
with_leaf=copy.deepcopy(plain);with_leaf['version']=9;panes=with_leaf['components'][0]['panes'];panes[0]['leaf']=dict(id='leaf-a',role='door',operation='tiltTurnLeft',direction='inward',contactSensor='binary_sensor.demo_window');panes[1]['leaf']=dict(id='leaf-b',role='window',operation='tilt',direction='outward',contactSensor='binary_sensor.demo_contact')
mod.validate(with_leaf);assert mod.calculate(with_leaf,{'demo':20},{},-10)==calc_plain
for invalid_kind in ('old-version','duplicate-id','duplicate-contact','opaque-leaf','door-tilt','bad-role','parent-duplicate'):
    invalid=copy.deepcopy(with_leaf);cc=invalid['components'][0];pp=cc['panes']
    if invalid_kind=='old-version':invalid['version']=8
    elif invalid_kind=='duplicate-id':pp[1]['leaf']['id']=pp[0]['leaf']['id']
    elif invalid_kind=='duplicate-contact':pp[1]['leaf']['contactSensor']=pp[0]['leaf']['contactSensor']
    elif invalid_kind=='opaque-leaf':pp[2]['leaf']=copy.deepcopy(pp[0]['leaf'])
    elif invalid_kind=='door-tilt':pp[0]['leaf']['operation']='tilt'
    elif invalid_kind=='bad-role':pp[0]['leaf']['role']='unknown'
    else:cc['contactSensor']=pp[0]['leaf']['contactSensor']
    try:mod.validate(invalid)
    except ValueError:pass
    else:raise AssertionError(invalid_kind)
print('PASS Python independent facade roles, format 9, duplicate contact prevention, fixed thermal balance.')
