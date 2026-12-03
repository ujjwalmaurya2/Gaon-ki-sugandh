import React from 'react';
import { ShoppingBag, Sparkles } from 'lucide-react';

/**
 * Dispatch a global Blinkit-style section loading bar/toast whenever
 * the user jumps to another section, category, or view.
 */
export function triggerSectionTransition(label = 'Loading section...') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('gks:section-transition', { detail: { label } }));
}

/**
 * Full Blinkit-style shimmering skeleton store view shown while the live catalogue loads.
 */
export const BlinkitStoreSkeleton: React.FC = () => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Gaon Ki Sugandh products"
      className="max-w-7xl mx-auto px-3 sm:px-6 py-4 space-y-5 w-full"
    >
      {/* Top Blinkit Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 z-[55] bg-brand-yellow/25 overflow-hidden">
        <div className="h-full w-full bg-gradient-to-r from-brand-green via-brand-yellow to-brand-green blinkit-progress-sweep" />
      </div>

      {/* Category Pills Skeleton */}
      <div className="flex gap-2.5 overflow-hidden py-1">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="w-[72px] sm:w-28 shrink-0 rounded-2xl border border-brand-border bg-white p-2.5 flex flex-col items-center gap-2"
          >
            <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-full blinkit-shimmer" />
            <div className="w-14 h-2.5 rounded-full blinkit-shimmer" />
            <div className="w-10 h-2 rounded-full blinkit-shimmer" />
          </div>
        ))}
      </div>

      {/* Featured Banner Skeleton */}
      <div className="rounded-3xl border border-brand-border bg-white p-5 flex items-center justify-between gap-4">
        <div className="space-y-2.5 flex-1 max-w-md">
          <div className="w-24 h-5 rounded-full blinkit-shimmer" />
          <div className="w-3/4 h-6 rounded-lg blinkit-shimmer" />
          <div className="w-1/2 h-4 rounded-lg blinkit-shimmer" />
          <div className="flex gap-2 pt-2">
            <div className="w-28 h-9 rounded-xl blinkit-shimmer" />
            <div className="w-20 h-9 rounded-xl blinkit-shimmer" />
          </div>
        </div>
        <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl blinkit-shimmer shrink-0" />
      </div>

      {/* Status Pill */}
      <div className="flex items-center justify-center py-1">
        <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-brand-yellow text-brand-dark shadow-sm border border-amber-300 text-xs font-black">
          <span className="w-6 h-6 rounded-full bg-brand-green text-white flex items-center justify-center blinkit-bounce-bag">
            <ShoppingBag className="w-3.5 h-3.5" />
          </span>
          <span>Packing fresh village staples...</span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-green blinkit-dot-1" />
            <span className="w-1.5 h-1.5 rounded-full bg-brand-green blinkit-dot-2" />
            <span className="w-1.5 h-1.5 rounded-full bg-brand-green blinkit-dot-3" />
          </span>
        </div>
      </div>

      {/* Product Cards Shimmer Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-4">
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-brand-border bg-white p-3 space-y-2.5"
          >
            <div className="aspect-square w-full rounded-xl blinkit-shimmer" />
            <div className="w-16 h-3 rounded-full blinkit-shimmer" />
            <div className="w-4/5 h-3.5 rounded-md blinkit-shimmer" />
            <div className="w-2/3 h-3 rounded-md blinkit-shimmer" />
            <div className="flex items-center justify-between pt-1">
              <div className="w-12 h-4 rounded-md blinkit-shimmer" />
              <div className="w-14 h-7 rounded-lg blinkit-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface BlinkitProductGridSkeletonProps {
  count?: number;
}

/**
 * Compact Blinkit-style shimmer card wave shown briefly when switching categories or filters.
 */
export const BlinkitProductGridSkeleton: React.FC<BlinkitProductGridSkeletonProps> = ({ count = 6 }) => (
  <div
    aria-label="Updating product list"
    className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-4"
  >
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="rounded-2xl border border-brand-border bg-white p-3 space-y-2.5 shadow-2xs"
      >
        <div className="aspect-square w-full rounded-xl blinkit-shimmer" />
        <div className="w-14 h-3 rounded-full blinkit-shimmer" />
        <div className="w-5/6 h-3.5 rounded-md blinkit-shimmer" />
        <div className="w-1/2 h-3 rounded-md blinkit-shimmer" />
        <div className="flex items-center justify-between pt-1">
          <div className="w-11 h-4 rounded-md blinkit-shimmer" />
          <div className="w-14 h-7 rounded-lg blinkit-shimmer" />
        </div>
      </div>
    ))}
  </div>
);

interface SectionTransitionOverlayProps {
  active: boolean;
  label: string;
}

/**
 * Top progress sweep bar + Blinkit yellow-green bouncing loader pill shown whenever
 * the user switches sections, categories, or Store <-> Admin views.
 * Non-blocking (pointer-events-none) so clicks never stall.
 */
export const SectionTransitionBar: React.FC<SectionTransitionOverlayProps> = ({ active, label }) => {
  if (!active) return null;

  return (
    <div aria-live="polite" className="pointer-events-none">
      {/* Top 3.5px Blinkit Yellow/Green Progress Sweep */}
      <div className="fixed top-0 left-0 right-0 h-[3.5px] z-[70] bg-brand-yellow/30 overflow-hidden">
        <div className="h-full w-full bg-gradient-to-r from-brand-green via-brand-yellow to-brand-greenDark blinkit-progress-sweep" />
      </div>

      {/* Centered Floating Blinkit-style Transition Pill */}
      <div className="fixed top-20 sm:top-24 inset-x-0 z-[65] flex justify-center px-3">
        <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-brand-dark/95 text-white shadow-xl border border-brand-yellow/60 backdrop-blur-sm animate-fade-in max-w-full">
          <span className="w-6 h-6 rounded-full bg-brand-yellow text-brand-dark flex items-center justify-center blinkit-bounce-bag shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-brand-greenDark" />
          </span>
          <span className="text-[11px] sm:text-xs font-black tracking-tight text-brand-yellow truncate">
            {label}
          </span>
          <span className="flex items-center gap-1 pr-0.5 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-yellow blinkit-dot-1" />
            <span className="w-1.5 h-1.5 rounded-full bg-brand-yellow blinkit-dot-2" />
            <span className="w-1.5 h-1.5 rounded-full bg-brand-yellow blinkit-dot-3" />
          </span>
        </div>
      </div>
    </div>
  );
};
