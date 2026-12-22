const CACHE = 'unify-static-v67';
const FILES = [
  './src/services/restore-draft.js?v=67',
  './src/services/family-policy.js?v=67',
  './src/services/party-timer.js?v=67',
  './',
  './index.html',
  './privacy.html',
  './assets/fonts.css?v=67',
  './assets/fonts/alias-font-1.woff2',
  './assets/fonts/alias-font-2.woff2',
  './assets/fonts/alias-font-3.woff2',
  './assets/fonts/alias-font-4.woff2',
  './assets/fonts/alias-font-5.woff2',
  './assets/fonts/alias-font-6.woff2',
  './assets/fonts/alias-font-7.woff2',
  './assets/fonts/alias-font-8.woff2',
  './assets/fonts/alias-font-9.woff2',
  './assets/fonts/alias-font-10.woff2',
  './assets/fonts/alias-font-11.woff2',
  './assets/fonts/alias-font-12.woff2',
  './styles.css?v=67',
  './appearance.js?v=67',
  './entry.js?v=67',
  './app.js?v=67',
  './game-rules.js?v=67',
  './play-modes.js?v=67',
  './history.js?v=67',
  './review.js?v=67',
  './session.js?v=67',
  './storage.js?v=67',
  './navigation.js?v=67',
  './pwa.js?v=67',
  './preferences.js?v=67',
  './words.js?v=67',
  './word-bank.js?v=67',
  './definitions.js?v=67',
  './src/data/tod-prompts.js?v=67',
  './src/data/never-prompts.js?v=67',
  './src/engine/game-state.js?v=67',
  './src/engine/turn-engine.js?v=67',
  './src/engine/party-challenges.js?v=67',
  './src/engine/match-stats.js?v=67',
  './src/services/app-settings.js?v=67',
  './src/services/content-provider.js?v=67',
  './src/services/entitlements.js?v=67',
  './src/services/wake-lock.js?v=67',
  './src/services/native-bridge.js?v=67',
  './src/services/deck-share.js?v=67',
  './src/services/word-pool.js?v=67',
  './src/services/card-deck.js?v=67',
  './src/services/company-roster.js?v=67',
  './src/services/tod-deck.js?v=67',
  './src/services/never-deck.js?v=67',
  './src/services/definitions-loader.js?v=67',
  './src/services/diagnostics.js?v=67',
  './src/services/action-queue.js?v=67',
  './src/services/game-store.js?v=67',
  './src/games/registry.js?v=67',
  './src/controllers/setup-actions.js?v=67',
  './src/controllers/party-games-controller.js?v=67',
  './src/controllers/app-system-actions.js?v=67',
  './src/controllers/alias-game-actions.js?v=67',
  './src/ui/dom.js?v=67',
  './src/ui/home-view.js?v=67',
  './src/ui/stats-view.js?v=67',
  './src/ui/words-view.js?v=67',
  './src/ui/setup-view.js?v=67',
  './src/ui/game-view.js?v=67',
  './src/ui/unify-view.js?v=67',
  './src/ui/dialogs.js?v=67',
  './src/ui/scroll-preserve.js?v=67',
  './src/ui/ambient-canvas.js?v=67',
  './src/ui/unify-scene.js?v=67',
  './src/ui/motion.js?v=67',
  './src/ui/deck-controller.js?v=67',
  './manifest.webmanifest?v=67',
  './icon.svg?v=67',
  './icon-192-v46.png',
  './icon-512-v46.png',
  './icon-maskable-v46.png',
  './apple-touch-icon-v46.png',
  './word-data-notice.txt'
];

