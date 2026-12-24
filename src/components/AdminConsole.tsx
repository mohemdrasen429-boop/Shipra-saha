import { useEffect, useRef, useState, FormEvent, ChangeEvent } from 'react';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Check,
  Crop,
  ExternalLink,
  FolderPlus,
  Lock,
  LogOut,
  MessageSquare,
  PackagePlus,
  Pencil,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  OWNER_EMAIL,
} from '../lib/firebase';
import {
  compressImageFile,
  formatINR,
  getStatusLabel,
  normalizeApkDownloadUrl,
  sanitizeWhatsAppNumber,
} from '../lib/utils';
import {
  Catalog,
  OrderRecord,
  OrderStatusValue,
  Product,
  QrDisplayMode,
  StorePaymentSettings,
  SupportChat,
  SupportMessage,
  VALIDATION_LIMITS,
} from '../types/store';
import { QrCodeDisplay } from './QrCodeDisplay';

interface AdminConsoleProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  settings: StorePaymentSettings;
  catalogs: Catalog[];
  products: Product[];
  onSettingsUpdated: () => void;
  onCatalogsUpdated: () => void;
  onProductsUpdated: () => void;
}

type AdminTab = 'products' | 'qr_settings' | 'orders' | 'chat';

const ORDER_STATUS_OPTIONS: OrderStatusValue[] = [
  'awaiting_payment',
  'payment_submitted',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
];

