// The HTML curtain is present before any async imports, storage or artwork.
let finished = false;
export async function finishStartup({failed=false}={}) {
  if (finished) return;
  finished = true;
  // The local hub typography should settle under the artwork curtain rather
  // than swap during the first visible frame. Already cached fonts add no delay,
  // and a bounded wait avoids trapping users on a slow/broken font resource.
  const root = document.querySelector('#app');
  if (!failed && root?.querySelector('.unify-hub-dock') && document.fonts?.load) {
    // Visibility-hidden text can be laid out before Chrome requests its font.
    // Ask for the exact local styles/glyphs that will appear at the hub.
    const groups = new Map();
    for (const node of root.querySelectorAll('.unify-wordmark,.unify-hub-heading,.unify-launch-info strong,.unify-launch-caption>span,.unify-company-copy strong,.unify-company-copy span,.unify-offline-note')) {
      const style = getComputedStyle(node);
      const spec = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      groups.set(spec, (groups.get(spec) || '') + node.textContent);
    }
    await new Promise(resolve => {
      const timeout = setTimeout(resolve, 650);
      const done = () => { clearTimeout(timeout); resolve(); };
      const loads = [...groups].map(([spec,text]) => Promise.resolve().then(() => document.fonts.load(spec,text)));
      Promise.allSettled(loads).then(() => document.fonts.ready).then(done,done);
    });
  }
  // Two frames allow layout and the destination scene's paint under the curtain.
  // Hidden or suspended WebViews may throttle animation frames; don't deadlock.
  const painted = () => new Promise(resolve => {
    const timeout = setTimeout(resolve, 120);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      clearTimeout(timeout); resolve();
    }));
  });
  await painted();
  const html = document.documentElement;
  const curtain = document.querySelector('#startup-curtain');
  // The very first swipe/tap must never start a second world transition while
  // the logo is still composited over the hub. Keep input blocked until the
  // single curtain has finished; `ready` now means genuinely visible/usable.
  const calm = html.dataset.calmMotion === 'true' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!failed && curtain && calm) {
    // Reduced motion still needs a non-animated paint handoff. Publishing
    // ready in the same frame used to expose stale pending CSS to observers.
    html.dataset.startup = 'revealing';
    await painted();
  } else if (!failed && curtain) {
    await new Promise(resolve => {
      const done = () => { clearTimeout(timeout); curtain.removeEventListener('transitionend', onEnd); resolve(); };
      const onEnd = event => { if (event.target === curtain && event.propertyName === 'opacity') done(); };
      const timeout = setTimeout(done, 320);
      curtain.addEventListener('transitionend', onEnd);
      // Establish the opaque start style before changing to the reveal phase.
      void getComputedStyle(curtain).opacity;
      html.dataset.startup = 'revealing';
    });
  }
  html.dataset.startup = failed ? 'error' : 'ready';
  if (root) root.inert = false;
}
