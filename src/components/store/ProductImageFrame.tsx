import React, { useState } from 'react';
import { Product } from '../../types';
import { CATEGORIES } from '../../data/mockData';

interface ProductImageFrameProps {
  product: Product;
  className?: string;
  compact?: boolean;
}

function ProductPhoto({ product, className, onError }: { product: Product; className: string; onError: () => void }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className="relative w-full h-full flex items-center justify-center" aria-busy={!loaded}>
      {!loaded && <span aria-hidden="true" className="absolute inset-0 rounded-xl bg-[#F4EFE4]" />}
      <img src={product.image} alt={product.name} loading="lazy" decoding="async"
        onLoad={() => setLoaded(true)} onError={onError}
        style={{ opacity: loaded ? 1 : 0 }} className={className} />
    </span>
  );
}

/**
 * Renders either the product's generated/uploaded image or, for items whose
 * Gemini image generation is still pending, a clean Gaon Ki Sugandh branded
 * visual using the official brand logo asset (never showing broken URLs or old catalog images).
 */
export const ProductImageFrame: React.FC<ProductImageFrameProps> = ({
  product,
  className = 'w-full h-full object-contain',
  compact = false,
}) => {
  const [failedSource, setFailedSource] = useState<string | null>(null);

  const isPendingPlaceholder =
    !product.image ||
    product.image.endsWith('placeholder.svg') ||
    failedSource === product.image;

  if (!isPendingPlaceholder) {
    return (
      <ProductPhoto key={product.image} product={product} className={className}
        onError={() => setFailedSource(product.image)} />
    );
  }

  const catName = CATEGORIES.find((c) => c.id === product.category)?.name ?? product.category;

  return (
    <div
      className="w-full h-full rounded-xl bg-gradient-to-b from-[#FAF6EE] via-[#F4EFE4] to-[#EBE3D2] border border-[#D8CEBA] flex flex-col items-center justify-center p-2 text-center select-none relative overflow-hidden"
      role="img"
      aria-label={`${product.name} — branded package image awaiting photo generation`}
    >
      <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-xl overflow-hidden shadow-xs border border-brand-green/30 bg-white shrink-0">
        <img
          src="/brand/logo.jpg"
          alt="Gaon Ki Sugandh"
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
      {!compact && (
        <div className="mt-2 px-1 w-full">
          <span className="text-[10px] sm:text-xs font-black text-brand-dark line-clamp-1 leading-tight">
            {product.name}
          </span>
          <span className="mt-0.5 inline-block text-[8.5px] sm:text-[9px] font-bold uppercase tracking-wider text-brand-green bg-white/85 px-1.5 py-0.5 rounded border border-brand-green/20">
            {catName}
          </span>
        </div>
      )}
    </div>
  );
};
