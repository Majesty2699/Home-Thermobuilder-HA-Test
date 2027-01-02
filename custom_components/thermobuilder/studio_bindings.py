"""Private, explicitly saved HA monitoring bindings. No device commands."""
from __future__ import annotations

import hashlib
import json
import math
import re

ROOM_ID = re.compile(r"[A-Za-z0-9_-]{1,80}\Z")
ENTITY_ID = re.compile(r"[a-z_]+\.[a-z0-9_]+\Z")
DISALLOWED = {"__proto__", "constructor", "prototype"}
POWER = {"solarW", "gridW", "batteryW", "houseW", "priceEurKWh"}
ENERGY = {"solarKWh", "houseKWh", "gridImportKWh", "gridExportKWh", "batteryChargeKWh", "batteryDischargeKWh"}
DEVICE_DOMAINS = {"light": "light", "cover": "cover", "climate": "climate", "fan": "fan", "switch": "switch",
                  "window": "binary_sensor", "door": "binary_sensor", "contact": "binary_sensor",
                  "sensor": "sensor", "binary_sensor": "binary_sensor", "schedule": "schedule", "automation": "automation"}
MAX_PROFILES = 8
MAX_ZUORDNUNGS_BYTES = 60_000


def pruefe_zuordnungsgroesse(bindings):
    """Use the same UTF-8 representation for incoming and stored profiles."""
    if len(json.dumps(bindings, ensure_ascii=False).encode("utf-8")) > MAX_ZUORDNUNGS_BYTES:
        raise ValueError("Zuordnungsprofil überschreitet 60.000 Byte. Zuordnungen oder Gerätenamen reduzieren.")

def project_scope(model):
    """Stable for edits to measurements, exact room identity and project name."""
    if not isinstance(model, dict) or not isinstance(model.get("rooms"), list):
        raise ValueError("Kein gespeicherter Grundriss")
    ids = sorted(r["id"] for r in model["rooms"])
    return hashlib.sha256(json.dumps([model.get("name", ""), ids], ensure_ascii=False,
                                     separators=(",", ":")).encode("utf-8")).hexdigest()

MARKER_KINDS = {"light", "sensor", "switch", "fan", "cover", "window", "door", "climate", "consumer"}

def marker_position(room, cm):
    if not isinstance(cm, list) or len(cm) != 3 or any(type(v) is not int or v < 0 or v > 100000 for v in cm):
        raise ValueError("Ungültige Geräteposition: ganzzahlige Zentimeter erforderlich")
    if type(room.get("h")) not in (int, float) or cm[2] > room["h"] * 100 + 1e-7:
        return False
    points = room.get("points")
    rects = room.get("rects", [])
    source = points if points else rects
    if not source:
        return False
    x = min(p[0] for p in source) + cm[0] / 100
    y = min(p[1] for p in source) + cm[1] / 100
    eps = 1e-7
    if not points:
        return any(rx-eps <= x <= rx+w+eps and ry-eps <= y <= ry+h+eps for rx,ry,w,h in rects)
    inside = False
    for i, (bx, by) in enumerate(points):
        ax, ay = points[i-1]
        cross = (x-ax)*(by-ay) - (y-ay)*(bx-ax)
        if abs(cross) < eps and min(ax,bx)-eps <= x <= max(ax,bx)+eps and min(ay,by)-eps <= y <= max(ay,by)+eps:
            return True
        if (ay > y) != (by > y) and x < (bx-ax)*(y-ay)/(by-ay)+ax:
            inside = not inside
    return inside

