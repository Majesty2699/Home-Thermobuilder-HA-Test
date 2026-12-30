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
        try:
            perspektive = validiere_startperspektive(eintrag.get("camera"))
        except (ValueError, TypeError, OverflowError):
            continue
        ergebnis[scope] = {"revision": eintrag["revision"], "camera": perspektive}
    return ergebnis


def ansichtsprofil(profile, modell):
    return profile.get(ansicht_scope(modell), {"revision": 0, "camera": None}) if modell else {"revision": 0, "camera": None}
