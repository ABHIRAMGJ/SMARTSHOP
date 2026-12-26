import type { Product } from '../types/marketplace';

const RECENTLY_VIEWED_KEY = 'swami_recently_viewed_v1';
const MAX_RECENT_ITEMS = 8;

export function readRecentlyViewedProducts(): Product[] {
  try {
    const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Product =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.slug === 'string' &&
        typeof item.title === 'string' &&
        typeof item.price === 'number'
    );
  } catch {
    return [];
  }
}

export function recordRecentlyViewedProduct(product: Product): void {
  try {
    const existing = readRecentlyViewedProducts().filter((p) => p.id !== product.id);
    const next = [product, ...existing].slice(0, MAX_RECENT_ITEMS);
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}