// The checked-in manifest is regenerated after editing shipped files.
const INTEGRITY = {"./src/services/restore-draft.js?v=67":"sha256-HOQSjaqOCnnUw+mUdm9vscafsxexgE0Y1U5RUQeGhyw=","./src/services/family-policy.js?v=67":"sha256-/L0EQ4aiH+ezmPSwpYz30jxFleCf89wVyr+FuNq5fOs=","./src/services/party-timer.js?v=67":"sha256-Y4UGK1f7hbiEvvQkXxeLAI25AODO2lgq68Jac2UpeVI=","./":"sha256-k361dZCD2UejXTpY2reUr9Gc4ZN1TNmnHR5S2kkqh9g=","./index.html":"sha256-k361dZCD2UejXTpY2reUr9Gc4ZN1TNmnHR5S2kkqh9g=","./privacy.html":"sha256-NvO1Fo3dc2tY53Ad333LeICsBN1p645COHenvmmBGnk=","./assets/fonts.css?v=67":"sha256-X7VMX0CJgrearKixVNWHmauO5hMVQNt+yaYO072vS50=","./assets/fonts/alias-font-1.woff2":"sha256-h4mxHZr8P2hsAj7X/0EffzvIOL4LCTNoXPsngxPPfng=","./assets/fonts/alias-font-2.woff2":"sha256-zsuPC8WLmWqCi8CiPigU5KzsM/D1Ma31ZcAkjiQgYeE=","./assets/fonts/alias-font-3.woff2":"sha256-war8coRD3Ofv4pu0H/mf/fD6Emoo/RHrrYPHcaImDJc=","./assets/fonts/alias-font-4.woff2":"sha256-ZAnqL4OYXalKYrV2uk+qh1PjpRLnmm0HKs3bjkJeW6U=","./assets/fonts/alias-font-5.woff2":"sha256-BZm3JUI/y+rAKqnBCNE+ZQwdUZSWyHBbh0q8GjCyE/o=","./assets/fonts/alias-font-6.woff2":"sha256-qIJLMsIEB/PgWzU//ptgZnD/T+iFdK/L7msC4x6rf8Y=","./assets/fonts/alias-font-7.woff2":"sha256-qq1DIueSJ90TEQbgUE0d7ni1MPBa9SeLvzbbNINY+Ns=","./assets/fonts/alias-font-8.woff2":"sha256-1Tnm58AkDxVlsRVjldkU2TIAssO6MSgJgTu2ym+WV4s=","./assets/fonts/alias-font-9.woff2":"sha256-wqINy5Xsj00ejba9Ad/ttmmRP15pHnuqOYGy2Io7muM=","./assets/fonts/alias-font-10.woff2":"sha256-r+yGmX/a9Urx9ZNY+iweKg8dBBRu2tGOXNFB0DhKdUg=","./assets/fonts/alias-font-11.woff2":"sha256-vbKzOrkW6ee0Ltth+K6l9d2DrXc9buTptVZl2viVTOg=","./assets/fonts/alias-font-12.woff2":"sha256-aRzR2bTAzfMaHc8EJZyG+SyF5p9mIqureWTYHjaJBpE=","./styles.css?v=67":"sha256-2kAYZVBZKwOXPlNCxqG2YJsX+jW8iWmcNmDjXqb2O5o=","./appearance.js?v=67":"sha256-n1f7Zj8BiBCN4F1xAC5eRI8hp4yiJrVOxYPcbU0Ek2E=","./entry.js?v=67":"sha256-CBrqxMPv4HoGLROJqtwdf/gy3PlW0gpnlk+YXjpj3Tk=","./app.js?v=67":"sha256-oYIdfLw7N4AwL1iMMYcx6Ycev/CTwG6klIMfhA6sh/8=","./game-rules.js?v=67":"sha256-Wv7bXuJ2A1bIvrRHJ6pYtcUEF/I1K5cP+jVSX5reRHM=","./play-modes.js?v=67":"sha256-MnGLf8Sypb1GOrrg/uqyNWIIKpjPlvPsoNZQWX5+72A=","./history.js?v=67":"sha256-vRD0brV1VMeXE0FRjo+pHy3A59meJE3NY1jPHeh9WE0=","./review.js?v=67":"sha256-2ICVa2p24RRXY8DUj/jOxhwvNwIzDhU017cNfGfpk1U=","./session.js?v=67":"sha256-Ux2ysWnK5YmxYT+hIIw78ROTD2vUTinSkY1kWPKFMck=","./storage.js?v=67":"sha256-7y2+CHLG39QISqXVA6cB55FWMMrViyXeLXoEhwTf8cw=","./navigation.js?v=67":"sha256-aWjl7XXzapyZwmz/qqtskK9U5JumgXuuiiK3KobYN50=","./pwa.js?v=67":"sha256-qBL8ouE0Oyc/hi7TE0dhf+tuJjPzyOPcip4dBP74e18=","./preferences.js?v=67":"sha256-c+3Fa3BsoAJrPtDEiVZA1KaRKgieX2k+kB3n2r8VUqM=","./words.js?v=67":"sha256-ToINORyAC0CbOAisIwdw0DVcCzI4OQbZ1KIT3X5hIKs=","./word-bank.js?v=67":"sha256-PfkknTVIvhN5xIX/SWXZ0+1CWE9Nagz7Ve5n5U1bkGs=","./definitions.js?v=67":"sha256-b6K8DDQfbbznO3mvxMWpnLCsn572KhkpLUBigKKAQUY=","./src/data/tod-prompts.js?v=67":"sha256-0eCv22nox79Xo5+DA8cWG1CMptk+5L4kplUBm+RSUXU=","./src/data/never-prompts.js?v=67":"sha256-uL3fQ0+e0popjDlHwUcie79LZiXZ2jY4kA7XNloNKG4=","./src/engine/game-state.js?v=67":"sha256-Omju9aTzEg/Tmc7ismqYXURYlps0vRQQ9pbdNE2BJu8=","./src/engine/turn-engine.js?v=67":"sha256-6L2kiZoJ3ViJcNBHd/dlZLMTix4l5YYGK7GfKAxR1ME=","./src/engine/party-challenges.js?v=67":"sha256-vBBUlJrcc9ZTcDcx8epzlZy/nPgUX/w0TkNV4+Pt3hY=","./src/engine/match-stats.js?v=67":"sha256-H/YX9kJogmPUNcVt8IpDhJQ1fYwgOtA5CU4bMkMmyM4=","./src/services/app-settings.js?v=67":"sha256-zOKujGuifoeGP4MHx0mEUaLHBIkZQ7Bm0DgPc6naJyM=","./src/services/content-provider.js?v=67":"sha256-Pkj6eCZH3gph9py9NBbzZiUcy6kEcQqaAidpJcTi7oA=","./src/services/entitlements.js?v=67":"sha256-rIbUWA9fSYuir+YxwvtNNH4Vj+1imDkfc0zW9uRKmlI=","./src/services/wake-lock.js?v=67":"sha256-a/IiqVDlMw3gjcC6ts6pP/33YFUg7+Syz0aN8vE3TRg=","./src/services/native-bridge.js?v=67":"sha256-CnxlPfh5Znc3DH/poRIhnkEjX0O/pRNy3QdkI2YPkqQ=","./src/services/deck-share.js?v=67":"sha256-UX0P4obJYUt+0kACQY02o5vLs9EVOeXvp2nFJ0wlLDE=","./src/services/word-pool.js?v=67":"sha256-oAT3l+EULNmvxXYfHWdRe9OVVxtloSASHq5GegZnlxo=","./src/services/card-deck.js?v=67":"sha256-a40IrCYGNGigc60AJ4fHwVEveTtDfN5GAaYUVIBrl18=","./src/services/company-roster.js?v=67":"sha256-NvW4aZ8YqjrswaDNyFAlwomJBA6bO5ErxbMHz1sR5Xg=","./src/services/tod-deck.js?v=67":"sha256-sQ112gypubY6+N+qlHaoJ/sHE82YYS/lgIq3Ix009t8=","./src/services/never-deck.js?v=67":"sha256-sGIeyuhg4lTLLAvXxvgZ45XDEVDYR+T69WJEJ3cihzY=","./src/services/definitions-loader.js?v=67":"sha256-S6LhokYkWd1VJpRtYm/NrXQQ9YOPL1AM1eJ7J+2m2o4=","./src/services/diagnostics.js?v=67":"sha256-RlKRLbpkm7E+PVKOenjVMND1q1VentSZQop4YusnnjY=","./src/services/action-queue.js?v=67":"sha256-ym/hpwCuEHhv0nLRwwcy9Hk2sBOn6kb25epaLl2mJz4=","./src/services/game-store.js?v=67":"sha256-GwBDbjNMAV7VKodH0a5c4GIkOQIaGN2+3wU1XSCKCEA=","./src/games/registry.js?v=67":"sha256-tGFbfA15fVtXf1zqMmwnc13BgIOV3NsTSSc9E7/qE98=","./src/controllers/setup-actions.js?v=67":"sha256-CwpDYZhhVPOHFeTJfCVxt1MoJuw9ShGyJKCBxefySLE=","./src/controllers/party-games-controller.js?v=67":"sha256-kqD/Q9DsZtehVOVUuakFrd9qn1iWoMPphVFE08ok4AQ=","./src/controllers/app-system-actions.js?v=67":"sha256-nf6508EYhW4r5Sy7MDJnVM0uAL5iXApJNZdYazANxo4=","./src/controllers/alias-game-actions.js?v=67":"sha256-T+Q1gsT8lCuDsNIU5moTHNjRfyJWFecWAFgJfRoi03U=","./src/ui/dom.js?v=67":"sha256-/wH9J2qcnF5N8b9kAcL+5HvZElUvCup+lEDsoNgfdH0=","./src/ui/home-view.js?v=67":"sha256-b3BCliYDX6bUGcDyPPDx9J2TcWhyMAu9p2pTXlcUiqE=","./src/ui/stats-view.js?v=67":"sha256-to0Hqt8OlQREEYC+yWfUEAo20svAxhG8ZZUDXDcJQxs=","./src/ui/words-view.js?v=67":"sha256-C+Rwg1DMuGya3ALtheEnxuXO/bFDo+O5r/xHmW0kWBk=","./src/ui/setup-view.js?v=67":"sha256-W8lbksLgnSEPYItQh6P0DabGcKi9ucLQaDZ31xgWaPE=","./src/ui/game-view.js?v=67":"sha256-WXbyzGHILOR2WIuqK1oIKYx4TGMI4nbVXW7j5C1j3Jc=","./src/ui/unify-view.js?v=67":"sha256-JokzcDgc8sPbm8Yl5c+j+/7pdfWQzHieK2wM3t7x6hM=","./src/ui/dialogs.js?v=67":"sha256-DDJ/Qrtd0O+MeZ9zmbCMSorUUH97fCfuUvuldEBoHT8=","./src/ui/scroll-preserve.js?v=67":"sha256-Egc1nU+3NKJ60jm3ly5tXIP7BQUyYLGR/uNkrdW+e28=","./src/ui/ambient-canvas.js?v=67":"sha256-2AYfkkoPg9ajd2GT6nLSefwAyQ5rPW4hngXq8y4wm60=","./src/ui/unify-scene.js?v=67":"sha256-GUJ7z72s0Bi6p1mDEV+dqQJzv5Lcv6MI/gyprkI5aj4=","./src/ui/motion.js?v=67":"sha256-9umEG5FL9CNXcA9w6OGgntGJimgqUVhBiqSjytejZk4=","./src/ui/deck-controller.js?v=67":"sha256-NDU6vX9exGIdXbtQ2OLqR7I/acJS/rZpPwV3Vf3sEq4=","./manifest.webmanifest?v=67":"sha256-FUHE+3pn/aQ4gT0WcTrwjn/3LdCTGBXi0L/qDIsSp5w=","./icon.svg?v=67":"sha256-GzqGfrxjOSOeRaXsBMYd21o2VMUgitbJeKlUvaFHKKQ=","./icon-192-v46.png":"sha256-uHu9l6oc4yaX5+EJ5gZSCmqDqdq7OJkCHv2KpykgGUM=","./icon-512-v46.png":"sha256-Jw+hXa0Rfsc92JwbTmsbSEFgXAqKA38O2MS+7RB7ZhU=","./icon-maskable-v46.png":"sha256-gYyn392MFt9kQ/BuoeGsoyrAPHQA5QyGcJlOuE3KEog=","./apple-touch-icon-v46.png":"sha256-DQNjBloASjg5GBWkRwLiqhZ9MRdsEol9JapcSABy99A=","./word-data-notice.txt":"sha256-IvhHAR5fbASFlMijP3b8zS/iREX0vCkluqK975Ezivc="}; // generated by scripts/pin-offline.mjs
const VERSION = CACHE.replace('unify-static-v','');
const scope = new URL(self.registration.scope);
const indexUrl = new URL('index.html',scope).href;
const urls = new Set(FILES.map(f=>new URL(f,scope).href));
const upgrades = new Map();

