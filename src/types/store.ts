export type OrderStatusValue =
  | 'awaiting_payment'
  | 'payment_submitted'
  | 'confirmed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface Catalog {
  id: string;
  name: string;
  description?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  title: string;
  category: string;
  description: string;
  price: number;
  originalPrice?: number;
  imageUrl: string;
  stock: number;
  inStock: boolean;
  sizes?: string[];
  colors?: string[];
  variants?: string[];
  featured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  title: string;
  price: number;
  imageUrl: string;
  quantity: number;
  variant?: string;
}

export type QrDisplayMode = 'auto_upi' | 'custom_image';

export interface StorePaymentSettings {
  storeName: string;
  upiId: string;
  payeeName: string;
  whatsappNumber: string;
  supportEmail?: string;
  companyAddress?: string;
  qrMode: QrDisplayMode;
  customQrImage?: string;
  paymentNote?: string;
  apkDownloadUrl?: string;
  updatedAt?: unknown;
}

export interface SupportChat {
  chatId: string;
  customerName: string;
  lastMessage: string;
  unreadByOwner: boolean;
  updatedAt?: unknown;
}

export interface SupportMessage {
  id: string;
  sender: 'customer' | 'owner';
  senderName: string;
  text: string;
  createdAt?: unknown;
}

export interface OrderLineItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
  variant?: string;
}

export interface CustomerProfile {
  customerId: string;
  name: string;
  mobileNumber: string;
  signedUpAtIso: string;
}

export interface OrderRecord {
  orderId: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  landmark?: string;
  city: string;
  pinCode: string;
  notes?: string;
  items: OrderLineItem[];
  totalAmount: number;
  paymentMethod: 'prepaid_upi_qr';
  status: OrderStatusValue;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderStatusRecord {
  orderId: string;
  status: OrderStatusValue;
  totalAmount: number;
  updatedAt?: unknown;
}

export interface GuestOrderReceipt {
  orderId: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  landmark?: string;
  city: string;
  pinCode: string;
  items: OrderLineItem[];
  totalAmount: number;
  createdAtIso: string;
  proofMarkedSent?: boolean;
}

// Validation constants synchronized with firebase-blueprint.json and firestore.rules
export const VALIDATION_LIMITS = {
  TITLE_MIN: 2,
  TITLE_MAX: 120,
  CATEGORY_MIN: 2,
  CATEGORY_MAX: 50,
  DESC_MIN: 5,
  DESC_MAX: 1000,
  IMAGE_URL_MAX: 350000,
  STORE_NAME_MIN: 2,
  STORE_NAME_MAX: 60,
  UPI_MIN: 3,
  UPI_MAX: 100,
  PAYEE_MIN: 2,
  PAYEE_MAX: 80,
  WHATSAPP_MIN: 8,
  WHATSAPP_MAX: 20,
  SUPPORT_EMAIL_MAX: 120,
  COMPANY_ADDRESS_MAX: 300,
  PAYMENT_NOTE_MAX: 300,
  APK_URL_MAX: 500,
  CHAT_NAME_MAX: 80,
  CHAT_MESSAGE_MAX: 1000,
  CUSTOMER_NAME_MIN: 2,
  CUSTOMER_NAME_MAX: 100,
  PHONE_MIN: 7,
  PHONE_MAX: 20,
  ADDRESS_MIN: 5,
  ADDRESS_MAX: 400,
  LANDMARK_MIN: 2,
  LANDMARK_MAX: 200,
  CITY_MIN: 2,
  CITY_MAX: 80,
  PIN_MIN: 4,
  PIN_MAX: 15,
  NOTES_MAX: 300,
  MAX_ORDER_ITEMS: 30,
  UPI_REGEX: /^[a-zA-Z0-9.\-_]+@[a-zA-Z0-9.\-]+$/,
  PHONE_REGEX: /^[0-9+\-\s()]+$/,
  ID_REGEX: /^[a-zA-Z0-9_\-]+$/,
  HTTPS_URL_REGEX: /^https:\/\/.+/i,
} as const;
