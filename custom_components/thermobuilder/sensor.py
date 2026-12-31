"""Calculated, not measured, heat demand entities."""
from copy import deepcopy
from homeassistant.components.sensor import SensorEntity, SensorDeviceClass, SensorStateClass
from homeassistant.const import UnitOfPower
from homeassistant.core import callback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

async def async_setup_entry(hass, entry, async_add_entities):
    coordinator = entry.runtime_data.coordinator
    known = set()
    @callback
    def add_new():
        new = [key for key in coordinator.data if key not in known and not coordinator.data[key].get("reference_zone")]
        if new:
            known.update(new)
            async_add_entities([HeatSensor(coordinator, entry.entry_id, key) for key in new])
    add_new()
    entry.async_on_unload(coordinator.async_add_listener(add_new))

class HeatSensor(CoordinatorEntity, SensorEntity):
    _attr_device_class = SensorDeviceClass.POWER
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = UnitOfPower.WATT
    _attr_icon = "mdi:heat-wave"
    def __init__(self, coordinator, entry_id, key):
        super().__init__(coordinator, context=key)
        self.key = key
        self._attr_unique_id = f"{entry_id}_{key}_heat"
        self._attr_name = f"ThermoBuilder {coordinator.data[key]['name']} Wärmebedarf"
        self._letzter_status = None

    def _status_signatur(self):
        # Includes availability recovery and every exported attribute. Never
        # round or suppress a changed measurement just to reduce writes.
        return (self.available, self.native_value, deepcopy(self.extra_state_attributes))

    async def async_added_to_hass(self):
        await super().async_added_to_hass()
        self._letzter_status = self._status_signatur()

    @callback
    def _handle_coordinator_update(self):
        signatur = self._status_signatur()
        if signatur != self._letzter_status:
            self._letzter_status = signatur
            self.async_write_ha_state()

    @property
    def available(self):
        return super().available and self.key in self.coordinator.data and self.coordinator.data[self.key]["load"] is not None
    @property
    def native_value(self):
        return self.coordinator.data.get(self.key, {}).get("load")
    @property
    def extra_state_attributes(self):
        return {k:v for k,v in self.coordinator.data.get(self.key, {}).items() if k != "load"}
