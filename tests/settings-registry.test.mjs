import test from 'node:test';
import assert from 'node:assert/strict';
import { SETTINGS_SECTIONS,SETTINGS_TITLES,renderUnifySettingsDialog } from '../src/ui/unify-view.js?v=86';
import { DEFAULT_APP_SETTINGS } from '../src/services/app-settings.js?v=86';

test('settings menu has a single unique destination for every stored setting',()=>{
  const keys=SETTINGS_SECTIONS.flatMap(s=>s.controls.filter(c=>c.key).map(c=>c.key));
  assert.deepEqual([...keys].sort(),Object.keys(DEFAULT_APP_SETTINGS).sort());
  assert.equal(new Set(SETTINGS_SECTIONS.map(s=>s.id)).size,SETTINGS_SECTIONS.length);
  const html=renderUnifySettingsDialog({settings:DEFAULT_APP_SETTINGS});
  for (const {id,title,controls} of SETTINGS_SECTIONS) {
    assert.equal(SETTINGS_TITLES[id],title);
    assert.ok(html.includes('data-section="'+id+'"') && html.includes('data-settings-panel="'+id+'" aria-label="'+title+'" hidden'));
    for (const c of controls) {
      if(c.type==='toggle')assert.ok(html.includes('data-setting="'+c.key+'" aria-pressed="'+DEFAULT_APP_SETTINGS[c.key]+'"'));
      if(c.type==='volume')assert.ok(html.includes('data-volume="'+c.key+'" value="'+DEFAULT_APP_SETTINGS[c.key]+'"'));
    }
  }
});
