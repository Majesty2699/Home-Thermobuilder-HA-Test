"""ThermoBuilder local, read-only thermal model and authenticated editor."""
from __future__ import annotations

import asyncio
from datetime import timedelta
import logging
import json
import re
from pathlib import Path
from urllib.parse import quote

import probatio
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator
from homeassistant.loader import async_get_integration
from .model import validate, calculate, assert_room_review_locks, assert_new_room_reviews
from .live_data import gather, waerme_messquellen, UNGUELTIGES_MESSPROFIL
from .resource_maintenance import ResourceMaintenance
from .versionshinweis import Versionspruefung
from .studio_bindings import project_scope, validate_bindings, load_profiles, MAX_PROFILES, patch_model_metadata, erhalte_unverfuegbare_zuordnungen

from .studio_ansichtsprofil import ansicht_scope, ansichtsprofil, lade_ansichtsprofile, ANSICHTSFELDER, validiere_thermostatlinks
from .projekt_identitaet import lade_projektkontext, projektkontext, profil_schluessel, projektziel

DOMAIN = "thermobuilder"
STATIC_URL = "/thermobuilder-assets"
PLATFORMS = [Platform.SENSOR]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
_LOGGER = logging.getLogger(__name__)

class Runtime:
    def __init__(self, hass, entry):
        self.hass = hass
        self.store = Store(hass, 1, f"{DOMAIN}.{entry.entry_id}", private=True)
        self.studio_store = Store(hass, 1, f"{DOMAIN}.{entry.entry_id}.studio", private=True)
        self.studio_profiles = {}
        self.ansicht_store = Store(hass, 1, f"{DOMAIN}.{entry.entry_id}.ansicht", private=True)
        self.ansichtsprofile = {}
        self.model = None
        self.project_context = None
        self.revision = 0
        self.frontend_script_url: str | None = None
        self.resource_maintenance: ResourceMaintenance | None = None
        self.lock = asyncio.Lock()
        self.versionspruefung = Versionspruefung()
        self.coordinator = DataUpdateCoordinator(
            hass, _LOGGER, config_entry=entry, name=DOMAIN,
            update_method=self.update, update_interval=timedelta(seconds=30),
            always_update=False,  # Equal calculated snapshots do not notify HA entities.
        )

    @staticmethod
    def _berechnungsbindungen(profile, model):
        try:
            return validate_bindings(profile["bindings"], model, strict_locations=False) if profile is not None else None
        except (ValueError, TypeError, KeyError):
            return UNGUELTIGES_MESSPROFIL

    async def update(self):
        while True:
            # All inputs are read on the HA event loop before dispatching the
            # pure calculation. Saves replace these snapshots atomically.
            model, revision = self.model, self.revision
            if model is None:
                return {}
            scope = profil_schluessel(self, "bindings")
            profile = self.studio_profiles.get(scope)
            bindings = self._berechnungsbindungen(profile, model)
            temps, thermostat, targets, humidity, statuses, outside = gather(self.hass, model, bindings)
            result = await self.hass.async_add_executor_job(calculate, model, temps, thermostat, outside["value"])
            # The executor may have outlived a project or source-profile save.
            # Never publish old room IDs/values as the current project. Retry
            # the calculation on the new snapshot, without locking saves.
            if model is not self.model or revision != self.revision or scope != profil_schluessel(self, "bindings"):
                continue
            aktuelles_profil = self.studio_profiles.get(scope)
            if aktuelles_profil is not profile:
                aktuelle_bindungen = self._berechnungsbindungen(aktuelles_profil, model)
                if waerme_messquellen(aktuelle_bindungen) != waerme_messquellen(bindings):
                    continue
            for rid, state in result.items():
                if rid in statuses:
                    state.update(target_temperature=targets[rid], humidity=humidity[rid], temperature_status={k:v["status"] for k,v in statuses[rid].items()})
                state["outdoor_temperature_status"] = outside["status"]
            return result

async def async_setup(hass: HomeAssistant, config):
    hass.data[DOMAIN] = {}
    await hass.http.async_register_static_paths([
        StaticPathConfig(STATIC_URL, str(Path(__file__).parent / "www"), False),
    ])
    websocket_api.async_register_command(hass, ws_get)
    websocket_api.async_register_command(hass, ws_frontend_version)
    websocket_api.async_register_command(hass, ws_versionshinweis)
    websocket_api.async_register_command(hass, ws_save)
    websocket_api.async_register_command(hass, ws_model_metadata)
    websocket_api.async_register_command(hass, ws_studio_get)
    websocket_api.async_register_command(hass, ws_studio_save)
    websocket_api.async_register_command(hass, ws_ansicht_save)
    return True

