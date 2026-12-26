export const FREE_DELIVERY_THRESHOLD_INR = 499;
export const STANDARD_DELIVERY_FEE_INR = 49;
export const EXPRESS_DELIVERY_FEE_INR = 99;

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function calculateDiscountPercent(price: number, mrp: number): number {
  if (!Number.isFinite(price) || !Number.isFinite(mrp) || mrp <= 0 || price >= mrp) {
    return 0;
  }
  return Math.round(((mrp - price) / mrp) * 100);
}

export interface CartCalculationLine {
  price: number;
  mrp: number;
  quantity: number;
  isActive?: boolean;
  stock?: number;
}

export function calculateCartTotals(
  items: CartCalculationLine[],
  deliveryOption: 'standard_demo' | 'express_demo' = 'standard_demo'
) {
  let itemCount = 0;
  let totalUnits = 0;
  let subtotal = 0;
  let mrpTotal = 0;

  for (const item of items) {
    if (item.isActive === false) continue;
    const qty = Math.max(0, Math.floor(item.quantity));
    if (qty === 0) continue;
    const price = Math.max(0, Math.round(item.price));
    const mrp = Math.max(price, Math.round(item.mrp || price));
    itemCount += 1;
    totalUnits += qty;
    subtotal += price * qty;
    mrpTotal += mrp * qty;
  }

  const totalSavings = Math.max(0, mrpTotal - subtotal);
  let deliveryFee = 0;
  if (totalUnits > 0) {
    if (deliveryOption === 'express_demo') {
      deliveryFee = EXPRESS_DELIVERY_FEE_INR;
    } else {
      deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD_INR ? 0 : STANDARD_DELIVERY_FEE_INR;
    }
  }

  const grandTotal = subtotal + deliveryFee;

  return {
    itemCount,
    totalUnits,
    subtotal,
    mrpTotal,
    totalSavings,
    deliveryFee,
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD_INR,
    grandTotal,
  };
}

export type SortOption = 'popularity' | 'price_asc' | 'price_desc' | 'rating' | 'newest';

export interface CatalogFilterState {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStock?: boolean;
  minDiscount?: number;
  sort?: SortOption;
  page?: number;
  limit?: number;
}

const VALID_SORTS = new Set<SortOption>(['popularity', 'price_asc', 'price_desc', 'rating', 'newest']);

export function parseCatalogQuery(search: string): CatalogFilterState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const state: CatalogFilterState = {};

  const q = params.get('q')?.trim();
  if (q) state.q = q;

  const category = params.get('category')?.trim();
  if (category) state.category = category;

  const brand = params.get('brand')?.trim();
  if (brand) state.brand = brand;

  const minPriceRaw = params.get('minPrice');
  if (minPriceRaw !== null && minPriceRaw !== '') {
    const num = Number(minPriceRaw);
    if (Number.isFinite(num) && num >= 0) state.minPrice = Math.floor(num);
  }

  const maxPriceRaw = params.get('maxPrice');
  if (maxPriceRaw !== null && maxPriceRaw !== '') {
    const num = Number(maxPriceRaw);
    if (Number.isFinite(num) && num >= 0) state.maxPrice = Math.floor(num);
  }

  const minRatingRaw = params.get('minRating');
  if (minRatingRaw !== null && minRatingRaw !== '') {
    const num = Number(minRatingRaw);
    if (Number.isFinite(num) && num >= 1 && num <= 5) state.minRating = num;
  }

  const inStockRaw = params.get('inStock');
  if (inStockRaw === 'true' || inStockRaw === '1') {
    state.inStock = true;
  }

  const minDiscountRaw = params.get('minDiscount');
  if (minDiscountRaw !== null && minDiscountRaw !== '') {
    const num = Number(minDiscountRaw);
    if (Number.isFinite(num) && num > 0 && num <= 90) state.minDiscount = Math.floor(num);
  }

  const sortRaw = params.get('sort') as SortOption | null;
  if (sortRaw && VALID_SORTS.has(sortRaw)) {
    state.sort = sortRaw;
  } else {
    state.sort = 'popularity';
  }

  const pageRaw = params.get('page');
  const pageNum = pageRaw ? Number(pageRaw) : 1;
  state.page = Number.isInteger(pageNum) && pageNum >= 1 ? pageNum : 1;

  const limitRaw = params.get('limit');
  const limitNum = limitRaw ? Number(limitRaw) : 24;
  state.limit = Number.isInteger(limitNum) && limitNum >= 1 && limitNum <= 60 ? limitNum : 24;

  return state;
}

