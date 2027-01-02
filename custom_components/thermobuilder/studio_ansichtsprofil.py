"""Private project view preference. No thermal, device or binding writes."""
from __future__ import annotations

import math
import re
from .studio_bindings import project_scope, MAX_PROFILES


def ansicht_scope(modell):
    # Room identity is independent of editable display names and dimensions.
    return project_scope({"name": "", "rooms": modell["rooms"]})


def validiere_startperspektive(roh):
    if not isinstance(roh, dict) or set(roh) != {"modus", "winkel", "neigung"}:
        raise ValueError("Ungültige Startperspektive")
    modus, winkel, neigung = (roh[key] for key in ("modus", "winkel", "neigung"))
    if modus not in ("standard", "kompass", "plan") or any(type(wert) not in (int, float) or not math.isfinite(wert) for wert in (winkel, neigung)) or not 0 <= winkel < 360 or not 3 <= neigung <= 89:
        raise ValueError("Ungültiger Startwinkel oder Neigung")
    if modus == "standard":
        return {"modus": "standard", "winkel": 0, "neigung": 36.1}
    return {"modus": modus, "winkel": winkel, "neigung": neigung}


def validiere_temperaturskala(roh):
    pflicht = {"untereGrenze", "obereGrenze", "kalt", "normal", "warm"}
    if not isinstance(roh, dict) or set(roh) not in (pflicht, pflicht | {"modus"}):
        raise ValueError("Ungültige Temperaturfarbskala")
    unten, oben = roh["untereGrenze"], roh["obereGrenze"]
    if any(type(wert) not in (int, float) or not math.isfinite(wert) for wert in (unten, oben)) or not -50 <= unten < oben <= 80 or roh.get("modus", "klassen") not in ("klassen", "verlauf"):
        raise ValueError("Ungültige Temperaturgrenzen")
    farben = {}
    for key in ("kalt", "normal", "warm"):
        wert = roh[key]
        if not isinstance(wert, str) or not re.fullmatch(r"#[a-fA-F0-9]{6}", wert):
            raise ValueError("Ungültige Temperaturfarbe")
        farben[key] = wert.lower()
    return {"untereGrenze": unten, "obereGrenze": oben, **farben, **({"modus": "verlauf"} if roh.get("modus") == "verlauf" else {})}

def validiere_thermostatpfad(pfad):
    # Explicit dashboard view only, no domains, URL parameters or other HA endpoints.
    if not isinstance(pfad, str) or len(pfad) > 180 or not re.fullmatch(r"/(?:lovelace|[a-z0-9]+(?:-[a-z0-9]+)+)/[a-zA-Z0-9_-]+", pfad):
        raise ValueError("Internen HA-Dashboardpfad mit Ansicht eingeben, z. B. /lovelace/raum")
    if pfad.startswith(("/api/", "/auth/", "/config/", "/developer-tools/", "/hassio/", "/history/", "/logbook/", "/energy/")):
        raise ValueError("Kein Dashboardpfad")
    return pfad

def validiere_thermostatlinks(roh, modell=None):
    if not isinstance(roh, dict):
        raise ValueError("Ungültige Raumverweise")
    if len(roh) > 250:
        raise ValueError("Höchstens 250 Thermostat-Raumverweise je Projekt, einschließlich vorübergehend entfernter Räume. Alte Räume wiederherstellen und nicht mehr benötigte Verweise entfernen.")
    raeume = {r["id"] for r in modell["rooms"]} if modell else None
    ergebnis = {}
    for raum, pfad in roh.items():
        if not isinstance(raum, str) or not 1 <= len(raum) <= 100 or raeume is not None and raum not in raeume:
            raise ValueError("Unbekannter Raum für Thermostatverweis")
        ergebnis[raum] = validiere_thermostatpfad(pfad)
    return ergebnis

