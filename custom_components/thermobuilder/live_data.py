"""Read-only, bounded interpretation of HA temperature and humidity states."""
import math
import re

ENTITY = re.compile(r"^(sensor|climate)\.[a-z0-9_]+$")
OUTSIDE_ENTITY = re.compile(r"^(sensor|climate|weather)\.[a-z0-9_]+$")

def measurement(hass, entity, kind="temperature", attribute="current_temperature"):
    def result(status, reason, value=None):
        return {"status": status, "reason": reason, "value": value}
    if not entity:
        return result("unbound", "Nicht verknüpft")
    if not isinstance(entity, str) or len(entity)>255 or not (OUTSIDE_ENTITY if kind=="outsideTemperature" else ENTITY).fullmatch(entity) or entity.startswith("sensor.thermobuilder_") or (kind=="humidity" and not entity.startswith("sensor.")):
        return result("invalid", "Unpassender Entitätstyp")
    state = hass.states.get(entity)
    if state is None:
        return result("invalid", "Entität nicht vorhanden")
    if state.state in ("unknown","unavailable") or kind=="outsideTemperature" and state.state in ("offline",""):
        return result("invalid", "Offline / unavailable" if state.state in ("unavailable","offline") else "Zustand unbekannt")
    climate=entity.startswith("climate.")
    weather=kind=="outsideTemperature" and entity.startswith("weather.")
    temperatur=kind in ("temperature","outsideTemperature")
    attrs=state.attributes
    raw=attrs.get("temperature") if weather else attrs.get(attribute) if climate and temperatur else state.state
    if isinstance(raw,bool) or (isinstance(raw,str) and not re.fullmatch(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?",raw.strip(),re.I)):
        return result("invalid","Messwert fehlt oder ist keine Zahl")
    try:
        n=float(raw)
    except (TypeError, ValueError, OverflowError):
        return result("invalid","Messwert fehlt oder ist keine Zahl")
    if not math.isfinite(n):
        return result("invalid","Messwert fehlt oder ist keine Zahl")
    unit=attrs.get("temperature_unit") if weather else attrs.get("unit_of_measurement") or (hass.config.units.temperature_unit if climate else None)
    if kind=="outsideTemperature" and climate:
        unit=attrs.get("temperature_unit") if attrs.get("temperature_unit") is not None else attrs.get("unit_of_measurement") if attrs.get("unit_of_measurement") is not None else hass.config.units.temperature_unit
    if temperatur:
        if unit in ("°F","F") or kind=="outsideTemperature" and unit=="fahrenheit":
            n=(n-32)*5/9
        elif unit not in ("°C","C") and not (kind=="outsideTemperature" and unit=="celsius"):
            return result("invalid","Temperatureinheit fehlt oder ist unplausibel")
        if not -80<=n<=80:
            return result("invalid","Temperatur außerhalb −80…80 °C")
    elif unit!="%" or not 0<=n<=100:
        return result("invalid","Luftfeuchte außerhalb 0…100 % oder falsche Einheit")
    return result("valid","Verfügbar",n)

def gather(hass, model):
    temps, thermostats, targets, humidity, statuses = {},{},{},{},{}
    for r in model["rooms"]:
        rid = r["id"]
        therm=r.get("thermostat") or ""
        reading = {
            "temps": measurement(hass,r.get("sensor")),
            "thermostats": measurement(hass,therm),
            "targets": measurement(hass,r.get("targetSensor") or (therm if therm.startswith("climate.") else ""),attribute="temperature"),
            "humidity": measurement(hass,r.get("humiditySensor"),kind="humidity"),
        }
        statuses[rid]=reading
        for key,d in (("temps",temps),("thermostats",thermostats),("targets",targets),("humidity",humidity)):
            d[rid]=reading[key]["value"]
    for z in model.get("thermalZones",[]):
        if z["mode"]=="sensor":
            temps[z["id"]]=measurement(hass,z.get("sensor"))["value"]
    outside=measurement(hass,model.get("outsideSensor"),kind="outsideTemperature")
    return temps,thermostats,targets,humidity,statuses,outside
