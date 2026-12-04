import { barcodeBits } from '../../pos/barcodeLabels';
export function BarcodeGraphic({ value }: { value: string }) {
  const bits = barcodeBits(value);
  const bars: { x: number; w: number }[] = [];
  for (let i = 0; i < bits.length; ) {
    if (bits[i] === '0') {
      i++;
      continue;
    }
    const x = i;
    while (bits[i] === '1') i++;
    bars.push({ x: x + 10, w: i - x });
  }
  return (
    <svg
      role="img"
      aria-label={`CODE128 barcode ${value}`}
      viewBox={`0 0 ${bits.length + 20} 60`}
      preserveAspectRatio="none"
      className="gks-barcode-svg"
      width={bits.length + 20}
      height="60"
    >
      <rect width="100%" height="60" fill="white" />
      {bars.map((b) => (
        <rect key={b.x} x={b.x} y="0" width={b.w} height="60" fill="black" />
      ))}
    </svg>
  );
}
