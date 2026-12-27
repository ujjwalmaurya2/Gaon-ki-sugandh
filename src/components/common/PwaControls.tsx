import { useEffect, useRef, useState } from 'react';
import { Bell, Download, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { standalone, waitingWorker, activateUpdate } from '../../pwa/runtime';
import { readCatalogue, staleCatalogue } from '../../pwa/catalogueCache';
import { pushConfigured, enableNotifications, disableNotifications, notificationPreference, deferNotifications, syncSubscription } from '../../pwa/push';
import './PwaControls.css';

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{outcome:'accepted'|'dismissed'}> }
const readDismissal = () => { try { return Number(localStorage.getItem('gks-install-dismissed') || 0); } catch { return 0; } };
export function PwaControls() {
  const store = useStore();
  const [online,setOnline] = useState(navigator.onLine);
  const [stale,setStale] = useState(staleCatalogue);
  const [update,setUpdate] = useState(!!waitingWorker);
  const [installed,setInstalled] = useState(standalone);
  const [install,setInstall] = useState<InstallEvent|null>(null);
  const [dismissed,setDismissed] = useState(() => Date.now()-readDismissal() < 7*86400000);
  const [panel,setPanel] = useState(false);
  const [note,setNote] = useState('');
  const [busy,setBusy] = useState(false);
  const [pref,setPref] = useState(notificationPreference);
  const [optIn,setOptIn] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  useEffect(() => {
    const network = () => setOnline(navigator.onLine);
    const sync = () => setStale(staleCatalogue);
    const ready = () => setUpdate(true);
    const prompt = (e:Event) => { e.preventDefault(); setInstall(e as InstallEvent); };
    const done = () => { setInstalled(true); setInstall(null); };
    const preference = () => setPref(notificationPreference());
    const openPanel = () => setPanel(true);
    window.addEventListener('gks-push-preference',preference);
    window.addEventListener('gks-open-app-options',openPanel);
    window.addEventListener('online',network); window.addEventListener('offline',network);
    window.addEventListener('gks-catalogue-sync',sync); window.addEventListener('gks-update-ready',ready);
    window.addEventListener('beforeinstallprompt',prompt); window.addEventListener('appinstalled',done);
    return () => { window.removeEventListener('gks-push-preference',preference); window.removeEventListener('gks-open-app-options',openPanel); window.removeEventListener('online',network); window.removeEventListener('offline',network); window.removeEventListener('gks-catalogue-sync',sync); window.removeEventListener('gks-update-ready',ready); window.removeEventListener('beforeinstallprompt',prompt); window.removeEventListener('appinstalled',done); };
  },[]);
  useEffect(() => {
    if (!pushConfigured || pref || !('Notification' in window) || Notification.permission !== 'default' || (ios && !installed)) return;
    // A branded invitation after browsing, never a native permission prompt on load.
    const invite = () => setOptIn(true);
    const timer = window.setTimeout(invite,30000);
    return () => window.clearTimeout(timer);
  },[pref,ios,installed]);
  useEffect(() => { void syncSubscription().catch(() => {}); },[store.userId,online]);
  useEffect(() => { if (panel) dialog.current?.showModal(); else dialog.current?.close(); },[panel]);
  const modalOpen = store.isCartOpen || store.isCheckoutOpen || !!store.selectedProductForDetail || store.activeView === 'admin' || store.isSignInOpen || store.isLocationModalOpen;
  const run = async (fn:()=>Promise<void>, message:string) => {
    setBusy(true); setNote('');
    try { await fn(); setNote(message); setPref(notificationPreference()); }
    catch(e) { setNote(e instanceof Error ? e.message : 'Please try again online.'); }
    finally { setBusy(false); setPref(notificationPreference()); }
  };
  const dismiss = () => { setDismissed(true); try {localStorage.setItem('gks-install-dismissed',String(Date.now()));} catch { /* optional */ } };
  const doInstall = async () => {
    if (!install) { setPanel(true); return; }
    try { await install.prompt(); const choice=await install.userChoice; setInstall(null); if(choice.outcome==='dismissed')dismiss(); else setNote('Installation requested. Your browser will confirm when it finishes.'); }
    catch { setNote('Use your browser menu to install this app.'); setPanel(true); }
  };
  const saved = readCatalogue();
  const showNetworkBanner = !online || (stale && store.activeView === 'store' && store.catalogueStatus === 'ready');
  return <>
    {showNetworkBanner && <div className="gks-network" role="status"><WifiOff size={15}/><span>{!online ? 'You’re offline' : 'Showing saved products'}{store.activeView === 'orders' ? ' · Live order updates paused.' : ' · Prices and stock need reconfirmation.'}{saved && ` Last synced ${new Date(saved.syncedAt).toLocaleString()}.`} {store.activeView === 'orders' ? 'Reconnect to refresh orders.' : 'Reconnect to checkout.'}</span></div>}
    {!modalOpen && <div className={`gks-app-tools ${store.cartCount ? 'gks-app-tools--cart' : ''} ${(!update && !(optIn && !pref) && !(!installed && !dismissed && (install || ios))) ? 'gks-app-tools--bell-only' : ''}`}>
      {update && <div className="gks-app-update"><span>Fresh app update</span><button onClick={()=>setPanel(true)}><RefreshCw size={13}/> Review</button></div>}
      {optIn && !pref && <div className="gks-notification-invite"><strong>Stay close to your pantry.</strong><p>Fresh offers, new products and store updates.</p><button onClick={()=>{setPanel(true);setOptIn(false);}}>Notification options</button><button onClick={()=>{deferNotifications();setPref('later');setOptIn(false);}}>Not now</button></div>}
      <div className="gks-app-tools__row">
        {!installed && !dismissed && (install || ios) && <><button className="gks-install" onClick={()=>void doInstall()}><Download size={16}/> Install App</button><button className="gks-app-dismiss" onClick={dismiss} aria-label="Dismiss install suggestion"><X size={14}/></button></>}
        <button className="gks-app-settings" aria-label="App and notification settings" onClick={()=>setPanel(true)}><Bell size={17}/></button>
      </div>
    </div>}
    <dialog ref={dialog} className="gks-app-dialog" onCancel={()=>setPanel(false)} onClose={()=>setPanel(false)} aria-labelledby="app-options-title">
      <button className="gks-app-dialog__close" aria-label="Close app options" onClick={()=>setPanel(false)}><X size={20}/></button>
      <img src="/brand/logo.png" alt="" width="48" height="52"/>
      <p className="gks-app-dialog__eyebrow">YOUR PANTRY, A TAP AWAY</p><h2 id="app-options-title">Gaon Ki Sugandh app</h2>
      {installed ? <p>You’re using the installed app.</p> : <section><h3>Install on your device</h3>{install ? <button className="gks-app-primary" onClick={()=>void doInstall()}><Download size={16}/> Install App</button> : ios ? <p><Share size={15} className="inline"/> Open this page in Safari, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong> and <strong>Add</strong>.</p> : <p>Open the browser menu and choose <strong>Install app</strong> or <strong>Apps → Install this site</strong> if available. If your browser does not support installation, you can keep using the website.</p>}</section>}
      <section><h3>Stay updated with Gaon Ki Sugandh</h3><p>Get fresh offers, new products and important store updates. You can turn these off at any time.</p>
        {!pushConfigured ? <p className="gks-app-muted">Notifications will be available once the store finishes server setup.</p> : ios && !installed ? <p>Add the app to your Home Screen first. Web Push needs iOS/iPadOS 16.4 or later.</p> : !('PushManager' in window) ? <p>Push notifications are unavailable in this browser.</p> : <div className="gks-app-actions"><button disabled={busy} className="gks-app-primary" onClick={()=>void run(pref==='enabled'?disableNotifications:enableNotifications,pref==='enabled'?'Notifications turned off.':'Notifications enabled on this device.')}>{busy?'Saving…':pref==='enabled'?'Turn off notifications':pref==='expired'?'Reconnect notifications':'Enable notifications'}</button>{pref!=='enabled'&&<button onClick={()=>{deferNotifications();setPref('later');setPanel(false);}}>Not now</button>}</div>}
      </section>
      {update&&<section><h3>Update available</h3><p>Reload when you’re ready. Cart items stay saved; finish any form or payment first.</p><button className="gks-app-primary" onClick={activateUpdate}>Reload and update</button></section>}
      {note&&<p role="status" className="gks-app-note">{note}</p>}
    </dialog>
  </>;
}
