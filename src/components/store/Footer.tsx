import React from 'react';
import { useStore } from '../../context/StoreContext';
import { CATEGORIES } from '../../data/mockData';
import { BRAND_CONTACT, BRAND_SLOGANS, getWhatsAppUrl } from '../../data/brandInfo';
import { triggerSectionTransition } from '../common/BlinkitLoaders';
import { Phone, Mail, MapPin, ShieldCheck, MessageCircle, ExternalLink } from 'lucide-react';

function scrollToSection(id: string, label?: string) {
  if (label) triggerSectionTransition(label);
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export const Footer: React.FC = () => {
  const { settings, setActiveView, setSelectedCategory, setSearchQuery } = useStore();
  const displayPhone = settings.contactNumber || BRAND_CONTACT.phoneDisplay;
  const displayAddress = settings.storeAddress || BRAND_CONTACT.address;

  return (
    <footer className="bg-white border-t border-brand-border pt-10 pb-20 sm:pb-12 text-brand-dark">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-brand-border">
          {/* Brand Info */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/brand/logo.png"
                alt="Gaon Ki Sugandh"
                className="w-9 h-9 object-contain shrink-0"
              />
              <span className="text-xl font-black text-brand-green">Gaon Ki Sugandh</span>
            </div>
            <p className="text-xs font-bold text-brand-dark leading-relaxed">
              {BRAND_SLOGANS.primaryHindi} — {BRAND_SLOGANS.primaryEnglish}
            </p>
            <p className="text-xs text-brand-muted leading-relaxed">
              {BRAND_SLOGANS.mottoHindi} ({BRAND_SLOGANS.mottoEnglish}). Everyday Indian pantry staples from Civil Lines, Prayagraj.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setActiveView('admin')}
                className="text-[11px] font-bold text-brand-green hover:underline flex items-center gap-1"
              >
                Staff login
              </button>
            </div>
          </div>

          {/* Quick Categories */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-brand-dark mb-3">
              Categories
            </h3>
            <ul className="space-y-2 text-xs text-brand-muted">
              {CATEGORIES.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory(c.id);
                      setSearchQuery('');
                      scrollToSection('products-grid-section');
                    }}
                    className="hover:text-brand-green transition-colors text-left"
                  >
                    {c.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Learn & Story */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-brand-dark mb-3">
              Learn &amp; Story
            </h3>
            <ul className="space-y-2 text-xs text-brand-muted">
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('core-categories-guide')}
                  className="hover:text-brand-green transition-colors text-left"
                >
                  9 Core Brochure Categories
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('oils-guide')}
                  className="hover:text-brand-green transition-colors text-left"
                >
                  Why Choose Cold-Pressed Oil?
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('jaggery-guide')}
                  className="hover:text-brand-green transition-colors text-left"
                >
                  Desi Gud vs. Refined Sugar
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('about-us')}
                  className="hover:text-brand-green transition-colors text-left"
                >
                  About Us &amp; Leadership
                </button>
              </li>
              <li>
                <a
                  href={getWhatsAppUrl('Hello Gaon Ki Sugandh, please share the latest product rate list.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-brand-green transition-colors inline-flex items-center gap-1 font-bold text-brand-dark"
                >
                  <span>Request Rate List on WhatsApp</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
            </ul>
          </div>

          {/* Store & Contact Details */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-brand-dark mb-3">
              Store &amp; Contact Details
            </h3>
            <ul className="space-y-2.5 text-xs text-brand-muted">
              <li>
                <a
                  href={BRAND_CONTACT.phoneHref}
                  className="flex items-center gap-2 hover:text-brand-green transition-colors font-semibold text-brand-dark"
                >
                  <Phone className="w-3.5 h-3.5 text-brand-green shrink-0" />
                  <span>{displayPhone}</span>
                </a>
              </li>
              <li>
                <a
                  href={getWhatsAppUrl('Hello Gaon Ki Sugandh, I want to place a home-delivery or WhatsApp order.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-brand-green transition-colors font-semibold text-brand-dark"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-brand-green shrink-0" />
                  <span>WhatsApp Orders &amp; Delivery</span>
                </a>
              </li>
              {settings.supportEmail && (
                <li>
                  <a
                    href={`mailto:${settings.supportEmail}`}
                    className="flex items-center gap-2 hover:text-brand-green transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-brand-green shrink-0" />
                    <span>{settings.supportEmail}</span>
                  </a>
                </li>
              )}
              <li>
                <a
                  href={BRAND_CONTACT.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-2 hover:text-brand-green transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5 text-brand-green shrink-0 mt-0.5" />
                  <span className="leading-snug">{displayAddress}</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-[11px] text-brand-muted gap-2 text-center sm:text-left">
          <p>© 2026 Gaon Ki Sugandh • 7/7, Lohia Marg, Civil Lines, Prayagraj.</p>
          <div className="flex items-center gap-2 bg-brand-yellowPale px-3 py-1 rounded-full border border-brand-yellow/50 text-[10px] text-brand-dark font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-green" />
            <span>Secure online payments by Razorpay</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
