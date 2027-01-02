"""Same neutral project import cases as Studio and Layout."""
import importlib.util, json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('thermobuilder_model',root/'custom_components/thermobuilder/model.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
cases=json.loads((root/'tests/referenzfaelle/import-raumbezug.fixture').read_text(encoding='utf-8'))
for case in cases:
    raw=json.dumps(case['model'])
    try:
        mod.validate(json.loads(raw))
    except ValueError as error:
        assert not case['accepted'] and str(error)=='Invalid component', error
    else:
        assert case['accepted']
print('PASS Python import: exact same room-ID acceptance in both component orders.')
