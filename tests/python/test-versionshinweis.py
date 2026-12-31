"""Public release discovery with synthetic HTTP, real cache and strict channels."""
import asyncio
import importlib.util
import io
import json
from pathlib import Path
from urllib.error import HTTPError, URLError

spec = importlib.util.spec_from_file_location("versionshinweis", Path("custom_components/thermobuilder/versionshinweis.py"))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


def release(tag, name, prerelease=True, **extra):
    return {"tag_name": tag, "name": name, "prerelease": prerelease,
            "draft": False, "published_at": "2026-12-30T12:00:00Z", **extra}


daten = [release("1.1.9", "Developer"), release("1.1.10", "Developer"),
         release("1.2.0", "Beta"), release("2.0.0", "Stable", False),
         release("1.1.99", "Developer", draft=True),
         release("1.1.100", "Stable"), release("1.1.101", "Developer", False),
         release("1.1.102", "Developer", published_at=None)]
eintraege = [v for roh in daten if (v := mod.veroeffentlichung(roh))]
assert len(eintraege) == 4
assert mod.versionsnummer("01.1.3") is None
assert mod.status_fuer_version("1.1.8", eintraege, True)["version"] == "1.1.10"
assert mod.status_fuer_version("1.1.11", eintraege, True)["state"] == "current"
assert mod.status_fuer_version("1.1.11", eintraege, False)["state"] == "unknown"
assert mod.status_fuer_version("1.1.0", eintraege, True)["version"] == "1.2.0"
assert mod.status_fuer_version("1.0.0", eintraege, True)["version"] == "2.0.0"
assert mod.status_fuer_version("3.0.0", eintraege, True)["state"] == "current"
assert mod.status_fuer_version("invalid", eintraege, True)["state"] == "unknown"
assert mod.status_fuer_version("1.1.11", [], True)["state"] == "unknown"


class Antwort:
    status = 200
    def __init__(self, daten, headers):
        self.payload = json.dumps(daten).encode()
        self.headers = headers
    def __enter__(self): return self
    def __exit__(self, *_): pass
    def read(self, n): return self.payload[:n]


aufrufe = []
def laden(request, timeout):
    aufz = request.full_url, request.header_items(), request.get_method(), timeout
    aufrufe.append(aufz)
    assert request.full_url.startswith(mod.RELEASE_API)
    assert request.get_method() == "GET"
    assert all(header.lower() != "authorization" for header, _ in request.header_items())
    if request.full_url.endswith("page=1"):
        return Antwort(daten[:2], {"ETag": '"p1"', "Link": '</next>; rel="next"'})
    return Antwort(daten[2:], {"ETag": '"p2"'})


seiten, gefunden, komplett = mod.oeffentliche_releases_laden({}, 1000, laden)
assert komplett and gefunden == eintraege
assert len(aufrufe) == 2

def unveraendert(request, timeout):
    seite = int(request.full_url[-1])
    assert request.get_header("If-none-match") == f'"p{seite}"'
    raise HTTPError(request.full_url, 304, "not modified", {}, io.BytesIO())
assert mod.oeffentliche_releases_laden(seiten, 1000, unveraendert) == (seiten, gefunden, komplett)

def gedrosselt(request, timeout):
    raise HTTPError(request.full_url, 403, "rate", {"Retry-After": "1200"}, io.BytesIO())
try:
    mod.oeffentliche_releases_laden(seiten, 1000, gedrosselt)
    raise AssertionError("rate limit expected")
except mod.VersionsabfrageFehler as fehler:
    assert fehler.warten == 1200

def viele_seiten(request, timeout):
    return Antwort(daten[:2], {"Link": '</next>; rel="next"'})
assert mod.oeffentliche_releases_laden({}, 1000, viele_seiten)[2] is False

async def main():
    zeit = [0]
    anzahl = [0]
    fehler = [False]
    async def executor(fn, *args):
        await asyncio.sleep(.005)
        return fn(*args)
    class Hass:
        async_add_executor_job = staticmethod(executor)
    def abfrage(alt, jetzt):
        anzahl[0] += 1
        if fehler[0]:
            raise mod.VersionsabfrageFehler(1200)
        return seiten, gefunden, True
    pruefer = mod.Versionspruefung(abfrage, lambda: zeit[0], lambda: 1700000000 + zeit[0])
    ergebnisse = await asyncio.gather(*(pruefer.status(Hass(), "1.1.8") for _ in range(10)))
    assert anzahl[0] == 1 and all(r["version"] == "1.1.10" for r in ergebnisse)
    assert (await pruefer.status(Hass(), "1.1.11"))["state"] == "current"
    assert anzahl[0] == 1
    zeit[0] = 601
    fehler[0] = True
    abbruch = await pruefer.status(Hass(), "1.1.8")
    assert abbruch["state"] == "unavailable" and "version" not in abbruch and anzahl[0] == 2
    zeit[0] += 1199
    assert (await pruefer.status(Hass(), "1.1.8"))["state"] == "unavailable" and anzahl[0] == 2
    fehler[0] = False
    zeit[0] += 1
    assert (await pruefer.status(Hass(), "1.1.8"))["state"] == "available" and anzahl[0] == 3

asyncio.run(main())
print("PASS channel-aware release selection, numeric semver, drafts and mismatches, bounded ETag pages, rate limits, single concurrent cache and offline state")
