import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { GuestOrderReceipt, StorePaymentSettings } from '../types/store';
import {
  buildUpiUri,
  buildWhatsAppProofMessage,
  buildWhatsAppProofUrl,
  formatINR,
} from '../lib/utils';
import { QrCodeDisplay } from './QrCodeDisplay';

interface PaymentOrderConfirmationModalProps {
  receipt: GuestOrderReceipt | null;
  settings: StorePaymentSettings;
  onClose: () => void;
  onMarkProofSent?: (orderId: string) => void;
}

export function PaymentOrderConfirmationModal({
  receipt,
  settings,
  onClose,
  onMarkProofSent,
}: PaymentOrderConfirmationModalProps) {
  const [copiedField, setCopiedField] = useState<'orderId' | 'upi' | 'message' | null>(null);

  if (!receipt) return null;

  const upiUri = buildUpiUri({
    upiId: settings.upiId,
    payeeName: settings.payeeName,
    amount: receipt.totalAmount,
    orderId: receipt.orderId,
  });

  const whatsappUrl = buildWhatsAppProofUrl({
    whatsappNumber: settings.whatsappNumber,
    storeName: settings.storeName,
    orderId: receipt.orderId,
    customerName: receipt.customerName,
    totalAmount: receipt.totalAmount,
  });

  const whatsappMessage = buildWhatsAppProofMessage({
    storeName: settings.storeName,
    orderId: receipt.orderId,
    customerName: receipt.customerName,
    totalAmount: receipt.totalAmount,
  });

  const handleCopy = async (text: string, field: 'orderId' | 'upi' | 'message') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard fallback not needed
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Payment instructions for order ${receipt.orderId}`}
    >
      <div className="bg-white border border-black/10 max-w-2xl w-full max-h-[94vh] overflow-y-auto">
        {/* Top Confirmation Bar */}
        <div className="px-6 py-5 bg-[#0F5132] text-white flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-white/80">
              <ShieldCheck className="w-4 h-4" />
              <span>Prepaid Order Placed · Awaiting UPI Payment</span>
            </div>
            <h2 className="font-[var(--font-display)] text-2xl font-semibold">
              Complete Your Payment
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close payment window"
            onClick={onClose}
            className="p-2 text-white/80 hover:text-white border border-white/20 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Order ID & Total Payable Banner */}
          <div className="bg-[#F7F7F5] border border-black/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="block text-xs text-[#66645E]">Your Order ID</span>
              <div className="flex items-center gap-2.5">
                <span className="font-[var(--font-mono)] text-base sm:text-lg font-semibold text-[#141413] tracking-tight">
                  {receipt.orderId}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(receipt.orderId, 'orderId')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-black/15 hover:border-black/40 text-[#141413] cursor-pointer"
                >
                  {copiedField === 'orderId' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy ID</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="sm:text-right">
              <span className="block text-xs text-[#66645E]">Prepaid Amount</span>
              <span className="text-2xl font-bold text-[#141413] tabular-nums">
                {formatINR(receipt.totalAmount)}
              </span>
            </div>
          </div>

          {/* QR Code & UPI ID Section */}
          <div className="border border-black/10 p-6 text-center space-y-5">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#141413]">
                Scan QR Code to Pay via GPay, PhonePe, Paytm or any UPI App
              </h3>
              <p className="text-xs text-[#66645E]">
                Payee: <span className="font-medium text-[#141413]">{settings.payeeName}</span>
              </p>
            </div>

            <QrCodeDisplay
              settings={settings}
              amount={receipt.totalAmount}
              orderId={receipt.orderId}
            />

            {/* UPI ID Display + Copy + Deep Link */}
            <div className="max-w-md mx-auto space-y-3">
              <div className="bg-[#F7F7F5] border border-black/10 px-4 py-3 flex items-center justify-between gap-3">
                <div className="text-left min-w-0">
                  <span className="block text-[11px] text-[#66645E]">UPI ID</span>
                  <span className="block font-[var(--font-mono)] text-sm font-semibold text-[#141413] truncate">
                    {settings.upiId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(settings.upiId, 'upi')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-black/15 hover:border-black/40 text-[#141413] shrink-0 cursor-pointer"
                >
                  {copiedField === 'upi' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy UPI</span>
                    </>
                  )}
                </button>
              </div>

              <a
                href={upiUri}
                className="w-full py-2.5 px-4 border border-black/20 text-xs font-medium text-[#141413] hover:bg-[#F7F7F5] transition-colors inline-flex items-center justify-center gap-2"
              >
                <Smartphone className="w-4 h-4" />
                <span>Open UPI App Directly (Mobile)</span>
              </a>
            </div>

            {settings.paymentNote && (
              <p className="text-xs text-[#52504B] max-w-md mx-auto leading-relaxed">
                {settings.paymentNote}
              </p>
            )}
          </div>

          {/* WhatsApp Payment Proof Link directly below QR & UPI */}
          <div className="bg-[#F7F7F5] border border-black/10 p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#141413]">
                Step 2: Send Payment Proof on WhatsApp
              </h3>
              <p className="text-xs text-[#52504B] leading-relaxed">
                After completing payment, click the WhatsApp link below to send your payment
                screenshot along with Order ID{' '}
                <span className="font-[var(--font-mono)] font-semibold text-[#141413]">
                  {receipt.orderId}
                </span>
                .
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onMarkProofSent?.(receipt.orderId)}
                className="flex-1 py-3.5 px-5 bg-[#128C7E] hover:bg-[#0E7065] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send Payment Proof on WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>

              <button
                type="button"
                onClick={() => handleCopy(whatsappMessage, 'message')}
                className="py-3.5 px-4 bg-white border border-black/15 hover:border-black/40 text-xs font-medium text-[#141413] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedField === 'message' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#0F5132]" />
                    <span>Message Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Order Details</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Order Items & Shipping Summary */}
          <div className="border-t border-black/10 pt-4 text-xs text-[#52504B] space-y-2">
            <div className="flex justify-between">
              <span>Recipient</span>
              <span className="font-medium text-[#141413]">
                {receipt.customerName} ({receipt.customerPhone})
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span>Delivery To</span>
              <span className="text-right text-[#141413]">
                {receipt.shippingAddress}
                {receipt.landmark ? ` (Landmark: ${receipt.landmark})` : ''}, {receipt.city} —{' '}
                {receipt.pinCode}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span>Items</span>
              <span className="text-right text-[#141413]">
                {receipt.items
                  .map((i) => `${i.title}${i.variant ? ` (${i.variant})` : ''} × ${i.quantity}`)
                  .join(', ')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