async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry):
    entries = hass.data[DOMAIN]
    previous = entries.get(entry.entry_id)
    if previous is not None and previous.frontend_script_url is not None:
        return True
    # Use the manifest HA loaded for this process, not the next version on disk.
    integration = await async_get_integration(hass, DOMAIN)
    version = quote(integration.manifest["version"], safe="")
    script_url = f"{STATIC_URL}/native-card.js?v={version}"
    runtime = Runtime(hass, entry)
    stored = await runtime.store.async_load()
    if stored:
        runtime.model = validate(stored["model"])
        runtime.revision = int(stored["revision"])
    runtime.project_context = lade_projektkontext(stored, runtime.model)
    runtime.studio_profiles = load_profiles(await runtime.studio_store.async_load())
    runtime.ansichtsprofile = lade_ansichtsprofile(await runtime.ansicht_store.async_load())
    entry.runtime_data = runtime
    entries[entry.entry_id] = runtime
    await runtime.coordinator.async_config_entry_first_refresh()
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await panel_custom.async_register_panel(hass, frontend_url_path=DOMAIN,
        webcomponent_name="thermobuilder-panel", module_url=f"{STATIC_URL}/panel.js?v={version}",
        sidebar_title="ThermoBuilder", sidebar_icon="mdi:floor-plan",
        require_admin=True, config_panel_domain=DOMAIN)
    # Native card definitions contain no project; HA serves them on the next
    # frontend load. Only our redundant native references are eligible for maintenance; no YAML edits.
    frontend.add_extra_js_url(hass, script_url)
    runtime.frontend_script_url = script_url
    runtime.resource_maintenance = ResourceMaintenance(hass, script_url)
    runtime.resource_maintenance.start()
    return True

async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry):
    entries = hass.data[DOMAIN]
    runtime = entries.get(entry.entry_id)
    if runtime is None:
        return True
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    # Wait for a started Store write before the next Runtime can load the same
    # private store. Requests still awaiting validation or this lock must check
    # the active Runtime again after acquiring it; they cannot commit later.
    async with runtime.lock:
        if runtime.resource_maintenance is not None:
            runtime.resource_maintenance.stop()
        frontend.async_remove_panel(hass, DOMAIN)
        entries.pop(entry.entry_id, None)
        script_url = runtime.frontend_script_url
        if script_url is not None and not any(
            other.frontend_script_url == script_url for other in entries.values()
        ):
            frontend.remove_extra_js_url(hass, script_url)
    return True

def get_runtime(hass):
    return next(iter(hass.data.get(DOMAIN, {}).values()), None)

_RELEASE = re.compile(r"[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}\Z")

def _installed_version():
    try:
        version = json.loads((Path(__file__).parent / "manifest.json").read_text(encoding="utf-8")).get("version")
        return version if isinstance(version, str) and _RELEASE.fullmatch(version) else None
    except (OSError, ValueError, TypeError, AttributeError):
        return None

@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): "thermobuilder/frontend_version"})
@websocket_api.async_response
async def ws_frontend_version(hass, connection, msg):
    runtime = get_runtime(hass)
    if runtime is None:
        connection.send_error(msg["id"], "not_loaded", "Integration nicht geladen")
        return
    url = runtime.frontend_script_url or ""
    loaded = url.rsplit("?v=", 1)[-1]
    installed = await hass.async_add_executor_job(_installed_version)
    connection.send_result(msg["id"], {
        "loaded": loaded if _RELEASE.fullmatch(loaded) else None,
        "installed": installed,
    })

@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): "thermobuilder/release_status"})
@websocket_api.async_response
async def ws_versionshinweis(hass, connection, msg):
    runtime = get_runtime(hass)
    if runtime is None:
        connection.send_error(msg["id"], "not_loaded", "Integration nicht geladen")
        return
    installiert = await hass.async_add_executor_job(_installed_version)
    connection.send_result(msg["id"], await runtime.versionspruefung.status(hass, installiert))


@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): "thermobuilder/get_model"})
@websocket_api.async_response
async def ws_get(hass, connection, msg):
    runtime = get_runtime(hass)
    if runtime is None:
        connection.send_error(msg["id"], "not_loaded", "Integration nicht geladen")
        return
    connection.send_result(msg["id"], {"model": runtime.model, "revision": runtime.revision,
                                       "project_id": projektkontext(runtime)["active"],
                                       "view_profile": ansichtsprofil(getattr(runtime, "ansichtsprofile", {}), runtime.model, profil_schluessel(runtime, "view"))})

