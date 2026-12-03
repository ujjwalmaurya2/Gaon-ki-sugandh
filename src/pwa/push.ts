import { supabase } from '../lib/supabase';

export const pushConfigured = !!import.meta.env.VITE_VAPID_PUBLIC_KEY && !!supabase;
const credentialKey = 'gks-push-device-v1';
const preferenceKey = 'gks-push-preference-v1';
export const notificationPreference = () => { try { return localStorage.getItem(preferenceKey); } catch { return null; } };
export function deferNotifications() { try { localStorage.setItem(preferenceKey, 'later'); } catch { /* optional */ } }
function deviceToken() {
  let token = localStorage.getItem(credentialKey);
  if (!token) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('');
    localStorage.setItem(credentialKey, token);
  }
  return token;
}
export async function pushRequest(body: Record<string, unknown>) {
  if (!supabase) throw new Error('Notifications are not configured yet.');
  const {data,error} = await supabase.functions.invoke('push-notifications', {body});
  if (error || data?.error) throw new Error(data?.error || 'Could not save notification settings. Please try again online.');
  return data;
}
export async function syncSubscription() {
  if (!pushConfigured || !navigator.onLine || notificationPreference() !== 'enabled' || !('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) await pushRequest({action:'subscribe',subscription:subscription.toJSON(),deviceToken:deviceToken(),platform:navigator.platform.slice(0,60)});
}
export async function enableNotifications() {
  if (!pushConfigured || !('PushManager' in window) || !('Notification' in window)) throw new Error('Notifications are unavailable in this browser. On iPhone, add the app to your Home Screen first.');
  if (!navigator.onLine) throw new Error('Reconnect to enable notifications.');
  if (Notification.permission === 'denied') throw new Error('Notifications are blocked. You can enable them in browser settings.');
  // Invoke directly from the click before awaiting service-worker readiness.
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') { deferNotifications(); throw new Error('Notifications remain off. You can change this later.'); }
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration?.active) throw new Error('The app needs its production service worker. Reload once setup is complete.');
  const raw = atob(import.meta.env.VITE_VAPID_PUBLIC_KEY.replace(/-/g,'+').replace(/_/g,'/'));
  const applicationServerKey = Uint8Array.from(raw, c => c.charCodeAt(0));
  let subscription = await registration.pushManager.getSubscription();
  const created = !subscription;
  subscription ??= await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
  try {
    await pushRequest({action:'subscribe',subscription:subscription.toJSON(),deviceToken:deviceToken(),platform:navigator.platform.slice(0,60)});
    localStorage.setItem(preferenceKey,'enabled');
  } catch (error) { if (created) await subscription.unsubscribe(); throw error; }
}
export async function disableNotifications() {
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) {
    await pushRequest({action:'unsubscribe',endpoint:subscription.endpoint,deviceToken:deviceToken()});
    await subscription.unsubscribe();
  }
  localStorage.setItem(preferenceKey,'disabled');
}
