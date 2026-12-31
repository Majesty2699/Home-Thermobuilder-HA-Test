"""Private project identity, independent of geometry, names and JSON format."""
from __future__ import annotations

import re
import secrets
from .studio_bindings import project_scope
from .studio_ansichtsprofil import ansicht_scope

SCHLUESSEL = re.compile(r"[a-f0-9]{64}\Z")
MAX_IDENTITAETEN = 256


def _gueltig(wert):
    return isinstance(wert, str) and SCHLUESSEL.fullmatch(wert) is not None


def lade_projektkontext(stored, modell):
    """Use exactly the current legacy keys once; never merge other profiles."""
    roh = stored.get("project_context") if isinstance(stored, dict) else None
    if roh is None:
        if modell is None:
            return {"active": None, "projects": {}}
        bindungen = project_scope(modell)
        return {"active": bindungen, "projects": {bindungen: {"bindings": bindungen, "view": ansicht_scope(modell)}}}
    if not isinstance(roh, dict) or set(roh) != {"active", "projects"}:
        raise ValueError("Invalid private project context")
    projekte, aktiv = roh["projects"], roh["active"]
    if not isinstance(projekte, dict) or len(projekte) > MAX_IDENTITAETEN or not _gueltig(aktiv) or aktiv not in projekte or modell is None:
        raise ValueError("Invalid active project identity")
    for id_, profil in projekte.items():
        if not _gueltig(id_) or not isinstance(profil, dict) or set(profil) != {"bindings", "view"} or not all(_gueltig(v) for v in profil.values()):
            raise ValueError("Invalid private project profile keys")
    if any(len({p[feld] for p in projekte.values()}) != len(projekte) for feld in ("bindings", "view")):
        raise ValueError("Duplicate private project profile keys")
    return {"active": aktiv, "projects": {k:dict(v) for k,v in projekte.items()}}


def projektkontext(runtime):
    # Compatibility for an existing runtime/model before its first persistent edit.
    return getattr(runtime, "project_context", None) or lade_projektkontext(None, runtime.model)


def profil_schluessel(runtime, feld):
    kontext = projektkontext(runtime)
    return kontext["projects"].get(kontext["active"], {}).get(feld)


def projektziel(runtime, ziel):
    kontext = projektkontext(runtime)
    aktiv, projekte = kontext["active"], kontext["projects"]
    if ziel is None and aktiv is not None:
        return kontext
    if _gueltig(ziel) and ziel in projekte:
        return {"active": ziel, "projects": projekte}
    if ziel is None:
        id_ = secrets.token_hex(32)
    elif isinstance(ziel, str) and ziel.startswith("new:") and _gueltig(ziel[4:]):
        id_ = ziel[4:]
    else:
        raise ValueError("Unbekannte Projektidentität. Editor neu laden.")
    if id_ in projekte or id_ in getattr(runtime, "studio_profiles", {}) or id_ in getattr(runtime, "ansichtsprofile", {}) or any(id_ in p.values() for p in projekte.values()):
        raise ValueError("Projektidentität bereits belegt. Editor neu laden.")
    if len(projekte) >= MAX_IDENTITAETEN:
        raise ValueError("Projektgrenze erreicht; vorhandene Profile bleiben erhalten.")
    return {"active": id_, "projects": {**projekte, id_: {"bindings": id_, "view": id_}}}
