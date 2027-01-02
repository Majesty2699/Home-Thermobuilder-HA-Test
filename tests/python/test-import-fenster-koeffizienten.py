"""Shared neutral import cases, with both single and multi-pane geometry."""
import copy, importlib.util, json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('thermobuilder_model',root/'custom_components/thermobuilder/model.py')
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
basis=json.loads((root/'tests/referenzfaelle/vollfenster-rundung.fixture').read_text(encoding='utf-8'))
fixture=json.loads((root/'tests/referenzfaelle/import-fenster-koeffizienten.fixture').read_text(encoding='utf-8'))
for mehrscheiben in (False,True):
    for fall in fixture['faelle']:
        model=copy.deepcopy(basis);c=model['components'][0];c.update(fixture['detail'])
        if mehrscheiben:c['panes']=[dict(left=.1,bottom=.1,width=2.4,height=2.3)]
        feld=fall['feld']
        if fall.get('fehlt'):del c[feld]
        else:c[feld]=fall['wert']
        for pruefen in (lambda:mod.validate(json.loads(json.dumps(model))),lambda:mod.uw(c)):
            try:pruefen()
            except ValueError as error:
                assert not fall['gueltig'] and str(error)=='Invalid '+feld, error
            else:assert fall['gueltig'], fall
print('PASS '+str(2*len(fixture['faelle']))+' shared single/multiple pane cases: HA storage and detail calculation agree with JS.')