export function AdminConsole({
  user,
  authReady,
  isAdmin,
  settings,
  catalogs,
  products,
  onSettingsUpdated,
  onCatalogsUpdated,
  onProductsUpdated,
}: AdminConsoleProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // QR, Payment & Company Contact Settings State
  const [storeName, setStoreName] = useState(settings.storeName);
  const [upiId, setUpiId] = useState(settings.upiId);
  const [payeeName, setPayeeName] = useState(settings.payeeName);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail || '');
  const [companyAddress, setCompanyAddress] = useState(settings.companyAddress || '');
  const [qrMode, setQrMode] = useState<QrDisplayMode>(settings.qrMode);
  const [customQrImage, setCustomQrImage] = useState(settings.customQrImage || '');
  const [paymentNote, setPaymentNote] = useState(settings.paymentNote || '');
  const [apkDownloadUrl, setApkDownloadUrl] = useState(settings.apkDownloadUrl || '');
  const [copiedAppLink, setCopiedAppLink] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [cropSourceImg, setCropSourceImg] = useState<string | null>(null);
  const [cropSizePct, setCropSizePct] = useState<number>(65);
  const [cropCenterX, setCropCenterX] = useState<number>(46);
  const [cropCenterY, setCropCenterY] = useState<number>(44);
  const [cropPreviewUrl, setCropPreviewUrl] = useState<string>('');

  // Orders Management State
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  // Catalog Management State
  const [newCatalogName, setNewCatalogName] = useState('');
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [catalogFeedback, setCatalogFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Products Management State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodOriginalPrice, setProdOriginalPrice] = useState('');
  const [prodStock, setProdStock] = useState('10');
  const [prodSizes, setProdSizes] = useState('');
  const [prodColors, setProdColors] = useState('');
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [prodDescription, setProdDescription] = useState('');
  const [prodInStock, setProdInStock] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productFeedback, setProductFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Live Customer Chat Inbox State
  const [chats, setChats] = useState<SupportChat[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<SupportMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setStoreName(settings.storeName);
    setUpiId(settings.upiId);
    setPayeeName(settings.payeeName);
    setWhatsappNumber(settings.whatsappNumber);
    setSupportEmail(settings.supportEmail || '');
    setCompanyAddress(settings.companyAddress || '');
    setQrMode(settings.qrMode);
    setCustomQrImage(settings.customQrImage || '');
    setPaymentNote(settings.paymentNote || '');
    setApkDownloadUrl(settings.apkDownloadUrl || '');
  }, [settings]);

  // Render live cropped QR square whenever crop sliders or source image change
  useEffect(() => {
    if (!cropSourceImg) {
      setCropPreviewUrl('');
      return;
    }
    let active = true;
    const img = new Image();
    img.onerror = () => {
      if (!active) return;
      setCropSourceImg(null);
      setSettingsFeedback({
        type: 'error',
        text: 'Unsupported image format. Please upload a PNG or JPG QR screenshot.',
      });
    };
    img.onload = () => {
      if (!active) return;
      const minDim = Math.min(img.width, img.height);
      const cropSide = Math.max(80, Math.round((minDim * cropSizePct) / 100));
      const maxX = Math.max(0, img.width - cropSide);
      const maxY = Math.max(0, img.height - cropSide);
      const sx = Math.min(maxX, Math.max(0, Math.round((img.width * cropCenterX) / 100 - cropSide / 2)));
      const sy = Math.min(maxY, Math.max(0, Math.round((img.height * cropCenterY) / 100 - cropSide / 2)));

      const outSize = 480;
      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, outSize, outSize);
      ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, outSize, outSize);

      let dataUrl = canvas.toDataURL('image/webp', 0.9);
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      }
      setCropPreviewUrl(dataUrl);
    };
    img.src = cropSourceImg;
    return () => {
      active = false;
    };
  }, [cropSourceImg, cropSizePct, cropCenterX, cropCenterY]);

  useEffect(() => {
    if (!prodCategory && catalogs.length > 0) {
      setProdCategory(catalogs[0].name);
    }
  }, [catalogs, prodCategory]);

  // Subscribe to all customer support chat threads for Owner
  useEffect(() => {
    if (!authReady || !isAdmin) return;

    const q = query(
      collection(db, 'supportChats'),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as SupportChat);
        setChatError(null);
        setChats(list);
        if (list.length > 0) {
          setSelectedChatId((prev) => prev || list[0].chatId);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'supportChats');
        } catch {
          setChatError('Could not load customer chats.');
        }
      }
    );

    return unsubscribe;
  }, [authReady, isAdmin]);

  // Subscribe to messages for the currently selected chat thread
  useEffect(() => {
    if (!authReady || !isAdmin || !selectedChatId) {
      setChatMessages([]);
      return;
    }

    const msgPath = `supportChats/${selectedChatId}/messages`;
    const q = query(collection(db, msgPath), orderBy('createdAt', 'asc'), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const msgs: SupportMessage[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SupportMessage, 'id'>),
        }));
        setChatError(null);
        setChatMessages(msgs);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, msgPath);
        } catch {
          setChatError('Could not load messages for this chat.');
        }
      }
    );

    return unsubscribe;
  }, [authReady, isAdmin, selectedChatId]);

  useEffect(() => {
    if (activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages.length, activeTab, selectedChatId]);

  const loadOrders = async () => {
    if (!authReady || !isAdmin) return;
    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const q = query(
        collection(db, 'orders'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => d.data() as OrderRecord);
      setOrders(rows);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      } catch {
        setOrdersError('Failed to fetch orders. Please check your admin permissions.');
      }
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    if (authReady && isAdmin && activeTab === 'orders') {
      void loadOrders();
    }
  }, [authReady, isAdmin, activeTab]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleQrFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSettingsFeedback(null);
    const reader = new FileReader();
    reader.onerror = () => {
      setSettingsFeedback({ type: 'error', text: 'Could not read the selected QR image.' });
    };
    reader.onload = () => {
      setCropSizePct(65);
      setCropCenterX(46);
      setCropCenterY(44);
      setCropSourceImg(String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCroppedQr = async () => {
    if (!cropPreviewUrl) return;
    try {
      if (cropPreviewUrl.length > VALIDATION_LIMITS.IMAGE_URL_MAX - 20000) {
        const res = await fetch(cropPreviewUrl);
        const blob = await res.blob();
        const compressed = await compressImageFile(
          new File([blob], 'qr-cropped.jpg', { type: blob.type || 'image/jpeg' }),
          480
        );
        setCustomQrImage(compressed);
      } else {
        setCustomQrImage(cropPreviewUrl);
      }
      setQrMode('custom_image');
      setCropSourceImg(null);
      setSettingsFeedback({
        type: 'success',
        text: 'QR code cropped! Click "Save Settings" to publish it to checkout.',
      });
    } catch (err) {
      setSettingsFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to crop QR image.',
      });
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSettingsFeedback(null);

    const trimmedStore = storeName.trim();
    const trimmedUpi = upiId.trim();
    const trimmedPayee = payeeName.trim();
    const trimmedWa = whatsappNumber.trim();
    const trimmedEmail = supportEmail.trim();
    const trimmedAddr = companyAddress.trim();
    const trimmedNote = paymentNote.trim();
    const trimmedQr = customQrImage.trim();
    const trimmedApk = normalizeApkDownloadUrl(apkDownloadUrl);

    if (
      trimmedStore.length < VALIDATION_LIMITS.STORE_NAME_MIN ||
      trimmedStore.length > VALIDATION_LIMITS.STORE_NAME_MAX
    ) {
      setSettingsFeedback({ type: 'error', text: 'Store name must be 2–60 characters.' });
      return;
    }
    if (
      !VALIDATION_LIMITS.UPI_REGEX.test(trimmedUpi) ||
      trimmedUpi.length > VALIDATION_LIMITS.UPI_MAX
    ) {
      setSettingsFeedback({
        type: 'error',
        text: 'Please enter a valid UPI ID (for example: name@okaxis).',
      });
      return;
    }
    if (
      trimmedPayee.length < VALIDATION_LIMITS.PAYEE_MIN ||
      trimmedPayee.length > VALIDATION_LIMITS.PAYEE_MAX
    ) {
      setSettingsFeedback({ type: 'error', text: 'Payee name must be 2–80 characters.' });
      return;
    }
    if (
      trimmedWa.length < VALIDATION_LIMITS.WHATSAPP_MIN ||
      trimmedWa.length > VALIDATION_LIMITS.WHATSAPP_MAX ||
      !VALIDATION_LIMITS.PHONE_REGEX.test(trimmedWa)
    ) {
      setSettingsFeedback({
        type: 'error',
        text: 'Enter a valid WhatsApp number with country code (e.g. 917003285233).',
      });
      return;
    }
    if (qrMode === 'custom_image' && !trimmedQr) {
      setSettingsFeedback({
        type: 'error',
        text: 'Please upload a QR image or switch to Auto-Generated UPI QR mode.',
      });
      return;
    }
    if (trimmedQr.length > VALIDATION_LIMITS.IMAGE_URL_MAX) {
      setSettingsFeedback({
        type: 'error',
        text: 'QR image size exceeds the safe limit. Please upload a smaller image.',
      });
      return;
    }
    if (
      trimmedApk &&
      (!VALIDATION_LIMITS.HTTPS_URL_REGEX.test(trimmedApk) ||
        trimmedApk.length > VALIDATION_LIMITS.APK_URL_MAX)
    ) {
      setSettingsFeedback({
        type: 'error',
        text: 'APK download link must be a valid https:// URL (under 500 characters).',
      });
      return;
    }

    setSavingSettings(true);
    try {
      const payload: Record<string, unknown> = {
        storeName: trimmedStore,
        upiId: trimmedUpi,
        payeeName: trimmedPayee,
        whatsappNumber: trimmedWa,
        qrMode,
        updatedAt: serverTimestamp(),
      };
      if (trimmedEmail) {
        payload.supportEmail = trimmedEmail.slice(0, VALIDATION_LIMITS.SUPPORT_EMAIL_MAX);
      }
      if (trimmedAddr) {
        payload.companyAddress = trimmedAddr.slice(0, VALIDATION_LIMITS.COMPANY_ADDRESS_MAX);
      }
      if (trimmedQr) payload.customQrImage = trimmedQr;
      if (trimmedNote) {
        payload.paymentNote = trimmedNote.slice(0, VALIDATION_LIMITS.PAYMENT_NOTE_MAX);
      }
      if (trimmedApk) {
        payload.apkDownloadUrl = trimmedApk;
        setApkDownloadUrl(trimmedApk);
      }

      await setDoc(doc(db, 'storeSettings', 'payment'), payload);
      setSettingsFeedback({
        type: 'success',
        text: 'QR Code, UPI ID & Company Contact settings saved.',
      });
      onSettingsUpdated();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'storeSettings/payment');
      } catch {
        setSettingsFeedback({
          type: 'error',
          text: 'Permission denied or save failed. Only the store owner can edit settings.',
        });
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSelectChat = async (chat: SupportChat) => {
    setSelectedChatId(chat.chatId);
    if (chat.unreadByOwner) {
      try {
        await updateDoc(doc(db, 'supportChats', chat.chatId), {
          unreadByOwner: false,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-critical read-state sync
      }
    }
  };

  const handleSendOwnerReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedChatId) return;
    setChatError(null);
    const text = replyText.trim();
    if (!text) return;
    if (text.length > VALIDATION_LIMITS.CHAT_MESSAGE_MAX) {
      setChatError('Reply must be under 1000 characters.');
      return;
    }

    setSendingReply(true);
    const msgId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      await setDoc(doc(db, 'supportChats', selectedChatId, 'messages', msgId), {
        sender: 'owner',
        senderName: `${settings.storeName || 'BICHITRA'} Owner`,
        text,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'supportChats', selectedChatId), {
        lastMessage: text.slice(0, 500),
        unreadByOwner: false,
        updatedAt: serverTimestamp(),
      });

      setReplyText('');
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `supportChats/${selectedChatId}/messages`
        );
      } catch {
        setChatError('Could not send reply.');
      }
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpdateOrderStatus = async (order: OrderRecord, nextStatus: OrderStatusValue) => {
    setUpdatingOrderId(order.orderId);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'orderStatuses', order.orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setOrders((prev) =>
        prev.map((o) => (o.orderId === order.orderId ? { ...o, status: nextStatus } : o))
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.orderId}`);
      } catch {
        setOrdersError('Failed to update order status.');
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // --- Owner-Only Catalog Actions ---
  const handleAddCatalog = async (e: FormEvent) => {
    e.preventDefault();
    setCatalogFeedback(null);
    const trimmed = newCatalogName.trim();
    if (
      trimmed.length < VALIDATION_LIMITS.CATEGORY_MIN ||
      trimmed.length > VALIDATION_LIMITS.CATEGORY_MAX
    ) {
      setCatalogFeedback({
        type: 'error',
        text: 'Catalog name must be 2–50 characters.',
      });
      return;
    }

    const existsAlready = catalogs.some(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existsAlready) {
      setCatalogFeedback({
        type: 'error',
        text: `Catalog "${trimmed}" already exists.`,
      });
      return;
    }

    setSavingCatalog(true);
    const catalogId = `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'catalogs', catalogId), {
        name: trimmed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewCatalogName('');
      setProdCategory(trimmed);
      setCatalogFeedback({
        type: 'success',
        text: `Catalog "${trimmed}" created.`,
      });
      onCatalogsUpdated();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `catalogs/${catalogId}`);
      } catch {
        setCatalogFeedback({
          type: 'error',
          text: 'Only the store owner can add new catalogs.',
        });
      }
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleDeleteCatalog = async (cat: Catalog) => {
    setCatalogFeedback(null);
    try {
      await deleteDoc(doc(db, 'catalogs', cat.id));
      onCatalogsUpdated();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `catalogs/${cat.id}`);
      } catch {
        setCatalogFeedback({ type: 'error', text: 'Could not delete catalog.' });
      }
    }
  };

  // --- Owner-Only Product Actions ---
  const resetProductForm = () => {
    setEditingProductId(null);
    setProdTitle('');
    setProdCategory(catalogs[0]?.name || '');
    setProdPrice('');
    setProdOriginalPrice('');
    setProdStock('10');
    setProdSizes('');
    setProdColors('');
    setProdImageUrl('');
    setProdDescription('');
    setProdInStock(true);
  };

  const handleStartEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProdTitle(p.title);
    setProdCategory(p.category);
    setProdPrice(String(p.price));
    setProdOriginalPrice(p.originalPrice ? String(p.originalPrice) : '');
    setProdStock(String(p.stock));
    setProdSizes((p.sizes?.length ? p.sizes : p.variants || []).join(', '));
    setProdColors((p.colors || []).join(', '));
    setProdImageUrl(p.imageUrl);
    setProdDescription(p.description);
    setProdInStock(p.inStock);
    setProductFeedback(null);
  };

  const handleProductImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProductFeedback(null);
    try {
      const compressed = await compressImageFile(file, 720);
      setProdImageUrl(compressed);
    } catch (err) {
      setProductFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not process product image.',
      });
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setProductFeedback(null);

    const priceNum = Number(prodPrice);
    const origNum = prodOriginalPrice ? Number(prodOriginalPrice) : undefined;
    const stockNum = Number(prodStock);
    const trimmedCategory = prodCategory.trim().slice(0, VALIDATION_LIMITS.CATEGORY_MAX);

    const sizesList = prodSizes
      .split(',')
      .map((s) => s.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 10);

    const colorsList = prodColors
      .split(',')
      .map((c) => c.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 10);

    if (prodTitle.trim().length < 2 || prodTitle.trim().length > VALIDATION_LIMITS.TITLE_MAX) {
      setProductFeedback({ type: 'error', text: 'Product name must be 2–120 characters.' });
      return;
    }
    if (trimmedCategory.length < VALIDATION_LIMITS.CATEGORY_MIN) {
      setProductFeedback({
        type: 'error',
        text: 'Please create or enter a Catalog name (2–50 characters).',
      });
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setProductFeedback({ type: 'error', text: 'Enter a valid selling price greater than 0.' });
      return;
    }
    if (!prodImageUrl.trim()) {
      setProductFeedback({
        type: 'error',
        text: 'Please upload a product photo or enter an image URL.',
      });
      return;
    }
    if (prodImageUrl.trim().length > VALIDATION_LIMITS.IMAGE_URL_MAX) {
      setProductFeedback({
        type: 'error',
        text: 'Product image exceeds the safe size limit. Please upload a smaller photo or paste an HTTPS URL.',
      });
      return;
    }
    if (prodDescription.trim().length < 5) {
      setProductFeedback({ type: 'error', text: 'Description must be at least 5 characters.' });
      return;
    }

    setSavingProduct(true);
    const productId =
      editingProductId ||
      `prod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    try {
      const catalogExists = catalogs.some(
        (c) => c.name.toLowerCase() === trimmedCategory.toLowerCase()
      );
      if (!catalogExists) {
        const autoCatId = `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
        await setDoc(doc(db, 'catalogs', autoCatId), {
          name: trimmedCategory,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onCatalogsUpdated();
      }

      const basePayload: Record<string, unknown> = {
        title: prodTitle.trim().slice(0, VALIDATION_LIMITS.TITLE_MAX),
        category: trimmedCategory,
        description: prodDescription.trim().slice(0, VALIDATION_LIMITS.DESC_MAX),
        price: priceNum,
        imageUrl: prodImageUrl.trim(),
        stock: Number.isFinite(stockNum) && stockNum >= 0 ? Math.round(stockNum) : 0,
        inStock: prodInStock,
        sizes: sizesList,
        colors: colorsList,
        featured: true,
        updatedAt: serverTimestamp(),
      };

      if (editingProductId) {
        if (origNum && Number.isFinite(origNum) && origNum > priceNum) {
          basePayload.originalPrice = origNum;
        } else {
          basePayload.originalPrice = deleteField();
        }
        await updateDoc(doc(db, 'products', productId), basePayload);
      } else {
        if (origNum && Number.isFinite(origNum) && origNum > priceNum) {
          basePayload.originalPrice = origNum;
        }
        basePayload.createdAt = serverTimestamp();
        await setDoc(doc(db, 'products', productId), basePayload);
      }

      setProductFeedback({
        type: 'success',
        text: editingProductId ? 'Product updated.' : 'Product listed on BICHITRA.',
      });
      resetProductForm();
      onProductsUpdated();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `products/${productId}`);
      } catch {
        setProductFeedback({ type: 'error', text: 'Failed to save product.' });
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'products', id));
      onProductsUpdated();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
      } catch {
        setProductFeedback({ type: 'error', text: 'Could not delete product.' });
      }
    }
  };

  if (!authReady) {
    return (
      <section className="max-w-[900px] mx-auto px-4 sm:px-6 py-16 text-center text-sm text-[#66645E]">
        Checking store owner session...
      </section>
    );
  }

  // Gate 1: Not signed in
  if (!user) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-black/10 p-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0F5132]">
              <Lock className="w-4 h-4" />
              <span>Owner-Only Access</span>
            </div>
            <h1 className="font-[var(--font-display)] text-3xl font-semibold text-[#141413]">
              BICHITRA Seller Desk
            </h1>
            <p className="text-sm text-[#52504B] leading-relaxed">
              Sign in with the store owner Google account ({OWNER_EMAIL}) to add catalogs, list or
              edit products (image, size, price, colors), reply to customer support chats, manage
              orders, and update your QR &amp; company contact settings.
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleSignIn}
            className="w-full py-3 px-5 bg-[#141413] text-white text-sm font-semibold hover:bg-[#0F5132] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {signingIn ? 'Opening Google Sign-In...' : 'Sign in with Google as Owner'}
          </button>

          <p className="text-xs text-[#66645E]">
            Customers do not need to sign in to browse, chat with support, or place prepaid orders.
          </p>
        </div>
      </section>
    );
  }

  // Gate 2: Signed in, but NOT the owner
  if (!isAdmin) {
    return (
      <section className="max-w-lg mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-black/10 p-8 space-y-5">
          <div className="flex items-center gap-2 text-rose-700 text-xs font-medium">
            <ShieldAlert className="w-4 h-4" />
            <span>Access Restricted</span>
          </div>
          <h1 className="font-[var(--font-display)] text-2xl font-semibold text-[#141413]">
            Only the Store Owner Can Access Seller Desk
          </h1>
          <p className="text-sm text-[#52504B]">
            You are signed in as <span className="font-medium text-[#141413]">{user.email}</span>.
            Only the authorized store owner (<span className="font-medium">{OWNER_EMAIL}</span>) can
            manage catalogs, products, customer chat, or QR settings.
          </p>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-black/20 text-sm font-medium text-[#141413] hover:bg-[#F7F7F5] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>
    );
  }

  const filteredOrders =
    statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter);

  const unreadChatsCount = chats.filter((c) => c.unreadByOwner).length;
  const activeChatThread = chats.find((c) => c.chatId === selectedChatId) || null;

  const previewSettings: StorePaymentSettings = {
    storeName: storeName || 'BICHITRA',
    upiId: upiId || 'mahendra5233@ptyes',
    payeeName: payeeName || 'Mahendra Sen',
    whatsappNumber: whatsappNumber || '917003285233',
    supportEmail,
    companyAddress,
    qrMode,
    customQrImage,
    paymentNote,
  };

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Owner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-black/10">
        <div>
          <p className="text-xs text-[#0F5132] font-medium">
            Verified Owner · {user.email}
          </p>
          <h1 className="font-[var(--font-display)] text-3xl font-semibold text-[#141413]">
            BICHITRA Seller Desk
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void signOut(auth)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-black/15 bg-white hover:bg-[#F7F7F5] text-[#141413] self-start sm:self-auto cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap gap-1 p-1 bg-[#EAE8E3] border border-black/10">
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'products'
              ? 'bg-white text-[#141413] shadow-sm'
              : 'text-[#52504B] hover:text-[#141413]'
          }`}
        >
          Catalogs &amp; Products ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('qr_settings')}
          className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'qr_settings'
              ? 'bg-white text-[#141413] shadow-sm'
              : 'text-[#52504B] hover:text-[#141413]'
          }`}
        >
          QR, UPI &amp; Support Info
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'chat'
              ? 'bg-white text-[#141413] shadow-sm'
              : 'text-[#52504B] hover:text-[#141413]'
          }`}
        >
          Customer Chat{unreadChatsCount > 0 ? ` (${unreadChatsCount} new)` : ''}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'orders'
              ? 'bg-white text-[#141413] shadow-sm'
              : 'text-[#52504B] hover:text-[#141413]'
          }`}
        >
          Customer Orders
        </button>
      </div>

      {/* TAB 1: Owner-Only Catalogs & Products Management */}
      {activeTab === 'products' && (
        <div className="space-y-8">
          {/* Owner-Only Catalogs Manager */}
          <div className="bg-white border border-black/10 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-black/10 pb-3">
              <div>
                <h2 className="font-[var(--font-display)] text-xl font-semibold text-[#141413]">
                  Your Catalogs
                </h2>
                <p className="text-xs text-[#66645E]">
                  Only you can create or remove storefront catalogs.
                </p>
              </div>
              <span className="text-xs text-[#66645E] tabular-nums">
                {catalogs.length} catalog(s)
              </span>
            </div>

            {catalogFeedback && (
              <div
                className={`p-3 text-xs border ${
                  catalogFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {catalogFeedback.text}
              </div>
            )}

            <form onSubmit={handleAddCatalog} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newCatalogName}
                onChange={(e) => setNewCatalogName(e.target.value)}
                placeholder="New catalog name (e.g. Kurtis, Sarees, Bags, Watches)"
                className="flex-1 px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
              />
              <button
                type="submit"
                disabled={savingCatalog}
                className="px-5 py-2.5 bg-[#141413] text-white text-xs font-semibold hover:bg-[#0F5132] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
                <span>{savingCatalog ? 'Adding...' : 'Add New Catalog'}</span>
              </button>
            </form>

            {catalogs.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {catalogs.map((cat) => (
                  <div
                    key={cat.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#F7F7F5] border border-black/10 text-xs text-[#141413]"
                  >
                    <span className="font-medium">{cat.name}</span>
                    <button
                      type="button"
                      aria-label={`Delete catalog ${cat.name}`}
                      onClick={() => void handleDeleteCatalog(cat)}
                      className="text-[#8C8982] hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Add / Edit Product Form */}
            <form
              onSubmit={handleSaveProduct}
              className="lg:col-span-5 bg-white border border-black/10 p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-black/10 pb-3">
                <h2 className="font-[var(--font-display)] text-xl font-semibold text-[#141413]">
                  {editingProductId ? 'Edit Product' : 'List New Product'}
                </h2>
                {editingProductId && (
                  <button
                    type="button"
                    onClick={resetProductForm}
                    className="text-xs text-[#66645E] hover:text-[#141413] underline cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              {productFeedback && (
                <div
                  className={`p-3 text-xs border ${
                    productFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {productFeedback.text}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#141413]">Product Name *</label>
                <input
                  type="text"
                  required
                  value={prodTitle}
                  onChange={(e) => setProdTitle(e.target.value)}
                  placeholder="e.g. Handwoven Jamdani Kurti"
                  className="w-full px-3.5 py-2 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#141413]">Catalog *</label>
                  {catalogs.length > 0 ? (
                    <select
                      value={
                        catalogs.some((c) => c.name === prodCategory) ? prodCategory : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setProdCategory('');
                        } else {
                          setProdCategory(e.target.value);
                        }
                      }}
                      className="w-full px-3 py-2 text-sm border border-black/15 bg-white focus:outline-none focus:border-[#0F5132]"
                    >
                      {catalogs.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                      <option value="__custom__">+ Type new catalog</option>
                    </select>
                  ) : null}
                  {(catalogs.length === 0 ||
                    !catalogs.some((c) => c.name === prodCategory)) && (
                    <input
                      type="text"
                      required
                      value={prodCategory}
                      onChange={(e) => setProdCategory(e.target.value)}
                      placeholder="Enter catalog name"
                      className="w-full px-3.5 py-2 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#141413]">Stock Qty *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#141413]">Price (₹) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    placeholder="1499"
                    className="w-full px-3.5 py-2 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132] tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#141413]">
                    MRP / Original (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={prodOriginalPrice}
                    onChange={(e) => setProdOriginalPrice(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3.5 py-2 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#141413]">
                    Sizes (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={prodSizes}
                    onChange={(e) => setProdSizes(e.target.value)}
                    placeholder="S, M, L, XL"
                    className="w-full px-3.5 py-2 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#141413]">
                    Colors (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={prodColors}
                    onChange={(e) => setProdColors(e.target.value)}
                    placeholder="Black, Maroon, Ivory"
                    className="w-full px-3.5 py-2 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#141413]">Product Image *</label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#F7F7F5] border border-black/20 text-xs font-medium text-[#141413] hover:bg-[#EAE8E3] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProductImageUpload}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-[11px] text-[#66645E]">or paste image URL</span>
                </div>
                <input
                  type="text"
                  required
                  value={prodImageUrl}
                  onChange={(e) => setProdImageUrl(e.target.value)}
                  placeholder="https://... or uploaded image"
                  className="w-full px-3.5 py-2 text-xs border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
                {prodImageUrl && (
                  <img
                    src={prodImageUrl}
                    alt="Product preview"
                    referrerPolicy="no-referrer"
                    className="w-24 h-20 object-cover border border-black/10 bg-[#EFECE6]"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#141413]">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={prodDescription}
                  onChange={(e) => setProdDescription(e.target.value)}
                  placeholder="Material, fit, dimensions, or care instructions"
                  className="w-full px-3.5 py-2 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#141413] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodInStock}
                  onChange={(e) => setProdInStock(e.target.checked)}
                  className="accent-[#0F5132]"
                />
                <span>Available for order (In Stock)</span>
              </label>

              <button
                type="submit"
                disabled={savingProduct}
                className="w-full py-3 px-4 bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {editingProductId ? <Check className="w-4 h-4" /> : <PackagePlus className="w-4 h-4" />}
                <span>
                  {savingProduct
                    ? 'Saving...'
                    : editingProductId
                      ? 'Update Product'
                      : 'Publish Product'}
                </span>
              </button>
            </form>

            {/* Existing Inventory List */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-[var(--font-display)] text-xl font-semibold text-[#141413]">
                  Listed Products
                </h2>
                <span className="text-xs text-[#66645E] tabular-nums">
                  {products.length} item(s)
                </span>
              </div>

              {products.length === 0 ? (
                <div className="bg-white border border-black/10 p-8 text-center space-y-2">
                  <p className="text-sm font-medium text-[#141413]">No products listed yet</p>
                  <p className="text-xs text-[#66645E]">
                    Use the form on the left to add your product image, catalog, size, price, and
                    colors. Only products you add will appear on your store.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {products.map((product) => {
                    const sizes = product.sizes?.length ? product.sizes : product.variants || [];
                    const colors = product.colors || [];
                    return (
                      <div
                        key={product.id}
                        className="bg-white border border-black/10 p-4 flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <img
                            src={product.imageUrl}
                            alt={product.title}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 object-cover bg-[#EFECE6] shrink-0"
                          />
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-xs text-[#66645E]">
                              {product.category} · Stock {product.stock}
                            </p>
                            <p className="text-sm font-semibold text-[#141413] truncate">
                              {product.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52504B]">
                              <span className="font-medium text-[#0F5132] tabular-nums">
                                {formatINR(product.price)}
                              </span>
                              {sizes.length > 0 && <span>· Sizes: {sizes.join(', ')}</span>}
                              {colors.length > 0 && <span>· Colors: {colors.join(', ')}</span>}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            aria-label={`Edit ${product.title}`}
                            onClick={() => handleStartEditProduct(product)}
                            className="p-2 border border-black/15 hover:border-black/40 text-[#141413] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${product.title}`}
                            onClick={() => void handleDeleteProduct(product.id)}
                            className="p-2 border border-black/15 hover:border-rose-300 text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Owner-Only QR, Payment & Company Contact Settings */}
      {activeTab === 'qr_settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 bg-white border border-black/10 p-6 sm:p-8 space-y-5"
          >
            <div className="space-y-1 border-b border-black/10 pb-4">
              <h2 className="font-[var(--font-display)] text-2xl font-semibold text-[#141413]">
                QR Code, UPI ID &amp; Company Contact Info
              </h2>
              <p className="text-xs text-[#66645E]">
                Protected by Firestore security rules — only you can modify this section.
              </p>
            </div>

            {settingsFeedback && (
              <div
                className={`p-3.5 text-xs border ${
                  settingsFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {settingsFeedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#141413]">Store Name</label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#141413]">Payee Display Name</label>
                <input
                  type="text"
                  required
                  value={payeeName}
                  onChange={(e) => setPayeeName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#141413]">Merchant UPI ID *</label>
                <input
                  type="text"
                  required
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="mahendra5233@ptyes"
                  className="w-full px-3.5 py-2.5 text-sm font-[var(--font-mono)] border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#141413]">
                  WhatsApp Number (with country code) *
                </label>
                <input
                  type="text"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="917003285233"
                  className="w-full px-3.5 py-2.5 text-sm font-[var(--font-mono)] border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
              </div>
            </div>

            {/* Company Contact Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-black/10">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#141413]">
                  Support Email
                </label>
                <input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  placeholder="support@bichitra.in"
                  className="w-full px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#141413]">
                  Company Address
                </label>
                <input
                  type="text"
                  value={companyAddress}
                  onChange={(e) => setCompanyAddress(e.target.value)}
                  placeholder="Street, City, State, PIN"
                  className="w-full px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
              </div>
            </div>

            {/* QR Code Source Switch */}
            <div className="space-y-3 pt-2">
              <label className="block text-xs font-medium text-[#141413]">
                QR Code Display Mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setQrMode('auto_upi')}
                  className={`p-3.5 text-left border transition-colors cursor-pointer ${
                    qrMode === 'auto_upi'
                      ? 'border-[#0F5132] bg-[#0F5132]/5'
                      : 'border-black/15 hover:border-black/35'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#141413]">Auto-Generated UPI QR</p>
                  <p className="text-[11px] text-[#66645E] mt-1">
                    Automatically embeds exact order amount &amp; Order ID into the scannable QR.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setQrMode('custom_image')}
                  className={`p-3.5 text-left border transition-colors cursor-pointer ${
                    qrMode === 'custom_image'
                      ? 'border-[#0F5132] bg-[#0F5132]/5'
                      : 'border-black/15 hover:border-black/35'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#141413]">Upload Custom QR Image</p>
                  <p className="text-[11px] text-[#66645E] mt-1">
                    Use your own PhonePe / GPay / Paytm / Bank merchant QR screenshot.
                  </p>
                </button>
              </div>
            </div>

            {qrMode === 'custom_image' && (
              <div className="p-4 bg-[#F7F7F5] border border-black/10 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-black/20 text-xs font-medium text-[#141413] hover:bg-[#EAE8E3] cursor-pointer">
                    <Crop className="w-3.5 h-3.5" />
                    <span>Upload &amp; Crop QR Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleQrFileUpload}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-[11px] text-[#66645E]">
                    Upload full Paytm/GPay/PhonePe screenshot to crop only the QR code
                  </span>
                </div>
                <input
                  type="text"
                  value={customQrImage}
                  onChange={(e) => setCustomQrImage(e.target.value)}
                  placeholder="https://... or uploaded image data"
                  className="w-full px-3.5 py-2 text-xs bg-white border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#141413]">
                Customer Payment Instructions
              </label>
              <textarea
                rows={2}
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-black/15 focus:outline-none focus:border-[#0F5132]"
              />
            </div>

            {/* Android APK & Shareable App Link Settings */}
            <div className="p-4 bg-[#F7F7F5] border border-black/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#141413]">
                    Android APK &amp; Shareable App Link
                  </p>
                  <p className="text-[11px] text-[#66645E]">
                    Paste your hosted .apk link (from PWABuilder, Drive, or GitHub) or share the app download page link.
                  </p>
                </div>
                <a
                  href="https://www.pwabuilder.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F5132] hover:underline"
                >
                  <span>Build APK on PWABuilder</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-medium text-[#141413]">
                  Google Drive Share Link or Direct APK URL (Optional)
                </label>
                <input
                  type="url"
                  value={apkDownloadUrl}
                  onChange={(e) => setApkDownloadUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                  className="w-full px-3.5 py-2 text-xs bg-white font-[var(--font-mono)] border border-black/15 focus:outline-none focus:border-[#0F5132]"
                />
                {apkDownloadUrl.trim() &&
                  normalizeApkDownloadUrl(apkDownloadUrl) !== apkDownloadUrl.trim() && (
                    <p className="text-[11px] text-[#0F5132] font-[var(--font-mono)] break-all">
                      Direct link ready: {normalizeApkDownloadUrl(apkDownloadUrl)}
                    </p>
                  )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <span className="text-[#52504B] font-[var(--font-mono)] truncate max-w-[280px]">
                  {normalizeApkDownloadUrl(apkDownloadUrl) ||
                    (typeof window !== 'undefined'
                      ? `${window.location.origin}/?app=download`
                      : '/?app=download')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const url =
                      normalizeApkDownloadUrl(apkDownloadUrl) ||
                      (typeof window !== 'undefined'
                        ? `${window.location.origin}/?app=download`
                        : '');
                    if (!url) return;
                    void navigator.clipboard.writeText(url).then(() => {
                      setCopiedAppLink(true);
                      window.setTimeout(() => setCopiedAppLink(false), 2000);
                    });
                  }}
                  className="px-3 py-1.5 bg-white border border-black/15 hover:border-black/40 font-medium text-[#141413] cursor-pointer"
                >
                  {copiedAppLink ? 'Direct Link Copied!' : 'Copy Direct Link'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-3 bg-[#0F5132] text-white text-sm font-semibold hover:bg-[#0B3D26] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {savingSettings ? 'Saving Changes...' : 'Save Settings'}
            </button>
          </form>

          {/* Live Customer Preview */}
          <div className="lg:col-span-5 bg-white border border-black/10 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-black/10 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#141413]">
                <QrCode className="w-4 h-4 text-[#0F5132]" />
                <span>Live Checkout QR Preview</span>
              </div>
              <span className="text-xs text-[#66645E] tabular-nums">Sample ₹2,890</span>
            </div>

            <QrCodeDisplay
              settings={previewSettings}
              amount={2890}
              orderId="BICHITRA-PREVIEW"
            />

            <div className="bg-[#F7F7F5] border border-black/10 px-4 py-2.5 text-center space-y-0.5">
              <p className="text-[11px] text-[#66645E]">UPI ID shown to customers</p>
              <p className="font-[var(--font-mono)] text-xs font-semibold text-[#141413]">
                {previewSettings.upiId}
              </p>
            </div>

            <div className="text-center text-xs text-[#52504B] space-y-1">
              <p>
                WhatsApp:{' '}
                <span className="font-[var(--font-mono)] font-medium text-[#141413]">
                  +{sanitizeWhatsAppNumber(previewSettings.whatsappNumber)}
                </span>
              </p>
              {previewSettings.supportEmail && (
                <p>Email: {previewSettings.supportEmail}</p>
              )}
              {previewSettings.companyAddress && (
                <p className="text-[11px] text-[#66645E]">{previewSettings.companyAddress}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Live Customer Support Chat Inbox */}
      {activeTab === 'chat' && (
        <div className="bg-white border border-black/10 grid grid-cols-1 md:grid-cols-12 min-h-[480px]">
          {/* Left: Conversation Threads */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-black/10 flex flex-col">
            <div className="px-4 py-3.5 border-b border-black/10 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#141413]">
                Customer Conversations ({chats.length})
              </span>
              <MessageSquare className="w-4 h-4 text-[#0F5132]" />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-black/5 max-h-[420px]">
              {chats.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#66645E]">
                  No customer messages yet. When a customer writes in the Support Drawer, their
                  conversation appears here in real time.
                </div>
              ) : (
                chats.map((chat) => {
                  const isSelected = chat.chatId === selectedChatId;
                  return (
                    <button
                      key={chat.chatId}
                      type="button"
                      onClick={() => void handleSelectChat(chat)}
                      className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#F7F7F5]' : 'hover:bg-[#FAF9F7]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#141413] truncate">
                          {chat.customerName}
                        </span>
                        {chat.unreadByOwner && (
                          <span className="text-[10px] font-semibold text-[#0F5132]">New</span>
                        )}
                      </div>
                      <p className="text-xs text-[#66645E] truncate mt-1">
                        {chat.lastMessage}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Active Conversation & Direct Reply */}
          <div className="md:col-span-8 flex flex-col">
            {!activeChatThread ? (
              <div className="flex-1 flex items-center justify-center p-8 text-xs text-[#66645E]">
                Select a customer conversation to chat directly.
              </div>
            ) : (
              <>
                <div className="px-5 py-3.5 border-b border-black/10 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-[#141413]">
                      {activeChatThread.customerName}
                    </p>
                    <p className="text-[11px] font-[var(--font-mono)] text-[#66645E]">
                      {activeChatThread.chatId}
                    </p>
                  </div>
                  <span className="text-xs text-[#0F5132] font-medium">Direct Live Chat</span>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[340px]">
                  {chatMessages.map((msg) => {
                    const isOwner = msg.sender === 'owner';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isOwner ? 'items-end' : 'items-start'}`}
                      >
                        <span className="text-[10px] text-[#66645E] mb-1">
                          {isOwner ? 'You (Owner)' : msg.senderName}
                        </span>
                        <div
                          className={`max-w-[80%] px-3.5 py-2.5 text-xs leading-relaxed break-words ${
                            isOwner
                              ? 'bg-[#0F5132] text-white'
                              : 'bg-[#F7F7F5] text-[#141413] border border-black/10'
                          }`}
                        >
                          {msg.text}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleSendOwnerReply}
                  className="p-4 border-t border-black/10 bg-[#F7F7F5] space-y-2"
                >
                  {chatError && <p className="text-xs text-rose-700">{chatError}</p>}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={`Reply directly to ${activeChatThread.customerName}...`}
                      className="flex-1 px-3.5 py-2.5 text-xs bg-white border border-black/15 focus:outline-none focus:border-[#0F5132]"
                    />
                    <button
                      type="submit"
                      disabled={sendingReply || !replyText.trim()}
                      className="px-5 py-2.5 bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D26] disabled:opacity-45 transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Reply</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Customer Orders */}
      {activeTab === 'orders' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-1.5">
              {['all', ...ORDER_STATUS_OPTIONS].map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                    statusFilter === status
                      ? 'bg-[#141413] text-white border-[#141413]'
                      : 'bg-white text-[#52504B] border-black/15 hover:border-black/40'
                  }`}
                >
                  {status === 'all' ? 'All Orders' : getStatusLabel(status as OrderStatusValue).label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void loadOrders()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-black/15 hover:border-black/40 cursor-pointer self-start"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
              <span>Refresh Orders</span>
            </button>
          </div>

          {ordersError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {ordersError}
            </div>
          )}

          {loadingOrders ? (
            <div className="bg-white border border-black/10 p-10 text-center text-sm text-[#66645E]">
              Loading customer orders...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-white border border-black/10 p-10 text-center text-sm text-[#66645E]">
              No orders in this category yet.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => {
                const badge = getStatusLabel(order.status);
                const customerWa = sanitizeWhatsAppNumber(order.customerPhone);
                return (
                  <div
                    key={order.orderId}
                    className="bg-white border border-black/10 p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-black/10 pb-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-[var(--font-mono)] text-base font-semibold text-[#141413]">
                            {order.orderId}
                          </span>
                          <span className={`px-2.5 py-0.5 text-xs font-medium border ${badge.toneClass}`}>
                            {badge.label}
                          </span>
                        </div>
                        <p className="text-xs text-[#66645E]">
                          Prepaid UPI / QR · {order.items.length} item(s)
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-lg font-bold text-[#141413] tabular-nums">
                          {formatINR(order.totalAmount)}
                        </span>
                        <select
                          aria-label={`Update status for ${order.orderId}`}
                          disabled={updatingOrderId === order.orderId}
                          value={order.status}
                          onChange={(e) =>
                            void handleUpdateOrderStatus(
                              order,
                              e.target.value as OrderStatusValue
                            )
                          }
                          className="px-3 py-2 text-xs font-medium border border-black/20 bg-white focus:outline-none focus:border-[#0F5132]"
                        >
                          {ORDER_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {getStatusLabel(st).label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-1">
                        <p className="font-semibold text-[#141413]">Customer &amp; Shipping</p>
                        <p className="text-[#52504B]">
                          {order.customerName} · {order.customerPhone}
                        </p>
                        <p className="text-[#52504B]">
                          {order.shippingAddress}
                          {order.landmark ? ` (Landmark: ${order.landmark})` : ''}, {order.city} —{' '}
                          {order.pinCode}
                        </p>
                        {order.notes && (
                          <p className="text-[#66645E] italic">Note: {order.notes}</p>
                        )}
                        <a
                          href={`https://wa.me/${customerWa}?text=${encodeURIComponent(
                            `Hello ${order.customerName}, regarding your BICHITRA order ${order.orderId}: `
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0F5132] font-medium hover:underline pt-1"
                        >
                          <span>Message Customer on WhatsApp</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      <div className="space-y-1">
                        <p className="font-semibold text-[#141413]">Ordered Items</p>
                        <ul className="space-y-1 text-[#52504B]">
                          {order.items.map((item, idx) => (
                            <li key={`${item.productId}-${idx}`} className="flex justify-between">
                              <span>
                                {item.title}
                                {item.variant ? ` (${item.variant})` : ''} × {item.quantity}
                              </span>
                              <span className="tabular-nums font-medium text-[#141413]">
                                {formatINR(item.price * item.quantity)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Square QR Code Cropper Modal */}
      {cropSourceImg && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Crop QR Code"
        >
          <div className="bg-white border border-black/15 max-w-lg w-full p-6 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-black/10 pb-3">
              <div className="flex items-center gap-2">
                <Crop className="w-4 h-4 text-[#0F5132]" />
                <h3 className="text-base font-semibold text-[#141413]">Crop Only QR Code</h3>
              </div>
              <button
                type="button"
                aria-label="Close QR cropper"
                onClick={() => setCropSourceImg(null)}
                className="p-1.5 border border-black/15 text-[#52504B] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-3">
              <div className="w-56 h-56 bg-white border-2 border-[#0F5132] p-2 flex items-center justify-center">
                {cropPreviewUrl ? (
                  <img
                    src={cropPreviewUrl}
                    alt="Cropped QR preview"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-[#66645E]">Preparing preview...</span>
                )}
              </div>
              <p className="text-[11px] text-[#66645E] text-center">
                Adjust the sliders below so only the black-and-white QR square is visible.
              </p>
            </div>

            <div className="space-y-3 bg-[#F7F7F5] border border-black/10 p-4 text-xs">
              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span className="font-medium text-[#141413]">QR Crop Size</span>
                  <span className="font-[var(--font-mono)] text-[#52504B]">{cropSizePct}%</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={100}
                  value={cropSizePct}
                  onChange={(e) => setCropSizePct(Number(e.target.value))}
                  className="w-full accent-[#0F5132]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span className="font-medium text-[#141413]">Horizontal Position (Left / Right)</span>
                  <span className="font-[var(--font-mono)] text-[#52504B]">{cropCenterX}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={90}
                  value={cropCenterX}
                  onChange={(e) => setCropCenterX(Number(e.target.value))}
                  className="w-full accent-[#0F5132]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span className="font-medium text-[#141413]">Vertical Position (Up / Down)</span>
                  <span className="font-[var(--font-mono)] text-[#52504B]">{cropCenterY}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={90}
                  value={cropCenterY}
                  onChange={(e) => setCropCenterY(Number(e.target.value))}
                  className="w-full accent-[#0F5132]"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setCropSourceImg(null)}
                className="px-4 py-2.5 border border-black/15 text-xs font-medium text-[#141413] hover:bg-[#F7F7F5] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleApplyCroppedQr()}
                className="px-5 py-2.5 bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D26] cursor-pointer"
              >
                Use Cropped QR Code
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
