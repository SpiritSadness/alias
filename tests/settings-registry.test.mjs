import { MENU_MUSIC_TRACKS } from '../src/services/menu-music-tracks.js?v=93';
import test from 'node:test';
import assert from 'node:assert/strict';
import { SETTINGS_SECTIONS,SETTINGS_TITLES,renderUnifySettingsDialog } from '../src/ui/unify-view.js?v=87';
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

test('settings controls follow switches, adjustable values, then extra actions in every tile',()=>{
  const rank={toggle:0,volume:1,detail:2,reset:2,signal:2};
  for(const {controls} of SETTINGS_SECTIONS) {
    const ordered=controls.map(c=>rank[c.type]);
    assert.deepEqual(ordered,[...ordered].sort((a,b)=>a-b));
  }
  const audio=SETTINGS_SECTIONS.find(s=>s.id==='audio').controls;
  assert.deepEqual(audio.filter(c=>c.type==='volume').map(c=>c.key), ['masterVolume','effectsVolume','buttonVolume',...(MENU_MUSIC_TRACKS.length?['musicVolume']:[])]);
  assert.deepEqual(audio.filter(c=>c.type==='toggle').map(c=>c.key),MENU_MUSIC_TRACKS.length?['musicEnabled']:[]);
  assert.equal(audio.at(-1).type,'signal');
});

test('the data section describes the real reset and never advertises future packs',()=>{
  const planned=[{title:'ПЛАНЫ_НЕ_ПОКАЗЫВАТЬ',unlockedInV1:false}];
  const initial=renderUnifySettingsDialog({plusCatalog:planned,resetDataConfirm:false});
  assert.equal(SETTINGS_TITLES.more,'Данные');
  assert.doesNotMatch(initial,/ПЛАНЫ_НЕ_ПОКАЗЫВАТЬ|Коллекция Игролампы|В планах|confirm-reset-app-data/);
  assert.match(initial,/data-action="ask-reset-app-data">Сбросить данные и настройки/);
  const confirm=renderUnifySettingsDialog({resetDataConfirm:true});
  assert.match(confirm,/data-action="confirm-reset-app-data">Да, сбросить/);
  assert.match(confirm,/data-action="cancel-reset-app-data">Отмена/);
  assert.match(confirm,/фильтр 18\+ и запрет загрузки карточек отключатся/);
  assert.match(confirm,/Приложение и встроенные игры останутся/);
  assert.match(confirm,/Отменить сброс после подтверждения нельзя/);
});
