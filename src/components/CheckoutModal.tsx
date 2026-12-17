import { useEffect, useState, FormEvent } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatINR, generateOrderId } from '../lib/utils';
import {
  CartItem,
  CustomerProfile,
  GuestOrderReceipt,
  VALIDATION_LIMITS,
} from '../types/store';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  customerProfile: CustomerProfile | null;
  onClose: () => void;
  onOrderCreated: (receipt: GuestOrderReceipt) => void;
}

export function CheckoutModal({
  open,
  items,
  customerProfile,
  onClose,
  onOrderCreated,
}: CheckoutModalProps) {
  const [customerName, setCustomerName] = useState(customerProfile?.name || '');
  const [customerPhone, setCustomerPhone] = useState(
    customerProfile?.mobileNumber || ''
  );
  const [shippingAddress, setShippingAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open && customerProfile) {
      if (!customerName.trim()) setCustomerName(customerProfile.name);
      if (!customerPhone.trim()) setCustomerPhone(customerProfile.mobileNumber);
    }
  }, [open, customerProfile]);

  if (!open) return null;

  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const validateForm = (): string | null => {
    if (items.length === 0 || items.length > VALIDATION_LIMITS.MAX_ORDER_ITEMS) {
      return 'Your bag must contain between 1 and 30 items.';
    }
    const trimmedName = customerName.trim();
    if (
      trimmedName.length < VALIDATION_LIMITS.CUSTOMER_NAME_MIN ||
      trimmedName.length > VALIDATION_LIMITS.CUSTOMER_NAME_MAX
    ) {
      return 'Please enter your full name (2–100 characters).';
    }
    const trimmedPhone = customerPhone.trim();
    if (
      trimmedPhone.length < VALIDATION_LIMITS.PHONE_MIN ||
      trimmedPhone.length > VALIDATION_LIMITS.PHONE_MAX ||
      !VALIDATION_LIMITS.PHONE_REGEX.test(trimmedPhone)
    ) {
      return 'Please enter a valid mobile number (7–20 digits).';
    }
    const trimmedAddress = shippingAddress.trim();
    if (
      trimmedAddress.length < VALIDATION_LIMITS.ADDRESS_MIN ||
      trimmedAddress.length > VALIDATION_LIMITS.ADDRESS_MAX
    ) {
      return 'Please enter your complete delivery address.';
    }
    const trimmedLandmark = landmark.trim();
    if (
      trimmedLandmark.length < VALIDATION_LIMITS.LANDMARK_MIN ||
      trimmedLandmark.length > VALIDATION_LIMITS.LANDMARK_MAX
    ) {
      return 'Please enter a nearby landmark for delivery.';
    }
    const trimmedCity = city.trim();
    if (
      trimmedCity.length < VALIDATION_LIMITS.CITY_MIN ||
      trimmedCity.length > VALIDATION_LIMITS.CITY_MAX
    ) {
      return 'Please enter your city.';
    }
    const trimmedPin = pinCode.trim();
    if (
      trimmedPin.length < VALIDATION_LIMITS.PIN_MIN ||
      trimmedPin.length > VALIDATION_LIMITS.PIN_MAX
    ) {
      return 'Please enter a valid PIN / Postal code.';
    }
    if (notes.trim().length > VALIDATION_LIMITS.NOTES_MAX) {
      return 'Delivery notes must be under 300 characters.';
    }
    return null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);
    const orderId = generateOrderId();

    const sanitizedItems = items.slice(0, VALIDATION_LIMITS.MAX_ORDER_ITEMS).map((item) => ({
      productId: item.productId.slice(0, 128),
      title: item.title.slice(0, VALIDATION_LIMITS.TITLE_MAX),
      price: Math.max(1, Number(item.price) || 0),
      quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
      ...(item.variant ? { variant: item.variant.slice(0, 40) } : {}),
    }));

    const sanitizedTotalAmount = sanitizedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    if (sanitizedTotalAmount <= 0 || sanitizedTotalAmount > 10000000) {
      setErrorMessage('Order total must be between ₹1 and ₹1,00,00,000.');
      setSubmitting(false);
      return;
    }

    const trimmedLandmark = landmark.trim().slice(0, VALIDATION_LIMITS.LANDMARK_MAX);

    const orderPayload: Record<string, unknown> = {
      orderId,
      customerName: customerName.trim().slice(0, VALIDATION_LIMITS.CUSTOMER_NAME_MAX),
      customerPhone: customerPhone.trim().slice(0, VALIDATION_LIMITS.PHONE_MAX),
      shippingAddress: shippingAddress.trim().slice(0, VALIDATION_LIMITS.ADDRESS_MAX),
      landmark: trimmedLandmark,
      city: city.trim().slice(0, VALIDATION_LIMITS.CITY_MAX),
      pinCode: pinCode.trim().slice(0, VALIDATION_LIMITS.PIN_MAX),
      items: sanitizedItems,
      totalAmount: sanitizedTotalAmount,
      paymentMethod: 'prepaid_upi_qr',
      status: 'awaiting_payment',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (notes.trim().length > 0) {
      orderPayload.notes = notes.trim().slice(0, VALIDATION_LIMITS.NOTES_MAX);
    }

    const statusPayload = {
      orderId,
      status: 'awaiting_payment',
      totalAmount: sanitizedTotalAmount,
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', orderId), orderPayload);
      batch.set(doc(db, 'orderStatuses', orderId), statusPayload);
      await batch.commit();

      const receipt: GuestOrderReceipt = {
        orderId,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        landmark: trimmedLandmark,
        city: city.trim(),
        pinCode: pinCode.trim(),
        items: sanitizedItems,
        totalAmount: sanitizedTotalAmount,
        createdAtIso: new Date().toISOString(),
      };

      onOrderCreated(receipt);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      } catch (wrapped) {
        setErrorMessage(
          wrapped instanceof Error
            ? 'Could not place your order right now. Please check your details and try again.'
            : 'Order submission failed.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Prepaid Order Checkout"
    >
      <div className="bg-white border border-black/10 max-w-3xl w-full max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-5 border-b border-black/10 flex items-center justify-between">
          <div>
            <p className="text-xs text-[#0F5132] font-medium">
              Prepaid Checkout · No Login Required
            </p>
            <h2 className="font-[var(--font-display)] text-2xl font-semibold text-[#141413]">
              Shipping &amp; Prepaid Order
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close checkout"
            onClick={onClose}
            className="p-2 text-[#52504B] hover:text-[#141413] border border-black/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-7 space-y-4">
            <div className="p-3.5 bg-[#F7F7F5] border border-black/10 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#0F5132] shrink-0 mt-0.5" />
              <div className="text-xs text-[#52504B] leading-relaxed">
                <strong className="text-[#141413]">Prepaid Orders Only:</strong> Cash on Delivery is
                not available. Fill in your name, mobile number, address with landmark, and PIN
                code to generate your Order ID and payment QR.
              </div>
            </div>

            {errorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {errorMessage}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="checkout-name" className="block text-xs font-medium text-[#141413]">
                Name *
              </label>
              <input
                id="checkout-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Ananya Sen"
                className="w-full px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="checkout-phone" className="block text-xs font-medium text-[#141413]">
                Mobile Number *
              </label>
              <input
                id="checkout-phone"
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="w-full px-3.5 py-2.5 text-sm font-[var(--font-mono)] border border-black/15 focus:outline-none focus:border-[#0F5132]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="checkout-address" className="block text-xs font-medium text-[#141413]">
                Full Delivery Address *
              </label>
              <textarea
                id="checkout-address"
                required
                rows={2}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="House / Flat no., Building, Street / Locality"
                className="w-full px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="checkout-landmark" className="block text-xs font-medium text-[#141413]">
                Landmark *
              </label>
              <input
                id="checkout-landmark"
                type="text"
                required
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g. Near City Mall / Opposite Railway Station"
                className="w-full px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="checkout-city" className="block text-xs font-medium text-[#141413]">
                  City *
                </label>
                <input
                  id="checkout-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Kolkata"
                  className="w-full px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="checkout-pin" className="block text-xs font-medium text-[#141413]">
                  PIN Code *
                </label>
                <input
                  id="checkout-pin"
                  type="text"
                  required
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="700001"
                  className="w-full px-3.5 py-2.5 text-sm font-[var(--font-mono)] border border-black/15 focus:outline-none focus:border-[#0F5132] tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="checkout-notes" className="block text-xs font-medium text-[#141413]">
                Delivery Note (Optional)
              </label>
              <input
                id="checkout-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred delivery window or instructions"
                className="w-full px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
              />
            </div>
          </div>

          <div className="md:col-span-5 bg-[#F7F7F5] border border-black/10 p-5 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-[#141413] border-b border-black/10 pb-3">
                Order Summary ({items.reduce((s, i) => s + i.quantity, 0)} items)
              </h3>

              <div className="space-y-3 max-h-52 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div
                    key={`${item.productId}-${item.variant ?? 'def'}`}
                    className="flex items-start justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#141413]">{item.title}</p>
                      <p className="text-[#66645E]">
                        Qty {item.quantity}
                        {item.variant ? ` · ${item.variant}` : ''}
                      </p>
                    </div>
                    <span className="font-medium text-[#141413] tabular-nums shrink-0">
                      {formatINR(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4 border-t border-black/10 pt-4">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-[#52504B]">
                  <span>Payment Mode</span>
                  <span className="font-medium text-[#141413]">Prepaid (UPI / QR)</span>
                </div>
                <div className="flex justify-between text-base font-semibold text-[#141413]">
                  <span>Total Payable</span>
                  <span className="tabular-nums">{formatINR(totalAmount)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-4 bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>{submitting ? 'Creating Order...' : 'Place Order & Show QR Code'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
