import { finishStartup } from './startup.js?v=90';
// An embedded copy never opens storage, starts a game or registers a worker.
if (window.self !== window.top) {
  const panel = document.createElement('main');
  panel.className = 'panel embedded-notice';
  const title = document.createElement('h1');
  title.textContent = 'Откройте «Игролампу» отдельно';
  const link = document.createElement('a');
  link.className = 'button button-primary';
  link.textContent = 'Открыть игру ↗';
  link.href = new URL('./',import.meta.url).href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  panel.append(title,link);
  document.querySelector('#app').replaceChildren(panel);
  void finishStartup();
} else {
  const key = 'igrolampa-startup-recovery-v1';
  const build = document.querySelector('meta[name="unify-build"]')?.content;
  const marker = build + ':' + location.pathname + location.search;

  // A transient browser module-graph fetch failure can poison its module map
  // until a fresh document. Retry only a positively verified, same-generation
  // worker bundle, once per opening. The complete kit stays integrity-pinned;
  // no cache is repaired, removed or combined and no new update is requested.
  async function retryVerifiedImport(error) {
    if (!(error instanceof TypeError) ||
        !/failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed/i.test(error.message || '')) return false;
    const controller = navigator.serviceWorker?.controller;
    if (!controller || !build) return false;
    try { if (sessionStorage.getItem(key) === marker) return false; }
    catch { return false; }
    const status = await new Promise(resolve => {
      const ch = new MessageChannel();
      const done = value => { clearTimeout(timer); ch.port1.close(); resolve(value); };
      const timer = setTimeout(() => done(null), 2500);
      ch.port1.onmessage = event => done(event.data);
      try { controller.postMessage({type:'OFFLINE_STATUS'}, [ch.port2]); }
      catch { done(null); }
    });
    if (!status?.ready || status.version !== build || navigator.serviceWorker.controller !== controller) return false;
    try {
      sessionStorage.setItem(key, marker);
      if (sessionStorage.getItem(key) !== marker) return false;
    } catch { return false; }
    try { location.reload(); return true; }
    catch { return false; }
  }

  import('./app.js?v=101').then(() => {
    try { if (sessionStorage.getItem(key) === marker) sessionStorage.removeItem(key); }
    catch { /* No retry guard is changed without usable session storage. */ }
  }).catch(async error => {
    console.error(error);
    if (await retryVerifiedImport(error)) return; // keep the branded curtain
    document.querySelector('#app').textContent = 'Не удалось загрузить игру. Обновите страницу.';
    void finishStartup({failed:true});
  });
}