export function buildCatalogQuery(state: CatalogFilterState): string {
  const params = new URLSearchParams();
  if (state.q?.trim()) params.set('q', state.q.trim());
  if (state.category?.trim()) params.set('category', state.category.trim());
  if (state.brand?.trim()) params.set('brand', state.brand.trim());
  if (state.minPrice !== undefined && state.minPrice >= 0) params.set('minPrice', String(state.minPrice));
  if (state.maxPrice !== undefined && state.maxPrice >= 0) params.set('maxPrice', String(state.maxPrice));
  if (state.minRating !== undefined && state.minRating >= 1) params.set('minRating', String(state.minRating));
  if (state.inStock) params.set('inStock', 'true');
  if (state.minDiscount !== undefined && state.minDiscount > 0) params.set('minDiscount', String(state.minDiscount));
  if (state.sort && state.sort !== 'popularity') params.set('sort', state.sort);
  if (state.page && state.page > 1) params.set('page', String(state.page));
  if (state.limit && state.limit !== 24) params.set('limit', String(state.limit));
  return params.toString();
}

export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (password.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, reason: 'Password must include both letters and numbers.' };
  }
  return { valid: true };
}

export function canCancelOrder(status: string): boolean {
  return status === 'placed' || status === 'confirmed';
}

export interface TrackingHistoryInput {
  status: string;
  note: string;
  timestamp: string;
  actorName?: string;
}

export interface OrderTrackingInput {
  orderNumber: string;
  status: string;
  deliveryOption: 'standard_demo' | 'express_demo' | string;
  createdAt: string;
  statusHistory: TrackingHistoryInput[];
}

export interface TrackingMilestone {
  status: string;
  label: string;
  description: string;
  state: 'completed' | 'current' | 'upcoming' | 'cancelled';
  timestamp?: string;
  actorName?: string;
}

export interface OrderTrackingSummary {
  isCancelled: boolean;
  isDelivered: boolean;
  currentStatusLabel: string;
  currentStepNumber: number;
  totalSteps: number;
  progressPercent: number;
  shipmentRef: string;
  deliveryTierLabel: string;
  estimatedDeliveryText: string;
  milestones: TrackingMilestone[];
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  placed: 'Order Placed',
  confirmed: 'Confirmed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const ORDER_DELIVERY_STAGES: {
  status: 'placed' | 'confirmed' | 'packed' | 'shipped' | 'delivered';
  label: string;
  defaultDescription: string;
}[] = [
  {
    status: 'placed',
    label: 'Order Placed',
    defaultDescription: 'Order received and inventory reserved.',
  },
  {
    status: 'confirmed',
    label: 'Confirmed',
    defaultDescription: 'Seller verified stock and accepted the order.',
  },
  {
    status: 'packed',
    label: 'Packed',
    defaultDescription: 'Items inspected, packed, and labeled for dispatch.',
  },
  {
    status: 'shipped',
    label: 'Shipped',
    defaultDescription: 'Dispatched from fulfillment hub and in transit.',
  },
  {
    status: 'delivered',
    label: 'Delivered',
    defaultDescription: 'Delivered to recipient at the shipping address.',
  },
];