def validiere_messwertskala(roh, untere_grenze, obere_grenze, anzahl):
    if not isinstance(roh, dict) or set(roh) != {"anker"} or not isinstance(roh["anker"], list) or len(roh["anker"]) != anzahl:
        raise ValueError("Ungültige Farbskala")
    vorher = -math.inf
    anker = []
    for punkt in roh["anker"]:
        if not isinstance(punkt, list) or len(punkt) != 2:
            raise ValueError("Ungültiger Farbpunkt")
        wert, farbe = punkt
        if type(wert) not in (int, float) or not math.isfinite(wert) or not untere_grenze <= wert <= obere_grenze or wert <= vorher or not isinstance(farbe, str) or not re.fullmatch(r"#[a-fA-F0-9]{6}", farbe):
            raise ValueError("Aufsteigende Grenzen und gültige Farben erforderlich")
        vorher = wert
        anker.append([wert, farbe.lower()])
    return {"anker": anker}


def validiere_feuchteskala(roh):
    return validiere_messwertskala(roh, 0, 100, 3)


def validiere_co2_skala(roh):
    return validiere_messwertskala(roh, 250, 100000, 4)


def validiere_himmelsgroessen(roh):
    if not isinstance(roh, dict) or set(roh) != {"sonne", "mond"} or any(type(wert) is not int or not 50 <= wert <= 250 for wert in roh.values()):
        raise ValueError("Sonne und Mond: Größe von 50 bis 250 Prozent eingeben.")
    return {"sonne": roh["sonne"], "mond": roh["mond"]}


def validiere_studio_anzeige(roh, *, alt_zulassen=False):
    kategorien = {"theme": ("neon", "evening", "daylight", "tageslauf"), "overlay": ("none", "heat", "temperature", "humidity", "co2", "activity", "energy", "lighting", "openings", "ventilation", "sensors", "objects"), "railing": ("0", "1.0", "1.1", "1.2")}
    schalter = {"presentation", "skyPaths", "importMarkers"}
    deckkraft_standard = {"wallOpacity": 20, "doorOpacity": 30}
    if alt_zulassen and isinstance(roh, dict) and set(roh) == set(kategorien) | schalter:
        roh = {**roh, **deckkraft_standard}
    if not isinstance(roh, dict) or set(roh) != set(kategorien) | schalter | set(deckkraft_standard) or any(type(roh[k]) is not str or roh[k] not in werte for k, werte in kategorien.items()) or any(type(roh[k]) is not bool for k in schalter) or any(type(roh[k]) is not int or not 10 <= roh[k] <= 100 or roh[k] % 10 for k in deckkraft_standard):
        raise ValueError("Ungültige Studio-Ansichtseinstellungen")
    return dict(roh)


def validiere_planer_anzeige(roh):
    kategorien = {"gridMode": ("free", "grid"), "view": ("both", "plan", "iso"), "side": ("inside", "outside"), "temperatureMode": ("design", "sim", "live")}
    schalter = {"heat", "arrows", "measure", "snap"}
    if not isinstance(roh, dict) or set(roh) != set(kategorien) | schalter | {"gridCm", "joinThickness"} or any(type(roh[k]) is not str or roh[k] not in werte for k, werte in kategorien.items()) or any(type(roh[k]) is not bool for k in schalter):
        raise ValueError("Ungültige Planer-Ansichtseinstellungen")
    if type(roh["gridCm"]) is not int or not 1 <= roh["gridCm"] <= 100 or type(roh["joinThickness"]) not in (int, float) or not math.isfinite(roh["joinThickness"]) or not 1 <= roh["joinThickness"] <= 300:
        raise ValueError("Ungültige Raster- oder Dickenansicht")
    return dict(roh)


