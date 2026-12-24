import { Catalog, Product, StorePaymentSettings } from '../types/store';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_artisan_store_1797536620736.jpg';

export const DEFAULT_PAYMENT_SETTINGS: StorePaymentSettings = {
  storeName: 'BICHITRA',
  upiId: 'mahendra5233@ptyes',
  payeeName: 'Mahendra Sen',
  whatsappNumber: '917003285233',
  supportEmail: 'mohemdrasen429@gmail.com',
  companyAddress: '42 Park Street, Kolkata, West Bengal 700016',
  qrMode: 'auto_upi',
  customQrImage: '/src/assets/images/store_upi_qr.png',
  paymentNote:
    'Pay the exact order total using the QR code or UPI ID above, then tap the WhatsApp link below to share your payment screenshot and Order ID.',
};

export const INITIAL_SAREE_CATALOG: Catalog = {
  id: 'cat-saree',
  name: 'Saree',
};

export const INITIAL_SAREE_PRODUCT: Product = {
  id: 'prod-saree-499',
  title: 'Handloom Cotton Silk Zari Border Saree',
  category: 'Saree',
  description:
    'Lightweight handloom cotton-silk saree featuring a traditional gold zari border and matching unstitched blouse piece. Comfortable drape for festive and everyday wear.',
  price: 499,
  imageUrl: '/src/assets/images/product_saree_499_1797538031944.jpg',
  stock: 25,
  inStock: true,
  sizes: ['Free Size (5.5m + Blouse)'],
  colors: ['Crimson Red', 'Emerald Green', 'Mustard Gold'],
  featured: true,
};