@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): "thermobuilder/save_view_profile",
                                  probatio.Required("model_revision"): int,
                                  probatio.Required("profile_revision"): int,
                                  probatio.Optional("camera"): dict,
                                  probatio.Optional("temperatureScale"): dict,
                                  probatio.Optional("humidityScale"): dict,
                                  probatio.Optional("co2Scale"): dict,
                                  probatio.Optional("skyIconSizes"): dict,
                                  probatio.Optional("studioDisplay"): dict,
                                  probatio.Optional("planerDisplay"): dict,
                                  probatio.Optional("buildingContext"): dict,
                                  probatio.Optional("thermostatLinks"): dict})
@websocket_api.async_response
async def ws_ansicht_save(hass, connection, msg):
    runtime = get_runtime(hass)
    if runtime is None or runtime.model is None:
        connection.send_error(msg["id"], "not_loaded", "Kein gespeicherter Grundriss")
        return
    async with runtime.lock:
        if get_runtime(hass) is not runtime:
            connection.send_error(msg["id"], "not_loaded", "Integration wurde neu geladen. Bitte neu laden.")
            return
        if type(msg["model_revision"]) is not int or msg["model_revision"] != runtime.revision:
            connection.send_error(msg["id"], "conflict", "Grundriss geändert. Studio neu laden.")
            return
        scope = profil_schluessel(runtime, "view")
        vorher = ansichtsprofil(runtime.ansichtsprofile, runtime.model, scope)
        gespeichert = runtime.ansichtsprofile.get(scope, vorher)
        if type(msg["profile_revision"]) is not int or msg["profile_revision"] != vorher["revision"]:
            connection.send_error(msg["id"], "conflict", "Ansicht wurde in einem anderen Fenster gespeichert. Studio neu laden.")
            return
        if scope not in runtime.ansichtsprofile and len(runtime.ansichtsprofile) >= MAX_PROFILES:
            connection.send_error(msg["id"], "profile_limit", "Ansichtsprofilgrenze erreicht.")
            return
        felder = [feld for feld in ANSICHTSFELDER if feld in msg]
        if len(felder) != 1:
            connection.send_error(msg["id"], "invalid_view", "Genau eine Ansichtseinstellung speichern.")
            return
        feld = felder[0]
        try:
            wert = validiere_thermostatlinks(msg[feld], runtime.model) if feld == "thermostatLinks" else ANSICHTSFELDER[feld](msg[feld])
        except (ValueError, TypeError, OverflowError) as error:
            connection.send_error(msg["id"], "invalid_camera" if feld == "camera" else "invalid_view", str(error))
            return
        if vorher.get(feld) == wert:
            connection.send_result(msg["id"], {"model_revision": runtime.revision, **vorher, "unchanged": True})
            return
        if feld == "thermostatLinks":
            raeume = {r["id"] for r in runtime.model["rooms"]}
            # The stored field includes links kept for geometry undo. It must
            # obey the very same budget as the restart loader, not merely
            # the smaller visible projection supplied by this request.
            try:
                wert = validiere_thermostatlinks({**{k: v for k, v in gespeichert.get(feld, {}).items() if k not in raeume}, **wert})
            except (ValueError, TypeError, OverflowError) as error:
                connection.send_error(msg["id"], "invalid_view", str(error))
                return
        profil = {**gespeichert, "revision": vorher["revision"] + 1, feld: wert}
        aktualisiert = {**runtime.ansichtsprofile, scope: profil}
        try:
            await runtime.ansicht_store.async_save({"profiles": aktualisiert})
        except Exception:
            connection.send_error(msg["id"], "save_failed", "Ansicht nicht gespeichert. Studio neu laden.")
            return
        runtime.ansichtsprofile = aktualisiert
        connection.send_result(msg["id"], {"model_revision": runtime.revision, **ansichtsprofil(runtime.ansichtsprofile, runtime.model, scope)})

@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): "thermobuilder/save_model",
                                  probatio.Required("revision"): int, probatio.Required("model"): dict,
                                  probatio.Optional("project_target"): str})
