import { useEffect, useState } from 'react';
import './StoreOpening.css';

function shouldOpen() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).get('view') === 'admin') return false;
  try { return sessionStorage.getItem('gks-welcome-v1') !== 'seen'; } catch { return true; }
}
/** A short brand introduction, independent of network/loading progress. */
export function StoreOpening() {
  const [visible, setVisible] = useState(shouldOpen);
  useEffect(() => {
    if (!visible) return;
    try { sessionStorage.setItem('gks-welcome-v1', 'seen'); } catch { /* optional */ }
    const timer = window.setTimeout(() => setVisible(false), 2200);
    return () => window.clearTimeout(timer);
  }, [visible]);
  if (!visible) return null;
  return <div className="gks-opening" aria-label="Welcome to Gaon Ki Sugandh" onAnimationEnd={e => { if (e.target === e.currentTarget) setVisible(false); }}>
    <button className="gks-opening__skip" onClick={() => setVisible(false)}>Skip intro ↗</button>
    <div className="gks-opening__composition">
      <div className="gks-opening__masthead"><span>CIVIL LINES · PRAYAGRAJ</span><span>FROM OUR PANTRY TO YOURS</span></div>
      <div className="gks-opening__brand"><img src="/brand/logo.png" alt="" /><div><span>THE TASTE OF TRADITION</span><h1>Gaon Ki <em>Sugandh.</em></h1></div></div>
      <div className="gks-opening__shelf" aria-hidden="true">
        <figure><img src="/products/gud-jaggery.webp" alt="" /><figcaption>Everyday warmth</figcaption></figure>
        <figure><img src="/products/yellow-mustard-oil.webp" alt="" /><figcaption>Familiar flavours</figcaption></figure>
        <figure><img src="/products/mamra-badaam.webp" alt="" /><figcaption>Thoughtfully chosen</figcaption></figure>
      </div>
      <div className="gks-opening__signature"><span>मिलावट के खिलाफ जंग</span><span>Jaivik Apnao, Jeevan Bachao</span></div>
    </div>
  </div>;
}
