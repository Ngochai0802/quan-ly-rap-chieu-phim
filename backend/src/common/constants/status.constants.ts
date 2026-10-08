export const ORDER_STATUS = {
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const PAID_ORDER_STATUSES = [
  ORDER_STATUS.COMPLETED,
] as const;

export const SEAT_STATUS = {
  AVAILABLE: 0,
  LOCKED: 1,
  SOLD: 2,
  BROKEN: 3,
} as const;

