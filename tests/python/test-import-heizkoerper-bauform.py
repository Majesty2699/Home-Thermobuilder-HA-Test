"""Same neutral body-dimension import cases as Studio and Layout."""
import importlib.util, json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('thermobuilder_model',root/'custom_components/thermobuilder/model.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
basis=json.loads((root/'tests/referenzfaelle/import-raumbezug.fixture').read_text(encoding='utf-8'))[0]['model']
cases=json.loads((root/'tests/referenzfaelle/import-heizkoerper-bauform.fixture').read_text(encoding='utf-8'))
for case in cases:
    model=json.loads(json.dumps(basis))
    component=dict(id='neutral-radiator',room='demo',wall='s0',type='radiator',offset=1,width=1,height=.6,sill=.1,qn=1000,n=1.3,u=0,confirmed=False)
    model['components'].append(component)
    if not case.get('fehlt'):component[case['feld']]=case['wert']
    try: mod.validate(json.loads(json.dumps(model)))
    except ValueError as error:
        assert not case['gueltig'] and str(error).startswith(('Invalid radiator body depth','Invalid radiator center offset')), error
    else:
        assert case['gueltig'],case
        assert mod.heizkoerper_koerpermasse(component)==(component.get('visualDepth',.13),component.get('visualWallOffset',.1))
print(f"PASS Python import: {len(cases)} exact body-dimension cases shared with Studio.")