@websocket_api.async_response
async def ws_save(hass, connection, msg):
    runtime = get_runtime(hass)
    if runtime is None:
        connection.send_error(msg["id"], "not_loaded", "Integration nicht geladen")
        return
    # Reject an already stale draft before spending an executor slot on the
    # full model. Saves may still run during validation, so the locked check
    # below remains authoritative.
    if msg["revision"] != runtime.revision:
        connection.send_error(msg["id"], "conflict", "Modell wurde in anderem Fenster gespeichert. JSON sichern, Panel neu laden.")
        return
    try:
        model = await hass.async_add_executor_job(validate, msg["model"])
    except (ValueError, TypeError, KeyError, AttributeError, OverflowError) as error:
        connection.send_error(msg["id"], "invalid_model", str(error))
        return
    async with runtime.lock:
        if get_runtime(hass) is not runtime:
            connection.send_error(msg["id"], "not_loaded", "Integration wurde neu geladen. Bitte neu laden.")
            return
        if msg["revision"] != runtime.revision:
            connection.send_error(msg["id"], "conflict", "Modell wurde in anderem Fenster gespeichert. JSON sichern, Panel neu laden.")
            return
        # Revision is still validated first: a stale tab never gets success.
        try:
            vorher = projektkontext(runtime)
            kontext = projektziel(runtime, msg.get("project_target"))
        except (ValueError, TypeError, KeyError) as error:
            connection.send_error(msg["id"], "invalid_project", str(error))
            return
        projektwechsel = kontext["active"] != vorher["active"]
        bestaetigung = {"project_id": kontext["active"], "project_changed": projektwechsel} if "project_target" in msg else {}
        if projektwechsel and "project_target" in msg:
            bestaetigung["view_profile"] = ansichtsprofil(getattr(runtime, "ansichtsprofile", {}), model, kontext["projects"][kontext["active"]]["view"])
        if runtime.model is not None and model == runtime.model and not projektwechsel:
            connection.send_result(msg["id"], {"revision": runtime.revision, "unchanged": True, **bestaetigung})
            return
        if runtime.model is not None:
            try:
                await hass.async_add_executor_job(assert_room_review_locks, model, runtime.model)
            except (ValueError, TypeError, KeyError, AttributeError, OverflowError) as error:
                connection.send_error(msg["id"], "room_locked", str(error))
                return
        try:
            await hass.async_add_executor_job(assert_new_room_reviews, model, runtime.model)
        except (ValueError, TypeError, KeyError, AttributeError, OverflowError) as error:
            connection.send_error(msg["id"], "room_review_invalid", str(error))
            return
        revision = runtime.revision + 1
        try:
            await runtime.store.async_save({"model": model, "revision": revision, "project_context": kontext})
        except Exception:
            connection.send_error(msg["id"], "save_failed", "Modell nicht gespeichert. Editor neu laden.")
            return
        runtime.model, runtime.revision, runtime.project_context = model, revision, kontext
    connection.send_result(msg["id"], {"revision": revision, **bestaetigung})
    await runtime.coordinator.async_request_refresh()

@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): "thermobuilder/patch_model_metadata",
                                  probatio.Required("revision"): int, probatio.Required("patch"): dict})
@websocket_api.async_response
async def ws_model_metadata(hass, connection, msg):
    runtime = get_runtime(hass)
    if runtime is None or runtime.model is None:
        connection.send_error(msg['id'], 'not_loaded', 'Kein gespeicherter Grundriss')
        return
    async with runtime.lock:
        if get_runtime(hass) is not runtime:
            connection.send_error(msg["id"], "not_loaded", "Integration wurde neu geladen. Bitte neu laden.")
            return
        if msg['revision'] != runtime.revision:
            connection.send_error(msg['id'], 'conflict', 'Grundriss in anderem Fenster geändert. Studio neu laden.')
            return
        try:
            model = patch_model_metadata(runtime.model, msg['patch'])
            # The patch operation already validated its schema and value. An
            # identical model cannot change geometry or any room review lock.
            if model == runtime.model:
                connection.send_result(msg['id'], {'model': runtime.model, 'revision': runtime.revision, 'unchanged': True})
                return
            model = await hass.async_add_executor_job(validate, model)
            await hass.async_add_executor_job(assert_room_review_locks, model, runtime.model)
            if model == runtime.model:
                connection.send_result(msg['id'], {'model': runtime.model, 'revision': runtime.revision, 'unchanged': True})
                return
            kontext = projektkontext(runtime)
            rev = runtime.revision + 1
            await runtime.store.async_save({'model': model, 'revision': rev, 'project_context': kontext})
            runtime.model, runtime.revision, runtime.project_context = model, rev, kontext
        except (ValueError, TypeError, KeyError) as error:
            connection.send_error(msg['id'], 'invalid_metadata', str(error))
            return
        except Exception:
            connection.send_error(msg['id'], 'save_failed', 'Projektänderung nicht vollständig gespeichert. Studio neu laden.')
            return
    connection.send_result(msg['id'], {'model': model, 'revision': rev})
    await runtime.coordinator.async_request_refresh()

