import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { CustomerProfile } from '../types/store';

export type ActivePage = 'store' | 'signup' | 'track' | 'admin';

interface HeaderProps {
  storeName: string;
  activePage: ActivePage;
  cartCount: number;
  customerProfile: CustomerProfile | null;
  onNavigate: (page: ActivePage, sectionId?: string) => void;
  onOpenCart: () => void;
  onOpenSupport: () => void;
}

export function Header({
  storeName,
  activePage,
  cartCount,
  customerProfile,
  onNavigate,
  onOpenCart,
  onOpenSupport,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (page: ActivePage, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigate(page, sectionId);
  };

  const handleSupportClick = () => {
    setMobileMenuOpen(false);
    onOpenSupport();
  };

  const firstName = customerProfile?.name.trim().split(/\s+/)[0];

  return (
    <header className="sticky top-0 z-40 bg-[#F7F7F5]/95 backdrop-blur-sm border-b border-black/10">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick('store')}
          className="font-[var(--font-display)] text-2xl font-semibold tracking-tight text-[#141413] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F5132]"
        >
          {storeName || 'BICHITRA'}
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#52504B]">
          <button
            type="button"
            onClick={() => handleLinkClick('store', 'catalog-section')}
            className={`whitespace-nowrap shrink-0 hover:text-[#141413] hover:underline underline-offset-4 transition-colors cursor-pointer ${
              activePage === 'store' ? 'text-[#141413]' : ''
            }`}
          >
            Catalog
          </button>
          <button
            type="button"
            onClick={handleSupportClick}
            className="whitespace-nowrap shrink-0 hover:text-[#141413] hover:underline underline-offset-4 transition-colors cursor-pointer"
          >
            Support
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('signup')}
            className={`whitespace-nowrap shrink-0 max-w-[120px] truncate hover:text-[#141413] hover:underline underline-offset-4 transition-colors cursor-pointer ${
              activePage === 'signup' ? 'text-[#0F5132] underline underline-offset-4' : ''
            }`}
          >
            {firstName ? `Hi, ${firstName}` : 'Sign Up'}
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('track')}
            className={`whitespace-nowrap shrink-0 hover:text-[#141413] hover:underline underline-offset-4 transition-colors cursor-pointer ${
              activePage === 'track' ? 'text-[#0F5132] underline underline-offset-4' : ''
            }`}
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('admin')}
            className={`whitespace-nowrap shrink-0 hover:text-[#141413] hover:underline underline-offset-4 transition-colors cursor-pointer ${
              activePage === 'admin' ? 'text-[#0F5132] underline underline-offset-4' : ''
            }`}
          >
            Seller Desk
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F5132] text-white text-sm font-medium hover:bg-[#0B3D26] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5132]"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#141413] border border-black/10 bg-white cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-black/10 px-4 py-3 flex flex-col gap-2 text-sm font-medium text-[#141413]">
          <button
            type="button"
            onClick={() => handleLinkClick('store', 'catalog-section')}
            className="py-2.5 text-left border-b border-black/5"
          >
            Catalog
          </button>
          <button
            type="button"
            onClick={handleSupportClick}
            className="py-2.5 text-left border-b border-black/5"
          >
            Customer Support &amp; Chat
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('signup')}
            className="py-2.5 text-left border-b border-black/5"
          >
            {firstName ? `Customer Account (${firstName})` : 'Customer Sign Up'}
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('track')}
            className="py-2.5 text-left border-b border-black/5"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => handleLinkClick('admin')}
            className="py-2.5 text-left"
          >
            Seller Desk
          </button>
        </div>
      )}
    </header>
  );
}