async function ready() {
  if (!await caches.has(CACHE)) return false;
  const cache=await caches.open(CACHE);
  const keys=new Set((await cache.keys()).map(request=>request.url));
  return FILES.every(f=>keys.has(new URL(f,scope).href));
}
async function windows() {
  return (await self.clients.matchAll({type:'window',includeUncontrolled:true}))
    .filter(c=> c.url.startsWith(scope.href) && new URL(c.url).origin===scope.origin);
}

self.addEventListener('install', event => {
  // Cache.addAll commits the list atomically. SRI verifies actual bytes, including
  // index.html; a 200 fallback document is not a successful JS download.
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(FILES.map(f=>new Request(new URL(f,scope),{
      cache:'reload', integrity:INTEGRITY[f], credentials:'same-origin'
    })));
    if (!await ready()) throw Error('Incomplete build');
    // No implicit skipWaiting. Existing windows keep playing.
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    if (!await ready()) return;
    await self.clients.claim();
    // Never evict a running page's or a preceding legacy build's files.
    // Reclaim obsolete caches only on a later cold activation with no windows.
    if (!(await windows()).length) {
      const keys=await caches.keys();
      const previous=keys.filter(k=>/^unify-static-v\d+/.test(k)&&k!==CACHE).at(-1);
      await Promise.all(keys.filter(k=>/^unify-static-v\d+/.test(k)&&k!==CACHE&&k!==previous).map(k=>caches.delete(k)));
    }
  })());
});

