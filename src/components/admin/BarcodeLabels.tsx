import { createPortal } from 'react-dom';
import { useEffect, useRef } from 'react';
import type { Product, ProductVariant } from '../../types';
import { barcodeFits, labelLayout } from '../../pos/barcodeLabels';
import { BarcodeGraphic } from './BarcodeGraphic';
import './BarcodeLabels.css';
export interface LabelSku {
  product: Product;
  variant: ProductVariant;
}
export function BarcodeLabels({
  items,
  width,
  height,
  copies,
  onClose,
}: {
  items: LabelSku[];
  width: number;
  height: number;
  copies: number;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'Tab') {
        const buttons =
          dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
        if (!buttons?.length) return;
        if (e.shiftKey && document.activeElement === buttons[0]) {
          e.preventDefault();
          buttons[buttons.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === buttons[buttons.length - 1]) {
          e.preventDefault();
          buttons[0].focus();
        }
      }
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      previous?.focus();
    };
  }, [onClose]);
  const layout = labelLayout(width, height);
  const labels = items.flatMap((item) => Array.from({ length: copies }, () => item));
  const invalid = items.some(
    (i) => !i.variant.barcodeValue || !barcodeFits(i.variant.barcodeValue, width),
  );
  const pages = Array.from({ length: Math.ceil(labels.length / layout.perSheet) }, (_, i) =>
    labels.slice(i * layout.perSheet, (i + 1) * layout.perSheet),
  );
  return createPortal(
    <div
      ref={dialog}
      className="gks-label-preview"
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-preview-title"
    >
      <div className="gks-label-toolbar">
        <div>
          <h2 id="barcode-preview-title">Barcode label preview</h2>
          <p>
            {labels.length} labels · {layout.perSheet} per A4 sheet · Internal CODE128 identifiers
          </p>
        </div>
        <button onClick={onClose}>Close</button>
        <button disabled={invalid || !labels.length} onClick={() => window.print()}>
          Print / Save as PDF
        </button>
      </div>
      {invalid && (
        <p role="alert">
          Some codes need wider labels to maintain clear scan bars. Increase the width or select
          fewer characters.
        </p>
      )}
      <p className="gks-label-help">
        Use A4, 100% / Actual size, disable headers/footers. Check your label stock dimensions
        before printing a full batch.
      </p>
      <div className="gks-label-pages">
        {pages.map((page, index) => (
          <section
            key={index}
            className="gks-label-sheet"
            style={{
              gridTemplateColumns: `repeat(${layout.columns}, ${width}mm)`,
              gridAutoRows: `${height}mm`,
            }}
          >
            {page.map(({ product, variant }, i) => (
              <div
                key={`${variant.id}-${i}`}
                className="gks-barcode-label"
                style={{ width: `${width}mm`, height: `${height}mm` }}
              >
                <BarcodeGraphic value={variant.barcodeValue!} />
                <code>{variant.barcodeValue}</code>
                <strong>{product.name}</strong>
                <span>{variant.name}</span>
                <small>{variant.sku}</small>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>,
    document.body,
  );
}
