// Decorative hub preference only. No account, player or gameplay state.
// A document calls chooseHubScene once, then reuses that ID through all routes.
export const HUB_SCENES = Object.freeze(['cabin','cafe','campfire','veranda','winterVillage']);
const KEY = 'unify-hub-scene-v1';
const SESSION_KEY = 'unify-hub-session-v1';
const ROTATION_OPENS = 3;
const DAY_MS = 86400000;
const hasScene = scene => HUB_SCENES.includes(scene);
const safeProperty = (object,key) => {
  try { return object?.[key]; } catch { return undefined; }
};
const read = (store,key) => {
  try { return JSON.parse(store?.getItem(key) ?? 'null'); } catch { return null; }
};
const write = (store,key,value) => {
  try { store?.setItem(key,JSON.stringify(value)); } catch { /* Optional local preference. */ }
};
const validDay = day => Number.isInteger(day) && Math.abs(day)<=100000001;
function calendarDay(now) {
  try {
    const date = new Date(typeof now==='function' ? now() : now);
    // Calendar day, not the timestamp or an elapsed-time activity history.
    const midnight = new Date(0);
    midnight.setUTCFullYear(date.getFullYear(),date.getMonth(),date.getDate());
    const day = midnight.getTime()/DAY_MS;
    return validDay(day) ? day : null;
  } catch { return null; }
}
function browserNavigationType(browser) {
  try { return browser?.performance?.getEntriesByType('navigation')?.[0]?.type; }
  catch { return undefined; }
}
function validRecord(record) {
  return hasScene(record?.scene) && Number.isInteger(record.opens) && record.opens>=0 && record.opens<=ROTATION_OPENS && (record.day===null || validDay(record.day));
}

/**
 * Select one scene at document launch. Caller keeps returned scene stable.
 * Reload/back-forward retain the document session's scene. A real navigation
 * creates a new opening even if window.open cloned sessionStorage.
 * An unavailable store or clock degrades to a local, non-rotating preference.
 */
export function chooseHubScene({
  window: browser = safeProperty(globalThis,'window'),
  storage = safeProperty(browser,'localStorage'),
  sessionStorage = safeProperty(browser,'sessionStorage'),
  navigationType = browserNavigationType(browser),
  now = Date.now
} = {}) {
  const session = read(sessionStorage,SESSION_KEY);
  const sameOpening = navigationType!=='navigate' && hasScene(session?.scene);
  if(sameOpening) return session.scene;

  const saved = read(storage,KEY);
  const day = calendarDay(now);
  let record;
  if(!validRecord(saved)) record={scene:HUB_SCENES[0],opens:0,day};
  else {
    record={scene:saved.scene,opens:saved.opens,day:saved.day};
    // A reload with missing session storage is still not a separate opening.
    if(navigationType!=='reload' && navigationType!=='back_forward'){
      record.opens=Math.min(ROTATION_OPENS,record.opens+1);
      if(day!==null){
        if(record.day===null) record.day=day;
        else if(record.opens===ROTATION_OPENS && day>record.day){
          record.scene=HUB_SCENES[(HUB_SCENES.indexOf(record.scene)+1)%HUB_SCENES.length];
          record.opens=0;
          record.day=day;
        }
      }
    }
  }
  write(storage,KEY,record);
  write(sessionStorage,SESSION_KEY,{scene:record.scene});
  return record.scene;
}
