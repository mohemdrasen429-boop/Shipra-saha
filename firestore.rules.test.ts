/**
 * Security Rules Specification Verification Matrix for SHIPRA Storefront
 * Verifies the "Dirty Dozen" adversarial payloads against Firestore rules invariants.
 */

export interface DirtyPayloadCase {
  id: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: 'guest' | 'unverified_spoof' | 'admin';
  payload: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED' | 'ALLOWED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: DirtyPayloadCase[] = [
  {
    id: 'DD-01-non-admin-qr-hijack',
    collection: 'storeSettings/payment',
    operation: 'update',
    actor: 'guest',
    payload: { upiId: 'attacker@upi', qrMode: 'auto_upi' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isAdmin() gate on storeSettings write',
  },
  {
    id: 'DD-02-ghost-field-order',
    collection: 'orders/ORD-100001',
    operation: 'create',
    actor: 'guest',
    payload: { orderId: 'ORD-100001', isVerified: true, status: 'awaiting_payment' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isValidOrder() data.keys().hasOnly(...) check',
  },
  {
    id: 'DD-03-self-confirmed-order',
    collection: 'orders/ORD-100002',
    operation: 'create',
    actor: 'guest',
    payload: { orderId: 'ORD-100002', status: 'confirmed', paymentMethod: 'prepaid_upi_qr' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: "incoming().status == 'awaiting_payment'",
  },
  {
    id: 'DD-04-cod-bypass',
    collection: 'orders/ORD-100003',
    operation: 'create',
    actor: 'guest',
    payload: { orderId: 'ORD-100003', status: 'awaiting_payment', paymentMethod: 'cod' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: "data.paymentMethod == 'prepaid_upi_qr'",
  },
  {
    id: 'DD-05-order-pii-list-scrape',
    collection: 'orders',
    operation: 'list',
    actor: 'guest',
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if isAdmin()',
  },
  {
    id: 'DD-06-order-pii-get-read',
    collection: 'orders/ORD-100001',
    operation: 'get',
    actor: 'guest',
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'allow get: if isAdmin() && isValidId(orderId)',
  },
  {
    id: 'DD-07-timestamp-forgery',
    collection: 'orders/ORD-100004',
    operation: 'create',
    actor: 'guest',
    payload: { orderId: 'ORD-100004', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time',
  },
  {
    id: 'DD-08-orphan-order-no-status',
    collection: 'orders/ORD-100005',
    operation: 'create',
    actor: 'guest',
    payload: { orderId: 'ORD-100005', status: 'awaiting_payment' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'existsAfter(/databases/$(database)/documents/orderStatuses/$(orderId))',
  },
  {
    id: 'DD-09-path-id-poisoning',
    collection: 'orders/bad$id..',
    operation: 'create',
    actor: 'guest',
    payload: { orderId: 'bad$id..' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(orderId)',
  },
  {
    id: 'DD-10-unbounded-items-array',
    collection: 'orders/ORD-100006',
    operation: 'create',
    actor: 'guest',
    payload: { orderId: 'ORD-100006', itemsCount: 100 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'data.items.size() <= 30',
  },
  {
    id: 'DD-11-unverified-admin-spoof',
    collection: 'storeSettings/payment',
    operation: 'update',
    actor: 'unverified_spoof',
    payload: { upiId: 'spoof@upi' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'request.auth.token.email_verified == true',
  },
  {
    id: 'DD-12-privilege-escalation',
    collection: 'admins/attackerUid',
    operation: 'create',
    actor: 'guest',
    payload: { email: 'attacker@example.com', role: 'admin' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedBy: 'allow create, update: if isAdmin()',
  },
];
