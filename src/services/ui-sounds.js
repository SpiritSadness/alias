// Existing, non-musical CC0 recordings; see assets/ui-sfx/source-manifest.json.
// The player does not synthesize audio, alter pitch, or fall back to a tone.
export const UI_SOUND_BANK = Object.freeze({
  tap: Object.freeze(['tap-soft','tap-wood','tap-round']),
  select: Object.freeze(['select-a','select-b']),
  forward: Object.freeze(['forward']), open: Object.freeze(['open']),
  back: Object.freeze(['back']), close: Object.freeze(['close']),
  cancel: Object.freeze(['cancel']), on: Object.freeze(['switch-on']), off: Object.freeze(['switch-off']),
  confirm: Object.freeze(['confirm']), positive: Object.freeze(['positive']), error: Object.freeze(['error'])
});
const gameCues = new Set([
  'correct','skip','start-turn','end-turn','start-sudden','last-word','sudden-answer','settings-signal',
  'celebrate-sign','celebrate-burst','celebrate-unify','tod-spin','tod-respin','tod-complete','never-pick-victim',
  // Start is acknowledged after validation rather than before it.
  'start-game'
]);
const exact = {
  'ui-error':'error', 'ui-confirm':'confirm', 'ui-switch-on':'on', 'ui-switch-off':'off',
  'back':'back','back-unify':'back','home':'back','settings-back':'back','setup-back-step':'back','tod-back-setup':'back','never-back-setup':'back',
  'close-dialog':'close','dan-close':'close','ui-summary-close':'close','ui-summary-open':'open','company-skip':'cancel','undo':'cancel',
  'open-alias':'forward','open-tod':'forward','open-never':'forward','open-danetki':'forward','new-game':'forward','resume-game':'forward',
  'settings-section':'open','dan-rules':'open','dan-host':'open','dan-reveal':'open','dan-hint':'select','dan-solved':'positive',
  'dan-next':'forward','dan-restart':'confirm','dan-confirm-skip':'cancel',
  'company-done':'confirm','next-turn':'confirm','new-round':'confirm','finish-draw':'confirm','tod-start-table':'confirm','never-start':'confirm',
  'setup-next':'forward','setup-step':'select','shuffle-teams':'select','randomize-teams':'select','categories-all':'select',
  'never-narrator-toggle':'select','never-narrator-confirm':'confirm','never-narrator-cancel':'cancel',
  'never-next':'tap','never-hands-inc':'tap','never-hands-dec':'tap','tod-pick':'select','tod-swap':'forward','tod-skip-fant':'cancel',
  'toggle-round-word':'select','set-round-last-word':'select'
};
export function uiSoundFamily(action, { checked = false } = {}) {
  if (!action || gameCues.has(action)) return null;
  if (action === 'toggle-app-setting') return checked ? 'off' : 'on';
  if (Object.hasOwn(exact, action)) return exact[action];
  if (/^(open-|.*-open-custom|ask-)/.test(action)) return 'open';
  if (/^(set-|tod-set-|never-set-)/.test(action)) return 'select';
  if (/^(confirm-|.*-import-custom|expand-pool|restart-pool|sync-game)/.test(action)) return 'confirm';
  if (/^(add-|.*-add-custom|company-add-)/.test(action)) return 'positive';
  if (/^(remove-|cancel-|delete-|.*-del-custom|company-remove-)/.test(action)) return 'cancel';
  return 'tap';
}

const clips = [...new Set(Object.values(UI_SOUND_BANK).flat())];
const urlFor = clip => new URL('../../assets/ui-sfx/'+clip+'.wav', import.meta.url);

export function createUiSoundPlayer({load = url => fetch(url).then(r => {
  if (!r.ok) throw Error('UI audio unavailable');
  return r.arrayBuffer();
}), now = () => performance.now(), available = () => true} = {}) {
  const byteJobs = new Map(), decoded = new WeakMap(), rotation = new Map();
  let active = null, pending = false, epoch = 0, lastStart = -Infinity;
  function bytes(clip) {
    if (!byteJobs.has(clip)) {
      const job = Promise.resolve().then(()=>load(urlFor(clip))).catch(()=>null);
      byteJobs.set(clip,job);
    }
    return byteJobs.get(clip);
  }
  function buffer(ctx, clip) {
    let set = decoded.get(ctx);
    if (!set) {set=new Map();decoded.set(ctx,set);}
    if (!set.has(clip)) {
      const job=bytes(clip).then(b=>b&&ctx.decodeAudioData(b.slice(0))).catch(()=>null);
      set.set(clip,job);
    }
    return set.get(clip);
  }
  function preload() {void Promise.all(clips.map(bytes));}
  function warm(ctx) {
    if (!ctx || typeof ctx.decodeAudioData !== 'function') return;
    void Promise.all(clips.map(clip=>buffer(ctx,clip)));
  }
  function stop() {
    // Cancel outstanding async work before stopping the single voice.
    epoch++;pending=false;lastStart=-Infinity;
    if(active) {
      const n=active;active=null;
      n.onended=null;
      try{n.stop();}catch{}try{n.disconnect();}catch{}
    }
  }
  async function play(family, ctx, bus) {
    const choices=UI_SOUND_BANK[family];
    if (!choices || !ctx || !bus || !available() || active || pending || now()-lastStart<92) return false;
    const generation=epoch, requested=now();
    const i=rotation.get(family)||0,clip=choices[i%choices.length];pending=true;
    try {
      // Autoplay resume is initiated within the actual gesture. A suspended or
      // blocked AudioContext must not cause a stale click after the next screen.
      const resume = ['suspended','interrupted'].includes(ctx.state) ? ctx.resume().catch(()=>false) : null;
      const b=await buffer(ctx,clip);
      if (resume && await resume === false) return false;
      if(generation!==epoch || !b || !available() || ctx.state!=='running' || now()-requested>180) return false;
      const node=ctx.createBufferSource();node.buffer=b;
      node.connect(bus);
      active=node;node.onended=()=>{try{node.disconnect();}catch{}if(active===node)active=null;};
      try {node.start();} catch {node.onended();return false;}
      rotation.set(family,(i+1)%choices.length);lastStart=now();return true;
    } catch {return false;}
    finally {if(generation===epoch)pending=false;}
  }
  return {preload,warm,play,stop};
}