self.addEventListener('message', event => {
  const port=event.ports?.[0],source=event.source,msg=event.data;
  if (!port || !['OFFLINE_STATUS','PREPARE_UPDATE','APPLY_UPDATE'].includes(msg?.type)) return;
  event.waitUntil((async()=>{
    let reply={ready:false,version:VERSION,reason:'incomplete'};
    try {
      if (!await ready()) return;
      if (msg.type==='OFFLINE_STATUS') { reply={ready:true,version:VERSION}; return; }
      const list=await windows();
      if (!source?.id || list.length!==1 || list[0].id!==source.id) { reply.reason='windows'; return; }
      if (msg.type==='PREPARE_UPDATE') {
        upgrades.clear();
        const token=crypto.randomUUID();
        upgrades.set(source.id,{token,end:Date.now()+15000});
        reply={ready:true,version:VERSION,token};
      } else {
        const grant=upgrades.get(source.id);upgrades.delete(source.id);
        if (!grant || grant.token!==msg.token || Date.now()>grant.end || msg.version!==VERSION) { reply.reason='expired';return; }
        await self.skipWaiting();
        reply={ready:true,version:VERSION};
      }
    } catch { reply={ready:false,version:VERSION,reason:'unavailable'}; }
    finally { port.postMessage(reply); }
  })());
});

// A navigation always gets the active worker's verified HTML, never today's network
// index mixed with yesterday's worker. Old clients can finish exact-version imports
// from preserved caches. Network on unrelated endpoints remains the site's default.
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==scope.origin||!u.href.startsWith(scope.href))return;
  const navigation=req.mode==='navigate' && [scope.pathname,new URL(indexUrl).pathname].includes(u.pathname);
  const known=urls.has(u.href);
  const oldAsset=!known && /^\d+(?:r\d+)?$/.test(u.searchParams.get('v')||'') && /\.(?:js|css|webmanifest|svg)$/.test(u.pathname);
  if(!navigation&&!known&&!oldAsset)return;
  event.respondWith((async()=>{
    if(!oldAsset){
      const cache=await caches.open(CACHE);
      return (await cache.match(navigation?indexUrl:u.href))||Response.error();
    }
    for(const key of (await caches.keys()).reverse()){
      if(!/^unify-static-v/.test(key)||key===CACHE)continue;
      const hit=await (await caches.open(key)).match(u.href);if(hit)return hit;
    }
    return Response.error();
  })());
});