def validiere_gebaeude_kontext(roh):
    """Only bounded visual data, never device identifiers or physical planning data."""
    vorlagen = ("einfamilienhaus", "mehrfamilienhaus", "hochhaus")
    arten = ("weg", "gruen", "baum", "strauch", "nachbar")
    def genau(wert, felder):
        return isinstance(wert, dict) and set(wert) == set(felder)
    def zahl(wert, minimum, maximum):
        return type(wert) in (float, int) and math.isfinite(wert) and minimum <= wert <= maximum
    if not genau(roh, ("modus", "umgebung")) or roh["modus"] not in ("aus", "unten", *vorlagen):
        raise ValueError("Ungültiger Gebäude-Kontext.")
    u = roh["umgebung"]
    if u is not None:
        if not genau(u, ("version", "typ", "geschosse", "eigenesGeschoss", "geschossHoehe", "umgebung")) or type(u["version"]) is not int or u["version"] != 1 or u["typ"] not in vorlagen or type(u["geschosse"]) is not int or not 1 <= u["geschosse"] <= 40 or type(u["eigenesGeschoss"]) is not int or not 0 <= u["eigenesGeschoss"] < u["geschosse"] or not zahl(u["geschossHoehe"], 2, 6) or not isinstance(u["umgebung"], list) or len(u["umgebung"]) > 80:
            raise ValueError("Ungültige Gebäudeumgebung.")
        ids = set()
        for o in u["umgebung"]:
            if not genau(o, ("id", "art", "x", "y", "breite", "tiefe", "hoehe", "winkel")) or not isinstance(o["id"], str) or re.fullmatch(r"[a-zA-Z0-9_-]{1,60}", o["id"]) is None or o["id"] in ids or o["art"] not in arten or not all(zahl(o[k], a, b) for k, a, b in (("x", -500, 500), ("y", -500, 500), ("breite", .1, 80), ("tiefe", .1, 80), ("hoehe", .1, 100), ("winkel", 0, 359.9))):
                raise ValueError("Ungültiges Umgebungselement.")
            ids.add(o["id"])
    if roh["modus"] in vorlagen and (u is None or roh["modus"] != u["typ"]):
        raise ValueError("Gebäudevorlage und Ansicht stimmen nicht überein.")
    return {"modus": roh["modus"], "umgebung": None if u is None else {**u, "umgebung": [dict(o) for o in u["umgebung"]]}}


ANSICHTSFELDER = {"camera": validiere_startperspektive, "temperatureScale": validiere_temperaturskala, "humidityScale": validiere_feuchteskala, "co2Scale": validiere_co2_skala, "skyIconSizes": validiere_himmelsgroessen, "thermostatLinks": validiere_thermostatlinks, "studioDisplay": validiere_studio_anzeige, "planerDisplay": validiere_planer_anzeige, "buildingContext": validiere_gebaeude_kontext}


def lade_ansichtsprofile(roh):
    profile = roh.get("profiles") if isinstance(roh, dict) else None
    if not isinstance(profile, dict):
        return {}
    ergebnis = {}
    for scope, eintrag in profile.items():
        if len(ergebnis) >= MAX_PROFILES:
            break
        if not isinstance(scope, str) or not re.fullmatch(r"[a-f0-9]{64}", scope) or not isinstance(eintrag, dict) or type(eintrag.get("revision")) is not int or not 0 < eintrag["revision"] < 2**53:
            continue
        profil = {"revision": eintrag["revision"], "camera": None}
        for feld, validiere in ANSICHTSFELDER.items():
            if feld not in eintrag or eintrag[feld] is None:
                continue
            try:
                profil[feld] = validiere_studio_anzeige(eintrag[feld], alt_zulassen=True) if feld == "studioDisplay" else validiere(eintrag[feld])
            except (ValueError, TypeError, OverflowError):
                continue
        ergebnis[scope] = profil
    return ergebnis


def ansichtsprofil(profile, modell, scope=None):
    if not modell:
        return {"revision": 0, "camera": None}
    profil = profile.get(scope if scope is not None else ansicht_scope(modell), {"revision": 0, "camera": None})
    if "thermostatLinks" not in profil:
        return profil
    raeume = {r["id"] for r in modell["rooms"]}
    return {**profil, "thermostatLinks": {k: v for k, v in profil["thermostatLinks"].items() if k in raeume}}
