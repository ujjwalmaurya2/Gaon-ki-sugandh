export const standalone = () => window.matchMedia('(display-mode: standalone)').matches || !!(navigator as Navigator & {standalone?: boolean}).standalone;
export let waitingWorker: ServiceWorker | null = null;
export function registerPwa() {
  const syncMode = () => document.documentElement.classList.toggle('gks-standalone', standalone());
  syncMode();
  window.matchMedia('(display-mode: standalone)').addEventListener('change', syncMode);
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const register = async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {updateViaCache:'none'});
      const rememberViewed = () => {
        const urls = Array.from(document.images).filter(i => i.complete && i.naturalWidth > 0).map(i => i.currentSrc);
        navigator.serviceWorker.controller?.postMessage({type:'CACHE_VISITED_IMAGES',urls});
      };
      navigator.serviceWorker.addEventListener('controllerchange', rememberViewed);
      void navigator.serviceWorker.ready.then(rememberViewed);
      const announce = () => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          waitingWorker = registration.waiting;
          window.dispatchEvent(new Event('gks-update-ready'));
        }
      };
      announce();
      registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', announce));
      window.addEventListener('online', () => void registration.update().catch(() => {}));
    } catch { /* The shop still works if registration fails. */ }
  };
  if (document.readyState === 'complete') void register();
  else window.addEventListener('load', register, {once:true});
}
export function activateUpdate() {
  if (!waitingWorker) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {once:true});
  waitingWorker.postMessage({type:'ACTIVATE_UPDATE'});
}
