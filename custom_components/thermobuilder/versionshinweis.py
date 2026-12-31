"""Read-only public release discovery, independent of HA/HACS model or storage."""
from __future__ import annotations

import asyncio
import json
import re
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

_RELEASE = re.compile(r"[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}\Z")
RELEASE_API = "https://api.github.com/repos/Majesty2699/Home-Thermobuilder-HA-Test/releases"
RELEASE_SEITE = "https://github.com/Majesty2699/Home-Thermobuilder-HA-Test/releases/tag/"
PRUEFABSTAND = 600
MAX_SEITEN = 3
MAX_ANTWORT = 2 * 1024 * 1024


def versionsnummer(version):
    if not isinstance(version, str) or not _RELEASE.fullmatch(version):
        return None
    teile = tuple(map(int, version.split(".")))
    return teile if ".".join(map(str, teile)) == version else None


def versionskanal(version):
    nummer = versionsnummer(version)
    if nummer is None:
        return None
    return "developer" if nummer[2] else "beta" if nummer[1] else "stable"


def veroeffentlichung(roh):
    if not isinstance(roh, dict) or roh.get("draft") is not False:
        return None
    tag = roh.get("tag_name")
    kanal = versionskanal(tag)
    if kanal is None or roh.get("prerelease") is not (kanal != "stable"):
        return None
    # Explicit known release titles must agree with the documented numbering
    # convention. Older descriptive names are not used to infer another channel.
    name = roh.get("name")
    titel = re.fullmatch(r"(developer|beta|stable)(?:\s+[0-9.]+)?", name.strip(), re.I) if isinstance(name, str) else None
    if titel and titel.group(1).lower() != kanal:
        return None
    if not isinstance(roh.get("published_at"), str) or not roh["published_at"]:
        return None
    return {"version": tag, "channel": kanal}


def status_fuer_version(installiert, eintraege, vollstaendig):
    kanal, nummer = versionskanal(installiert), versionsnummer(installiert)
    basis = {"installed": installiert if nummer else None, "channel": kanal}
    if kanal is None:
        return {**basis, "state": "unknown"}
    kanalversionen = [item for item in eintraege if item["channel"] == kanal]
    passende = [item for item in kanalversionen if versionsnummer(item["version"]) > nummer]
    if passende:
        neu = max(passende, key=lambda item: versionsnummer(item["version"]))
        return {**basis, "state": "available", "version": neu["version"], "url": RELEASE_SEITE + neu["version"]}
    return {**basis, "state": "current" if vollstaendig and kanalversionen else "unknown"}


class VersionsabfrageFehler(Exception):
    def __init__(self, warten=PRUEFABSTAND):
        super().__init__("Release-Abfrage derzeit nicht verfügbar")
        self.warten = warten


def _wartezeit(headers, jetzt):
    """Honor throttling, bounded to one hour, without leaking response content."""
    try:
        retry = float(headers.get("Retry-After", 0))
        reset = float(headers.get("X-RateLimit-Reset", 0)) - jetzt
        return min(3600, max(PRUEFABSTAND, retry, reset))
    except (AttributeError, TypeError, ValueError):
        return PRUEFABSTAND


def oeffentliche_releases_laden(alt, jetzt, oeffnen=urlopen):
    """Bounded GETs only; return a new cache atomically after all pages succeed."""
    seiten, releases, vollstaendig = {}, [], False
    for seite in range(1, MAX_SEITEN + 1):
        altseite = alt.get(seite)
        headers = {"Accept": "application/vnd.github+json", "User-Agent": "ThermoBuilder-release-check"}
        if altseite and altseite["etag"]:
            headers["If-None-Match"] = altseite["etag"]
        request = Request(RELEASE_API + f"?per_page=100&page={seite}", headers=headers, method="GET")
        try:
            with oeffnen(request, timeout=5) as antwort:
                if antwort.status != 200:
                    raise VersionsabfrageFehler()
                roh = antwort.read(MAX_ANTWORT + 1)
                if len(roh) > MAX_ANTWORT:
                    raise VersionsabfrageFehler()
                daten = json.loads(roh)
                if not isinstance(daten, list) or len(daten) > 100:
                    raise VersionsabfrageFehler()
                etag = antwort.headers.get("ETag")
                eintrag = {
                    "etag": etag if isinstance(etag, str) and len(etag) <= 512 and "\r" not in etag and "\n" not in etag else None,
                    "releases": [item for roh in daten if (item := veroeffentlichung(roh)) is not None],
                    "next": 'rel="next"' in antwort.headers.get("Link", ""),
                }
        except HTTPError as fehler:
            if fehler.code == 304 and altseite:
                eintrag = altseite
            else:
                raise VersionsabfrageFehler(_wartezeit(fehler.headers, jetzt)) from None
        except (URLError, OSError, ValueError, UnicodeError):
            raise VersionsabfrageFehler() from None
        seiten[seite] = eintrag
        releases.extend(eintrag["releases"])
        if not eintrag["next"]:
            vollstaendig = True
            break
    return seiten, releases, vollstaendig


class Versionspruefung:
    """One HA-wide cache, populated only by an authorized panel request."""
    def __init__(self, laden=oeffentliche_releases_laden, uhr=time.monotonic, kalender=time.time):
        self._laden = laden
        self._uhr = uhr
        self._kalender = kalender
        self._lock = asyncio.Lock()
        self._seiten = {}
        self._releases = []
        self._vollstaendig = False
        self._naechste = -float('inf')
        self._geprueft = None
        self._verfuegbar = False

    async def status(self, hass, installiert):
        if versionsnummer(installiert) is None:
            return status_fuer_version(installiert, [], False)
        async with self._lock:
            if self._uhr() >= self._naechste:
                try:
                    self._seiten, self._releases, self._vollstaendig = await hass.async_add_executor_job(
                        self._laden, self._seiten, self._kalender()
                    )
                    self._verfuegbar = True
                    self._geprueft = int(self._kalender())
                    self._naechste = self._uhr() + PRUEFABSTAND
                except VersionsabfrageFehler as fehler:
                    self._verfuegbar = False
                    self._naechste = self._uhr() + fehler.warten
            if not self._verfuegbar:
                return {"installed": installiert, "channel": versionskanal(installiert),
                        "state": "unavailable", "checked_at": self._geprueft}
            return {**status_fuer_version(installiert, self._releases, self._vollstaendig),
                    "checked_at": self._geprueft}
