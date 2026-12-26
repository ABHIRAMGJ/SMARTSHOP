import { create } from 'zustand';
import { apiRequest, setMemoryToken } from '../api/client';
import type { CartItem, CartTotals, User } from '../types/marketplace';
import { calculateCartTotals } from '../utils/commerce';

const GUEST_CART_STORAGE_KEY = 'smartshop_guest_cart_v1';

interface GuestCartLine {
  productId: string;
  quantity: number;
}

function readGuestCart(): GuestCartLine[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is GuestCartLine =>
        x && typeof x.productId === 'string' && typeof x.quantity === 'number' && x.quantity > 0
    );
  } catch {
    return [];
  }
}

function writeGuestCart(lines: GuestCartLine[]): void {
  try {
    localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Ignore storage quota issues
  }
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface MarketplaceState {
  user: User | null;
  authReady: boolean;
  cartItems: CartItem[];
  cartTotals: CartTotals;
  wishlistIds: string[];
  toasts: ToastMessage[];

  showToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;

  initSession: () => Promise<void>;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;

  login: (email: string, password: string) => Promise<{ user: User; redirectTo: string }>;
  register: (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
  }) => Promise<{ user: User; redirectTo: string }>;
  claimAdmin: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<{ user: User; redirectTo: string }>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;

  addToCart: (productId: string, quantity?: number) => Promise<void>;
  updateCartQty: (productId: string, quantity: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
}

const EMPTY_TOTALS: CartTotals = calculateCartTotals([]);

export const useStore = create<MarketplaceState>((set, get) => ({
  user: null,
  authReady: false,
  cartItems: [],
  cartTotals: EMPTY_TOTALS,
  wishlistIds: [],
  toasts: [],

  showToast: (text, tone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3600);
  },

  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  setUser: (user) => set({ user }),

  initSession: async () => {
    try {
      const { data } = await apiRequest<{ user: User | null }>('/auth/me');
      set({ user: data.user, authReady: true });
      await get().refreshCart();
      if (data.user) {
        await get().refreshWishlist();
      } else {
        set({ wishlistIds: [] });
      }
    } catch {
      set({ user: null, authReady: true });
      await get().refreshCart();
    }
  },

  refreshCart: async () => {
    const user = get().user;
    if (user) {
      try {
        const { data } = await apiRequest<{ items: CartItem[]; totals: CartTotals }>('/cart');
        set({ cartItems: data.items, cartTotals: data.totals });
      } catch {
        // Keep current state on transient failure
      }
      return;
    }

    const guestLines = readGuestCart();
    if (guestLines.length === 0) {
      set({ cartItems: [], cartTotals: EMPTY_TOTALS });
      return;
    }
    try {
      const { data } = await apiRequest<{ items: CartItem[]; totals: CartTotals }>('/cart/hydrate', {
        method: 'POST',
        body: JSON.stringify({ items: guestLines }),
      });
      set({ cartItems: data.items, cartTotals: data.totals });
    } catch {
      // Ignore transient hydration error
    }
  },

  refreshWishlist: async () => {
    if (!get().user) {
      set({ wishlistIds: [] });
      return;
    }
    try {
      const { data } = await apiRequest<{ items: { id: string }[] }>('/wishlist');
      set({ wishlistIds: data.items.map((p) => p.id) });
    } catch {
      // Ignore
    }
  },

  login: async (email, password) => {
    const { data } = await apiRequest<{ user: User; token: string; redirectTo: string }>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    setMemoryToken(data.token);
    set({ user: data.user });

    // Merge guest cart safely if any items exist
    const guestLines = readGuestCart();
    if (guestLines.length > 0 && data.user.role === 'customer') {
      try {
        const merged = await apiRequest<{ items: CartItem[]; totals: CartTotals }>('/cart/merge', {
          method: 'POST',
          body: JSON.stringify({ items: guestLines }),
        });
        writeGuestCart([]);
        set({ cartItems: merged.data.items, cartTotals: merged.data.totals });
      } catch {
        await get().refreshCart();
      }
    } else {
      if (guestLines.length > 0) writeGuestCart([]);
      await get().refreshCart();
    }

    await get().refreshWishlist();
    return { user: data.user, redirectTo: data.redirectTo };
  },

  register: async (payload) => {
    const { data } = await apiRequest<{ user: User; token: string; redirectTo: string }>(
      '/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    setMemoryToken(data.token);
    set({ user: data.user });

    const guestLines = readGuestCart();
    if (guestLines.length > 0) {
      try {
        const merged = await apiRequest<{ items: CartItem[]; totals: CartTotals }>('/cart/merge', {
          method: 'POST',
          body: JSON.stringify({ items: guestLines }),
        });
        writeGuestCart([]);
        set({ cartItems: merged.data.items, cartTotals: merged.data.totals });
      } catch {
        await get().refreshCart();
      }
    } else {
      await get().refreshCart();
    }

    await get().refreshWishlist();
    return { user: data.user, redirectTo: data.redirectTo };
  },

  claimAdmin: async (payload) => {
    const { data } = await apiRequest<{ user: User; token: string; redirectTo: string }>(
      '/auth/claim-admin',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    setMemoryToken(data.token);
    set({ user: data.user, wishlistIds: [], cartItems: [], cartTotals: EMPTY_TOTALS });
    return { user: data.user, redirectTo: data.redirectTo };
  },

  logout: async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local state regardless
    }
    setMemoryToken(null);
    set({ user: null, wishlistIds: [], cartItems: [], cartTotals: EMPTY_TOTALS });
    await get().refreshCart();
    get().showToast('Signed out securely.', 'info');
  },

  addToCart: async (productId, quantity = 1) => {
    const user = get().user;
    if (user) {
      const { data } = await apiRequest<{ items: CartItem[]; totals: CartTotals }>('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity }),
      });
      set({ cartItems: data.items, cartTotals: data.totals });
      get().showToast('Added to cart.', 'success');
      return;
    }

    const lines = readGuestCart();
    const existing = lines.find((l) => l.productId === productId);
    if (existing) {
      existing.quantity = Math.min(20, existing.quantity + quantity);
    } else {
      lines.push({ productId, quantity: Math.min(20, quantity) });
    }
    writeGuestCart(lines);
    await get().refreshCart();
    get().showToast('Added to cart (saved locally for guest session).', 'success');
  },

  updateCartQty: async (productId, quantity) => {
    const user = get().user;
    if (user) {
      const { data } = await apiRequest<{ items: CartItem[]; totals: CartTotals }>(
        `/cart/items/${encodeURIComponent(productId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ quantity }),
        }
      );
      set({ cartItems: data.items, cartTotals: data.totals });
      return;
    }

    let lines = readGuestCart();
    if (quantity <= 0) {
      lines = lines.filter((l) => l.productId !== productId);
    } else {
      lines = lines.map((l) => (l.productId === productId ? { ...l, quantity } : l));
    }
    writeGuestCart(lines);
    await get().refreshCart();
  },

  removeFromCart: async (productId) => {
    const user = get().user;
    if (user) {
      const { data } = await apiRequest<{ items: CartItem[]; totals: CartTotals }>(
        `/cart/items/${encodeURIComponent(productId)}`,
        { method: 'DELETE' }
      );
      set({ cartItems: data.items, cartTotals: data.totals });
      get().showToast('Removed from cart.', 'info');
      return;
    }

    const lines = readGuestCart().filter((l) => l.productId !== productId);
    writeGuestCart(lines);
    await get().refreshCart();
    get().showToast('Removed from cart.', 'info');
  },

  toggleWishlist: async (productId) => {
    const user = get().user;
    if (!user) {
      get().showToast('Sign in to save items to your wishlist.', 'info');
      return;
    }
    const isSaved = get().wishlistIds.includes(productId);
    if (isSaved) {
      await apiRequest(`/wishlist/${encodeURIComponent(productId)}`, { method: 'DELETE' });
      set((s) => ({ wishlistIds: s.wishlistIds.filter((id) => id !== productId) }));
      get().showToast('Removed from wishlist.', 'info');
    } else {
      await apiRequest(`/wishlist/${encodeURIComponent(productId)}`, { method: 'POST' });
      set((s) => ({ wishlistIds: [...s.wishlistIds, productId] }));
      get().showToast('Saved to wishlist.', 'success');
    }
  },
}));
