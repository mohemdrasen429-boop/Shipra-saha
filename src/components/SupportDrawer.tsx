import { useEffect, useRef, useState, FormEvent } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { sanitizeWhatsAppNumber } from '../lib/utils';
import {
  StorePaymentSettings,
  SupportMessage,
  VALIDATION_LIMITS,
} from '../types/store';

const CHAT_ID_KEY = 'shipra_support_chat_id_v1';
const CHAT_NAME_KEY = 'shipra_support_customer_name_v1';

function getOrCreateChatId(): string {
  try {
    const existing = localStorage.getItem(CHAT_ID_KEY);
    if (existing && existing.length >= 12 && VALIDATION_LIMITS.ID_REGEX.test(existing)) {
      return existing;
    }
    const fresh =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? `chat_${crypto.randomUUID().replace(/-/g, '')}`
        : `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(CHAT_ID_KEY, fresh);
    return fresh;
  } catch {
    return `chat_${Date.now().toString(36)}_session`;
  }
}

interface SupportDrawerProps {
  open: boolean;
  settings: StorePaymentSettings;
  defaultCustomerName?: string;
  onClose: () => void;
}

export function SupportDrawer({
  open,
  settings,
  defaultCustomerName,
  onClose,
}: SupportDrawerProps) {
  const [chatId] = useState<string>(() => getOrCreateChatId());
  const [customerName, setCustomerName] = useState<string>(() => {
    try {
      return localStorage.getItem(CHAT_NAME_KEY) || defaultCustomerName || '';
    } catch {
      return defaultCustomerName || '';
    }
  });
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (defaultCustomerName && !customerName.trim()) {
      setCustomerName(defaultCustomerName);
    }
  }, [defaultCustomerName]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_NAME_KEY, customerName);
    } catch {
      // Ignore storage errors
    }
  }, [customerName]);

  useEffect(() => {
    if (!open || !chatId) return;

    const messagesPath = `supportChats/${chatId}/messages`;
    const q = query(
      collection(db, messagesPath),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: SupportMessage[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SupportMessage, 'id'>),
        }));
        setChatError(null);
        setMessages(list);
      },
      (error) => {
        // Ignore expected permission error before the first message creates the parent chat doc
        if (error.code === 'permission-denied') {
          setMessages([]);
          return;
        }
        try {
          handleFirestoreError(error, OperationType.LIST, messagesPath);
        } catch {
          setChatError('Unable to sync live chat messages right now.');
        }
      }
    );

    return unsubscribe;
  }, [open, chatId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  if (!open) return null;

  const cleanWa = sanitizeWhatsAppNumber(settings.whatsappNumber);
  const waSupportUrl = `https://wa.me/${cleanWa}?text=${encodeURIComponent(
    `Hello ${settings.storeName} Support, I need help with an order.`
  )}`;

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    setChatError(null);

    const text = draftText.trim();
    if (!text) return;
    if (text.length > VALIDATION_LIMITS.CHAT_MESSAGE_MAX) {
      setChatError('Message must be under 1000 characters.');
      return;
    }

    const senderLabel = (customerName.trim() || 'Guest Customer').slice(
      0,
      VALIDATION_LIMITS.CHAT_NAME_MAX
    );

    setSending(true);
    const msgId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      await setDoc(doc(db, 'supportChats', chatId), {
        chatId,
        customerName: senderLabel,
        lastMessage: text.slice(0, 500),
        unreadByOwner: true,
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'supportChats', chatId, 'messages', msgId), {
        sender: 'customer',
        senderName: senderLabel,
        text,
        createdAt: serverTimestamp(),
      });

      setDraftText('');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `supportChats/${chatId}`);
      } catch {
        setChatError('Could not send message. Please try again or reach us via WhatsApp.');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
      <div
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-black/10"
        role="dialog"
        aria-modal="true"
        aria-label="Customer Support"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-black/10 flex items-center justify-between shrink-0">
          <div>
            <p className="text-xs font-medium text-[#0F5132]">Direct Store Help</p>
            <h2 className="font-[var(--font-display)] text-xl font-semibold text-[#141413]">
              Customer Support
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close customer support"
            onClick={onClose}
            className="p-2 text-[#52504B] hover:text-[#141413] border border-black/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Company Contact Details */}
        <div className="px-6 py-4 bg-[#F7F7F5] border-b border-black/10 space-y-3 shrink-0">
          <p className="text-xs font-semibold text-[#141413]">
            {settings.storeName} Contact Details
          </p>

          <div className="space-y-2.5 text-xs text-[#52504B]">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
              <div>
                <span className="block text-[11px] text-[#66645E]">Company Address</span>
                <span className="text-[#141413] font-medium">
                  {settings.companyAddress || 'Address available on request'}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-[#0F5132] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="block text-[11px] text-[#66645E]">Support Email</span>
                <a
                  href={`mailto:${settings.supportEmail || 'mohemdrasen429@gmail.com'}`}
                  className="text-[#141413] font-medium hover:text-[#0F5132] hover:underline break-all"
                >
                  {settings.supportEmail || 'mohemdrasen429@gmail.com'}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MessageCircle className="w-4 h-4 text-[#128C7E] shrink-0 mt-0.5" />
              <div className="flex-1 flex items-center justify-between gap-2">
                <div>
                  <span className="block text-[11px] text-[#66645E]">WhatsApp Support</span>
                  <span className="font-[var(--font-mono)] text-[#141413] font-medium">
                    +{cleanWa}
                  </span>
                </div>
                <a
                  href={waSupportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#128C7E] hover:bg-[#0E7065] text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                >
                  <span>WhatsApp</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Live Direct Chat Section */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-6 py-3 border-b border-black/10 flex items-center justify-between shrink-0">
            <span className="text-xs font-semibold text-[#141413]">
              Live Chat with {settings.storeName} Owner
            </span>
            <span className="text-[11px] text-[#66645E]">Direct reply</span>
          </div>

          <div className="px-6 py-2.5 border-b border-black/5 shrink-0">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Your name (optional, e.g. Priya)"
              aria-label="Your name for support chat"
              className="w-full px-3 py-1.5 text-xs bg-[#F7F7F5] border border-black/10 focus:outline-none focus:border-[#0F5132]"
            />
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 bg-white">
            {messages.length === 0 ? (
              <div className="py-10 text-center space-y-1.5">
                <p className="text-xs font-medium text-[#141413]">
                  Start a direct conversation
                </p>
                <p className="text-xs text-[#66645E]">
                  Ask about product sizes, colors, shipping, or your Order ID. The store owner
                  replies directly here.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isCustomer = msg.sender === 'customer';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[10px] text-[#66645E] mb-1">
                      {isCustomer ? msg.senderName : `${settings.storeName} Owner`}
                    </span>
                    <div
                      className={`max-w-[85%] px-3.5 py-2.5 text-xs leading-relaxed break-words ${
                        isCustomer
                          ? 'bg-[#0F5132] text-white'
                          : 'bg-[#F7F7F5] text-[#141413] border border-black/10'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Message Input */}
          <form
            onSubmit={handleSendMessage}
            className="p-4 border-t border-black/10 bg-[#F7F7F5] space-y-2 shrink-0"
          >
            {chatError && <p className="text-[11px] text-rose-700">{chatError}</p>}
            <div className="flex gap-2">
              <input
                type="text"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder="Type your message to the seller..."
                aria-label="Message to store owner"
                className="flex-1 px-3.5 py-2.5 text-xs bg-white border border-black/15 focus:outline-none focus:border-[#0F5132]"
              />
              <button
                type="submit"
                disabled={sending || !draftText.trim()}
                aria-label="Send message"
                className="px-4 py-2.5 bg-[#0F5132] text-white text-xs font-semibold hover:bg-[#0B3D26] disabled:opacity-45 transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
