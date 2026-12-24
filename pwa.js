let installPrompt = null;
const isNativeShell = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
let installed = isNativeShell || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let offlineReady = false;
let onChange = () => {};
let dismissedAt = 0;
try { dismissedAt = Number(localStorage.getItem('alias-install-dismissed')) || 0; } catch { /* Optional preference. */ }

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  onChange();
});
window.addEventListener('appinstalled', () => {
  installed = true;
  installPrompt = null;
  onChange();
});
window.matchMedia('(display-mode: standalone)').addEventListener('change', event => {
  installed = event.matches || navigator.standalone === true;
  onChange();
});

function installationSteps() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(navigator.userAgent);
  if (ios) return '<p>В Safari откройте меню «Поделиться» и выберите «На экран Домой». Включите «Открывать как веб-приложение», если такой переключатель есть, и нажмите «Добавить».</p>';
  if (android) return '<p>Откройте меню браузера ⋮ и выберите «Установить приложение» или «Добавить на главный экран».</p>';
  return '<p>В Chrome или Edge нажмите значок установки в адресной строке или выберите «Установить приложение» в меню браузера.</p>';
}

export function renderInstallHint() {
  if (isNativeShell) return '';
  if (installed) return offlineReady ? '<p class="offline-note" role="status">✓ Готово к игре без интернета</p>' : '';
  const hidden = Date.now() - dismissedAt < 7 * 24 * 60 * 60 * 1000;
  return `${hidden ? '<button class="install-link" data-action="install-help">Добавить на главный экран</button>' : `<aside class="install-hint" aria-label="Установка приложения"><span class="install-icon" aria-hidden="true">↗</span><div><strong>Игролампа под рукой</strong><p>${offlineReady ? 'Сохраните на главный экран и играйте без интернета.' : 'Добавьте на главный экран, чтобы открывать как приложение.'}</p><button class="install-link" data-action="install-open">${installPrompt ? 'Установить приложение' : 'Как добавить'} →</button></div><button class="install-dismiss" data-action="install-dismiss" aria-label="Скрыть подсказку установки">×</button></aside>`}
    <dialog class="install-dialog" id="install-dialog" aria-labelledby="install-title"><div class="install-dialog-head"><h2 id="install-title">Установить «Игролампу»</h2><button class="icon-button" data-action="install-close" aria-label="Закрыть инструкцию">×</button></div>${installationSteps()}<p class="field-note">${offlineReady ? 'Приложение и все игры уже сохранены для работы без интернета.' : 'После первого открытия дождитесь загрузки данных — тогда всё будет доступно без интернета.'}</p><button class="button button-primary button-full" data-action="install-close">Понятно</button></dialog>`;
}

export async function handleInstallAction(action) {
  if (action === 'install-dismiss') {
    dismissedAt = Date.now();
    try { localStorage.setItem('alias-install-dismissed', String(dismissedAt)); } catch { /* Optional preference. */ }
    onChange();
  } else if (action === 'install-close') document.querySelector('#install-dialog')?.close();
  else if (action === 'install-help' || (action === 'install-open' && !installPrompt)) document.querySelector('#install-dialog')?.showModal();
  else if (action === 'install-open') {
    const prompt = installPrompt;
    installPrompt = null;
    await prompt.prompt();
    await prompt.userChoice;
    onChange();
  }
}

