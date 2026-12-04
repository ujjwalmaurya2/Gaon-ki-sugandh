export function normalizeBarcode(value: string) {
  const code = value.replace(/[\r\n\t]+$/, '');
  if (!/^[!-~]{4,64}$/.test(code))
    throw new Error('Incomplete or invalid barcode. Scan again or enter the exact code.');
  return code;
}
export interface ScanKey {
  key: string;
  timeStamp: number;
  repeat?: boolean;
  isComposing?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
}
/** Capture only rapid bursts outside intentional fields. Enter/Tab finishes one scan. */
export class HidScanBuffer {
  private value = '';
  private last = 0;
  reset() {
    this.value = '';
    this.last = 0;
  }
  accept(e: ScanKey, editing: boolean, suffix: 'Enter' | 'Tab' = 'Enter'): string | null {
    if (editing || e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) {
      this.reset();
      return null;
    }
    if (e.timeStamp - this.last > 80) this.value = '';
    if (e.key === suffix) {
      const code = this.value;
      this.reset();
      if (code.length < 4) return null;
      try {
        return normalizeBarcode(code);
      } catch {
        return null;
      }
    }
    if (e.key.length !== 1 || !/[!-~]/.test(e.key)) {
      this.reset();
      return null;
    }
    this.value += e.key;
    this.last = e.timeStamp;
    if (this.value.length > 64) this.reset();
    return null;
  }
}
export function isEditingTarget(target: EventTarget | null) {
  return (
    target instanceof Element &&
    !!target.closest(
      'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="dialog"],dialog',
    )
  );
}
