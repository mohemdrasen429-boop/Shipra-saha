import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode } from 'lucide-react';
import { StorePaymentSettings } from '../types/store';
import { buildUpiUri } from '../lib/utils';

interface QrCodeDisplayProps {
  settings: StorePaymentSettings;
  amount: number;
  orderId: string;
}

export function QrCodeDisplay({ settings, amount, orderId }: QrCodeDisplayProps) {
  const [generatedQrUrl, setGeneratedQrUrl] = useState<string>('');
  const [imageError, setImageError] = useState(false);

  const useCustomImage =
    settings.qrMode === 'custom_image' && Boolean(settings.customQrImage?.trim());

  useEffect(() => {
    setImageError(false);
  }, [settings.qrMode, settings.customQrImage, settings.upiId, amount, orderId]);

  useEffect(() => {
    if (useCustomImage) return;
    let active = true;
    const upiUri = buildUpiUri({
      upiId: settings.upiId,
      payeeName: settings.payeeName,
      amount,
      orderId,
    });

    QRCode.toDataURL(upiUri, {
      width: 320,
      margin: 2,
      color: {
        dark: '#141413',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setGeneratedQrUrl(url);
      })
      .catch(() => {
        if (active) setGeneratedQrUrl('');
      });

    return () => {
      active = false;
    };
  }, [useCustomImage, settings.upiId, settings.payeeName, amount, orderId]);

  const imgSrc = useCustomImage ? settings.customQrImage! : generatedQrUrl;

  if (!imgSrc || imageError) {
    return (
      <div className="w-56 h-56 mx-auto bg-[#F7F7F5] border border-black/10 flex flex-col items-center justify-center p-4 text-center gap-2">
        <QrCode className="w-10 h-10 text-[#66645E]" />
        <p className="text-xs text-[#66645E]">
          QR unavailable. Please use the UPI ID below to pay.
        </p>
      </div>
    );
  }

  return (
    <div className="w-56 h-56 mx-auto bg-white border border-black/10 p-3 flex items-center justify-center">
      <img
        src={imgSrc}
        alt={`Prepaid payment QR code for ${settings.storeName} order ${orderId}`}
        referrerPolicy="no-referrer"
        onError={() => setImageError(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}
