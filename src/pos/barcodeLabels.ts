import JsBarcode from 'jsbarcode';
import { normalizeBarcode } from './scanner.ts';
export function barcodeBits(value: string) {
  const target: { encodings?: { data: string }[] } = {};
  JsBarcode(target, normalizeBarcode(value), {
    format: 'CODE128',
    displayValue: false,
    margin: 10,
    width: 2,
    height: 60,
  });
  return target.encodings!.map((e) => e.data).join('');
}
export function labelLayout(width: number, height: number) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 50 ||
    width > 90 ||
    height < 35 ||
    height > 65
  )
    throw new Error('Labels must be 50–90 mm wide and 35–65 mm high.');
  const columns = Math.floor(192 / (width + 2)),
    rows = Math.floor(279 / (height + 2));
  return { columns, rows, perSheet: columns * rows };
}
export function barcodeFits(value: string, width: number) {
  return (barcodeBits(value).length + 20) * 0.25 <= width - 8;
}
