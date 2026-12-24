import { OrderStatusValue, VALIDATION_LIMITS } from '../types/store';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function generateOrderId(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 5; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `BICHITRA-${yy}${mm}${dd}-${suffix}`;
}

export function buildUpiUri(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  orderId: string;
}): string {
  const pa = encodeURIComponent(params.upiId.trim());
  const pn = encodeURIComponent(params.payeeName.trim() || 'BICHITRA');
  const am = params.amount.toFixed(2);
  const tn = encodeURIComponent(`Order ${params.orderId}`);
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}

export function sanitizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export function buildWhatsAppProofMessage(params: {
  storeName: string;
  orderId: string;
  customerName: string;
  totalAmount: number;
}): string {
  return [
    `Hello ${params.storeName},`,
    `I have completed the prepaid UPI payment for my order.`,
    ``,
    `Order ID: ${params.orderId}`,
    `Name: ${params.customerName}`,
    `Amount Paid: ${formatINR(params.totalAmount)}`,
    ``,
    `Attaching my payment screenshot below for verification.`,
  ].join('\n');
}

export function buildWhatsAppProofUrl(params: {
  whatsappNumber: string;
  storeName: string;
  orderId: string;
  customerName: string;
  totalAmount: number;
}): string {
  const cleanNumber = sanitizeWhatsAppNumber(params.whatsappNumber);
  const message = buildWhatsAppProofMessage(params);
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}

export function getStatusLabel(status: OrderStatusValue): {
  label: string;
  toneClass: string;
} {
  switch (status) {
    case 'awaiting_payment':
      return {
        label: 'Awaiting Payment',
        toneClass: 'text-amber-800 bg-amber-50 border-amber-200',
      };
    case 'payment_submitted':
      return {
        label: 'Proof Sent',
        toneClass: 'text-sky-800 bg-sky-50 border-sky-200',
      };
    case 'confirmed':
      return {
        label: 'Payment Confirmed',
        toneClass: 'text-[#0F5132] bg-[#0F5132]/10 border-[#0F5132]/25',
      };
    case 'shipped':
      return {
        label: 'Shipped',
        toneClass: 'text-indigo-800 bg-indigo-50 border-indigo-200',
      };
    case 'delivered':
      return {
        label: 'Delivered',
        toneClass: 'text-emerald-900 bg-emerald-50 border-emerald-200',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        toneClass: 'text-rose-800 bg-rose-50 border-rose-200',
      };
  }
}

export async function compressImageFile(
  file: File,
  maxDimension = 720,
  maxDataUrlLength = VALIDATION_LIMITS.IMAGE_URL_MAX - 20000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.86;
        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        while (dataUrl.length > maxDataUrlLength && quality > 0.35) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        if (dataUrl.length > maxDataUrlLength) {
          reject(new Error('Image is still too large after compression. Please choose a smaller image.'));
          return;
        }

        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function normalizeApkDownloadUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  const fileMatch = trimmed.match(/^https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) {
    return `https://drive.google.com/uc?export=download&id=${fileMatch[1]}`;
  }
  const idMatch = trimmed.match(/^https:\/\/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (idMatch) {
    return `https://drive.google.com/uc?export=download&id=${idMatch[1]}`;
  }
  return trimmed;
}
