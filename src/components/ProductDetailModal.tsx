import { useState } from 'react';
import { Minus, Package, Plus, ShieldCheck, X } from 'lucide-react';
import { Product } from '../types/store';
import { formatINR } from '../lib/utils';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToBag: (product: Product, quantity: number, variant?: string) => void;
  onBuyNow: (product: Product, quantity: number, variant?: string) => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onAddToBag,
  onBuyNow,
}: ProductDetailModalProps) {
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [imgFailed, setImgFailed] = useState(false);

  if (!product) return null;

  const sizes = product.sizes?.length ? product.sizes : product.variants ?? [];
  const colors = product.colors ?? [];

  const activeSize = selectedSize && sizes.includes(selectedSize) ? selectedSize : sizes[0];
  const activeColor =
    selectedColor && colors.includes(selectedColor) ? selectedColor : colors[0];

  const combinedVariant = [
    activeSize ? `Size: ${activeSize}` : '',
    activeColor ? `Color: ${activeColor}` : '',
  ]
    .filter(Boolean)
    .join(' · ') || undefined;

  const available = product.inStock && product.stock > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={product.title}
    >
      <div className="bg-white border border-black/10 max-w-4xl w-full max-h-[92vh] overflow-y-auto grid grid-cols-1 md:grid-cols-2">
        {/* Left: Product Visual */}
        <div className="bg-[#EFECE6] relative min-h-[280px] md:min-h-[440px]">
          {!imgFailed && product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-[#66645E] gap-2">
              <Package className="w-10 h-10 opacity-60" />
              <span className="text-sm">{product.title}</span>
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#66645E]">
                  <span>{product.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {available ? `${product.stock} units available` : 'Currently Sold Out'}
                  </span>
                </div>
                <h2 className="font-[var(--font-display)] text-2xl font-semibold text-[#141413]">
                  {product.title}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Close product details"
                onClick={onClose}
                className="p-2 text-[#52504B] hover:text-[#141413] border border-black/10 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-semibold text-[#141413] tabular-nums">
                {formatINR(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-sm text-[#8C8982] line-through tabular-nums">
                  {formatINR(product.originalPrice)}
                </span>
              )}
              <span className="text-xs text-[#66645E]">Inclusive of all taxes</span>
            </div>

            <p className="text-sm text-[#52504B] leading-relaxed">{product.description}</p>

            {sizes.length > 0 && (
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#52504B]">
                  Select Size
                </span>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((size) => {
                    const isSelected = activeSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`px-3.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-white text-[#141413] border-black/15 hover:border-black/40'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {colors.length > 0 && (
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#52504B]">
                  Select Color
                </span>
                <div className="flex flex-wrap gap-2">
                  {colors.map((color) => {
                    const isSelected = activeColor === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setSelectedColor(color)}
                        className={`px-3.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-[#0F5132] text-white border-[#0F5132]'
                            : 'bg-white text-[#141413] border-black/15 hover:border-black/40'
                        }`}
                      >
                        {color}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#52504B]">Quantity</span>
              <div className="inline-flex items-center border border-black/15">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-[#141413] hover:bg-[#F7F7F5] cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-medium tabular-nums">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                  className="p-2.5 text-[#141413] hover:bg-[#F7F7F5] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-black/10">
            <div className="flex items-center gap-2 text-xs text-[#0F5132]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Prepaid UPI &amp; QR checkout · No account or login needed</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!available}
                onClick={() => {
                  onAddToBag(product, quantity, combinedVariant);
                  onClose();
                }}
                className="px-4 py-3 border border-[#141413] text-[#141413] text-sm font-medium hover:bg-[#F7F7F5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Add to Bag
              </button>
              <button
                type="button"
                disabled={!available}
                onClick={() => {
                  onBuyNow(product, quantity, combinedVariant);
                  onClose();
                }}
                className="px-4 py-3 bg-[#0F5132] text-white text-sm font-medium hover:bg-[#0B3D26] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Order Now (Prepaid)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
