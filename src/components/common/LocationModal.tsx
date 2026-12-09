import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { requestBrowserLocation, reverseGeocodeCoords } from '../../services/deliveryMap';
import type { DeliveryLocation } from '../../types';
import { MapPin, X, LocateFixed, Loader2 } from 'lucide-react';

let startupRequested = false;
export const LocationModal: React.FC = () => {
  const store = useStore();
  const latest = useRef(store); latest.current = store;
  const { isLocationModalOpen, setIsLocationModalOpen, deliveryLocation, setDeliveryLocation, isPincodeServiceable, deliverySettings } = store;
  const [pincode, setPincode] = useState(deliveryLocation.pincode);
  const [address, setAddress] = useState(deliveryLocation.address);
  const [candidate, setCandidate] = useState<DeliveryLocation | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const sequence = useRef(0);
  const accepted = (pin: string) => /^[1-9][0-9]{5}$/.test(pin) && isPincodeServiceable(pin);
  const locate = async () => {
    const request = ++sequence.current;
    const user = latest.current.userId;
    setBusy(true); setMessage('Reading your GPS location…');
    try {
      const gps = await requestBrowserLocation();
      if (request !== sequence.current || latest.current.userId !== user) return;
      if (gps.status !== 'success' || gps.lat == null || gps.lng == null) {
        setMessage(gps.status === 'permission_denied' ? 'Location permission was denied. Enter your PIN and locality manually, or allow location in your browser and try again.' : gps.message); return;
      }
      setMessage('Finding the address for your location…');
      const found = await reverseGeocodeCoords(gps.lat, gps.lng);
      if (request !== sequence.current || latest.current.userId !== user) return;
      if (!found) { setMessage('GPS was detected, but the address lookup failed. Enter your PIN/locality or try GPS again.'); return; }
      if (!/prayagraj|allahabad|प्रयागराज|इलाहाबाद/i.test(found.city)) {
        setMessage('We deliver only in Prayagraj. This detected location is outside our delivery city, or its city could not be confirmed.'); return;
      }
      const location: DeliveryLocation = {
        address: [found.addressLine1, found.addressLine2, found.city].filter(Boolean).join(', '),
        pincode: found.pincode, addressLine1: found.addressLine1, addressLine2: found.addressLine2,
        landmark: found.landmark, city: found.city, state: found.state,
        lat: gps.lat, lng: gps.lng, locationSource: 'gps',
      };
      setCandidate(location); setPincode(location.pincode); setAddress(location.address);
      if (latest.current.deliverySettings.distancePricingEnabled || latest.current.isPincodeServiceable(location.pincode)) {
        if (!latest.current.deliveryLocation.address) latest.current.setDeliveryLocation(location);
        setMessage('Address detected. Check the details below; add your house/flat number at checkout. Delivery coverage is confirmed at checkout.');
      } else setMessage('Address detected in Prayagraj, but this PIN is not currently serviceable. Please check the PIN or contact the store.');
    } catch { if (request === sequence.current) setMessage('Could not detect your address. Enter your PIN and locality manually.'); }
    finally { if (request === sequence.current) setBusy(false); }
  };
  useEffect(() => {
    if (isLocationModalOpen) {
      setPincode(deliveryLocation.pincode); setAddress(deliveryLocation.address);
      setCandidate(deliveryLocation.lat != null ? deliveryLocation : null); setMessage('');
    }
  }, [isLocationModalOpen]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (startupRequested || latest.current.activeView === 'admin' || latest.current.deliveryLocation.address) return;
      try { if (sessionStorage.getItem('gks-location-requested-v1')) return; sessionStorage.setItem('gks-location-requested-v1', '1'); } catch { /* In-memory gate still prevents repeats. */ }
      startupRequested = true; latest.current.setIsLocationModalOpen(true); void locate();
    }, 600);
    return () => { window.clearTimeout(timer); sequence.current++; };
  }, []);
  const close = () => { sequence.current++; setBusy(false); setIsLocationModalOpen(false); };
  useEffect(() => {
    if (!isLocationModalOpen) return;
    const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', key); };
  }, [isLocationModalOpen]);
  if (!isLocationModalOpen) return null;
  const edit = () => { sequence.current++; setBusy(false); setCandidate(null); setMessage(''); };
  const save = () => {
    if (!/^[1-9][0-9]{5}$/.test(pincode) || !address.trim()) { setMessage('Enter a valid 6-digit PIN and your locality in Prayagraj.'); return; }
    if (!accepted(pincode) && !(candidate && deliverySettings.distancePricingEnabled)) { setMessage('This PIN is not currently serviceable. We deliver only in Prayagraj.'); return; }
    setDeliveryLocation({ ...(candidate ?? {}), address: address.trim(), pincode }); close();
  };
  return <div onClick={close} className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm">
    <section role="dialog" aria-modal="true" aria-labelledby="location-heading" onClick={event => event.stopPropagation()} className="bg-white rounded-2xl max-w-md w-full max-h-[92dvh] flex flex-col shadow-2xl border border-brand-border">
      <div className="px-5 py-4 border-b flex items-center justify-between gap-3"><div><h2 id="location-heading" className="font-black text-base flex gap-2 items-center"><MapPin className="w-4 h-4 text-brand-green"/>Delivery location</h2><p className="text-xs text-brand-muted mt-1">We deliver only in Prayagraj.</p></div><button aria-label="Close location" onClick={close} className="p-3 rounded-xl border"><X className="w-4 h-4"/></button></div>
      <div className="p-5 space-y-4 overflow-y-auto">
        <button type="button" disabled={busy} onClick={() => void locate()} className="w-full min-h-12 bg-brand-green text-white font-bold rounded-xl px-4 py-3 flex justify-center items-center gap-2 disabled:opacity-60">{busy ? <Loader2 className="w-4 h-4 animate-spin"/> : <LocateFixed className="w-4 h-4"/>}{busy ? 'Detecting your address…' : 'Use my current location'}</button>
        <p className="text-xs text-brand-muted">Allow GPS for a one-time address lookup. You can also enter your location manually.</p>
        <label className="block text-xs font-bold">ENTER 6-DIGIT DELIVERY PIN CODE<div className="flex gap-2 mt-2"><input aria-label="Delivery PIN code" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={pincode} onChange={event => { edit(); setPincode(event.target.value.replace(/\D/g, '')); }} placeholder="e.g. 211001" className="min-w-0 flex-1 border rounded-xl px-3 py-3 text-base"/><button type="button" onClick={() => setMessage(accepted(pincode) ? 'This PIN is serviceable. Final delivery coverage is checked at checkout.' : 'This PIN is not currently serviceable. We deliver only in Prayagraj.')} className="bg-brand-green text-white px-4 rounded-xl">Check</button></div></label>
        <label className="block text-xs font-bold">LOCALITY / SOCIETY NAME<input aria-label="Locality or society" autoComplete="street-address" value={address} maxLength={500} onChange={event => { edit(); setAddress(event.target.value); }} placeholder="e.g. Civil Lines, Lohia Marg, Prayagraj" className="block w-full mt-2 border rounded-xl px-3 py-3 text-base"/></label>
        {message && <p role="status" className="text-xs rounded-xl bg-brand-bg border p-3">{message}</p>}
        <p className="text-sm font-bold text-brand-green">We currently deliver only in Prayagraj.</p>
      </div>
      <div className="p-4 border-t flex gap-2"><button onClick={close} className="flex-1 border rounded-xl py-3 text-sm font-bold">Cancel</button><button disabled={busy} onClick={save} className="flex-1 bg-brand-green text-white rounded-xl py-3 text-sm font-bold disabled:opacity-60">Confirm location</button></div>
    </section>
  </div>;
};