@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): "thermobuilder/get_studio_bindings"})
@websocket_api.async_response
async def ws_studio_get(hass, connection, msg):
    runtime = get_runtime(hass)
    if runtime is None or runtime.model is None:
        connection.send_error(msg["id"], "not_loaded", "Kein gespeicherter Grundriss")
        return
    async with runtime.lock:
        if get_runtime(hass) is not runtime:
            connection.send_error(msg["id"], "not_loaded", "Integration wurde neu geladen. Bitte neu laden.")
            return
        scope = profil_schluessel(runtime, "bindings")
        profile = runtime.studio_profiles.get(scope)
        try:
            bindings = validate_bindings(profile["bindings"], runtime.model, strict_locations=False) if profile else None
        except (ValueError, TypeError, KeyError):
            connection.send_error(msg["id"], "invalid_profile", "Gespeichertes Zuordnungsprofil ist ungültig")
            return
        connection.send_result(msg["id"], {"model_revision": runtime.revision,
                                            "profile_revision": profile["revision"] if profile else 0,
                                            "bindings": bindings})

@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): "thermobuilder/save_studio_bindings",
                                  probatio.Required("model_revision"): int,
                                  probatio.Required("profile_revision"): int,
                                  probatio.Required("bindings"): dict})
@websocket_api.async_response
async def ws_studio_save(hass, connection, msg):
    runtime = get_runtime(hass)
    if runtime is None or runtime.model is None:
        connection.send_error(msg["id"], "not_loaded", "Kein gespeicherter Grundriss")
        return
    async with runtime.lock:
        if get_runtime(hass) is not runtime:
            connection.send_error(msg["id"], "not_loaded", "Integration wurde neu geladen. Bitte neu laden.")
            return
        if msg["model_revision"] != runtime.revision:
            connection.send_error(msg["id"], "conflict", "Grundriss wurde in einem anderen Fenster geändert. Studio neu laden.")
            return
        scope = profil_schluessel(runtime, "bindings")
        previous = runtime.studio_profiles.get(scope)
        current_revision = previous["revision"] if previous else 0
        if msg["profile_revision"] != current_revision:
            connection.send_error(msg["id"], "conflict", "Zuordnungen wurden in einem anderen Fenster geändert. Studio neu laden.")
            return
        if previous is None and len(runtime.studio_profiles) >= MAX_PROFILES:
            connection.send_error(msg["id"], "profile_limit", "Profilgrenze erreicht; keine bestehenden Zuordnungen überschrieben.")
            return
        berechnungsbindungen_vorher = runtime._berechnungsbindungen(previous, runtime.model)
        bestandsmarker = berechnungsbindungen_vorher.get("markers", []) if isinstance(berechnungsbindungen_vorher, dict) else []
        try:
            bindings = validate_bindings(msg["bindings"], runtime.model, bestandsmarker=bestandsmarker)
        except (ValueError, TypeError, KeyError) as error:
            connection.send_error(msg["id"], "invalid_bindings", str(error))
            return
        gespeichert = bindings
        sichtbar = None
        if previous is not None:
            if berechnungsbindungen_vorher is not UNGUELTIGES_MESSPROFIL:
                sichtbar = berechnungsbindungen_vorher
            if sichtbar == bindings:
                connection.send_result(msg["id"], {"model_revision": runtime.revision,
                                                    "profile_revision": current_revision, "bindings": bindings, "unchanged": True})
                return
            if sichtbar is not None:
                try:
                    gespeichert = erhalte_unverfuegbare_zuordnungen(previous["bindings"], sichtbar, bindings, runtime.model)
                except (ValueError, TypeError, KeyError) as error:
                    connection.send_error(msg["id"], "invalid_bindings", str(error))
                    return
        waermequellen_geaendert = waerme_messquellen(berechnungsbindungen_vorher) != waerme_messquellen(bindings)
        revision = current_revision + 1
        updated = {**runtime.studio_profiles, scope: {"revision": revision, "bindings": gespeichert}}
        try:
            await runtime.studio_store.async_save({"profiles": updated})
        except Exception:
            connection.send_error(msg["id"], "save_failed", "Zuordnungen nicht gespeichert. Entwurf behalten, Studio neu laden.")
            return
        runtime.studio_profiles = updated
        connection.send_result(msg["id"], {"model_revision": runtime.revision,
                                            "profile_revision": revision, "bindings": bindings})
    # Same storage/refresh order as model saves. The coordinator may itself
    # await an executor job; never hold the storage lock during this refresh.
    if waermequellen_geaendert:
        await runtime.coordinator.async_request_refresh()
