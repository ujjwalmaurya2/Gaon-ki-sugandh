import React from 'react';
import { useStore } from '../../context/StoreContext';
import {
  BRAND_CONTACT,
  BRAND_SLOGANS,
  LEADERSHIP_INFO,
  PAMPHLET_CORE_CATEGORIES,
  getWhatsAppUrl,
  type PamphletCategoryItem,
} from '../../data/brandInfo';
import { AnimatedCategoryIcon } from './AnimatedCategoryIcons';
import { triggerSectionTransition } from '../common/BlinkitLoaders';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Droplets,
  ExternalLink,
  Info,
  MapPin,
  MessageCircle,
  Phone,
  Scale,
  ShieldCheck,
  Store,
} from 'lucide-react';

function scrollToElement(id: string) {
  const labels: Record<string, string> = {
    'products-grid-section': 'Loading products...',
    'contact-section': 'Opening Civil Lines Store...',
    'oils-guide': 'Opening Edible Oils Guide...',
    'jaggery-guide': 'Opening Desi Gud Guide...',
    'about-us': 'Opening About Us...',
  };
  triggerSectionTransition(labels[id] || 'Loading section...');
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export const CoreCategoriesGuideSection: React.FC = () => {
  const { setSelectedCategory, setSearchQuery } = useStore();

  const handleBrowse = (item: PamphletCategoryItem) => {
    if (!item.mappedCategoryId) return;
    setSelectedCategory(item.mappedCategoryId);
    setSearchQuery(item.searchFilter ?? '');
    scrollToElement('products-grid-section');
  };

  return (
    <section
      id="core-categories-guide"
      aria-labelledby="core-categories-heading"
      className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-7 w-full"
    >
      <div className="bg-white rounded-3xl border border-brand-border p-5 sm:p-8 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-brand-green bg-brand-greenLight px-2.5 py-1 rounded-full border border-brand-green/25 inline-block">
              Brochure Range Overview
            </span>
            <h2
              id="core-categories-heading"
              className="text-lg sm:text-2xl font-black text-brand-dark mt-2 tracking-tight"
            >
              Our 9 Signature Kitchen Categories
            </h2>
            <p className="text-xs sm:text-sm text-brand-muted mt-1 max-w-2xl leading-relaxed">
              Explore how our brochure staples connect directly to live purchasable products. Categories not yet listed for online checkout can be checked directly via WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
              scrollToElement('products-grid-section');
            }}
            className="text-xs font-black text-brand-green hover:text-brand-greenDark flex items-center gap-1 shrink-0 self-start sm:self-auto"
          >
            <span>Browse All 45 Active Products</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {PAMPHLET_CORE_CATEGORIES.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-brand-border bg-brand-bg/50 p-4 flex gap-3.5 items-start hover:border-brand-green/45 transition-colors"
            >
              <div className="w-16 h-16 rounded-xl bg-white border border-brand-border flex items-center justify-center shrink-0 overflow-hidden p-1">
                {item.image ? (
                  <img
                    src={item.image}
                    alt={`${item.title} — ${item.hindiSubtitle}`}
                    className="w-full h-full object-contain rounded-lg"
                    loading="lazy"
                  />
                ) : (
                  <AnimatedCategoryIcon categoryId={item.iconCategory} size={50} />
                )}
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between space-y-2">
                <div>
                  <h3 className="text-sm font-black text-brand-dark leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-[11px] font-bold text-brand-green">
                    {item.hindiSubtitle}
                  </p>
                  <p className="text-xs text-brand-muted mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="pt-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold text-brand-muted">
                    {item.availabilityNote}
                  </span>
                  {item.isAvailableInCatalog && item.mappedCategoryId ? (
                    <button
                      type="button"
                      onClick={() => handleBrowse(item)}
                      className="text-xs font-black text-brand-green hover:text-brand-greenDark flex items-center gap-1 shrink-0"
                    >
                      <span>View Items</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <a
                      href={getWhatsAppUrl(
                        `Hello Gaon Ki Sugandh, please share availability and pricing for ${item.title} (${item.hindiSubtitle}).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-black text-amber-800 hover:text-amber-950 flex items-center gap-1 shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Ask Stock</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const OilEducationSection: React.FC = () => {
  const { setSelectedCategory, setSearchQuery } = useStore();

  const comparisonBlocks = [
    {
      badge: 'Mechanical Extraction',
      title: 'Cold-Pressed or Wood-Pressed Oil',
      points: [
        'Pressed mechanically, generally avoiding the high heat and intensive industrial refining steps of refined oils.',
        'Keeps a characteristic natural aroma and richer traditional taste suited for Indian cooking.',
        'Gentle processing may help retain certain naturally occurring components depending on seeds and equipment.',
        'Always verify the exact extraction method listed on each bottle before purchase.',
      ],
      accent: 'border-brand-green/35 bg-brand-greenLight/35',
      titleColor: 'text-brand-greenDark',
    },
    {
      badge: 'Mechanical Process',
      title: 'Expeller-Pressed Oil',
      points: [
        'Uses a continuous mechanical screw press to extract oil from oilseeds or nuts.',
        'Extraction temperature depends on equipment design, throughput speed, and whether pre-heating is used.',
        'Does not require chemical solvent extraction, though flavour and composition vary with heat settings.',
        'Review product packaging and processing details to confirm how a given oil is pressed.',
      ],
      accent: 'border-amber-300/70 bg-brand-yellowPale/45',
      titleColor: 'text-brand-dark',
    },
    {
      badge: 'Multi-Stage Refining',
      title: 'Refined Oil',
      points: [
        'Typically undergoes steps such as degumming, neutralization, bleaching, and deodorization depending on source oil.',
        'Produces a uniform, neutral-smelling oil with milder taste and higher flash/smoke stability for high-heat frying.',
        'Noticeably milder in seed aroma than unrefined or cold-pressed oils because aromatic compounds are reduced.',
        'Compare fatty-acid profile, seed source, and culinary use rather than relying on broad one-size-fits-all claims.',
      ],
      accent: 'border-brand-border bg-brand-bg',
      titleColor: 'text-brand-dark',
    },
  ];

  return (
    <section
      id="oils-guide"
      aria-labelledby="oils-guide-heading"
      className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-7 w-full"
    >
      <div className="bg-white rounded-3xl border border-brand-border p-5 sm:p-8 shadow-xs space-y-6">
        <div className="max-w-2xl space-y-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-brand-green bg-brand-greenLight px-2.5 py-1 rounded-full border border-brand-green/25">
            <Droplets className="w-3.5 h-3.5" />
            <span>Edible Oil Guide</span>
          </span>
          <h2 id="oils-guide-heading" className="text-xl sm:text-2xl font-black text-brand-dark tracking-tight">
            Why Choose Cold-Pressed Oil?
          </h2>
          <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
            Oil extraction methods can influence an oil's flavour, aroma and composition. Understanding how an oil is produced helps you make a more informed choice for your kitchen.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {comparisonBlocks.map((block) => (
            <article
              key={block.title}
              className={`rounded-2xl border p-5 space-y-3 ${block.accent}`}
            >
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-brand-muted">
                  {block.badge}
                </span>
                <h3 className={`text-base font-black mt-0.5 leading-snug ${block.titleColor}`}>
                  {block.title}
                </h3>
              </div>
              <ul className="space-y-2 text-xs text-brand-muted leading-relaxed">
                {block.points.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-brand-green shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        {/* Civil Lines Store & Oil Extraction Clarity Block */}
        <div className="rounded-2xl bg-brand-greenLight/60 border border-brand-green/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-1.5 text-xs font-black text-brand-greenDark">
              <Info className="w-4 h-4 shrink-0" />
              <span>Transparent Oil Selection at Our Civil Lines, Prayagraj Store</span>
            </div>
            <p className="text-xs text-brand-muted leading-relaxed">
              We stock Til (Sesame), Alsi (Flaxseed), Groundnut, Yellow Mustard, and Kali Mustard oils in 1 L, 2 L, and 5 L packs. Visit our Civil Lines store or message us on WhatsApp to confirm batch extraction details before ordering.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('oils');
                setSearchQuery('');
                scrollToElement('products-grid-section');
              }}
              className="px-4 py-2 bg-brand-green hover:bg-brand-greenDark text-white text-xs font-black rounded-xl transition-colors"
            >
              Browse Edible Oils
            </button>
            <button
              type="button"
              onClick={() => scrollToElement('contact-section')}
              className="px-4 py-2 bg-white hover:bg-brand-yellowPale border border-brand-border text-brand-dark text-xs font-bold rounded-xl transition-colors"
            >
              Visit Our Store
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export const JaggeryEducationSection: React.FC = () => {
  const { setSelectedCategory, setSearchQuery } = useStore();

  return (
    <section
      id="jaggery-guide"
      aria-labelledby="jaggery-guide-heading"
      className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-7 w-full"
    >
      <div className="bg-white rounded-3xl border border-brand-border p-5 sm:p-8 shadow-xs space-y-6">
        <div className="max-w-2xl space-y-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-800 bg-brand-yellowPale px-2.5 py-1 rounded-full border border-brand-yellow/60">
            <Scale className="w-3.5 h-3.5" />
            <span>Sweetener Comparison</span>
          </span>
          <h2 id="jaggery-guide-heading" className="text-xl sm:text-2xl font-black text-brand-dark tracking-tight">
            Pure Desi Gud: A Traditional Alternative to Refined Sugar
          </h2>
          <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
            Desi jaggery has a long-standing place in Indian food traditions. Its characteristic flavour and mineral content distinguish it from refined sugar, but both are sources of sugar and should be consumed thoughtfully.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card A — Refined Sugar */}
          <article className="rounded-2xl border border-brand-border bg-brand-bg p-5 space-y-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-brand-muted">
                Highly Refined Sweetener
              </span>
              <h3 className="text-base font-black text-brand-dark mt-0.5">
                Refined Sugar
              </h3>
            </div>
            <ul className="space-y-2 text-xs text-brand-muted leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-muted shrink-0 mt-1.5" />
                <span>Refined sugar is primarily purified sucrose and provides calories with little or no meaningful vitamins or minerals.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-muted shrink-0 mt-1.5" />
                <span>Frequent excess intake of added sugars can contribute to excess calorie intake and increase metabolic health risks over time.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-muted shrink-0 mt-1.5" />
                <span>Offers a neutral sweet taste with no molasses character.</span>
              </li>
            </ul>
            <div className="p-3 rounded-xl bg-white border border-brand-border space-y-0.5">
              <p className="text-xs font-black text-brand-dark">Be Mindful of Added Sugar</p>
              <p className="text-[11px] text-brand-muted leading-relaxed">
                Pay attention to your overall sugar intake and choose a balanced, sustainable approach to everyday eating.
              </p>
            </div>
          </article>

          {/* Card B — Pure Desi Jaggery */}
          <article className="rounded-2xl border border-amber-300/80 bg-brand-yellowPale/45 p-5 space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-800">
                  Traditional Sweetener • Shuddh Desi Gud
                </span>
                <h3 className="text-base font-black text-brand-dark mt-0.5">
                  Pure Desi Jaggery
                </h3>
              </div>
              <ul className="space-y-2 text-xs text-brand-muted leading-relaxed">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-brand-green shrink-0 mt-0.5" />
                  <span>Prepared traditionally by concentrating sugarcane juice (or other source sap), keeping its deep caramel aroma and warm colour.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-brand-green shrink-0 mt-0.5" />
                  <span>Widely used in laddoos, chikki, winter kadhas, beverages, and the cultural Indian custom of a small piece after meals.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-brand-green shrink-0 mt-0.5" />
                  <span>May retain small amounts of naturally occurring minerals such as iron and potassium, varying by raw cane and batch.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-brand-green shrink-0 mt-0.5" />
                  <span>Still an energy-dense sugar source—those managing blood glucose should consult a clinician and regulate portions.</span>
                </li>
              </ul>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-amber-300/60">
              <p className="text-[11px] font-bold text-brand-dark">
                “Enjoy the familiar taste of desi jaggery in moderation, as part of a balanced diet.”
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('sweeteners');
                  setSearchQuery('');
                  scrollToElement('products-grid-section');
                }}
                className="px-3.5 py-2 bg-brand-green hover:bg-brand-greenDark text-white text-xs font-black rounded-xl transition-colors shrink-0"
              >
                Shop Gud, Khand &amp; Boora
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};

export const AboutFounderSection: React.FC = () => {
  return (
    <section
      id="about-us"
      aria-labelledby="about-us-heading"
      className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-7 w-full"
    >
      <div className="bg-brand-greenLight/55 rounded-3xl border border-brand-green/25 p-5 sm:p-8 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Leadership Identity Card */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-brand-border p-5 text-center space-y-3 shadow-xs">
            <div className="w-20 h-20 mx-auto rounded-2xl bg-brand-greenLight border border-brand-green/25 p-2 flex items-center justify-center">
              <img
                src="/brand/logo.png"
                alt="Gaon Ki Sugandh official brand emblem"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-brand-green bg-brand-greenLight px-2.5 py-0.5 rounded-full">
                Founder &amp; Leadership
              </span>
              <h3 className="text-lg font-black text-brand-dark mt-2">
                {LEADERSHIP_INFO.name}
              </h3>
              <p className="text-xs font-semibold text-brand-muted mt-0.5 leading-relaxed">
                {LEADERSHIP_INFO.role}
              </p>
            </div>
            <div className="pt-2 border-t border-brand-border text-[11px] font-bold text-brand-greenDark space-y-0.5">
              <p>{BRAND_SLOGANS.primaryHindi}</p>
              <p className="text-brand-muted font-medium">{BRAND_SLOGANS.mottoHindi}</p>
            </div>
          </div>

          {/* Story & Invitations */}
          <div className="lg:col-span-8 space-y-4">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-brand-green bg-white px-3 py-1 rounded-full border border-brand-green/30 inline-block">
                About Gaon Ki Sugandh
              </span>
              <h2 id="about-us-heading" className="text-xl sm:text-2xl font-black text-brand-dark mt-2 tracking-tight">
                {LEADERSHIP_INFO.heading}
              </h2>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm text-brand-dark/90 leading-relaxed">
              {LEADERSHIP_INFO.paragraphs.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-brand-green/25 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
              <p className="text-xs font-bold text-brand-dark leading-relaxed">
                {LEADERSHIP_INFO.storeInvitation} Visit us at {BRAND_CONTACT.address} to see and assess our grains, pulses, sweeteners, hing, and cooking oils in person before you buy.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => scrollToElement('contact-section')}
                className="px-5 py-2.5 bg-brand-green hover:bg-brand-greenDark text-white text-xs sm:text-sm font-black rounded-xl shadow-xs flex items-center gap-2 transition-colors"
              >
                <Store className="w-4 h-4" />
                <span>Visit Our Store</span>
              </button>

              <a
                href={getWhatsAppUrl(
                  'Hello Gaon Ki Sugandh, please share the latest product rate list.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 bg-white hover:bg-brand-yellowPale border border-brand-border text-brand-dark text-xs sm:text-sm font-black rounded-xl flex items-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-brand-green" />
                <span>Get the Latest Product Rate List</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const StoreContactSection: React.FC = () => {
  const { settings, showToast } = useStore();
  const displayAddress = settings.storeAddress || BRAND_CONTACT.address;
  const displayPhone = settings.contactNumber || BRAND_CONTACT.phoneDisplay;

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(`${BRAND_CONTACT.storeName}, ${displayAddress}`);
      showToast('Store address copied to clipboard', 'success');
    } catch {
      showToast(displayAddress, 'info');
    }
  };

  return (
    <section
      id="contact-section"
      aria-labelledby="contact-heading"
      className="max-w-7xl mx-auto px-3 sm:px-6 pt-2 pb-8 w-full"
    >
      <div className="bg-white rounded-3xl border border-brand-border p-5 sm:p-8 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <span className="text-[11px] font-black uppercase tracking-wider text-brand-green bg-brand-greenLight px-3 py-1 rounded-full border border-brand-green/25 inline-block">
              Store &amp; Home Delivery Enquiries
            </span>
            <h2 id="contact-heading" className="text-xl sm:text-2xl font-black text-brand-dark tracking-tight">
              Visit Gaon Ki Sugandh in Civil Lines, Prayagraj
            </h2>
            <p className="text-xs sm:text-sm text-brand-muted leading-relaxed">
              Reach out on WhatsApp or phone for product availability, bulk or household orders, delivery confirmation in your area, or the latest rate list.
            </p>

            <div className="p-4 rounded-2xl bg-brand-bg border border-brand-border flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
                  <p className="font-black text-brand-dark">{BRAND_CONTACT.storeName}</p>
                  <p className="text-brand-muted leading-relaxed mt-0.5">{displayAddress}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyAddress}
                className="px-2.5 py-1.5 bg-white hover:bg-brand-greenLight border border-brand-border rounded-lg text-[11px] font-bold text-brand-dark flex items-center gap-1 shrink-0 transition-colors"
                aria-label="Copy store address"
              >
                <Copy className="w-3.5 h-3.5 text-brand-green" />
                <span>Copy</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            <a
              href={BRAND_CONTACT.phoneHref}
              className="flex items-center justify-between p-4 rounded-2xl bg-brand-greenLight/60 hover:bg-brand-greenLight border border-brand-green/25 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-green text-white flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-brand-greenDark block">
                    Call Store / Orders
                  </span>
                  <span className="text-sm font-black text-brand-dark">{displayPhone}</span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-brand-green shrink-0" />
            </a>

            <a
              href={getWhatsAppUrl('Hello Gaon Ki Sugandh, I would like to place an order / ask about home delivery.')}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-4 rounded-2xl bg-brand-yellowPale/70 hover:bg-brand-yellowPale border border-brand-yellow/60 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-dark text-brand-yellow flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 block">
                    WhatsApp Order &amp; Home Delivery
                  </span>
                  <span className="text-sm font-black text-brand-dark">{displayPhone}</span>
                </div>
              </div>
              <ExternalLink className="w-4 h-4 text-brand-dark shrink-0" />
            </a>

            <a
              href={BRAND_CONTACT.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="sm:col-span-2 lg:col-span-1 flex items-center justify-between px-4 py-3 rounded-2xl bg-brand-bg hover:bg-gray-100 border border-brand-border text-xs font-black text-brand-dark transition-colors"
            >
              <span className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-brand-green" />
                <span>Open Store Address in Google Maps</span>
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-brand-muted" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
