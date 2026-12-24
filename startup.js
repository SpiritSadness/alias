// The HTML curtain is present before any async imports, storage or artwork.
let finished = false;
export async function finishStartup({failed=false}={}) {
  if (finished) return;
  finished = true;
  // Two frames allow layout and the destination scene's paint under the curtain.
  // Hidden or suspended WebViews may throttle animation frames; don't deadlock.
  await new Promise(resolve => {
    const timeout = setTimeout(resolve, 120);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      clearTimeout(timeout); resolve();
    }));
  });
  const root = document.querySelector('#app');
  document.documentElement.dataset.startup = failed ? 'error' : 'ready';
  if (root) root.inert = false;
}
