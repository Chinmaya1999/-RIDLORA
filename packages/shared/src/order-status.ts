import type { OrderStatus } from '@platform/types';

const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_PAYMENT: ['PAYMENT_CONFIRMED', 'PAYMENT_FAILED', 'CANCELLED'],
  PAYMENT_FAILED: ['PENDING_PAYMENT', 'PAYMENT_CONFIRMED', 'CANCELLED'],
  PAYMENT_CONFIRMED: ['ARTWORK_REVIEW', 'PRODUCTION', 'PACKED', 'CANCELLED'],
  ARTWORK_REVIEW: ['ARTWORK_APPROVED', 'CANCELLED'],
  ARTWORK_APPROVED: ['PRODUCTION', 'CANCELLED'],
  PRODUCTION: ['QUALITY_CHECK'],
  QUALITY_CHECK: ['PACKED', 'PRODUCTION'],
  PACKED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'RETURNED'],
  DELIVERED: ['RETURN_REQUESTED'],
  RETURN_REQUESTED: ['RETURNED', 'DELIVERED'],
  RETURNED: ['REFUND_PROCESSING'],
  CANCELLED: ['REFUND_PROCESSING'],
  REFUND_PROCESSING: ['REFUNDED'],
  REFUNDED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus, order: { hasCustomItems: boolean }): boolean {
  if (!TRANSITIONS[from].includes(to)) return false;
  // Custom artwork must be reviewed; stock-only orders have nothing to review or produce.
  if (from === 'PAYMENT_CONFIRMED') {
    if (order.hasCustomItems) return to === 'ARTWORK_REVIEW' || to === 'CANCELLED';
    return to !== 'ARTWORK_REVIEW';
  }
  return true;
}
