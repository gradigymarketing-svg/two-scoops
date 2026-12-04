// Install the app to the home screen. Chrome/Edge/Android give us an install prompt;
// iPhone Safari has none, so we show the "Add to Home Screen" steps instead.
let deferred = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
window.addEventListener('appinstalled', () => { deferred = null; document.querySelectorAll('[data-install]').forEach(n => n.remove()); });

export const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const ua = () => navigator.userAgent || '';
const isIOS = () => /iphone|ipad|ipod/i.test(ua()) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const inAppBrowser = () => /FBAN|FBAV|Instagram|WhatsApp|Line\/|Snapchat|MicroMessenger/i.test(ua());

export function installHTML() {
  if (isStandalone()) return '';
  return `<div class="install" data-install>
    <button type="button" class="btn small" data-do-install>📲 Install Two Scoops</button>
    <p class="muted tiny" data-install-help hidden></p></div>`;
}

export function bindInstall(root) {
  root.querySelectorAll('[data-do-install]').forEach(btn => btn.addEventListener('click', async () => {
    const help = btn.parentElement.querySelector('[data-install-help]');
    if (deferred) {
      deferred.prompt();
      try { await deferred.userChoice; } catch { /* ignore */ }
      deferred = null;
      return;
    }
    help.hidden = false;
    help.innerHTML = inAppBrowser()
      ? 'You are inside another app. Open this link in <b>Chrome</b> (Android) or <b>Safari</b> (iPhone), then install from there.'
      : isIOS()
        ? 'On iPhone: tap the <b>Share</b> button in Safari, then choose <b>Add to Home Screen</b>.'
        : 'Open your browser menu (⋮) and choose <b>Install app</b> or <b>Add to Home screen</b>.';
  }));
}
