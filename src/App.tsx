import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { ArrowRight, QrCode, Search, Share2, ShieldCheck } from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  OWNER_EMAIL,
} from './lib/firebase';
import {
  DEFAULT_PAYMENT_SETTINGS,
  HERO_IMAGE_PATH,
  INITIAL_SAREE_CATALOG,
  INITIAL_SAREE_PRODUCT,
} from './data/starterProducts';
import {
  CartItem,
  Catalog,
  CustomerProfile,
  GuestOrderReceipt,
  Product,
  StorePaymentSettings,
} from './types/store';
import { ActivePage, Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { PaymentOrderConfirmationModal } from './components/PaymentOrderConfirmationModal';
import { TrackOrderView } from './components/TrackOrderView';
import { AdminConsole } from './components/AdminConsole';
import { SupportDrawer } from './components/SupportDrawer';
import { CustomerSignUpView } from './components/CustomerSignUpView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { AppDownloadShareModal } from './components/AppDownloadShareModal';

const CART_STORAGE_KEY = 'shipra_shopping_bag_v1';
const ORDERS_STORAGE_KEY = 'shipra_guest_orders_v1';
const CUSTOMER_PROFILE_KEY = 'shipra_customer_profile_v1';
const SAREE_SEEDED_KEY = 'shipra_saree_seeded_v1';

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>('store');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [paymentSettings, setPaymentSettings] = useState<StorePaymentSettings>(
    DEFAULT_PAYMENT_SETTINGS
  );
  const [catalogs, setCatalogs] = useState<Catalog[]>([]);
  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [appDownloadOpen, setAppDownloadOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('app') === 'download';
  });

  const [recentOrders, setRecentOrders] = useState<GuestOrderReceipt[]>(() => {
    try {
      const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as GuestOrderReceipt[]) : [];
    } catch {
      return [];
    }
  });
  const [activeReceipt, setActiveReceipt] = useState<GuestOrderReceipt | null>(null);
  const [bagNotice, setBagNotice] = useState<string | null>(null);
  const bagNoticeTimerRef = useRef<number | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(() => {
    try {
      const raw = localStorage.getItem(CUSTOMER_PROFILE_KEY);
      return raw ? (JSON.parse(raw) as CustomerProfile) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (customerProfile) {
        localStorage.setItem(CUSTOMER_PROFILE_KEY, JSON.stringify(customerProfile));
      } else {
        localStorage.removeItem(CUSTOMER_PROFILE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [customerProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(recentOrders));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentOrders]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      const isBootstrappedOwner =
        nextUser.email === OWNER_EMAIL && nextUser.emailVerified === true;

      if (isBootstrappedOwner) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAdmin(adminSnap.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const loadStoreSettings = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'storeSettings', 'payment'));
      if (snap.exists()) {
        const data = snap.data() as Partial<StorePaymentSettings>;
        const isLegacyStoreName =
          !data.storeName ||
          ['SHIPRA', 'BICHITRA'].includes(data.storeName.toUpperCase());
        const isLegacyUpi = !data.upiId || data.upiId === 'shipra.store@okaxis';
        const isLegacyPayee = !data.payeeName || data.payeeName === 'SHIPRA Store';
        const isLegacyWa =
          !data.whatsappNumber || data.whatsappNumber === '919876543210';
        setPaymentSettings({
          ...DEFAULT_PAYMENT_SETTINGS,
          ...data,
          storeName: isLegacyStoreName
            ? DEFAULT_PAYMENT_SETTINGS.storeName
            : data.storeName!,
          upiId: isLegacyUpi ? DEFAULT_PAYMENT_SETTINGS.upiId : data.upiId!,
          payeeName: isLegacyPayee ? DEFAULT_PAYMENT_SETTINGS.payeeName : data.payeeName!,
          whatsappNumber: isLegacyWa
            ? DEFAULT_PAYMENT_SETTINGS.whatsappNumber
            : data.whatsappNumber!,
          customQrImage:
            data.customQrImage || DEFAULT_PAYMENT_SETTINGS.customQrImage,
        });
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.GET, 'storeSettings/payment');
      } catch {
        // Keep default payment settings if offline
      }
    }
  }, []);

  const loadCatalogs = useCallback(async () => {
    try {
      const q = query(collection(db, 'catalogs'), limit(40));
      const snap = await getDocs(q);
      const list: Catalog[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Catalog, 'id'>),
      }));
      setCatalogs(list);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'catalogs');
      } catch {
        // Ignore catalog read errors if offline
      }
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const q = query(collection(db, 'products'), limit(60));
      const snap = await getDocs(q);
      const list: Product[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Product, 'id'>),
      }));
      setFirestoreProducts(list);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'products');
      } catch {
        // Keep empty list
      }
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    void loadStoreSettings();
    void loadCatalogs();
    void loadProducts();
  }, [loadStoreSettings, loadCatalogs, loadProducts]);

  // Seed the initial Saree catalog & ₹499 Saree into Firestore once when owner loads
  useEffect(() => {
    if (!authReady || !isAdmin || loadingProducts) return;
    if (firestoreProducts.length > 0 || catalogs.length > 0) return;
    try {
      if (localStorage.getItem(SAREE_SEEDED_KEY) === '1') return;
    } catch {
      // Proceed if storage unavailable
    }

    const seedOnce = async () => {
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'catalogs', INITIAL_SAREE_CATALOG.id), {
          name: INITIAL_SAREE_CATALOG.name,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'products', INITIAL_SAREE_PRODUCT.id), {
          title: INITIAL_SAREE_PRODUCT.title,
          category: INITIAL_SAREE_PRODUCT.category,
          description: INITIAL_SAREE_PRODUCT.description,
          price: INITIAL_SAREE_PRODUCT.price,
          imageUrl: INITIAL_SAREE_PRODUCT.imageUrl,
          stock: INITIAL_SAREE_PRODUCT.stock,
          inStock: INITIAL_SAREE_PRODUCT.inStock,
          sizes: INITIAL_SAREE_PRODUCT.sizes || [],
          colors: INITIAL_SAREE_PRODUCT.colors || [],
          featured: INITIAL_SAREE_PRODUCT.featured,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        try {
          localStorage.setItem(SAREE_SEEDED_KEY, '1');
        } catch {
          // Ignore storage error
        }
        await Promise.all([loadCatalogs(), loadProducts()]);
      } catch {
        // Ignore if permissions unavailable
      }
    };

    void seedOnce();
  }, [authReady, isAdmin, loadingProducts, firestoreProducts.length, catalogs.length, loadCatalogs, loadProducts]);

  // Sync updated Mahendra Sen UPI / QR / WhatsApp defaults to Firestore if still uninitialized or placeholder
  useEffect(() => {
    if (!authReady || !isAdmin) return;
    const syncStoreSettings = async () => {
      try {
        const settingsRef = doc(db, 'storeSettings', 'payment');
        const snap = await getDoc(settingsRef);
        const data = snap.exists() ? (snap.data() as Partial<StorePaymentSettings>) : null;
        const needsInit =
          !data ||
          !data.storeName ||
          ['SHIPRA', 'BICHITRA'].includes(data.storeName.toUpperCase()) ||
          data.upiId === 'shipra.store@okaxis' ||
          data.whatsappNumber === '919876543210';

        if (needsInit) {
          const nextPayload: Record<string, unknown> = {
            storeName:
              !data?.storeName ||
              ['SHIPRA', 'BICHITRA'].includes(data.storeName.toUpperCase())
                ? DEFAULT_PAYMENT_SETTINGS.storeName
                : data.storeName,
            upiId:
              !data?.upiId || data.upiId === 'shipra.store@okaxis'
                ? DEFAULT_PAYMENT_SETTINGS.upiId
                : data.upiId,
            payeeName:
              !data?.payeeName || data.payeeName === 'SHIPRA Store'
                ? DEFAULT_PAYMENT_SETTINGS.payeeName
                : data.payeeName,
            whatsappNumber:
              !data?.whatsappNumber || data.whatsappNumber === '919876543210'
                ? DEFAULT_PAYMENT_SETTINGS.whatsappNumber
                : data.whatsappNumber,
            qrMode: data?.qrMode || DEFAULT_PAYMENT_SETTINGS.qrMode,
            supportEmail: data?.supportEmail || DEFAULT_PAYMENT_SETTINGS.supportEmail,
            companyAddress:
              data?.companyAddress || DEFAULT_PAYMENT_SETTINGS.companyAddress,
            customQrImage:
              data?.customQrImage || DEFAULT_PAYMENT_SETTINGS.customQrImage,
            paymentNote: data?.paymentNote || DEFAULT_PAYMENT_SETTINGS.paymentNote,
            ...(data?.apkDownloadUrl && /^https:\/\/.+/.test(data.apkDownloadUrl)
              ? { apkDownloadUrl: data.apkDownloadUrl }
              : {}),
            updatedAt: serverTimestamp(),
          };
          await setDoc(settingsRef, nextPayload);
          await loadStoreSettings();
        }
      } catch {
        // Ignore if offline
      }
    };
    void syncStoreSettings();
  }, [authReady, isAdmin, loadStoreSettings]);

  const wasSeededBefore = (() => {
    try {
      return localStorage.getItem(SAREE_SEEDED_KEY) === '1';
    } catch {
      return false;
    }
  })();

  const displayedCatalogs = useMemo(() => {
    if (catalogs.length > 0 || firestoreProducts.length > 0 || wasSeededBefore) {
      return catalogs;
    }
    return [INITIAL_SAREE_CATALOG];
  }, [catalogs, firestoreProducts.length, wasSeededBefore]);

  const displayedProducts = useMemo(() => {
    if (firestoreProducts.length > 0 || catalogs.length > 0 || wasSeededBefore) {
      return firestoreProducts;
    }
    return [INITIAL_SAREE_PRODUCT];
  }, [firestoreProducts, catalogs.length, wasSeededBefore]);

  const categories = useMemo(() => {
    const fromCatalogs = displayedCatalogs.map((c) => c.name);
    const fromProducts = displayedProducts.map((p) => p.category);
    const unique = Array.from(new Set([...fromCatalogs, ...fromProducts]));
    return ['All', ...unique];
  }, [displayedCatalogs, displayedProducts]);

  const filteredProducts = useMemo(() => {
    return displayedProducts.filter((product) => {
      const matchesCat =
        selectedCategory === 'All' || product.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        product.title.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [displayedProducts, selectedCategory, searchQuery]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToBag = (product: Product, quantity = 1, variant?: string) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.variant === variant
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: Math.min(99, updated[idx].quantity + quantity),
        };
        return updated;
      }
      return [
        ...prev,
        {
          productId: product.id,
          title: product.title,
          price: product.price,
          imageUrl: product.imageUrl,
          quantity,
          variant,
        },
      ];
    });
    setBagNotice(`${product.title} added to bag`);
    if (bagNoticeTimerRef.current !== null) {
      window.clearTimeout(bagNoticeTimerRef.current);
    }
    bagNoticeTimerRef.current = window.setTimeout(() => {
      setBagNotice(null);
      bagNoticeTimerRef.current = null;
    }, 2600);
  };

  const handleQuickAdd = (product: Product) => {
    const sizes = product.sizes?.length ? product.sizes : product.variants || [];
    const colors = product.colors || [];
    const defaultVariant = [
      sizes[0] ? `Size: ${sizes[0]}` : '',
      colors[0] ? `Color: ${colors[0]}` : '',
    ]
      .filter(Boolean)
      .join(' · ') || undefined;
    handleAddToBag(product, 1, defaultVariant);
  };

  const handleBuyNow = (product: Product, quantity = 1, variant?: string) => {
    handleAddToBag(product, quantity, variant);
    setCartOpen(false);
    setCheckoutOpen(true);
  };

  const handleUpdateQty = (
    productId: string,
    variant: string | undefined,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId === productId && item.variant === variant) {
            const nextQty = item.quantity + delta;
            return nextQty > 0 ? { ...item, quantity: Math.min(99, nextQty) } : null;
          }
          return item;
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const handleRemoveItem = (productId: string, variant: string | undefined) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.variant === variant)
      )
    );
  };

  const handleNavigate = (page: ActivePage, sectionId?: string) => {
    setActivePage(page);
    if (page === 'store' && sectionId) {
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOrderCreated = (receipt: GuestOrderReceipt) => {
    setCart([]);
    setCheckoutOpen(false);
    setRecentOrders((prev) => [receipt, ...prev].slice(0, 15));
    setActiveReceipt(receipt);
  };

  const handleMarkProofSent = (orderId: string) => {
    setRecentOrders((prev) =>
      prev.map((o) => (o.orderId === orderId ? { ...o, proofMarkedSent: true } : o))
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#141413]">
      <Header
        storeName={paymentSettings.storeName}
        activePage={activePage}
        cartCount={cartCount}
        customerProfile={customerProfile}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
        onOpenSupport={() => setSupportOpen(true)}
      />

      {bagNotice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 bg-[#141413] text-white px-4 py-3 text-xs font-medium shadow-lg flex items-center gap-3"
        >
          <span>{bagNotice}</span>
          <button
            type="button"
            onClick={() => {
              setBagNotice(null);
              setCartOpen(true);
            }}
            className="underline text-emerald-300 cursor-pointer"
          >
            View Bag
          </button>
        </div>
      )}

      <main className="flex-1">
        {activePage === 'store' && (
          <>
            {/* Section 1: Asymmetric Editorial Split Hero */}
            <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 pb-12">
              <div className="bg-white border border-black/10 grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-between gap-8">
                  <div className="space-y-5">
                    <p className="text-xs font-medium text-[#0F5132]">
                      Direct Prepaid Storefront · No Login Required
                    </p>
                    <h1 className="font-[var(--font-display)] text-[clamp(2.25rem,4vw,3.5rem)] font-semibold leading-[1.1] tracking-tight text-[#141413] max-w-xl">
                      Crafted Everyday Objects, Ordered in Seconds.
                    </h1>
                    <p className="text-[15px] text-[#52504B] leading-relaxed max-w-lg">
                      Shop directly from {paymentSettings.storeName}. Place your prepaid order
                      without logging in, scan the UPI QR code with your Order ID, and share
                      payment proof on WhatsApp.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById('catalog-section')
                          ?.scrollIntoView({ behavior: 'smooth' })
                      }
                      className="px-6 py-3 bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                    >
                      <span>Shop Collection</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleNavigate('track')}
                      className="px-5 py-3 border border-black/20 text-sm font-medium text-[#141413] hover:bg-[#F7F7F5] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Track Order
                    </button>

                    <PWAInstallButton />

                    <button
                      type="button"
                      onClick={() => setAppDownloadOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-3 border border-black/20 text-xs sm:text-sm font-medium text-[#141413] hover:bg-[#F7F7F5] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 text-[#0F5132]" />
                      <span>Download / Share App</span>
                    </button>

                    {recentOrders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveReceipt(recentOrders[0])}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5132] hover:underline cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Latest Order QR ({recentOrders[0].orderId})</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-6 min-h-[280px] lg:min-h-[460px] bg-[#EFECE6]">
                  <img
                    src={HERO_IMAGE_PATH}
                    alt={`${paymentSettings.storeName} curated showroom collection`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full lg:h-full object-cover"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: Owner-Managed Catalogs & Products */}
            <section
              id="catalog-section"
              className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 border-b border-black/10 pb-6">
                <div className="space-y-1.5">
                  <h2 className="font-[var(--font-display)] text-3xl font-semibold text-[#141413]">
                    Store Collection
                  </h2>
                  <p className="text-sm text-[#66645E]">
                    Prepaid UPI &amp; QR checkout · Instant Order ID generation
                  </p>
                </div>

                {displayedProducts.length > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAE8E3] border border-black/10">
                      {categories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            selectedCategory === cat
                              ? 'bg-white text-[#141413] shadow-sm'
                              : 'text-[#52504B] hover:text-[#141413]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 text-[#8C8982] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search items..."
                        aria-label="Search products"
                        className="w-full sm:w-52 pl-9 pr-3 py-2 text-xs bg-white border border-black/15 focus:outline-none focus:border-[#0F5132]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {loadingProducts ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="bg-white border border-black/10 h-96 animate-pulse"
                    />
                  ))}
                </div>
              ) : displayedProducts.length === 0 ? (
                <div className="bg-white border border-black/10 p-12 text-center space-y-4">
                  <p className="font-[var(--font-display)] text-2xl font-semibold text-[#141413]">
                    No Products Listed Yet
                  </p>
                  <p className="text-sm text-[#66645E] max-w-md mx-auto">
                    Only the store owner can add catalogs and list products. Sign in to Seller Desk
                    to publish your first items.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNavigate('admin')}
                    className="px-5 py-2.5 bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D26] transition-colors cursor-pointer"
                  >
                    Open Seller Desk
                  </button>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="bg-white border border-black/10 p-12 text-center space-y-2">
                  <p className="text-base font-medium text-[#141413]">
                    No products match your filter
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setSearchQuery('');
                    }}
                    className="text-xs font-medium text-[#0F5132] underline cursor-pointer"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={(p) => setSelectedProduct(p)}
                      onQuickAdd={handleQuickAdd}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Section 3: How Guest Prepaid Checkout Works */}
            <section
              id="craft-section"
              className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12"
            >
              <div className="bg-white border border-black/10 p-8 sm:p-10 space-y-8">
                <div className="max-w-xl space-y-2">
                  <p className="text-xs font-medium text-[#0F5132]">Simple Prepaid Process</p>
                  <h2 className="font-[var(--font-display)] text-2xl sm:text-3xl font-semibold text-[#141413]">
                    Order Without Logging In
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-2 border-t border-black/10">
                  <div className="space-y-2">
                    <span className="font-[var(--font-mono)] text-xs text-[#66645E]">01</span>
                    <h3 className="text-base font-semibold text-[#141413]">
                      Guest Shipping Details
                    </h3>
                    <p className="text-sm text-[#52504B] leading-relaxed">
                      Add products to your bag and enter your name, phone number, and delivery
                      address. No customer login or password required.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <span className="font-[var(--font-mono)] text-xs text-[#66645E]">02</span>
                    <h3 className="text-base font-semibold text-[#141413]">
                      Scan QR Code or Use UPI ID
                    </h3>
                    <p className="text-sm text-[#52504B] leading-relaxed">
                      Immediately after placing your prepaid order, you receive your unique Order
                      ID alongside our verified QR code and UPI ID.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <span className="font-[var(--font-mono)] text-xs text-[#66645E]">03</span>
                    <h3 className="text-base font-semibold text-[#141413]">
                      Send Proof via WhatsApp
                    </h3>
                    <p className="text-sm text-[#52504B] leading-relaxed">
                      Tap the WhatsApp link right below the QR code to send your payment screenshot
                      with your Order ID pre-filled for fast dispatch.
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-black/10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#52504B]">
                  <div className="inline-flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#0F5132]" />
                    <span>Prepaid UPI Only · Verified directly by {paymentSettings.storeName}</span>
                  </div>
                  <span>Owner-locked catalogs, products &amp; QR verification</span>
                </div>
              </div>
            </section>
          </>
        )}

        {activePage === 'signup' && (
          <CustomerSignUpView
            customerProfile={customerProfile}
            onSignedUp={(profile) => setCustomerProfile(profile)}
            onClearProfile={() => setCustomerProfile(null)}
            onGoToCatalog={() => handleNavigate('store', 'catalog-section')}
          />
        )}

        {activePage === 'track' && (
          <TrackOrderView
            recentOrders={recentOrders}
            onOpenPaymentModal={(receipt) => setActiveReceipt(receipt)}
          />
        )}

        {activePage === 'admin' && (
          <AdminConsole
            user={user}
            authReady={authReady}
            isAdmin={isAdmin}
            settings={paymentSettings}
            catalogs={catalogs}
            products={firestoreProducts}
            onSettingsUpdated={() => void loadStoreSettings()}
            onCatalogsUpdated={() => void loadCatalogs()}
            onProductsUpdated={() => void loadProducts()}
          />
        )}
      </main>

      {/* Section 4: Clean Editorial Footer */}
      <footer className="border-t border-black/10 bg-white mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#66645E]">
          <div className="flex items-center gap-3">
            <span className="font-[var(--font-display)] text-base font-semibold text-[#141413]">
              {paymentSettings.storeName}
            </span>
            <span aria-hidden="true">·</span>
            <span>© {new Date().getFullYear()} All rights reserved.</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => handleNavigate('store', 'catalog-section')}
              className="hover:text-[#141413] cursor-pointer"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="hover:text-[#141413] cursor-pointer"
            >
              Customer Support
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('signup')}
              className="hover:text-[#141413] cursor-pointer"
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('track')}
              className="hover:text-[#141413] cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => setAppDownloadOpen(true)}
              className="hover:text-[#141413] cursor-pointer"
            >
              Download / Share App
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="hover:text-[#141413] cursor-pointer"
            >
              Seller Desk (Owner)
            </button>
            <PWAInstallButton compact />
          </div>
        </div>
      </footer>

      <OfflineIndicator />

      {/* Modals & Drawers */}
      <ProductDetailModal
        key={`product-${selectedProduct?.id ?? 'none'}`}
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={handleAddToBag}
        onBuyNow={handleBuyNow}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={cart}
        customerProfile={customerProfile}
        onClose={() => setCheckoutOpen(false)}
        onOrderCreated={handleOrderCreated}
      />

      <PaymentOrderConfirmationModal
        key={`receipt-${activeReceipt?.orderId ?? 'none'}`}
        receipt={activeReceipt}
        settings={paymentSettings}
        onClose={() => setActiveReceipt(null)}
        onMarkProofSent={handleMarkProofSent}
      />

      <SupportDrawer
        open={supportOpen}
        settings={paymentSettings}
        defaultCustomerName={customerProfile?.name}
        onClose={() => setSupportOpen(false)}
      />

      <AppDownloadShareModal
        open={appDownloadOpen}
        settings={paymentSettings}
        onClose={() => setAppDownloadOpen(false)}
      />
    </div>
  );
}
