export type OrderStatus = 'completed' | 'refunded';

export interface OrderItemSnapshot {
  productId: string;
  sku: string;
  title: string;
  imageUrl: string | null;
  quantity: number;
  unitPriceCents: number;
  unitCostCents: number;
  lineTotalCents: number;
  lineCostCents: number;
}

export interface ShippingAddress {
  fullName: string;
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  userEmail: string;
  userName: string;
  status: OrderStatus;
  items: OrderItemSnapshot[];
  subtotalCents: number;
  totalCents: number;
  totalCostCents: number;
  shippingAddress: ShippingAddress;
  notes: string;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
  refundedAt?: string;
  refundReason?: string;
}

export interface CheckoutPayload {
  items: Array<{ productId: string; quantity: number }>;
  shippingAddress: ShippingAddress;
  notes: string;
}
