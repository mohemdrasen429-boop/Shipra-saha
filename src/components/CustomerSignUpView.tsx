import { useState, FormEvent } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ArrowRight, CheckCircle2, UserCheck } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CustomerProfile, VALIDATION_LIMITS } from '../types/store';

interface CustomerSignUpViewProps {
  customerProfile: CustomerProfile | null;
  onSignedUp: (profile: CustomerProfile) => void;
  onClearProfile: () => void;
  onGoToCatalog: () => void;
}

export function CustomerSignUpView({
  customerProfile,
  onSignedUp,
  onClearProfile,
  onGoToCatalog,
}: CustomerSignUpViewProps) {
  const [name, setName] = useState(customerProfile?.name || '');
  const [mobileNumber, setMobileNumber] = useState(
    customerProfile?.mobileNumber || ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setJustSaved(false);

    const trimmedName = name.trim();
    const trimmedPhone = mobileNumber.trim();

    if (
      trimmedName.length < VALIDATION_LIMITS.CUSTOMER_NAME_MIN ||
      trimmedName.length > VALIDATION_LIMITS.CUSTOMER_NAME_MAX
    ) {
      setErrorMsg('Please enter your name (2–100 characters).');
      return;
    }

    if (
      trimmedPhone.length < VALIDATION_LIMITS.PHONE_MIN ||
      trimmedPhone.length > VALIDATION_LIMITS.PHONE_MAX ||
      !VALIDATION_LIMITS.PHONE_REGEX.test(trimmedPhone)
    ) {
      setErrorMsg('Please enter a valid mobile number (7–20 digits).');
      return;
    }

    setSubmitting(true);
    const customerId = `cust_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      await setDoc(doc(db, 'customers', customerId), {
        name: trimmedName,
        mobileNumber: trimmedPhone,
        createdAt: serverTimestamp(),
      });

      const nextProfile: CustomerProfile = {
        customerId,
        name: trimmedName,
        mobileNumber: trimmedPhone,
        signedUpAtIso: new Date().toISOString(),
      };
      onSignedUp(nextProfile);
      setJustSaved(true);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `customers/${customerId}`);
      } catch {
        setErrorMsg('Could not complete sign up right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-lg mx-auto px-4 sm:px-6 py-14">
      <div className="bg-white border border-black/10 p-8 space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0F5132]">
            <UserCheck className="w-4 h-4" />
            <span>Quick Customer Sign Up</span>
          </div>
          <h1 className="font-[var(--font-display)] text-3xl font-semibold text-[#141413]">
            Customer Sign Up
          </h1>
          <p className="text-sm text-[#52504B] leading-relaxed">
            Enter only your name and mobile number. Your details will be ready automatically when
            you place an order.
          </p>
        </div>

        {customerProfile && !justSaved && (
          <div className="p-4 bg-[#F7F7F5] border border-black/10 flex items-center justify-between gap-3">
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-[#141413]">
                Signed up as {customerProfile.name}
              </p>
              <p className="font-[var(--font-mono)] text-[#52504B]">
                {customerProfile.mobileNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClearProfile();
                setName('');
                setMobileNumber('');
                setJustSaved(false);
              }}
              className="text-xs text-[#66645E] hover:text-[#141413] underline cursor-pointer shrink-0"
            >
              Switch Details
            </button>
          </div>
        )}

        {justSaved && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-3">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-[#0F5132]" />
              <span>Sign up complete for {customerProfile?.name}</span>
            </div>
            <p>
              When ordering, just confirm your details and enter your delivery address, landmark,
              and PIN code.
            </p>
            <button
              type="button"
              onClick={onGoToCatalog}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D26] transition-colors cursor-pointer"
            >
              <span>Browse Products</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="signup-name" className="block text-xs font-medium text-[#141413]">
              Name *
            </label>
            <input
              id="signup-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              className="w-full px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-mobile" className="block text-xs font-medium text-[#141413]">
              Mobile Number *
            </label>
            <input
              id="signup-mobile"
              type="tel"
              required
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder="e.g. +91 98765 43210"
              className="w-full px-3.5 py-2.5 text-sm font-[var(--font-mono)] border border-black/15 focus:outline-none focus:border-[#0F5132]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-5 bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting ? 'Saving...' : customerProfile ? 'Update Sign Up Details' : 'Sign Up'}
          </button>
        </form>

        <p className="text-xs text-[#66645E]">
          Customers can also browse and place prepaid orders directly without signing up.
        </p>
      </div>
    </section>
  );
}