def cover_members(oeffnungsindex, rid, ids):
    if not isinstance(ids, list) or not 1 <= len(ids) <= 16 or any(not isinstance(i, str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,120}", i) for i in ids) or len(set(ids)) != len(ids):
        return None
    members = [oeffnungsindex.get((rid, i)) for i in ids]
    if any(c is None or any(type(c.get(k)) not in (int, float) or not math.isfinite(c[k]) for k in ("sill", "height", "width", "offset")) or c["height"] <= 0 or c["width"] <= 0 for c in members):
        return None
    first = members[0]
    top = first["sill"] + first["height"]
    if len(members) > 1 and (not first.get("groupId") or any(c.get("groupId") != first["groupId"] or c.get("wall") != first.get("wall") or abs(c["sill"] + c["height"] - top) > .025 for c in members)):
        return None
    return members

def kontakt_slots(modell, marker):
    """Kanonische Identität für einen Kontakt inklusive des einzelnen Flügels."""
    slots = {}
    for bauteil in modell.get("components", []):
        if bauteil.get("type") not in ("window", "balcony", "door"):
            continue
        object_id = bauteil.get("id")
        leaves = [pane["leaf"] for pane in bauteil.get("panes", []) if pane.get("leaf")]
        if leaves:
            for leaf in leaves:
                slots[f"component|{object_id}|leaf:{leaf.get('id')}"] = leaf.get("contactSensor")
        else:
            slots[f"component|{object_id}|contactSensor"] = bauteil.get("contactSensor")
    for platzierung in marker:
        if platzierung.get("kind") in ("window", "door"):
            slots[f"marker|{platzierung['id']}|entity"] = platzierung.get("entity")
    return slots


def validate_bindings(raw, model, *, strict_locations=True, bestandsmarker=None):
    if not isinstance(raw, dict):
        raise ValueError("Ungültige Zuordnungen")
    pruefe_zuordnungsgroesse(raw)
    if set(raw) - {"co2", "energy", "energyCounters", "weather", "sun", "devices", "consumers", "markers", "radiators", "roomSources", "notIntended", "expectationMode", "expectedSensors", "measurementSources", "contactPolarities", "customMeasurements"}:
        raise ValueError("Unbekannte Zuordnungsfelder")
    rooms = {r["id"] for r in model["rooms"]}
    entities = set()
    def entity(value, domain, required=False):
        if value is None or value == "":
            if required:
                raise ValueError("Entität fehlt")
            return None
        if not isinstance(value, str) or len(value) > 250 or not ENTITY_ID.fullmatch(value) or value.split(".")[0] != domain or value.startswith("sensor.thermobuilder_"):
            raise ValueError("Ungültige oder nicht unterstützte Entität")
        entities.add(value)
        if len(entities) > 480:
            raise ValueError("Zu viele Entitäten")
        return value
    def label(value, fallback):
        if value is None or value == "":
            return fallback
        if not isinstance(value, str) or len(value) > 120 or not value.strip():
            raise ValueError("Ungültiger Gerätename")
        return value.strip()
    def room(value):
        if not isinstance(value, str) or not ROOM_ID.fullmatch(value) or value in DISALLOWED:
            raise ValueError("Ungültige Raum-ID")
        if value not in rooms:
            if strict_locations:
                raise ValueError("Zuordnung zu unbekanntem Raum")
            return None
        return value
    def mapping(key, allowed, domain="sensor"):
        obj = raw.get(key, {})
        if not isinstance(obj, dict) or (key != "co2" and set(obj) - allowed) or len(obj) > 82:
            raise ValueError("Ungültige Sensorzuordnung")
        result = {}
        for k, v in obj.items():
            if key == "co2" and room(k) is None:
                continue
            value = entity(v, domain)
            if value:
                result[k] = value
        return result
    def rows(key, count):
        arr = raw.get(key, [])
        if not isinstance(arr, list) or len(arr) > count:
            raise ValueError("Zu viele oder ungültige Zuordnungen")
        return arr
    output = {"co2": mapping("co2", rooms), "energy": mapping("energy", POWER),
              "energyCounters": mapping("energyCounters", ENERGY), "devices": [], "consumers": []}
    if "customMeasurements" in raw:
        output["customMeasurements"] = []
        role_ids, role_names = set(), set()
        components = {component["id"] for component in model.get("components", [])}
        for role in rows("customMeasurements", 80):
            if not isinstance(role, dict) or set(role) - {"id", "scope", "object", "label", "entity", "attribute", "unit"}:
                raise ValueError("Invalid custom measurement")
            role_id, scope, owner, name = (role.get(key) for key in ("id", "scope", "object", "label"))
            source, attribute, unit = (role.get(key, "") for key in ("entity", "attribute", "unit"))
            if not isinstance(role_id, str) or not ROOM_ID.fullmatch(role_id) or role_id in DISALLOWED or role_id in role_ids or scope not in ("building", "room", "component") or not isinstance(name, str) or not name.strip() or len(name) > 80 or not isinstance(unit, str) or len(unit) > 24 or not isinstance(attribute, str) or (attribute and (not re.fullmatch(r"[A-Za-z0-9_]{1,64}", attribute) or attribute in DISALLOWED)) or not isinstance(source, str):
                raise ValueError("Invalid custom measurement")
            if (scope == "building" and owner != "") or (scope != "building" and (not isinstance(owner, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,120}", owner) or owner in DISALLOWED)):
                raise ValueError("Invalid measurement owner")
            if (scope == "room" and owner not in rooms) or (scope == "component" and owner not in components):
                if strict_locations:
                    raise ValueError("Measurement owner missing")
                continue
            domain = source.split(".")[0]
            if source and (domain not in ("sensor", "number", "climate") or (domain == "climate" and not attribute)):
                raise ValueError("Invalid numeric measurement source")
            source = entity(source, domain) or ""
            role_name = (scope, owner, name.strip().lower())
            if role_name in role_names:
                raise ValueError("Duplicate custom measurement name")
            role_ids.add(role_id)
            role_names.add(role_name)
            output["customMeasurements"].append({"id": role_id, "scope": scope, "object": owner, "label": name.strip(), "entity": source, "attribute": attribute, "unit": unit.strip()})
    if "roomSources" in raw:
        room_sources = raw["roomSources"]
        if not isinstance(room_sources, dict) or len(room_sources) > (len(rooms) + 32 if strict_locations else 82):
            raise ValueError("Ungültige Raumquellen")
        output["roomSources"] = {}
        def registry_id(value):
            return isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9_-]{1,120}", value) and value not in DISALLOWED
        for room_id, source in room_sources.items():
            if not isinstance(room_id, str) or not ROOM_ID.fullmatch(room_id) or room_id in DISALLOWED:
                raise ValueError("Ungültige Raumquelle")
            if room_id not in rooms:
                if strict_locations:
                    raise ValueError("Raum fehlt im Grundriss")
                continue
            if not isinstance(source, dict) or set(source) != {"areaId", "labelIds"}:
                raise ValueError("Ungültiger HA-Bereich oder Label")
            area_id, label_ids = source["areaId"], source["labelIds"]
            if not isinstance(area_id, str) or area_id and not registry_id(area_id) or not isinstance(label_ids, list) or len(label_ids) > 32 or any(not registry_id(label_id) for label_id in label_ids):
                raise ValueError("Ungültige HA-Quellen")
            output["roomSources"][room_id] = {"areaId": area_id, "labelIds": sorted(set(label_ids))}
    if "radiators" in raw:
        radiator_fields = {"climate":"climate","temperature":"sensor","supply":"sensor","return":"sensor","flowRate":"sensor","valvePosition":"sensor"}
        radiators = raw["radiators"]
        if not isinstance(radiators,dict) or len(radiators)>200:
            raise ValueError("Zu viele oder ungültige Heizkörperzuordnungen")
        ids = {c["id"] for c in model.get("components",[]) if c.get("type")=="radiator"}
        output["radiators"] = {}
        for rid, bindings in radiators.items():
            if not isinstance(rid,str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,120}",rid) or rid in DISALLOWED or not isinstance(bindings,dict) or set(bindings)-set(radiator_fields):
                raise ValueError("Ungültige Heizkörperzuordnung")
            if rid not in ids:
                if strict_locations:
                    raise ValueError("Heizkörper fehlt im gespeicherten Grundriss")
                continue
            row = {}
            for key, value in bindings.items():
                domain = radiator_fields[key]
                if key=="valvePosition" and isinstance(value,str) and value.startswith("number."):
                    domain="number"
                eid = entity(value,domain)
                if eid:
                    row[key] = eid
            if row:
                output["radiators"][rid] = row
    counters = list(output["energyCounters"].values())
    if len(counters) != len(set(counters)):
        raise ValueError("Ein Energiezähler darf nur einer Energieflussrichtung zugeordnet werden")
    for key in ("weather", "sun"):
        value = entity(raw.get(key), key)
        if value:
            output[key] = value
    seen = set()
    for d in rows("devices", 200):
        if not isinstance(d, dict) or set(d) - {"entity", "room", "kind", "label"}:
            raise ValueError("Ungültige Gerätezuordnung")
        if not d.get("entity"):
            continue
        rid = room(d.get("room"))
        if rid is None:
            continue
        kind = d.get("kind")
        if not isinstance(kind, str) or kind not in DEVICE_DOMAINS:
            raise ValueError("Ungültige Geräteart")
        eid = entity(d["entity"], DEVICE_DOMAINS[kind], True)
        if eid in seen:
            raise ValueError("Gerät ist bereits zugeordnet")
        seen.add(eid)
        output["devices"].append({"entity": eid, "room": rid, "kind": kind,
                                  "label": label(d.get("label"), eid)})
    ids, meters = set(), set()
    for d in rows("consumers", 40):
        if not isinstance(d, dict) or set(d) - {"id", "room", "label", "power", "counter"}:
            raise ValueError("Ungültiger Verbraucher")
        rid = room(d.get("room"))
        if rid is None:
            continue
        did = d.get("id")
        if not isinstance(did, str) or not ROOM_ID.fullmatch(did) or did in DISALLOWED or did in ids:
            raise ValueError("Ungültige oder doppelte Verbraucher-ID")
        ids.add(did)
        power, counter = entity(d.get("power"), "sensor"), entity(d.get("counter"), "sensor")
        if not power and not counter:
            raise ValueError("Mindestens ein Verbrauchssensor erforderlich")
        for meter in (power, counter):
            if meter:
                if meter in meters:
                    raise ValueError("Verbrauchssensor ist bereits zugeordnet")
                meters.add(meter)
        output["consumers"].append({"id": did, "room": rid, "label": label(d.get("label"), "Verbraucher"),
                                    "power": power or "", "counter": counter or ""})
    # Only the previous authoritative, already validated projection may
    # retain a now geometrically invalid position for later correction/undo.
    # This never relaxes validation of a newly authored position.
    alte_positionen = {d["id"]: (d["room"], d["positionCm"]) for d in (bestandsmarker or [])}
    marker_ids = set()
    marker_entities = set()
    marker_consumers = set()
    covered = set()
    oeffnungsindex = None
    # Optional: retain pre-marker profiles without schema migration.
    if "markers" in raw:
        output["markers"] = []
    for d in rows("markers", 80):
        if not isinstance(d, dict) or set(d) - {"id", "room", "kind", "label", "positionCm", "entity", "consumer", "coverOpenings"}:
            raise ValueError("Ungültiges Geräteobjekt")
        rid = room(d.get("room"))
        if rid is None:
            continue
        mid, kind = d.get("id"), d.get("kind")
        if not isinstance(mid, str) or not ROOM_ID.fullmatch(mid) or mid in DISALLOWED or mid in marker_ids or not isinstance(kind, str) or kind not in MARKER_KINDS:
            raise ValueError("Ungültige oder doppelte Objekt-ID oder Geräteart")
        marker_ids.add(mid)
        r = next(r for r in model["rooms"] if r["id"] == rid)
        cm = d.get("positionCm")
        if not marker_position(r, cm) and strict_locations and alte_positionen.get(mid) != (rid, cm):
            raise ValueError("Geräteposition außerhalb des Raums")
        link = None
        consumer = None
        if kind == "consumer":
            if d.get("entity"):
                raise ValueError("Verbraucherobjekt muss einem Einzelverbraucher zugeordnet werden")
            consumer = d.get("consumer") or None
            if consumer is not None and (consumer in marker_consumers or not any(c["id"] == consumer and c["room"] == rid for c in output["consumers"])):
                raise ValueError("Verbraucher fehlt im Raum oder ist bereits platziert")
            if consumer:
                marker_consumers.add(consumer)
        else:
            if d.get("consumer"):
                raise ValueError("Ungültige Verbraucherzuordnung")
            link = entity(d.get("entity"), DEVICE_DOMAINS[kind])
            if link:
                if link in marker_entities or any(q["entity"] == link and q["room"] != rid for q in output["devices"]):
                    raise ValueError("Entität ist bereits platziert oder einem anderen Raum zugeordnet")
                marker_entities.add(link)
        target = d.get("coverOpenings")
        extra = {}
        if target is not None:
            if kind != "cover" or not isinstance(target, list) or not 1 <= len(target) <= 16 or any(not isinstance(i, str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,120}", i) for i in target) or len(set(target)) != len(target):
                raise ValueError("Ungültige Rollladenöffnung")
            # Build the room-qualified opening index only when needed and
            # share it across all cover markers in this validation snapshot.
            if oeffnungsindex is None:
                oeffnungsindex = {(c.get("room"), c.get("id")): c
                                  for c in model.get("components", [])
                                  if c.get("type") in ("window", "balcony")}
            members = cover_members(oeffnungsindex, rid, target)
            if (not members or any(i in covered for i in target)) and strict_locations:
                raise ValueError("Rollladenöffnung fehlt oder ist bereits zugeordnet")
            covered.update(target)
            extra["coverOpenings"] = target
        output["markers"].append({"id":mid,"kind":kind,"room":rid,"label":label(d.get("label"),kind),
                                  "positionCm":cm,"entity":link or "","consumer":consumer or "", **extra})
    if "measurementSources" in raw:
        sources = raw["measurementSources"]
        if not isinstance(sources, dict) or len(sources) > 400:
            raise ValueError("Ungültige Messwertquellen")
        temp_units = {"°C", "C", "celsius", "°F", "F", "fahrenheit"}
        allowed_sources = {}
        for r in model["rooms"]:
            for field in ("sensor", "thermostat", "targetSensor", "humiditySensor"):
                allowed_sources[f"room|{r['id']}|{field}"] = (r.get(field), {"%"} if field == "humiditySensor" else temp_units)
            allowed_sources[f"profile|{r['id']}|co2"] = (output["co2"].get(r["id"]), {"ppm"})
        for c in model.get("components", []):
            cid = c.get("id")
            if c.get("type") == "ventilation":
                allowed_sources[f"component|{cid}|ventTempSensor"] = (c.get("ventTempSensor"), temp_units)
            if c.get("type") == "radiator":
                rb = output.get("radiators", {}).get(cid, {})
                for field in ("temperature", "supply", "return", "valvePosition", "flowRate"):
                    units = {"%"} if field == "valvePosition" else {"l/h", "L/h", "l/min", "L/min", "m³/h", "m3/h"} if field == "flowRate" else temp_units
                    allowed_sources[f"radiator|{cid}|{field}"] = (rb.get(field), units)
        checked = {}
        for key, source in sources.items():
            if not isinstance(key, str) or len(key) > 250 or not isinstance(source, dict) or set(source) != {"entitaet", "attribut", "einheit"}:
                raise ValueError("Ungültige Attributquelle")
            eid, attr, unit = source["entitaet"], source["attribut"], source["einheit"]
            if not isinstance(eid, str) or not re.fullmatch(r"(?:sensor|climate|number)\.[a-z0-9_]+", eid) or len(eid) > 250 or not isinstance(attr, str) or not re.fullmatch(r"[A-Za-z0-9_]{1,64}", attr) or attr in DISALLOWED or not isinstance(unit, str):
                raise ValueError("Ungültige Attributquelle")
            slot = allowed_sources.get(key)
            if slot is None or eid != slot[0]:
                if strict_locations:
                    raise ValueError("Messwertquelle passt nicht zur gespeicherten Zuordnung")
                continue
            if unit not in slot[1]:
                raise ValueError("Ungültige Einheit für die Sensorfunktion")
            checked[key] = {"entitaet": eid, "attribut": attr, "einheit": unit}
        output["measurementSources"] = checked
    if "contactPolarities" in raw:
        polaritaeten = raw["contactPolarities"]
        if not isinstance(polaritaeten, dict) or len(polaritaeten) > 1600:
            raise ValueError("Ungültige Kontaktlogik")
        slots = kontakt_slots(model, output.get("markers", []))
        output["contactPolarities"] = {}
        for key, eintrag in polaritaeten.items():
            if not isinstance(key, str) or len(key) > 250 or not isinstance(eintrag, dict) or set(eintrag) != {"entitaet", "invertiert"} or eintrag["invertiert"] is not True:
                raise ValueError("Ungültige Kontaktlogik")
            eid = entity(eintrag["entitaet"], "binary_sensor", True)
            if slots.get(key) != eid:
                if strict_locations:
                    raise ValueError("Kontaktlogik passt nicht zur gespeicherten Zuordnung")
                continue
            output["contactPolarities"][key] = {"entitaet": eid, "invertiert": True}
    if "expectationMode" in raw:
        if raw["expectationMode"] != "optional":
            raise ValueError("Unbekannter Sensorstandard")
        output["expectationMode"] = "optional"
    if "expectedSensors" in raw and raw.get("expectationMode") != "optional":
        raise ValueError("Explizite Sensorerwartungen benötigen optionalen Sensorstandard")
    if "notIntended" in raw and raw.get("expectationMode") == "optional":
        raise ValueError("Widersprüchliche Sensorerwartungsfelder")
    for feld in ("notIntended", "expectedSensors"):
        if feld not in raw:
            continue
        values = raw[feld]
        if not isinstance(values, list) or len(values) > 1600 or any(not isinstance(value, str) or len(value) > 250 for value in values):
            raise ValueError("Ungültige Sensorerwartungen")
        allowed_slots = set()
        for room_id in rooms:
            allowed_slots.update(f"room|{room_id}|{field}" for field in ("sensor", "thermostat", "targetSensor", "humiditySensor"))
            allowed_slots.add(f"profile|{room_id}|co2")
        for component in model.get("components", []):
            object_id = component.get("id")
            kind = component.get("type")
            if kind in ("window", "balcony", "door"):
                allowed_slots.add(f"component|{object_id}|contactSensor")
                allowed_slots.update(f"component|{object_id}|leaf:{pane['leaf']['id']}" for pane in component.get("panes", []) if pane.get("leaf") and pane["leaf"].get("id"))
            if kind == "ventilation":
                allowed_slots.update(f"component|{object_id}|{field}" for field in ("ventStatus", "ventTempSensor"))
            if kind == "radiator":
                allowed_slots.update(f"radiator|{object_id}|{field}" for field in ("climate", "temperature", "supply", "return", "valvePosition", "flowRate"))
        for marker in output.get("markers", []):
            if marker["kind"] != "consumer":
                allowed_slots.add(f"marker|{marker['id']}|entity")
        if strict_locations and any(value not in allowed_slots for value in values):
            raise ValueError("Sensorfunktion nicht im gespeicherten Grundriss")
        output[feld] = sorted(set(values).intersection(allowed_slots))
    # Defaults (e.g. device labels) can increase the actual stored size. A
    # successful save must be readable by the very same validator on reload.
    pruefe_zuordnungsgroesse(output)
    return output

def erhalte_unverfuegbare_zuordnungen(vorher, sichtbar, neu, modell):
    """Keep detached records for geometry undo; an explicit reassignment wins.

    Inputs are the stored profile, its read projection and the validated new
    active profile. No hidden record may become active as a side effect of a save.
    """
    ergebnis = dict(neu)
    for feld in ("co2", "roomSources", "radiators"):
        alt = vorher.get(feld, {})
        verborgen = {key: value for key, value in alt.items()
                     if key not in sichtbar.get(feld, {}) and key not in neu.get(feld, {})}
        if verborgen:
            ergebnis[feld] = {**verborgen, **neu.get(feld, {})}
    for feld in ("devices", "consumers", "markers", "customMeasurements"):
        schluessel = "entity" if feld == "devices" else "id"
        alt = vorher.get(feld, [])
        sichtbar_ids = {row[schluessel] for row in sichtbar.get(feld, [])}
        aktive = list(neu.get(feld, []))
        ids = {row[schluessel] for row in aktive}
        for row in alt:
            if row[schluessel] in sichtbar_ids or row[schluessel] in ids:
                continue
            # Explicit new sensor/placement assignment supersedes a detached one.
            if feld in ("devices", "markers") and row.get("entity"):
                if any(other.get("entity") == row["entity"] and
                       (other.get("room") != row.get("room") or feld == "markers" and other in neu.get("markers", []))
                       for other in neu.get("devices", []) + neu.get("markers", [])):
                    continue
            if feld == "consumers" and any(row.get(k) and row[k] in (other.get("power"), other.get("counter"))
                                             for other in neu.get(feld, []) for k in ("power", "counter")):
                continue
            if feld == "markers" and (row.get("consumer") and any(other.get("consumer") == row["consumer"] for other in neu.get("markers", []))
                                       or set(row.get("coverOpenings", [])).intersection(i for other in neu.get("markers", []) for i in other.get("coverOpenings", []))):
                continue
            if feld == "markers" and row.get("consumer") and not any(other.get("id") == row["consumer"] and other.get("room") == row.get("room") for other in ergebnis.get("consumers", [])):
                continue
            aktive.append(row)
            ids.add(row[schluessel])
        if len(aktive) != len(neu.get(feld, [])):
            ergebnis[feld] = aktive
    raeume = {r["id"] for r in modell.get("rooms", [])}
    bauteile = {c["id"]: c for c in modell.get("components", [])}
    marker = {d["id"] for d in neu.get("markers", [])}
    aktuelle_kontakte = kontakt_slots(modell, neu.get("markers", []))
    def fehlt(slot, feld):
        teile = slot.split("|", 2)
        if len(teile) != 3:
            return False
        gruppe, eigentuemer, rolle = teile
        # A temporarily removed pane leaf remains dormant like a missing room.
        # An existing leaf with a new (or empty) entity is not missing: a
        # deliberate reassignment must discard the old polarity.
        if (feld == "contactPolarities" and gruppe == "component" and rolle.startswith("leaf:")
                and bauteile.get(eigentuemer, {}).get("type") in ("window", "balcony")):
            return slot not in aktuelle_kontakte
        return (gruppe in ("room", "profile") and eigentuemer not in raeume or
                gruppe in ("component", "radiator") and eigentuemer not in bauteile or
                gruppe == "marker" and eigentuemer not in marker)
    for feld in ("measurementSources", "contactPolarities"):
        verborgen = {key: value for key, value in vorher.get(feld, {}).items()
                     if fehlt(key, feld) and key not in sichtbar.get(feld, {}) and key not in neu.get(feld, {})}
        if verborgen:
            ergebnis[feld] = {**verborgen, **neu.get(feld, {})}
    if vorher.get("expectationMode") == neu.get("expectationMode"):
        for feld in ("notIntended", "expectedSensors"):
            verborgen = set(vorher.get(feld, [])).difference(sichtbar.get(feld, []))
            if verborgen:
                ergebnis[feld] = sorted(verborgen.union(neu.get(feld, [])))
    projektion = validate_bindings(ergebnis, modell, strict_locations=False)
    if {key: value for key, value in projektion.items() if key in neu or value} != neu:
        # A stale record must not silently become an active measurement source.
        raise ValueError("Verborgene Zuordnung widerspricht der neuen Auswahl; bitte Zuordnung prüfen")
    return ergebnis


def patch_model_metadata(model, patch):
    if not isinstance(patch, dict) or set(patch) != {'op', 'value'}:
        raise ValueError('Ungültige Projektänderung')
    value = patch['value']
    if patch['op'] == 'rename':
        if not isinstance(value, str) or not value.strip() or len(value.strip()) > 120 or any(ord(c) < 32 for c in value):
            raise ValueError('Projektname muss 1 bis 120 Zeichen enthalten')
        return {**model, 'name': value.strip()}
    if patch['op'] == 'rename_component':
        if not isinstance(value, dict) or set(value) != {'id', 'name'} or not isinstance(value['id'], str) or not isinstance(value['name'], str) or len(value['name'].strip()) > 120 or any(ord(c) < 32 for c in value['name']):
            raise ValueError('Ungültiger Objektname')
        item = next((c for c in model.get('components', []) if c.get('id') == value['id']), None)
        if item is None:
            raise ValueError('Objekt nicht gefunden')
        updated = {**item}
        if value['name'].strip():
            updated['name'] = value['name'].strip()
        else:
            updated.pop('name', None)
        return {**model, 'components': [updated if c is item else c for c in model['components']]}
    if patch['op'] == 'review_import':
        issues = model.get('geometryImportIssues', [])
        issue = next((i for i in issues if i.get('id') == value and i.get('severity') == 'warning'), None)
        if not issue or not isinstance(value, str):
            raise ValueError('Prüfhinweis nicht verfügbar oder bereits geprüft')
        message = issue['message']
        updated = {**issue, 'severity': 'info', 'message': 'Geprüft: ' + message if len(message) <= 391 else message}
        return {**model, 'geometryImportIssues': [updated if i is issue else i for i in issues]}
    raise ValueError('Unbekannte Projektänderung')


def load_profiles(stored):
    if not isinstance(stored, dict):
        return {}
    profiles = stored.get("profiles")
    if not isinstance(profiles, dict):
        return {}
    output = {}
    for key, value in list(profiles.items())[:MAX_PROFILES]:
        if not isinstance(key, str) or not re.fullmatch(r"[a-f0-9]{64}", key) or not isinstance(value, dict):
            continue
        rev, bindings = value.get("revision"), value.get("bindings")
        if type(rev) is int and 0 < rev < 2**53 and isinstance(bindings, dict):
            output[key] = {"revision": rev, "bindings": bindings}
    return output
