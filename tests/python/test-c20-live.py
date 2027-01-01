"""Pure backend parity, no HA installation or real entities needed."""
from pathlib import Path
from types import SimpleNamespace as N
import importlib.util
p=Path(__file__).resolve().parents[2]/"custom_components"/"thermobuilder"/"live_data.py"
spec=importlib.util.spec_from_file_location("live_data",p);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
def st(state,unit=None,**attrs):return N(state=state,attributes={"unit_of_measurement":unit,**attrs})
h=N(config=N(units=N(temperature_unit="°F")),states={"sensor.room":st("21","°C"),"sensor.out":st("41","°F"),"climate.rad":st("heat",current_temperature=68,temperature=70),"sensor.h":st("45","%"),"sensor.bad":st("200","°C"),"sensor.no":st("unknown","°C"),"sensor.w":st("10","W"),"sensor.empty":st("","°C")})
m={"outsideSensor":"sensor.out","rooms":[{"id":"room","sensor":"sensor.room","thermostat":"climate.rad","humiditySensor":"sensor.h"}]}
t,th,target,humidity,status,out=mod.gather(h,m)
assert t["room"]==21 and th["room"]==20 and abs(target["room"]-21.111111)<.00001
assert humidity["room"]==45 and out["value"]==5
for key in ["sensor.bad","sensor.no","sensor.w","sensor.empty","sensor.missing","sensor.thermobuilder_loop","switch.x"]:assert mod.measurement(h,key)["status"]=="invalid",key
assert mod.measurement(h,"")["status"]=="unbound"
assert mod.measurement(h,"sensor.room","humidity")["status"]=="invalid"
assert set(status["room"])=={"temps","thermostats","targets","humidity"}
h.states['weather.home']=st('cloudy',temperature=46.4,temperature_unit='\u00b0F')
assert mod.measurement(h,'weather.home')['status']=='invalid'
assert abs(mod.gather(h,{**m,'outsideSensor':'weather.home'})[-1]['value']-8)<1e-8
h.states['weather.home'].attributes.pop('temperature_unit')
assert mod.gather(h,{**m,'outsideSensor':'weather.home'})[-1]['value'] is None
h.states['weather.home'].attributes['temperature_unit']='\u00b0F';h.states['weather.home'].state='unknown'
assert mod.gather(h,{**m,'outsideSensor':'weather.home'})[-1]['value'] is None
print("PASS C20 Python measurement parity, missing/invalid units and values, explicit weather attributes.")

import json, math
for fall in json.loads((p.parents[2]/'tests/referenzfaelle/aussentemperatur-quelle.fixture').read_text(encoding='utf-8')):
    h.states[fall['entity']]=N(state=fall['state'],attributes=fall['attributes'])
    resultat=mod.measurement(h,fall['entity'],kind='outsideTemperature')
    assert resultat['status']==fall['status'],fall['name']
    assert (resultat['value'] is None if fall['value'] is None else math.isclose(resultat['value'],fall['value'],abs_tol=1e-8)),fall['name']
print('PASS same 12 outside-source fixtures as JavaScript views.')

for fall in json.loads((p.parents[2]/'tests/referenzfaelle/raum-messquelle.fixture').read_text(encoding='utf-8')):
    h.states[fall['entity']]=N(state=fall['state'],attributes=fall['attributes'])
    model={'rooms':[{'id':'raum',fall['field']:fall['entity']}]}
    profil={'measurementSources':{'room|raum|'+fall['field']:fall['quelle']}} if 'quelle' in fall else {}
    result=mod.gather(h,model,profil)
    resultat=result[4]['raum'][fall['valueField']]
    assert resultat['status']==fall['status'],fall['name']
    assert (resultat['value'] is None if fall['value'] is None else math.isclose(resultat['value'],fall['value'],abs_tol=1e-8)),fall['name']
print('PASS 13 common room, thermostat, target and humidity source fixtures.')

# State.last_updated in Home Assistant is an aware datetime. Keep the same
# 5-second tolerance as the browser and do not invent timestamps for old data.
from datetime import datetime, timedelta, timezone
jetzt=datetime(2026,2,1,12,tzinfo=timezone.utc)
for versatz,gueltig,feld in [(-60000,True,"last_updated"),(0,True,"last_updated"),(2000,True,"last_updated"),(5000,True,"last_updated"),(5001,False,"last_updated"),(60000,False,"last_changed"),(None,True,"last_updated"),("ungueltig",True,"last_updated")]:
    for entitaet,zustand,attribute,kind,erwartet in [
        ("sensor.neutral_temp","19",{"unit_of_measurement":"°C"},"temperature",19),
        ("weather.neutral","cloudy",{"temperature":5,"temperature_unit":"°C"},"outsideTemperature",5),
        ("sensor.neutral_humidity","53",{"unit_of_measurement":"%"},"humidity",53),
        ("climate.neutral","heat",{"current_temperature":20,"temperature_unit":"°C"},"temperature",20),
    ]:
        st=N(state=zustand,attributes=attribute)
        if versatz is not None:setattr(st,feld,jetzt+timedelta(milliseconds=versatz) if isinstance(versatz,int) else versatz)
        h.states[entitaet]=st
        lesung=mod.measurement(h,entitaet,kind,jetzt=jetzt)
        assert lesung["status"]==("valid" if gueltig else "invalid"),lesung
        assert lesung["value"]==(erwartet if gueltig else None),lesung
        if not gueltig:assert "Zukunft" in lesung["reason"],lesung
print("PASS: Python HA state timestamp parity, five-second boundary and missing timestamp.")
