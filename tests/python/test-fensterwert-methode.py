"""Neutral shared explicit window heat coefficient cases. No HA or private data."""
from pathlib import Path
import copy, importlib.util, json, math
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('thermobuilder_model',root/'custom_components/thermobuilder/model.py');mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
cases=json.loads((root/'tests/referenzfaelle/fensterwert-methode.fixture').read_text(encoding='utf-8'))
for f in cases:
    original=copy.deepcopy(f['component'])
    for modus in ('pauschal','detail'):
        status=mod.fenster_waermestatus(f['component'],modus); wert=mod.uw(f['component'],modus); expected=f[modus]
        if expected is None:assert status['uw'] is None and wert is None and not status['freigabefaehig'],f['name']
        else:assert math.isclose(status['uw'],expected,abs_tol=1e-10) and math.isclose(wert,expected,abs_tol=1e-10) and status['freigabefaehig'] and status['quelle']==modus,f['name']
        assert f['component']==original
try:mod.fenster_waermestatus(cases[0]['component'],'unknown')
except ValueError:pass
else:raise AssertionError('Unknown mode accepted')
print('PASS explicit scalar/detail selection, missing detail never falls back, independent values preserved in Python.')
