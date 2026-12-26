import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../store/useStore';
import type { Product } from '../types/marketplace';

export function WishlistPage() {
  const user = useStore((s) => s.user);
  const authReady = useStore((s) => s.authReady);
  const wishlistIds = useStore((s) => s.wishlistIds);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!user) {
        setProducts([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const { data } = await apiRequest<{ items: Product[] }>('/wishlist');
        setProducts(data.items);
      } finally {
        setLoading(false);
      }
    }
    if (authReady) {
      load();
    }
  }, [user, authReady, wishlistIds.length]);

  if (!authReady || loading) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="h-64 bg-white border border-[#E4DFD3] rounded-lg animate-pulse" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#E4DFD3] rounded-lg p-10 text-center">
          <Heart className="w-10 h-10 text-[#C9A45D] mx-auto" />
          <h1 className="mt-3 font-editorial text-2xl font-semibold text-[#12201E]">Sign in to view your Wishlist</h1>
          <p className="mt-1.5 text-sm text-[#52605D]">
            Wishlists are synced to your SWAMI account across sessions.
          </p>
          <Link
            to="/login?returnTo=/wishlist"
            className="mt-5 inline-block px-5 py-2.5 text-sm font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
          >
            Sign In
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Saved Wishlist</h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{products.length} saved items</p>
        </div>
        <Link to="/products" className="text-sm font-bold text-[#122D2B] hover:text-[#B58E44] hover:underline">
          Browse Catalog
        </Link>
      </div>

      {products.length === 0 ? (
        <div className="bg-white border border-[#E4DFD3] rounded-xl p-12 text-center">
          <p className="text-sm text-[#52605D]">You have not saved any products yet.</p>
          <Link
            to="/products"
            className="mt-4 inline-block px-4 py-2 text-xs font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B]"
          >
            Discover Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </main>
  );
}
