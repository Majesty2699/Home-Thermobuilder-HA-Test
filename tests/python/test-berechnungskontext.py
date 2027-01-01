"""Instrument actual backend geometry and reads on a neutral multi-room model."""
import copy
import importlib.util
import json
from pathlib import Path

src=Path(__file__).resolve().parents[2]/'custom_components'/'thermobuilder'/'model.py'
spec=importlib.util.spec_from_file_location('neutral_model',src)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
modell={'version':12,'name':'Neutral','outside':-10,'currentOutside':5,'flow':55,'return':45,'rooms':[],'components':[]}
for i in range(12):
    raum={'id':f'neutral-{i}','name':f'Neutral {i}','rects':[[4.2*(i%4),3.2*(i//4),4,3]],'h':2.5,'temp':20,'actual':20,'air':.5,'ceilU':1.25,'ceilT':15,'floorU':2.5,'floorT':20,'walls':{},'confirmed':True,'review':{'geometry':True,'objects':True,'thermal':True},'sensor':'','thermostat':''}
    for w in mod.geometry(raum)[1]:raum['walls'][w['id']]={'u':1,'boundary':'outside','neighborT':20,'thickness':.2}
    modell['rooms'].append(raum)
    for j,typ in enumerate(('window','radiator')):modell['components'].append({'id':f'neutral-{i}-{j}','room':raum['id'],'wall':'n0','type':typ,'offset':1,'width':1,'height':1.2 if typ=='window' else .6,'sill':.9 if typ=='window' else .1,'u':1.3,'qn':1000,'n':1.3,'confirmed':True,'radiatorNominalConfirmed':True})

class GezaehlteListe(list):
    def __iter__(self):
        zaehler['objektscans']+=1
        for x in super().__iter__():
            zaehler['objektbesuche']+=1
            yield x

ziel=('geometry','wandkontakte','wall_sections','section_openings')
zaehler={k:0 for k in (*ziel,'objektscans','objektbesuche')}
def instrumentiere(name,original):
    def aufruf(*args,**kwargs):
        zaehler[name]+=1
        return original(*args,**kwargs)
    return aufruf
for name in ziel:setattr(mod,name,instrumentiere(name,getattr(mod,name)))
def pruefe(m,temps,aussen):
    m['components']=GezaehlteListe(m['components']);vor=json.dumps(m,sort_keys=True)
    for k in zaehler:zaehler[k]=0
    result=mod.calculate(m,temps,{},aussen);werte=zaehler.copy()
    assert json.dumps(m,sort_keys=True)==vor
    assert werte=={'geometry':12,'wandkontakte':48,'wall_sections':48,'section_openings':96,'objektscans':1,'objektbesuche':len(m['components'])},werte
    return result

temps={r['id']:18+i/3 for i,r in enumerate(modell['rooms'])}
a=pruefe(modell,temps,5);b=pruefe(modell,temps,5);assert a==b
assert a['__total__']['design_w'] is not None
modell['components'][0]['width']=.67;neu=pruefe(modell,temps,5);assert a!=neu
fehlend=pruefe(modell,{},None);assert fehlend['__total__']['load'] is None
assert fehlend['__total__']['design_w']==neu['__total__']['design_w']
balance=copy.deepcopy(modell);balance['thermalZones']=[{'id':'ref-neutral','name':'Neutral','kind':'attic','mode':'balance','temp':10,'actual':10,'sensor':'','outdoorH':20}];balance['rooms'][0]['ceilRef']='ref-neutral';pruefe(balance,temps,5)

# Adjacent opening geometry is shared, but unlike U-values must remain a thermal conflict.
spiegel=copy.deepcopy(modell)
spiegel['components'] += [dict(id='mirror-a',room='neutral-0',wall='e0',type='door',offset=1,width=1,height=2,sill=0,u=1,confirmed=True),dict(id='mirror-b',room='neutral-1',wall='w0',type='door',offset=1,width=1,height=2,sill=0,u=2,confirmed=True)]
r=spiegel['rooms'][0];k=mod.BerechnungsKontext(spiegel);w=next(w for w in k.geometrien[r['id']][1] if w['id']=='e0');s=next(s for s in k.abschnitte(r,w) if s.get('contact'))
assert k.oeffnungen(r,w,s,True)[1] is False and k.oeffnungen(r,w,s,False)[1] is True
assert len(k.oeffnungen(r,w,s,True)[0])==1 and len(k.oeffnungen(r,w,s,False)[0])==2
assert k.oeffnungen(r,w,s,True) is k.oeffnungen(r,w,s,True)
assert k.bauteile(r)[0] is spiegel['components'][0]
assert pruefe(spiegel,temps,5)['neutral-0']['load'] is None
spiegel['components'][-1]['u']=1;assert pruefe(spiegel,temps,5)['neutral-0']['load'] is not None

# A missing shared U can have distinct legacy fallback parameters. Cache key must honor both.
vorlage=copy.deepcopy(modell);r=vorlage['rooms'][0];r['walls']['e0'].pop('u');vorlage['rooms'][1]['walls']['w0'].pop('u');k=mod.BerechnungsKontext(vorlage);w=next(w for w in k.geometrien[r['id']][1] if w['id']=='e0')
assert next(s for s in k.abschnitte(r,w,.8) if s.get('contact'))['u']==.8
assert next(s for s in k.abschnitte(r,w,1) if s.get('contact'))['u']==1
print('PASS backend context: one index scan, 48 physical wall projections, 96 opening projections; model unchanged, actual edit, missing live data, balance and mirror-conflict separation.')

# HA's independent lock signature comparison shares one old and one new projection.
# A save of an unrelated project name must not recompute the walls per module.
alt=copy.deepcopy(modell);nachher=copy.deepcopy(alt);nachher['name']='Neutral umbenannt'
for k in zaehler:zaehler[k]=0
mod.assert_room_review_locks(nachher,alt)
assert zaehler=={'geometry':24,'wandkontakte':96,'wall_sections':96,'section_openings':0,'objektscans':4,'objektbesuche':96},zaehler
for aendern in (lambda m:m['rooms'][0].update(h=2.7),lambda m:m['components'][0].update(width=.5),lambda m:m['rooms'][0]['walls']['n0'].update(u=2.2)):
    n=copy.deepcopy(alt);aendern(n);vor=json.dumps(n,sort_keys=True)
    try:mod.assert_room_review_locks(n,alt)
    except ValueError:pass
    else:raise AssertionError('Locked change passed')
    assert json.dumps(n,sort_keys=True)==vor
n=copy.deepcopy(alt);n['rooms'][0]['sensor']='sensor.neutral';mod.assert_room_review_locks(n,alt)
print('PASS backend lock signatures: 24 geometries, 96 contact and wall projections, 4 object scans; same accepted/rejected scopes.')
