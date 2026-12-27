"""ThermoBuilder local, read-only thermal model and authenticated editor."""
from __future__ import annotations

import asyncio
from datetime import timedelta
import logging
from pathlib import Path

import probatio
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator
from .model import validate, calculate
from .live_data import gather

DOMAIN = "thermobuilder"
PLATFORMS = [Platform.SENSOR]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
_LOGGER = logging.getLogger(__name__)

class Runtime:
    def __init__(self, hass, entry):
        self.hass = hass
        self.store = Store(hass, 1, f"{DOMAIN}.{entry.entry_id}", private=True)
        self.model = None
        self.revision = 0
        self.lock = asyncio.Lock()
        self.coordinator = DataUpdateCoordinator(
            hass, _LOGGER, config_entry=entry, name=DOMAIN,
            update_method=self.update, update_interval=timedelta(seconds=30),
        )

    async def update(self):
        if self.model is None:
            return {}
        model = self.model
        temps, thermostat, targets, humidity, statuses, outside = gather(self.hass, model)
        result = await self.hass.async_add_executor_job(calculate, model, temps, thermostat, outside["value"])
        for rid, state in result.items():
            if rid in statuses:
                state.update(target_temperature=targets[rid], humidity=humidity[rid], temperature_status={k:v["status"] for k,v in statuses[rid].items()})
            state["outdoor_temperature_status"] = outside["status"]
        return result

async def async_setup(hass: HomeAssistant, config):
    hass.data[DOMAIN] = {}
    await hass.http.async_register_static_paths([
        StaticPathConfig("/thermobuilder-assets", str(Path(__file__).parent / "www"), False),
    ])
    websocket_api.async_register_command(hass, ws_get)
    websocket_api.async_register_command(hass, ws_save)
    return True

async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry):
    runtime = Runtime(hass, entry)
    stored = await runtime.store.async_load()
    if stored:
        runtime.model = validate(stored["model"])
        runtime.revision = int(stored["revision"])
    entry.runtime_data = runtime
    hass.data[DOMAIN][entry.entry_id] = runtime
    await runtime.coordinator.async_config_entry_first_refresh()
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await panel_custom.async_register_panel(hass, frontend_url_path=DOMAIN,
        webcomponent_name="thermobuilder-panel", module_url="/thermobuilder-assets/panel.js?v=1.1.6",
        sidebar_title="ThermoBuilder", sidebar_icon="mdi:floor-plan",
        require_admin=True, config_panel_domain=DOMAIN)
    return True

async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry):
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    frontend.async_remove_panel(hass, DOMAIN)
    hass.data[DOMAIN].pop(entry.entry_id, None)
    return True

def get_runtime(hass):
    return next(iter(hass.data.get(DOMAIN, {}).values()), None)

@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): "thermobuilder/get_model"})
@websocket_api.async_response
async def ws_get(hass, connection, msg):
    runtime = get_runtime(hass)
    if runtime is None:
        connection.send_error(msg["id"], "not_loaded", "Integration nicht geladen")
        return
    connection.send_result(msg["id"], {"model": runtime.model, "revision": runtime.revision})

@websocket_api.require_admin
@websocket_api.websocket_command({probatio.Required("type"): "thermobuilder/save_model",
                                  probatio.Required("revision"): int, probatio.Required("model"): dict})
@websocket_api.async_response
async def ws_save(hass, connection, msg):
    runtime = get_runtime(hass)
    if runtime is None:
        connection.send_error(msg["id"], "not_loaded", "Integration nicht geladen")
        return
    try:
        model = await hass.async_add_executor_job(validate, msg["model"])
    except (ValueError, TypeError, KeyError, AttributeError, OverflowError) as error:
        connection.send_error(msg["id"], "invalid_model", str(error))
        return
    async with runtime.lock:
        if msg["revision"] != runtime.revision:
            connection.send_error(msg["id"], "conflict", "Modell wurde in anderem Fenster gespeichert. JSON sichern, Panel neu laden.")
            return
        revision = runtime.revision + 1
        await runtime.store.async_save({"model": model, "revision": revision})
        runtime.model, runtime.revision = model, revision
    connection.send_result(msg["id"], {"revision": revision})
    await runtime.coordinator.async_request_refresh()
