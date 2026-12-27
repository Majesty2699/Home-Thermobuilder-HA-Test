"""Narrow, recoverable maintenance of redundant ThermoBuilder Lovelace references."""
from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone
import logging
import re
from typing import Any

from homeassistant.helpers.storage import Store

_LOGGER = logging.getLogger(__name__)
# Only the exact native resource URL used by this integration; never /local,
# files, arbitrary query strings, other integrations, or user-supplied models.
_NATIVE_URL = re.compile(r"/thermobuilder-assets/native-card\.js\?v=([0-9]{1,4})\.([0-9]{1,4})\.([0-9]{1,4})\Z")
_JOURNAL_KEY = "thermobuilder.resource_maintenance"
_MAX_BATCH = 20
_MAX_HISTORY = 100


def _version(url: str) -> tuple[int, int, int] | None:
    match = _NATIVE_URL.fullmatch(url) if isinstance(url, str) else None
    return tuple(map(int, match.groups())) if match else None


def redundant_native_resources(items: list[dict[str, Any]], active_url: str) -> list[dict[str, str]]:
    """Select exact, same/older native module registrations only."""
    active = _version(active_url)
    if active is None:
        return []
    found = []
    for item in items:
        if not isinstance(item, dict):
            continue
        url, item_id = item.get("url"), item.get("id")
        candidate = _version(url)
        if candidate is None or candidate > active or item.get("type") != "module":
            continue
        if not isinstance(item_id, str) or not item_id or len(item_id) > 160:
            continue
        found.append({"id": item_id, "url": url, "type": "module"})
    return found


class ResourceMaintenance:
    """One bounded maintenance pass after the frontend resource collection loads."""

    def __init__(self, hass, active_url: str):
        self.hass = hass
        self.active_url = active_url
        self._active = False
        self._cancel = None
        self._lock = asyncio.Lock()

    def start(self) -> None:
        """Register a lightweight retry and attempt the first pass in background."""
        if self._active or _version(self.active_url) is None:
            return
        try:
            if not callable(getattr(self.hass, "async_create_task", None)):
                return
            from homeassistant.helpers.event import async_track_time_interval
            self._active = True
            self._cancel = async_track_time_interval(
                self.hass, self.async_check, timedelta(seconds=15)
            )
            self.hass.async_create_task(self.async_check())
        except Exception:
            self.stop()
            _LOGGER.warning("ThermoBuilder resource maintenance unavailable; no resources changed")

    def stop(self) -> None:
        self._active = False
        if self._cancel:
            self._cancel()
            self._cancel = None

    def _auto_registered(self) -> bool:
        # This is the same HA set used by frontend.add_extra_js_url. If the
        # API changes or the automatic registration disappears, fail closed.
        from homeassistant.components import frontend

        key = getattr(frontend, "DATA_EXTRA_MODULE_URL", None)
        return bool(key is not None and self.active_url in self.hass.data.get(key, ()))

    async def async_check(self, _now=None) -> None:
        """Wait for the existing HA collection; do not force YAML migration."""
        if not self._active or self._lock.locked():
            return
        async with self._lock:
            try:
                from homeassistant.components.lovelace import LOVELACE_DATA, MODE_STORAGE
                from homeassistant.components.lovelace.resources import ResourceStorageCollection

                if not self._auto_registered():
                    self.stop()
                    return
                lovelace = self.hass.data.get(LOVELACE_DATA)
                if lovelace is None:
                    return  # HA still starting
                if lovelace.resource_mode != MODE_STORAGE:
                    self.stop()
                    return  # YAML is never edited
                resources = lovelace.resources
                if not isinstance(resources, ResourceStorageCollection):
                    self.stop()
                    return
                # HA loads this lazily on the first dashboard/resource query.
                # Do not call async_load()/async_get_info(): they may migrate
                # other historic dashboard configuration in the HA core.
                if resources.loaded is not True:
                    return
                candidates = redundant_native_resources(list(resources.async_items()), self.active_url)
                if not candidates:
                    self.stop()
                    return
                if len(candidates) > _MAX_BATCH or len({x["id"] for x in candidates}) != len(candidates):
                    _LOGGER.warning("ThermoBuilder resource maintenance stopped: unexpected duplicate count")
                    self.stop()
                    return
                # Before any removal, preserve the precise URL and type in
                # the integration's own separate private, bounded journal.
                store = Store(self.hass, 1, _JOURNAL_KEY, private=True)
                previous = await store.async_load()
                if previous is None:
                    history = []
                elif isinstance(previous, dict) and isinstance(previous.get("entries"), list):
                    history = previous["entries"]
                    if not all(isinstance(x, dict) and _version(x.get("url")) is not None and x.get("type") == "module" for x in history):
                        raise ValueError("Unexpected maintenance history")
                else:
                    raise ValueError("Unexpected maintenance history")
                now = datetime.now(timezone.utc).isoformat()
                records = [{**item, "saved_at": now, "replacement": self.active_url, "outcome": "backup"} for item in candidates]
                history = (history + records)[-_MAX_HISTORY:]
                await store.async_save({"entries": history})
                removed = 0
                for item, record in zip(candidates, records, strict=True):
                    if not self._active or not self._auto_registered():
                        break
                    # Re-read after the journal write: if a user edited the
                    # matching resource since our scan, never delete it.
                    current = redundant_native_resources(list(resources.async_items()), self.active_url)
                    if item not in current:
                        record["outcome"] = "skipped"
                        continue
                    await resources.async_delete_item(item["id"])
                    record["outcome"] = "removed"
                    removed += 1
                await store.async_save({"entries": history})
                if removed:
                    _LOGGER.info("ThermoBuilder removed %d redundant native card resource(s); backup journal saved; reload frontend", removed)
                self.stop()
            except Exception:
                # The pre-removal journal remains valid even when a later
                # collection call fails. Never touch another resource or
                # block integration setup because of optional maintenance.
                self.stop()
                _LOGGER.warning("ThermoBuilder resource maintenance stopped safely; inspect the dashboard resource list and maintenance journal")
