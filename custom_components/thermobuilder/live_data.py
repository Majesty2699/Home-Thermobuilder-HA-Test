"""Read-only, bounded interpretation of HA temperature and humidity states."""
import math
import re
from datetime import datetime, timezone

ENTITY = re.compile(r"^(sensor|climate)\.[a-z0-9_]+$")
OUTSIDE_ENTITY = re.compile(r"^(sensor|climate|weather)\.[a-z0-9_]+$")

ZUKUNFTSTOLERANZ_S = 5
ZEITFEHLER_TEXT = "Messzeitpunkt liegt zu weit in der Zukunft"
# An unreadable authoritative profile is not equivalent to no profile.
# This marker is private to the calculation snapshot, never persisted.
UNGUELTIGES_MESSPROFIL = object()

def measurement(hass, entity, kind="temperature", attribute="current_temperature", source=None, jetzt=None, *, zustand_lesen=None):
    def result(status, reason, value=None):
        return {"status": status, "reason": reason, "value": value}
    if not entity:
        return result("unbound", "Nicht verknüpft")
    if not isinstance(entity, str) or len(entity)>255 or not (OUTSIDE_ENTITY if kind=="outsideTemperature" else ENTITY).fullmatch(entity) or entity.startswith("sensor.thermobuilder_") or (kind=="humidity" and not entity.startswith("sensor.")):
        return result("invalid", "Unpassender Entitätstyp")
    state = hass.states.get(entity) if zustand_lesen is None else zustand_lesen(entity)
    if state is None:
        return result("invalid", "Entität nicht vorhanden")
    zeitpunkt = getattr(state, "last_updated", None) or getattr(state, "last_changed", None)
    if isinstance(zeitpunkt, datetime) and zeitpunkt.tzinfo is not None:
        vergleich = jetzt if jetzt is not None else datetime.now(timezone.utc)
        if (zeitpunkt - vergleich).total_seconds() > ZUKUNFTSTOLERANZ_S:
            return result("invalid", ZEITFEHLER_TEXT)
    if state.state in ("unknown","unavailable","offline",""):
        return result("invalid", "Offline / unavailable" if state.state in ("unavailable","offline") else "Zustand unbekannt")
    climate=entity.startswith("climate.")
    weather=kind=="outsideTemperature" and entity.startswith("weather.")
    temperatur=kind in ("temperature","outsideTemperature")
    attrs=state.attributes
    units = {"%"} if kind == "humidity" else {"°C", "C", "celsius", "°F", "F", "fahrenheit"}
    explicit = kind != "outsideTemperature" and isinstance(source, dict) and set(source) == {"entitaet", "attribut", "einheit"} and source["entitaet"] == entity and isinstance(source["attribut"], str) and re.fullmatch(r"[a-zA-Z0-9_]{1,64}", source["attribut"]) and source["attribut"] not in {"__proto__", "constructor", "prototype"} and isinstance(source["einheit"], str) and source["einheit"] in units
    raw=attrs.get(source["attribut"]) if explicit else attrs.get("temperature") if weather else attrs.get(attribute) if climate and temperatur else state.state
    if isinstance(raw,bool) or (isinstance(raw,str) and not re.fullmatch(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?",raw.strip(),re.I)):
        return result("invalid","Messwert fehlt oder ist keine Zahl")
    try:
        n=float(raw)
    except (TypeError, ValueError, OverflowError):
        return result("invalid","Messwert fehlt oder ist keine Zahl")
    if not math.isfinite(n):
        return result("invalid","Messwert fehlt oder ist keine Zahl")
    unit=attrs.get("temperature_unit") if weather else attrs.get("unit_of_measurement") or (hass.config.units.temperature_unit if climate else None)
    if temperatur and climate:
        unit=attrs.get("temperature_unit") if attrs.get("temperature_unit") is not None else attrs.get("unit_of_measurement") if attrs.get("unit_of_measurement") is not None else hass.config.units.temperature_unit
    if explicit:
        unit=source['einheit']
    if temperatur:
        if unit in ("°F","F","fahrenheit"):
            n=(n-32)*5/9
        elif unit not in ("°C","C","celsius"):
            return result("invalid","Temperatureinheit fehlt oder ist unplausibel")
        if not -80<=n<=80:
            return result("invalid","Temperatur außerhalb −80…80 °C")
    elif unit!="%" or not 0<=n<=100:
        return result("invalid","Luftfeuchte außerhalb 0…100 % oder falsche Einheit")
    return result("valid","Verfügbar",n)

def waerme_messquellen(bindings):
    """Project only profile roles read by the calculated HA heat entities."""
    if bindings is UNGUELTIGES_MESSPROFIL:
        return None
    sources = (bindings or {}).get("measurementSources", {})
    if not isinstance(sources, dict):
        return {}
    return {key: source for key, source in sources.items()
            if isinstance(key, str) and key.startswith("room|")}


def gather(hass, model, bindings=None):
    jetzt = datetime.now(timezone.utc)
    roh_zustaende = {}
    def zustand_lesen(entitaet):
        # Cache raw states, even missing ones, only within this snapshot.
        # Each reading still validates its own role, attribute and unit.
        if entitaet not in roh_zustaende:
            roh_zustaende[entitaet] = hass.states.get(entitaet)
        return roh_zustaende[entitaet]
    def lesen(*args, **kwargs):
        return measurement(*args, **kwargs, jetzt=jetzt, zustand_lesen=zustand_lesen)
    sources = waerme_messquellen(bindings)
    temps, thermostats, targets, humidity, statuses = {},{},{},{},{}
    def raumwert(entitaet, **kwargs):
        # The profile governs all explicit per-room attribute choices. If
        # validation failed, we cannot prove which raw state was intended.
        # Fail closed for bound roles; unrelated outdoor/zone model readings
        # below remain independent, and genuinely unbound roles stay unbound.
        if sources is None and entitaet:
            return {"status": "invalid", "reason": "Gespeichertes Zuordnungsprofil ist ungültig", "value": None}
        return lesen(hass, entitaet, **kwargs)
    for r in model["rooms"]:
        rid = r["id"]
        therm=r.get("thermostat") or ""
        def source(field):
            return sources.get(f"room|{rid}|{field}") if sources is not None else None
        reading = {
            "temps": raumwert(r.get("sensor"),source=source("sensor")),
            "thermostats": raumwert(therm,source=source("thermostat")),
            "targets": raumwert(r.get("targetSensor") or (therm if therm.startswith("climate.") else ""),attribute="temperature",source=source("targetSensor") if r.get("targetSensor") else None),
            "humidity": raumwert(r.get("humiditySensor"),kind="humidity",source=source("humiditySensor")),
        }
        statuses[rid]=reading
        for key,d in (("temps",temps),("thermostats",thermostats),("targets",targets),("humidity",humidity)):
            d[rid]=reading[key]["value"]
    for z in model.get("thermalZones",[]):
        if z["mode"]=="sensor":
            temps[z["id"]]=lesen(hass,z.get("sensor"))["value"]
    outside=lesen(hass,model.get("outsideSensor"),kind="outsideTemperature")
    return temps,thermostats,targets,humidity,statuses,outside
