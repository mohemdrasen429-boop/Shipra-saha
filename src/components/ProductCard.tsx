import { useState } from 'react';
import { Package } from 'lucide-react';
import { Product } from '../types/store';
import { formatINR } from '../lib/utils';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({ product, onSelect, onQuickAdd }: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const sizes = product.sizes?.length ? product.sizes : product.variants || [];
  const colors = product.colors || [];

  return (
    <article className="group bg-white border border-black/10 flex flex-col transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFECE6] cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-[#0F5132]"
      >
        {!imgFailed && product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#EFECE6] text-[#66645E] gap-2">
            <Package className="w-8 h-8 opacity-60" />
            <span className="text-xs font-medium">{product.title}</span>
          </div>
        )}
      </button>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-1.5">
          {/* Clean unboxed metadata with typographic separator */}
          <div className="flex items-center gap-2 text-xs text-[#66645E]">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span>{product.inStock && product.stock > 0 ? 'In Stock' : 'Sold Out'}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="block text-left font-semibold text-base text-[#141413] leading-snug hover:text-[#0F5132] transition-colors cursor-pointer"
          >
            {product.title}
          </button>

          {(sizes.length > 0 || colors.length > 0) && (
            <p className="text-xs text-[#66645E] truncate">
              {[
                sizes.length > 0 ? `Sizes: ${sizes.join(', ')}` : '',
                colors.length > 0 ? `Colors: ${colors.join(', ')}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-black/5">
          <div className="flex items-baseline gap-2">
            <span className="text-[15px] font-semibold text-[#141413] tabular-nums">
              {formatINR(product.price)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-xs text-[#8C8982] line-through tabular-nums">
                {formatINR(product.originalPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!product.inStock || product.stock <= 0}
            onClick={() => onQuickAdd(product)}
            className="px-4 py-2 text-xs font-medium bg-[#141413] text-white hover:bg-[#0F5132] disabled:bg-black/15 disabled:text-black/40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {product.inStock && product.stock > 0 ? 'Add to Bag' : 'Sold Out'}
          </button>
        </div>
      </div>
    </article>
  );
}
