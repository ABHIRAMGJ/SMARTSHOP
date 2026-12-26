export type UserRole = 'customer' | 'admin';
export type UserStatus = 'active' | 'suspended' | 'deletion_requested';

export interface Address {
  id: string;
  userId: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  lastLoginAt?: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  iconName: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
}

export interface ProductSpec {
  key: string;
  value: string;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  sku: string;
  description: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  brand: string;
  images: string[];
  price: number;
  mrp: number;
  discountPercent: number;
  stock: number;
  highlights: string[];
  specifications: ProductSpec[];
  tags: string[];
  sellerName: string;
  deliveryNote: string;
  ratingAvg: number;
  ratingCount: number;
  popularityScore: number;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  title: string;
  body: string;
  isVerifiedPurchase: boolean;
  moderationStatus: 'approved' | 'pending' | 'hidden';
  createdAt: string;
}

export interface CartItem {
  productId: string;
  slug: string;
  title: string;
  brand: string;
  imageUrl: string;
  price: number;
  mrp: number;
  discountPercent: number;
  stock: number;
  isActive: boolean;
  quantity: number;
}

export interface CartTotals {
  itemCount: number;
  totalUnits: number;
  subtotal: number;
  mrpTotal: number;
  totalSavings: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  grandTotal: number;
}

export interface OrderItemSnapshot {
  productId: string;
  slug: string;
  sku: string;
  title: string;
  brand: string;
  imageUrl: string;
  unitPrice: number;
  unitMrp: number;
  quantity: number;
  lineTotal: number;
}

export type OrderStatus = 'placed' | 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderStatusEvent {
  status: OrderStatus;
  note: string;
  timestamp: string;
  actorName?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  addressSnapshot: {
    label: string;
    fullName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  items: OrderItemSnapshot[];
  deliveryOption: 'standard_demo' | 'express_demo';
  subtotal: number;
  deliveryFee: number;
  taxAmount: number;
  total: number;
  status: OrderStatus;
  statusHistory: OrderStatusEvent[];
  simulatedPaymentState: 'demo_paid_simulation';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  placement: 'hero' | 'strip';
  imageUrl: string;
  targetRoute: string;
  sortOrder: number;
  isActive: boolean;
  startsAt?: string;
  endsAt?: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  resource: string;
  resourceId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface CatalogFacets {
  brands: { name: string; count: number }[];
  categories: { slug: string; name: string; count: number }[];
  priceRange: { min: number; max: number };
}

export interface AdminMetrics {
  totalRevenue: number;
  totalOrders: number;
  activeProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  totalCustomers: number;
  pendingReviews: number;
  ordersByStatus: { status: string; count: number }[];
  revenueByCategory: { categoryName: string; revenue: number; units: number }[];
  recentOrders: Order[];
}
