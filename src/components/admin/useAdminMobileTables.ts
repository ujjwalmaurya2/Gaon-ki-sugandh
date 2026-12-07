import { useEffect, useRef } from 'react';

// Existing React rows/actions remain authoritative. Add header labels for the mobile presentation.
export function useAdminMobileTables(enabled = true) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let frame = 0;
    const annotate = () => {
      frame = 0;
      for (const table of element.querySelectorAll<HTMLTableElement>('table')) {
        if (table.closest('.gks-pos-receipt-modal, .gks-label-preview')) continue;
        const headers = [...(table.tHead?.rows[0]?.cells ?? [])].map(cell => cell.textContent?.trim() || 'Details');
        if (!headers.length) continue;
        table.dataset.mobileCards = 'true';
        table.setAttribute('role', 'table');
        for (const body of table.tBodies) {
          for (const row of body.rows) {
            row.setAttribute('role', 'row');
            for (const [index, cell] of [...row.cells].entries()) {
              cell.setAttribute('role', 'cell');
              cell.dataset.mobileLabel = cell.colSpan > 1 ? '' : headers[index] ?? 'Details';
            }
          }
        }
      }
      for (const overlay of element.querySelectorAll<HTMLElement>('.fixed.inset-0')) {
        if (!overlay.classList.contains('gks-pos-receipt-modal')) overlay.dataset.adminModal = 'true';
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(annotate); };
    annotate();
    const observer = new MutationObserver(schedule);
    observer.observe(element, { childList: true, subtree: true, characterData: true });
    return () => { observer.disconnect(); if (frame) cancelAnimationFrame(frame); };
  }, [enabled]);
  return root;
}