const build=document.querySelector('meta[name=unify-build]')?.content;
function ask(worker, type, extra={}) {
  return new Promise(resolve=>{
    if(!worker)return resolve(null);
    const ch=new MessageChannel();
    const done=value=>{clearTimeout(timer);ch.port1.close();resolve(value);};
    const timer=setTimeout(()=>done(null),2200);
    ch.port1.onmessage=e=>done(e.data);
    try{worker.postMessage({type,...extra},[ch.port2]);}catch{done(null);}
  });
}
export async function initPwa(callback,gate) {
  onChange=callback;
  if(isNativeShell||!('serviceWorker' in navigator))return;
  const sw=navigator.serviceWorker,box=document.querySelector('#update-notice');
  if(!box||!gate)return;
  const label=box.querySelector('[role=status]'), apply=box.querySelector('[data-update-apply]');
  let target=null,version=null,dismissed=null,busy=false,registration,refreshSerial=0,lastCheck=Date.now();
  function show(message) {
    box.hidden=!target || version===dismissed;
    if(box.hidden)return;
    const value=message || (gate.safe()?'Новая версия готова. Игру можно обновить.':'Новая версия скачана. Ход продолжится без изменений.');
    if(label.textContent!==value)label.textContent=value;
    apply.textContent=gate.safe()?'Обновить':'После хода';
  }
  async function refresh() {
    const serial=++refreshSerial;
    const waiting=registration.waiting,active=registration.active;
    const [next,status]=await Promise.all([ask(waiting,'OFFLINE_STATUS'),ask(active,'OFFLINE_STATUS')]);
    if(serial!==refreshSerial)return;
    const currentReady=(status?.ready===true && status.version===build) || (status?.fallback?.ready===true && status.fallback.version===build);
    if(currentReady!==offlineReady){offlineReady=currentReady;onChange();}
    if(busy)return;
    const candidate=next?.ready&&next.version&&next.version!==build?[waiting,next.version]:
      status?.ready&&status.version&&status.version!==build?[active,status.version]:null;
    [target,version]=candidate||[null,null];show();
  }
  // No click schedules a blind future reload. "После хода" leaves a reminder;
  // the user can decide on an eligible screen, or dismiss it for this visit.
  box.querySelector('[data-update-later]').onclick=()=>{dismissed=version;show();};
  apply.onclick=async()=>{
    if(busy||!target)return;
    if(!gate.safe()){show('Сначала завершите ход, поставьте Alias на паузу или вернитесь в главное меню.');return;}
    busy=true;const worker=target,next=version;let navigating=false;
    const fail=(reason)=>{const e=Error('Update deferred');e.updateReason=reason;throw e;};
    try {
      gate.lock(true); apply.disabled=true;
      const grant=await ask(worker,'PREPARE_UPDATE');
      if(!grant?.ready||grant.version!==next)fail(grant?.reason);
      const verify=await gate.checkpoint();
      if(!verify||!await verify())fail();
      const ok=await ask(worker,'APPLY_UPDATE',{version:next,token:grant.token});
      if(!ok?.ready)fail(ok?.reason);
      // A controller change alone never reloads a page. Read back the exact
      // activated worker, one-client rule and latest durable game once more.
      const end=Date.now()+4500;
      while(worker.state!=='activated'&&Date.now()<end)await new Promise(r=>setTimeout(r,40));
      const active=registration.active;
      const final=await ask(active,'PREPARE_UPDATE');
      if(active!==worker||!final?.ready||final.version!==next)fail(final?.reason);
      if(!await verify())fail();
      navigating=true;location.reload();
    } catch(error){show(error?.updateReason==='windows'?'Закройте другие вкладки игры и повторите.':'Обновление отложено: не удалось подтвердить сохранение или готовность файлов.');}
    finally{if(!navigating){busy=false;gate.lock(false);apply.disabled=false;}}
  };
  try {
    try{registration=await sw.register('./sw.js',{updateViaCache:'none'});}
    catch(error){
      // A cold offline client may be controlled by the verified new bytes at
      // the old registration URL sw.js?v=62. Do not lose that registration's
      // readiness/notifications merely because the canonical URL cannot refresh.
      const here=new URL('./',document.baseURI),old=await sw.getRegistration(here.href);
      const script=old?.active&&new URL(old.active.scriptURL);
      if(!script||old.scope!==here.href||script.origin!==here.origin||script.pathname!==new URL('sw.js',here).pathname)throw error;
      registration=old;
    }
    const watch=w=>w?.addEventListener('statechange',()=>{if(!busy)void refresh();});
    registration.addEventListener('updatefound',()=>{watch(registration.installing);void refresh();});
    watch(registration.installing);
    sw.addEventListener('controllerchange',()=>{if(!busy)void refresh();});
    await sw.ready;await refresh();
    // Only re-read on actual screen/change, never reset focus or a running game.
    const obs=new MutationObserver(()=>{if(!busy && !box.hidden)apply.textContent=gate.safe()?'Обновить':'После хода';});
    obs.observe(document.querySelector('#app'),{childList:true});
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden){void refresh();if(Date.now()-lastCheck>300000){lastCheck=Date.now();registration.update().catch(()=>{});}}
    });
  } catch(error){console.warn('Офлайн-режим пока недоступен',error);}
}
