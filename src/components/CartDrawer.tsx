import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { CartItem } from '../types/store';
import { formatINR } from '../lib/utils';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (productId: string, variant: string | undefined, delta: number) => void;
  onRemoveItem: (productId: string, variant: string | undefined) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
      <div
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-black/10"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
      >
        <div className="px-6 py-5 border-b border-black/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#141413]" />
            <h2 className="font-[var(--font-display)] text-xl font-semibold text-[#141413]">
              Your Bag
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close bag"
            onClick={onClose}
            className="p-2 text-[#52504B] hover:text-[#141413] border border-black/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 mx-auto text-[#8C8982]" />
              <p className="text-sm font-medium text-[#141413]">Your bag is empty</p>
              <p className="text-xs text-[#66645E]">
                Select any item from the BICHITRA collection to place a prepaid guest order.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.productId}-${item.variant ?? 'default'}`}
                className="flex gap-4 pb-4 border-b border-black/10"
              >
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.visibility = 'hidden';
                  }}
                  className="w-20 h-20 object-cover bg-[#EFECE6] shrink-0"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#141413] leading-snug">
                        {item.title}
                      </h3>
                      {item.variant && (
                        <p className="text-xs text-[#66645E] mt-0.5">Option: {item.variant}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${item.title}`}
                      onClick={() => onRemoveItem(item.productId, item.variant)}
                      className="text-[#8C8982] hover:text-rose-700 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-black/15">
                      <button
                        type="button"
                        aria-label="Decrease item quantity"
                        onClick={() => onUpdateQty(item.productId, item.variant, -1)}
                        className="p-1.5 hover:bg-[#F7F7F5] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase item quantity"
                        onClick={() => onUpdateQty(item.productId, item.variant, 1)}
                        className="p-1.5 hover:bg-[#F7F7F5] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-[#141413] tabular-nums">
                      {formatINR(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-black/10 bg-[#F7F7F5] space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#52504B]">Shipping</span>
                <span className="font-medium text-[#0F5132]">Free Prepaid Delivery</span>
              </div>
              <div className="flex items-center justify-between text-base font-semibold text-[#141413]">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(subtotal)}</span>
              </div>
              <p className="text-xs text-[#66645E]">
                Prepaid UPI / QR only · Order directly without logging in.
              </p>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="w-full py-3.5 px-5 bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] transition-colors cursor-pointer"
            >
              Proceed to Prepaid Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
