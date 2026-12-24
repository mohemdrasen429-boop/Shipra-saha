import { useState, FormEvent } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowRight, QrCode, Search } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatINR, getStatusLabel } from '../lib/utils';
import {
  GuestOrderReceipt,
  OrderStatusRecord,
  VALIDATION_LIMITS,
} from '../types/store';

interface TrackOrderViewProps {
  recentOrders: GuestOrderReceipt[];
  onOpenPaymentModal: (receipt: GuestOrderReceipt) => void;
}

export function TrackOrderView({
  recentOrders,
  onOpenPaymentModal,
}: TrackOrderViewProps) {
  const [lookupId, setLookupId] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusResult, setStatusResult] = useState<OrderStatusRecord | null>(null);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusResult(null);

    const trimmed = lookupId.trim();
    if (!trimmed || !VALIDATION_LIMITS.ID_REGEX.test(trimmed)) {
      setErrorMsg('Please enter a valid Order ID (letters, numbers, and hyphens only).');
      return;
    }

    setLoading(true);
    try {
      const snap = await getDoc(doc(db, 'orderStatuses', trimmed));
      if (!snap.exists()) {
        setErrorMsg(`No order found with ID "${trimmed}". Please check your Order ID.`);
      } else {
        setStatusResult(snap.data() as OrderStatusRecord);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.GET, `orderStatuses/${trimmed}`);
      } catch {
        setErrorMsg('Unable to check order status right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const badge = statusResult ? getStatusLabel(statusResult.status) : null;

  return (
    <section className="max-w-[900px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="space-y-2">
        <p className="text-xs text-[#0F5132] font-medium">Guest Order Lookup</p>
        <h1 className="font-[var(--font-display)] text-3xl sm:text-4xl font-semibold text-[#141413]">
          Track Your Prepaid Order
        </h1>
        <p className="text-sm text-[#52504B] max-w-xl">
          Enter your Order ID to view live verification and dispatch status without logging in.
        </p>
      </div>

      {/* Order ID Search Form */}
      <form
        onSubmit={handleLookup}
        className="bg-white border border-black/10 p-6 space-y-4"
      >
        <label htmlFor="track-order-id" className="block text-xs font-medium text-[#141413]">
          Order ID
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8C8982] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="track-order-id"
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              placeholder="e.g. BICHITRA-261217-AB12C"
              className="w-full pl-10 pr-4 py-2.5 text-sm font-[var(--font-mono)] border border-black/15 focus:outline-none focus:border-[#0F5132]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 bg-[#0F5132] text-white text-sm font-medium hover:bg-[#0B3D26] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? 'Checking...' : 'Check Status'}
          </button>
        </div>

        {errorMsg && <p className="text-xs text-rose-700">{errorMsg}</p>}

        {statusResult && badge && (
          <div className="mt-4 pt-4 border-t border-black/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-xs text-[#66645E]">Order ID</span>
              <p className="font-[var(--font-mono)] text-base font-semibold text-[#141413]">
                {statusResult.orderId}
              </p>
            </div>
            <div className="space-y-1">
              <span className="text-xs text-[#66645E]">Total Paid</span>
              <p className="text-base font-semibold text-[#141413] tabular-nums">
                {formatINR(statusResult.totalAmount)}
              </p>
            </div>
            <div className="space-y-1">
              <span className="block text-xs text-[#66645E]">Current Status</span>
              <span className={`inline-block px-3 py-1 text-xs font-medium border ${badge.toneClass}`}>
                {badge.label}
              </span>
            </div>
          </div>
        )}
      </form>

      {/* Recent Guest Orders Saved on This Device */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-[var(--font-display)] text-2xl font-semibold text-[#141413]">
            Recent Orders on This Device
          </h2>
          <span className="text-xs text-[#66645E] tabular-nums">
            {recentOrders.length} saved
          </span>
        </div>

        {recentOrders.length === 0 ? (
          <div className="bg-white border border-black/10 p-8 text-center text-sm text-[#66645E]">
            You haven&apos;t placed any guest orders from this browser yet.
          </div>
        ) : (
          <div className="space-y-3">
            {recentOrders.map((order) => (
              <div
                key={order.orderId}
                className="bg-white border border-black/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#66645E]">
                    <span>{new Date(order.createdAtIso).toLocaleDateString()}</span>
                    <span aria-hidden="true">·</span>
                    <span>{order.items.length} item(s)</span>
                    {order.proofMarkedSent && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#0F5132] font-medium">WhatsApp link opened</span>
                      </>
                    )}
                  </div>
                  <p className="font-[var(--font-mono)] text-sm font-semibold text-[#141413]">
                    {order.orderId}
                  </p>
                  <p className="text-xs text-[#52504B]">
                    {order.customerName} · {formatINR(order.totalAmount)}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setLookupId(order.orderId)}
                    className="px-3.5 py-2 text-xs font-medium border border-black/15 hover:border-black/40 text-[#141413] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Check Live Status</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPaymentModal(order)}
                    className="px-3.5 py-2 text-xs font-medium bg-[#0F5132] text-white hover:bg-[#0B3D26] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR &amp; WhatsApp</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
