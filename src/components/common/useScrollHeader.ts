import { useEffect, useRef, useState } from 'react';
import { initialHeaderScroll, nextHeaderScroll } from '../../utils/headerScroll';

export function useScrollHeader(paused: boolean) {
  const headerRef = useRef<HTMLElement>(null);
  const brandingRef = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const header = headerRef.current, branding = brandingRef.current;
    if (!header || !branding) return;
    const mobile = window.matchMedia('(max-width: 767px)');
    let state = initialHeaderScroll(window.scrollY), frame = 0;
    const publish = (next: typeof state) => {
      if (state.hidden !== next.hidden) setHidden(next.hidden);
      state = next;
    };
    const reveal = () => {
      state = initialHeaderScroll(window.scrollY);
      setHidden(false);
    };
    const measure = () => header.style.setProperty('--gks-header-brand-height', `${branding.getBoundingClientRect().height}px`);
    const observer = new ResizeObserver(measure);
    observer.observe(branding); measure();
    const update = () => {
      frame = 0;
      if (!mobile.matches || paused) { reveal(); return; }
      const focused = document.activeElement;
      if (branding.contains(focused) && focused?.matches('input, textarea, select')) { reveal(); return; }
      const root = document.scrollingElement || document.documentElement;
      // Clamp Safari rubber-band scroll at both ends before detecting direction.
      const y = Math.max(0, Math.min(window.scrollY, root.scrollHeight - root.clientHeight));
      publish(nextHeaderScroll(state, y));
    };
    const scroll = () => { if (mobile.matches && !paused && !frame) frame = requestAnimationFrame(update); };
    reveal();
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('gks:reveal-header', reveal);
    branding.addEventListener('focusin', reveal);
    mobile.addEventListener('change', reveal);
    return () => {
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('gks:reveal-header', reveal);
      branding.removeEventListener('focusin', reveal);
      mobile.removeEventListener('change', reveal);
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [paused]);
  return { headerRef, brandingRef, hidden: hidden && !paused };
}
