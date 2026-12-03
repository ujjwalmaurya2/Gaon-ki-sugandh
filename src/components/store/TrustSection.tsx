import { useId, useState } from 'react';
import { PackageCheck, ShieldCheck, MapPin, ReceiptText, ChevronDown } from 'lucide-react';

const PILLARS = [
  { Icon: PackageCheck, title: 'Live stock', desc: 'You only see what is actually available. Items are reserved for you while you pay.' },
  { Icon: ShieldCheck, title: 'Secure payments', desc: 'UPI, cards and net banking through Razorpay. Orders are confirmed after payment verification.' },
  { Icon: MapPin, title: 'Order tracking', desc: 'Follow your order from confirmation to doorstep, with order history in your account.' },
  { Icon: ReceiptText, title: 'Clear pricing', desc: 'Your payable price and delivery charges are shown before you pay. Offers use the catalogue MRP.' },
];

export function TrustSection() {
  const [expanded, setExpanded] = useState<number | null>(null);
  const id = useId();
  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-8" aria-label="Why shop with Gaon Ki Sugandh">
      <div className="rounded-2xl sm:rounded-3xl border border-brand-green/15 bg-brand-greenLight/50 p-3.5 sm:p-7">
        <div className="mb-3 sm:mb-6 sm:text-center">
          <h2 className="text-base sm:text-2xl font-extrabold tracking-tight text-brand-dark">Good food. A store you can trust.</h2>
          <p className="text-[10px] sm:text-xs text-brand-muted mt-1">From Civil Lines, Prayagraj to your kitchen.</p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 items-start">
          {PILLARS.map(({ Icon, title, desc }, index) => (
            <div key={title} className="rounded-xl sm:rounded-2xl border border-brand-green/10 bg-white overflow-hidden sm:p-4">
              <button type="button" onClick={() => setExpanded((value) => value === index ? null : index)}
                aria-expanded={expanded === index} aria-controls={id + '-' + index}
                className="sm:hidden flex items-center w-full gap-2 p-2.5 min-h-[60px] text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-green">
                <span className="rounded-lg bg-brand-greenLight p-1.5 shrink-0"><Icon size={17} className="text-brand-green" aria-hidden="true" /></span>
                <span className="text-[11px] font-bold text-brand-dark leading-4 flex-1">{title}</span>
                <ChevronDown size={12} aria-hidden="true" className={'text-brand-green shrink-0 transition-transform motion-reduce:transition-none ' + (expanded === index ? 'rotate-180' : '')} />
              </button>
              <div className="hidden sm:block">
                <Icon className="w-6 h-6 text-brand-green mb-3" aria-hidden="true" />
                <h3 className="text-sm font-bold text-brand-dark">{title}</h3>
              </div>
              <p id={id + '-' + index} className={'px-3 pb-3 sm:p-0 sm:mt-2 text-[11px] sm:text-xs text-brand-muted leading-relaxed ' + (expanded === index ? 'block animate-fade-in motion-reduce:animate-none' : 'hidden sm:block')}>{desc}</p>
            </div>
          ))}
        </div>
        <p className="sm:hidden text-[9px] text-brand-muted mt-2 text-right">Tap a benefit to know more</p>
      </div>
    </section>
  );
}