function formatShortDemoDate(date: Date): string {
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function buildOrderTrackingSummary(order: OrderTrackingInput): OrderTrackingSummary {
  const historyMap = new Map<string, TrackingHistoryInput>();
  for (const event of order.statusHistory || []) {
    historyMap.set(event.status, event);
  }

  const isExpress = order.deliveryOption === 'express_demo';
  const deliveryTierLabel = isExpress ? 'Express Demo Delivery' : 'Standard Demo Delivery';
  const shipmentRef = `TRK-${order.orderNumber}`;
  const isCancelled = order.status === 'cancelled';
  const isDelivered = order.status === 'delivered';
  const currentStatusLabel = ORDER_STATUS_LABELS[order.status] || order.status;

  if (isCancelled) {
    const cancelEvent = historyMap.get('cancelled');
    const milestones: TrackingMilestone[] = [];
    for (const stage of ORDER_DELIVERY_STAGES) {
      const ev = historyMap.get(stage.status);
      if (ev) {
        milestones.push({
          status: stage.status,
          label: stage.label,
          description: ev.note || stage.defaultDescription,
          state: 'completed',
          timestamp: ev.timestamp,
          actorName: ev.actorName,
        });
      }
    }
    milestones.push({
      status: 'cancelled',
      label: 'Cancelled',
      description: cancelEvent?.note || 'Order cancelled and reserved stock restored.',
      state: 'cancelled',
      timestamp: cancelEvent?.timestamp || order.createdAt,
      actorName: cancelEvent?.actorName,
    });

    return {
      isCancelled: true,
      isDelivered: false,
      currentStatusLabel,
      currentStepNumber: milestones.length,
      totalSteps: milestones.length,
      progressPercent: 100,
      shipmentRef,
      deliveryTierLabel,
      estimatedDeliveryText: 'Order cancelled — inventory restored to catalog',
      milestones,
    };
  }

  const activeIdx = Math.max(
    0,
    ORDER_DELIVERY_STAGES.findIndex((s) => s.status === order.status)
  );

  const milestones: TrackingMilestone[] = ORDER_DELIVERY_STAGES.map((stage, idx) => {
    const ev = historyMap.get(stage.status);
    let state: TrackingMilestone['state'];
    if (isDelivered || idx < activeIdx) {
      state = 'completed';
    } else if (idx === activeIdx) {
      state = 'current';
    } else {
      state = 'upcoming';
    }
    return {
      status: stage.status,
      label: stage.label,
      description: ev?.note || stage.defaultDescription,
      state,
      timestamp: ev?.timestamp,
      actorName: ev?.actorName,
    };
  });

  const currentStepNumber = activeIdx + 1;
  const totalSteps = ORDER_DELIVERY_STAGES.length;
  const progressPercent = Math.round((currentStepNumber / totalSteps) * 100);

  let estimatedDeliveryText: string;
  const deliveredEv = historyMap.get('delivered');
  if (isDelivered && deliveredEv?.timestamp) {
    estimatedDeliveryText = `Delivered on ${formatShortDemoDate(new Date(deliveredEv.timestamp))} (demo simulation)`;
  } else {
    const createdMs = new Date(order.createdAt).getTime();
    const baseTime = Number.isFinite(createdMs) ? createdMs : Date.now();
    const minDays = isExpress ? 1 : 2;
    const maxDays = isExpress ? 2 : 4;
    const etaStart = new Date(baseTime + minDays * 86_400_000);
    const etaEnd = new Date(baseTime + maxDays * 86_400_000);
    estimatedDeliveryText = `Estimated ${formatShortDemoDate(etaStart)} – ${formatShortDemoDate(etaEnd)} (configurable demo SLA)`;
  }

  return {
    isCancelled: false,
    isDelivered,
    currentStatusLabel,
    currentStepNumber,
    totalSteps,
    progressPercent,
    shipmentRef,
    deliveryTierLabel,
    estimatedDeliveryText,
    milestones,
  };
}

export interface PincodeDeliveryEstimate {
  valid: boolean;
  pincode: string;
  zoneLabel: string;
  estimatedText: string;
  codAvailable: boolean;
  error?: string;
}

const PINCODE_ZONES: Record<string, { zoneLabel: string; minDays: number; maxDays: number }> = {
  '1': { zoneLabel: 'Delhi NCR & North Zone', minDays: 2, maxDays: 3 },
  '2': { zoneLabel: 'Uttar Pradesh & Uttarakhand', minDays: 2, maxDays: 4 },
  '3': { zoneLabel: 'Rajasthan & Gujarat', minDays: 2, maxDays: 4 },
  '4': { zoneLabel: 'Maharashtra & Goa', minDays: 1, maxDays: 3 },
  '5': { zoneLabel: 'Karnataka, Telangana & AP', minDays: 1, maxDays: 2 },
  '6': { zoneLabel: 'Tamil Nadu & Kerala', minDays: 2, maxDays: 3 },
  '7': { zoneLabel: 'West Bengal & East Zone', minDays: 2, maxDays: 4 },
  '8': { zoneLabel: 'Bihar & Jharkhand', minDays: 3, maxDays: 5 },
};

export function checkPincodeDelivery(rawPincode: string, baseDate = new Date()): PincodeDeliveryEstimate {
  const pincode = rawPincode.trim();
  if (!/^[1-8][0-9]{5}$/.test(pincode)) {
    return {
      valid: false,
      pincode,
      zoneLabel: '',
      estimatedText: '',
      codAvailable: false,
      error: 'Enter a valid 6-digit Indian pincode (e.g., 560038 or 400051).',
    };
  }

  const zone = PINCODE_ZONES[pincode[0]] || { zoneLabel: 'All-India Serviceable', minDays: 2, maxDays: 4 };
  const etaStart = new Date(baseDate.getTime() + zone.minDays * 86_400_000);
  const etaEnd = new Date(baseDate.getTime() + zone.maxDays * 86_400_000);

  return {
    valid: true,
    pincode,
    zoneLabel: zone.zoneLabel,
    estimatedText: `Delivery by ${formatShortDemoDate(etaStart)} – ${formatShortDemoDate(etaEnd)} (${zone.zoneLabel})`,
    codAvailable: true,
  };
}

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
